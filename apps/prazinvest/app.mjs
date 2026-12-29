// PrazInvest dashboard: pages, holdings, screener, alerts, dividends and planning tools.
import * as C from './core.mjs?v=2';
import {compoundProjection,marketHeatmap} from './planning.mjs';
import * as H from './holdings.mjs';
import * as feed from './feed.mjs?v=2';
import {plot, clearPlot, formatDay} from './plot.mjs';
import {openChart, useQuotes} from './chart.mjs';
import {INDICES, renderSummary, renderSectors} from './market.mjs';
import {validAction, sharesFromPercent} from '../../js/share-lots.mjs';
import {useMarket, useAccount, useTotal, choose} from './cloud.mjs?v=3';
import * as Total from './overview-total.mjs?v=1';
const $ = id => document.getElementById(id), FEES = window.NEPSE;
const KEY = {watch: 'prazinvest-watch-v1', alerts: 'prazinvest-alerts-v1'};
const n2 = n => n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2}), npr = n => 'NPR ' + n2(n), signed = n => (n > 0 ? '+' : '') + n2(n), pct = n => (n > 0 ? '+' : '') + n.toFixed(2) + '%';
const tone = n => n > 0 ? 'green' : n < 0 ? 'red' : '';
const h = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids.filter(x => x != null)); return n; };
const store = {get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, drop(k) { try { localStorage.removeItem(k); } catch {} }};
const SAMPLE = [['NABIL', 100, 495], ['CHCL', 150, 380], ['SHIVM', 60, 510], ['NICA', 200, 320]].map(([symbol, qty, cost]) => ({symbol, qty, cost, price: cost}));

let rows = [], undo = null, managed = '', quotes = new Map(), marketDay = '', sectorMap = new Map(), facts = null, payouts = null, events = null;
let watch = new Set(C.readList(store.get(KEY.watch), C.validSymbol)), alerts = C.readList(store.get(KEY.alerts), C.validAlert), months = 3, order = {key: 'value', dir: -1}, sortBy = {key: 'turnover', dir: -1}, shown = 50, historyJob = 0;
let account = null; // The account portfolio on show, or null for the list on this device.
const sample = () => !account && !rows.length, holdings = () => account ? account.holdings : sample() ? SAMPLE : rows.map(r => ({symbol: r.symbol, qty: r.qty, cost: r.buy, price: r.price}));
const summary = () => C.summarize(holdings(), {quotes, sectors: sectorMap, fees: FEES, taxRate: FEES.CGT_SHORT});

// ---------- Saved holdings ----------
function tell(text, canUndo = false) { $('notice').hidden = !text; $('notice-text').textContent = text; $('undo').hidden = !canUndo; }
function save() { return store.set(H.KEY, JSON.stringify(rows)); }
// Every change goes through here, so it is saved and can be undone once.
function change(next, text) {
  undo = rows; rows = next; if (managed && !rows.some(r => r.symbol === managed)) managed = '';
  tell(text + (save() ? '' : ' This browser did not allow saving, so export a CSV before you close the page.'), true); refreshAll();
}
const replace = (row, text) => change(rows.map(r => r.symbol === row.symbol ? row : r), text);
$('undo').onclick = () => { if (!undo) return; rows = undo; undo = null; save(); tell('The last change was undone.'); refreshAll(); };
$('notice-close').onclick = () => tell('');
const differences = () => { try { const v = JSON.parse(store.get(H.MERGED)); return Array.isArray(v?.different) ? v.different : []; } catch { return []; } };
const setDifferences = different => store.set(H.MERGED, JSON.stringify({different}));
function load() {
  const raw = store.get(H.KEY); let dropped = 0;
  try { ({rows, dropped} = H.readRows(raw)); } catch { rows = []; dropped = -1; }
  if (dropped) { if (!store.get(H.BACKUP)) store.set(H.BACKUP, raw); tell((dropped < 0 ? 'Your saved holdings' : dropped + ' saved rows') + ' could not be read. A copy of the original is kept in this browser.'); }
  if (store.get(H.MERGED)) return;
  // Once: bring in the older separate Mero Share list. Its own copy is left as it was.
  let old; try { old = C.readSaved(store.get(H.OLD_KEY)); } catch { tell('Your older Mero Share list could not be read. Import the Mero Share file again to add it.'); return; }
  if (!old) return;
  const m = H.mergeOld(rows, old.holdings), had = rows.length;
  if (raw && !store.get(H.BACKUP)) store.set(H.BACKUP, raw);
  rows = m.rows; if (!save()) return;
  setDifferences(m.different);
  if (had && (m.added.length || m.different.length)) tell('Your Nepal Portfolio and Mero Share lists are now one list with ' + rows.length + ' stocks.' + (m.different.length ? ' ' + m.different.length + ' had different share counts. See Holdings to choose.' : ''));
}

