import { createService, createSingleton, hooks } from './factory.js';
import { session } from '../core/session.js';
import notices from '../data/notices.js';
import gallery from '../data/gallery.js';
import committees from '../data/committees.js';
import members from '../data/members.js';
import testimonials from '../data/testimonials.js';
import quotes from '../data/quotes.js';
import events from '../data/events.js';
import achievements from '../data/achievements.js';
import pages from '../data/pages.js';
import hero from '../data/hero.js';
import menus from '../data/menus.js';
import users from '../data/users.js';
import roles from '../data/roles.js';
import activity from '../data/activity.js';
import media from '../data/media.js';
import settings from '../data/settings.js';
import social from '../data/social.js';
import seo from '../data/seo.js';
import footer from '../data/footer.js';
import about from '../data/about.js';
import revisions from '../data/revisions.js';
import backups from '../data/backups.js';

const o = (module, singular, extra = {}) => ({ module, singular, ...extra });
export const noticesService = createService('notices', notices, o('Notices', 'notice', { prefix: 'ntc', revisions: true, revType: 'notices', searchKeys: ['title', 'category', 'slug'] }));
export const galleryService = createService('gallery', gallery, o('Gallery', 'album', { prefix: 'alb', searchKeys: ['title', 'eventName'] }));
export const committeesService = createService('committees', committees, o('Committees', 'committee', { prefix: 'com', titleKey: 'name', searchKeys: ['name'] }));
export const membersService = createService('members', members, o('Executive Members', 'member', { prefix: 'mem', titleKey: 'fullName', searchKeys: ['fullName', 'designation'] }));
export const testimonialsService = createService('testimonials', testimonials, o('Testimonials', 'testimonial', { prefix: 'tst', titleKey: 'name', searchKeys: ['name', 'content'] }));
export const quotesService = createService('quotes', quotes, o('Quotes', 'quote', { prefix: 'qte', titleKey: 'author', searchKeys: ['author', 'textEn'] }));
export const eventsService = createService('events', events, o('Events', 'event', { prefix: 'evt', revisions: true, revType: 'events', searchKeys: ['title', 'location'] }));
export const achievementsService = createService('achievements', achievements, o('Achievements', 'achievement', { prefix: 'ach', searchKeys: ['title', 'category'] }));
export const pagesService = createService('pages', pages, o('Pages', 'page', { prefix: 'pg', revisions: true, revType: 'pages', searchKeys: ['title', 'slug'] }));
export const heroService = createService('hero', hero, o('Hero Manager', 'hero slide', { prefix: 'hs', titleKey: 'heading', append: true }));
export const menuService = createService('menus', menus, o('Menu Manager', 'menu item', { prefix: 'm', titleKey: 'label', append: true }));
export const usersService = createService('users', users, o('Users', 'user', { prefix: 'usr', titleKey: 'name', searchKeys: ['name', 'email', 'department'] }));
export const rolesService = createService('roles', roles, o('Roles', 'role', { prefix: 'role', titleKey: 'name', append: true }));
export const mediaService = createService('media', media, o('Media Library', 'file', { prefix: 'med', titleKey: 'name', searchKeys: ['name', 'alt'] }));
export const activityService = createService('activity', activity, { prefix: 'log' });
export const revisionsService = createService('revisions', revisions, { prefix: 'rev', searchKeys: ['title', 'type'] });
export const backupsService = createService('backups', backups, { prefix: 'bak' });
export const settingsService = createSingleton('settings', settings, { module: 'Settings', singular: 'settings' });
export const socialService = createSingleton('social', social, { module: 'Social Media', singular: 'social links' });
export const seoService = createSingleton('seo', seo, { module: 'SEO Settings', singular: 'SEO settings' });
export const footerService = createSingleton('footer', footer, { module: 'Footer Manager', singular: 'footer' });
export const aboutService = createSingleton('about', about, { module: 'About Manager', singular: 'about content' });

export const ALL_SERVICES = { notices: noticesService, gallery: galleryService, committees: committeesService, members: membersService, testimonials: testimonialsService, quotes: quotesService, events: eventsService, achievements: achievementsService, pages: pagesService, hero: heroService, menus: menuService, users: usersService, roles: rolesService, media: mediaService, activity: activityService, revisions: revisionsService, backups: backupsService, settings: settingsService, social: socialService, seo: seoService, footer: footerService, about: aboutService };
export const MOCK_KEYS = Object.keys(ALL_SERVICES);

const VERB = { create: 'Created', update: 'Updated', delete: 'Deleted', publish: 'Published', unpublish: 'Unpublished', restore: 'Restored' };
export async function logActivity(action, module, description) {
  await activityService.create({ user: session.user?.name || 'Unknown', action, module, description, at: new Date().toISOString() }, { silent: true });
}
// every create/update/delete in any service is recorded in the activity log automatically
hooks.onChange = (action, opt, item, label) => {
  if (!opt.module) return;
  logActivity(action, opt.module, `${VERB[action] || action} ${opt.singular || ''} "${label ?? ''}"`.replace('  ', ' ').trim());
};
// content with revisions: snapshot the previous version before each update
hooks.onRevision = async (opt, before, label) => {
  const list = await revisionsService.all();
  const version = list.filter((r) => r.type === opt.revType && r.entityId === before.id).length + 1;
  await revisionsService.create({ type: opt.revType, entityId: before.id, title: label, version, by: session.user?.name || 'Unknown', at: new Date().toISOString(), snapshot: JSON.parse(JSON.stringify(before)) }, { silent: true });
};
