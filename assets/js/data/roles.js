import { MODULES, PERMS } from '../core/modules.js';
const all = {}; MODULES.forEach((m) => { all[m.key] = [...PERMS]; });
const none = () => { const o = {}; MODULES.forEach((m) => { o[m.key] = []; }); return o; };
const view = () => { const o = none(); MODULES.forEach((m) => { o[m.key] = ['view']; }); return o; };
const pick = (base, extra) => ({ ...base, ...extra });
const content = ['notices', 'gallery', 'members', 'committees', 'testimonials', 'quotes', 'events', 'achievements', 'pages', 'hero', 'about', 'menu', 'footer'];
const editor = view(); content.forEach((k) => { editor[k] = ['view', 'create', 'edit', 'publish']; }); editor.media = ['view', 'create', 'edit'];
export default [
  { id: 'role-super', name: 'Super Admin', description: 'Full access to everything. Cannot be restricted.', system: true, perms: all },
  { id: 'role-admin', name: 'Admin', description: 'Manages all content and settings, but not roles.', system: true, perms: pick(all, { roles: ['view'], users: ['view', 'create', 'edit'] }) },
  { id: 'role-editor', name: 'Editor', description: 'Creates, edits and publishes content. Cannot delete.', system: true, perms: editor },
  { id: 'role-notice', name: 'Notice Manager', description: 'Full control of notices and read access elsewhere.', system: true, perms: pick(view(), { notices: [...PERMS], media: ['view', 'create'] }) },
  { id: 'role-gallery', name: 'Gallery Manager', description: 'Full control of the gallery and media library.', system: true, perms: pick(view(), { gallery: [...PERMS], media: [...PERMS] }) },
  { id: 'role-exec', name: 'Executive Manager', description: 'Manages executive members and committees.', system: true, perms: pick(view(), { members: [...PERMS], committees: [...PERMS] }) },
  { id: 'role-viewer', name: 'Viewer', description: 'Read-only access.', system: true, perms: view() },
];
