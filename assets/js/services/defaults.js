/* Structural defaults for configuration rows in website_settings (page list, menu, footer …). Not demo content. */
const sec = (...n) => n.map((name, i) => ({ id: 's' + i, name, visible: true }));
export const PAGES = [
  { id: 'home', title: 'Home', slug: 'index.html', description: '', content: '', seoTitle: 'Home | HACDC', seoDescription: 'Hatem Ali College Debating Club, Barishal, Bangladesh.', status: 'published', sections: sec('Hero slider', 'About', 'Achievements', 'Events', 'Executive board', 'Gallery', 'Member experiences') },
  { id: 'about', title: 'About Us', slug: 'about.html', description: '', content: '', seoTitle: 'About Us | HACDC', seoDescription: '', status: 'published', sections: sec('Intro', 'History') },
  { id: 'gallery', title: 'Gallery', slug: 'gallery.html', description: '', content: '', seoTitle: 'Gallery | HACDC', seoDescription: '', status: 'published', sections: sec('Filters', 'Photo grid') },
  { id: 'executive', title: 'Executive Members', slug: 'executive-members.html', description: '', content: '', seoTitle: 'Executive Members | HACDC', seoDescription: '', status: 'published', sections: sec('Committee by year') },
  { id: 'notices', title: 'Notices', slug: 'notices.html', description: '', content: '', seoTitle: 'Notices | HACDC', seoDescription: '', status: 'published', sections: sec('Search', 'Notice list') },
  { id: 'events', title: 'Events', slug: 'events.html', description: '', content: '', seoTitle: 'Events | HACDC', seoDescription: '', status: 'published', sections: sec('Upcoming', 'Past') },
  { id: 'activities', title: 'Activities', slug: 'activities.html', description: '', content: '', seoTitle: 'Activities | HACDC', seoDescription: '', status: 'published', sections: sec('Activity list') },
  { id: 'contact', title: 'Contact Us', slug: 'contact.html', description: '', content: '', seoTitle: 'Contact Us | HACDC', seoDescription: '', status: 'published', sections: sec('Contact details', 'Contact form') },
];
const mi = (id, label, url, children = []) => ({ id, label, url, external: false, enabled: true, children });
export const MENUS = [
  mi('m-1', 'Home', 'index.html'), mi('m-2', 'About Us', 'about.html', [mi('m-2a', 'Our History', 'about.html#history')]),
  mi('m-3', 'Gallery', 'gallery.html'), mi('m-4', 'Executive Members', 'executive-members.html'), mi('m-5', 'Notice Board', 'notices.html'), mi('m-6', 'Contact Us', 'contact.html'),
];
export const SETTINGS = { siteName: 'Hatem Ali College Debate Club', shortName: 'HACDC', description: '', email: '', phone: '', address: 'Govt. Syed Hatem Ali College, Barishal, Bangladesh',
  language: 'en', timezone: 'Asia/Dhaka', dateFormat: 'DD MMM YYYY', density: 'comfortable', sidebarStyle: 'dark', maintenance: false, maintenanceMessage: 'We are updating the website. Please check back soon.', maintenanceStart: '', maintenanceEnd: '' };
export const SOCIAL = { facebook: { enabled: false, url: '' }, instagram: { enabled: false, url: '' }, youtube: { enabled: false, url: '' }, linkedin: { enabled: false, url: '' }, email: { enabled: false, url: '' } };
export const SEO = { site: { title: 'HACDC | Hatem Ali College Debating Club', description: '', ogImage: '', canonical: 'https://hacdcofficial.github.io/hacdc/', siteName: 'HACDC' },
  pages: { home: {}, about: {}, gallery: {}, executive: {}, notices: {}, contact: {} }, sitemap: { enabled: true, frequency: 'weekly', priority: '0.8', lastGenerated: '', include: { home: true, about: true, gallery: true, executive: true, notices: true, contact: true } } };
export const FOOTER = { logo: '', description: '', quickLinks: [], email: '', phone: '', address: '', copyright: '', showQuickLinks: true, showContact: true, showSocial: true, showLogo: true };
export const ABOUT = { home: { heading: '', description: '', image: '', buttonText: 'Read More', buttonUrl: 'about.html', visible: true }, page: { heading: 'About Us', descEn: '', descBn: '', mission: '', vision: '', objectives: '', orgInfo: '', image: '' } };
export const GALLERY_CATEGORIES = ['events', 'competition', 'workshops'];
export const BRANDING = { logoOnDark: '', logoOnLight: '', alt: 'HACDC – Hatem Ali College Debating Club' };
