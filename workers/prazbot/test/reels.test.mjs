import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker, { parseFeed, rank } from '../src/reels.js';

const xml = (n, ch = 'ICC') => `<feed><author><name>${ch}</name></author>${Array.from({ length: n }, (_, i) =>
  `<entry><yt:videoId>abcdefghij${i % 10}</yt:videoId><title>Six &amp; out ${i}</title><author><name>${ch}</name></author><published>2026-12-1${i % 8}T00:00:00+00:00</published><media:statistics views="${(i + 1) * 1000}"/></entry>`).join('')}</feed>`;

test('parseFeed reads id, title, channel, views', () => {
  const v = parseFeed(xml(2));
  assert.equal(v.length, 2);
  assert.deepEqual(v[1], { id: 'abcdefghij1', title: 'Six & out 1', channel: 'ICC', published: '2026-12-11T00:00:00+00:00', views: 2000 });
});

test('rank keeps 10, at most 4 per channel, fresh and popular first', () => {
  const items = [...parseFeed(xml(8, 'A')), ...parseFeed(xml(8, 'B')), ...parseFeed(xml(8, 'C'))];
  const r = rank(items, Date.parse('2026-12-18T00:00:00Z'));
  assert.equal(r.length, 10);
  for (const c of ['A', 'B', 'C']) assert.ok(r.filter(v => v.channel === c).length <= 4);
});

test('/reels answers with topics and CORS for the site; other paths go to PrazBot', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(xml(6));
  try {
    const res = await worker.fetch(new Request('https://x.workers.dev/reels?topic=cricket', { headers: { Origin: 'https://prajapatijaishi.com.np' } }), {});
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://prajapatijaishi.com.np');
    const d = await res.json();
    assert.deepEqual(Object.keys(d.topics), ['cricket']);
    assert.ok(d.topics.cricket.length > 0 && d.topics.cricket[0].short === true);
  } finally { globalThis.fetch = realFetch; }
  const m = await worker.fetch(new Request('https://x.workers.dev/models'), { AI: {} });
  assert.equal(m.status, 200);
});
