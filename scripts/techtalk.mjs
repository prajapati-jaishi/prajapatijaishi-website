// TechTalk: builds the article pages in techhub/techtalk/ from the files in content/techtalk/.
//
//   node scripts/techtalk.mjs                 write every page, the feed, the sitemap lines and the menu lines
//   node scripts/techtalk.mjs --check         change nothing; fail if a page is out of date (the tests run this)
//   node scripts/techtalk.mjs --drafts --out /tmp/preview
//                                             also build drafts, into another folder, to look at before publishing
//
// How to write an article: content/techtalk/README.md. Only articles with `status: published` reach the website.
import {readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync, statSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://prajapatijaishi.com.np';
const BASE = '/techhub/techtalk/';
const SOURCES = join(ROOT, 'content/techtalk');
const DEFAULT_IMAGE = '/img/share-techtalk.jpg';
const LAUNCH = '2026-12-29'; // the feed's date while it has no articles
const AUTHOR = 'Prajapati Jaishi';
// The TechTalk categories, in the order the feed shows them. An article names one of these as its category.
export const CATEGORIES = [
  {name: 'AI', slug: 'ai', about: 'New AI models, AI tools you can try and how AI is changing work.'},
  {name: 'Tips and how-to', slug: 'tips', about: 'Hidden settings and free tools for Windows and Android phones, step by step.'},
  {name: 'Security and privacy', slug: 'security', about: 'Hacks, scams, data leaks and how to keep your accounts and files safe.'},
  {name: 'Phones and gadgets', slug: 'gadgets', about: 'New phones, tablets and computers, with launch prices where there are any.'},
  {name: 'Tech news', slug: 'news', about: 'Outages, new rules and changes at big tech companies in the US, China and around the world.'},
  {name: 'Crypto', slug: 'crypto', about: 'Bitcoin and crypto market notes.'},
  // Older posts about tech in Nepal. TechTalk now writes for readers around the world, so this sits last.
  {name: 'Nepal', slug: 'nepal', about: 'Nepal Telecom, Ncell, internet providers, digital payments and tech news from Nepal.'}];
const catOf = a => CATEGORIES.find(c => c.name === a.category);
const catUrl = c => `${BASE}topic/${c.slug}/`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ---------- reading the article files ----------

export function parseFile(text, name) {
  const m = text.replace(/\r\n?/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${name}: start the file with a --- block (see content/techtalk/README.md)`);
  const meta = {}, lines = m[1].split('\n');
  let list = null;
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && list) { meta[list].push(unquote(item[1])); continue; }
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) throw new Error(`${name}: cannot read the line "${line}"`);
    if (kv[2] === '') { meta[kv[1]] = []; list = kv[1]; } else { meta[kv[1]] = unquote(kv[2]); list = null; }
  }
  return {meta, body: m[2]};
}
function unquote(s) { s = s.trim(); return /^(["']).*\1$/.test(s) ? s.slice(1, -1) : s; }

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function toArticle(text, file) {
  const slug = file.replace(/\.md$/, ''), {meta, body} = parseFile(text, file), say = msg => { throw new Error(`${file}: ${msg}`); };
  if (slug === 'topic' || slug === 'page') say(`${slug} is kept for the list pages, so pick another file name`);
  if (!SLUG.test(slug) || slug.length > 80) say('name the file with small letters, numbers and dashes, like ai-in-banking.md');
  for (const k of ['title', 'summary', 'date', 'status', 'category']) if (typeof meta[k] !== 'string' || !meta[k].trim()) say(`"${k}:" is missing`);
  if (!['draft', 'published'].includes(meta.status)) say('status must be draft or published');
  for (const k of ['date', 'updated']) if (meta[k] != null && !(/^\d{4}-\d{2}-\d{2}$/.test(meta[k]) && !isNaN(Date.parse(meta[k])))) say(`${k} must look like 2026-12-29`);
  if (meta.format != null && !['markdown', 'post'].includes(meta.format)) say('format must be markdown or post');
  if (meta.time != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(meta.time)) say('time must look like 19:45 (Nepal time)');
  if (meta.title.length > 110) say('the title is longer than 110 characters');
  if (meta.summary.length > 300) say('the summary is longer than 300 characters');
  if (!CATEGORIES.some(c => c.name === meta.category)) say(`category must be one of: ${CATEGORIES.map(c => c.name).join(', ')}`);
  const readMore = (meta.read_more || []).map(line => {
    const [label, url] = line.split(/\s+\|\s+/);
    if (!label || !/^https:\/\/[^\s"<>]+$/.test(url || '')) say(`write each read_more line as "Title | https://link", not "${line}"`);
    return {label: label.trim(), url: url.trim()};
  });
  if (meta.facebook && !/^https:\/\/(www\.|m\.)?facebook\.com\/[^\s"<>]+$/.test(meta.facebook)) say('facebook must be a facebook.com link');
  let image = meta.image || null;
  if (!image && existsSync(join(ROOT, `img/techtalk/${slug}.jpg`))) image = `/img/techtalk/${slug}.jpg`;
  if (image && !/^\/img\/[a-z0-9/._-]+\.(jpg|jpeg|png|webp)$/.test(image)) say('image must be a file under /img/, like /img/techtalk/my-article.jpg');
  if (image && !existsSync(join(ROOT, image))) say(`the picture ${image} is not in the repository`);
  return {
    slug, title: meta.title.trim(), summary: meta.summary.trim(), date: meta.date, updated: meta.updated || meta.date,
    category: meta.category, status: meta.status, image, imageAlt: (meta.image_alt || meta.title).trim(), facebook: meta.facebook || null,
    readMore, format: meta.format || 'markdown', time: meta.time || null,
    html: meta.format === 'post' ? postText(body) : markdown(body), words: body.split(/\s+/).filter(Boolean).length
  };
}

export function loadArticles({drafts = false} = {}) {
  if (!existsSync(SOURCES)) return [];
  return readdirSync(SOURCES).filter(f => f.endsWith('.md') && f !== 'README.md').sort()
    .map(f => toArticle(readFileSync(join(SOURCES, f), 'utf8'), f))
    .filter(a => drafts || a.status === 'published')
    .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || a.title.localeCompare(b.title));
}

// ---------- a small Markdown: headings, paragraphs, lists, quotes, code, pictures, links, bold and italics ----------

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeUrl = u => /^(https:\/\/|\/(?!\/)|#)[^\s"<>]*$/.test(u) ? u : null;
export function inline(text) {
  const codes = [];
  let s = esc(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, url) => {
    const u = safeUrl(url.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
    if (!u) return label;
    return `<a href="${esc(u)}"${u.startsWith('https://') && !u.startsWith(SITE) ? ' rel="noopener"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}
const headingId = (t, used) => {
  let id = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'part', n = id, i = 2;
  while (used.has(n)) n = `${id}-${i++}`;
  used.add(n); return n;
};
export function markdown(src) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n'), out = [], used = new Set();
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('```')) {
      const code = []; i++;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      i++; out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); continue;
    }
    const h = line.match(/^(##|###)\s+(.+)$/);
    if (h) { const t = h[2].trim(), tag = h[1] === '##' ? 'h2' : 'h3'; out.push(`<${tag} id="${headingId(t, used)}">${inline(t)}</${tag}>`); i++; continue; }
    const pic = line.match(/^!\[([^\]]*)\]\((\/img\/[a-z0-9/._-]+\.(?:jpg|jpeg|png|webp|svg))\)\s*$/);
    if (pic) { out.push(`<figure class="tt-pic"><img src="${pic[2]}" alt="${esc(pic[1])}" loading="lazy" decoding="async">${pic[1] ? `<figcaption>${inline(pic[1])}</figcaption>` : ''}</figure>`); i++; continue; }
    if (/^>\s?/.test(line)) {
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<p class="note">${inline(q.join(' '))}</p>`); continue;
    }
    const ul = /^[-*]\s+/, ol = /^\d+\.\s+/;
    if (ul.test(line) || ol.test(line)) {
      const kind = ul.test(line) ? ul : ol, items = [];
      while (i < lines.length && kind.test(lines[i])) {
        let item = lines[i++].replace(kind, '');
        while (i < lines.length && /^\s{2,}\S/.test(lines[i])) item += ' ' + lines[i++].trim();
        items.push(`<li>${inline(item)}</li>`);
      }
      const tag = kind === ul ? 'ul' : 'ol';
      out.push(`<${tag}>${items.join('')}</${tag}>`); continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(```|##|>|[-*]\s|\d+\.\s|!\[)/.test(lines[i])) para.push(lines[i++].trim());
    if (!para.length) para.push(lines[i++].trim());
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

// A post as written for Facebook: its own line breaks and emoji, paragraphs at blank lines, "## " lines as headings,
// and https links made clickable. Nothing else is read as formatting, so the words stay exactly as posted.
export function postText(src) {
  const used = new Set(), link = t => esc(t).replace(/https:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]/g, u => {
    const raw = u.replace(/&amp;/g, '&');
    return safeUrl(raw) ? `<a href="${esc(raw)}" rel="noopener">${u}</a>` : u;
  });
  return src.replace(/\r\n?/g, '\n').trim().split(/\n\s*\n/).map(block => {
    const h = block.match(/^##\s+(.+)$/);
    if (h) return `<h2 id="${headingId(h[1].trim(), used)}">${esc(h[1].trim())}</h2>`;
    return `<p>${block.split('\n').map(link).join('<br>')}</p>`;
  }).join('\n');
}

// ---------- pictures: their size, for the share card ----------

export function imageSize(file) {
  const b = readFileSync(file);
  if (b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') return {width: b.readUInt32BE(16), height: b.readUInt32BE(20)};
  if (b[0] === 0xff && b[1] === 0xd8) {
    let p = 2;
    while (p < b.length) {
      if (b[p] !== 0xff) { p++; continue; }
      const marker = b[p + 1], len = b.readUInt16BE(p + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return {width: b.readUInt16BE(p + 7), height: b.readUInt16BE(p + 5)};
      p += 2 + len;
    }
  }
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' && b.toString('ascii', 12, 16) === 'VP8X')
    return {width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3)};
  return null;
}

// ---------- pages ----------

const longDate = d => { const [y, m, day] = d.split('-').map(Number); return `${day} ${MONTHS[m - 1]} ${y}`; };
const minutes = a => Math.max(1, Math.round(a.words / 200));
const pageUrl = a => `${SITE}${BASE}${a.slug}/`;
const when = a => a.time ? `${a.date}T${a.time}:00+05:45` : a.date;
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');

const ICON = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='16' fill='%23dc143c'/%3E%3Ctext x='16' y='21' font-family='sans-serif' font-weight='800' font-size='14' fill='white' text-anchor='middle'%3EPJ%3C/text%3E%3C/svg%3E`;
const SITEBAR = `<div class="sitebar" role="banner"><a class="sb-brand" href="/#home"><b>PJ</b><span>Prajapati <i>Jaishi</i></span></a><a class="sb-btn" href="/#home">⌂ Home</a><details><summary class="sb-btn">☰ Menu</summary><nav class="sb-list" aria-label="Website"><a href="/#about">About Me</a><a href="/apps/prazinvest/">PrazInvest</a><a href="/techhub/">Tech Hub</a><a href="/#breaktime">Break Time</a><a href="/account/">Sign in</a></nav></details></div>
<script src="/js/tech-hub-menu.js?v=7"></script>`;
const FOOTER = `<footer class="sitefoot"><div><span>© 2026 Prajapati Jaishi</span><nav aria-label="Footer"><a href="/apps/prazinvest/">PrazInvest</a><a href="/techhub/">Tech Hub</a><a href="/#breaktime">Break Time</a><a href="/about/">About</a><a href="/contact/">Contact</a><a href="/privacy/">Privacy</a><a href="/disclosure/">Disclosure</a></nav></div></footer>`;
const TAIL = `<script src="/js/techtalk.js?v=1" defer></script>
<script src="/js/ads.js" defer></script>
<!-- Cloudflare Web Analytics (cookie-free visit counter) -->
<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "89291b7b87064dba99a54fcaf1bd77b2"}'></script>
<script src="/js/analytics.js" defer></script>
<script src="/js/site-menu.js?v=3" defer></script><script src="/js/ask-prazbot.js?v=2" defer></script>
<script src="/js/visits.js" defer></script>
</body>
</html>
`;

function head({title, shareTitle = title, description, url, type, image, imageAlt, extra = '', robots = ''}) {
  const size = imageSize(join(ROOT, image));
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${robots ? `<meta name="robots" content="${robots}">\n` : ''}<link rel="canonical" href="${url}">
<meta property="og:site_name" content="Prajapati Jaishi">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(shareTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${image}">
${size ? `<meta property="og:image:width" content="${size.width}">\n<meta property="og:image:height" content="${size.height}">\n` : ''}<meta property="og:image:alt" content="${esc(imageAlt)}">
${extra}<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b142b">
<link rel="alternate" type="application/rss+xml" title="TechTalk by Prajapati Jaishi" href="${BASE}feed.xml">
<link rel="icon" href="${ICON}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Mukta:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/site.css">
<link rel="stylesheet" href="/css/article.css?v=2">
<link rel="stylesheet" href="/css/tech-hub.css?v=8">
<link rel="stylesheet" href="/css/techtalk.css?v=2">
<link rel="stylesheet" href="/css/site-menu.css?v=4">`;
}

const PERSON = {'@type': 'Person', name: AUTHOR, url: `${SITE}/about/`};
const PUBLISHER = {'@type': 'Person', name: AUTHOR, url: `${SITE}/`};

// A post in a list. The newest post on page 1 shows in full, like a Facebook post. The rest are short:
// the headline, a few lines of the post and See more.
function card(a, short = false) {
  const img = a.image || DEFAULT_IMAGE, size = imageSize(join(ROOT, img)) || {width: 1200, height: 630}, href = `${BASE}${a.slug}/`;
  const by = `<header class="tt-by"><span class="tt-avatar" aria-hidden="true">PJ</span><span><b>TechTalk</b><small><time datetime="${a.date}">${longDate(a.date)}</time> · <a href="${catUrl(catOf(a))}">${esc(a.category)}</a></small></span></header>`;
  if (short) return `<article class="tt-card tt-short">
${by}
<a class="tt-row" href="${href}"><span><b>${esc(a.title)}</b><span class="tt-lines">${esc(a.summary)}</span><i>See more</i></span><img src="${img}" alt="" width="${size.width}" height="${size.height}" loading="lazy" decoding="async"></a>
</article>`;
  return `<article class="tt-card">
${by}
<p class="tt-text">${esc(a.summary)}</p>
<a class="tt-link" href="${href}"><img src="${img}" alt="${esc(a.imageAlt)}" width="${size.width}" height="${size.height}" loading="lazy" decoding="async"><span><small>prajapatijaishi.com.np</small><b>${esc(a.title)}</b><i>Read the article · ${minutes(a)} min</i></span></a>
</article>`;
}

// The row of categories above the feed. Only categories with articles are shown, each with its count.
function categoryNav(list, on) {
  const used = CATEGORIES.filter(c => list.some(a => a.category === c.name));
  if (!used.length) return '';
  const link = (href, text, n, here) => `<a href="${href}"${here ? ' aria-current="page"' : ''}>${esc(text)} <span>${n}</span></a>`;
  return `<nav class="tt-cats" aria-label="TechTalk categories">${link(BASE, 'All', list.length, !on)}${used.map(c => link(catUrl(c), c.name, list.filter(a => a.category === c.name).length, on === c)).join('')}</nav>\n`;
}

// The column beside the feed on a computer (under it on a phone): what TechTalk is, where the outside
// headlines are, guides to learn from and the RSS feed. It is plain HTML, so it costs nothing to show.
function sideColumn(list) {
  const first = list.length ? list[list.length - 1].date : '';
  return `<aside class="tt-side" aria-label="About TechTalk">
<section><h2>About TechTalk</h2><p>Our own short posts on AI, tech and the internet, for readers anywhere, by ${AUTHOR}. They are the posts we share on the TECH TALK Facebook page, here with the full text and links to read more.</p>${first ? `<p class="tt-count">${list.length} posts since ${longDate(first)}</p>` : ''}</section>
<section><h2>Headlines from the web</h2><p>For news from other sites, Tech Hub lists today’s most-voted AI and IT stories.</p><a class="tt-btn" href="/techhub/">See today’s headlines</a></section>
<section><h2>Guides to learn from</h2><ul><li><a href="/oracle/dba-interview-questions/">Oracle DBA interview questions</a></li><li><a href="/techhub/generative-ai-prompts.html">Writing reliable AI prompts</a></li><li><a href="/techhub/oracle-daily-health-check.html">Oracle daily health check</a></li></ul></section>
<section><h2>Get new posts</h2><p>Follow TechTalk in a feed reader with the <a href="${BASE}feed.xml">RSS feed</a>.</p></section>
</aside>`;
}

// The three newest posts, shown on the Tech Hub page above the headlines from other sites.
export function latestLines(list) {
  if (!list.length) return '\n';
  const item = a => {
    const img = a.image || DEFAULT_IMAGE;
    return `<a class="th-tt-item" href="${BASE}${a.slug}/"><img src="${img}" alt="" width="96" height="96" loading="lazy" decoding="async"><span><small>${longDate(a.date)} · ${esc(a.category)}</small><b>${esc(a.title)}</b></span></a>`;
  };
  return `\n<section class="th-tt" aria-labelledby="ttLatest">
<div class="th-bar"><h2 id="ttLatest">Latest from TechTalk</h2><a href="${BASE}">All TechTalk posts</a></div>
<p class="th-tt-say">Our own short posts on AI, tech and the internet.</p>
<div class="th-tt-list">
${list.slice(0, 3).map(item).join('\n')}
</div>
</section>\n`;
}

// The feed: all articles, or one category's (`cat`).
export const PER_PAGE = 5;
// Where page `n` of a list lives: page 1 is the list itself, later pages are under page/2/, page/3/ and so on.
const listUrl = (cat, n = 1) => (cat ? catUrl(cat) : BASE) + (n > 1 ? `page/${n}/` : '');
export const pageCount = (list, cat = null) => Math.max(1, Math.ceil((cat ? list.filter(a => a.category === cat.name) : list).length / PER_PAGE));

// Page numbers under a list: Previous, 1 2 3 … and Next. Far-away numbers fold into … so the row stays short on a phone.
function pager(cat, n, pages) {
  if (pages < 2) return '';
  const from = Math.max(1, Math.min(n - 1, pages - 2)), want = [...new Set([1, from, from + 1, from + 2, pages])].filter(i => i >= 1 && i <= pages).sort((a, b) => a - b), parts = [];
  want.forEach((i, k) => {
    if (k && i - want[k - 1] > 1) parts.push('<span aria-hidden="true">…</span>');
    parts.push(i === n ? `<a href="${listUrl(cat, i)}" aria-current="page">${i}</a>` : `<a href="${listUrl(cat, i)}">${i}</a>`);
  });
  if (n > 1) parts.unshift(`<a href="${listUrl(cat, n - 1)}" rel="prev">Previous</a>`);
  if (n < pages) parts.push(`<a href="${listUrl(cat, n + 1)}" rel="next">Next</a>`);
  return `<nav class="tt-pages" aria-label="Pages">${parts.join('')}</nav>\n`;
}

export function feedPage(list, cat = null, n = 1) {
  const all = cat ? list.filter(a => a.category === cat.name) : list, pages = pageCount(list, cat), empty = !list.length;
  const shown = all.slice((n - 1) * PER_PAGE, n * PER_PAGE), url = SITE + listUrl(cat, n), more = n > 1 ? ` (page ${n} of ${pages})` : '';
  const title = (cat ? `${cat.name} | TechTalk by Prajapati Jaishi` : 'TechTalk: AI, databases and IT in plain words | Prajapati Jaishi').replace(' |', more + ' |');
  const description = cat ? `TechTalk articles on ${cat.name.toLowerCase()}: ${cat.about}` : 'Short articles on AI, databases and IT by Prajapati Jaishi, an Oracle DBA, with links to read more.';
  const ld = {'@context': 'https://schema.org', '@type': cat ? 'CollectionPage' : 'Blog', name: cat ? `TechTalk: ${cat.name}` : 'TechTalk', url, description,
    author: PERSON, [cat ? 'hasPart' : 'blogPost']: shown.slice(0, 20).map(a => ({'@type': 'BlogPosting', headline: a.title, url: pageUrl(a), datePublished: a.date, image: SITE + (a.image || DEFAULT_IMAGE)}))};
  return `${head({title, url, type: 'website', image: DEFAULT_IMAGE, imageAlt: 'TechTalk by Prajapati Jaishi', description, robots: empty ? 'noindex, follow' : '',
    extra: (n > 1 ? `<link rel="prev" href="${SITE}${listUrl(cat, n - 1)}">\n` : '') + (n < pages ? `<link rel="next" href="${SITE}${listUrl(cat, n + 1)}">\n` : '')})}
<script type="application/ld+json">${json(ld)}</script>
</head>
<body class="techtalk tt-home">
${SITEBAR}
<section class="band head"><div class="wrap tt-narrow">
  <p class="crumbs"><a href="/">Home</a> › <a href="/techhub/">Tech Hub</a>${cat ? ` › <a href="${BASE}">TechTalk</a>` : ''}</p>
  <h1>${cat ? esc(cat.name) : 'TechTalk'}</h1><p class="lead">${cat ? esc(cat.about) : 'Short reads on AI, databases and IT, in plain words. Each post links to where you can read more.'}</p>
</div></section>
<div class="tt-wrap">
<main class="tt-feed" aria-label="Articles">
${categoryNav(list, cat)}${empty ? `<p class="tt-empty">The first articles are on the way. Meanwhile, <a href="/techhub/">Tech Hub</a> has today’s trending AI and IT news.</p>` : shown.map((a, i) => card(a, n > 1 || i > 0)).join('\n')}
${pager(cat, n, pages)}
</main>
${sideColumn(list)}
</div>
${FOOTER}
${TAIL}`;
}

export function articlePage(a, list, {draft = false} = {}) {
  const url = pageUrl(a), img = a.image || DEFAULT_IMAGE, size = imageSize(join(ROOT, img)) || {width: 1200, height: 630};
  const more = list.filter(x => x.slug !== a.slug).slice(0, 3);
  const ld = {'@context': 'https://schema.org', '@type': 'BlogPosting', headline: a.title, description: a.summary, image: [SITE + img],
    datePublished: when(a), dateModified: a.updated === a.date ? when(a) : a.updated, author: PERSON, publisher: PUBLISHER, mainEntityOfPage: url, articleSection: a.category,
    wordCount: a.words, isPartOf: {'@type': 'Blog', name: 'TechTalk', url: SITE + BASE}};
  const crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    {'@type': 'ListItem', position: 1, name: 'Tech Hub', item: `${SITE}/techhub/`},
    {'@type': 'ListItem', position: 2, name: 'TechTalk', item: SITE + BASE},
    {'@type': 'ListItem', position: 3, name: a.title, item: url}]};
  const share = encodeURIComponent(url);
  return `${head({title: `${a.title} | TechTalk`, shareTitle: a.title, description: a.summary, url, type: 'article', image: img, imageAlt: a.imageAlt, robots: draft ? 'noindex, nofollow' : '',
    extra: `<meta property="article:published_time" content="${when(a)}">\n<meta property="article:modified_time" content="${a.updated === a.date ? when(a) : a.updated}">\n<meta property="article:author" content="${SITE}/about/">\n<meta property="article:section" content="${esc(a.category)}">\n`})}
<script type="application/ld+json">${json(ld)}</script>
<script type="application/ld+json">${json(crumbs)}</script>
</head>
<body class="techtalk tt-page">
${SITEBAR}
${draft ? `<p class="tt-draft" role="note">Draft preview. This article is not published, and only people with this preview can see it.</p>\n` : ''}<section class="band head"><div class="wrap tt-narrow">
  <p class="crumbs"><a href="/">Home</a> › <a href="/techhub/">Tech Hub</a> › <a href="${BASE}">TechTalk</a></p>
  <p class="tag"><a href="${catUrl(catOf(a))}">${esc(a.category)}</a></p>
  <h1>${esc(a.title)}</h1><p class="meta">By ${AUTHOR}, Senior Oracle DBA · <time datetime="${a.date}">${longDate(a.date)}</time>${a.updated !== a.date ? ` · Updated <time datetime="${a.updated}">${longDate(a.updated)}</time>` : ''} · ${minutes(a)} min read</p>
</div></section>
<article class="post tt-article">
<figure class="tt-hero"><img src="${img}" alt="${esc(a.imageAlt)}" width="${size.width}" height="${size.height}" decoding="async" fetchpriority="high"></figure>
${a.format === 'post' ? '' : `<p class="tt-summary">${esc(a.summary)}</p>\n`}${a.html}
${a.readMore.length ? `<aside class="tt-readmore" aria-labelledby="read-more"><h2 id="read-more">Read more</h2><ul>${a.readMore.map(r => `<li><a href="${esc(r.url)}" rel="noopener"><b>${esc(r.label)}</b><small>${esc(new URL(r.url).hostname.replace(/^www\./, ''))}</small></a></li>`).join('')}</ul></aside>` : ''}
<div class="tt-actions" data-slug="${a.slug}" data-title="${esc(a.title)}">
<button type="button" class="tt-like" aria-pressed="false" hidden><span aria-hidden="true">♡</span> <span>Like</span></button>
<button type="button" class="tt-share" hidden>Share</button>
<a class="tt-fb" href="https://www.facebook.com/sharer/sharer.php?u=${share}" rel="noopener" target="_blank">Share on Facebook</a>
<a class="tt-wa" href="https://wa.me/?text=${encodeURIComponent(a.title + ' ' + url)}" rel="noopener" target="_blank">WhatsApp</a>
<button type="button" class="tt-copy" data-url="${url}" hidden>Copy link</button>
<span class="tt-said" role="status"></span>
</div>
${a.facebook ? `<p class="tt-talk">Want to talk about it? <a href="${esc(a.facebook)}" rel="noopener">Join the conversation on Facebook</a>.</p>\n` : ''}${more.length ? `<h2 id="more-from-techtalk">More from TechTalk</h2>\n<div class="next">${more.map(x => `<a href="${BASE}${x.slug}/">${esc(x.title)}</a>`).join('')}</div>\n` : ''}<p class="tt-back"><a href="${BASE}">All TechTalk articles</a></p>
</article>
${FOOTER}
${TAIL}`;
}

const xml = s => esc(s).replace(/'/g, '&apos;');
export function rss(list) {
  const items = list.slice(0, 20).map(a => `<item><title>${xml(a.title)}</title><link>${pageUrl(a)}</link><guid>${pageUrl(a)}</guid><pubDate>${new Date(a.time ? when(a) : a.date + 'T06:00:00Z').toUTCString()}</pubDate><category>${xml(a.category)}</category><description>${xml(a.summary)}</description></item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>TechTalk by Prajapati Jaishi</title>
<link>${SITE}${BASE}</link>
<description>Short articles on AI, databases and IT, in plain words.</description>
<language>en</language>
${items.join('\n')}${items.length ? '\n' : ''}</channel></rss>
`;
}

// The lines between the markers in sitemap.xml and js/tech-hub-menu.js belong to this script.
function between(text, start, end, inner, file) {
  const a = text.indexOf(start), b = text.indexOf(end);
  if (a < 0 || b < a) throw new Error(`${file}: the ${start} and ${end} lines are missing`);
  return text.slice(0, a + start.length) + inner + text.slice(b);
}
const usedCategories = list => CATEGORIES.filter(c => list.some(a => a.category === c.name));
export function sitemapLines(list) {
  if (!list.length) return '\n  ';
  const newest = list.reduce((m, a) => a.updated > m ? a.updated : m, LAUNCH);
  return '\n' + [`  <url><loc>${SITE}${BASE}</loc><lastmod>${newest}</lastmod></url>`,
    ...usedCategories(list).map(c => `  <url><loc>${SITE}${catUrl(c)}</loc><lastmod>${list.filter(a => a.category === c.name).reduce((m, a) => a.updated > m ? a.updated : m, LAUNCH)}</lastmod></url>`),
    ...list.map(a => `  <url><loc>${pageUrl(a)}</loc><lastmod>${a.updated}</lastmod></url>`)].join('\n') + '\n  ';
}
const jsText = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
export function menuLines(list) {
  const rows = [[BASE, 'All articles'], ...usedCategories(list).map(c => [catUrl(c), c.name])];
  return `\n  var TECHTALK = [\n${rows.map(([h, t]) => `    [${jsText(h)}, ${jsText(t)}]`).join(',\n')}];\n  `;
}

export function guideLines(list) {
  const rows = [...usedCategories(list).map(c => [catUrl(c), `TechTalk: ${c.name}`, c.about]), ...list.map(a => [`${BASE}${a.slug}/`, a.title, a.summary])];
  return `\n  var TECHTALK = [${rows.map(r => `\n    [${r.map(jsText).join(', ')}]`).join(',')}];\n  `;
}

// ---------- writing ----------

export function build({drafts = false, out = null} = {}) {
  const list = loadArticles({drafts}), files = new Map(), dir = out || join(ROOT, BASE);
  files.set(join(dir, 'index.html'), feedPage(list));
  for (let n = 2; n <= pageCount(list); n++) files.set(join(dir, 'page', String(n), 'index.html'), feedPage(list, null, n));
  files.set(join(dir, 'feed.xml'), rss(list.filter(a => a.status === 'published')));
  for (const a of list) files.set(join(dir, a.slug, 'index.html'), articlePage(a, list, {draft: a.status !== 'published'}));
  for (const c of usedCategories(list)) {
    files.set(join(dir, 'topic', c.slug, 'index.html'), feedPage(list, c));
    for (let n = 2; n <= pageCount(list, c); n++) files.set(join(dir, 'topic', c.slug, 'page', String(n), 'index.html'), feedPage(list, c, n));
  }
  if (!out) {
    const published = list.filter(a => a.status === 'published');
    const sm = join(ROOT, 'sitemap.xml'), menu = join(ROOT, 'js/tech-hub-menu.js'), guide = join(ROOT, 'js/site-guide.js');
    files.set(sm, between(readFileSync(sm, 'utf8'), '<!-- techtalk:start -->', '<!-- techtalk:end -->', sitemapLines(published), 'sitemap.xml'));
    files.set(menu, between(readFileSync(menu, 'utf8'), '// techtalk:start', '// techtalk:end', menuLines(published), 'js/tech-hub-menu.js'));
    files.set(guide, between(readFileSync(guide, 'utf8'), '// techtalk:start', '// techtalk:end', guideLines(published), 'js/site-guide.js'));
    const hub = join(ROOT, 'techhub/index.html');
    files.set(hub, between(readFileSync(hub, 'utf8'), '<!-- techtalk:start -->', '<!-- techtalk:end -->', latestLines(published), 'techhub/index.html'));
  }
  // Article folders whose file is gone or back to draft.
  const folders = d => existsSync(d) ? readdirSync(d).filter(n => statSync(join(d, n)).isDirectory()) : [];
  const extraPages = (d, pages) => folders(join(d, 'page')).filter(n => !(Number(n) >= 2 && Number(n) <= pages && String(Number(n)) === n)).map(n => join(d, 'page', n));
  const stale = [...folders(dir).filter(n => !['topic', 'page'].includes(n) && !list.some(a => a.slug === n)).map(n => join(dir, n)),
    ...folders(join(dir, 'topic')).filter(n => !usedCategories(list).some(c => c.slug === n)).map(n => join(dir, 'topic', n)),
    ...extraPages(dir, pageCount(list)), ...usedCategories(list).flatMap(c => extraPages(join(dir, 'topic', c.slug), pageCount(list, c)))];
  return {list, files, stale};
}

function main(args) {
  const check = args.includes('--check'), drafts = args.includes('--drafts'), at = args.indexOf('--out');
  const out = at >= 0 ? args[at + 1] : null;
  if (drafts && !out) throw new Error('--drafts needs --out FOLDER, so drafts never land in the website folder');
  const {list, files, stale} = build({drafts, out});
  if (check) {
    const wrong = [...files].filter(([f, s]) => !existsSync(f) || readFileSync(f, 'utf8') !== s).map(([f]) => f);
    wrong.push(...stale);
    if (wrong.length) { console.error('TechTalk pages are out of date. Run: node scripts/techtalk.mjs\n' + wrong.map(f => '  ' + f.replace(ROOT + '/', '')).join('\n')); process.exit(1); }
    console.log(`TechTalk is up to date (${list.length} published).`); return;
  }
  for (const [f, s] of files) { mkdirSync(dirname(f), {recursive: true}); if (!existsSync(f) || readFileSync(f, 'utf8') !== s) writeFileSync(f, s); }
  for (const d of stale) {
    if (readdirSync(d).every(n => n === 'index.html')) rmSync(d, {recursive: true, force: true});
    else console.warn(`Left ${d} alone: it holds more than a built page.`);
  }
  console.log(`TechTalk: ${list.length} article${list.length === 1 ? '' : 's'} built${out ? ' in ' + out : ''}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
