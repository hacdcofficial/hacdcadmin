/* Schedule tab: automatic generator (with / without groups) with preview + confirmation, manual builder, lock, reset. */
import { esc, $, $$ } from '../core/util.js';
import { toast, confirmDialog, modal, openFormSafe } from './forms.js';
import * as api from './api.js';
import { generateGrouped, generateUngrouped, summarize, validateSchedule, splitSizes } from './scheduler.js';
import { statusBadge, attempt, empty, nameMap, fmtWhen, toLocalInput, selectOptions } from './ui.js';

const PENDING = new Map(); // catId -> generated (not yet saved) schedule

export async function renderSchedule(el, S, reload) {
  const st = await api.loadStructure(S.cat.id);
  const names = nameMap(S.teams), cat = S.cat, cp = S.cp;
  const finalized = cat.schedule_status === 'finalized';
  const league = st.matches.filter((m) => m.stage === 'league');
  const completed = league.filter((m) => m.status === 'completed').length;
  const gname = new Map(st.groups.map((g) => [g.id, g.name]));
  if (!cp.manage) { el.innerHTML = `<div class="banner banner-info">Only organisers can change schedules.</div>${scheduleList(league, st, names, gname, false)}`; return; }

  const resetBtn = `<button type="button" class="btn btn-danger btn-sm" id="resetS">Reset schedule…</button>`;
  const resetFlow = () => confirmReset(S, league.length, completed, reload);

  /* ---------- finalized ---------- */
  if (finalized) {
    el.innerHTML = `<div class="banner banner-info"><div><b>Schedule finalized.</b> Pairings, rounds and groups are locked. You can still reschedule match times and enter marks.
      To change pairings you must reset the schedule${completed ? ` (this deletes ${completed} recorded result${completed === 1 ? '' : 's'})` : ''}.</div></div>
      <section class="card"><div class="card-head"><h3>Match schedule</h3>${resetBtn}</div><div class="card-pad">${scheduleList(league, st, names, gname, true)}</div></section>`;
    $('#resetS', el).onclick = resetFlow; bindReschedule(el, league, reload); return;
  }

  /* ---------- automatic ---------- */
  if (cat.mode === 'automatic') {
    const n = S.teams.length, pending = PENDING.get(cat.id);
    const rule = cat.use_groups
      ? (n >= 2 ? `${n} teams → ${splitSizes(n, cat.even_group_count).join(' + ')} (${n % 2 ? 'odd count: one group' : `even count: ${cat.even_group_count} group${cat.even_group_count === 1 ? '' : 's'}`}), full round robin inside each group.` : 'Add at least 2 teams.')
      : `One combined pool, ${cat.rounds_requested ?? '?'} round${cat.rounds_requested === 1 ? '' : 's'}. Repeat opponents are avoided as far as possible.`;
    el.innerHTML = `<section class="card card-pad"><h3>Automatic schedule</h3><p>${esc(rule)}</p>
      <div class="trn-actions"><button type="button" class="btn btn-primary" id="gen" ${n < 2 ? 'disabled' : ''}>${pending ? 'Regenerate schedule' : 'Generate schedule'}</button>
      ${league.length ? resetBtn.replace('Reset schedule…', 'Discard saved draft…') : ''}</div></section>
      ${pending ? previewHTML(pending, S.teams, cat) : ''}
      ${league.length && !pending ? `<section class="card"><div class="card-head"><h3>Saved draft schedule</h3><button type="button" class="btn btn-primary btn-sm" id="finSaved">Finalize schedule</button></div><div class="card-pad">${scheduleList(league, st, names, gname, false)}</div></section>` : ''}`;
    const gen = () => {
      const ids = S.teams.map((t) => t.id);
      const sch = cat.use_groups ? generateGrouped(ids, { evenGroups: cat.even_group_count }) : generateUngrouped(ids, Number(cat.rounds_requested));
      const rr = ids.length % 2 ? ids.length : ids.length - 1;
      const v = validateSchedule(sch, ids, { fullRoundRobin: cat.use_groups, allowRepeats: !cat.use_groups && cat.rounds_requested > rr });
      if (!v.ok) throw new Error(`The generated schedule failed validation: ${v.errors.join(' ')}`);
      PENDING.set(cat.id, sch); reload();
    };
    $('#gen', el)?.addEventListener('click', () => { try { gen(); } catch (e) { toast(e.message, 'error'); } });
    $('#resetS', el)?.addEventListener('click', resetFlow);
    $('#finSaved', el)?.addEventListener('click', async () => { if (await confirmDialog({ title: 'Finalize schedule?', message: 'Pairings will be locked. Changing them later needs an explicit reset.', confirmText: 'Finalize' })) if (await attempt(() => api.finalizeSchedule(cat.id), 'Schedule finalized.')) { await S.refresh(); reload(); } });
    if (pending) {
      const payload = { groups: pending.groups, rounds: pending.rounds };
      $('#saveDraft', el).onclick = async () => { if (await attempt(() => api.applySchedule(cat.id, payload, false), 'Draft saved.')) { PENDING.delete(cat.id); await S.refresh(); reload(); } };
      $('#review', el).onclick = () => openConfirm(S, pending, payload, reload, gen);
    }
    return;
  }

  /* ---------- manual builder ---------- */
  const rounds = st.rounds.filter((r) => r.stage === 'league');
  const members = (gid) => st.groupTeams.filter((x) => x.group_id === gid).map((x) => names.get(x.team_id));
  el.innerHTML = `<div class="banner banner-info"><div>Manual mode: you decide groups (optional), the number of rounds and every pairing. No structure is forced. When you are happy, <b>finalize</b> to lock the pairings.</div></div>
  <section class="card"><div class="card-head"><h3>Groups <small class="muted">(optional)</small></h3><button type="button" class="btn btn-sm" id="addG">Add group</button></div><div class="card-pad">
    ${st.groups.length ? st.groups.map((g) => `<div class="trn-group" data-g="${g.id}"><div><b>${esc(g.name)}</b> <span class="muted">${members(g.id).length} teams</span><div class="trn-chips">${members(g.id).map((m) => `<span class="chip">${esc(m)}</span>`).join('') || '<span class="muted">No teams assigned</span>'}</div></div>
      <div class="trn-actions"><button class="btn btn-sm" data-act="assign">Assign teams</button><button class="btn btn-sm btn-danger" data-act="delg">Delete</button></div></div>`).join('') : '<p class="muted">No groups: all teams play in one combined pool.</p>'}</div></section>
  <section class="card"><div class="card-head"><h3>Rounds</h3><form class="trn-inline" id="roundsF"><label for="rn">Number of rounds</label><input id="rn" type="number" min="1" max="60" value="${rounds.length || 3}" style="width:90px"><button class="btn btn-sm" type="submit">Create rounds</button></form></div></section>
  ${rounds.length ? rounds.map((r) => { const ms = league.filter((m) => m.round_id === r.id); return `<section class="card" data-r="${r.id}"><div class="card-head"><h3>${esc(r.name || `Round ${r.round_number}`)}</h3><div class="trn-actions">
    <button class="btn btn-sm btn-primary" data-act="addm">Add match</button><button class="btn btn-sm" data-act="addb">Add bye</button>${ms.length ? '' : '<button class="btn btn-sm btn-danger" data-act="delr">Remove round</button>'}</div></div>
    <div class="table-wrap">${ms.length ? matchTable(ms, names, gname, true) : '<p class="card-pad muted">No matches in this round yet.</p>'}</div></section>`; }).join('') : empty('Create rounds first', 'Choose how many rounds you need above.')}
  <section class="card card-pad"><div class="trn-actions"><button type="button" class="btn btn-primary" id="lockS" ${league.length ? '' : 'disabled'}>Finalize schedule…</button>${league.length ? resetBtn.replace('Reset schedule…', 'Clear all matches…') : ''}</div></section>`;

  const done = async (msg) => { if (msg) toast(msg); reload(); };
  $('#addG', el).onclick = () => openFormSafe({ title: 'Add group', fields: [{ name: 'name', label: 'Group name', required: true, span: 2, placeholder: 'Group A' }], onSubmit: async (v) => { await api.addGroup(cat.id, v.name, st.groups.length + 1); await done('Group added.'); } });
  $('#roundsF', el).onsubmit = async (e) => { e.preventDefault(); const k = Number($('#rn', el).value); if (!Number.isInteger(k) || k < 1 || k > 60) return toast('Rounds must be between 1 and 60.', 'error'); if (await attempt(async () => { const c = await api.ensureRounds(cat.id, k, rounds); if (rounds.length > k) toast('Existing extra rounds were kept — remove empty ones with “Remove round”.', 'info'); return c; }, 'Rounds ready.')) reload(); };
  $('#lockS', el)?.addEventListener('click', async () => { if (await confirmDialog({ title: 'Finalize schedule?', message: 'Pairings, rounds and groups will be locked. Changing them later needs an explicit reset with confirmation.', confirmText: 'Finalize' })) if (await attempt(() => api.finalizeSchedule(cat.id), 'Schedule finalized.')) { await S.refresh(); reload(); } });
  $('#resetS', el)?.addEventListener('click', resetFlow);

  const opt = (arr, blank) => (blank ? [{ value: '', label: blank }] : []).concat(arr);
  const tOptions = S.teams.map((t) => ({ value: t.id, label: t.name }));
  const gOptions = opt(st.groups.map((g) => ({ value: g.id, label: g.name })), 'No group');
  const nextCode = (r, gid) => { const gi = st.groups.findIndex((g) => g.id === gid); const base = `${gi >= 0 ? `G${gi + 1}-` : ''}R${r.round_number}-`; const used = new Set(st.matches.map((m) => m.match_code)); let k = 1; while (used.has(`${base}M${k}`)) k++; return { m: `${base}M${k}`, b: `${base}BYE${[...used].some((u) => u === `${base}BYE`) ? `-${k}` : ''}` }; };
  const matchForm = (r, m, bye) => ({
    title: m ? 'Edit match' : bye ? 'Add bye' : 'Add match', size: 'md', submitText: m ? 'Save' : 'Add',
    fields: [
      ...(st.groups.length ? [{ name: 'group_id', label: 'Group', type: 'select', options: gOptions, span: 2 }] : []),
      { name: 'team_a_id', label: bye ? 'Team with a bye' : 'Team A', type: 'select', options: opt(tOptions, 'Choose…'), required: true },
      ...(bye ? [] : [{ name: 'team_b_id', label: 'Team B', type: 'select', options: opt(tOptions, 'Choose…'), required: true }]),
      ...(bye ? [] : [{ name: 'scheduled_at', label: 'Date & time (optional)', type: 'datetime-local', span: 2 }]),
    ],
    values: m ? { ...m, scheduled_at: toLocalInput(m.scheduled_at) } : { group_id: '' },
    onSubmit: async (v) => {
      const codes = nextCode(r, v.group_id);
      if (m) await api.updateMatchPairing(m.id, { ...v, round_id: r.id });
      else if (bye) await api.addBye(cat.id, { ...v, round_id: r.id, match_code: codes.b });
      else await api.addMatch(cat.id, { ...v, round_id: r.id, match_code: codes.m });
      await done(m ? 'Match updated.' : bye ? 'Bye added.' : 'Match added.');
    },
  });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, rid = b.closest('[data-r]')?.dataset.r, r = rounds.find((x) => x.id === rid), g = st.groups.find((x) => x.id === b.closest('[data-g]')?.dataset.g);
    if (act === 'addm') return openFormSafe(matchForm(r, null, false));
    if (act === 'addb') return openFormSafe(matchForm(r, null, true));
    if (act === 'editm') { const m = league.find((x) => x.id === b.closest('tr').dataset.id); return openFormSafe(matchForm(r, m, m.status === 'bye')); }
    if (act === 'delm') { if (await confirmDialog({ title: 'Delete match?', message: 'This removes the match from the schedule.', confirmText: 'Delete', danger: true })) if (await attempt(() => api.deleteMatch(b.closest('tr').dataset.id), 'Match deleted.')) reload(); return; }
    if (act === 'delr') { if (await attempt(() => api.deleteRound(rid), 'Round removed.')) reload(); return; }
    if (act === 'delg') { if (await confirmDialog({ title: 'Delete group?', message: `“${g.name}” will be removed (its teams stay in the category).`, confirmText: 'Delete', danger: true })) if (await attempt(() => api.deleteGroup(g.id), 'Group deleted.')) reload(); return; }
    if (act === 'assign') {
      const cur = new Set(st.groupTeams.filter((x) => x.group_id === g.id).map((x) => x.team_id)), taken = new Map(st.groupTeams.map((x) => [x.team_id, x.group_id]));
      const m = modal({ title: `Assign teams to ${g.name}`, body: `<form id="asg"><p class="help">A team can be in one group. Ticking a team that is in another group moves it here.</p><div class="trn-checks">${S.teams.map((t) => `<label class="trn-check"><input type="checkbox" value="${t.id}" ${cur.has(t.id) ? 'checked' : ''}><span>${esc(t.name)}${taken.has(t.id) && taken.get(t.id) !== g.id ? ` <small class="muted">(in ${esc(gname.get(taken.get(t.id)))})</small>` : ''}</span></label>`).join('')}</div></form>`,
        footer: '<button type="button" class="btn" data-close>Cancel</button><button type="submit" form="asg" class="btn btn-primary">Save</button>' });
      $('#asg', m.el).onsubmit = async (ev) => { ev.preventDefault(); const ids = $$('input:checked', m.el).map((i) => i.value); if (await attempt(() => api.setGroupTeams(cat.id, g.id, ids), 'Group updated.')) { m.close(); reload(); } };
    }
  });
}

