/* Tournament dashboard: statistics, searchable list, create / edit / publish / archive. */
import { esc, fmtDate, debounce, $, $$ } from '../core/util.js';
import { icon } from '../core/icons.js';
import { toast, confirmDialog, openFormSafe } from './forms.js';
import { PUBLIC_SITE_URL } from '../config.js';
import * as api from './api.js';
import { statusBadge, attempt, empty, fail } from './ui.js';

export const tournamentFields = (cp, creating) => [
  { name: 'name', label: 'Tournament name', required: true, span: 2 },
  { name: 'description', label: 'Description', type: 'textarea', span: 2, help: 'Shown on the public tournament page.' },
  { name: 'tournament_date', label: 'Start date', type: 'date', required: true },
  { name: 'end_date', label: 'End date (optional)', type: 'date' },
  { name: 'competition_info', label: 'Registration / competition information', type: 'textarea', span: 2, help: 'Optional: rules, venue, registration details.' },
  { name: 'status', label: 'Status', type: 'select', options: [['draft', 'Draft'], ['upcoming', 'Upcoming'], ['ongoing', 'Ongoing'], ['completed', 'Completed'], ['archived', 'Archived']].map(([value, label]) => ({ value, label })) },
  ...(cp.publish ? [{ name: 'is_published', label: 'Publish on the public website', type: 'toggle', help: 'Only published tournaments (status Upcoming, Ongoing or Completed) are visible to visitors.' }] : []),
  { name: 'points_win', label: 'Points for a win', type: 'number', max: 20 },
  { name: 'points_draw', label: 'Points for a draw (each team)', type: 'number', max: 20 },
  { name: 'points_loss', label: 'Points for a loss', type: 'number', max: 20 },
  { name: 'allow_draws', label: 'Allow drawn matches (equal marks)', type: 'toggle', help: 'If off, equal marks are rejected when entering a result.' },
  ...(creating ? [{ name: 'categories', label: 'Competition categories', type: 'textarea', span: 2, rows: 3, placeholder: 'College Category\nSchool Category', help: 'One per line. You can add or change categories later; each gets its own format.' }] : []),
];
export const DEFAULTS = { status: 'draft', points_win: 2, points_draw: 1, points_loss: 0, allow_draws: true, is_published: false };

