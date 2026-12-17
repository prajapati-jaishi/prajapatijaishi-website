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

## Hosting (GitHub Pages, free)
GitHub Pages serves the `main` branch from the repo root; `CNAME` holds the
custom domain. DNS is on Cloudflare (DNS only): four A records
185.199.108-111.153 for `@` and a CNAME `www` -> prajapati-jaishi.github.io.
Every push goes live in about a minute.

## Apps
- `apps/nepse-calculator` – NEPSE buy/sell fees, tax and break-even
- `apps/live-scores` – live cricket and football scores (ESPN public feed)
- `apps/gully-cricket` – original batting timing game
- `apps/loan-emi` – loan EMI planner with prepayment savings
- `apps/nepali-date` – BS ↔ AD converter; uses nepali-date-converter (MIT, bundled with its licence)