/* ------------------------------------------------------------------ helpers ---- */
function matchTable(ms, names, gname, editable) {
  return `<table class="table"><thead><tr><th>ID</th><th>Group</th><th>Match</th><th>When</th><th>Status</th>${editable ? '<th class="col-actions">Actions</th>' : ''}</tr></thead><tbody>${ms.map((m) => `<tr data-id="${m.id}"><td><code>${esc(m.match_code)}</code></td><td>${esc(gname.get(m.group_id) || '—')}</td>
    <td>${m.team_b_id ? `${esc(names.get(m.team_a_id))} <span class="muted">vs</span> ${esc(names.get(m.team_b_id))}` : `${esc(names.get(m.team_a_id))} <span class="badge badge-muted">Bye</span>`}</td><td>${fmtWhen(m.scheduled_at)}</td><td>${statusBadge(m.status)}</td>
    ${editable ? `<td class="col-actions"><button class="btn btn-sm" data-act="editm">Edit</button> <button class="btn btn-sm btn-danger" data-act="delm">Delete</button></td>` : ''}</tr>`).join('')}</tbody></table>`;
}
function scheduleList(league, st, names, gname, canResched) {
  if (!league.length) return empty('No schedule yet');
  return st.rounds.filter((r) => r.stage === 'league').map((r) => { const ms = league.filter((m) => m.round_id === r.id); return `<h4 class="trn-rh">${esc(r.name || `Round ${r.round_number}`)}</h4><div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Group</th><th>Match</th><th>When</th><th>Status</th>${canResched ? '<th class="col-actions"></th>' : ''}</tr></thead><tbody>${ms.map((m) => `<tr data-id="${m.id}"><td><code>${esc(m.match_code)}</code></td><td>${esc(gname.get(m.group_id) || '—')}</td><td>${m.team_b_id ? `${esc(names.get(m.team_a_id))} <span class="muted">vs</span> ${esc(names.get(m.team_b_id))}` : `${esc(names.get(m.team_a_id))} <span class="badge badge-muted">Bye</span>`}</td><td>${fmtWhen(m.scheduled_at)}</td><td>${statusBadge(m.status)}</td>${canResched && m.status !== 'bye' ? '<td class="col-actions"><button class="btn btn-sm" data-act="resched">Reschedule</button></td>' : canResched ? '<td></td>' : ''}</tr>`).join('')}</tbody></table></div>`; }).join('');
}
function bindReschedule(el, league, reload) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act="resched"]'); if (!b) return; const m = league.find((x) => x.id === b.closest('tr').dataset.id);
    openFormSafe({ title: `Reschedule ${m.match_code}`, fields: [{ name: 'when', label: 'Date & time (leave empty to clear)', type: 'datetime-local', span: 2 }], values: { when: toLocalInput(m.scheduled_at) }, onSubmit: async (v) => { await api.rescheduleMatch(m.id, v.when); toast('Rescheduled.'); reload(); } });
  });
}

