// Plays whole Ludo and Chess games against a running server, as browsers would. Needs no packages (Node 22):
//   npx wrangler dev --port 8788 --var TEST_ORIGIN:https://prajapatijaishi.com.np     then     node online/play.mjs
//   node online/play.mjs https://api.prajapatijaishi.com.np                           the live server
import assert from 'node:assert/strict';
import * as L from '../../../apps/ludo/engine.mjs';

const BASE = process.argv[2] || 'http://127.0.0.1:8788', Origin = process.env.ORIGIN || 'https://prajapatijaishi.com.np';
const wait = ms => new Promise(r => setTimeout(r, ms)), secret = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');
const until = async (f, what, ms = 60000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) throw Error('waited too long for ' + what); await wait(10); } };
const post = (body, o = Origin) => fetch(BASE + '/games/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: o }, body: JSON.stringify(body) });
class Client {
  constructor(code, i, token = secret()) {
    this.token = token; this.errs = []; this.ws = new WebSocket(BASE.replace('http', 'ws') + '/games/room/' + code, { headers: { Origin } });
    this.ws.onopen = () => this.send({ t: 'hello', token, name: 'P' + i, av: i }); this.ws.onclose = e => { this.closed = e.code || 1; }; this.ws.onerror = () => { this.closed ||= -1; };
    this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'err') this.errs.push(m.code); if (m.t === 'state') { this.v = m; if (this.auto) this.play(); } };
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  play() { const { g, me, phase } = this.v; if (phase !== 'play' || g.turn !== me || this.done === g.no) return; this.done = g.no; const m = g.step === 'roll' ? { a: 'roll' } : { a: 'move', token: L.aiChoose(g, me, g.dice, L.legalMoves(g, me, g.dice)) }; setTimeout(() => this.send({ t: 'move', no: g.no, ...m }), 130); } // a short think, to stay under the limit of 40 messages in 5 seconds
}
async function seated(game, n) {
  const r = await post({ game }); assert.equal(r.status, 201); const { code } = await r.json(), all = [];
  for (let i = 0; i < n; i++) { const c = new Client(code, i); all.push(c); await until(() => c.v, 'join'); if (i) c.send({ t: 'ready', v: true }); }
  await until(() => all[0].v.seats.length === n && all[0].v.seats.slice(1).every(x => x.ready), 'ready'); return { code, all };
}
const sq = s => 'abcdefgh'.indexOf(s[0]) + (8 - +s[1]) * 8, steps = {
  async 'refuses other websites and unknown tables'() { assert.equal((await post({ game: 'ludo' }, 'https://evil.example')).status, 403); assert.equal((await post({ game: 'poker' })).status, 400); const c = new Client('ZZZZZZ', 0); await until(() => c.closed, 'close'); assert.equal(c.closed, 4004); },
  async 'a guest cannot join a table for credits'() { const { code } = await (await post({ game: 'ludo', fee: 50 })).json(), c = new Client(code, 0); await until(() => c.closed, 'close'); assert.deepEqual(c.errs, ['credits-sign-in']); },
  async 'three players finish a game of Ludo'() { const { all } = await seated('ludo', 3); all.forEach(c => { c.auto = true; }); all[0].send({ t: 'start' }); await until(() => all.every(c => c.v.phase === 'over'), 'the end', 240000); const w = all.map(c => c.v.result.winners.join()); assert.ok(w.every(x => x === w[0] && x)); assert.deepEqual(all.flatMap(c => c.errs), []); all.forEach(c => c.ws.close()); },
  async 'chess: a dropped player comes back, a repeated move counts once, and mate ends it'() {
    const { code, all } = await seated('chess', 2); all[0].send({ t: 'start' }); await until(() => all[1].v.phase === 'play', 'start');
    for (const [k, m] of ['f2f3', 'e7e5', 'g2g4', 'd8h4'].entries()) {
      if (k === 2) { all[1].ws.close(); await until(() => !all[0].v.seats[1].online, 'away'); all[1] = new Client(code, 1, all[1].token); await until(() => all[1].v?.phase === 'play' && all[0].v.seats[1].online, 'back'); }
      const { g } = all[0].v, c = all[g.turn]; for (let i = 0; i < 3; i++) c.send({ t: 'move', a: 'move', no: g.no, from: sq(m.slice(0, 2)), to: sq(m.slice(2)) }); await until(() => all.every(x => x.v.g.no === g.no + 1), 'move');
    }
    assert.equal(all[0].v.result.why, 'mate'); all.forEach(c => c.ws.close());
  }
};
let bad = 0; await Promise.all(Object.entries(steps).map(async ([name, run]) => { const t = Date.now(); try { await run(); console.log('ok   ' + name + ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)'); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + (e.stack || e)); } }));
process.exit(bad ? 1 : 0);
