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
async function clientSetup(){const {env}=await setup();let session='a';const client=createDataSync((url,o)=>api.fetch(new Request(url,{...o,headers:{...o.headers,Cookie:'__Host-praz_session='+session.repeat(64),'CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np'}}),env));await client.load('a');return {client,env,switchAccount:()=>session='b'};}
test('portfolio creation and retrieval are account bound',async()=>{const {client,env}=await clientSetup();const p=await client.createPortfolio('a',{name:'New',market:'NEPAL',currency:'NPR'});assert.equal(env.INVEST.db.prepare('SELECT user_id FROM portfolios WHERE id=?').get(p.id).user_id,'a');assert.equal((await client.listPortfolios('a')).portfolios.length,2);assert.deepEqual(await client.readPortfolio('a',p.id),{transactions:[],watchlist:[],snapshots:[]});await assert.rejects(client.createPortfolio('b',{name:'Bad'}));});
test('portfolio BUY SELL and stable transaction retry',async()=>{const {client}=await clientSetup();const p={symbol:'NICA',kind:'BUY',quantity_decimal:'2',unit_price_decimal:'100',fee_decimal:'0',currency:'NPR',trade_date:'2026-01-01',import_id:'test-buy'};const a=await client.recordTransaction('a','a',p);assert.equal((await client.recordTransaction('a','a',p)).id,a.id);await assert.rejects(client.recordTransaction('a','a',{...p,kind:'SELL',quantity_decimal:'3',import_id:'test-sell'}),{status:409});await client.recordTransaction('a','a',{...p,kind:'SELL',quantity_decimal:'1',import_id:'test-sell'});assert.equal((await client.readPortfolio('a','a')).transactions.filter(t=>t.symbol==='NICA').length,2);});
test('watchlist operations cannot mutate foreign portfolio',async()=>{const {client}=await clientSetup();await client.addWatch('a','a','NICA');assert.ok((await client.readPortfolio('a','a')).watchlist.some(w=>w.symbol==='NICA'));await assert.rejects(client.addWatch('a','b','NICA'),{status:409});await client.removeWatch('a','a','NICA');assert.ok(!(await client.readPortfolio('a','a')).watchlist.some(w=>w.symbol==='NICA'));});
test('account switch blocks portfolio mutations',async()=>{const {client,switchAccount,env}=await clientSetup();switchAccount();await assert.rejects(client.createPortfolio('a',{name:'Wrong',market:'NEPAL',currency:'NPR'}),{status:412});await assert.rejects(client.listPortfolios('a'));assert.equal(env.INVEST.db.prepare('SELECT COUNT(*) n FROM portfolios').get().n,2);});
test('investment controls are isolated and use safe rendering',()=>{const html=readFileSync(new URL('../../account/index.html',import.meta.url),'utf8');const js=readFileSync(new URL('../../account/investment.mjs',import.meta.url),'utf8');assert.match(html,/id="investment" hidden/);assert.match(html,/guest tools remain available/);assert.match(js,/li\.textContent=/);assert.doesNotMatch(js,/innerHTML|localStorage|sessionStorage/);});
test('bonus and rights shares are recorded and can be sold',async()=>{const {client}=await clientSetup();const p={symbol:'NABIL',kind:'BUY',quantity_decimal:'100',unit_price_decimal:'500',fee_decimal:'0',currency:'NPR',trade_date:'2026-02-01',import_id:'b1'};const bonus={...p,kind:'BONUS',quantity_decimal:'20',unit_price_decimal:'0',trade_date:'2026-03-01',import_id:'b2'};
 await assert.rejects(client.recordTransaction('a','a',bonus),{status:409});await client.recordTransaction('a','a',p);
 await assert.rejects(client.recordTransaction('a','a',{...bonus,trade_date:'2026-01-01'}),{status:409});await assert.rejects(client.recordTransaction('a','a',{...bonus,unit_price_decimal:'100'}),{status:400});
 const saved=await client.recordTransaction('a','a',bonus);assert.equal((await client.recordTransaction('a','a',bonus)).id,saved.id);
 const rights={...p,kind:'RIGHTS',quantity_decimal:'60',unit_price_decimal:'100',trade_date:'2026-04-01',import_id:'b3'};await assert.rejects(client.recordTransaction('a','a',{...rights,unit_price_decimal:'0'}),{status:400});await client.recordTransaction('a','a',rights);
 const sell={...p,kind:'SELL',trade_date:'2026-05-01',import_id:'b4'};await assert.rejects(client.recordTransaction('a','a',{...sell,quantity_decimal:'181'}),{status:409});await client.recordTransaction('a','a',{...sell,quantity_decimal:'180'});
 await assert.rejects(client.recordTransaction('b','a',bonus));});
