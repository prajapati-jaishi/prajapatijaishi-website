import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../../apps/marriage/engine/cards.mjs';
import * as R from '../../../apps/marriage/engine/rules.mjs';
import * as AI from '../../../apps/marriage/engine/ai.mjs';

// "5H 6H 7H" -> card ids, giving each repeat of a kind its next copy.
const cards = (text, used = {}) => text.trim().split(/\s+/).map(k => k + (used[k] = (used[k] ?? -1) + 1));
const code = c => e => e.code === c;
const below = n => Math.floor(Math.random() * n);

// A round with chosen hands. The rest of the three packs goes to the stock.
function table(hands, { cfg = {}, tiplu = null, top = null } = {}) {
  const used = {}, g = R.deal(R.cleanConfig({ seats: hands.length, anticlockwise: false, ...cfg }), hands.length, hands.length - 1, below);
  hands.forEach((h, i) => { g.players[i].hand = cards(h, used); });
  if (top) g.discards = cards(top, used); else g.discards = [];
  g.tiplu = tiplu ? cards(tiplu, used)[0] : null;
  const out = new Set(g.players.flatMap(p => p.hand).concat(g.discards, g.tiplu || []));
  g.stock = C.newDeck(g.cfg).filter(c => !out.has(c)); if (!g.discards.length) g.discards = [g.stock.pop()];
  return g;
}
const seen = (g, i, way = 'sets') => { g.players[i].seen = true; g.players[i].way = way; };
const over = (g, w) => { g.phase = 'over'; g.winner = w; return R.score(g); };

