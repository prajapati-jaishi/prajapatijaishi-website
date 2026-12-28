// The table on screen: seats, cards, dragging and animation. It shows a view from the server and reports what the player does; it decides nothing.
import { kind, role, setType, isPair, RANKS, SUITS, isWild } from './engine/cards.mjs';
import { arrangeCards } from './engine/ai.mjs';
import { T, num } from './words.mjs';
import { face } from './faces.mjs';
import { sound } from './sound.mjs';

export const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const text = (tag, cls, s) => { const e = el(tag, cls); e.textContent = s; return e; };
const SUIT_NAME = { S: ['spades', 'सुरथ'], H: ['hearts', 'पान'], D: ['diamonds', 'इँटा'], C: ['clubs', 'चिडी'] }, RANK_NAME = { A: 'ace', J: 'jack', Q: 'queen', K: 'king', T: '10' };
export const cardName = id => id[0] === 'M' ? 'Man card' : id[0] === 'W' ? 'Superman card' : (RANK_NAME[id[0]] || id[0]) + ' of ' + SUIT_NAME[id[1]][0];
export function paint(node, id) { const [x, y] = id === 'back' ? [0, 4] : id[1] === '*' ? [id[0] === 'M' ? 1 : 2, 4] : [RANKS.indexOf(id[0]), SUITS.indexOf(id[1])]; node.style.backgroundPosition = `${x / 12 * 100}% ${y / 4 * 100}%`; return node; }
export const flat = id => { const c = paint(el('i', 'mg-flat'), id); c.setAttribute('role', 'img'); c.setAttribute('aria-label', cardName(id)); return c; };
export const setRow = (cards, tiplu) => { const r = el('span', 'mg-set'); for (const c of cards) { const f = flat(c); const w = tiplu && role(c, tiplu); if (w) f.classList.add('wild'); r.append(f); } return r; };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
export const marriageOf = (set, tiplu) => tiplu && set.length === 3 && new Set(set.map(c => role(c, tiplu))).size === 3 && set.every(c => ['tiplu', 'poplu', 'jhiplu'].includes(role(c, tiplu)));

export class Board {
  // on: { draw(from), throw(id), changed(), pod(seat) }
  constructor(root, on) {
    this.root = root; this.on = on; this.cards = new Map(); this.groups = []; this.picked = new Set(); this.pods = []; this.photos = [];
    root.innerHTML = '<div class="mg-wood"><div class="mg-felt"><span class="mg-mark" aria-hidden="true">म्यारिज</span></div></div>';
    this.slots = { stock: el('button', 'mg-slot mg-stock'), pile: el('button', 'mg-slot mg-pile'), maal: el('button', 'mg-slot mg-maal') };
    for (const k in this.slots) { this.slots[k].type = 'button'; root.append(this.slots[k]); }
    this.slots.stock.innerHTML = '<i class="mg-flat"></i><i class="mg-flat"></i><i class="mg-flat"></i><b></b><span></span>'; this.slots.pile.innerHTML = '<span></span>'; this.slots.maal.innerHTML = '<i class="mg-flat"></i><span></span>';
    this.slots.stock.querySelectorAll('i').forEach(i => paint(i, 'back')); paint(this.slots.maal.querySelector('i'), 'back');
    this.podBox = el('div', 'mg-pods'); this.layer = el('div', 'mg-layer'); this.tags = el('div', 'mg-tags'); this.air = el('div', 'mg-air'); root.append(this.podBox, this.layer, this.tags, this.air);
    this.slots.maal.onclick = () => on.maal?.(); this.dragging(); this.size = new ResizeObserver(() => { if (this.v) this.place(true); }); this.size.observe(root);
  }
  destroy() { this.size.disconnect(); clearInterval(this.clock); this.timers?.forEach(clearTimeout); }