function renderPortfolio() {
  const s = summary(), demo = sample();
  document.documentElement.dataset.deviceHoldings = rows.length ? '1' : '';
  $('source-label').textContent = demo ? 'Sample portfolio value' : account ? account.name + (account.loading ? ', loading…' : '') : 'Portfolio value'; $('sample-note').hidden = !demo;
  $('value').textContent = npr(s.value);
  $('gain').replaceChildren(...(s.today == null ? ['Waiting for market prices…'] : [h('span', {className: tone(s.today), textContent: (s.today > 0 ? '▲ ' : s.today < 0 ? '▼ ' : '') + signed(s.today) + ' (' + pct(s.todayPct) + ')'}), ' on ' + formatDay(marketDay) + (s.quoted < s.rows.length ? ' · ' + (s.rows.length - s.quoted) + ' without a market price' : '')]));
  const part = s.costed && s.costed < s.rows.length ? 'for ' + s.costed + ' of ' + s.rows.length + ' stocks' : '', none = 'Add purchase costs in Holdings';
  $('metrics').replaceChildren(...[['Invested', s.costed ? npr(s.basis) : '–', s.costed ? part : none], ['Unrealized profit', s.gain == null ? '–' : npr(s.gain), s.gain == null ? none : pct(s.gainPct) + (part ? ' ' + part : ''), s.gain], ['Profit if sold now', s.netProfit == null ? '–' : npr(s.netProfit), s.netProfit == null ? none : 'After selling fees and 5% tax', s.netProfit], ['Holdings', String(s.rows.length), (n => n + (n === 1 ? ' sector' : ' sectors'))(new Set(s.rows.map(r => r.sector)).size)], ...(account ? [['Profit from sales', npr(account.realized), 'After the fees you entered', account.realized], ['Dividends received', npr(account.dividends), 'After tax']] : [])].map(([k, v, note, t]) => h('div', {className: 'tile'}, k, h('strong', {textContent: v, className: tone(t || 0)}), h('small', {textContent: note}))));
  const top = s.allocation.slice(0, 7), rest = s.allocation.slice(7); if (rest.length) top.push({name: 'Other sectors', value: rest.reduce((a, x) => a + x.value, 0), pct: rest.reduce((a, x) => a + x.pct, 0)});
  $('allocation-bars').replaceChildren(...top.map(a => h('div', {className: 'bar-row', title: npr(a.value)}, h('span', {textContent: a.name}), h('b', {textContent: a.pct.toFixed(1) + '%'}), h('div', {className: 'bar'}, h('i', {style: 'width:' + a.pct.toFixed(2) + '%'})))));
  const big = [...s.rows].sort((a, b) => b.value - a.value)[0], tips = [];
  if (big?.weight > 30) tips.push(big.symbol + ' is ' + big.weight.toFixed(0) + '% of this portfolio, so its moves decide most of your result.');
  if (s.allocation[0]?.pct > 50 && s.allocation[0].name !== 'Unclassified') tips.push(s.allocation[0].name + ' is ' + s.allocation[0].pct.toFixed(0) + '% of the value. Other sectors would spread the risk.');
  $('spread-note').textContent = tips.join(' ');
  const moved = s.rows.filter(r => r.today).sort((a, b) => b.today - a.today);
  $('movers').replaceChildren(...(moved.length ? [...new Set([...moved.slice(0, 3), ...moved.slice(-3)])].map(r => h('button', {className: 'mover', type: 'button', onclick: () => goChart(r.symbol)}, h('b', {textContent: r.symbol}), h('span', {className: tone(r.today), textContent: signed(r.today)}), h('small', {textContent: pct(r.pct)}))) : [h('p', {className: 'muted', textContent: 'No price changes to show yet.'})]));
  renderHoldings(s); fillPlanner(); renderIncome();
}

function renderDifferences() {
  const list = differences().filter(d => rows.some(r => r.symbol === d.symbol)); $('differences').hidden = !!account || !list.length;
  $('difference-list').replaceChildren(...list.map(d => { const r = rows.find(x => x.symbol === d.symbol); return h('li', {}, h('span', {}, h('b', {textContent: d.symbol}), h('small', {textContent: 'Using ' + r.qty.toLocaleString('en-IN') + ' from Nepal Portfolio. Mero Share list had ' + d.qty.toLocaleString('en-IN') + '.'})), h('button', {type: 'button', textContent: 'Use ' + d.qty.toLocaleString('en-IN'), onclick: () => { setDifferences(differences().filter(x => x.symbol !== d.symbol)); replace({symbol: d.symbol, qty: d.qty, buy: d.buy ?? r.buy, price: r.price}, d.symbol + ' now has ' + d.qty.toLocaleString('en-IN') + ' shares. Check that its cost is still right.'); }})); }));
}
$('difference-done').onclick = () => { setDifferences([]); renderDifferences(); };
function renderHoldings(s = summary()) {
  const find = $('search').value.trim().toUpperCase(), {key, dir} = order, demo = sample();
  for (const n of document.querySelectorAll('[data-device]')) n.hidden = !!account; for (const n of document.querySelectorAll('[data-account]')) n.hidden = !account;
  $('holdings-hint').textContent = account ? account.loading ? 'Loading your transactions…' : account.failed ? 'Holdings could not be worked out or loaded. Open the transactions to check them.' : account.count ? 'Worked out from ' + account.count + (account.count === 1 ? ' transaction' : ' transactions') + ' in ' + account.name : 'No transactions yet. Add your first purchase to see it here.' : demo ? 'These are sample stocks. Add a stock below or import your Mero Share file to see your own.' : rows.some(r => r.buy === null) ? 'Type the cost per share of each stock to see its profit.' : rows.length + (rows.length === 1 ? ' stock' : ' stocks') + ' saved on this device';
  renderDifferences(); renderManage();
  const list = s.rows.filter(r => r.symbol.includes(find)).sort((a, b) => { const x = a[key], y = b[key]; if (x == null || y == null) return (x == null) - (y == null); return dir * (typeof x === 'string' ? x.localeCompare(y) : x - y); });
  $('rows').replaceChildren(...list.map(r => {
    const own = demo || account ? null : rows.find(x => x.symbol === r.symbol), more = own ? H.extra(own) : 0;
    const cost = own && !own.actions ? h('input', {type: 'number', min: '0.0001', step: 'any', inputMode: 'decimal', value: r.cost == null ? '' : +r.cost.toFixed(4), placeholder: 'Add', className: 'cost', ariaLabel: 'Cost per share for ' + r.symbol, onchange: e => { const v = e.target.value === '' ? null : Number(e.target.value); if (v !== null && !(v > 0 && v <= 1e9)) { e.target.value = own.buy ?? ''; return; } replace(H.setCost(own, v), 'Cost saved for ' + r.symbol + '.'); }}) : r.cost == null ? '–' : n2(r.cost);
    return h('tr', {}, h('td', {}, h('button', {type: 'button', className: 'link', textContent: r.symbol, onclick: () => goChart(r.symbol), ariaLabel: 'Open ' + r.symbol + ' chart'}), h('small', {textContent: r.sector})), own ? h('td', {}, h('button', {type: 'button', textContent: 'Edit', ariaLabel: 'Edit ' + r.symbol, onclick: () => { managed = r.symbol; fillManage(); $('manage').scrollIntoView({block: 'start'}); $('manage-title').focus({preventScroll: true}); }})) : h('td'), h('td', {}, r.qty.toLocaleString('en-IN'), more ? h('small', {textContent: 'with ' + more.toLocaleString('en-IN') + ' bonus/rights'}) : null), h('td', {}, cost), h('td', {textContent: n2(r.price)}), h('td', {className: tone(r.today || 0), textContent: r.today == null ? '–' : pct(r.pct)}), h('td', {textContent: n2(r.value)}), h('td', {className: tone(r.gain || 0)}, r.gain == null ? '–' : signed(r.gain), r.gainPct == null ? null : h('small', {textContent: pct(r.gainPct)})), h('td', {textContent: r.weight.toFixed(1) + '%'}));
  }));
  if (!list.length) $('rows').append(h('tr', {}, h('td', {colSpan: 9, textContent: 'No matching holdings.'})));
}

