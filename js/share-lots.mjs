// Cost and profit rules for bonus and rights shares, used by the device portfolio and account portfolios.
// Cost is the money actually paid: bonus shares add units at no cost (only any tax paid is added),
// rights shares add units at their issue price. Mero Share's tax WACC values bonus shares at face value instead.
const cost = n => Number.isFinite(n) && n >= 0 && n <= 1e9;

export function validAction(a) {
  return !!a && (a.kind === 'BONUS' || a.kind === 'RIGHTS') && Number.isInteger(a.qty) && a.qty > 0 && a.qty <= 1e9 &&
    cost(a.fee) && cost(a.price) && (a.kind === 'BONUS' ? a.price === 0 : a.price > 0);
}

// Units and average cost after adding bonus and rights shares to the shares first bought.
export function applyActions(base, actions) {
  let qty = base.qty, total = base.qty * base.buy;
  for (const a of actions) { qty += a.qty; total += a.qty * a.price + a.fee; }
  return { qty, buy: total / qty };
}

// Whole shares from an announced percentage; fractions are dropped.
export const sharesFromPercent = (held, percent) => Math.floor(held * percent / 100 + 1e-9);

// ---------- Dated transactions ----------
// Exact quantities: whole units of 0.00000001, so sums never drift. Null when the text is not a plain decimal.
export function units(s) {
  const m = /^(\d{1,12})(?:\.(\d{1,8}))?$/.exec(String(s));
  return m ? BigInt(m[1]) * 100000000n + BigInt((m[2] || '').padEnd(8, '0')) : null;
}
const ADDS = {BUY: 0, RIGHTS: 1, BONUS: 2};
const sum = list => list.reduce((n, t) => n + units(t.quantity_decimal), 0n);

// Puts transactions in the order they are counted and checks that they fit together.
// On one day, sales use the shares already held, and purchases of that day are counted first only when those are not enough.
// Returns {rows} or {problem: the first transaction that does not fit}.
export function arrange(list) {
  const days = new Map(), held = new Map(), rows = [];
  for (const t of list) {
    if (!t.symbol || !t.trade_date || !(t.kind in ADDS || t.kind === 'SELL' || t.kind === 'CASH_DIVIDEND') || !(units(t.quantity_decimal) > 0n)) return {problem: t};
    const key = t.trade_date + '|' + t.symbol;
    days.has(key) ? days.get(key).push(t) : days.set(key, [t]);
  }
  for (const key of [...days.keys()].sort()) {
    const day = days.get(key), {symbol} = day[0], sells = day.filter(t => t.kind === 'SELL'), paid = day.filter(t => t.kind === 'CASH_DIVIDEND');
    const adds = day.filter(t => t.kind in ADDS).sort((a, b) => ADDS[a.kind] - ADDS[b.kind]);
    let have = held.get(symbol);
    const sold = sum(sells), first = have !== undefined && have >= sold;
    if (have === undefined && (!adds.length || adds[0].kind === 'BONUS')) return {problem: day[0]}; // The shares that earned or were sold are missing.
    have = (have ?? 0n) + sum(adds) - sold;
    if (have < 0n) return {problem: sells[0]};
    held.set(symbol, have);
    rows.push(...(first ? [...sells, ...adds] : [...adds, ...sells]), ...paid);
  }
  return {rows};
}

// Weighted-average ledger from account transactions. Returns null when the history cannot give a reliable cost.
// Cash dividends are income: quantity is the shares paid on, price the cash per share, and fee the tax taken.
export function ledger(list, currency) {
  if (list.some(t => t.currency !== currency)) return null;
  const {rows} = arrange(list); if (!rows) return null;
  const book = new Map(), gains = new Map();
  let realized = 0, dividends = 0;
  for (const t of rows) {
    const n = units(t.quantity_decimal), q = Number(n) / 1e8, p = Number(t.unit_price_decimal), f = Number(t.fee_decimal);
    if (!Number.isFinite(q * p + f) || p < 0 || f < 0) return null;
    const h = book.get(t.symbol) || {n: 0n, cost: 0};
    if (t.kind === 'CASH_DIVIDEND') dividends += q * p - f;
    else if (t.kind === 'SELL') {
      const basis = h.cost * q / (Number(h.n) / 1e8), gain = q * p - f - basis;
      realized += gain; gains.set(t.id, gain);
      h.n -= n; h.cost = h.n ? h.cost - basis : 0;
    } else { h.n += n; h.cost += (t.kind === 'BONUS' ? 0 : q * p) + f; }
    book.set(t.symbol, h);
  }
  return {holdings: new Map([...book].map(([symbol, h]) => [symbol, {q: Number(h.n) / 1e8, cost: h.cost}])), realized, dividends, gains};
}
