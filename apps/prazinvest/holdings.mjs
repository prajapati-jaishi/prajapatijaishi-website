// The one list of NEPSE holdings saved on this device, shared by the dashboard, Global Portfolio and account import.
// A row is {symbol, qty, buy, price}. buy is the average cost, or null when it is not known yet. With bonus or rights
// shares, base holds what was bought and actions the extra shares; qty and buy always hold the totals.
import {validAction, applyActions} from '../../js/share-lots.mjs';
export const KEY = 'sharehub-portfolio-v1', OLD_KEY = 'prazinvest-imported-v1', MERGED = 'prazinvest-merged-v1', BACKUP = 'prazinvest-backup-v1';
const SYMBOL = /^[A-Z0-9_-]{1,20}$/, amount = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e9;
export const validRow = r => !!r && SYMBOL.test(r.symbol) && amount(r.qty) && r.qty > 0 && amount(r.price) && (r.buy === null || (amount(r.buy) && r.buy > 0));
export const baseOf = r => r.base || {qty: r.qty, buy: r.buy};
export const extra = r => (r.actions || []).reduce((n, a) => n + a.qty, 0);

export function build(symbol, base, price, actions = []) {
  if (!actions.length) return {symbol, qty: base.qty, buy: base.buy, price};
  const t = base.buy === null ? {qty: base.qty + actions.reduce((n, a) => n + a.qty, 0), buy: null} : applyActions(base, actions);
  return {symbol, ...t, price, base: {qty: base.qty, buy: base.buy}, actions};
}
function restore(r) {
  if (!r || typeof r !== 'object') return null;
  const kept = r.base && Array.isArray(r.actions) && r.actions.every(validAction) && validRow({...r, ...r.base});
  const row = kept ? build(r.symbol, r.base, r.price, r.actions) : {symbol: r.symbol, qty: r.qty, buy: r.buy ?? null, price: r.price};
  return validRow(row) ? row : null;
}
// Adds more shares of a stock at the weighted average cost.
export function join(a, b) {
  const x = baseOf(a), y = baseOf(b), qty = x.qty + y.qty;
  return build(a.symbol, {qty, buy: x.buy === null || y.buy === null ? null : (x.qty * x.buy + y.qty * y.buy) / qty}, b.price, [...(a.actions || []), ...(b.actions || [])]);
}
// Reads saved rows. Repeated stocks become one row; unreadable rows are counted, never silently ignored.
export function readRows(json) {
  const list = JSON.parse(json || '[]'); if (!Array.isArray(list)) throw Error('Saved holdings are not readable.');
  const by = new Map(); let dropped = 0;
  for (const x of list) { const r = restore(x); if (!r) { dropped++; continue; } by.set(r.symbol, by.has(r.symbol) ? join(by.get(r.symbol), r) : r); }
  return {rows: [...by.values()], dropped};
}
// Adds the older separate Mero Share list. Where both lists have a stock, the Nepal Portfolio entry stays and any difference is returned.
export function mergeOld(rows, old) {
  const by = new Map(rows.map(r => [r.symbol, r])), added = [], different = [];
  for (const h of old) {
    const r = by.get(h.symbol);
    if (!r) { const n = {symbol: h.symbol, qty: h.qty, buy: h.cost, price: h.price}; if (validRow(n)) { by.set(h.symbol, n); added.push(h.symbol); } }
    else if (r.qty !== h.qty) different.push({symbol: h.symbol, qty: h.qty, buy: h.cost});
    else if (r.buy === null && h.cost) by.set(h.symbol, {...r, buy: h.cost});
  }
  return {rows: [...by.values()], added, different};
}
// A new file sets share counts. Known costs stay unless the file has its own, and stocks missing from the file are only reported.
export function applyImport(rows, file) {
  const by = new Map(rows.map(r => [r.symbol, r])), names = new Set(file.map(h => h.symbol)), added = [], changed = [];
  for (const h of file) {
    const r = by.get(h.symbol);
    if (!r) { added.push(h.symbol); by.set(h.symbol, {symbol: h.symbol, qty: h.qty, buy: h.cost, price: h.price}); }
    else if (r.qty === h.qty && (h.cost === null || (r.buy !== null && Math.abs(h.cost - r.buy) < 1e-4))) by.set(h.symbol, {...r, price: h.price});
    else { if (r.qty !== h.qty) changed.push(h.symbol); by.set(h.symbol, {symbol: h.symbol, qty: h.qty, buy: h.cost ?? r.buy, price: h.price}); }
  }
  return {rows: [...by.values()], added, changed, missing: rows.filter(r => !names.has(r.symbol)).map(r => r.symbol)};
}
export const setCost = (r, buy) => build(r.symbol, {qty: baseOf(r).qty, buy}, r.price, r.actions || []);
