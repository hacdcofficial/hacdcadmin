import { esc, raw, fmtDate, fmtTime, sanitizeHtml, str } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can, session } from '../core/session.js';
import { activityService, revisionsService, ALL_SERVICES, logActivity } from '../services/index.js';
import { dataTable, rowAct } from '../components/table.js';
import { badge, modal, toast, confirmDialog } from '../components/ui.js';
import { MODULES } from '../core/modules.js';

export async function activity(root) {
  const users = [...new Set((await activityService.all()).map((a) => a.user))];
  const mods = [...new Set((await activityService.all()).map((a) => a.module))];
  root.innerHTML = '<div class="card"><div class="card-pad" data-t></div></div>';
  dataTable(root.querySelector('[data-t]'), { service: activityService, pageSize: 10, searchKeys: ['user', 'description', 'module'], sort: { key: 'at', dir: 'desc' }, searchPlaceholder: 'Search activity…',
    filters: [{ key: 'user', label: 'User', options: users }, { key: 'module', label: 'Module', options: mods }, { key: 'action', label: 'Action', options: ['create', 'update', 'delete', 'publish', 'unpublish', 'restore'] }],
    columns: [{ key: 'user', label: 'User', sortable: true }, { key: 'action', label: 'Action', render: (a) => badge(a.action) }, { key: 'module', label: 'Module', sortable: true }, { key: 'at', label: 'Date', sortable: true, render: (a) => fmtDate(a.at) }, { key: 'time', label: 'Time', render: (a) => fmtTime(a.at) }, { key: 'description', label: 'Description' }] });
}

const PRETTY = (v) => (v == null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));
export async function revisions(root) {
  root.innerHTML = '<div class="card"><div class="card-pad" data-t></div></div>';
  dataTable(root.querySelector('[data-t]'), { service: revisionsService, pageSize: 8, searchKeys: ['title', 'type', 'by'], sort: { key: 'at', dir: 'desc' }, searchPlaceholder: 'Search revisions…',
    filters: [{ key: 'type', label: 'Content type', options: ['notices', 'pages', 'events'] }],
    columns: [{ key: 'title', label: 'Content', render: (r) => raw(`<div class="cell-title"><strong>${esc(r.title)}</strong><small>${esc(r.type)}</small></div>`) }, { key: 'version', label: 'Version', sortable: true, render: (r) => `v${r.version}` }, { key: 'by', label: 'Modified by' }, { key: 'at', label: 'Modified', sortable: true, render: (r) => `${fmtDate(r.at)} ${fmtTime(r.at)}` }],
    rowActions: (r) => [
      rowAct('prev', 'Preview version', 'eye', () => modal({ title: `${r.title} · v${r.version}`, size: 'lg', body: raw(`<dl class="dl">${Object.entries(r.snapshot).filter(([k]) => k !== 'id').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${k === 'content' ? sanitizeHtml(v) : esc(PRETTY(v)).slice(0, 400)}</dd>`).join('')}</dl>`) })),
      rowAct('restore', 'Restore this version', 'restore', async (_, refresh) => {
        if (!(await confirmDialog({ title: 'Restore this version?', message: `“${r.title}” (v${r.version}) will replace the current content. The current content is saved as a new revision first.`, confirmText: 'Restore' }))) return;
        const svc = ALL_SERVICES[r.type]; if (!(await svc.get(r.entityId))) return toast('The original item no longer exists.', 'error');
        await svc.update(r.entityId, r.snapshot, { action: 'restore' }); toast('Version restored.'); refresh();
      }, { hidden: !can('revisions', 'manage') && !can('revisions', 'edit') }),
    ] });
}
