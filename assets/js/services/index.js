/* All services used by the admin pages. Entities live in Postgres tables; configuration lives in website_settings. */
import { supabase, check } from '../core/supabase.js';
import { ROLES, ROLE_BY_ID } from '../core/permissions.js';
import { session } from '../core/session.js';
import { dbService, jsonCollection, singleton, dateToTs, tsToDate, hhmm } from './db.js';
import { pathFromUrl, removeObjects, splitRef } from './storage.js';
import * as D from './defaults.js';

const today = () => new Date().toISOString().slice(0, 10);
const S = (k) => ({ db: k, req: true });
const ref = (url) => { const p = pathFromUrl(url); return p ? `${p.bucket}/${p.path}` : null; };
const FILE_STATUS = ['draft', 'published', 'archived'];

/* ---------- Notices ---------- */
// password_hash is deliberately NOT selectable (column-level privilege), so `*` would fail: list columns explicitly.
export const NOTICE_COLS = 'id,title,slug,excerpt,content,category,featured_image,attachment_url,attachment_path,attachment_name,attachment_size,visibility,has_password,status,is_pinned,notify,published_at,expiry_date,created_by,created_at,updated_at';
export const noticesService = dbService({
  table: 'notices', select: NOTICE_COLS, searchCols: ['title', 'category', 'slug', 'excerpt'], defaultSort: [['published_at', false], ['created_at', false]], files: ['cover', 'pdf'],
  sortMap: { pubDate: 'published_at' },
  map: {
    id: 'id', title: S('title'), slug: S('slug'), category: S('category'), description: 'excerpt', content: 'content', cover: 'featured_image',
    pubDate: { db: 'published_at', to: dateToTs, from: tsToDate }, expiryDate: 'expiry_date',
    visibility: S('visibility'), status: S('status'), pinned: { db: 'is_pinned', req: true }, passwordSet: { db: 'has_password', ro: true, from: (v) => !!v },
    pdf: {
      db: 'attachment_name',
      read: (r) => (r.attachment_name ? { name: r.attachment_name, size: r.attachment_size || 0, url: r.attachment_url || '', path: r.attachment_path || '' } : null),
      write: (v) => (v ? { attachment_name: v.name, attachment_size: v.size ?? null, attachment_url: v.url || null, attachment_path: v.path || null }
        : { attachment_name: null, attachment_size: null, attachment_url: null, attachment_path: null }),
    },
  },
  // private notices: the password is hashed INSIDE the database by set_notice_password(); the browser never sees a hash
  async afterWrite(saved, data) { if (data && '__password' in data) check(await supabase.rpc('set_notice_password', { p_id: saved.id, p_password: data.__password })); },
});

/* ---------- Events ---------- */
export const eventsService = dbService({
  table: 'events', searchCols: ['title', 'location', 'category'], defaultSort: [['event_date', false], ['created_at', false]], files: ['cover'], sortMap: { date: 'event_date' },
  filterMap: { timing: (q, v) => (v === 'upcoming' ? q.gte('event_date', today()) : q.lt('event_date', today())) },
  map: { id: 'id', title: S('title'), slug: { db: 'slug', ro: true }, description: 'description', details: 'details', category: 'category', date: { db: 'event_date', req: true }, startTime: { db: 'start_time', from: hhmm }, endTime: { db: 'end_time', from: hhmm },
    location: 'location', cover: 'featured_image', registrationLink: 'registration_url', status: S('status'), featured: { db: 'is_featured', req: true } },
});

