// Marriage (म्यारिज): one round from the deal to the final points, and the house rules a room can choose.
// Rules follow pagat.com/rummy/marriage.html; the options cover the regional rules listed on Wikipedia and in Nepali Marriage apps.
import { FEES } from '../../shared/credits.mjs';
import { newDeck, shuffle, kind, role, isWild, isPicture, setType, isPureSet, isPair, SUITS } from './cards.mjs';

// Maal points for 1, 2 and 3 copies held, and for 1, 2 and 3 tunnelas laid down after the deal.
export const TABLES = {
  home: { tiplu: [3, 8], side: [2, 5, 10], alter: [5, 15, 25], man: [5, 15, 25], super: [10, 20, 30], marriage: [10, 30],
    tun: { '': [5, 15, 25], joker: [10, 20, 30], poplu: [15, 35], jhiplu: [15, 35], alter: [35], man: [45] } },
  pagat: { tiplu: [3, 7], side: [2, 5, 10], alter: [0, 0, 0], man: [5, 15, 25], super: [10, 20, 30], marriage: [10, 30],
    tun: { '': [5, 10, 15], joker: [10, 20, 30], poplu: [20, 40], jhiplu: [20, 40], alter: [10], man: [45] } }
};

// [kind of value, default, allowed values or range]. cleanConfig() lets nothing else through.
const OPTIONS = {
  preset: ['pick', 'home', ['home', 'classic', 'kidnap', 'full', 'custom']],
  table: ['pick', 'home', ['home', 'pagat']],          // which points table
  unseen: ['pick', 'murder', ['murder', 'kidnap', 'count']], // Maal of players who never saw the Tiplu: lost, given to the winner, or still counted
  seats: ['num', 4, 2, 5],
  turn: ['pick', 45, [20, 30, 45, 60, 90, 0]],         // seconds; 0 means no limit
  format: ['pick', 'rounds', ['rounds', 'target']],
  rounds: ['num', 3, 1, 25],
  target: ['num', 100, 20, 1000],
  seenPay: ['num', 3, 0, 50],
  unseenPay: ['num', 10, 0, 100],
  dublee: ['flag', true],
  dubleeMin: ['num', 2, 2, 5],                         // fewest players for the Dublee way
  dubleeBonus: ['num', 5, 0, 50],
  dubleeDouble: ['flag', false],                       // "Better": every point doubles when the winner finishes with Dublee
  tunnela: ['flag', true],                             // points for tunnelas laid down before the first draw
  pachaunu: ['flag', true],                            // those points are lost unless the player sees the Maal
  alter: ['flag', true],
  man: ['num', 0, 0, 3],
  superman: ['num', 0, 0, 2],
  multi: ['flag', true],                               // two or three jokers in one set
  pickJoker: ['flag', false],                          // may a player who has seen the Maal take a joker from the discards
  tableMarriage: ['flag', false],                      // a marriage among the first three sets is worth 5 more
  dhoos: ['num', 0, 0, 50],                            // penalty for throwing a Maal card to a player who has seen the Maal
  anticlockwise: ['flag', true],
  credits: ['pick', 0, FEES],                            // play credits each player puts in; the winner of the match takes them
  title: ['text', '', 40]
};
const PRESETS = {
  home: {},
  classic: { table: 'pagat', alter: false, multi: false, anticlockwise: false },
  kidnap: { unseen: 'kidnap' },
  full: { man: 3, superman: 1, tableMarriage: true, dhoos: 15 }
};
export function cleanConfig(input = {}, base = null) {
  const from = input && typeof input === 'object' ? input : {}, out = {};
  const preset = PRESETS[from.preset] ? { ...PRESETS[from.preset] } : null;
  for (const [k, [type, fallback, a, b]] of Object.entries(OPTIONS)) {
    let v = Object.hasOwn(from, k) ? from[k] : preset && !['seats', 'turn', 'format', 'rounds', 'target', 'credits', 'title'].includes(k) ? preset[k] : base?.[k];
    if (type === 'pick') v = a.includes(v) ? v : fallback;
    else if (type === 'num') v = Number.isInteger(v) && v >= a && v <= b ? v : fallback;
    else if (type === 'flag') v = typeof v === 'boolean' ? v : fallback;
    else v = typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, a) : fallback;
    out[k] = v;
  }
  return out;
}

export class RuleError extends Error { constructor(code) { super(code); this.code = code; } }
const need = (ok, code) => { if (!ok) throw new RuleError(code); };
const next = (g, seat) => (seat + (g.cfg.anticlockwise ? g.n - 1 : 1)) % g.n;
const sameCards = (a, b) => a.length === b.length && new Set(a).size === a.length && a.every(c => b.includes(c));

export function deal(cfg, players, dealer, below) {
  need(players >= 2 && players <= 5, 'players');
  const deck = shuffle(newDeck(cfg), below), g = { cfg, n: players, dealer, turn: 0, phase: 'draw', turnNo: 1, tiplu: null, players: [], discards: [], stock: [], drawn: null, winner: null, foul: [] };
  g.turn = next(g, dealer);
  for (let i = 0; i < players; i++) g.players.push({ hand: deck.splice(0, 21), locked: [], tunnelas: [], shown: [], seen: false, way: '', drew: false });
  g.discards = [deck.pop()];
  g.stock = deck;
  return g;
}

