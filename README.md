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
