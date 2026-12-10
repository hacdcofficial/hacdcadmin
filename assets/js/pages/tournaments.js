/* Tournaments: list (CRUD) + per-tournament manager (teams, matches/results, standings, qualifiers & champion). */
import '../core/tournament-calc.js';
import { esc, raw, str, fmtDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { crudPage } from '../components/crud.js';
import { rowAct } from '../components/table.js';
import { badge, toast, confirmDialog, tabs, emptyState, avatar } from '../components/ui.js';
import { openForm } from '../components/form.js';
import { tournamentsService, teamsService, matchesService, loadTournament } from '../services/index.js';
import { supabase } from '../core/supabase.js';

const C = globalThis.HACDC_TCALC;
const STAGES = [{ value: 'upcoming', label: 'Upcoming' }, { value: 'ongoing', label: 'Ongoing' }, { value: 'completed', label: 'Completed' }];
const PUB = [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }];
const TYPES = [{ value: 'league', label: 'League / group match' }, { value: 'quarter_final', label: 'Quarter-final' }, { value: 'semi_final', label: 'Semi-final' }, { value: 'final', label: 'Final' }];
const TYPE_LABEL = Object.fromEntries(TYPES.map((t) => [t.value, t.label]));
const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message, 'error'); } };
const fmtDT = (t) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Date not set');

const list = crudPage({
  module: 'tournaments', service: tournamentsService, singular: 'Tournament', titleKey: 'name', pageSize: 8, formSize: 'lg', searchKeys: ['name', 'category'], sort: { key: 'startDate', dir: 'desc' },
  filters: [{ key: 'stage', label: 'Stage', options: ['upcoming', 'ongoing', 'completed'] }, { key: 'status', label: 'Status', options: ['published', 'draft', 'archived'] }],
  publish: { key: 'status', on: 'published', off: 'draft' },
  columns: [
    { key: 'name', label: 'Tournament', sortable: true, render: (t) => raw(`<div class="cell-title"><strong>${esc(t.name)}</strong><small>${esc(t.category)} · /${esc(t.slug)}</small></div>`) },
    { key: 'startDate', label: 'Dates', sortable: true, render: (t) => (t.startDate ? `${fmtDate(t.startDate)}${t.endDate ? ' → ' + fmtDate(t.endDate) : ''}` : '—') },
    { key: 'stage', label: 'Stage', render: (t) => badge(t.stage) }, { key: 'status', label: 'Status', sortable: true, render: (t) => badge(t.status) },
  ],
  defaults: () => ({ stage: 'upcoming', status: 'draft', category: 'General', pointsWin: 2, pointsDraw: 1, pointsLoss: 0, byeAsWin: true, rankBy: 'points' }),
  fields: [
    { name: 'name', label: 'Tournament name', required: true, span: 2 }, { name: 'slug', label: 'Slug', required: true, slug: true, slugFrom: 'name', help: 'Used in the page address. Must be unique.' },
    { name: 'category', label: 'Category', required: true, placeholder: 'e.g. Debate, Quiz, Football', help: 'Visitors can filter tournaments by category.' },
    { name: 'description', label: 'Description', type: 'textarea', rows: 4, span: 2 },
    { name: 'startDate', label: 'Start date', type: 'date' }, { name: 'endDate', label: 'End date', type: 'date', validate: (v, all) => (v && all.startDate && v < all.startDate ? 'End date must be after the start date.' : '') },
    { name: 'stage', label: 'Tournament status shown to visitors', type: 'select', options: STAGES }, { name: 'status', label: 'Publication', type: 'select', options: can('tournaments', 'publish') ? PUB : PUB.slice(0, 1), help: can('tournaments', 'publish') ? 'Only published tournaments are visible on the website.' : 'Editors save drafts; an admin publishes.' },
    { name: 'pointsWin', label: 'Points for a win', type: 'number', min: 0, required: true }, { name: 'pointsDraw', label: 'Points for a draw', type: 'number', min: 0, required: true }, { name: 'pointsLoss', label: 'Points for a loss', type: 'number', min: 0, required: true },
    { name: 'rankBy', label: 'Rank teams by', type: 'select', options: [{ value: 'points', label: 'Points, then total marks' }, { value: 'marks', label: 'Total marks, then points' }] },
    { name: 'byeAsWin', label: 'A bye counts as a win (played + points)', type: 'toggle', span: 2 },
    { name: 'cover', label: 'Cover image (optional)', type: 'image', bucket: 'hacdc-events', folder: 'tournaments', span: 2 },
  ],
  extraActions: (t) => [rowAct('manage', 'Manage teams, matches & results', 'trophy', () => { location.hash = `#/tournaments/${t.id}`; }, { hidden: !can('tournaments', 'view') })],
  detail: (t) => raw(`<div class="detail"><div class="meta-row">${str(badge(t.stage))} ${str(badge(t.status))} <span class="muted">${esc(t.category)}</span></div><p>${esc(t.description)}</p><p class="muted">${t.startDate ? fmtDate(t.startDate) : 'No start date'}${t.endDate ? ' → ' + fmtDate(t.endDate) : ''}</p><p><a class="btn btn-sm" href="#/tournaments/${t.id}">Manage teams &amp; matches</a></p></div>`),
});

