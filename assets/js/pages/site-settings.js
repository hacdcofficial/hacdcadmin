import { esc, str } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { socialService, settingsService } from '../services/index.js';
import { tabs, toast, banner } from '../components/ui.js';
import { fieldsHTML, bindForm, readForm, validateForm } from '../components/form.js';

const PLAT = [['facebook', 'Facebook', 'https://facebook.com/…'], ['instagram', 'Instagram', 'https://instagram.com/…'], ['youtube', 'YouTube', 'https://youtube.com/…'], ['linkedin', 'LinkedIn', 'https://linkedin.com/…'], ['email', 'Email', 'name@example.com']];
export async function social(root) {
  const data = await socialService.get(); const edit = can('social', 'edit');
  const href = (k, u) => (k === 'email' ? `mailto:${u}` : u);
  root.innerHTML = `<div class="grid-2"><form class="card" novalidate><div class="card-head"><h3>Profiles</h3></div><div class="card-pad">${PLAT.map(([k, l, ph]) => `<div class="field social-row" data-k="${k}"><span class="soc-ic">${icon(k === 'email' ? 'mail' : k, 20)}</span><div class="grow"><label for="s-${k}">${l}</label><input id="s-${k}" type="${k === 'email' ? 'email' : 'url'}" value="${esc(data[k].url)}" placeholder="${ph}" ${edit ? '' : 'disabled'}><small class="err" role="alert"></small></div><label class="switch"><input type="checkbox" role="switch" data-en aria-label="Enable ${l}" ${data[k].enabled ? 'checked' : ''} ${edit ? '' : 'disabled'}><span class="track"></span></label></div>`).join('')}${edit ? '<div class="form-actions"><button class="btn btn-primary" type="submit">Save social links</button></div>' : ''}</div></form>
  <div class="card"><div class="card-head"><h3>Preview</h3></div><div class="card-pad"><div class="soc-prev" id="sp"></div><p class="muted help">Only enabled channels with a URL appear on the website.</p></div></div></div>`;
  const form = root.querySelector('form');
  const read = () => Object.fromEntries(PLAT.map(([k]) => { const r = form.querySelector(`[data-k=${k}]`); return [k, { enabled: r.querySelector('[data-en]').checked, url: r.querySelector('input:not([data-en])').value.trim() }]; }));
  const prev = () => { const d = read(); root.querySelector('#sp').innerHTML = PLAT.filter(([k]) => d[k].enabled && d[k].url).map(([k, l]) => `<a class="soc-btn" title="${l}">${icon(k === 'email' ? 'mail' : k, 20)}<span>${l}</span></a>`).join('') || '<span class="muted">No channels enabled.</span>'; };
  form.addEventListener('input', prev); form.addEventListener('change', prev);
  form.onsubmit = async (e) => {
    e.preventDefault(); const d = read(); let bad = false;
    PLAT.forEach(([k, l]) => { const r = form.querySelector(`[data-k=${k}]`); let m = ''; const u = d[k].url; if (d[k].enabled && !u) m = `${l} is enabled but has no ${k === 'email' ? 'address' : 'URL'}.`; else if (u && k === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u)) m = 'Enter a valid email address.'; else if (u && k !== 'email' && !/^https?:\/\//i.test(u)) m = 'URL must start with https://'; r.querySelector('.err').textContent = m; r.classList.toggle('invalid', !!m); bad = bad || !!m; });
    if (bad) return toast('Please fix the highlighted fields.', 'error');
    await socialService.save(d); toast('Social links saved.');
  };
  prev();
}

const TZ = ['Asia/Dhaka', 'UTC', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'America/New_York'];
const GROUPS = {
  general: [{ name: 'siteName', label: 'Website name', required: true, span: 2 }, { name: 'shortName', label: 'Short name' }, { name: 'email', label: 'Contact email', type: 'email', required: true }, { name: 'phone', label: 'Phone' }, { name: 'address', label: 'Address', span: 2 }, { name: 'description', label: 'General website information', type: 'textarea', span: 2 }, { name: 'logo', label: 'Website logo', type: 'image' }, { name: 'favicon', label: 'Favicon', type: 'image' }],
  language: [{ name: 'language', label: 'Default language', type: 'select', options: [{ value: 'en', label: 'English' }, { value: 'bn', label: 'বাংলা (Bangla)' }] }, { name: 'timezone', label: 'Timezone', type: 'select', options: TZ }, { name: 'dateFormat', label: 'Date format', type: 'select', options: ['DD MMM YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'] }],
  appearance: [{ name: 'density', label: 'Interface density', type: 'select', options: [{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }] }, { name: 'sidebarStyle', label: 'Sidebar style', type: 'select', options: [{ value: 'dark', label: 'Charcoal (default)' }, { value: 'light', label: 'Light' }] }],
  maintenance: [{ name: 'maintenance', label: 'Maintenance mode', type: 'toggle', span: 2, help: 'Shows a notice bar with your message on every page of the public website. It does not take the site offline.' }, { name: 'maintenanceMessage', label: 'Message shown to visitors', type: 'textarea', span: 2 }, { name: 'maintenanceStart', label: 'Starts', type: 'datetime-local' }, { name: 'maintenanceEnd', label: 'Ends', type: 'datetime-local', validate: (v, a) => (v && a.maintenanceStart && v < a.maintenanceStart ? 'End must be after start.' : '') }],
};
export async function settings(root) {
  const data = await settingsService.get(); const edit = can('settings', 'edit');
  tabs(root, [{ key: 'general', label: 'General', icon: 'info' }, { key: 'language', label: 'Language & region', icon: 'globe' }, { key: 'appearance', label: 'Appearance', icon: 'sun' }, { key: 'maintenance', label: 'Maintenance', icon: 'tool' }], { onChange: (k, panel) => {
    const f = GROUPS[k];
    panel.innerHTML = `<div class="card"><form class="card-pad" novalidate>${k === 'maintenance' ? str(banner('The public website reads this and shows your message in a banner. Visitors can still browse.', 'warning')) : ''}${fieldsHTML(f, data)}${edit ? '<div class="form-actions"><button class="btn btn-primary" type="submit">Save settings</button></div>' : ''}</form></div>`;
    const form = panel.querySelector('form'); bindForm(form, f);
    if (!edit) form.querySelectorAll('input,textarea,select').forEach((x) => { x.disabled = true; });
    form.onsubmit = async (e) => { e.preventDefault(); if (!validateForm(form, f)) return; Object.assign(data, readForm(form, f)); await settingsService.save(data); window.dispatchEvent(new Event('hacdc:settings')); toast('Settings saved.'); };
  } });
}
