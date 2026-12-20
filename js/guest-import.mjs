// Guest holdings are snapshots, not fabricated transactions.
const keys={NEPAL:'sharehub-portfolio-v1',GLOBAL:'prazinvest-global-v1'};
const number=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e9;
export function previewHoldings(storage,market){
 if(!Object.hasOwn(keys,market))throw Error('Unknown market');
 const raw=storage.getItem(keys[market]);if(raw===null)return null;
 if(raw.length>65536)throw Error('Guest data too large');
 const parsed=JSON.parse(raw),rows=market==='NEPAL'?parsed:parsed?.rows;
 if(!Array.isArray(rows)||rows.length>100)throw Error('Invalid holdings');
 const holdings=rows.map(r=>{
  if(!r||typeof r.symbol!=='string'||!r.symbol.trim()||r.symbol.length>40||/[<>\x00-\x1f]/.test(r.symbol)||![r.qty,r.buy,r.price].every(number)||r.qty<=0||r.buy<=0)throw Error('Invalid holding');
  if(market==='NEPAL'&&(!/^[A-Z0-9_-]{1,20}$/.test(r.symbol)||!Number.isInteger(r.qty)))throw Error('Invalid Nepal holding');
  const currency=market==='NEPAL'?'NPR':r.currency;
  if(!['USD','NPR'].includes(currency))throw Error('Invalid currency');
  const kind=market==='NEPAL'?'Equity':r.kind;
  if(typeof kind!=='string'||!kind.trim()||kind.length>40||/[<>\x00-\x1f]/.test(kind))throw Error('Invalid asset type');
  return {symbol:r.symbol,kind,currency,quantity:r.qty,purchasePrice:r.buy,referencePrice:r.price};
 });
 return holdings.length?{version:1,market,holdings}:null;
}
export async function importHoldings(sync,owner,preview,consent){
 if(consent!==true||!preview?.holdings?.length)throw Error('Consent required');
 const json=JSON.stringify(preview);
 if(new TextEncoder().encode(json).length>32768)throw Error('Snapshot too large');
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json))),b=>b.toString(16).padStart(2,'0')).join('');
 try{await sync.saveApp(owner,'guest-holdings',id,null,preview);return {id,duplicate:false};}
 catch(e){if(e.status!==409)throw e;const prior=await sync.readApp(owner,'guest-holdings',id);if(!prior.record||JSON.stringify(JSON.parse(prior.record.data_json))!==json)throw e;return {id,duplicate:true};}
}