// ---------- One stock ----------
const current = () => account ? undefined : rows.find(r => r.symbol === managed);
function fillManage() {
  const r = current(); if (!r) { renderManage(); return; }
  const b = H.baseOf(r); $('edit-qty').value = b.qty; $('edit-cost').value = b.buy == null ? '' : +b.buy.toFixed(4); $('edit-price').value = r.price; $('action-form').reset(); renderManage();
}
const readAction = () => { const kind = $('action-kind').value; return {kind, qty: +$('action-qty').value, price: kind === 'BONUS' ? 0 : +$('action-price').value, fee: +$('action-fee').value}; };
function renderManage() {
  const r = current(); $('manage').hidden = !r; if (!r) return;
  const a = readAction(), n = validAction(a) ? H.build(r.symbol, H.baseOf(r), r.price, [...(r.actions || []), a]) : null;
  $('manage-title').textContent = r.symbol + ' · ' + r.qty.toLocaleString('en-IN') + ' shares'; $('edit-price-box').hidden = quotes.has(r.symbol); $('action-price-box').hidden = a.kind === 'BONUS';
  $('action-preview').textContent = n ? 'After this: ' + n.qty.toLocaleString('en-IN') + ' shares' + (n.buy == null ? '' : ', cost per share ' + npr(n.buy) + ' (now ' + npr(r.buy) + ')') + '.' : '';
  $('action-list').replaceChildren(...(r.actions || []).map((x, i) => h('li', {}, h('span', {textContent: (x.kind === 'BONUS' ? 'Bonus: ' : 'Rights: ') + x.qty.toLocaleString('en-IN') + ' shares' + (x.kind === 'RIGHTS' ? ' at ' + npr(x.price) : '') + (x.fee ? ', ' + npr(x.fee) + ' tax or fee' : '')}), h('button', {type: 'button', textContent: 'Remove', onclick: () => { replace(H.build(r.symbol, H.baseOf(r), r.price, r.actions.filter((_, k) => k !== i)), 'Removed those shares from ' + r.symbol + '.'); fillManage(); }}))));
}
$('edit-form').onsubmit = e => {
  e.preventDefault(); const r = current(), cost = $('edit-cost').value === '' ? null : +$('edit-cost').value; if (!r) return;
  const next = H.build(r.symbol, {qty: +$('edit-qty').value, buy: cost}, quotes.has(r.symbol) ? r.price : +$('edit-price').value, r.actions || []);
  if (!H.validRow(next)) { tell('Check the number of shares, the cost and the price.'); return; }
  replace(next, r.symbol + ' saved.'); fillManage();
};
$('action-form').oninput = e => { const r = current(), p = +$('action-pct').value; if (e.target.id === 'action-qty') $('action-pct').value = ''; else if (e.target.id === 'action-pct' && r && p > 0) $('action-qty').value = sharesFromPercent(r.qty, p) || ''; renderManage(); };
$('action-form').onsubmit = e => {
  e.preventDefault(); const r = current(), a = readAction(); if (!r) return;
  const next = validAction(a) && H.build(r.symbol, H.baseOf(r), r.price, [...(r.actions || []), a]);
  if (!next || !H.validRow(next)) { tell('Check the number of new shares and the price.'); return; }
  replace(next, a.qty.toLocaleString('en-IN') + ' shares added to ' + r.symbol + '.'); fillManage();
};
$('manage-close').onclick = () => { managed = ''; renderManage(); };
$('manage-chart').onclick = () => goChart(managed);
$('manage-sell').onclick = () => { location.hash = 'tools'; $('sell-pick').value = managed; pickSell(); };
$('manage-delete').onclick = () => { const symbol = managed; change(rows.filter(r => r.symbol !== symbol), symbol + ' deleted.'); };
$('add-form').onsubmit = e => {
  e.preventDefault(); const symbol = $('add-symbol').value.trim().toUpperCase(), cost = $('add-cost').value === '' ? null : +$('add-cost').value, q = quotes.get(symbol), had = rows.find(r => r.symbol === symbol);
  const row = {symbol, qty: +$('add-qty').value, buy: cost, price: q ? q.price : had ? had.price : cost ?? 0};
  if (!H.validRow(row)) { tell('Check the stock symbol, the number of shares and the cost.'); return; }
  const next = had ? H.join(had, row) : row; if (!H.validRow(next)) { tell('That would make the holding too large.'); return; }
  change(had ? rows.map(r => r === had ? next : r) : [...rows, next], had ? 'Added to your ' + symbol + ' shares. You now have ' + next.qty.toLocaleString('en-IN') + (next.buy == null ? ', and the cost needs both purchases.' : ' at an average cost of ' + npr(next.buy) + '.') : symbol + ' added.' + (quotes.size && !q ? ' It has no market price, so set one with Edit.' : ''));
  $('add-form').reset();
};

