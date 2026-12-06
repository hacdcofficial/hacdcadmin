import { esc, raw, timeAgo } from '../core/util.js';
import { crudPage } from '../components/crud.js';
import { badge, avatar, toast } from '../components/ui.js';
import { rowAct } from '../components/table.js';
import { usersService, rolesService } from '../services/index.js';
import { can, session } from '../core/session.js';

export default async function render(root, ctx) {
  const roles = await rolesService.all(); const rn = Object.fromEntries(roles.map((r) => [r.id, r.name]));
  return crudPage({
    module: 'users', service: usersService, singular: 'User', titleKey: 'name', pageSize: 8, searchKeys: ['name', 'email', 'department'], sort: { key: 'name', dir: 'asc' },
    notice: 'Staff accounts are created by invitation only: “New user” sends an e-mail invitation (needs the invite-user Edge Function). Accounts are disabled, not deleted. There is no public registration.',
    filters: [{ key: 'roleId', label: 'Role', options: roles.map((r) => ({ value: r.id, label: r.name })) }, { key: 'status', label: 'Status', options: ['active', 'disabled'] }],
    columns: [
      { key: 'name', label: 'User', sortable: true, render: (u) => raw(`<div class="cell-flex">${avatar(u.avatar, u.name)}<div class="cell-title"><strong>${esc(u.name)}</strong><small>${esc(u.email)}</small></div></div>`) },
      { key: 'roleId', label: 'Role', render: (u) => esc(rn[u.roleId] || '—') }, { key: 'department', label: 'Department', sortable: true },
      { key: 'lastActive', label: 'Last seen', sortable: true, render: (u) => (u.lastActive ? timeAgo(u.lastActive) : 'Never') }, { key: 'status', label: 'Status', sortable: true, render: (u) => badge(u.status) },
    ],
    defaults: () => ({ status: 'active', roleId: 'viewer' }),
    noDelete: true, createLabel: 'Invite user',
    fields: (mode) => [{ name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: mode === 'create', help: mode === 'edit' ? 'The e-mail cannot be changed here.' : 'An invitation is sent to this address.' }, { name: 'roleId', label: 'Assigned role', type: 'select', options: roles.map((r) => ({ value: r.id, label: r.name })), required: true }, { name: 'department', label: 'Department' }, { name: 'status', label: 'Account status', type: 'select', options: ['active', 'disabled'] }],
    afterChange: () => window.dispatchEvent(new Event('hacdc:session')),
    
    extraActions: (u, refresh) => [rowAct('toggle', u.status === 'active' ? 'Disable account' : 'Enable account', u.status === 'active' ? 'lock' : 'check', async () => { if (u.id === session.user.id) return toast('You cannot disable your own account.', 'error'); try { await usersService.update(u.id, { status: u.status === 'active' ? 'disabled' : 'active' }); toast('Account status updated.'); refresh(); } catch (e) { toast(e.message, 'error'); } }, { hidden: !can('users', 'edit') || u.id === session.user.id })],
    detail: (u) => raw(`<div class="detail cols">${avatar(u.avatar, u.name, 84)}<dl class="dl"><dt>Email</dt><dd>${esc(u.email)}</dd><dt>Role</dt><dd>${esc(rn[u.roleId])}</dd><dt>Department</dt><dd>${esc(u.department)}</dd><dt>Status</dt><dd>${badge(u.status)}</dd><dt>Last seen</dt><dd>${u.lastActive ? timeAgo(u.lastActive) : 'Never'}</dd></dl></div>`),
  })(root, ctx);
}
