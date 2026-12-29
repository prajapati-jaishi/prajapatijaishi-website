// "All your investments" on the Overview page: one total in the chosen currency, where it is, cash, and the value saved
// once a day. Signed in, the cash and saved values are kept in the account; as a guest, on this device.
import * as T from './total.mjs?v=1';
import {readRows, KEY as NEPSE_KEY} from './holdings.mjs';
import {plot, clearPlot, formatDay} from './plot.mjs';
import {loadRates} from '../global-portfolio/rates.mjs';
const $ = id => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids.filter(x => x != null)); return n; };
const store = {get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }};
const LOCAL = 'prazinvest-total-v1', DEVICE = 'prazinvest-total-device-v1', GLOBAL = 'prazinvest-global-v1', APP = 'prazinvest', RECORD = 'overview';
const GLOBAL_KINDS = ['Nepal stock', 'US stock', 'Global stock', 'ETF', 'Gold', 'Silver', 'Crypto', 'Other'];
const money = (n, c) => c + ' ' + n.toLocaleString(c === 'NPR' || c === 'INR' ? 'en-IN' : 'en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const signed = (n, c) => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n), c), pct = n => n == null ? '' : (n > 0 ? '+' : '') + n.toFixed(2) + '%';
const tone = n => n > 0 ? 'green' : n < 0 ? 'red' : '';
const today = () => new Date().toLocaleDateString('en-CA');
const monthName = m => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', {month: 'long', year: 'numeric', timeZone: 'UTC'});

let quotes = new Map(), rates = null, fx = null, ratesFailed = false, range = 92;
let local = readLocal(), base = local.base;
// The signed-in account: its portfolios with their transactions, and the saved cash and values.
let acct = {owner: null}, epoch = 0, queue = Promise.resolve(), lastWrite = 0, writing = false;

function readLocal() { try { const d = JSON.parse(store.get(LOCAL) || '{}'); return {base: T.CURRENCIES.includes(d.base) ? d.base : 'NPR', ...T.readSaved(d)}; } catch { return {base: 'NPR', cash: [], history: []}; } }
const saveLocal = () => store.set(LOCAL, JSON.stringify({base: local.base, cash: local.cash, history: local.history}));
const saved = () => acct.owner ? acct.saved : local;
const signedIn = () => !!acct.owner && acct.state !== 'failed';

function deviceRows() { try { return readRows(store.get(NEPSE_KEY)).rows; } catch { return []; } }
function globalRows() {
  try { const s = JSON.parse(store.get(GLOBAL) || '{}');
    return (Array.isArray(s.rows) ? s.rows : []).filter(r => r && typeof r.symbol === 'string' && r.symbol.trim() && GLOBAL_KINDS.includes(r.kind) && ['USD', 'NPR'].includes(r.currency) && [r.qty, r.buy, r.price].every(n => Number.isFinite(n) && n >= 0 && n <= 1e9) && r.qty > 0 && r.buy > 0);
  } catch { return []; }
}
// The NEPSE list on this device is counted unless the account has a Nepal portfolio, which is usually the same shares.
function countDevice() {
  const choice = store.get(DEVICE); if (choice === '1' || choice === '0') return choice === '1';
  return !(signedIn() && acct.portfolios?.some(p => p.market === 'NEPAL'));
}
const price = symbol => quotes.get(symbol)?.price;

// Everything counted, and a line about each source.
function gather() {
  const items = [], sources = [], dev = deviceRows(), glob = globalRows(), nepse = new Map([...quotes].map(([k, q]) => [k, q.price]));
  const typedHere = new Set(glob.filter(r => r.kind === 'Nepal stock').map(r => r.symbol.trim().toUpperCase()));
  let needQuotes = false;
  if (signedIn()) for (const p of acct.portfolios || []) {
    const tx = acct.transactions?.get(p.id), list = tx && T.accountItems(p, tx, price);
    if (!tx) { sources.push([p.name, acct.state === 'loading' ? 'Loading…' : 'Could not be loaded']); continue; }
    if (!list) { sources.push([p.name, 'Not counted: its transactions do not add up. Check them in My account.']); continue; }
    items.push(...list); const held = list.filter(i => !i.realized).length; needQuotes ||= p.market === 'NEPAL' && held > 0;
    sources.push([p.name, (held ? held + (held === 1 ? ' holding' : ' holdings') : 'No holdings') + (p.market === 'GLOBAL' && held ? ', at cost: there is no price feed for global shares yet' : '')]);
  }
  if (dev.length) {
    if (countDevice()) { items.push(...T.deviceItems(dev, price, typedHere)); needQuotes = true; sources.push(['NEPSE list on this device', dev.length + (dev.length === 1 ? ' stock' : ' stocks')]); }
    else sources.push(['NEPSE list on this device', 'Not counted, so shares in your account portfolio are not counted twice']);
  }
  if (glob.length) { items.push(...T.globalItems(glob, rates, nepse)); needQuotes ||= glob.some(r => r.kind === 'Nepal stock'); sources.push(['Global Portfolio on this device', glob.length + (glob.length === 1 ? ' holding' : ' holdings') + ': gold, crypto and global shares']); }
  const cash = saved().cash; for (const c of cash) items.push({group: 'Cash', label: c.name, currency: c.currency, value: c.amount, invested: c.amount});
  if (cash.length) sources.push(['Cash', cash.length + (cash.length === 1 ? ' entry' : ' entries') + (signedIn() ? ', saved in your account' : ', saved on this device')]);
  return {items, sources, needQuotes, device: dev.length};
}

export function render() {
  const {items, sources, needQuotes, device} = gather(), t = T.total(items, base, fx), history = saved().history;
  $('total-currency').value = base;
  $('total-value').textContent = items.length ? money(t.value, base) : money(0, base);
  const tiles = [['Money put in', money(t.invested - t.realized, base), 'Less profit already taken'], ['Profit so far', items.length ? signed(t.profit, base) : '–', 'Including sales and dividends', t.profit]];
  for (const [label, from] of [['This month', today().slice(0, 8) + '01'], ['This year', today().slice(0, 5) + '01-01']]) {
    const c = T.change(history, base, from);
    tiles.push([label, c ? signed(c.gain, base) : '–', c ? pct(c.pct) + (c.partial ? ' since ' + formatDay(c.from) : '') : 'Saved values start today', c?.gain]);
  }
  $('total-metrics').replaceChildren(...tiles.map(([k, v, note, n]) => h('div', {className: 'tile'}, k, h('strong', {textContent: v, className: tone(n || 0)}), h('small', {textContent: note}))));
  const status = [];
  if (!items.length) status.push('Nothing to add up yet. Add NEPSE shares in Holdings, gold, crypto or global shares in Global Portfolio, or cash below.');
  if (t.missing.length) status.push(t.missing.length + ' not counted until exchange rates load: ' + t.missing.slice(0, 3).join(', ') + (t.missing.length > 3 ? '…' : '') + '.');
  if (needQuotes && !quotes.size) status.push('NEPSE shares use their last saved price until market prices load.');
  if (signedIn() && acct.state === 'loading') status.push('Loading your account…');
  if (ratesFailed) status.push('Exchange rates could not be loaded. Try again later.');
  else if (rates && base !== 'NPR') status.push('1 ' + base + ' = NPR ' + (fx.NPR / fx[base]).toFixed(2) + ' on ' + formatDay(rates.date) + '.');
  $('total-status').textContent = status.join(' ');
  $('total-groups').replaceChildren(...(t.groups.length ? t.groups.map(g => h('div', {className: 'bar-row'}, h('span', {textContent: g.name + ' · ' + money(g.value, base)}), h('b', {textContent: g.pct.toFixed(1) + '%'}), h('div', {className: 'bar'}, h('i', {style: 'width:' + Math.max(0, g.pct).toFixed(2) + '%'})))) : [h('p', {className: 'muted', textContent: 'Nothing counted yet.'})]));
  $('total-crypto').hidden = !t.groups.some(g => g.name === 'Crypto');
  $('total-sources').replaceChildren(...sources.map(([k, v]) => h('li', {}, h('span', {}, h('b', {textContent: k}), h('small', {textContent: v})))));
  $('total-device-box').hidden = !device; $('total-device').checked = countDevice();
  renderCash(); renderHistory(history);
  const ready = items.length && fx && !t.missing.length && (!needQuotes || quotes.size) && (!acct.owner || acct.state === 'loaded');
  if (ready) keepToday(T.total(items, 'USD', fx));
}

function renderHistory(history) {
  const box = $('total-plot'), from = range ? new Date(Date.now() - range * 864e5).toLocaleDateString('en-CA') : '';
  const shown = history.filter(e => e[0] >= from).map(e => T.inCurrency(e, base));
  for (const b of $('total-ranges').querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.days === range));
  if (shown.length < 2) { clearPlot(box); box.replaceChildren(); }
  else plot(box, {label: 'Total value and money put in', height: 200, dates: shown.map(s => s.date), format: x => money(x, base).replace(/\.\d+$/, ''),
    lines: [{name: 'Value', color: 'var(--s1)', values: shown.map(s => s.value)}, {name: 'Money put in', color: 'var(--s2)', values: shown.map(s => s.put), dash: true, area: false}],
    tip: i => [['Value', money(shown[i].value, base), 'var(--s1)'], ['Money put in', money(shown[i].put, base), 'var(--s2)'], ['Profit so far', signed(shown[i].profit, base)]]});
  const first = history[0];
  $('total-history-note').textContent = !first ? 'PrazInvest saves your total once a day when you open this page. The chart starts after two days.'
    : 'Saved on ' + history.length + (history.length === 1 ? ' day' : ' days') + ' since ' + formatDay(first[0]) + (signedIn() ? ', in your account' : ', on this device') + '. Adding or taking out money is not counted as gain or loss. Each day uses that day’s exchange rate.';
  const rows = T.months(history, base);
  $('total-months-box').hidden = !rows.length;
  $('total-months').replaceChildren(...rows.map(m => h('tr', {}, h('td', {textContent: monthName(m.month) + (m.partial ? ' (from ' + formatDay(m.from) + ')' : '')}), h('td', {className: tone(m.gain), textContent: signed(m.gain, base)}), h('td', {className: tone(m.gain), textContent: m.pct == null ? '–' : pct(m.pct)}))));
}