function previewHTML(sch, teams, cat) {
  const sm = summarize(sch, teams.length), names = nameMap(teams);
  const tile = (k, v) => `<div class="trn-tile"><span>${k}</span><b>${v}</b></div>`;
  const byeTxt = sm.totalByes ? `${sm.byesPerRound} per round (${sm.totalByes} total)` : 'None';
  return `<section class="card card-pad"><h3>Schedule preview</h3><p class="muted">Nothing is saved yet. Review it, then finalize.</p>
    <div class="trn-tiles">${tile('Total teams', sm.totalTeams)}${tile('Group distribution', sm.totalGroups ? sm.groupSizes.join(' + ') : 'No groups')}${tile('Total groups', sm.totalGroups || '—')}${tile('Scheduling rounds', sm.totalRounds)}
      ${tile('Total matches', sm.totalMatches)}${tile('Matches per round', sm.matchesPerRound)}${tile('Matches per team', sm.matchesPerTeamMin === sm.matchesPerTeamMax ? sm.matchesPerTeamMax : `${sm.matchesPerTeamMin}–${sm.matchesPerTeamMax}`)}${tile('Byes', byeTxt)}</div>
    ${sch.groups.length ? sch.groups.map((g, i) => `<p><b>${esc(g.name)}</b> (${sm.perGroup[i].matches} matches, ${sm.perGroup[i].rounds} rounds): ${g.team_ids.map((t) => esc(names.get(t))).join(', ')}</p>`).join('') : ''}
    ${sm.byes.length ? `<p><b>Bye order:</b> ${sm.byes.map((b) => `R${b.round}: ${esc(names.get(b.team))}`).join(' · ')}</p>` : ''}
    ${sch.rounds.map((r) => `<h4 class="trn-rh">Round ${r.round_number}</h4><ul class="trn-list">${r.matches.map((m) => `<li><code>${esc(m.match_code)}</code> ${m.group ? `<span class="chip">${esc(m.group)}</span>` : ''} ${esc(names.get(m.team_a))} ${m.team_b ? `<span class="muted">vs</span> ${esc(names.get(m.team_b))}` : '<span class="badge badge-muted">Bye</span>'}</li>`).join('')}</ul>`).join('')}
    <div class="trn-actions"><button type="button" class="btn" id="saveDraft">Save as draft</button><button type="button" class="btn btn-primary" id="review">Review & finalize…</button></div></section>`;
}

