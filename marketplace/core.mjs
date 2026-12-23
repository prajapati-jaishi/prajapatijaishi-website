// PrazMarket rules with no page code: listings, saved data, filters, prices and the listing score.
export const KEY = 'prazmarket-v1';
export const PLATFORMS = ['Website', 'Digital product', 'TikTok', 'YouTube'];
export const CURRENCIES = ['NPR', 'USD'];
export const MAX_COMPARE = 3, MAX_DRAFTS = 50, MAX_PRICE = 1e6;
// Made-up examples, so visitors can try the tools before real sellers join.
export const SAMPLES = [
  {id: 's1', title: 'Nepal travel website', platform: 'Website', country: 'Nepal', category: 'Travel', audience: 4200, profit: 6, price: 85, currency: 'USD', about: 'Trekking guides and permit checklists. Includes the domain, 60 articles and the photo library.'},
  {id: 's2', title: 'Entertainment creator business', platform: 'YouTube', country: 'USA', category: 'Entertainment', audience: 25000, profit: 9, price: 149, currency: 'USD', about: 'Short comedy videos with an editing template pack and a sponsor contact list.'},
  {id: 's3', title: 'Lifestyle creator business', platform: 'TikTok', country: 'France', category: 'Lifestyle', audience: 10768, profit: null, price: 42.35, currency: 'USD', about: 'Daily routine and home videos, with the original video files.'},
  {id: 's4', title: 'Small shop accounting template', platform: 'Digital product', country: 'Nepal', category: 'Business', audience: 0, profit: 900, price: 12000, currency: 'NPR', about: 'Spreadsheet for sales, stock and credit customers, with a short setup guide and resale rights.'},
  {id: 's5', title: 'Recipe blog with newsletter', platform: 'Website', country: 'Nepal', category: 'Food', audience: 7800, profit: 2400, price: 65000, currency: 'NPR', about: 'Home cooking blog with 120 recipes and a reader newsletter.'},
  {id: 's6', title: 'Interview practice question pack', platform: 'Digital product', country: 'USA', category: 'Education', audience: 350, profit: 14, price: 210, currency: 'USD', about: 'Question and answer pack with editable source files and the sales page.'}
];
const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const num = v => v === '' || v == null ? NaN : Number(v);
const own = (o, k) => o != null && Object.hasOwn(o, k);
export const validPrice = n => Number.isFinite(n) && n >= 0.01 && n <= MAX_PRICE && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
// Returns a clean listing, or null when a required part is missing or out of range.
export function readListing(x, id = x?.id) {
  if (!x || typeof x !== 'object' || typeof id !== 'string' || !/^[a-z0-9-]{1,50}$/i.test(id)) return null;
  const title = text(x.title, 100), category = text(x.category, 60), country = text(x.country, 60), price = num(x.price), audience = x.audience === '' || x.audience == null ? 0 : Number(x.audience), profit = num(x.profit);
  if (!title || !category || !country || !PLATFORMS.includes(x.platform) || !CURRENCIES.includes(x.currency) || !validPrice(price)) return null;
  if (!Number.isInteger(audience) || audience < 0 || audience > 1e9) return null;
  return {id, title, platform: x.platform, country, category, audience, profit: Number.isFinite(profit) && profit >= 0 && profit <= MAX_PRICE ? profit : null, price, currency: x.currency, about: text(x.about, 1000)};
}
export const emptyState = () => ({version: 1, saved: [], compare: [], offers: {}, drafts: [], checks: {}, show: '', fx: null});
// Reads saved data or a backup file. Anything damaged is left out and counted, so one bad row never loses the rest.
export function readState(raw) {
  const x = typeof raw === 'string' ? JSON.parse(raw) : raw, out = emptyState(); let dropped = 0;
  if (!x || typeof x !== 'object' || x.version !== 1) throw Error('Not a PrazMarket file');
  const drafts = Array.isArray(x.drafts) ? x.drafts : [], ids = new Set(SAMPLES.map(s => s.id));
  for (const d of drafts) { const l = readListing(d); if (!l || ids.has(l.id) || out.drafts.length >= MAX_DRAFTS) { dropped++; continue; } ids.add(l.id); out.drafts.push(l); }
  const known = new Set(SAMPLES.map(s => s.id)), list = v => [...new Set(Array.isArray(v) ? v : [])].filter(id => known.has(id));
  out.saved = list(x.saved); out.compare = list(x.compare).slice(0, MAX_COMPARE);
  for (const id of known) {
    if (own(x.offers, id)) { const o = x.offers[id]; if (o && validPrice(Number(o.amount))) out.offers[id] = {amount: Number(o.amount), note: text(o.note, 500)}; else dropped++; }
    if (own(x.checks, id) && Array.isArray(x.checks[id])) out.checks[id] = [...new Set(x.checks[id])].filter(k => typeof k === 'string' && k.length <= 20);
  }
  out.show = CURRENCIES.includes(x.show) ? x.show : ''; const fx = Number(x.fx); out.fx = fx > 0 && fx <= 1e5 ? fx : null;
  return {state: out, dropped};
}
// Money in another currency, or null when the rate is not known.
export function convert(amount, from, to, fx) {
  if (from === to) return amount;
  if (!(fx > 0)) return null;
  return from === 'USD' ? amount * fx : amount / fx;
}
export const earnBack = x => x.profit > 0 ? x.price / x.profit : null;
export const perThousand = x => x.audience > 0 ? x.price / x.audience * 1000 : null;
// Price limits and price sorting use one currency. Listings that cannot be converted go last, never to a wrong place.
export function browse(rows, f = {}, fx = null) {
  const unit = f.unit || 'USD', price = x => convert(x.price, x.currency, unit, fx), words = text(f.q, 100).toLowerCase().split(/\s+/).filter(Boolean);
  const min = num(f.min), max = num(f.max), limited = Number.isFinite(min) || Number.isFinite(max);
  const out = rows.filter(x => {
    const hay = [x.title, x.category, x.country, x.platform, x.about].join(' ').toLowerCase(), p = price(x);
    return words.every(w => hay.includes(w)) && (!f.platform || x.platform === f.platform) && (!f.country || x.country === f.country) && (!f.category || x.category === f.category)
      && (!limited || (p != null && !(p < min) && !(p > max))) && (!f.earning || x.profit > 0);
  });
  const by = {low: price, high: x => price(x) == null ? null : -price(x), audience: x => -x.audience, payback: earnBack}[f.sort];
  return by ? out.map(x => [by(x), x]).sort((a, b) => a[0] == null ? (b[0] == null ? 0 : 1) : b[0] == null ? -1 : a[0] - b[0]).map(v => v[1]) : out;
}
export function valuation(profit, low, high) {
  if (![profit, low, high].every(n => Number.isFinite(n) && n > 0) || low > high) return null;
  return {low: profit * low, high: profit * high};
}
// The buyer pays the price plus costs. The seller receives the price less the payment fee and tax on the profit.
export function dealCost({price, buyerFee = 0, extra = 0, sellerFee = 0, cost = 0, tax = 0}) {
  if (!(price > 0) || [buyerFee, sellerFee, tax].some(n => !(n >= 0 && n <= 100)) || [extra, cost].some(n => !(n >= 0))) return null;
  const pays = price * (1 + buyerFee / 100) + extra, fee = price * sellerFee / 100, taxed = Math.max(0, price - fee - cost) * tax / 100;
  return {pays, fee, tax: taxed, receives: price - fee - taxed};
}
export function listingScore(x) {
  const tests = [
    [x.title?.trim().length >= 15, 15, 'Use a title of at least 15 letters that says what is for sale.'],
    [x.about?.trim().length >= 80, 25, 'Describe what the buyer gets in at least 80 letters.'],
    [/includ|with |comes|files|domain/i.test(x.about || ''), 15, 'Say what is included, such as files, the domain or a guide.'],
    [x.profit != null, 25, 'Add the average monthly profit, even if it is 0.'],
    [x.audience > 0, 10, 'Add the audience size, such as monthly visitors or followers.'],
    [x.price > 0, 10, 'Set an asking price.']
  ];
  return {score: tests.reduce((s, t) => s + (t[0] ? t[1] : 0), 0), tips: tests.filter(t => !t[0]).map(t => t[2])};
}
const COMMON = [['identity', 'I know who the seller is and have spoken to them.'], ['owner', 'The seller proved they own it.'], ['income', 'I saw income records, not only screenshots.'], ['written', 'We wrote down the price, what is included and the handover date.'], ['payment', 'I know how to get my money back if the handover fails.']];
const EXTRA = {
  Website: [['domain', 'The domain can move to my own registrar account.'], ['traffic', 'I looked at the visitor numbers inside the analytics account.'], ['content', 'The seller owns the articles and pictures.']],
  'Digital product': [['rights', 'I get written rights to use and resell it.'], ['source', 'The editable source files are included.'], ['copy', 'I checked that it is not copied from someone else.']],
  TikTok: [['permission', 'TikTok gave written permission for this account to change hands.'], ['content', 'The seller owns the videos and music rights.']],
  YouTube: [['permission', 'I read YouTube\'s current rules on changing channel owners.'], ['strikes', 'The channel has no copyright or policy strikes.'], ['content', 'The seller owns the videos and music rights.']]
};
export const checklist = platform => [...COMMON, ...(EXTRA[platform] || [])];
export const RULES = {
  TikTok: 'TikTok\'s terms do not allow giving an account to someone else without its permission. The account could be closed after a sale.',
  YouTube: 'Check YouTube\'s current rules before you agree to a channel sale. Never share a Google password.'
};
export function listingText(x, money) {
  return [x.title, x.platform + ' · ' + x.category + ' · ' + x.country, 'Asking price: ' + money(x.price, x.currency), x.profit != null ? 'Average monthly profit: ' + money(x.profit, x.currency) : '', x.audience ? 'Audience: ' + x.audience.toLocaleString('en-IN') : '', x.about].filter(Boolean).join('\n');
}
