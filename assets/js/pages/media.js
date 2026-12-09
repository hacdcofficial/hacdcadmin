import { esc, str, raw, fmtBytes, fmtDate, readImage, uid, copyText, debounce } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can, session } from '../core/session.js';
import { mediaService } from '../services/index.js';
import { toast, confirmDialog, emptyState, modal } from '../components/ui.js';
import { openForm } from '../components/form.js';

export default async function render(root, ctx) {
  const st = { q: '', type: '' };
  ctx.setActions(raw(can('media', 'create') ? `<button type="button" class="btn btn-primary" data-up>${icon('upload', 16)} Upload files</button><input type="file" id="mfile" multiple hidden accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt">` : ''));
  root.innerHTML = `<div class="card"><div class="card-pad"><div class="toolbar"><label class="search"><span class="sr-only">Search files</span>${icon('search', 16)}<input type="search" placeholder="Search files…" data-q></label><label class="filter"><span class="sr-only">Type</span><select data-t><option value="">Type: All</option><option value="image">Images</option><option value="document">Documents</option></select></label></div><div class="dropzone slim" data-drop>${icon('upload', 20)} Drop files here to upload <small class="muted">(demo: images are kept in your browser; documents keep only their details)</small></div><div data-grid></div></div></div>`;
  const grid = root.querySelector('[data-grid]');
  const draw = async () => {
    const { items } = await mediaService.list({ search: st.q, searchKeys: ['name', 'alt'], filters: { type: st.type }, sort: { key: 'uploadedAt', dir: 'desc' } });
    grid.innerHTML = items.length ? `<div class="media-grid">${items.map((f) => `<button type="button" class="mitem" data-id="${f.id}" aria-label="Open details for ${esc(f.name)}">${f.type === 'image' && f.src ? `<img src="${esc(f.src)}" alt="${esc(f.alt || '')}" loading="lazy">` : `<span class="mdoc">${icon('file', 34)}<b>.${esc(f.ext)}</b></span>`}<span class="mname">${esc(f.name)}</span><small>${fmtBytes(f.size)}</small></button>`).join('')}</div>` : str(emptyState('No files found', 'Upload files or change the search.'));
  };
  const upload = async (files) => {
    let n = 0;
    for (const f of files) {
      if (f.size > 15 * 1048576) { toast(`${f.name} is larger than 15 MB.`, 'error'); continue; }
      const ext = f.name.split('.').pop().toLowerCase(); const img = f.type.startsWith('image/');
      let src = ''; if (img) { try { src = await readImage(f, 900, 0.78); } catch (e) { toast(e.message, 'error'); continue; } }
      await mediaService.create({ name: f.name, type: img ? 'image' : 'document', ext, size: f.size, src, alt: '', uploadedAt: new Date().toISOString(), uploadedBy: session.user.name }); n++;
    }
    if (n) { toast(`${n} file(s) added to the library.`); draw(); }
  };
  ctx.onAction('[data-up]', () => document.getElementById('mfile').click());
  document.getElementById('mfile')?.addEventListener('change', (e) => upload(e.target.files));
  root.addEventListener('input', debounce((e) => { if (e.target.matches('[data-q]')) { st.q = e.target.value.trim(); draw(); } }, 150));
  root.addEventListener('change', (e) => { if (e.target.matches('[data-t]')) { st.type = e.target.value; draw(); } });
  root.addEventListener('dragover', (e) => { const z = e.target.closest('[data-drop]'); if (z && can('media', 'create')) { e.preventDefault(); z.classList.add('drag'); } });
  root.addEventListener('dragleave', (e) => e.target.closest?.('[data-drop]')?.classList.remove('drag'));
  root.addEventListener('drop', (e) => { const z = e.target.closest('[data-drop]'); if (z && can('media', 'create')) { e.preventDefault(); z.classList.remove('drag'); upload(e.dataTransfer.files); } });
  root.addEventListener('click', async (e) => {
    const it = e.target.closest('.mitem'); if (!it) return; const f = await mediaService.get(it.dataset.id);
    const url = `/uploads/${f.name}`; const edit = can('media', 'edit');
    const m = modal({ title: f.name, size: 'lg', body: raw(`<div class="detail cols">${f.type === 'image' && f.src ? `<img class="detail-photo" src="${esc(f.src)}" alt="${esc(f.alt || '')}">` : `<div class="mdoc big">${icon('file', 60)}</div>`}<dl class="dl"><dt>Type</dt><dd>${esc(f.type)} (.${esc(f.ext)})</dd><dt>Size</dt><dd>${fmtBytes(f.size)}</dd><dt>Uploaded</dt><dd>${fmtDate(f.uploadedAt)} by ${esc(f.uploadedBy)}</dd><dt>URL</dt><dd><code>${esc(url)}</code></dd>${f.alt ? `<dt>Alt text</dt><dd>${esc(f.alt)}</dd>` : ''}</dl></div>`), footer: raw(`<button type="button" class="btn" data-copy>${icon('copy', 15)} Copy URL</button>${edit ? `<button type="button" class="btn" data-ren>${icon('pencil', 15)} Rename / alt text</button>` : ''}${can('media', 'delete') ? `<button type="button" class="btn btn-danger" data-del>${icon('trash', 15)} Delete</button>` : ''}`) });
    m.el.querySelector('[data-copy]').onclick = async () => toast((await copyText(url)) ? 'URL copied (simulated path).' : 'Copy failed.', 'info');
    m.el.querySelector('[data-ren]')?.addEventListener('click', () => { m.close(); openForm({ title: 'Rename file', fields: [{ name: 'name', label: 'File name', required: true }, ...(f.type === 'image' ? [{ name: 'alt', label: 'Alt text', help: 'Describe the image for screen readers.' }] : [])], values: f, onSubmit: async (v) => { await mediaService.update(f.id, v); toast('File updated.'); draw(); } }); });
    m.el.querySelector('[data-del]')?.addEventListener('click', async () => { m.close(); if (await confirmDialog({ title: 'Delete file?', message: `“${f.name}” will be removed from the library.`, confirmText: 'Delete', danger: true })) { await mediaService.remove(f.id); toast('File deleted.'); draw(); } });
  });
  await draw();
}
