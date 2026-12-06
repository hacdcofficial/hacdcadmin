import { raw, str, download } from '../core/util.js';
import { icon } from '../core/icons.js';
import { can } from '../core/session.js';
import { exportAll } from '../services/index.js';
import { toast, banner } from '../components/ui.js';

export default async function render(root, ctx) {
  const allowed = can('backup', 'create');
  ctx.setActions(raw(allowed ? `<button type="button" class="btn btn-primary" data-new>${icon('download', 16)} Export content (JSON)</button>` : ''));
  root.innerHTML = `${str(banner('<b>Export, not restore.</b> “Export content” downloads a JSON copy of your content tables (notices, events, gallery, members, achievements, activities, testimonials, quotes, settings, media records). Images stay in Supabase Storage. Private-notice password hashes are never included. For full database backups and point-in-time recovery use Supabase Dashboard → Database → Backups.', 'info'))}
  <div class="card"><div class="card-pad"><p class="muted">Exports are generated from the live database using your own permissions.</p></div></div>`;
  ctx.onAction('[data-new]', async () => {
    try { const data = await exportAll(); download(`hacdc-content-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'hacdc-cms', exportedAt: new Date().toISOString(), data }, null, 2)); toast('Export downloaded.'); }
    catch (e) { toast(e.message, 'error'); }
  });
}
