// One total of everything: NEPSE shares, global shares, gold and silver, crypto and cash, in one currency,
// and the value saved once a day so that monthly and yearly performance can be shown. No page code here.
import {ledger} from '../../js/share-lots.mjs';
import {autoPrice} from '../global-portfolio/rates.mjs';
export const CURRENCIES = ['NPR', 'USD', 'INR', 'EUR', 'GBP', 'AUD'];
export const GROUPS = ['NEPSE shares', 'Global shares', 'Gold and silver', 'Crypto', 'Cash', 'Other'];
const KIND = {'Nepal stock': 'NEPSE shares', 'US stock': 'Global shares', 'Global stock': 'Global shares', ETF: 'Global shares', Gold: 'Gold and silver', Silver: 'Gold and silver', Crypto: 'Crypto'};
export const groupOf = kind => KIND[kind] || 'Other';
const DATE = /^\d{4}-\d{2}-\d{2}$/, OTHERS = CURRENCIES.filter(c => c !== 'USD');
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

// Units of each currency for one US dollar, from the daily rate file. null when one is missing.
export function fxFrom(usd) {
  const fx = {USD: 1};
  for (const c of OTHERS) { const r = Number(usd?.[c.toLowerCase()]); if (!(r > 0) || !Number.isFinite(r)) return null; fx[c] = r; }
  return fx;
}
export const convert = (amount, from, to, fx) => from === to ? amount : fx?.[from] > 0 && fx?.[to] > 0 ? amount / fx[from] * fx[to] : null;

// items: {group, label, currency, value, invested, realized}. invested is the money put in for what is held now
// (the value itself when the cost is not known); realized is profit already taken: sales and dividends.
export function total(items, base, fx) {
  let value = 0, invested = 0, realized = 0; const groups = new Map(), missing = [];
  for (const it of items) {
    const v = convert(it.value, it.currency, base, fx), c = convert(it.invested ?? it.value, it.currency, base, fx), r = convert(it.realized || 0, it.currency, base, fx);
    if (v == null || c == null || r == null || ![v, c, r].every(Number.isFinite)) { missing.push(it.label); continue; }
    value += v; invested += c; realized += r; if (v) groups.set(it.group, (groups.get(it.group) || 0) + v);
  }
  return {value, invested, realized, profit: value - invested + realized, missing,
    groups: GROUPS.filter(g => groups.has(g)).map(name => ({name, value: groups.get(name), pct: value ? groups.get(name) / value * 100 : 0}))};
}

// ---------- Saved daily values ----------
// One entry a day: [date, value, invested, realized] in US dollars, then that day's rates for NPR, INR, EUR, GBP and AUD,
// so each day is shown in any currency at its own rate.
export function entry(date, usdTotal, fx) {
  return [date, round(usdTotal.value, 2), round(usdTotal.invested, 2), round(usdTotal.realized, 2), ...OTHERS.map(c => +fx[c].toPrecision(6))];
}
const validEntry = e => Array.isArray(e) && e.length === 4 + OTHERS.length && typeof e[0] === 'string' && DATE.test(e[0]) && Number.isFinite(Date.parse(e[0]))
  && e.slice(1, 4).every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1e13) && e[1] >= 0 && e[2] >= 0 && e.slice(4).every(n => typeof n === 'number' && n > 0 && n < 1e7);
export function readHistory(list) {
  const by = new Map(); for (const e of Array.isArray(list) ? list : []) if (validEntry(e)) by.set(e[0], e);
  return [...by.values()].sort((a, b) => a[0] < b[0] ? -1 : 1);
}
// In one currency: value, the money put in less profit taken out, and profit so far.
export function inCurrency(e, base) {
  const f = base === 'USD' ? 1 : e[4 + OTHERS.indexOf(base)], value = e[1] * f, invested = e[2] * f, realized = e[3] * f;
  return {date: e[0], value, put: invested - realized, profit: value - invested + realized};
}
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
const week = d => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); };
// Every day for the last 120 days, then the last day of each week for two years, and the last day of each month always.
export function thin(history, today) {
  return history.filter((e, i) => {
    const next = history[i + 1];
    if (!next || days(e[0], today) <= 120 || next[0].slice(0, 7) !== e[0].slice(0, 7)) return true;
    return days(e[0], today) <= 730 && week(next[0]) !== week(e[0]);
  });
}
// Adds or replaces the day's entry, keeps the list short enough to save (the account allows 32 KB a record).
export function addEntry(history, e, today = e[0], limit = 24000) {
  let list = thin(readHistory([...history.filter(x => x[0] !== e[0]), e]), today);
  while (list.length > 1 && JSON.stringify(list).length > limit) {
    const i = list.findIndex((x, k) => k < list.length - 1 && list[k + 1][0].slice(0, 7) === x[0].slice(0, 7));
    list.splice(i < 0 ? 0 : i, 1);
  }
  return list;
}
// Joins two saved lists: for a day in both, the one in `mine` wins.
export const mergeHistory = (theirs, mine) => readHistory([...readHistory(theirs), ...readHistory(mine)]);

