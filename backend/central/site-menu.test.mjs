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

test('every app page has the Apps side menu, which lists every app on the home page', () => {
  const js = readFileSync(root + 'js/apps-menu.js', 'utf8'), menu = [...js.matchAll(/\['(\/apps\/[^']+)', '/g)].map(m => m[1]);
  const home = readFileSync(root + 'index.html', 'utf8').match(/<section class="band apps" id="apps">[\s\S]*?<\/section>/)[0];
  assert.deepEqual(menu, [...home.matchAll(/class="pi-entry" href="([^"]+)"/g)].map(m => m[1]));
  assert.match(readFileSync(root + 'index.html', 'utf8'), /id="sheet">\s*<div class="sitebar"[\s\S]*?<\/details><\/div><script src="\/js\/apps-menu\.js/);
  for (const h of menu.filter(h => h !== '/apps/prazinvest/')) {
    const s = readFileSync(root + h.slice(1) + 'index.html', 'utf8');
    assert.match(s, /<\/details><\/div><script src="\/js\/apps-menu\.js\?v=\d+"><\/script>/, h);
    assert.match(s, /href="\/css\/apps-menu\.css/, h);
  }
});

test('PrazInvest lists the share market calculators, and Break time has its one Playtime row', () => {
  const home = readFileSync(root + 'index.html', 'utf8'), links = s => [...s.matchAll(/href="(\/apps\/[^"#]+)"/g)].map(m => m[1]);
  const market = links(home.match(/<h3>Share market<\/h3>[\s\S]*?<\/details>/)[0]).filter(h => h !== '/apps/prazinvest/');
  const foot = p => readFileSync(root + p + 'index.html', 'utf8').match(/<footer class="foot">(<nav.*?<\/nav>)/)[1];
  for (const p of other) assert.equal(foot(p), foot(other[0]), p); // the same footer links on every PrazInvest page
  assert.deepEqual(links(readFileSync(root + 'apps/prazinvest/index.html', 'utf8').match(/<div class="calcs">.*?<\/div>/)[0]), market);
  assert.deepEqual(links(home.match(/<nav class="bt-play"[\s\S]*?<\/nav>/)[0]), ['/apps/gully-cricket/', '/apps/ludo/', '/apps/chess/']);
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
  const hidden = ['404.html', 'watch/', ...skip.filter(x => x !== 'marketplace/')];
  const want = pages.filter(p => !hidden.some(x => p.startsWith(x))).map(p => '/' + p.replace(/index\.html$/, ''));
  assert.deepEqual(want.filter(p => !site.all.includes(p)), []);
  for (const p of site.all) { const f = p.split('#')[0].slice(1); assert.ok(existsSync(root + (f.endsWith('.html') ? f : f + 'index.html')), p); }
  for (const p of site.all) for (const q of ['how do I use this', 'rman backup data guard', 'cricket ludo chess ipo']) assert.ok(site.context(q, '', p).length <= 4000, p);
  assert.match(site.context('want to play cricket'), /\* Gully Cricket \/apps\/gully-cricket\/: .*glowing ring/);
  const go = (answer, question) => site.split(answer, question).go;
  assert.deepEqual(site.split('On the way.\nGO: /apps/ludo/', 'want to play ludo'), { go: '/apps/ludo/', link: '/apps/ludo/', text: 'On the way.' });
  assert.equal(go('Sure, GO: /apps/ludo.', 'can you take me to ludo?'), '/apps/ludo/');
  assert.equal(go('Roll a 6. GO: /apps/ludo/', 'how do I play ludo'), ''); // a question gets a link, not a jump
  assert.deepEqual(site.split('Here.\nGO: /made-up/', 'open it'), { go: '', link: '', text: 'Here.' });
});
