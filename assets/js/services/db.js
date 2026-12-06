/*
 * Database adapter. Pages talk to "services" with a small async API:
 *   list({search, searchKeys, filters, sort, page, pageSize}) · all() · get(id) · create(data) · update(id, patch) · remove(id)
 * dbService() maps the admin's UI field names to Supabase columns; jsonCollection()/singleton() keep configuration
 * (menus, hero slides, footer, SEO …) as JSON rows in `website_settings`.
 * Every request runs as the signed-in user, so Row Level Security decides what is allowed.
 */
import { supabase, check } from '../core/supabase.js';
import { session } from '../core/session.js';
import { uid, clone, isoDay } from '../core/util.js';
import { removeObjects } from './storage.js';

const empty = (v) => v === '' || v == null;
const fileRefs = (v) => (v && typeof v === 'object' ? [v.url, v.path].filter(Boolean) : v ? [v] : []);
const cleanQ = (s) => String(s).replace(/[,()*%\\"]/g, ' ').trim();
const NONE = (v) => v === '' || v == null || v === 'all';

/* ---------- table-backed entity ---------- */
export function dbService(def) {
  const { table, map, searchCols = [], sortMap = {}, filterMap = {}, files = [], defaultSort = [['created_at', false]], select = '*' } = def;
  const entries = Object.entries(map).map(([ui, d]) => [ui, typeof d === 'string' ? { db: d } : d]);
  const byUi = Object.fromEntries(entries);
  const dbOf = (ui) => byUi[ui]?.db || sortMap[ui] || ui;

  const fromRow = (row) => {
    if (!row) return null;
    const o = {};
    for (const [ui, e] of entries) o[ui] = e.read ? e.read(row) : e.from ? e.from(row[e.db], row) : row[e.db] ?? '';
    return o;
  };
  const toRow = (patch) => {
    const r = {};
    for (const [ui, v] of Object.entries(patch || {})) {
      const e = byUi[ui]; if (!e || e.ro) continue;
      if (e.write) { Object.assign(r, e.write(v, patch)); continue; }
      r[e.db] = e.to ? e.to(v, patch) : empty(v) && !e.req ? null : v;
    }
    return r;
  };

  function applyList(q, { search, searchKeys, filters = {}, sort }) {
    for (const [k, v] of Object.entries(filters)) {
      if (NONE(v)) continue;
      q = filterMap[k] ? filterMap[k](q, v) : q.eq(dbOf(k), byUi[k]?.to ? byUi[k].to(v) : v);
    }
    const s = cleanQ(search || '');
    if (s) { const cols = (searchKeys?.length ? searchKeys : searchCols).map(dbOf).filter((c, i, a) => searchCols.includes(c) && a.indexOf(c) === i); if (cols.length) q = q.or(cols.map((c) => `${c}.ilike.*${s}*`).join(',')); }
    const order = sort?.key ? [[dbOf(sort.key), sort.dir !== 'desc'], ...defaultSort] : defaultSort;
    for (const [c, asc] of order) q = q.order(c, { ascending: asc, nullsFirst: false });
    return q;
  }

  const svc = {
    key: table, def, fromRow, toRow, dbOf,
    async list({ search = '', searchKeys, filters = {}, sort, page = 1, pageSize = 0 } = {}) {
      let q = supabase.from(table).select(select, { count: 'exact' });
      q = applyList(q, { search, searchKeys, filters, sort });
      const size = pageSize || 1000; const from = pageSize ? (page - 1) * pageSize : 0;
      const { data, count } = check(await q.range(from, from + size - 1));
      return { items: (data || []).map(fromRow), total: count ?? (data || []).length, page, pageSize };
    },
    async all(opts = {}) { return (await svc.list({ sort: opts.sort })).items; },
    async get(id) { return fromRow(check(await supabase.from(table).select(select).eq('id', id).maybeSingle()).data); },
    async count(apply) { let q = supabase.from(table).select('id', { count: 'exact', head: true }); if (apply) q = apply(q); return check(await q).count || 0; },
    async create(data) {
      const saved = check(await supabase.from(table).insert(toRow(data)).select(select).single()).data;
      if (def.afterWrite) await def.afterWrite(saved, data);
      return fromRow(def.afterWrite ? (await supabase.from(table).select(select).eq('id', saved.id).single()).data : saved);
    },
    async update(id, patch) {
      const old = files.length ? check(await supabase.from(table).select(select).eq('id', id).maybeSingle()).data : null;
      const row = toRow(patch);
      let saved;
      if (Object.keys(row).length) saved = check(await supabase.from(table).update(row).eq('id', id).select(select).single()).data;
      else saved = check(await supabase.from(table).select(select).eq('id', id).single()).data;
      if (def.afterWrite) await def.afterWrite(saved, patch);
      if (old) { // delete files that were replaced or removed
        const before = files.flatMap((k) => fileRefs(fromRow(old)[k])); const after = files.flatMap((k) => fileRefs(fromRow(saved)[k]));
        const gone = before.filter((x) => !after.includes(x)); if (gone.length) removeObjects(gone);
      }
      return fromRow(def.afterWrite ? (await supabase.from(table).select(select).eq('id', id).single()).data : saved);
    },
    async remove(id) {
      const old = files.length ? check(await supabase.from(table).select(select).eq('id', id).maybeSingle()).data : null;
      const { data } = check(await supabase.from(table).delete().eq('id', id).select('id'));
      if (!data?.length) throw new Error('Nothing was deleted: the record does not exist or you do not have permission.');
      if (old) removeObjects(files.flatMap((k) => fileRefs(fromRow(old)[k])));
      if (def.afterRemove) await def.afterRemove(old);
    },
  };
  return svc;
}

/* ---------- JSON rows in website_settings ---------- */
async function readSetting(key) {
  const { data } = check(await supabase.from('website_settings').select('setting_value').eq('setting_key', key).maybeSingle());
  return data ? data.setting_value : undefined;
}
async function writeSetting(key, value) {
  check(await supabase.from('website_settings').upsert({ setting_key: key, setting_value: value, is_public: true, updated_by: session.user?.id }, { onConflict: 'setting_key' }));
}
const cmp = (a, b) => (a == null ? -1 : b == null ? 1 : typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true }));

