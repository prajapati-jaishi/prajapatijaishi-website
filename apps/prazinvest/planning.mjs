// Scenario calculator: hypothetical end-of-month contributions; no quotes or account data required.
export function compoundProjection({principal, monthly, annualRate, years}) {
  if (![principal,monthly,annualRate,years].every(Number.isFinite) ||
      principal<0 || principal>1e9 || monthly<0 || monthly>1e7 ||
      annualRate< -50 || annualRate>50 || !Number.isInteger(years) || years<1 || years>50)
    throw new RangeError('Enter valid amounts, an annual rate from −50% to 50%, and 1–50 whole years.');
  const rate=annualRate/1200, result=[];
  let balance=principal;
  for(let m=1;m<=years*12;m++){
    balance=balance*(1+rate)+monthly;
    if(m%12===0){const contributed=principal+monthly*m;result.push({year:m/12,contributed,balance,growth:balance-contributed});}
  }
  return result;
}
// Equal-sized tiles, sorted by turnover, from actual last-session quotes only.
// Missing percentage, no trade, or no timestamp must never paint a fabricated zero.
export function marketHeatmap(rows,limit=60){
  return rows.filter(r=>r.fresh&&r.hasPct&&r.turnover>0&&Number.isFinite(r.pct)&&Number.isFinite(r.turnover)&&/^\d{4}-\d{2}-\d{2}/.test(r.stamp||''))
    .sort((a,b)=>b.turnover-a.turnover||a.symbol.localeCompare(b.symbol))
    .slice(0,Math.max(0,Math.min(100,limit)))
    .map(r=>({symbol:r.symbol,pct:r.pct,turnover:r.turnover,sector:r.sector,stamp:r.stamp,tone:r.pct>0?'up':r.pct<0?'down':'flat'}));
}
