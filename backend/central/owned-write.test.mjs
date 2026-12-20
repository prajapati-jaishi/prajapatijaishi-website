import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
function database(name){const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./migrations/'+name+'/0001.sql',import.meta.url),'utf8'));return {db,prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}})};}};}};}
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
 const call=(path,id='a',method='GET',overrides={},payload,origin='https://prajapatijaishi.com.np')=>api.fetch(new Request('https://api.prajapatijaishi.com.np'+path,{method,body:payload===undefined?undefined:JSON.stringify(payload),headers:{'Content-Type':'application/json',Authorization:'Bearer '+id.repeat(64),'CF-Connecting-IP':'192.0.2.1',Origin:origin}}),{...env,...overrides});
 return {call,env};
}
test('portfolio creation uses authenticated owner and rejects supplied owner',async()=>{const {call,env}=await setup();const payload={name:'New',market:'NEPAL',currency:'NPR'};assert.equal((await call('/v1/portfolios','a','POST',{}, {...payload,user_id:'b'})).status,400);const r=await call('/v1/portfolios','a','POST',{},payload);assert.equal(r.status,201);assert.equal(env.INVEST.db.prepare('SELECT user_id FROM portfolios WHERE id=?').get((await r.json()).id).user_id,'a');});
test('app updates isolate identical IDs and reject stale revision',async()=>{const {call,env}=await setup();const p={revision:0,data:{changed:true}};assert.equal((await call('/v1/apps/ipo/same','a','POST',{},p)).status,200);assert.equal((await call('/v1/apps/ipo/same','a','POST',{},p)).status,409);assert.equal(JSON.parse(env.APPS.db.prepare("SELECT data_json FROM app_records WHERE user_id='b'").get().data_json).owner,'b');});
test('app create is scoped and duplicate create rejected',async()=>{const {call}=await setup();const p={revision:null,data:{x:1}};assert.equal((await call('/v1/apps/ipo/new','a','POST',{},p)).status,201);assert.equal((await call('/v1/apps/ipo/new','a','POST',{},p)).status,409);assert.equal((await call('/v1/apps/ipo/new','b','POST',{},p)).status,201);});
test('cricket save cannot modify foreign match or stale revision',async()=>{const {call,env}=await setup();const p={revision:0,data:{x:1}};assert.equal((await call('/v1/matches/b/save','a','POST',{},p)).status,409);assert.equal((await call('/v1/matches/a/save','a','POST',{},p)).status,200);assert.equal((await call('/v1/matches/a/save','a','POST',{},p)).status,409);assert.equal(JSON.parse(env.CRICKET.db.prepare("SELECT state_json FROM saves WHERE match_id='b'").get().state_json).owner,'b');});
test('cricket save creation requires owned started match',async()=>{const {call,env}=await setup();env.CRICKET.db.exec('DELETE FROM saves');const p={revision:null,data:{x:1}};assert.equal((await call('/v1/matches/b/save','a','POST',{},p)).status,409);assert.equal((await call('/v1/matches/a/save','a','POST',{},p)).status,201);});
test('writes reject oversized, invalid and cross-origin payloads',async()=>{const {call}=await setup();for(const p of [{revision:-1,data:{}},{revision:0,data:[]},{revision:0,data:{x:'x'.repeat(66000)}},{revision:0,data:{},user_id:'b'}])assert.equal((await call('/v1/apps/ipo/same','a','POST',{},p)).status,400);assert.equal((await call('/v1/apps/ipo/same','a','POST',{}, {revision:0,data:{}},'https://evil.test')).status,403);});
test('writes remain locked without authentication or during pilot',async()=>{const {call}=await setup();const p={revision:0,data:{}};assert.equal((await call('/v1/apps/ipo/same','a','POST',{ENABLE_PRIVATE_API:'false'},p)).status,503);assert.equal((await call('/v1/apps/ipo/same','c','POST',{},p)).status,401);assert.equal((await call('/v1/apps/ipo/same','a','POST',{ENABLE_ACCOUNT_PILOT:'true',PILOT_GOOGLE_SUBJECT:'a'},p)).status,503);});
