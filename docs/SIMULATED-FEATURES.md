# Simulated vs. genuinely functional

| Area | Frontend behaviour today | Needs backend later |
|---|---|---|
| CRUD for all modules | Works, persisted in browser localStorage | Postgres tables + Supabase REST |
| Uploads (images) | Downscaled to a small data-URL kept in localStorage | Supabase Storage |
| Uploads (PDF/documents) | Only name/size stored; PDF preview works only in the same session | Supabase Storage |
| Private notice password | UI only. The password is **not stored**; a browser check is never real security | Server-side auth / RLS |
| Authentication / sign-in | None. "Sign out" is a demo toast | Supabase Auth |
| Roles & permissions | Hide/show UI from mock role matrix | RLS policies + RBAC |
| Activity log | Real entries written on every change, stored locally | Server-side audit table |
| Revision history | Real snapshots + working restore, stored locally | Versioned rows |
| Backup / restore | Real JSON export/import of local demo data; history rows are samples | Scheduled DB backups |
| Maintenance mode, sitemap generation, scheduled backups | Preference stored only | Server job / edge function |
| Dashboard charts | "Content by type" is from current data; monthly chart is demo data | Real analytics |
| Publishing to hacdc.club | Not connected | API + build/cache invalidation |
