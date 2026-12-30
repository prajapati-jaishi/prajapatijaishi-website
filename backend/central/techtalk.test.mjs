import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {build, CATEGORIES, PER_PAGE, toArticle, markdown, inline, articlePage, feedPage, menuLines, latestLines, guideLines, sitemapLines, rss} from '../../scripts/techtalk.mjs';

const root = new URL('../../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
// A made-up article, so these tests do not depend on the files in content/techtalk/.
const sample = `---
title: Sample: what a TechTalk article looks like
summary: A short summary.
date: 2026-12-29
category: AI
status: draft
read_more:
  - Oracle Database documentation | https://docs.oracle.com/en/database/oracle/oracle-database/index.html
---
Body with a [link](https://docs.oracle.com/x).
`;
const published = toArticle(sample.replace('status: draft', 'status: published'), 'sample-how-techtalk-works.md');

test('TechTalk pages match the article files (run node scripts/techtalk.mjs after changing an article)', () => {
  const {files, stale} = build();
  for (const [file, text] of files) assert.ok(existsSync(file) && readFileSync(file, 'utf8') === text, file);
  assert.deepEqual(stale, []);
});

test('drafts never reach the website', () => {
  const {list} = build(), drafts = readdirSync(new URL('content/techtalk/', root)).filter(f => f.endsWith('.md') && f !== 'README.md')
    .map(f => toArticle(read('content/techtalk/' + f), f)).filter(a => a.status === 'draft');
  assert.ok(list.every(a => a.status === 'published'));
  const dirs = readdirSync(new URL('techhub/techtalk/', root), {withFileTypes: true}).filter(d => d.isDirectory() && !['topic', 'page'].includes(d.name)).map(d => d.name);
  assert.deepEqual(dirs.sort(), list.map(a => a.slug).sort());
  for (const a of drafts) for (const f of ['sitemap.xml', 'js/tech-hub-menu.js', 'js/site-guide.js', 'techhub/techtalk/index.html', 'techhub/techtalk/feed.xml'])
    assert.ok(!read(f).includes(`/techtalk/${a.slug}/`), `${a.slug} in ${f}`);
});

test('an empty feed is kept out of search results and says the articles are coming', () => {
  const s = feedPage([]);
  assert.match(s, /name="robots" content="noindex, follow"/);
  assert.match(s, /first articles are on the way/);
  assert.equal(sitemapLines([]), '\n  ');
});

test('a published article has one canonical, a full share card and valid structured data', () => {
  const s = articlePage(published, [published]);
  const one = re => { const m = [...s.matchAll(re)]; assert.equal(m.length, 1, String(re)); return m[0][1]; };
  assert.equal(one(/<link rel="canonical" href="([^"]+)"/g), 'https://prajapatijaishi.com.np/techhub/techtalk/sample-how-techtalk-works/');
  assert.equal(one(/property="og:type" content="([^"]+)"/g), 'article');
  assert.equal(one(/property="og:title" content="([^"]+)"/g), published.title);
  for (const k of ['description', 'url', 'image:width', 'image:height', 'image:alt']) one(new RegExp(`property="og:${k}" content="([^"]+)"`, 'g'));
  const img = one(/property="og:image" content="([^"]+)"/g);
  assert.ok(existsSync(new URL(new URL(img).pathname.slice(1), root)), img);
  assert.ok(!s.includes('noindex'));
  const ld = [...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  const post = ld.find(x => x['@type'] === 'BlogPosting');
  assert.equal(post.headline, published.title); assert.equal(post.datePublished, '2026-12-29'); assert.equal(post.author.name, 'Prajapati Jaishi');
  assert.match(s, /<aside class="tt-readmore"[\s\S]*docs\.oracle\.com/);
  assert.match(s, /<\/details><\/div>\s*<script src="\/js\/tech-hub-menu\.js/);
  assert.match(articlePage(published, [published], {draft: true}), /noindex, nofollow[\s\S]*Draft preview/);
});

test('published articles go into the sitemap, the menu and the RSS feed', () => {
  assert.match(sitemapLines([published]), /<loc>https:\/\/prajapatijaishi\.com\.np\/techhub\/techtalk\/sample-how-techtalk-works\/<\/loc><lastmod>2026-12-29</);
  assert.match(menuLines([published]), /\['\/techhub\/techtalk\/topic\/ai\/', 'AI'\]/);
  assert.match(guideLines([{...published, title: "It's \\ fine"}]), /'It\\'s \\\\ fine'/);
  assert.match(guideLines([published]), /\['\/techhub\/techtalk\/sample-how-techtalk-works\/', 'Sample: what/);
  assert.match(rss([published]), /<item><title>Sample: what a TechTalk article looks like<\/title>/);
});

test('article text cannot add scripts or unsafe links', () => {
  assert.equal(inline('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.ok(!inline('[x](javascript:alert(1))').includes('<a'));
  assert.equal(inline('[x](https://a.example/?q="b")'), 'x');
  assert.match(inline('[docs](https://docs.oracle.com/x)'), /^<a href="https:\/\/docs\.oracle\.com\/x" rel="noopener">docs<\/a>$/);
  assert.equal(inline('`<b>` and **bold**'), '<code>&lt;b&gt;</code> and <strong>bold</strong>');
  assert.equal(markdown('## Hi\n\n## Hi'), '<h2 id="hi">Hi</h2>\n<h2 id="hi-2">Hi</h2>');
  assert.equal(markdown('```\n<x> & y\n```'), '<pre><code>&lt;x&gt; &amp; y</code></pre>');
  assert.equal(markdown('- a\n- b\n\n1. c'), '<ul><li>a</li><li>b</li></ul>\n<ol><li>c</li></ol>');
});

test('a mistake in an article file is explained', () => {
  const bad = (from, to) => assert.throws(() => toArticle(sample.replace(from, to), 'x.md'));
  bad('status: draft', 'status: live');
  bad('date: 2026-12-29', 'date: 29/12/2026');
  bad('  - Oracle Database documentation | https://docs.oracle.com/en/database/oracle/oracle-database/index.html', '  - Oracle docs http://docs.oracle.com');
  bad('category: AI\n', '');
  assert.throws(() => toArticle(sample, 'Bad Name.md'), /small letters/);
});

test('every article sits in a category, and each category with articles has its own page in the feed, menu and sitemap', () => {
  const {list} = build();
  for (const a of list) assert.ok(CATEGORIES.some(c => c.name === a.category), a.slug);
  const feed = read('techhub/techtalk/index.html'), menu = read('js/tech-hub-menu.js'), sitemap = read('sitemap.xml');
  for (const c of CATEGORIES) {
    const n = list.filter(a => a.category === c.name).length, path = `techhub/techtalk/topic/${c.slug}/index.html`;
    assert.equal(existsSync(new URL(path, root)), n > 0, c.name);
    if (!n) continue;
    const page = read(path);
    let cards = 0;
    for (let i = 1; i <= Math.ceil(n / 5); i++) cards += (read(i === 1 ? path : `techhub/techtalk/topic/${c.slug}/page/${i}/index.html`).match(/<article class="tt-card[ "]/g) || []).length;
    assert.equal(cards, n, c.name);
    assert.match(page, new RegExp(`<a href="/techhub/techtalk/topic/${c.slug}/" aria-current="page">`));
    assert.ok(feed.includes(`href="/techhub/techtalk/topic/${c.slug}/"`) && menu.includes(`'/techhub/techtalk/topic/${c.slug}/'`) && sitemap.includes(`/techhub/techtalk/topic/${c.slug}/</loc>`), c.name);
  }
});

test('lists show 5 posts a page, newest first, with page numbers and Next', () => {
  const {list} = build(), pages = Math.ceil(list.length / PER_PAGE), first = read('techhub/techtalk/index.html');
  assert.equal(PER_PAGE, 5);
  assert.equal((first.match(/<article class="tt-card[ "]/g) || []).length, Math.min(5, list.length));
  assert.equal((first.match(/<a class="tt-link"/g) || []).length, 1, 'only the newest post shows in full');
  assert.equal((first.match(/<article class="tt-card tt-short">/g) || []).length, Math.min(5, list.length) - 1, 'the rest are short');
  assert.match(first, /<i>See more<\/i>/);
  assert.ok(first.includes(`href="/techhub/techtalk/${list[0].slug}/"`), 'the newest post is on page 1');
  if (pages < 2) return;
  assert.match(first, /<nav class="tt-pages"[^>]*>.*rel="next"/);
  assert.ok(!first.includes('rel="prev"'));
  const last = read(`techhub/techtalk/page/${pages}/index.html`);
  assert.match(last, /rel="prev"/); assert.ok(!/<a [^>]*rel="next"/.test(last));
  assert.match(last, new RegExp(`<link rel="canonical" href="https://prajapatijaishi.com.np/techhub/techtalk/page/${pages}/">`));
  assert.ok(last.includes(`href="/techhub/techtalk/${list[list.length - 1].slug}/"`), 'the oldest post is on the last page');
  assert.ok(!existsSync(new URL(`techhub/techtalk/page/${pages + 1}/index.html`, root)));
});

test('the Tech Hub page shows the three newest posts above the headlines from other sites, and each list page has its side column', () => {
  const hub = read('techhub/index.html');
  assert.ok(hub.indexOf('<section class="th-tt"') > -1 && hub.indexOf('<section class="th-tt"') < hub.indexOf('id="headlines"'), 'TechTalk comes before the outside headlines');
  assert.equal((hub.match(/class="th-tt-item"/g) || []).length, 3);
  assert.match(hub, /Headlines from around the web/);
  assert.equal(latestLines([]), '\n');
  assert.match(read('js/tech-hub-menu.js'), /\['\/techhub\/', 'Headlines from the web'\]/);
  for (const f of ['techhub/techtalk/index.html', 'techhub/techtalk/page/2/index.html', 'techhub/techtalk/topic/ai/index.html']) {
    const page = read(f);
    assert.ok(page.indexOf('<aside class="tt-side"') > page.indexOf('</main>'), `${f}: the side column comes after the posts`);
    assert.match(page, /href="\/techhub\/">See today’s headlines<\/a>/);
  }
});
