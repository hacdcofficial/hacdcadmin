/* My profile: details, photo, password, sign out. Only touches the signed-in user's own row (RLS + trigger enforce this). */
import { esc, str, $ } from '../core/util.js';
import { session, signOut, setPassword, verifyPassword } from '../core/session.js';
import { supabase, check } from '../core/supabase.js';
import { avatar, toast } from '../components/ui.js';
import { validate, uploadFile, removeObjects, pathFromUrl } from '../services/storage.js';

export default async function render(root) {
  const u = session.user;
  root.innerHTML = `<div class="grid-2">
    <div class="card"><div class="card-head"><h3>Profile</h3></div><div class="card-pad">
      <div class="cell-flex prof-photo"><span id="pAv">${str(avatar(u.avatar, u.name, 72))}</span>
        <div><label class="btn btn-sm"><input type="file" id="pFile" accept="image/jpeg,image/png,image/webp" hidden>Upload photo</label> <button type="button" class="btn btn-sm btn-ghost" id="pRm" ${u.avatar ? '' : 'disabled'}>Remove</button><br><small class="muted">JPG, PNG or WebP, up to 5 MB.</small></div></div>
      <form id="pForm" novalidate class="form-grid">
        <div class="field span-2"><label for="pName">Full name</label><input id="pName" value="${esc(u.name)}" maxlength="120"></div>
        <div class="field"><label for="pMail">E-mail</label><input id="pMail" value="${esc(u.email)}" disabled></div>
        <div class="field"><label for="pRole">Role</label><input id="pRole" value="${esc(session.role.name)}" disabled></div>
        <div class="field span-2"><label for="pDept">Department</label><input id="pDept" value="${esc(u.department)}" maxlength="120"></div>
        <div class="field span-2"><button class="btn btn-primary" type="submit">Save profile</button></div></form></div></div>
    <div class="card"><div class="card-head"><h3>Change password</h3></div><div class="card-pad">
      <form id="pwForm" novalidate class="form-grid">
        <div class="field span-2"><label for="cp">Current password</label><input id="cp" type="password" autocomplete="current-password"></div>
        <div class="field span-2"><label for="n1">New password (10+ characters)</label><input id="n1" type="password" autocomplete="new-password"></div>
        <div class="field span-2"><label for="n2">Repeat new password</label><input id="n2" type="password" autocomplete="new-password"></div>
        <div class="field span-2"><button class="btn btn-primary" type="submit">Update password</button></div></form>
      <hr><button type="button" class="btn" id="pOut">Sign out</button></div></div></div>`;

  const save = async (patch) => { check(await supabase.from('profiles').update(patch).eq('id', u.id).select('id').single()); };
  $('#pForm').addEventListener('submit', async (e) => {
    e.preventDefault(); const name = $('#pName').value.trim(); if (!name) return toast('Enter your name.', 'error');
    try { await save({ full_name: name, department: $('#pDept').value.trim() || null }); u.name = name; u.department = $('#pDept').value.trim(); toast('Profile saved.'); window.dispatchEvent(new Event('hacdc:session')); } catch (err) { toast(err.message, 'error'); }
  });
  $('#pFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      validate(f, 'image');
      const up = await uploadFile(f, { bucket: 'hacdc-avatars', folder: u.id, max: 400 });
      const old = u.avatar; await save({ avatar_url: up.url }); u.avatar = up.url; if (old) removeObjects(old);
      $('#pAv').innerHTML = str(avatar(up.url, u.name, 72)); $('#pRm').disabled = false; toast('Photo updated.'); window.dispatchEvent(new Event('hacdc:session'));
    } catch (err) { toast(err.message, 'error'); }
  });
  $('#pRm').addEventListener('click', async () => {
    try { const old = u.avatar; await save({ avatar_url: null }); u.avatar = ''; if (old && pathFromUrl(old)) removeObjects(old); $('#pAv').innerHTML = str(avatar('', u.name, 72)); $('#pRm').disabled = true; toast('Photo removed.'); window.dispatchEvent(new Event('hacdc:session')); } catch (err) { toast(err.message, 'error'); }
  });
  $('#pwForm').addEventListener('submit', async (e) => {
    e.preventDefault(); const cur = $('#cp').value, a = $('#n1').value, b = $('#n2').value;
    if (!cur) return toast('Enter your current password.', 'error');
    if (a.length < 10) return toast('The new password needs at least 10 characters.', 'error');
    if (a !== b) return toast('The new passwords do not match.', 'error');
    try { await verifyPassword(u.email, cur); await setPassword(a); e.target.reset(); toast('Password updated.'); } catch (err) { toast(err.message, 'error'); }
  });
  $('#pOut').addEventListener('click', async () => { await signOut(); location.hash = ''; location.reload(); });
}