/* ---------- Gallery: albums + images ---------- */
const imageDef = {
  table: 'gallery', files: [], defaultSort: [['sort_order', true], ['created_at', true]],
  map: { id: 'id', albumId: 'album_id', src: { db: 'image_url', req: true }, caption: { db: 'title', req: true }, description: 'description', featured: { db: 'is_featured', req: true }, category: S('category'), eventDate: 'event_date', status: S('status'), sortOrder: { db: 'sort_order', req: true },
    storagePath: 'storage_path' },
};
const imagesSvc = dbService(imageDef);
const albumsSvc = dbService({
  table: 'gallery_albums', searchCols: ['title', 'event_name'], defaultSort: [['event_date', false], ['created_at', false]], sortMap: { eventDate: 'event_date' },
  map: { id: 'id', title: S('title'), eventName: 'event_name', eventDate: 'event_date', category: S('category'), description: 'description', status: S('status') },
  async afterRemove() {},
});
async function withImages(items) {
  if (!items.length) return items;
  const { data } = check(await supabase.from('gallery').select('*').in('album_id', items.map((a) => a.id)).order('sort_order').order('created_at').range(0, 4999));
  const by = {}; (data || []).forEach((r) => (by[r.album_id] ||= []).push(imagesSvc.fromRow(r)));
  return items.map((a) => ({ ...a, images: by[a.id] || [] }));
}
export const galleryService = {
  ...albumsSvc,
  async list(o) { const r = await albumsSvc.list(o); return { ...r, items: await withImages(r.items) }; },
  async all() { return withImages(await albumsSvc.all()); },
  async get(id) { const a = await albumsSvc.get(id); return a ? (await withImages([a]))[0] : null; },
  async create(d) { return { ...(await albumsSvc.create(d)), images: [] }; },
  async update(id, patch) { const a = await albumsSvc.update(id, patch); // keep image category in step with the album
    if (patch.category) check(await supabase.from('gallery').update({ category: patch.category }).eq('album_id', id)); return (await withImages([a]))[0]; },
  async remove(id) { const { data } = check(await supabase.from('gallery').select('image_url').eq('album_id', id).range(0, 4999)); await albumsSvc.remove(id); removeObjects((data || []).map((r) => r.image_url)); },
  /* images */
  async addImage(album, up, caption) {
    const { data: last } = check(await supabase.from('gallery').select('sort_order').eq('album_id', album.id).order('sort_order', { ascending: false }).limit(1));
    const row = { album_id: album.id, title: caption || '', image_url: up.url, storage_path: up.ref, category: album.category || 'events', event_date: album.eventDate || null, status: 'published', sort_order: (last?.[0]?.sort_order || 0) + 1 };
    return imagesSvc.fromRow(check(await supabase.from('gallery').insert(row).select().single()).data);
  },
  async updateImage(id, patch) { return imagesSvc.update(id, patch); },
  async replaceImage(id, up) {
    const old = check(await supabase.from('gallery').select('image_url').eq('id', id).single()).data;
    const r = imagesSvc.fromRow(check(await supabase.from('gallery').update({ image_url: up.url, storage_path: up.ref }).eq('id', id).select().single()).data);
    removeObjects(old.image_url); return r;
  },
  async removeImage(id) { const old = check(await supabase.from('gallery').select('image_url').eq('id', id).single()).data; await imagesSvc.remove(id); removeObjects(old.image_url); },
  async setCover(id) { check(await supabase.rpc('set_album_cover', { p_image: id })); },
  async reorder(ids) { check(await supabase.rpc('reorder_gallery', { p_ids: ids })); },
  async countImages() { return imagesSvc.count(); },
  async recentImages(n = 8) { return check(await supabase.from('gallery').select('id,image_url,title').order('created_at', { ascending: false }).limit(n)).data.map((r) => ({ id: r.id, src: r.image_url, caption: r.title })); },
};

