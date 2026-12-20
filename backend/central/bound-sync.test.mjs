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
import {createDataSync} from '../../js/data-sync.mjs';
test('cookie data access requires matching expected owner',async()=>{const {env}=await setup();const call=async(expected,path='/v1/portfolios',payload)=>api.fetch(new Request('https://api.prajapatijaishi.com.np'+path,{method:payload?'POST':'GET',headers:{Cookie:'__Host-praz_session='+ 'a'.repeat(64),'CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np','Content-Type':'application/json',...(expected===undefined?{}:{'X-Expected-Owner':expected})},body:payload?JSON.stringify(payload):undefined}),env);assert.equal((await call(undefined)).status,412);assert.equal((await call('b')).status,412);assert.equal((await call('a')).status,200);assert.equal((await call('b','/v1/apps/ipo/same',{revision:0,data:{bad:true}})).status,412);assert.equal(env.APPS.db.prepare("SELECT revision FROM app_records WHERE user_id='a'").get().revision,0);});
test('bearer expected owner mismatch also blocks writes',async()=>{const {env}=await setup();const r=await api.fetch(new Request('https://api.prajapatijaishi.com.np/v1/apps/ipo/same',{method:'POST',headers:{Authorization:'Bearer '+'a'.repeat(64),'X-Expected-Owner':'b','CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np','Content-Type':'application/json'},body:JSON.stringify({revision:0,data:{}})}),env);assert.equal(r.status,412);});
test('bound sync handles revision conflicts without retries and blocks mismatched owner',async()=>{const {env}=await setup();let writes=0;const client=createDataSync(async(url,o)=>{if(o.method==='POST')writes++;return api.fetch(new Request(url,{...o,headers:{...o.headers,Authorization:'Bearer '+'a'.repeat(64),'CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np'}}),env);});await client.load('a');await assert.rejects(client.saveApp('b','ipo','same',0,{}));assert.equal(writes,0);assert.equal((await client.saveApp('a','ipo','same',0,{x:1})).revision,1);await assert.rejects(client.saveApp('a','ipo','same',0,{x:2}),{status:409});assert.equal(writes,2);assert.equal(JSON.parse((await client.readApp('a','ipo','same')).record.data_json).x,1);client.clear();await assert.rejects(client.saveMatch('a','a',0,{}));});
test('server owner mismatch invalidates browser sync',async()=>{let switched=false;const client=createDataSync(async(url,o)=>new Response(JSON.stringify(switched?{}:url.endsWith('/me')?{user:{id:'a'}}:url.endsWith('/portfolios')?{portfolios:[]}:{matches:[]}),{status:switched?412:200}));await client.load('a');switched=true;await assert.rejects(client.saveMatch('a','a',0,{}),{status:412});await assert.rejects(client.readMatch('a','a'));});
