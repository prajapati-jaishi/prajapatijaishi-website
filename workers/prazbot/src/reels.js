// Break time reels: trending YouTube Shorts from official channels, by topic.
// Reads each channel's public Shorts feed (no API key), ranks by views per hour, keeps the top 10 per topic.
// All other requests go to the PrazBot worker unchanged.
import prazbot from './index.js';

export const TOPICS = {
  nepal: ['UC3yDoaqQzOd1bNP74ZrGPTA'],
  cricket: ['UCt2JXOLNxqry7B_4rRZME3Q', 'UCkd4takjjF1EGD1TKIK2QiA', 'UCkBY0aHJP9BwjZLDYxAQrKg'],
  football: ['UCZ7wY7MRDSygp63HIEfdQZA', 'UCpcTrCXblq78GZrTUTLWeBw', 'UCG5qGWdu8nIRZqJ_GgDwQ-w', 'UCyGa1YEx9ST66rYrJTGIKOw'],
  funny: ['UCRijo3ddMTht_IHyNSNXpNQ', 'UCkAGrHCLFmlK3H2kd6isipg', 'UCq8DICunczvLuJJq414110A'],
  ai: ['UCBJycsmduvYEL83R_U4JriQ', 'UCbfYPyITQ-7l4upoX8nvctg', 'UCXuqSBlHAE6Xw-yeJA0Tunw'],
  shares: ['UCrp_UI8XtuYfpiqluWLD7Lw', 'UCIALMKvObZNtJ6AmdCLP7Lg', 'UCEAZeUIeJs0IjQiqTCdVSIg']
};
const PER_TOPIC = 10;
const ALLOWED = /^https:\/\/(www\.)?prajapatijaishi\.com\.np$|^https:\/\/prajapati-jaishi\.github\.io$|^https:\/\/prazbot\.prajapatijaishi\.workers\.dev$|^http:\/\/localhost(:\d+)?$/;

const unxml = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export function parseFeed(xml) {
  const channel = unxml((xml.match(/<author>\s*<name>([^<]*)<\/name>/) || [])[1] || '');
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1],
    title: unxml((e.match(/<title>([^<]*)<\/title>/) || [])[1] || ''),
    channel: unxml((e.match(/<name>([^<]*)<\/name>/) || [])[1] || channel),
    published: (e.match(/<published>([^<]+)<\/published>/) || [])[1],
    views: +((e.match(/<media:statistics views="(\d+)"/) || [])[1] || 0)
  })).filter(v => v.id);
}

async function feed(id) {
  const tries = [`playlist_id=UUSH${id.slice(2)}`, `channel_id=${id}`];
  const status = [];
  for (const q of tries) {
    try {
      // Only good answers are cached; a failed one is asked again next time.
      const r = await fetch('https://www.youtube.com/feeds/videos.xml?' + q, { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 1800, '300-599': -1 } } });
      status.push(`${r.status} ${r.headers.get('cf-cache-status') || ''}`.trim());
      if (!r.ok) continue;
      const items = parseFeed(await r.text());
      if (items.length) return { items, shorts: q.startsWith('playlist'), status };
    } catch { status.push('error'); }
  }
  return { items: [], shorts: false, status };
}

export function rank(items, now = Date.now()) {
  const score = v => v.views / Math.pow(Math.max(1, (now - Date.parse(v.published)) / 36e5) + 2, 0.9);
  // Newest first in steps: the last 3 days, then the last 2 weeks, then anything. Older hits only fill the places left over.
  const step = v => { const days = (now - Date.parse(v.published)) / 864e5; return days < 3 ? 0 : days < 14 ? 1 : 2; };
  // At most 4 per channel, so one channel can't fill a topic.
  const seen = {};
  return [...items].sort((a, b) => step(a) - step(b) || score(b) - score(a)).filter(v => (seen[v.channel] = (seen[v.channel] || 0) + 1) <= 4).slice(0, PER_TOPIC);
}