/* ---------- Committees + Executive members ---------- */
export const committeesService = dbService({
  table: 'committees', searchCols: ['name'], defaultSort: [['year', false]],
  map: { id: 'id', name: S('name'), year: { db: 'year', req: true, to: Number }, status: S('status'), description: 'description' },
});
export const membersService = dbService({
  table: 'executive_members', searchCols: ['name', 'position', 'department', 'session'], defaultSort: [['year', false], ['sort_order', true]], files: ['photo'],
  sortMap: { fullName: 'name', committeeYear: 'year', displayOrder: 'sort_order' },
  filterMap: { committeeYear: (q, v) => q.eq('year', Number(v)) },
  map: { id: 'id', fullName: S('name'), designation: S('position'), committeeId: 'committee_id', committeeYear: { db: 'year', req: true, to: Number }, session: 'session', department: 'department', bio: 'bio', email: 'email',
    photo: { db: 'photo_url', read: (r) => r.photo_url || '', write: (v) => ({ photo_url: v || null, storage_path: ref(v) }) },
    facebook: 'facebook_url', instagram: 'instagram_url', linkedin: 'linkedin_url', displayOrder: { db: 'sort_order', req: true, to: Number }, status: S('status'), featured: { db: 'is_featured', req: true } },
});

/* ---------- Achievements / Activities / Testimonials / Quotes ---------- */
export const achievementsService = dbService({
  table: 'achievements', searchCols: ['title', 'category', 'description'], defaultSort: [['achievement_date', false]], files: ['image'], sortMap: { date: 'achievement_date' },
  map: { id: 'id', title: S('title'), category: 'category', description: 'description', details: 'details', date: { db: 'achievement_date', req: true }, image: 'featured_image', featured: { db: 'is_featured', req: true }, status: S('status') },
});
export const activitiesService = dbService({
  table: 'activities', searchCols: ['title', 'location', 'description'], defaultSort: [['activity_date', false]], files: ['image'], sortMap: { date: 'activity_date' },
  map: { id: 'id', title: S('title'), description: 'description', details: 'details', date: { db: 'activity_date', req: true }, location: 'location', image: 'featured_image', status: S('status') },
});
export const testimonialsService = dbService({
  table: 'testimonials', searchCols: ['name', 'content', 'designation'], files: ['image'],
  map: { id: 'id', name: S('name'), designation: 'designation', content: S('content'), image: 'image_url', approval: S('approval'), featured: { db: 'is_featured', req: true }, status: S('status') },
});
export const quotesService = dbService({
  table: 'quotes', searchCols: ['author', 'text_en', 'text_bn'], files: ['image'], sortMap: { textEn: 'text_en', textBn: 'text_bn' },
  map: { id: 'id', author: S('author'), designation: 'designation', textEn: S('text_en'), textBn: 'text_bn', image: 'image_url', featured: { db: 'is_featured', req: true }, status: S('status') },
});

