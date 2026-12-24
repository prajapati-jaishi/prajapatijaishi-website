import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const rows = [...read('techhub/index.html').matchAll(/<a class="th-row" data-topic="([a-z]+)" href="([^"]+)"/g)]
  .map(([, topic, href]) => ({topic, path: new URL(href, 'https://x/techhub/').pathname.slice(1)}));

test('Tech Hub lists every guide once, under a topic that has a tab', () => {
  const guides = [...readdirSync(new URL('techhub/', root)).map(n => 'techhub/' + n),
    ...readdirSync(new URL('oracle/', root)).map(n => `oracle/${n}/index.html`)]
    .filter(p => p.endsWith('.html') && existsSync(new URL(p, root)) && read(p).includes('<body class="guide">'));
  assert.ok(guides.length >= 15);
  assert.deepEqual(rows.map(r => r.path).sort(), guides.sort());
  const tabs = [...read('techhub/index.html').matchAll(/<button type="button" data-topic="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual([...new Set(rows.map(r => r.topic))].sort(), tabs.sort());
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
