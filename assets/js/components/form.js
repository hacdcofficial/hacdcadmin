/*
 * Form engine. A field spec looks like:
 *   { name, label, type: text|email|url|number|date|datetime-local|password|textarea|select|toggle|image|file|richtext,
 *     required, options, help, placeholder, span: 1|2, show: (values)=>bool, slugFrom, validate: (v, all)=>msg }
 */
import { esc, $, $$, slugify, readImage, sanitizeHtml, fmtBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { toast, modal } from './ui.js';

const blobs = new Map(); // session-only object URLs for uploaded PDFs (simulation: no server storage)

const opts = (f, v) => (f.options || []).map((o) => { const x = typeof o === 'object' ? o : { value: o, label: o }; return `<option value="${esc(x.value)}" ${String(v) === String(x.value) ? 'selected' : ''}>${esc(x.label)}</option>`; }).join('');
const imgPreview = (v) => (v ? `<img src="${esc(v)}" alt="Preview">` : `<span class="img-ph">${icon('image', 26)}<small>No image</small></span>`);

function control(f, v, id) {
  const common = `id="${id}" name="${f.name}" ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''} ${f.required ? 'aria-required="true"' : ''}`;
  switch (f.type || 'text') {
    case 'textarea': return `<textarea ${common} rows="${f.rows || 4}">${esc(v ?? '')}</textarea>`;
    case 'select': return `<select ${common}>${opts(f, v)}</select>`;
    case 'image': return `<div class="img-field" data-img><input type="hidden" name="${f.name}" value="${esc(v ?? '')}"><div class="img-preview" tabindex="0">${imgPreview(v)}</div><div class="img-actions"><label class="btn btn-sm"><input type="file" accept="image/*" hidden>${icon('upload', 15)} Upload</label><button type="button" class="btn btn-sm btn-ghost" data-img-clear>Remove</button><small class="muted">or drop an image</small></div></div>`;
    case 'file': { const o = v && typeof v === 'object' ? v : null; return `<div class="file-field" data-file><input type="hidden" name="${f.name}" value="${esc(o ? JSON.stringify(o) : '')}"><div class="file-chip">${o ? `${icon('file', 16)} <span>${esc(o.name)} · ${fmtBytes(o.size)}</span>` : '<span class="muted">No file selected</span>'}</div><div class="img-actions"><label class="btn btn-sm"><input type="file" accept="${f.accept || 'application/pdf'}" hidden>${icon('upload', 15)} Choose PDF</label><button type="button" class="btn btn-sm btn-ghost" data-file-preview ${o ? '' : 'disabled'}>${icon('eye', 15)} Preview</button><button type="button" class="btn btn-sm btn-ghost" data-file-clear>Remove</button></div></div>`; }
    case 'richtext': return richtext(f, v, id);
    default: return `<input ${common} type="${f.type || 'text'}" value="${esc(v ?? '')}" ${f.type === 'number' ? `min="${f.min ?? 0}" ${f.max != null ? `max="${f.max}"` : ''}` : ''} autocomplete="off">`;
  }
}
function richtext(f, v, id) {
  const b = (cmd, ic, label, arg = '') => `<button type="button" class="rte-btn" data-cmd="${cmd}" data-arg="${arg}" aria-label="${label}" title="${label}">${ic}</button>`;
  return `<div class="rte" data-rte><div class="rte-bar" role="toolbar" aria-label="Text formatting">${b('formatBlock', '<b>H2</b>', 'Heading 2', 'h2')}${b('formatBlock', '<b>H3</b>', 'Heading 3', 'h3')}${b('formatBlock', '<b>¶</b>', 'Paragraph', 'p')}${b('bold', icon('bold', 16), 'Bold')}${b('italic', icon('italic', 16), 'Italic')}${b('insertUnorderedList', icon('ul', 16), 'Bulleted list')}${b('insertOrderedList', icon('ol', 16), 'Numbered list')}${b('link', icon('link', 16), 'Insert link')}${b('image', icon('image', 16), 'Insert image')}</div><div class="rte-area" id="${id}" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(f.label)}">${sanitizeHtml(v || '')}</div><input type="hidden" name="${f.name}" value="${esc(sanitizeHtml(v || ''))}"></div>`;
}

export function fieldHTML(f, v) {
  const id = `f-${f.name}`;
  if (f.type === 'toggle') return `<div class="field span-${f.span || 1}" data-field="${f.name}"><label class="switch"><input type="checkbox" role="switch" id="${id}" name="${f.name}" ${v ? 'checked' : ''}><span class="track"></span><span class="switch-label">${esc(f.label)}</span></label>${f.help ? `<small class="help">${esc(f.help)}</small>` : ''}</div>`;
  const req = f.required ? ' <span class="req" aria-hidden="true">*</span>' : '';
  return `<div class="field span-${f.span || 1}" data-field="${f.name}"><label for="${id}">${esc(f.label)}${req}</label>${control(f, v, id)}${f.help ? `<small class="help">${esc(f.help)}</small>` : ''}<small class="err" role="alert"></small></div>`;
}
export const fieldsHTML = (fields, values = {}) => `<div class="form-grid">${fields.map((f) => fieldHTML(f, values[f.name])).join('')}</div>`;

export function readForm(root, fields) {
  const out = {};
  for (const f of fields) {
    const el = $(`[name="${f.name}"]`, root); if (!el) continue;
    if (f.type === 'toggle') out[f.name] = el.checked;
    else if (f.type === 'number') out[f.name] = el.value === '' ? '' : Number(el.value);
    else if (f.type === 'file') { try { out[f.name] = el.value ? JSON.parse(el.value) : null; } catch { out[f.name] = null; } }
    else if (f.type === 'richtext' || f.type === 'image') out[f.name] = el.value;
    else out[f.name] = el.value.trim();
  }
  return out;
}

const URL_RE = /^(https?:\/\/|\/|#|mailto:|[\w\-./]+\.(html|pdf)(#[\w-]*)?$)/i;
export function validateForm(root, fields) {
  const vals = readForm(root, fields); let first = null;
  for (const f of fields) {
    const wrap = $(`[data-field="${f.name}"]`, root); if (!wrap || wrap.hidden) continue;
    const v = vals[f.name]; let msg = '';
    const empty = v === '' || v == null || (f.type === 'richtext' && !$('.rte-area', wrap)?.textContent.trim());
    if (f.required && empty) msg = `${f.label} is required.`;
    else if (!empty && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = 'Enter a valid email address.';
    else if (!empty && f.type === 'url' && !URL_RE.test(v)) msg = 'Enter a valid URL (https://…) or a page link.';
    else if (f.slug && !empty && !/^[a-z0-9\u0980-\u09ff]+(-[a-z0-9\u0980-\u09ff]+)*$/.test(v)) msg = 'Use lowercase letters, numbers and hyphens only.';
    else if (!msg && f.validate) msg = f.validate(v, vals) || '';
    const err = $('.err', wrap); if (err) err.textContent = msg;
    wrap.classList.toggle('invalid', !!msg);
    $('[name]', wrap)?.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg && !first) first = wrap;
  }
  if (first) { (first.querySelector('input:not([type=hidden]),select,textarea,.rte-area') || first).focus?.(); toast('Please fix the highlighted fields.', 'error'); }
  return !first;
}

export function bindForm(root, fields) {
  const refresh = () => { const v = readForm(root, fields); fields.forEach((f) => { if (f.show) { const w = $(`[data-field="${f.name}"]`, root); if (w) w.hidden = !f.show(v); } }); };
  root.addEventListener('input', (e) => {
    const rte = e.target.closest('.rte-area');
    if (rte) $('input[type=hidden]', rte.parentElement).value = sanitizeHtml(rte.innerHTML);
    fields.filter((f) => f.slugFrom && e.target.name === f.slugFrom).forEach((f) => { const s = $(`[name="${f.name}"]`, root); if (s && !s.dataset.touched) s.value = slugify(e.target.value); });
    if (e.target.name && fields.some((f) => f.name === e.target.name && f.slugFrom)) e.target.dataset.touched = '1';
    refresh();
  });
  root.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.type === 'file' && t.closest('[data-img]')) await setImage(t.closest('[data-img]'), t.files[0]);
    else if (t.type === 'file' && t.closest('[data-file]')) setFile(t.closest('[data-file]'), t.files[0]);
    refresh();
  });
  root.addEventListener('click', (e) => {
    const c = e.target.closest('[data-img-clear]'); if (c) { const w = c.closest('[data-img]'); $('input[type=hidden]', w).value = ''; $('.img-preview', w).innerHTML = imgPreview(''); }
    const fc = e.target.closest('[data-file-clear]'); if (fc) { const w = fc.closest('[data-file]'); $('input[type=hidden]', w).value = ''; $('.file-chip', w).innerHTML = '<span class="muted">No file selected</span>'; $('[data-file-preview]', w).disabled = true; }
    const fp = e.target.closest('[data-file-preview]'); if (fp && !fp.disabled) previewFile($('input[type=hidden]', fp.closest('[data-file]')).value);
    const btn = e.target.closest('.rte-btn'); if (btn) rteCommand(btn);
  });
  root.addEventListener('mousedown', (e) => { if (e.target.closest('.rte-btn')) e.preventDefault(); });
  ['dragover', 'drop'].forEach((ev) => root.addEventListener(ev, async (e) => {
    const w = e.target.closest('[data-img]'); if (!w) return; e.preventDefault();
    w.classList.toggle('drag', ev === 'dragover');
    if (ev === 'drop') await setImage(w, e.dataTransfer.files[0]);
  }));
  root.addEventListener('dragleave', (e) => e.target.closest?.('[data-img]')?.classList.remove('drag'));
  fields.filter((f) => f.slugFrom).forEach((f) => { const s = $(`[name="${f.name}"]`, root); if (s && s.value) s.dataset.touched = '1'; });
  refresh();
}

