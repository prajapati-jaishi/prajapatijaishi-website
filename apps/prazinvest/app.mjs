// PrazInvest dashboard: pages, holdings, screener, alerts, dividends and planning tools.
import * as C from './core.mjs';
import * as feed from './feed.mjs';
import {plot, clearPlot, formatDay} from './plot.mjs';
import {openChart} from './chart.mjs';
import {useMarket} from './cloud.mjs';
const $ = id => document.getElementById(id), FEES = window.NEPSE;
const KEY = {mero: 'prazinvest-imported-v1', device: 'sharehub-portfolio-v1', watch: 'prazinvest-watch-v1', alerts: 'prazinvest-alerts-v1', theme: 'prazinvest-theme'};
const n2 = n => n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2}), npr = n => 'NPR ' + n2(n), signed = n => (n > 0 ? '+' : '') + n2(n), pct = n => (n > 0 ? '+' : '') + n.toFixed(2) + '%';
const tone = n => n > 0 ? 'green' : n < 0 ? 'red' : '';
const h = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids.filter(x => x != null)); return n; };
const store = {get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, drop(k) { try { localStorage.removeItem(k); } catch {} }};
const SAMPLE = [['NABIL', 100, 495], ['CHCL', 150, 380], ['SHIVM', 60, 510], ['NICA', 200, 320]].map(([symbol, qty, cost]) => ({symbol, qty, cost, price: cost}));

let mero = [], meroSaved = false, device = [], quotes = new Map(), marketDay = '', sectorMap = new Map(), facts = null, payouts = null, events = null;
let watch = new Set(C.readList(store.get(KEY.watch), C.validSymbol)), alerts = C.readList(store.get(KEY.alerts), C.validAlert), months = 3, order = {key: 'value', dir: -1}, sortBy = {key: 'turnover', dir: -1}, shown = 50, historyJob = 0;
const source = () => $('portfolio').value, holdings = () => source() === 'mero' ? mero : source() === 'device' ? device : SAMPLE;
const summary = () => C.summarize(holdings(), {quotes, sectors: sectorMap, fees: FEES, taxRate: FEES.CGT_SHORT});

// ---------- Portfolios ----------
function loadDevice() { try { device = C.readDevicePortfolio(store.get(KEY.device)); } catch { device = []; } }
function fillPortfolios(pick) {
  const s = $('portfolio'), keep = pick || s.value, list = [...(mero.length ? [['mero', 'My Mero Share holdings']] : []), ...(device.length ? [['device', 'My Nepal Portfolio']] : []), ['sample', 'Sample portfolio']];
  s.replaceChildren(...list.map(([value, textContent]) => h('option', {value, textContent}))); s.value = list.some(x => x[0] === keep) ? keep : list[0][0];
}
function saveMero() { return store.set(KEY.mero, C.writeSaved(mero, new Date().toISOString())); }
function touched() { if (meroSaved) saveMero(); renderPortfolio(); }