// ---------- Saving ----------
// Today's value is saved once a day, and updated at most every half hour after that, so the account is not written to often.
function keepToday(usd) {
  const e = T.entry(today(), usd, fx), now = saved().history.find(x => x[0] === e[0]);
  if (now && JSON.stringify(now) === JSON.stringify(e)) return;
  if (!signedIn()) { local.history = T.addEntry(local.history, e); saveLocal(); renderHistory(local.history); return; }
  if (writing || (now && Date.now() - lastWrite < 18e5)) return;
  writing = true; lastWrite = Date.now();
  mutate(d => ({...d, history: T.addEntry(d.history, e)})).catch(() => {}).finally(() => { writing = false; });
}
// One change to the account's saved record. If another device saved meanwhile, it is read again and the change made once more.
function mutate(fn) {
  const g = epoch, job = queue.then(async () => {
    for (let attempt = 0; ; attempt++) {
      if (g !== epoch) throw Error('Account changed');
      const next = fn({cash: acct.saved.cash, history: acct.saved.history});
      try { const r = await acct.sync.saveApp(acct.owner, APP, RECORD, acct.rev, {v: 1, cash: next.cash, history: next.history}); if (g !== epoch) return; acct.rev = r.revision; acct.saved = next; render(); return; }
      catch (e) { if (e.status !== 409 || attempt) throw e; await readRecord(g); }
    }
  });
  queue = job.catch(() => {}); return job;
}
async function readRecord(g) {
  const r = await acct.sync.readApp(acct.owner, APP, RECORD); if (g !== epoch) throw Error('Account changed');
  let data = {}; try { data = r.record ? JSON.parse(r.record.data_json) : {}; } catch {}
  acct.rev = r.record ? r.record.revision : null; acct.saved = T.readSaved(data);
}

