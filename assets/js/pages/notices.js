import { esc, raw, fmtDate, fmtBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { crudPage } from '../components/crud.js';
import { badge, toast } from '../components/ui.js';
import { cell, rowAct } from '../components/table.js';
import { noticesService } from '../services/index.js';
import { PRIVATE_BUCKET } from '../services/storage.js';
import { can } from '../core/session.js';

const CATS = ['General', 'Academic', 'Events', 'Competition', 'Membership', 'Urgent', 'Schedule'];
const note = raw('<div class="banner banner-info" role="note"><div><b>Private notices are protected by the database.</b> Their text is never sent to the public website. Visitors must enter the access password, which is checked on the server against a one-way (bcrypt) hash. Passwords are never stored in readable form.</div></div>');
const STATUS = [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }];

export default crudPage({
  module: 'notices', service: noticesService, singular: 'Notice', pageSize: 6, formSize: 'lg',
  searchKeys: ['title', 'category', 'slug'], searchPlaceholder: 'Search notices…', sort: { key: 'pubDate', dir: 'desc' },
  filters: [{ key: 'category', label: 'Category', options: CATS }, { key: 'status', label: 'Status', options: ['published', 'draft', 'archived'] }, { key: 'visibility', label: 'Visibility', options: ['public', 'private'] }],
  publish: { key: 'status', on: 'published', off: 'draft' },
  columns: [
    { key: 'title', label: 'Notice', sortable: true, render: (n) => raw(`<div class="cell-title">${n.pinned ? `<span class="pin" title="Pinned">${icon('pin', 13)}</span>` : ''}<strong>${esc(n.title)}</strong><small>/${esc(n.slug)}</small></div>`) },
    { key: 'category', label: 'Category', sortable: true },
    { key: 'pubDate', label: 'Published', sortable: true, render: (n) => fmtDate(n.pubDate) },
    { key: 'visibility', label: 'Visibility', render: (n) => raw(`${n.visibility === 'private' ? icon('lock', 13) + ' ' : ''}${badge(n.visibility)}`) },
    { key: 'status', label: 'Status', sortable: true, render: (n) => badge(n.status) },
    { key: 'pdf', label: 'File', render: (n) => (n.pdf ? raw(`<span class="muted">${icon('file', 13)} PDF</span>`) : '—') },
  ],
  defaults: () => ({ category: 'General', visibility: 'public', status: 'draft', pubDate: new Date().toISOString().slice(0, 10), pinned: false }),
  formNote: note,
  fields: (mode, item) => [
    { name: 'title', label: 'Notice title', required: true, span: 2 },
    { name: 'slug', label: 'Notice slug', required: true, slug: true, slugFrom: 'title', help: 'Used in the notice URL. Must be unique.' },
    { name: 'category', label: 'Notice category', type: 'select', options: CATS, required: true },
    { name: 'description', label: 'Summary', type: 'textarea', rows: 3, span: 2, required: true, help: 'Short text shown in lists (public notices only).' },
    { name: 'content', label: 'Full notice text', type: 'textarea', rows: 8, span: 2, help: 'Plain text. Leave a blank line between paragraphs.' },
    { name: 'pubDate', label: 'Publication date', type: 'date', required: true, help: 'A published notice appears on the website from this date.' },
    { name: 'expiryDate', label: 'Expiry date', type: 'date', help: 'Hidden from the website after this date.', validate: (v, all) => (v && all.pubDate && v < all.pubDate ? 'Expiry must be after the publication date.' : '') },
    { name: 'cover', label: 'Cover image', type: 'image', bucket: 'hacdc-notices', folder: 'covers', span: 2 },
    { name: 'pdf', label: 'PDF attachment', type: 'file', bucket: (v) => (v.visibility === 'private' ? PRIVATE_BUCKET : 'hacdc-notices'), folder: 'attachments', span: 2, help: 'PDF up to 10 MB. Attachments of private notices are stored privately and are visible to staff only.',
      validate: (v, all) => (v && !v.pending && ((all.visibility === 'private' && v.url) || (all.visibility === 'public' && !v.url && v.path)) ? 'The visibility changed: remove this file and upload it again.' : '') },
    { name: 'visibility', label: 'Visibility', type: 'select', options: [{ value: 'public', label: 'Public: anyone can read' }, { value: 'private', label: 'Private: password protected' }] },
    { name: 'status', label: 'Status', type: 'select', options: can('notices', 'publish') ? STATUS : STATUS.slice(0, 1), help: can('notices', 'publish') ? '' : 'Editors save drafts; an admin publishes.' },
    { name: 'accessPassword', label: 'Access password', type: 'password', show: (v) => v.visibility === 'private', span: 2, placeholder: item?.passwordSet ? 'A password is set. Leave blank to keep it.' : 'Set an access password (6+ characters)',
      help: 'Stored only as a one-way hash.', validate: (v, all) => (all.visibility === 'private' && !v && !item?.passwordSet ? 'Set a password for private notices.' : v && v.length < 6 ? 'Use at least 6 characters.' : '') },
    { name: 'pinned', label: 'Pin this notice to the top', type: 'toggle', span: 2 },
  ],
  beforeSave: (v) => {
    const { accessPassword, ...rest } = v;
    if (rest.visibility === 'public') rest.__password = '';          // clears any old hash
    else if (accessPassword) rest.__password = accessPassword;       // blank = keep the existing one
    return rest;
  },
  extraActions: (n, refresh) => [rowAct('pin', n.pinned ? 'Unpin' : 'Pin to top', 'pin', async () => { try { await noticesService.update(n.id, { pinned: !n.pinned }); toast(n.pinned ? 'Unpinned.' : 'Pinned.'); refresh(); } catch (e) { toast(e.message, 'error'); } }, { hidden: !can('notices', 'edit'), on: n.pinned })],
  detail: (n) => raw(`<div class="detail">${n.cover ? `<img class="detail-cover" src="${esc(n.cover)}" alt="">` : ''}<div class="meta-row">${badge(n.status)} ${badge(n.visibility)} <span class="muted">${esc(n.category)} · ${fmtDate(n.pubDate)}${n.expiryDate ? ' → ' + fmtDate(n.expiryDate) : ''}</span></div><p>${esc(n.description)}</p>${n.content ? `<p style="white-space:pre-wrap">${esc(n.content)}</p>` : ''}${n.pdf ? `<p class="file-chip">${icon('file', 16)} ${esc(n.pdf.name)} · ${fmtBytes(n.pdf.size)}</p>` : ''}${n.visibility === 'private' ? `<p class="muted">${icon('lock', 13)} Password-protected${n.passwordSet ? '' : ' (no password set yet)'}.</p>` : ''}</div>`),
});
