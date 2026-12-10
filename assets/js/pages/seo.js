import { esc, str, raw } from '../core/util.js';
import { can } from '../core/session.js';
import { seoService } from '../services/index.js';
import { tabs, toast } from '../components/ui.js';
import { fieldsHTML, bindForm, readForm, validateForm } from '../components/form.js';
import { fmtDate } from '../core/util.js';

const PAGES = [['home', 'Home'], ['about', 'About Us'], ['history', 'History'], ['gallery', 'Gallery'], ['executive', 'Executive Members'], ['notices', 'Notices'], ['contact', 'Contact Us']];
const SITE = [{ name: 'siteName', label: 'Site name' }, { name: 'title', label: 'Website SEO title', required: true, span: 2, help: 'Ideal length: up to 60 characters.' }, { name: 'description', label: 'Website meta description', type: 'textarea', rows: 3, span: 2, required: true, help: 'Ideal length: up to 160 characters.' }, { name: 'canonical', label: 'Canonical URL', type: 'url', span: 2 }, { name: 'ogImage', label: 'Open Graph image', type: 'image', span: 2, help: 'Recommended 1200 × 630.' }];
const prev = (v, url) => `<div class="seo-prev"><div class="g-snip"><small>${esc(url || 'https://hacdcofficial.github.io/hacdc/')}</small><h4>${esc(v.title || 'Untitled')}</h4><p>${esc((v.description || '').slice(0, 160))}</p></div><div class="og-card">${v.ogImage ? `<img src="${esc(v.ogImage)}" alt="">` : '<div class="og-ph">No image</div>'}<div><small>HACDC.CLUB</small><b>${esc(v.title || 'Untitled')}</b><span>${esc((v.description || '').slice(0, 110))}</span></div></div></div>`;

export default async function render(root) {
  const data = await seoService.get(); const edit = can('seo', 'edit');
  tabs(root, [{ key: 'site', label: 'Website' }, { key: 'pages', label: 'Pages' }, { key: 'sitemap', label: 'Sitemap' }, { key: 'social', label: 'Social sharing preview' }], { onChange: (k, panel) => {
    if (k === 'site' || k === 'pages') {
      const sel = k === 'pages' ? `<div class="field"><label for="pg">Page</label><select id="pg">${PAGES.map(([id, l]) => `<option value="${id}">${l}</option>`).join('')}</select></div>` : '';
      panel.innerHTML = `<div class="grid-2"><form class="card" novalidate><div class="card-pad">${sel}<div id="fl"></div>${edit ? '<div class="form-actions"><button class="btn btn-primary" type="submit">Save SEO</button></div>' : ''}</div></form><div class="card"><div class="card-head"><h3>Search & social preview</h3></div><div class="card-pad" id="pv"></div></div></div>`;
      const form = panel.querySelector('form'); let cur = 'home';
      const fields = k === 'site' ? SITE : [{ name: 'title', label: 'Page SEO title', required: true, span: 2 }, { name: 'description', label: 'Page meta description', type: 'textarea', rows: 3, span: 2 }, { name: 'canonical', label: 'Canonical URL', type: 'url', span: 2 }, { name: 'ogImage', label: 'Open Graph image', type: 'image', span: 2 }];
      const src = () => (k === 'site' ? data.site : data.pages[cur]);
      const mount = () => { const fl = panel.querySelector('#fl'); fl.innerHTML = fieldsHTML(fields, src()); bindForm(fl, fields); if (!edit) fl.querySelectorAll('input,textarea,select').forEach((x) => { x.disabled = true; }); upd(); };
      const upd = () => { const v = { ...src(), ...readForm(panel.querySelector('#fl'), fields) }; panel.querySelector('#pv').innerHTML = prev(v, k === 'site' ? v.canonical : (v.canonical || `${data.site.canonical}${cur === 'home' ? '' : cur}`)); };
      panel.querySelector('#pg')?.addEventListener('change', (e) => { cur = e.target.value; mount(); });
      form.addEventListener('input', upd); form.addEventListener('change', upd);
      form.onsubmit = async (e) => { e.preventDefault(); const fl = panel.querySelector('#fl'); if (!validateForm(fl, fields)) return; const v = readForm(fl, fields); if (k === 'site') data.site = { ...data.site, ...v }; else data.pages[cur] = { ...data.pages[cur], ...v }; await seoService.save(data); toast('SEO settings saved.'); };
      mount();
    } else if (k === 'sitemap') {
      const s = data.sitemap;
      panel.innerHTML = `<div class="card"><form class="card-pad" novalidate><label class="switch"><input type="checkbox" role="switch" name="enabled" ${s.enabled ? 'checked' : ''}><span class="track"></span><span class="switch-label">Generate sitemap.xml</span></label><div class="form-grid"><div class="field"><label for="fr">Change frequency</label><select id="fr" name="frequency">${['daily', 'weekly', 'monthly', 'yearly'].map((o) => `<option ${o === s.frequency ? 'selected' : ''}>${o}</option>`).join('')}</select></div><div class="field"><label for="pr">Default priority</label><select id="pr" name="priority">${['1.0', '0.8', '0.5', '0.3'].map((o) => `<option ${o === s.priority ? 'selected' : ''}>${o}</option>`).join('')}</select></div></div><h4 class="sub-h">Include pages</h4><div class="checks">${PAGES.map(([id, l]) => `<label class="check"><input type="checkbox" name="inc-${id}" ${s.include[id] ? 'checked' : ''}> ${l}</label>`).join('')}</div><p class="muted help">Last generated: ${s.lastGenerated ? fmtDate(s.lastGenerated) : 'never'} · the website’s sitemap.xml is produced at deploy time by scripts/generate-sitemap.mjs (see the website README).</p>${edit ? '<div class="form-actions"><button class="btn btn-primary" type="submit">Save sitemap settings</button><button class="btn" type="button" data-gen>Generate now (simulated)</button></div>' : ''}</form></div>`;
      const form = panel.querySelector('form');
      const save = async (gen) => { const g = (n) => form.querySelector(`[name="${n}"]`); data.sitemap = { enabled: g('enabled').checked, frequency: g('frequency').value, priority: g('priority').value, lastGenerated: gen ? new Date().toISOString() : s.lastGenerated, include: Object.fromEntries(PAGES.map(([id]) => [id, g(`inc-${id}`).checked])) }; await seoService.save(data); toast(gen ? 'Sitemap preferences saved. sitemap.xml is rebuilt on the next website deploy.' : 'Sitemap settings saved.'); if (gen) panel.parentElement.querySelector('[data-tab=sitemap]').click(); };
      form.onsubmit = (e) => { e.preventDefault(); save(false); }; form.querySelector('[data-gen]')?.addEventListener('click', () => save(true));
    } else {
      panel.innerHTML = `<div class="grid-2">${PAGES.map(([id, l]) => `<div class="card"><div class="card-head"><h3>${l}</h3></div><div class="card-pad">${prev({ ...data.pages[id], ogImage: data.pages[id].ogImage || data.site.ogImage }, data.pages[id].canonical || data.site.canonical)}</div></div>`).join('')}</div>`;
    }
  } });
}
