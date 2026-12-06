import { esc, raw, fmtDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { crudPage } from '../components/crud.js';
import { badge, avatar } from '../components/ui.js';
import { testimonialsService, quotesService, achievementsService, activitiesService } from '../services/index.js';
import { can } from '../core/session.js';

const STATUS_ALL = [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }];
const statusOpts = (m) => (can(m, 'publish') ? STATUS_ALL : STATUS_ALL.slice(0, 1));
const star = (f) => (f ? raw(`<span class="pin" title="Featured">${icon('star', 13)}</span>`) : '');

export const testimonials = crudPage({
  module: 'testimonials', service: testimonialsService, singular: 'Testimonial', titleKey: 'name', pageSize: 6, searchKeys: ['name', 'content', 'designation'],
  publish: { key: 'status' }, defaultView: 'cards',
  filters: [{ key: 'approval', label: 'Approval', options: ['approved', 'pending', 'rejected'] }, { key: 'status', label: 'Status', options: ['published', 'draft'] }],
  columns: [
    { key: 'name', label: 'Person', sortable: true, render: (t) => raw(`<div class="cell-flex">${avatar(t.image, t.name)}<div class="cell-title"><strong>${esc(t.name)}</strong><small>${esc(t.designation)}</small></div></div>`) },
    { key: 'content', label: 'Testimonial', render: (t) => raw(`<span class="clamp">${esc(t.content)}</span>`) },
    { key: 'approval', label: 'Approval', render: (t) => badge(t.approval) }, { key: 'featured', label: 'Featured', render: (t) => (t.featured ? star(true) : '—') },
    { key: 'status', label: 'Status', sortable: true, render: (t) => badge(t.status) },
  ],
  card: (t) => raw(`<div class="tcard"><p class="tquote">“${esc(t.content)}”</p><div class="cell-flex">${avatar(t.image, t.name, 40)}<div class="cell-title"><strong>${esc(t.name)} ${star(t.featured)}</strong><small>${esc(t.designation)}</small></div></div><div class="meta-row">${badge(t.approval)} ${badge(t.status)}</div></div>`),
  defaults: () => ({ approval: 'pending', status: 'draft', featured: false }),
  fields: [
    { name: 'name', label: 'Person name', required: true }, { name: 'designation', label: 'Designation', required: true },
    { name: 'image', label: 'Profile image', type: 'image', bucket: 'hacdc-media', folder: 'testimonials', max: 600, span: 2 }, { name: 'content', label: 'Testimonial content', type: 'textarea', required: true, span: 2 },
    { name: 'approval', label: 'Approval status', type: 'select', options: ['approved', 'pending', 'rejected'], help: 'Only approved + published testimonials appear on the website.' }, { name: 'status', label: 'Publication', type: 'select', options: statusOpts('testimonials') },
    { name: 'featured', label: 'Featured testimonial', type: 'toggle', span: 2 },
  ],
  detail: (t) => raw(`<p class="tquote">“${esc(t.content)}”</p><p><b>${esc(t.name)}</b><br><span class="muted">${esc(t.designation)}</span></p>`),
});

export const quotes = crudPage({
  module: 'quotes', service: quotesService, singular: 'Quote', titleKey: 'author', pageSize: 6, searchKeys: ['author', 'textEn', 'textBn'], publish: { key: 'status' },
  filters: [{ key: 'status', label: 'Status', options: ['published', 'draft'] }],
  columns: [
    { key: 'author', label: 'Author', sortable: true, render: (q) => raw(`<div class="cell-flex">${avatar(q.image, q.author)}<div class="cell-title"><strong>${esc(q.author)} ${star(q.featured)}</strong><small>${esc(q.designation)}</small></div></div>`) },
    { key: 'textEn', label: 'English', render: (q) => raw(`<span class="clamp">${esc(q.textEn)}</span>`) },
    { key: 'textBn', label: 'বাংলা', render: (q) => raw(`<span class="clamp bn">${esc(q.textBn) || '—'}</span>`) },
    { key: 'status', label: 'Status', sortable: true, render: (q) => badge(q.status) },
  ],
  defaults: () => ({ status: 'draft', featured: false }),
  fields: [
    { name: 'author', label: 'Author name', required: true }, { name: 'designation', label: 'Author designation' },
    { name: 'textEn', label: 'Quote (English)', type: 'textarea', required: true, span: 2 }, { name: 'textBn', label: 'Quote (বাংলা)', type: 'textarea', span: 2 },
    { name: 'image', label: 'Author image', type: 'image', bucket: 'hacdc-media', folder: 'quotes', max: 600, span: 2 }, { name: 'status', label: 'Publication status', type: 'select', options: statusOpts('quotes') },
    { name: 'featured', label: 'Featured quote', type: 'toggle' },
  ],
  detail: (q) => raw(`<blockquote class="bigquote">${esc(q.textEn)}</blockquote>${q.textBn ? `<blockquote class="bigquote bn">${esc(q.textBn)}</blockquote>` : ''}<p><b>${esc(q.author)}</b> <span class="muted">${esc(q.designation)}</span></p>`),
});