async function renderHistory() {
  const g = ++historyJob, list = holdings(), box = $('value-plot'), n = months;
  $('ranges').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.months === months)));
  if (!list.length) { clearPlot(box); $('risk').replaceChildren(); $('history-note').textContent = account?.loading ? 'Loading your transactions…' : 'No shares to compare yet.'; return; }
  $('history-note').textContent = 'Loading price history…';
  try {
    const [stock, index] = await Promise.all([feed.months('ltp', n + 1), feed.months('indices', n + 1).catch(() => [])]); if (g !== historyJob) return;
    const from = new Date(feed.nepalToday() + 'T00:00:00Z'); from.setUTCMonth(from.getUTCMonth() - n); const start = from.toISOString().slice(0, 10);
    const v = C.valueHistory(list, stock, start), nepse = C.indexHistory(index, 'NEPSE', start), k = C.risk(v.points, nepse);
    if (!k) throw Error();
    const ix = new Map(nepse.map(p => [p.date, p.value])), base = v.points[0].value, ibase = nepse[0]?.value, dates = v.points.map(p => p.date);
    const mine = v.points.map(p => (p.value / base - 1) * 100), market = dates.map(d => ix.has(d) ? (ix.get(d) / ibase - 1) * 100 : null);
    plot(box, {label: 'Portfolio and NEPSE Index, percent change', height: 220, dates, zero: true, format: x => (x > 0 ? '+' : '') + +x.toFixed(1) + '%', lines: [{name: 'Portfolio', color: 'var(--s1)', values: mine, area: false}, {name: 'NEPSE', color: 'var(--s2)', values: market}], tip: i => [['Portfolio', pct(mine[i]), 'var(--s1)'], ['Value', npr(v.points[i].value)], ...(market[i] == null ? [] : [['NEPSE', pct(market[i]), 'var(--s2)'], ['Index', n2(ix.get(dates[i]))]])]});
    $('risk').replaceChildren(...[['Portfolio', pct(k.change), k.change], ['NEPSE Index', k.market == null ? '–' : pct(k.market), k.market || 0], ['Biggest fall', k.drawdown ? '−' + k.drawdown.toFixed(1) + '%' : '0%', 0, 'From a high to the next low'], ['Yearly swing', k.vol == null ? '–' : '±' + k.vol.toFixed(0) + '%', 0, 'Volatility'], ['Moves with NEPSE', k.beta == null ? '–' : k.beta.toFixed(2) + '×', 0, 'Beta: 1 means the same as the market']].map(([a, b, t, note]) => h('div', {}, h('small', {textContent: a}), h('strong', {className: tone(t), textContent: b}), note ? h('small', {textContent: note}) : null)));
    $('history-note').textContent = 'What the shares you hold today were worth on each day. It does not include earlier buying or selling.' + (v.jumps.length ? ' Includes a large one-day fall in ' + v.jumps.map(j => j.symbol + ' (' + formatDay(j.date) + ')').join(', ') + ', probably a bonus or rights adjustment and not a real loss.' : '') + (v.late.length ? ' ' + v.late.join(', ') + ' started trading later and is held flat before that.' : '') + (v.missing.length ? ' No history for ' + v.missing.join(', ') + '.' : '');
  } catch { if (g === historyJob) { clearPlot(box); $('risk').replaceChildren(); $('history-note').textContent = 'Price history could not be loaded for these holdings. Try again in a minute.'; } }
}
function refreshAll() { renderPortfolio(); renderHistory(); Total.render(); }