  // ---- positions ----
  measure() {
    const W = this.root.clientWidth, H = this.root.clientHeight, tall = H > W * 1.05, watch = !this.v || this.v.me < 0, small = Math.min(W, H) < 520, shared = watch && this.handSeat() >= 0;
    const wide = tall && W >= 600, handH = watch ? (shared ? H * 0.2 : 0) : tall ? Math.min(H * 0.36, wide ? 440 : 330) : Math.min(Math.max(H * 0.31, 104), 250), bar = this.bar ?? 46, foot = watch ? H * 0.02 : tall ? 118 : small ? 6 : 14;
    const hand = { x: W * (tall ? 0.02 : small ? 0.13 : 0.12), w: W * (tall ? 0.96 : small ? 0.74 : 0.76), h: handH, y: H - handH - foot };
    if (tall) hand.y = H - handH - foot;
    const n = this.v?.seats.length || 4, others = watch ? n : n - 1, av = tall ? (wide ? 84 : others > 3 ? 46 : 54) : small ? 42 : watch ? Math.min(118, H * 0.11) : Math.min(84, H * 0.095), top = bar + (tall ? 8 : small ? 2 : 10), midTop = top + av + (tall ? 74 : small ? 48 : 96), midH = hand.y - midTop;
    const low = small && !tall, cw = Math.min(tall ? (wide ? 118 : 74) : watch ? 150 : 120, Math.max(38, Math.min(midH - (low ? 32 : 0), H * 0.3) / 1.4 - (low ? 0 : 10))), cy = watch && !shared ? H * 0.56 : midTop + (midH - (low ? 32 : 0)) / 2;
    return { W, H, tall, wide, watch, small, hand, av, top, cw, cy, n, others, bar };
  }
  // The other seats, left to right, so that the next player to act sits on the side the play moves to.
  seatSpot(i) {
    const m = this.m, { W, H } = m;
    if (m.watch) { const P = { 2: [[17, 46], [83, 46]], 3: [[15, 52], [50, 17], [85, 52]], 4: [[13, 58], [30, 18], [70, 18], [87, 58]], 5: [[12, 60], [24, 20], [50, 15], [76, 20], [88, 60]] }[m.n]; const [x, y] = P[this.v.cfg.anticlockwise ? m.n - 1 - i : i]; return { x: W * x / 100, y: H * y / 100 }; }
    if (i === this.v.me) return m.tall ? { x: 12 + m.av / 2, y: H - 34 - m.av / 2 } : { x: W * 0.062, y: H - m.hand.h * 0.55 };
    const steps = (i - this.v.me + m.n) % m.n, slot = steps - 1, f = { 1: [50], 2: [27, 73], 3: [17, 50, 83], 4: [12, 37, 63, 88] }[m.others][slot], edge = Math.abs(f - 50) / 38;
    return { x: W * f / 100, y: m.top + m.av / 2 + (m.tall ? edge * 10 : m.small ? edge * 8 : edge * edge * H * 0.05) };
  }
  handSeat() { const v = this.v; if (!v) return -1; if (v.me >= 0) return v.me; const open = v.seats.map((x, i) => i).filter(i => v.seats[i].share && v.seats[i].hand); return open.includes(v.g?.turn) ? v.g.turn : open[0] ?? -1; }
  // Finds the number of rows and the card size that keep every corner as readable as possible.
  handPlan() {
    const { hand, tall, small } = this.m, gs = this.groups, out = new Map(), tags = []; if (!gs.length) return { out, tags, cw: 60 };
    let best = null; const N = gs.reduce((n, g) => n + g.length, 0), lift = small ? 10 : 16;
    for (let rows = 1; rows <= (tall ? 3 : 2); rows++) {
      const lines = [[]]; let c = 0; for (const g of gs) { if (lines.length < rows && c && c + g.length / 2 > N / rows * lines.length) lines.push([]); lines.at(-1).push(g); c += g.length; }
      const step = 0.7, H = hand.h - lift; let cw = Math.min(tall && !this.m.wide ? 92 : 150, H / 1.4 / (1 + (lines.length - 1) * step)); const gap = small ? 7 : 12;
      for (const l of lines) { const n = l.flat().length; cw = Math.min(cw, (hand.w - (l.length - 1) * gap) / (l.length + (n - l.length) * 0.29)); }
      const strips = lines.map(l => { const n = l.flat().length, free = n - l.length; return free ? Math.min(cw * (small ? 0.42 : 0.46), (hand.w - (l.length - 1) * gap - l.length * cw) / free) : cw; }), q = Math.min(...strips, cw * 0.31) + cw * 0.05;
      if (!best || q > best.q + 0.4) best = { q, lines, cw, strips, gap, step };
    }
    const { lines, cw, strips, gap, step } = best, ch = cw * 1.4, block = ch * (1 + (lines.length - 1) * step), y0 = hand.y + hand.h - block; this.root.parentElement.style.setProperty('--hand', this.m.H - y0 + 'px');
    lines.forEach((l, r) => {
      const s = strips[r], w = l.reduce((a, g) => a + cw + (g.length - 1) * s, 0) + (l.length - 1) * gap; let x = hand.x + (hand.w - w) / 2; const y = y0 + r * ch * step;
      for (const g of l) { const x0 = x; g.forEach((id, i) => out.set(id, { x: x0 + i * s, y, w: cw, z: 100 + out.size, s })); x += (g.length - 1) * s + cw; tags.push({ g, x: x0, w: x - x0, y: y + (r < lines.length - 1 ? ch * step : ch), row: r }); x += gap; }
    });
    return { out, tags, cw, ch, rows: lines.length };
  }

