/* Tournament Management — page entry: configuration check, Supabase sign-in, authorisation, routing. */
import { esc, $, raw } from '../core/util.js';
import { icon } from '../core/icons.js';
import { isConfigured, currentAdmin, signIn, signOut, caps } from '../tournament/supabase.js';
import { renderDashboard } from '../tournament/view-dashboard.js';
import { renderManage } from '../tournament/view-manage.js';

const card = (inner) => `<div class="card card-pad trn-auth">${inner}</div>`;

export default async function render(root, ctx) {
  if (!isConfigured()) {
    root.innerHTML = card(`<h2>Connect Supabase to use Tournament Management</h2>
      <p>This module stores real tournament data in your Supabase project (the same one the website uses). Open <code>assets/js/config.js</code> and set
      <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> (the <b>public</b> anon key — never the service_role key), then reload.</p>
      <p class="muted">The other Admin Panel sections keep working in demo mode meanwhile. See documentation/BANGLA-SETUP-GUIDE.md.</p>`);
    return;
  }
  let admin;
  try { admin = await currentAdmin(); } catch (e) {
    root.innerHTML = card(`<h2>Cannot reach Supabase</h2><p>${esc(e.message)}</p><button class="btn btn-primary" id="retry">Try again</button>`);
    $('#retry', root).onclick = () => ctx.rerender();
    return;
  }
  if (!admin) return loginView(root, ctx);
  if (!admin.role) return notAuthorized(root, ctx, admin);

  const cp = caps(admin);
  ctx.setActions(raw(`<span class="muted hide-sm">${esc(admin.user.email)} · ${esc(admin.role.replace('_', ' '))}</span> <button type="button" class="btn btn-sm" id="trnSignOut">${icon('logout', 14)} Sign out</button>`));
  setTimeout(() => { const b = $('#trnSignOut'); if (b) b.onclick = async () => { await signOut(); ctx.navigate('tournament'); ctx.rerender(); }; });

  const id = ctx.parts?.[1];
  if (id) return renderManage(root, ctx, id, admin, cp);
  return renderDashboard(root, ctx, admin, cp);
}

function loginView(root, ctx) {
  root.innerHTML = card(`<h2>Sign in to manage tournaments</h2>
    <p class="muted">Use the Supabase account that was authorised as a tournament admin.</p>
    <form id="trnLogin" class="trn-login" novalidate>
      <div class="field"><label for="trnEmail">Email</label><input id="trnEmail" type="email" autocomplete="username" required></div>
      <div class="field"><label for="trnPass">Password</label><input id="trnPass" type="password" autocomplete="current-password" required></div>
      <p class="err" id="trnLoginErr" role="alert"></p>
      <button class="btn btn-primary" type="submit">Sign in</button>
    </form>`);
  $('#trnLogin', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#trnEmail', root).value.trim(), pw = $('#trnPass', root).value, err = $('#trnLoginErr', root), btn = $('button', e.target);
    err.textContent = '';
    if (!email || !pw) { err.textContent = 'Enter your email and password.'; return; }
    btn.disabled = true;
    try { await signIn(email, pw); ctx.rerender(); } catch (x) { err.textContent = /fetch|network/i.test(x.message) ? 'Cannot reach Supabase. Check your connection.' : x.message; btn.disabled = false; }
  });
}

function notAuthorized(root, ctx, admin) {
  root.innerHTML = card(`<h2>You are signed in, but not authorised</h2>
    <p>Signed in as <b>${esc(admin.user.email)}</b>. This account has not been added as a tournament admin, so the database will refuse every change.</p>
    <p>Ask a super admin to run this in the Supabase SQL editor:</p>
    <pre class="trn-code">insert into public.tournament_admins (user_id, role, can_publish)
values ('${esc(admin.user.id)}', 'organizer', false);</pre>
    <p class="muted">Roles: <code>super_admin</code>, <code>organizer</code>, <code>scorer</code> (marks only).</p>
    <button class="btn" id="trnOut">Sign out</button> <button class="btn btn-primary" id="trnRecheck">I have been added — check again</button>`);
  $('#trnOut', root).onclick = async () => { await signOut(); ctx.rerender(); };
  $('#trnRecheck', root).onclick = async () => { await currentAdmin(true); ctx.rerender(); };
}
