import { esc, raw, sanitizeHtml } from '../core/util.js';
import { crudPage } from '../components/crud.js';
import { badge, modal, toast, sortable, gripHandle } from '../components/ui.js';
import { rowAct } from '../components/table.js';
import { pagesService } from '../services/index.js';
import { can } from '../core/session.js';

function sections(p, refresh) {
  const list = JSON.parse(JSON.stringify(p.sections || []));
  const m = modal({ title: `Sections: ${p.title}`, body: '<p class="muted">Drag to reorder and toggle visibility of the sections on this page.</p><ul class="slist" id="secs"></ul>', footer: '<button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn-primary" data-save>Save sections</button>' });
  const ul = m.el.querySelector('#secs');
  ul.innerHTML = list.map((s) => `<li class="srow" data-id="${s.id}">${gripHandle()}<span><b>${esc(s.name)}</b></span><label class="switch"><input type="checkbox" role="switch" ${s.visible ? 'checked' : ''} data-vis aria-label="Show ${esc(s.name)}"><span class="track"></span></label></li>`).join('');
  sortable(ul, { item: '.srow', handle: '[data-grip]', onEnd: () => {} });
  m.el.querySelector('[data-save]').onclick = async () => {
    const ordered = [...ul.children].map((li) => ({ ...list.find((s) => s.id === li.dataset.id), visible: li.querySelector('[data-vis]').checked }));
    await pagesService.update(p.id, { sections: ordered }); toast('Sections saved.'); m.close(); refresh();
  };
}
export default crudPage({
  module: 'pages', service: pagesService, singular: 'Page', noCreate: true, noDelete: true, pageSize: 10, searchKeys: ['title', 'slug'], formSize: 'lg',
  publish: { key: 'status', on: 'published', off: 'draft' },
  notice: 'These are the seven existing public pages. Pages cannot be added or removed here, so the multi-page structure of the website stays intact.',
  filters: [{ key: 'status', label: 'Status', options: ['published', 'draft'] }],
  columns: [{ key: 'title', label: 'Page', sortable: true, render: (p) => raw(`<div class="cell-title"><strong>${esc(p.title)}</strong><small>${esc(p.slug)}</small></div>`) }, { key: 'description', label: 'Description', render: (p) => raw(`<span class="clamp">${esc(p.description)}</span>`) }, { key: 'sections', label: 'Sections', render: (p) => `${p.sections?.filter((s) => s.visible).length ?? 0}/${p.sections?.length ?? 0}` }, { key: 'status', label: 'Status', render: (p) => badge(p.status) }],
  fields: [
    { name: 'title', label: 'Page title', required: true }, { name: 'slug', label: 'File / URL', required: true, help: 'Existing file on the public website.' },
    { name: 'description', label: 'Page description', type: 'textarea', rows: 2, span: 2 },
    { name: 'content', label: 'Page content', type: 'richtext', span: 2 },
    { name: 'seoTitle', label: 'SEO title', help: 'Around 50–60 characters.', span: 2 }, { name: 'seoDescription', label: 'SEO description', type: 'textarea', rows: 2, span: 2, help: 'Around 150–160 characters.' },
    { name: 'status', label: 'Status', type: 'select', options: [{ value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }] },
  ],
  extraActions: (p, refresh) => [
    rowAct('prev', 'Preview page', 'eye', () => modal({ title: `Preview: ${p.title}`, size: 'lg', body: raw(`<div class="page-preview"><div class="pp-bar"><i></i><i></i><i></i><span>hacdcofficial.github.io/hacdc/${esc(p.slug)}</span></div><div class="pp-body"><h1>${esc(p.title)}</h1><p class="muted">${esc(p.description)}</p>${sanitizeHtml(p.content)}<hr><small class="muted">SEO: ${esc(p.seoTitle)}</small></div></div>`) })),
    rowAct('secs', 'Manage sections', 'layout', () => sections(p, refresh), { hidden: !can('pages', 'edit') }),
  ],
});
