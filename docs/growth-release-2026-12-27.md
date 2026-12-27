# Growth transformation: baseline and release plan

Audit date: 2026-12-27. This is an engineering assessment, not a financial forecast or a certification of compliance.

## Observed baseline
- Browser: homepage initially presents a personal animated portrait and collapsed Menu. Primary sections are not directly visible.
- PrazInvest: Overview shows sample holdings, chart ranges, sector allocation, movers, unrealized and estimated sale values, market timestamp and source. Market/holdings/charts/dividends/calculators/import/cloud and IPO/global routes already exist. The sample banner says live prices even when the feed is delayed.
- Break Time: hash route shows cricket/football scores and approved-channel interface; browser observed scores eventually load, videos were loading at observation. Existing two cricket engines and board games are separate routes. Do not change checkpoint or account storage.
- TechHub: base route shows trending Hacker News with topic filters; static Oracle courses, SQL, interview and technology guide pages are present but the landing view hides guide rows by default.
- Repo: static HTML/CSS/JS, no build requirement. README identifies GitHub Pages root/main and Cloudflare DNS, with Cloudflare Workers for APIs. Actual hosting settings need owner-console confirmation, not a migration.
- Website repo contains central API migrations, session/replay/ownership/guest-import/cricket/SEO/visit tests, admin aggregate-traffic page, privacy and disclosure. The separate private backend has isolated staging workflow, market and ledger modules, IPO vault and production baseline; do not deploy or migrate those in this release. Separate IPO Desk is manual guest-mode batch tracking (localStorage, manual official result lookup); do not enable automated credential collection or bypass verification.
- Search metadata, sitemap, robots, social cards and consent-based Google Analytics already present. Home hash routes are not individual SEO landing URLs. Existing ad account meta and ads.txt do not establish active serving or approval; the shared ads.js client is blank. Do not activate ads or embed new ad code.
- No verified first-party search volume, GA4, Search Console, publisher revenue, D1 live schema, backup, or field Core Web Vitals available in this audit. Prior repository performance note dated Dec 20 lists mobile LCP 3.0s; not a new measurement.

## Research and positioning
- ShareSansar SS Pro demonstrates portfolio, cost-basis and multi-indicator screening: https://www.sharesansar.com/sspro . Compete on useful free Nepal tools, freshness and educational explanations, not copied content or unsupported data claims.
- ESPNcricinfo demonstrates scores, stats, news and saved teams: https://espnpressroom.com/press-release/espncricinfo-raises-game-relaunched-website-app/ . Keep scores accessible, add original quizzes later; do not republish broadcasts.
- AskTOM demonstrates expert Oracle Q&A: https://asktom.oracle.com/ords/f?p=100:23::ABOUT:::: . Differentiate with practical incident diagnosis, worked examples and safe read-only checks.
- Google Search guidance: https://developers.google.com/search/docs/fundamentals/creating-helpful-content and https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics . Prioritize useful authored evergreen content and crawlable direct links.
- Publisher safeguards: https://support.google.com/adsense/answer/1346295 and https://support.google.com/adsense/answer/13554116 . Ads must not resemble controls; confirm approved consent configuration for relevant jurisdictions before serving. Avoid ad actions during testing.

## Release sequence and acceptance gates
| Phase | Priority | Work and gate |
|---|---|---|
| 1 Audit | P0 | Inventory, live paths, evidence and gaps; console and complete feature audit outstanding |
| 2 Design | P0 | Static discovery home, existing portrait tour retained; responsive smoke checks |
| 3 PrazInvest | P0 | Clarify delay/sample status; validate data provenance and stale handling before further market features |
| 4 Break Time | P0 | Surface four existing games; test both engines separately, then original daily challenges |
| 5 TechHub | P0 | Feature existing guides; draft original guides from verified technical sources |
| 6 Content | P1 | Source registry, deduplication, drafts and owner approval; no automated public financial publishing |
| 7 SEO | P0 | Home metadata and direct links; sitemap test; separate static article/tool routes and Search Console measurement |
| 8 Monetization | P1 | Contact partnership section and disclosure; validate AdSense, privacy, consent; no paid subscriptions or ad activation |
| 9 Retention | P1 | Quick access, existing watchlists and saved videos; later optional local saved reading and daily quiz |
| 10 Analytics | P1 | Existing aggregate-only owner dashboard; verify real data; add metrics only with authorization and no PII |
| 11 Performance/security | P0 | Defer tour-only CDN requests; existing test suite; verify live Worker flags, backups and access before changes |
| 12 Testing/deploy | P0 | PR, existing tests, browser layouts, production smoke tests, rollback by revert; no database migrations |

## 90-day editorial experiments (not measured search volumes)
Days 1–15: update home and existing evergreen pages, verify data rights and legal/consent gates. Candidates: Nepal IPO result, SIP calculator Nepal, NEPSE brokerage estimate, Oracle daily health check.
Days 16–30: write two original practical guides weekly, e.g. ORA-01653 triage, blocking sessions, RMAN restore validation, portfolio CSV import. Add author, reviewed date, references, related tools.
Days 31–45: financial education on WACC method, trade cost assumptions and diversification; owner review of financial claims; use official sources and dates. Measure long-tail queries in Search Console.
Days 46–60: test original cricket/SQL quizzes and scores discovery; provide release notes and no intrusive gameplay ads.
Days 61–75: implement editorial draft workflow and source expiry; validate consent, guest access, analytics and scheduled jobs in staging.
Days 76–90: compare actual impressions, repeat visits, engagement, error rates and publisher metrics against baseline. Only consider approved affiliates or sponsors with clear disclosure and written agreements. Keep free tools free.

No guaranteed earnings, traffic projections, fabricated market numbers, or claimed search volume. Record observed measurements before assigning numerical after-scores. Rollback this static release by reverting the PR; no API/data/registration or ad-serving changes.

## Second release: growth and retention features
- Added equal-sized market tiles from the last available traded quote session; missing change/turnover is excluded, and delay is disclosed. Added a hypothetical compound growth calculator (monthly contributions, not a return forecast).
- Added a three-question daily challenge with 24 original questions and Nepal-date rotation; results stay on the visitor's device.
- Added a manually saved local reading list and two original Oracle SQL guides with official references, canonical metadata and sitemap links.
- Added owner-only device-based engagement indicators, aggregate CSV export and a local editorial review queue. Drafts are not published and no new tracking or network storage is used.
- No gameplay, guest import, account permissions, database, payments, ads, infrastructure or unrelated repository changes. Roll back via a revert.
- Before/after observable evidence: homepage direct product cards 0 → 3; featured TechHub guide links 0 → 6; direct Break Time game links 0 → 4; original daily challenge 0 → 24 question bank; new calculator 0 → 1; local reading list 0 → 1; two original technical articles added. These are feature counts, not externally measured performance or revenue scores.
- Outstanding external gates: verify Search Console indexing/queries, actual traffic and revenue, ad publisher/consent approvals, market data licensing, private login and cloud-save smoke tests, infrastructure and backup ownership verification. Never activate ads or paid services without authorization. The 90-day experiment is not yet elapsed.