export async function renderDashboard(root, ctx, admin, cp) {
  root.innerHTML = '<div class="skeleton-list" aria-busy="true"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>';
  let list;
  try { list = await api.listTournaments(); } catch (e) { root.innerHTML = fail(e); $('[data-retry]', root).onclick = () => ctx.rerender(); return; }
  const by = (s) => list.filter((t) => t.status === s).length;
  const sum = (k) => list.reduce((a, t) => a + t[k], 0);
  const stat = (ic, label, v, tone = 'orange') => `<div class="stat tone-${tone}"><span class="stat-ic">${icon(ic, 22)}</span><div><p>${label}</p><strong>${v}</strong></div></div>`;
  let q = '', st = 'all';
  root.innerHTML = `
  <section class="stat-grid" aria-label="Tournament statistics">
    ${stat('trophy', 'Total tournaments', list.length)}${stat('calendar', 'Upcoming', by('upcoming'), 'brown')}${stat('activity', 'Ongoing', by('ongoing'), 'red')}${stat('check', 'Completed', by('completed'), 'muted')}
    ${stat('layers', 'Total categories', sum('categories'), 'brown')}${stat('users', 'Total teams', sum('teams'))}${stat('file', 'Total matches', sum('matches'), 'red')}${stat('check', 'Completed matches', sum('completed'), 'muted')}
  </section>
  <section class="card">
    <div class="card-head"><div class="toolbar"><label class="search"><span class="sr-only">Search tournaments</span>${icon('search', 16)}<input type="search" id="trnQ" placeholder="Search tournaments…"></label>
      <select id="trnSt" aria-label="Filter by status"><option value="all">All statuses</option>${['draft', 'upcoming', 'ongoing', 'completed', 'archived'].map((s) => `<option value="${s}">${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select></div>
      ${cp.manage ? `<button type="button" class="btn btn-primary" id="trnNew">${icon('plus', 16)} Create tournament</button>` : ''}</div>
    <div class="table-wrap" id="trnTable"></div>
  </section>`;

  const draw = () => {
    const rows = list.filter((t) => (st === 'all' || t.status === st) && t.name.toLowerCase().includes(q));
    $('#trnTable', root).innerHTML = !list.length ? empty('No tournaments yet', cp.manage ? 'Create your first tournament to get started.' : 'An organiser has not created any tournament yet.')
      : !rows.length ? empty('No tournament matches your search', 'Try another word or clear the status filter.')
      : `<table class="table"><thead><tr><th>Tournament</th><th>Date</th><th>Status</th><th>Categories</th><th>Teams</th><th>Matches</th><th class="col-actions">Actions</th></tr></thead><tbody>${rows.map((t) => `
        <tr data-id="${t.id}"><td><b>${esc(t.name)}</b></td><td>${fmtDate(t.tournament_date)}</td>
        <td>${statusBadge(t.status)} ${t.is_published ? '<span class="badge badge-success">Published</span>' : '<span class="badge badge-muted">Not public</span>'}</td>
        <td>${t.categories}</td><td>${t.teams}</td><td>${t.completed}/${t.matches}</td>
        <td class="col-actions"><div class="trn-actions">
          ${t.is_published ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="${esc(PUBLIC_SITE_URL)}/tournament.html?t=${t.id}">View</a>` : `<button class="btn btn-sm" disabled title="Publish the tournament to view it on the website">View</button>`}
          ${cp.manage ? `<button class="btn btn-sm" data-act="edit">Edit</button>` : ''}
          <button class="btn btn-sm btn-primary" data-act="manage">Manage</button>
          ${cp.publish ? `<button class="btn btn-sm" data-act="publish">${t.is_published ? 'Unpublish' : 'Publish'}</button>` : ''}
          ${cp.manage && t.status !== 'archived' ? `<button class="btn btn-sm" data-act="archive">Archive</button>` : ''}
        </div></td></tr>`).join('')}</tbody></table>`;
  };
  draw();
  $('#trnQ', root).addEventListener('input', debounce((e) => { q = e.target.value.trim().toLowerCase(); draw(); }, 120));
  $('#trnSt', root).addEventListener('change', (e) => { st = e.target.value; draw(); });

  $('#trnNew', root)?.addEventListener('click', () => openFormSafe({
    title: 'Create tournament', size: 'lg', fields: tournamentFields(cp, true), values: DEFAULTS, submitText: 'Create tournament',
    onSubmit: async (v) => {
      const t = await api.createTournament(v, String(v.categories || '').split('\n'));
      if (v.is_published && cp.publish) await api.setPublished(t.id, true);
      toast('Tournament created. Add teams and a schedule next.'); ctx.navigate(`tournament/${t.id}`);
    } }));

  $('#trnTable', root).addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const t = list.find((x) => x.id === b.closest('tr').dataset.id), act = b.dataset.act;
    if (act === 'manage') return ctx.navigate(`tournament/${t.id}`);
    if (act === 'edit') return openFormSafe({ title: 'Edit tournament', size: 'lg', fields: tournamentFields(cp, false), values: t, onSubmit: async (v) => {
      await api.updateTournament(t.id, v); if (cp.publish && !!v.is_published !== t.is_published) await api.setPublished(t.id, !!v.is_published); toast('Tournament updated.'); ctx.rerender(); } });
    if (act === 'publish') {
      const on = !t.is_published;
      if (on && !['upcoming', 'ongoing', 'completed'].includes(t.status)) return toast('Set the status to Upcoming, Ongoing or Completed first — visitors never see Draft or Archived tournaments.', 'error');
      if (await confirmDialog({ title: on ? 'Publish tournament?' : 'Unpublish tournament?', message: on ? `“${t.name}” will become visible on the public website.` : `“${t.name}” will disappear from the public website.`, confirmText: on ? 'Publish' : 'Unpublish' }))
        if (await attempt(() => api.setPublished(t.id, on), on ? 'Published.' : 'Unpublished.')) ctx.rerender();
    }
    if (act === 'archive' && await confirmDialog({ title: 'Archive tournament?', message: `“${t.name}” will be hidden from the public website and become read-only. Nothing is deleted.`, confirmText: 'Archive', danger: true }))
      if (await attempt(() => api.archiveTournament(t.id), 'Archived.')) ctx.rerender();
  });
}
