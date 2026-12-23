// PrazInvest dashboard calculations. No page or network access, so everything here is unit tested.
import {applyActions, validAction} from '../../js/share-lots.mjs';

const SYMBOL = /^[A-Z0-9_-]{1,20}$/;
const amount = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e9;

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (quoted) throw Error('Invalid CSV: a quote is not closed.');
  row.push(cell.trim()); rows.push(row);
  return rows.filter(r => r.some(Boolean));
}
const number = v => v == null || v === '' ? NaN : Number(String(v).replace(/,/g, ''));

// Mero Share "My Shares Values" file. Purchase cost is not in it, so cost starts as null.
export function parseMeroShare(text) {
  const [head = [], ...lines] = parseCsv(text);
  const idx = ['Scrip', 'Current Balance', 'Last Transaction Price (LTP)'].map(x => head.indexOf(x));
  if (idx.some(i => i < 0)) throw Error('This does not look like a Mero Share "My Shares Values" file.');
  const seen = new Set(), out = [];
  for (const r of lines) {
    if (r.some(v => /^total\s*:?$/i.test(v))) continue;
    const symbol = r[idx[0]], qty = number(r[idx[1]]), price = number(r[idx[2]]);
    if (!SYMBOL.test(symbol || '') || seen.has(symbol) || !amount(qty) || !amount(price)) throw Error('Invalid or repeated holding: ' + (symbol || 'blank row'));
    seen.add(symbol);
    if (qty) out.push({symbol, qty, cost: null, price});
  }
  if (!out.length) throw Error('No holdings found in this file.');
  return out;
}

// Any CSV with a stock column and a WACC, average cost or buy price column.
export function parseCosts(text) {
  const [head = [], ...lines] = parseCsv(text), h = head.map(x => x.toLowerCase());
  const si = h.findIndex(x => /scrip|symbol|stock/.test(x)), ci = h.findIndex(x => /wacc\s*rate|^wacc$|average cost|avg cost|buy[ _]price|cost per share/.test(x));
  if (si < 0 || ci < 0) throw Error('The file needs a Scrip or Symbol column and a WACC Rate or Buy Price column.');
  const out = new Map();
  for (const r of lines) {
    const symbol = (r[si] || '').toUpperCase(), cost = number(r[ci]);
    if (SYMBOL.test(symbol) && amount(cost) && cost > 0) out.set(symbol, cost);
  }
  if (!out.size) throw Error('No purchase costs found in this file.');
  return out;
}

// Saved Mero Share holdings: rows are [symbol, sector, qty, cost or null, price].
export function readSaved(json) {
  const saved = JSON.parse(json || 'null');
  if (!saved || !Array.isArray(saved.rows) || !saved.rows.length || saved.rows.length > 5000) return null;
  const seen = new Set();
  const holdings = saved.rows.map(r => {
    if (!Array.isArray(r) || !SYMBOL.test(r[0]) || seen.has(r[0]) || !amount(r[2]) || !r[2] || !amount(r[4])) throw Error('Invalid saved holding');
    seen.add(r[0]);
    return {symbol: r[0], qty: r[2], cost: amount(r[3]) && r[3] > 0 ? r[3] : null, price: r[4]};
  });
  return {holdings, savedAt: typeof saved.savedAt === 'string' ? saved.savedAt : ''};
}
export const writeSaved = (holdings, savedAt) => JSON.stringify({rows: holdings.map(h => [h.symbol, 'Unclassified', h.qty, h.cost, h.price]), source: 'Mero Share', savedAt});

// Holdings from the Nepal Portfolio page. Repeated symbols are combined at their average cost.
export function readDevicePortfolio(json) {
  const list = JSON.parse(json || '[]'), by = new Map();
  if (!Array.isArray(list)) return [];
  for (const r of list) {
    if (!r || !SYMBOL.test(r.symbol) || !amount(r.price)) continue;
    const t = r.base && Array.isArray(r.actions) && r.actions.every(validAction) ? applyActions(r.base, r.actions) : r;
    if (!amount(t.qty) || !t.qty || !amount(t.buy)) continue;
    const h = by.get(r.symbol) || {symbol: r.symbol, qty: 0, total: 0, price: r.price};
    h.qty += t.qty; h.total += t.qty * t.buy; h.price = r.price; by.set(r.symbol, h);
  }
  return [...by.values()].map(h => ({symbol: h.symbol, qty: h.qty, cost: h.total / h.qty, price: h.price}));
}

