import { esc, str } from '../core/util.js';
import { can } from '../core/session.js';
import { aboutService } from '../services/index.js';
import { tabs, toast } from '../components/ui.js';
import { fieldsHTML, bindForm, readForm, validateForm } from '../components/form.js';

const HOME = [{ name: 'heading', label: 'Heading', required: true, span: 2 }, { name: 'description', label: 'Short description', type: 'textarea', required: true, span: 2 }, { name: 'image', label: 'Image', type: 'image', span: 2 }, { name: 'buttonText', label: 'Read More button text' }, { name: 'buttonUrl', label: 'Button URL', type: 'url' }, { name: 'visible', label: 'Show this section on the homepage', type: 'toggle', span: 2 }];
const PAGE = [{ name: 'heading', label: 'Page heading', required: true, span: 2 }, { name: 'descEn', label: 'Main description (English)', type: 'richtext', span: 2 }, { name: 'descBn', label: 'Main description (বাংলা)', type: 'richtext', span: 2 }, { name: 'mission', label: 'Mission', type: 'textarea', rows: 3 }, { name: 'vision', label: 'Vision', type: 'textarea', rows: 3 }, { name: 'objectives', label: 'Objectives', type: 'textarea', rows: 4, span: 2, help: 'One objective per line.' }, { name: 'orgInfo', label: 'Organization information', type: 'textarea', rows: 3, span: 2 }, { name: 'image', label: 'Page image', type: 'image', span: 2 }];

export default async function render(root) {
  const data = await aboutService.get(); const edit = can('about', 'edit');
  tabs(root, [{ key: 'home', label: 'Homepage About section' }, { key: 'page', label: 'About Us page' }], { onChange: (k, panel) => {
    const fields = k === 'home' ? HOME : PAGE;
    panel.innerHTML = `<div class="card"><form class="card-pad" novalidate>${fieldsHTML(fields, data[k])}${edit ? '<div class="form-actions"><button class="btn btn-primary" type="submit">Save changes</button></div>' : ''}</form></div>`;
    const form = panel.querySelector('form'); bindForm(form, fields);
    if (!edit) form.querySelectorAll('input,textarea,select,[contenteditable]').forEach((x) => { x.disabled = true; x.contentEditable = 'false'; });
    form.onsubmit = async (e) => { e.preventDefault(); if (!validateForm(form, fields)) return; data[k] = readForm(form, fields); await aboutService.save(data); toast('About content saved.'); };
  } });
}
