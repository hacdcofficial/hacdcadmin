const ago = (h) => new Date(Date.now() - h * 36e5).toISOString();
export default [
  { id: 'rev-1', type: 'notices', entityId: 'ntc-1', title: '[Sample] Membership Registration Open', version: 1, by: '[Sample] Notice Manager', at: ago(72), snapshot: { id: 'ntc-1', title: '[Sample] Membership Registration (older title)', slug: 'membership-registration-open', category: 'Membership', description: 'Earlier wording of the sample notice.', pubDate: '2026-11-20', expiryDate: '', cover: '', pdf: null, visibility: 'public', status: 'draft', pinned: false } },
  { id: 'rev-2', type: 'pages', entityId: 'about', title: 'About Us', version: 1, by: '[Sample] Content Editor', at: ago(140), snapshot: { id: 'about', title: 'About Us', slug: 'about.html', description: 'Older description of the About page.', content: '<p>Older sample content.</p>', seoTitle: 'About – HACDC', seoDescription: 'Older SEO description.', status: 'published', sections: [{ id: 's0', name: 'Intro', visible: true }] } },
];
