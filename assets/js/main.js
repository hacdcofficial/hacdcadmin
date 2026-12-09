/* App shell: sidebar, topbar, hash router. Pages are lazy-loaded ES modules. */
import { esc, $, $$, raw, str, timeAgo, debounce } from './core/util.js';
import { icon } from './core/icons.js';
import { MODULES, GROUPS, moduleOf } from './core/modules.js';
import { session, setSessionLoader, refreshSession, switchUser, can } from './core/session.js';
import { store } from './core/store.js';
import { usersService, rolesService, settingsService, activityService } from './services/index.js';
import { toast, bindDropdowns, emptyState, errorState, skeleton } from './components/ui.js';
import { avatar } from './components/ui.js';

const ROUTES = {
  dashboard: ['dashboard'], notices: ['notices'], gallery: ['gallery'], members: ['members'], committees: ['committees'],
  testimonials: ['simple', 'testimonials'], quotes: ['simple', 'quotes'], events: ['events'], achievements: ['simple', 'achievements'],
  tournament: ['tournament'], pages: ['pages'], hero: ['hero'], about: ['about'], menu: ['menu'], footer: ['footer'], media: ['media'],
  social: ['site-settings', 'social'], seo: ['seo'], settings: ['site-settings', 'settings'],
  users: ['users'], roles: ['roles'], activity: ['admin-logs', 'activity'], revisions: ['admin-logs', 'revisions'], backup: ['backup'],
};

setSessionLoader(async (s, uid) => {
  const users = await usersService.all(); const roles = await rolesService.all();
  s.user = users.find((u) => u.id === uid) || users[0];
  s.role = roles.find((r) => r.id === s.user?.roleId) || roles[roles.length - 1];
});

export function applySettings(s) {
  document.documentElement.dataset.density = s.density || 'comfortable';
  document.documentElement.dataset.sidebar = s.sidebarStyle || 'dark';
}

let actionHandlers = [];
const ctx = {
  param: null,
  parts: [],
  setActions(r) { $('#pageActions').innerHTML = str(r); },
  onAction(sel, fn) { actionHandlers.push([sel, fn]); },
  navigate(path) { location.hash = `#/${path}`; },
  rerender() { route(); },
  setSub(t) { $('.page-sub').textContent = t; },
};

function shell() {
  const navHTML = GROUPS.map((g) => {
    const items = MODULES.filter((m) => m.group === g && can(m.key, 'view'));
    if (!items.length) return '';
    return `<div class="nav-group"><p class="nav-title">${esc(g)}</p>${items.map((m) => `<a href="#/${m.key}" class="nav-link" data-key="${m.key}" title="${esc(m.label)}">${icon(m.icon, 19)}<span>${esc(m.label)}</span></a>`).join('')}</div>`;
  }).join('');
  $('#app').innerHTML = `
  <div class="shell ${store.get('sidebar.collapsed') ? 'collapsed' : ''}" id="shell">
    <aside class="sidebar" id="sidebar" aria-label="Main navigation">
      <a class="brand" href="#/dashboard" aria-label="HACDC Admin home"><img class="brand-full" src="assets/img/hacdc-logo-on-dark.webp" alt="HACDC"><img class="brand-mini" src="assets/img/torch.webp" alt="HACDC"></a>
      <nav class="nav" id="nav">${navHTML}</nav>
      <p class="side-foot">HACDC Admin · Frontend demo</p>
    </aside>
    <div class="scrim" id="scrim"></div>
    <div class="main-col">
      <header class="topbar">
        <button type="button" class="icon-btn" id="menuBtn" aria-label="Toggle navigation" aria-controls="sidebar">${icon('menu', 20)}</button>
        <div class="gsearch"><label class="search"><span class="sr-only">Jump to a section</span>${icon('search', 16)}<input type="search" id="gq" placeholder="Jump to a section…" autocomplete="off"></label><ul class="gresults" id="gres" hidden></ul></div>
        <span class="pill pill-warn" id="mPill" hidden>${icon('tool', 14)} Maintenance mode</span>
        <div class="top-right">
          <a class="btn btn-sm btn-ghost hide-sm" href="https://hacdc.club" target="_blank" rel="noopener">${icon('external', 14)} View site</a>
          <div class="dd"><button type="button" class="icon-btn" data-dd aria-label="Notifications" aria-expanded="false">${icon('bell', 20)}<span class="dot" id="notifDot" hidden></span></button><div class="dd-menu dd-wide" id="notifMenu"></div></div>
          <div class="dd"><button type="button" class="profile-btn" data-dd aria-label="Profile menu" aria-expanded="false" id="profBtn"></button><div class="dd-menu" id="profMenu"></div></div>
        </div>
      </header>
      <main id="main" tabindex="-1">
        <div class="page-head">
          <div><nav class="crumbs" aria-label="Breadcrumb" id="crumbs"></nav><h1 id="pageTitle"></h1><p class="page-sub"></p></div>
          <div class="page-actions" id="pageActions"></div>
        </div>
        <div id="view"></div>
      </main>
    </div>
  </div>`;
  fillProfile();
  fillNotifs();
}

