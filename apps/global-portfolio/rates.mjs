// Daily exchange, metal and crypto rates (open currency-api data) and NEPSE prices for the Global Portfolio.
const GRAMS = {oz: 31.1034768, tola: 11.6638038, gram: 1};
const COINS = {BITCOIN: 'btc', ETHEREUM: 'eth', SOLANA: 'sol', RIPPLE: 'xrp', DOGECOIN: 'doge', CARDANO: 'ada', TETHER: 'usdt', LITECOIN: 'ltc'};
export const units = Object.keys(GRAMS);
export function readRates(file) {
  const usd = file?.usd; if (!usd || !(usd.npr > 0)) throw Error('Rates unavailable');
  return {date: String(file.date || ''), usd};
}
// Price per unit in the holding's own currency, or null when there is no automatic price.
export function autoPrice(row, rates, nepse) {
  if (row.kind === 'Nepal stock') { const p = nepse?.get(row.symbol.trim().toUpperCase()); return p > 0 ? (row.currency === 'NPR' ? p : rates ? p / rates.usd.npr : null) : null; }
  if (!rates) return null;
  let usd = null;
  if (row.kind === 'Gold' || row.kind === 'Silver') { const per = rates.usd[row.kind === 'Gold' ? 'xau' : 'xag']; if (per > 0 && GRAMS[row.unit]) usd = 1 / per * GRAMS[row.unit] / GRAMS.oz; }
  if (row.kind === 'Crypto') { const name = row.symbol.trim().toUpperCase(), key = COINS[name] || name.toLowerCase(), per = Object.hasOwn(rates.usd, key) ? rates.usd[key] : 0; if (per > 0) usd = 1 / per; }
  return usd == null ? null : row.currency === 'USD' ? usd : usd * rates.usd.npr;
}
async function json(url) { const r = await fetch(url, {signal: AbortSignal.timeout(15000)}); if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }
export async function loadRates() {
  try { return readRates(await json('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json')); }
  catch { return readRates(await json('https://latest.currency-api.pages.dev/v1/currencies/usd.min.json')); }
}
export async function loadNepse() {
  const rows = await json('https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/market/live.json');
  return new Map(rows.filter(r => r && r.symbol && Number(r.ltp) > 0).map(r => [String(r.symbol).toUpperCase(), Number(r.ltp)]));
}
