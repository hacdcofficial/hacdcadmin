const S = 'assets/img/samples/';
const m = (id, name, des, com, yr, order, img, dept) => ({ id, fullName: name, designation: des, committeeId: com, committeeYear: yr, department: dept, bio: 'Sample biography. Replace with the real member profile.', photo: S + img, facebook: 'https://www.facebook.com/', linkedin: '', email: '', displayOrder: order, status: yr === 2026 ? 'current' : 'past' });
export default [
  m('mem-1', 'Sample Member A', 'President', 'com-2026', 2026, 1, 'team-1.jpg', 'Department of English, 2022–23'),
  m('mem-2', 'Sample Member B', 'Vice President', 'com-2026', 2026, 2, 'team-2.jpg', 'Department of Bangla, 2022–23'),
  m('mem-3', 'Sample Member C', 'General Secretary', 'com-2026', 2026, 3, 'team-3.jpg', 'Department of Economics, 2022–23'),
  m('mem-4', 'Sample Member D', 'Treasurer', 'com-2026', 2026, 4, 'team-4.jpg', 'Department of Accounting, 2023–24'),
  m('mem-5', 'Sample Member E', 'President', 'com-2025', 2025, 1, 'team-2.jpg', 'Department of History, 2021–22'),
  m('mem-6', 'Sample Member F', 'General Secretary', 'com-2025', 2025, 2, 'team-1.jpg', 'Department of Physics, 2021–22'),
  m('mem-7', 'Sample Member G', 'President', 'com-2024', 2024, 1, 'team-4.jpg', 'Department of Philosophy, 2020–21'),
];
