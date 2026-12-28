// A game page's connection to its table on a server. It comes back by itself after a lost connection. Used by Marriage, Ludo and Chess.
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const hexSecret = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
// This browser's secret for one room. It is what lets a dropped player back into the same chair.
function secretFor(store, code) { const all = read(store) || {}; const now = Date.now(); for (const k in all) if (now - all[k].at > 2 * 86400e3) delete all[k]; all[code] = { s: all[code]?.s || hexSecret(), at: now }; try { localStorage.setItem(store, JSON.stringify(all)); } catch {} return all[code].s; }

const FINAL = { 4000: 'server', 4001: 'elsewhere', 4003: 'removed', 4004: 'no-room', 4005: 'full' };
// on: message(m), state(up|down), end(reason)
// api: address that ends in a slash; store: where this browser keeps its room secrets
export class Link {
  constructor(api, store, path, hello, on) { this.api = api; this.store = store; this.path = path; this.hello = hello; this.on = on; this.tries = 0; this.connect(); this.wake = () => { if (!document.hidden && !this.over && this.ws.readyState > 1) { clearTimeout(this.timer); this.connect(); } }; document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake); }
  connect() {
    if (this.over) return; const ws = this.ws = new WebSocket(this.api.replace(/^http/, 'ws') + this.path); let heard = Date.now(), refused = '';
    ws.onopen = () => { if (this.hello) ws.send(JSON.stringify({ t: 'hello', token: secretFor(this.store, this.path.slice(5)), ...this.hello() })); heard = Date.now(); clearInterval(this.beat); this.beat = setInterval(() => { if (Date.now() - heard > 25000) return ws.close(); if (ws.readyState === 1) ws.send('ping'); }, 9000); };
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
