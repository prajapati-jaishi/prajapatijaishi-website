// Online tables for Ludo and Chess: one Durable Object per table. The server rolls the dice, checks every move, keeps the clocks
// and moves the play credits. A browser only asks. The rules of a table are in apps/shared/table.mjs.
import { DurableObject } from 'cloudflare:workers';
import { Table, TableError } from '../../../apps/shared/table.mjs';
import { member } from '../../../backend/central/member.mjs';
import { Pot } from '../../../backend/central/pot.mjs';

const SITE = 'https://prajapatijaishi.com.np', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', IDLE_MS = 3 * 3600e3, EMPTY_MS = 20 * 60e3;
// Every number below n is equally likely: the top part of the range that does not divide evenly is thrown away.
const below = n => { const top = Math.floor(2 ** 32 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
const digest = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), b => b.toString(16).padStart(2, '0')).join('');
const table = (env, code) => env.TABLES.get(env.TABLES.idFromName(code));

export default {
  async fetch(req, env) {
    const site = env.TEST_ORIGIN || SITE, path = new URL(req.url).pathname;
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'" };
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
    if (path === '/games/health') return reply({ service: 'praz-games', version: 1 });
    if (req.headers.get('Origin') !== site) return reply({ error: 'forbidden' }, 403);
    Object.assign(headers, { 'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const ip = req.headers.get('CF-Connecting-IP') || 'local', limited = async l => l && !(await l.limit({ key: ip })).success;
    if (path === '/games/rooms' && req.method === 'POST') {
      if (await limited(env.CREATE_LIMITER)) return reply({ error: 'slow-down' }, 429);
      const text = await req.text(); if (text.length > 1000) return reply({ error: 'too-big' }, 413);
      let cfg; try { cfg = JSON.parse(text); } catch { return reply({ error: 'bad-request' }, 400); }
      if (!['ludo', 'chess'].includes(cfg?.game)) return reply({ error: 'bad-request' }, 400);
      for (let i = 0; i < 5; i++) { const code = Array.from({ length: 6 }, () => LETTERS[below(LETTERS.length)]).join(''); if (await table(env, code).open(code, cfg)) return reply({ code }, 201); }
      return reply({ error: 'busy' }, 503);
    }
    const ws = path.match(/^\/games\/room\/([A-Za-z0-9]{6})$/);
    if (ws) {
      if (req.headers.get('Upgrade') !== 'websocket') return reply({ error: 'websocket only' }, 426);
      if (await limited(env.JOIN_LIMITER)) return reply({ error: 'slow-down' }, 429); // also stops guessing of room codes
      const user = await member(req, env), h = new Headers({ Upgrade: 'websocket' }); if (user) h.set('X-User', user.id);
      return table(env, ws[1].toUpperCase()).fetch(new Request('https://table/ws', { headers: h }));
    }
    return reply({ error: 'not found' }, 404);
  }
};

export class GameTable extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.rate = new Map(); this.pot = new Pot(ctx.storage, env.CREDITS, '');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      await this.pot.load(); const s = await ctx.storage.get('s'); this.touched = await ctx.storage.get('touched') || 0;
      if (s) { this.t = new Table(this.io(), s); this.t.dirty = false; this.pot.game = s.game; }
      if (this.pot.waiting || (this.pot.open && s?.pot !== this.pot.p.id)) await ctx.storage.setAlarm(Date.now() + 1000); // stopped in the middle of moving credits
    });
  }
  io() { return { now: () => Date.now(), below, kick: pid => { for (const ws of this.sockets(pid)) ws.close(4003, 'removed'); } }; }
  async open(code, cfg) { if (this.t) return false; this.t = Table.create(this.io(), code, cfg); this.pot.game = cfg.game; this.touched = Date.now(); await this.publish(); return true; }

  async fetch(req) {
    const [client, server] = Object.values(new WebSocketPair()), no = (code, why) => { server.accept(); server.close(code, why); return new Response(null, { status: 101, webSocket: client }); };
    if (!this.t) return no(4004, 'no-room');
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (!a?.pid && Date.now() - (a?.at || 0) > 10000) ws.close(4000, 'no-hello'); } // connected but never said who they are
    if (this.ctx.getWebSockets().length > 20) return no(4005, 'full');
    this.ctx.acceptWebSocket(server); server.serializeAttachment({ at: Date.now(), uid: req.headers.get('X-User') || '' });
    return new Response(null, { status: 101, webSocket: client });
  }
  sockets(pid) { return this.ctx.getWebSockets().filter(ws => { const a = ws.deserializeAttachment(); return pid ? a?.pid === pid : !!a?.pid; }); }
  tell(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
  tooFast(pid) { const now = Date.now(), list = (this.rate.get(pid) || []).filter(t => now - t < 5000); list.push(now); this.rate.set(pid, list); return list.length > 40; }

  async webSocketMessage(ws, raw) {
    const a = ws.deserializeAttachment() || {}; if (!this.t) return;
    if (typeof raw !== 'string' || raw.length > 2000) return ws.close(4000, 'too-big');
    let m; try { m = JSON.parse(raw); } catch { return ws.close(4000, 'bad-message'); }
    if (!m || typeof m !== 'object') return;
    try {
      if (!a.pid) return await this.hello(ws, a, m);
      if (this.tooFast(a.pid)) return this.tell(ws, { t: 'err', code: 'slow-down' });
      const t = this.t; if (t.seatOf(a.pid) < 0) return ws.close(4003, 'removed');
      const paid = m.t === 'start' ? await this.collect(a.pid) : null;
      t.handle(a.pid, m); this.touched = Date.now();
      if (paid) Object.assign(t.s, paid);
      if (m.t === 'leave') ws.close(4002, 'left');
      await this.publish();
    } catch (e) {
      const known = e instanceof TableError; if (!known) console.error('table error', e?.stack || e);
      this.tell(ws, { t: 'err', code: known ? e.code : 'server', n: e.names });
      if (!known) { const s = await this.ctx.storage.get('s'); if (s) this.t = new Table(this.io(), s); }
      this.t.dirty = true; await this.publish(); // put the screens right again
    }
  }
  // Everyone at the table pays before the game starts. Nothing else is handled while the database answers.
  async collect(pid) {
    const s = this.t.s; if (!s.fee || pid !== s.host || s.phase === 'play') return null; // the table itself refuses the last two
    this.t.checkStart();
    const id = hex(12), users = s.seats.map(x => x.uid), mark = { pot: id, potFrom: users.length };
    const r = await this.ctx.blockConcurrencyWhile(async () => { const r = await this.pot.take(id, users, s.fee); if (r.ok) Object.assign(s, mark, { potTo: null }); return r; });
    if (!r.ok) throw Object.assign(new TableError(r.short.length ? 'credits-short' : 'credits-busy'), { names: s.seats.filter(x => r.short.includes(x.uid)).map(x => x.name).join(', ') });
    return mark;
  }
  // Pays as soon as the game is decided, and gives the credits back when a game never started.
  async settle() {
    const s = this.t.s, p = this.pot.p; if (!p) return;
    if (this.pot.waiting) return this.pot.retry();
    if (s.pot === p.id) { if (s.potTo) await this.pot.pay(s.potTo, s.potKind); } else await this.pot.pay(p.users, 'refund');
  }
  // The first message proves who this is: a secret made in the player's own browser. Only its hash is kept or shown.
  async hello(ws, a, m) {
    if (m.t !== 'hello' || typeof m.token !== 'string' || !/^[a-f0-9]{64}$/.test(m.token)) return ws.close(4000, 'bad-message');
    const pid = (await digest('games:' + m.token)).slice(0, 24), t = this.t, s = t.s;
    let i = t.seatOf(pid);
    if (i < 0 && a.uid) { // the same signed-in member on another device takes their own chair back
      i = s.seats.findIndex(x => x.uid === a.uid);
      if (i >= 0) { const old = s.seats[i].pid; s.seats[i].pid = pid; if (s.host === old) s.host = pid; for (const x of this.sockets(old)) x.close(4001, 'elsewhere'); }
    }
    if (i >= 0 && a.uid && !s.seats[i].uid && s.phase === 'lobby' && !s.seats.some(x => x.uid === a.uid)) s.seats[i].uid = a.uid; // a guest who has signed in since
    if (i < 0) { try { t.join(pid, m, a.uid); } catch (e) { this.tell(ws, { t: 'err', code: e.code || 'server' }); return ws.close(4006, e.code || 'server'); } }
    for (const x of this.sockets(pid)) x.close(4001, 'elsewhere'); // one live screen for each chair
    ws.serializeAttachment({ ...a, pid }); t.online(pid, true); this.touched = Date.now();
    this.tell(ws, { t: 'welcome', code: s.code, pid }); t.dirty = true; await this.publish();
  }
  async webSocketClose(ws, code) { try { ws.close(code >= 3000 ? code : 1000); } catch {} await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const a = ws.deserializeAttachment(); if (!a?.pid || !this.t || this.sockets(a.pid).some(x => x !== ws && x.readyState === 1)) return;
    this.t.online(a.pid, false); await this.publish();
  }
  // Saves first, pays what is due, then sends each person the table.
  async publish() {
    const t = this.t; if (t.dirty) await this.ctx.storage.put({ s: t.s, touched: this.touched });
    await this.settle();
    if (t.dirty) { for (const ws of this.sockets()) { const { pid } = ws.deserializeAttachment(); if (t.seatOf(pid) >= 0) this.tell(ws, t.view(pid)); } t.flush(); }
    const list = [t.wake(), this.pot.waiting ? Date.now() + 15000 : 0, this.touched + (t.here().length ? IDLE_MS : EMPTY_MS)].filter(Boolean);
    await this.ctx.storage.setAlarm(Math.max(Date.now() + 20, Math.min(...list)));
  }
  async alarm() {
    if (!this.t) return this.ctx.storage.deleteAll();
    if (Date.now() - this.touched >= (this.t.here().length ? IDLE_MS : EMPTY_MS)) { // nobody has touched the table for hours: forget it
      if (this.pot.open) { const { potTo, potKind } = this.t.s; await this.pot.pay(potTo || this.pot.p.users, potTo ? potKind : 'refund'); } else await this.pot.retry();
      if (this.pot.p) return this.ctx.storage.setAlarm(Date.now() + 60000); // never forget a table that still owes credits
      for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'closed');
      this.t = null; await this.ctx.storage.deleteAlarm(); return this.ctx.storage.deleteAll();
    }
    this.t.tick(); await this.publish();
  }
}
