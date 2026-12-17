// Shared NEPSE fee and tax rules, used by the share-market tools.
// Keep these in step with apps/nepse-calculator/index.html when rates change.
window.NEPSE = (function () {
  // Broker commission tiers [upper limit of trade value in Rs, rate]
  const tiers = [[50000, .0036], [500000, .0033], [2000000, .0031], [10000000, .0027], [Infinity, .0024]];
  const tierNames = ['Up to Rs 50,000', 'Rs 50,001 to 5 lakh', 'Rs 5 lakh to 20 lakh', 'Rs 20 lakh to 1 crore', 'Above Rs 1 crore'];
  const MIN_COMMISSION = 10, SEBON = .00015, DP = 25;
  // Capital gains tax for individuals from 22 Sep 2026
  const CGT_SHORT = .05, CGT_LONG = .0375, LONG_DAYS = 365;
  const r2 = x => Math.round(x * 100) / 100;
  const tierIndex = v => tiers.findIndex(t => v <= t[0]);
  const commission = v => v <= 0 ? 0 : r2(Math.max(MIN_COMMISSION, v * tiers[tierIndex(v)][1]));
  const sebon = v => r2(v * SEBON);
  const cgtRate = days => days > LONG_DAYS ? CGT_LONG : CGT_SHORT;
  const buy = (q, p, dp = DP) => { const v = q * p, c = commission(v), s = sebon(v), d = q ? dp : 0; return { value: v, commission: c, sebon: s, dp: d, total: r2(v + c + s + d) } };
  const sell = (q, p, dp = DP) => { const v = q * p, c = commission(v), s = sebon(v), d = q ? dp : 0; return { value: v, commission: c, sebon: s, dp: d, receivable: r2(v - c - s - d) } };
  const fmt = x => 'Rs ' + (x < 0 ? '−' : '') + Math.abs(x).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return { tiers, tierNames, MIN_COMMISSION, SEBON, DP, CGT_SHORT, CGT_LONG, LONG_DAYS, r2, tierIndex, commission, sebon, cgtRate, buy, sell, fmt };
})();
