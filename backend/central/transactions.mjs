import {id,plain,exact,bad,conflict,body,change} from './owned-write.mjs';
import {arrange} from '../../js/share-lots.mjs';
// Portfolio transactions: add one, add many at once, edit, delete. The history of a stock must always fit together
// (nothing sold before it is held), so each write checks the whole history of the stocks it touches, then saves only
// if that history is still the one it checked.
const FIELDS=['symbol','kind','quantity_decimal','unit_price_decimal','fee_decimal','currency','trade_date'];
export const MAX_ROWS=1000,MAX_IMPORT=300;
const decimal=s=>typeof s==='string'&&/^(0|[1-9][0-9]{0,11})(\.[0-9]{1,8})?$/.test(s);
const positive=s=>decimal(s)&&/[1-9]/.test(s);
const quantity=s=>positive(s)&&s.split('.')[0].length<=7;
const symbol=s=>typeof s==='string'&&/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(s);
// Nepal is ahead of UTC, so today there can already be tomorrow here.
const today=()=>new Date(Date.now()+345*6e4).toISOString().slice(0,10);
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s&&s<=today();
export const validRow=x=>exact(x,FIELDS)&&symbol(x.symbol)&&['BUY','SELL','BONUS','RIGHTS','CASH_DIVIDEND'].includes(x.kind)&&quantity(x.quantity_decimal)&&(x.kind==='BONUS'?x.unit_price_decimal==='0':positive(x.unit_price_decimal))&&decimal(x.fee_decimal)&&['NPR','USD'].includes(x.currency)&&date(x.trade_date);
const pick=x=>Object.fromEntries(FIELDS.map(k=>[k,x[k]]));
const same=(a,b)=>FIELDS.every(k=>a[k]===b[k]);
async function importKey(...parts){return 'import-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(parts)))),b=>b.toString(16).padStart(2,'0')).join('');}
// The history as one text value. A write repeats this query, so a change made meanwhile on another device stops it.
const HISTORY="(SELECT COALESCE(json_group_array(json_array(id,symbol,kind,quantity_decimal,unit_price_decimal,fee_decimal,currency,trade_date)),'[]') FROM (SELECT t.* FROM transactions t JOIN portfolios p ON p.id=t.portfolio_id WHERE p.id=? AND p.user_id=? AND t.symbol IN (SELECT value FROM json_each(?)) ORDER BY t.id))";
async function history(env,owner,portfolio,symbols){
 const args=[portfolio,owner,JSON.stringify([...new Set(symbols)])];
 const row=await env.INVEST.prepare('SELECT '+HISTORY+' AS h').bind(...args).first();
 if(typeof row?.h!=='string')throw Error('database unavailable');
 return {rows:JSON.parse(row.h).map(([id,...v])=>({id,...Object.fromEntries(FIELDS.map((k,i)=>[k,v[i]]))})),guard:HISTORY+'=?',args:[...args,row.h]};
}
// With replace, the stocks in rows lose their earlier transactions, except cash dividends, in the same database transaction.
async function insert(env,owner,portfolio,rows,replace=false){
 const h=await history(env,owner,portfolio,rows.map(r=>r.symbol)),saved=new Map(h.rows.map(r=>[r.id,r]));
 // A repeat of a request whose answer was lost: every row is already there, unchanged.
 if(rows.every(r=>saved.has(r.id)&&same(saved.get(r.id),r)))return 200;
 if(rows.some(r=>saved.has(r.id))||arrange([...(replace?h.rows.filter(r=>r.kind==='CASH_DIVIDEND'):h.rows),...rows]).problem)return 409;
 const old=replace?h.rows.filter(r=>r.kind!=='CASH_DIVIDEND').map(r=>r.id):[];
 const add= env.INVEST.prepare("INSERT INTO transactions(id,portfolio_id,symbol,kind,quantity_decimal,unit_price_decimal,fee_decimal,currency,trade_date) SELECT j.value->>'id',p.id,j.value->>'symbol',j.value->>'kind',j.value->>'quantity_decimal',j.value->>'unit_price_decimal',j.value->>'fee_decimal',j.value->>'currency',j.value->>'trade_date' FROM portfolios p, json_each(?) j WHERE p.id=? AND p.user_id=? AND p.currency=? AND (SELECT COUNT(*) FROM transactions WHERE portfolio_id=p.id)+?<=? AND "+h.guard).bind(JSON.stringify(rows),portfolio,owner,rows[0].currency,rows.length-old.length,MAX_ROWS,...h.args);
 // The new rows go in first, and the old ones go only if the new ones are there.
 const [r]=old.length?await env.INVEST.batch([add,env.INVEST.prepare('DELETE FROM transactions WHERE portfolio_id=? AND id IN (SELECT value FROM json_each(?)) AND EXISTS(SELECT 1 FROM transactions WHERE id=? AND portfolio_id=?)').bind(portfolio,JSON.stringify(old),rows[0].id,portfolio)]):[await add.run()];
 if(r.success!==true)throw Error('database unavailable');
 return r.meta?.changes>=rows.length?201:409;
}
export async function writeTransactions(env,owner,path,req){
 const p=path.split('/');
 if(p[2]!=='portfolios'||!id(p[3]))return null;
 const portfolio=p[3],add=p.length===5&&p[4]==='transactions',many=p.length===5&&p[4]==='import',one=p.length===7&&p[4]==='transactions'&&id(p[5])&&['edit','delete'].includes(p[6]);
 if(!add&&!many&&!one)return null;
 let x;try{x=await body(req);}catch{return bad();}
 if(!plain(x))return bad();
 if(add){
  const {import_id,...row}=x;
  if(!validRow(row)||(Object.hasOwn(x,'import_id')&&!id(import_id)))return bad();
  const key=import_id===undefined?crypto.randomUUID():await importKey(owner,portfolio,import_id),status=await insert(env,owner,portfolio,[{id:key,...pick(row)}]);
  return status===409?conflict():{status,data:{id:key}};
 }
 if(many){
  const {replace=false,...rest}=x;x=rest;
  if(typeof replace!=='boolean'||!exact(x,['import_id','rows'])||!id(x.import_id)||!Array.isArray(x.rows)||!x.rows.length||x.rows.length>MAX_IMPORT||!x.rows.every(validRow)||x.rows.some(r=>r.currency!==x.rows[0].currency))return bad();
  const base=await importKey(owner,portfolio,x.import_id),status=await insert(env,owner,portfolio,x.rows.map((r,i)=>({id:base+'-'+i,...pick(r)})),replace);
  return status===409?conflict():{status,data:{added:x.rows.length}};
 }
 // "before" is the transaction as the page showed it, so an older page cannot overwrite a newer change.
 const edit=p[6]==='edit',key=p[5];
 if(!exact(x,edit?['before','after']:['before'])||!exact(x.before,FIELDS)||!symbol(x.before.symbol)||(edit&&!validRow(x.after)))return bad();
 const h=await history(env,owner,portfolio,edit?[x.before.symbol,x.after.symbol]:[x.before.symbol]),now=h.rows.find(r=>r.id===key);
 if(!now||!same(now,x.before)||(edit&&x.after.currency!==now.currency))return conflict();
 const rest=h.rows.filter(r=>r!==now);
 if(arrange(edit?[...rest,x.after]:rest).problem)return conflict();
 const where=' WHERE id=? AND portfolio_id=? AND '+h.guard;
 const ok=edit?await change(env.INVEST,'UPDATE transactions SET symbol=?,kind=?,quantity_decimal=?,unit_price_decimal=?,fee_decimal=?,trade_date=?'+where,x.after.symbol,x.after.kind,x.after.quantity_decimal,x.after.unit_price_decimal,x.after.fee_decimal,x.after.trade_date,key,portfolio,...h.args):await change(env.INVEST,'DELETE FROM transactions'+where,key,portfolio,...h.args);
 return ok?{status:200,data:{ok:true}}:conflict();
}
