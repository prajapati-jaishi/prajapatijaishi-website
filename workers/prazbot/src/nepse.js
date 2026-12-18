// ShareHub data for the site: share issues (IPO, FPO, right share, mutual fund, debenture)
// from ShareSansar's public issue tables, and SEBON's pipeline lists (applications still
// waiting for approval). Both pages block other sites' browsers, so the Worker reads them
// and caches the answer for 30 minutes. Live prices and history come straight from the
// open yonepse data feed in the browser, not through here.

const ALLOWED = /^https:\/\/(www\.)?prajapatijaishi\.com\.np$|^https:\/\/prajapati-jaishi\.github\.io$|^https:\/\/prazbot\.prajapatijaishi\.workers\.dev$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TTL = 1800;

// ShareSansar "existing issues" tabs.
export const TYPES = { 1: 'IPO', 2: 'FPO', 3: 'Right share', 4: 'Mutual fund', 5: 'IPO (local people)', 8: 'IPO (Nepalis abroad)', 7: 'Debenture' };

// SEBON pipeline pages: each lists dated PDFs of applications waiting for approval.
export const PIPELINES = { 'ipo-pipeline': 'IPO', 'fpo-pipeline': 'FPO', 'right-share-pipeline': 'Right share', 'debenture-pipeline': 'Debenture' };

const unhtml = s => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const num = s => { const n = parseFloat(String(s ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const date = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0, 10) : null;

// Today's date in Nepal (UTC+5:45), as YYYY-MM-DD.
export const nepalToday = (now = Date.now()) => new Date(now + 345 * 6e4).toISOString().slice(0, 10);

export function cleanIssue(d, type) {
  const opens = date(d.opening_date), closes = date(d.closing_date), last = date(d.final_date);
  return {
    type: TYPES[type] || 'Other',
    symbol: unhtml(d.company?.symbol),
    company: unhtml(d.company?.companyname),
    units: num(d.total_units),
    price: num(d.issue_price),
    ratio: d.ratio_value ? unhtml(d.ratio_value) : null,
    opens, closes, last: last && last !== closes ? last : null,
    manager: d.issue_manager ? unhtml(d.issue_manager) : null,
    listed: date(d.listing_date),
    link: /^https:\/\/www\.sharesansar\.com\//.test(d.announcement_link || '') ? d.announcement_link : null,
    approved: d.status === -2,
    status: typeof d.status === 'number' ? d.status : null
  };
}

// open: applications being taken now; upcoming: dates announced; approved: SEBON approved, dates not out yet.
// ShareSansar's own status wins when it says open (0) or closed (1): issues often close early once subscribed.
export function phase(i, today) {
  if (i.status === 1) return 'closed';
  if (i.status === 0 && i.opens && today >= i.opens) return 'open';
  if (!i.opens) return i.approved ? 'approved' : 'closed';
  if (today < i.opens) return 'upcoming';
  if (today <= (i.last || i.closes || i.opens)) return 'open';
  return 'closed';
}

async function issuesOf(type) {
  const q = new URLSearchParams({ draw: '1', start: '0', length: '25', type: String(type), 'order[0][column]': '0', 'order[0][dir]': 'desc', 'columns[0][data]': 'opening_date', 'columns[0][name]': 'opening_date' });
  const r = await fetch('https://www.sharesansar.com/existing-issues?' + q, {
    headers: { 'User-Agent': UA, 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/javascript, */*', Referer: 'https://www.sharesansar.com/existing-issues' },
    cf: { cacheTtl: TTL, cacheEverything: true }
  });
  if (!r.ok) throw new Error('ShareSansar ' + r.status);
  const j = await r.json();
  return (j.data || []).map(d => cleanIssue(d, type));
}

export function parsePipeline(html) {
  return [...html.matchAll(/<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>(\d{4}-\d{2}-\d{2})<\/td>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>/g)].map(([, title, d, en, ne]) => {
    const pdf = ((en.match(/href="([^"]+)"/) || ne.match(/href="([^"]+)"/)) || [])[1];
    return { title: unhtml(title), date: d, pdf: /^https:\/\/(www\.)?sebon\.gov\.np\//.test(pdf || '') ? pdf : null };
  }).filter(x => x.title);
}

async function pipelineOf(slug) {
  const r = await fetch('https://www.sebon.gov.np/' + slug, { headers: { 'User-Agent': UA }, cf: { cacheTtl: TTL, cacheEverything: true } });
  if (!r.ok) throw new Error('SEBON ' + r.status);
  return parsePipeline(await r.text()).slice(0, 4).map(x => ({ ...x, kind: PIPELINES[slug] }));
}

export async function shareIssues(now = Date.now()) {
  const today = nepalToday(now), errors = [];
  const soon = new Date(Date.parse(today) - 30 * 864e5).toISOString().slice(0, 10);
  const lists = await Promise.all(Object.keys(TYPES).map(t => issuesOf(+t).catch(e => (errors.push(TYPES[t] + ': ' + e.message), []))));
  const issues = lists.flat().map(i => ({ ...i, phase: phase(i, today) }))
    .filter(i => i.phase !== 'closed' || ((i.closes || i.opens) && (i.closes || i.opens) >= soon))
    .sort((a, b) => (b.opens || '9999').localeCompare(a.opens || '9999'));
  const pipes = await Promise.all(Object.keys(PIPELINES).map(s => pipelineOf(s).catch(e => (errors.push(PIPELINES[s] + ' pipeline: ' + e.message), []))));
  return { updated: new Date(now).toISOString(), today, issues, pipeline: pipes.flat(), errors };
}

export async function handleNepse(request, ctx) {
  const origin = request.headers.get('Origin') || '';
  const cors = { 'Access-Control-Allow-Origin': ALLOWED.test(origin) ? origin : 'https://prajapatijaishi.com.np', Vary: 'Origin' };
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET' } });
  if (request.method !== 'GET' || url.pathname !== '/nepse/issues') return new Response('{"error":"Not found"}', { status: 404, headers: { 'Content-Type': 'application/json', ...cors } });
  const cache = globalThis.caches?.default, key = new Request(url.origin + url.pathname);
  let res = cache && !url.searchParams.has('fresh') ? await cache.match(key) : null;
  if (!res) {
    const body = await shareIssues();
    res = new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL}` } });
    if (cache && body.issues.length) ctx?.waitUntil?.(cache.put(key, res.clone()));
  }
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
  out.headers.set('Cache-Control', 'public, max-age=600');
  return out;
}
