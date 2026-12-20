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
const tx={symbol:'NICA',kind:'BUY',quantity_decimal:'1',unit_price_decimal:'200',fee_decimal:'0',currency:'NPR',trade_date:'2026-01-01',import_id:'row-1'};
test('stable import IDs deduplicate retries and reject changed payload',async()=>{const {call,env}=await setup();const a=await call('/v1/portfolios/a/transactions','a','POST',{},tx);assert.equal(a.status,201);const b=await call('/v1/portfolios/a/transactions','a','POST',{},tx);assert.equal(b.status,200);assert.equal((await a.json()).id,(await b.json()).id);assert.equal((await call('/v1/portfolios/a/transactions','a','POST',{}, {...tx,quantity_decimal:'2'})).status,409);assert.equal((await call('/v1/portfolios/b/transactions','a','POST',{},tx)).status,409);assert.equal((await call('/v1/portfolios/b/transactions','b','POST',{},tx)).status,201);assert.equal(env.INVEST.db.prepare("SELECT COUNT(*) n FROM transactions WHERE portfolio_id='a'").get().n,2);});
test('match completion is owner scoped, terminal and unverified',async()=>{const {call,env}=await setup();const p={status:'completed'};assert.equal((await call('/v1/matches/b/finish','a','POST',{},p)).status,409);assert.equal((await call('/v1/matches/a/finish','a','POST',{}, {...p,verification:'verified'})).status,400);assert.equal((await call('/v1/matches/a/finish','a','POST',{},p)).status,200);assert.equal((await call('/v1/matches/a/finish','a','POST',{},p)).status,409);assert.equal((await call('/v1/matches/a/save','a','POST',{}, {revision:0,data:{}})).status,409);assert.equal(env.CRICKET.db.prepare("SELECT verification FROM matches WHERE id='a'").get().verification,'unverified');});
test('watchlist removal cannot delete another owner record',async()=>{const {call,env}=await setup();env.INVEST.db.exec("INSERT INTO watchlist VALUES('a','NICA'),('b','NICA')");assert.equal((await call('/v1/portfolios/b/watchlist-remove','a','POST',{}, {symbol:'NICA'})).status,409);assert.equal((await call('/v1/portfolios/a/watchlist-remove','a','POST',{}, {symbol:'NICA'})).status,200);assert.equal(env.INVEST.db.prepare("SELECT COUNT(*) n FROM watchlist WHERE portfolio_id='b' AND symbol='NICA'").get().n,1);});
test('UTF-8 byte caps apply to app, save, preferences and match payloads',async()=>{const {call}=await setup();const data={x:'é'.repeat(17000)};for(const path of ['/v1/apps/ipo/same','/v1/matches/a/save'])assert.equal((await call(path,'a','POST',{}, {revision:0,data})).status,400);assert.equal((await call('/v1/preferences','a','POST',{}, {data:{x:'é'.repeat(4200)}})).status,400);assert.equal((await call('/v1/matches','a','POST',{}, {game_version:'normal',teams:data,settings:{}})).status,400);});
test('scheduled audit retention removes old rows only',async()=>{const {env}=await setup();env.AUDIT.db.exec("INSERT INTO security_events(id,event_type,occurred_at) VALUES('old','write_success',datetime('now','-91 days')),('new','write_success',datetime('now','-89 days'))");await api.scheduled({},env);assert.deepEqual(env.AUDIT.db.prepare('SELECT id FROM security_events').all().map(x=>x.id),['new']);});
