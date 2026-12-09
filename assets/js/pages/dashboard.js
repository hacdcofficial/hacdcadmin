import { esc, html, raw, str, fmtDate, timeAgo } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can, session } from '../core/session.js';
import { noticesService, galleryService, membersService, testimonialsService, eventsService, achievementsService, activityService, settingsService, quotesService, pagesService } from '../services/index.js';
import { barChart, donut } from '../components/charts.js';
import { badge } from '../components/ui.js';
import stats from '../data/stats.js';

export default async function render(root, ctx) {
  const [notices, albums, members, tests, events, ach, quotes, log, set] = await Promise.all([noticesService.all(), galleryService.all(), membersService.all(), testimonialsService.all(), eventsService.all(), achievementsService.all(), quotesService.all(), activityService.list({ sort: { key: 'at', dir: 'desc' }, pageSize: 6 }), settingsService.get()]);
  const published = notices.filter((n) => n.status === 'published').length;
  const images = albums.reduce((a, b) => a + b.images.length, 0);
  const upcoming = events.filter((e) => e.status === 'upcoming').length;
  const drafts = [notices, albums, tests, events, ach, quotes].reduce((a, l) => a + l.filter((x) => x.status === 'draft').length, 0);
  const card = (ic, label, value, hint, link, tone) => `<a class="stat tone-${tone}" href="#/${link}"><span class="stat-ic">${icon(ic, 22)}</span><div><p>${label}</p><strong>${value}</strong><small>${hint}</small></div></a>`;
  const recentImgs = albums.flatMap((a) => a.images.map((i) => ({ ...i, album: a.title }))).slice(0, 8);
  const quick = [['notices', 'Create notice', 'file'], ['gallery', 'Add album', 'images'], ['events', 'Add event', 'calendar'], ['members', 'Add member', 'users'], ['hero', 'Edit hero', 'sparkle'], ['media', 'Upload media', 'upload']].filter(([k]) => can(k, 'view'));
  root.innerHTML = `
  <section class="welcome card"><div><h2>Welcome back, ${esc(session.user.name.replace('[Sample] ', ''))}</h2><p>Role: <b>${esc(session.role.name)}</b>. Everything here is demonstration data stored in your browser; no backend is connected yet.</p></div>
    <div class="status"><span class="status-dot ${set.maintenance ? 'warn' : ''}"></span><div><b>Website status</b><small>${set.maintenance ? 'Maintenance mode is ON (simulated)' : 'Live (simulated status)'} · hacdc.club</small></div></div></section>
  <section class="stat-grid">
    ${card('file', 'Published notices', published, `${notices.length} total`, 'notices', 'orange')}
    ${card('images', 'Gallery images', images, `${albums.length} albums`, 'gallery', 'brown')}
    ${card('users', 'Executive members', members.length, 'across all committees', 'members', 'red')}
    ${card('message', 'Testimonials', tests.length, `${tests.filter((t) => t.approval === 'pending').length} pending approval`, 'testimonials', 'orange')}
    ${card('calendar', 'Upcoming events', upcoming, `${events.length} total`, 'events', 'brown')}
    ${card('trophy', 'Achievements', ach.length, 'awards & recognitions', 'achievements', 'red')}
    ${card('pencil', 'Draft content', drafts, 'notices, albums, events…', 'notices', 'muted')}
  </section>
  <section class="grid-2">
    <div class="card"><div class="card-head"><h3>Content published per month</h3><span class="badge badge-warning">Demo data</span></div><div class="card-pad">${barChart({ labels: stats.months, series: [{ name: 'Notices & events', values: stats.published }, { name: 'Photos uploaded', values: stats.uploads }] })}</div></div>
    <div class="card"><div class="card-head"><h3>Content by type</h3><span class="badge badge-info">From current data</span></div><div class="card-pad">${donut({ items: [{ label: 'Notices', value: notices.length }, { label: 'Photos', value: images }, { label: 'Members', value: members.length }, { label: 'Events', value: events.length }, { label: 'Testimonials', value: tests.length }, { label: 'Achievements', value: ach.length }] })}</div></div>
  </section>
  <section class="card"><div class="card-head"><h3>Quick actions</h3></div><div class="card-pad quick">${quick.map(([k, l, ic]) => `<a class="btn" href="#/${k}">${icon(ic, 16)} ${l}</a>`).join('')}</div></section>
  <section class="grid-3">
    <div class="card"><div class="card-head"><h3>Recent activity</h3><a href="#/activity" class="link">All</a></div><ul class="feed">${log.items.map((a) => `<li><span class="feed-dot"></span><div><b>${esc(a.description)}</b><small>${esc(a.user)} · ${timeAgo(a.at)}</small></div></li>`).join('')}</ul></div>
    <div class="card"><div class="card-head"><h3>Recent notices</h3><a href="#/notices" class="link">All</a></div><ul class="feed">${notices.filter((n) => n.status === 'published').slice(0, 5).map((n) => `<li><span class="feed-dot"></span><div><b>${esc(n.title)}</b><small>${fmtDate(n.pubDate)} · ${esc(n.category)}</small></div></li>`).join('')}</ul></div>
    <div class="card"><div class="card-head"><h3>Recent gallery uploads</h3><a href="#/gallery" class="link">All</a></div><div class="card-pad"><div class="thumbs">${recentImgs.map((i) => `<img src="${esc(i.src)}" alt="${esc(i.caption)}" title="${esc(i.album)}">`).join('')}</div></div></div>
  </section>`;
}
