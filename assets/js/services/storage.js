/* Supabase Storage helpers: validate, optimise (resize + WebP), upload, replace, delete, signed URLs. */
import { supabase, check, SUPABASE_PUBLIC_URL } from '../core/supabase.js';

export const LIMITS = { image: 5 * 1048576, doc: 10 * 1048576 };
const IMG = ['image/jpeg', 'image/png', 'image/webp'];
const DOC = ['application/pdf'];
const MEDIA_DOCS = [...DOC, 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain'];
export const PRIVATE_BUCKET = 'hacdc-notices-private';

/* Files chosen in a form are kept in memory (blob: URL -> File) and uploaded only when the form is saved. */
const pending = new Map();
export const addPending = (file) => { const u = URL.createObjectURL(file); pending.set(u, file); return u; };
export const getPending = (u) => pending.get(u);
export const isPending = (u) => typeof u === 'string' && u.startsWith('blob:') && pending.has(u);

export function validate(file, kind = 'image') {
  if (!file) throw new Error('No file selected.');
  if (kind === 'image') {
    if (!IMG.includes(file.type)) throw new Error('Only JPG, PNG or WebP images are allowed.');
    if (file.size > LIMITS.image) throw new Error('Images must be 5 MB or smaller.');
  } else if (kind === 'pdf') {
    if (!DOC.includes(file.type)) throw new Error('Only PDF files are allowed here.');
    if (file.size > LIMITS.doc) throw new Error('PDF files must be 10 MB or smaller.');
  } else { // media library
    if (![...IMG, ...MEDIA_DOCS].includes(file.type)) throw new Error('Unsupported file type. Use JPG, PNG, WebP, PDF, Word, Excel or text files.');
    if (file.size > 15 * 1048576) throw new Error('Files must be 15 MB or smaller.');
  }
}

/** Downscale to max px and re-encode as WebP (falls back to JPEG). Keeps storage and page weight small. */
export function optimiseImage(file, max = 1600, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => {
        if (b && b.type === 'image/webp') return resolve({ blob: b, ext: 'webp', type: 'image/webp' });
        c.toBlob((j) => (j ? resolve({ blob: j, ext: 'jpg', type: 'image/jpeg' }) : reject(new Error('Could not process the image.'))), 'image/jpeg', quality);
      }, 'image/webp', quality);
    };
    img.src = url;
  });
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const safeExt = (name) => (String(name).split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';

export const publicUrl = (bucket, path) => `${SUPABASE_PUBLIC_URL}/storage/v1/object/public/${bucket}/${path}`;
/** Reverse of publicUrl(): works for our public bucket URLs only. */
export function pathFromUrl(url) {
  const m = String(url || '').match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+?)(?:\?.*)?$/);
  return m ? { bucket: m[1], path: decodeURIComponent(m[2]) } : null;
}
/** 'bucket/path/to/file' -> {bucket, path} */
export const splitRef = (ref) => { const i = String(ref || '').indexOf('/'); return i < 0 ? null : { bucket: ref.slice(0, i), path: ref.slice(i + 1) }; };

/** Upload a File. Images are optimised. Returns { bucket, path, ref, url (public buckets only), name, size, type }. */
export async function uploadFile(file, { bucket, folder = 'misc', kind = 'image', max = 1600, raw = false } = {}) {
  validate(file, kind);
  let body = file; let ext = safeExt(file.name); let type = file.type;
  if (IMG.includes(file.type) && !raw) { const o = await optimiseImage(file, max); body = o.blob; ext = o.ext; type = o.type; }
  const path = `${folder}/${new Date().getFullYear()}/${uuid()}.${ext}`;
  check(await supabase.storage.from(bucket).upload(path, body, { contentType: type, cacheControl: '31536000', upsert: false }));
  const isPrivate = bucket === PRIVATE_BUCKET;
  return { bucket, path, ref: `${bucket}/${path}`, url: isPrivate ? null : publicUrl(bucket, path), name: file.name, size: body.size ?? file.size, type };
}

/** Best-effort removal of objects given public URLs or 'bucket/path' refs. Never throws (orphans are harmless). */
export async function removeObjects(refs) {
  const groups = {};
  for (const r of [refs].flat().filter(Boolean)) {
    const loc = /^https?:\/\//.test(r) ? pathFromUrl(r) : splitRef(r);
    if (loc) (groups[loc.bucket] ||= []).push(loc.path);
  }
  for (const [bucket, paths] of Object.entries(groups)) { try { await supabase.storage.from(bucket).remove(paths); } catch { /* ignore */ } }
}
export async function signedUrl(ref, seconds = 300) {
  const loc = splitRef(ref); if (!loc) return null;
  const { data, error } = await supabase.storage.from(loc.bucket).createSignedUrl(loc.path, seconds);
  return error ? null : data.signedUrl;
}

/**
 * Called by the form engine on save: uploads any file chosen in image/file fields and swaps the blob: URL
 * for the permanent public URL. Field spec: { bucket: 'hacdc-events' | (values)=>bucket, folder, max }.
 */
export async function commitUploads(fields, values) {
  const out = { ...values };
  for (const f of fields) {
    const v = out[f.name]; if (!v) continue;
    const bucket = typeof f.bucket === 'function' ? f.bucket(out) : f.bucket || 'hacdc-media';
    if (f.type === 'image' && isPending(v)) {
      const up = await uploadFile(getPending(v), { bucket, folder: f.folder || 'images', max: f.max || 1600 });
      out[f.name] = up.url;
    } else if (f.type === 'file' && v.pending && isPending(v.pending)) {
      const up = await uploadFile(getPending(v.pending), { bucket, folder: f.folder || 'files', kind: 'pdf', raw: true });
      out[f.name] = { name: v.name, size: up.size, url: up.url, path: up.ref };
    }
  }
  return out;
}
