import test from 'node:test';
import assert from 'node:assert/strict';
import { Table } from '../../../apps/marriage/engine/room.mjs';
import * as AI from '../../../apps/marriage/engine/ai.mjs';
import { secureBelow, newDeck } from '../../../apps/marriage/engine/cards.mjs';

let ids = 0;
function table(cfg = {}, people = 2, bots = 0) {
  const clock = { t: 1e6 }, log = { finished: [], kicked: [] };
  const io = { now: () => clock.t, below: secureBelow, id: () => 'b' + ++ids, key: () => 'key' + ++ids, finished: r => log.finished.push(r), kick: p => log.kicked.push(p) };
  const t = Table.create(io, 'ABCDEF', { seats: people + bots, ...cfg });
  for (let i = 0; i < people; i++) { t.join('p' + i, { name: 'Friend ' + i, av: i }); if (i) t.handle('p' + i, { t: 'ready', v: true }); }
  for (let i = 0; i < bots; i++) t.handle('p0', { t: 'bot', level: 'hard' });
  t.go = ms => { clock.t += ms; return t.tick(); }; t.clock = clock; t.log = log; t.flush(); return t;
}
const code = c => e => e.code === c;
const playing = (cfg, people, bots) => { const t = table(cfg, people, bots); t.handle('p0', { t: 'start' }); t.go(4000); assert.equal(t.s.phase, 'play'); return t; };
// Cards in a view that this person is not allowed to know.
function leaks(t, pid) {
  const v = JSON.parse(JSON.stringify(t.view(pid))), g = t.s.round, i = pid === null ? -1 : t.seatOf(pid); if (!g || g.phase === 'over') return [];
  const text = JSON.stringify(v), secret = new Set(g.stock); if (g.tiplu && !(i >= 0 && g.players[i].seen)) secret.add(g.tiplu);
  g.players.forEach((p, n) => { if (n !== i && !(pid === null && t.s.seats[n].share)) for (const c of p.hand) secret.add(c); });
  if (g.drawn?.from === 'discard') secret.delete(g.drawn.id); // everyone saw it being taken
  return [...secret].filter(c => text.includes('"' + c + '"'));
}
// Plays the person's turn as the computer would, through the same messages a browser sends.
function act(t, pid) {
  const g = t.s.round, i = t.seatOf(pid), m = x => t.handle(pid, { t: 'move', turnNo: g.turnNo, ...x });
  if (g.phase === 'draw') return m({ a: 'draw', from: AI.takeDiscard(g, i) ? 'discard' : 'stock' });
  const s = AI.showSets(g, i); if (s) return m({ a: 'show', sets: s }); const f = AI.finishSets(g, i); if (f) return m({ a: 'finish', sets: f.sets, card: f.last });
  m({ a: 'discard', card: AI.pickDiscard(g, i) });
}

