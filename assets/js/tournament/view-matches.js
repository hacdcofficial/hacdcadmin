/* Matches & marks (with live result preview) and the point table (always read from the database ranking function). */
import { esc, $ } from '../core/util.js';
import { toast, confirmDialog, modal, openFormSafe } from './forms.js';
import * as api from './api.js';
import { statusBadge, attempt, empty, nameMap, fmtWhen, toLocalInput, STAGE, num } from './ui.js';

/** Marks dialog: two inputs + live preview of winner and points, then one atomic save. */
export function openMarks(S, m, names, onDone) {
  const A = names.get(m.team_a_id), B = names.get(m.team_b_id), t = S.t;
  const edit = m.status === 'completed';
  const dlg = modal({ title: `${edit ? 'Edit' : 'Enter'} marks · ${m.match_code}`, size: 'sm',
    body: `<form id="mk" novalidate><div class="trn-marks"><div class="field"><label for="ma">${esc(A)}</label><input id="ma" type="number" min="0" step="0.01" inputmode="decimal" value="${m.score ? num(m.score.score_a) : ''}"></div>
      <span class="muted">vs</span><div class="field"><label for="mb">${esc(B)}</label><input id="mb" type="number" min="0" step="0.01" inputmode="decimal" value="${m.score ? num(m.score.score_b) : ''}"></div></div>
      <div class="trn-preview" id="mp" aria-live="polite"></div>${edit ? '<p class="help">Editing a completed match recalculates the point table and is recorded in the audit log.</p>' : ''}</form>`,
    footer: '<button type="button" class="btn" data-close>Cancel</button><button type="submit" form="mk" class="btn btn-primary" id="mkOk">Save marks</button>' });
  const ia = $('#ma', dlg.el), ib = $('#mb', dlg.el), pv = $('#mp', dlg.el), ok = $('#mkOk', dlg.el);
  const draw = () => {
    const a = ia.value === '' ? NaN : Number(ia.value), b = ib.value === '' ? NaN : Number(ib.value);
    ok.disabled = false; pv.className = 'trn-preview';
    if (Number.isNaN(a) || Number.isNaN(b)) { pv.textContent = 'Enter both marks to preview the result.'; return; }
    if (a < 0 || b < 0) { pv.textContent = 'Marks cannot be negative.'; pv.classList.add('bad'); ok.disabled = true; return; }
    if (a === b) {
      if (!t.allow_draws || m.stage !== 'league') { pv.textContent = 'Equal marks are not allowed here (draws are disabled or this is a knockout match).'; pv.classList.add('bad'); ok.disabled = true; return; }
      pv.textContent = `Draw ${num(a)}–${num(b)}. ${A} +${t.points_draw} pt, ${B} +${t.points_draw} pt.`; return;
    }
    const [w, l, ws, ls] = a > b ? [A, B, a, b] : [B, A, b, a];
    pv.textContent = `Winner: ${w} (${num(ws)}–${num(ls)}). ${w} +${t.points_win} pts, ${l} +${t.points_loss} pts.`;
  };
  ia.addEventListener('input', draw); ib.addEventListener('input', draw); draw(); ia.focus();
  $('#mk', dlg.el).addEventListener('submit', async (e) => {
    e.preventDefault(); ok.disabled = true;
    if (await attempt(() => api.saveResult(m.id, ia.value, ib.value), 'Marks saved. The point table was updated.')) { dlg.close(); onDone(); } else draw();
  });
}

