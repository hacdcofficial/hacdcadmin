/* Logo & Branding: header logo used by the public website (header + footer) and by this admin panel. */
import { esc } from '../core/util.js';
import { can } from '../core/session.js';
import { brandingService } from '../services/index.js';
import { toast, banner } from '../components/ui.js';
import { fieldsHTML, bindForm, readForm, validateForm } from '../components/form.js';
import { commitUploads, removeObjects, pathFromUrl } from '../services/storage.js';
import { applyBranding } from '../core/branding.js';
import { str } from '../core/util.js';

export default async function render(root) {
  const data = await brandingService.get(); const edit = can('branding', 'edit');
  const fields = [
    { name: 'logoOnDark', label: 'Header logo (for dark backgrounds)', type: 'image', bucket: 'hacdc-media', folder: 'branding', max: 800, span: 2, help: 'Shown in the website header and footer and in this panel’s sidebar. PNG or WebP with a transparent background works best (JPG, PNG or WebP up to 5 MB).' },
    { name: 'logoOnLight', label: 'Logo for light backgrounds (optional)', type: 'image', bucket: 'hacdc-media', folder: 'branding', max: 800, span: 2, help: 'Used on the sign-in screen. If empty, the built-in light logo is used.' },
    { name: 'alt', label: 'Logo description (alt text)', required: true, span: 2, help: 'Read by screen readers and shown if the image cannot load.' },
  ];
  root.innerHTML = `${str(banner('Upload a new logo and save. The website header and footer pick it up on the next page load; no files need to be edited. “Reset to default” goes back to the built-in HACDC logo.', 'info'))}
  <form class="card" novalidate><div class="card-head"><h3>Header logo</h3></div><div class="card-pad">${fieldsHTML(fields.map((f) => ({ ...f, disabled: !edit })), data)}
  ${edit ? '<div class="form-actions"><button class="btn btn-primary" type="submit">Save logo</button> <button class="btn" type="button" id="reset">Reset to default</button></div>' : ''}</div></form>`;
  const form = root.querySelector('form'); bindForm(form, fields);
  if (!edit) return;
  const store = async (next) => {
    const old = [data.logoOnDark, data.logoOnLight];
    await brandingService.save(next); Object.assign(data, next);
    removeObjects(old.filter((u) => u && !Object.values(next).includes(u) && pathFromUrl(u)));
    applyBranding(next); toast('Logo saved.');
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!validateForm(form, fields)) return;
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try { const v = await commitUploads(fields, readForm(form, fields)); await store({ logoOnDark: v.logoOnDark || '', logoOnLight: v.logoOnLight || '', alt: v.alt }); render(root); }
    catch (err) { toast(err.message, 'error'); btn.disabled = false; }
  });
  root.querySelector('#reset').addEventListener('click', async () => { try { await store({ logoOnDark: '', logoOnLight: '', alt: data.alt }); render(root); } catch (err) { toast(err.message, 'error'); } });
}