// ---------- Import and export ----------
const list = v => v.slice(0, 8).join(', ') + (v.length > 8 ? ' and ' + (v.length - 8) + ' more' : '');
$('holdings-file').onchange = async e => {
  const f = e.target.files[0], say = t => { $('import-status').textContent = t; }; if (!f) return;
  try {
    if (f.size > 2e6) throw Error('The file is larger than 2 MB.');
    const file = C.parseHoldings(await f.text());
    if (file.costs) {
      if (!rows.length) throw Error('This file only has purchase costs. Import your holdings first.');
      const match = rows.filter(r => file.costs.has(r.symbol)); if (!match.length) throw Error('None of the stocks in this file match your holdings.');
      // A file cost is the average over all shares held, so it replaces any bonus and rights breakdown.
      const text = 'Purchase cost added for ' + match.length + ' of ' + rows.length + ' stocks.'; change(rows.map(r => file.costs.has(r.symbol) ? {symbol: r.symbol, qty: r.qty, buy: file.costs.get(r.symbol), price: r.price} : r), text); say(text); return;
    }
    const m = H.applyImport(rows, file.holdings), text = file.holdings.length + ' stocks imported and saved on this device.' + (m.changed.length ? ' Share count changed for ' + list(m.changed) + ', so check the cost.' : '') + (m.missing.length ? ' Not in the file but kept: ' + list(m.missing) + '. Delete any you have sold.' : '');
    change(m.rows, text); say(text);
  } catch (err) { say(err.message); } finally { e.target.value = ''; }
};
$('export-holdings').onclick = () => {
  if (!holdings().length || sample()) { $('import-status').textContent = ''; tell('There are no holdings to export yet.'); return; }
  const csv = ['Scrip,Current Balance,Last Transaction Price (LTP),WACC Rate', ...summary().rows.map(r => [r.symbol, r.qty, r.price, r.cost == null ? '' : +r.cost.toFixed(4)].join(','))].join('\n'), url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
  h('a', {href: url, download: 'prazinvest-holdings.csv'}).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('delete-holdings').onclick = () => {
  if (!confirm('Delete every saved holding from this device, including older copies? This cannot be undone.')) return;
  for (const k of [H.KEY, H.OLD_KEY, H.BACKUP, H.MERGED]) store.drop(k); rows = []; undo = null; managed = ''; $('import-status').textContent = ''; tell('All holdings were deleted from this device.'); refreshAll();
};

// ---------- Market ----------
let marketRows = [];
function buildMarket() {
  const year = Number(feed.nepalToday().slice(0, 4));
  marketRows = [...quotes.values()].map(q => { const s = sectorMap.get(q.symbol); return {...q, sector: s?.sector || 'Unclassified', ...(facts ? C.fundamentals(q.price, facts.get(q.symbol), payouts?.get(q.symbol), {face: s?.face || 100, year}) : {})}; });
  const pick = $('market-sector'), keep = pick.value, names = [...new Set(marketRows.map(r => r.sector))].sort();
  pick.replaceChildren(h('option', {value: '', textContent: 'All sectors'}), ...names.map(n => h('option', {value: n, textContent: n}))); pick.value = names.includes(keep) ? keep : '';
}
const big = n => n == null ? '–' : n >= 1e9 ? (n / 1e9).toFixed(1) + ' Arba' : n >= 1e7 ? (n / 1e7).toFixed(1) + ' Cr' : n >= 1e5 ? (n / 1e5).toFixed(1) + ' Lakh' : Math.round(n).toLocaleString('en-IN');
function renderMarket() {
  const list = C.screen(marketRows, {text: $('market-search').value, sector: $('market-sector').value, preset: $('market-preset').value, maxPe: Number($('market-pe').value) || 0, sort: sortBy.key, dir: sortBy.dir, watch});
  renderHeatmap(list);
  const num = (v, d = 1) => v == null ? '–' : v.toFixed(d);
  $('market-rows').replaceChildren(...list.slice(0, shown).map(r => h('tr', {}, h('td', {}, h('button', {type: 'button', className: 'star', textContent: watch.has(r.symbol) ? '★' : '☆', ariaLabel: (watch.has(r.symbol) ? 'Remove ' : 'Add ') + r.symbol + (watch.has(r.symbol) ? ' from' : ' to') + ' watchlist', onclick: () => { watch.has(r.symbol) ? watch.delete(r.symbol) : watch.add(r.symbol); $('watch-status').textContent = store.set(KEY.watch, JSON.stringify([...watch])) ? '' : 'This browser did not allow saving your watchlist.'; renderMarket(); }}), h('button', {type: 'button', className: 'link', textContent: r.symbol, title: r.name, ariaLabel: 'Open ' + r.symbol + ' chart', onclick: () => goChart(r.symbol)}), h('small', {textContent: r.sector})),
    h('td', {textContent: n2(r.price)}), h('td', {className: r.fresh ? tone(r.pct) : '', textContent: r.fresh ? pct(r.pct) : 'No trade'}), h('td', {textContent: r.fresh ? big(r.turnover) : '–'}), h('td', {textContent: r.fresh ? big(r.volume) : '–'}), h('td', {textContent: r.fresh && r.low > 0 ? n2(r.low) + ' – ' + n2(r.high) : '–'}), h('td', {textContent: num(r.pe), title: r.period || ''}), h('td', {textContent: num(r.eps)}), h('td', {textContent: num(r.pbv, 2)}), h('td', {textContent: r.yield == null ? '–' : r.yield.toFixed(1) + '%'}), h('td', {textContent: r.bonus ? r.bonus + '%' : '–'}), h('td', {textContent: big(r.cap)}), h('td', {}, h('button', {type: 'button', textContent: 'Alert', ariaLabel: 'Set a price alert for ' + r.symbol, onclick: () => { $('alert-symbol').value = r.symbol; $('alert-price').value = ''; $('alerts').scrollIntoView({block: 'start'}); $('alert-price').focus(); }})))));
  if (!list.length) $('market-rows').append(h('tr', {}, h('td', {colSpan: 13, textContent: $('market-preset').value === 'watch' && !watch.size ? 'Your watchlist is empty. Tap ☆ beside a stock to add it.' : 'No stocks match these filters.'})));
  $('market-count').textContent = list.length + ' stocks'; $('market-more').hidden = list.length <= shown;
  document.querySelectorAll('[data-market-sort]').forEach(b => b.closest('th').setAttribute('aria-sort', b.dataset.marketSort === sortBy.key ? (sortBy.dir > 0 ? 'ascending' : 'descending') : 'none'));
}
function renderHeatmap(list) {
  const tiles = marketHeatmap(list);
  $('heat-status').textContent = tiles.length ? tiles.length+' traded stocks · '+formatDay(marketDay)+' · last loaded session; prices may be delayed' : 'No traded stocks with verified change and turnover in these filters.';
  $('heatmap').replaceChildren(...tiles.map(r=>h('button',{type:'button',className:'heat-tile '+r.tone,title:r.sector+' · '+r.stamp,onclick:()=>goChart(r.symbol)},h('b',{textContent:r.symbol}),h('span',{textContent:pct(r.pct)}))));
}
function drawCompound() {
  const form=$('compound-form');
  if(!form.checkValidity())return;
  try{
    const [principal,monthly,annualRate,years]=['principal','monthly','rate','years'].map(k=>$('compound-'+k).valueAsNumber);
    const projection=compoundProjection({principal,monthly,annualRate,years}),last=projection.at(-1);
    $('compound-summary').replaceChildren(...[['Total contributions',last.contributed],['Hypothetical final balance',last.balance],['Growth / loss',last.growth]].map(([label,value])=>h('div',{className:'tile'},h('small',{textContent:label}),h('strong',{textContent:npr(value)}))));
    $('compound-rows').replaceChildren(...projection.map(r=>h('tr',{},h('td',{textContent:r.year}),...[r.contributed,r.balance,r.growth].map(v=>h('td',{textContent:npr(v)})))));
    $('compound-status').textContent='Hypothetical scenario for '+years+' years; amounts are rounded for display.';
  }catch(e){$('compound-summary').replaceChildren();$('compound-rows').replaceChildren();$('compound-status').textContent=e.message;}
}
$('compound-form').addEventListener('submit',e=>{e.preventDefault();drawCompound()});
drawCompound();
async function loadFacts() {
  if (facts) return;
  $('facts-status').textContent = 'Loading company results and dividends…';
  try { [facts, payouts] = await Promise.all([feed.reports(), feed.dividends()]); $('facts-status').textContent = ''; buildMarket(); renderMarket(); } catch { $('facts-status').textContent = 'Company results could not be loaded, so P/E and dividend columns are empty.'; }
}
// Remember the latest price with each holding, for the times when the feed is unavailable.
function keepPrices() { let moved = false; rows = rows.map(r => { const q = quotes.get(r.symbol); if (!q || q.price === r.price) return r; moved = true; return {...r, price: q.price}; }); if (moved) save(); }
async function refreshQuotes() {
  const b = $('quotes-refresh'); b.disabled = true;
  try {
    const r = await feed.quotes(); quotes = r.quotes; marketDay = r.day;
    const open = await feed.isOpen().catch(() => null), latest = [...quotes.values()].reduce((a, q) => q.stamp > a ? q.stamp : a, '');
    $('quote-status').textContent = (open ? 'Market open' : open === false ? 'Market closed' : 'Market prices') + ' · ' + formatDay(marketDay) + (latest.length > 15 ? ', ' + latest.slice(11, 16) + ' Nepal time' : '') + ' · prices may be delayed';
    $('header-status').textContent = $('quote-status').textContent;
    const symbols = [...quotes.keys()].sort(); $('stock-list').replaceChildren(...symbols.map(value => h('option', {value, label: quotes.get(value).name})));
    $('chart-list').replaceChildren(...Object.entries(INDICES).map(([value, label]) => h('option', {value, label: label.replace(/ Index$/, '') + ' index'})), ...symbols.map(value => h('option', {value, label: quotes.get(value).name})));
    keepPrices(); renderSummary(quotes, goChart); Total.useQuotes(quotes);
    const hits = C.checkAlerts(alerts, quotes, new Date().toISOString());
    if (hits.length) { store.set(KEY.alerts, JSON.stringify(alerts)); for (const a of hits) notify(a); }
    // Do not rebuild a table while someone is typing a cost into it.
    if (!document.activeElement?.classList.contains('cost')) renderPortfolio();
    renderAlerts(); buildMarket(); renderMarket();
  } catch { const t = quotes.size ? 'Prices could not be refreshed. Showing the last ones loaded.' : 'Market prices are unavailable. Try again in a minute.'; $('quote-status').textContent = $('header-status').textContent = t; $('heat-status').textContent = t; } finally { b.disabled = false; }
}

// ---------- Alerts ----------
const describe = a => a.symbol + ' ' + (a.side === 'above' ? 'at or above' : 'at or below') + ' ' + npr(a.price);
function notify(a) { try { if ('Notification' in window && Notification.permission === 'granted') new Notification('PrazInvest price alert', {body: describe(a) + '. Now ' + npr(a.hitPrice)}); } catch {} }
function renderAlerts() {
  const hit = alerts.filter(a => a.hitAt && !a.seen);
  $('alert-banner').hidden = !hit.length; $('alert-text').textContent = hit.map(a => describe(a) + ' was reached. Price then: ' + npr(a.hitPrice) + '.').join(' ');
  $('alert-list').replaceChildren(...alerts.map(a => h('li', {}, h('span', {}, describe(a), h('small', {textContent: a.hitAt ? 'Reached at ' + npr(a.hitPrice) : quotes.has(a.symbol) ? 'Now ' + npr(quotes.get(a.symbol).price) : 'Waiting for a price'})), h('button', {type: 'button', textContent: 'Remove', ariaLabel: 'Remove alert for ' + describe(a), onclick: () => { alerts = alerts.filter(x => x !== a); store.set(KEY.alerts, JSON.stringify(alerts)); renderAlerts(); }}))));
  if (!alerts.length) $('alert-list').append(h('li', {className: 'muted', textContent: 'No alerts yet.'}));
}
$('alert-dismiss').onclick = () => { for (const a of alerts) if (a.hitAt) a.seen = true; store.set(KEY.alerts, JSON.stringify(alerts)); renderAlerts(); };
$('alert-form').onsubmit = e => {
  e.preventDefault(); const a = {symbol: $('alert-symbol').value.trim().toUpperCase(), side: $('alert-side').value, price: Number($('alert-price').value)};
  if (!C.validAlert(a) || (quotes.size && !quotes.has(a.symbol))) { $('alert-status').textContent = 'Choose a NEPSE stock symbol and a price.'; return; }
  if (alerts.length >= 50) { $('alert-status').textContent = 'You can keep up to 50 alerts. Remove one first.'; return; }
  alerts.push(a); C.checkAlerts([a], quotes, new Date().toISOString());
  $('alert-status').textContent = store.set(KEY.alerts, JSON.stringify(alerts)) ? 'Alert saved.' : 'Alert set for this visit only, because this browser did not allow saving.';
  $('alert-price').value = ''; renderAlerts();
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
};

// ---------- Dividends ----------
let converter = null;
function loadConverter() { return converter ||= new Promise((ok, no) => { const s = h('script', {src: '../nepali-date/nepali-date-converter.umd.js'}); s.onload = () => ok(window.NepaliDate.default || window.NepaliDate); s.onerror = no; document.head.append(s); }); }
async function loadIncome() {
  if (events) return;
  $('income-status').textContent = 'Loading dividends and book close dates…';
  try {
    const [d, list, Nepali] = await Promise.all([feed.dividends(), feed.notices(), loadConverter()]); payouts = d;
    events = C.bookCloses(list, feed.nepalToday(), x => { const a = new Nepali(x.y, x.m - 1, x.d).getAD(); return a.year + '-' + String(a.month + 1).padStart(2, '0') + '-' + String(a.date).padStart(2, '0'); });
    $('income-status').textContent = ''; renderIncome();
  } catch { $('income-status').textContent = 'Dividend data could not be loaded. Try again in a minute.'; }
}
function renderIncome() {
  if (!payouts || !events) return;
  let cash = 0; const mine = new Set(holdings().map(x => x.symbol));
  $('income-rows').replaceChildren(...summary().rows.map(r => {
    const d = payouts.get(r.symbol), face = sectorMap.get(r.symbol)?.face || 100, money = d?.recent ? r.qty * face * d.cash / 100 : null, units = d?.recent ? Math.floor(r.qty * d.bonus / 100 + 1e-9) : null; cash += money || 0;
    return h('tr', {}, h('td', {textContent: r.symbol}), h('td', {textContent: d ? d.fy : '–'}), h('td', {textContent: d ? d.cash + '%' : '–'}), h('td', {textContent: d ? d.bonus + '%' : '–'}), h('td', {textContent: money == null ? '–' : npr(money)}), h('td', {textContent: units == null ? '–' : units.toLocaleString('en-IN')}));
  }));
  $('income-total').textContent = npr(cash);
  const only = $('events-mine').checked, list = events.filter(e => !only || mine.has(e.symbol) || watch.has(e.symbol));
  $('event-rows').replaceChildren(...list.slice(0, 100).map(e => h('tr', {}, h('td', {}, (mine.has(e.symbol) ? '● ' : '') + e.symbol), h('td', {textContent: formatDay(e.date)}), h('td', {textContent: e.cash ? e.cash + '%' : '–'}), h('td', {textContent: e.bonus ? e.bonus + '%' : '–'}), h('td', {}, /^https:\/\/www\.nepalstock\.com\.np\//.test(e.url) ? h('a', {href: e.url, target: '_blank', rel: 'noopener', textContent: 'Notice'}) : '–'))));
  if (!list.length) $('event-rows').append(h('tr', {}, h('td', {colSpan: 5, textContent: only ? 'No upcoming book close found for your holdings or watchlist.' : 'No upcoming book close dates found.'})));
}

// ---------- Tools ----------
function fillPlanner() { const s = $('sell-pick'), keep = s.value; s.replaceChildren(h('option', {value: '', textContent: 'Enter my own'}), ...summary().rows.map(r => h('option', {value: r.symbol, textContent: r.symbol}))); s.value = [...s.options].some(o => o.value === keep) ? keep : ''; }
function pickSell() { const r = summary().rows.find(x => x.symbol === $('sell-pick').value); if (r) { $('sell-qty').value = r.qty; $('sell-cost').value = r.cost == null ? '' : +r.cost.toFixed(2); $('sell-price').value = r.price; } planSell(); }
const line = ([k, v, t]) => h('div', {className: 'line'}, h('span', {textContent: k}), h('b', {textContent: v, className: t == null ? '' : tone(t)}));
function planSell() {
  const q = +$('sell-qty').value, c = +$('sell-cost').value, p = +$('sell-price').value, box = $('sell-result');
  if (!(q > 0 && c > 0 && p > 0) || !Number.isInteger(q) || q * p > 1e12) { box.replaceChildren(h('p', {className: 'muted', textContent: 'Enter whole shares, your cost and a selling price.'})); return; }
  const r = C.sellResult(q, p, c, $('sell-long').value === 'long' ? FEES.CGT_LONG : FEES.CGT_SHORT, FEES);
  box.replaceChildren(...[['Sale value', npr(r.value)], ['Broker, SEBON and DP fees', npr(r.fees)], ['Capital gains tax', npr(r.tax)], ['You receive', npr(r.net)], ['Your profit', npr(r.profit) + ' (' + pct(r.profit / (q * c) * 100) + ')', r.profit], ['Break-even selling price', npr(C.breakEven(q, c, FEES))]].map(line));
}
function planAverage() {
  const [q, c, a, p] = ['avg-qty', 'avg-cost', 'avg-add', 'avg-price'].map(id => +$(id).value), box = $('avg-result');
  if (!(q > 0 && c > 0 && a > 0 && p > 0) || a * p > 1e12) { box.replaceChildren(h('p', {className: 'muted', textContent: 'Fill in all four boxes.'})); return; }
  const r = C.averageDown(q, c, a, p, FEES); box.replaceChildren(...[['New purchase with fees', npr(r.spend)], ['Shares after buying', r.qty.toLocaleString('en-IN')], ['New average cost', npr(r.cost)], ['Change in average', signed(r.cost - c)]].map(line));
}
$('sell-pick').onchange = pickSell; $('sell-form').oninput = e => { if (e.target.id !== 'sell-pick') planSell(); }; $('avg-form').oninput = planAverage;
$('sell-form').onsubmit = $('avg-form').onsubmit = e => e.preventDefault();

// ---------- Pages ----------
const PAGES = {overview: 'Overview', holdings: 'Holdings', 'market-workspace': 'Market', technical: 'Charts', income: 'Dividends', tools: 'Tools and calculators', import: 'Import / Export', 'cloud-workspace': 'Cloud portfolios'}, WITH_SOURCE = ['overview', 'holdings', 'income', 'tools', 'import'];
function goChart(symbol) { location.hash = 'technical'; openChart(symbol); }
function route() {
  let page = location.hash.slice(1); if (!Object.hasOwn(PAGES, page)) page = 'overview';
  document.querySelectorAll('[data-page]').forEach(n => { n.hidden = n.dataset.page !== page; }); $('page-title').textContent = PAGES[page]; $('source').classList.toggle('off', !WITH_SOURCE.includes(page));
  document.querySelectorAll('[data-nav]').forEach(a => { const on = a.dataset.nav === page || (a.closest('.mobile') && a.dataset.nav === 'tools' && ['import', 'cloud-workspace'].includes(page)); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.title = PAGES[page] + ' | PrazInvest';
  if (page === 'market-workspace') { loadFacts(); renderSectors(goChart); } if (page === 'income') loadIncome();
  if (page === 'technical' && !$('chart-symbol').value) openChart([...holdings()].sort((a, b) => b.qty * b.price - a.qty * a.price)[0]?.symbol || 'NABIL');
  scrollTo(0, 0);
}
$('search').oninput = () => renderHoldings();
$('ranges').onclick = e => { const m = +e.target.dataset.months; if (m) { months = m; renderHistory(); } };
document.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { const k = b.dataset.sort; order = {key: k, dir: order.key === k ? -order.dir : k === 'symbol' ? 1 : -1}; renderHoldings(); });
document.querySelectorAll('[data-market-sort]').forEach(b => b.onclick = () => { const k = b.dataset.marketSort; sortBy = {key: k, dir: sortBy.key === k ? -sortBy.dir : ['symbol', 'pe', 'pbv'].includes(k) ? 1 : -1}; renderMarket(); });
for (const id of ['market-search', 'market-pe']) $(id).oninput = () => { shown = 50; renderMarket(); };
$('market-preset').addEventListener('change', e => { if (e.target.value === 'active') sortBy = {key: 'volume', dir: -1}; });
for (const id of ['market-sector', 'market-preset']) $(id).onchange = () => { shown = 50; renderMarket(); };
$('market-more').onclick = () => { shown += 100; renderMarket(); }; $('quotes-refresh').onclick = refreshQuotes; $('events-mine').onchange = renderIncome;

// ---------- Account portfolios ----------
useAccount(({list, chosen}) => {
  account = chosen; $('source').hidden = !list.length;
  $('source-pick').replaceChildren(...list.map(p => h('option', {value: p.id, textContent: p.name})), h('option', {value: 'device', textContent: 'List on this device'})); $('source-pick').value = chosen ? chosen.id : 'device';
  if (chosen?.loading) renderPortfolio(); else refreshAll();
});
$('source-pick').onchange = e => choose(e.target.value);

useMarket(() => ({quotes})); useQuotes(symbol => quotes.get(symbol)); useTotal(Total.useAccount);
load(); addEventListener('hashchange', route);
// Another tab changed the list, so show the same one here.
addEventListener('storage', e => { if (e.key === H.KEY || e.key === null) { undo = null; load(); refreshAll(); } });
 renderAlerts(); renderMarket(); refreshAll(); route(); planSell(); planAverage();
feed.sectors().then(m => { sectorMap = m; renderPortfolio(); buildMarket(); renderMarket(); }).catch(() => {});
refreshQuotes(); setInterval(() => { if (!document.hidden) refreshQuotes(); }, 6e4);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshQuotes(); });
