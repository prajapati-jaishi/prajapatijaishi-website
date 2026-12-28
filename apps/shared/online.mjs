// "Play online with friends" for Ludo and Chess: makes or joins a table, shows who is there, and hands each position to the game page.
// setupOnline({ game, name, box, seats, show, quit }): box is the element for the button; show(view) draws a position and may take its
// time; quit() goes back to the one-device game.
import { Link } from './link.mjs';
import { FEES } from './credits.mjs';
import { face } from '../marriage/faces.mjs';
import { loadPlayer, player, creditIcon, amount } from '../../js/player.mjs';

const local = ['127.0.0.1', 'localhost'].includes(location.hostname), API = (local ? 'http://127.0.0.1:8788' : 'https://api.prajapatijaishi.com.np') + '/games/';
const ERR = {
  'no-room': 'There is no table with this code. Check it, or ask your friend for a new one.', 'bad-code': 'A table code has 6 letters and numbers.', full: 'This table is full.', started: 'The game has already started.', removed: 'The host removed you from this table.',
  'not-ready': 'Everyone needs to press I’m ready first.', 'need-two': 'You need at least two players. Send a friend the link.', 'credits-sign-in': 'This table plays for credits. Everyone needs to be signed in.', 'credits-busy': 'The credits could not be collected. Nobody was charged. Please try again.',
  'slow-down': 'Too fast. Wait a moment and try again.', 'not-your-turn': 'It is not your turn yet.', late: 'That turn has passed.', 'bad-move': 'That move is not allowed.', elsewhere: 'You opened this table in another window.', closed: 'This table was closed because nobody was playing.', offline: 'No connection to the game server. Check your internet and try again.', busy: 'The game server is busy. Please try again.'
};
const WHY = { mate: 'Checkmate.', time: 'The clock ran out.', resign: 'The other player resigned.', left: 'Everyone else left the table.', home: 'All four tokens are home.', stalemate: 'Stalemate: there is no legal move.', fifty: 'Fifty moves without a capture or a pawn move.', repetition: 'The same position came up three times.', material: 'Neither side has enough pieces to win.', agreed: 'Both players agreed.' };
const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const btn = (cls, text, on) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = on; return b; };
const store = { get(s, k) { try { return s.getItem(k) || ''; } catch { return ''; } }, set(s, k, v) { try { v ? s.setItem(k, v) : s.removeItem(k); } catch {} } };
const credits = n => { const s = el('span', 'on-credits'); s.innerHTML = creditIcon; s.append(' ' + amount(n)); return s; };