  // ---- drawing ----
  update(v) {
    const old = this.v; this.v = v; if (this.photosV !== v.photos) this.podKey = ''; this.takeHand(old); this.place(false, v.ev || []);
    clearInterval(this.clock); this.leftAt = v.left === null ? 0 : performance.now() + v.left; this.clock = setInterval(() => this.tick(), 200); this.tick();
  }
  setPhotos(p) { this.photos = p.list; this.photosV = p.v; this.podKey = ''; if (this.v) this.place(true); }
  // Keeps the player's own order. A new card goes to the right end; a new round, or opening the Maal, sorts again.
  takeHand(old) {
    const v = this.v, i = this.handSeat(), me = v.seats[i], ids = me?.hand ? me.hand.concat(me.locked || []) : [], key = [v.matchNo, v.roundNo, i, me?.seen].join(); this.fresh = null;
    if (key !== this.handKey) { this.handKey = key; let kept = null; try { const k = JSON.parse(sessionStorage.getItem('pj-marriage-hand')); if (k?.key === key + v.code) kept = k.groups; } catch {} this.groups = kept || (v.phase === 'deal' ? [ids.slice()] : this.sorted(ids)); this.picked.clear(); }
    const have = new Set(ids), known = new Set(this.groups.flat()); this.groups = this.groups.map(g => g.filter(c => have.has(c))).filter(g => g.length); for (const c of [...this.picked]) if (!have.has(c)) this.picked.delete(c);
    const add = ids.filter(c => !known.has(c)); if (add.length) { if (add.length > 3 || v.me < 0) this.groups = this.sorted(ids); else { this.groups.push(...add.map(c => [c])); this.fresh = add[0]; } }
    if (old?.phase === 'deal' && v.phase === 'play') this.groups = this.sorted(ids); if (v.me < 0 && v.g && v.g.step !== 'discard') this.groups = this.sorted(ids);
    this.keep();
  }
  keep() { try { sessionStorage.setItem('pj-marriage-hand', JSON.stringify({ key: this.handKey + this.v.code, groups: this.groups })); } catch {} }
  sorted(ids, how = 'sets') {
    const v = this.v, me = v.seats[this.handSeat()] || {};
    if (how === 'suit' || how === 'rank') { const by = {}; for (const c of ids) (by[how === 'suit' ? c[1] : c[0]] ||= []).push(c); const order = how === 'suit' ? 'SHCD*' : RANKS + 'MW'; return Object.keys(by).sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(k => by[k].sort((a, b) => RANKS.indexOf(a[0]) - RANKS.indexOf(b[0]) || a[1].localeCompare(b[1]))); }
    return arrangeCards(ids, { tiplu: this.tiplu(), way: me.way, multi: v.cfg.multi, dublee: v.g?.dublee });
  }
  sort(how) { this.groups = this.sorted(this.groups.flat(), how); this.picked.clear(); this.keep(); this.place(); this.on.changed(); sound('shuffle'); }
  group() { const ids = [...this.picked]; this.groups = this.groups.map(g => g.filter(c => !this.picked.has(c))).filter(g => g.length); this.groups.push(ids); this.picked.clear(); this.keep(); this.place(); this.on.changed(); sound('place'); }
  tiplu() { return this.v?.g?.tiplu || null; }
  tagOf(g) {
    const t = this.tiplu(), v = this.v; if (g.length === 2 && isPair(g) && (v.seats[this.handSeat()]?.way === 'dublee' || this.groups.filter(x => isPair(x)).length >= 4)) return 'pair';
    if (g.length !== 3) return ''; if (marriageOf(g, t)) return 'marriage'; const s = setType(g, t, v.cfg.multi); return s === 'trial' && !t ? '' : s || '';
  }

