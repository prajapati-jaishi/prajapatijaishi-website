import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
function database(name){const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./migrations/'+name+'/0001.sql',import.meta.url),'utf8'));return {db,prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)})};}};}};}
async function setup(){
 const USERS=database('users'),INVEST=database('invest'),CRICKET=database('cricket'),APPS=database('apps');
 USERS.db.exec(readFileSync(new URL('./migrations/users/0002.sql',import.meta.url),'utf8'));
 for(const id of ['a','b']){
  USERS.db.prepare('INSERT INTO users(id,auth_issuer,auth_subject,display_name) VALUES(?,?,?,?)').run(id,'https://accounts.google.com',id,id);
  USERS.db.prepare('INSERT INTO preferences(user_id,settings_json) VALUES(?,?)').run(id,JSON.stringify({owner:id}));
  USERS.db.prepare('INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)').run(await hashToken(id.repeat(64)),id,1,9999999999);
  INVEST.db.prepare("INSERT INTO portfolios(id,user_id,name,market,currency) VALUES(?,?,?,'NEPAL','NPR')").run(id,id,id);
  INVEST.db.prepare("INSERT INTO transactions(id,portfolio_id,symbol,kind,quantity_decimal,unit_price_decimal,currency,trade_date) VALUES(?,?,?,'BUY','1','2','NPR','2026-01-01')").run(id,id,id);
  INVEST.db.prepare("INSERT INTO snapshots(portfolio_id,as_of,value_decimal,currency) VALUES(?,'2026-01-01','2','NPR')").run(id);
  INVEST.db.prepare('INSERT INTO watchlist(portfolio_id,symbol) VALUES(?,?)').run(id,id);
  CRICKET.db.prepare("INSERT INTO matches(id,user_id,game_version,started_at,status,teams_json,settings_json) VALUES(?,?,'normal','2026-01-01','started','{}','{}')").run(id,id);
  CRICKET.db.prepare('INSERT INTO saves(match_id,revision,state_json) VALUES(?,0,?)').run(id,JSON.stringify({owner:id}));
  APPS.db.prepare('INSERT INTO app_records(user_id,app_id,record_id,data_json) VALUES(?,?,?,?)').run(id,'ipo','same',JSON.stringify({owner:id}));
 }
 const env={ENABLE_PRIVATE_API:'true',AUTH_LIMITER:{limit:async()=>({success:true})},USERS,INVEST,CRICKET,APPS};
 const call=(path,id='a',method='GET',overrides={})=>api.fetch(new Request('https://api.prajapatijaishi.com.np'+path,{method,headers:{Authorization:'Bearer '+id.repeat(64),'CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np'}}),{...env,...overrides});
 return {call,env};
}
test('real SQLite: portfolio and match lists ignore supplied owner',async()=>{const {call}=await setup();for(const kind of ['portfolios','matches']){const r=await call('/v1/'+kind+'?user_id=b');assert.equal(r.status,200);assert.deepEqual((await r.json())[kind].map(x=>x.id),['a']);}});
test('real SQLite: portfolio children cannot be read by another owner',async()=>{const {call}=await setup();for(const kind of ['transactions','snapshots','watchlist']){assert.equal((await (await call('/v1/portfolios/a/'+kind)).json())[kind].length,1);assert.deepEqual((await (await call('/v1/portfolios/b/'+kind)).json())[kind],[]);assert.equal((await (await call('/v1/portfolios/b/'+kind,'b')).json())[kind].length,1);}});
test('real SQLite: cricket save is owner scoped',async()=>{const {call}=await setup();assert.equal(JSON.parse((await (await call('/v1/matches/a/save')).json()).save.state_json).owner,'a');assert.equal((await (await call('/v1/matches/b/save')).json()).save,null);});
test('real SQLite: app records with identical IDs remain isolated',async()=>{const {call}=await setup();for(const id of ['a','b'])assert.equal(JSON.parse((await (await call('/v1/apps/ipo/same?user_id=b',id)).json()).record.data_json).owner,id);});
test('real SQLite: preferences derive owner from session',async()=>{const {call}=await setup();assert.equal(JSON.parse((await (await call('/v1/preferences?user_id=b')).json()).preferences.settings_json).owner,'a');});
test('real SQLite: locked, invalid session and unsupported writes denied',async()=>{const {call}=await setup();assert.equal((await call('/v1/preferences','a','GET',{ENABLE_PRIVATE_API:'false'})).status,503);assert.equal((await call('/v1/preferences','c')).status,401);assert.equal((await call('/v1/preferences','a','POST')).status,400);assert.equal((await call('/v1/portfolios/a%27/transactions')).status,404);});
