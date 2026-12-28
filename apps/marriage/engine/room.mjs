// A table: seats, turns, timers, computer players, scores over many rounds and what each person is allowed to see.
// The same code runs in the Cloudflare server for online rooms and in the page for practice, so both play by the same rules.
// It never touches the network. The host passes in: now(), below(n) (secure), and send(personId, message).
import * as R from './rules.mjs';
import * as AI from './ai.mjs';
import { isWild } from './cards.mjs';

export const REACTIONS = ['👏', '😂', '😮', '😢', '🔥', '🙏', '😎', '🤦', 'babal', 'lau', 'marriage', 'haha', 'chhito', 'kasto', 'dami', 'aiya'];
const BOTS = ['Hari दाइ', 'Maya दिदी', 'Bishnu काका', 'Sita भाउजू', 'Gopal मामा', 'Laxmi फुपू', 'Ram सर', 'Kanchha भाइ'];
const LEVELS = ['easy', 'normal', 'hard'];
const DEAL_MS = 3800, NEXT_MS = 45000, AWAY_MS = 60000;
const clean = (s, max) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
const photoOk = s => typeof s === 'string' && s.length <= 16000 && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(s);
const fail = code => { throw new R.RuleError(code); };

export class Table {
  constructor(io, state = null) { this.io = io; this.s = state; this.events = []; this.dirty = true; }

  static create(io, code, cfg) {
    const t = new Table(io);
    t.s = { code, cfg: R.cleanConfig(cfg), host: null, locked: false, seats: [], phase: 'lobby', round: null, roundNo: 0, dealer: 0, history: [], matchNo: 0, wins: {}, banned: [], pot: '', potFrom: 0, potTo: null,
      dueAt: 0, turnAt: 0, stream: { on: false, key: '', delay: 15, hideNames: false, hidePhotos: false }, made: io.now(), photos: 0 };
    return t;
  }

  // ---- people ----
  profile(p) { return { name: clean(p?.name, 20) || 'Player', av: Number.isInteger(p?.av) && p.av >= 0 && p.av < 12 ? p.av : 0, photo: photoOk(p?.photo) ? p.photo : '' }; }
  seatOf(pid) { return this.s.seats.findIndex(x => x.pid === pid); }
  join(pid, profile, uid = '') {
    const s = this.s, who = this.profile(profile);
    if (s.banned.includes(pid) || (uid && s.banned.includes(uid))) fail('removed');
    if (s.locked && s.seats.length) fail('locked');
    if (s.cfg.credits) { if (!uid) fail('credits-sign-in'); if (s.phase !== 'lobby') fail('started'); } // only the people who put credits in play for them
    const seat = { pid, uid, ...who, bot: '', ready: false, online: true, seenAt: this.io.now(), miss: 0, score: 0, share: false, voice: 0 };
    if (s.phase === 'lobby') { if (s.seats.length >= s.cfg.seats) { const b = s.seats.findIndex(x => x.bot); if (b < 0) fail('full'); s.seats.splice(b, 1); } s.seats.push(seat); }
    else { // a game is running: a new friend takes over a computer player's chair, with its cards and points
      const b = s.seats.findIndex(x => x.bot); if (b < 0) fail(s.seats.length < s.cfg.seats ? 'started' : 'full');
      seat.score = s.seats[b].score; seat.ready = true; s.seats[b] = seat;
    }
    if (!s.host || !s.seats.some(x => x.pid === s.host && !x.bot)) s.host = pid;
    s.photos++; this.say({ e: 'join', seat: this.seatOf(pid) });
  }
  online(pid, on) {
    const i = this.seatOf(pid), x = this.s.seats[i]; if (!x) return;
    if (x.online === on) return;
    x.online = on; x.seenAt = this.io.now(); if (!on) x.voice = 0; else x.miss = 0;
    if (on && this.s.phase === 'play' && this.turnSeat() === i) this.startTurn();
    if (!on || !this.s.dueAt) this.plan();
    if (on && this.s.phase === 'round' && !this.s.dueAt) this.s.dueAt = this.io.now() + NEXT_MS;
    this.say({ e: on ? 'back' : 'gone', seat: i });
  }
  leave(pid) {
    const s = this.s, i = this.seatOf(pid); if (i < 0) return;
    if (s.phase === 'lobby') s.seats.splice(i, 1);
    else { const x = s.seats[i]; s.seats[i] = { ...x, pid: 'bot-' + this.io.id(), uid: '', photo: '', av: x.av, name: x.name + ' (bot)', bot: 'normal', ready: true, online: true, share: false, voice: 0 }; s.photos++; }
    if (s.host === pid) this.moveHost();
    if (s.phase === 'play') this.plan();
    this.say({ e: 'left', seat: i }); this.lastOne();
  }
  moveHost() { const s = this.s, x = s.seats.find(p => !p.bot && p.online) || s.seats.find(p => !p.bot); s.host = x ? x.pid : null; }
  humans() { return this.s.seats.filter(x => !x.bot); }
  anyone() { return this.s.seats.some(x => !x.bot && x.online); }
  bot(level) {
    const s = this.s, used = s.seats.map(x => x.name), names = BOTS.filter(n => !used.includes(n)), name = names[this.io.below(names.length)];
    return { pid: 'bot-' + this.io.id(), uid: '', name, av: BOTS.indexOf(name) + 4, photo: '', bot: LEVELS.includes(level) ? level : 'normal', ready: true, online: true, seenAt: 0, miss: 0, score: 0, share: false, voice: 0 };
  }