export const achievements = crudPage({
  module: 'achievements', service: achievementsService, singular: 'Achievement', pageSize: 6, searchKeys: ['title', 'category', 'description'], publish: { key: 'status' }, sort: { key: 'date', dir: 'desc' },
  filters: [{ key: 'category', label: 'Category', options: ['Competition', 'Individual', 'Recognition', 'Academic'] }, { key: 'status', label: 'Status', options: ['published', 'draft'] }],
  columns: [
    { key: 'title', label: 'Award', sortable: true, render: (a) => raw(`<div class="cell-flex">${avatar(a.image, a.title)}<div class="cell-title"><strong>${esc(a.title)} ${star(a.featured)}</strong><small>${esc(a.category)}</small></div></div>`) },
    { key: 'date', label: 'Date', sortable: true, render: (a) => fmtDate(a.date) }, { key: 'status', label: 'Status', render: (a) => badge(a.status) },
  ],
  defaults: () => ({ status: 'draft', featured: false, category: 'Competition', date: new Date().toISOString().slice(0, 10) }),
  fields: [
    { name: 'title', label: 'Award title', required: true, span: 2 }, { name: 'category', label: 'Award category', type: 'select', options: ['Competition', 'Individual', 'Recognition', 'Academic'] },
    { name: 'date', label: 'Achievement date', type: 'date', required: true }, { name: 'description', label: 'Short description', type: 'textarea', rows: 3, span: 2 }, { name: 'details', label: 'Full details', type: 'textarea', rows: 6, span: 2, help: 'Shown in the “Read more” popup. Blank line = new paragraph.' },
    { name: 'image', label: 'Certificate / image', type: 'image', bucket: 'hacdc-achievements', folder: 'images', span: 2 }, { name: 'status', label: 'Publication status', type: 'select', options: statusOpts('achievements') },
    { name: 'featured', label: 'Featured achievement', type: 'toggle' },
  ],
  detail: (a) => raw(`${a.image ? `<img class="detail-cover" src="${esc(a.image)}" alt="">` : ''}<p>${esc(a.description)}</p><p class="muted">${esc(a.category)} · ${fmtDate(a.date)}</p>`),
});

export const activities = crudPage({
  module: 'activities', service: activitiesService, singular: 'Activity', titleKey: 'title', pageSize: 6, searchKeys: ['title', 'location', 'description'], publish: { key: 'status' }, sort: { key: 'date', dir: 'desc' },
  filters: [{ key: 'status', label: 'Status', options: ['published', 'draft', 'archived'] }],
  columns: [
    { key: 'title', label: 'Activity', sortable: true, render: (a) => raw(`<div class="cell-flex">${avatar(a.image, a.title)}<div class="cell-title"><strong>${esc(a.title)}</strong><small>${esc(a.location || '')}</small></div></div>`) },
    { key: 'date', label: 'Date', sortable: true, render: (a) => fmtDate(a.date) }, { key: 'status', label: 'Status', render: (a) => badge(a.status) },
  ],
  defaults: () => ({ status: 'draft', date: new Date().toISOString().slice(0, 10) }),
  fields: [
    { name: 'title', label: 'Activity title', required: true, span: 2 }, { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'location', label: 'Location' },
    { name: 'description', label: 'Short description', type: 'textarea', rows: 3, span: 2 }, { name: 'details', label: 'Full details', type: 'textarea', rows: 6, span: 2, help: 'Shown in the “Read more” popup. Blank line = new paragraph.' },
    { name: 'image', label: 'Image', type: 'image', bucket: 'hacdc-media', folder: 'activities', span: 2 }, { name: 'status', label: 'Publication status', type: 'select', options: statusOpts('activities') },
  ],
  detail: (a) => raw(`${a.image ? `<img class="detail-cover" src="${esc(a.image)}" alt="">` : ''}<p>${esc(a.description)}</p><p class="muted">${fmtDate(a.date)}${a.location ? ' · ' + esc(a.location) : ''}</p>`),
});
