import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker, { admin, parseFeed, rank } from '../src/reels.js';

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

test('/live keeps the owner list in KV and only the private entry changes it', async () => {
  const store = {};
  const env = { LIVE: { get: async (k) => store[k] ? JSON.parse(store[k]) : null, put: async (k, v) => { store[k] = v; } } };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('<feed><title>ICC</title>' + xml(2).slice(6));
  const post = (body, to = admin) => to.fetch(new Request('https://x.workers.dev/live', { method: 'POST', headers: { Origin: 'https://prajapatijaishi.com.np' }, body: JSON.stringify(body) }), env);
  try {
    assert.equal((await post({ action: 'add', url: 'youtube.com/channel/UCt2JXOLNxqry7B_4rRZME3Q' }, worker)).status, 404);
    assert.equal((await post({ action: 'add', url: 'https://example.com/x' })).status, 400);
    let d = await (await post({ action: 'add', url: 'https://www.youtube.com/channel/UCt2JXOLNxqry7B_4rRZME3Q/live' })).json();
    assert.deepEqual(d.channels.map(c => [c.id, c.name]), [['UCt2JXOLNxqry7B_4rRZME3Q', 'ICC']]);
    assert.equal(d.channels[0].latest.id, 'abcdefghij0');
    d = await (await worker.fetch(new Request('https://x.workers.dev/live'), env)).json();
    assert.equal(d.channels.length, 1);
    d = await (await post({ action: 'remove', id: 'UCt2JXOLNxqry7B_4rRZME3Q' })).json();
    assert.equal(d.channels.length, 0);
    assert.equal((await worker.fetch(new Request('https://x.workers.dev/live', { method: 'OPTIONS' }), env)).status, 204);
  } finally { globalThis.fetch = realFetch; }
});

test('watch subdomain gives the video picture and title, then forwards to the site', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => new Response(JSON.stringify({ title: 'Big <six>', thumbnail_url: 'https://p16.tiktokcdn.com/x.jpg' }));
  try {
    let h = await (await worker.fetch(new Request('https://watch.prajapatijaishi.com.np/?y=dQw4w9WgXcQ&s=1'), {})).text();
    assert.match(h, /og:image" content="https:\/\/i\.ytimg\.com\/vi\/dQw4w9WgXcQ\/hqdefault\.jpg"/);
    assert.match(h, /og:title" content="Big &#60;six&#62;"/);
    assert.match(h, /location\.replace\("https:\/\/prajapatijaishi\.com\.np\/watch\/\?y=dQw4w9WgXcQ&s=1"\)/);
    h = await (await worker.fetch(new Request('https://watch.prajapatijaishi.com.np/?t=6718335390845095173&n=Mine'), {})).text();
    assert.match(h, /og:image" content="https:\/\/p16\.tiktokcdn\.com\/x\.jpg"/);
    assert.match(h, /og:title" content="Mine"/);
    h = await (await worker.fetch(new Request('https://watch.prajapatijaishi.com.np/?f=https%3A%2F%2Fwww.facebook.com%2Freel%2F1'), {})).text();
    assert.match(h, /break-time-og\.jpg/);
  } finally { globalThis.fetch = realFetch; }
});

test('/saved keeps videos for everyone; only the private entry adds and removes', async () => {
  const store = {};
  const env = { LIVE: { get: async (k) => store[k] ? JSON.parse(store[k]) : null, put: async (k, v) => { store[k] = v; } } };
  const post = (body, to = admin) => to.fetch(new Request('https://x.workers.dev/saved', { method: 'POST', body: JSON.stringify(body) }), env);
  assert.equal((await post({ action: 'add', item: { k: 'video', v: 'dQw4w9WgXcQ' } }, worker)).status, 404);
  assert.equal((await post({ action: 'add', item: { k: 'video', v: 'bad' } })).status, 400);
  assert.equal((await post({ action: 'add', item: { k: 'fb', u: 'javascript:alert(1)' } })).status, 400);
  let d = await (await post({ action: 'add', item: { k: 'tiktok', v: '6718335390845095173', n: 'Funny', t: 'TikTok', extra: 'x' } })).json();
  assert.equal(d.items.length, 1);
  assert.equal(d.items[0].u, 'https://www.tiktok.com/@/video/6718335390845095173');
  assert.equal(d.items[0].extra, undefined);
  d = await (await worker.fetch(new Request('https://x.workers.dev/saved'), env)).json();
  assert.equal(d.items[0].n, 'Funny');
  d = await (await post({ action: 'remove', sid: d.items[0].sid })).json();
  assert.equal(d.items.length, 0);
});

test('/reels keeps the last good list when YouTube refuses', async () => {
  const store = {};
  const env = { LIVE: { get: async k => store[k] ? JSON.parse(store[k]) : null, put: async (k, v) => { store[k] = v; } } };
  const realFetch = globalThis.fetch;
  const get = async () => (await (await worker.fetch(new Request('https://x.workers.dev/reels?topic=cricket'), env)).json()).topics.cricket;
  try {
    globalThis.fetch = async () => new Response(xml(6));
    const good = await get();
    globalThis.fetch = async () => new Response('', { status: 429 });
    assert.ok(good.length > 0);
    assert.deepEqual(await get(), good);
  } finally { globalThis.fetch = realFetch; }
});

test('rank puts the last 3 days before an older video, however popular it is', () => {
  const now = Date.parse('2026-12-29T00:00:00Z'), at = days => new Date(now - days * 864e5).toISOString();
  const r = rank([
    { id: 'old', channel: 'A', published: at(20), views: 9e8 }, { id: 'hit', channel: 'A', published: at(6), views: 5e6 },
    { id: 'new', channel: 'B', published: at(1), views: 500 }, { id: 'newer', channel: 'C', published: at(2), views: 9000 }], now);
  assert.deepEqual(r.map(v => v.id), ['newer', 'new', 'hit', 'old']);
});
