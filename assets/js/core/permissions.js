/*
 * Role -> permission matrix used to show/hide the interface.
 * IMPORTANT: this is only a UI convenience. The SAME rules are enforced by Row Level Security
 * in SUPABASE-SETUP/migrations/002_security.sql: a user who edits this file gains nothing.
 */
const CONTENT = ['notices', 'gallery', 'members', 'committees', 'testimonials', 'quotes', 'events', 'achievements', 'activities', 'tournaments', 'media'];
const SITE = ['pages', 'hero', 'about', 'menu', 'footer', 'branding', 'social', 'seo', 'settings'];
const READ_ALL = ['dashboard', ...CONTENT, ...SITE, 'activity', 'roles'];
const build = (f) => { const o = {}; [...READ_ALL, 'users', 'revisions', 'backup', 'profile'].forEach((k) => { o[k] = f(k) || []; }); return o; };

export const ROLES = [
  { id: 'super_admin', name: 'Super Admin', system: true, description: 'Full access: content, media, website settings, users and roles.',
    perms: build((k) => (k === 'roles' ? ['view', 'manage'] : ['view', 'create', 'edit', 'delete', 'publish', 'manage'])) },
  { id: 'admin', name: 'Admin', system: true, description: 'Manages, publishes and deletes content and media, and edits website settings. Cannot manage users.',
    perms: build((k) => ({ users: ['view'], roles: ['view'], activity: ['view'], revisions: ['view', 'edit', 'manage'], backup: ['view', 'create'], profile: ['view', 'edit'] }[k]
      || (k === 'dashboard' ? ['view'] : ['view', 'create', 'edit', 'delete', 'publish']))) },
  { id: 'editor', name: 'Editor', system: true, description: 'Creates and edits content (drafts). Cannot publish, delete, change settings or manage users.',
    perms: build((k) => (CONTENT.includes(k) ? ['view', 'create', 'edit'] : READ_ALL.includes(k) || k === 'profile' ? ['view'] : [])) },
  { id: 'viewer', name: 'Viewer', system: true, description: 'Read-only access to the administration area.',
    perms: build((k) => (READ_ALL.includes(k) || k === 'profile' ? ['view'] : [])) },
];
export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));