// Quotes from the market feed. "fresh" is false when a stock has not traded on the latest market day.
export function readQuotes(rows) {
  const out = new Map(); let day = '';
  for (const r of Array.isArray(rows) ? rows : []) {
    const symbol = String(r?.symbol || '').toUpperCase(), price = Number(r?.ltp);
    if (!SYMBOL.test(symbol) || !(price > 0)) continue;
    const stamp = String(r.last_updated || '');
    if (stamp.slice(0, 10) > day) day = stamp.slice(0, 10);
    out.set(symbol, {symbol, price, name: String(r.name || ''), change: Number(r.change) || 0, pct: Number(r.percent_change) || 0, volume: Number(r.volume) || 0, turnover: Number(r.turnover) || 0, stamp});
  }
  for (const q of out.values()) q.fresh = q.stamp.slice(0, 10) === day;
  return {quotes: out, day};
}

// Money left after selling: broker commission, SEBON fee, DP charge and capital gains tax.
export function sellResult(qty, price, cost, taxRate, fees) {
  const s = fees.sell(qty, price), basis = qty * cost, gain = s.receivable - basis;
  const tax = gain > 0 ? fees.r2(gain * taxRate) : 0;
  return {...s, fees: fees.r2(s.commission + s.sebon + s.dp), gain, tax, net: s.receivable - tax, profit: s.receivable - tax - basis};
}
export function breakEven(qty, cost, fees) {
  const need = qty * cost; let lo = cost, hi = cost * 1.1 + 1000 / qty + 1;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (fees.sell(qty, mid).receivable >= need) hi = mid; else lo = mid; }
  return Math.ceil(hi * 100 - 1e-6) / 100;
}
export function averageDown(qty, cost, addQty, addPrice, fees) {
  const b = fees.buy(addQty, addPrice), total = qty * cost + b.total;
  return {qty: qty + addQty, cost: total / (qty + addQty), spend: b.total};
}

export function summarize(holdings, {quotes = new Map(), sectors = new Map(), fees = null, taxRate = .05} = {}) {
  let value = 0, known = 0, costed = 0, basis = 0, costedValue = 0, today = 0, before = 0, net = 0;
  const rows = holdings.map(h => {
    const q = quotes.get(h.symbol), price = q ? q.price : h.price, worth = h.qty * price, r = {...h, price, value: worth, sector: sectors.get(h.symbol)?.sector || 'Unclassified', live: !!q};
    value += worth;
    if (q) { r.pct = q.fresh ? q.pct : 0; r.today = q.fresh ? h.qty * q.change : 0; today += r.today; before += worth - r.today; known++; }
    if (h.cost != null) {
      r.gain = worth - h.qty * h.cost; r.gainPct = h.cost ? r.gain / (h.qty * h.cost) * 100 : null;
      costed++; basis += h.qty * h.cost; costedValue += worth;
      if (fees) net += sellResult(h.qty, price, h.cost, taxRate, fees).profit;
    }
    return r;
  });
  for (const r of rows) r.weight = value ? r.value / value * 100 : 0;
  const by = new Map(); for (const r of rows) by.set(r.sector, (by.get(r.sector) || 0) + r.value);
  const allocation = [...by].map(([name, v]) => ({name, value: v, pct: value ? v / value * 100 : 0})).sort((a, b) => b.value - a.value);
  return {rows, value, quoted: known, costed, basis, gain: costed ? costedValue - basis : null, gainPct: basis ? (costedValue - basis) / basis * 100 : null, netProfit: costed && fees ? net : null, today: known ? today : null, todayPct: before ? today / before * 100 : null, allocation};
}

