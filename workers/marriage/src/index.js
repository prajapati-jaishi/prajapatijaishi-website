// Marriage card game server: private rooms in Durable Objects, one object per room.
// Every shuffle, move, timer and score happens here. A browser only sends what its player wants to do and gets back what that player may see.
import { DurableObject } from 'cloudflare:workers';
import { Table, REACTIONS } from '../../../apps/marriage/engine/room.mjs';
import { RuleError } from '../../../apps/marriage/engine/rules.mjs';
import { secureBelow } from '../../../apps/marriage/engine/cards.mjs';
import { member } from '../../../backend/central/member.mjs';
import { Pot } from '../../../backend/central/pot.mjs';

const SITE = 'https://prajapatijaishi.com.np', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const IDLE_MS = 3 * 3600e3, EMPTY_MS = 20 * 60e3, MAX_WATCHERS = 40, MAX_MESSAGE = 24000;
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
const newCode = () => Array.from({ length: 6 }, () => LETTERS[secureBelow(LETTERS.length)]).join('');
const digest = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), b => b.toString(16).padStart(2, '0')).join('');
const room = (env, name) => env.ROOMS.get(env.ROOMS.idFromName(name));

export default {
  async fetch(req, env) {
    const site = env.TEST_ORIGIN || SITE, origin = req.headers.get('Origin'), path = new URL(req.url).pathname;
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'" };
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
    if (path === '/marriage/health') return reply({ service: 'praz-marriage', version: 1 });
    if (origin !== site) return reply({ error: 'forbidden' }, 403); // browsers always send it for sockets, POST and calls from another host
    Object.assign(headers, { 'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const ip = req.headers.get('CF-Connecting-IP') || 'local', limited = async l => l && !(await l.limit({ key: ip })).success;

    if (path === '/marriage/rooms' && req.method === 'POST') {
      if (await limited(env.CREATE_LIMITER)) return reply({ error: 'slow-down' }, 429);
      const text = await req.text(); if (text.length > 4000) return reply({ error: 'too-big' }, 413);
      let cfg; try { cfg = JSON.parse(text || '{}'); } catch { return reply({ error: 'bad-request' }, 400); }
      for (let i = 0; i < 5; i++) { const code = newCode(); if (await room(env, 'r:' + code).open(code, cfg)) return reply({ code }, 201); }
      return reply({ error: 'busy' }, 503);
    }
    if (path === '/marriage/me') {
      if (await limited(env.JOIN_LIMITER)) return reply({ error: 'slow-down' }, 429);
      const user = await member(req, env); if (!user) return reply({ user: null });
      const box = env.PLAYERS.get(env.PLAYERS.idFromName(user.id));
      if (req.method === 'DELETE') { await box.clear(); return reply({ ok: true }); }
      return reply({ user: { name: user.display_name }, ...(await box.read()) });
    }
    const ws = path.match(/^\/marriage\/(room|watch)\/([A-Za-z0-9]{6,40})$/);
    if (ws) {
      if (req.headers.get('Upgrade') !== 'websocket') return reply({ error: 'websocket only' }, 426);
      if (await limited(env.JOIN_LIMITER)) return reply({ error: 'slow-down' }, 429); // also stops guessing of room codes
      const h = new Headers({ Upgrade: 'websocket' }); let code = ws[2].toUpperCase();
      if (ws[1] === 'watch') { code = await room(env, 'w:' + ws[2]).target(); if (!code) code = 'NONE'; h.set('X-Watch', ws[2]); }
      else { if (!/^[A-Z0-9]{6}$/.test(code)) return reply({ error: 'bad-code' }, 400); const user = await member(req, env); if (user) h.set('X-User', user.id); }
      return room(env, 'r:' + code).fetch(new Request('https://room/ws', { headers: h }));
    }
    return reply({ error: 'not found' }, 404);
  }
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.rate = new Map(); this.photosSent = -1; this.pot = new Pot(ctx.storage, env.CREDITS, 'marriage');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // answers without waking a sleeping room
    ctx.blockConcurrencyWhile(async () => {
      await this.pot.load();
      const saved = await ctx.storage.get(['s', 'photos', 'chat', 'touched', 'aired']);
      const s = saved.get('s'), photos = saved.get('photos');
      this.chat = saved.get('chat') || []; this.touched = saved.get('touched') || 0; this.aired = saved.get('aired') || null;
      if (s) { for (const x of s.seats) x.photo = photos?.[x.pid] || ''; this.photosSaved = s.photos; this.table = new Table(this.io(), s); this.table.dirty = false; }
      if (this.pot.waiting || (this.pot.open && s?.pot !== this.pot.p.id)) await ctx.storage.setAlarm(Date.now() + 1000); // stopped in the middle of moving credits
    });
  }
  io() {
    return {
      now: () => Date.now(), below: secureBelow, id: () => hex(6), key: () => hex(12),
      watchKey: (key, old) => this.ctx.waitUntil((async () => { await room(this.env, 'w:' + key).point(this.table.s.code); if (old) await room(this.env, 'w:' + old).clear(); })()),
      kick: pid => { for (const ws of this.sockets(pid)) ws.close(4003, 'removed'); },
      finished: rec => { const seats = rec.players; for (const p of seats) if (p.uid) { const { uid } = p, clean = { ...rec, me: seats.indexOf(p), players: seats.map(({ uid, ...x }) => x) }; this.ctx.waitUntil(this.env.PLAYERS.get(this.env.PLAYERS.idFromName(uid)).add(clean).catch(() => {})); } }
    };
  }
  // ---- called by the Worker ----
  async open(code, cfg) {
    if (this.table) return false;
    this.table = Table.create(this.io(), code, cfg); this.touched = Date.now(); await this.save(); return true;
  }
  async point(code) { await this.ctx.storage.put('target', code); await this.ctx.storage.setAlarm(Date.now() + 7 * 86400e3); }
  async target() { return (await this.ctx.storage.get('target')) || ''; }
  async clear() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }

  async fetch(req) {
    const [client, server] = Object.values(new WebSocketPair()), no = (code, why) => { server.accept(); server.close(code, why); return new Response(null, { status: 101, webSocket: client }); };
    if (!this.table) return no(4004, 'no-room');
    const key = req.headers.get('X-Watch'), stream = this.table.s.stream;
    if (key) {
      if (!stream.on || key !== stream.key) return no(4004, 'not-live');
      if (this.watchers().length >= MAX_WATCHERS) return no(4005, 'full');
      this.ctx.acceptWebSocket(server, ['watch']); server.serializeAttachment({ watch: true });
      server.send(JSON.stringify(this.table.photosFor(true)));
      // Nothing is sent to a viewer before the delay has passed, not even the first picture.
      if (this.aired && this.aired.key === key) server.send(this.aired.text); else { server.send(JSON.stringify({ t: 'hold', left: stream.delay * 1000 })); await this.air(); await this.plan(); }
      return new Response(null, { status: 101, webSocket: client });
    }
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (!a?.pid && !a?.watch && Date.now() - (a?.at || 0) > 10000) ws.close(4000, 'no-hello'); } // connected but never said who they are
    if (this.ctx.getWebSockets().length > MAX_WATCHERS + 20) return no(4005, 'full');
    this.ctx.acceptWebSocket(server); server.serializeAttachment({ at: Date.now(), uid: req.headers.get('X-User') || '' });
    return new Response(null, { status: 101, webSocket: client });
  }
  sockets(pid) { return this.ctx.getWebSockets().filter(ws => { const a = ws.deserializeAttachment(); return pid ? a?.pid === pid : !!a?.pid; }); }
  watchers() { return this.ctx.getWebSockets('watch'); }
  tell(ws, m) { try { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch {} }

  // At most 40 messages in 5 seconds, and 5 chat lines in 8 seconds, for one person.
  tooFast(pid, what, max, ms) { const k = pid + what, now = Date.now(), list = (this.rate.get(k) || []).filter(t => now - t < ms); list.push(now); this.rate.set(k, list); return list.length > max; }

  async webSocketMessage(ws, raw) {
    const a = ws.deserializeAttachment() || {};
    if (a.watch || !this.table) return;
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return ws.close(4000, 'too-big');
    let m; try { m = JSON.parse(raw); } catch { return ws.close(4000, 'bad-message'); }
    if (!m || typeof m !== 'object') return;
    try {
      if (!a.pid) return await this.hello(ws, a, m);
      if (this.tooFast(a.pid, '', 40, 5000)) { this.tell(ws, { t: 'err', code: 'slow-down' }); return; }
      const t = this.table, seat = t.seatOf(a.pid); if (seat < 0) return ws.close(4003, 'removed');
      if (m.t === 'chat') {
        const text = String(m.text ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 200); if (!text) return;
        if (this.tooFast(a.pid, 'c', 5, 8000)) return this.tell(ws, { t: 'err', code: 'slow-down' });
        const line = { t: 'chat', name: t.s.seats[seat].name, pid: a.pid, text, at: Date.now() };
        this.chat = this.chat.concat(line).slice(-40); await this.ctx.storage.put('chat', this.chat);
        return this.all(line);
      }
      if (m.t === 'react') { if (!REACTIONS.includes(m.v) || this.tooFast(a.pid, 'r', 6, 6000)) return; return this.all({ t: 'react', seat, v: m.v }); }
      if (m.t === 'rtc') { // voice set-up between two seated friends who both turned voice on; the sound itself never comes here
        const to = t.s.seats[t.seatOf(m.to)]; if (!to?.voice || !t.s.seats[seat].voice || JSON.stringify(m.data ?? null).length > 16000) return;
        for (const x of this.sockets(m.to)) this.tell(x, { t: 'rtc', from: a.pid, data: m.data }); return;
      }
      const before = t.s.stream.on, key = t.s.stream.key;
      if (m.t === 'start' || m.t === 'rematch') await this.collect(t, a.pid, m);
      t.handle(a.pid, m); this.touched = Date.now();
      if (this.paid) { t.s.pot = this.paid.id; t.s.potFrom = this.paid.n; this.paid = null; }
      if (before && (!t.s.stream.on || t.s.stream.key !== key)) { for (const w of this.watchers()) w.close(4004, 'not-live'); await this.dropQueue(); }
      if (m.t === 'leave') ws.close(4002, 'left');
      await this.publish();
    } catch (e) {
      if (!(e instanceof RuleError)) console.error('room error', e?.stack || e);
      this.tell(ws, { t: 'err', code: e instanceof RuleError ? e.code : 'server', n: e.names });
      if (e instanceof RuleError && a.pid) this.tell(ws, { ...this.table.view(a.pid), ev: [] }); // put the player's screen right again
      if (!(e instanceof RuleError)) { const s = await this.ctx.storage.get('s'); if (s) { for (const x of s.seats) x.photo = this.table.s.seats.find(y => y.pid === x.pid)?.photo || ''; this.table = new Table(this.io(), s); } }
    }
  }
  // Credits: everyone at the table pays before the cards are dealt. Nothing else is handled while the database answers.
  async collect(t, pid, m) {
    const s = t.s, fee = s.cfg.credits; if (!fee) return;
    if (pid !== s.host || s.phase !== (m.t === 'start' ? 'lobby' : 'match')) return; // the table refuses it
    t.checkStart();
    const id = hex(12), users = s.seats.map(x => x.uid), r = await this.ctx.blockConcurrencyWhile(async () => { const r = await this.pot.take(id, users, fee); if (r.ok) Object.assign(s, { pot: id, potTo: null }); return r; });
    if (!r.ok) throw Object.assign(new RuleError(r.short.length ? 'credits-short' : 'credits-busy'), { names: s.seats.filter(x => r.short.includes(x.uid)).map(x => x.name).join(', ') });
    this.paid = { id, n: users.length };
  }
  // Pays the winners as soon as the match is decided, and gives the credits back when a match never started or was given up by everyone.
  async settle() {
    const s = this.table?.s, p = this.pot.p; if (!p) return;
    if (this.pot.waiting) return this.pot.retry();
    if (s?.pot === p.id) { if (s.potTo) await this.pot.pay(s.potTo, 'prize'); } else await this.pot.pay(p.users, 'refund');
  }
  // The first message proves who this is: a secret made in the player's own browser. Only its hash is kept or shown.
  async hello(ws, a, m) {
    if (m.t !== 'hello' || typeof m.token !== 'string' || !/^[a-f0-9]{64}$/.test(m.token)) return ws.close(4000, 'bad-message');
    const pid = (await digest('marriage:' + m.token)).slice(0, 24), t = this.table;
    let i = t.seatOf(pid);
    if (i < 0 && a.uid) { // the same signed-in member on another device takes their own chair back
      i = t.s.seats.findIndex(x => x.uid === a.uid);
      if (i >= 0) { const old = t.s.seats[i].pid; t.s.seats[i].pid = pid; t.s.photos++; if (t.s.host === old) t.s.host = pid; if (t.s.wins[old]) { t.s.wins[pid] = t.s.wins[old]; delete t.s.wins[old]; } for (const x of this.sockets(old)) x.close(4001, 'elsewhere'); }
    }
    if (i >= 0 && a.uid && !t.s.seats[i].uid && t.s.phase === 'lobby' && !t.s.seats.some(x => x.uid === a.uid)) { t.s.seats[i].uid = a.uid; t.dirty = true; } // a guest who has signed in since
    if (i < 0) { try { t.join(pid, m, a.uid); } catch (e) { this.tell(ws, { t: 'err', code: e.code || 'server' }); return ws.close(4006, e.code || 'server'); } }
    for (const x of this.sockets(pid)) x.close(4001, 'elsewhere'); // one live screen for each chair
    ws.serializeAttachment({ ...a, pid });
    t.online(pid, true); this.touched = Date.now();
    this.tell(ws, { t: 'welcome', code: t.s.code, pid, chat: this.chat }); this.tell(ws, t.photosFor(false)); t.dirty = true;
    await this.publish();
  }
  async webSocketClose(ws, code) { try { ws.close(code >= 3000 ? code : 1000); } catch {} await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const a = ws.deserializeAttachment(); if (!a?.pid || !this.table) return;
    if (this.sockets(a.pid).some(x => x !== ws && x.readyState === 1)) return;
    this.table.online(a.pid, false); await this.publish();
  }

  all(m) { const text = JSON.stringify(m); for (const ws of this.sockets()) this.tell(ws, text); }
  // Saves first, then sends each person their own view.
  async publish() {
    const t = this.table; if (!t.dirty) { await this.settle(); return this.plan(); }
    await this.save(); await this.settle();
    const fresh = t.s.photos !== this.photosSent; this.photosSent = t.s.photos;
    for (const ws of this.sockets()) { const { pid } = ws.deserializeAttachment(); if (t.seatOf(pid) < 0) continue; if (fresh) this.tell(ws, t.photosFor(false)); this.tell(ws, t.view(pid)); }
    if (fresh) for (const ws of this.watchers()) this.tell(ws, t.photosFor(true));
    if (t.s.stream.on && this.watchers().length) await this.air();
    t.flush(); await this.plan();
  }
  async save() {
    const { s } = this.table, slim = { ...s, seats: s.seats.map(({ photo, ...x }) => x) }, put = { s: slim, touched: this.touched };
    if (this.photosSaved !== s.photos) { put.photos = Object.fromEntries(s.seats.filter(x => x.photo).map(x => [x.pid, x.photo])); this.photosSaved = s.photos; }
    await this.ctx.storage.put(put);
  }
  // Viewers get the public view, after the delay the host chose.
  async air() {
    const { stream } = this.table.s, text = JSON.stringify(this.table.view(null));
    if (!stream.delay) { this.aired = { key: stream.key, text }; await this.ctx.storage.put('aired', this.aired); for (const ws of this.watchers()) this.tell(ws, text); return; }
    this.n = ((this.n || 0) + 1) % 1000;
    await this.ctx.storage.put('q:' + String(Date.now() + stream.delay * 1000).padStart(15, '0') + String(this.n).padStart(3, '0'), text);
  }
  async sendDue() {
    const due = await this.ctx.storage.list({ prefix: 'q:', end: 'q:' + String(Date.now() + 50).padStart(15, '0') }); if (!due.size) return;
    let text; for (text of due.values()) for (const ws of this.watchers()) this.tell(ws, text);
    this.aired = { key: this.table.s.stream.key, text }; await this.ctx.storage.put('aired', this.aired); await this.ctx.storage.delete([...due.keys()].slice(0, 128));
  }
  async dropQueue() { this.aired = null; await this.ctx.storage.delete('aired'); for (;;) { const q = await this.ctx.storage.list({ prefix: 'q:', limit: 128 }); if (!q.size) return; await this.ctx.storage.delete([...q.keys()]); } }

  async plan() {
    const first = (await this.ctx.storage.list({ prefix: 'q:', limit: 1 })).keys().next().value, busy = this.ctx.getWebSockets().length;
    const list = [this.table.wake(), this.pot.waiting ? Date.now() + 15000 : 0, first ? +first.slice(2, 17) : 0, this.touched + (busy || this.table.s.seats.length ? IDLE_MS : EMPTY_MS)].filter(Boolean);
    await this.ctx.storage.setAlarm(Math.max(Date.now() + 20, Math.min(...list)));
  }
  async alarm() {
    if (!this.table) return this.clear(); // an old viewer link
    if (Date.now() - this.touched >= (this.table.s.seats.length ? IDLE_MS : EMPTY_MS)) { // nobody has touched the room for hours: forget everything in it
      if (this.pot.p) { if (this.pot.open) await this.pot.pay(this.table.s.potTo || this.pot.p.users, this.table.s.potTo ? 'prize' : 'refund'); else await this.pot.retry(); if (this.pot.p) return this.ctx.storage.setAlarm(Date.now() + 60000); } // never forget a room that still owes credits
      for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'closed');
      if (this.table.s.stream.key) await room(this.env, 'w:' + this.table.s.stream.key).clear();
      this.table = null; return this.clear();
    }
    await this.sendDue(); this.table.tick(); await this.publish();
  }
}

// Match history and totals for a signed-in member, kept apart from the accounts database. The member can erase it from the game.
export class Player extends DurableObject {
  async read() { return (await this.ctx.storage.get('p')) || { stats: null, matches: [] }; }
  async clear() { await this.ctx.storage.deleteAll(); }
  async add(rec) {
    const p = await this.read(), me = rec.players[rec.me], s = p.stats || { matches: 0, won: 0, rounds: 0, roundsWon: 0, dublee: 0, best: 0, points: 0 };
    s.matches++; s.won += me.won ? 1 : 0; s.rounds += rec.rounds; s.roundsWon += me.roundsWon; s.dublee += me.dublee; s.best = Math.max(s.best, me.best); s.points += me.score;
    await this.ctx.storage.put('p', { stats: s, matches: [rec, ...p.matches].slice(0, 50) });
  }
}