/* ---------- Tournaments, teams, matches ---------- */
const NUM = (v) => (v === '' || v == null ? null : Number(v));
const localDT = (t) => { if (!t) return ''; const d = new Date(t); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
export const tournamentsService = dbService({
  table: 'tournaments', searchCols: ['name', 'category', 'slug'], defaultSort: [['start_date', false], ['created_at', false]], files: ['cover'], sortMap: { startDate: 'start_date' },
  map: { id: 'id', name: S('name'), slug: S('slug'), description: 'description', category: S('category'), startDate: 'start_date', endDate: 'end_date', stage: S('stage'), status: S('status'),
    pointsWin: { db: 'points_win', req: true, to: Number }, pointsDraw: { db: 'points_draw', req: true, to: Number }, pointsLoss: { db: 'points_loss', req: true, to: Number },
    byeAsWin: { db: 'bye_counts_as_win', req: true }, rankBy: S('rank_by'), cover: 'cover_url', championId: 'champion_team_id', runnerUpId: 'runner_up_team_id' },
});
export const teamsService = dbService({
  table: 'tournament_teams', searchCols: ['name', 'group_name'], defaultSort: [['group_name', true], ['sort_order', true], ['name', true]], files: ['logo'],
  map: { id: 'id', tournamentId: S('tournament_id'), name: S('name'), logo: 'logo_url', group: 'group_name', order: { db: 'sort_order', req: true, to: Number }, semi: { db: 'is_semifinalist', req: true }, finalist: { db: 'is_finalist', req: true } },
});
export const matchesService = dbService({
  table: 'tournament_matches', defaultSort: [['round_no', true], ['scheduled_at', true], ['match_no', true]],
  map: { id: 'id', tournamentId: S('tournament_id'), roundName: S('round_name'), roundNo: { db: 'round_no', req: true, to: Number }, type: S('match_type'), matchNo: { db: 'match_no', to: NUM },
    teamA: S('team_a_id'), teamB: 'team_b_id', scheduledAt: { db: 'scheduled_at', to: (v) => (v ? new Date(v).toISOString() : null), from: localDT }, venue: 'venue',
    marksA: { db: 'team_a_marks', to: NUM, from: (v) => (v == null ? '' : v) }, marksB: { db: 'team_b_marks', to: NUM, from: (v) => (v == null ? '' : v) },
    status: { db: 'status', ro: true }, result: { db: 'result', ro: true }, winnerId: { db: 'winner_id', ro: true }, isBye: { db: 'is_bye', ro: true } },
});
/** Raw rows (database column names) of one tournament, used by the calculation module. */
export async function loadTournament(id) {
  const [t, teams, matches] = await Promise.all([
    check(await supabase.from('tournaments').select('*').eq('id', id).maybeSingle()).data,
    check(await supabase.from('tournament_teams').select('*').eq('tournament_id', id).order('group_name', { nullsFirst: true }).order('sort_order').order('name').range(0, 999)).data,
    check(await supabase.from('tournament_matches').select('*').eq('tournament_id', id).order('round_no').order('scheduled_at').range(0, 2999)).data,
  ]);
  return { t, teams: teams || [], matches: matches || [] };
}

/* ---------- Media library ---------- */
const isImg = (m) => /^image\//.test(m || '');
export const mediaService = dbService({
  table: 'media_files', searchCols: ['name', 'alt_text'], defaultSort: [['created_at', false]], sortMap: { uploadedAt: 'created_at' },
  filterMap: { type: (q, v) => (v === 'image' ? q.like('mime_type', 'image/%') : q.not('mime_type', 'like', 'image/%')) },
  map: { id: 'id', name: S('name'), bucket: { db: 'bucket', req: true }, path: { db: 'storage_path', req: true }, src: { db: 'url', req: true },
    type: { db: 'mime_type', ro: true, read: (r) => (isImg(r.mime_type) ? 'image' : 'document') }, ext: { db: 'name', ro: true, read: (r) => String(r.name).split('.').pop().toLowerCase() },
    mime: { db: 'mime_type' }, size: { db: 'size_bytes', req: true }, alt: 'alt_text', uploadedAt: { db: 'created_at', ro: true } },
  async afterRemove(old) { if (old) removeObjects(`${old.bucket}/${old.storage_path}`); },
});

/* ---------- Users (profiles) + static roles ---------- */
export const usersService = (() => {
  const base = dbService({
    table: 'profiles', searchCols: ['full_name', 'email', 'department'], defaultSort: [['full_name', true]], files: [], sortMap: { name: 'full_name', lastActive: 'last_seen_at' },
    map: { id: 'id', name: { db: 'full_name', req: true }, email: { db: 'email', ro: true }, roleId: { db: 'role', req: true }, department: 'department', avatar: 'avatar_url', status: { db: 'is_active', req: true, to: (v) => v === 'active', from: (b) => (b ? 'active' : 'disabled') }, lastActive: { db: 'last_seen_at', ro: true, from: (v) => v || '' } },
  });
  return {
    ...base,
    /** Creating a user = sending an invitation through the invite-user Edge Function (the service key never reaches the browser). */
    async create(d) {
      const { data, error } = await supabase.functions.invoke('invite-user', { body: { email: d.email, full_name: d.name, role: d.roleId, department: d.department || null, redirectTo: location.origin + location.pathname } });
      if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch { /* ignore */ } throw new Error(m); }
      if (data?.error) throw new Error(data.error);
      return { id: data.id, ...d };
    },
    async remove() { throw new Error('Accounts are disabled rather than deleted. Use “Disable account”.'); },
  };
})();
export const rolesService = { async all() { return ROLES.map((r) => ({ ...r })); }, async get(id) { return ROLE_BY_ID[id] || null; } };

