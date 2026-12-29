# prajapatijaishi.com.np

Plain static site: no build step. Upload this folder as-is to any static host
(cPanel public_html, GitHub Pages, Netlify, Cloudflare Pages).

- `index.html` – home page (about, PrazInvest, Break time)
- `css/site.css` – shared styles and colours
- `apps/<name>/index.html` – one folder per app

## Add a new app
1. Create `apps/my-app/index.html` (copy the NEPSE calculator as a starting point).
2. Add it to `js/apps-menu.js` (the side menu on app pages), to `js/site-guide.js` (what PrazBot knows), and to the part of the
   website it belongs to: PrazInvest's Tools page, Break time's Playtime side bar, which reads the same file, or Tech Hub's Everyday tools. There is no Apps page.

## Hosting (GitHub Pages, free)
GitHub Pages serves the `main` branch from the repo root; `CNAME` holds the
custom domain. DNS is on Cloudflare (DNS only): four A records
185.199.108-111.153 for `@` and a CNAME `www` -> prajapati-jaishi.github.io.
Every push goes live in about a minute.

## Apps
- `apps/nepse-calculator` – NEPSE buy/sell fees, tax and break-even
- `apps/live-scores` – live cricket and football scores (ESPN public feed)
- `apps/gully-cricket` – original batting timing game
- `apps/marriage` – Marriage (म्यारिज) card game, online for 2 to 5 players or against the computer; its real-time server is
  `workers/marriage`. How it works: `docs/marriage.md`
- `apps/ludo`, `apps/chess` – on one device or online with friends; the online server is `workers/games`
- Player profile and play credits, shared by Marriage, Ludo and Chess: `docs/credits.md`
- `apps/loan-emi` – loan EMI planner with prepayment savings
- `apps/nepali-date` – BS ↔ AD converter; uses nepali-date-converter (MIT, bundled with its licence)
- `apps/movie-maker` – topic to story, pictures and a movie, using the PrazBot Worker. Video clips are made by the visitor in
  their own Google Flow account and added back; Google has no way for a website to use a visitor's Flow credits
- `apps/prazbot` – PrazBot AI chat (see below)
- `apps/ipo-calculator`, `apps/broker-commission`, `apps/capital-gains`, `apps/sip-calculator` –
  share-market tools; fee and tax rates live in `apps/shared/nepse-fees.js` (update there, and in
  `apps/nepse-calculator`, when rates change)

## PrazInvest
The home page section (`#prazinvest`) only links to the pages; each feature lives in one place.
- `apps/prazinvest`: dashboard, holdings, market, charts, dividends, tools, import and cloud portfolios
  (pages by `#hash`). `apps/global-portfolio`, `apps/global-markets` and `apps/ipo-checker` are the rest.
  `apps/portfolio` and `apps/prazinvest-beta` only forward old links.
- Design: every page uses `css/prazinvest.css`, `js/prazinvest-theme.js` (light/dark) and the same menu.
  The menu is plain HTML in each page, and a test checks that the copies match.
- Saved data: NEPSE holdings are one list on the device, read and written through
  `apps/prazinvest/holdings.mjs`, which also moves over the older separate Mero Share list.
- Market data and history: the open [yonepse](https://github.com/Shubhamnpk/yonepse) feed (MIT),
  read straight from raw.githubusercontent.com; it refreshes from NEPSE every few minutes.
- Share issues and SEBON pipeline: the PrazBot Worker's `/nepse/issues` (`workers/prazbot/src/nepse.js`),
  which reads ShareSansar and sebon.gov.np and caches for 30 minutes.

## Oracle guides
`oracle/<slug>/index.html`, styled by `css/article.css`. Add a new guide's link to `oracle/index.html`
and `sitemap.xml`.

## TechTalk articles
Short articles in Tech Hub, at `/techhub/techtalk/`: a Facebook-style feed and one shareable page per article, with share
cards, article structured data, an RSS feed (`feed.xml`) and sitemap lines. Each article is a file in `content/techtalk/`;
`node scripts/techtalk.mjs` builds the pages. How to write and publish one: `content/techtalk/README.md`.

## Ads, SEO and legal pages
- `js/ads.js`: AdSense switch, off until you paste your `ca-pub-...` ID. Pages have hidden
  `<aside class="ad-slot" data-ad="tool|article">` spots that fill once it is on. Also add an
  `ads.txt` at the root with the line Google gives you.
- `privacy/`, `disclosure/`: privacy policy and ads/affiliate disclosure.
- `robots.txt`, `sitemap.xml`: submit the sitemap in Google Search Console.

## PrazBot (AI chat)
The page `apps/prazbot/` talks to a small Cloudflare Worker in `workers/prazbot/`
that holds every key, so nothing secret is in this public repo. No database.

- 12 models on Cloudflare Workers AI need no key (free daily allowance). Cloudflare
  retired several models on 2026-11-20; test new ones before adding them.
- Optional extra models, each with its own free quota, appear when you add a
  repo secret: `GROQ_API_KEY` (3 models), `GEMINI_API_KEY` (2), `OPENROUTER_API_KEY` (1).
- Chat mode falls back to the next model (and provider) when one is busy or out
  of quota, sending the whole conversation so context is kept.
- Compare asks many models; Merge combines them and marks the best answer.
- Images: FLUX.1 schnell and SDXL Lightning. Voice: Deepgram Aura 2 read-aloud,
  browser speech recognition for the mic.
- Rate limits: 30 model calls a minute per visitor, 200 site-wide (Workers rate limiting).

Live at https://prazbot.prajapatijaishi.workers.dev (the Worker also serves the page itself there; first deployed via the Cloudflare
connector). For deploys from GitHub: add repo secrets `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers")
and `CLOUDFLARE_ACCOUNT_ID`, then run the "Deploy PrazBot API" action. It deploys the
Worker and writes its URL into `apps/prazbot/config.js`. Tests: `cd workers/prazbot && npm test`.
