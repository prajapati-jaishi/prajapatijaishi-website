// Guest holdings are snapshots, not fabricated transactions.
const keys={NEPAL:'sharehub-portfolio-v1',GLOBAL:'prazinvest-global-v1'};
const number=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e9;
export function previewHoldings(storage,market){
 if(!Object.hasOwn(keys,market))throw Error('Unknown market');
 const raw=storage.getItem(keys[market]);if(raw===null)return null;
 if(raw.length>65536)throw Error('Guest data too large');
 const parsed=JSON.parse(raw),rows=market==='NEPAL'?!Array.isArray(parsed)?null:parsed.filter(r=>r?.buy!==null):parsed?.rows; // Holdings without a purchase cost yet cannot be imported.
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
 validateHoldings(preview);const json=JSON.stringify(preview);
 if(new TextEncoder().encode(json).length>32768)throw Error('Snapshot too large');
 const id=await snapshotId(preview);
 try{await sync.saveApp(owner,'guest-holdings',id,null,preview);return {id,duplicate:false};}
 catch(e){if(e.status!==409)throw e;const prior=await sync.readApp(owner,'guest-holdings',id);if(!prior.record||JSON.stringify(JSON.parse(prior.record.data_json))!==json)throw e;return {id,duplicate:true};}
}

export function validateHoldings(x){
 const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(a=>Object.hasOwn(o,a));
 if(!exact(x,['version','market','holdings'])||x.version!==1||!Object.hasOwn(keys,x.market)||!Array.isArray(x.holdings)||!x.holdings.length||x.holdings.length>100)throw Error('Invalid snapshot');
 for(const h of x.holdings){
  if(!exact(h,['symbol','kind','currency','quantity','purchasePrice','referencePrice'])||typeof h.symbol!=='string'||!h.symbol.trim()||h.symbol.length>40||/[<>\x00-\x1f]/.test(h.symbol)||typeof h.kind!=='string'||!h.kind.trim()||h.kind.length>40||/[<>\x00-\x1f]/.test(h.kind)||!['USD','NPR'].includes(h.currency)||![h.quantity,h.purchasePrice,h.referencePrice].every(number)||h.quantity<=0||h.purchasePrice<=0)throw Error('Invalid holding');
  if(x.market==='NEPAL'&&(h.currency!=='NPR'||h.kind!=='Equity'||!Number.isInteger(h.quantity)||!/^[A-Z0-9_-]{1,20}$/.test(h.symbol)))throw Error('Invalid Nepal holding');
 }
 return x;
}
export async function snapshotId(x){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');}