function openConfirm(S, sch, payload, reload, regen) {
  const sm = summarize(sch, S.teams.length);
  const text = `Your tournament schedule is ready.\n\nTotal Teams: ${sm.totalTeams}\nTotal Matches: ${sm.totalMatches}\nMatches per Team: ${sm.matchesPerTeamMin === sm.matchesPerTeamMax ? sm.matchesPerTeamMax : `${sm.matchesPerTeamMin}–${sm.matchesPerTeamMax}`}\nTotal Scheduling Rounds: ${sm.totalRounds}\nMatches per Round: ${sm.matchesPerRound}\nBye per Round: ${sm.byesPerRound}${sm.totalGroups ? `\nGroups: ${sm.groupSizes.join(' + ')}` : ''}\n\nPlease review the schedule before finalizing.`;
  const m = modal({ title: 'Finalize schedule', size: 'sm', body: `<pre class="trn-confirm">${esc(text)}</pre>`,
    footer: '<button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn" id="cRegen">Regenerate Schedule</button><button type="button" class="btn btn-primary" id="cOk">I Agree &amp; Finalize</button>' });
  $('#cRegen', m.el).onclick = () => { m.close(); try { regen(); } catch (e) { toast(e.message, 'error'); } };
  $('#cOk', m.el).onclick = async (e) => { e.target.disabled = true; if (await attempt(() => api.applySchedule(S.cat.id, payload, true), 'Schedule finalized.')) { PENDING.delete(S.cat.id); m.close(); await S.refresh(); reload(); } else e.target.disabled = false; };
}

function confirmReset(S, matchCount, completed, reload) {
  const m = modal({ title: 'Reset schedule', size: 'sm', body: `<p><b>This cannot be undone.</b></p><p>All ${matchCount} match${matchCount === 1 ? '' : 'es'}, rounds and groups of “${esc(S.cat.name)}” will be deleted${completed ? `, including <b>${completed} recorded result${completed === 1 ? '' : 's'}</b> (marks and points)` : ''}. Teams are kept. The action is written to the audit log.</p>
    <div class="field"><label for="rst">Type <b>RESET</b> to confirm</label><input id="rst" autocomplete="off"></div>`,
    footer: '<button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn-danger" id="rstOk" disabled>Reset schedule</button>' });
  $('#rst', m.el).addEventListener('input', (e) => { $('#rstOk', m.el).disabled = e.target.value.trim() !== 'RESET'; });
  $('#rstOk', m.el).onclick = async () => { if (await attempt(() => api.resetSchedule(S.cat.id), 'Schedule reset.')) { PENDING.delete(S.cat.id); m.close(); await S.refresh(); reload(); } };
}
