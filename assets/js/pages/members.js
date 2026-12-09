import { esc, raw } from '../core/util.js';
import { icon } from '../core/icons.js';
import { crudPage } from '../components/crud.js';
import { badge, avatar } from '../components/ui.js';
import { membersService, committeesService } from '../services/index.js';

export default async function render(root, ctx) {
  const coms = await committeesService.all();
  coms.sort((a, b) => b.year - a.year);
  const byId = Object.fromEntries(coms.map((c) => [c.id, c]));
  return crudPage({
    module: 'members', service: membersService, singular: 'Member', titleKey: 'fullName', pageSize: 8, defaultView: 'cards', searchKeys: ['fullName', 'designation', 'department'],
    sort: { key: 'displayOrder', dir: 'asc' },
    filters: [{ key: 'committeeId', label: 'Committee', options: coms.map((c) => ({ value: c.id, label: String(c.year) })) }, { key: 'status', label: 'Status', options: [{ value: 'current', label: 'Current' }, { value: 'past', label: 'Past' }] }],
    columns: [
      { key: 'fullName', label: 'Member', sortable: true, render: (m) => raw(`<div class="cell-flex">${avatar(m.photo, m.fullName)}<div class="cell-title"><strong>${esc(m.fullName)}</strong><small>${esc(m.designation)}</small></div></div>`) },
      { key: 'committeeId', label: 'Committee', render: (m) => esc(byId[m.committeeId]?.year ?? m.committeeYear) },
      { key: 'department', label: 'Department / batch' }, { key: 'displayOrder', label: 'Order', sortable: true },
      { key: 'status', label: 'Status', render: (m) => badge(m.status) },
    ],
    card: (m) => raw(`<div class="mcard">${m.photo ? `<img src="${esc(m.photo)}" alt="">` : `<div class="mph">${icon('user', 40)}</div>`}<div class="mbody"><strong>${esc(m.fullName)}</strong><span>${esc(m.designation)}</span><small>${esc(byId[m.committeeId]?.year ?? m.committeeYear)} · ${esc(m.department || '')}</small>${badge(m.status)}</div></div>`),
    defaults: () => ({ committeeId: coms.find((c) => c.status === 'current')?.id || coms[0]?.id, displayOrder: 1 }),
    fields: [
      { name: 'fullName', label: 'Full name', required: true }, { name: 'designation', label: 'Designation', required: true },
      { name: 'committeeId', label: 'Committee year', type: 'select', required: true, options: coms.map((c) => ({ value: c.id, label: `${c.year}: ${c.name}` })) },
      { name: 'department', label: 'Department / batch' }, { name: 'photo', label: 'Profile picture', type: 'image', span: 2 },
      { name: 'bio', label: 'Biography', type: 'textarea', span: 2 },
      { name: 'facebook', label: 'Facebook URL', type: 'url' }, { name: 'linkedin', label: 'LinkedIn URL', type: 'url' },
      { name: 'email', label: 'Email', type: 'email' }, { name: 'displayOrder', label: 'Display order', type: 'number', min: 1, required: true },
    ],
    beforeSave: (v) => { const c = byId[v.committeeId]; return { ...v, committeeYear: c?.year, status: c?.status === 'current' ? 'current' : 'past' }; },
    detail: (m) => raw(`<div class="detail cols">${m.photo ? `<img class="detail-photo" src="${esc(m.photo)}" alt="">` : ''}<div><h3>${esc(m.fullName)}</h3><p class="muted">${esc(m.designation)} · ${esc(byId[m.committeeId]?.year ?? '')}</p><p>${esc(m.bio)}</p>${m.email ? `<p>${icon('mail', 14)} ${esc(m.email)}</p>` : ''}${m.facebook ? `<p>${icon('facebook', 14)} <a href="${esc(m.facebook)}" target="_blank" rel="noopener">${esc(m.facebook)}</a></p>` : ''}</div></div>`),
  })(root, ctx);
}