test('three packs have 156 cards, three of each; picture cards only when asked', () => {
  const d = C.newDeck(), n = {}; assert.equal(d.length, 156); assert.equal(new Set(d).size, 156);
  for (const c of d) n[C.kind(c)] = (n[C.kind(c)] || 0) + 1;
  assert.equal(Object.keys(n).length, 52); assert.ok(Object.values(n).every(x => x === 3));
  assert.equal(C.newDeck({ man: 3, superman: 1 }).length, 160);
});
test('the shuffle keeps every card, and each value is equally likely', () => {
  const d = C.newDeck(), s = C.shuffle(d, C.secureBelow); assert.deepEqual([...s].sort(), [...d].sort()); assert.notDeepEqual(s, d);
  const n = Array(6).fill(0); for (let i = 0; i < 60000; i++) n[C.secureBelow(6)]++;
  assert.ok(n.every(x => Math.abs(x - 10000) < 600), n.join());
  const place = Array(5).fill(0); for (let i = 0; i < 20000; i++) place[C.shuffle(['a', 'b', 'c', 'd', 'e'], C.secureBelow).indexOf('a')]++;
  assert.ok(place.every(x => Math.abs(x - 4000) < 400), place.join());
});
test('Tiplu, Poplu, Jhiplu, Alter and ordinary jokers', () => {
  const r = (c, t) => C.role(c + '0', t + '1');
  assert.deepEqual(['8H', '9H', '7H', '8D', '8S', '8C', '9D', '6H'].map(c => r(c, '8H')), ['tiplu', 'poplu', 'jhiplu', 'alter', 'joker', 'joker', '', '']);
  assert.deepEqual(['KS', 'AS', 'QS', 'KC', 'KH'].map(c => r(c, 'KS')), ['tiplu', 'poplu', 'jhiplu', 'alter', 'joker']); // ace above king
  assert.deepEqual(['AD', '2D', 'KD', 'AH'].map(c => r(c, 'AD')), ['tiplu', 'poplu', 'jhiplu', 'alter']);               // and below two
});
test('pure sets before the Maal is seen', () => {
  const t = s => C.setType(cards(s));
  assert.equal(t('5H 6H 7H'), 'pure'); assert.equal(t('AH 2H 3H'), 'pure'); assert.equal(t('QH KH AH'), 'pure'); assert.equal(t('KH AH 2H'), null);
  assert.equal(t('5H 6H 7D'), null); assert.equal(t('5H 5H 5H'), 'tunnela'); assert.equal(t('5H 5D 5S'), 'trial'); assert.equal(t('5H 5H 5S'), null);
  assert.equal(t('5H 6H 8H'), null); assert.equal(t('5H 6H'), null);
  assert.ok(C.isPureSet(cards('5H 5H 5H')) && !C.isPureSet(cards('5H 5D 5S'))); // a trial never opens the Maal
  assert.equal(t('5H 6H W*'), 'pure'); assert.equal(t('QH AH W*'), 'pure'); assert.equal(t('KH 2H W*'), null); assert.equal(t('5H 6H M*'), null); assert.equal(t('5H 5D W*'), null);
});
test('sets with jokers after the Maal is seen', () => {
  const t = (s, multi) => C.setType(cards(s), '8H1', multi);
  assert.equal(t('2S 3S 8D'), 'sequence'); assert.equal(t('2S 4S 9H'), 'sequence'); assert.equal(t('KS AS 7H'), 'sequence'); assert.equal(t('KS 2S 7H'), null);
  assert.equal(t('2S 2D 8C'), 'dirtytrial'); assert.equal(t('2S 2S 8C'), null); // a joker never completes a tunnela or a pair
  assert.equal(t('7H 8H 9H'), 'pure'); assert.equal(t('2S 8D 8C'), 'wild'); assert.equal(t('2S 8D 8C', false), null); assert.equal(t('2S 3S 8D', false), 'sequence');
  assert.equal(t('7S 8S 9S', false), 'pure'); assert.equal(t('2S 3S M*'), 'sequence'); assert.equal(t('2S 9D 4C'), null); assert.equal(t('6H 7H 5S'), null);
});
test('the search finds the most sets, checked against trying everything', () => {
  const brute = (list, ok) => { let best = 0; (function go(left, n) { best = Math.max(best, n); if (left.length < 3 || n + Math.floor(left.length / 3) <= best) return; const [a, ...r] = left; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (ok([a, r[i], r[j]])) go(r.filter((_, k) => k !== i && k !== j), n + 1); go(r, n); })(list, 0); return best; };
  const small = C.newDeck({ man: 2 }).filter(c => 'A23QKM'.includes(c[0]) && 'SH*'.includes(c[1]));
  for (let k = 0; k < 250; k++) {
    const h = C.shuffle(small, below).slice(0, 10), t = '2S9';
    const pure = C.pureSets(h); assert.equal(pure.sets.length, brute(h, C.isPureSet), h.join()); assert.ok(pure.sets.every(C.isPureSet)); assert.equal(pure.sets.flat().length + pure.rest.length, 10);
    for (const multi of [true, false]) { const all = C.allSets(h, t, multi); assert.equal(all.sets.length, brute(h, x => C.setType(x, t, multi)), h.join() + multi); assert.ok(all.sets.every(x => C.setType(x, t, multi))); assert.deepEqual([...all.sets.flat(), ...all.rest].sort(), [...h].sort()); }
  }
});
test('sets are put in reading order, with a joker in the gap', () => {
  assert.deepEqual(C.tidy(cards('7S 5S 6S')).map(C.kind), ['5S', '6S', '7S']); assert.deepEqual(C.tidy(cards('AS KS QS')).map(C.kind), ['QS', 'KS', 'AS']);
  assert.deepEqual(C.tidy(cards('4S 8D 2S'), '8H1').map(C.kind), ['2S', '8D', '4S']);
});