test('whole matches with 2 to 5 people and computers: nobody is ever sent a hidden card', () => {
  for (const [people, bots] of [[2, 0], [2, 1], [3, 1], [5, 0], [1, 4]]) {
    const t = playing({ rounds: 2, preset: people === 3 ? 'full' : 'home' }, people, bots); let steps = 0;
    while (t.s.phase !== 'match' && steps++ < 6000) {
      if (t.s.phase === 'play') { const x = t.s.seats[t.turnSeat()]; if (x.bot) t.go(2500); else act(t, x.pid); }
      else if (t.s.phase === 'round') { for (let i = 0; i < people; i++) if (t.s.phase === 'round') t.handle('p' + i, { t: 'ready', v: true }); } else t.go(4000);
      for (const pid of [...t.s.seats.filter(x => !x.bot).map(x => x.pid), null]) assert.deepEqual(leaks(t, pid), [], t.events.map(e => e.e).join());
      const text = JSON.stringify(t.view(null)); assert.ok(!text.includes('ABCDEF') && !text.includes('"pid"') && !text.includes(t.s.stream.key || '~~~')); t.flush();
    }
    assert.equal(t.s.phase, 'match'); assert.equal(t.s.history.length, 2); assert.equal(t.s.seats.reduce((n, x) => n + x.score, 0), 0); assert.equal(t.log.finished.length, 1);
    assert.ok(t.s.seats.every(x => t.s.champions.length && (x.score <= t.s.seats[t.s.champions[0]].score)));
  }
});
test('only the player who drew from the stock learns the card', () => {
  const t = playing({}, 3), i = t.turnSeat(), pid = t.s.seats[i].pid; t.flush(); t.handle(pid, { t: 'move', a: 'draw', from: 'stock', turnNo: 1 });
  for (const x of t.s.seats) { const ev = t.view(x.pid).ev[0]; assert.equal(!!ev.card, x.pid === pid); assert.equal(!!t.view(x.pid).g.drawn, x.pid === pid); } assert.equal(t.view(null).ev[0].card, undefined);
});
test('repeated, late and foreign moves are refused and change nothing', () => {
  const t = playing({}, 3), i = t.turnSeat(), pid = t.s.seats[i].pid, other = t.s.seats[(i + 1) % 3].pid, m = { t: 'move', a: 'draw', from: 'stock', turnNo: 1 };
  assert.throws(() => t.handle(other, m), code('not-your-turn')); assert.throws(() => t.handle('stranger', m), code('not-seated')); t.handle(pid, m); const before = JSON.stringify(t.s);
  assert.throws(() => t.handle(pid, m), code('wrong-step')); assert.throws(() => t.handle(pid, { ...m, turnNo: 0 }), code('late'));
  for (const bad of [{ a: 'discard', card: t.s.round.stock[0] }, { a: 'discard', card: null }, { a: 'show', sets: 'x' }, { a: 'show', sets: [[1, 2, 3], [], {}] }, { a: 'finish', sets: null }, { a: 'finish', sets: [] }, { a: 'win' }, { a: 'show', sets: [['AS0', 'AS1', 'AS2'], ['2S0', '2S1', '2S2'], ['3S0', '3S1', '3S2']] }]) assert.throws(() => t.handle(pid, { t: 'move', turnNo: 1, ...bad }), e => e.name !== 'TypeError' && !!e.code, JSON.stringify(bad));
  assert.equal(JSON.stringify(t.s), before);
  for (const x of [{ t: 'score', v: 100 }, { t: 'cfg', cfg: { unseenPay: 100 } }, { t: 'start' }]) assert.throws(() => t.handle(other, x), e => !!e.code);
});
test('only the host changes the rules, starts, adds computers, removes people or goes live', () => {
  const t = table({}, 3); for (const m of [{ t: 'cfg', cfg: {} }, { t: 'start' }, { t: 'bot' }, { t: 'kick', pid: 'p2' }, { t: 'lock', v: true }, { t: 'stream', on: true }]) assert.throws(() => t.handle('p1', m), code('host-only'));
  t.handle('p0', { t: 'kick', pid: 'p2' }); assert.deepEqual(t.log.kicked, ['p2']); assert.throws(() => t.join('p2', {}), code('removed')); t.handle('p0', { t: 'lock', v: true }); assert.throws(() => t.join('p9', {}), code('locked'));
});
test('ready check, full rooms and changed rules', () => {
  const t = table({ seats: 3 }, 2); t.handle('p1', { t: 'ready', v: false }); assert.throws(() => t.handle('p0', { t: 'start' }), code('not-ready')); t.handle('p1', { t: 'ready', v: true });
  t.handle('p0', { t: 'cfg', cfg: { unseenPay: 20 } }); assert.equal(t.s.seats[1].ready, false); assert.equal(t.s.cfg.unseenPay, 20); assert.throws(() => t.handle('p0', { t: 'cfg', cfg: { seats: 2, x: 1 } }) || t.handle('p0', { t: 'bot' }), code('full'));
  const f = table({}, 2); f.s.cfg.seats = 2; assert.throws(() => f.join('p9', {}), code('full')); assert.throws(() => table({}, 1).handle('p0', { t: 'start' }), code('need-two'));
});
test('the clock: a turn that runs out draws and throws one card; after two, the computer plays until the player returns', () => {
  const t = playing({ turn: 20 }, 2), i = t.turnSeat(), pid = t.s.seats[i].pid; assert.equal(t.view(pid).left, 20000); assert.equal(t.go(19000), false); t.go(1001);
  assert.equal(t.s.round.turnNo, 2); assert.equal(t.s.seats[i].miss, 1); assert.equal(t.s.round.players[i].hand.length, 21); t.s.seats[i].miss = 2; const o = t.s.seats[1 - i].pid; while (t.turnSeat() !== i) act(t, o);
  assert.ok(t.view(o).seats[i].auto); assert.ok(t.s.dueAt - t.clock.t <= 2500); t.handle(pid, { t: 'here' }); assert.equal(t.view(o).seats[i].auto, false); assert.equal(t.s.dueAt - t.clock.t, 20000);
});
test('disconnecting and coming back keeps the same cards; an empty table waits', () => {
  const t = playing({}, 2), i = t.turnSeat(), pid = t.s.seats[i].pid, hand = t.view(pid).seats[i].hand; t.online(pid, false); assert.ok(t.s.dueAt); t.online(pid, true); assert.deepEqual(t.view(pid).seats[i].hand, hand); assert.equal(t.view(pid).left, 45000);
  t.online('p0', false); t.online('p1', false); while (t.s.dueAt) t.go(9000); const no = t.s.round.turnNo; t.go(1e7); assert.equal(t.s.round.turnNo, no); assert.equal(t.wake(), 0); t.online('p0', true); assert.ok(t.s.dueAt);
});
test('leaving hands the chair to a computer, the host role moves, and a friend can take the chair over', () => {
  const t = playing({}, 3); t.handle('p0', { t: 'leave' }); assert.equal(t.s.host, 'p1'); const i = t.s.seats.findIndex(x => x.bot); assert.ok(i >= 0); const cards = t.s.round.players[i].hand.slice(); t.join('new', { name: 'Late' }); assert.equal(t.seatOf('new'), i); assert.deepEqual(t.view('new').seats[i].hand, cards);
  const h = table({}, 2); h.online('p0', false); assert.ok(h.wake()); h.go(61000); assert.equal(h.s.host, 'p1');
});
test('viewers: own cards only when that player agrees, and then never with less than 30 seconds of delay', () => {
  const t = playing({}, 2); t.handle('p0', { t: 'stream', on: true, delay: 0, hideNames: true, hidePhotos: true }); assert.equal(t.s.stream.delay, 0); assert.ok(t.view(null).seats.every(x => !x.hand && x.name.startsWith('Player')));
  t.handle('p1', { t: 'share', v: true }); assert.equal(t.s.stream.delay, 30); t.handle('p0', { t: 'stream', on: true, delay: 0 }); assert.equal(t.s.stream.delay, 30); const v = t.view(null); assert.ok(v.seats[1].hand && !v.seats[0].hand); assert.deepEqual(leaks(t, null), []);
  assert.equal(t.view('p0').seats[1].hand, undefined); assert.equal(t.view('p1').stream.key, undefined); // other players do not get the cards or the viewer link
  const g = t.s.round; g.tiplu = g.stock.pop(); g.players[1].seen = true; assert.equal(t.view(null).g.tiplu, null); assert.equal(t.view('p0').g.tiplu, null); assert.equal(t.view('p1').g.tiplu, g.tiplu);
});
test('names and photos are cleaned', () => {
  const t = table({ seats: 5 }, 1); t.join('x', { name: '  <img src=x>\u202e\n' + 'y'.repeat(50), av: 'z', photo: 'data:image/svg+xml;base64,AAAA' }); const s = t.s.seats[1]; assert.ok(s.name.length <= 20 && !/[\u202e\n]/.test(s.name)); assert.equal(s.photo, ''); assert.equal(s.av, 0);
  t.join('y', { name: '', photo: 'data:image/jpeg;base64,' + 'A'.repeat(20000) }); assert.equal(t.s.seats[2].name, 'Player'); assert.equal(t.s.seats[2].photo, '');
});
test('target matches end when someone reaches the points, and a rematch starts clean', () => {
  const t = playing({ format: 'target', target: 20 }, 1, 2); let n = 0; while (t.s.phase !== 'match' && n++ < 9000) { if (t.s.phase === 'play' && t.turnSeat() === 0) act(t, 'p0'); else t.go(t.s.phase === 'round' ? 46000 : 4000); t.flush(); }
  assert.ok(Math.max(...t.s.seats.map(x => x.score)) >= 20); t.handle('p0', { t: 'rematch' }); assert.equal(t.s.roundNo, 1); assert.ok(t.s.seats.every(x => x.score === 0)); assert.equal(Object.values(t.s.wins).reduce((a, b) => a + b), 1);
});
test('the saved state survives being written and read back', () => {
  const t = playing({}, 2), copy = new Table(t.io, JSON.parse(JSON.stringify(t.s))); assert.deepEqual(copy.view('p1'), { ...t.view('p1'), ev: [] }); assert.equal(newDeck().length, 156);
});

