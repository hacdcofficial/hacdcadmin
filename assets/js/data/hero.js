const S = 'assets/img/samples/';
const h = (id, page, order, img, heading, sub, desc, btn, url) => ({ id, page, order, desktopImage: S + img, mobileImage: '', heading, subtitle: sub, description: desc, buttonText: btn, buttonUrl: url, position: 'center', enabled: true });
export default [
  h('hs-1', 'home', 1, 'hero-1.jpg', 'Igniting the Spirit of Debate', 'Hatem Ali College Debate Club', 'Sample hero text. Edit it in the Hero Manager.', 'About Us', 'about.html'),
  h('hs-2', 'home', 2, 'hero-2.jpg', 'Words that Move Minds', 'Practice. Persuade. Progress.', 'Sample second slide.', 'View Gallery', 'gallery.html'),
  h('hs-3', 'home', 3, 'hero-3.jpg', 'Join the Conversation', 'Membership is open', 'Sample third slide.', 'Contact Us', 'contact.html'),
  h('hs-4', 'about', 1, 'carousel-1.jpg', 'About Us', 'Our story and purpose', 'Sample page hero.', '', ''),
  h('hs-5', 'history', 1, 'carousel-2.jpg', 'History', 'Where we began', 'Sample page hero.', '', ''),
  h('hs-6', 'gallery', 1, 'carousel-1.jpg', 'Gallery', 'Moments worth remembering', 'Sample page hero.', '', ''),
  h('hs-7', 'executive', 1, 'carousel-2.jpg', 'Executive Members', 'The people behind the club', 'Sample page hero.', '', ''),
  h('hs-8', 'notices', 1, 'carousel-1.jpg', 'Notices', 'Stay informed', 'Sample page hero.', '', ''),
  h('hs-9', 'contact', 1, 'carousel-2.jpg', 'Contact Us', 'We would love to hear from you', 'Sample page hero.', '', ''),
];
