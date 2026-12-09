const pg = (t, d) => ({ title: t, description: d, canonical: '', ogImage: '' });
export default {
  site: { title: 'HACDC – Hatem Ali College Debate Club', description: 'Official website of Hatem Ali College Debate Club, Barishal.', ogImage: 'assets/img/samples/hero-1.jpg', canonical: 'https://hacdc.club/', siteName: 'HACDC' },
  pages: { home: pg('HACDC – Home', 'Welcome to HACDC.'), about: pg('About Us – HACDC', 'About the club.'), history: pg('History – HACDC', 'Our history.'), gallery: pg('Gallery – HACDC', 'Event photographs.'), executive: pg('Executive Members – HACDC', 'Our committees.'), notices: pg('Notices – HACDC', 'Latest notices.'), contact: pg('Contact – HACDC', 'Get in touch.') },
  sitemap: { enabled: true, frequency: 'weekly', priority: '0.8', lastGenerated: '', include: { home: true, about: true, history: true, gallery: true, executive: true, notices: true, contact: true } },
};