test('credit tables: members only, no computer players, no removing, and the last one left wins', () => {
  let n = 0; const io = { now: () => 1000, below: k => (n = (n * 7 + 3) % 1009) % k, id: () => 'i' + n++, key: () => 'k' }, t = Table.create(io, 'ABC234', { seats: 3, rounds: 2, credits: 50 }), refuse = (f, code) => assert.throws(f, e => e.code === code, code);
  refuse(() => t.join('g', { name: 'Guest' }), 'credits-sign-in'); for (const p of ['a', 'b']) t.join(p, { name: p }, 'u' + p); t.handle('b', { t: 'ready', v: true });
  t.handle('a', { t: 'bot' }); refuse(() => t.handle('a', { t: 'start' }), 'credits-members'); t.handle('a', { t: 'kick', pid: t.s.seats[2].pid });
  t.join('c', { name: 'c' }, 'uc'); t.handle('c', { t: 'ready', v: true }); t.handle('a', { t: 'cfg', cfg: { ...t.s.cfg, credits: 100 } }); refuse(() => t.handle('a', { t: 'start' }), 'not-ready');
  for (const p of ['b', 'c']) t.handle(p, { t: 'ready', v: true }); t.handle('a', { t: 'start' }); Object.assign(t.s, { pot: 'x', potFrom: 3 }); assert.equal(t.view('b').pot, 300);
  refuse(() => t.handle('a', { t: 'kick', pid: 'b' }), 'credits-no-kick'); t.handle('b', { t: 'leave' }); assert.equal(t.s.phase, 'deal'); refuse(() => t.join('d', {}, 'ud'), 'started');
  t.handle('a', { t: 'leave' }); assert.equal(t.s.phase, 'match'); assert.deepEqual(t.s.potTo, ['uc']); assert.ok(t.view('c'));
});
test('playing again with friends works once they are ready', () => {
  let n = 0; const io = { now: () => 1000, below: k => (n = (n * 7 + 3) % 1009) % k, id: () => 'i' + n++, key: () => 'k' }, t = Table.create(io, 'ABC234', { seats: 2, rounds: 1 }); t.join('a', { name: 'a' }); t.join('b', { name: 'b' }); t.handle('b', { t: 'ready', v: true }); t.handle('a', { t: 'start' });
  t.crown([0]); assert.throws(() => t.handle('a', { t: 'rematch' }), e => e.code === 'not-ready'); assert.equal(t.s.phase, 'match'); t.handle('b', { t: 'ready', v: true }); t.handle('a', { t: 'rematch' }); assert.equal(t.s.phase, 'deal');
});
