/* Re-exports of the existing Admin Panel UI primitives + one safe wrapper, so the tournament views import from one place. */
export { toast, confirmDialog, modal, badge, tabs } from '../components/ui.js';
import { openForm } from '../components/form.js';
import { toast } from '../components/ui.js';
/* openForm already toasts errors thrown by onSubmit; this keeps the dialog open on failure and normalises select options. */
export function openFormSafe(cfg) {
  const fields = cfg.fields.map((f) => (f.type === 'select' ? { ...f, options: f.options.map((o) => (Array.isArray(o) ? { value: o[0], label: o[1] } : o)) } : f));
  return openForm({ ...cfg, fields, onSubmit: async (v, m) => { try { return await cfg.onSubmit(v, m); } catch (e) { toast(e.message || 'Could not save.', 'error'); return false; } } });
}
