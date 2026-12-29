// All owner IDs come from the authenticated server session, never request parameters.
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);
async function rows(db,sql,...args){const r=await db.prepare(sql).bind(...args).all();if(!Array.isArray(r.results))throw Error('database unavailable');return r.results;}
export async function ownedDetail(env,owner,path){
 const p=path.split('/');
 if(p[1]!=='v1')return null;
 if(path==='/v1/guest-holdings')return {records:await rows(env.APPS,"SELECT record_id,updated_at FROM app_records WHERE user_id=? AND app_id='guest-holdings' ORDER BY updated_at DESC LIMIT 100",owner)};
 if(p.length===5&&p[2]==='portfolios'&&validId(p[3])){
  const id=p[3],kind=p[4];
  const queries={
   transactions:'SELECT t.id,t.symbol,t.kind,t.quantity_decimal,t.unit_price_decimal,t.fee_decimal,t.currency,t.trade_date FROM transactions t JOIN portfolios p ON p.id=t.portfolio_id WHERE p.user_id=? AND p.id=? ORDER BY t.trade_date DESC,t.id LIMIT 1000',
   snapshots:'SELECT s.as_of,s.value_decimal,s.currency FROM snapshots s JOIN portfolios p ON p.id=s.portfolio_id WHERE p.user_id=? AND p.id=? ORDER BY s.as_of DESC LIMIT 100',
   watchlist:'SELECT w.symbol FROM watchlist w JOIN portfolios p ON p.id=w.portfolio_id WHERE p.user_id=? AND p.id=? ORDER BY w.symbol LIMIT 100'};
  if(!Object.hasOwn(queries,kind))return null;
  return {[kind]:await rows(env.INVEST,queries[kind],owner,id)};
 }
 if(p.length===5&&p[2]==='matches'&&validId(p[3])&&p[4]==='save'){
  const save=await env.CRICKET.prepare('SELECT s.revision,s.state_json,s.updated_at FROM saves s JOIN matches m ON m.id=s.match_id WHERE m.user_id=? AND m.id=?').bind(owner,p[3]).first();
  return {save:save||null};
 }
 if(p.length===5&&p[2]==='apps'&&validId(p[3])&&validId(p[4])){
  const record=await env.APPS.prepare('SELECT revision,data_json,updated_at FROM app_records WHERE user_id=? AND app_id=? AND record_id=?').bind(owner,p[3],p[4]).first();
  return {record:record||null};
 }
 if(path==='/v1/preferences'){
  const preferences=await env.USERS.prepare('SELECT settings_json FROM preferences WHERE user_id=?').bind(owner).first();
  return {preferences:preferences||null};
 }
 return null;
}
