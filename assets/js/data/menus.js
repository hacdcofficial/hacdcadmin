const i = (id, label, url, children = [], ext = false) => ({ id, label, url, external: ext, enabled: true, children });
export default [
  i('m-1', 'Home', 'index.html'), i('m-2', 'About Us', 'about.html', [i('m-2a', 'History', 'about.html#history'), i('m-2b', 'Mission & Vision', 'about.html#mission')]),
  i('m-3', 'Gallery', 'gallery.html'), i('m-4', 'Executive Members', 'executive-members.html'),
  i('m-5', 'Notices', 'notices.html'), i('m-6', 'Contact Us', 'contact.html'),
];
