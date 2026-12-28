// Marriage (म्यारिज): cards, sets and the search for sets. No game state here, and nothing shared with the other games.
// A card is a string: rank, suit, copy. "TH2" is the ten of hearts from the third pack. Its kind is the first two characters.
// Extra picture cards, used only when a room asks for them: "M*0" (Man, also called Putali) and "W*0" (Superman or Master).
export const RANKS = 'A23456789TJQK', SUITS = 'SHDC';
export const kind = id => id.slice(0, 2);
export const rankOf = id => RANKS.indexOf(id[0]);
export const isMan = id => id[0] === 'M';
export const isSuper = id => id[0] === 'W';
export const isPicture = id => id[1] === '*';
const RED = { H: 1, D: 1 }, up = r => (r + 1) % 13, down = r => (r + 12) % 13;

export function newDeck({ man = 0, superman = 0 } = {}) {
  const deck = [];
  for (let copy = 0; copy < 3; copy++) for (const s of SUITS) for (const r of RANKS) deck.push(r + s + copy);
  for (let i = 0; i < man; i++) deck.push('M*' + i);
  for (let i = 0; i < superman; i++) deck.push('W*' + i);
  return deck;
}

// Fisher-Yates. below(n) must return a fair whole number from 0 to n-1; the server passes one made from crypto.getRandomValues.
export function shuffle(cards, below) {
  const a = cards.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = below(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function secureBelow(n) {
  if (n <= 1) return 0;
  const limit = Math.floor(4294967296 / n) * n, box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit); // drop the uneven tail, so every value is equally likely
  return box[0] % n;
}

// What a card is once the Tiplu is known: tiplu, poplu (one above), jhiplu (one below), alter (same rank and colour),
// joker (same rank, other colour), man, super, or '' for an ordinary card. The ace sits above the king and below the two.
export function role(id, tiplu) {
  if (isMan(id)) return 'man';
  if (isSuper(id)) return 'super';
  if (!tiplu) return '';
  if (id[1] === tiplu[1]) {
    const r = rankOf(id), t = rankOf(tiplu);
    return r === t ? 'tiplu' : r === up(t) ? 'poplu' : r === down(t) ? 'jhiplu' : '';
  }
  if (id[0] !== tiplu[0]) return '';
  return !!RED[id[1]] === !!RED[tiplu[1]] ? 'alter' : 'joker';
}
export const isWild = (id, tiplu) => role(id, tiplu) !== '';

// Three ranks in a row. An ace may start (A 2 3) or end (Q K A) a run, never sit in the middle.
function inRow(ranks) {
  const [a, b, c] = ranks.slice().sort((x, y) => x - y);
  return (b === a + 1 && c === b + 1) || (a === 0 && b === 11 && c === 12);
}
// Two ranks that one more card can turn into a run.
function nearRow(x, y) {
  const a = Math.min(x, y), b = Math.max(x, y);
  return a !== b && (b - a <= 2 || (a === 0 && b >= 11));
}

// The type of a three-card set, or null: tunnela, pure (sequence), trial, sequence (with a joker), dirtytrial, wild.
// tiplu null means the Maal has not been seen, so only Superman can stand in for a card. multi allows two or three jokers in a set.
export function setType(cards, tiplu = null, multi = true) {
  if (cards.length !== 3) return null;
  if (!cards.some(isPicture)) {
    const [a, b, c] = cards.map(kind);
    if (a === b && b === c) return 'tunnela';
    const sameSuit = a[1] === b[1] && b[1] === c[1];
    if (sameSuit && inRow(cards.map(rankOf))) return 'pure';
    if (a[0] === b[0] && b[0] === c[0] && a[1] !== b[1] && b[1] !== c[1] && a[1] !== c[1]) return 'trial';
  }
  const supers = cards.filter(isSuper);
  if (supers.length === 1) {
    const [a, b] = cards.filter(c => !isSuper(c));
    if (!isPicture(a) && !isPicture(b) && a[1] === b[1] && nearRow(rankOf(a), rankOf(b))) return 'pure';
  }
  if (!tiplu) return null;
  let best = null;
  for (let mask = 1; mask < 8; mask++) {
    const jokers = cards.filter((_, i) => mask >> i & 1), rest = cards.filter((_, i) => !(mask >> i & 1));
    if (!jokers.every(c => isWild(c, tiplu)) || rest.some(isPicture)) continue;
    if (jokers.length === 1) {
      const [a, b] = rest;
      if (a[1] === b[1] && nearRow(rankOf(a), rankOf(b))) return 'sequence';
      if (a[0] === b[0] && a[1] !== b[1]) best = 'dirtytrial';
    } else if (multi) best ||= 'wild';
  }
  return best;
}
export const isPureSet = cards => { const t = setType(cards); return t === 'pure' || t === 'tunnela'; };
export const isPair = cards => cards.length === 2 && !isPicture(cards[0]) && kind(cards[0]) === kind(cards[1]);

export function pairs(cards) {
  const by = new Map(), out = [], rest = [];
  for (const c of cards) { if (isPicture(c)) rest.push(c); else { const k = kind(c); by.has(k) ? by.get(k).push(c) : by.set(k, [c]); } }
  for (const list of by.values()) { while (list.length > 1) out.push([list.pop(), list.pop()]); rest.push(...list); }
  return { sets: out, rest };
}

// How useful leftover cards of one suit are for a later run or tunnela; used to break ties and to choose discards.
function promise(counts) {
  let score = 0;
  for (let r = 0; r < 13; r++) {
    if (!counts[r]) continue;
    if (counts[r] >= 2) score += 3;
    if (counts[up(r)]) score += r === 12 || r === 0 || r === 11 ? 3 : 4;
    if (r <= 11 && counts[(r + 2) % 13]) score += 2;
  }
  return score;
}
// The best split of one suit into pure sets, by counts of each rank. Few states, so a small memo is enough.
function suitPlan(counts, memo) {
  const key = counts.join('');
  if (memo.has(key)) return memo.get(key);
  let r = 0; while (r < 13 && !counts[r]) r++;
  let best = { n: 0, take: [] };
  if (r < 13) {
    const tryTake = ranks => {
      const next = counts.slice();
      for (const x of ranks) if (!(--next[x] >= 0)) return;
      const sub = suitPlan(next, memo);
      if (sub.n + 1 > best.n) best = { n: sub.n + 1, take: [ranks, ...sub.take] };
    };
    tryTake([r, r + 1, r + 2]); // past the king the ranks do not exist, so the take fails
    if (r === 0) tryTake([11, 12, 0]);
    tryTake([r, r, r]);
    const next = counts.slice(); next[r]--;
    const sub = suitPlan(next, memo);
    if (sub.n > best.n) best = sub;
  }
  memo.set(key, best);
  return best;
}
// The most pure sequences and tunnelas these cards can make at once.
export function pureSets(cards) {
  const supers = cards.filter(isSuper), plain = cards.filter(c => !isPicture(c)), memo = new Map();
  const run = list => {
    const sets = [], rest = [];
    for (const s of SUITS) {
      const pool = Array.from({ length: 13 }, () => []);
      for (const c of list) if (c[1] === s) pool[rankOf(c)].push(c);
      for (const ranks of suitPlan(pool.map(p => p.length), memo).take) sets.push(ranks.map(r => pool[r].pop()));
      rest.push(...pool.flat());
    }
    return { sets, rest };
  };
  const out = run(plain);
  for (const w of supers) { // a Superman completes one more run from two neighbours that are left over
    let hit = null;
    for (let i = 0; i < out.rest.length && !hit; i++) for (let j = i + 1; j < out.rest.length && !hit; j++) if (setType([out.rest[i], out.rest[j], w]) === 'pure') hit = [out.rest[i], out.rest[j], w];
    if (hit) { out.sets.push(hit); out.rest = out.rest.filter(c => !hit.includes(c)); } else out.rest.push(w);
  }
  out.rest.push(...cards.filter(isMan));
  return out;
}
export function suitPromise(cards) {
  let score = 0;
  for (const s of SUITS) { const counts = Array(13).fill(0); for (const c of cards) if (c[1] === s) counts[rankOf(c)]++; score += promise(counts); }
  return score;
}

// The most sets of any type these cards can make once the Tiplu is known. goal stops the search early.
export function allSets(cards, tiplu, multi = true, goal = Math.floor(cards.length / 3)) {
  const order = cards.slice().sort((a, b) => isWild(a, tiplu) - isWild(b, tiplu) || a[1].localeCompare(b[1]) || rankOf(a) - rankOf(b));
  for (let want = Math.min(goal, Math.floor(cards.length / 3)); want > 0; want--) {
    const seen = new Set(), sets = find(order, want, cards.length - want * 3, seen, tiplu, multi);
    if (sets) { const used = new Set(sets.flat()); return { sets, rest: cards.filter(c => !used.has(c)) }; }
  }
  return { sets: [], rest: cards.slice() };
}
function find(cards, want, spare, seen, tiplu, multi) {
  if (!want) return [];
  if (cards.length < want * 3) return null;
  const key = want + cards.map(kind).join('');
  if (seen.has(key)) return null;
  const [first, ...others] = cards, tried = new Set();
  for (let i = 0; i < others.length; i++) for (let j = i + 1; j < others.length; j++) {
    const k = kind(others[i]) + kind(others[j]);
    if (tried.has(k)) continue; tried.add(k);
    const set = [first, others[i], others[j]];
    if (!setType(set, tiplu, multi)) continue;
    const rest = find(others.filter((_, n) => n !== i && n !== j), want - 1, spare, seen, tiplu, multi);
    if (rest) return [set, ...rest];
  }
  if (spare > 0) { const rest = find(others, want, spare - 1, seen, tiplu, multi); if (rest) return rest; }
  seen.add(key);
  return null;
}

// Puts the cards of a set in reading order; a joker goes where the missing card would be.
export function tidy(set, tiplu = null) {
  const type = setType(set, tiplu);
  if (type === 'pure' || type === 'sequence') {
    const plain = set.filter(c => !isPicture(c));
    for (const jokers of [[], ...set.filter(c => isWild(c, tiplu) || isSuper(c)).map(c => [c])]) {
      const rest = plain.filter(c => !jokers.includes(c));
      if (rest.length + jokers.length !== 3 || new Set(rest.map(c => c[1])).size !== 1) continue;
      for (let s = 0; s <= 11; s++) {
        const slots = [s, s + 1, (s + 2) % 13].map(r => rest.find(c => rankOf(c) === r)), gaps = slots.filter(x => !x).length;
        if (gaps === jokers.length && new Set(slots.filter(Boolean)).size === rest.length) { let n = 0; return slots.map(x => x || jokers[n++]); }
      }
    }
  }
  return set.slice().sort((a, b) => isWild(a, tiplu) - isWild(b, tiplu) || rankOf(a) - rankOf(b) || SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]));
}