export default async function render(root, ctx) { return ctx.param ? manage(root, ctx) : list(root, ctx); }

/* ------------------------------------------------------------------ manager */
async function manage(root, ctx) {
  let D = await loadTournament(ctx.param);
  if (!D.t) { root.innerHTML = str(emptyState('Tournament not found', 'It may have been deleted.', '<a class="btn" href="#/tournaments">Back to tournaments</a>')); return; }
  const edit = can('tournaments', 'edit'), canDel = can('tournaments', 'delete');
  ctx.setActions(raw(`<a class="btn" href="#/tournaments">${icon('chevron-left', 16)} All tournaments</a>`));
  document.querySelector('#pageTitle').textContent = D.t.name;
  const byId = () => new Map(D.teams.map((x) => [x.id, x]));
  const reload = async (tab) => { D = await loadTournament(ctx.param); T.show(tab || T.current); };
  const logo = (tm, s = 28) => (tm ? str(avatar(tm.logo_url, tm.name, s)) : '');

  const teamForm = (tm) => ({ title: tm ? 'Edit team' : 'Add team', submitText: tm ? 'Save team' : 'Add team',
    fields: [{ name: 'name', label: 'Team name', required: true, span: 2 }, { name: 'group', label: 'Group', placeholder: 'e.g. A (leave empty if there are no groups)', help: 'If no team has a group, one combined point table is shown.' },
      { name: 'order', label: 'Display order', type: 'number', min: 0 }, { name: 'logo', label: 'Team logo', type: 'image', bucket: 'hacdc-teams', folder: 'logos', max: 400, span: 2 },
      { name: 'semi', label: 'Semi-finalist (selected by admin)', type: 'toggle' }, { name: 'finalist', label: 'Finalist (selected by admin)', type: 'toggle' }],
    values: tm ? { name: tm.name, group: tm.group_name || '', order: tm.sort_order, logo: tm.logo_url || '', semi: tm.is_semifinalist, finalist: tm.is_finalist } : { order: D.teams.length + 1, semi: false, finalist: false },
    onSubmit: async (v) => { if (tm) await teamsService.update(tm.id, v); else await teamsService.create({ ...v, tournamentId: D.t.id }); toast(tm ? 'Team saved.' : 'Team added.'); await reload('teams'); } });

  const matchForm = (m) => {
    const opts = D.teams.map((x) => ({ value: x.id, label: x.group_name ? `${x.name} (Group ${x.group_name})` : x.name }));
    const rn = m ? m.round_no : Math.max(1, ...D.matches.map((x) => x.round_no));
    return { title: m ? 'Edit match / enter result' : 'Add match', size: 'lg', submitText: m ? 'Save match' : 'Add match',
      fields: [{ name: 'roundName', label: 'Round name', required: true, placeholder: 'e.g. Round 1, Semi-final' }, { name: 'roundNo', label: 'Round number (order)', type: 'number', min: 1, required: true },
        { name: 'type', label: 'Match type', type: 'select', options: TYPES }, { name: 'matchNo', label: 'Match no. (optional)', type: 'number', min: 1 },
        { name: 'teamA', label: 'Team A', type: 'select', options: opts, required: true }, { name: 'teamB', label: 'Team B (leave empty = bye for Team A)', type: 'select', options: [{ value: '', label: '— Bye (no opponent) —' }, ...opts],
          validate: (v, all) => (v && v === all.teamA ? 'A team cannot play itself.' : '') },
        { name: 'scheduledAt', label: 'Date & time', type: 'datetime-local' }, { name: 'venue', label: 'Venue' },
        { name: 'marksA', label: 'Team A marks', type: 'number', min: 0, help: 'Enter both marks to complete the match. The result and winner are worked out automatically.' },
        { name: 'marksB', label: 'Team B marks', type: 'number', min: 0, validate: (v, all) => ((v === '' || v == null) !== (all.marksA === '' || all.marksA == null) ? 'Enter the marks of both teams, or leave both empty.' : '') }],
      values: m ? { roundName: m.round_name, roundNo: m.round_no, type: m.match_type, matchNo: m.match_no ?? '', teamA: m.team_a_id, teamB: m.team_b_id || '', scheduledAt: matchesService.fromRow(m).scheduledAt, venue: m.venue || '', marksA: m.team_a_marks ?? '', marksB: m.team_b_marks ?? '' } : { roundName: `Round ${rn}`, roundNo: rn, type: 'league', teamA: '', teamB: '', marksA: '', marksB: '' },
      onSubmit: async (v) => { const body = { ...v, teamB: v.teamB || null }; if (m) await matchesService.update(m.id, body); else await matchesService.create({ ...body, tournamentId: D.t.id }); toast(m ? 'Match saved. Standings updated.' : 'Match added.'); await reload('matches'); } };
  };

  const teamRow = (t) => `<span class="cell-flex">${logo(t)}<b>${esc(t.name)}</b></span>`;
  const standingsHTML = () => {
    const S = C.standings(D.t, D.teams, D.matches);
    if (!D.teams.length) return str(emptyState('No teams yet', 'Add teams first.'));
    const tbl = (rows) => `<div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>Team</th><th class="c">P</th><th class="c">W</th><th class="c">L</th><th class="c">D</th><th class="c">Pts</th><th class="c">Marks</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.rank}</td><td>${teamRow(r.team)}</td><td class="c">${r.played}</td><td class="c">${r.won}</td><td class="c">${r.lost}</td><td class="c">${r.draw}</td><td class="c"><b>${r.pts}</b></td><td class="c">${r.total}</td></tr>`).join('')}</tbody></table></div>`;
    return `<p class="muted">Calculated live from completed league matches. Ranking: ${D.t.rank_by === 'marks' ? 'total marks, then points' : 'points, then total marks'}.</p>` + S.groups.map((g) => `<div class="card" style="margin-bottom:1rem"><div class="card-head"><h3>${g.name ? 'Group ' + esc(g.name) : 'Combined point table'}</h3></div>${tbl(g.rows)}</div>`).join('');
  };

  const T = tabs(root, [{ key: 'teams', label: `Teams`, icon: 'users' }, { key: 'matches', label: 'Matches & results', icon: 'calendar' }, { key: 'standings', label: 'Standings', icon: 'trophy' }, { key: 'qualifiers', label: 'Qualifiers & champion', icon: 'star' }], { onChange: async (k, panel) => {
    const tm = byId();
    if (k === 'teams') {
      panel.innerHTML = `<div class="card"><div class="card-head"><h3>${D.teams.length} team(s)</h3>${edit ? `<span><button type="button" class="btn btn-sm" data-bulk>Add several</button> <button type="button" class="btn btn-primary btn-sm" data-add>${icon('plus', 14)} Add team</button></span>` : ''}</div>
        ${D.teams.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Team</th><th>Group</th><th>Order</th><th>Qualifier flags</th><th></th></tr></thead><tbody>${D.teams.map((t) => `<tr data-id="${t.id}"><td>${teamRow(t)}</td><td>${esc(t.group_name || '—')}</td><td>${t.sort_order}</td><td>${t.is_semifinalist ? str(badge('semi-finalist', 'info')) : ''} ${t.is_finalist ? str(badge('finalist', 'success')) : ''}</td><td class="row-actions">${edit ? `<button type="button" class="icon-btn" data-edit aria-label="Edit ${esc(t.name)}" title="Edit">${icon('pencil', 15)}</button>` : ''}${canDel ? `<button type="button" class="icon-btn danger" data-del aria-label="Delete ${esc(t.name)}" title="Delete">${icon('trash', 15)}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="card-pad">${str(emptyState('No teams yet', 'Add the teams taking part.'))}</div>`}</div>`;
      panel.onclick = guard(async (e) => {
        if (e.target.closest('[data-add]')) return openForm(teamForm(null));
        if (e.target.closest('[data-bulk]')) return openForm({ title: 'Add several teams', submitText: 'Add teams', fields: [{ name: 'names', label: 'Team names (one per line)', type: 'textarea', rows: 8, required: true, span: 2 }, { name: 'group', label: 'Group for all of them (optional)' }],
          onSubmit: async (v) => { const names = [...new Set(v.names.split('\n').map((x) => x.trim()).filter(Boolean))]; let i = D.teams.length; for (const name of names) await teamsService.create({ name, group: v.group, order: ++i, tournamentId: D.t.id, semi: false, finalist: false }); toast(`${names.length} team(s) added.`); await reload('teams'); } });
        const row = e.target.closest('tr[data-id]'); if (!row) return; const t = tm.get(row.dataset.id);
        if (e.target.closest('[data-edit]')) openForm(teamForm(t));
        if (e.target.closest('[data-del]') && await confirmDialog({ title: 'Delete team?', message: `“${t.name}” and all of its matches will be deleted.`, confirmText: 'Delete', danger: true })) { await teamsService.remove(t.id); toast('Team deleted.'); await reload('teams'); }
      });
    } else if (k === 'matches') {
      const rounds = C.rounds(D.matches);
      const side = (id) => { const t = tm.get(id); return `<span class="cell-flex">${logo(t, 26)}<span>${esc(t?.name || '?')}</span></span>`; };
      panel.innerHTML = `<div class="card"><div class="card-head"><h3>${D.matches.length} match(es)</h3>${edit ? `<button type="button" class="btn btn-primary btn-sm" data-add ${D.teams.length < 1 ? 'disabled' : ''}>${icon('plus', 14)} Add match</button>` : ''}</div><div class="card-pad">
        ${D.teams.length < 1 ? '<p class="muted">Add teams first.</p>' : ''}${rounds.map((r) => `<h4 class="round-h">${esc(r.name)}</h4><div class="table-wrap"><table class="table"><tbody>${r.matches.map((m) => { const res = C.resultOf(m); return `<tr data-id="${m.id}"><td>${side(m.team_a_id)}</td><td class="c"><b>${m.is_bye ? 'BYE' : res ? `${m.team_a_marks} – ${m.team_b_marks}` : 'vs'}</b></td><td>${m.is_bye ? '<span class="muted">Bye</span>' : side(m.team_b_id)}</td><td><small>${esc(TYPE_LABEL[m.match_type])}<br>${esc(fmtDT(m.scheduled_at))}${m.venue ? ' · ' + esc(m.venue) : ''}</small></td><td>${res ? str(badge(res === 'draw' ? 'draw' : `winner: ${tm.get(res === 'team_a' ? m.team_a_id : m.team_b_id)?.name}`, 'success')) : str(badge('upcoming', 'info'))}</td><td class="row-actions">${edit ? `<button type="button" class="icon-btn" data-edit aria-label="Edit match" title="Edit / enter result">${icon('pencil', 15)}</button>` : ''}${canDel ? `<button type="button" class="icon-btn danger" data-del aria-label="Delete match" title="Delete">${icon('trash', 15)}</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`).join('') || (D.teams.length ? str(emptyState('No matches yet', 'Add the first match.')) : '')}</div></div>`;
      const mm = new Map(D.matches.map((x) => [x.id, x]));
      panel.onclick = guard(async (e) => {
        if (e.target.closest('[data-add]')) return openForm(matchForm(null));
        const row = e.target.closest('tr[data-id]'); if (!row) return; const m = mm.get(row.dataset.id);
        if (e.target.closest('[data-edit]')) openForm(matchForm(m));
        if (e.target.closest('[data-del]') && await confirmDialog({ title: 'Delete match?', message: 'This match and its result will be removed from the standings.', confirmText: 'Delete', danger: true })) { await matchesService.remove(m.id); toast('Match deleted.'); await reload('matches'); }
      });
    } else if (k === 'standings') {
      panel.innerHTML = standingsHTML();
    } else {
      const Q = C.qualifiers(D.teams, D.matches); const F = C.finalResult(D.t, D.teams, D.matches);
      const sel = (name, cur) => `<select data-${name} ${edit ? '' : 'disabled'}><option value="">Automatic (from the final match)</option>${D.teams.map((x) => `<option value="${x.id}" ${cur === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
      panel.innerHTML = `<div class="grid-2"><div class="card"><div class="card-head"><h3>Qualifiers (selected by admin)</h3></div><div class="card-pad"><p class="muted">Teams are also added automatically when they appear in a semi-final or final match.</p>
        ${D.teams.length ? `<table class="table"><thead><tr><th>Team</th><th class="c">Semi-finalist</th><th class="c">Finalist</th></tr></thead><tbody>${D.teams.map((t) => `<tr data-id="${t.id}"><td>${teamRow(t)}</td><td class="c"><input type="checkbox" data-semi aria-label="${esc(t.name)} semi-finalist" ${t.is_semifinalist ? 'checked' : ''} ${edit ? '' : 'disabled'}></td><td class="c"><input type="checkbox" data-fin aria-label="${esc(t.name)} finalist" ${t.is_finalist ? 'checked' : ''} ${edit ? '' : 'disabled'}></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No teams.</p>'}</div></div>
        <div class="card"><div class="card-head"><h3>Champion & runner-up</h3></div><div class="card-pad">
          <p><b>Champion:</b> ${F.champion ? esc(F.champion.name) : '—'} ${F.source ? `<small class="muted">(${F.source === 'admin' ? 'set by admin' : 'from the final match'})</small>` : ''}<br><b>Runner-up:</b> ${F.runnerUp ? esc(F.runnerUp.name) : '—'}</p>
          <div class="field"><label>Champion override</label>${sel('champ', D.t.champion_team_id)}</div><div class="field"><label>Runner-up override</label>${sel('runner', D.t.runner_up_team_id)}</div>
          <p class="muted help">Use the override only if the final ended in a draw or was decided another way. Leave on “Automatic” otherwise.</p>
          <p class="muted">Semi-finalists: ${Q.semifinalists.length} · Finalists: ${Q.finalists.length}</p></div></div></div>`;
      panel.onchange = guard(async (e) => {
        const row = e.target.closest('tr[data-id]');
        if (row && e.target.matches('[data-semi]')) { await teamsService.update(row.dataset.id, { semi: e.target.checked }); toast('Saved.'); await reload('qualifiers'); }
        else if (row && e.target.matches('[data-fin]')) { await teamsService.update(row.dataset.id, { finalist: e.target.checked }); toast('Saved.'); await reload('qualifiers'); }
        else if (e.target.matches('[data-champ],[data-runner]')) { const c = panel.querySelector('[data-champ]').value, r = panel.querySelector('[data-runner]').value; if (c && c === r) { toast('Champion and runner-up must be different teams.', 'error'); return reload('qualifiers'); } await tournamentsService.update(D.t.id, { championId: c || null, runnerUpId: r || null }); toast('Saved.'); await reload('qualifiers'); }
      });
    }
  } });
}
