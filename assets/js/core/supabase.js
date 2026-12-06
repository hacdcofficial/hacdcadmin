/* Single, central Supabase client for the whole admin panel. */
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_JS_VERSION } from '../config.js';

export const isConfigured = /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_PUBLISHABLE_KEY.length > 20;
export const SUPABASE_PUBLIC_URL = SUPABASE_URL.replace(/\/$/, '');

// supabase-js is loaded from a pinned CDN build (the project has no bundler). Change SUPABASE_JS_VERSION in config.js to upgrade.
const lib = isConfigured ? await import(`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${SUPABASE_JS_VERSION}/+esm`) : null;

export const supabase = isConfigured
  ? lib.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'hacdc-admin-auth' } })
  : null;

/** Turn a Supabase/PostgREST error into a message a content editor can act on. */
export function friendlyError(e) {
  if (!e) return 'Unknown error';
  const code = e.code || e.statusCode;
  const m = String(e.message || e);
  if (code === '42501' || /row-level security|permission denied|not allowed/i.test(m)) return /publish|archive/i.test(m) ? m : 'You do not have permission to do that.';
  if (code === '23505') return 'That value is already used by another record (for example a duplicate slug).';
  if (code === '23514') return 'One of the values is not allowed (check text length, https:// links and date order).';
  if (code === '23503') return 'This record is still used by other content.';
  if (code === 'PGRST116') return 'The record was not found, or you do not have permission to change it.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Cannot reach the server. Check your internet connection.';
  return m;
}
export const check = (res) => { if (res.error) throw new Error(friendlyError(res.error)); return res; };
