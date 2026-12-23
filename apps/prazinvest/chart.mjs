// Stock and index charts: candles for NEPSE indices, daily closes for stocks, or full candles from the visitor's own CSV.
import {validate, indicators} from './technical.mjs';
import {parseCsv, validSymbol} from './core.mjs';
import {months, market} from './feed.mjs';
import {INDICES, MAIN_INDICES} from './market.mjs';
import {plot, clearPlot, formatDay} from './plot.mjs';
const $ = id => document.getElementById(id), n2 = x => x.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
let rows = [], stats = null, title = '', closesOnly = true, loaded = '', job = 0, quote = () => null;
export const useQuotes = f => { quote = f; };
const BOXES = ['price-plot', 'volume-plot', 'rsi-plot', 'macd-plot'];

function reset(message) { rows = []; stats = null; loaded = ''; BOXES.forEach(id => clearPlot($(id))); $('chart-panels').hidden = true; $('history-status').textContent = message; }
function signals() {
  const i = rows.length - 1, c = rows[i].close, out = [], add = (name, value, score, text) => out.push({name, value, score, text});
  for (const [name, key] of [['SMA 20', 'ma20'], ['SMA 50', 'ma50'], ['SMA 200', 'ma200']]) { const m = stats[key][i]; if (m != null) add(name, n2(m), Math.sign(c - m), c > m ? 'Price is above: rising trend' : c < m ? 'Price is below: falling trend' : 'Price is at the average'); }
  for (let k = i; k > 0 && stats.ma50[k - 1] != null; k--) {
    const now = stats.ma20[k] - stats.ma50[k], was = stats.ma20[k - 1] - stats.ma50[k - 1];
    if (now > 0 !== was > 0) { add('SMA 20 / 50 cross', formatDay(rows[k].date), now > 0 ? 1 : -1, now > 0 ? 'Golden cross: the short average moved above' : 'Death cross: the short average moved below'); break; }
  }
  const r = stats.rsi[i]; if (r != null) add('RSI 14', r.toFixed(1), r > 70 ? -1 : r < 30 ? 1 : 0, r > 70 ? 'Overbought: may pull back' : r < 30 ? 'Oversold: may bounce' : 'Neutral');
  const m = stats.macd[i], s = stats.signal[i]; if (m != null && s != null) add('MACD', n2(m) + ' / ' + n2(s), Math.sign(m - s), m > s ? 'Above signal: momentum improving' : 'Below signal: momentum fading');
  const b = stats.bands[i]; if (b) add('Bollinger bands', n2(b[0]) + ' – ' + n2(b[1]), c > b[1] ? -1 : c < b[0] ? 1 : 0, c > b[1] ? 'Above the upper band: stretched' : c < b[0] ? 'Below the lower band: stretched' : 'Inside the bands');
  return out;
}
function render() {
  if (!rows.length) return;
  $('chart-panels').hidden = false;
  const from = new Date(rows.at(-1).date + 'T00:00:00Z'); from.setUTCMonth(from.getUTCMonth() - Number($('history-range').value));
  const start = Math.max(0, Math.min(rows.length - 2, rows.findIndex(x => x.date >= from.toISOString().slice(0, 10)))), r = rows.slice(start), cut = v => v.slice(start), dates = r.map(x => x.date), last = rows.at(-1), i0 = start;
  const lines = [], ma = $('history-ma').checked, long = $('history-long').checked, bb = $('history-bb').checked;
  if (closesOnly) lines.push({name: 'Close', color: 'var(--s1)', values: r.map(x => x.close), area: true});
  if (ma) lines.push({name: 'SMA 20', color: 'var(--s2)', values: cut(stats.ma20), thin: true}, {name: 'SMA 50', color: 'var(--s3)', values: cut(stats.ma50), thin: true});
  if (long) lines.push({name: 'SMA 200', color: 'var(--accent)', values: cut(stats.ma200), thin: true});
  if (bb) lines.push({name: 'Bands', color: 'var(--muted)', values: cut(stats.bands).map(b => b && b[1]), thin: true, dash: true}, {name: 'Bands', color: 'var(--muted)', values: cut(stats.bands).map(b => b && b[0]), thin: true, dash: true});
  const f = v => v == null ? '–' : n2(v);
  plot($('price-plot'), {label: title + ' price', height: 280, dates, lines, candles: closesOnly ? null : r, format: v => v.toLocaleString('en-IN', {maximumFractionDigits: 1}), tip: i => [
    ...(closesOnly ? [['Close', f(r[i].close), 'var(--s1)']] : [['Open', f(r[i].open)], ['High', f(r[i].high)], ['Low', f(r[i].low)], ['Close', f(r[i].close)]]),
    ...(ma ? [['SMA 20', f(stats.ma20[i0 + i]), 'var(--s2)'], ['SMA 50', f(stats.ma50[i0 + i]), 'var(--s3)']] : []), ...(long ? [['SMA 200', f(stats.ma200[i0 + i]), 'var(--accent)']] : []), ['Volume', r[i].volume.toLocaleString('en-IN')]]});
  $('price-legend').replaceChildren(...[...(closesOnly ? [['Close', 'var(--s1)']] : []), ...(ma ? [['SMA 20', 'var(--s2)'], ['SMA 50', 'var(--s3)']] : []), ...(long ? [['SMA 200', 'var(--accent)']] : []), ...(bb ? [['Bollinger bands', 'var(--muted)']] : [])].map(([t, c]) => { const s = document.createElement('span'), k = document.createElement('i'); k.style.background = c; s.append(k, t); return s; }));
  const compact = v => v.toLocaleString('en-IN', {notation: 'compact', maximumFractionDigits: 1});
  plot($('volume-plot'), {label: title + ' volume', height: 90, dates, hideDates: true, columns: {values: r.map(x => x.volume), colors: r.map((x, i) => x.close >= (rows[i0 + i - 1]?.close ?? x.open) ? 'var(--up)' : 'var(--down)')}, format: compact, tip: i => [['Volume', r[i].volume.toLocaleString('en-IN')]]});
  plot($('rsi-plot'), {label: title + ' RSI', height: 100, dates, hideDates: true, range: [0, 100], guides: [30, 70], lines: [{name: 'RSI', color: 'var(--s1)', values: cut(stats.rsi)}], tip: i => [['RSI 14', f(stats.rsi[i0 + i]), 'var(--s1)']]});
  plot($('macd-plot'), {label: title + ' MACD', height: 110, dates, hideDates: true, zero: true, lines: [{name: 'MACD', color: 'var(--s1)', values: cut(stats.macd)}, {name: 'Signal', color: 'var(--s2)', values: cut(stats.signal)}], format: v => String(+v.toFixed(2)), tip: i => [['MACD', f(stats.macd[i0 + i]), 'var(--s1)'], ['Signal', f(stats.signal[i0 + i]), 'var(--s2)']]});
  const back = new Date(last.date + 'T00:00:00Z'); back.setUTCFullYear(back.getUTCFullYear() - 1);
  const year = rows.filter(x => x.date > back.toISOString().slice(0, 10)), full = rows[0].date <= back.toISOString().slice(0, 10), span = full ? '52-week ' : 'Period ', hi = Math.max(...year.map(x => x.high)), lo = Math.min(...year.map(x => x.low)), near = rows.slice(-20), wide = rows.slice(-60), before = rows.slice(-21, -1), usual = before.reduce((n, x) => n + x.volume, 0) / (before.length || 1), index = Object.hasOwn(INDICES, title) && loaded, change = (last.close / r[0].close - 1) * 100;
  $('chart-title').textContent = index ? INDICES[title] : title; $('history-dates').textContent = (index ? '' : 'NPR ') + n2(last.close) + ' on ' + formatDay(last.date) + ' · ' + (change >= 0 ? '+' : '') + change.toFixed(2) + '% over ' + r.length + ' sessions';
  const range = v => n2(Math.min(...v.map(x => x.low))) + ' – ' + n2(Math.max(...v.map(x => x.high)));
  $('history-stats').replaceChildren(...[[span + 'range', n2(lo) + ' – ' + n2(hi)], ['Below ' + span.toLowerCase() + 'high', ((1 - last.close / hi) * 100).toFixed(1) + '%'], ['Support and resistance, 20 sessions', range(near)], ['Support and resistance, 60 sessions', range(wide)], ['Volume against 20-session average', usual && last.volume ? Math.round(last.volume / usual * 100) + '%' : '–']].map(([k, v]) => { const d = document.createElement('div'), s = document.createElement('strong'); d.className = 'tile'; s.textContent = v; d.append(k, s); return d; }));
  const list = signals(), score = list.reduce((s, x) => s + x.score, 0), body = $('signal-rows'); body.replaceChildren();
  for (const s of list) { const tr = body.insertRow(); for (const v of [s.name, s.value, (s.score > 0 ? '▲ ' : s.score < 0 ? '▼ ' : '● ') + s.text]) tr.insertCell().textContent = v; tr.cells[2].className = s.score > 0 ? 'green' : s.score < 0 ? 'red' : ''; }
  $('signal-summary').textContent = list.length ? 'Overall: ' + (score >= 2 ? 'mostly positive' : score <= -2 ? 'mostly negative' : 'mixed') + ' (' + list.filter(s => s.score > 0).length + ' positive, ' + list.filter(s => s.score < 0).length + ' negative, ' + list.filter(s => !s.score).length + ' neutral)' : 'Not enough history for indicators yet.';
  $('history-rows').replaceChildren(...rows.slice(-30).reverse().map(x => { const was = rows[rows.indexOf(x) - 1], move = was ? (x.close / was.close - 1) * 100 : null, tr = document.createElement('tr'), single = closesOnly; for (const v of [formatDay(x.date), single ? '–' : n2(x.open), single ? '–' : n2(x.high), single ? '–' : n2(x.low), n2(x.close), move == null ? '–' : (move > 0 ? '+' : '') + move.toFixed(2) + '%', x.volume.toLocaleString('en-IN')]) tr.insertCell().textContent = v; tr.cells[5].className = move > 0 ? 'green' : move < 0 ? 'red' : ''; return tr; }));
  $('chart-links').replaceChildren(...(!loaded ? [] : index ? [['Live on NEPSE', 'https://www.nepalstock.com/'], ['Live on ShareSansar', 'https://www.sharesansar.com/live-trading']] : [[title + ' on ShareSansar', 'https://www.sharesansar.com/company/' + encodeURIComponent(title.toLowerCase())], [title + ' on Merolagani', 'https://merolagani.com/CompanyDetail.aspx?symbol=' + encodeURIComponent(title)]]).map(([t, url]) => { const a = document.createElement('a'); a.textContent = t; a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; }));
  const jump = index ? -1 : r.findIndex((x, i) => i && x.close < r[i - 1].close * .84);
  $('chart-note').textContent = (closesOnly ? 'Drawn from daily closing prices, so there are no candles. ' : index ? 'Drawn from daily index candles. ' : 'Drawn from your file. ') + (jump > 0 ? 'The large fall on ' + formatDay(r[jump].date) + ' is probably a bonus or rights adjustment, which also distorts the indicators. ' : index ? '' : 'Prices are not adjusted for bonus or rights shares. ') + 'An automatic reading of indicators, not investment advice.';
}
// Today's bar from the live feed, so a chart does not stop at the day before.
async function latest(symbol) {
  if (Object.hasOwn(MAIN_INDICES, symbol)) {
    const i = (await market()).indices.find(x => x.index === MAIN_INDICES[symbol]), close = i && (i.currentValue || i.close);
    return close > 0 && i.generatedTime ? {date: i.generatedTime.slice(0, 10), open: i.previousClose || close, high: Math.max(i.high || close, close), low: Math.min(i.low || close, close), close} : null;
  }
  const q = quote(symbol); return q?.stamp ? {date: q.stamp.slice(0, 10), open: q.price, high: q.price, low: q.price, close: q.price, volume: q.volume, turnover: q.turnover} : null;
}
export async function openChart(symbol) {
  symbol = String(symbol || '').trim().toUpperCase(); if (!symbol) return;
  $('chart-symbol').value = symbol;
  if (!validSymbol(symbol)) { reset('Enter a stock such as NABIL, or NEPSE for the index.'); return; }
  const want = symbol + '|' + $('history-range').value; if (loaded === want) return;
  const g = ++job; $('history-status').textContent = 'Loading ' + symbol + '…';
  try {
    const index = Object.hasOwn(INDICES, symbol), files = await months(index ? 'indices' : 'ltp', Number($('history-range').value) + 12); if (g !== job) return;
    const out = files.flatMap(f => (f.series[symbol] || []).filter(r => r[1] > 0).map(r => index
      ? {date: f.dates[r[0]], open: r[2] || r[1], high: r[3] || r[1], low: r[4] || r[1], close: r[1], volume: r[6] || 0, turnover: r[5] || 0}
      : {date: f.dates[r[0]], open: r[1], high: r[1], low: r[1], close: r[1], volume: r[2] || 0, turnover: r[3] || 0}));
    const today = await latest(symbol).catch(() => null); if (g !== job) return;
    if (today && out.length) { if (today.date === out.at(-1).date) out[out.length - 1] = {...out.at(-1), ...today}; else if (today.date > out.at(-1).date) out.push({volume: 0, turnover: 0, ...today}); }
    if (out.length < 2) { reset('No price history found for ' + symbol + '.'); return; }
    rows = out; stats = indicators(rows); title = symbol; closesOnly = !index; loaded = want; $('history-status').textContent = ''; render();
  } catch { if (g === job) reset('Price history could not be loaded. Try again in a minute.'); }
}
$('chart-form').onsubmit = e => { e.preventDefault(); $('history-file').value = ''; openChart($('chart-symbol').value); };
$('history-range').onchange = () => loaded ? openChart($('chart-symbol').value) : render();
$('history-ma').onchange = $('history-long').onchange = $('history-bb').onchange = render;
$('history-csv').onclick = () => {
  const url = URL.createObjectURL(new Blob([['date,open,high,low,close,volume,turnover', ...rows.map(x => [x.date, x.open, x.high, x.low, x.close, x.volume, x.turnover || 0].join(','))].join('\n')], {type: 'text/csv'})), a = document.createElement('a');
  a.href = url; a.download = title + '-history.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('history-file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return; job++;
  try {
    if (f.size > 5e6) throw Error('The file is larger than 5 MB.');
    const [head = [], ...lines] = parseCsv(await f.text()), keys = ['date', 'open', 'high', 'low', 'close', 'volume'], h = head.map(x => x.toLowerCase()), idx = keys.map(k => h.indexOf(k));
    if (idx.some(i => i < 0)) throw Error('The first row must be: date, open, high, low, close, volume.');
    const next = validate(lines.map(l => Object.fromEntries(keys.map((k, i) => [k, l[idx[i]]])))); if (next.length < 2) throw Error('The file needs at least two days.');
    rows = next; stats = indicators(rows); title = f.name.replace(/\.csv$/i, ''); closesOnly = false; loaded = ''; $('history-status').textContent = 'Showing your file. It stays in this browser.'; render();
  } catch (err) { reset(err.message); }
};
