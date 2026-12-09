const ago = (h) => new Date(Date.now() - h * 36e5).toISOString();
const a = (id, user, action, module, desc, h) => ({ id, user, action, module, description: desc, at: ago(h) });
export default [
  a('log-1', '[Sample] Notice Manager', 'publish', 'Notices', 'Published notice "[Sample] Membership Registration Open"', 2),
  a('log-2', '[Sample] Gallery Manager', 'create', 'Gallery', 'Created album "[Sample] Orientation Day"', 5),
  a('log-3', '[Sample] Content Editor', 'update', 'Pages', 'Updated page "About Us"', 9),
  a('log-4', '[Sample] Site Admin', 'update', 'Settings', 'Changed the default language setting', 20),
  a('log-5', '[Sample] Super Admin', 'create', 'Users', 'Created user "[Sample] Viewer"', 30),
  a('log-6', '[Sample] Content Editor', 'create', 'Events', 'Created event "[Sample] Inter-College Debate Championship"', 36),
  a('log-7', '[Sample] Notice Manager', 'update', 'Notices', 'Edited notice "[Sample] Weekly Practice Session Schedule"', 48),
  a('log-8', '[Sample] Gallery Manager', 'delete', 'Gallery', 'Deleted 2 images from "[Sample] Weekly Practice Sessions"', 60),
  a('log-9', '[Sample] Site Admin', 'update', 'Menu Manager', 'Reordered navigation items', 75),
  a('log-10', '[Sample] Super Admin', 'update', 'Roles', 'Updated permissions for "Editor"', 96),
  a('log-11', '[Sample] Content Editor', 'create', 'Testimonials', 'Added testimonial from "[Sample] New Member"', 120),
  a('log-12', '[Sample] Site Admin', 'create', 'Backup', 'Created a manual backup', 160),
];
