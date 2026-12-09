/* Simulated session + permission checks. This is NOT security: real RBAC needs a backend (Supabase RLS). */
import { store } from './store.js';
export const session = { user: null, role: null };
let loader = async () => {};
export const setSessionLoader = (fn) => { loader = fn; };
export async function refreshSession() { await loader(session, store.get('session.user', 'usr-1')); }
export function switchUser(id) { store.set('session.user', id); return refreshSession(); }
export function can(module, action = 'view') {
  if (!session.role) return false;
  if (session.role.id === 'role-super') return true;
  return !!session.role.perms?.[module]?.includes(action);
}
