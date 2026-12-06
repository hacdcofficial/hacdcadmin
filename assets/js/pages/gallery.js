import { esc, raw, str, fmtDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { galleryService, getGalleryCategories, saveGalleryCategories } from '../services/index.js';
import { uploadFile, validate } from '../services/storage.js';
import { badge, toast, confirmDialog, modal, emptyState, sortable, gripHandle, lightbox } from '../components/ui.js';
import { openForm } from '../components/form.js';
import { debounce } from '../core/util.js';

let CATS = ['events'];
const albFields = () => [
  { name: 'title', label: 'Album title', required: true, span: 2 }, { name: 'eventName', label: 'Event name', required: true }, { name: 'eventDate', label: 'Event date', type: 'date', required: true },
  { name: 'category', label: 'Category', type: 'select', options: CATS, required: true, help: 'Used by the filter buttons on the website gallery.' }, { name: 'status', label: 'Status', type: 'select', options: can('gallery', 'publish') ? [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }] : [{ value: 'draft', label: 'Draft' }] },
  { name: 'description', label: 'Description', type: 'textarea', span: 2 },
];

export default async function render(root, ctx) {
  if (ctx.param) return album(root, ctx);
  CATS = await getGalleryCategories();
  ctx.setActions(raw((can('gallery', 'create') ? `<button type="button" class="btn btn-primary" data-create>${icon('plus', 16)} Create album</button>` : '') + (can('gallery', 'publish') ? `<button type="button" class="btn" data-cats>${icon('layers', 16)} Categories</button>` : '')));
  const st = { q: '', status: '' };
  root.innerHTML = `<div class="card"><div class="card-pad"><div class="toolbar"><label class="search"><span class="sr-only">Search albums</span>${icon('search', 16)}<input type="search" placeholder="Search albums or events…" data-q></label><label class="filter"><span class="sr-only">Status</span><select data-s><option value="">Status: All</option><option value="published">Published</option><option value="draft">Draft</option></select></label></div><div data-grid></div></div></div>`;
  const grid = root.querySelector('[data-grid]');
  const draw = async () => {
    const { items } = await galleryService.list({ search: st.q, searchKeys: ['title', 'eventName'], filters: { status: st.status }, sort: { key: 'eventDate', dir: 'desc' } });
    const total = await galleryService.countImages();
    grid.innerHTML = `<p class="muted gal-sum">${items.length} album(s) shown · ${total} images in total</p>` + (items.length ? `<div class="album-grid">${items.map((a) => { const cover = (a.images.find((i) => i.featured) || a.images[0])?.src; return `<article class="album" data-id="${a.id}"><a href="#/gallery/${a.id}" class="album-cover">${cover ? `<img src="${esc(cover)}" alt="">` : `<span>${icon('image', 30)}</span>`}<span class="album-count">${a.images.length} photos</span></a><div class="album-body"><div class="album-top"><h3>${esc(a.title)}</h3>${str(badge(a.status))}</div><p class="muted">${esc(a.eventName)} · ${fmtDate(a.eventDate)}</p><div class="row-actions"><a class="icon-btn" href="#/gallery/${a.id}" aria-label="Open album" title="Open album">${icon('eye', 16)}</a>${can('gallery', 'publish') ? `<button type="button" class="icon-btn" data-pub aria-label="${a.status === 'published' ? 'Unpublish' : 'Publish'}" title="${a.status === 'published' ? 'Unpublish' : 'Publish'}">${icon(a.status === 'published' ? 'x' : 'check', 16)}</button>` : ''}${can('gallery', 'edit') ? `<button type="button" class="icon-btn" data-edit aria-label="Edit album" title="Edit album">${icon('pencil', 16)}</button>` : ''}${can('gallery', 'delete') ? `<button type="button" class="icon-btn danger" data-del aria-label="Delete album" title="Delete album">${icon('trash', 16)}</button>` : ''}</div></div></article>`; }).join('')}</div>` : str(emptyState('No albums found', 'Create an album to start uploading photos.')));
  };
  const create = () => openForm({ title: 'Create album', fields: albFields(), values: { status: 'draft', category: CATS[0], eventDate: new Date().toISOString().slice(0, 10) }, submitText: 'Create album', onSubmit: async (v) => { const a = await galleryService.create({ ...v, images: [] }); toast('Album created. Now add photos.'); location.hash = `#/gallery/${a.id}`; } });
  ctx.onAction('[data-create]', create);
  ctx.onAction('[data-cats]', () => openForm({ title: 'Gallery categories', fields: [{ name: 'list', label: 'Categories (comma separated)', required: true, help: 'Lower-case words, e.g. events, competition, workshops. They become the filter buttons on the website.' }], values: { list: CATS.join(', ') }, onSubmit: async (v) => { const l = [...new Set(v.list.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))]; if (!l.length) throw new Error('Add at least one category.'); await saveGalleryCategories(l); CATS = l; toast('Categories saved.'); } }));
  root.addEventListener('input', debounce((e) => { if (e.target.matches('[data-q]')) { st.q = e.target.value.trim(); draw(); } }, 150));
  root.addEventListener('change', (e) => { if (e.target.matches('[data-s]')) { st.status = e.target.value; draw(); } });
  root.addEventListener('click', async (e) => {
    const card = e.target.closest('.album'); if (!card) return; const a = await galleryService.get(card.dataset.id);
    if (e.target.closest('[data-pub]')) { const live = a.status === 'published'; try { await galleryService.update(a.id, { status: live ? 'draft' : 'published' }); toast(live ? 'Album unpublished.' : 'Album published.'); draw(); } catch (err) { toast(err.message, 'error'); } }
    if (e.target.closest('[data-edit]')) openForm({ title: 'Edit album', fields: albFields(), values: a, onSubmit: async (v) => { await galleryService.update(a.id, v); toast('Album updated.'); draw(); } });
    if (e.target.closest('[data-del]') && await confirmDialog({ title: 'Delete album?', message: `“${a.title}” and its ${a.images.length} photo(s) will be permanently deleted.`, confirmText: 'Delete album', danger: true })) { try { await galleryService.remove(a.id); toast('Album deleted.'); draw(); } catch (err) { toast(err.message, 'error'); } }
  });
  await draw();
}

