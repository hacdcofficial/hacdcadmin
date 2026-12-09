/* The ONE Supabase client of the Admin Panel (Supabase Auth + Data API). Loaded lazily so the older
 * localStorage modules keep working even when Supabase is not configured. */
import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_JS_URL } from '../config.js';

let client = null;
let admin = null; // cached { user, role, can_publish }

export const isConfigured = () => /^https:\/\/.+/.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;

export async function getClient() {
  if (client) return client;
  if (!isConfigured()) throw new Error('Supabase is not configured. Add the project URL and anon key to assets/js/config.js.');
  const { createClient } = await import(/* @vite-ignore */ SUPABASE_JS_URL);
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}

export async function getSession() {
  const { data } = await (await getClient()).auth.getSession();
  return data.session || null;
}

export async function signIn(email, password) {
  const { data, error } = await (await getClient()).auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message);
  admin = null;
  return data.session;
}

export async function signOut() {
  admin = null;
  await (await getClient()).auth.signOut();
}

/** Who is signed in and what the DATABASE says they may do (tournament_admins row). Null = not an admin. */
export async function currentAdmin(force = false) {
  if (admin && !force) return admin;
  const session = await getSession();
  if (!session) return null;
  const { data, error } = await (await getClient()).from('tournament_admins').select('role,can_publish,display_name').eq('user_id', session.user.id).maybeSingle();
  if (error) throw error;
  admin = { user: session.user, role: data?.role || null, can_publish: !!data?.can_publish || data?.role === 'super_admin', display_name: data?.display_name || null };
  return admin;
}
export const caps = (a) => ({
  manage: a?.role === 'super_admin' || a?.role === 'organizer',
  publish: !!a?.can_publish,
  score: !!a?.role,
  super: a?.role === 'super_admin',
});
