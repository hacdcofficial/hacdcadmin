import { esc, raw, fmtDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { crudPage } from '../components/crud.js';
import { badge } from '../components/ui.js';
import { eventsService } from '../services/index.js';

const STAT = [{ value: 'upcoming', label: 'Upcoming' }, { value: 'completed', label: 'Completed' }];
let cursor = new Date('2026-12-01');

async function calendar(holder, { openEdit, service }) {
  const all = await service.all();
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), pad = (first.getDay() + 6) % 7;
  const key = (d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let cells = ''; for (let i = 0; i < pad; i++) cells += '<div class="cal-cell off"></div>';
  for (let d = 1; d <= days; d++) { const ev = all.filter((e) => e.date === key(d)); cells += `<div class="cal-cell"><span class="cal-d">${d}</span>${ev.map((e) => `<button type="button" class="cal-ev ${e.status}" data-ev="${e.id}" title="${esc(e.title)}">${esc(e.title.replace('[Sample] ', ''))}</button>`).join('')}</div>`; }
  holder.innerHTML = `<div class="cal-head"><button type="button" class="icon-btn" data-m="-1" aria-label="Previous month">${icon('chevron-left')}</button><h3>${first.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</h3><button type="button" class="icon-btn" data-m="1" aria-label="Next month">${icon('chevron-right')}</button></div><div class="cal-wrap"><div class="cal"><div class="cal-dow">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<span>${d}</span>`).join('')}</div><div class="cal-grid">${cells}</div></div></div>`;
  holder.onclick = async (e) => {
    const b = e.target.closest('[data-m]'); if (b) { cursor = new Date(y, m + Number(b.dataset.m), 1); calendar(holder, { openEdit, service }); }
    const ev = e.target.closest('[data-ev]'); if (ev) openEdit(await service.get(ev.dataset.ev));
  };
}

export default crudPage({
  module: 'events', service: eventsService, singular: 'Event', pageSize: 6, searchKeys: ['title', 'location'], sort: { key: 'date', dir: 'desc' }, publish: null,
  views: { list: { label: 'List view' }, calendar: { label: 'Calendar view', render: calendar } },
  filters: [{ key: 'status', label: 'Status', options: ['upcoming', 'completed'] }],
  columns: [
    { key: 'title', label: 'Event', sortable: true, render: (e) => raw(`<div class="cell-title"><strong>${e.featured ? `<span class="pin">${icon('star', 13)}</span>` : ''}${esc(e.title)}</strong><small>${icon('mappin', 12)} ${esc(e.location)}</small></div>`) },
    { key: 'date', label: 'Date', sortable: true, render: (e) => fmtDate(e.date) }, { key: 'status', label: 'Status', sortable: true, render: (e) => badge(e.status) },
    { key: 'registrationLink', label: 'Registration', render: (e) => (e.registrationLink ? raw(`<a href="${esc(e.registrationLink)}" target="_blank" rel="noopener">${icon('external', 13)} Link</a>`) : '—') },
  ],
  defaults: () => ({ status: 'upcoming', featured: false, date: new Date().toISOString().slice(0, 10) }),
  fields: [
    { name: 'title', label: 'Event title', required: true, span: 2 }, { name: 'description', label: 'Description', type: 'textarea', span: 2 },
    { name: 'date', label: 'Event date', type: 'date', required: true }, { name: 'location', label: 'Location', required: true },
    { name: 'cover', label: 'Cover image', type: 'image', span: 2 }, { name: 'registrationLink', label: 'Registration link', type: 'url', span: 2 },
    { name: 'status', label: 'Status', type: 'select', options: STAT }, { name: 'featured', label: 'Featured event', type: 'toggle' },
  ],
  detail: (e) => raw(`${e.cover ? `<img class="detail-cover" src="${esc(e.cover)}" alt="">` : ''}<div class="meta-row">${badge(e.status)} <span class="muted">${fmtDate(e.date)} · ${esc(e.location)}</span></div><p>${esc(e.description)}</p>`),
});
