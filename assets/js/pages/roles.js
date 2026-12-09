import { esc, raw, str } from '../core/util.js';
import { icon } from '../core/icons.js';
import { MODULES, PERMS } from '../core/modules.js';
import { can } from '../core/session.js';
import { rolesService, usersService } from '../services/index.js';
import { tabs, toast, confirmDialog, badge } from '../components/ui.js';
import { openForm } from '../components/form.js';

const refreshSession = () => window.dispatchEvent(new Event('hacdc:session'));
export default async function render(root, ctx) {
  const edit = can('roles', 'edit'); const manage = can('roles', 'manage');
  ctx.setActions(raw(can('roles', 'create') ? `<button type="button" class="btn btn-primary" data-new>${icon('plus', 16)} Create role</button>` : ''));
  let matrixRole = 'role-editor';
  const T = tabs(root, [{ key: 'roles', label: 'Roles', icon: 'shield' }, { key: 'matrix', label: 'Permission matrix', icon: 'key' }, { key: 'assign', label: 'User assignment', icon: 'users' }], { onChange: async (k, panel) => {
    const roles = await rolesService.all(); const users = await usersService.all();
    if (k === 'roles') {
      panel.innerHTML = `<div class="role-grid">${roles.map((r) => { const n = users.filter((u) => u.roleId === r.id).length; const cnt = Object.values(r.perms).reduce((a, p) => a + p.length, 0); return `<article class="card role-card" data-id="${r.id}"><div class="card-pad"><div class="album-top"><h3>${esc(r.name)}</h3>${str(badge(r.system ? 'system' : 'custom', r.system ? 'muted' : 'info'))}</div><p class="muted">${esc(r.description)}</p><p><b>${n}</b> user(s) · <b>${r.id === 'role-super' ? 'All' : cnt}</b> permissions</p><div class="row-actions">${edit ? `<button type="button" class="icon-btn" data-edit aria-label="Edit role" title="Edit role">${icon('pencil', 16)}</button>` : ''}<button type="button" class="icon-btn" data-perm aria-label="Edit permissions" title="Edit permissions">${icon('key', 16)}</button>${can('roles', 'delete') && !r.system ? `<button type="button" class="icon-btn danger" data-del aria-label="Delete role" title="Delete role">${icon('trash', 16)}</button>` : ''}</div></div></article>`; }).join('')}</div>`;
      panel.onclick = async (e) => {
        const c = e.target.closest('.role-card'); if (!c) return; const r = roles.find((x) => x.id === c.dataset.id);
        if (e.target.closest('[data-perm]')) { T.show('matrix'); matrixRole = r.id; }
        if (e.target.closest('[data-edit]')) openForm({ title: 'Edit role', fields: [{ name: 'name', label: 'Role name', required: true }, { name: 'description', label: 'Description', type: 'textarea' }], values: r, onSubmit: async (v) => { await rolesService.update(r.id, v); toast('Role updated.'); T.show('roles'); refreshSession(); } });
        if (e.target.closest('[data-del]')) { const n = users.filter((u) => u.roleId === r.id).length; if (n) return toast(`Reassign its ${n} user(s) first.`, 'error'); if (await confirmDialog({ title: 'Delete role?', message: `“${r.name}” will be removed.`, confirmText: 'Delete', danger: true })) { await rolesService.remove(r.id); toast('Role deleted.'); T.show('roles'); } }
      };
    } else if (k === 'matrix') {
      const r = roles.find((x) => x.id === matrixRole) || roles[0]; const locked = r.id === 'role-super' || !manage;
      panel.innerHTML = `<div class="card"><div class="card-head"><div class="field inline"><label for="mr">Role</label><select id="mr">${roles.map((x) => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>${locked ? `<span class="muted">${r.id === 'role-super' ? 'Super Admin always has every permission.' : 'You need “manage” on Roles to edit.'}</span>` : ''}</div><div class="table-wrap"><table class="table matrix"><thead><tr><th>Module</th>${PERMS.map((p) => `<th class="c">${p}</th>`).join('')}</tr></thead><tbody>${MODULES.map((m) => `<tr><th scope="row">${icon(m.icon, 15)} ${esc(m.label)}</th>${PERMS.map((p) => `<td class="c"><input type="checkbox" aria-label="${esc(m.label)} ${p}" data-m="${m.key}" data-p="${p}" ${r.id === 'role-super' || r.perms[m.key]?.includes(p) ? 'checked' : ''} ${locked ? 'disabled' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div>${locked ? '' : '<div class="card-pad"><button type="button" class="btn btn-primary" data-save>Save permissions</button></div>'}</div><p class="muted help">Simulation: these checkboxes change what the interface shows. Real enforcement will be done by the backend (Supabase Row Level Security).</p>`;
      panel.querySelector('#mr').onchange = (e) => { matrixRole = e.target.value; T.show('matrix'); };
      panel.querySelector('[data-save]')?.addEventListener('click', async () => { const perms = {}; MODULES.forEach((m) => { perms[m.key] = PERMS.filter((p) => panel.querySelector(`[data-m="${m.key}"][data-p="${p}"]`).checked); }); await rolesService.update(r.id, { perms }); toast('Permissions saved.'); refreshSession(); });
    } else {
      panel.innerHTML = `<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>User</th><th>Current role</th></tr></thead><tbody>${users.map((u) => `<tr><td><b>${esc(u.name)}</b><br><small class="muted">${esc(u.email)}</small></td><td><select data-u="${u.id}" aria-label="Role for ${esc(u.name)}" ${edit ? '' : 'disabled'}>${roles.map((r) => `<option value="${r.id}" ${u.roleId === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div></div>`;
      panel.onchange = async (e) => { const s = e.target.closest('[data-u]'); if (s) { await usersService.update(s.dataset.u, { roleId: s.value }); toast('Role assigned.'); refreshSession(); } };
    }
  } });
  ctx.onAction('[data-new]', async () => openForm({ title: 'Create role', fields: [{ name: 'name', label: 'Role name', required: true }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'copyFrom', label: 'Start from permissions of', type: 'select', options: [{ value: '', label: 'Nothing (no permissions)' }, ...(await rolesService.all()).map((r) => ({ value: r.id, label: r.name }))] }], onSubmit: async (v) => { const src = v.copyFrom ? await rolesService.get(v.copyFrom) : null; const perms = {}; MODULES.forEach((m) => { perms[m.key] = src ? [...(src.perms[m.key] || [])] : m.key === 'dashboard' ? ['view'] : []; }); const r = await rolesService.create({ name: v.name, description: v.description, system: false, perms }); matrixRole = r.id; toast('Role created. Set its permissions next.'); T.show('matrix'); } }));
}