  place(still, events = []) {
    const v = this.v, m = this.m = this.measure(), g = v.g; if (!m.W) return; const r = this.root; r.classList.toggle('tall', m.tall); r.classList.toggle('small', m.small); r.classList.toggle('many', m.tall && !m.wide && m.others > 3); r.classList.toggle('watch', m.watch);
    r.classList.toggle('still', !!still || calm.matches); this.seatsDraw();
    const mid = m.W / 2, cx = { maal: mid - m.cw * 1.2, stock: mid, pile: mid + m.cw * 1.2 }; this.spot = {};
    for (const k in this.slots) { const s = this.slots[k]; this.spot[k] = { x: cx[k] - m.cw / 2, y: m.cy - m.cw * 0.7, w: m.cw }; s.style.cssText = `left:${this.spot[k].x}px;top:${this.spot[k].y}px;width:${m.cw}px;height:${m.cw * 1.4}px`; s.hidden = !g; }
    if (!g) { this.layer.replaceChildren(); this.cards.clear(); this.tags.replaceChildren(); return; }
    const S = this.slots, my = v.phase === 'play' && g.turn === v.me, drawing = my && g.step === 'draw';
    S.stock.querySelector('b').textContent = num(g.stock); S.stock.querySelector('span').textContent = T('pack'); S.stock.setAttribute('aria-label', `${T('draw')}: ${T('pack')}, ${num(g.stock)}`); S.stock.classList.toggle('go', drawing); S.stock.disabled = !drawing; S.stock.style.setProperty('--n', Math.min(3, Math.ceil(g.stock / 25)));
    const can = drawing && !g.noTake; S.pile.querySelector('span').textContent = T('thrown'); S.pile.classList.toggle('go', can); S.pile.classList.toggle('no', drawing && !!g.noTake); S.pile.disabled = !drawing; S.pile.setAttribute('aria-label', `${T('take')}: ${g.discards.length ? cardName(g.discards.at(-1)) : ''}`);
    S.maal.querySelector('span').textContent = T('maal'); S.maal.classList.toggle('none', !g.chosen); S.maal.classList.toggle('open', !!g.tiplu); S.maal.setAttribute('aria-label', T('maal') + ': ' + (g.tiplu ? cardName(g.tiplu) : g.chosen ? T('hidden') : T('notYet')));

    const plan = this.plan = this.handPlan(), want = new Map(plan.out), dealt = events.find(e => e.e === 'deal') && !calm.matches && !still;
    for (const id of this.picked) { const p = want.get(id); if (p) p.y -= plan.ch * 0.14; }
    g.discards.slice(-4).forEach((id, i, a) => { let h = 0; for (const c of id) h = h * 31 + c.charCodeAt(0); want.set(id, { ...this.spot.pile, r: i === a.length - 1 ? (h % 9) - 4 : (h % 31) - 15, z: 20 + i, pile: 1 }); });
    if (g.tiplu) want.set(g.tiplu, { ...this.spot.maal, z: 10, r: 0, maal: 1 });
    const from = {}, to = {}; // where cards come from and go to, told by the events
    for (const e of events) {
      if (e.e === 'draw') { if (e.from === 'stock') { if (e.card && want.has(e.card)) from[e.card] = { ...this.spot.stock, back: 1 }; else this.fly(this.spot.stock, this.podSpot(e.seat)); } else to[e.card] = this.podSpot(e.seat); }
      if (e.e === 'discard') from[e.card] = this.podSpot(e.seat); if (e.e === 'finish') { from[e.card] = this.podSpot(e.seat); e.groups.flat().forEach(c => { to[c] = this.podSpot(e.seat); }); }
      if (e.e === 'show' || e.e === 'tunnela') e.groups.flat().forEach(c => { to[c] = this.podSpot(e.seat); });
      if (e.e === 'show' && g.tiplu) from[g.tiplu] = { ...this.spot.stock, back: 1 };
    }
    for (const [id, c] of this.cards) if (!want.has(id)) { this.cards.delete(id); if (to[id] && !still) { this.move(c, { ...to[id], r: 0 }); c.classList.add('go-away'); setTimeout(() => c.remove(), 420); } else c.remove(); }
    let n = 0; const mine = new Set(plan.out.keys());
    for (const [id, p] of want) {
      let c = this.cards.get(id); const src = from[id] || (dealt && mine.has(id) ? { ...this.spot.stock, back: 1 } : null);
      if (!c) {
        c = el('div', 'mg-card', '<div class="mg-in"><i class="mg-flat f"></i><i class="mg-flat b"></i></div>'); paint(c.querySelector('.f'), id); paint(c.querySelector('.b'), 'back'); c.dataset.id = id; this.cards.set(id, c); this.layer.append(c);
        if (src && !still) { c.classList.add('jump'); if (src.back) c.classList.add('down'); this.move(c, src); c.getBoundingClientRect(); c.classList.remove('jump'); } else c.classList.add('fade');
      }
      if (dealt && mine.has(id)) { const d = 1200 + n++ * 88; c.style.transitionDelay = d + 'ms'; c.style.setProperty('--flip', d + 180 + 'ms'); setTimeout(() => { c.style.transitionDelay = ''; c.style.setProperty('--flip', '0ms'); }, d + 700); } 
      c.classList.remove('down'); const hand = mine.has(id), lockd = hand && v.seats[this.handSeat()]?.locked?.includes(id); c.classList.toggle('hand', hand && v.me >= 0); c.classList.toggle('pick', this.picked.has(id)); c.classList.toggle('fresh', id === this.fresh || (hand && g.drawn?.id === id)); c.classList.toggle('lock', !!lockd);
      const w = g.tiplu && !p.maal ? role(id, g.tiplu) : ''; c.dataset.w = w ? { tiplu: 'T', poplu: 'P', jhiplu: 'J', alter: 'A', joker: '★', man: '★', super: '★' }[w] : '';
      if (hand && v.me >= 0) { c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-pressed', this.picked.has(id)); } else { c.removeAttribute('tabindex'); c.removeAttribute('aria-pressed'); c.setAttribute('role', 'img'); }
      c.setAttribute('aria-label', cardName(id) + (w ? ', ' + T({ alter: 'alterC', man: 'manC', super: 'superC' }[w] || w) : '')); if (this.drag?.c !== c) this.move(c, p);
    }
    this.tags.replaceChildren(...plan.tags.map(t => { const k = v.phase === 'deal' ? '' : this.tagOf(t.g); if (!k) return null; const e = text('span', 'mg-tag ' + k, T('g_' + k)); e.style.cssText = `left:${t.x}px;width:${t.w}px;top:${t.y}px`; e.style.zIndex = 300 + t.row * 0; return e; }).filter(Boolean));
    if (dealt) this.dealShow();
  }
  move(c, p) { c.style.width = p.w + 'px'; c.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.r || 0}deg)`; if (p.z) c.style.zIndex = p.z; }
  podSpot(i) { const p = this.seatSpot(i), w = this.m.cw * 0.55; return { x: p.x - w / 2, y: p.y - w * 0.7, w, z: 400 }; }
  // A face-down card flying between two places. Nobody can learn anything from it, because the page itself does not know the card.
  fly(a, b, delay = 0) { if (calm.matches) return; const c = paint(el('i', 'mg-flat mg-fly'), 'back'); this.air.append(c); c.style.width = a.w + 'px'; const at = p => `translate(${p.x}px,${p.y}px) scale(${p.w / a.w})`; c.animate([{ transform: at(a) }, { transform: at(b), opacity: 1, offset: 0.9 }, { transform: at(b), opacity: 0 }], { duration: 430, delay, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' }).onfinish = () => c.remove(); }
  dealShow() {
    this.timers = []; const S = this.slots.stock; S.classList.add('mix'); this.timers.push(setTimeout(() => S.classList.remove('mix'), 1150)); sound('shuffle'); const v = this.v;
    for (let r = 0; r < 21; r++) { sound('deal', 1.2 + r * 0.088); v.seats.forEach((x, i) => { if (i !== v.me && r % 3 === 0) this.fly(this.spot.stock, this.podSpot(i), 1200 + r * 88 + i * 24); }); }
  }

  seatsDraw() {
    const v = this.v, m = this.m, key = JSON.stringify([m.W, m.H, v.seats.map(x => [x.name, x.av, x.photo, x.pid]), this.photosV, this.photos.length]);
    if (key !== this.podKey) {
      this.podKey = key; this.podBox.replaceChildren(); this.pods = v.seats.map((x, i) => {
        const p = el('button', 'mg-pod'), s = this.seatSpot(i), av = i === v.me && !m.tall ? m.av * (m.small ? 1 : 1.15) : m.av; p.type = 'button'; p.style.cssText = `left:${s.x}px;top:${s.y - av / 2}px;--av:${av}px`; p.classList.toggle('me', i === v.me);
        p.innerHTML = `<span class="mg-av"><span class="mg-pic"></span><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="t" cx="50" cy="50" r="46" pathLength="100"/></svg><b class="mg-sec"></b><i class="mg-d">D</i><i class="mg-v"></i></span><span class="mg-who"><strong></strong><small></small></span><span class="mg-info"></span><span class="mg-laid"></span>`;
        const pic = p.querySelector('.mg-pic'), url = x.photo && this.photos[i]; if (url) { const im = new Image(); im.alt = ''; im.src = url; pic.append(im); } else pic.innerHTML = face(x.av); p.onclick = () => this.on.pod(i); this.podBox.append(p); return p;
      });
    }
    v.seats.forEach((x, i) => {
      const p = this.pods[i], g = v.g, on = v.phase === 'play' && g?.turn === i; p.classList.toggle('on', on); p.classList.toggle('off', !x.online); p.classList.toggle('seen', !!x.seen); p.classList.toggle('dealer', g?.dealer === i); p.dataset.voice = x.voice || 0;
      p.querySelector('strong').textContent = i === v.me ? T('you') : x.name; p.querySelector('small').textContent = num(x.score); const info = p.querySelector('.mg-info'); info.replaceChildren(); const chip = (s, c = '', t = '') => { const e = text('i', c, s); if (t) e.title = t; info.append(e); };
      if (g && !g.result) { chip(num(x.count), 'n', T('cardsLeft', { n: x.count })); if (x.way === 'dublee') chip(T('g_pair'), 'd'); else if (x.seen) chip(T('maal') + ' ✓', 's', T('sawMaal')); } if (x.auto || !x.online) chip(T('away'), 'a');
      p.setAttribute('aria-label', `${x.name}, ${T('score')} ${num(x.score)}${g ? ', ' + T('cardsLeft', { n: x.count }) + ', ' + T(x.seen ? 'sawMaal' : 'notSeen') : ''}`);
      const laid = p.querySelector('.mg-laid'), sets = g && !g.result ? [...(x.shown || []), ...(x.tunnelas || []).filter(t => !(x.shown || []).some(s => s.includes(t[0])))] : [], k = sets.flat().join() + (g?.tiplu || ''); if (laid.dataset.k !== k) { laid.dataset.k = k; laid.replaceChildren(...sets.slice(0, 7).map(s => setRow(s, g.tiplu))); laid.classList.toggle('pairs', sets.length > 4); }
    });
  }
  tick() {
    const v = this.v; if (!v) return; const left = this.leftAt ? Math.max(0, this.leftAt - performance.now()) : null, on = v.phase === 'play' ? v.g.turn : -1, whole = (v.cfg.turn || 0) * 1000;
    this.pods.forEach((p, i) => { const s = p.querySelector('.mg-sec'), c = p.querySelector('.t'); if (i !== on || left === null || !whole) { s.textContent = ''; c.style.strokeDashoffset = i === on ? 0 : 100; p.classList.remove('hurry'); return; } const sec = Math.ceil(left / 1000); s.textContent = num(sec); c.style.strokeDashoffset = 100 - left / whole * 100; p.classList.toggle('hurry', sec <= 10); if (i === v.me && sec <= 5 && sec > 0 && this.lastTick !== sec) { this.lastTick = sec; sound('tick'); } });
    this.on.tick?.(left);
  }
  bubble(i, s, big) { const p = this.pods[i]; if (!p || !this.m) return; const spot = this.seatSpot(i), b = text('span', 'mg-bubble' + (big ? ' big' : ''), s); b.style.left = Math.min(Math.max(spot.x, 90), this.m.W - 90) + 'px'; b.style.top = (i === this.v.me ? spot.y - this.m.av * 1.2 - 14 : spot.y + this.m.av * 0.55) + 'px'; this.air.append(b); setTimeout(() => b.remove(), big ? 2600 : 4200); }
  confetti() { if (calm.matches) return; const col = ['#f5b700', '#dc143c', '#2a62d8', '#28b36a', '#fff', '#ff7ab8']; for (let i = 0; i < 110; i++) { const c = el('i', 'mg-conf'); c.style.cssText = `left:${Math.random() * 100}%;background:${col[i % 6]};animation-delay:${Math.random() * 1.6}s;animation-duration:${2.4 + Math.random() * 2}s;--x:${Math.random() * 200 - 100}px;--r:${Math.random() * 900}deg`; this.air.append(c); setTimeout(() => c.remove(), 6500); } }

  // ---- touch, mouse and keyboard ----
  dragging() {
    const L = this.layer, at = e => { const r = this.root.getBoundingClientRect(), z = r.width / this.root.clientWidth || 1; return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };
    const overPile = p => { const s = this.spot.pile, k = this.m.cw * 0.5; return p.x > s.x - k && p.x < s.x + s.w + k && p.y > s.y - k && p.y < s.y + s.w * 1.4 + k; };
    L.addEventListener('pointerdown', e => {
      const c = e.target.closest('.mg-card.hand'); if (!c || e.button || this.drag || this.v.me < 0) return; const p = at(e), pos = this.plan.out.get(c.dataset.id); if (!pos) return; e.preventDefault(); c.setPointerCapture(e.pointerId);
      this.drag = { c, id: c.dataset.id, sx: p.x, sy: p.y, dx: p.x - pos.x, dy: p.y - pos.y, w: pos.w, go: false, pid: e.pointerId };
    });
    L.addEventListener('pointermove', e => {
      const d = this.drag; if (!d || e.pointerId !== d.pid) return; const p = at(e); if (!d.go) { if (Math.hypot(p.x - d.sx, p.y - d.sy) < 7) return; d.go = true; d.c.classList.add('drag'); this.root.classList.add('holding'); sound('pick'); }
      this.move(d.c, { x: p.x - d.dx, y: p.y - d.dy, w: d.w, z: 900 }); this.slots.pile.classList.toggle('drop', this.mayThrow() && overPile(p));
    });
    const end = (e, stop) => {
      const d = this.drag; if (!d || e.pointerId !== d.pid) return; this.drag = null; d.c.classList.remove('drag'); this.root.classList.remove('holding'); this.slots.pile.classList.remove('drop');
      if (stop) return this.place(); if (!d.go) return this.toggle(d.id); const p = at(e); if (this.mayThrow() && overPile(p)) { this.place(); return this.on.throw(d.id); } this.drop(d.id, p.x - d.dx + d.w * 0.2, p.y);
    };
    L.addEventListener('pointerup', e => end(e)); L.addEventListener('pointercancel', e => end(e, true)); L.addEventListener('keydown', e => { const c = e.target.closest('.mg-card.hand'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.toggle(c.dataset.id); } });
    // The pack and the thrown card: tap, or pull a card down to the hand.
    for (const k of ['stock', 'pile']) { const s = this.slots[k]; let start = null; s.addEventListener('pointerdown', e => { start = at(e); s.setPointerCapture(e.pointerId); }); s.addEventListener('pointermove', e => { if (!start) return; const p = at(e); s.style.setProperty('--pull', Math.max(0, Math.min(60, p.y - start.y)) + 'px'); if (k === 'pile') { const top = this.v.g?.discards.at(-1), c = this.cards.get(top); if (c && !s.disabled && Math.hypot(p.x - start.x, p.y - start.y) > 7) { c.classList.add('drag'); this.move(c, { x: this.spot.pile.x + p.x - start.x, y: this.spot.pile.y + p.y - start.y, w: this.spot.pile.w, z: 900 }); } } });
      const done = () => { start = null; s.style.removeProperty('--pull'); const c = this.cards.get(this.v?.g?.discards.at(-1)); c?.classList.remove('drag'); }; s.addEventListener('pointerup', done); s.addEventListener('pointercancel', done); s.addEventListener('click', () => { this.on.draw(k === 'stock' ? 'stock' : 'discard'); this.place(); }); }
  }
  mayThrow() { const v = this.v, g = v.g; return v.phase === 'play' && g.turn === v.me && g.step === 'discard'; }
  toggle(id) { this.picked.has(id) ? this.picked.delete(id) : this.picked.add(id); sound('pick'); this.place(); this.on.changed(); }
  drop(id, x, y) {
    const { tags, out, ch } = this.plan, rowY = [...new Set(tags.map(t => out.get(t.g[0]).y))], row = rowY.reduce((a, b) => Math.abs(b + ch * 0.4 - y) < Math.abs(a + ch * 0.4 - y) ? b : a), line = tags.filter(t => out.get(t.g[0]).y === row);
    const hit = line.find(t => x > t.x - 4 && x < t.x + t.w - out.get(t.g[0]).w * 0.25); const strip = g => out.get(g[0]).s;
    if (hit) { const g = hit.g; let i = g.filter(c => c !== id && out.get(c).x + strip(g) * 0.5 < x).length; const same = g.includes(id); if (same) { g.splice(g.indexOf(id), 1); g.splice(i, 0, id); } else { this.pull(id); g.splice(i, 0, id); } }
    else { const next = line.find(t => t.x > x), at = next ? this.groups.indexOf(next.g) : line.length ? this.groups.indexOf(line.at(-1).g) + 1 : this.groups.length, mark = this.groups[at]; this.pull(id, true); this.groups.splice(mark ? Math.max(0, this.groups.indexOf(mark)) : this.groups.length, 0, [id]); }
    this.groups = this.groups.filter(g => g.length); this.keep(); this.place(); this.on.changed(); sound('place');
  }
  pull(id) { for (const g of this.groups) { const i = g.indexOf(id); if (i >= 0) g.splice(i, 1); } }
}
export { kind, isWild };