async function setImage(w, file) {
  if (!file) return;
  try { const url = await readImage(file); $('input[type=hidden]', w).value = url; $('.img-preview', w).innerHTML = imgPreview(url); }
  catch (err) { toast(err.message, 'error'); }
}
function setFile(w, file) {
  if (!file) return;
  if (file.type !== 'application/pdf') return toast('Only PDF files are supported here.', 'error');
  if (file.size > 10 * 1048576) return toast('File is larger than 10 MB.', 'error');
  const meta = { name: file.name, size: file.size };
  blobs.set(`${meta.name}|${meta.size}`, URL.createObjectURL(file));
  $('input[type=hidden]', w).value = JSON.stringify(meta);
  $('.file-chip', w).innerHTML = `${icon('file', 16)} <span>${esc(meta.name)} · ${fmtBytes(meta.size)}</span>`;
  $('[data-file-preview]', w).disabled = false;
}
export function previewFile(json) {
  let meta; try { meta = JSON.parse(json); } catch { return; }
  const url = blobs.get(`${meta.name}|${meta.size}`);
  modal({ title: meta.name, size: 'lg', body: url ? `<iframe class="pdf-frame" src="${url}" title="PDF preview"></iframe>` : `<div class="empty"><p>The preview is only available in the session where the file was chosen. (Simulation: no server-side file storage yet.)</p></div>` });
}
function rteCommand(btn) {
  const area = $('.rte-area', btn.closest('[data-rte]')); area.focus();
  const { cmd, arg } = btn.dataset;
  if (cmd === 'link') { const u = prompt('Link URL (https://…)'); if (u && /^(https?:\/\/|mailto:|\/|#)/i.test(u)) document.execCommand('createLink', false, u); else if (u) toast('Only http(s), mailto, relative and # links are allowed.', 'error'); }
  else if (cmd === 'image') { const u = prompt('Image URL (https://… or assets/…)'); if (u && /^(https?:\/\/|assets\/|\/)/i.test(u)) document.execCommand('insertImage', false, u); else if (u) toast('Enter a valid image URL.', 'error'); }
  else document.execCommand(cmd, false, arg || null);
  area.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Open a modal form. onSubmit(values) may be async; return false to keep the dialog open. */
export function openForm({ title, fields, values = {}, submitText = 'Save', size = 'md', onSubmit, extra = '' }) {
  const id = `frm-${Math.random().toString(36).slice(2, 7)}`;
  const m = modal({ title, size, body: `<form id="${id}" novalidate>${extra}${fieldsHTML(fields, values)}</form>`, footer: `<button type="button" class="btn" data-close>Cancel</button><button type="submit" form="${id}" class="btn btn-primary">${esc(submitText)}</button>` });
  const form = $('form', m.el); bindForm(form, fields);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!validateForm(form, fields)) return;
    const btn = $('[type=submit]', m.el); btn.disabled = true;
    try { const r = await onSubmit(readForm(form, fields), m); if (r !== false) m.close(); } catch (err) { toast(err.message || 'Could not save.', 'error'); }
    btn.disabled = false;
  });
  setTimeout(() => $('input:not([type=hidden]):not([type=file]),textarea,select', form)?.focus(), 30);
  return m;
}