export const mayDublee = g => g.cfg.dublee && g.n >= g.cfg.dubleeMin;
// Why this player may not take the top discard, or '' when they may.
export function noTake(g, seat) {
  const top = g.discards.at(-1), p = g.players[seat];
  if (!top) return 'empty';
  if (p.way === 'dublee') return p.hand.concat(p.locked).some(c => isPair([c, top])) ? '' : 'dublee-take';
  if (p.seen && !g.cfg.pickJoker && isWild(top, g.tiplu)) return 'joker-take';
  return '';
}
const refill = (g, below) => { if (!g.stock.length && g.discards.length > 1) g.stock = shuffle(g.discards.splice(0, g.discards.length - 1), below); };

function mine(g, seat, phase) {
  need(g.phase !== 'over', 'over'); need(g.turn === seat, 'not-your-turn'); need(g.phase === phase, 'wrong-step');
  return g.players[seat];
}
// Checks that groups are made of this player's own cards, each used once.
function own(p, groups, size) {
  need(Array.isArray(groups) && groups.length > 0 && groups.length <= 8 && groups.every(x => Array.isArray(x) && x.length === size && x.every(c => typeof c === 'string')), 'bad-sets');
  const all = groups.flat(), have = new Set(p.hand.concat(p.locked));
  need(new Set(all).size === all.length && all.every(c => have.has(c)), 'not-your-cards');
  return all;
}
const drop = (p, cards) => { const gone = new Set(cards); p.hand = p.hand.filter(c => !gone.has(c)); p.locked = p.locked.filter(c => !gone.has(c)); };

// Tunnelas in the dealt hand, laid down before this player's first draw.
export function layTunnela(g, seat, groups) {
  need(g.phase !== 'over', 'over'); need(g.cfg.tunnela, 'rule-off');
  const p = g.players[seat]; need(!p.drew, 'too-late');
  const all = own(p, groups, 3);
  need(all.every(c => p.hand.includes(c)) && groups.every(x => setType(x) === 'tunnela'), 'bad-sets');
  p.hand = p.hand.filter(c => !all.includes(c)); p.locked.push(...all); p.tunnelas.push(...groups.map(x => x.slice()));
  return { e: 'tunnela', seat, groups };
}
export function draw(g, seat, from, below) {
  const p = mine(g, seat, 'draw');
  let id;
  if (from === 'discard') { const no = noTake(g, seat); need(!no, no); id = g.discards.pop(); }
  else { need(from === 'stock', 'bad-move'); refill(g, below); need(g.stock.length, 'empty'); id = g.stock.pop(); }
  p.hand.push(id); p.drew = true; g.phase = 'discard'; g.drawn = { id, from };
  return { e: 'draw', seat, from, card: id };
}
// Three pure sets, or seven dublees, laid face up. This lets the player see the Tiplu; the first one to do it chooses it.
export function show(g, seat, groups, below) {
  const p = mine(g, seat, 'discard'); need(!p.seen, 'already-seen'); need(Array.isArray(groups), 'bad-sets');
  const dublee = groups.length === 7;
  if (dublee) { need(mayDublee(g), 'rule-off'); own(p, groups, 2); need(groups.every(isPair), 'bad-sets'); }
  else { need(groups.length === 3, 'bad-sets'); own(p, groups, 3); need(groups.every(isPureSet), 'bad-sets'); }
  drop(p, groups.flat());
  p.shown = groups.map(x => x.slice()); p.seen = true; p.way = dublee ? 'dublee' : 'sets';
  let first = false;
  if (!g.tiplu) {
    refill(g, below);
    const fit = g.stock.map((c, i) => i).filter(i => !isPicture(g.stock[i])); need(fit.length, 'empty');
    g.tiplu = g.stock.splice(fit[below(fit.length)], 1)[0]; first = true; // it stays under the stock and is never drawn
  }
  return { e: 'show', seat, groups, way: p.way, first };
}
function throwCard(g, seat, id) {
  const p = g.players[seat];
  need(p.hand.includes(id), p.locked.includes(id) ? 'locked-card' : 'not-your-cards');
  need(!(g.drawn.from === 'discard' && kind(g.drawn.id) === kind(id)), 'same-card');
  p.hand = p.hand.filter(c => c !== id); g.discards.push(id);
}
export function discard(g, seat, id) {
  const p = mine(g, seat, 'discard');
  throwCard(g, seat, id);
  const to = next(g, seat), foul = g.cfg.dhoos > 0 && p.seen && g.players[to].seen && isWild(id, g.tiplu);
  if (foul) g.foul.push({ from: seat, to, card: id });
  g.turn = to; g.phase = 'draw'; g.drawn = null; g.turnNo++;
  return { e: 'discard', seat, card: id, foul };
}
// The last four sets, or the eighth dublee, and one card thrown to close the round.
export function finish(g, seat, groups, id) {
  const p = mine(g, seat, 'discard'); need(p.seen, 'see-first'); need(Array.isArray(groups), 'bad-sets');
  if (p.way === 'dublee') { need(groups.length === 1, 'bad-sets'); own(p, groups, 2); need(isPair(groups[0]), 'bad-sets'); }
  else {
    need(groups.length === 4, 'bad-sets'); own(p, groups, 3);
    need(groups.every(x => setType(x, g.tiplu, g.cfg.multi)), 'bad-sets');
  }
  const used = groups.flat(); need(!used.includes(id), 'bad-sets');
  throwCard(g, seat, id);
  drop(p, used); p.shown.push(...groups.map(x => x.slice()));
  g.phase = 'over'; g.winner = seat; g.drawn = null; g.result = score(g);
  return { e: 'finish', seat, groups, card: id, way: p.way };
}

