import { esc, raw, str } from '../core/util.js';
import { icon } from '../core/icons.js';
import { MODULES, PERMS } from '../core/modules.js';
import { can, session } from '../core/session.js';
import { rolesService, usersService } from '../services/index.js';
import { tabs, toast, badge, banner } from '../components/ui.js';

export default async function render(root) {
  const canAssign = can('users', 'edit');
  let matrixRole = 'editor';
  const T = tabs(root, [{ key: 'roles', label: 'Roles', icon: 'shield' }, { key: 'matrix', label: 'Permission matrix', icon: 'key' }, { key: 'assign', label: 'User assignment', icon: 'users' }], { onChange: async (k, panel) => {
    const roles = await rolesService.all();
    if (k === 'roles') {
      const users = can('users', 'view') ? (await usersService.all()) : [];
      panel.innerHTML = `${str(banner('The four roles are fixed and are enforced by the database (Row Level Security), not just by this screen. Changing what a role may do requires a database migration.', 'info'))}<div class="role-grid">${roles.map((r) => { const n = users.filter((u) => u.roleId === r.id).length; return `<article class="card role-card"><div class="card-pad"><div class="album-top"><h3>${esc(r.name)}</h3>${str(badge('system', 'muted'))}</div><p class="muted">${esc(r.description)}</p>${can('users', 'view') ? `<p><b>${n}</b> user(s)</p>` : ''}<div class="row-actions"><button type="button" class="icon-btn" data-perm="${r.id}" aria-label="View permissions" title="View permissions">${icon('key', 16)}</button></div></div></article>`; }).join('')}</div>`;
      panel.onclick = (e) => { const b = e.target.closest('[data-perm]'); if (b) { matrixRole = b.dataset.perm; T.show('matrix'); } };
    } else if (k === 'matrix') {
      const r = roles.find((x) => x.id === matrixRole) || roles[0];
      panel.innerHTML = `<div class="card"><div class="card-head"><div class="field inline"><label for="mr">Role</label><select id="mr">${roles.map((x) => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><span class="muted">Read-only: mirrors the database policies.</span></div><div class="table-wrap"><table class="table matrix"><thead><tr><th>Module</th>${PERMS.map((p) => `<th class="c">${p}</th>`).join('')}</tr></thead><tbody>${MODULES.filter((m) => !m.hidden).map((m) => `<tr><th scope="row">${icon(m.icon, 15)} ${esc(m.label)}</th>${PERMS.map((p) => `<td class="c"><input type="checkbox" aria-label="${esc(m.label)} ${p}" ${r.perms[m.key]?.includes(p) ? 'checked' : ''} disabled></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
      panel.querySelector('#mr').onchange = (e) => { matrixRole = e.target.value; T.show('matrix'); };
    } else {
      if (!can('users', 'view')) { panel.innerHTML = '<div class="card card-pad muted">Only admins can see user assignments.</div>'; return; }
      const users = await usersService.all();
      panel.innerHTML = `<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>User</th><th>Current role</th></tr></thead><tbody>${users.map((u) => `<tr><td><b>${esc(u.name)}</b><br><small class="muted">${esc(u.email)}</small></td><td><select data-u="${u.id}" aria-label="Role for ${esc(u.name)}" ${canAssign && u.id !== session.user.id ? '' : 'disabled'}>${roles.map((r) => `<option value="${r.id}" ${u.roleId === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div></div>${canAssign ? '<p class="muted help">Only super admins can change roles (enforced by the database). You cannot change your own role.</p>' : ''}`;
      panel.onchange = async (e) => { const s = e.target.closest('[data-u]'); if (!s) return; try { await usersService.update(s.dataset.u, { roleId: s.value }); toast('Role assigned.'); } catch (err) { toast(err.message, 'error'); T.show('assign'); } };
    }
  } });
}
