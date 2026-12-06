import { esc, raw, str } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { heroService, pagesService } from '../services/index.js';
import { store } from '../core/store.js';
import { toast, confirmDialog, emptyState, sortable, gripHandle, badge } from '../components/ui.js';
import { openForm } from '../components/form.js';

const PAGES = [['home', 'Home'], ['about', 'About Us'], ['history', 'History'], ['gallery', 'Gallery'], ['executive', 'Executive Members'], ['notices', 'Notices'], ['contact', 'Contact Us']];
const FIELDS = [
  { name: 'desktopImage', label: 'Desktop hero image', type: 'image', required: true, span: 2 }, { name: 'mobileImage', label: 'Mobile hero image', type: 'image', span: 2, help: 'Optional. Desktop image is used when empty.' },
  { name: 'heading', label: 'Heading', required: true, span: 2 }, { name: 'subtitle', label: 'Subtitle', span: 2 }, { name: 'description', label: 'Description', type: 'textarea', rows: 3, span: 2 },
  { name: 'buttonText', label: 'Button text' }, { name: 'buttonUrl', label: 'Button URL', type: 'url' },
  { name: 'position', label: 'Image position', type: 'select', options: ['top', 'center', 'bottom', 'left', 'right'] }, { name: 'enabled', label: 'Slide enabled', type: 'toggle' },
];

export default async function render(root, ctx) {
  const st = { page: 'home', dev: 'desktop', idx: 0 };
  const flags = () => store.get('hero.pages', {});
  const draw = async () => {
    const slides = (await heroService.all()).filter((s) => s.page === st.page).sort((a, b) => a.order - b.order);
    const on = flags()[st.page] !== false; const edit = can('hero', 'edit');
    const en = slides.filter((s) => s.enabled); const n = Math.max(1, en.length); const pos = ((st.idx % n) + n) % n; const cur = en[pos];
    root.innerHTML = `<div class="tabs scroll-x" role="tablist">${PAGES.map(([k, l]) => `<button type="button" role="tab" class="tab ${k === st.page ? 'active' : ''}" data-page="${k}" aria-selected="${k === st.page}">${l}</button>`).join('')}</div>
    <div class="grid-2 hero-grid">
      <div class="card"><div class="card-head"><h3>${esc(PAGES.find((p) => p[0] === st.page)[1])} hero</h3>${edit ? `<label class="switch"><input type="checkbox" role="switch" data-onoff ${on ? 'checked' : ''}><span class="track"></span><span class="switch-label">Hero enabled</span></label>` : ''}</div>
        <div class="card-pad"><ul class="slist" data-slides>${slides.map((s) => `<li class="srow slide-row" data-id="${s.id}">${edit ? gripHandle() : ''}<img src="${esc(s.desktopImage)}" alt=""><span><b>${esc(s.heading)}</b><small>${esc(s.subtitle || '')}</small></span>${str(badge(s.enabled ? 'active' : 'disabled'))}<div class="row-actions">${edit ? `<button type="button" class="icon-btn" data-edit aria-label="Edit slide" title="Edit slide">${icon('pencil', 16)}</button>` : ''}${can('hero', 'delete') ? `<button type="button" class="icon-btn danger" data-del aria-label="Delete slide" title="Delete slide">${icon('trash', 16)}</button>` : ''}</div></li>`).join('') || str(emptyState('No slides', 'Add the first slide for this page.'))}</ul>
        ${can('hero', 'create') ? `<button type="button" class="btn btn-primary" data-add>${icon('plus', 16)} Add hero slide</button>` : ''}${st.page === 'home' ? '<p class="muted help">The homepage slider supports multiple slides.</p>' : ''}</div></div>
      <div class="card"><div class="card-head"><h3>Preview</h3><div class="seg"><button type="button" class="seg-btn ${st.dev === 'desktop' ? 'active' : ''}" data-dev="desktop" aria-label="Desktop preview">${icon('desktop', 16)}</button><button type="button" class="seg-btn ${st.dev === 'mobile' ? 'active' : ''}" data-dev="mobile" aria-label="Mobile preview">${icon('mobile', 16)}</button></div></div>
        <div class="card-pad">${!on ? str(emptyState('Hero is disabled', 'Visitors will not see a hero on this page.')) : cur ? `<div class="hero-prev ${st.dev}" style="background-image:url('${esc(st.dev === 'mobile' && cur.mobileImage ? cur.mobileImage : cur.desktopImage)}');background-position:${esc(cur.position)}"><div class="hero-ov"><small>${esc(cur.subtitle || '')}</small><h2>${esc(cur.heading)}</h2><p>${esc(cur.description || '')}</p>${cur.buttonText ? `<span class="hero-btn">${esc(cur.buttonText)}</span>` : ''}</div></div>${en.length > 1 ? `<div class="prev-nav"><button type="button" class="btn btn-sm" data-nav="-1">${icon('chevron-left', 14)}</button><span class="muted">Slide ${pos + 1} of ${en.length}</span><button type="button" class="btn btn-sm" data-nav="1">${icon('chevron-right', 14)}</button></div>` : ''}` : str(emptyState('No enabled slides', ''))}</div></div>
    </div>`;
    const ul = root.querySelector('[data-slides]'); if (edit && slides.length) sortable(ul, { item: '.srow', handle: '[data-grip]', onEnd: async (ids) => { for (const [i, id] of ids.entries()) await heroService.update(id, { order: i + 1 }, { silent: true }); toast('Slide order saved.'); draw(); } });
  };
  root.onclick = async (e) => {
    const pg = e.target.closest('[data-page]'); if (pg) { st.page = pg.dataset.page; st.idx = 0; return draw(); }
    const dv = e.target.closest('[data-dev]'); if (dv) { st.dev = dv.dataset.dev; return draw(); }
    const nv = e.target.closest('[data-nav]'); if (nv) { st.idx += Number(nv.dataset.nav); return draw(); }
    if (e.target.closest('[data-add]')) { const n = (await heroService.all()).filter((s) => s.page === st.page).length; return openForm({ title: 'Add hero slide', fields: FIELDS, values: { enabled: true, position: 'center' }, size: 'lg', onSubmit: async (v) => { await heroService.create({ ...v, page: st.page, order: n + 1 }); toast('Slide added.'); draw(); } }); }
    const row = e.target.closest('.slide-row'); if (!row) return; const s = await heroService.get(row.dataset.id);
    if (e.target.closest('[data-edit]')) openForm({ title: 'Edit hero slide', fields: FIELDS, values: s, size: 'lg', onSubmit: async (v) => { await heroService.update(s.id, v); toast('Slide updated.'); draw(); } });
    if (e.target.closest('[data-del]') && await confirmDialog({ title: 'Delete slide?', message: `“${s.heading}” will be removed.`, confirmText: 'Delete', danger: true })) { await heroService.remove(s.id); toast('Slide deleted.'); draw(); }
  };
  root.onchange = (e) => { if (e.target.matches('[data-onoff]')) { store.set('hero.pages', { ...flags(), [st.page]: e.target.checked }); toast(e.target.checked ? 'Hero enabled.' : 'Hero disabled.'); draw(); } };
  await draw();
}