// ---------- Cash ----------
function renderCash() {
  const cash = saved().cash;
  $('total-cash').replaceChildren(...cash.map((c, i) => h('li', {}, h('span', {}, h('b', {textContent: c.name}), h('small', {textContent: money(c.amount, c.currency)})), h('span', {}, h('button', {type: 'button', textContent: 'Edit', onclick: () => editCash(i)}), ' ', h('button', {type: 'button', textContent: 'Delete', onclick: () => { if (confirm('Delete ' + c.name + '?')) changeCash(list => list.filter((_, k) => k !== i), 'Deleted.'); }})))));
  // What a guest saved on this device and the account does not have yet: cash when the account has none, and days it lacks.
  const have = new Set(acct.saved?.history.map(e => e[0])), cashN = signedIn() && acct.recordOk && !acct.saved.cash.length ? local.cash.length : 0, daysN = signedIn() && acct.recordOk ? local.history.filter(e => !have.has(e[0])).length : 0;
  $('total-copy').hidden = !cashN && !daysN;
  $('total-copy').textContent = 'Add what this device saved to your account: ' + [cashN && cashN + ' cash ' + (cashN === 1 ? 'entry' : 'entries'), daysN && daysN + ' saved ' + (daysN === 1 ? 'day' : 'days')].filter(Boolean).join(' and ');
}
let editing = -1;
function editCash(i) { const c = saved().cash[i]; editing = i; $('total-cash-name').value = c.name; $('total-cash-amount').value = c.amount; $('total-cash-currency').value = c.currency; $('total-cash-save').textContent = 'Save changes'; $('total-cash-name').focus(); }
function resetCash() { editing = -1; $('total-cash-form').reset(); $('total-cash-currency').value = base; $('total-cash-save').textContent = 'Add cash'; }
async function changeCash(fn, done) {
  const tell = t => { $('total-cash-status').textContent = t; };
  if (!signedIn()) { local.cash = T.readCash(fn(local.cash)); tell(saveLocal() ? done + ' Saved on this device.' : 'This browser did not allow saving.'); resetCash(); render(); return; }
  if (!acct.recordOk) { tell('Wait for your account to load, then try again.'); return; }
  tell('Saving…');
  try { await mutate(d => ({...d, cash: T.readCash(fn(d.cash))})); tell(done + ' Saved in your account.'); resetCash(); }
  catch { tell('This could not be saved just now. Try again.'); }
}
$('total-cash-form').onsubmit = e => {
  e.preventDefault(); const c = {name: $('total-cash-name').value.trim(), amount: +$('total-cash-amount').value, currency: $('total-cash-currency').value}, i = editing;
  if (!T.validCash(c)) { $('total-cash-status').textContent = 'Check the name and amount.'; return; }
  if (i < 0 && saved().cash.length >= T.MAX_CASH) { $('total-cash-status').textContent = 'You can keep up to ' + T.MAX_CASH + ' cash entries.'; return; }
  changeCash(list => i < 0 ? [...list, c] : list.map((x, k) => k === i ? c : x), i < 0 ? 'Added.' : 'Changed.');
};
$('total-copy').onclick = async () => {
  $('total-copy').disabled = true;
  try { await mutate(d => ({cash: d.cash.length ? d.cash : T.readCash(local.cash), history: T.mergeHistory(local.history, d.history)})); $('total-cash-status').textContent = 'Added to your account. This device keeps its own copy.'; }
  catch { $('total-cash-status').textContent = 'This could not be saved just now. Try again.'; } finally { $('total-copy').disabled = false; }
};