export function setupOnline({ game, name, box, seats, show, quit }) {
  const dlg = el('dialog', 'on-dlg'), row = el('div', 'on-row'), open = btn('on-open offline-only', 'Play online with friends', () => start()), chip = el('a', 'credit-chip'), strip = el('div', 'on-strip online-only'), KEEP = 'pj-online-' + game;
  chip.dataset.credits = ''; chip.hidden = true; row.append(open, strip, chip); box.append(row); document.body.append(dlg);
  let link = null, v = null, queue = Promise.resolve(), waiting = 0, note = '', screen = '', up = true;
  const net = { get active() { return !!v?.g; }, get v() { return v; }, get busy() { return waiting > 1; }, send: m => link?.send(m), ask };
  const put = (...kids) => { const at = dlg.scrollTop; dlg.replaceChildren(...kids); if (note) { const p = el('p', 'on-note', note); p.setAttribute('role', 'alert'); dlg.firstChild.after(p); } if (!dlg.open) dlg.showModal(); dlg.scrollTop = at; };
  dlg.addEventListener('cancel', e => { if (screen === 'table') e.preventDefault(); });
  function ask(title, text, yes, no) { return new Promise(done => { const d = el('dialog', 'on-dlg'), a = el('div', 'acts'); a.append(btn('plain', no, () => d.close('no')), btn('go', yes, () => d.close('yes'))); d.append(el('h2', '', title), el('p', '', text), a); d.onclose = () => { d.remove(); done(d.returnValue === 'yes'); }; document.body.append(d); d.showModal(); }); }

  const feeSelect = (value, on) => { const l = el('label', '', 'Credits each player puts in'), s = el('select'); for (const f of FEES) { const o = el('option', '', f ? amount(f) : 'No credits, just play'); o.value = f; o.selected = f === value; s.append(o); } s.disabled = !on; s.onchange = () => on?.(+s.value); l.append(s); return l; };
  const signIn = () => { const p = el('p', 'soft', 'To play for credits, '), a = el('a', '', 'sign in'); a.href = '/account/#player'; p.append(a, ' first. Without credits, no account is needed.'); return p; };

  // ---------- making or joining a table ----------
  async function start(code = '') {
    screen = 'start'; await loadPlayer(); const me = player(), close = btn('link', 'Close', () => { note = ''; dlg.close(); });
    let fee = 0, max = seats.at(-1);
    const who = el('label', '', 'Your name'), input = el('input'); input.maxLength = 20; input.autocomplete = 'nickname'; input.value = store.get(localStorage, 'pj-player-name'); input.oninput = () => store.set(localStorage, 'pj-player-name', input.value.trim()); who.append(input);
    const form = el('form', 'join'), c = el('input'); c.maxLength = 7; c.value = code; c.placeholder = 'ABC234'; c.autocomplete = 'off'; c.setAttribute('aria-label', 'Table code'); const go = el('button', 'go', 'Join'); form.append(c, go);
    form.onsubmit = e => { e.preventDefault(); const k = c.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (k.length !== 6) return fail('bad-code'); join(k); };
    const joinBox = [el('h3', '', 'Join a friend’s table'), form], two = el('div', 'on-two');
    if (seats.length > 1) { const l = el('label', '', 'Players'), s = el('select'); for (const n of seats) { const o = el('option', '', n === seats[0] ? String(n) : 'Up to ' + n); o.value = n; o.selected = n === max; s.append(o); } s.onchange = () => { max = +s.value; }; l.append(s); two.append(l); }
    if (me) two.append(feeSelect(0, f => { fee = f; }));
    const make = btn('go', 'Make a table', async () => {
      make.disabled = true;
      try { const r = await fetch(API + 'rooms', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game, fee, max }) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error); join(d.code); }
      catch (e) { make.disabled = false; fail(ERR[e.message] ? e.message : 'offline'); }
    });
    const intro = me ? el('p', '', 'Playing as ' + me.name + '. You have ') : el('p', 'soft', 'Each friend plays on their own phone or computer.'); if (me) intro.append(credits(me.credits), ' credits.');
    put(el('h2', '', name + ' with friends'), intro, ...(me ? [] : [who]), ...(code ? joinBox : []), el('h3', '', 'Make a new table'), two, ...(me ? [] : [signIn()]), make, ...(code ? [] : joinBox), Object.assign(el('div', 'acts')), close);
  }
  function fail(code, n) { note = code === 'credits-short' ? (n || 'Someone') + ' does not have enough credits for this table.' : ERR[code] || 'Something went wrong. Please try again.'; if (screen === 'start') { dlg.querySelector('.on-note')?.remove(); const p = el('p', 'on-note', note); p.setAttribute('role', 'alert'); dlg.firstChild?.after(p); note = ''; } else if (dlg.open) table(); else toast(note); }
  function toast(text) { const s = strip.querySelector('[role=status]'); if (s) { s.textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => { s.textContent = ''; note = ''; }, 4000); } }

  // ---------- connected ----------
  const hello = () => { const me = player(); return me ? { name: me.name, av: me.av } : { name: store.get(localStorage, 'pj-player-name') || 'Guest', av: +(store.get(localStorage, 'pj-player-av') || (store.set(localStorage, 'pj-player-av', String(1 + Math.floor(Math.random() * 11))), 1)) }; };
  function join(code) {
    note = ''; screen = 'table'; put(el('h2', '', 'Connecting…')); store.set(sessionStorage, KEEP, code);
    link = new Link(API, 'pj-game-rooms', 'room/' + code, hello, { message, state: s => { up = s === 'up'; if (v) bar(); }, end: gone });
  }
  function gone(why) {
    link = null; const had = !!v?.g; v = null; queue = Promise.resolve(); waiting = 0; store.set(sessionStorage, KEEP, ''); document.body.classList.remove('online'); strip.replaceChildren(); if (location.hash.startsWith('#join=')) history.replaceState(null, '', location.pathname);
    if (had) quit(); void loadPlayer(); if (why) { start().then(() => fail(why)); } else { note = ''; dlg.close(); }
  }
  function message(m) {
    if (m.t === 'err') return fail(m.code, m.n);
    if (m.t !== 'state') return;
    waiting++; queue = queue.then(async () => {
      if (!link) return; const was = v; v = m; document.body.classList.toggle('online', !!m.g);
      if (m.phase === 'lobby') { if (was?.g) quit(); bar(); return table(); }
      if (was?.phase !== m.phase && m.phase === 'play') { note = ''; dlg.close(); void loadPlayer(); } // the credits were just collected
      bar(); await show(m); if (!link) return;
      if (m.phase === 'over') { if (was?.phase !== 'over') { void loadPlayer(); setTimeout(() => { if (v?.phase === 'over') table(); }, 700); } else if (dlg.open) table(); }
    }).catch(e => console.error(e)).finally(() => { waiting = Math.max(0, waiting - 1); });
  }
  function bar() {
    const s = el('span', '', up ? 'Table ' : 'No connection. Trying again… '); if (up) s.append(el('b', '', v.code)); const say = el('span'); say.setAttribute('role', 'status'); strip.replaceChildren(s, ...(v.pot ? [(() => { const p = credits(v.pot); p.append(' to win'); return p; })()] : []), say, ...(v.phase === 'over' ? [btn('', 'Result', table)] : []), btn('', 'Leave', leave));
  }
  async function leave() { if (v?.phase === 'play' && !await ask('Leave the game?', v.pot ? 'You lose the ' + amount(v.fee) + ' credits you put in.' : 'The others can go on without you.', 'Leave', 'Stay')) return; if (!link?.send({ t: 'leave' })) { link?.close(); gone(''); } }

  // ---------- the waiting room and the result ----------
  function table() {
    screen = 'table'; const host = v.me === v.host, mine = v.seats[v.me], over = v.phase === 'over', here = v.seats.filter(x => !x.gone), url = location.origin + location.pathname + '#join=' + v.code, kids = [];
    if (over) {
      const w = v.result.winners, won = w.includes(v.me); kids.push(el('h2', '', !w.length ? 'It’s a draw' : won ? 'You win! 🏆' : v.seats[w[0]].name + ' wins'), el('p', '', v.result.why === 'resign' && !won ? 'You resigned.' : WHY[v.result.why] || ''));
      if (v.pot) { const p = el('p', 'on-won'); p.append(won ? 'You get ' : w.length ? 'You put in ' : 'You get back ', credits(won ? v.pot / w.length : v.fee)); kids.push(p); }
    } else {
      const inv = el('div', 'acts'), text = 'Come and play ' + name + ' with me! ' + (v.fee ? amount(v.fee) + ' credits each. ' : '') + 'Table ' + v.code; inv.append(btn('go', 'Copy link', async e => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } catch { prompt('Copy this link', url); } }));
      if (navigator.share) inv.append(btn('plain', 'Send link', () => navigator.share({ title: name, text, url }).catch(() => {}))); else { const a = el('a', 'plain', 'WhatsApp'); a.href = 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url); a.target = '_blank'; a.rel = 'noopener'; inv.append(a); }
      kids.push(el('h2', '', 'Your table'), el('p', 'soft', 'Send this code or the link to your friends.'), el('strong', 'on-code', v.code), inv, el('h3', '', 'Players'));
    }
    const list = el('ul', 'on-seats'); v.seats.forEach((x, i) => {
      if (x.gone) return; const li = el('li'), f = el('span', 'face'); f.innerHTML = face(x.av); f.style.flex = 'none'; const n = el('span', '', x.name + (i === v.me ? ' (you)' : '')); n.append(el('small', '', [i === v.host ? 'Host' : !x.online ? 'Away' : x.ready ? 'Ready' : 'Not ready yet', x.wins ? x.wins + (x.wins === 1 ? ' win' : ' wins') : ''].filter(Boolean).join(' · '))); li.append(f, n);
      if (host && i !== v.me) li.append(btn('link', 'Remove', async () => { if (await ask('Remove ' + x.name + '?', 'They cannot come back to this table.', 'Remove', 'Cancel')) link.send({ t: 'kick', pid: x.pid }); })); list.append(li);
    }); kids.push(list);
    if (!over) { kids.push(feeSelect(v.fee, host ? f => link.send({ t: 'fee', v: f }) : null), el('p', 'soft', v.fee ? 'The winner takes all the credits. Leaving a game early loses yours.' : 'No credits in this game.')); if (host && v.fee && here.some(x => !x.member)) kids.push(el('p', 'on-note', here.filter(x => !x.member).map(x => x.name).join(', ') + ' must sign in to play for credits.')); }
    const acts = el('div', 'acts');
    if (host) { const can = here.length > 1 && here.every(x => x.pid === mine.pid || x.ready), b = btn('go', over ? 'Play again' : 'Start the game', () => { b.disabled = true; note = ''; link.send({ t: 'start' }); }); b.disabled = !can; acts.append(b); if (over) acts.append(btn('plain', 'Change credits', () => link.send({ t: 'lobby' }))); if (!can) kids.push(el('p', 'soft', here.length < 2 ? 'Waiting for a friend to join.' : 'Waiting for everyone to press I’m ready.')); }
    else { acts.append(btn(mine.ready ? 'plain' : 'go', mine.ready ? '✓ Ready' : v.fee ? 'I’m ready, ' + amount(v.fee) + ' credits' : 'I’m ready', () => { note = ''; link.send({ t: 'ready', v: !mine.ready }); })); kids.push(el('p', 'soft', v.seats[v.host].name + ' starts the game.')); }
    if (over) acts.append(btn('plain', 'See the board', () => dlg.close())); kids.push(acts, btn('link', 'Leave the table', leave)); put(...kids);
  }

  const invited = () => { const c = (new URLSearchParams(location.hash.slice(1)).get('join') || '').toUpperCase(); return /^[A-Z0-9]{6}$/.test(c) ? c : ''; };
  const back = store.get(sessionStorage, KEEP), ready = loadPlayer(); if (back) ready.then(() => join(back)); else if (invited()) start(invited());
  addEventListener('hashchange', () => { if (invited() && !link) start(invited()); });
  return net;
}
