# HACDC Admin Panel (frontend-first)

Administration dashboard for the **Hatem Ali College Debate Club** website (hacdc.club). Target URL: **admin.hacdc.club** on GitHub Pages.

> **Status:** complete frontend prototype. There is **no backend, database, real authentication or API**. All data is structured mock data kept in your browser (`localStorage`). See `docs/SIMULATED-FEATURES.md`.

## Run locally
No build step and no dependencies. ES modules need an HTTP server (opening `index.html` with `file://` will not work):

```bash
python3 -m http.server 8000     # or: npx serve .
# open http://localhost:8000
```

## Deploy to GitHub Pages
1. Push this folder to a repository (branch `main`).
2. Settings → Pages → Source: **GitHub Actions** (workflow included in `.github/workflows/pages.yml`).
3. Custom domain: `CNAME` already contains `admin.hacdc.club`; add a DNS `CNAME` record pointing `admin` to `<user>.github.io`.
The app uses relative paths and hash routing (`#/notices`), so it works at the domain root or under a repository sub-path.

## Modules (23 routes)
Dashboard · Notices · Gallery · Executive Members · Committees · Testimonials · Quotes · Events (list + calendar) · Achievements · Pages · Hero Manager · About Manager · Menu Manager · Footer Manager · Media Library · Social Media · SEO Settings · Settings (general, language, appearance, maintenance) · User Management · Roles & Permissions · Activity Logs · Revision History · Backup & Restore.

## Structure
```
index.html                  app shell (hash router)
assets/css/admin.css        design tokens + components (HACDC palette)
assets/js/main.js           shell, sidebar, topbar, router
assets/js/core/             util, store (localStorage), icons, modules (nav/permissions), session
assets/js/components/       ui (modal, toast, tabs, sortable…), form engine, table, crud, charts
assets/js/services/         factory.js (adapter) + index.js (noticesService, galleryService, …)
assets/js/data/             mock data, one file per domain
assets/js/pages/            one module per route
docs/                       backend integration + simulated-feature list
```

## How it is built
- **Service layer:** pages only call async services (`list/get/create/update/remove`). `services/factory.js` is the *local adapter*. Replace its internals with Supabase calls later; UI code stays unchanged.
- **Config-driven CRUD:** `components/crud.js` builds list, search, filters, sorting, pagination, create/edit modal, delete confirmation and publish toggles from a small config.
- **Simulated permissions:** the profile menu lets you preview the interface as any mock user; buttons and menu items follow the role matrix. This is **not security**.
- **No dependencies**, no CDN scripts (only Google Fonts, with system fallbacks).

## Deviation from the supplied template
The uploaded *Sedap* template (Vite 8 + Tailwind 4 + Hummingbird + Handlebars) could not be installed or built in the authoring environment (no network), and its single dashboard page is restaurant-specific. This project therefore uses plain HTML/CSS/JS with the same design-token approach, so it deploys to GitHub Pages with no build. If you prefer to keep the Vite toolchain, the `assets/js` modules can be dropped into a Vite project unchanged.

## Testing performed
Automated headless-Chromium checks (desktop 1366px and mobile 390px): all 23 routes load without console errors; no horizontal page overflow on mobile; create/validate/search/filter/paginate/edit/delete on Notices; activity log and revision recording; calendar view; gallery feature/delete image; permission switching (Viewer sees no create/edit buttons); media upload and reload persistence; drag reorder (hero); menu dropdown preview; role creation; maintenance toggle; backup download; live SEO preview; rich-text save. **Not tested:** real Android devices, Safari/Firefox, screen readers, touch-drag on real hardware.