  // ---- messages from a seated person ----
  handle(pid, m) {
    const s = this.s, i = this.seatOf(pid); if (i < 0) fail('not-seated');
    const me = s.seats[i], host = () => pid === s.host || fail('host-only'), lobby = () => s.phase === 'lobby' || fail('started');
    switch (m.t) {
      case 'ready': me.ready = !!m.v; if (s.phase === 'round') { this.say({ e: 'ready', seat: i }); this.maybeNext(); return; } return this.say({ e: 'ready', seat: i });
      case 'cfg': { host(); lobby(); const c = R.cleanConfig(m.cfg, s.cfg); if (c.seats < s.seats.length) fail('seats-taken'); s.cfg = c; for (const x of s.seats) if (!x.bot && x.pid !== s.host) x.ready = false; return this.say({ e: 'cfg' }); }
      case 'bot': host(); lobby(); if (s.seats.length >= s.cfg.seats) fail('full'); s.seats.push(this.bot(m.level)); return this.say({ e: 'join', seat: s.seats.length - 1 });
      case 'kick': {
        host(); const k = s.seats.findIndex(x => x.pid === m.pid); if (k < 0 || k === i) fail('bad-move');
        const x = s.seats[k]; if (s.pot && s.phase !== 'match') fail('credits-no-kick'); if (x.bot) { lobby(); s.seats.splice(k, 1); return this.say({ e: 'left', seat: k }); }
        s.banned.push(x.pid); if (x.uid) s.banned.push(x.uid); this.leave(x.pid); this.io.kick?.(x.pid); return;
      }
      case 'here': if (me.miss) { me.miss = 0; if (s.phase === 'play' && this.turnSeat() === i) this.startTurn(); this.say({ e: 'back', seat: i }); } return;
      case 'voice': me.voice = [0, 1, 2].includes(m.v) ? m.v : 0; return this.say({ e: 'cfg' }); // 0 off, 1 talking, 2 muted
      case 'lock': host(); s.locked = !!m.v; return this.say({ e: 'cfg' });
      case 'start': host(); lobby(); return this.start();
      case 'rematch': { host(); if (s.phase !== 'match') fail('bad-move'); this.checkStart(); this.toLobby(); return this.deal(); }
      case 'lobby': host(); if (s.phase !== 'match') fail('bad-move'); this.toLobby(); return this.say({ e: 'cfg' });
      case 'profile': { const p = this.profile(m); Object.assign(me, p); s.photos++; return this.say({ e: 'cfg' }); }
      case 'share': me.share = !!m.v; if (me.share && s.stream.delay < 30) s.stream.delay = 30; return this.say({ e: 'cfg' });
      case 'stream': {
        host(); const w = s.stream; w.on = !!m.on;
        if ([0, 5, 15, 30, 60, 120, 180, 300].includes(m.delay)) w.delay = m.delay;
        if (s.seats.some(x => x.share) && w.delay < 30) w.delay = 30; // someone's own cards are on air
        w.hideNames = !!m.hideNames; w.hidePhotos = !!m.hidePhotos;
        if (m.newKey || !w.key) { const old = w.key; w.key = this.io.key(); this.io.watchKey?.(w.key, old); }
        s.photos++; return this.say({ e: 'cfg' });
      }
      case 'move': return this.move(i, m);
      case 'leave': return this.leave(pid);
      default: fail('bad-move');
    }
  }
  toLobby() { const s = this.s; s.phase = 'lobby'; s.round = null; s.roundNo = 0; s.dueAt = 0; s.history = []; s.pot = ''; s.potTo = null; for (const x of s.seats) { x.score = 0; x.ready = !!x.bot; x.miss = 0; } }