test('the deal: 21 cards each for 2 to 5 players, one card open, next player starts', () => {
  for (let n = 2; n <= 5; n++) for (const anticlockwise of [true, false]) {
    const g = R.deal(R.cleanConfig({ anticlockwise }), n, 0, C.secureBelow);
    assert.ok(g.players.every(p => p.hand.length === 21)); assert.equal(g.discards.length, 1); assert.equal(g.stock.length, 156 - 21 * n - 1); assert.equal(g.turn, anticlockwise ? n - 1 : 1); assert.ok(R.countCards(g));
  }
  assert.throws(() => R.deal(R.cleanConfig(), 6, 0, below), code('players')); assert.throws(() => R.deal(R.cleanConfig(), 1, 0, below), code('players'));
});
test('turns: draw first, then throw one, and only when it is your turn', () => {
  const g = R.deal(R.cleanConfig({ anticlockwise: false }), 3, 0, below), first = g.turn;
  assert.throws(() => R.draw(g, 2, 'stock', below), code('not-your-turn')); assert.throws(() => R.discard(g, first, g.players[first].hand[0]), code('wrong-step'));
  const { card } = R.draw(g, first, 'stock', below); assert.equal(g.players[first].hand.length, 22);
  assert.throws(() => R.draw(g, first, 'stock', below), code('wrong-step')); assert.throws(() => R.discard(g, first, g.players[2].hand[0]), code('not-your-cards'));
  R.discard(g, first, card); assert.equal(g.turn, 2); assert.equal(g.discards.at(-1), card); assert.ok(R.countCards(g));
});
test('a card taken from the discards cannot be thrown straight back, nor its twin', () => {
  const g = table(['5H 2S 3S', '4C'], { top: '5H' }), p = g.players[0]; g.turn = 0;
  R.draw(g, 0, 'discard', below); for (const c of p.hand.filter(c => C.kind(c) === '5H')) assert.throws(() => R.discard(g, 0, c), code('same-card'));
  R.discard(g, 0, p.hand.find(c => C.kind(c) === '2S'));
});
test('when the stock runs out the discards are shuffled into a new one, and the top discard stays', () => {
  const g = R.deal(R.cleanConfig(), 5, 0, below); g.discards = g.stock.splice(0).concat(g.discards); const top = g.discards.at(-1), n = g.discards.length;
  R.draw(g, g.turn, 'stock', below); assert.equal(g.discards.length, 1); assert.equal(g.discards[0], top); assert.equal(g.stock.length, n - 2); assert.ok(R.countCards(g));
});
const OPEN = '2S 3S 4S 6D 7D 8D TC TC TC';
test('three pure sets open the Maal; it is hidden under the stock and only pure sets count', () => {
  const g = table([OPEN + ' 5H 5D 5S KH KD 9S 9C 2D 3C JH QC 4D', '4C']), h = g.players[0].hand; g.turn = 0; R.draw(g, 0, 'stock', below);
  const s = [h.slice(0, 3), h.slice(3, 6), h.slice(6, 9)];
  assert.throws(() => R.show(g, 0, [s[0], s[1], h.slice(9, 12)], below), code('bad-sets')); // a trial
  assert.throws(() => R.show(g, 0, [s[0], s[1]], below), code('bad-sets')); assert.throws(() => R.show(g, 0, [s[0], s[0], s[1]], below), code('not-your-cards'));
  assert.throws(() => R.finish(g, 0, s, h[12]), code('see-first'));
  const ev = R.show(g, 0, s, below); assert.ok(ev.first && g.tiplu); assert.ok(!g.stock.includes(g.tiplu)); assert.equal(g.players[0].hand.length, 13); assert.ok(R.countCards(g));
  assert.throws(() => R.show(g, 0, s, below), code('already-seen'));
});
test('the Tiplu is never a picture card', () => {
  for (let i = 0; i < 40; i++) { const g = table([OPEN, '4C'], { cfg: { man: 3, superman: 2 } }), h = g.players[0].hand; g.stock = g.stock.filter(C.isPicture).concat('4D0'); g.turn = 0; g.phase = 'discard'; g.drawn = { id: h[0], from: 'stock' }; R.show(g, 0, [h.slice(0, 3), h.slice(3, 6), h.slice(6, 9)], below); assert.equal(g.tiplu, '4D0'); }
});
test('after seeing the Maal a joker may not be taken from the discards, unless the room allows it', () => {
  for (const [top, no] of [['8H', 'joker-take'], ['9H', 'joker-take'], ['8S', 'joker-take'], ['4S', '']]) {
    const g = table(['2S 3S', '4C'], { tiplu: '8H', top }); g.turn = 0; assert.equal(R.noTake(g, 0), ''); seen(g, 0); assert.equal(R.noTake(g, 0), no);
    if (no) assert.throws(() => R.draw(g, 0, 'discard', below), code(no)); g.cfg.pickJoker = true; assert.equal(R.noTake(g, 0), '');
  }
});
const SEVEN = '2S 2S 5D 5D 9C 9C KH KH 3D 3D 7S 7S JC JC';
test('Dublee: seven pairs open the Maal, the eighth ends the round, and jokers do not help', () => {
  const g = table([SEVEN + ' 4H 6C TD QS AH 8D 6S', '4C'], { top: '6C' }), p = g.players[0], h = p.hand; g.turn = 0; R.draw(g, 0, 'stock', below);
  const two = Array.from({ length: 7 }, (_, i) => h.slice(i * 2, i * 2 + 2));
  assert.throws(() => R.show(g, 0, two.slice(0, 6), below), code('bad-sets')); assert.throws(() => R.show(g, 0, [...two.slice(0, 6), [h[14], h[15]]], below), code('bad-sets'));
  assert.equal(R.show(g, 0, two, below).way, 'dublee'); g.phase = 'draw';
  const pair = p.hand.find(c => C.kind(c) === '6C'); assert.equal(R.noTake(g, 0), ''); g.discards.push('KS0'); assert.equal(R.noTake(g, 0), 'dublee-take'); g.discards.pop();
  R.draw(g, 0, 'discard', below); const drawn = g.drawn.id, last = p.hand.find(c => C.kind(c) === 'TD');
  assert.throws(() => R.finish(g, 0, [[pair, last]], drawn), code('bad-sets'));
  R.finish(g, 0, [[pair, drawn]], last); assert.equal(g.result.way, 'dublee'); assert.equal(g.result.rows[1].game, -15); assert.equal(g.result.rows[0].game, 15); // 10 unseen + 5 bonus
});
test('Dublee can be turned off or kept for four players', () => {
  for (const cfg of [{ dublee: false }, { dubleeMin: 4 }]) { const g = table([SEVEN, '4C'], { cfg }), h = g.players[0].hand; g.turn = 0; R.draw(g, 0, 'stock', below); assert.throws(() => R.show(g, 0, Array.from({ length: 7 }, (_, i) => h.slice(i * 2, i * 2 + 2)), below), code('rule-off')); }
});
test('finishing needs four more sets and one card to throw', () => {
  const g = table(['5H 6H 7H 2S 2D 2C 9C TC 8D KS 8S 8C 4D', '4C'], { tiplu: '8H' }), p = g.players[0]; seen(g, 0); p.shown = [[], [], []]; g.turn = 0; g.phase = 'discard'; g.drawn = { id: p.hand[12], from: 'stock' };
  const h = p.hand, s = [h.slice(0, 3), h.slice(3, 6), h.slice(6, 9), h.slice(9, 12)];
  assert.throws(() => R.finish(g, 0, s.slice(0, 3), h[12]), code('bad-sets')); assert.throws(() => R.finish(g, 0, s, h[0]), code('bad-sets'));
  assert.throws(() => R.finish(g, 0, [...s.slice(0, 3), [h[9], h[10], h[12]]], h[11]), code('bad-sets'));
  const one = structuredClone(g); one.cfg.multi = false; assert.throws(() => R.finish(one, 0, s, h[12]), code('bad-sets')); // K 8 8 needs two jokers
  const own = structuredClone(g), f = AI.finishSets(own, 0); R.finish(own, 0, f.sets, f.last); assert.equal(own.winner, 0); R.finish(g, 0, s, h[12]); assert.equal(g.phase, 'over'); assert.equal(g.winner, 0); assert.throws(() => R.draw(g, 1, 'stock', below), code('over'));
});
test('Tunnela is laid before the first draw, cannot be thrown, and still works as a set', () => {
  const g = table(['5H 5H 5H 2S 3S 4S 6D 7D 8D KC', '4C 4C 4C'], {}), p = g.players[0], h = p.hand.slice(); g.turn = 0;
  R.layTunnela(g, 1, [g.players[1].hand.slice()]); R.layTunnela(g, 0, [h.slice(0, 3)]);
  assert.throws(() => R.layTunnela(g, 0, [h.slice(3, 6)]), code('bad-sets')); R.draw(g, 0, 'stock', below);
  assert.throws(() => R.discard(g, 0, h[0]), code('locked-card')); assert.throws(() => R.layTunnela(g, 0, [h.slice(3, 6)]), code('too-late'));
  R.show(g, 0, [h.slice(0, 3), h.slice(3, 6), h.slice(6, 9)], below); assert.equal(p.locked.length, 0); assert.equal(p.tunnelas.length, 1); assert.ok(R.countCards(g));
});

