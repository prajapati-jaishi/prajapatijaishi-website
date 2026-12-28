// An online table for Ludo or Chess: seats, turns, clocks and the result. Marriage has its own, in apps/marriage/engine/room.mjs.
// It runs on the server and never touches the network. The host passes in now() and below(n), a secure random number under n.
import { FEES } from './credits.mjs';
import * as L from '../ludo/engine.mjs';
import * as C from '../chess/engine.mjs';

export class TableError extends Error { constructor(code) { super(code); this.code = code; } }
const fail = code => { throw new TableError(code); };
const clean = s => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20) : '';
const AWAY_MS = 60000;

// Each game: start(n, below) makes the position, act() plays one message, due() says when the clock runs out, late() acts when it has.
// act() and late() may return { winners: [chair], why } to end the game.
const GAMES = {
  ludo: {
    most: 4, turnMs: 30000,
    start: (n, below, now) => ({ turn: below(n), no: 1, step: 'roll', dice: 6, sixes: 0, at: now, players: (n === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n)).map(color => ({ color, tokens: [-1, -1, -1, -1], out: false, miss: 0 })) }),
    turn: g => g.turn,
    pass(g, again) { g.step = 'roll'; g.no++; if (again) return; g.sixes = 0; do g.turn = (g.turn + 1) % g.players.length; while (g.players[g.turn].out); },
    act(g, i, m, io, say) {
      const p = g.players[i];
      if (m.a === 'roll') {
        if (g.step !== 'roll') fail('wrong-step');
        g.dice = 1 + io.below(6); g.sixes = g.dice === 6 ? g.sixes + 1 : 0; say({ e: 'dice', seat: i, n: g.dice });
        if (g.sixes >= 3) { say({ e: 'three', seat: i }); this.pass(g, false); }
        else if (L.legalMoves(g, i, g.dice).length) { g.step = 'move'; g.no++; }
        else { say({ e: 'none', seat: i }); this.pass(g, g.dice === 6); }
      } else if (m.a === 'move') {
        if (g.step !== 'move' || !L.legalMoves(g, i, g.dice).includes(m.token)) fail('bad-move');
        const r = L.applyMovePure(g, i, m.token, g.dice); say({ e: 'move', seat: i, token: m.token, from: r.from, to: r.to, captured: r.captured, home: r.finished });
        if (p.tokens.every(t => t === L.FINISH)) return { winners: [i], why: 'home' };
        this.pass(g, g.dice === 6 || r.captured > 0 || r.finished);
      } else fail('bad-move');
      g.at = io.now(); return null;
    },
    due(g, seats) { const x = seats[g.turn], p = g.players[g.turn]; return g.at + (!x.online ? 8000 : p.miss >= 2 ? 2500 : this.turnMs); },
    // Someone who is away or too slow is played for, so the others never wait long.
    late(g, io, say) { const i = g.turn, p = g.players[i]; p.miss++; return this.act(g, i, g.step === 'roll' ? { a: 'roll' } : { a: 'move', token: L.aiChoose(g, i, g.dice, L.legalMoves(g, i, g.dice)) }, io, say); },
    played(g, i) { g.players[i].miss = 0; },
    leave(g, i, io) { g.players[i].out = true; g.players[i].tokens = [-1, -1, -1, -1]; if (g.turn === i) { this.pass(g, false); g.at = io.now(); } },
    show: (g, io, seats) => ({ turn: g.turn, no: g.no, step: g.step, dice: g.dice, players: g.players.map(({ color, tokens, out }) => ({ color, tokens, out })), left: Math.max(0, GAMES.ludo.due(g, seats) - io.now()) })
  },
  chess: {
    most: 2, clockMs: 600000,
    start(n, below, now) { const s = C.startState(); return { s, no: 1, white: below(2), moves: [], seen: { [C.posKey(s)]: 1 }, clocks: [this.clockMs, this.clockMs], at: now, offer: -1 }; },
    side: (g, i) => i === g.white ? 'w' : 'b',
    turn: g => g.s.turn === 'w' ? g.white : 1 - g.white,
    act(g, i, m, io, say) {
      if (m.a !== 'move') fail('bad-move');
      const now = io.now(), move = C.legalMoves(g.s).find(x => x.from === m.from && x.to === m.to && (x.promo || '') === (m.promo || '')); if (!move) fail('bad-move');
      g.clocks[i] -= now - g.at; g.at = now; if (g.clocks[i] <= 0) return this.late(g);
      g.moves.push({ move, san: C.san(g.s, move) }); g.s = C.makeMove(g.s, move); g.no++; g.offer = -1;
      const k = C.posKey(g.s); g.seen[k] = (g.seen[k] || 0) + 1; say({ e: 'move', seat: i });
      const v = C.verdict(g.s, g.seen); return v && { winners: v.winner ? [v.winner === 'w' ? g.white : 1 - g.white] : [], why: v.why };
    },
    due(g) { return g.at + g.clocks[this.turn(g)]; },
    late(g) { const i = this.turn(g), other = 1 - i, side = this.side(g, other); g.clocks[i] = 0; const alone = g.s.board.filter(p => p && C.colorOf(p) === side).length === 1; return { winners: alone ? [] : [other], why: 'time' }; },
    played() {}, leave() {},
    show(g, io) { const c = [...g.clocks]; c[this.turn(g)] = Math.max(0, c[this.turn(g)] - (io.now() - g.at)); return { s: g.s, no: g.no, white: g.white, turn: this.turn(g), moves: g.moves.map((x, i) => i === g.moves.length - 1 ? x : { san: x.san }), clocks: c, offer: g.offer }; }
  }
};

