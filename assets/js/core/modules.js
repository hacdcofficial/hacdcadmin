/* Single source of truth for navigation, routes and permission modules. */
export const PERMS = ['view', 'create', 'edit', 'delete', 'publish', 'manage'];
export const GROUPS = ['Overview', 'Content', 'Website', 'Settings', 'Administration'];
export const MODULES = [
  { key: 'dashboard', label: 'Dashboard', icon: 'home', group: 'Overview', sub: 'Live overview of your website content' },
  { key: 'notices', label: 'Notices', icon: 'file', group: 'Content', sub: 'Announcements, circulars and attachments' },
  { key: 'gallery', label: 'Gallery', icon: 'images', group: 'Content', sub: 'Albums and event photographs' },
  { key: 'members', label: 'Executive Members', icon: 'users', group: 'Content', sub: 'Members of the executive committees' },
  { key: 'committees', label: 'Committees', icon: 'layers', group: 'Content', sub: 'Committees organised by year' },
  { key: 'testimonials', label: 'Testimonials', icon: 'message', group: 'Content', sub: 'Member experiences shown on the website' },
  { key: 'quotes', label: 'Quotes', icon: 'quote', group: 'Content', sub: 'Featured quotes in Bangla and English' },
  { key: 'events', label: 'Events', icon: 'calendar', group: 'Content', sub: 'Debates, workshops and programmes' },
  { key: 'achievements', label: 'Achievements', icon: 'trophy', group: 'Content', sub: 'Awards and recognitions' },
  { key: 'activities', label: 'Activities', icon: 'flag', group: 'Content', sub: 'Regular club activities and programmes' },
  { key: 'tournaments', label: 'Tournaments', icon: 'trophy', group: 'Content', sub: 'Tournaments, teams, matches, results and standings' },
  { key: 'pages', label: 'Pages', icon: 'layout', group: 'Website', sub: 'Public website pages, content and SEO' },
  { key: 'hero', label: 'Hero Manager', icon: 'sparkle', group: 'Website', sub: 'Hero banners and slides for every page' },
  { key: 'about', label: 'About Manager', icon: 'info', group: 'Website', sub: 'Homepage About section and About Us page' },
  { key: 'menu', label: 'Menu Manager', icon: 'menu', group: 'Website', sub: 'Navigation menu and dropdowns' },
  { key: 'footer', label: 'Footer Manager', icon: 'footer', group: 'Website', sub: 'Footer links, contact and copyright' },
  { key: 'branding', label: 'Logo & Branding', icon: 'image', group: 'Website', sub: 'Header logo shown on the website and in this panel' },
  { key: 'media', label: 'Media Library', icon: 'folder', group: 'Website', sub: 'Images and documents' },
  { key: 'social', label: 'Social Media', icon: 'share', group: 'Settings', sub: 'Social profiles and contact channels' },
  { key: 'seo', label: 'SEO Settings', icon: 'search', group: 'Settings', sub: 'Titles, descriptions and sharing previews' },
  { key: 'settings', label: 'Settings', icon: 'sliders', group: 'Settings', sub: 'General, language, appearance and maintenance' },
  { key: 'users', label: 'User Management', icon: 'user', group: 'Administration', sub: 'Staff accounts and invitations' },
  { key: 'roles', label: 'Roles & Permissions', icon: 'shield', group: 'Administration', sub: 'What each role may do (enforced by the database)' },
  { key: 'activity', label: 'Activity Logs', icon: 'activity', group: 'Administration', sub: 'Who did what, and when' },
  { key: 'revisions', label: 'Revision History', icon: 'history', group: 'Administration', sub: 'Previous versions of notices and events' },
  { key: 'backup', label: 'Backup & Export', icon: 'database', group: 'Administration', sub: 'Download a copy of your content' },
  { key: 'profile', label: 'My Profile', icon: 'user', group: 'Administration', sub: 'Your details, photo and password', hidden: true },
];
export const moduleOf = (k) => MODULES.find((m) => m.key === k);