// ---------- Currency and choices ----------
$('total-currency').onchange = async e => {
  base = e.target.value; local.base = base; saveLocal(); resetCash(); render();
  if (!signedIn() || !acct.prefs) return;
  const g = epoch, next = {...acct.prefs, currency: base};
  try { await acct.sync.savePreferences(acct.owner, next); if (g === epoch) acct.prefs = next; } catch { if (g === epoch) $('total-status').textContent = 'Your currency choice could not be saved in your account, so it is kept on this device for now.'; }
};
$('total-device').onchange = e => { store.set(DEVICE, e.target.checked ? '1' : '0'); render(); };
for (const b of $('total-ranges').querySelectorAll('button')) b.onclick = () => { range = +b.dataset.days; renderHistory(saved().history); };

// ---------- Inputs from the rest of the dashboard ----------
export function useQuotes(map) { quotes = map; render(); }
// Called with the signed-in account's data sync and portfolios, or with no owner when signed out.
export async function useAccount({owner = null, sync = null, portfolios = []} = {}) {
  const g = ++epoch; lastWrite = 0; writing = false;
  if (!owner) { acct = {owner: null}; base = local.base; render(); return; }
  acct = {owner, sync, portfolios: portfolios.slice(0, 20), transactions: new Map(), saved: {cash: [], history: []}, rev: null, prefs: null, state: 'loading'}; render();
  try {
    const [, prefs] = await Promise.all([readRecord(g), sync.readPreferences(owner).catch(() => null),
      ...acct.portfolios.map(p => sync.readPortfolio(owner, p.id).then(d => { if (g === epoch) acct.transactions.set(p.id, d.transactions); }).catch(() => {}))]);
    if (g !== epoch) return; acct.recordOk = true;
    try { const v = prefs?.preferences ? JSON.parse(prefs.preferences.settings_json) : {}; if (v && typeof v === 'object' && !Array.isArray(v)) { acct.prefs = v; if (T.CURRENCIES.includes(v.currency)) base = v.currency; } } catch {}
    acct.state = acct.transactions.size === acct.portfolios.length ? 'loaded' : 'partial';
  } catch { if (g !== epoch) return; acct.state = 'failed'; }
  render();
}
loadRates().then(r => { rates = r; fx = T.fxFrom(r.usd); ratesFailed = !fx; }).catch(() => { ratesFailed = true; }).finally(render);
// Another tab changed something counted here.
addEventListener('storage', e => { if (![NEPSE_KEY, GLOBAL, DEVICE, LOCAL, null].includes(e.key)) return; if (e.key === LOCAL || e.key === null) { local = readLocal(); if (!acct.owner) base = local.base; } render(); });
resetCash(); render();