// What today's holdings were worth on each past market day. files: monthly price files, oldest first.
export function valueHistory(holdings, files, from) {
  const last = new Map(), late = new Set(), jumps = new Map(), days = [];
  for (const f of files) {
    const at = new Map();
    for (const h of holdings) for (const r of f.series?.[h.symbol] || []) {
      if (!(r[1] > 0)) continue;
      if (!at.has(r[0])) at.set(r[0], []); at.get(r[0]).push([h.symbol, r[1]]);
    }
    f.dates.forEach((date, i) => {
      for (const [s, p] of at.get(i) || []) {
        const was = last.get(s);
        // NEPSE limits daily moves, so a fall this large is almost always a bonus or rights adjustment.
        if (was && p < was * .84 && date >= from) jumps.set(s, date);
        last.set(s, p);
      }
      if (date >= from) days.push({date, prices: new Map(last)});
    });
  }
  const first = new Map();
  for (const d of days) for (const [s, p] of d.prices) if (!first.has(s)) first.set(s, p);
  const used = holdings.filter(h => first.has(h.symbol));
  const points = days.map(d => ({date: d.date, value: used.reduce((sum, h) => { const p = d.prices.get(h.symbol); if (p == null) late.add(h.symbol); return sum + h.qty * (p ?? first.get(h.symbol)); }, 0)}));
  return {points, missing: holdings.filter(h => !first.has(h.symbol)).map(h => h.symbol), late: [...late], jumps: [...jumps].map(([symbol, date]) => ({symbol, date}))};
}
export function indexHistory(files, key, from) {
  const out = [];
  for (const f of files) for (const r of f.series?.[key] || []) if (f.dates[r[0]] >= from && r[1] > 0) out.push({date: f.dates[r[0]], value: r[1]});
  return out;
}

export function risk(points, index = []) {
  if (points.length < 2) return null;
  const market = new Map(index.map(p => [p.date, p.value]));
  let peak = 0, drawdown = 0; const r = [], pair = [];
  points.forEach((p, i) => {
    peak = Math.max(peak, p.value); if (peak) drawdown = Math.max(drawdown, 1 - p.value / peak);
    if (!i || !points[i - 1].value) return;
    const x = p.value / points[i - 1].value - 1; r.push(x);
    const a = market.get(points[i - 1].date), b = market.get(p.date); if (a && b) pair.push([x, b / a - 1]);
  });
  const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
  const enough = r.length >= 15, m = r.length ? mean(r) : 0;
  const vol = enough ? Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / (r.length - 1)) * Math.sqrt(230) * 100 : null; // about 230 NEPSE sessions a year
  let beta = null;
  if (pair.length >= 15) { const mx = mean(pair.map(p => p[0])), my = mean(pair.map(p => p[1])), v = pair.reduce((s, p) => s + (p[1] - my) ** 2, 0); if (v) beta = pair.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / v; }
  const change = v => v.length > 1 && v[0].value ? (v.at(-1).value / v[0].value - 1) * 100 : null;
  return {change: change(points), market: change(index), drawdown: drawdown * 100, vol, beta};
}

// ---------- Company data ----------
const QUARTER = {'First Quarter': 1, 'Second Quarter': 2, 'Third Quarter': 3, 'Fourth Quarter': 4};
const rank = r => Number(String(r.fy).slice(0, 4)) * 10 + (QUARTER[r.quarter] || 5);
export function latestReport(reports) {
  const r = (reports || []).filter(x => /^\d{4}/.test(x.fy || '')).sort((a, b) => rank(b) - rank(a))[0];
  if (!r) return null;
  return {eps: Number.isFinite(r.eps) ? r.eps : null, book: r.net_worth_per_share > 0 ? r.net_worth_per_share : null, capital: r.paid_up_capital || null, year: Number(r.fy.slice(0, 4)), period: (r.quarter ? 'Q' + QUARTER[r.quarter] + ' ' : 'Annual ') + (r.fy_nepali || r.fy)};
}
// Newest dividend for each stock. cash and bonus are percentages of face value.
export function latestDividends(file) {
  const out = new Map(), col = Object.fromEntries(file.columns.map((c, i) => [c, i]));
  let newest = '';
  for (const r of file.records) {
    const symbol = file.symbols[r[col.symbol]], fy = String(r[col.fiscalYear] || ''), announced = r[col.announce] || '';
    if (fy > newest && /^20\d\d\/20\d\d$/.test(fy)) newest = fy;
    const d = {symbol, fy, announced, cash: Number(r[col.cash]) || 0, bonus: Number(r[col.bonus]) || 0}, had = out.get(symbol);
    if (!had || fy > had.fy || (fy === had.fy && announced > had.announced)) out.set(symbol, d);
  }
  const limit = Number(newest.slice(0, 4)) - 1;
  for (const d of out.values()) d.recent = Number(d.fy.slice(0, 4)) >= limit;
  return out;
}
export function fundamentals(price, report, dividend, {face = 100, year = 0} = {}) {
  const recent = report && report.year >= year - 2;
  return {
    pe: recent && report.eps > 0 ? price / report.eps : null, eps: recent ? report.eps : null,
    pbv: recent && report.book ? price / report.book : null,
    cap: recent && report.capital ? report.capital / face * price : null, period: report?.period || '',
    cash: dividend?.recent ? dividend.cash : null, bonus: dividend?.recent ? dividend.bonus : null,
    yield: dividend?.recent && dividend.cash ? dividend.cash * face / 100 / price * 100 : null
  };
}