async function album(root, ctx) {
  let a = await galleryService.get(ctx.param);
  if (!a) { root.innerHTML = str(emptyState('Album not found', 'It may have been deleted.', '<a class="btn" href="#/gallery">Back to gallery</a>')); return; }
  ctx.setActions(raw(`<a class="btn" href="#/gallery">${icon('chevron-left', 16)} All albums</a>`));
  document.querySelector('#pageTitle').textContent = a.title;
  const edit = can('gallery', 'edit');
  const reload = async () => { a = await galleryService.get(a.id); draw(); };
  const guard = (fn) => async (...x) => { try { await fn(...x); } catch (err) { toast(err.message, 'error'); } };
  const draw = () => {
    root.innerHTML = `<div class="card"><div class="card-pad"><div class="meta-row">${str(badge(a.status))}<span class="muted">${esc(a.eventName)} · ${fmtDate(a.eventDate)} · ${esc(a.category)} · ${a.images.length} photos</span></div>${a.description ? `<p>${esc(a.description)}</p>` : ''}
      ${edit ? `<div class="dropzone" data-drop tabindex="0"><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-files>${icon('upload', 26)}<p><b>Drag &amp; drop images here</b> or <button type="button" class="link-btn" data-pick>browse</button></p><small class="muted">JPG, PNG or WebP up to 5 MB each. Images are resized and uploaded to Supabase Storage.</small></div><input type="file" accept="image/jpeg,image/png,image/webp" hidden data-replace>` : ''}
      ${a.images.length ? `<p class="muted">${edit ? 'Drag the handle to reorder. ' : ''}The star marks the album cover (featured image).</p><div class="img-grid" data-grid>${a.images.map((i) => `<figure class="gimg" data-id="${i.id}">${edit ? gripHandle('Drag to reorder') : ''}<button type="button" class="gthumb" data-open aria-label="Preview ${esc(i.caption || 'image')}"><img src="${esc(i.src)}" alt="${esc(i.caption)}" loading="lazy"></button><figcaption><span>${esc(i.caption || 'No caption')}</span></figcaption>${edit ? `<div class="gtools"><button type="button" class="icon-btn ${i.featured ? 'on' : ''}" data-feat aria-label="Set as featured" title="Featured image">${icon('star', 15)}</button><button type="button" class="icon-btn" data-cap aria-label="Edit caption" title="Edit caption">${icon('pencil', 15)}</button><button type="button" class="icon-btn" data-rep aria-label="Replace image" title="Replace image">${icon('upload', 15)}</button>${can('gallery', 'delete') ? `<button type="button" class="icon-btn danger" data-rm aria-label="Delete image" title="Delete image">${icon('trash', 15)}</button>` : ''}</div>` : ''}</figure>`).join('')}</div>` : str(emptyState('No photos yet', 'Upload photos using the area above.'))}
    </div></div>`;
    const grid = root.querySelector('[data-grid]');
    if (grid && edit) sortable(grid, { item: '.gimg', handle: '[data-grip]', axis: 'x', onEnd: guard(async (ids) => { await galleryService.reorder(ids); toast('Order saved.'); }) });
  };
  const add = guard(async (files) => {
    let n = 0;
    for (const f of [...files]) { try { validate(f, 'image'); const up = await uploadFile(f, { bucket: 'hacdc-gallery', folder: a.id, max: 1800 }); await galleryService.addImage(a, up, f.name.replace(/\.[^.]+$/, '')); n++; } catch (e) { toast(`${f.name}: ${e.message}`, 'error'); } }
    if (n) { toast(`${n} image(s) added.`); await reload(); }
  });
  let replacing = null;
  root.onclick = async (e) => {
    if (e.target.closest('[data-pick]')) root.querySelector('[data-files]').click();
    const f = e.target.closest('.gimg'); if (!f) return; const img = a.images.find((i) => i.id === f.dataset.id);
    if (e.target.closest('[data-open]')) lightbox(img.src, img.caption);
    if (e.target.closest('[data-feat]')) guard(async () => { await galleryService.setCover(img.id); toast('Featured image set.'); await reload(); })();
    if (e.target.closest('[data-rep]')) { replacing = img; root.querySelector('[data-replace]').click(); }
    if (e.target.closest('[data-cap]')) openForm({ title: 'Image details', fields: [{ name: 'caption', label: 'Caption' }, { name: 'description', label: 'Description / alt text', type: 'textarea' }], values: img, onSubmit: async (v) => { await galleryService.updateImage(img.id, { caption: v.caption, description: v.description }); toast('Image updated.'); await reload(); } });
    if (e.target.closest('[data-rm]') && await confirmDialog({ title: 'Delete image?', message: 'This photo will be deleted from the album and from storage.', confirmText: 'Delete', danger: true })) guard(async () => { await galleryService.removeImage(img.id); toast('Image deleted.'); await reload(); })();
  };
  root.onchange = guard(async (e) => {
    if (e.target.matches('[data-files]')) await add(e.target.files);
    if (e.target.matches('[data-replace]') && replacing && e.target.files[0]) { const file = e.target.files[0]; validate(file, 'image'); const up = await uploadFile(file, { bucket: 'hacdc-gallery', folder: a.id, max: 1800 }); await galleryService.replaceImage(replacing.id, up); replacing = null; e.target.value = ''; toast('Image replaced.'); await reload(); }
  });
  root.ondragover = (e) => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('drag'); } };
  root.ondragleave = (e) => e.target.closest?.('[data-drop]')?.classList.remove('drag');
  root.ondrop = (e) => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.remove('drag'); add(e.dataTransfer.files); } };
  draw();
}
