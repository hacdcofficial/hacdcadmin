/* Applies the logo chosen in Admin > Logo & Branding to this panel (sidebar + sign-in screen). */
import { supabase, isConfigured } from './supabase.js';
const KEY = 'hacdc-admin-branding';
export function applyBranding(b) {
  if (!b) return;
  try { localStorage.setItem(KEY, JSON.stringify({ logoOnDark: b.logoOnDark || '', logoOnLight: b.logoOnLight || '' })); } catch { /* ignore */ }
  const dark = /^https?:\/\//.test(b.logoOnDark || '') ? b.logoOnDark : '', light = /^https?:\/\//.test(b.logoOnLight || '') ? b.logoOnLight : '';
  document.querySelectorAll('.brand-full').forEach((i) => { i.dataset.def ||= i.getAttribute('src'); i.src = dark || i.dataset.def; i.onerror = () => { i.onerror = null; i.src = i.dataset.def; }; });
  document.querySelectorAll('.auth-logo').forEach((i) => { i.dataset.def ||= i.getAttribute('src'); i.src = light || i.dataset.def; i.onerror = () => { i.onerror = null; i.src = i.dataset.def; }; });
}
export function applyCachedBranding() { try { applyBranding(JSON.parse(localStorage.getItem(KEY))); } catch { /* ignore */ } }
/** Public read (works before sign-in because the 'branding' row is public). */
export async function loadPublicBranding() {
  if (!isConfigured) return;
  try { const { data } = await supabase.from('website_settings').select('setting_value').eq('setting_key', 'branding').maybeSingle(); if (data) applyBranding(data.setting_value); } catch { /* keep defaults */ }
}
