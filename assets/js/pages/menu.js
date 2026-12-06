import { esc, raw, str, uid } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { menuService } from '../services/index.js';
import { toast, confirmDialog, sortable, gripHandle, badge } from '../components/ui.js';
import { openForm } from '../components/form.js';

const FIELDS = [{ name: 'label', label: 'Menu label', required: true }, { name: 'url', label: 'URL', type: 'url', required: true, help: 'Example: about.html or https://…' }, { name: 'external', label: 'External link (opens in a new tab)', type: 'toggle' }, { name: 'enabled', label: 'Enabled', type: 'toggle' }];

export default async function render(root, ctx) {
  const edit = can('menu', 'edit'); let items = [];
  const reload = async () => { items = await menuService.all(); };
  const saveAll = async () => { await menuService.replaceAll(items); };
  const row = (m, child = false, pid = '') => `<li class="srow menu-row ${m.enabled ? '' : 'off'}" data-id="${m.id}" ${pid ? `data-parent="${pid}"` : ''}>${edit ? gripHandle() : ''}<span><b>${esc(m.label)}</b><small>${esc(m.url)}${m.external ? ' ↗' : ''}</small></span><div class="row-actions">${edit ? `<label class="switch"><input type="checkbox" role="switch" data-en ${m.enabled ? 'checked' : ''} aria-label="Enable ${esc(m.label)}"><span class="track"></span></label>${!child ? `<button type="button" class="icon-btn" data-addc aria-label="Add dropdown item" title="Add dropdown item">${icon('plus', 16)}</button>` : ''}<button type="button" class="icon-btn" data-edit aria-label="Edit" title="Edit">${icon('pencil', 16)}</button>` : ''}${can('menu', 'delete') ? `<button type="button" class="icon-btn danger" data-del aria-label="Delete" title="Delete">${icon('trash', 16)}</button>` : ''}</div></li>`;
  const draw = () => {
    root.innerHTML = `<div class="grid-2"><div class="card"><div class="card-head"><h3>Menu items</h3></div><div class="card-pad"><ul class="slist" data-top>${items.map((m) => `<li class="menu-block" data-id="${m.id}"><ul class="slist" style="margin:0"><li class="srow menu-row ${m.enabled ? '' : 'off'}" data-id="${m.id}">${edit ? gripHandle() : ''}<span><b>${esc(m.label)}</b><small>${esc(m.url)}${m.external ? ' ↗' : ''}${m.children.length ? ` · ${m.children.length} dropdown item(s)` : ''}</small></span><div class="row-actions">${edit ? `<label class="switch"><input type="checkbox" role="switch" data-en ${m.enabled ? 'checked' : ''} aria-label="Enable ${esc(m.label)}"><span class="track"></span></label><button type="button" class="icon-btn" data-addc aria-label="Add dropdown item" title="Add dropdown item">${icon('plus', 16)}</button><button type="button" class="icon-btn" data-edit aria-label="Edit" title="Edit">${icon('pencil', 16)}</button>` : ''}${can('menu', 'delete') ? `<button type="button" class="icon-btn danger" data-del aria-label="Delete" title="Delete">${icon('trash', 16)}</button>` : ''}</div></li></ul>${m.children.length ? `<ul class="slist sub" data-kids="${m.id}">${m.children.map((c) => row(c, true, m.id)).join('')}</ul>` : ''}</li>`).join('')}</ul>${can('menu', 'create') ? `<button type="button" class="btn btn-primary" data-add>${icon('plus', 16)} Add menu item</button>` : ''}</div></div>
    <div class="card"><div class="card-head"><h3>Navigation preview</h3></div><div class="card-pad"><nav class="nav-prev" aria-label="Preview">${items.filter((m) => m.enabled).map((m) => `<div class="np-item"><a>${esc(m.label)}${m.children.some((c) => c.enabled) ? icon('chevron-down', 12) : ''}</a>${m.children.some((c) => c.enabled) ? `<div class="np-drop">${m.children.filter((c) => c.enabled).map((c) => `<a>${esc(c.label)}</a>`).join('')}</div>` : ''}</div>`).join('')}</nav><p class="muted help">Hover or focus a dropdown item to see its children. Disabled items are hidden.</p></div></div></div>`;
    const top = root.querySelector('[data-top]');
    if (edit) {
      sortable(top, { item: '.menu-block', handle: '.menu-block > ul:first-child > .srow > [data-grip]', onEnd: async (ids) => { items = ids.map((id) => items.find((m) => m.id === id)); await saveAll(); toast('Menu order saved.'); draw(); } });
      root.querySelectorAll('[data-kids]').forEach((k) => sortable(k, { item: '.srow', handle: '[data-grip]', onEnd: async (ids, p) => { const par = items.find((m) => m.id === p.dataset.kids); par.children = ids.map((id) => par.children.find((c) => c.id === id)); await saveAll(); toast('Dropdown order saved.'); draw(); } }));
    }
  };
  const find = (id) => { for (const m of items) { if (m.id === id) return [m, null]; const c = m.children.find((x) => x.id === id); if (c) return [c, m]; } return [null, null]; };
  root.onclick = async (e) => {
    if (e.target.closest('[data-add]')) return openForm({ title: 'Add menu item', fields: FIELDS, values: { enabled: true, external: false }, onSubmit: async (v) => { items.push({ id: uid('m'), ...v, children: [] }); await saveAll(); toast('Menu item added.'); draw(); } });
    const r = e.target.closest('.srow'); if (!r) return; const [m, parent] = find(r.dataset.id); if (!m) return;
    if (e.target.closest('[data-addc]')) openForm({ title: `Add dropdown item to “${m.label}”`, fields: FIELDS, values: { enabled: true, external: false }, onSubmit: async (v) => { m.children.push({ id: uid('m'), ...v, children: [] }); await saveAll(); toast('Dropdown item added.'); draw(); } });
    if (e.target.closest('[data-edit]')) openForm({ title: 'Edit menu item', fields: FIELDS, values: m, onSubmit: async (v) => { Object.assign(m, v); await saveAll(); toast('Menu item updated.'); draw(); } });
    if (e.target.closest('[data-del]') && await confirmDialog({ title: 'Delete menu item?', message: `“${m.label}”${m.children?.length ? ' and its dropdown items' : ''} will be removed.`, confirmText: 'Delete', danger: true })) { if (parent) parent.children = parent.children.filter((c) => c.id !== m.id); else items = items.filter((x) => x.id !== m.id); await saveAll(); toast('Menu item deleted.'); draw(); }
  };
  root.onchange = async (e) => { if (e.target.matches('[data-en]')) { const [m] = find(e.target.closest('.srow').dataset.id); m.enabled = e.target.checked; await saveAll(); draw(); } };
  await reload(); draw();
}