const maal = (hand, cfg = {}, tiplu = '8H') => { const g = table([hand, '4C'], { cfg, tiplu }); seen(g, 0); return R.maal(g, 0).total; };
test('Maal points for each card', () => {
  for (const [h, n] of [['8H', 3], ['8H 8H', 8], ['9H', 2], ['9H 9H', 5], ['9H 9H 9H', 10], ['7H', 2], ['7H 9H', 4], ['8D', 5], ['8D 8D', 15], ['8D 8D 8D', 25], ['8S 8C', 0], ['5S', 0]]) assert.equal(maal(h), n, h);
  assert.equal(maal('8D', { alter: false }), 0); assert.equal(maal('8H 8H', { table: 'pagat' }), 7); assert.equal(maal('M*', { man: 3 }), 5); assert.equal(maal('W*', { superman: 1 }), 10);
});
test('a marriage counts once in place of its cards', () => {
  assert.equal(maal('7H 8H 9H'), 10); assert.equal(maal('7H 7H 8H 8H 9H 9H'), 30); assert.equal(maal('7H 8H 9H 9H'), 12); assert.equal(maal('7H 8H 8H 9H'), 13); assert.equal(maal('7H 8D 9H'), 9);
  assert.equal(maal('QS KS AS', {}, 'KS'), 10); assert.equal(maal('KD AD 2D', {}, 'AD'), 10); // around the ace
});
test('Tunnela points: ordinary, joker, Poplu and Alter, and none before the Maal is seen', () => {
  const t = (k, cfg = {}, sees = true) => { const g = table([k, '4C'], { cfg, tiplu: '8H' }), kinds = {}; for (const c of g.players[0].hand) (kinds[C.kind(c)] ||= []).push(c); if (sees) seen(g, 0); g.players[0].tunnelas = Object.values(kinds); return R.maal(g, 0).total; };
  assert.equal(t('5S 5S 5S'), 5); assert.equal(t('5S 5S 5S 6S 6S 6S'), 15); assert.equal(t('5S 5S 5S 6S 6S 6S 3D 3D 3D'), 25); assert.equal(t('8S 8S 8S'), 10); assert.equal(t('9H 9H 9H'), 15); assert.equal(t('9H 9H 9H', { table: 'pagat' }), 20); assert.equal(t('8D 8D 8D'), 35);
  assert.equal(t('5S 5S 5S', {}, false), 0); assert.equal(t('5S 5S 5S', { pachaunu: false }, false), 5); assert.equal(t('5S 5S 5S', { tunnela: false }), 0);
});
test('settling up: Maal differences plus 3 or 10 to the winner, always adding up to zero', () => {
  // Winner holds 5 (Alter), second has seen and holds a marriage (10), third never saw it and holds a Tiplu.
  const make = cfg => { const g = table(['8D', '7H 8H 9H', '8H'], { cfg, tiplu: '8H' }); seen(g, 0); seen(g, 1); return over(g, 0); };
  const pts = cfg => { const p = make(cfg).rows.map(r => r.points); assert.equal(p.reduce((a, b) => a + b), 0); return p; };
  assert.deepEqual(pts({}), [13, 12, -25]);                    // murder: 3*5-15+13, 3*10-15-3, 0-15-10
  assert.deepEqual(pts({ unseen: 'count' }), [10, 9, -19]);    // total 18: 15-18+13, 30-18-3, 9-18-10
  assert.deepEqual(pts({ unseen: 'kidnap' }), [19, 9, -28]);   // the winner's Maal is 5+3
  assert.deepEqual(pts({ seenPay: 5, unseenPay: 20 }), [25, 10, -35]);
});
test('pagat.com\'s formula gives the same result', () => {
  for (let i = 0; i < 300; i++) {
    const n = 2 + i % 4, g = R.deal(R.cleanConfig({ preset: 'classic', unseen: 'murder' }), n, 0, below); g.tiplu = g.stock.pop(); g.players.forEach((p, k) => { if (k === 0 || Math.random() < 0.6) seen(g, k); });
    if (i % 3 === 0) g.players[0].way = 'dublee'; const r = over(g, 0), T = r.total; let sum = 0;
    for (const x of r.rows.slice(1)) { const w = (x.seen ? 3 : 10) + (i % 3 === 0 ? 5 : 0); assert.equal(x.points + T + w - n * x.maal, 0); sum += x.points; } assert.equal(r.rows[0].points + sum, 0);
  }
});
test('Better doubles a Dublee win; Dhoos moves its penalty; a marriage on the table adds 5', () => {
  const g = table(['5S', '4C'], { cfg: { dubleeDouble: true }, tiplu: '8H' }); seen(g, 0, 'dublee'); assert.deepEqual(over(g, 0).rows.map(r => r.points), [30, -30]);
  const d = table(['8D 5S', '4C 4D'], { cfg: { dhoos: 15 }, tiplu: '8H' }); seen(d, 0); seen(d, 1); d.turn = 0; d.phase = 'discard'; d.drawn = { id: 'x', from: 'stock' };
  assert.equal(R.discard(d, 0, d.players[0].hand[0]).foul, true); assert.deepEqual(over(d, 0).rows.map(r => r.points), [-12, 12]); // +3 for the game, -15
  const m = table(['5S', '4C'], { cfg: { tableMarriage: true }, tiplu: '8H' }); seen(m, 0); m.players[0].shown = [['7H1', '8H1', '9H1'], ['2S0', '3S0', '4S0'], ['5D0', '6D0', '7D0']]; assert.equal(R.maal(m, 0).total, 15);
});
test('room rules: presets work and nothing unexpected gets through', () => {
  assert.equal(R.cleanConfig().unseen, 'murder'); assert.equal(R.cleanConfig({ preset: 'kidnap' }).unseen, 'kidnap'); assert.equal(R.cleanConfig({ preset: 'classic' }).multi, false); assert.equal(R.cleanConfig({ preset: 'full' }).man, 3);
  const bad = R.cleanConfig({ seats: 99, turn: 1, seenPay: 1e9, unseen: '__proto__', title: '<b>Dashain</b>\u0000', evil: 1, dublee: 'yes' });
  assert.equal(bad.seats, 4); assert.equal(bad.turn, 45); assert.equal(bad.seenPay, 3); assert.equal(bad.unseen, 'murder'); assert.equal(bad.title, 'bDashain/b'); assert.ok(!('evil' in bad)); assert.equal(bad.dublee, true);
  assert.equal(R.cleanConfig({ rounds: 5 }, { ...R.cleanConfig(), dubleeBonus: 9 }).dubleeBonus, 9); assert.equal(R.cleanConfig(null).seats, 4);
});
test('computer players finish legal rounds with 2 to 5 players under every preset', () => {
  let done = 0;
  for (let i = 0; i < 60; i++) {
    const n = 2 + i % 4, g = R.deal(R.cleanConfig({ preset: ['home', 'classic', 'kidnap', 'full'][i >> 2 & 3] }), n, i % n, C.secureBelow), lv = ['easy', 'normal', 'hard'];
    while (g.phase !== 'over' && g.turnNo < 1500) {
      const s = g.turn, l = lv[(s + i) % 3]; if (g.cfg.tunnela && !g.players[s].drew) { const t = AI.dealtTunnelas(g, s); if (t.length) R.layTunnela(g, s, t); }
      R.draw(g, s, AI.takeDiscard(g, s, l) ? 'discard' : 'stock', below); const sh = AI.showSets(g, s); if (sh) R.show(g, s, sh, below);
      const f = AI.finishSets(g, s); if (f) R.finish(g, s, f.sets, f.last); else R.discard(g, s, AI.pickDiscard(g, s, l)); assert.ok(R.countCards(g));
    }
    if (g.phase === 'over') { done++; assert.equal(g.result.rows.reduce((a, r) => a + r.points, 0), 0); }
  }
  assert.equal(done, 60);
});