/* ---------- Audit log + revisions (written by database triggers) ---------- */
export const activityService = dbService({
  table: 'admin_logs', searchCols: ['user_name', 'description', 'module'], defaultSort: [['id', false]], sortMap: { at: 'created_at', user: 'user_name' },
  map: { id: 'id', user: { db: 'user_name', ro: true }, action: { db: 'action', ro: true }, module: { db: 'module', ro: true }, description: { db: 'description', ro: true }, at: { db: 'created_at', ro: true } },
});
export const revisionsService = dbService({
  table: 'revisions', searchCols: ['title', 'entity_type', 'edited_by'], defaultSort: [['id', false]], sortMap: { at: 'created_at', version: 'version' },
  map: { id: 'id', type: { db: 'entity_type', ro: true }, entityId: { db: 'entity_id', ro: true }, title: { db: 'title', ro: true }, version: { db: 'version', ro: true }, by: { db: 'edited_by', ro: true }, at: { db: 'created_at', ro: true }, snapshot: { db: 'snapshot', ro: true } },
});
const SNAP_SKIP = ['id', 'created_at', 'updated_at', 'created_by', 'slug', 'has_password', 'password_hash'];
/** Restore a notice/event from a revision snapshot (a new revision of the current state is recorded automatically). */
export async function restoreRevision(rev) {
  const table = rev.type === 'notices' ? 'notices' : 'events';
  const row = Object.fromEntries(Object.entries(rev.snapshot).filter(([k]) => !SNAP_SKIP.includes(k) || (k === 'slug' && table === 'notices')));
  check(await supabase.from(table).update(row).eq('id', rev.entityId).select('id').single());
}

/* ---------- Configuration (website_settings) ---------- */
export const pagesService = jsonCollection('pages', { prefix: 'pg', seed: D.PAGES, keys: ['title', 'slug'] });
export const heroService = jsonCollection('hero_slides', { prefix: 'hs', keys: ['heading'] });
export const menuService = jsonCollection('menu_items', { prefix: 'm', seed: D.MENUS, keys: ['label'] });
export const settingsService = singleton('settings', D.SETTINGS);
export const socialService = singleton('social', D.SOCIAL);
export const seoService = singleton('seo', D.SEO);
export const footerService = singleton('footer', D.FOOTER);
export const aboutService = singleton('about', D.ABOUT);
export const brandingService = singleton('branding', D.BRANDING);
export async function getGalleryCategories() {
  const { data } = check(await supabase.from('website_settings').select('setting_value').eq('setting_key', 'gallery_categories').maybeSingle());
  return Array.isArray(data?.setting_value) && data.setting_value.length ? data.setting_value : D.GALLERY_CATEGORIES;
}
export async function saveGalleryCategories(list) {
  check(await supabase.from('website_settings').upsert({ setting_key: 'gallery_categories', setting_value: list, is_public: true, updated_by: session.user?.id }, { onConflict: 'setting_key' }));
}

/* ---------- Everything the Backup page exports ---------- */
export const EXPORT_TABLES = ['tournaments', 'tournament_teams', 'tournament_matches', 'notices', 'events', 'gallery_albums', 'gallery', 'committees', 'executive_members', 'achievements', 'activities', 'testimonials', 'quotes', 'website_settings', 'media_files'];
export async function exportAll() {
  const out = {};
  for (const t of EXPORT_TABLES) out[t] = check(await supabase.from(t).select(t === 'notices' ? NOTICE_COLS : '*').range(0, 9999)).data;
  return out;
}
export { splitRef };
