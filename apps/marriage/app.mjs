// The game page: start screen, waiting room, buttons, panels, results, Streamer Mode and sharing. The table itself is board.mjs.
import { Board, el, text, flat, setRow, cardName, marriageOf } from './board.mjs';
import { T, E, num, lang, setLang } from './words.mjs';
import { face } from './faces.mjs';
import { sound, comment, wakeSound, setVol, vol } from './sound.mjs';
import { Online, Practice, createRoom, account, savedPractice } from './link.mjs';
import { Voice } from './voice.mjs';
import { cleanConfig, TABLES } from './engine/rules.mjs';
import { isPureSet, isPair, setType, role, kind, RANKS } from './engine/cards.mjs';
import { showSets, finishSets, dealtTunnelas } from './engine/ai.mjs';
import { REACTIONS } from './engine/room.mjs';
import { FEES } from '../shared/credits.mjs';
import { loadPlayer, creditIcon } from '../../js/player.mjs';

const $ = s => document.querySelector(s), game = $('#game'), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('pj-marriage-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('pj-marriage-' + k, JSON.stringify(v)); } catch {} } };
const me = store.get('me', { name: '', av: Math.floor(Math.random() * 12), photo: '' }), opt = store.get('opt', { lang: 'en', comm: 'ne', fx: 0.8, commVol: 0.9, voice: 1, hints: true, peek: false, felt: 'green', rules: { preset: 'home' }, level: 'normal' });
let user = null, link = null, board = null, v = null, mine = '', chat = [], unread = 0, panelName = '', voice = null, online = false, watch = null, lastMark = '', recorder = null, wakeLock = null, up = true;
const saveOpt = () => { store.set('opt', opt); vol.fx = opt.fx; vol.comm = opt.commVol; vol.voice = opt.voice; vol.lang = opt.comm; setVol(); voice?.setVolume(); };
const btn = (cls, label, on) => { const b = text('button', 'mb ' + cls, label); b.type = 'button'; b.onclick = on; return b; };
const icon = (path, label, on) => { const b = el('button', 'mi', `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.onclick = on; return b; };
const I = { exit: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>', scores: '<path d="M5 20V11M12 20V4M19 20v-6"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14q4 4 8 0M9 9v.5M15 9v.5"/>', gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', live: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 11 6-3v8l-6-3z"/>', book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 8h6M9 12h6"/>' };
const picOf = (x, url) => { const p = el('span', 'mpic'); if (url) { const i = new Image(); i.alt = ''; i.src = url; p.append(i); } else p.innerHTML = face(x.av); return p; };
const nameOf = i => i === v?.me ? T('you') : v?.seats[i]?.name || '';

// ---------- start screen ----------
function words() { document.documentElement.lang = lang === 'ne' ? 'ne' : 'en'; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); }); document.querySelectorAll('[data-lang]').forEach(e => { e.hidden = e.dataset.lang !== lang; }); document.querySelectorAll('[data-setlang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.setlang === lang)); }
function profile() {
  const n = $('#myName'); if (document.activeElement !== n) n.value = me.name; const p = $('#myPic'); p.replaceChildren(picOf(me, me.photo)); $('#noPhoto').hidden = !me.photo; $('#who').textContent = user ? T('asMember', { n: user.name }) : T('asGuest');
  const row = $('#faces'); row.replaceChildren(...Array.from({ length: 12 }, (_, i) => { const b = el('button', 'mface', face(i)); b.type = 'button'; b.setAttribute('aria-label', 'Face ' + (i + 1)); b.setAttribute('aria-pressed', !me.photo && me.av === i); b.onclick = () => { me.av = i; me.photo = ''; store.set('me', me); profile(); sendProfile(); }; return b; }));
  $('#resume').hidden = !savedPractice();
}
const myProfile = () => ({ name: me.name.trim() || user?.name || 'Player', av: me.av, photo: me.photo });
const sendProfile = () => { if (link && v?.me >= 0) link.send({ t: 'profile', ...myProfile() }); };
async function usePhoto(file) { // made small on this device; the large picture never leaves it
  if (!file) return; const im = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null); if (!im) return toast(E('server')); const c = document.createElement('canvas'); c.width = c.height = 128; const s = Math.min(im.width, im.height); c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) * 0.35, s, s, 0, 0, 128, 128);
  let q = 0.85, d; do { d = c.toDataURL('image/jpeg', q); q -= 0.12; } while (d.length > 15000 && q > 0.2); me.photo = d; store.set('me', me); profile(); sendProfile();
}
async function record() {
  const box = $('#record'), d = user ? await account() : { matches: store.get('history', []) }, list = d.matches || [], s = d.stats || list.reduce((a, r) => { const p = r.players[r.me]; a.matches++; a.won += p.won ? 1 : 0; a.roundsWon += p.roundsWon; a.rounds += r.rounds; a.best = Math.max(a.best, p.best); a.dublee += p.dublee; return a; }, { matches: 0, won: 0, rounds: 0, roundsWon: 0, best: 0, dublee: 0 });
  box.replaceChildren(); if (!list.length) return box.append(text('p', 'msoft', T('noRecord')));
  const tiles = el('div', 'mtiles'); for (const [k, n] of [['matches', s.matches], ['wins', s.won], ['roundsWon', s.roundsWon], ['bestMaal', s.best], ['dubleeWins', s.dublee]]) { const t = el('div'); t.append(text('b', '', num(n)), text('span', '', T(k))); tiles.append(t); } box.append(tiles);
  const ul = el('ol', 'mhist'); for (const r of list.slice(0, 10)) { const li = el('li'), w = r.players.filter(p => p.won).map(p => p.name).join(', '); li.append(text('time', '', new Date(r.at).toLocaleDateString(lang === 'ne' ? 'ne-NP' : undefined, { day: 'numeric', month: 'short' })), text('strong', '', (r.title ? r.title + ' · ' : '') + '🏆 ' + w), text('span', '', r.players.map(p => p.name + ' ' + num(p.score)).join(' · '))); ul.append(li); } box.append(ul);
  const foot = el('p', 'msoft', ''); foot.textContent = T(user ? 'onAccount' : 'onDevice') + ' '; foot.append(btn('link', T('clear'), async () => { if (!confirm(T('clearAsk'))) return; if (user) await account('DELETE'); else store.set('history', []); record(); })); box.append(foot);
}

// ---------- rules form ----------
const PICK = { preset: ['home', 'classic', 'kidnap', 'full', 'custom'].map(k => [k, 'p_' + k]), unseen: [['murder', 'murder'], ['kidnap', 'kidnap'], ['count', 'count']], table: [['home', 't_home'], ['pagat', 't_pagat']], format: [['rounds', 'byRounds'], ['target', 'byTarget']] };
const NUMS = { credits: FEES, seats: [2, 3, 4, 5], rounds: [1, 2, 3, 5, 7, 10, 15, 25], target: [20, 50, 100, 200, 300, 500], seenPay: [0, 1, 2, 3, 5, 10], unseenPay: [0, 5, 10, 15, 20, 25], dubleeMin: [2, 3, 4, 5], dubleeBonus: [0, 3, 5, 7, 10], man: [0, 1, 2, 3], superman: [0, 1, 2], dhoos: [0, 5, 10, 15, 20, 25] };
const FLAGS = ['dublee', 'dubleeDouble', 'tunnela', 'pachaunu', 'alter', 'multi', 'pickJoker', 'tableMarriage', 'anticlockwise'], MORE = ['unseen', 'table', 'seenPay', 'unseenPay', 'dublee', 'dubleeMin', 'dubleeBonus', 'dubleeDouble', 'tunnela', 'pachaunu', 'alter', 'man', 'superman', 'multi', 'pickJoker', 'tableMarriage', 'dhoos', 'anticlockwise'];
function rulesForm(cfg, change, locked, withCredits) {
  const f = el('div', 'mform'); const add = (k, box) => {
    const row = el('label', 'mrow'); row.append(text('span', '', T(k))); let c;
    if (FLAGS.includes(k)) { c = el('input'); c.type = 'checkbox'; c.checked = cfg[k]; c.onchange = () => set(k, c.checked); row.classList.add('flag'); }
    else if (k === 'title') { c = el('input'); c.maxLength = 40; c.value = cfg.title; c.onchange = () => set(k, c.value); }
    else { c = el('select'); const list = k === 'turn' ? [20, 30, 45, 60, 90, 0].map(n => [n, n ? T('sec', { n }) : T('noLimit')]) : PICK[k] ? PICK[k].map(([a, b]) => [a, T(b)]) : [...new Set([...NUMS[k], cfg[k]])].sort((a, b) => a - b).map(n => [n, num(n)]); for (const [val, label] of list) { const o = text('option', '', label); o.value = val; o.selected = String(cfg[k]) === String(val); c.append(o); } c.onchange = () => set(k, PICK[k] ? c.value : +c.value); }
    c.disabled = !!locked; c.name = k; row.append(c); box.append(row);
  };
  const set = (k, val) => { const keep = { seats: cfg.seats, turn: cfg.turn, format: cfg.format, rounds: cfg.rounds, target: cfg.target, credits: cfg.credits, title: cfg.title }; change(k === 'preset' ? (val === 'custom' ? { ...cfg, preset: val } : { ...keep, preset: val }) : MORE.includes(k) ? { ...cfg, preset: 'custom', [k]: val } : { ...cfg, [k]: val }); };
  for (const k of [...(withCredits ? ['credits'] : []), 'preset', 'seats', 'turn', 'format', cfg.format === 'target' ? 'target' : 'rounds', 'title']) add(k, f); f.querySelector('[name=preset]').closest('label').after(text('p', 'msoft', T('s_' + cfg.preset)));
  const d = el('details', 'mmore'); d.append(text('summary', '', T('more'))); for (const k of MORE) add(k, d); d.open = rulesForm.open; d.ontoggle = () => { rulesForm.open = d.open; }; f.append(d); return f;
}

// ---------- dialogs ----------
function ask({ title, body, ok = T('ok'), cancel = T('cancel'), wide }) {
  return new Promise(done => { const d = el('dialog', 'mdlg' + (wide ? ' wide' : '')); d.append(text('h2', '', title)); if (body) d.append(typeof body === 'string' ? text('p', '', body) : body); const row = el('div', 'macts'); if (cancel) row.append(btn('ghost', cancel, () => d.close('no'))); row.append(btn('gold', ok, () => d.close('yes'))); d.append(row); d.onclose = () => { d.remove(); done(d.returnValue === 'yes'); }; (game.hidden ? document.body : game).append(d); d.showModal(); ask.open = d; });
}
function toast(s, cls = '') { const box = game.hidden ? $('#say') : game.querySelector('.mtoasts') || $('#say'); const t = text('div', 'mtoast ' + cls, s); t.setAttribute('role', 'status'); box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => t.remove(), cls === 'talk' ? 4600 : 3200); }
async function copy(s) { try { await navigator.clipboard.writeText(s); toast(T('copied')); } catch { prompt(T('copyLink'), s); } }

// ---------- opening and leaving a table ----------
function openTable(mode) {
  wakeSound(); document.body.classList.add('in-game'); game.hidden = false; game.className = 'mgame felt-' + opt.felt + (mode === 'watch' ? ' watching' : ''); game.innerHTML = '';
  const stage = el('div', 'mg-stage'); game.append(stage); const bar = el('div', 'mbar'), left = el('div', 'mleft'), right = el('div', 'mright'); bar.append(left, right); game.append(bar);
  if (mode !== 'watch') {
    left.append(icon(I.exit, T('leave'), leaveTable), text('span', 'mround', '')); right.append(icon(I.scores, T('scores'), () => panel('scores')), icon(I.smile, T('react'), () => panel('react')));
    if (mode === 'online') right.append(icon(I.chat, T('chat'), () => panel('chat')), icon(I.mic, T('voice'), () => panel('voice'))); right.append(icon(I.book, T('rules'), () => panel('rules')), icon(I.live, T('live'), () => panel('live')), icon(I.gear, T('settings'), () => panel('settings')), icon(I.full, T('full'), fullscreen)); right.children[2].classList.toggle('mchatb', mode === 'online');
    game.append(el('div', 'macbar', '<p class="mhint" role="status"></p><div class="mbtns"></div>'));
  }
  game.append(el('div', 'mtoasts'), el('div', 'mover'), el('aside', 'mpanel'), el('div', 'mdown')); game.querySelector('.mpanel').hidden = true; game.querySelector('.mover').hidden = true; game.querySelector('.mdown').hidden = true;
  board = new Board(stage, { draw: from => move({ a: 'draw', from }), throw: id => throwCard(id), changed: buttons, pod: i => { panel.seat = i; panel('player', true); }, maal: () => { if (v.g?.tiplu) maalCard(); }, tick });
  game.classList.toggle('peek', opt.peek); history.replaceState(null, '', location.pathname + (mode === 'watch' ? location.hash : '')); navigator.wakeLock?.request('screen').then(l => { wakeLock = l; }).catch(() => {});
}
function closeTable(why) {
  const code = v?.code; voice?.stop(); voice = null; link?.close(); link = null; board?.destroy(); board = null; v = null; panelName = ''; lastMark = ''; wakeLock?.release?.().catch(() => {}); wakeLock = null; if (document.fullscreenElement) document.exitFullscreen(); game.hidden = true; game.innerHTML = ''; document.body.classList.remove('in-game'); sessionStorage.removeItem('pj-marriage-room');
  profile(); record(); if (why) { toast(E(why), 'bad'); if (why === 'offline' && code) $('#joinCode').value = code; }
}
async function leaveTable() { const lobby = !v || ['lobby', 'match'].includes(v.phase); if (v && online && !await ask({ title: T('leave'), body: v.pot && !lobby ? T('leaveCredits', { n: v.cfg.credits }) : T(lobby ? 'leaveLobby' : 'leaveAsk'), ok: T('leave') })) return; if (!online) return closeTable(); if (!link.send({ t: 'leave' })) closeTable(); }
const handlers = { message: onMessage, state: s => { const now = s === 'up'; if (now === up) return; up = now; const d = game.querySelector('.mdown'); if (d) { d.hidden = up; d.textContent = T('offline'); } }, end: why => watch ? stopWatch(why) : closeTable(why) };
function joinRoom(code) { online = true; up = true; openTable('online'); game.querySelector('.mover').hidden = false; game.querySelector('.mover').append(text('p', 'mwait', T('connecting'))); sessionStorage.setItem('pj-marriage-room', code); link = new Online('room/' + code, () => ({ ...myProfile() }), handlers); }
async function create() { const b = $('#create'); b.disabled = true; wakeSound(); try { joinRoom(await createRoom(cleanConfig({ ...opt.rules, credits: 0 }))); } catch (e) { toast(E(e.message), 'bad'); } b.disabled = false; }
async function practice(resume) {
  wakeSound(); if (!resume) { const box = el('div'), draw = () => { const lv = el('label', 'mrow'); lv.append(text('span', '', T('level'))); const s = el('select'); for (const l of ['easy', 'normal', 'hard']) { const o = text('option', '', T(l)); o.value = l; o.selected = opt.level === l; s.append(o); } s.onchange = () => { opt.level = s.value; saveOpt(); }; lv.append(s); box.replaceChildren(lv, rulesForm(cleanConfig(opt.rules), c => { opt.rules = cleanConfig(c); saveOpt(); draw(); })); }; draw(); if (!await ask({ title: T('practice'), body: box, ok: T('start') })) return; }
  online = false; up = true; openTable('practice'); link = new Practice({ profile: myProfile(), cfg: cleanConfig({ ...opt.rules, credits: 0 }), level: opt.level, resume }, handlers);
}
function fullscreen() { const e = document.documentElement; if (document.fullscreenElement) return document.exitFullscreen(); (e.requestFullscreen?.() || Promise.reject()).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => toast(T('turnPhone'))); }

// ---------- messages from the table ----------
function onMessage(m) {
  if (m.t === 'state') return onState(m);
  if (m.t === 'welcome') { mine = m.pid; chat = m.chat || []; return; }
  if (m.t === 'photos') return board?.setPhotos(m);
  if (m.t === 'err') { sound('no'); toast(m.code === 'credits-short' ? T('creditsShort', { n: m.n }) : E(m.code), 'bad'); return; }
  if (m.t === 'chat') { chat.push(m); chat = chat.slice(-60); if (panelName === 'chat') panel('chat', true); else if (m.pid !== mine) { unread++; dots(); sound('chat'); } const i = v?.seats.findIndex(x => x.pid === m.pid); if (i >= 0) board.bubble(i, m.text); return; }
  if (m.t === 'react') { const word = T_REACT[m.v]; board?.bubble(m.seat, word ? word[lang === 'ne' ? 1 : 0] : m.v, true); sound('pop'); return; }
  if (m.t === 'rtc') return voice?.take(m.from, m.data);
  if (m.t === 'hold') return holdWatch(m.left);
}
const T_REACT = { babal: ['Babal! 🔥', 'बबाल! 🔥'], lau: ['Lau lau! 😲', 'लौ लौ! 😲'], marriage: ['Marriage! 💍', 'म्यारिज! 💍'], haha: ['Ha ha ha! 😂', 'हा हा हा! 😂'], chhito: ['Chhito gara na! ⏰', 'छिटो गर न! ⏰'], kasto: ['Kasto bhagya! 🍀', 'कस्तो भाग्य! 🍀'], dami: ['Dami! 👌', 'दामी! 👌'], aiya: ['Aiya! 🤕', 'ऐया! 🤕'] };
function onState(n) {
  if (online && !watch && n.pot && (v?.pot !== n.pot || (n.phase === 'match') !== (v?.phase === 'match'))) void loadPlayer(); // credits were just collected or paid
  const old = v; v = n; if (n.code && lastMark !== n.code) lastMark = n.code; board.update(n); const evs = n.ev || [];
  for (const e of evs) happened(e, old);
  if (panelName) panel(panelName, true); hud(); buttons(); over(old); if (voice?.on) voice.sync(mine, n.seats.filter(x => x.voice && x.pid !== mine).map(x => x.pid)); if (watch) sideBoard();
}
function say(ev, sure) { const s = comment(ev, sure); if (s) toast('🎙 ' + s, 'talk'); }
function happened(e, old) {
  const who = nameOf(e.seat), other = e.seat !== v.me;
  switch (e.e) {
    case 'deal': say('deal', true); break;
    case 'play': if (v.g.turn === v.me) sound('turn'); break;
    case 'draw': sound('draw'); if (e.from === 'discard' && Math.random() < 0.18) say('take'); break;
    case 'discard': sound('place'); if (e.foul) { toast(T('e_foul', { n: who, p: v.cfg.dhoos }), 'bad'); say('foul', true); } if (v.phase === 'play' && v.g.turn === v.me) { sound('turn', 0.12); navigator.vibrate?.(35); } break;
    case 'tunnela': sound('open'); toast(T('e_tunnela', { n: who })); say('tunnela', true); break;
    case 'show': sound('open'); if (other) toast(T(e.way === 'dublee' ? 'e_dublee' : 'e_show', { n: who })); if (!other) setTimeout(() => v?.g?.tiplu && maalCard(true), 350); say(e.way === 'dublee' ? 'dublee' : e.first ? 'first' : 'show', true); break;
    case 'finish': { sound('win'); sound('madal', 0.5); board.confetti(); const r = v.g.result.rows, m = r.some(x => x.seat === e.seat && x.items.some(i => i.what === 'marriage')); say(e.way === 'dublee' ? 'dubleewin' : m ? 'marriage' : v.cfg.unseen !== 'count' && r.some(x => !x.seen && x.held > 7) ? 'murder' : 'finish', true); break; }
    case 'match': setTimeout(() => { if (!v) return; sound('win'); sound('madal', 0.8); board.confetti(); say('match', true); }, 4600); saveMatch(); break;
    case 'timeout': toast(T('e_timeout', { n: who })); if (Math.random() < 0.5) say('timeout'); break;
    case 'join': if (other && online) { toast(T('joined', { n: who })); sound('pop'); if (v.phase === 'lobby' && !v.seats[e.seat]?.bot) say('join'); } break;
    case 'left': if (old?.seats[e.seat]) toast(T('left', { n: old.seats[e.seat].name })); break;
    case 'gone': if (other) toast(T('gone', { n: who })); break;
    case 'back': if (other && old && !old.seats[e.seat]?.online) toast(T('back', { n: who })); break;
  }
}
function saveMatch() { if (watch || v.me < 0 || !v.history.length) return; const h = v.history, rec = { at: Date.now(), title: v.cfg.title, rounds: h.length, me: v.me, players: v.seats.map((x, i) => ({ name: i === v.me ? myProfile().name : x.name, bot: !!x.bot, score: x.score, won: v.champions?.includes(i), roundsWon: h.filter(r => r.winner === i).length, maal: h.reduce((n, r) => n + r.maal[i], 0), best: Math.max(...h.map(r => r.maal[i])), dublee: h.filter(r => r.winner === i && r.way === 'dublee').length })) }; store.set('history', [rec, ...store.get('history', [])].slice(0, 50)); }

// ---------- playing ----------
const move = m => link.send({ t: 'move', turnNo: v.g.turnNo, ...m });
function throwCard(id) { const g = v.g, s = v.seats[v.me]; if (s.locked.includes(id)) return onMessage({ t: 'err', code: 'locked-card' }); if (g.drawn?.from === 'discard' && kind(g.drawn.id) === kind(id)) return onMessage({ t: 'err', code: 'same-card' }); board.picked.clear(); move({ a: 'discard', card: id }); }
// The same shape the server uses, made only from what this player can see.
const asRound = () => { const g = v.g; return { cfg: v.cfg, n: v.seats.length, turn: g.turn, phase: g.step, tiplu: g.tiplu, discards: g.discards, drawn: g.drawn, players: v.seats.map(x => ({ hand: x.hand || [], locked: x.locked || [], shown: x.shown, tunnelas: x.tunnelas, seen: x.seen, way: x.way })) }; };
// The sets the player arranged come first; the helper fills in only when those are not enough.
function findShow() { if (!v.g || v.seats[v.me].seen) return null; const g = board.groups, pure = g.filter(x => x.length === 3 && isPureSet(x)), two = g.filter(isPair); if (pure.length >= 3) return pure.slice(0, 3); if (v.g.dublee && two.length >= 7) return two.slice(0, 7); return showSets(asRound(), v.me); }
function findFinish() {
  const s = v.seats[v.me], g = v.g; if (!s.seen || g.turn !== v.me || g.step !== 'discard') return null; const barred = c => s.locked.includes(c) || (g.drawn?.from === 'discard' && kind(g.drawn.id) === kind(c));
  if (s.way !== 'dublee') { const ok = board.groups.filter(x => setType(x, g.tiplu, v.cfg.multi)); if (ok.length === 4) { const used = new Set(ok.flat()), rest = s.hand.concat(s.locked).filter(c => !used.has(c)); if (rest.length === 1 && !barred(rest[0])) return { sets: ok, last: rest[0] }; } } return finishSets(asRound(), v.me);
}
async function doShow() { const sets = findShow(); if (!sets) return onMessage({ t: 'err', code: 'bad-sets' }); const turn = v.g.turnNo; if (await ask({ title: T('seeMaal'), body: pile(T('showAsk'), sets), ok: T('showBtn') }) && v?.g?.turnNo === turn) move({ a: 'show', sets }); }
async function doFinish() { const f = findFinish(); if (!f) return onMessage({ t: 'err', code: 'bad-sets' }); const turn = v.g.turnNo, box = pile(T('finishAsk'), f.sets); const last = el('p', 'mlast'); last.append(text('span', '', T('thrownLast')), flat(f.last)); box.append(last); if (await ask({ title: T('finish'), body: box, ok: T('finish') }) && v?.g?.turnNo === turn) move({ a: 'finish', sets: f.sets, card: f.last }); }
async function doTunnela() { const sets = dealtTunnelas(asRound(), v.me); if (sets.length && await ask({ title: T('layTunnela'), body: pile(T('tunnelaAsk'), sets), ok: T('showBtn') }) && v) move({ a: 'tunnela', sets }); }
const pile = (s, sets) => { const b = el('div'); b.append(text('p', '', s)); const row = el('div', 'msets'); row.append(...sets.map(x => setRow(x, v.g.tiplu))); b.append(row); return b; };
function buttons() {
  const bar = game.querySelector('.mbtns'); if (!bar || !v) return; const g = v.g, s = v.seats[v.me], hint = game.querySelector('.mhint'); bar.replaceChildren(); hint.textContent = ''; hint.classList.remove('go'); if (!g || !s || v.phase !== 'play') return;
  const my = g.turn === v.me, n = board.picked.size, put = (cls, k, on, off) => { const b = btn(cls, T(k), on); b.disabled = !!off; bar.append(b); };
  if (s.auto) { hint.textContent = T('autoOn'); put('gold', 'imBack', () => link.send({ t: 'here' })); return; }
  if (g.mayTunnela && dealtTunnelas(asRound(), v.me).length) put('gold glow', 'layTunnela', doTunnela);
  if (my && g.step === 'draw') { hint.textContent = T('drawNow'); hint.classList.add('go'); put('gold', 'draw', () => move({ a: 'draw', from: 'stock' })); put('white', 'take', () => move({ a: 'draw', from: 'discard' }), !!g.noTake); }
  else if (my) {
    const show = !s.seen && findShow(), end = s.seen && findFinish(); hint.textContent = T('throwNow'); hint.classList.add('go');
    if (!s.seen) put('gold' + (opt.hints && show ? ' glow' : ''), 'seeMaal', doShow, opt.hints && !show); else put('gold' + (opt.hints && end ? ' glow' : ''), 'finish', doFinish, opt.hints && !end);
    put('red', 'throw', () => n === 1 ? throwCard([...board.picked][0]) : onMessage({ t: 'err', code: 'pick-one' }), n > 1);
  } else hint.textContent = T('turnOf', { n: nameOf(g.turn) });
  if (n > 1) put('white', 'group', () => board.group()); put('white', 'sort', sortMenu);
}
function sortMenu(e) { const old = game.querySelector('.mmenu'); if (old) return old.remove(); const m = el('div', 'mmenu'), r = e.currentTarget.getBoundingClientRect(); for (const [k, how] of [['sortSets', 'sets'], ['sortSuit', 'suit'], ['sortRank', 'rank']]) m.append(btn('ghost', T(k), () => { m.remove(); board.sort(how); })); m.style.cssText = `right:${Math.max(6, innerWidth - r.right)}px;bottom:${innerHeight - r.top + 6}px`; game.append(m); setTimeout(() => addEventListener('pointerdown', x => { if (!m.contains(x.target)) m.remove(); }, { once: true }), 0); }
const byRole = (g, r) => { const t = g.tiplu, out = []; for (const s of 'SHDC') for (const x of RANKS) if (role(x + s + '0', t) === r) out.push(x + s + '0'); return out; };
function maalCard(first) {
  const g = v.g, d = el('div', 'mmaal'), row = el('div', 'mroles'); d.append(text('h2', '', T('theMaal')), Object.assign(flat(g.tiplu), { className: 'mg-flat big' }));
  for (const [k, r] of [['tiplu', 'tiplu'], ['poplu', 'poplu'], ['jhiplu', 'jhiplu'], ['alterC', 'alter'], ['joker', 'joker']]) { const c = el('div'); c.append(text('span', '', T(k)), ...byRole(g, r).map(flat)); row.append(c); } d.append(row, text('p', '', T('keepSecret'))); d.onclick = () => d.remove(); game.querySelector('.mmaal')?.remove(); game.append(d); if (first) setTimeout(() => d.remove(), 3600);
}

// ---------- top bar, panels ----------
function roundText() { return v.cfg.format === 'target' ? T('round', { n: v.roundNo || 1 }) + ' · ' + T('toScore', { n: v.cfg.target }) : T('roundOf', { n: v.roundNo || 1, m: v.cfg.rounds }); }
function hud() { const r = game.querySelector('.mround'); if (r) r.textContent = v.phase === 'lobby' ? T('room') : (v.cfg.title ? v.cfg.title + ' · ' : '') + roundText() + (v.pot ? ' · ' + T('potOf', { n: v.pot }) : ''); const s = v.seats[v.me]; game.classList.toggle('sharing', !!s?.share); if (s?.share && !game.querySelector('.mshare')) { game.append(btn('mshare', '● ' + T('sharing'), () => link.send({ t: 'share', v: false }))); } if (!s?.share) game.querySelector('.mshare')?.remove(); dots(); }
function dots() { const c = game.querySelector('.mchatb'); if (c) c.dataset.n = unread ? num(Math.min(unread, 99)) : ''; }
function panel(name, refresh) {
  const p = game.querySelector('.mpanel'); if (!p) return; if (!refresh && panelName === name) { p.hidden = true; panelName = ''; return; } if (refresh && p.contains(document.activeElement) && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName) && name !== 'chat') return;
  const typed = p.querySelector('.msay input'), draft = typed?.value, focus = typed === document.activeElement, scroll = p.scrollTop; panelName = name; p.hidden = false; p.replaceChildren(); const head = el('div', 'mhead'); const x = btn('x', '×', () => { p.hidden = true; panelName = ''; }); x.setAttribute('aria-label', T('close')); const title = { react: 'react', player: 'player' }[name] || name; head.append(text('h2', '', name === 'player' ? nameOf(panel.seat) : T(title)), x); p.append(head); PANELS[name](p);
  if (name === 'chat') { const i = p.querySelector('.msay input'); i.value = draft || ''; if (focus || !refresh) i.focus(); const l = p.querySelector('.mlog'); l.scrollTop = l.scrollHeight; } else p.scrollTop = refresh ? scroll : 0;
}
function scoreTable(h = v.history) {
  const t = el('table', 'mtable'), tr = el('tr'); tr.append(text('th', '', ''), ...v.seats.map((x, i) => text('th', '', nameOf(i)))); t.append(tr); for (const r of h) { const q = el('tr'); q.append(text('th', '', num(r.no)), ...r.points.map((p, i) => text('td', (i === r.winner ? 'win ' : '') + (p < 0 ? 'neg' : 'pos'), (p > 0 ? '+' : '') + num(p)))); t.append(q); }
  const f = el('tr', 'sum'); f.append(text('th', '', T('total')), ...v.seats.map(x => text('td', '', num(x.score)))); t.append(f); const w = el('div', 'mscroll'); w.append(t); return w;
}
const PANELS = {
  scores(p) { const o = v.seats.map((x, i) => i).sort((a, b) => v.seats[b].score - v.seats[a].score), l = el('ol', 'mrank'); for (const i of o) { const li = el('li'), x = v.seats[i]; li.append(picOf(x, x.photo && board.photos[i]), text('span', '', nameOf(i) + (x.wins ? ' ' + '🏆'.repeat(Math.min(3, x.wins)) : '')), text('b', '', num(x.score))); l.append(li); } p.append(l); if (v.history.length) p.append(scoreTable()); },
  react(p) { const g = el('div', 'mreact'); for (const r of REACTIONS) g.append(btn(T_REACT[r] ? 'word' : 'emo', T_REACT[r] ? T_REACT[r][lang === 'ne' ? 1 : 0] : r, () => { link.send({ t: 'react', v: r }); panel('react'); })); p.append(g); },
  chat(p) { unread = 0; dots(); const l = el('div', 'mlog'); l.setAttribute('role', 'log'); if (!chat.length) l.append(text('p', 'msoft', T('noChat'))); for (const c of chat) { const d = el('p', c.pid === mine ? 'mine' : ''); d.append(text('b', '', c.pid === mine ? T('you') : c.name), document.createTextNode(c.text)); l.append(d); } const f = el('form', 'msay'), i = el('input'); i.maxLength = 200; i.placeholder = T('say'); i.setAttribute('aria-label', T('say')); f.append(i, Object.assign(btn('gold', T('send')), { type: 'submit' })); f.onsubmit = e => { e.preventDefault(); if (i.value.trim() && link.send({ t: 'chat', text: i.value })) i.value = ''; }; p.append(l, f); },
  voice(p) {
    p.append(text('p', 'msoft', T('voiceNote'))); const on = voice?.on; if (!on) p.append(btn('gold', T('voiceOn'), async () => { voice = new Voice({ send: (to, data) => link.send({ t: 'rtc', to, data }), failed: pid => toast(T('voiceFail', { n: v?.seats.find(x => x.pid === pid)?.name || '' }), 'bad') }); try { await voice.start(); link.send({ t: 'voice', v: 1 }); } catch { voice = null; toast(T('voiceNoMic'), 'bad'); } panel('voice', true); }));
    else p.append(btn(voice.muted ? 'gold' : 'white', T(voice.muted ? 'unmute' : 'mute'), () => { voice.mute(!voice.muted); link.send({ t: 'voice', v: voice.muted ? 2 : 1 }); panel('voice', true); }), btn('ghost', T('voiceOff'), () => { voice.stop(); voice = null; link.send({ t: 'voice', v: 0 }); panel('voice', true); }));
    const l = el('ul', 'mvo'); v.seats.forEach((x, i) => { if (x.voice) l.append(text('li', '', (x.voice === 2 ? '🔇 ' : '🎤 ') + nameOf(i))); }); p.append(l, slider('v_voice', 'voice'));
  },
  rules(p) { const c = cleanConfig(v.cfg); p.append(rulesForm(c, () => {}, true)); p.querySelector('details').open = true; p.append(pointsTable(c.table)); },
  settings(p) {
    p.append(choice('lang', [['en', 'English'], ['ne', 'नेपाली']], opt.lang, x => { opt.lang = x; setLang(x); saveOpt(); words(); profile(); redraw(); }), choice('comm', [['ne', T('nepali')], ['hi', T('hindi')], ['en', T('english')], ['off', T('off')]], opt.comm, x => { opt.comm = x; saveOpt(); say('deal', true); }), slider('v_fx', 'fx'), slider('v_comm', 'commVol'), slider('v_voice', 'voice'),
      tick2('hints', opt.hints, x => { opt.hints = x; saveOpt(); buttons(); }), tick2('peek', opt.peek, x => { opt.peek = x; saveOpt(); game.classList.toggle('peek', x); }), text('p', 'msoft', T('peekNote')), choice('felt', [['green', T('green')], ['blue', T('blue')], ['maroon', T('maroon')]], opt.felt, x => { opt.felt = x; saveOpt(); game.classList.remove('felt-green', 'felt-blue', 'felt-maroon'); game.classList.add('felt-' + x); }));
    if (navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder) p.append(btn('white', T(recorder ? 'recStop' : 'rec'), recordScreen)); else p.append(text('p', 'msoft', T('recNo')));
  },
  player(p) {
    const i = panel.seat, x = v.seats[i], g = v.g; if (!x) return; p.append(picOf(x, x.photo && board.photos[i])); p.append(text('p', '', T('score') + ': ' + num(x.score) + (x.member ? ' · ' + T('member') : '') + (x.bot ? ' · ' + T(x.bot) : ''))); if (g) { p.append(text('p', 'msoft', T(x.way === 'dublee' ? 'onDublee' : x.seen ? 'sawMaal' : 'notSeen'))); p.append(text('h3', '', T('laid'))); const sets = [...x.shown, ...x.tunnelas.filter(t => !x.shown.some(s => s.includes(t[0])))]; if (sets.length) { const r = el('div', 'msets'); r.append(...sets.map(s => setRow(s, g.tiplu))); p.append(r); } else p.append(text('p', 'msoft', T('nothingLaid'))); }
    if (online && v.me === v.host && i !== v.me && !x.bot) p.append(btn('ghost', T('remove'), async () => { if (await ask({ title: T('remove'), body: T('removeAsk', { n: x.name }), ok: T('remove') })) link.send({ t: 'kick', pid: x.pid }); }));
  },
  live(p) {
    if (navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder) p.append(btn('white', T(recorder ? 'recStop' : 'rec'), recordScreen)); else p.append(text('p', 'msoft', T('recNo')));
    p.append(tick2('peek', opt.peek, x => { opt.peek = x; saveOpt(); game.classList.toggle('peek', x); }), text('p', 'msoft', T('peekNote'))); if (!online) return p.append(text('p', 'msoft', T('practiceLive')));
    const s = v.stream, host = v.me === v.host; if (host) {
      const go = x => link.send({ t: 'stream', on: s.on, delay: s.delay, hideNames: s.hideNames, hidePhotos: s.hidePhotos, ...x }); p.append(tick2('liveOn', s.on, x => go({ on: x })), text('p', 'msoft', T('liveSub')));
      if (s.on) { p.append(choice('delay', [0, 5, 15, 30, 60, 120, 180, 300].map(n => [n, T('sec', { n })]), s.delay, x => go({ delay: +x })), tick2('hideNames', s.hideNames, x => go({ hideNames: x })), tick2('hidePhotos', s.hidePhotos, x => go({ hidePhotos: x })), choice('cam', [['', T('camNone')], ['l', T('camLeft')], ['r', T('camRight')]], opt.cam || '', x => { opt.cam = x; saveOpt(); panel('live', true); }), field('streamTitle', 'streamTitle', 40), field('logo', 'logo', 300));
        const q = new URLSearchParams({ watch: s.key }); if (opt.cam) q.set('cam', opt.cam); if (opt.streamTitle) q.set('title', opt.streamTitle); if (/^https:\/\//.test(opt.logo || '')) q.set('logo', opt.logo); const url = location.origin + location.pathname + '#' + q; const out = el('input', 'murl'); out.readOnly = true; out.value = url; out.setAttribute('aria-label', T('viewLink')); out.onfocus = () => out.select(); const row = el('div', 'macts'); row.append(btn('gold', T('copyLink'), () => copy(url)), btn('white', T('openLink'), () => open(url, '_blank', 'noopener')), btn('ghost', T('newLink'), () => go({ newKey: true }))); p.append(text('h3', '', T('viewLink')), out, row); }
    } else p.append(text('p', 'msoft', T('hostOnly', { n: v.seats[v.host]?.name || '' })));
    if (s.on) p.append(tick2('shareCards', v.seats[v.me].share, async x => { if (x && !await ask({ title: T('shareCards'), body: T('shareWarn'), ok: T('shareCards') })) return panel('live', true); link.send({ t: 'share', v: x }); }));
  }
};
const field = (k, key, max) => { const r = el('label', 'mrow'), i = el('input'); i.maxLength = max; i.value = opt[key] || ''; i.onchange = () => { opt[key] = i.value.trim(); saveOpt(); i.blur(); panel('live', true); }; r.append(text('span', '', T(k)), i); return r; };
const slider = (k, key) => { const r = el('label', 'mrow'), i = el('input'); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.05; i.value = opt[key]; i.oninput = () => { opt[key] = +i.value; saveOpt(); }; i.onchange = () => { if (key === 'fx') sound('place'); if (key === 'commVol') say('show', true); }; r.append(text('span', '', T(k)), i); return r; };
const choice = (k, list, now, on) => { const r = el('label', 'mrow'), s = el('select'); for (const [a, b] of list) { const o = text('option', '', b); o.value = a; o.selected = String(a) === String(now); s.append(o); } s.onchange = () => { s.blur(); on(s.value); }; r.append(text('span', '', T(k)), s); return r; };
const tick2 = (k, now, on) => { const r = el('label', 'mrow flag'), i = el('input'); i.type = 'checkbox'; i.checked = now; i.onchange = () => { i.blur(); on(i.checked); }; r.append(text('span', '', T(k)), i); return r; };
function redraw() { if (!v) return; if (panelName) panel(panelName, true); board.podKey = ''; board.place(true); hud(); buttons(); over(null); }
function pointsTable(which) { const M = TABLES[which], t = el('table', 'mtable'), row = (k, l) => { const r = el('tr'); r.append(text('th', '', k), ...[0, 1, 2].map(i => text('td', '', l[i] === undefined ? '–' : num(l[i])))); t.append(r); }; row(T('maal'), [1, 2, 3]); row(T('tiplu'), M.tiplu); row(T('poplu') + ' / ' + T('jhiplu'), M.side); row(T('alterC'), M.alter); row(T('marriage'), M.marriage); row(T('tunnelaC'), M.tun['']); row(T('tunnelaC') + ': ' + T('joker'), M.tun.joker); row(T('tunnelaC') + ': ' + T('poplu'), M.tun.poplu); row(T('manC'), M.man); row(T('superC'), M.super); return t; }

// ---------- waiting room, round result, match result ----------
let nextLeft = null; function tick(left) { nextLeft = left; const n = game.querySelector('.mnext'); if (n && v?.phase === 'round') n.textContent = T(v.seats[v.me]?.ready ? 'waiting' : 'nextIn', { n: Math.ceil((left || 0) / 1000) }); }
function over(old) {
  const o = game.querySelector('.mover'); if (!o) return; const key = ['lobby', 'round', 'match'].includes(v.phase); game.classList.toggle('modal', key); if (watch && v.phase === 'lobby') return; if (!key) { clearTimeout(over.t); o.hidden = true; o.replaceChildren(); over.was = ''; return; }
  if (v.phase === 'lobby') { if (o.contains(document.activeElement) && ['INPUT', 'SELECT'].includes(document.activeElement.tagName)) document.activeElement.blur(); const y = o.firstChild?.scrollTop; o.hidden = false; o.replaceChildren(lobby()); o.firstChild.scrollTop = y || 0; over.was = 'lobby'; return; }
  const mark = v.phase + v.matchNo + '.' + v.roundNo, fresh = over.was !== mark; const show = () => { if (!v || !['round', 'match'].includes(v.phase)) return; o.hidden = false; const y = o.firstChild?.scrollTop; o.replaceChildren(v.phase === 'match' && over.podium ? podium() : result()); if (y) o.firstChild.scrollTop = y; };
  if (fresh) { over.was = mark; over.podium = v.phase === 'match' && !v.g?.result; o.hidden = true; clearTimeout(over.t); over.t = setTimeout(show, old && old.phase === 'play' ? 1500 : 0); if (v.phase === 'match') { over.t2 = setTimeout(() => { if (v?.phase === 'match') { over.podium = true; show(); } }, old && old.phase === 'play' ? 6500 : 0); } } else if (!o.hidden) show();
}
function lobby() {
  const box = el('div', 'mcard lobby'), host = v.me === v.host, url = location.origin + location.pathname + '#join=' + v.code; const head = el('div', 'minv'); head.append(text('span', '', T('code')), text('b', 'mcode', v.code)); const row = el('div', 'macts'); row.append(btn('gold', T('copyLink'), () => copy(url))); if (navigator.share) row.append(btn('white', T('shareLink'), () => navigator.share({ title: 'Marriage', text: T('shareText', { c: v.code }), url }).catch(() => {}))); else { const a = el('a', 'mb white'); a.textContent = 'WhatsApp'; a.target = '_blank'; a.rel = 'noopener'; a.href = 'https://wa.me/?text=' + encodeURIComponent(T('shareText', { c: v.code }) + ' ' + url); row.append(a); } head.append(row); box.append(head);
  const cols = el('div', 'mcols'), l = el('ul', 'mseats'); for (let i = 0; i < v.cfg.seats; i++) { const x = v.seats[i], li = el('li', x ? '' : 'empty'); if (x) { li.append(picOf(x, x.photo && board.photos[i])); const n = el('span'); n.append(text('strong', '', x.name + (i === v.me ? ' (' + T('you') + ')' : '')), text('small', '', i === v.host ? T('host') : x.bot ? T(x.bot) : !x.online ? T('away') : T(x.ready ? 'ready' : 'notReady'))); li.append(n); if (x.ready || i === v.host) li.classList.add('ok'); if (host && i !== v.me) li.append(btn('ghost s', T('remove'), async () => { if (x.bot || await ask({ title: T('remove'), body: T('removeAsk', { n: x.name }), ok: T('remove') })) link.send({ t: 'kick', pid: x.pid }); })); } else { li.append(text('span', '', T('empty'))); if (host) li.append(btn('ghost s', T('addBot'), () => link.send({ t: 'bot', level: opt.level }))); } l.append(li); }
  const a = el('div'); a.append(l); const act = el('div', 'macts big'); if (host) { const can = v.seats.length > 1 && v.seats.every((x, i) => x.bot || i === v.me || x.ready); const b = btn('gold', T('startGame'), () => link.send({ t: 'start' })); b.disabled = !can; act.append(b); if (!can) act.append(text('p', 'msoft', v.seats.length < 2 ? E('need-two') : T('waitReady'))); a.append(tick2('lock', v.locked, x => link.send({ t: 'lock', v: x }))); } else { const r = v.seats[v.me].ready; act.append(btn(r ? 'white' : 'gold', r ? '✓ ' + T('ready') : T('imReady') + (v.cfg.credits ? ' · ' + T('potWon', { n: v.cfg.credits }) : ''), () => link.send({ t: 'ready', v: !r })), text('p', 'msoft', T('waitHost', { n: v.seats[v.host]?.name || '' }))); } a.append(act);
  const b = el('div'); b.append(text('h3', '', T('roomRules')), rulesForm(cleanConfig(v.cfg), c => { opt.rules = cleanConfig(c); saveOpt(); link.send({ t: 'cfg', cfg: c }); }, !host, true)); if (v.cfg.credits) b.querySelector('[name=credits]').closest('label').after(text('p', 'msoft', T('creditsNote'))); cols.append(a, b); box.append(cols); return box;
}
const itemName = w => w.startsWith('tunnela') ? T('tunnelaC') + (w.includes(':') ? ' ' + T({ alter: 'alterC', man: 'manC' }[w.split(':')[1]] || w.split(':')[1]) : '') : T({ alter: 'alterC', man: 'manC', super: 'superC', tableMarriage: 'tableMarriageC' }[w] || w);
function result() {
  const g = v.g, r = g.result, box = el('div', 'mcard result'); const h = el('div', 'mwin'); h.append(picOf(v.seats[r.winner], v.seats[r.winner].photo && board.photos[r.winner]), text('h2', '', T((r.way === 'dublee' ? 'wonDublee' : 'won') + (r.winner === v.me ? 'You' : ''), { n: nameOf(r.winner) })), flat(r.tiplu)); box.append(h);
  const t = el('table', 'mtable res'), top = el('tr'); for (const k of ['player', 'maal', 'gamePts', 'points', 'total']) top.append(text('th', '', T(k))); t.append(top);
  for (const x of [...r.rows].sort((a, b) => b.points - a.points)) {
    const s = v.seats[x.seat], q = el('tr', x.seat === r.winner ? 'win' : ''), n = el('td', 'who'); n.append(text('strong', '', nameOf(x.seat)), text('small', '', T(x.way === 'dublee' ? 'onDublee' : x.seen ? 'sawMaal' : 'notSeen'))); const m = el('td', 'maal'); m.append(text('b', '', num(x.maal))); const why = x.items.map(i => itemName(i.what) + (i.n > 1 ? ' ×' + num(i.n) : '') + ' ' + num(i.points)); if (x.taken) why.push(T('taken', { n: x.taken })); if (why.length) m.append(text('small', !x.seen && !x.maal ? 'cut' : '', why.join(', '))); 
    q.append(n, m, text('td', '', (x.game > 0 ? '+' : '') + num(x.game) + (x.foul ? ' / ' + num(x.foul) : '')), text('td', x.points < 0 ? 'neg' : 'pos', (x.points > 0 ? '+' : '') + num(x.points)), text('td', 'sum', num(s.score))); t.append(q);
    const c = el('tr', 'hand'), d = el('td'); d.colSpan = 5; const sets = el('div', 'msets'); const laid = [...s.shown, ...s.tunnelas.filter(k => !s.shown.some(z => z.includes(k[0])))], done = new Set(laid.flat()), rest = [...s.hand, ...s.locked].filter(k => !done.has(k)); sets.append(...laid.map(k => setRow(k, r.tiplu))); if (rest.length) sets.append(setRow(rest.sort((a, b) => a[1].localeCompare(b[1]) || RANKS.indexOf(a[0]) - RANKS.indexOf(b[0])), r.tiplu)); d.append(sets); c.append(d); t.append(c);
  }
  const w = el('div', 'mscroll'); w.append(t); box.append(w); if (r.times > 1) box.append(text('p', 'msoft', T('doubled'))); box.append(text('p', 'msoft', T('howCounted', { n: v.seats.length, t: r.total })));
  if (!watch) { const a = el('div', 'macts big'); if (v.phase === 'round') { const b = btn('gold', T('next'), () => link.send({ t: 'ready', v: true })); b.disabled = v.seats[v.me].ready; a.append(b, text('span', 'mnext msoft', '')); } else a.append(btn('gold', T('total'), () => { over.podium = true; over(null); })); box.append(a); queueMicrotask(() => tick(nextLeft)); } return box;
}
function podium() {
  const box = el('div', 'mcard podium'), win = v.champions || [], o = v.seats.map((x, i) => i).sort((a, b) => v.seats[b].score - v.seats[a].score); if (v.cfg.title) box.append(text('p', 'mtitle', v.cfg.title)); box.append(text('div', 'mcup', '🏆'), text('h2', '', T(win.length > 1 ? 'champions' : win[0] === v.me ? 'championYou' : 'champion', { n: win.map(nameOf).join(', ') }))); if (v.pot) { const p = el('p', 'mpot', creditIcon); p.append(' ' + T(win.length > 1 ? 'potEach' : 'potWon', { n: Math.floor(v.pot / win.length) })); box.append(p); } const l = el('ol', 'mrank'); for (const i of o) { const x = v.seats[i], li = el('li', win.includes(i) ? 'win' : ''); li.append(picOf(x, x.photo && board.photos[i]), text('span', '', nameOf(i)), text('small', '', T('roundsWon') + ' ' + num(v.history.filter(h => h.winner === i).length)), text('b', '', num(x.score))); l.append(li); } box.append(l, scoreTable()); if (watch) return box;
  const a = el('div', 'macts big'); if (v.me === v.host) { a.append(btn('gold', T('rematch'), () => link.send({ t: 'rematch' }))); if (online) a.append(btn('white', T('changeRules'), () => link.send({ t: 'lobby' }))); } else a.append(btn(v.seats[v.me].ready ? 'white' : 'gold', v.seats[v.me].ready ? '✓ ' + T('ready') : T('imReady'), () => link.send({ t: 'ready', v: !v.seats[v.me].ready })), text('p', 'msoft', T('hostStarts', { n: v.seats[v.host]?.name || '' }))); a.append(btn('white', T('shareResult'), shareResult), btn('ghost', T('seeRound'), () => { over.podium = false; over(null); })); if (!v.g?.result) a.lastChild.remove(); box.append(a); return box;
}
async function shareResult() {
  const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1080, x = c.getContext('2d'), g = x.createRadialGradient(W / 2, H * 0.4, 80, W / 2, H / 2, 800); g.addColorStop(0, '#1c8a55'); g.addColorStop(1, '#06351f'); x.fillStyle = '#4a2511'; x.fillRect(0, 0, W, H); x.fillStyle = g; x.beginPath(); x.roundRect(34, 34, W - 68, H - 68, 70); x.fill(); x.strokeStyle = '#e9bf62'; x.lineWidth = 6; x.stroke(); x.textAlign = 'center'; x.fillStyle = '#ffe9b0'; x.font = '700 46px Mukta, sans-serif'; x.fillText(v.cfg.title || 'Marriage · म्यारिज', W / 2, 140); const win = v.champions.map(i => v.seats[i].name).join(', '); x.fillStyle = '#fff'; x.font = '100px sans-serif'; x.fillText('🏆', W / 2, 270); x.font = '800 60px Mukta, sans-serif'; x.fillText(T(v.champions.length > 1 ? 'champions' : 'champion', { n: win }), W / 2, 360, W - 160);
  const o = [...v.seats].map((s, i) => ({ ...s, i })).sort((a, b) => b.score - a.score); for (let k = 0; k < o.length; k++) { const s = o[k], y = 430 + k * 104; x.fillStyle = k ? '#ffffff14' : '#f5b70040'; x.beginPath(); x.roundRect(110, y, W - 220, 88, 24); x.fill(); const im = new Image(); im.src = s.photo && board.photos[s.i] ? board.photos[s.i] : 'data:image/svg+xml,' + encodeURIComponent(face(s.av).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"')); await im.decode().catch(() => {}); x.save(); x.beginPath(); x.arc(166, y + 44, 34, 0, 7); x.clip(); try { x.drawImage(im, 132, y + 10, 68, 68); } catch {} x.restore(); x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '700 40px Mukta, sans-serif'; x.fillText(s.name, 224, y + 58, 520); x.textAlign = 'right'; x.fillText(num(s.score), W - 146, y + 58); }
  x.textAlign = 'center'; x.fillStyle = '#ffe9b0'; x.font = '600 32px Mukta, sans-serif'; x.fillText('prajapatijaishi.com.np/apps/marriage', W / 2, H - 76); const blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], 'marriage-result.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'Marriage' }).catch(() => {}); save(blob, 'marriage-result.png');
}
function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
async function recordScreen() { // stays on this device
  if (recorder) return recorder.stop(); let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true }); } catch { return; } const type = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)), parts = []; recorder = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 6e6 }); recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  recorder.onstop = () => { s.getTracks().forEach(t => t.stop()); recorder = null; save(new Blob(parts, { type }), 'marriage-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + (type.includes('mp4') ? '.mp4' : '.webm')); game.classList.remove('rec'); if (v && panelName) panel(panelName, true); }; s.getVideoTracks()[0].onended = () => recorder?.stop(); recorder.start(1000); game.classList.add('rec'); if (panelName) panel(panelName, true);
}

// ---------- viewer page for OBS: a fixed 1920 by 1080 picture, scaled to the window ----------
function startWatch(q) {
  watch = q; online = true; openTable('watch'); game.style.cssText = 'width:1920px;height:1080px;transform-origin:0 0'; const fit = () => { const s = Math.min(innerWidth / 1920, innerHeight / 1080); game.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px,${(innerHeight - 1080 * s) / 2}px) scale(${s})`; }; addEventListener('resize', fit); fit(); document.body.classList.add('air'); board.bar = 90;
  const side = el('div', 'mside'); game.append(side); const cam = q.get('cam'); if (cam === 'l' || cam === 'r') { game.classList.add('cam-' + cam); game.append(el('div', 'mcam')); } const top = el('div', 'mair'); top.append(text('b', 'mlive', '● ' + T('onAir'))); const logo = q.get('logo'); if (/^https:\/\//.test(logo || '')) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.src = logo; i.onerror = () => i.remove(); top.append(i); } top.append(text('strong', '', q.get('title')?.slice(0, 40) || 'Marriage · म्यारिज'), text('span', 'mround', '')); game.append(top); game.querySelector('.mover').hidden = false; link = new Online('watch/' + q.get('watch'), null, handlers);
}
function holdWatch(ms) { const o = game.querySelector('.mover'), end = Date.now() + ms; clearInterval(holdWatch.t); o.hidden = false; const p = text('p', 'mwait', ''); o.replaceChildren(p); const f = () => { if (v) return clearInterval(holdWatch.t); p.textContent = T('hold', { n: Math.max(1, Math.ceil((end - Date.now()) / 1000)) }); }; f(); holdWatch.t = setInterval(f, 500); }
function stopWatch(why) { clearInterval(holdWatch.t); v = null; const o = game.querySelector('.mover'); o.hidden = false; o.replaceChildren(text('p', 'mwait', why === 'offline' ? E('offline') : T('notLive'))); if (why !== 'full') setTimeout(() => { link = new Online('watch/' + watch.get('watch'), null, handlers); }, 15000); } // OBS stays open between games, so keep looking
function sideBoard() {
  const s = game.querySelector('.mside'); s.replaceChildren(text('h2', '', T('leaderboard'))); const l = el('ol', 'mrank'); v.seats.map((x, i) => i).sort((a, b) => v.seats[b].score - v.seats[a].score).forEach(i => { const x = v.seats[i], li = el('li', v.g?.turn === i && v.phase === 'play' ? 'win' : ''); li.append(picOf(x, x.photo && board.photos[i]), text('span', '', x.name), text('b', '', num(x.score))); l.append(li); }); s.append(l);
  if (v.g) { const d = el('dl'); for (const [k, n] of [['turnsPlayed', v.g.turnNo - 1], ['packLeft', v.g.stock], ['opened', v.seats.filter(x => x.seen).length + '/' + v.seats.length]]) d.append(text('dt', '', T(k)), text('dd', '', num(n))); s.append(text('h2', '', T('stats')), d); if (v.phase === 'play') s.append(text('p', 'mturn', T('turnOf', { n: v.seats[v.g.turn].name }))); }
  if (v.phase === 'lobby') { const o = game.querySelector('.mover'); o.hidden = false; o.replaceChildren(text('p', 'mwait', T('waitReady'))); }
}

// ---------- start ----------
setLang(opt.lang); saveOpt(); words(); profile(); record();
document.querySelectorAll('[data-setlang]').forEach(b => { b.onclick = () => { opt.lang = b.dataset.setlang; setLang(opt.lang); saveOpt(); words(); profile(); record(); }; });
$('#myName').oninput = e => { me.name = e.target.value.slice(0, 20); store.set('me', me); }; $('#myPhoto').onchange = e => { usePhoto(e.target.files[0]); e.target.value = ''; }; $('#noPhoto').onclick = () => { me.photo = ''; store.set('me', me); profile(); };
$('#create').onclick = create; $('#practice').onclick = () => practice(false); $('#resume').onclick = () => practice(true); $('#joinForm').onsubmit = e => { e.preventDefault(); const c = $('#joinCode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) return toast(E('bad-code'), 'bad'); joinRoom(c); };
addEventListener('pointerdown', wakeSound, { capture: true }); addEventListener('beforeunload', e => { if (link && online && !watch && v && ['play', 'deal'].includes(v.phase)) e.preventDefault(); });
addEventListener('keydown', e => { if (!v?.g || watch || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || game.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), my = v.phase === 'play' && v.g.turn === v.me; if (k === 's') board.sort('sets'); if (!my) return; if (v.g.step === 'draw') { if (k === 'd') move({ a: 'draw', from: 'stock' }); if (k === 't') move({ a: 'draw', from: 'discard' }); } else if (k === 'x' && board.picked.size === 1) throwCard([...board.picked][0]); });
const route = () => { const q = new URLSearchParams(location.hash.slice(1)); if (/^[a-f0-9]{24}$/.test(q.get('watch') || '')) return startWatch(q); const c = (q.get('join') || '').toUpperCase(); if (/^[A-Z0-9]{6}$/.test(c) && !link) { $('#joinCode').value = c; $('#start').classList.add('invited'); $('#joinForm').scrollIntoView({ block: 'center' }); if (sessionStorage.getItem('pj-marriage-room') === c) joinRoom(c); } };
addEventListener('hashchange', route); route(); const again = sessionStorage.getItem('pj-marriage-room'); if (again && !link && !watch) joinRoom(again); // the page was reloaded during a game
if (!watch) loadPlayer().then(p => { if (p && !me.name) { me.name = p.name; if (!me.photo) me.av = p.av; profile(); } });
if (!watch) account().then(d => { user = d.user; profile(); if (user) record(); });