export function jsonCollection(key, { prefix = 'id', seed = [], keys = ['title'] } = {}) {
  let cache = null;
  const load = async () => {
    if (cache) return cache;
    let v = await readSetting(key);
    if (!Array.isArray(v) || (!v.length && seed.length)) { v = clone(seed); if (seed.length && session.role && ['super_admin', 'admin'].includes(session.role.id)) await writeSetting(key, v); }
    return (cache = v);
  };
  const save = async (arr) => { await writeSetting(key, arr); cache = arr; };
  return {
    key,
    async list({ search = '', searchKeys = keys, filters = {}, sort, page = 1, pageSize = 0 } = {}) {
      let a = (await load()).slice();
      if (search) { const s = search.toLowerCase(); a = a.filter((i) => searchKeys.some((k) => String(i[k] ?? '').toLowerCase().includes(s))); }
      for (const [k, v] of Object.entries(filters)) if (!NONE(v)) a = a.filter((i) => String(i[k]) === String(v));
      if (sort?.key) a.sort((x, y) => cmp(x[sort.key], y[sort.key]) * (sort.dir === 'desc' ? -1 : 1));
      const total = a.length; if (pageSize) a = a.slice((page - 1) * pageSize, page * pageSize);
      return { items: a, total, page, pageSize };
    },
    async all() { return (await load()).slice(); },
    async get(id) { return (await load()).find((i) => i.id === id) || null; },
    async create(data, { append = false } = {}) { const it = { ...data, id: data.id || uid(prefix) }; const a = (await load()).slice(); append ? a.push(it) : a.unshift(it); await save(a); return it; },
    async update(id, patch) { const a = (await load()).slice(); const i = a.findIndex((x) => x.id === id); if (i < 0) throw new Error('Not found'); a[i] = { ...a[i], ...patch, id }; await save(a); return a[i]; },
    async remove(id) { await save((await load()).filter((x) => x.id !== id)); },
    async replaceAll(arr) { await save(arr); },
  };
}

export function singleton(key, defaults) {
  return {
    key,
    async get() { const v = await readSetting(key); return { ...clone(defaults), ...(v && typeof v === 'object' ? v : {}) }; },
    async save(v) { await writeSetting(key, v); return true; },
  };
}

/* ---------- date helpers used by entity maps ---------- */
export const dateToTs = (d) => (d ? new Date(`${d}T00:00:00`).toISOString() : new Date().toISOString());
export const tsToDate = (t) => (t ? isoDay(new Date(t)) : '');
export const hhmm = (t) => (t ? String(t).slice(0, 5) : '');
