/* Manual qualification (the organiser decides — never automatic Top-N), knockout pairings, and final results. */
import { esc, $, $$ } from '../core/util.js';
import { toast, confirmDialog, openFormSafe } from './forms.js';
import * as api from './api.js';
import { openMarks } from './view-matches.js';
import { statusBadge, attempt, empty, nameMap, STAGE, num, selectOptions } from './ui.js';

export async function renderQualification(el, S, reload) {
  const [st, quals, table] = await Promise.all([api.loadStructure(S.cat.id), api.listQualifications(S.cat.id), api.standings(S.cat.id)]);
  const names = nameMap(S.teams), ref = new Map(table.map((r) => [r.team_id, r]));
  const sel = { semi_final: new Set(quals.filter((q) => q.stage === 'semi_final').map((q) => q.team_id)), final: new Set(quals.filter((q) => q.stage === 'final').map((q) => q.team_id)) };
  const published = S.cat.qualifications_published, can = S.cp.manage;
  const block = (stage, title) => `<section class="card" data-stage="${stage}"><div class="card-head"><h3>${title}</h3><span class="muted">${sel[stage].size} selected</span></div><div class="card-pad">
    <div class="trn-checks">${S.teams.map((t) => { const r = ref.get(t.id); return `<label class="trn-check"><input type="checkbox" value="${t.id}" ${sel[stage].has(t.id) ? 'checked' : ''} ${can ? '' : 'disabled'}><span>${esc(t.name)} <small class="muted">${r && r.played ? `rank ${r.rank} · ${r.points} pts · ${num(r.total_marks)} marks` : 'no results yet'}</small></span></label>`; }).join('') || '<p class="muted">No teams.</p>'}</div>
    ${can ? `<div class="trn-actions"><button class="btn btn-primary btn-sm" data-act="saveq">Save ${title.toLowerCase()}</button></div>` : ''}</div></section>`;
  const ko = st.matches.filter((m) => m.stage !== 'league');
  const koRows = (stage) => ko.filter((m) => m.stage === stage).map((m) => `<tr data-id="${m.id}"><td><code>${esc(m.match_code)}</code></td><td>${esc(names.get(m.team_a_id))} <span class="muted">vs</span> ${esc(names.get(m.team_b_id))}</td><td>${statusBadge(m.status)}</td><td>${m.score ? `<b>${num(m.score.score_a)} – ${num(m.score.score_b)}</b>` : '—'}</td>
    <td>${m.winner_team_id ? esc(names.get(m.winner_team_id)) : '—'}</td><td class="col-actions"><button class="btn btn-sm btn-primary" data-act="marks">${m.status === 'completed' ? 'Edit marks' : 'Enter marks'}</button>${can ? ' <button class="btn btn-sm btn-danger" data-act="delm">Remove</button>' : ''}</td></tr>`).join('');
  const pair = (stage, title) => `<section class="card"><div class="card-head"><h3>${title} pairings</h3>${can ? `<button class="btn btn-sm" data-act="pair" data-stage="${stage}" ${sel[stage].size < 2 ? 'disabled title="Select at least two qualified teams first"' : ''}>Add pairing</button>` : ''}</div>
    <div class="table-wrap">${koRows(stage) ? `<table class="table"><thead><tr><th>ID</th><th>Match</th><th>Status</th><th>Marks</th><th>Winner</th><th class="col-actions"></th></tr></thead><tbody>${koRows(stage)}</tbody></table>` : '<p class="card-pad muted">No pairings yet.</p>'}</div></section>`;

  el.innerHTML = `<div class="banner banner-info"><div><b>You decide who qualifies.</b> The website never picks teams automatically. The current table is shown only as a reference — you may select any team.
    ${published ? 'Qualification is <b>published</b> on the website.' : 'Qualification is <b>not published</b>; visitors cannot see it (or the knockout pairings) yet.'}</div></div>
    ${S.cp.publish ? `<div class="trn-actions" style="margin-bottom:14px"><button class="btn ${published ? '' : 'btn-primary'}" id="pubQ">${published ? 'Unpublish qualification' : 'Publish qualification'}</button></div>` : ''}
    ${block('semi_final', 'Semi-final teams')}${pair('semi_final', 'Semi-final')}${block('final', 'Final teams')}${pair('final', 'Final')}`;

  $('#pubQ', el)?.addEventListener('click', async () => { if (await confirmDialog({ title: published ? 'Unpublish qualification?' : 'Publish qualification?', message: published ? 'Visitors will no longer see the selected teams and knockout pairings.' : 'The selected teams and knockout pairings become visible on the website.', confirmText: published ? 'Unpublish' : 'Publish' })) if (await attempt(() => api.setQualificationsPublished(S.cat.id, !published), published ? 'Unpublished.' : 'Published.')) { await S.refresh(); reload(); } });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act;
    if (act === 'saveq') { const stage = b.closest('[data-stage]').dataset.stage; const ids = $$('input:checked', b.closest('[data-stage]')).map((i) => i.value); if (await attempt(() => api.saveQualification(S.cat.id, stage, ids), 'Selection saved.')) reload(); return; }
    if (act === 'marks') return openMarks(S, ko.find((x) => x.id === b.closest('tr').dataset.id), names, reload);
    if (act === 'delm') { if (await confirmDialog({ title: 'Remove pairing?', message: 'The knockout match (and any marks) will be deleted.', confirmText: 'Remove', danger: true })) if (await attempt(() => api.deleteMatch(b.closest('tr').dataset.id), 'Pairing removed.')) reload(); return; }
    if (act === 'pair') {
      const stage = b.dataset.stage, q = S.teams.filter((t) => sel[stage].has(t.id)).map((t) => ({ value: t.id, label: t.name }));
      openFormSafe({ title: `Add ${STAGE[stage].toLowerCase()} pairing`, fields: [{ name: 'team_a_id', label: 'Team A', type: 'select', options: q, required: true }, { name: 'team_b_id', label: 'Team B', type: 'select', options: [{ value: '', label: 'Choose…' }, ...q], required: true }], values: { team_a_id: q[0]?.value, team_b_id: '' },
        onSubmit: async (v) => {
          let r = st.rounds.find((x) => x.stage === stage && x.round_number === 1); if (!r) r = await api.addRound(S.cat.id, stage, 1);
          const used = new Set(st.matches.map((m) => m.match_code)); const base = stage === 'final' ? 'F-M' : 'SF-M'; let k = 1; while (used.has(base + k)) k++;
          await api.addMatch(S.cat.id, { ...v, round_id: r.id, stage, match_code: base + k }); toast('Pairing added.'); reload(); } });
    }
  });
}