function renderPortfolio() {
  const s = summary(), sample = source() === 'sample';
  $('source-label').textContent = sample ? 'SAMPLE PORTFOLIO VALUE' : 'PORTFOLIO VALUE'; $('sample-note').hidden = !sample;
  $('value').textContent = npr(s.value);
  $('gain').replaceChildren(...(s.today == null ? ['Waiting for market prices…'] : [h('span', {className: tone(s.today), textContent: (s.today > 0 ? '▲ ' : s.today < 0 ? '▼ ' : '') + signed(s.today) + ' (' + pct(s.todayPct) + ')'}), ' on ' + formatDay(marketDay) + (s.quoted < s.rows.length ? ' · ' + (s.rows.length - s.quoted) + ' without a market price' : '')]));
  const part = s.costed && s.costed < s.rows.length ? 'for ' + s.costed + ' of ' + s.rows.length + ' stocks' : '', none = 'Add purchase costs in Holdings';
  $('metrics').replaceChildren(...[['Invested', s.costed ? npr(s.basis) : '–', s.costed ? part : none], ['Unrealized profit', s.gain == null ? '–' : npr(s.gain), s.gain == null ? none : pct(s.gainPct) + (part ? ' ' + part : ''), s.gain], ['Profit if sold now', s.netProfit == null ? '–' : npr(s.netProfit), s.netProfit == null ? none : 'After selling fees and 5% tax', s.netProfit], ['Holdings', String(s.rows.length), new Set(s.rows.map(r => r.sector)).size + ' sectors']].map(([k, v, note, t]) => h('div', {className: 'tile'}, k, h('strong', {textContent: v, className: tone(t || 0)}), h('small', {textContent: note}))));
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

function renderHoldings(s = summary()) {
  const find = $('search').value.trim().toUpperCase(), {key, dir} = order, editable = source() === 'mero';
  $('holdings-hint').textContent = source() === 'sample' ? 'Sample positions. Import your Mero Share file to see your own.' : editable ? 'Type your average purchase cost (WACC) for each stock to see its profit.' : 'Costs come from your Nepal Portfolio, including bonus and rights shares.';
  $('holdings-manage').hidden = source() !== 'device';
  const list = s.rows.filter(r => r.symbol.includes(find)).sort((a, b) => { const x = a[key], y = b[key]; if (x == null || y == null) return (x == null) - (y == null); return dir * (typeof x === 'string' ? x.localeCompare(y) : x - y); });
  $('rows').replaceChildren(...list.map(r => {
    const cost = editable ? h('input', {type: 'number', min: '0.01', step: 'any', inputMode: 'decimal', value: r.cost ?? '', placeholder: 'Add', className: 'cost', ariaLabel: 'Purchase cost per share for ' + r.symbol, onchange: e => { const v = Number(e.target.value), item = mero.find(x => x.symbol === r.symbol); if (e.target.value !== '' && !(v > 0 && v <= 1e9)) { e.target.value = item.cost ?? ''; return; } item.cost = e.target.value === '' ? null : v; $('holdings-status').textContent = meroSaved ? 'Saved on this device.' : 'Cost added. Tap "Save on this device" to keep it.'; touched(); }}) : r.cost == null ? '–' : n2(r.cost);
    return h('tr', {}, h('td', {}, h('button', {type: 'button', className: 'link', textContent: r.symbol, onclick: () => goChart(r.symbol), ariaLabel: 'Open ' + r.symbol + ' chart'}), h('small', {textContent: r.sector})), h('td', {textContent: r.qty.toLocaleString('en-IN')}), h('td', {}, cost), h('td', {textContent: n2(r.price)}), h('td', {className: tone(r.today || 0), textContent: r.today == null ? '–' : pct(r.pct)}), h('td', {textContent: n2(r.value)}), h('td', {className: tone(r.gain || 0)}, r.gain == null ? '–' : signed(r.gain), r.gainPct == null ? null : h('small', {textContent: pct(r.gainPct)})), h('td', {textContent: r.weight.toFixed(1) + '%'}), h('td', {}, h('button', {type: 'button', textContent: 'Plan sale', onclick: () => { location.hash = 'tools'; $('sell-pick').value = r.symbol; pickSell(); }})));
  }));
  if (!list.length) $('rows').append(h('tr', {}, h('td', {colSpan: 9, textContent: 'No matching holdings.'})));
}

async function renderHistory() {
  const g = ++historyJob, list = holdings(), box = $('value-plot'), n = months;
  $('ranges').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.months === months)));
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
function refreshAll() { renderPortfolio(); renderHistory(); }

