import { esc, uid } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { footerService } from '../services/index.js';
import { toast, sortable, gripHandle } from '../components/ui.js';
import { fieldsHTML, bindForm, readForm, validateForm } from '../components/form.js';

const F = [
  { name: 'logo', label: 'Footer logo', type: 'image', span: 2 }, { name: 'description', label: 'Footer description', type: 'textarea', rows: 3, span: 2 },
  { name: 'email', label: 'Contact email', type: 'email' }, { name: 'phone', label: 'Phone' }, { name: 'address', label: 'Address', span: 2 }, { name: 'copyright', label: 'Copyright text', required: true, span: 2 },
  { name: 'showLogo', label: 'Show logo', type: 'toggle' }, { name: 'showQuickLinks', label: 'Show quick links', type: 'toggle' }, { name: 'showContact', label: 'Show contact information', type: 'toggle' }, { name: 'showSocial', label: 'Show social media links', type: 'toggle' },
];
export default async function render(root) {
  const data = await footerService.get(); const edit = can('footer', 'edit');
  const linksHTML = () => data.quickLinks.map((l) => `<li class="srow" data-id="${l.id}">${edit ? gripHandle() : ''}<input class="inp" aria-label="Link label" data-k="label" value="${esc(l.label)}" placeholder="Label"><input class="inp" aria-label="Link URL" data-k="url" value="${esc(l.url)}" placeholder="URL"><button type="button" class="icon-btn danger" data-rm aria-label="Remove link">${icon('trash', 15)}</button></li>`).join('');
  root.innerHTML = `<div class="grid-2"><form class="card" novalidate><div class="card-head"><h3>Footer content</h3></div><div class="card-pad">${fieldsHTML(F, data)}<h4 class="sub-h">Quick links</h4><ul class="slist" id="links">${linksHTML()}</ul>${edit ? `<button type="button" class="btn btn-sm" data-addl>${icon('plus', 14)} Add link</button><div class="form-actions"><button class="btn btn-primary" type="submit">Save footer</button></div>` : ''}</div></form>
  <div class="card"><div class="card-head"><h3>Preview</h3></div><div class="card-pad"><div class="foot-prev" id="fp"></div></div></div></div>`;
  const form = root.querySelector('form'); bindForm(form, F);
  if (!edit) form.querySelectorAll('input,textarea,select').forEach((x) => { x.disabled = true; });
  const sync = () => { data.quickLinks = [...root.querySelectorAll('#links .srow')].map((li) => ({ id: li.dataset.id, label: li.querySelector('[data-k=label]').value.trim(), url: li.querySelector('[data-k=url]').value.trim() })); };
  const prev = () => { const v = { ...data, ...readForm(form, F) }; sync(); root.querySelector('#fp').innerHTML = `${v.showLogo && v.logo ? `<img src="${esc(v.logo)}" alt="" class="fp-logo">` : ''}<p>${esc(v.description)}</p><div class="fp-cols">${v.showQuickLinks ? `<div><b>Quick links</b>${data.quickLinks.map((l) => `<a>${esc(l.label)}</a>`).join('')}</div>` : ''}${v.showContact ? `<div><b>Contact</b><span>${esc(v.email)}</span><span>${esc(v.phone)}</span><span>${esc(v.address)}</span></div>` : ''}${v.showSocial ? `<div><b>Follow us</b><span>${icon('facebook', 16)} ${icon('instagram', 16)} ${icon('youtube', 16)}</span></div>` : ''}</div><hr><small>${esc(v.copyright)}</small>`; };
  if (edit) sortable(root.querySelector('#links'), { item: '.srow', handle: '[data-grip]', onEnd: prev });
  form.addEventListener('input', prev); form.addEventListener('change', prev);
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-addl]')) { sync(); data.quickLinks.push({ id: uid('q'), label: '', url: '' }); root.querySelector('#links').innerHTML = linksHTML(); prev(); }
    const rm = e.target.closest('[data-rm]'); if (rm) { rm.closest('.srow').remove(); prev(); }
  });
  form.onsubmit = async (e) => {
    e.preventDefault(); sync(); if (!validateForm(form, F)) return;
    if (data.quickLinks.some((l) => !l.label || !l.url)) return toast('Every quick link needs a label and a URL.', 'error');
    await footerService.save({ ...data, ...readForm(form, F) }); toast('Footer saved.');
  };
  prev();
}
