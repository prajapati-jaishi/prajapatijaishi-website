// Break time reels: trending YouTube Shorts from official channels, by topic.
// Reads each channel's public Shorts feed (no API key), ranks by views per hour, keeps the top 10 per topic.
// All other requests go to the PrazBot worker unchanged.
import prazbot from './index.js';

export const TOPICS = {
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
  for (const q of tries) {
    try {
      const r = await fetch('https://www.youtube.com/feeds/videos.xml?' + q, { cf: { cacheTtl: 1800, cacheEverything: true } });
      if (!r.ok) continue;
      const items = parseFeed(await r.text());
      if (items.length) return { items, shorts: q.startsWith('playlist') };
    } catch {}
  }
  return { items: [], shorts: false };
}

export function rank(items, now = Date.now()) {
  const score = v => v.views / Math.pow(Math.max(1, (now - Date.parse(v.published)) / 36e5) + 2, 0.9);
  const fresh = items.filter(v => now - Date.parse(v.published) < 14 * 864e5);
  const pool = fresh.length >= PER_TOPIC ? fresh : items;
  // At most 4 per channel, so one channel can't fill a topic.
  const seen = {};
  return pool.sort((a, b) => score(b) - score(a)).filter(v => (seen[v.channel] = (seen[v.channel] || 0) + 1) <= 4).slice(0, PER_TOPIC);
}

async function reels(origin, topic, debug) {
  const names = topic && TOPICS[topic] ? [topic] : Object.keys(TOPICS);
  const out = {}, src = {};
  await Promise.all(names.map(async t => {
    const feeds = await Promise.all(TOPICS[t].map(feed));
    if (debug) feeds.forEach((f, i) => { src[TOPICS[t][i]] = { channel: f.items[0]?.channel || null, count: f.items.length, shorts: f.shorts }; });
    out[t] = rank(feeds.flatMap(f => f.items.map(v => ({ ...v, short: f.shorts }))));
  }));
  const allow = ALLOWED.test(origin) ? origin : 'https://prajapatijaishi.com.np';
  return new Response(JSON.stringify({ updated: new Date().toISOString(), topics: out, ...(debug ? { sources: src } : {}) }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=900', 'Access-Control-Allow-Origin': allow, Vary: 'Origin' }
  });
}


// Live now: the owner's own channel list, kept in Workers KV (env.LIVE) so every visitor sees it.
// Adding or removing needs the passcode in the LIVE_PASS secret.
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

async function live(request, env, origin) {
  const allow = ALLOWED.test(origin) ? origin : 'https://prajapatijaishi.com.np';
  const reply = (obj, status = 200, cache = 'no-store') => new Response(status === 204 ? null : JSON.stringify(obj), { status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': cache, 'Access-Control-Allow-Origin': allow, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', Vary: 'Origin' } });
  if (request.method === 'OPTIONS') return reply(null, 204);
  if (!env.LIVE) return reply({ error: 'Live list storage is not set up.' }, 503);
  const list = await readList(env);
  if (request.method === 'GET') return reply({ channels: await Promise.all(list.map(liveState)) }, 200, 'public, max-age=60');
  if (request.method !== 'POST') return reply({ error: 'Not found' }, 404);
  let body; try { body = await request.json(); } catch { return reply({ error: 'Bad request.' }, 400); }
  if (!env.LIVE_PASS || body.pass !== env.LIVE_PASS) return reply({ error: 'Wrong passcode.' }, 403);
  if (body.action === 'check') return reply({ ok: true });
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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/live') return live(request, env, request.headers.get('Origin') || '');
    if (request.method === 'GET' && url.pathname === '/reels') return reels(request.headers.get('Origin') || '', url.searchParams.get('topic'), url.searchParams.has('debug'));
    return prazbot.fetch(request, env, ctx);
  }
};
