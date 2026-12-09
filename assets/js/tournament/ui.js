/* Small shared helpers for the Tournament views. */
import { esc } from '../core/util.js';
import { badge, toast } from '../components/ui.js';

const TONE = { draft: 'muted', upcoming: 'info', ongoing: 'warning', completed: 'success', archived: 'muted', cancelled: 'danger', bye: 'muted' };
export const cap = (s) => String(s || '').replace(/_/g, '-').replace(/^./, (c) => c.toUpperCase());
export const statusBadge = (s) => badge(cap(s), TONE[s] || 'muted');
export const STAGE = { league: 'League', semi_final: 'Semi-final', final: 'Final' };
export const fmtWhen = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
export const nameMap = (teams) => new Map(teams.map((t) => [t.id, t.name]));
export const num = (n) => (Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(2));

/** Run an async action; toast success / friendly error; returns true on success. */
export async function attempt(fn, okMsg) {
  try { await fn(); if (okMsg) toast(okMsg); return true; } catch (e) { console.error(e); toast(e.message || 'Something went wrong.', 'error'); return false; }
}
/** Disable a button while an async action runs. */
export async function withBusy(btn, fn) { if (btn) btn.disabled = true; try { return await fn(); } finally { if (btn) btn.disabled = false; } }

export const empty = (title, text = '') => `<div class="empty"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
export const fail = (e) => `<div class="empty empty-error"><h3>Could not load this section</h3><p>${esc(e.message || e)}</p><button type="button" class="btn btn-sm" data-retry>Try again</button></div>`;

export function selectOptions(items, current, { blank } = {}) {
  const o = items.map((x) => `<option value="${esc(x.value)}" ${String(x.value) === String(current ?? '') ? 'selected' : ''}>${esc(x.label)}</option>`).join('');
  return (blank != null ? `<option value="">${esc(blank)}</option>` : '') + o;
}

/** Category picker bar shared by all category-level tabs. */
export function catBar(S) {
  if (!S.cats.length) return '';
  return `<div class="trn-catbar"><label for="catSel">Category</label><select id="catSel">${selectOptions(S.cats.map((c) => ({ value: c.id, label: c.name })), S.catId)}</select>
  <span class="muted">${S.cat?.mode === 'automatic' ? `Automatic · ${S.cat.use_groups ? 'with groups' : 'without groups'}` : 'Manual mode'}</span> ${S.cat?.schedule_status === 'finalized' ? '<span class="badge badge-success">Schedule finalized</span>' : '<span class="badge badge-muted">Schedule not finalized</span>'}</div>`;
}
export function bindCatBar(panel, S, reload) {
  const sel = panel.querySelector('#catSel');
  if (sel) sel.addEventListener('change', () => { S.catId = sel.value; reload(); });
}
