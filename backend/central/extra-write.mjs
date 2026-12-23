import {id,plain,exact,bad,conflict,body,change} from './owned-write.mjs';
const decimal=s=>typeof s==='string'&&/^(0|[1-9][0-9]{0,11})(\.[0-9]{1,8})?$/.test(s);
const positive=s=>decimal(s)&&/[1-9]/.test(s);
const quantity=s=>positive(s)&&s.split('.')[0].length<=7;
// Exact fixed-point integer units (8 fractional digits); bounded sums fit int64.
const units=s=>{const [a,b='']=s.split('.');return Number(BigInt(a)*100000000n+BigInt(b.padEnd(8,'0')));};
const sqlUnits="(CAST(CASE WHEN instr(quantity_decimal,'.')=0 THEN quantity_decimal ELSE substr(quantity_decimal,1,instr(quantity_decimal,'.')-1) END AS INTEGER)*100000000 + CASE WHEN instr(quantity_decimal,'.')=0 THEN 0 ELSE CAST(substr(substr(quantity_decimal,instr(quantity_decimal,'.')+1)||'00000000',1,8) AS INTEGER) END)";
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const result=(ok,data,status=200)=>ok?{status,data}:conflict();
export async function extraWrite(env,owner,path,req){
 const p=path.split('/');
 const pref=path==='/v1/preferences';
 const match=path==='/v1/matches';
 const tx=p.length===5&&p[2]==='portfolios'&&id(p[3])&&p[4]==='transactions';
 const watch=p.length===5&&p[2]==='portfolios'&&id(p[3])&&p[4]==='watchlist';
 const rename=p.length===5&&p[2]==='portfolios'&&id(p[3])&&p[4]==='rename';
 const del=p.length===6&&p[2]==='apps'&&id(p[3])&&id(p[4])&&p[5]==='delete';
 if(!pref&&!match&&!tx&&!watch&&!rename&&!del)return null;
 let x;try{x=await body(req);}catch{return bad();}
 if(pref){
  if(!exact(x,['data'])||!plain(x.data)||new TextEncoder().encode(JSON.stringify(x.data)).length>8192)return bad();
  return result(await change(env.USERS,'INSERT INTO preferences(user_id,settings_json) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET settings_json=excluded.settings_json',owner,JSON.stringify(x.data)),{ok:true});
 }
 if(match){
  if(!exact(x,['game_version','teams','settings'])||!['normal','3d'].includes(x.game_version)||!plain(x.teams)||!plain(x.settings))return bad();
  if(new TextEncoder().encode(JSON.stringify(x.teams)+JSON.stringify(x.settings)).length>32768)return bad();
  const key=crypto.randomUUID();
  return result(await change(env.CRICKET,"INSERT INTO matches(id,user_id,game_version,started_at,status,teams_json,settings_json) SELECT ?,?,?,?,'started',?,? WHERE (SELECT COUNT(*) FROM matches WHERE user_id=?)<100",key,owner,x.game_version,new Date().toISOString(),JSON.stringify(x.teams),JSON.stringify(x.settings),owner),{id:key},201);
 }
 if(rename){
  if(!exact(x,['name'])||typeof x.name!=='string'||!x.name.trim()||x.name.length>100)return bad();
  return result(await change(env.INVEST,'UPDATE portfolios SET name=? WHERE id=? AND user_id=?',x.name.trim(),p[3],owner),{ok:true});
 }
 if(del){
  if(!exact(x,['revision'])||!Number.isSafeInteger(x.revision)||x.revision<0)return bad();
  return result(await change(env.APPS,'DELETE FROM app_records WHERE user_id=? AND app_id=? AND record_id=? AND revision=?',owner,p[3],p[4],x.revision),{ok:true});
 }
 const symbol=s=>typeof s==='string'&&/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(s);
 if(watch){
  if(!exact(x,['symbol'])||!symbol(x.symbol))return bad();
  return result(await change(env.INVEST,'INSERT INTO watchlist(portfolio_id,symbol) SELECT id,? FROM portfolios WHERE id=? AND user_id=? AND (SELECT COUNT(*) FROM watchlist WHERE portfolio_id=?)<100 ON CONFLICT(portfolio_id,symbol) DO NOTHING',x.symbol,p[3],owner,p[3]),{ok:true},201);
 }
 const fields=['symbol','kind','quantity_decimal','unit_price_decimal','fee_decimal','currency','trade_date'];
 const imported=Object.hasOwn(x??{},'import_id');
 if(!exact(x,imported?[...fields,'import_id']:fields)||(imported&&!id(x.import_id))||!symbol(x.symbol)||!['BUY','SELL','BONUS','RIGHTS'].includes(x.kind)||!quantity(x.quantity_decimal)||!(x.kind==='BONUS'?x.unit_price_decimal==='0':positive(x.unit_price_decimal))||!decimal(x.fee_decimal)||!['NPR','USD'].includes(x.currency)||!date(x.trade_date)||x.trade_date>new Date().toISOString().slice(0,10))return bad();
 const key=imported?'import-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([owner,p[3],x.import_id])))),b=>b.toString(16).padStart(2,'0')).join(''):crypto.randomUUID();
 const guard=x.kind==='SELL'?" AND NOT EXISTS(SELECT 1 FROM transactions WHERE portfolio_id=? AND symbol=? AND (kind NOT IN ('BUY','SELL','BONUS','RIGHTS') OR trade_date>? OR length(CASE WHEN instr(quantity_decimal,'.')=0 THEN quantity_decimal ELSE substr(quantity_decimal,1,instr(quantity_decimal,'.')-1) END)>7 OR quantity_decimal GLOB '*[^0-9.]*' OR length(quantity_decimal)>16)) AND (SELECT COALESCE(SUM(CASE kind WHEN 'SELL' THEN -"+sqlUnits+" ELSE "+sqlUnits+" END),0) FROM transactions WHERE portfolio_id=? AND symbol=?)>=?":x.kind==='BONUS'?" AND EXISTS(SELECT 1 FROM transactions WHERE portfolio_id=? AND symbol=? AND kind IN ('BUY','RIGHTS') AND trade_date<=?)":"";
 const args=x.kind==='SELL'?[p[3],x.symbol,x.trade_date,p[3],x.symbol,units(x.quantity_decimal)]:x.kind==='BONUS'?[p[3],x.symbol,x.trade_date]:[];
 const inserted=await change(env.INVEST,'INSERT INTO transactions(id,portfolio_id,symbol,kind,quantity_decimal,unit_price_decimal,fee_decimal,currency,trade_date) SELECT ?,id,?,?,?,?,?,?,? FROM portfolios WHERE id=? AND user_id=? AND currency=? AND (SELECT COUNT(*) FROM transactions WHERE portfolio_id=?)<1000'+guard+' ON CONFLICT(id) DO NOTHING',key,x.symbol,x.kind,x.quantity_decimal,x.unit_price_decimal,x.fee_decimal,x.currency,x.trade_date,p[3],owner,x.currency,p[3],...args);
 if(inserted)return {status:201,data:{id:key}};
 if(imported){const prior=await env.INVEST.prepare('SELECT t.symbol,t.kind,t.quantity_decimal,t.unit_price_decimal,t.fee_decimal,t.currency,t.trade_date FROM transactions t JOIN portfolios p ON p.id=t.portfolio_id WHERE t.id=? AND p.id=? AND p.user_id=?').bind(key,p[3],owner).first();if(prior&&fields.every(k=>prior[k]===x[k]))return {status:200,data:{id:key}};}
 return conflict();
}
export async function auditWrite(env,owner,status){
 if(!env.AUDIT)return false;
 try{return await change(env.AUDIT,'INSERT INTO security_events(id,user_id,event_type) VALUES(?,?,?)',crypto.randomUUID(),owner,status<300?'write_success':status===409?'write_conflict':'write_rejected');}catch{return false;}
}
