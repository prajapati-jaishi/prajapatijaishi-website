import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const rows = [...read('techhub/index.html').matchAll(/<a class="th-row" data-topic="([a-z]+)" href="([^"]+)"/g)]
  .map(([, topic, href]) => ({topic, path: new URL(href, 'https://x/techhub/').pathname.slice(1)}));
const menu = [...read('js/tech-hub-menu.js').matchAll(/\['(\/[^']*)', '/g)].map(m => m[1]);

test('Tech Hub lists every guide once, under a topic the side menu has', () => {
  const guides = [...readdirSync(new URL('techhub/', root)).map(n => 'techhub/' + n),
    ...readdirSync(new URL('oracle/', root)).map(n => `oracle/${n}/index.html`)]
    .filter(p => p.endsWith('.html') && existsSync(new URL(p, root)) && read(p).includes('<body class="guide">'));
  assert.ok(guides.length >= 15);
  assert.deepEqual(rows.map(r => r.path).sort(), guides.sort());
  for (const topic of new Set(rows.map(r => r.topic))) assert.ok(menu.includes(`/techhub/#${topic}`), topic);
});

test('guides have what the search and the contents list read', () => {
  for (const {path} of rows) {
    const s = read(path), ids = [...s.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
    assert.match(s, /<article class="post">/, path);
    assert.match(s, /tech-hub\.css/, path); assert.match(s, /guide\.js/, path);
    assert.equal(new Set(ids).size, ids.length, path);
    for (const [, id] of (s.match(/<nav class="toc"[\s\S]*?<\/nav>/)?.[0] || '').matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), path + '#' + id);
    assert.ok(!s.includes('<details class="qa">'), path + ': a question has no id to link to');
  }
});

test('every side menu entry opens a page that shows the menu', () => {
  assert.ok(menu.length > 10);
  for (const href of menu) {
    const [path, hash] = href.slice(1).split('#'), file = path.endsWith('.html') ? path : path + 'index.html';
    assert.ok(existsSync(new URL(file, root)), href);
    const s = read(file);
    if (path.startsWith('apps/')) continue; // the everyday tools keep their own menu
    assert.match(s, /<\/details><\/div>\s*<script src="\/js\/tech-hub-menu\.js/, href);
    if (hash) assert.ok(s.includes(`id="${hash}"`) || rows.some(r => r.topic === hash) || s.includes(`data-door="${hash}"`), href);
  }
});

test('Tech Hub and its side menu list the same everyday tools', () => {
  const listed = [...read('techhub/index.html').matchAll(/data-door="everyday-tools" href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(listed, menu.filter(h => h.startsWith('/apps/')));
  assert.ok(listed.length >= 6);
});

test('every Oracle guide is in the side menu under Oracle', () => {
  for (const {path} of rows.filter(r => r.topic === 'oracle')) assert.ok(menu.includes('/' + path.replace(/index\.html$/, '')), path);
});
