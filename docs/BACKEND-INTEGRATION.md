# Backend integration guide (Supabase, later phase)

1. **Adapter swap.** Every service in `assets/js/services/index.js` is created with `createService(key, seed, opts)`. Re-implement `list/get/create/update/remove/replaceAll` in `factory.js` (or a new `supabaseAdapter.js`) using supabase-js: `list` → `.select('*', {count:'exact'}).ilike().eq().order().range()`; `create` → `.insert().select().single()`; `update` → `.update().eq('id')`; `remove` → `.delete().eq('id')`. Singletons (`settings`, `seo`, `footer`, `about`, `social`) map to single-row tables.
2. **Tables.** notices, gallery_albums, gallery_images, committees, members, testimonials, quotes, events, achievements, pages, hero_slides, menu_items, users (profiles), roles, role_permissions, activity_logs, revisions, media_files, site_settings. Field names in `assets/js/data/*.js` are the proposed columns.
3. **Auth + RBAC.** Replace `core/session.js` with Supabase Auth; load the profile and role after sign-in. Keep `can(module, action)` for UI, and enforce the same matrix with **Row Level Security**.
4. **Storage.** Replace `readImage()` data-URLs with uploads to Supabase Storage buckets; store the public URL in the record. Private notices need signed URLs, never a client-side password check.
5. **Audit & revisions.** Move `hooks.onChange` / `hooks.onRevision` into database triggers or edge functions.
6. **Secrets.** Only the public anon key belongs in the frontend; never commit service keys.
