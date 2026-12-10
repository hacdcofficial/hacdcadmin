import { esc, str, fmtDate, timeAgo } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can, session } from '../core/session.js';
import { supabase, check } from '../core/supabase.js';
import { noticesService, galleryService, membersService, testimonialsService, eventsService, achievementsService, activitiesService, activityService, settingsService } from '../services/index.js';
import { barChart, donut } from '../components/charts.js';

export default async function render(root) {
  const today = new Date().toISOString().slice(0, 10);
  const [nTotal, nPub, nDraft, eTotal, eUp, imgs, albums, mem, tests, pendingT, ach, acts, log, recentN, recentImgs, set, monthly] = await Promise.all([
    noticesService.count(), noticesService.count((q) => q.eq('status', 'published')), noticesService.count((q) => q.eq('status', 'draft')),
    eventsService.count(), eventsService.count((q) => q.eq('status', 'published').gte('event_date', today)),
    galleryService.countImages(), galleryService.count(), membersService.count(), testimonialsService.count(), testimonialsService.count((q) => q.eq('approval', 'pending')),
    achievementsService.count(), activitiesService.count(),
    activityService.list({ sort: { key: 'at', dir: 'desc' }, pageSize: 6 }), noticesService.list({ filters: { status: 'published' }, sort: { key: 'pubDate', dir: 'desc' }, pageSize: 5 }),
    galleryService.recentImages(8), settingsService.get(), supabase.rpc('dashboard_monthly').then((r) => check(r).data || []),
  ]);
  const card = (ic, label, value, hint, link, tone) => `<a class="stat tone-${tone}" href="#/${link}"><span class="stat-ic">${icon(ic, 22)}</span><div><p>${label}</p><strong>${value}</strong><small>${hint}</small></div></a>`;
  const quick = [['notices', 'Create notice', 'file'], ['gallery', 'Add album', 'images'], ['events', 'Add event', 'calendar'], ['members', 'Add member', 'users'], ['activities', 'Add activity', 'flag'], ['tournaments', 'Add tournament', 'trophy'], ['media', 'Upload media', 'upload']].filter(([k]) => can(k, 'create'));
  root.innerHTML = `
  <section class="welcome card"><div><h2>Welcome back, ${esc(session.user.name)}</h2><p>Role: <b>${esc(session.role.name)}</b>. Everything below is live data from your Supabase project; changes you publish appear on the public website.</p></div>
    <div class="status"><span class="status-dot ${set.maintenance ? 'warn' : ''}"></span><div><b>Website status</b><small>${set.maintenance ? 'Maintenance message is ON' : 'Live'} · hacdcofficial.github.io/hacdc</small></div></div></section>
  <section class="stat-grid">
    ${card('file', 'Total notices', nTotal, `${nPub} published`, 'notices', 'orange')}
    ${card('pencil', 'Draft notices', nDraft, 'not yet public', 'notices', 'muted')}
    ${card('calendar', 'Total events', eTotal, `${eUp} upcoming`, 'events', 'brown')}
    ${card('images', 'Gallery images', imgs, `${albums} albums`, 'gallery', 'brown')}
    ${card('users', 'Executive members', mem, 'across all committees', 'members', 'red')}
    ${card('trophy', 'Achievements', ach, 'awards & recognitions', 'achievements', 'red')}
    ${card('flag', 'Activities', acts, 'club programmes', 'activities', 'orange')}
    ${card('message', 'Testimonials', tests, `${pendingT} pending approval`, 'testimonials', 'orange')}
  </section>
  <section class="grid-2">
    <div class="card"><div class="card-head"><h3>Content created per month</h3><span class="badge badge-info">Live data</span></div><div class="card-pad">${barChart({ labels: monthly.map((m) => m.month), series: [{ name: 'Notices & events', values: monthly.map((m) => Number(m.notices) + Number(m.events)) }, { name: 'Photos uploaded', values: monthly.map((m) => Number(m.photos)) }] })}</div></div>
    <div class="card"><div class="card-head"><h3>Content by type</h3><span class="badge badge-info">Live data</span></div><div class="card-pad">${donut({ items: [{ label: 'Notices', value: nTotal }, { label: 'Photos', value: imgs }, { label: 'Members', value: mem }, { label: 'Events', value: eTotal }, { label: 'Activities', value: acts }, { label: 'Achievements', value: ach }] })}</div></div>
  </section>
  <section class="card"><div class="card-head"><h3>Quick actions</h3></div><div class="card-pad quick">${quick.map(([k, l, ic]) => `<a class="btn" href="#/${k}">${icon(ic, 16)} ${l}</a>`).join('') || '<span class="muted">Your role has read-only access.</span>'}</div></section>
  <section class="grid-3">
    <div class="card"><div class="card-head"><h3>Recent admin actions</h3><a href="#/activity" class="link">All</a></div><ul class="feed">${log.items.map((a) => `<li><span class="feed-dot"></span><div><b>${esc(a.description)}</b><small>${esc(a.user)} · ${timeAgo(a.at)}</small></div></li>`).join('') || '<li class="muted">No activity yet.</li>'}</ul></div>
    <div class="card"><div class="card-head"><h3>Recent notices</h3><a href="#/notices" class="link">All</a></div><ul class="feed">${recentN.items.map((n) => `<li><span class="feed-dot"></span><div><b>${esc(n.title)}</b><small>${fmtDate(n.pubDate)} · ${esc(n.category)}</small></div></li>`).join('') || '<li class="muted">No published notices yet.</li>'}</ul></div>
    <div class="card"><div class="card-head"><h3>Recent gallery uploads</h3><a href="#/gallery" class="link">All</a></div><div class="card-pad"><div class="thumbs">${recentImgs.map((i) => `<img src="${esc(i.src)}" alt="${esc(i.caption)}" loading="lazy">`).join('') || '<span class="muted">No photos yet.</span>'}</div></div></div>
  </section>`;
}