// Gain from one date to the end: change in profit, so money added or taken out is not counted as gain.
// The percent is on the value at the start plus half the money added in between.
export function change(history, base, from, to = '9999-12-31') {
  const list = history.filter(e => e[0] <= to); if (list.length < 2) return null;
  let start = list.findLast(e => e[0] < from), partial = false;
  if (!start) { start = list.find(e => e[0] >= from); partial = true; }
  const end = list.at(-1); if (!start || start === end) return null;
  const a = inCurrency(start, base), b = inCurrency(end, base), gain = b.profit - a.profit, money = b.put - a.put, over = a.value + money / 2;
  return {from: a.date, to: b.date, gain, pct: over > 0 ? gain / over * 100 : null, partial};
}
// Month by month, newest first, for the months that have saved values.
export function months(history, base, count = 12) {
  const out = [], seen = [...new Set(history.map(e => e[0].slice(0, 7)))].reverse();
  for (const m of seen.slice(0, count)) { const c = change(history, base, m + '-01', m + '-31'); if (c) out.push({month: m, ...c}); }
  return out;
}

// ---------- Cash ----------
export const MAX_CASH = 30;
export const validCash = c => !!c && typeof c === 'object' && typeof c.name === 'string' && c.name.trim().length > 0 && c.name.length <= 40
  && typeof c.amount === 'number' && Number.isFinite(c.amount) && c.amount >= 0 && c.amount <= 1e12 && CURRENCIES.includes(c.currency);
export const readCash = list => (Array.isArray(list) ? list : []).filter(validCash).slice(0, MAX_CASH).map(c => ({name: c.name.trim(), amount: c.amount, currency: c.currency}));
export const readSaved = data => ({cash: readCash(data?.cash), history: readHistory(data?.history)});

// ---------- What is counted ----------
// The NEPSE list on this device. price(symbol) is the market price, or undefined.
export function deviceItems(rows, price, skip = new Set()) {
  return rows.filter(r => !skip.has(r.symbol)).map(r => { const value = r.qty * (price(r.symbol) ?? r.price);
    return {group: 'NEPSE shares', label: r.symbol, currency: 'NPR', value, invested: r.buy == null ? value : r.qty * r.buy}; });
}
// Global Portfolio rows on this device, with automatic crypto, metal and NEPSE prices where there are some.
export function globalItems(rows, rates, nepse) {
  return rows.map(r => { const auto = autoPrice(r, rates, nepse), p = auto != null && auto <= 1e9 ? auto : r.price;
    return {group: groupOf(r.kind), label: r.symbol, currency: r.currency, value: r.qty * p, invested: r.qty * r.buy}; });
}
// One account portfolio from its transactions. Nepal shares use the market price; global ones stay at cost,
// because there is no price feed for them yet. Returns null when the history does not add up.
export function accountItems(p, transactions, price) {
  const book = ledger(transactions, p.currency); if (!book) return null;
  const nepal = p.market === 'NEPAL', out = [];
  for (const [symbol, h] of book.holdings) {
    if (!(h.q > 0)) continue;
    const live = nepal ? price(symbol) : undefined;
    out.push({group: nepal ? 'NEPSE shares' : 'Global shares', label: p.name + ' ' + symbol, currency: p.currency, value: live != null ? h.q * live : h.cost, invested: h.cost, atCost: live == null});
  }
  const taken = book.realized + book.dividends;
  if (taken) out.push({group: nepal ? 'NEPSE shares' : 'Global shares', label: p.name + ' profit taken', currency: p.currency, value: 0, invested: 0, realized: taken});
  return out;
}
