import { esc, raw, html } from '../core/util.js';
import { crudPage } from '../components/crud.js';
import { badge, modal, toast, sortable, gripHandle, confirmDialog } from '../components/ui.js';
import { rowAct } from '../components/table.js';
import { committeesService, membersService } from '../services/index.js';
import { can } from '../core/session.js';

async function manageMembers(com, refresh) {
  const all = await membersService.all();
  const mine = all.filter((m) => m.committeeId === com.id).sort((a, b) => a.displayOrder - b.displayOrder);
  const others = all.filter((m) => m.committeeId !== com.id);
  const m = modal({ title: `Members: ${com.name}`, size: 'lg', body: '<div class="split"><div><h4>In this committee <small class="muted">(drag to reorder)</small></h4><ul class="slist" id="inCom"></ul></div><div><h4>Add existing member</h4><ul class="slist" id="outCom"></ul></div></div>', footer: '<button type="button" class="btn" data-close>Done</button>' });
  const draw = async () => {
    const cur = (await membersService.all()); const a = cur.filter((x) => x.committeeId === com.id).sort((x, y) => x.displayOrder - y.displayOrder); const b = cur.filter((x) => x.committeeId !== com.id);
    m.el.querySelector('#inCom').innerHTML = a.map((x) => `<li class="srow" data-id="${x.id}">${gripHandle()}<span><b>${esc(x.fullName)}</b><small>${esc(x.designation)}</small></span><button type="button" class="btn btn-sm btn-ghost" data-rm="${x.id}">Remove</button></li>`).join('') || '<li class="muted">No members yet.</li>';
    m.el.querySelector('#outCom').innerHTML = b.map((x) => `<li class="srow"><span><b>${esc(x.fullName)}</b><small>${esc(x.designation)} · ${x.committeeYear ?? ''}</small></span><button type="button" class="btn btn-sm" data-add="${x.id}">Add</button></li>`).join('') || '<li class="muted">All members are already here.</li>';
  };
  await draw();
  sortable(m.el.querySelector('#inCom'), { item: '.srow', handle: '[data-grip]', onEnd: async (ids) => { for (const [i, id] of ids.entries()) await membersService.update(id, { displayOrder: i + 1 }, { silent: true }); toast('Order saved.'); } });
  m.el.addEventListener('click', async (e) => {
    const add = e.target.closest('[data-add]'); const rm = e.target.closest('[data-rm]');
    if (add) { const n = (await membersService.all()).filter((x) => x.committeeId === com.id).length; await membersService.update(add.dataset.add, { committeeId: com.id, committeeYear: com.year, status: com.status === 'current' ? 'current' : 'past', displayOrder: n + 1 }); await draw(); }
    if (rm) { await membersService.update(rm.dataset.rm, { committeeId: '', committeeYear: null, status: 'past' }); await draw(); }
  });
  m.el.addEventListener('close', refresh);
}

export default crudPage({
  module: 'committees', service: committeesService, singular: 'Committee', titleKey: 'name', pageSize: 10, searchKeys: ['name'], sort: { key: 'year', dir: 'desc' },
  filters: [{ key: 'status', label: 'Status', options: ['current', 'past', 'archived'] }],
  columns: [{ key: 'year', label: 'Year', sortable: true }, { key: 'name', label: 'Committee', sortable: true }, { key: 'status', label: 'Status', render: (c) => badge(c.status) }],
  defaults: () => ({ year: new Date().getFullYear(), status: 'past' }),
  fields: [{ name: 'name', label: 'Committee name', required: true, span: 2 }, { name: 'year', label: 'Year', type: 'number', min: 1990, required: true }, { name: 'status', label: 'Status', type: 'select', options: ['current', 'past', 'archived'], help: 'Use “Set current” on the list to make this the only current committee.' }, { name: 'description', label: 'Description', type: 'textarea', span: 2 }],
  extraActions: (c, refresh) => [
    rowAct('members', 'Manage members', 'users', () => manageMembers(c, refresh)),
    rowAct('current', 'Set as current committee', 'star', async () => { for (const x of await committeesService.all()) if (x.status === 'current' && x.id !== c.id) await committeesService.update(x.id, { status: 'past' }, { silent: true }); await committeesService.update(c.id, { status: 'current' }); for (const m of await membersService.all()) if (m.committeeId) await membersService.update(m.id, { status: m.committeeId === c.id ? 'current' : 'past' }, { silent: true }); toast('Current committee updated.'); refresh(); }, { hidden: !can('committees', 'edit') || c.status === 'current', on: false }),
    rowAct('archive', 'Archive committee', 'folder', async () => { await committeesService.update(c.id, { status: 'archived' }); toast('Committee archived.'); refresh(); }, { hidden: !can('committees', 'edit') || c.status !== 'past' }),
  ],
  canDelete: async (c) => { const n = (await membersService.all()).filter((m) => m.committeeId === c.id).length; if (n) { toast(`Move or remove its ${n} member(s) first.`, 'error'); return false; } return true; },
});