const copies = (list, n) => n > 0 ? list[Math.min(n, list.length) - 1] : 0;
// The Maal one player holds: a list of what counted, and the total.
export function maal(g, seat) {
  const p = g.players[seat], T = TABLES[g.cfg.table], items = [];
  const add = (what, n, points) => { if (points) items.push({ what, n, points }); };
  const laid = new Set(p.tunnelas.flat()), count = {};
  for (const c of p.hand.concat(p.locked, p.shown.flat())) if (!laid.has(c)) { const r = role(c, g.tiplu); if (r) count[r] = (count[r] || 0) + 1; }
  const t = count.tiplu || 0, u = count.poplu || 0, d = count.jhiplu || 0;
  // Each card counts once, so use the number of marriages that gives the most points.
  let best = { m: 0, points: -1 };
  for (let m = 0; m <= Math.min(t, u, d); m++) {
    const points = copies(T.marriage, m) + copies(T.tiplu, t - m) + copies(T.side, u - m) + copies(T.side, d - m);
    if (points > best.points) best = { m, points };
  }
  const m = best.m;
  add('marriage', m, copies(T.marriage, m)); add('tiplu', t - m, copies(T.tiplu, t - m));
  add('poplu', u - m, copies(T.side, u - m)); add('jhiplu', d - m, copies(T.side, d - m));
  if (g.cfg.alter) add('alter', count.alter, copies(T.alter, count.alter));
  add('man', count.man, copies(T.man, count.man)); add('super', count.super, copies(T.super, count.super));
  if (g.cfg.tableMarriage && p.way === 'sets') {
    const n = p.shown.slice(0, 3).filter(x => new Set(x.map(c => role(c, g.tiplu))).size === 3 && x.every(c => ['tiplu', 'poplu', 'jhiplu'].includes(role(c, g.tiplu)))).length;
    add('tableMarriage', n, n * 5);
  }
  if (g.cfg.tunnela && (p.seen || !g.cfg.pachaunu)) {
    const by = {};
    for (const x of p.tunnelas) { const r = role(x[0], g.tiplu); by[r] = (by[r] || 0) + 1; }
    for (const [r, n] of Object.entries(by)) add('tunnela' + (r && ':' + r), n, copies(T.tun[r] || T.tun[''], n));
  }
  return { items, total: items.reduce((s, x) => s + x.points, 0) };
}

// Every pair of players settles the difference of their Maal, and each loser also pays the winner for the game.
export function score(g) {
  const { cfg, n, winner } = g, W = g.players[winner];
  const rows = g.players.map((p, i) => { const m = maal(g, i); return { seat: i, seen: p.seen, way: p.way, items: m.items, held: m.total, maal: m.total, taken: 0, game: 0, foul: 0, points: 0 }; });
  for (const r of rows) if (!r.seen && cfg.unseen !== 'count') {
    if (cfg.unseen === 'kidnap') { rows[winner].taken += r.held; rows[winner].maal += r.held; }
    r.maal = 0;
  }
  const total = rows.reduce((s, r) => s + r.maal, 0);
  for (const r of rows) if (r.seat !== winner) {
    const pay = (r.seen ? cfg.seenPay : cfg.unseenPay) + (W.way === 'dublee' ? cfg.dubleeBonus : 0);
    r.game -= pay; rows[winner].game += pay;
  }
  for (const f of g.foul) { rows[f.from].foul -= cfg.dhoos; rows[f.to].foul += cfg.dhoos; }
  const times = cfg.dubleeDouble && W.way === 'dublee' ? 2 : 1;
  for (const r of rows) r.points = (n * r.maal - total + r.game + r.foul) * times || 0;
  return { winner, way: W.way, tiplu: g.tiplu, total, times, rows };
}

// Every card is in exactly one place. Used by the tests and checked by the server after each move.
export function countCards(g) {
  const all = g.stock.concat(g.discards, g.tiplu ? [g.tiplu] : [], ...g.players.map(p => p.hand.concat(p.locked, p.shown.flat())));
  return sameCards(all, newDeck(g.cfg));
}
export { SUITS };
