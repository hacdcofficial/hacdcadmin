/* Manage one tournament: tabs for overview, categories, teams, schedule, marks, standings, qualification, finals, audit. */
import { esc, fmtDate, $, $$ } from '../core/util.js';
import { toast, confirmDialog, tabs, openFormSafe } from './forms.js';
import * as api from './api.js';
import { statusBadge, attempt, empty, fail, catBar, bindCatBar, cap } from './ui.js';
import { tournamentFields } from './view-dashboard.js';
import { renderSchedule } from './view-schedule.js';
import { renderMatches, renderStandings } from './view-matches.js';
import { renderQualification, renderFinal } from './view-finals.js';
import { PUBLIC_SITE_URL } from '../config.js';

const TABS = [
  { key: 'overview', label: 'Overview', icon: 'home' }, { key: 'categories', label: 'Categories', icon: 'layers' },
  { key: 'teams', label: 'Teams', icon: 'users' }, { key: 'schedule', label: 'Schedule', icon: 'calendar' },
  { key: 'matches', label: 'Matches & marks', icon: 'check' }, { key: 'standings', label: 'Point table', icon: 'trophy' },
  { key: 'qualification', label: 'Qualification', icon: 'sparkle' }, { key: 'final', label: 'Final results', icon: 'trophy' },
  { key: 'audit', label: 'Audit log', icon: 'history' },
];
const NEEDS_CAT = new Set(['teams', 'schedule', 'matches', 'standings', 'qualification', 'final']);

