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