export class Table {
  constructor(io, state) { this.io = io; this.s = state; this.events = []; this.dirty = true; }
  static create(io, code, cfg) {
    const kind = GAMES[cfg?.game]; if (!kind) fail('bad-game');
    return new Table(io, { code, game: cfg.game, fee: FEES.includes(cfg.fee) ? cfg.fee : 0, max: Number.isInteger(cfg.max) && cfg.max >= 2 && cfg.max <= kind.most ? cfg.max : kind.most, seats: [], host: null, phase: 'lobby', g: null, result: null, banned: [], pot: '', potFrom: 0, potTo: null, potKind: '' });
  }
  get rules() { return GAMES[this.s.game]; }
  say = ev => { this.events.push(ev); this.dirty = true; };
  seatOf(pid) { return this.s.seats.findIndex(x => x.pid === pid); }
  join(pid, profile, uid = '') {
    const s = this.s; if (s.banned.includes(pid) || (uid && s.banned.includes(uid))) fail('removed');
    if (s.fee && !uid) fail('credits-sign-in');
    if (s.phase !== 'lobby') fail('started'); if (s.seats.length >= s.max) fail('full');
    s.seats.push({ pid, uid, name: clean(profile?.name) || 'Player', av: Number.isInteger(profile?.av) && profile.av >= 0 && profile.av < 12 ? profile.av : 0, ready: false, online: true, seenAt: this.io.now(), wins: 0, gone: false });
    s.host ||= pid; this.say({ e: 'join', seat: s.seats.length - 1 });
  }
  online(pid, on) { const x = this.s.seats[this.seatOf(pid)]; if (!x || x.online === on) return; x.online = on; x.seenAt = this.io.now(); this.say({ e: on ? 'back' : 'away', seat: this.seatOf(pid) }); }
  here() { return this.s.seats.map((x, i) => i).filter(i => !this.s.seats[i].gone); }
  moveHost() { const s = this.s, x = s.seats.find(p => !p.gone && p.online) || s.seats.find(p => !p.gone); s.host = x ? x.pid : null; }
  leave(pid) {
    const s = this.s, i = this.seatOf(pid); if (i < 0) return; this.say({ e: 'left', name: s.seats[i].name });
    if (s.phase === 'lobby') s.seats.splice(i, 1);
    else s.seats[i] = { ...s.seats[i], pid: 'gone-' + i, uid: '', gone: true, online: false }; // the chair stays on the board until the next game
    if (s.phase === 'play') { this.rules.leave(s.g, i, this.io); if (this.here().length === 1) this.end({ winners: this.here(), why: 'left' }); }
    if (s.host === pid) this.moveHost();
  }
  toLobby() { const s = this.s; Object.assign(s, { phase: 'lobby', g: null, result: null, seats: s.seats.filter(x => !x.gone) }); this.say({ e: 'cfg' }); }
  checkStart() {
    const s = this.s; if (s.phase === 'over') this.toLobby(); if (s.seats.length < 2) fail('need-two');
    if (s.seats.some(x => x.pid !== s.host && !x.ready)) fail('not-ready');
    if (s.fee && s.seats.some(x => !x.uid)) fail('credits-sign-in');
  }
  handle(pid, m) {
    const s = this.s, i = this.seatOf(pid); if (i < 0) fail('not-seated');
    const me = s.seats[i], host = () => pid === s.host || fail('host-only'), lobby = () => s.phase === 'lobby' || fail('started');
    switch (m.t) {
      case 'ready': if (s.phase === 'play') return; me.ready = !!m.v; return this.say({ e: 'cfg' });
      case 'fee': host(); lobby(); if (!FEES.includes(m.v)) fail('bad-move'); s.fee = m.v; for (const x of s.seats) x.ready = false; return this.say({ e: 'cfg' }); // everyone agrees again
      case 'kick': { host(); if (s.phase === 'play') fail('started'); const x = s.seats[this.seatOf(m.pid)]; if (!x || x === me) fail('bad-move'); s.banned.push(x.pid); if (x.uid) s.banned.push(x.uid); this.leave(x.pid); return this.io.kick?.(m.pid); }
      case 'start': {
        host(); if (s.phase === 'play') fail('started'); this.checkStart();
        for (const x of s.seats) x.ready = false; Object.assign(s, { phase: 'play', result: null, pot: '', potTo: null, g: this.rules.start(s.seats.length, this.io.below, this.io.now()) }); return this.say({ e: 'start' });
      }
      case 'lobby': host(); if (s.phase !== 'over') fail('bad-move'); return this.toLobby();
      case 'move': {
        if (s.phase !== 'play') fail('not-playing'); if (this.rules.turn(s.g) !== i) fail('not-your-turn');
        if (m.no !== s.g.no) fail('late'); // a repeated or delayed message can never act on a later turn
        this.rules.played(s.g, i); const end = this.rules.act(s.g, i, m, this.io, this.say); if (end) this.end(end); return;
      }
      case 'resign': if (s.phase !== 'play') fail('not-playing'); if (s.game !== 'chess') fail('bad-move'); return this.end({ winners: [1 - i], why: 'resign' });
      case 'draw': // offer, accept or refuse
        if (s.phase !== 'play') fail('not-playing'); if (s.game !== 'chess') fail('bad-move');
        if (m.v === false) { if (s.g.offer === 1 - i) { s.g.offer = -1; this.say({ e: 'nodraw', seat: i }); } return; }
        if (s.g.offer === 1 - i) return this.end({ winners: [], why: 'agreed' }); s.g.offer = i; return this.say({ e: 'offer', seat: i });
      case 'leave': return this.leave(pid);
      default: fail('bad-move');
    }
  }
  end({ winners, why }) {
    const s = this.s; s.phase = 'over'; s.result = { winners, why }; for (const i of winners) s.seats[i].wins++;
    if (s.pot) { s.potTo = (winners.length ? winners : this.here()).map(i => s.seats[i].uid); s.potKind = winners.length ? 'prize' : 'draw'; }
    this.say({ e: 'over' });
  }
  // Called when wake() has passed.
  tick() {
    const s = this.s, now = this.io.now(), h = s.seats[this.seatOf(s.host)];
    if (h && !h.online && now - h.seenAt >= AWAY_MS && s.seats.some(x => x.online && !x.gone)) { this.moveHost(); this.say({ e: 'cfg' }); }
    if (s.phase === 'play' && this.awake() && now >= this.rules.due(s.g, s.seats)) { const end = this.rules.late(s.g, this.io, this.say); this.dirty = true; if (end) this.end(end); }
  }
  // With nobody connected the game waits. A chess clock keeps running.
  awake() { return this.s.game === 'chess' || this.s.seats.some(x => x.online && !x.gone); }
  wake() {
    const s = this.s, h = s.seats[this.seatOf(s.host)], list = [];
    if (h && !h.online && s.seats.some(x => x.online && !x.gone)) list.push(h.seenAt + AWAY_MS);
    if (s.phase === 'play' && this.awake()) list.push(this.rules.due(s.g, s.seats));
    return list.length ? Math.min(...list) : 0;
  }
  view(pid) {
    const s = this.s;
    return { t: 'state', code: s.code, game: s.game, fee: s.fee, max: s.max, phase: s.phase, me: this.seatOf(pid), host: this.seatOf(s.host), pot: s.pot ? s.fee * s.potFrom : 0, result: s.result, ev: this.events,
      seats: s.seats.map(x => ({ pid: x.pid, name: x.name, av: x.av, member: !!x.uid, ready: x.ready, online: x.online, wins: x.wins, gone: x.gone })), g: s.g && this.rules.show(s.g, this.io, s.seats) };
  }
  flush() { this.events = []; this.dirty = false; }
}
