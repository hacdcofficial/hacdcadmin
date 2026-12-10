/* Sign-in, password reset, set-password (invite / recovery link), "no access" and setup screens. There is NO sign-up page. */
import { esc, $ } from '../core/util.js';
import { signIn, signOut, sendReset, setPassword, session } from '../core/session.js';
import { applyCachedBranding, loadPublicBranding } from '../core/branding.js';

const wrap = (inner) => { $('#app').innerHTML = `<div class="auth-wrap"><div class="auth-card card"><img class="auth-logo" src="assets/img/hacdc-logo-on-light.webp" alt="HACDC"><div class="auth-body">${inner}</div></div><p class="auth-foot">HACDC Admin · authorised staff only</p></div>`; applyCachedBranding(); loadPublicBranding(); };
const msg = (el, text, type = 'error') => { el.textContent = text; el.className = `auth-msg ${type}`; el.hidden = !text; };

export function showSetup() {
  wrap(`<h1>Connect Supabase</h1><p class="muted">This admin panel is not connected to a Supabase project yet.</p><ol class="auth-steps"><li>Open <code>assets/js/config.js</code>.</li><li>Set <code>SUPABASE_URL</code> and <code>SUPABASE_PUBLISHABLE_KEY</code> (Project Settings → API). Only the <b>publishable / anon</b> key, never the service-role key.</li><li>Or run <code>node scripts/build-config.mjs</code> with those values as environment variables.</li></ol><p class="muted">See <code>README.md</code> and <code>SUPABASE-SETUP/README.md</code>.</p>`);
}

export function showLogin(done) {
  wrap(`<h1>Sign in</h1><p class="muted">Use the account created for you by a super admin.</p>
  <form id="loginForm" novalidate><div class="field"><label for="lemail">E-mail</label><input id="lemail" type="email" autocomplete="username" required></div>
  <div class="field"><label for="lpass">Password</label><input id="lpass" type="password" autocomplete="current-password" required></div>
  <p class="auth-msg" id="lmsg" role="alert" hidden></p>
  <button class="btn btn-primary auth-btn" type="submit">Sign in</button></form>
  <button type="button" class="link-btn auth-link" id="forgot">Forgot your password?</button>`);
  const form = $('#loginForm'); const m = $('#lmsg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const email = $('#lemail').value, pw = $('#lpass').value;
    if (!email || !pw) return msg(m, 'Enter your e-mail and password.');
    const btn = form.querySelector('button'); btn.disabled = true; msg(m, '');
    try { await signIn(email, pw); await done(); } catch (err) { msg(m, err.message); btn.disabled = false; }
  });
  $('#forgot').addEventListener('click', () => showForgot(done));
}

function showForgot(done) {
  wrap(`<h1>Reset password</h1><p class="muted">Enter your e-mail and we will send a reset link.</p>
  <form id="fForm" novalidate><div class="field"><label for="femail">E-mail</label><input id="femail" type="email" autocomplete="username" required></div>
  <p class="auth-msg" id="fmsg" role="status" hidden></p><button class="btn btn-primary auth-btn" type="submit">Send reset link</button></form>
  <button type="button" class="link-btn auth-link" id="back">Back to sign in</button>`);
  $('#back').addEventListener('click', () => showLogin(done));
  $('#fForm').addEventListener('submit', async (e) => {
    e.preventDefault(); const m = $('#fmsg'); const email = $('#femail').value;
    if (!email) return msg(m, 'Enter your e-mail.');
    try { await sendReset(email, location.origin + location.pathname); msg(m, 'If that e-mail belongs to an account, a reset link is on its way.', 'ok'); }
    catch (err) { msg(m, err.message); }
  });
}

export function showSetPassword(done) {
  wrap(`<h1>Choose a password</h1><p class="muted">Set a password for your account (at least 10 characters).</p>
  <form id="pForm" novalidate><div class="field"><label for="np1">New password</label><input id="np1" type="password" autocomplete="new-password" minlength="10" required></div>
  <div class="field"><label for="np2">Repeat password</label><input id="np2" type="password" autocomplete="new-password" required></div>
  <p class="auth-msg" id="pmsg" role="alert" hidden></p><button class="btn btn-primary auth-btn" type="submit">Save password</button></form>`);
  $('#pForm').addEventListener('submit', async (e) => {
    e.preventDefault(); const m = $('#pmsg'); const a = $('#np1').value, b = $('#np2').value;
    if (a.length < 10) return msg(m, 'Use at least 10 characters.');
    if (a !== b) return msg(m, 'The two passwords do not match.');
    try { await setPassword(a); await done(); } catch (err) { msg(m, err.message); }
  });
}

export function showBlocked(done) {
  wrap(`<h1>No access yet</h1><p>You are signed in as <b>${esc(session.user?.email || '')}</b>, but this account has not been activated for the admin panel.</p><p class="muted">Ask a super admin to activate your account and assign a role.</p><div class="auth-actions"><button class="btn" id="chk">Check again</button><button class="btn btn-ghost" id="out">Sign out</button></div>`);
  $('#chk').addEventListener('click', () => done());
  $('#out').addEventListener('click', async () => { await signOut(); done(); });
}
