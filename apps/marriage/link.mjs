// How the page talks to a table: over the internet, or to one running inside this page for practice. Both speak the same messages.
import { Table } from './engine/room.mjs';
import { secureBelow } from './engine/cards.mjs';
import { RuleError } from './engine/rules.mjs';
const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
export const API = (local ? 'http://127.0.0.1:8787' : 'https://api.prajapatijaishi.com.np') + '/marriage/';
const PRACTICE = 'pj-marriage-practice', read = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } };
export const hexSecret = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
// This browser's secret for one room. It is what lets a dropped player back into the same chair.
function secretFor(code) { const all = read(localStorage, 'pj-marriage-rooms') || {}; const now = Date.now(); for (const k in all) if (now - all[k].at > 2 * 86400e3) delete all[k]; all[code] = { s: all[code]?.s || hexSecret(), at: now }; try { localStorage.setItem('pj-marriage-rooms', JSON.stringify(all)); } catch {} return all[code].s; }

export async function createRoom(cfg) {
  let r; try { r = await fetch(API + 'rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(cfg) }); } catch { throw Error('offline'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error === 'slow-down' || d.error === 'busy' ? d.error : 'server'); return d.code;
}
export const account = async method => { try { const r = await fetch(API + 'me', { credentials: 'include', method: method || 'GET' }); return r.ok ? await r.json() : { user: null }; } catch { return { user: null }; } };

const FINAL = { 4000: 'server', 4001: 'elsewhere', 4003: 'removed', 4004: 'no-room', 4005: 'full' };
// on: message(m), state(up|down), end(reason)
export class Online {
  constructor(path, hello, on) { this.path = path; this.hello = hello; this.on = on; this.tries = 0; this.connect(); this.wake = () => { if (!document.hidden && !this.over && this.ws.readyState > 1) { clearTimeout(this.timer); this.connect(); } }; document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake); }
  connect() {
    if (this.over) return; const ws = this.ws = new WebSocket(API.replace(/^http/, 'ws') + this.path); let heard = Date.now(), refused = '';
    ws.onopen = () => { if (this.hello) ws.send(JSON.stringify({ t: 'hello', token: secretFor(this.path.slice(5)), ...this.hello() })); heard = Date.now(); clearInterval(this.beat); this.beat = setInterval(() => { if (Date.now() - heard > 25000) return ws.close(); if (ws.readyState === 1) ws.send('ping'); }, 9000); };
    ws.onmessage = e => { heard = Date.now(); if (e.data === 'pong') return; const m = JSON.parse(e.data); if (m.t === 'welcome' || m.t === 'state' || m.t === 'hold') { this.tries = 0; this.was = true; this.on.state('up'); } if (m.t === 'err') refused = m.code; this.on.message(m); };
    ws.onclose = e => {
      if (ws !== this.ws || this.over) return; clearInterval(this.beat);
      if (e.code === 4002) return this.end(''); if (e.code === 4006) return this.end(refused || 'server'); if (FINAL[e.code]) return this.end(e.reason === 'closed' ? 'closed' : e.reason === 'not-live' ? 'not-live' : FINAL[e.code]);
      this.tries++; if (!this.was && this.tries > 3) return this.end('offline');
      this.on.state('down'); this.timer = setTimeout(() => this.connect(), Math.min(8000, 400 * 2 ** this.tries) * (0.7 + Math.random() * 0.6));
    };
  }
  send(m) { if (this.ws.readyState === 1) { this.ws.send(JSON.stringify(m)); return true; } return false; }
  end(why) { this.close(); this.on.end(why); }
  close() { this.over = true; clearTimeout(this.timer); clearInterval(this.beat); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); this.ws.close(); }
}

export const savedPractice = () => { const s = read(localStorage, PRACTICE); return s && s.round && s.phase !== 'match' ? s : null; };
export class Practice {
  constructor({ profile, cfg, level, resume }, on) {
    this.on = on; const io = { now: () => Date.now(), below: secureBelow, id: () => hexSecret().slice(0, 12), key: () => '' }, old = resume && savedPractice();
    if (old) { this.table = new Table(io, old); const x = old.seats[this.table.seatOf('me')]; Object.assign(x, this.table.profile(profile), { online: false }); }
    else { this.table = Table.create(io, 'PRACTICE', cfg); this.table.join('me', profile); for (let i = 1; i < this.table.s.cfg.seats; i++) this.table.handle('me', { t: 'bot', level }); }
    queueMicrotask(() => { on.message({ t: 'welcome', code: '', pid: 'me', chat: [] }); on.message(this.table.photosFor(false)); if (old) { this.table.online('me', true); if (old.phase === 'deal' && !old.dueAt) old.dueAt = Date.now(); } else this.table.handle('me', { t: 'start' }); this.publish(); });
  }
  send(m) {
    if (m.t === 'react') { this.on.message({ t: 'react', seat: this.table.seatOf('me'), v: m.v }); return true; }
    try { this.table.handle('me', m); } catch (e) { if (!(e instanceof RuleError)) console.error(e); this.on.message({ t: 'err', code: e.code || 'server' }); }
    if (m.t === 'leave') { localStorage.removeItem(PRACTICE); this.close(); this.on.end(''); return true; }
    this.publish(); return true;
  }
  publish() {
    if (this.over) return; const t = this.table; if (t.dirty) { try { localStorage.setItem(PRACTICE, JSON.stringify(t.s)); } catch {} this.on.message(JSON.parse(JSON.stringify(t.view('me')))); t.flush(); }
    clearTimeout(this.timer); const w = t.wake(); if (w) this.timer = setTimeout(() => { t.tick(); this.publish(); }, Math.max(10, w - Date.now()));
  }
  close() { this.over = true; clearTimeout(this.timer); }
}
