// Plays whole matches against a running server, as browsers would. Needs no packages (Node 22):
//   npx wrangler dev --port 8787 --var TEST_ORIGIN:https://prajapatijaishi.com.np     then     node online/play.mjs
//   node online/play.mjs https://api.prajapatijaishi.com.np                           the live server, kept short
import assert from 'node:assert/strict';
import * as AI from '../../../apps/marriage/engine/ai.mjs';

const BASE = process.argv[2] || 'http://127.0.0.1:8787', LIVE = BASE.startsWith('https'), Origin = 'https://prajapatijaishi.com.np';
const wait = ms => new Promise(r => setTimeout(r, ms)), secret = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');
const until = async (f, what, ms = 60000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) throw Error('waited too long for ' + what); await wait(10); } };
const post = (path, body, o = Origin) => fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(o ? { Origin: o } : {}) }, body: JSON.stringify(body) });
const opened = async cfg => { const r = await post('/marriage/rooms', cfg); assert.equal(r.status, 201, await r.clone().text()); return (await r.json()).code; };

class Client {
  constructor(path, hello, origin = Origin) {
    this.got = []; this.errs = []; this.raw = []; this.hello = hello;
    this.ws = new WebSocket(BASE.replace('http', 'ws') + '/marriage/' + path, { headers: { Origin: origin } });
    this.ws.onopen = () => { if (hello) this.send({ t: 'hello', ...hello }); };
    this.ws.onclose = e => { this.closed = e.code || 1; }; this.ws.onerror = () => { this.closed ||= -1; };
    this.ws.onmessage = e => { const m = JSON.parse(e.data); this.raw.push([Date.now(), e.data]); this.got.push(m); if (m.t === 'state') { this.v = m; this.auto && this.play(); } if (m.t === 'err') this.errs.push(m.code); if (m.t === 'welcome') this.me = m; };
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  // Works only from this client's own view, so it also proves the view holds enough to play.
  play() {
    const v = this.v, g = v.g; if (v.phase === 'round' && !v.seats[v.me].ready) return this.send({ t: 'ready', v: true });
    if (v.phase !== 'play' || g.turn !== v.me || this.done === g.turnNo + g.step + v.seats[v.me].seen) return; this.done = g.turnNo + g.step + v.seats[v.me].seen;
    const round = { cfg: v.cfg, n: v.seats.length, turn: g.turn, phase: g.step, tiplu: g.tiplu, discards: g.discards, drawn: g.drawn, players: v.seats.map(x => ({ hand: x.hand || [], locked: x.locked || [], shown: x.shown, tunnelas: x.tunnelas, seen: x.seen, way: x.way })) };
    const m = x => setTimeout(() => this.send({ t: 'move', turnNo: g.turnNo, ...x }), 130), i = v.me; // a short think: without it two robots pass the server's limit of 40 messages in 5 seconds
    if (g.step === 'draw') return m({ a: 'draw', from: AI.takeDiscard(round, i) ? 'discard' : 'stock' });
    const s = AI.showSets(round, i); if (s) return m({ a: 'show', sets: s }); const f = AI.finishSets(round, i); if (f) return m({ a: 'finish', sets: f.sets, card: f.last }); m({ a: 'discard', card: AI.pickDiscard(round, i) });
  }
}
async function seated(n, cfg) {
  const code = await opened({ seats: n, ...cfg }), all = [];
  for (let i = 0; i < n; i++) { const c = new Client('room/' + code, { token: secret(), name: 'P' + i, av: i }); await until(() => c.v, 'join'); if (i) c.send({ t: 'ready', v: true }); all.push(c); }
  await until(() => all[0].v.seats.length === n && all[0].v.seats.slice(1).every(x => x.ready), 'ready'); return { code, all };
}
// Follows what one client was sent: a card may appear only if it was already public or in the client's own hand.
function spy(c, others) { for (const o of others) for (const [, text] of o.raw) { const m = JSON.parse(text); if (m.t !== 'state' || !m.g || m.g.result) continue; m.seats.forEach((x, i) => assert.ok(i === m.me || !('hand' in x), 'hand leaked')); for (const e of m.ev) if (e.e === 'draw' && e.from === 'stock' && e.seat !== m.me) assert.ok(!e.card, 'draw leaked'); } }

const steps = {
  async 'refuses other websites, wrong rooms and broken messages'() {
    assert.equal((await post('/marriage/rooms', {}, 'https://evil.example')).status, 403); assert.equal((await post('/marriage/rooms', {}, null)).status, 403);
    const no = new Client('room/ZZZZZZ', { token: secret() }); await until(() => no.closed, 'close'); assert.equal(no.closed, 4004);
    const code = await opened({}), bad = new Client('room/' + code, { token: 'short' }); await until(() => bad.closed, 'close'); assert.equal(bad.closed, 4000);
    const evil = new Client('room/' + code, null, 'https://evil.example'); await until(() => evil.closed, 'close'); assert.ok(!evil.v);
  },
  async 'chat, reactions, voice set-up and refused moves'() {
    const { all: [a, b] } = await seated(2, {}); a.send({ t: 'chat', text: '<b>नमस्ते</b>' }); await until(() => b.got.some(m => m.t === 'chat' && m.text === '<b>नमस्ते</b>'), 'chat'); b.send({ t: 'react', v: '🔥' }); await until(() => a.got.some(m => m.t === 'react'), 'reaction');
    b.send({ t: 'rtc', to: a.me.pid, data: { x: 1 } }); a.send({ t: 'voice', v: 1 }); b.send({ t: 'voice', v: 1 }); await until(() => a.v.seats.every(x => x.voice), 'voice'); b.send({ t: 'rtc', to: a.me.pid, data: { x: 2 } }); await until(() => a.got.some(m => m.t === 'rtc'), 'rtc'); assert.deepEqual(a.got.filter(m => m.t === 'rtc').map(m => m.data.x), [2]);
    b.send({ t: 'start' }); await until(() => b.errs.includes('host-only'), 'refusal'); for (let i = 0; i < 9; i++) b.send({ t: 'chat', text: 'spam' }); await until(() => b.errs.includes('slow-down'), 'limit'); a.ws.close(); b.ws.close();
  },
  async 'a dropped player comes back to the same cards, and a second screen replaces the first'() {
    const { code, all: [a, b] } = await seated(2, { turn: 45 }); a.send({ t: 'start' }); await until(() => b.v.phase === 'play', 'deal'); const hand = b.v.seats[b.v.me].hand; b.ws.close(); await until(() => !a.v.seats[1].online, 'offline');
    const c = new Client('room/' + code, b.hello); await until(() => c.v, 'back'); assert.deepEqual([...c.v.seats[c.v.me].hand].slice(0, 21).sort(), [...hand].sort()); const d = new Client('room/' + code, b.hello); await until(() => c.closed, 'old screen'); assert.equal(c.closed, 4001); await until(() => d.v, 'new screen'); await wait(300); assert.ok(a.v.seats[1].online);
    // the same move sent five times at once counts once
    const p = [a, d].find(x => x.v.me === x.v.g.turn); const n = p.v.seats[p.v.me].hand.length; if (p.v.g.step === 'draw') { for (let i = 0; i < 5; i++) p.send({ t: 'move', a: 'draw', from: 'stock', turnNo: p.v.g.turnNo }); await until(() => p.errs.length >= 4, 'refusals'); assert.equal(p.v.seats[p.v.me].hand.length, n + 1); }
    a.ws.close(); d.ws.close();
  },
  async 'viewers get the table late, without secrets'() {
    const { code, all } = await seated(2, { rounds: 1 }); all[0].send({ t: 'stream', on: true, delay: 5, hideNames: true }); await until(() => all[0].v.stream.key, 'viewer link'); await wait(400); const key = all[0].v.stream.key; assert.ok(!all[1].v.stream.key);
    const w = new Client('watch/' + key), t0 = Date.now(); await until(() => w.v, 'first picture', 12000); assert.ok(Date.now() - t0 >= 4900, 'too early'); all.forEach(c => { c.auto = true; }); all[0].send({ t: 'start' }); await until(() => w.v.phase === 'play', 'deal on air', 20000);
    const mine = all[0].raw.find(([, t]) => JSON.parse(t).phase === 'play')[0], air = w.raw.find(([, t]) => JSON.parse(t).phase === 'play')[0]; assert.ok(air - mine >= 4500, 'delay ' + (air - mine)); await until(() => all[0].v.phase === 'match', 'end', 90000); spy(null, [w]); assert.ok(w.raw.every(([, t]) => !t.includes(code) && !t.includes('"pid"') && !t.includes('P1')));
    all[0].send({ t: 'stream', on: false }); await until(() => w.closed, 'off air'); assert.equal(w.closed, 4004); all.forEach(c => c.ws.close());
  }
};
for (const n of LIVE ? [3] : [2, 3, 4, 5]) steps[n + ' connected players finish a match of ' + (LIVE ? 1 : 2) + ' rounds'] = async () => {
  const { all } = await seated(n, { rounds: LIVE ? 1 : 2, preset: ['home', 'classic', 'kidnap', 'full'][n - 2] }); all.forEach(c => { c.auto = true; }); all[0].send({ t: 'start' }); await until(() => all.every(c => c.v.phase === 'match'), 'the end', 180000);
  const s = all.map(c => c.v.seats.map(x => x.score).join()); assert.ok(s.every(x => x === s[0])); assert.equal(all[0].v.seats.reduce((a, x) => a + x.score, 0), 0); spy(null, all); assert.deepEqual(all.flatMap(c => c.errs), []); all.forEach(c => c.ws.close());
};
steps['one person against computers'] = async () => {
  const code = await opened({ seats: 3, rounds: 1 }), a = new Client('room/' + code, { token: secret(), name: 'Solo' }); await until(() => a.v, 'join'); a.send({ t: 'bot', level: 'hard' }); a.send({ t: 'bot', level: 'easy' }); await until(() => a.v.seats.length === 3, 'computers'); a.auto = true; a.send({ t: 'start' }); await until(() => a.v.phase === 'match', 'the end', 240000); a.ws.close();
};
let bad = 0; for (const [name, run] of Object.entries(steps)) { const t = Date.now(); try { await run(); console.log('ok   ' + name + ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)'); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + (e.stack || e)); } if (LIVE) await wait(9000); }
process.exit(bad ? 1 : 0);
