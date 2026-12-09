const S = 'assets/img/samples/';
const f = (id, name, type, size, src, alt, d) => ({ id, name, type, ext: name.split('.').pop(), size, src, alt, uploadedAt: d, uploadedBy: '[Sample] Content Editor' });
export default [
  f('med-1', 'hero-1.jpg', 'image', 232000, S + 'hero-1.jpg', 'Debate hall hero image', '2026-11-01T09:00:00Z'),
  f('med-2', 'hero-2.jpg', 'image', 532000, S + 'hero-2.jpg', 'Second hero image', '2026-11-01T09:05:00Z'),
  f('med-3', 'about.jpg', 'image', 52000, S + 'about.jpg', 'About section image', '2026-10-20T09:00:00Z'),
  f('med-4', 'team-1.jpg', 'image', 20000, S + 'team-1.jpg', 'Sample member portrait', '2026-10-12T09:00:00Z'),
  f('med-5', 'registration-form.pdf', 'document', 184320, '', '', '2026-11-25T09:00:00Z'),
  f('med-6', 'guidelines.pdf', 'document', 210944, '', '', '2026-10-10T09:00:00Z'),
  f('med-7', 'g-01.jpg', 'image', 78000, S + 'g-01.jpg', 'Festival photo', '2026-11-15T09:00:00Z'),
  f('med-8', 'constitution.docx', 'document', 45000, '', '', '2026-09-01T09:00:00Z'),
];
