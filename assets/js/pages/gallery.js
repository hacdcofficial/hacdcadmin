import { esc, raw, str, fmtDate, readImage, uid } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { galleryService } from '../services/index.js';
import { badge, toast, confirmDialog, modal, emptyState, sortable, gripHandle, lightbox } from '../components/ui.js';
import { openForm } from '../components/form.js';
import { debounce } from '../core/util.js';

const ALB_FIELDS = [
  { name: 'title', label: 'Album title', required: true, span: 2 }, { name: 'eventName', label: 'Event name', required: true }, { name: 'eventDate', label: 'Event date', type: 'date', required: true },
  { name: 'description', label: 'Description', type: 'textarea', span: 2 }, { name: 'status', label: 'Status', type: 'select', options: [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }] },
];

export default async function render(root, ctx) {
  if (ctx.param) return album(root, ctx);
  ctx.setActions(raw(can('gallery', 'create') ? `<button type="button" class="btn btn-primary" data-create>${icon('plus', 16)} Create album</button>` : ''));
  const st = { q: '', status: '' };
  root.innerHTML = `<div class="card"><div class="card-pad"><div class="toolbar"><label class="search"><span class="sr-only">Search albums</span>${icon('search', 16)}<input type="search" placeholder="Search albums or events…" data-q></label><label class="filter"><span class="sr-only">Status</span><select data-s><option value="">Status: All</option><option value="published">Published</option><option value="draft">Draft</option></select></label></div><div data-grid></div></div></div>`;
  const grid = root.querySelector('[data-grid]');
  const draw = async () => {
    const { items } = await galleryService.list({ search: st.q, searchKeys: ['title', 'eventName'], filters: { status: st.status }, sort: { key: 'eventDate', dir: 'desc' } });
    const total = (await galleryService.all()).reduce((a, b) => a + b.images.length, 0);
    grid.innerHTML = `<p class="muted gal-sum">${items.length} album(s) · ${total} images in total</p>` + (items.length ? `<div class="album-grid">${items.map((a) => { const cover = (a.images.find((i) => i.featured) || a.images[0])?.src; return `<article class="album" data-id="${a.id}"><a href="#/gallery/${a.id}" class="album-cover">${cover ? `<img src="${esc(cover)}" alt="">` : `<span>${icon('image', 30)}</span>`}<span class="album-count">${a.images.length} photos</span></a><div class="album-body"><div class="album-top"><h3>${esc(a.title)}</h3>${str(badge(a.status))}</div><p class="muted">${esc(a.eventName)} · ${fmtDate(a.eventDate)}</p><div class="row-actions"><a class="icon-btn" href="#/gallery/${a.id}" aria-label="Open album" title="Open album">${icon('eye', 16)}</a>${can('gallery', 'publish') ? `<button type="button" class="icon-btn" data-pub aria-label="${a.status === 'published' ? 'Unpublish' : 'Publish'}" title="${a.status === 'published' ? 'Unpublish' : 'Publish'}">${icon(a.status === 'published' ? 'x' : 'check', 16)}</button>` : ''}${can('gallery', 'edit') ? `<button type="button" class="icon-btn" data-edit aria-label="Edit album" title="Edit album">${icon('pencil', 16)}</button>` : ''}${can('gallery', 'delete') ? `<button type="button" class="icon-btn danger" data-del aria-label="Delete album" title="Delete album">${icon('trash', 16)}</button>` : ''}</div></div></article>`; }).join('')}</div>` : str(emptyState('No albums found', 'Create an album to start uploading photos.')));
  };
  const create = () => openForm({ title: 'Create album', fields: ALB_FIELDS, values: { status: 'draft', eventDate: new Date().toISOString().slice(0, 10) }, submitText: 'Create album', onSubmit: async (v) => { const a = await galleryService.create({ ...v, images: [] }); toast('Album created. Now add photos.'); location.hash = `#/gallery/${a.id}`; } });
  ctx.onAction('[data-create]', create);
  root.addEventListener('input', debounce((e) => { if (e.target.matches('[data-q]')) { st.q = e.target.value.trim(); draw(); } }, 150));
  root.addEventListener('change', (e) => { if (e.target.matches('[data-s]')) { st.status = e.target.value; draw(); } });
  root.addEventListener('click', async (e) => {
    const card = e.target.closest('.album'); if (!card) return; const a = await galleryService.get(card.dataset.id);
    if (e.target.closest('[data-pub]')) { const live = a.status === 'published'; await galleryService.update(a.id, { status: live ? 'draft' : 'published' }, { action: live ? 'unpublish' : 'publish' }); toast(live ? 'Album unpublished.' : 'Album published.'); draw(); }
    if (e.target.closest('[data-edit]')) openForm({ title: 'Edit album', fields: ALB_FIELDS, values: a, onSubmit: async (v) => { await galleryService.update(a.id, v); toast('Album updated.'); draw(); } });
    if (e.target.closest('[data-del]') && await confirmDialog({ title: 'Delete album?', message: `“${a.title}” and its ${a.images.length} photo(s) will be removed from this demo data.`, confirmText: 'Delete album', danger: true })) { await galleryService.remove(a.id); toast('Album deleted.'); draw(); }
  });
  await draw();
}

