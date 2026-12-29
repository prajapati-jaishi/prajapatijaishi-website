// Reads the shares someone holds now, from pasted or typed text or a CSV file, and turns them into dated purchases. No page or network access.
import {parseCsv} from '../apps/prazinvest/core.mjs?v=2';
import {units,ledger} from '../js/share-lots.mjs?v=2';
export const LIMIT=250;
const SYMBOL=/^[A-Z0-9][A-Z0-9.-]{0,19}$/,WORDS=/^(LTP|WACC|NPR|RS\.?|CSV|PDF|SN|S\.N\.?|NO\.?|TOTAL|SCRIP|SYMBOL|STOCK|SHARES?|BALANCE|QTY|QUANTITY|KITTA|UNITS?|PRICE|COST|RATE|VALUE)$/;
const COLUMNS={symbol:/^(scrip|scrip name|symbol|stock|stock symbol|ticker)$/,qty:/^(current balance|total quantity|quantity|qty|shares|units?|kitta)$/,cost:/^(wacc|wacc rate|average cost|avg\.? cost|average price|cost per share|buy price|purchase price)( ?\((npr|rs\.?)\))?$/};
// A number as plain text with at most 8 decimals, or null.
export function amount(s){const t=String(s??'').trim().replace(/^(rs\.?|npr)\s*/i,'').replace(/,/g,'');if(!/^\d{1,12}(\.\d+)?$/.test(t))return null;const v=t.replace(/^0+(?=\d)/,'').replace(/(\.\d{8})\d+$/,'$1').replace(/\.0+$|(\.\d*?[1-9])0+$/,'$1');return v==='0'?null:v;}
const shares=s=>{const v=amount(s);return v&&v.split('.')[0].length<=7?v:null;};
// A table that names its columns. Returns null when no line does.
function table(rows){
 for(let i=0;i<Math.min(rows.length,20);i++){
  const map={};rows[i].forEach((h,c)=>{const name=h.trim().toLowerCase().replace(/\s+/g,' ');for(const k in COLUMNS)if(!(k in map)&&COLUMNS[k].test(name))map[k]=c;});
  if('symbol' in map&&('qty' in map||'cost' in map))return rows.slice(i+1).map(r=>({symbol:(r[map.symbol]||'').trim().toUpperCase(),qty:'qty' in map?shares(r[map.qty]):undefined,cost:'cost' in map?amount(r[map.cost]):null})).filter(r=>SYMBOL.test(r.symbol)&&!WORDS.test(r.symbol));
 }
 return null;
}
// Text without column names: "NABIL 120", "NABIL 120 450" with a cost, or cells copied from a page, where a stock is followed by its shares.
function words(text,known){
 const out=[];let open=null;const add=(symbol,qty,cost=null)=>out.push({symbol,qty,cost});
 for(const line of text.split('\n')){
  // NABIL,120,450 is shares and cost, not 120,450 shares.
  const typed=/^\s*([A-Za-z][A-Za-z0-9.-]*)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*$/.exec(line)||/^\s*([A-Za-z][A-Za-z0-9.-]*)\s*(?:[,:=-]\s*|\s)\s*([\d,]*\.?\d+)(?:(?:\s*,\s+|\s+)([\d,]*\.?\d+))?\s*$/.exec(line);
  if(typed&&!WORDS.test(typed[1].toUpperCase())){add(typed[1].toUpperCase(),shares(typed[2]),amount(typed[3]));open=null;continue;}
  for(const w of line.split(/[\s|]+/)){
   if(open&&/^[\d,]*\.?\d+$/.test(w)){add(open,shares(w));open=null;}
   else if(/^[A-Z][A-Z0-9.-]+$/.test(w)&&!WORDS.test(w)&&(!known?.size||known.has(w)||/^[A-Z0-9]+$/.test(w)))open=w;
   else if(open&&/[A-Za-z]/.test(w))open=null;
  }
 }
 return out;
}
// Returns {rows:[{symbol,qty,cost}],bad:[symbols]}. qty is missing when a list has only costs.
export function readShares(text,known){
 const s=String(text).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');if(s.length>1e6)throw Error('That is too long to be a list of shares.');
 let list=null;for(const rows of [()=>s.split('\n').map(l=>l.split('\t')),()=>parseCsv(s)]){try{list=table(rows());}catch{}if(list?.length)break;}
 if(!list?.length)list=words(s,known);
 const by=new Map(),bad=new Set();for(const r of list){if(r.qty===null){if(!by.has(r.symbol))bad.add(r.symbol);continue;}by.set(r.symbol,r);bad.delete(r.symbol);}
 return {rows:[...by.values()],bad:[...bad]};
}
// Adds what was just read to the list being checked. A list of costs only fills in the costs.
export function merge(draft,rows){
 const by=new Map(draft.map(r=>[r.symbol,r]));let costs=0,extra=0;
 for(const r of rows){const had=by.get(r.symbol);if(r.qty===undefined){if(had&&r.cost){had.cost=r.cost;had.guess=false;costs++;}else extra++;continue;}
  if(had){had.qty=r.qty;if(r.cost){had.cost=r.cost;had.guess=false;}}else by.set(r.symbol,{symbol:r.symbol,qty:r.qty,cost:r.cost,guess:false,use:true});}
 return {draft:[...by.values()],costs,extra};
}
const text=u=>{const s=u.toString().padStart(9,'0');return (s.slice(0,-8)+'.'+s.slice(-8)).replace(/\.?0+$/,'');};
// Compares the list with the portfolio. Only shares that are not there yet are added; nothing already saved is changed.
export function compare(draft,saved,currency){
 const book=ledger(saved,currency);
 return draft.map(r=>{
  const held=book?.holdings.get(r.symbol)?.q??0,has=saved.some(t=>t.symbol===r.symbol);
  if(!has)return {...r,state:'new',add:r.qty};
  if(!book)return {...r,state:'stuck',add:null};
  const now=units(held.toFixed(8)),want=units(r.qty);
  return want===now?{...r,state:'same',add:null,held}:want<now?{...r,state:'fewer',add:null,held}:{...r,state:'more',add:text(want-now),held};
 });
}
export const purchase=(r,date,currency)=>({symbol:r.symbol,kind:'BUY',quantity_decimal:r.add,unit_price_decimal:r.cost,fee_decimal:'0',currency,trade_date:date});
// The last closing price of every stock in the monthly files, oldest file first.
export function lastPrices(files){const out=new Map();for(const f of files)for(const [s,list] of Object.entries(f?.series||{})){let at=-1;for(const [i,p] of list)if(i>at&&p>0){at=i;out.set(s,p);}}return out;}