  // ---- the game ----
  checkStart() {
    const s = this.s; if (s.seats.length < 2) fail('need-two');
    if (s.seats.some(x => !x.bot && x.pid !== s.host && !x.ready)) fail('not-ready');
    if (s.cfg.credits && s.seats.some(x => !x.uid)) fail('credits-members');
  }
  start() { this.checkStart(); this.deal(); }
  deal() {
    const s = this.s;
    s.history = []; s.roundNo = 0; s.matchNo++; for (const x of s.seats) { x.score = 0; x.miss = 0; }
    s.dealer = this.io.below(s.seats.length); this.newRound();
  }
  newRound() {
    const s = this.s; s.roundNo++; if (s.roundNo > 1) s.dealer = (s.dealer + (s.cfg.anticlockwise ? s.seats.length - 1 : 1)) % s.seats.length;
    s.round = R.deal(s.cfg, s.seats.length, s.dealer, this.io.below); s.phase = 'deal'; s.dueAt = this.io.now() + DEAL_MS;
    for (const x of s.seats) x.ready = !!x.bot;
    this.say({ e: 'deal', dealer: s.dealer });
  }
  turnSeat() { return this.s.round?.turn ?? -1; }
  // A person who is away or has let the clock run out twice is played for, quickly, until they touch a card.
  auto(x) { return !!x.bot || !x.online || x.miss >= 2; }
  startTurn() { const s = this.s; s.turnAt = s.cfg.turn ? this.io.now() + s.cfg.turn * 1000 : 0; this.plan(); }
  plan() {
    const s = this.s, now = this.io.now(); if (s.phase !== 'play') return;
    if (!this.anyone()) { s.dueAt = 0; return; } // nobody is here: the table waits for someone to come back
    const x = s.seats[this.turnSeat()];
    if (this.auto(x)) s.dueAt = now + (x.bot ? 900 + this.io.below(1300) : x.online ? 2500 : 8000);
    else s.dueAt = s.turnAt || 0;
  }
  move(i, m) {
    const s = this.s, g = s.round, x = s.seats[i];
    if (s.phase !== 'play') fail(s.phase === 'deal' && m.a === 'tunnela' ? 'wait-deal' : 'not-playing');
    if (m.a !== 'tunnela' && m.turnNo !== g.turnNo) fail('late'); // a repeated or delayed message can never act on a later turn
    const before = g.turn; let ev;
    if (m.a === 'draw') ev = R.draw(g, i, m.from, this.io.below);
    else if (m.a === 'discard') ev = R.discard(g, i, m.card);
    else if (m.a === 'show') ev = R.show(g, i, m.sets, this.io.below);
    else if (m.a === 'finish') ev = R.finish(g, i, m.sets, m.card);
    else if (m.a === 'tunnela') ev = R.layTunnela(g, i, m.sets);
    else fail('bad-move');
    x.miss = 0; this.after(ev, before);
  }
  after(ev, before) {
    const s = this.s, g = s.round; this.say(ev);
    if (g.phase === 'over') return this.endRound();
    if (g.turn !== before) this.startTurn(); else this.plan();
  }
  endRound() {
    const s = this.s, r = s.round.result;
    r.rows.forEach(x => { s.seats[x.seat].score += x.points; });
    s.history.push({ no: s.roundNo, winner: r.winner, way: r.way, points: r.rows.map(x => x.points), maal: r.rows.map(x => x.maal), seen: r.rows.map(x => x.seen) });
    const paid = i => !s.pot || !!s.seats[i].uid, best = Math.max(...s.seats.filter((x, i) => paid(i)).map(x => x.score)), done = s.cfg.format === 'target' ? best >= s.cfg.target || s.roundNo >= 50 : s.roundNo >= s.cfg.rounds;
    if (done) {
      const won = s.seats.map((x, i) => i).filter(i => paid(i) && s.seats[i].score === best);
      this.crown(won);
    } else { s.phase = 'round'; s.dueAt = this.anyone() ? this.io.now() + NEXT_MS : 0; }
  }
  crown(won) {
    const s = this.s; s.phase = 'match'; s.dueAt = 0;
    if (s.pot) s.potTo = won.map(i => s.seats[i].uid);
    s.champions = won; for (const i of won) s.wins[s.seats[i].pid] = (s.wins[s.seats[i].pid] || 0) + 1;
    for (const x of s.seats) x.ready = !!x.bot;
    this.say({ e: 'match', seats: won }); if (s.history.length) this.io.finished?.(this.record());
  }
  // In a credit match a chair that is left goes to a computer player, which cannot win. When one person is left, the match is theirs.
  lastOne() { const s = this.s, on = s.seats.map((x, i) => i).filter(i => s.seats[i].uid); if (s.pot && s.phase !== 'match' && on.length === 1) { if (s.round?.phase !== 'over') s.round = null; this.crown(on); } }
  record() {
    const s = this.s;
    return { at: this.io.now(), title: s.cfg.title, rounds: s.history.length, players: s.seats.map((x, i) => ({ name: x.name, bot: !!x.bot, uid: x.uid, score: x.score, won: s.champions.includes(i),
      roundsWon: s.history.filter(h => h.winner === i).length, maal: s.history.reduce((n, h) => n + h.maal[i], 0), best: Math.max(...s.history.map(h => h.maal[i])), dublee: s.history.filter(h => h.winner === i && h.way === 'dublee').length })) };
  }
  maybeNext() { const s = this.s; if (s.phase === 'round' && s.seats.every(x => x.ready || !x.online)) this.newRound(); }

