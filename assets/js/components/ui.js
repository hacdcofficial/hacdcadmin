/* Reusable UI primitives: toast, modal, confirm, badge, tabs, empty state, sortable, dropdown. */
import { esc, html, raw, str, $, $$ } from '../core/util.js';
import { icon } from '../core/icons.js';

/* ---------- Toasts ---------- */
export function toast(message, type = 'success') {
  let box = $('#toasts');
  if (!box) { box = Object.assign(document.createElement('div'), { id: 'toasts' }); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check', 18)}<span>${esc(message)}</span>`;
  box.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 250); }, type === 'error' ? 5000 : 3000);
}

/* ---------- Modal (native <dialog>: focus trap + Esc handled by the browser) ---------- */
export function modal({ title, body = '', footer = '', size = 'md', onClose, cls = '' }) {
  const d = document.createElement('dialog');
  d.className = `modal modal-${size} ${cls}`;
  d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="modal-card"><header class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close dialog">${icon('x')}</button></header><div class="modal-body"></div><footer class="modal-foot"></footer></div>`;
  const b = $('.modal-body', d); const f = $('.modal-foot', d);
  if (body instanceof Node) b.append(body); else b.innerHTML = typeof body === 'string' ? body : str(body);
  if (footer) f.innerHTML = typeof footer === 'string' ? footer : str(footer); else f.remove();
  document.body.append(d);
  d.showModal();
  const close = () => { if (d.open) d.close(); };
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) close(); });
  d.addEventListener('close', () => { d.remove(); onClose?.(); });
  return { el: d, body: b, foot: f, close };
}

export function confirmDialog({ title = 'Are you sure?', message = '', confirmText = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let ok = false;
    const m = modal({ title, size: 'sm', body: html`<p class="confirm-text">${message}</p>`, footer: html`<button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${confirmText}</button>`, onClose: () => resolve(ok) });
    $('[data-ok]', m.el).onclick = () => { ok = true; m.close(); };
    $('[data-ok]', m.el).focus();
  });
}

/* ---------- Small renderers ---------- */
const BADGE = { published: 'success', approved: 'success', active: 'success', completed: 'success', current: 'success', upcoming: 'info', scheduled: 'info', draft: 'muted', pending: 'warning', private: 'warning', public: 'info', past: 'muted', disabled: 'danger', failed: 'danger', archived: 'muted', delete: 'danger', create: 'success', update: 'info', publish: 'success', unpublish: 'warning', restore: 'warning' };
export const badge = (text, tone) => raw(`<span class="badge badge-${tone || BADGE[String(text).toLowerCase()] || 'muted'}">${esc(text)}</span>`);
export const avatar = (src, name, size = 36) => raw(src ? `<img class="avatar" style="--s:${size}px" src="${esc(src)}" alt="">` : `<span class="avatar avatar-ph" style="--s:${size}px" aria-hidden="true">${esc(String(name || '?').replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?')}</span>`);
export const emptyState = (title, text = '', action = '') => raw(`<div class="empty">${icon('folder', 36)}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`);
export const skeleton = (rows = 5) => raw(`<div class="skeleton-list" aria-busy="true" aria-label="Loading">${'<div class="sk"></div>'.repeat(rows)}</div>`);
export const errorState = (msg) => raw(`<div class="empty empty-error">${icon('alert', 36)}<h3>Something went wrong</h3><p>${esc(msg)}</p></div>`);
export const banner = (text, tone = 'info') => raw(`<div class="banner banner-${tone}" role="note">${icon(tone === 'warning' ? 'alert' : 'info', 18)}<div>${text}</div></div>`);

/* ---------- Tabs ---------- */
export function tabs(root, items, { initial, onChange } = {}) {
  let cur = initial || items[0].key;
  root.innerHTML = `<div class="tabs" role="tablist">${items.map((t) => `<button type="button" role="tab" class="tab" data-tab="${t.key}" aria-selected="false">${t.icon ? icon(t.icon, 16) : ''}${esc(t.label)}</button>`).join('')}</div><div class="tab-panel" role="tabpanel"></div>`;
  const panel = $('.tab-panel', root);
  const show = async (k) => {
    cur = k;
    $$('.tab', root).forEach((b) => { const on = b.dataset.tab === k; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
    panel.innerHTML = ''; await onChange(k, panel);
  };
  $('.tabs', root).addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) show(b.dataset.tab); });
  show(cur);
  return { show, panel, get current() { return cur; } };
}

/* ---------- Dropdown (click to toggle, outside click closes) ---------- */
export function bindDropdowns(scope = document) {
  scope.addEventListener('click', (e) => {
    const t = e.target.closest('[data-dd]');
    $$('.dd-open').forEach((m) => { if (!t || m !== t.parentElement) m.classList.remove('dd-open'); });
    if (t) { const w = t.parentElement; const open = w.classList.toggle('dd-open'); t.setAttribute('aria-expanded', open); }
  });
  scope.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.dd-open').forEach((m) => m.classList.remove('dd-open')); });
}

/* ---------- Sortable (pointer events: works with mouse AND touch) ---------- */
export function sortable(container, { item, handle, onEnd, axis = 'y' }) {
  let drag = null;
  container.addEventListener('pointerdown', (e) => {
    const h = e.target.closest(handle); if (!h || !container.contains(h)) return;
    const el = h.closest(item); if (!el) return;
    e.preventDefault(); drag = el; el.classList.add('dragging'); h.setPointerCapture?.(e.pointerId);
  });
  container.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const over = [...container.querySelectorAll(item)].find((x) => { if (x === drag) return false; const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    if (!over || over.parentElement !== drag.parentElement) return;
    const r = over.getBoundingClientRect();
    const after = axis === 'x' ? (e.clientX - r.left) / r.width > 0.5 : (e.clientY - r.top) / r.height > 0.5;
    over[after ? 'after' : 'before'](drag);
  });
  const end = () => { if (!drag) return; drag.classList.remove('dragging'); const p = drag.parentElement; drag = null; onEnd([...p.querySelectorAll(`:scope > ${item}`)].map((x) => x.dataset.id), p); };
  container.addEventListener('pointerup', end); container.addEventListener('pointercancel', end);
}
export const gripHandle = (label = 'Drag to reorder') => `<button type="button" class="grip" data-grip aria-label="${label}" title="${label}">${icon('grip', 16)}</button>`;

/* ---------- Pagination ---------- */
export function paginationHTML({ page, pageSize, total }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return `<div class="pager"><span class="pager-info">${total} item${total === 1 ? '' : 's'}</span></div>`;
  const from = (page - 1) * pageSize + 1; const to = Math.min(total, page * pageSize);
  let nums = ''; for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) nums += `<button type="button" class="pg ${i === page ? 'active' : ''}" data-page="${i}" ${i === page ? 'aria-current="page"' : ''}>${i}</button>`;
  return `<div class="pager"><span class="pager-info">Showing ${from}–${to} of ${total}</span><nav class="pager-nav" aria-label="Pagination"><button type="button" class="pg" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous page">${icon('chevron-left', 16)}</button>${nums}<button type="button" class="pg" data-page="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next page">${icon('chevron-right', 16)}</button></nav></div>`;
}

export function lightbox(src, caption = '') {
  modal({ title: caption || 'Preview', size: 'lg', body: html`<img class="lightbox-img" src="${src}" alt="${caption}">` });
}
