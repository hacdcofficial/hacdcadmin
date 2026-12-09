/*
 * Service layer. UI code talks ONLY to these services (async, Promise based).
 * The "local adapter" below keeps data in localStorage seeded from mock data.
 * To go live later, replace the adapter internals with Supabase calls (same method names):
 *   list -> select().ilike().order().range(), get -> select().eq('id').single(),
 *   create -> insert(), update -> update().eq(), remove -> delete().eq().
 */
import { store } from '../core/store.js';
import { uid, clone } from '../core/util.js';

export const hooks = { onChange: () => {}, onRevision: () => {} };
const cmp = (a, b) => (a == null ? -1 : b == null ? 1 : typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true }));

export function createService(key, seed, opt = {}) {
  const load = () => { let v = store.get(key); if (v == null) { v = clone(seed); store.set(key, v); } return v; };
  const save = (v) => store.set(key, v);
  const label = (it) => it?.[opt.titleKey || 'title'] ?? it?.name ?? it?.id;
  return {
    key, opt,
    async list({ search = '', searchKeys = opt.searchKeys || ['title'], filters = {}, sort, page = 1, pageSize = 0 } = {}) {
      let a = load().slice();
      if (search) { const s = search.toLowerCase(); a = a.filter((i) => searchKeys.some((k) => String(i[k] ?? '').toLowerCase().includes(s))); }
      for (const [k, v] of Object.entries(filters)) if (v !== '' && v != null && v !== 'all') a = a.filter((i) => String(i[k]) === String(v));
      if (sort?.key) a.sort((x, y) => cmp(x[sort.key], y[sort.key]) * (sort.dir === 'desc' ? -1 : 1));
      const total = a.length;
      if (pageSize) a = a.slice((page - 1) * pageSize, page * pageSize);
      return { items: a, total, page, pageSize };
    },
    async all() { return load().slice(); },
    async get(id) { return load().find((i) => i.id === id) || null; },
    async create(data, o = {}) {
      const it = { ...data, id: data.id || uid(opt.prefix || 'id'), createdAt: new Date().toISOString() };
      const a = load(); opt.append ? a.push(it) : a.unshift(it);
      if (!save(a)) it.__unsaved = true;
      if (!o.silent) hooks.onChange('create', opt, it, label(it));
      return it;
    },
    async update(id, patch, o = {}) {
      const a = load(); const i = a.findIndex((x) => x.id === id); if (i < 0) throw new Error('Not found');
      const before = a[i];
      if (opt.revisions && !o.noRevision) hooks.onRevision(opt, before, label(before));
      a[i] = { ...before, ...patch, id, updatedAt: new Date().toISOString() };
      save(a);
      if (!o.silent) hooks.onChange(o.action || 'update', opt, a[i], label(a[i]));
      return a[i];
    },
    async remove(id, o = {}) {
      const a = load(); const it = a.find((x) => x.id === id); save(a.filter((x) => x.id !== id));
      if (!o.silent) hooks.onChange('delete', opt, it, label(it));
    },
    async replaceAll(arr, o = {}) { save(arr); if (!o.silent) hooks.onChange('update', opt, null, opt.plural || key); },
    async reset() { store.remove(key); },
  };
}

export function createSingleton(key, seed, opt = {}) {
  const load = () => { let v = store.get(key); if (v == null) { v = clone(seed); store.set(key, v); } return v; };
  return {
    key, opt,
    async get() { return clone(load()); },
    async save(v, o = {}) { const ok = store.set(key, v); if (!o.silent) hooks.onChange('update', opt, v, opt.singular || key); return ok; },
    async reset() { store.remove(key); },
  };
}
