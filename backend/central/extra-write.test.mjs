import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
function database(name){const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./migrations/'+name+'/0001.sql',import.meta.url),'utf8'));return {db,prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}})};}};}};}
async function setup(){
 const USERS=database('users'),INVEST=database('invest'),CRICKET=database('cricket'),APPS=database('apps'),AUDIT=database('audit');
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
 const env={ENABLE_PRIVATE_API:'true',AUTH_LIMITER:{limit:async()=>({success:true})},USERS,INVEST,CRICKET,APPS,AUDIT};
 const call=(path,id='a',method='GET',overrides={},payload,origin='https://prajapatijaishi.com.np')=>api.fetch(new Request('https://api.prajapatijaishi.com.np'+path,{method,body:payload===undefined?undefined:JSON.stringify(payload),headers:{'Content-Type':'application/json',Authorization:'Bearer '+id.repeat(64),'CF-Connecting-IP':'192.0.2.1',Origin:origin}}),{...env,...overrides});
 return {call,env};
}
const tx={symbol:'NICA',kind:'BUY',quantity_decimal:'1.25',unit_price_decimal:'200',fee_decimal:'0',currency:'NPR',trade_date:'2026-01-01'};
test('transactions validate decimals, dates, currency and ownership',async()=>{const {call,env}=await setup();for(const x of [{...tx,quantity_decimal:'1e5'},{...tx,trade_date:'2026-02-30'},{...tx,fee_decimal:'-1'}])assert.equal((await call('/v1/portfolios/a/transactions','a','POST',{},x)).status,400);assert.equal((await call('/v1/portfolios/b/transactions','a','POST',{},tx)).status,409);assert.equal((await call('/v1/portfolios/a/transactions','a','POST',{}, {...tx,currency:'USD'})).status,409);assert.equal((await call('/v1/portfolios/a/transactions','a','POST',{},tx)).status,201);assert.equal(env.INVEST.db.prepare("SELECT COUNT(*) n FROM transactions WHERE portfolio_id='b'").get().n,1);});
test('preferences and rename are owner scoped',async()=>{const {call,env}=await setup();assert.equal((await call('/v1/preferences','a','POST',{}, {data:{theme:'dark'}})).status,200);assert.equal((await call('/v1/portfolios/b/rename','a','POST',{}, {name:'bad'})).status,409);assert.equal((await call('/v1/portfolios/a/rename','a','POST',{}, {name:'new'})).status,200);assert.equal(JSON.parse(env.USERS.db.prepare("SELECT settings_json FROM preferences WHERE user_id='b'").get().settings_json).owner,'b');});
test('match creation is unverified and server owned',async()=>{const {call,env}=await setup();const p={game_version:'3d',teams:{},settings:{}};assert.equal((await call('/v1/matches','a','POST',{}, {...p,verification:'verified'})).status,400);const r=await call('/v1/matches','a','POST',{},p);assert.equal(r.status,201);const row=env.CRICKET.db.prepare('SELECT user_id,verification FROM matches WHERE id=?').get((await r.json()).id);assert.equal(row.user_id,'a');assert.equal(row.verification,'unverified');});
test('watchlist and revision delete enforce ownership',async()=>{const {call,env}=await setup();assert.equal((await call('/v1/portfolios/b/watchlist','a','POST',{}, {symbol:'NICA'})).status,409);assert.equal((await call('/v1/portfolios/a/watchlist','a','POST',{}, {symbol:'NICA'})).status,201);assert.equal((await call('/v1/apps/ipo/same/delete','a','POST',{}, {revision:1})).status,409);assert.equal((await call('/v1/apps/ipo/same/delete','a','POST',{}, {revision:0})).status,200);assert.equal(env.APPS.db.prepare("SELECT COUNT(*) n FROM app_records WHERE user_id='b'").get().n,1);});
test('portfolio and app quotas are atomic and per user',async()=>{const {call,env}=await setup();for(let i=0;i<19;i++)env.INVEST.db.prepare("INSERT INTO portfolios(id,user_id,name,market,currency) VALUES(?,'a','x','NEPAL','NPR')").run('p'+i);for(let i=0;i<99;i++)env.APPS.db.prepare("INSERT INTO app_records(user_id,app_id,record_id,data_json) VALUES('a','ipo',?,'{}')").run('r'+i);const p={name:'x',market:'NEPAL',currency:'NPR'};assert.equal((await call('/v1/portfolios','a','POST',{},p)).status,409);assert.equal((await call('/v1/portfolios','b','POST',{},p)).status,201);assert.equal((await call('/v1/apps/ipo/new','a','POST',{}, {revision:null,data:{}})).status,409);});
test('audit stores only owner and outcome, not payload',async()=>{const {call,env}=await setup();await call('/v1/preferences','a','POST',{}, {data:{secret:'private'}});await call('/v1/preferences','a','POST',{}, {bad:true});const rows=env.AUDIT.db.prepare('SELECT user_id,event_type FROM security_events ORDER BY rowid').all();assert.deepEqual(rows.map(x=>[x.user_id,x.event_type]),[['a','write_success'],['a','write_rejected']]);});
