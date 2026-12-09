/* Config-driven CRUD page: list + create/edit modal + delete confirm + publish toggle + details. */
import { html, raw, esc, str } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { openForm } from './form.js';
import { dataTable, rowAct } from './table.js';
import { confirmDialog, toast, modal, banner } from './ui.js';
import { logActivity } from '../services/index.js';

export function crudPage(cfg) {
  return async function render(root, ctx) {
    const mod = cfg.module; const S = cfg.service;
    root.innerHTML = '<div class="card"><div class="card-pad" data-table></div></div>';
    let table;
    const fieldsFor = (mode, item) => (typeof cfg.fields === 'function' ? cfg.fields(mode, item) : cfg.fields);

    const openEdit = async (item) => {
      const mode = item ? 'edit' : 'create';
      const fields = fieldsFor(mode, item);
      const values = item ? { ...item } : { ...(cfg.defaults?.() || {}) };
      openForm({
        title: item ? `Edit ${cfg.singular.toLowerCase()}` : `Create ${cfg.singular.toLowerCase()}`, fields, values, size: cfg.formSize || 'lg', submitText: item ? 'Save changes' : `Create ${cfg.singular.toLowerCase()}`,
        extra: cfg.formNote ? str(cfg.formNote) : '',
        onSubmit: async (v) => {
          if (cfg.beforeSave) v = await cfg.beforeSave(v, item);
          if (v === false) return false;
          if (item) await S.update(item.id, v); else await S.create(v);
          toast(`${cfg.singular} ${item ? 'updated' : 'created'}.`); table.refresh(); cfg.afterChange?.();
        },
      });
    };
    const remove = async (item) => {
      const name = item[cfg.titleKey || 'title'] ?? item.name ?? item.fullName ?? 'this item';
      if (cfg.canDelete && !(await cfg.canDelete(item))) return;
      if (await confirmDialog({ title: `Delete ${cfg.singular.toLowerCase()}?`, message: `“${name}” will be permanently removed from this demo data.`, confirmText: 'Delete', danger: true })) { await S.remove(item.id); toast(`${cfg.singular} deleted.`); table.refresh(); cfg.afterChange?.(); }
    };
    const details = (item) => modal({ title: item[cfg.titleKey || 'title'] ?? item.name ?? item.fullName ?? cfg.singular, size: 'lg', body: cfg.detail(item), footer: can(mod, 'edit') ? html`<button type="button" class="btn" data-close>Close</button><button type="button" class="btn btn-primary" data-edit>Edit</button>` : '' }).el.querySelector('[data-edit]')?.addEventListener('click', (e) => { e.target.closest('dialog').close(); openEdit(item); });

    const rowActions = (item) => {
      const a = [];
      if (cfg.detail) a.push(rowAct('view', 'View details', 'eye', () => details(item)));
      (cfg.extraActions?.(item, () => table.refresh()) || []).forEach((x) => a.push(x));
      if (cfg.publish && can(mod, 'publish')) {
        const { key = 'status', on = 'published', off = 'draft' } = cfg.publish; const live = item[key] === on;
        a.push(rowAct('pub', live ? 'Unpublish' : 'Publish', live ? 'x' : 'check', async () => { await S.update(item.id, { [key]: live ? off : on }, { action: live ? 'unpublish' : 'publish' }); toast(live ? 'Unpublished.' : 'Published.'); table.refresh(); cfg.afterChange?.(); }));
      }
      if (can(mod, 'edit')) a.push(rowAct('edit', 'Edit', 'pencil', () => openEdit(item)));
      if (can(mod, 'delete') && !cfg.noDelete) a.push(rowAct('del', 'Delete', 'trash', () => remove(item), { danger: true }));
      return a;
    };

    const actions = [];
    if (!cfg.noCreate && can(mod, 'create')) actions.push(`<button type="button" class="btn btn-primary" data-create>${icon('plus', 16)} ${esc(cfg.createLabel || `New ${cfg.singular.toLowerCase()}`)}</button>`);
    ctx.setActions(raw(actions.join('')));
    ctx.onAction('[data-create]', () => openEdit(null));

    const mount = root.querySelector('[data-table]');
    const build = () => { table = dataTable(mount, { service: S, columns: cfg.columns, filters: cfg.filters || [], searchKeys: cfg.searchKeys, pageSize: cfg.pageSize || 8, rowActions, card: cfg.card, sort: cfg.sort, defaultView: cfg.defaultView, baseFilters: cfg.baseFilters, emptyText: cfg.emptyText, searchPlaceholder: cfg.searchPlaceholder, toolbarExtra: cfg.toolbarExtra || '' }); };
    if (cfg.views) { // alternate full views (e.g. calendar)
      mount.innerHTML = '';
      const bar = document.createElement('div'); bar.className = 'view-switch';
      bar.innerHTML = Object.keys(cfg.views).map((k, i) => `<button type="button" class="btn btn-sm ${i ? '' : 'btn-primary'}" data-v="${k}">${esc(cfg.views[k].label)}</button>`).join('');
      const holder = document.createElement('div'); mount.append(bar, holder);
      const show = async (k) => { bar.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('btn-primary', b.dataset.v === k)); holder.innerHTML = ''; if (k === 'list') { const w = document.createElement('div'); holder.append(w); const old = mount; table = dataTable(w, { service: S, columns: cfg.columns, filters: cfg.filters || [], searchKeys: cfg.searchKeys, pageSize: cfg.pageSize || 8, rowActions, card: cfg.card, sort: cfg.sort }); } else await cfg.views[k].render(holder, { openEdit, refresh: () => show(k), service: S }); };
      bar.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) show(b.dataset.v); });
      show('list');
    } else build();
    if (cfg.notice) mount.insertAdjacentHTML('beforebegin', str(banner(cfg.notice, 'info')));
  };
}
