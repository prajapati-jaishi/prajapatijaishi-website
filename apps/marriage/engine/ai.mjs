// Computer players. They decide from their own cards and what everyone at the table can see, never from hidden cards.
import { kind, role, isWild, isPicture, isMan, pureSets, suitPromise, allSets, pairs, setType, isPair, tidy } from './cards.mjs';
import { noTake, mayDublee } from './rules.mjs';

const canDublee = g => mayDublee(g);
const goingDublee = (g, cards) => canDublee(g) && pairs(cards).sets.length >= 5 && pairs(cards).sets.length - 4 > pureSets(cards).sets.length;
const all = p => p.hand.concat(p.locked);

// Sets for seeing the Maal: three pure sets or seven dublees, or null.
export function showSets(g, seat) {
  const p = g.players[seat], cards = all(p);
  if (p.seen) return null;
  const pure = pureSets(cards).sets;
  if (pure.length >= 3) {
    // Laid tunnelas first, then plain runs, so jokers stay in the hand.
    const locked = s => s.some(c => p.locked.includes(c)) ? 0 : 1;
    return pure.sort((a, b) => locked(a) - locked(b)).slice(0, 3).map(s => tidy(s));
  }
  if (canDublee(g)) { const two = pairs(cards).sets; if (two.length >= 7) return two.slice(0, 7); }
  return null;
}
// The closing move: the last sets and the card to throw, or null.
export function finishSets(g, seat) {
  const p = g.players[seat];
  if (!p.seen || g.phase !== 'discard' || g.turn !== seat) return null;
  const barred = c => p.locked.includes(c) || (g.drawn.from === 'discard' && kind(c) === kind(g.drawn.id));
  if (p.way === 'dublee') {
    const two = pairs(all(p)); if (!two.sets.length) return null;
    const last = p.hand.filter(c => !two.sets[0].includes(c)).find(c => !barred(c));
    return last ? { sets: [two.sets[0]], last } : null;
  }
  if (allSets(all(p), g.tiplu, g.cfg.multi, 4).sets.length < 4) return null;
  for (const last of new Map(p.hand.map(c => [kind(c), c])).values()) {
    if (barred(last)) continue;
    const { sets } = allSets(all(p).filter(c => c !== last), g.tiplu, g.cfg.multi, 4);
    if (sets.length === 4) return { sets: sets.map(s => tidy(s, g.tiplu)), last };
  }
  return null;
}

export function takeDiscard(g, seat, level = 'normal') {
  if (noTake(g, seat)) return false;
  const p = g.players[seat], top = g.discards.at(-1), cards = all(p);
  if (p.way === 'dublee') return true;
  if (level === 'easy' && Math.random() < 0.4) return false;
  if (!p.seen) {
    if (goingDublee(g, cards)) return pairs(cards.concat(top)).sets.length > pairs(cards).sets.length;
    return pureSets(cards.concat(top)).sets.length > pureSets(cards).sets.length;
  }
  return allSets(cards.concat(top), g.tiplu, g.cfg.multi).sets.length > allSets(cards, g.tiplu, g.cfg.multi).sets.length;
}

export function pickDiscard(g, seat, level = 'normal') {
  const p = g.players[seat], barred = c => g.drawn?.from === 'discard' && kind(c) === kind(g.drawn.id);
  const free = p.hand.filter(c => !barred(c)), cards = all(p);
  if (level === 'easy' && Math.random() < 0.35) { const plain = free.filter(c => !isPicture(c) && !(p.seen && isWild(c, g.tiplu))); if (plain.length) return plain[Math.floor(Math.random() * plain.length)]; }
  let spare;
  if (p.way === 'dublee' || (!p.seen && goingDublee(g, cards))) spare = pairs(cards).rest;
  else spare = (p.seen ? allSets(cards, g.tiplu, g.cfg.multi) : pureSets(cards)).rest;
  spare = spare.filter(c => free.includes(c)); if (!spare.length) spare = free;
  // Copies already on the discard pile or laid on the table can no longer come, so a card waiting for them is worth less.
  const gone = {}; for (const c of g.discards.concat(...g.players.map(x => x.shown.flat()))) gone[kind(c)] = (gone[kind(c)] || 0) + 1;
  const worth = c => {
    if (isPicture(c)) return 100;
    let v = 0;
    if (p.seen && isWild(c, g.tiplu)) v += 60;
    const rest = spare.filter(x => x !== c), same = rest.filter(x => !isPicture(x) && x[1] === c[1]);
    v += suitPromise(same.concat(c)) - suitPromise(same);
    if (p.seen) v += rest.some(x => x[0] === c[0] && x[1] !== c[1]) ? 3 : 0;
    if (level === 'hard') v -= (gone[kind(c)] || 0) * 0.8;
    if (!p.seen && level !== 'easy' && 'QKA'.includes(c[0])) v -= 0.2; // fewer runs use the end cards
    return v;
  };
  return spare.map(c => [worth(c), c]).sort((a, b) => a[0] - b[0])[0][1];
}
export const dealtTunnelas = (g, seat) => {
  const by = {}; for (const c of g.players[seat].hand) if (!isPicture(c)) (by[kind(c)] ||= []).push(c);
  return Object.values(by).filter(x => x.length === 3);
};

// One hint-friendly arrangement of a hand: named sets first, then the loose cards by suit.
export function arrange(g, seat) {
  const p = g.players[seat]; return arrangeCards(all(p), { tiplu: p.seen ? g.tiplu : null, way: p.way, multi: g.cfg.multi, dublee: canDublee(g) });
}
export function arrangeCards(cards, { tiplu = null, way = '', multi = true, dublee = false } = {}) {
  const bySuit = list => ['S', 'H', 'C', 'D', '*'].map(s => list.filter(c => c[1] === s).sort((a, b) => 'A23456789TJQKMW'.indexOf(a[0]) - 'A23456789TJQKMW'.indexOf(b[0]))).filter(x => x.length);
  if (way === 'dublee' || (!tiplu && dublee && pairs(cards).sets.length >= 6)) { const two = pairs(cards); return [...two.sets, ...(two.rest.length ? [two.rest] : [])]; }
  const { sets, rest } = tiplu ? allSets(cards, tiplu, multi) : pureSets(cards);
  if (!tiplu) return [...sets.map(s => tidy(s)), ...bySuit(rest)];
  const wild = rest.filter(c => isWild(c, tiplu)), plain = rest.filter(c => !isWild(c, tiplu));
  return [...sets.map(s => tidy(s, tiplu)), ...(wild.length ? [wild] : []), ...(plain.length > 6 ? bySuit(plain) : plain.length ? [plain.sort((a, b) => a[1].localeCompare(b[1]))] : [])];
}
export { role, isMan, setType, isPair };
