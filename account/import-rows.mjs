// Turns the rows of a Mero Share, broker or spreadsheet file into transactions to review. No page or network access.
import {arrange,ledger,units} from '../js/share-lots.mjs?v=2';
const COLUMNS={
 symbol:/^(scrip|symbol|stock|ticker|script|stock symbol|scrip name|security)$/,date:/^(transaction date|trade date|date|business date|txn date|transaction_date|trade_date)$/,
 credit:/^credit quantity$/,debit:/^debit quantity$/,balance:/^balance after transaction$/,note:/^(history description|description|remarks?)$/,
 kind:/^(type|kind|side|transaction type|transaction|action|buy ?\/ ?sell|b\/s)$/,qty:/^(quantity|qty|units?|shares|kitta|quantity_decimal)$/,
 price:/^(price|rate|unit price|price per share|cost per share|trade price|unit_price_decimal)$/,fee:/^(fees?|charges?|commission|total charges|fees and tax paid|fee_decimal)$/};
export const NAMES={symbol:'Stock',date:'Date',kind:'Buy or sell',qty:'Shares',price:'Price per share',fee:'Fees'};
const clean=s=>String(s??'').trim(),number=s=>{const t=clean(s).replace(/,/g,'').replace(/^(rs\.?|npr|usd|\$)\s*/i,'');return /^\d+(\.\d+)?$/.test(t)?t.replace(/^0+(?=\d)/,'').replace(/(\.\d{8})\d+$/,'$1').replace(/\.0*$|(\.\d*?)0+$/,'$1'):t===''||t==='-'?'0':null;};
// The first row that names its columns. Statements often start with a title or an account name.
export function findColumns(table){
 for(let i=0;i<Math.min(table.length,20);i++){
  const map={};table[i].forEach((h,c)=>{const name=clean(h).toLowerCase().replace(/\s+/g,' ').replace(/ ?\((npr|rs\.?)\)$/,'');for(const k in COLUMNS)if(!(k in map)&&COLUMNS[k].test(name)){map[k]=c;break;}});
  if('symbol' in map&&('qty' in map||'credit' in map&&'debit' in map))return {row:i,map,mero:'credit' in map&&'debit' in map&&'date' in map};
 }
 const row=table.findIndex(r=>r.filter(clean).length>=3);return {row:Math.max(row,0),map:{},mero:false};
}
// Which way round 03/04/2026 is, worked out from the other dates in the file. Null when the file does not say.
export function dayFirst(list){let first=false,second=false;for(const s of list){const m=/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}/.exec(clean(s));if(m){if(+m[1]>12)first=true;if(+m[2]>12)second=true;}else if(/^\d/.test(clean(s)))continue;}return first===second?null:first;}
export function readDate(s,first){
 const t=clean(s);let m=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t),y,mo,d;
 if(m)[,y,mo,d]=m;else if((m=/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(t)))[y,mo,d]=first?[m[3],m[2],m[1]]:[m[3],m[1],m[2]];else return null;
 if(+y>=2050)return null; // A Nepali (BS) year
 const iso=y+'-'+mo.padStart(2,'0')+'-'+d.padStart(2,'0'),day=new Date(iso+'T00:00:00Z');return Number.isFinite(day.getTime())&&day.toISOString().slice(0,10)===iso?iso:null;
}
function meroKind(text,credit){
 const t=text.toUpperCase();
 if(!credit)return /^ON-DR/.test(t)?['SELL',null,'']:['SELL',null,/MERGER/.test(t)?'Shares left in a merger, not a sale. Enter the price to count them at.':'Shares left your account, but this may not be a sale.'];
 if(/BONUS/.test(t))return ['BONUS','0',''];
 if(/RIGHT/.test(t))return ['RIGHTS','face','Rights price taken as face value'];
 if(/INITIAL PUBLIC|\bIPO\b/.test(t))return ['BUY','face','IPO price taken as face value'];
 if(/^ON-CR/.test(t))return ['BUY',null,''];
 return ['BUY',null,/MERGER/.test(t)?'Shares received in a merger':'Shares came into your account, but this may not be a purchase'];
}
function wordKind(s){const t=clean(s).toLowerCase();return /bonus/.test(t)?'BONUS':/right/.test(t)?'RIGHTS':/dividend/.test(t)?'CASH_DIVIDEND':/^s$|sell|sale|sold/.test(t)?'SELL':/^b$|buy|bought|purchase|ipo|fpo/.test(t)?'BUY':null;}
// Returns {rows, problems, balances}. A row without a price has price null, for the person to fill in.
export function toRows(table,{row,map,mero},{first=null,today,face=()=>100}){
 const rows=[],problems=[],balances=new Map();
 table.slice(row+1).forEach((r,i)=>{
  const get=k=>k in map?clean(r[map[k]]):'',line=row+i+2,symbol=get('symbol').toUpperCase();
  if(!symbol||/^(grand )?total\b/i.test(symbol)||!get('date')&&!get('qty')&&!get('credit')&&!get('debit'))return;
  const bad=why=>problems.push({line,symbol,why});
  if(!/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(symbol))return bad('the stock symbol is not one we know how to read');
  const date=readDate(get('date'),first);if(!date)return bad(/^20[5-9]\d/.test(get('date'))?'it uses a Nepali date':'the date could not be read');
  if(date>today)return bad('the date is in the future');
  let kind,price=null,fee='0',qty,note='',estimate=false;
  if(mero){
   const credit=number(get('credit')),debit=number(get('debit'));if(credit===null||debit===null||(credit==='0')===(debit==='0'))return bad('the share count could not be read');
   const plus=credit!=='0';qty=plus?credit:debit;[kind,price,note]=meroKind(get('note'),plus);if(price==='face')price=String(face(symbol));estimate=price===null;
   const b=number(get('balance'));if(b!==null&&get('balance')){const now=balances.get(symbol);if(!now||date>now.date)balances.set(symbol,{date,any:new Set([b])});else if(date===now.date)now.any.add(b);}
  }else{
   kind='kind' in map?wordKind(get('kind')):'BUY';if(!kind)return bad('"'+get('kind').slice(0,30)+'" is not a type we know');
   qty=number(get('qty'));if(qty===null||qty==='0')return bad('the share count could not be read');
   const p=number(get('price'));if(p===null)return bad('the price could not be read');price=kind==='BONUS'?'0':p==='0'?null:p;
   const f=number(get('fee'));if(f===null)return bad('the fee could not be read');fee=f;
  }
  if(!(units(qty)>0n)||qty.split('.')[0].length>7)return bad('the share count could not be read');
  rows.push({symbol,kind,qty,price,fee,date,note,text:mero?get('note'):'',estimate,use:true,same:false});
 });
 return {rows,problems,balances};
}
export const transaction=(r,currency)=>({symbol:r.symbol,kind:r.kind,quantity_decimal:r.qty,unit_price_decimal:r.price??'1',fee_decimal:r.fee,currency,trade_date:r.date});
// Rows already in the portfolio: same stock, type and shares within a few days, because Mero Share can show the day shares moved and not the day of the trade.
export function markSame(rows,saved){
 const left=[...saved];for(const r of rows)r.same=false;
 for(const days of [0,5])for(const r of rows){if(r.same)continue;const i=left.findIndex(t=>t.symbol===r.symbol&&t.kind===r.kind&&units(t.quantity_decimal)===units(r.qty)&&Math.abs(Date.parse(t.trade_date)-Date.parse(r.date))<=days*864e5);if(i>=0){r.same=true;left.splice(i,1);}}
 return left; // What the portfolio has and the file does not
}
// What the portfolio would hold after the import, stock by stock. Dividends are always kept, because Mero Share does not list them.
export function plan(rows,saved,currency,replace){
 const chosen=rows.filter(r=>r.use),names=new Set(chosen.map(r=>r.symbol)),wrong=new Map(),held=new Map();
 for(const symbol of names){
  const next=[...saved.filter(t=>t.symbol===symbol&&(!replace||t.kind==='CASH_DIVIDEND')),...chosen.filter(r=>r.symbol===symbol).map(r=>transaction(r,currency))],p=arrange(next).problem;
  if(p)wrong.set(symbol,p);else held.set(symbol,ledger(next,currency)?.holdings.get(symbol)?.q??0);
 }
 return {chosen,wrong,held,missing:chosen.filter(r=>r.price===null)};
}
// Whole stocks together, at most this many rows in one request, so each request is complete by itself.
export function batches(rows,size=250){
 const by=new Map(),out=[];for(const r of rows)by.has(r.symbol)?by.get(r.symbol).push(r):by.set(r.symbol,[r]);
 for(const list of by.values()){if(list.length>size)return null;const last=out.at(-1);last&&last.length+list.length<=size?last.push(...list):out.push([...list]);}
 return out;
}
// The closing price on that day, or on the last trading day before it in the same or the previous month.
export function closing(files,symbol,date){let price=null;for(const f of files)for(const r of [...(f?.series?.[symbol]||[])].sort((a,b)=>a[0]-b[0]))if(f.dates[r[0]]<=date&&r[1]>0)price=r[1];return price;}