export async function renderFinal(el, S, reload) {
  const [fr, st] = await Promise.all([api.getFinalResult(S.cat.id), api.loadStructure(S.cat.id)]);
  const names = nameMap(S.teams), finals = st.matches.filter((m) => m.stage === 'final');
  const v = fr || {}, can = S.cp.manage;
  const tOpts = (cur) => selectOptions(S.teams.map((t) => ({ value: t.id, label: t.name })), cur, { blank: '— not decided —' });
  el.innerHTML = `<section class="card card-pad"><h3>Final result</h3>
    <p class="muted">${v.is_published ? '<span class="badge badge-success">Published</span> Visible on the website.' : '<span class="badge badge-muted">Not published</span> Visitors cannot see this yet.'}</p>
    <form id="ff" class="form-grid" novalidate>
      <div class="field"><label for="fc">Champion</label><select id="fc" ${can ? '' : 'disabled'}>${tOpts(v.champion_team_id)}</select></div>
      <div class="field"><label for="fr">Runner-up</label><select id="fr" ${can ? '' : 'disabled'}>${tOpts(v.runner_up_team_id)}</select></div>
      <div class="field span-2"><label for="fm">Final match (optional)</label><select id="fm" ${can ? '' : 'disabled'}>${selectOptions(finals.map((m) => ({ value: m.id, label: `${m.match_code}: ${names.get(m.team_a_id)} vs ${names.get(m.team_b_id)}${m.score ? ` (${num(m.score.score_a)}–${num(m.score.score_b)})` : ''}` })), v.final_match_id, { blank: '— none —' })}</select>
        <small class="help">Pick a final match from the Qualification tab to show its result on the website. Champion and runner-up are chosen by you; use the button below to copy them from the final match.</small></div>
      <div class="field span-2"><label for="fn">Notes (optional)</label><textarea id="fn" rows="2" ${can ? '' : 'disabled'}>${esc(v.notes || '')}</textarea></div>
      ${can ? `<div class="trn-actions span-2"><button type="button" class="btn btn-sm" id="fromM">Use final match winner</button><button type="submit" class="btn btn-primary">Save final result</button>
      ${S.cp.publish && fr ? `<button type="button" class="btn" id="pubF">${v.is_published ? 'Unpublish' : 'Publish'}</button>` : ''}</div>` : ''}</form></section>`;
  if (!can) return;
  $('#fromM', el).onclick = () => {
    const m = finals.find((x) => x.id === $('#fm', el).value);
    if (!m || m.status !== 'completed') return toast('Choose a completed final match first.', 'error');
    $('#fc', el).value = m.winner_team_id; $('#fr', el).value = m.winner_team_id === m.team_a_id ? m.team_b_id : m.team_a_id;
  };
  $('#ff', el).addEventListener('submit', async (e) => { e.preventDefault(); if (await attempt(() => api.saveFinalResult(S.cat.id, { champion_team_id: $('#fc', el).value, runner_up_team_id: $('#fr', el).value, final_match_id: $('#fm', el).value, notes: $('#fn', el).value }), 'Final result saved.')) reload(); });
  $('#pubF', el)?.addEventListener('click', async () => { const on = !v.is_published; if (await confirmDialog({ title: on ? 'Publish final results?' : 'Unpublish final results?', message: on ? 'Champion, runner-up and the final match result become public.' : 'They will be hidden from the website.', confirmText: on ? 'Publish' : 'Unpublish' })) if (await attempt(() => api.setFinalPublished(S.cat.id, on), on ? 'Published.' : 'Unpublished.')) reload(); });
}
