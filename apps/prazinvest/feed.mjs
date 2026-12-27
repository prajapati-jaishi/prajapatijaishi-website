// Market data: the open yonepse feed (github.com/Shubhamnpk/yonepse, MIT). Files are fetched when first needed and kept for the visit.
import {readQuotes, latestReport, latestDividends} from './core.mjs?v=2';
const BASE = 'https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/', cache = new Map();
async function get(path, fresh) {
  const res = await fetch(BASE + path + (fresh ? '?t=' + Math.floor(Date.now() / 6e4) : ''), {signal: AbortSignal.timeout(30000)});
  if (!res.ok) throw Error('HTTP ' + res.status);
  return res.json();
}
function once(key, load) {
  if (!cache.has(key)) cache.set(key, load().catch(e => { cache.delete(key); throw e; }));
  return cache.get(key);
}
export const nepalToday = () => new Date(Date.now() + 345 * 6e4).toISOString().slice(0, 10);
export async function quotes() {
  const r = readQuotes(await get('market/live.json', true));
  if (!r.quotes.size) throw Error('No quotes');
  return r;
}
export const isOpen = () => get('market/status.json', true).then(s => s.is_open === true);
export const market = async () => { const [indices, summary] = await Promise.all([get('market/indices.json', true), get('market/summary.json', true)]); return {indices, summary}; };
export const turnover = () => once('turnover', () => get('market/history.json', true));
export const sectors = () => once('sectors', async () => new Map((await get('other/securities.json')).map(s => [s.symbol, {sector: s.sectorName || 'Unclassified', face: s.instrumentType === 'Mutual Funds' ? 10 : 100, type: s.instrumentType}])));
export const reports = () => once('reports', async () => new Map((await get('company/financials.json')).map(c => [c.symbol, latestReport(c.reports)])));
export const dividends = () => once('dividends', async () => latestDividends(await get('dividend/history.json')));
export const notices = () => once('notices', () => get('notify/disclosures.json', true));
// Last n monthly files, oldest first. kind is "ltp" for stocks or "indices".
export async function months(kind, n) {
  const m = await once(kind, () => get(kind + '/manifest.json', true)), list = m.availableMonths.slice(-n);
  return Promise.all(list.map((x, i) => once(kind + x, () => get(kind + '/monthly/' + x + '.json', i === list.length - 1))));
}
