import { esc, raw } from '../core/util.js';
import { icon } from '../core/icons.js';
import { crudPage } from '../components/crud.js';
import { badge, avatar } from '../components/ui.js';
import { membersService, committeesService } from '../services/index.js';
import { can } from '../core/session.js';

export default async function render(root, ctx) {
  const coms = await committeesService.all();
  coms.sort((a, b) => b.year - a.year);
  const byId = Object.fromEntries(coms.map((c) => [c.id, c]));
  return crudPage({
    module: 'members', service: membersService, singular: 'Member', titleKey: 'fullName', pageSize: 8, defaultView: 'cards', searchKeys: ['fullName', 'designation', 'department'],
    sort: { key: 'committeeYear', dir: 'desc' },
    filters: [{ key: 'committeeYear', label: 'Year', options: [...new Set(coms.map((c) => c.year))].map((y) => ({ value: y, label: String(y) })) }, { key: 'status', label: 'Status', options: ['published', 'draft', 'archived'] }],
    columns: [
      { key: 'fullName', label: 'Member', sortable: true, render: (m) => raw(`<div class="cell-flex">${avatar(m.photo, m.fullName)}<div class="cell-title"><strong>${esc(m.fullName)}</strong><small>${esc(m.designation)}</small></div></div>`) },
      { key: 'committeeYear', label: 'Year', sortable: true, render: (m) => esc(`${m.committeeYear}${m.session ? ' · ' + m.session : ''}`) },
      { key: 'department', label: 'Department / batch' }, { key: 'displayOrder', label: 'Order', sortable: true },
      { key: 'status', label: 'Status', render: (m) => badge(m.status) },
    ],
    card: (m) => raw(`<div class="mcard">${m.photo ? `<img src="${esc(m.photo)}" alt="">` : `<div class="mph">${icon('user', 40)}</div>`}<div class="mbody"><strong>${esc(m.fullName)}</strong><span>${esc(m.designation)}</span><small>${esc(byId[m.committeeId]?.year ?? m.committeeYear)} · ${esc(m.department || '')}</small>${badge(m.status)}</div></div>`),
    defaults: () => ({ committeeId: coms.find((c) => c.status === 'current')?.id || coms[0]?.id, displayOrder: 1, status: 'draft' }),
    fields: [
      { name: 'fullName', label: 'Full name', required: true }, { name: 'designation', label: 'Position', required: true, placeholder: 'e.g. President' },
      { name: 'committeeId', label: 'Committee (year)', type: 'select', required: true, options: coms.map((c) => ({ value: c.id, label: `${c.year}: ${c.name}` })) },
      { name: 'session', label: 'Session', placeholder: 'e.g. 2025–26' }, { name: 'department', label: 'Department / batch' },
      { name: 'displayOrder', label: 'Display order', type: 'number', min: 1, required: true },
      { name: 'photo', label: 'Profile photo', type: 'image', bucket: 'hacdc-executive-members', folder: 'photos', max: 900, span: 2 },
      { name: 'bio', label: 'Biography', type: 'textarea', span: 2 },
      { name: 'facebook', label: 'Facebook URL', type: 'url' }, { name: 'instagram', label: 'Instagram URL', type: 'url' }, { name: 'linkedin', label: 'LinkedIn URL', type: 'url' }, { name: 'email', label: 'Email', type: 'email' },
      { name: 'status', label: 'Status', type: 'select', options: can('members', 'publish') ? [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }] : [{ value: 'draft', label: 'Draft' }] },
    ],
    publish: { key: 'status', on: 'published', off: 'draft' },
    beforeSave: (v) => ({ ...v, committeeYear: byId[v.committeeId]?.year }),
    detail: (m) => raw(`<div class="detail cols">${m.photo ? `<img class="detail-photo" src="${esc(m.photo)}" alt="">` : ''}<div><h3>${esc(m.fullName)}</h3><p class="muted">${esc(m.designation)} · ${esc(byId[m.committeeId]?.year ?? '')}</p><p>${esc(m.bio)}</p>${m.email ? `<p>${icon('mail', 14)} ${esc(m.email)}</p>` : ''}${m.facebook ? `<p>${icon('facebook', 14)} <a href="${esc(m.facebook)}" target="_blank" rel="noopener">${esc(m.facebook)}</a></p>` : ''}</div></div>`),
  })(root, ctx);
}
