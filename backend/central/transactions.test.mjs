import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
function database(name){const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./migrations/'+name+'/0001.sql',import.meta.url),'utf8'));return {db,batch:async l=>{db.exec('BEGIN');try{const r=[];for(const x of l)r.push(await x.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}},prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}})};}};}};}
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
async function clientSetup(){const {env}=await setup();let session='a';const client=createDataSync((url,o)=>api.fetch(new Request(url,{...o,headers:{...o.headers,Cookie:'__Host-praz_session='+session.repeat(64),'CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np'}}),env));await client.load('a');return {client,env,switchAccount:()=>session='b'};}
import {toTransactions} from '../../account/device-holdings.mjs';
const row={symbol:'NICA',kind:'BUY',quantity_decimal:'10',unit_price_decimal:'100',fee_decimal:'0',currency:'NPR',trade_date:'2026-02-01'};
const list=async(c,s='NICA')=>(await c.readPortfolio('a','a')).transactions.filter(t=>t.symbol===s);
const plain=({id,...t})=>t;
test('a full history can be entered in any order',async()=>{const {client:c}=await clientSetup();
 await c.recordTransaction('a','a',{...row,trade_date:'2026-05-01'});await assert.rejects(c.recordTransaction('a','a',{...row,kind:'SELL',trade_date:'2026-03-01'}),{status:409});
 await c.recordTransaction('a','a',row);await c.recordTransaction('a','a',{...row,kind:'SELL',trade_date:'2026-03-01'});assert.equal((await list(c)).length,3);});
test('dividends need an earlier purchase and can follow a full sale',async()=>{const {client:c}=await clientSetup();const d={...row,kind:'CASH_DIVIDEND',unit_price_decimal:'10',trade_date:'2026-04-01'};
 await assert.rejects(c.recordTransaction('a','a',d),{status:409});await c.recordTransaction('a','a',row);await c.recordTransaction('a','a',{...row,kind:'SELL',trade_date:'2026-03-01'});await c.recordTransaction('a','a',d);assert.equal((await list(c)).length,3);});
test('edit and delete keep the history possible',async()=>{const {client:c}=await clientSetup();const buy=await c.recordTransaction('a','a',row),sell={...row,kind:'SELL',quantity_decimal:'6',trade_date:'2026-03-01'},sold=await c.recordTransaction('a','a',sell);
 await assert.rejects(c.deleteTransaction('a','a',buy.id,row),{status:409});await assert.rejects(c.editTransaction('a','a',buy.id,row,{...row,quantity_decimal:'5'}),{status:409});await assert.rejects(c.editTransaction('a','a',buy.id,row,{...row,symbol:'NABIL'}),{status:409});
 await c.editTransaction('a','a',buy.id,row,{...row,quantity_decimal:'6',fee_decimal:'25'});assert.deepEqual((await list(c)).filter(t=>t.kind==='BUY').map(plain),[{...row,quantity_decimal:'6',fee_decimal:'25'}]);
 await c.deleteTransaction('a','a',sold.id,sell);await c.deleteTransaction('a','a',buy.id,{...row,quantity_decimal:'6',fee_decimal:'25'});assert.equal((await list(c)).length,0);});
test('an older page cannot overwrite a newer change',async()=>{const {client:c}=await clientSetup();const {id}=await c.recordTransaction('a','a',row);await c.editTransaction('a','a',id,row,{...row,fee_decimal:'1'});
 await assert.rejects(c.editTransaction('a','a',id,row,{...row,fee_decimal:'2'}),{status:409});await assert.rejects(c.deleteTransaction('a','a',id,row),{status:409});await assert.rejects(c.editTransaction('a','a',id,{...row,fee_decimal:'1'},{...row,currency:'USD'}),{status:409});});
test('a change made between the check and the save stops the save',async()=>{const {client:c,env}=await clientSetup();const {id}=await c.recordTransaction('a','a',row),prepare=env.INVEST.prepare;
 env.INVEST.prepare=sql=>{if(/^(DELETE|INSERT)/.test(sql))env.INVEST.db.exec("INSERT INTO transactions VALUES('late"+Math.random()+"','a','NICA','SELL','3','1','0','NPR','2026-02-02','')");return prepare(sql);};
 await assert.rejects(c.deleteTransaction('a','a',id,row),{status:409});await assert.rejects(c.recordTransaction('a','a',{...row,kind:'SELL',quantity_decimal:'5'}),{status:409});env.INVEST.prepare=prepare;assert.ok((await list(c)).some(t=>t.id===id));});
test('another owner cannot edit, delete or import',async()=>{const {client:c,env}=await clientSetup();const theirs={symbol:'b',kind:'BUY',quantity_decimal:'1',unit_price_decimal:'2',fee_decimal:'0',currency:'NPR',trade_date:'2026-01-01'};env.INVEST.db.exec("UPDATE transactions SET symbol='B' WHERE id='b'");theirs.symbol='B';
 for(const p of ['a','b']){await assert.rejects(c.deleteTransaction('a',p,'b',theirs),{status:409});await assert.rejects(c.editTransaction('a',p,'b',theirs,{...theirs,fee_decimal:'9'}),{status:409});}
 await assert.rejects(c.importTransactions('a','b','x',[row]),{status:409});assert.deepEqual({...env.INVEST.db.prepare("SELECT COUNT(*) n,MAX(fee_decimal) f FROM transactions WHERE portfolio_id='b'").get()},{n:1,f:'0'});});
test('import saves everything or nothing, once',async()=>{const {client:c,env}=await clientSetup();const rows=[row,{...row,kind:'BONUS',unit_price_decimal:'0'},{...row,symbol:'NABIL'}];
 await assert.rejects(c.importTransactions('a','a','k0',[row,{...row,kind:'SELL',quantity_decimal:'11'}]),{status:409});await assert.rejects(c.importTransactions('a','a','k0',[row,{...row,quantity_decimal:'x'}]),{status:400});assert.equal((await list(c)).length,0);
 for(let i=0;i<2;i++)assert.equal((await c.importTransactions('a','a','k1',rows)).added,3);assert.equal((await list(c)).length,2);await assert.rejects(c.importTransactions('a','a','k1',[{...row,fee_decimal:'5'}]),{status:409});
 const many=Array.from({length:300},(_,i)=>({...row,symbol:'S'+i}));for(const k of ['m1','m2','m3'])await c.importTransactions('a','a',k,many);await assert.rejects(c.importTransactions('a','a','m4',many),{status:409});
 assert.equal((await c.readPortfolio('a','a')).transactions.length,904);assert.equal(env.INVEST.db.prepare('SELECT COUNT(*) n FROM transactions').get().n,905);});
test('device holdings become purchases with their bonus and rights',()=>{
 const r=toTransactions([{symbol:'NABIL',qty:130,buy:400,price:1,base:{qty:100,buy:500.123456789},actions:[{kind:'BONUS',qty:20,price:0,fee:5},{kind:'RIGHTS',qty:10,price:100,fee:0}]},{symbol:'NICA',qty:5,buy:null,price:1},{symbol:'HBL',qty:5,buy:9,price:1}],'2026-02-01',new Set(['HBL']));
 assert.deepEqual(r.rows.map(x=>[x.symbol,x.kind,x.quantity_decimal,x.unit_price_decimal,x.fee_decimal]),[['NABIL','BUY','100','500.12345679','0'],['NABIL','BONUS','20','0','5'],['NABIL','RIGHTS','10','100','0']]);assert.deepEqual(r.skipped.map(x=>x[0]),['NICA','HBL']);});
test('replacing keeps dividends and other stocks, and changes nothing when refused',async()=>{const {client:c}=await clientSetup();
 await c.recordTransaction('a','a',{...row,trade_date:'2026-01-05'});await c.recordTransaction('a','a',{...row,kind:'CASH_DIVIDEND',unit_price_decimal:'5',trade_date:'2026-04-01'});await c.recordTransaction('a','a',{...row,symbol:'NABIL'});
 await assert.rejects(c.importTransactions('a','a','r0',[{...row,trade_date:'2026-05-01'}],true),{status:409});assert.equal((await list(c)).length,2);
 const next=[{...row,quantity_decimal:'7'},{...row,quantity_decimal:'3',trade_date:'2026-02-02'}];for(let i=0;i<2;i++)await c.importTransactions('a','a','r1',next,true);
 assert.deepEqual((await list(c)).map(t=>[t.kind,t.quantity_decimal]).sort(),[['BUY','3'],['BUY','7'],['CASH_DIVIDEND','10']]);assert.equal((await list(c,'NABIL')).length,1);
 await assert.rejects(c.importTransactions('a','b','r2',next,true),{status:409});});
