/* Real session handling on top of Supabase Auth. Permissions mirror the database policies (see permissions.js). */
import { supabase, check, friendlyError } from './supabase.js';
import { ROLE_BY_ID } from './permissions.js';

export const session = { user: null, role: null };

const toUser = (p, email) => ({ id: p.id, name: p.full_name || email || p.email, email: p.email || email, avatar: p.avatar_url || '', department: p.department || '', roleId: p.role });

/** 'ok' | 'anon' | 'inactive' */
export async function loadSession() {
  const { data } = await supabase.auth.getSession();
  const s = data?.session;
  session.user = null; session.role = null;
  if (!s) return 'anon';
  const { data: p, error } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
  if (error) throw new Error(friendlyError(error));
  if (!p || !p.is_active) { session.user = { id: s.user.id, name: p?.full_name || s.user.email, email: s.user.email }; return 'inactive'; }
  session.user = toUser(p, s.user.email);
  session.role = ROLE_BY_ID[p.role] || null;
  if (!session.role) return 'inactive';
  supabase.rpc('touch_profile').then(() => {}, () => {});
  return 'ok';
}
export const refreshSession = loadSession;

export function can(module, action = 'view') {
  return !!session.role && (session.role.perms[module] || []).includes(action);
}

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(/Invalid login/i.test(error.message) ? 'Incorrect e-mail or password.' : friendlyError(error));
}
export async function signOut() { await supabase.auth.signOut(); session.user = null; session.role = null; }
export async function sendReset(email, redirectTo) { check(await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })); }
export async function setPassword(password) { check(await supabase.auth.updateUser({ password })); }
export async function verifyPassword(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error('Current password is incorrect.');
}
