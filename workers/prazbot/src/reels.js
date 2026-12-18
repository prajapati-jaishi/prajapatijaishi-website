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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/reels') return reels(request.headers.get('Origin') || '', url.searchParams.get('topic'), url.searchParams.has('debug'));
    return prazbot.fetch(request, env, ctx);
  }
};
