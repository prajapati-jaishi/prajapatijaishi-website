// Read-only view of the signed-in account's portfolios. Nothing from the account is stored on the device.
import {createAuthClient} from '/js/auth-client.mjs';
import {createDataSync} from '/js/data-sync.mjs';
import {ledger} from '/js/share-lots.mjs';
import {summarize} from './core.mjs';
const $ = id => document.getElementById(id), auth = createAuthClient('https://api.prajapatijaishi.com.np'), sync = createDataSync();
const node = (tag, text, parent) => { const n = document.createElement(tag); n.textContent = text; parent.append(n); return n; };
const money = (n, c) => c + ' ' + n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
let owner = null, request = 0, market = () => ({});
export const useMarket = f => { market = f; };
function clearCloud() { request++; owner = null; sync.clear(); $('cloud-list').replaceChildren(); $('cloud-detail').replaceChildren(); }
async function connect() {
  clearCloud(); const g = request;
  try {
    const me = await auth.me(); if (g !== request) return;
    const id = me.user.id, result = await sync.load(id); if (g !== request) return;
    owner = id; $('cloud-status').textContent = result.portfolios.length ? 'Signed in. Choose a portfolio.' : 'Signed in. Create a portfolio in My Account first.';
    for (const p of result.portfolios) node('button', p.name + ' · ' + p.currency, $('cloud-list')).onclick = () => openPortfolio(p);
  } catch (e) {
    if (g !== request) return;
    if (e.status === 401) { $('cloud-status').textContent = 'Sign in to see portfolios saved in your account, or carry on as a guest.'; return; }
    $('cloud-status').textContent = 'Your saved portfolios could not be loaded just now.';
    node('button', 'Try again', $('cloud-list')).onclick = connect;
  }
}
// Coming back to the page keeps the open portfolio, unless the account has changed or signed out.
async function check() {
  const id = owner; if (!id) return connect();
  let now = id;
  try { now = (await auth.me()).user.id; } catch (e) { if (e.status === 401) now = null; }
  if (owner === id && now !== id) connect();
}
function holdings(box, p, rows) {
  // The account returns the latest 100 transactions, so a full page may be missing older ones.
  const book = rows.length < 100 ? ledger(rows, p.currency) : null;
  node('h3', 'Holdings now', box);
  if (!book) { node('p', rows.length < 100 ? 'Holdings cannot be worked out from these transactions. Check them in My Account.' : 'This portfolio has 100 or more transactions, so open My Account for the full holdings.', box); return; }
  const list = [...book.holdings].filter(([, h]) => h.q > 0).map(([symbol, h]) => ({symbol, qty: h.q, cost: h.cost / h.q, price: NaN}));
  if (!list.length) { node('p', 'No open holdings.', box); return; }
  const {quotes = new Map()} = p.currency === 'NPR' ? market() : {}, priced = list.filter(h => quotes.has(h.symbol)), s = summarize(priced, {quotes});
  const wrap = document.createElement('div'), table = document.createElement('table'), head = table.createTHead().insertRow(), body = table.createTBody(); wrap.className = 'tablewrap';
  for (const t of ['Stock', 'Qty', 'Cost per share', 'Price', 'Value', 'Unrealized profit']) node('th', t, head);
  const by = new Map(s.rows.map(r => [r.symbol, r]));
  for (const h of list) { const r = by.get(h.symbol), tr = body.insertRow(); for (const v of [h.symbol, h.qty, money(h.cost, p.currency), r ? money(r.price, p.currency) : '–', r ? money(r.value, p.currency) : '–', r ? money(r.gain, p.currency) : '–']) tr.insertCell().textContent = v; if (r) tr.cells[5].className = r.gain >= 0 ? 'green' : 'red'; }
  wrap.append(table); box.append(wrap);
  node('p', (priced.length ? 'Value of ' + priced.length + ' of ' + list.length + ' holdings with a market price: ' + money(s.value, p.currency) + '. ' : 'No market prices available for these holdings. ') + 'Realized profit so far: ' + money(book.realized, p.currency) + '.', box);
}
async function openPortfolio(p) {
  const g = ++request, id = owner, box = $('cloud-detail'); box.replaceChildren(); node('p', 'Loading portfolio…', box);
  try {
    const d = await sync.readPortfolio(id, p.id), me = await auth.me(); if (g !== request) return;
    if (me.user.id !== id) { clearCloud(); return; }
    box.replaceChildren(); node('h2', p.name, box); holdings(box, p, d.transactions);
    node('h3', 'Saved watchlist', box); node('p', d.watchlist.map(w => w.symbol).join(' · ') || 'No saved symbols', box);
    const more = document.createElement('details'); node('summary', 'Recent transactions (' + d.transactions.length + ')', more); box.append(more);
    for (const t of d.transactions) node('p', [t.trade_date, t.kind, t.symbol, t.quantity_decimal, '@', t.unit_price_decimal, t.currency].join(' '), more);
  } catch (e) {
    if (g !== request) return;
    if (e.status === 401 || sync.loaded?.(id) === false) { connect(); return; }
    box.replaceChildren(); node('p', 'This portfolio could not be loaded just now. Choose it again to retry.', box);
  }
}
window.addEventListener('pagehide', clearCloud); window.addEventListener('pageshow', connect);
document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
window.addEventListener('storage', e => { if (e.key === 'pj-signed-in') connect(); }); // signed in or out in another tab
