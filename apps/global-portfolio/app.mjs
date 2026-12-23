// Global Portfolio: assets in USD and NPR, plus one read-only line for the NEPSE holdings kept in the dashboard.
import {units, autoPrice, loadRates, loadNepse} from './rates.mjs';
import {KEY as NEPSE_KEY, readRows} from '../prazinvest/holdings.mjs';
import {parseCsv} from '../prazinvest/core.mjs';
const $ = id => document.getElementById(id), KEY = 'prazinvest-global-v1', NEPAL = 'Nepal stock';
const KINDS = [NEPAL, ...[...$('kind').options].map(o => o.value)]; // Nepal stocks saved here earlier still work; new ones belong in Holdings.
const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const money = (n, c) => c + ' ' + n.toLocaleString(c === 'NPR' ? 'en-IN' : 'en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}), tone = n => n > 0 ? 'green' : n < 0 ? 'red' : '';
const valid = r => r && typeof r.symbol === 'string' && r.symbol.trim() && r.symbol.length <= 40 && KINDS.includes(r.kind) && ['USD', 'NPR'].includes(r.currency) && [r.qty, r.buy, r.price].every(n => Number.isFinite(n) && n >= 0 && n <= 1e9) && r.qty > 0 && r.buy > 0;
let rows = [], edit = -1, prices = null;
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); rows = Array.isArray(s.rows) ? s.rows.filter(valid) : []; $('base').value = s.base === 'NPR' ? 'NPR' : 'USD'; if (Number.isFinite(s.fx) && s.fx > 0) $('fx').value = s.fx; $('nepse').checked = s.nepse !== false; } catch { $('msg').textContent = 'Saved data could not be read.'; }

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify({rows, base: $('base').value, fx: +$('fx').value, nepse: $('nepse').checked})); $('msg').textContent = 'Saved on this device.'; } catch { $('msg').textContent = 'This browser did not allow saving. Export a CSV instead.'; }
  render();
}
// The NEPSE list from the dashboard, without stocks that are also typed in here, so nothing counts twice.
function nepse() {
  let list = []; try { list = readRows(localStorage.getItem(NEPSE_KEY)).rows; } catch {}
  const here = new Set(rows.filter(r => r.kind === NEPAL).map(r => r.symbol.trim().toUpperCase())), t = {count: 0, value: 0, cost: 0, costed: 0, skipped: 0};
  for (const r of list) {
    if (here.has(r.symbol)) { t.skipped++; continue; }
    const v = r.qty * (prices?.get(r.symbol) || r.price); t.count++; t.value += v; if (r.buy !== null) { t.cost += r.qty * r.buy; t.costed += v; }
  }
  return t;
}
function metal() { $('unitBox').hidden = !['Gold', 'Silver'].includes($('kind').value); }
function pickKind(kind) { $('kind').querySelector('[data-old]')?.remove(); if (kind === NEPAL) { const o = h('option', {textContent: NEPAL}); o.dataset.old = '1'; $('kind').append(o); } if (kind) $('kind').value = kind; metal(); }
function reset() { edit = -1; $('form').reset(); pickKind(''); $('save').textContent = 'Add holding'; $('cancel').hidden = true; }

function render() {
  const base = $('base').value, fx = +$('fx').value, known = Number.isFinite(fx) && fx > 0 && fx <= 1e5, rate = c => c === base ? 1 : known ? (base === 'NPR' ? fx : 1 / fx) : null;
  let cost = 0, value = 0, costed = 0, missing = 0; const by = new Map();
  const count = (kind, currency, c, v, vc) => { const m = rate(currency); if (m === null) { missing++; return; } cost += c * m; value += v * m; costed += vc * m; by.set(kind, (by.get(kind) || 0) + v * m); };
  const body = rows.map((r, i) => {
    const c = r.qty * r.buy, v = r.qty * r.price; count(r.kind, r.currency, c, v, v);
    return h('tr', {}, h('td', {}, h('b', {textContent: r.symbol}), h('small', {textContent: r.kind})), h('td', {textContent: r.qty.toLocaleString('en-US', {maximumFractionDigits: 8})}), h('td', {textContent: money(r.buy, r.currency)}), h('td', {textContent: money(r.price, r.currency)}), h('td', {textContent: money(v, r.currency)}), h('td', {className: tone(v - c)}, money(v - c, r.currency), h('small', {textContent: (v >= c ? '+' : '') + ((v / c - 1) * 100).toFixed(2) + '%'})),
      h('td', {}, h('button', {type: 'button', textContent: 'Edit', onclick: () => { edit = i; pickKind(r.kind); for (const k of ['symbol', 'currency', 'qty', 'buy', 'price']) $(k).value = r[k]; $('unit').value = units.includes(r.unit) ? r.unit : ''; $('save').textContent = 'Save changes'; $('cancel').hidden = false; $('symbol').focus(); }}), ' ', h('button', {type: 'button', textContent: 'Delete', onclick: () => { if (confirm('Delete ' + r.symbol + '?')) { rows.splice(i, 1); reset(); persist(); } }})));
  });
  const n = nepse(); $('nepse-box').hidden = !n.count && !n.skipped;
  $('nepse-note').textContent = n.skipped ? n.skipped + ' of your NEPSE stocks are also listed here, so they are counted once, from this page.' : '';
  if ($('nepse').checked && n.count) {
    count('NEPSE holdings', 'NPR', n.cost, n.value, n.costed);
    body.unshift(h('tr', {}, h('td', {}, h('b', {textContent: 'NEPSE holdings'}), h('small', {textContent: n.count + (n.count === 1 ? ' stock' : ' stocks') + ' from Holdings'})), h('td', {textContent: '–'}), h('td', {textContent: '–'}), h('td', {textContent: '–'}), h('td', {textContent: money(n.value, 'NPR')}), h('td', {className: tone(n.costed - n.cost), textContent: n.cost ? money(n.costed - n.cost, 'NPR') : '–'}), h('td', {}, h('a', {href: '/apps/prazinvest/#holdings', textContent: 'Open Holdings'}))));
  }
  $('rows').replaceChildren(...(body.length ? body : [h('tr', {}, h('td', {colSpan: 7, textContent: 'Nothing here yet. Add your first holding below.'}))]));
  const gain = costed - cost;
  $('stats').replaceChildren(...[['Invested', money(cost, base)], ['Market value', money(value, base)], ['Unrealized profit', money(gain, base), gain], ['Return', cost ? (gain >= 0 ? '+' : '') + (gain / cost * 100).toFixed(2) + '%' : '–', gain]].map(([k, v, t]) => h('div', {className: 'tile'}, k, h('strong', {className: missing ? '' : tone(t || 0), textContent: missing ? '–' : v}))));
  if (missing || !value) { $('allocation').replaceChildren(h('p', {className: 'muted', textContent: missing ? 'Enter an exchange rate to include all holdings.' : 'Add a holding with a market value to see this.'})); return; }
  $('allocation').replaceChildren(...[...by].sort((a, b) => b[1] - a[1]).map(([k, v]) => h('div', {className: 'bar-row'}, h('span', {textContent: k + ' · ' + money(v, base)}), h('b', {textContent: (v / value * 100).toFixed(1) + '%'}), h('div', {className: 'bar'}, h('i', {style: 'width:' + (v / value * 100).toFixed(2) + '%'})))));
}

