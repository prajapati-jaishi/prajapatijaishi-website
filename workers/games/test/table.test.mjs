import test from 'node:test';
import assert from 'node:assert/strict';
import { Table } from '../../../apps/shared/table.mjs';
import * as L from '../../../apps/ludo/engine.mjs';
import * as C from '../../../apps/chess/engine.mjs';

function table(cfg, n, uids = true) {
  let now = 1000, seed = 7; const io = { now: () => now, below: k => { seed = (seed * 48271) % 2147483647; return seed % k; } }, t = Table.create(io, 'ABC234', cfg);
  for (let i = 0; i < n; i++) { t.join('p' + i, { name: 'P' + i, av: i }, uids ? 'u' + i : ''); t.handle('p' + i, { t: 'ready', v: true }); }
  t.start = () => { t.handle('p0', { t: 'start' }); if (t.s.fee) Object.assign(t.s, { pot: 'x', potFrom: n }); };
  t.wait = ms => { now += ms; t.tick(); }; return t;
}
const refuse = (f, code) => assert.throws(f, e => e.code === code, code);
const sq = s => 'abcdefgh'.indexOf(s[0]) + (8 - +s[1]) * 8;
const play = (t, s) => { for (const m of s.split(' ')) t.handle('p' + t.rules.turn(t.s.g), { t: 'move', a: 'move', no: t.s.g.no, from: sq(m.slice(0, 2)), to: sq(m.slice(2)) }); };

for (const n of [2, 3, 4]) test('ludo: ' + n + ' players reach the end, with one winner who has all tokens home', () => {
  const t = table({ game: 'ludo', fee: 50 }, n); t.start(); let steps = 0;
  while (t.s.phase === 'play') { assert.ok(++steps < 5000); const g = t.s.g, i = g.turn; t.handle('p' + i, g.step === 'roll' ? { t: 'move', a: 'roll', no: g.no } : { t: 'move', a: 'move', no: g.no, token: L.aiChoose(g, i, g.dice, L.legalMoves(g, i, g.dice)) }); }
  const [w] = t.s.result.winners; assert.ok(t.s.g.players[w].tokens.every(x => x === L.FINISH)); assert.deepEqual(t.s.potTo, ['u' + w]); assert.equal(t.s.potKind, 'prize'); assert.equal(t.view('p0').pot, 50 * n);
});
test('ludo: a second roll, someone else’s turn and a wrong token are refused', () => {
  const t = table({ game: 'ludo' }, 2); t.start(); const g = t.s.g, i = g.turn, no = g.no; refuse(() => t.handle('p' + (1 - i), { t: 'move', a: 'roll', no }), 'not-your-turn'); refuse(() => t.handle('p' + i, { t: 'move', a: 'move', token: 0, no }), 'bad-move');
  t.handle('p' + i, { t: 'move', a: 'roll', no }); refuse(() => t.handle('p' + g.turn, { t: 'move', a: 'roll', no }), 'late');
});
test('ludo: someone slow is played for, and a player who leaves is skipped until one is left', () => {
  const t = table({ game: 'ludo', fee: 10 }, 3); t.start(); const first = t.s.g.turn, no = t.s.g.no; t.wait(29000); assert.equal(t.s.g.no, no); t.wait(1500); assert.notEqual(t.s.g.no, no);
  const out = t.s.g.turn; t.handle('p' + out, { t: 'leave' }); assert.notEqual(t.s.g.turn, out); assert.equal(t.s.phase, 'play'); for (let k = 0; k < 40; k++) { t.wait(31000); assert.notEqual(t.s.g.turn, out); }
  t.handle('p' + t.s.g.turn, { t: 'leave' }); assert.equal(t.s.phase, 'over'); assert.equal(t.s.result.why, 'left'); assert.equal(t.s.potTo.length, 1); assert.notEqual(t.s.potTo[0], ''); assert.ok(first >= 0);
});
test('chess: a mate wins, and the board refuses what is not legal', () => {
  const t = table({ game: 'chess', fee: 25 }, 2); t.start(); const w = t.s.g.white; refuse(() => play(t, 'e2e5'), 'bad-move'); play(t, 'f2f3 e7e5 g2g4'); refuse(() => t.handle('p' + w, { t: 'move', a: 'move', no: t.s.g.no, from: 0, to: 1 }), 'not-your-turn'); play(t, 'd8h4');
  assert.deepEqual(t.s.result, { winners: [1 - w], why: 'mate' }); assert.deepEqual(t.s.potTo, ['u' + (1 - w)]); assert.equal(t.view('p0').g.moves.at(-1).san, 'Qh4#');
});
test('chess: draws, resigning, the clock and leaving', () => {
  let t = table({ game: 'chess', fee: 25 }, 2); t.start(); play(t, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'); assert.equal(t.s.result.why, 'repetition'); assert.deepEqual([t.s.potTo.length, t.s.potKind], [2, 'draw']);
  t.handle('p1', { t: 'ready', v: true }); t.start(); t.handle('p0', { t: 'draw' }); assert.equal(t.s.phase, 'play'); t.handle('p0', { t: 'draw' }); assert.equal(t.s.phase, 'play'); t.handle('p1', { t: 'draw' }); assert.equal(t.s.result.why, 'agreed');
  t = table({ game: 'chess' }, 2); t.start(); t.handle('p1', { t: 'resign' }); assert.deepEqual(t.s.result.winners, [0]);
  t = table({ game: 'chess' }, 2); t.start(); const w = t.s.g.white; t.wait(60000); play(t, 'e2e4'); t.wait(599000); assert.equal(t.s.phase, 'play'); t.wait(1001); assert.deepEqual(t.s.result, { winners: [w], why: 'time' });
  t = table({ game: 'chess', fee: 10 }, 2); t.start(); t.handle('p0', { t: 'leave' }); assert.deepEqual(t.s.potTo, ['u1']); assert.equal(t.s.host, 'p1');
});
test('credits: guests cannot sit down, a new fee needs a new yes, and a leaver is not charged for the next game', () => {
  const t = table({ game: 'ludo', fee: 10 }, 3); refuse(() => t.join('g', {}, ''), 'credits-sign-in'); refuse(() => t.handle('p1', { t: 'fee', v: 50 }), 'host-only'); t.handle('p0', { t: 'fee', v: 50 }); refuse(() => t.start(), 'not-ready'); refuse(() => t.handle('p0', { t: 'fee', v: 7 }), 'bad-move');
  for (const p of ['p1', 'p2']) t.handle(p, { t: 'ready', v: true }); t.start(); refuse(() => t.handle('p0', { t: 'fee', v: 0 }), 'started'); refuse(() => t.handle('p0', { t: 'kick', pid: 'p1' }), 'started');
  t.handle('p1', { t: 'leave' }); t.handle('p2', { t: 'leave' }); assert.equal(t.s.phase, 'over'); refuse(() => t.checkStart(), 'need-two'); assert.deepEqual(t.s.seats.map(x => x.uid), ['u0']);
  const free = table({ game: 'chess' }, 2, false); free.handle('p0', { t: 'fee', v: 10 }); free.handle('p1', { t: 'ready', v: true }); refuse(() => free.start(), 'credits-sign-in');
});
test('settings from a browser are cleaned', () => { const t = table({ game: 'chess', fee: -5, max: 9 }, 1); assert.equal(t.s.fee, 0); assert.equal(t.s.max, 2); refuse(() => Table.create({}, 'X', { game: 'poker' }), 'bad-game'); refuse(() => { const x = table({ game: 'chess' }, 2); x.join('z', {}, ''); }, 'full'); });
