import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
function database(name){const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./migrations/'+name+'/0001.sql',import.meta.url),'utf8'));if(name==='apps')db.exec(readFileSync(new URL('./migrations/apps/0004.sql',import.meta.url),'utf8'));return {db,batch:list=>Promise.all(list.map(s=>s.run())),prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}})};}};}};}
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
import {requestDeletion,processDeletions} from './account-deletion.mjs';
async function deletionSetup(){const s=await setup();s.env.USERS.db.exec(readFileSync(new URL('./migrations/users/0004.sql',import.meta.url),'utf8'));return s;}
const request=()=>new Request('https://example.test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirmation:'DELETE MY ACCOUNT',credential:'fresh'})});
test('deletion requires fresh matching identity and unused credential',async()=>{const {env}=await deletionSetup();const now=Math.floor(Date.now()/1000);for(const p of [{sub:'b',issued:now},{sub:'a',issued:now-301}])assert.equal(await requestDeletion(env,'a',request(),async()=>p,async()=>true),401);assert.equal(await requestDeletion(env,'a',request(),async()=>({sub:'a',issued:now}),async()=>false),401);assert.equal(await requestDeletion(env,'a',request(),async()=>({sub:'a',issued:now}),async()=>true),202);});
test('pending deletion blocks session access and queue retries after failure',async()=>{const {env,call}=await deletionSetup();env.USERS.db.exec("INSERT INTO account_deletions VALUES('a',0)");assert.equal((await call('/v1/me','a','GET',{ENABLE_ACCOUNT_DELETION:'true'})).status,401);assert.equal((await call('/v1/me','b','GET',{ENABLE_ACCOUNT_DELETION:'true'})).status,200);await assert.rejects(processDeletions({...env,APPS:{prepare(){throw Error('offline')}}}));assert.equal(env.USERS.db.prepare('SELECT COUNT(*) n FROM account_deletions').get().n,1);await processDeletions(env);for(const [db,table] of [[env.USERS,'users'],[env.INVEST,'portfolios'],[env.CRICKET,'matches'],[env.APPS,'app_records']])assert.equal(db.db.prepare('SELECT COUNT(*) n FROM '+table).get().n,1);assert.equal(env.USERS.db.prepare('SELECT COUNT(*) n FROM account_deletions').get().n,0);assert.equal(env.INVEST.db.prepare('SELECT COUNT(*) n FROM transactions').get().n,1);});
test('deletion queue honors grace period and feature is disabled by default',async()=>{const {env,call}=await deletionSetup();env.USERS.db.exec("INSERT INTO account_deletions VALUES('a',unixepoch()+3600)");await processDeletions(env);assert.equal(env.USERS.db.prepare('SELECT COUNT(*) n FROM users').get().n,2);assert.equal((await call('/v1/account/delete','a','POST',{},{})).status,404);});
test('sell validation prevents overselling with exact decimal units',async()=>{const {call}=await setup();const p={symbol:'a'.toUpperCase(),kind:'BUY',quantity_decimal:'0.3',unit_price_decimal:'2',fee_decimal:'0',currency:'NPR',trade_date:'2026-01-01'};assert.equal((await call('/v1/portfolios/a/transactions','a','POST',{},p)).status,201);const sell={...p,kind:'SELL',quantity_decimal:'0.1'};assert.equal((await call('/v1/portfolios/a/transactions','a','POST',{},sell)).status,201);assert.equal((await call('/v1/portfolios/a/transactions','a','POST',{}, {...sell,quantity_decimal:'0.20000001'})).status,409);assert.equal((await call('/v1/portfolios/a/transactions','a','POST',{}, {...sell,quantity_decimal:'0.2'})).status,201);});