$('form').onsubmit = e => {
  e.preventDefault(); const r = {symbol: $('symbol').value.trim(), kind: $('kind').value, currency: $('currency').value, qty: +$('qty').value, buy: +$('buy').value, price: +$('price').value};
  if (!$('unitBox').hidden && $('unit').value) r.unit = $('unit').value;
  if (!valid(r)) { $('msg').textContent = 'Check the holding details.'; return; }
  if (edit < 0) rows.push(r); else rows[edit] = r; reset(); persist();
};
$('kind').onchange = metal; $('cancel').onclick = reset; $('base').onchange = $('fx').onchange = $('nepse').onchange = persist;
$('export').onclick = () => {
  const esc = x => '"' + String(x).replace(/^[\s]*[=+@-]/, m => "'" + m).replace(/"/g, '""') + '"', csv = ['symbol,kind,currency,quantity,buy_price,current_price,unit', ...rows.map(r => [r.symbol, r.kind, r.currency, r.qty, r.buy, r.price, r.unit || ''].map(esc).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); h('a', {href: url, download: 'prazinvest-global.csv'}).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = $('file').files[0]; if (!f) return;
  try {
    if (f.size > 1e6) throw Error('The file is larger than 1 MB.');
    const [head = [], ...lines] = parseCsv(await f.text()); if (head.slice(0, 6).join(',').toLowerCase() !== 'symbol,kind,currency,quantity,buy_price,current_price') throw Error('Use a CSV exported from this page.');
    const add = lines.map(l => { const r = {symbol: l[0].replace(/^'(?=[=+@-])/, ''), kind: l[1], currency: l[2], qty: +l[3], buy: +l[4], price: +l[5]}; if (units.includes(l[6])) r.unit = l[6]; return r; });
    if (!add.length || !add.every(valid)) throw Error('Some rows are not valid, so nothing was imported.');
    if (confirm('Add ' + add.length + ' holdings to this list?')) { rows.push(...add); reset(); persist(); }
  } catch (e) { $('msg').textContent = e.message; } finally { $('file').value = ''; }
};
async function rate() {
  $('rate').disabled = true;
  try { const r = await loadRates(); $('fx').value = r.usd.npr.toFixed(2); persist(); $('rateMsg').textContent = '1 USD = NPR ' + r.usd.npr.toFixed(2) + ' (' + r.date + ').'; return r; } catch { $('rateMsg').textContent = 'The rate could not be loaded. Type it in instead.'; return null; } finally { $('rate').disabled = false; }
}
$('rate').onclick = rate;
$('refresh').onclick = async () => {
  $('refresh').disabled = true; $('rateMsg').textContent = 'Updating prices…';
  const [r, n] = await Promise.all([rate(), loadNepse().catch(() => null)]); let done = 0; prices = n || prices;
  for (const x of rows) { const p = autoPrice(x, r, n); if (p != null && p <= 1e9) { x.price = +p.toPrecision(8); done++; } }
  if (done) persist(); else render();
  $('rateMsg').textContent = (rows.length ? done + ' of ' + rows.length + ' prices updated.' : '') + (r ? ' 1 USD = NPR ' + r.usd.npr.toFixed(2) + ' (' + r.date + ').' : ' The exchange rate could not be loaded.'); $('refresh').disabled = false;
};
addEventListener('storage', e => { if (e.key === NEPSE_KEY) render(); });
render(); if (!$('fx').value) rate();