export async function renderManage(root, ctx, id, admin, cp) {
  root.innerHTML = '<div class="skeleton-list" aria-busy="true"><div class="sk"></div><div class="sk"></div></div>';
  const S = { id, admin, cp, t: null, cats: [], catId: null, cat: null, teams: [], ctx };
  try { [S.t, S.cats] = await Promise.all([api.getTournament(id), api.listCategories(id)]); }
  catch (e) { root.innerHTML = `${fail(e)}<p><a href="#/tournament">← Back to tournaments</a></p>`; $('[data-retry]', root).onclick = () => ctx.rerender(); return; }
  S.catId = S.cats[0]?.id || null;

  const head = () => `<div class="card card-pad trn-head"><div><a href="#/tournament" class="muted">← All tournaments</a><h2>${esc(S.t.name)}</h2>
    <p>${statusBadge(S.t.status)} ${S.t.is_published ? '<span class="badge badge-success">Published</span>' : '<span class="badge badge-muted">Not public</span>'} <span class="muted">${fmtDate(S.t.tournament_date)}${S.t.end_date ? ` – ${fmtDate(S.t.end_date)}` : ''}</span></p></div>
    <div class="trn-actions">${S.t.is_published ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="${esc(PUBLIC_SITE_URL)}/tournament.html?t=${S.t.id}">View public page</a>` : ''}</div></div>`;
  root.innerHTML = `<div id="trnHead">${head()}</div><div id="trnTabs"></div>`;

  const refresh = async () => { [S.t, S.cats] = await Promise.all([api.getTournament(id), api.listCategories(id)]); if (!S.cats.find((c) => c.id === S.catId)) S.catId = S.cats[0]?.id || null; $('#trnHead', root).innerHTML = head(); };
  S.refresh = refresh;

  // tabs() fires onChange synchronously for the first tab, so `t` must exist before tabs() returns.
  let tabCtl = null;
  const t = { show: (k) => tabCtl.show(k) };
  tabCtl = tabs($('#trnTabs', root), TABS, {
    initial: sessionStorage.getItem(`trn-tab-${id}`) || 'overview',
    onChange: async (key, panel) => {
      try { sessionStorage.setItem(`trn-tab-${id}`, key); } catch { /* ignore */ }
      const load = async () => {
        S.cat = S.cats.find((c) => c.id === S.catId) || null;
        panel.innerHTML = '<div class="skeleton-list" aria-busy="true"><div class="sk"></div><div class="sk"></div></div>';
        try {
          if (NEEDS_CAT.has(key)) {
            if (!S.cat) { panel.innerHTML = empty('Add a category first', 'Categories (for example College and School) hold the teams, schedule and point table.'); return; }
            S.teams = await api.listTeams(S.cat.id);
          }
          const body = document.createElement('div');
          panel.innerHTML = NEEDS_CAT.has(key) ? catBar(S) : '';
          panel.append(body);
          bindCatBar(panel, S, load);
          const view = { overview, categories, teams, schedule: renderSchedule, matches: renderMatches, standings: renderStandings, qualification: renderQualification, final: renderFinal, audit }[key];
          await view(body, S, load, t);
        } catch (e) { console.error(e); panel.innerHTML = fail(e); $('[data-retry]', panel)?.addEventListener('click', load); }
      };
      await load();
    },
  });
}

/* ------------------------------------------------------------------ overview ---- */
async function overview(el, S, reload, t) {
  const [teams, ...structs] = await Promise.all([api.listTeamsForCategories(S.cats.map((c) => c.id)), ...S.cats.map((c) => api.loadStructure(c.id))]);
  const step = (n, label, done, hint, tab) => `<li class="trn-step ${done ? 'done' : ''}"><span>${done ? '✓' : n}</span><div><b>${label}</b><small>${hint}</small></div><button type="button" class="btn btn-sm" data-go="${tab}">Open</button></li>`;
  const nTeams = teams.length, hasSchedule = structs.some((s) => s.matches.length), finalized = S.cats.some((c) => c.schedule_status === 'finalized');
  const played = structs.reduce((a, s) => a + s.matches.filter((m) => m.status === 'completed').length, 0);
  const quals = (await Promise.all(S.cats.map((c) => api.listQualifications(c.id)))).flat().length;
  const finals = (await Promise.all(S.cats.map((c) => api.getFinalResult(c.id)))).filter((f) => f?.is_published).length;
  const rows = S.cats.map((c, i) => `<tr><td><b>${esc(c.name)}</b></td><td>${c.mode === 'automatic' ? `Automatic · ${c.use_groups ? 'groups' : `${c.rounds_requested || '?'} rounds`}` : 'Manual'}</td><td>${teams.filter((x) => x.category_id === c.id).length}</td><td>${structs[i].matches.filter((m) => m.status !== 'bye').length}</td><td>${c.schedule_status === 'finalized' ? 'Finalized' : structs[i].matches.length ? 'Draft' : 'Not started'}</td></tr>`).join('');
  el.innerHTML = `<div class="grid-2"><section class="card card-pad"><h3>Workflow</h3><ol class="trn-steps">
      ${step(1, 'Categories', S.cats.length > 0, `${S.cats.length} categor${S.cats.length === 1 ? 'y' : 'ies'}`, 'categories')}
      ${step(2, 'Teams', nTeams > 0, `${nTeams} team${nTeams === 1 ? '' : 's'}`, 'teams')}
      ${step(3, 'Schedule', finalized, hasSchedule ? (finalized ? 'Finalized' : 'Draft saved — finalize it') : 'Not generated yet', 'schedule')}
      ${step(4, 'Marks', played > 0, `${played} result${played === 1 ? '' : 's'} entered`, 'matches')}
      ${step(5, 'Qualification', quals > 0, quals ? `${quals} team selection${quals === 1 ? '' : 's'}` : 'Chosen by the organiser', 'qualification')}
      ${step(6, 'Final results', finals > 0, finals ? 'Published' : 'Not published', 'final')}</ol></section>
    <section class="card card-pad"><h3>Tournament</h3><dl class="dl"><dt>Status</dt><dd>${statusBadge(S.t.status)}</dd><dt>Visibility</dt><dd>${S.t.is_published ? 'Published on the website' : 'Not public'}</dd>
      <dt>Points</dt><dd>Win ${S.t.points_win} · Draw ${S.t.points_draw} · Loss ${S.t.points_loss}</dd><dt>Draws</dt><dd>${S.t.allow_draws ? 'Allowed' : 'Not allowed'}</dd>
      <dt>Your access</dt><dd>${esc(cap(S.admin.role))}${S.cp.publish ? ' · can publish' : ''}</dd></dl>
      <div class="trn-actions">${S.cp.manage ? '<button type="button" class="btn btn-sm" id="editT">Edit details</button>' : ''}${S.cp.publish ? `<button type="button" class="btn btn-sm" id="pubT">${S.t.is_published ? 'Unpublish' : 'Publish'}</button>` : ''}</div>
      ${S.t.description ? `<p class="muted">${esc(S.t.description)}</p>` : ''}</section></div>
    <section class="card"><div class="table-wrap">${rows ? `<table class="table"><thead><tr><th>Category</th><th>Format</th><th>Teams</th><th>Matches</th><th>Schedule</th></tr></thead><tbody>${rows}</tbody></table>` : empty('No categories yet', 'Add College / School categories in the Categories tab.')}</div></section>`;
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) t.show(b.dataset.go); });
  $('#editT', el)?.addEventListener('click', () => openFormSafe({ title: 'Edit tournament', size: 'lg', fields: tournamentFields(S.cp, false).filter((f) => f.name !== 'is_published'), values: S.t, onSubmit: async (v) => { await api.updateTournament(S.id, v); toast('Saved.'); await S.refresh(); reload(); } }));
  $('#pubT', el)?.addEventListener('click', async () => {
    const on = !S.t.is_published;
    if (on && !['upcoming', 'ongoing', 'completed'].includes(S.t.status)) return toast('Set the status to Upcoming, Ongoing or Completed before publishing.', 'error');
    if (await confirmDialog({ title: on ? 'Publish tournament?' : 'Unpublish tournament?', message: on ? 'Visitors will see this tournament on the website.' : 'The tournament will be hidden from the website.', confirmText: on ? 'Publish' : 'Unpublish' }))
      if (await attempt(() => api.setPublished(S.id, on), on ? 'Published.' : 'Unpublished.')) { await S.refresh(); reload(); }
  });
}

/* ---------------------------------------------------------------- categories ---- */
const catFields = [
  { name: 'name', label: 'Category name', required: true, span: 2, placeholder: 'College Category' },
  { name: 'mode', label: 'Tournament mode', type: 'select', options: [{ value: 'manual', label: 'Manual — organiser builds groups, rounds and pairings' }, { value: 'automatic', label: 'Automatic — system generates the schedule' }], span: 2 },
  { name: 'use_groups', label: 'Use a group system', type: 'toggle', show: (v) => v.mode === 'automatic', help: 'Odd team count → one group. Even team count → equal groups (see below).' },
  { name: 'even_group_count', label: 'Groups for an even team count', type: 'number', max: 8, show: (v) => v.mode === 'automatic' && v.use_groups, help: 'Default 2 (e.g. 8 teams → 4 + 4). Change it if the format changes.' },
  { name: 'rounds_requested', label: 'Number of rounds', type: 'number', max: 60, show: (v) => v.mode === 'automatic' && !v.use_groups, help: 'Required without groups. Repeat opponents are avoided as far as possible.' },
  { name: 'allow_rematch', label: 'Allow the same pairing more than once', type: 'toggle', show: (v) => v.mode === 'manual', help: 'Off by default: duplicate league pairings are rejected.' },
];
async function categories(el, S, reload) {
  const teams = await api.listTeamsForCategories(S.cats.map((c) => c.id));
  el.innerHTML = `<section class="card"><div class="card-head"><h3>Categories</h3>${S.cp.manage ? '<button type="button" class="btn btn-primary btn-sm" id="addCat">Add category</button>' : ''}</div><div class="table-wrap">
    ${S.cats.length ? `<table class="table"><thead><tr><th>Name</th><th>Format</th><th>Teams</th><th>Schedule</th><th class="col-actions">Actions</th></tr></thead><tbody>${S.cats.map((c) => `<tr data-id="${c.id}"><td><b>${esc(c.name)}</b></td>
      <td>${c.mode === 'automatic' ? `Automatic · ${c.use_groups ? `with groups (even → ${c.even_group_count})` : `no groups · ${c.rounds_requested ?? '?'} rounds`}` : `Manual${c.allow_rematch ? ' · rematches allowed' : ''}`}</td>
      <td>${teams.filter((t) => t.category_id === c.id).length}</td><td>${c.schedule_status === 'finalized' ? 'Finalized' : 'Draft'}</td>
      <td class="col-actions">${S.cp.manage ? '<button class="btn btn-sm" data-act="edit">Edit</button> <button class="btn btn-sm btn-danger" data-act="del">Delete</button>' : ''}</td></tr>`).join('')}</tbody></table>` : empty('No categories', 'Add a category such as “College Category” or “School Category”.')}</div></section>`;
  const form = (c) => ({ title: c ? 'Edit category' : 'Add category', fields: catFields, values: c || { mode: 'manual', use_groups: false, even_group_count: 2 },
    onSubmit: async (v) => { if (c) await api.updateCategory(c.id, v); else await api.createCategory(S.id, v); toast('Saved.'); await S.refresh(); reload(); } });
  $('#addCat', el)?.addEventListener('click', () => openFormSafe(form(null)));
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const c = S.cats.find((x) => x.id === b.closest('tr').dataset.id);
    if (b.dataset.act === 'edit') {
      if (c.schedule_status === 'finalized') toast('The schedule is finalized: the format can still be edited, but it will not change existing pairings.', 'info');
      return openFormSafe(form(c));
    }
    if (await confirmDialog({ title: 'Delete category?', message: `“${c.name}” and its teams will be removed. A category that still has matches cannot be deleted — reset its schedule first.`, confirmText: 'Delete', danger: true }))
      if (await attempt(() => api.deleteCategory(c.id), 'Category deleted.')) { await S.refresh(); reload(); }
  });
}

/* --------------------------------------------------------------------- teams ---- */
async function teams(el, S, reload) {
  let q = '';
  el.innerHTML = `<section class="card"><div class="card-head"><div class="toolbar"><label class="search"><span class="sr-only">Search teams</span><input type="search" id="tq" placeholder="Search teams…"></label><span class="muted" id="tcount"></span></div>
    ${S.cp.manage ? '<div class="trn-actions"><button type="button" class="btn btn-sm" id="bulkT">Add several</button><button type="button" class="btn btn-primary btn-sm" id="addT">Add team</button></div>' : ''}</div><div class="table-wrap" id="tt"></div></section>`;
  const draw = () => {
    const rows = S.teams.filter((t) => t.name.toLowerCase().includes(q));
    $('#tcount', el).textContent = `${S.teams.length} team${S.teams.length === 1 ? '' : 's'}`;
    $('#tt', el).innerHTML = !S.teams.length ? empty('No teams in this category yet', 'Add teams one by one or paste a list.') : !rows.length ? empty('No team matches your search') :
      `<table class="table"><thead><tr><th>Team</th><th>Logo</th><th class="col-actions">Actions</th></tr></thead><tbody>${rows.map((t) => `<tr data-id="${t.id}"><td><b>${esc(t.name)}</b></td><td>${t.logo_url ? `<img class="trn-logo" src="${esc(t.logo_url)}" alt="" loading="lazy">` : '—'}</td>
      <td class="col-actions">${S.cp.manage ? '<button class="btn btn-sm" data-act="edit">Edit</button> <button class="btn btn-sm btn-danger" data-act="del">Delete</button>' : ''}</td></tr>`).join('')}</tbody></table>`;
  };
  draw();
  $('#tq', el).addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); draw(); });
  const fields = [{ name: 'name', label: 'Team name', required: true, span: 2 }, { name: 'logo_url', label: 'Logo link (optional, https://…)', type: 'url', span: 2 }];
  const done = async (m) => { toast('Saved.'); reload(); };
  $('#addT', el)?.addEventListener('click', () => openFormSafe({ title: `Add team to ${S.cat.name}`, fields, onSubmit: async (v) => { await api.addTeam(S.cat.id, v); await done(); } }));
  $('#bulkT', el)?.addEventListener('click', () => openFormSafe({ title: `Add several teams to ${S.cat.name}`, fields: [{ name: 'names', label: 'Team names (one per line)', type: 'textarea', rows: 8, required: true, span: 2 }],
    onSubmit: async (v) => { await api.addTeams(S.cat.id, String(v.names).split('\n')); await done(); } }));
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const t = S.teams.find((x) => x.id === b.closest('tr').dataset.id);
    if (b.dataset.act === 'edit') return openFormSafe({ title: 'Edit team', fields, values: t, onSubmit: async (v) => { await api.updateTeam(t.id, v); await done(); } });
    if (await confirmDialog({ title: 'Delete team?', message: `“${t.name}” will be removed. Teams that already have matches or results cannot be deleted.`, confirmText: 'Delete', danger: true }))
      if (await attempt(() => api.deleteTeam(t.id), 'Team deleted.')) reload();
  });
}

/* --------------------------------------------------------------------- audit ---- */
async function audit(el, S) {
  const rows = await api.listAudit(S.id);
  const brief = (r) => { const d = r.details || {}; if (d.new?.score_a != null) return `${d.match_code || ''}: ${d.old?.score_a != null ? `${d.old.score_a}–${d.old.score_b} → ` : ''}${d.new.score_a}–${d.new.score_b}`; if (d.matches != null || d.rounds != null) return `rounds ${d.rounds ?? '—'}, matches ${d.matches ?? d.matches_deleted ?? '—'}${d.results_lost != null ? `, results lost ${d.results_lost}` : ''}`; const keys = Object.keys(d.new || d.old || {}).filter((k) => !/_at$|^id$/.test(k)).slice(0, 4); return keys.join(', '); };
  el.innerHTML = `<section class="card"><div class="card-head"><h3>Audit log</h3><span class="muted">Latest ${rows.length} changes</span></div><div class="table-wrap">${rows.length ? `<table class="table"><thead><tr><th>When</th><th>Action</th><th>Item</th><th>Details</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${new Date(r.at).toLocaleString('en-GB')}</td><td><b>${esc(cap(r.action))}</b></td><td>${esc(String(r.entity).replace('tournament_', ''))}</td><td>${esc(brief(r))}</td></tr>`).join('')}</tbody></table>` : empty('No activity yet', S.cp.manage ? '' : 'Only organisers can view the audit log.')}</div></section>`;
}
