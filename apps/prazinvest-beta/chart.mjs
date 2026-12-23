// Technical analysis: daily closes from the market feed, or full candles from the visitor's own CSV.
import {validate, indicators} from './technical.mjs';
import {parseCsv, validSymbol} from './core.mjs';
import {months} from './feed.mjs';
import {plot, clearPlot, formatDay} from './plot.mjs';
const $ = id => document.getElementById(id), n2 = x => x.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
let rows = [], stats = null, title = '', closesOnly = true, loaded = '', job = 0;
const BOXES = ['price-plot', 'volume-plot', 'rsi-plot', 'macd-plot'];

function reset(message) { rows = []; stats = null; loaded = ''; BOXES.forEach(id => clearPlot($(id))); $('chart-panels').hidden = true; $('history-status').textContent = message; }
function signals() {
  const i = rows.length - 1, c = rows[i].close, out = [], add = (name, value, score, text) => out.push({name, value, score, text});
  for (const [name, key] of [['SMA 20', 'ma20'], ['SMA 50', 'ma50']]) { const m = stats[key][i]; if (m != null) add(name, n2(m), Math.sign(c - m), c > m ? 'Price is above: rising trend' : c < m ? 'Price is below: falling trend' : 'Price is at the average'); }
  const r = stats.rsi[i]; if (r != null) add('RSI 14', r.toFixed(1), r > 70 ? -1 : r < 30 ? 1 : 0, r > 70 ? 'Overbought: may pull back' : r < 30 ? 'Oversold: may bounce' : 'Neutral');
  const m = stats.macd[i], s = stats.signal[i]; if (m != null && s != null) add('MACD', n2(m) + ' / ' + n2(s), Math.sign(m - s), m > s ? 'Above signal: momentum improving' : 'Below signal: momentum fading');
  const b = stats.bands[i]; if (b) add('Bollinger bands', n2(b[0]) + ' – ' + n2(b[1]), c > b[1] ? -1 : c < b[0] ? 1 : 0, c > b[1] ? 'Above the upper band: stretched' : c < b[0] ? 'Below the lower band: stretched' : 'Inside the bands');
  return out;
}
function render() {
  if (!rows.length) return;
  $('chart-panels').hidden = false;
  const start = Math.max(0, rows.length - Number($('history-range').value)), r = rows.slice(start), cut = v => v.slice(start), dates = r.map(x => x.date), last = rows.at(-1), i0 = start;
  const lines = [], ma = $('history-ma').checked, bb = $('history-bb').checked;
  if (closesOnly) lines.push({name: 'Close', color: 'var(--s1)', values: r.map(x => x.close), area: true});
  if (ma) lines.push({name: 'SMA 20', color: 'var(--s2)', values: cut(stats.ma20), thin: true}, {name: 'SMA 50', color: 'var(--s3)', values: cut(stats.ma50), thin: true});
  if (bb) lines.push({name: 'Bands', color: 'var(--muted)', values: cut(stats.bands).map(b => b && b[1]), thin: true, dash: true}, {name: 'Bands', color: 'var(--muted)', values: cut(stats.bands).map(b => b && b[0]), thin: true, dash: true});
  const f = v => v == null ? '–' : n2(v);
  plot($('price-plot'), {label: title + ' price', height: 280, dates, lines, candles: closesOnly ? null : r, format: v => v.toLocaleString('en-IN', {maximumFractionDigits: 1}), tip: i => [
    ...(closesOnly ? [['Close', f(r[i].close), 'var(--s1)']] : [['Open', f(r[i].open)], ['High', f(r[i].high)], ['Low', f(r[i].low)], ['Close', f(r[i].close)]]),
    ...(ma ? [['SMA 20', f(stats.ma20[i0 + i]), 'var(--s2)'], ['SMA 50', f(stats.ma50[i0 + i]), 'var(--s3)']] : []), ['Volume', r[i].volume.toLocaleString('en-IN')]]});
  $('price-legend').replaceChildren(...[...(closesOnly ? [['Close', 'var(--s1)']] : []), ...(ma ? [['SMA 20', 'var(--s2)'], ['SMA 50', 'var(--s3)']] : []), ...(bb ? [['Bollinger bands', 'var(--muted)']] : [])].map(([t, c]) => { const s = document.createElement('span'), k = document.createElement('i'); k.style.background = c; s.append(k, t); return s; }));
  const compact = v => v.toLocaleString('en-IN', {notation: 'compact', maximumFractionDigits: 1});
  plot($('volume-plot'), {label: title + ' volume', height: 90, dates, hideDates: true, columns: {values: r.map(x => x.volume), colors: r.map((x, i) => x.close >= (rows[i0 + i - 1]?.close ?? x.open) ? 'var(--up)' : 'var(--down)')}, format: compact, tip: i => [['Volume', r[i].volume.toLocaleString('en-IN')]]});
  plot($('rsi-plot'), {label: title + ' RSI', height: 100, dates, hideDates: true, range: [0, 100], guides: [30, 70], lines: [{name: 'RSI', color: 'var(--s1)', values: cut(stats.rsi)}], tip: i => [['RSI 14', f(stats.rsi[i0 + i]), 'var(--s1)']]});
  plot($('macd-plot'), {label: title + ' MACD', height: 110, dates, hideDates: true, zero: true, lines: [{name: 'MACD', color: 'var(--s1)', values: cut(stats.macd)}, {name: 'Signal', color: 'var(--s2)', values: cut(stats.signal)}], format: v => String(+v.toFixed(2)), tip: i => [['MACD', f(stats.macd[i0 + i]), 'var(--s1)'], ['Signal', f(stats.signal[i0 + i]), 'var(--s2)']]});
  const year = rows.slice(-230), hi = Math.max(...year.map(x => x.high)), lo = Math.min(...year.map(x => x.low)), near = rows.slice(-20), change = (last.close / r[0].close - 1) * 100;
  $('chart-title').textContent = title; $('history-dates').textContent = 'NPR ' + n2(last.close) + ' on ' + formatDay(last.date) + ' · ' + (change >= 0 ? '+' : '') + change.toFixed(2) + '% over ' + r.length + ' sessions';
  $('history-stats').replaceChildren(...[['High, last ' + year.length + ' sessions', n2(hi)], ['Low, last ' + year.length + ' sessions', n2(lo)], ['20-session support', n2(Math.min(...near.map(x => x.low)))], ['20-session resistance', n2(Math.max(...near.map(x => x.high)))]].map(([k, v]) => { const d = document.createElement('div'), s = document.createElement('strong'); d.className = 'tile'; s.textContent = v; d.append(k, s); return d; }));
  const list = signals(), score = list.reduce((s, x) => s + x.score, 0), body = $('signal-rows'); body.replaceChildren();
  for (const s of list) { const tr = body.insertRow(); for (const v of [s.name, s.value, (s.score > 0 ? '▲ ' : s.score < 0 ? '▼ ' : '● ') + s.text]) tr.insertCell().textContent = v; tr.cells[2].className = s.score > 0 ? 'green' : s.score < 0 ? 'red' : ''; }
  $('signal-summary').textContent = list.length ? 'Overall: ' + (score >= 2 ? 'mostly positive' : score <= -2 ? 'mostly negative' : 'mixed') + ' (' + list.filter(s => s.score > 0).length + ' positive, ' + list.filter(s => s.score < 0).length + ' negative, ' + list.filter(s => !s.score).length + ' neutral)' : 'Not enough history for indicators yet.';
  const jump = r.findIndex((x, i) => i && x.close < r[i - 1].close * .84);
  $('chart-note').textContent = (closesOnly ? 'Drawn from daily closing prices, so there are no candles. ' : 'Drawn from your file. ') + (jump > 0 ? 'The large fall on ' + formatDay(r[jump].date) + ' is probably a bonus or rights adjustment, which also distorts the indicators. ' : 'Prices are not adjusted for bonus or rights shares. ') + 'An automatic reading of indicators, not investment advice.';
}
export async function openChart(symbol) {
  symbol = String(symbol || '').trim().toUpperCase(); if (!symbol) return;
  $('chart-symbol').value = symbol;
  if (!validSymbol(symbol)) { reset('Enter a stock symbol such as NABIL.'); return; }
  const want = symbol + '|' + $('history-range').value; if (loaded === want) return;
  const g = ++job; $('history-status').textContent = 'Loading ' + symbol + '…';
  try {
    const files = await months('ltp', Math.ceil(Number($('history-range').value) / 18) + 4); if (g !== job) return;
    const out = files.flatMap(f => (f.series[symbol] || []).filter(r => r[1] > 0).map(r => ({date: f.dates[r[0]], open: r[1], high: r[1], low: r[1], close: r[1], volume: r[2] || 0})));
    if (out.length < 2) { reset('No price history found for ' + symbol + '.'); return; }
    rows = out; stats = indicators(rows); title = symbol; closesOnly = true; loaded = want; $('history-status').textContent = ''; render();
  } catch { if (g === job) reset('Price history could not be loaded. Try again in a minute.'); }
}
$('chart-form').onsubmit = e => { e.preventDefault(); $('history-file').value = ''; openChart($('chart-symbol').value); };
$('history-range').onchange = () => closesOnly && title ? openChart(title) : render();
$('history-ma').onchange = $('history-bb').onchange = render;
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
