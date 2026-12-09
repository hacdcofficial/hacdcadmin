const S = 'assets/img/samples/';
const im = (n, c, f = false) => ({ id: 'img-' + n, src: `${S}g-${String(n).padStart(2, '0')}.jpg`, caption: c, description: '', featured: f });
export default [
  { id: 'alb-1', title: '[Sample] Annual Debate Festival 2026', eventName: 'Annual Debate Festival', eventDate: '2026-11-14', description: 'Sample album: photographs from the festival.', status: 'published', createdAt: '2026-11-15T10:00:00Z',
    images: [im(1, 'Opening ceremony', true), im(2, 'Final round'), im(3, 'Audience'), im(4, 'Prize giving'), im(5, 'Team photo'), im(6, 'Judges panel')] },
  { id: 'alb-2', title: '[Sample] Weekly Practice Sessions', eventName: 'Practice Session', eventDate: '2026-10-22', description: 'Sample album: behind the scenes of weekly practice.', status: 'published', createdAt: '2026-10-23T10:00:00Z',
    images: [im(7, 'Preparing arguments', true), im(8, 'Mock debate'), im(9, 'Feedback round'), im(10, 'Group discussion')] },
  { id: 'alb-3', title: '[Sample] Workshop on Public Speaking', eventName: 'Public Speaking Workshop', eventDate: '2026-09-18', description: 'Sample album (draft).', status: 'draft', createdAt: '2026-09-19T10:00:00Z',
    images: [im(11, 'Guest speaker', true), im(12, 'Participants'), im(13, 'Hands-on session')] },
  { id: 'alb-4', title: '[Sample] Orientation Day', eventName: 'New Member Orientation', eventDate: '2026-08-05', description: 'Sample album: orientation programme.', status: 'published', createdAt: '2026-08-06T10:00:00Z',
    images: [im(14, 'Welcome', true), im(15, 'Introductions'), im(16, 'Club tour'), im(17, 'Group photo'), im(18, 'Refreshments')] },
];