async function fillNotifs() {
  const { items } = await activityService.list({ sort: { key: 'at', dir: 'desc' }, pageSize: 6 });
  $('#notifMenu').innerHTML = `<p class="dd-head">Recent activity</p>${items.map((a) => `<div class="notif"><b>${esc(a.module)}</b><span>${esc(a.description)}</span><small>${esc(a.user)} · ${timeAgo(a.at)}</small></div>`).join('')}<a class="dd-foot" href="#/activity">View all activity</a>`;
  $('#notifDot').hidden = !items.length;
}
async function fillProfile() {
  const users = await usersService.all();
  $('#profBtn').innerHTML = `${str(avatar(session.user.avatar, session.user.name, 34))}<span class="who hide-sm"><b>${esc(session.user.name)}</b><small>${esc(session.role?.name)}</small></span>${icon('chevron-down', 14)}`;
  $('#profMenu').innerHTML = `<p class="dd-head">Signed in (demo)</p><div class="notif"><b>${esc(session.user.name)}</b><span>${esc(session.user.email)}</span></div><label class="dd-field">Preview interface as<select id="switchUser">${users.filter((u) => u.status === 'active').map((u) => `<option value="${u.id}" ${u.id === session.user.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label><p class="dd-note">Simulation only: this hides or shows buttons based on the role’s mock permissions. It is not real security.</p><button type="button" class="dd-item" id="signOut">${icon('logout', 16)} Sign out (demo)</button>`;
}

function setActiveNav(key) { $$('.nav-link').forEach((a) => a.classList.toggle('active', a.dataset.key === key)); }
function closeDrawer() { $('#shell').classList.remove('drawer-open'); }

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const key = parts[0] || 'dashboard'; const param = parts[1];
  const k = ROUTES[key] ? key : 'dashboard';
  const m = moduleOf(k); ctx.param = param || null; ctx.parts = parts; actionHandlers = [];
  setActiveNav(k); closeDrawer();
  document.title = `${m.label} · HACDC Admin`;
  $('#pageTitle').textContent = m.label; $('.page-sub').textContent = m.sub; ctx.setActions(raw(''));
  $('#crumbs').innerHTML = `<a href="#/dashboard">Dashboard</a>${k !== 'dashboard' ? `${icon('chevron-right', 12)}<span>${esc(m.group)}</span>${icon('chevron-right', 12)}<span aria-current="page">${esc(m.label)}</span>` : ''}`;
  const view = $('#view');
  if (!can(k, 'view')) { view.innerHTML = str(emptyState('Access restricted', `The current role (${session.role?.name}) has no “view” permission for ${m.label}. (Simulated permissions.)`)); return; }
  view.innerHTML = str(skeleton(6));
  try {
    const [file, exp = 'default'] = ROUTES[k];
    const mod = await import(`./pages/${file}.js`);
    view.innerHTML = '';
    await (mod[exp] || mod.default)(view, ctx);
  } catch (e) { console.error(e); view.innerHTML = str(errorState(e.message)); }
  window.scrollTo(0, 0);
}

async function boot() {
  await refreshSession();
  applySettings(await settingsService.get());
  shell();
  bindDropdowns();
  document.addEventListener('click', (e) => {
    if (e.target.closest('#menuBtn')) { if (innerWidth < 1024) $('#shell').classList.toggle('drawer-open'); else { const c = $('#shell').classList.toggle('collapsed'); store.set('sidebar.collapsed', c); } }
    if (e.target.closest('#scrim') || e.target.closest('.nav-link')) closeDrawer();
    if (e.target.closest('#signOut')) toast('Demo only: there is no real authentication yet.', 'info');
    const a = e.target.closest('#pageActions *'); if (a) actionHandlers.forEach(([sel, fn]) => { const t = e.target.closest(sel); if (t) fn(t); });
  });
  document.addEventListener('change', async (e) => {
    if (e.target.id === 'switchUser') { await switchUser(e.target.value); shell(); route(); toast(`Interface now shows what “${session.role.name}” can do.`, 'info'); }
  });
  const jump = debounce((e) => {
    const q = e.target.value.trim().toLowerCase(); const ul = $('#gres');
    const r = q ? MODULES.filter((m) => m.label.toLowerCase().includes(q) && can(m.key, 'view')).slice(0, 6) : [];
    ul.hidden = !r.length; ul.innerHTML = r.map((m) => `<li><a href="#/${m.key}">${icon(m.icon, 16)} ${esc(m.label)}</a></li>`).join('');
  }, 100);
  document.addEventListener('input', (e) => { if (e.target.id === 'gq') jump(e); });
  document.addEventListener('click', (e) => { if (e.target.closest('#gres a')) { $('#gres').hidden = true; $('#gq').value = ''; } });
  const s = await settingsService.get(); $('#mPill').hidden = !s.maintenance;
  window.addEventListener('hashchange', route);
  window.addEventListener('hacdc:settings', async () => { const x = await settingsService.get(); applySettings(x); $('#mPill').hidden = !x.maintenance; });
  window.addEventListener('hacdc:session', async () => { await refreshSession(); shell(); route(); });
  window.addEventListener('hacdc:activity', fillNotifs);
  await route();
}
boot().catch((e) => { console.error(e); $('#app').innerHTML = `<div class="boot">Failed to start: ${esc(e.message)}</div>`; });
