# prajapatijaishi.com.np

Plain static site: no build step. Upload this folder as-is to any static host
(cPanel public_html, GitHub Pages, Netlify, Cloudflare Pages).

- `index.html` – home page (about, career, apps hub, hobbies, contact)
- `css/site.css` – shared styles and colours
- `apps/<name>/index.html` – one folder per app

## Add a new app
1. Create `apps/my-app/index.html` (copy the NEPSE calculator as a starting point).
2. In `index.html`, add an entry to the `apps` array near the bottom:
   `{name:'My app',desc:'What it solves',href:'apps/my-app/index.html',icon:'chart'}`
   Remove `soon:true` from a planned app once it is live.

## Hosting (Cloudflare Pages, free)
Cloudflare Pages builds from the `main` branch of this repo (no build command,
output folder `/`), so every push goes live in about a minute.
`netlify.toml` is kept only as a fallback if the site ever moves to Netlify.

## Database (Cloudflare D1, free)
- `functions/api/*.js` are Cloudflare Pages Functions (the small backend), served at `/api/...`.
- `db/schema.sql` creates the tables. `wrangler.toml` binds the database as `env.DB`.
- Current endpoints: `POST /api/ideas` (visitors suggest app ideas), `POST /api/usage` (counts app uses).
- To add data to a new app: add a table to `db/schema.sql`, add `functions/api/<name>.js`, call it with `fetch('/api/<name>')`.
