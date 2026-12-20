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
import {cricketCloud} from '../../js/cricket-cloud.mjs';
async function clientSetup(version='normal'){const {env}=await setup();let session='a';const cloud=cricketCloud(createDataSync((url,o)=>api.fetch(new Request(url,{...o,headers:{...o.headers,Cookie:'__Host-praz_session='+session.repeat(64),'CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np'}}),env)),version);await cloud.connect('a');return {cloud,env,switchAccount:()=>session='b'};}
test('normal and 3d checkpoint creation and retrieval',async()=>{for(const v of ['normal','3d']){const {cloud,env}=await clientSetup(v);const id=await cloud.create({team:'A'},{overs:5});assert.equal(await cloud.save({score:12}),0);assert.deepEqual(await cloud.resume(id),{score:12});assert.equal(env.CRICKET.db.prepare('SELECT game_version FROM matches WHERE id=?').get(id).game_version,v);}});
test('cricket checkpoint conflict preserves newer revision',async()=>{const {cloud,env}=await clientSetup();await cloud.resume('a');env.CRICKET.db.exec("UPDATE saves SET revision=1 WHERE match_id='a'");await assert.rejects(cloud.save({score:9}),{status:409});assert.equal(env.CRICKET.db.prepare("SELECT revision FROM saves WHERE match_id='a'").get().revision,1);});
test('foreign and wrong-version match cannot resume',async()=>{const {cloud}=await clientSetup('3d');await assert.rejects(cloud.resume('a'));await assert.rejects(cloud.resume('b'));});
test('account switch prevents checkpoint mutation',async()=>{const {cloud,switchAccount}=await clientSetup();await cloud.resume('a');switchAccount();await assert.rejects(cloud.save({score:99}),{status:412});await assert.rejects(cloud.save({score:99}));});
test('completed cloud match remains unverified and cannot resume',async()=>{const {cloud,env}=await clientSetup();await cloud.resume('a');await cloud.finish('completed');assert.equal(env.CRICKET.db.prepare("SELECT verification FROM matches WHERE id='a'").get().verification,'unverified');await assert.rejects(cloud.resume('a'));});
test('both games retain guest checkpoint functions and optional cloud controls',()=>{for(const dir of ['gully-cricket','gully-cricket-3d']){const html=readFileSync(new URL('../../apps/'+dir+'/index.html',import.meta.url),'utf8');assert.match(html,/function checkpoint\(/);assert.match(html,/function resumeSaved\(/);assert.match(html,/id="cloud-cricket"/);}});

test('stale cloud completion cannot close a newer save',async()=>{
 const {cloud,env}=await clientSetup();
 await cloud.resume('a');
 env.CRICKET.db.prepare("UPDATE saves SET revision=1 WHERE match_id='a'").run();
 await assert.rejects(cloud.finish('completed'),{status:409});
 assert.equal(env.CRICKET.db.prepare("SELECT status FROM matches WHERE id='a'").get().status,'started');
 await cloud.resume('a');
 await cloud.finish('completed');
});
test('disconnect discards a pending match read and invalidates writes',async()=>{
 const rows={matches:[{id:'a',game_version:'normal',status:'started'}]};
 const started=Promise.withResolvers(),pending=Promise.withResolvers();
 const cloud=cricketCloud({clear(){},load:async()=>rows,listMatches:async()=>rows,
   readMatch(){started.resolve();return pending.promise}},'normal');
 await cloud.connect('a');
 const read=cloud.resume('a');
 await started.promise;
 cloud.clear();
 pending.resolve({save:{revision:0,state_json:'{}'}});
 await assert.rejects(read,/Account changed/);
 await assert.rejects(cloud.save({}),/Sign in first/);
});
test('malformed revision is never bound to the cloud client',async()=>{
 const rows={matches:[{id:'a',game_version:'normal',status:'started'}]};
 const cloud=cricketCloud({clear(){},load:async()=>rows,listMatches:async()=>rows,
   readMatch:async()=>({save:{revision:'0',state_json:'{}'}})},'normal');
 await cloud.connect('a');
 await assert.rejects(cloud.resume('a'),/Invalid cloud save/);
 await assert.rejects(cloud.save({}),/Select a match/);
});
