# HACDC Admin Panel (Supabase CMS)

Static admin panel (vanilla JavaScript ES modules, no build step) connected to **Supabase** (Auth, Postgres, Storage, RLS).
It manages everything the public website shows. The website uses the **same** Supabase project.

```
Admin Panel ──► Supabase (Auth · Database · Storage) ◄── Official Website
```

## What is real
Sign-in/out, session persistence, password reset, invitations, role-based access, CRUD for notices, events, gallery (albums + images),
executive members + committees, achievements, activities, testimonials, quotes, media library, website settings, audit log,
revision history (notices/events), content export, dashboard statistics (live queries), profile + photo + password change.

## Setup
1. Do the Supabase side first: `SUPABASE-SETUP/README.md` (run 4 SQL files, create your first super admin, disable public sign-ups).
2. Put the project URL and **publishable** key into `assets/js/config.js`, **or** generate it:
   ```bash
   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_PUBLISHABLE_KEY=sb_publishable_... node scripts/build-config.mjs
   ```
   (`.env.example` lists the variables. Never use the service-role/secret key. The script refuses it.)
3. Serve the folder over HTTP(S), e.g. `python3 -m http.server 8000`, then open `http://localhost:8000`.
   In Supabase → Authentication → URL Configuration add that address (and your production URL) to *Redirect URLs*, otherwise invitation / reset links will not return here.
4. Deploy: push to GitHub with the included workflow; add repository **variables** `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.

## Roles (enforced by the database, see `SUPABASE-SETUP/migrations/002_security.sql`)
| Role | Can do |
|---|---|
| super_admin | everything, incl. users, roles, settings |
| admin | create / edit / **publish** / delete content and media, edit website settings |
| editor | create and edit **drafts**; cannot publish, archive, delete, change settings or manage users |
| viewer | read-only |
`assets/js/core/permissions.js` only hides buttons. Removing it would not grant anything, because every request is checked by RLS.

## Notes
* Images are validated (JPG/PNG/WebP ≤ 5 MB), resized (max 1600 px) and converted to WebP in the browser before upload.
* Private-notice passwords are hashed inside Postgres (bcrypt) by an RPC; the browser never sees a hash.
* Hero Manager, Menu Manager, Pages, About and Footer managers save to Supabase (`website_settings`) but the public website currently only *consumes*: social links, hero images (home page) and the maintenance message. Menu/footer/page text on the site remain in its HTML.
* "Invite user" needs the `invite-user` Edge Function (`SUPABASE-SETUP/edge-functions/`). Without it, create users in the Supabase dashboard and activate them via SQL or the Users page.
