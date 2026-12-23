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

// Weighted-average ledger from account transactions. Returns null when the history cannot give a reliable cost.
export function ledger(rows, currency) {
  const holdings = new Map(), sides = new Map();
  let realized = 0;
  const order = (a, b) => String(a.trade_date).localeCompare(String(b.trade_date)) || (a.kind === 'BONUS') - (b.kind === 'BONUS');
  for (const t of [...rows].sort(order)) {
    const q = Number(t.quantity_decimal), p = Number(t.unit_price_decimal), f = Number(t.fee_decimal);
    if (!t.symbol || !t.trade_date || t.currency !== currency || !['BUY', 'SELL', 'BONUS', 'RIGHTS'].includes(t.kind) ||
      !Number.isFinite(q * p + f) || q <= 0 || p < 0 || f < 0) return null;
    // Adding and selling the same stock on one day is ambiguous: the order changes the average cost.
    const day = t.symbol + '|' + t.trade_date, side = t.kind === 'SELL' ? 'SELL' : 'ADD';
    if (sides.has(day) && sides.get(day) !== side) return null;
    sides.set(day, side);
    const h = holdings.get(t.symbol) || { q: 0, cost: 0 };
    if (side === 'ADD') {
      if (t.kind === 'BONUS' && !holdings.has(t.symbol)) return null; // The shares that earned it are missing.
      h.q += q; h.cost += (t.kind === 'BONUS' ? 0 : q * p) + f;
    } else {
      if (h.q <= 0 || q > h.q + 1e-8) return null;
      const basis = h.cost * q / h.q;
      realized += q * p - f - basis; h.q -= q; h.cost -= basis;
      if (h.q < 1e-8) { h.q = 0; h.cost = 0; }
    }
    holdings.set(t.symbol, h);
  }
  return { holdings, realized };
}
