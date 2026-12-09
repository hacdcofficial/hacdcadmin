import { esc, raw, fmtDate, fmtTime, fmtBytes, download, str } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { store } from '../core/store.js';
import { backupsService, MOCK_KEYS, logActivity } from '../services/index.js';
import { badge, toast, confirmDialog, banner, emptyState } from '../components/ui.js';

const snapshot = () => { const d = {}; store.keys().filter((k) => MOCK_KEYS.includes(k)).forEach((k) => { d[k] = store.get(k); }); return JSON.stringify({ app: 'hacdc-admin', version: 1, exportedAt: new Date().toISOString(), data: d }, null, 2); };
const mem = new Map(); // snapshots made in this session only

export default async function render(root, ctx) {
  const manage = can('backup', 'manage') || can('backup', 'create');
  ctx.setActions(raw(manage ? `<button type="button" class="btn btn-primary" data-new>${icon('database', 16)} Create backup</button>` : ''));
  const draw = async () => {
    const { items } = await backupsService.list({ sort: { key: 'at', dir: 'desc' } });
    root.innerHTML = `${str(banner('<b>Frontend demonstration.</b> “Create backup” really exports the demo data held in <i>this browser</i> as a JSON file and “Restore from file” really re-imports it. No server backup is made. The history rows marked “Demonstration record” are sample entries only.', 'info'))}
    <div class="grid-2"><div class="card"><div class="card-head"><h3>Backup history</h3></div><div class="table-wrap"><table class="table"><thead><tr><th>Date</th><th>Type</th><th>Status</th><th>Size</th><th class="col-actions"><span class="sr-only">Actions</span></th></tr></thead><tbody>${items.map((b) => `<tr data-id="${b.id}"><td>${fmtDate(b.at)} <small class="muted">${fmtTime(b.at)}</small></td><td>${esc(b.type)}${b.note ? `<br><small class="muted">${esc(b.note)}</small>` : ''}</td><td>${str(badge(b.status))}</td><td>${b.size ? fmtBytes(b.size) : '—'}</td><td class="col-actions"><div class="row-actions"><button type="button" class="icon-btn" data-dl aria-label="Download backup" title="Download">${icon('download', 16)}</button>${manage ? `<button type="button" class="icon-btn" data-rs aria-label="Restore backup" title="Restore">${icon('restore', 16)}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><div class="card-head"><h3>Restore from file</h3></div><div class="card-pad"><p class="muted">Choose a JSON backup created here. Current demo data will be replaced.</p><label class="btn ${manage ? '' : 'disabled'}">${icon('upload', 16)} Choose backup file<input type="file" accept="application/json,.json" hidden data-file ${manage ? '' : 'disabled'}></label><hr><h4 class="sub-h">Scheduled backups (simulated)</h4><label class="switch"><input type="checkbox" role="switch" data-sched ${store.get('backup.sched') ? 'checked' : ''}><span class="track"></span><span class="switch-label">Automatic weekly backup</span></label><p class="muted help">Needs a server job in the real system. The toggle only stores your preference here.</p></div></div></div>`;
  };
  const create = async () => { const text = snapshot(); const rec = await backupsService.create({ at: new Date().toISOString(), type: 'Manual', status: 'completed', size: new Blob([text]).size, note: 'Created in this browser' }); mem.set(rec.id, text); download(`hacdc-admin-backup-${new Date().toISOString().slice(0, 10)}.json`, text); toast('Backup created and downloaded.'); draw(); };
  ctx.onAction('[data-new]', create);
  root.onclick = async (e) => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return; const rec = await backupsService.get(tr.dataset.id);
    if (e.target.closest('[data-dl]')) { if (mem.has(rec.id)) download(`hacdc-admin-backup-${rec.id}.json`, mem.get(rec.id)); else toast('Demonstration record: there is no file for it. Use “Create backup” to export real data.', 'info'); }
    if (e.target.closest('[data-rs]')) { if (!(await confirmDialog({ title: 'Restore this backup?', message: mem.has(rec.id) ? 'Current demo data will be replaced by this session’s backup.' : 'This is a demonstration record, so nothing will actually change.', confirmText: 'Restore', danger: true }))) return; if (mem.has(rec.id)) { await importText(mem.get(rec.id)); } else toast('Restore simulated (demonstration record).', 'info'); }
  };
  async function importText(text) {
    let j; try { j = JSON.parse(text); } catch { return toast('That file is not valid JSON.', 'error'); }
    if (j.app !== 'hacdc-admin' || typeof j.data !== 'object') return toast('This is not a HACDC Admin backup file.', 'error');
    Object.entries(j.data).forEach(([k, v]) => { if (MOCK_KEYS.includes(k)) store.set(k, v); });
    await logActivity('restore', 'Backup', 'Restored data from a backup file'); toast('Backup restored. Reloading…'); setTimeout(() => location.reload(), 900);
  }
  root.onchange = async (e) => {
    if (e.target.matches('[data-sched]')) { store.set('backup.sched', e.target.checked); toast('Preference saved (simulated).', 'info'); }
    if (e.target.matches('[data-file]')) { const f = e.target.files[0]; if (!f) return; if (await confirmDialog({ title: 'Restore from this file?', message: `“${f.name}” will replace the current demo data.`, confirmText: 'Restore', danger: true })) await importText(await f.text()); e.target.value = ''; }
  };
  await draw();
}