// When YouTube refuses a whole topic, show the last good list, kept in KV (rewritten at most every 30 minutes).
async function lastGood(out, env, ctx) {
  if (!env.LIVE) return;
  const old = (await env.LIVE.get('reels', 'json').catch(() => null)) || {}, now = Date.now();
  let changed = false;
  for (const t of Object.keys(out)) {
    if (!out[t].length) out[t] = old[t]?.items || [];
    else if (!(now - old[t]?.at < 18e5)) { old[t] = { at: now, items: out[t] }; changed = true; }
  }
  if (changed) { const save = env.LIVE.put('reels', JSON.stringify(old)).catch(() => {}); ctx?.waitUntil ? ctx.waitUntil(save) : await save; }
}

async function reels(origin, topic, debug, env, ctx) {
  const names = topic && TOPICS[topic] ? [topic] : Object.keys(TOPICS);
  const out = {}, src = {};
  await Promise.all(names.map(async t => {
    const feeds = await Promise.all(TOPICS[t].map(feed));
    if (debug) feeds.forEach((f, i) => { src[TOPICS[t][i]] = { channel: f.items[0]?.channel || null, count: f.items.length, shorts: f.shorts, status: f.status }; });
    out[t] = rank(feeds.flatMap(f => f.items.map(v => ({ ...v, short: f.shorts }))));
  }));
  await lastGood(out, env, ctx);
  const allow = ALLOWED.test(origin) ? origin : 'https://prajapatijaishi.com.np';
  return new Response(JSON.stringify({ updated: new Date().toISOString(), topics: out, ...(debug ? { sources: src } : {}) }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=900', 'Access-Control-Allow-Origin': allow, Vary: 'Origin' }
  });
}


// Live now: the owner's own channel list, kept in Workers KV (env.LIVE) so every visitor sees it.
// Only the owner's admin account can add or remove: see `admin` at the end of this file.
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'CONSENT=YES+1; SOCS=CAI' };
const CH_ID = /^UC[\w-]{22}$/;

async function page(url, ttl = 120) {
  const r = await fetch(url, { headers: UA, cf: { cacheTtl: ttl, cacheEverything: true } });
  return r.ok ? r.text() : '';
}

// Turn any YouTube link (channel, @handle, video, live, Short) into a channel ID.
export async function channelFrom(input) {
  let s = String(input || '').trim();
  if (CH_ID.test(s)) return s;
  if (/^@[\w.-]{3,30}$/.test(s)) s = 'https://www.youtube.com/' + s;
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch { return null; }
  const host = u.hostname.replace(/^(www|m)\./, '');
  if (host !== 'youtube.com' && host !== 'youtu.be') return null;
  const m = u.pathname.match(/^\/channel\/(UC[\w-]{22})/);
  if (m) return m[1];
  let url;
  if (/^\/(@[\w.-]+|c\/[\w.-]+|user\/[\w.-]+)/.test(u.pathname)) url = 'https://www.youtube.com' + u.pathname.match(/^\/(@[\w.-]+|c\/[\w.-]+|user\/[\w.-]+)/)[0];
  else {
    const v = host === 'youtu.be' ? u.pathname.slice(1, 12) : (u.searchParams.get('v') || (u.pathname.match(/^\/(?:live|shorts|embed)\/([\w-]{11})/) || [])[1]);
    if (!v) return null;
    url = 'https://www.youtube.com/watch?v=' + v;
  }
  const html = await page(url, 86400);
  const id = (html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) || html.match(/"(?:externalId|channelId)":"(UC[\w-]{22})"/) || [])[1];
  return id || null;
}

// Name and newest upload from the channel's public feed. The page plays the channel's
// current live stream through YouTube's own live_stream embed, which YouTube keeps up to date.
async function liveState(id) {
  const rss = await page(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, 600);
  const feed = parseFeed(rss);
  const name = unxml((rss.match(/<title>([^<]*)<\/title>/) || [])[1] || '') || feed[0]?.channel || '';
  return { id, name, latest: feed[0] ? { id: feed[0].id, title: feed[0].title } : null };
}