export async function renderMatches(el, S, reload) {
  const st = await api.loadStructure(S.cat.id);
  const names = nameMap(S.teams), gname = new Map(st.groups.map((g) => [g.id, g.name])), round = new Map(st.rounds.map((r) => [r.id, r]));
  const F = S.mf || (S.mf = { stage: 'all', status: 'all', q: '' });
  el.innerHTML = `<section class="card"><div class="card-head"><div class="toolbar"><label class="search"><span class="sr-only">Search teams</span><input type="search" id="mq" placeholder="Search team or match id…" value="${esc(F.q)}"></label>
    <select id="mst" aria-label="Stage">${['all', 'league', 'semi_final', 'final'].map((v) => `<option value="${v}" ${F.stage === v ? 'selected' : ''}>${v === 'all' ? 'All stages' : STAGE[v]}</option>`).join('')}</select>
    <select id="mss" aria-label="Status">${['all', 'upcoming', 'completed', 'cancelled', 'bye'].map((v) => `<option value="${v}" ${F.status === v ? 'selected' : ''}>${v === 'all' ? 'All statuses' : v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></div>
    <span class="muted" id="mc"></span></div><div class="table-wrap" id="mt"></div></section>`;
  const draw = () => {
    const q = F.q.toLowerCase();
    const rows = st.matches.filter((m) => (F.stage === 'all' || m.stage === F.stage) && (F.status === 'all' || m.status === F.status)
      && (!q || m.match_code.toLowerCase().includes(q) || (names.get(m.team_a_id) || '').toLowerCase().includes(q) || (names.get(m.team_b_id) || '').toLowerCase().includes(q)))
      .sort((a, b) => (round.get(a.round_id)?.stage === round.get(b.round_id)?.stage ? 0 : 0) || (round.get(a.round_id)?.round_number - round.get(b.round_id)?.round_number) || a.match_code.localeCompare(b.match_code, undefined, { numeric: true }));
    $('#mc', el).textContent = `${rows.length} of ${st.matches.length} matches`;
    $('#mt', el).innerHTML = !st.matches.length ? empty('No matches yet', 'Create or generate a schedule first (Schedule tab).') : !rows.length ? empty('No match fits these filters') :
      `<table class="table"><thead><tr><th>Round</th><th>Group</th><th>Match</th><th>When</th><th>Status</th><th>Marks</th><th>Result</th><th class="col-actions">Actions</th></tr></thead><tbody>${rows.map((m) => {
        const A = esc(names.get(m.team_a_id)), B = m.team_b_id ? esc(names.get(m.team_b_id)) : null, win = m.winner_team_id ? esc(names.get(m.winner_team_id)) : m.result === 'draw' ? 'Draw' : '—';
        return `<tr data-id="${m.id}"><td>${esc(STAGE[m.stage] === 'League' ? (round.get(m.round_id)?.name || '') : STAGE[m.stage])}</td><td>${esc(gname.get(m.group_id) || '—')}</td>
          <td>${B ? `${A} <span class="muted">vs</span> ${B}` : `${A} <span class="badge badge-muted">Bye</span>`}</td><td>${fmtWhen(m.scheduled_at)}</td><td>${statusBadge(m.status)}</td>
          <td>${m.score ? `<b>${num(m.score.score_a)} – ${num(m.score.score_b)}</b>` : '—'}</td><td>${win}</td>
          <td class="col-actions">${m.status === 'bye' ? '' : `${m.status !== 'cancelled' ? `<button class="btn btn-sm btn-primary" data-act="marks">${m.status === 'completed' ? 'Edit marks' : 'Enter marks'}</button>` : ''}
            ${m.status === 'completed' ? '<button class="btn btn-sm" data-act="clear">Clear</button>' : ''}
            ${S.cp.manage ? `<button class="btn btn-sm" data-act="resched">Time</button><button class="btn btn-sm" data-act="cancel">${m.status === 'cancelled' ? 'Restore' : 'Cancel'}</button>` : ''}`}</td></tr>`; }).join('')}</tbody></table>`;
  };
  draw();
  $('#mq', el).addEventListener('input', (e) => { F.q = e.target.value.trim(); draw(); });
  $('#mst', el).addEventListener('change', (e) => { F.stage = e.target.value; draw(); });
  $('#mss', el).addEventListener('change', (e) => { F.status = e.target.value; draw(); });
  $('#mt', el).addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const m = st.matches.find((x) => x.id === b.closest('tr').dataset.id);
    switch (b.dataset.act) {
      case 'marks': return openMarks(S, m, names, reload);
      case 'clear': if (await confirmDialog({ title: 'Clear this result?', message: 'The marks are removed, the match goes back to Upcoming and the point table is recalculated.', confirmText: 'Clear result', danger: true })) if (await attempt(() => api.clearResult(m.id), 'Result cleared.')) reload(); return;
      case 'cancel': { const to = m.status !== 'cancelled'; if (await confirmDialog({ title: to ? 'Cancel this match?' : 'Restore this match?', message: to ? (m.status === 'completed' ? 'Its recorded marks will be removed and it will no longer count in the point table.' : 'A cancelled match never counts in the point table.') : 'The match returns to Upcoming.', confirmText: to ? 'Cancel match' : 'Restore', danger: to })) if (await attempt(() => api.setMatchCancelled(m.id, to), to ? 'Match cancelled.' : 'Match restored.')) reload(); return; }
      case 'resched': return openFormSafe({ title: `Reschedule ${m.match_code}`, fields: [{ name: 'when', label: 'Date & time (leave empty to clear)', type: 'datetime-local', span: 2 }], values: { when: toLocalInput(m.scheduled_at) }, onSubmit: async (v) => { await api.rescheduleMatch(m.id, v.when); toast('Rescheduled.'); reload(); } });
      default:
    }
  });
}

export async function renderStandings(el, S, reload) {
  const rows = await api.standings(S.cat.id);
  const groups = [...new Map(rows.map((r) => [r.group_id || 'none', r.group_name])).entries()];
  el.innerHTML = `<div class="trn-actions" style="justify-content:space-between"><p class="muted">Ranking: most points first; equal points → most total marks. Equal points <i>and</i> equal marks share the same rank (marked “=”). Byes and cancelled/unfinished matches never count. Calculated by the database.</p><button class="btn btn-sm" id="rf">Refresh</button></div>
  ${rows.length ? groups.map(([gid, gn]) => `<section class="card"><div class="card-head"><h3>${esc(gn || 'Point table')}</h3></div><div class="table-wrap"><table class="table trn-pt"><thead><tr><th>Rank</th><th>Team</th><th>P</th><th>W</th><th>L</th><th>D</th><th>Total marks</th><th>Points</th></tr></thead><tbody>
    ${rows.filter((r) => (r.group_id || 'none') === gid).map((r) => `<tr><td><b>${r.is_tied && r.played ? '= ' : ''}${r.rank}</b></td><td>${esc(r.team_name)}</td><td>${r.played}</td><td>${r.won}</td><td>${r.lost}</td><td>${r.drawn}</td><td>${num(r.total_marks)}</td><td><b>${r.points}</b></td></tr>`).join('')}</tbody></table></div></section>`).join('') : empty('No teams in this category yet')}`;
  $('#rf', el).onclick = reload;
}