  // One step for the player whose turn it is: a computer player, someone away, or a clock that ran out.
  autoStep() {
    const s = this.s, g = s.round, i = g.turn, x = s.seats[i], level = x.bot || 'normal', before = g.turn;
    if (!this.auto(x)) { // time is up for a person who is here: play the smallest legal turn, never show or finish for them
      x.miss++;
      if (g.phase === 'draw') this.say(R.draw(g, i, 'stock', this.io.below));
      const last = g.drawn && g.drawn.from === 'stock' && g.players[i].hand.includes(g.drawn.id) && !(g.players[i].seen && isWild(g.drawn.id, g.tiplu)) ? g.drawn.id : AI.pickDiscard(g, i);
      this.say({ e: 'timeout', seat: i }); return this.after(R.discard(g, i, last), before);
    }
    if (g.phase === 'draw') {
      if (x.bot && g.cfg.tunnela && !g.players[i].drew) { const t = AI.dealtTunnelas(g, i); if (t.length) this.say(R.layTunnela(g, i, t)); }
      return this.after(R.draw(g, i, AI.takeDiscard(g, i, level) ? 'discard' : 'stock', this.io.below), before);
    }
    const sets = AI.showSets(g, i); if (sets) return this.after(R.show(g, i, sets, this.io.below), before);
    const end = AI.finishSets(g, i); if (end) return this.after(R.finish(g, i, end.sets, end.last), before);
    return this.after(R.discard(g, i, AI.pickDiscard(g, i, level)), before);
  }
  // Called when dueAt has passed. Returns true when something changed.
  tick() {
    const s = this.s, now = this.io.now(); let did = false;
    const h = s.seats[this.seatOf(s.host)];
    if (h && !h.online && now - h.seenAt >= AWAY_MS && s.seats.some(x => !x.bot && x.online)) { this.moveHost(); this.say({ e: 'cfg' }); did = true; }
    if (!s.dueAt || now < s.dueAt) return did;
    if (s.phase === 'deal') { s.phase = 'play'; this.startTurn(); this.say({ e: 'play' }); return true; }
    if (s.phase === 'play') { this.autoStep(); return true; }
    if (s.phase === 'round') { this.newRound(); return true; }
    s.dueAt = 0; return did;
  }
  // When the host of this object should call tick() next, or 0.
  wake() {
    const s = this.s, h = s.seats[this.seatOf(s.host)], list = [s.dueAt];
    if (h && !h.online && s.seats.some(x => !x.bot && x.online)) list.push(h.seenAt + AWAY_MS);
    const on = list.filter(Boolean); return on.length ? Math.min(...on) : 0;
  }