async function readList(env) { return (await env.LIVE?.get('channels', 'json')) || []; }

async function live(request, env, origin, owner = false) {
  const allow = ALLOWED.test(origin) ? origin : 'https://prajapatijaishi.com.np';
  const reply = (obj, status = 200, cache = 'no-store') => new Response(status === 204 ? null : JSON.stringify(obj), { status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': cache, 'Access-Control-Allow-Origin': allow, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET', Vary: 'Origin' } });
  if (request.method === 'OPTIONS') return reply(null, 204);
  if (!env.LIVE) return reply({ error: 'Live list storage is not set up.' }, 503);
  const list = await readList(env);
  if (request.method === 'GET') return reply({ channels: await Promise.all(list.map(liveState)) });
  if (request.method !== 'POST' || !owner) return reply({ error: 'Not found' }, 404);
  let body; try { body = await request.json(); } catch { return reply({ error: 'Bad request.' }, 400); }
  if (body.action === 'remove') {
    await env.LIVE.put('channels', JSON.stringify(list.filter(id => id !== body.id)));
  } else if (body.action === 'add') {
    const id = await channelFrom(body.url);
    if (!id) return reply({ error: 'Couldn\u2019t find a YouTube channel in that link. Paste the channel\u2019s page link, like youtube.com/@ICC.' }, 400);
    if (!list.includes(id)) { if (list.length >= 30) return reply({ error: 'The list is full (30 channels).' }, 400); list.unshift(id); }
    await env.LIVE.put('channels', JSON.stringify(list));
  } else return reply({ error: 'Bad request.' }, 400);
  const now = await readList(env);
  return reply({ channels: await Promise.all(now.map(liveState)) });
}

// watch.prajapatijaishi.com.np: share links. Gives link previews (WhatsApp, Facebook, X) the video's own
// picture and title, then sends people on to the watch page on the main site.
const SITE = 'https://prajapatijaishi.com.np';
const OG_DEFAULT = SITE + '/img/break-time-og.jpg';
const attr = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