// Company notices write dates as M/D/YYYY, D/M/YYYY or in Bikram Sambat. bs marks a BS date.
export function noticeDate(text) {
  const m = /^(\d{1,4})[/-](\d{1,2})[/-](\d{1,4})$/.exec((text || '').trim()); if (!m) return null;
  let [a, b, c] = m.slice(1).map(Number), y, mo, d;
  if (a > 31) [y, mo, d] = [a, b, c]; else { y = c; [mo, d] = a > 12 ? [b, a] : [a, b]; }
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 32) return null;
  return {y, m: mo, d, bs: y >= 2070};
}
const iso = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
export function bookCloses(notices, today, bsToIso) {
  const out = new Map();
  for (const n of notices) {
    const body = String(n.body || ''), when = noticeDate(/Book Close Date\s*:\s*([\d/-]+)/i.exec(body)?.[1]);
    if (!when || !n.symbol) continue;
    let date; try { date = when.bs ? bsToIso(when) : iso(when.y, when.m, when.d); } catch { continue; }
    if (!date || date < today) continue;
    const key = n.symbol + date, e = out.get(key) || {symbol: n.symbol, date, cash: '', bonus: '', url: ''};
    e.cash ||= /Cash Dividend:\s*([\d.]+)%/i.exec(body)?.[1] || ''; e.bonus ||= /Bonus Shares?:\s*([\d.]+)%/i.exec(body)?.[1] || '';
    e.url ||= n.documents?.[0]?.fileUrl || ''; out.set(key, e);
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol));
}

// ---------- Screener and alerts ----------
export const PRESETS = {
  all: () => true, watch: (r, w) => w.has(r.symbol), gainers: r => r.fresh && r.pct > 0, losers: r => r.fresh && r.pct < 0,
  value: r => r.pe != null && r.pe <= 15 && r.pbv != null && r.pbv <= 2, dividend: r => r.yield != null && r.yield >= 3, profit: r => r.eps != null && r.eps >= 20
};
export function screen(rows, {text = '', sector = '', preset = 'all', maxPe = 0, sort = 'turnover', dir = -1, watch = new Set()} = {}) {
  const t = text.trim().toUpperCase(), test = PRESETS[preset] || PRESETS.all;
  return rows.filter(r => (!t || r.symbol.includes(t) || r.name.toUpperCase().includes(t)) && (!sector || r.sector === sector) && test(r, watch) && (!maxPe || (r.pe != null && r.pe <= maxPe)))
    .sort((a, b) => {
      const x = a[sort], y = b[sort];
      if (x == null || y == null) return (x == null) - (y == null); // Missing figures always go last.
      return dir * (typeof x === 'string' ? x.localeCompare(y) : x - y) || a.symbol.localeCompare(b.symbol);
    });
}
export const validAlert = a => !!a && SYMBOL.test(a.symbol) && (a.side === 'above' || a.side === 'below') && amount(a.price) && a.price > 0;
// Marks alerts whose price has been reached and returns the newly reached ones.
export function checkAlerts(alerts, quotes, now) {
  const hit = [];
  for (const a of alerts) {
    const q = quotes.get(a.symbol);
    if (a.hitAt || !q || !(a.side === 'above' ? q.price >= a.price : q.price <= a.price)) continue;
    a.hitAt = now; a.hitPrice = q.price; hit.push(a);
  }
  return hit;
}
export const readList = (json, test) => { try { const v = JSON.parse(json || '[]'); return Array.isArray(v) ? v.filter(test) : []; } catch { return []; } };
export const validSymbol = s => typeof s === 'string' && SYMBOL.test(s);