  // ---- what each person sees ----
  say(ev) { this.events.push(ev); this.dirty = true; }
  // Events carry the card that was drawn from the stock; only the player who drew it may know it.
  eventsFor(i, watcher) {
    return this.events.map(ev => {
      if (ev.e === 'draw' && ev.from === 'stock' && ev.seat !== i && !(watcher && this.s.seats[ev.seat].share)) { const { card, ...rest } = ev; return rest; }
      if (ev.e === 'discard' && ev.foul && !(i >= 0 && this.s.round.players[i].seen)) return { ...ev, foul: false }; // would tell others which cards are Maal
      return ev;
    });
  }
  view(pid) {
    const s = this.s, watcher = pid === null, i = watcher ? -1 : this.seatOf(pid), g = s.round, over = g?.phase === 'over', now = this.io.now(), w = s.stream;
    const out = {
      t: 'state', phase: s.phase, cfg: s.cfg, me: i, host: s.seats.findIndex(x => x.pid === s.host), roundNo: s.roundNo, matchNo: s.matchNo, history: s.history, photos: s.photos,
      champions: s.phase === 'match' ? s.champions : null, pot: s.pot ? s.potFrom * s.cfg.credits : 0, ev: this.eventsFor(i, watcher),
      seats: s.seats.map((x, n) => {
        const p = g?.players[n], open = over || n === i || (watcher && x.share), hide = watcher && w.hideNames;
        const row = { name: hide ? (x.bot ? 'Computer ' : 'Player ') + (n + 1) : x.name, av: x.av, photo: !!x.photo && !(watcher && w.hidePhotos), bot: x.bot, member: !!x.uid && !hide, ready: x.ready, online: x.online, auto: s.phase === 'play' && !x.bot && this.auto(x), score: x.score, wins: s.wins[x.pid] || 0, voice: watcher ? 0 : x.voice, share: x.share };
        if (!watcher) row.pid = x.pid;
        if (p) Object.assign(row, { count: p.hand.length + p.locked.length, seen: p.seen, way: p.way, shown: p.shown, tunnelas: p.tunnelas }, open ? { hand: p.hand, locked: p.locked } : {});
        return row;
      })
    };
    if (!watcher) Object.assign(out, { code: s.code, locked: s.locked, stream: pid === s.host ? w : { on: w.on, delay: w.delay } });
    if (g) out.g = { turn: g.turn, step: g.phase, turnNo: g.turnNo, dealer: g.dealer, stock: g.stock.length, pile: g.discards.length, discards: g.discards.slice(-8), chosen: !!g.tiplu,
      tiplu: g.tiplu && (over || (i >= 0 && g.players[i].seen)) ? g.tiplu : null, drawn: g.drawn && (g.turn === i || g.drawn.from === 'discard') ? g.drawn : null, mayTunnela: i >= 0 && g.cfg.tunnela && !g.players[i].drew,
      noTake: i >= 0 && g.turn === i && g.phase === 'draw' ? R.noTake(g, i) : '', dublee: R.mayDublee(g), result: over ? g.result : null };
    out.left = s.phase === 'play' ? (s.turnAt && !this.auto(s.seats[g.turn]) ? Math.max(0, s.turnAt - now) : null) : s.dueAt ? Math.max(0, s.dueAt - now) : null;
    return out;
  }
  photosFor(watcher) { const s = this.s; return { t: 'photos', v: s.photos, list: s.seats.map(x => watcher && s.stream.hidePhotos ? '' : x.photo) }; }
  flush() { this.events = []; this.dirty = false; }
}