async function oembed(url) {
  try {
    const r = await fetch(url, { headers: UA, cf: { cacheTtl: 86400, cacheEverything: true } });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export async function watchPage(url) {
  const q = url.searchParams;
  const y = q.get('y'), t = q.get('t'), c = q.get('c');
  let title = (q.get('n') || '').slice(0, 120), image = OG_DEFAULT, tall = false;
  if (y && /^[\w-]{11}$/.test(y)) {
    image = `https://i.ytimg.com/vi/${y}/hqdefault.jpg`;
    if (!title) title = (await oembed(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + y)}`))?.title || '';
  } else if (t && /^\d{8,25}$/.test(t)) {
    const o = await oembed(`https://www.tiktok.com/oembed?url=${encodeURIComponent('https://www.tiktok.com/@/video/' + t)}`);
    if (o?.thumbnail_url) { image = o.thumbnail_url; tall = true; }
    if (!title) title = o?.title || '';
  } else if (c && CH_ID.test(c)) {
    const latest = parseFeed(await page(`https://www.youtube.com/feeds/videos.xml?channel_id=${c}`, 600))[0];
    if (latest) image = `https://i.ytimg.com/vi/${latest.id}/hqdefault.jpg`;
    if (!title) title = (latest?.channel ? latest.channel + ' ' : '') + 'live on Break time';
  }
  title = title || 'Watch this on Break time';
  const target = SITE + '/watch/' + url.search;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${attr(title)}</title><meta name="robots" content="noindex">
<meta property="og:type" content="video.other"><meta property="og:site_name" content="Prajapati Jaishi · Break time">
<meta property="og:title" content="${attr(title)}"><meta property="og:description" content="Watch on Break time at prajapatijaishi.com.np">
<meta property="og:image" content="${attr(image)}">${tall ? '' : '<meta property="og:image:width" content="480"><meta property="og:image:height" content="360">'}
<meta property="og:url" content="${attr(url.href)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${attr(image)}">
<link rel="canonical" href="${attr(target)}"><script>location.replace(${JSON.stringify(target).replace(/</g, '\\u003c')})</script>
<style>body{font:18px system-ui;background:#061a4a;color:#fff;display:grid;place-items:center;min-height:90vh;text-align:center}a{color:#f5b700}</style></head>
<body><p>Opening the video…<br><a href="${attr(target)}">Tap here if it doesn't open</a></p></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

// Saved videos (Break time "My list"): kept in the same KV store for every visitor; only the owner's admin account can add or remove.
const FB = /^https:\/\/(www\.|m\.|web\.)?(facebook\.com|fb\.watch)\/[^\s"<>]{1,400}$/;
export function cleanItem(it) {
  if (!it || typeof it !== 'object') return null;
  const n = String(it.n || 'Video').slice(0, 40), t = String(it.t || '').slice(0, 20);
  let o = null;
  if (it.k === 'video' && /^[\w-]{11}$/.test(it.v)) o = { k: 'video', v: it.v, tall: !!it.tall };
  else if (it.k === 'tiktok' && /^\d{8,25}$/.test(it.v)) o = { k: 'tiktok', v: it.v, u: 'https://www.tiktok.com/@/video/' + it.v, tall: true };
  else if (it.k === 'fb' && FB.test(it.u)) o = { k: 'fb', u: it.u, tall: !!it.tall };
  else if (it.k === 'list' && /^[\w-]{10,64}$/.test(it.list)) o = { k: 'list', list: it.list };
  else if (it.k === 'live' && CH_ID.test(it.id)) o = { k: 'live', id: it.id };
  return o && { ...o, n, t, sid: crypto.randomUUID().slice(0, 8) };
}

async function saved(request, env, origin, owner = false) {
  const allow = ALLOWED.test(origin) ? origin : 'https://prajapatijaishi.com.np';
  const reply = (obj, status = 200) => new Response(status === 204 ? null : JSON.stringify(obj), { status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': allow, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET', Vary: 'Origin' } });
  if (request.method === 'OPTIONS') return reply(null, 204);
  if (!env.LIVE) return reply({ error: 'Storage is not set up.' }, 503);
  const items = (await env.LIVE.get('saved', 'json')) || [];
  if (request.method === 'GET') return reply({ items });
  if (request.method !== 'POST' || !owner) return reply({ error: 'Not found' }, 404);
  let body; try { body = await request.json(); } catch { return reply({ error: 'Bad request.' }, 400); }
  let next;
  if (body.action === 'remove') next = items.filter(i => i.sid !== body.sid);
  else if (body.action === 'add') {
    const it = cleanItem(body.item);
    if (!it) return reply({ error: 'That video link can\u2019t be saved.' }, 400);
    if (items.length >= 100) return reply({ error: 'The list is full (100 videos). Remove one first.' }, 400);
    next = [it, ...items];
  } else return reply({ error: 'Bad request.' }, 400);
  await env.LIVE.put('saved', JSON.stringify(next));
  return reply({ items: next });
}

// Private entry for the praz-central Worker, which checks the signed-in admin account first.
// Only a service binding can reach it; the public address serves the default export below.
export const admin = {
  fetch(request, env) {
    return (new URL(request.url).pathname === '/live' ? live : saved)(request, env, SITE, true);
  }
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === 'watch.prajapatijaishi.com.np') return url.pathname === '/' ? watchPage(url) : Response.redirect(SITE + '/#breaktime', 302);
    if (url.pathname === '/saved') return saved(request, env, request.headers.get('Origin') || '');
    if (url.pathname === '/live') return live(request, env, request.headers.get('Origin') || '');
    if (request.method === 'GET' && url.pathname === '/reels') return reels(request.headers.get('Origin') || '', url.searchParams.get('topic'), url.searchParams.has('debug'), env, ctx);
    return prazbot.fetch(request, env, ctx);
  }
};
