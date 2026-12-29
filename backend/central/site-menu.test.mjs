import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync, existsSync} from 'node:fs';

const root = new URL('../../', import.meta.url).pathname;
const other = ['apps/prazinvest/', 'apps/global-portfolio/', 'apps/global-markets/', 'apps/ipo-checker/'];
const skip = ['apps/prazinvest-beta/', 'apps/portfolio/', 'marketplace/', 'apps/gully-cricket-3d/experimental.html', 'apps/gully-cricket-3d/renderer-preview.html'];
const pages = [];
const walk = dir => { for (const n of readdirSync(root + dir)) { const p = dir + n; if (statSync(root + p).isDirectory()) { if (!/^(\.|workers|backend|node_modules)/.test(n)) walk(p + '/'); } else if (p.endsWith('.html')) pages.push(p); } };
walk('');

test('every page outside PrazInvest has the same Home and Menu bar', () => {
  const bar = s => s.match(/<div class="sitebar"[\s\S]*?<\/details><\/div>/)?.[0], want = bar(readFileSync(root + 'index.html', 'utf8'));
  assert.ok(want);
  const home = readFileSync(root + 'index.html', 'utf8').match(/<div class="sitebar"[\s\S]*?<\/details><\/div>/g);
  assert.equal(home.length, 2); assert.equal(home[1], want); // opening screen and the sections over it
  for (const p of pages.filter(p => ![...other, ...skip].some(x => p.startsWith(x)))) {
    const s = readFileSync(root + p, 'utf8');
    assert.equal(bar(s), want, p); assert.ok(!s.includes('<header class="top">'), p);
    assert.match(s, /href="\/css\/site-menu\.css/, p); assert.match(s, /src="\/js\/site-menu\.js/, p);
  }
  for (const [, h] of want.matchAll(/href="\/([^"#]*)["#]/g)) assert.ok(existsSync(root + h + 'index.html'), h);
});

const appLinks = s => [...s.matchAll(/['"](\/apps\/[^'"#]+)['"]/g)].map(m => m[1]);

test('every page has the same footer links, and they all exist', () => {
  const nav = s => s.match(/<footer class="sitefoot">[\s\S]*?(<nav[\s\S]*?<\/nav>)/)?.[1], want = nav(readFileSync(root + 'index.html', 'utf8'));
  assert.ok(want);
  for (const [, h] of want.matchAll(/href="\/([^"#]*)["#]/g)) assert.ok(existsSync(root + h + 'index.html'), h);
  const own = ['apps/chess/', 'apps/ludo/', 'apps/explainer-video/', 'watch/']; // no footer, or one about the game
  for (const p of pages.filter(p => ![...other, ...skip, ...own].some(x => p.startsWith(x)))) assert.equal(nav(readFileSync(root + p, 'utf8')), want, p);
});

test('there is no Apps page, and every app page has the side menu', () => {
  for (const p of pages) assert.doesNotMatch(readFileSync(root + p, 'utf8'), /href="(\/|\/index\.html|(\.\.\/)+index\.html)?#apps"[^\n]*>(All apps|Apps|More apps)</, p);
  assert.ok(!readFileSync(root + 'index.html', 'utf8').includes('id="apps"'));
  const menu = appLinks(readFileSync(root + 'js/apps-menu.js', 'utf8'));
  const apps = pages.map(p => '/' + p.replace(/index\.html$/, '')).filter(p => /^\/apps\/[^/]+\/$/.test(p) && ![...other.slice(1), ...skip].includes(p.slice(1)));
  assert.deepEqual([...menu].sort(), apps.sort()); // every app is in the menu
  for (const h of menu.filter(h => h !== '/apps/prazinvest/')) {
    const s = readFileSync(root + h.slice(1) + 'index.html', 'utf8');
    assert.match(s, /<\/details><\/div><script src="\/js\/apps-menu\.js\?v=\d+"><\/script>/, h);
    assert.match(s, /href="\/css\/apps-menu\.css/, h);
  }
});

test('every app can be found in PrazInvest, Break Time or Tech Hub', () => {
  const home = readFileSync(root + 'index.html', 'utf8'), js = readFileSync(root + 'js/apps-menu.js', 'utf8');
  const [market, tools, games] = ['Share market', 'Everyday tools', 'Sports and games'].map(g => appLinks(js.slice(js.indexOf(`['${g}'`)).split(']]]')[0]));
  const invest = readFileSync(root + 'apps/prazinvest/index.html', 'utf8'), foot = p => readFileSync(root + p + 'index.html', 'utf8').match(/<footer class="foot">(<nav.*?<\/nav>)/)[1];
  assert.deepEqual(appLinks(invest.match(/<div class="calcs">.*?<\/div>/)[0]), market.slice(1));
  for (const p of other) assert.equal(foot(p), foot(other[0]), p); // the same footer links on every PrazInvest page
  assert.match(home, /id="sheet">\s*<div class="sitebar"[\s\S]*?<\/details><\/div><script src="\/js\/apps-menu\.js/); // Break time's Playtime side bar
  assert.deepEqual(games, ['/apps/live-scores/', '/apps/gully-cricket/', '/apps/gully-cricket-3d/', '/apps/marriage/', '/apps/ludo/', '/apps/chess/']); // it leaves out the first, linked below the scores
  assert.match(home.match(/<section class="band brk"[\s\S]*$/)[0], /apps\/live-scores\//);
  const hub = ['techhub/index.html', 'js/tech-hub.js', 'js/tech-hub-menu.js'].map(p => readFileSync(root + p, 'utf8')).join('\n');
  for (const h of tools) assert.ok(hub.includes(h), h + ' is missing from Tech Hub');
  assert.ok(hub.includes('everyday-tools'));
});

test('every page except PrazBot has the Ask PrazBot button, and the menu does not repeat it', () => {
  const js = readFileSync(root + 'js/ask-prazbot.js', 'utf8'), hidden = skip.filter(x => x !== 'marketplace/');
  for (const p of pages.filter(p => !hidden.some(x => p.startsWith(x)))) {
    const s = readFileSync(root + p, 'utf8'), app = p.match(/^apps\/([^/]+)\//)?.[1];
    assert.equal((s.match(/<script src="\/js\/ask-prazbot\.js\?v=\d+" defer><\/script>/g) || []).length, app === 'prazbot' ? 0 : 1, p);
    assert.ok(!s.includes('<a href="/apps/prazbot/">PrazBot</a>'), p);
    if (app && app !== 'prazbot') assert.match(js, new RegExp(`'${app}': \\['[^']+', '[^']+', '[^']+'\\]`), p);
  }
});

test('PrazBot\'s guide to the website covers every page and only real ones', async () => {
  globalThis.window = {};
  await import('../../js/site-guide.js');
  const site = globalThis.window.pjSite; delete globalThis.window;
  const hidden = ['404.html', 'admin/', 'watch/', ...skip.filter(x => x !== 'marketplace/')];
  // Page 2, 3… of a TechTalk list is the same list further on, not a page of its own to explain.
  const want = pages.filter(p => !hidden.some(x => p.startsWith(x)) && !/^techhub\/techtalk\/.*page\/\d+\/index\.html$/.test(p)).map(p => '/' + p.replace(/index\.html$/, ''));
  assert.deepEqual(want.filter(p => !site.all.includes(p)), []);
  for (const p of site.all) { const f = p.split('#')[0].slice(1); assert.ok(existsSync(root + (f.endsWith('.html') ? f : f + 'index.html')), p); }
  for (const p of site.all) for (const q of ['how do I use this', 'rman backup data guard', 'cricket ludo chess ipo']) assert.ok(site.context(q, '', p).length <= 4000, p);
  assert.match(site.context('want to play cricket'), /\* Gully Cricket \/apps\/gully-cricket\/: .*glowing ring/);
  const go = (answer, question) => site.split(answer, question).go;
  assert.deepEqual(site.split('On the way.\nGO: /apps/ludo/', 'want to play ludo'), { go: '/apps/ludo/', link: '/apps/ludo/', text: 'On the way.' });
  assert.equal(go('Sure, GO: /apps/ludo.', 'can you take me to ludo?'), '/apps/ludo/');
  assert.equal(go('Roll a 6. GO: /apps/ludo/', 'how do I play ludo'), ''); // a question gets a link, not a jump
  assert.equal(site.split('Try the games. If you want to play now, GO: /apps/ludo/', 'what is here?').text, 'Try the games.');
  assert.deepEqual(site.split('Here.\nGO: /made-up/', 'open it'), { go: '', link: '', text: 'Here.' });
});

test('every page counts its visits once, and the owner\'s traffic page is not counted', () => {
  const hidden = ['admin/', ...skip.filter(x => x !== 'marketplace/')];
  for (const p of pages.filter(p => !hidden.some(x => p.startsWith(x)))) assert.equal((readFileSync(root + p, 'utf8').match(/<script src="\/js\/visits\.js" defer( data-page="\/404")?><\/script>/g) || []).length, 1, p);
  const admin = readFileSync(root + 'admin/index.html', 'utf8');
  assert.ok(!admin.includes('visits.js')); assert.match(admin, /name="robots" content="noindex, nofollow"/);
  assert.ok(!readFileSync(root + 'sitemap.xml', 'utf8').includes('/admin'));
});
