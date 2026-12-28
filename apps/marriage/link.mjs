// How the page talks to a table: over the internet, or to one running inside this page for practice. Both speak the same messages.
import { Table } from './engine/room.mjs';
import { secureBelow } from './engine/cards.mjs';
import { RuleError } from './engine/rules.mjs';
import { Link, hexSecret } from '../shared/link.mjs';
const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
export const API = (local ? 'http://127.0.0.1:8787' : 'https://api.prajapatijaishi.com.np') + '/marriage/';
const PRACTICE = 'pj-marriage-practice', read = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } };

export async function createRoom(cfg) {
  let r; try { r = await fetch(API + 'rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(cfg) }); } catch { throw Error('offline'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error === 'slow-down' || d.error === 'busy' ? d.error : 'server'); return d.code;
}
export const account = async method => { try { const r = await fetch(API + 'me', { credentials: 'include', method: method || 'GET' }); return r.ok ? await r.json() : { user: null }; } catch { return { user: null }; } };

export class Online extends Link { constructor(path, hello, on) { super(API, 'pj-marriage-rooms', path, hello, on); } }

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