async function album(root, ctx) {
  let a = await galleryService.get(ctx.param);
  if (!a) { root.innerHTML = str(emptyState('Album not found', 'It may have been deleted.', '<a class="btn" href="#/gallery">Back to gallery</a>')); return; }
  ctx.setActions(raw(`<a class="btn" href="#/gallery">${icon('chevron-left', 16)} All albums</a>`));
  document.querySelector('#pageTitle').textContent = a.title;
  const edit = can('gallery', 'edit');
  const save = async (patch, silent) => { a = await galleryService.update(a.id, patch, silent ? { silent: true } : {}); };
  const draw = () => {
    root.innerHTML = `<div class="card"><div class="card-pad"><div class="meta-row">${str(badge(a.status))}<span class="muted">${esc(a.eventName)} · ${fmtDate(a.eventDate)} · ${a.images.length} photos</span></div>${a.description ? `<p>${esc(a.description)}</p>` : ''}
      ${edit ? `<div class="dropzone" data-drop tabindex="0"><input type="file" accept="image/*" multiple hidden data-files>${icon('upload', 26)}<p><b>Drag &amp; drop images here</b> or <button type="button" class="link-btn" data-pick>browse</button></p><small class="muted">Images are downscaled and kept in your browser only (simulation, no server upload yet).</small></div>` : ''}
      ${a.images.length ? `<p class="muted">${edit ? 'Drag the handle to reorder. ' : ''}The star marks the album cover (featured image).</p><div class="img-grid" data-grid>${a.images.map((i) => `<figure class="gimg" data-id="${i.id}">${edit ? gripHandle('Drag to reorder') : ''}<button type="button" class="gthumb" data-open aria-label="Preview ${esc(i.caption || 'image')}"><img src="${esc(i.src)}" alt="${esc(i.caption)}" loading="lazy"></button><figcaption><span>${esc(i.caption || 'No caption')}</span></figcaption>${edit ? `<div class="gtools"><button type="button" class="icon-btn ${i.featured ? 'on' : ''}" data-feat aria-label="Set as featured" title="Featured image">${icon('star', 15)}</button><button type="button" class="icon-btn" data-cap aria-label="Edit caption" title="Edit caption">${icon('pencil', 15)}</button>${can('gallery', 'delete') ? `<button type="button" class="icon-btn danger" data-rm aria-label="Delete image" title="Delete image">${icon('trash', 15)}</button>` : ''}</div>` : ''}</figure>`).join('')}</div>` : str(emptyState('No photos yet', 'Upload photos using the area above.'))}
    </div></div>`;
    const grid = root.querySelector('[data-grid]');
    if (grid && edit) sortable(grid, { item: '.gimg', handle: '[data-grip]', axis: 'x', onEnd: async (ids) => { const map = Object.fromEntries(a.images.map((i) => [i.id, i])); await save({ images: ids.map((id) => map[id]) }, true); toast('Order saved.'); } });
  };
  const add = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/')); if (!list.length) return toast('Please choose image files.', 'error');
    const imgs = []; for (const f of list) { try { imgs.push({ id: uid('img'), src: await readImage(f, 640, 0.75), caption: f.name.replace(/\.[^.]+$/, ''), description: '', featured: false }); } catch (e) { toast(e.message, 'error'); } }
    if (imgs.length) { await save({ images: [...a.images, ...imgs] }); toast(`${imgs.length} image(s) added.`); draw(); }
  };
  root.onclick = async (e) => {
    if (e.target.closest('[data-pick]')) root.querySelector('[data-files]').click();
    const f = e.target.closest('.gimg'); if (!f) return; const img = a.images.find((i) => i.id === f.dataset.id);
    if (e.target.closest('[data-open]')) lightbox(img.src, img.caption);
    if (e.target.closest('[data-feat]')) { await save({ images: a.images.map((i) => ({ ...i, featured: i.id === img.id })) }); toast('Featured image set.'); draw(); }
    if (e.target.closest('[data-cap]')) openForm({ title: 'Image details', fields: [{ name: 'caption', label: 'Caption' }, { name: 'description', label: 'Description', type: 'textarea' }], values: img, onSubmit: async (v) => { await save({ images: a.images.map((i) => (i.id === img.id ? { ...i, ...v } : i)) }); toast('Image updated.'); draw(); } });
    if (e.target.closest('[data-rm]') && await confirmDialog({ title: 'Delete image?', message: 'This photo will be removed from the album.', confirmText: 'Delete', danger: true })) { await save({ images: a.images.filter((i) => i.id !== img.id) }); toast('Image deleted.'); draw(); }
  };
  root.onchange = (e) => { if (e.target.matches('[data-files]')) add(e.target.files); };
  root.ondragover = (e) => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('drag'); } };
  root.ondragleave = (e) => e.target.closest?.('[data-drop]')?.classList.remove('drag');
  root.ondrop = (e) => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.remove('drag'); add(e.dataTransfer.files); } };
  draw();
}