// ---------- Import and export ----------
function say(text) { $('mero-status').textContent = text; }
$('mero-file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    if (f.size > 2e6) throw Error('The file is larger than 2 MB.');
    const next = C.parseMeroShare(await f.text()), old = new Map(mero.map(x => [x.symbol, x.cost])); let kept = 0;
    for (const x of next) if (old.get(x.symbol) != null) { x.cost = old.get(x.symbol); kept++; }
    mero = next; fillPortfolios('mero'); if (meroSaved) saveMero(); refreshAll();
    say(next.length + ' holdings imported' + (kept ? ', and ' + kept + ' purchase costs kept' : '') + '. ' + (meroSaved ? 'Your saved copy is updated.' : 'Tap "Save on this device" to keep them after you close the page.'));
  } catch (err) { say(err.message); } finally { e.target.value = ''; }
};
$('cost-file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    if (!mero.length) throw Error('Import your holdings first, then the costs.');
    if (f.size > 2e6) throw Error('The file is larger than 2 MB.');
    const costs = C.parseCosts(await f.text()); let n = 0; for (const x of mero) if (costs.has(x.symbol)) { x.cost = costs.get(x.symbol); n++; }
    if (!n) throw Error('None of the stocks in this file match your holdings.');
    fillPortfolios('mero'); touched(); say('Purchase cost added for ' + n + ' of ' + mero.length + ' holdings.');
  } catch (err) { say(err.message); } finally { e.target.value = ''; }
};
$('save-local').onclick = $('save-holdings').onclick = () => { if (!mero.length) { say('Import holdings first.'); return; } meroSaved = saveMero(); const t = meroSaved ? 'Holdings saved on this device.' : 'This browser did not allow saving. Export a CSV instead.'; say(t); $('holdings-status').textContent = t; };
$('forget-local').onclick = () => { store.drop(KEY.mero); meroSaved = false; say('Saved copy removed. The holdings stay open until you close this page.'); };
$('export-local').onclick = () => {
  const list = summary().rows; if (source() === 'sample') { say('Import your holdings first.'); return; }
  const csv = ['Scrip,Current Balance,Last Transaction Price (LTP),WACC Rate', ...list.map(r => [r.symbol, r.qty, r.price, r.cost == null ? '' : +r.cost.toFixed(4)].join(','))].join('\n'), url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
  h('a', {href: url, download: 'prazinvest-holdings.csv'}).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('copy-device').onclick = () => {
  loadDevice(); const have = new Set(device.map(x => x.symbol)), add = mero.filter(x => x.cost != null && !have.has(x.symbol) && Number.isInteger(x.qty)), left = mero.length - add.length;
  if (!add.length) { say(mero.length ? 'Nothing to copy. Stocks need a purchase cost and must not already be in your Nepal Portfolio.' : 'Import holdings first.'); return; }
  if (!confirm('Copy ' + add.length + ' holdings to your Nepal Portfolio on this device?')) return;
  let list; try { list = JSON.parse(store.get(KEY.device) || '[]'); if (!Array.isArray(list)) throw 0; } catch { say('Your Nepal Portfolio could not be read, so nothing was copied.'); return; }
  list.push(...add.map(x => ({symbol: x.symbol, qty: x.qty, buy: x.cost, price: quotes.get(x.symbol)?.price ?? x.price})));
  if (!store.set(KEY.device, JSON.stringify(list))) { say('This browser did not allow saving, so nothing was copied.'); return; }
  loadDevice(); fillPortfolios(); say(add.length + ' holdings copied.' + (left ? ' ' + left + ' left out because they have no cost or are already there.' : ''));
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
  const num = (v, d = 1) => v == null ? '–' : v.toFixed(d);
  $('market-rows').replaceChildren(...list.slice(0, shown).map(r => h('tr', {}, h('td', {}, h('button', {type: 'button', className: 'star', textContent: watch.has(r.symbol) ? '★' : '☆', ariaLabel: (watch.has(r.symbol) ? 'Remove ' : 'Add ') + r.symbol + (watch.has(r.symbol) ? ' from' : ' to') + ' watchlist', onclick: () => { watch.has(r.symbol) ? watch.delete(r.symbol) : watch.add(r.symbol); $('watch-status').textContent = store.set(KEY.watch, JSON.stringify([...watch])) ? '' : 'This browser did not allow saving your watchlist.'; renderMarket(); }}), h('button', {type: 'button', className: 'link', textContent: r.symbol, title: r.name, ariaLabel: 'Open ' + r.symbol + ' chart', onclick: () => goChart(r.symbol)}), h('small', {textContent: r.sector})),
    h('td', {textContent: n2(r.price)}), h('td', {className: r.fresh ? tone(r.pct) : '', textContent: r.fresh ? pct(r.pct) : 'No trade'}), h('td', {textContent: r.fresh ? big(r.turnover) : '–'}), h('td', {textContent: num(r.pe), title: r.period || ''}), h('td', {textContent: num(r.eps)}), h('td', {textContent: num(r.pbv, 2)}), h('td', {textContent: r.yield == null ? '–' : r.yield.toFixed(1) + '%'}), h('td', {textContent: r.bonus ? r.bonus + '%' : '–'}), h('td', {textContent: big(r.cap)}), h('td', {}, h('button', {type: 'button', textContent: 'Alert', ariaLabel: 'Set a price alert for ' + r.symbol, onclick: () => { $('alert-symbol').value = r.symbol; $('alert-price').value = ''; $('alerts').scrollIntoView({block: 'start'}); $('alert-price').focus(); }})))));
  if (!list.length) $('market-rows').append(h('tr', {}, h('td', {colSpan: 11, textContent: $('market-preset').value === 'watch' && !watch.size ? 'Your watchlist is empty. Tap ☆ beside a stock to add it.' : 'No stocks match these filters.'})));
  $('market-count').textContent = list.length + ' stocks'; $('market-more').hidden = list.length <= shown;
  document.querySelectorAll('[data-market-sort]').forEach(b => b.closest('th').setAttribute('aria-sort', b.dataset.marketSort === sortBy.key ? (sortBy.dir > 0 ? 'ascending' : 'descending') : 'none'));
}
async function loadFacts() {
  if (facts) return;
  $('facts-status').textContent = 'Loading company results and dividends…';
  try { [facts, payouts] = await Promise.all([feed.reports(), feed.dividends()]); $('facts-status').textContent = ''; buildMarket(); renderMarket(); } catch { $('facts-status').textContent = 'Company results could not be loaded, so P/E and dividend columns are empty.'; }
}
async function refreshQuotes() {
  const b = $('quotes-refresh'); b.disabled = true;
  try {
    const r = await feed.quotes(); quotes = r.quotes; marketDay = r.day;
    const open = await feed.isOpen().catch(() => null), latest = [...quotes.values()].reduce((a, q) => q.stamp > a ? q.stamp : a, '');
    $('quote-status').textContent = (open ? 'Market open' : open === false ? 'Market closed' : 'Market prices') + ' · ' + formatDay(marketDay) + (latest.length > 15 ? ', ' + latest.slice(11, 16) + ' Nepal time' : '') + ' · prices may be delayed';
    $('header-status').textContent = $('quote-status').textContent;
    const symbols = [...quotes.keys()].sort(); $('stock-list').replaceChildren(...symbols.map(value => h('option', {value, label: quotes.get(value).name})));
    const hits = C.checkAlerts(alerts, quotes, new Date().toISOString());
    if (hits.length) { store.set(KEY.alerts, JSON.stringify(alerts)); for (const a of hits) notify(a); }
    // Do not rebuild a table while someone is typing a cost into it.
    if (!document.activeElement?.classList.contains('cost')) renderPortfolio();
    renderAlerts(); buildMarket(); renderMarket();
  } catch { const t = quotes.size ? 'Prices could not be refreshed. Showing the last ones loaded.' : 'Market prices are unavailable. Try again in a minute.'; $('quote-status').textContent = $('header-status').textContent = t; } finally { b.disabled = false; }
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
const PAGES = {overview: 'Portfolio overview', holdings: 'My holdings', 'market-workspace': 'Market screener', technical: 'Stock charts', income: 'Dividends', tools: 'Tools and more', import: 'Import and export', 'cloud-workspace': 'Cloud portfolios'};
function goChart(symbol) { location.hash = 'technical'; openChart(symbol); }
function route() {
  let page = location.hash.slice(1); if (!Object.hasOwn(PAGES, page)) page = 'overview';
  document.querySelectorAll('[data-page]').forEach(n => { n.hidden = n.dataset.page !== page; }); $('page-title').textContent = PAGES[page];
  document.querySelectorAll('aside a[href^="#"],.mobile a').forEach(a => { const on = a.getAttribute('href') === '#' + page || (a.closest('.mobile') && a.hash === '#tools' && ['import', 'cloud-workspace'].includes(page)); a.classList.toggle('active', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (page === 'market-workspace') loadFacts(); if (page === 'income') loadIncome();
  if (page === 'technical' && !$('chart-symbol').value) openChart([...holdings()].sort((a, b) => b.qty * b.price - a.qty * a.price)[0]?.symbol || 'NABIL');
  scrollTo(0, 0);
}
function theme(light) { document.body.classList.toggle('light', light); $('theme').textContent = light ? '☾ Dark' : '☀ Light'; }
$('theme').onclick = () => { const light = !document.body.classList.contains('light'); theme(light); store.set(KEY.theme, light ? 'light' : 'dark'); };
$('portfolio').onchange = refreshAll; $('search').oninput = () => renderHoldings();
$('ranges').onclick = e => { const m = +e.target.dataset.months; if (m) { months = m; renderHistory(); } };
document.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { const k = b.dataset.sort; order = {key: k, dir: order.key === k ? -order.dir : k === 'symbol' ? 1 : -1}; renderHoldings(); });
document.querySelectorAll('[data-market-sort]').forEach(b => b.onclick = () => { const k = b.dataset.marketSort; sortBy = {key: k, dir: sortBy.key === k ? -sortBy.dir : ['symbol', 'pe', 'pbv'].includes(k) ? 1 : -1}; renderMarket(); });
for (const id of ['market-search', 'market-pe']) $(id).oninput = () => { shown = 50; renderMarket(); };
for (const id of ['market-sector', 'market-preset']) $(id).onchange = () => { shown = 50; renderMarket(); };
$('market-more').onclick = () => { shown += 100; renderMarket(); }; $('quotes-refresh').onclick = refreshQuotes; $('events-mine').onchange = renderIncome;

theme(store.get(KEY.theme) === 'light');
useMarket(() => ({quotes}));
try { const saved = C.readSaved(store.get(KEY.mero)); if (saved) { mero = saved.holdings; meroSaved = true; say('Your saved holdings are open.'); } } catch { say('Saved holdings could not be opened. Import your CSV again.'); }
loadDevice(); fillPortfolios(); addEventListener('hashchange', route); renderAlerts(); renderMarket(); refreshAll(); route(); planSell(); planAverage();
feed.sectors().then(m => { sectorMap = m; renderPortfolio(); buildMarket(); renderMarket(); }).catch(() => {});
refreshQuotes(); setInterval(() => { if (!document.hidden) refreshQuotes(); }, 6e4);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadDevice(); if (!document.activeElement?.classList.contains('cost')) fillPortfolios(); refreshQuotes(); } });
