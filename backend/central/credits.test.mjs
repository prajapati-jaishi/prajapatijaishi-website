import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
import {post,balance,takeFees,payPot,playerHistory} from './credits.mjs';
import {Pot} from './pot.mjs';
import {processDeletions} from './account-deletion.mjs';
const ORIGIN='https://prajapatijaishi.com.np',tokens={admin:'a'.repeat(64),ram:'b'.repeat(64),sita:'c'.repeat(64)};
// Real SQLite behind the part of the D1 interface the Worker uses. A batch is one transaction, as in D1.
function d1(...files){
 const db=new DatabaseSync(':memory:');for(const f of files)db.exec(readFileSync(new URL('./migrations/'+f,import.meta.url),'utf8'));
 const run=(sql,a)=>({success:true,meta:{changes:Number(db.prepare(sql).run(...a).changes)}});
 const self={db,fail:0,prepare:sql=>({bind:(...a)=>({go:()=>run(sql,a),first:async()=>db.prepare(sql).get(...a)??null,all:async()=>({results:db.prepare(sql).all(...a).map(r=>({...r}))}),run:async()=>run(sql,a)})}),
  batch:async list=>{if(self.fail>0){self.fail--;throw Error('network');}db.exec('BEGIN');try{const r=list.map(s=>s.go());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
 return self;
}
const apps=()=>d1('apps/0001.sql','apps/0002.sql','apps/0003.sql','apps/0004.sql');
const total=db=>db.db.prepare('SELECT SUM(balance) AS n FROM credit_accounts').get().n;
async function setup(){
 const USERS=d1('users/0001.sql','users/0002.sql','users/0003.sql','users/0004.sql','users/0005.sql'),APPS=apps(),AUDIT=d1('audit/0001.sql'),now=Math.floor(Date.now()/1000);
 for(const [who,t] of Object.entries(tokens)){
  USERS.db.prepare('INSERT INTO users(id,auth_issuer,auth_subject,display_name) VALUES(?,?,?,?)').run(who,'g',who,who+' Shrestha');
  USERS.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hashToken(t),who,now-1,now+3600);
 }
 const ok={limit:async()=>({success:true})},env={ENABLE_PRIVATE_API:'true',AUTH_LIMITER:ok,BROADCAST_LIMITER:ok,ADMIN_USER_IDS:'admin',USERS,APPS,AUDIT,INVEST:{},CRICKET:{}};
 const call=async(path,who,data,owner=who)=>{const r=await api.fetch(new Request('https://example.test'+path,{method:data?'POST':'GET',headers:{Origin:ORIGIN,'CF-Connecting-IP':'192.0.2.1',...(who?{Authorization:'Bearer '+tokens[who],'X-Expected-Owner':owner}:{}),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})}),env);return {status:r.status,...await r.json()};};
 let n=0;const desk=(action,amount,code='',more={})=>call('/v1/admin/credits','admin',{id:'t'+n++,action,code,amount,note:'',...more});
 return {env,call,desk};
}
const fund=(db,who,amount)=>post(db,[{id:'f'+who+amount+Math.random(),from:'world',to:'u:'+who,amount,kind:'buy'}]);

test('the owner buys credits, sells them to a player and buys them back',async()=>{
 const {env,call,desk}=await setup(),ram=(await call('/v1/player','ram')).player;
 assert.match(ram.code,/^[A-Z2-9]{6}$/);assert.equal(ram.credits,100);assert.equal(ram.name,'ram Shrestha');
 assert.equal((await desk('sell',10,ram.code)).status,409); // nothing in stock yet
 assert.equal((await desk('buy',1000)).status,200);assert.equal((await desk('sell',300,ram.code)).status,200);assert.equal((await desk('back',50,ram.code)).status,200);
 assert.equal((await desk('back',351,ram.code)).status,409);
 const d=await call('/v1/admin/credits?q=ram','admin');
 assert.deepEqual([d.stock,d.held,d.inPlay,d.bought],[750,350,0,1000]);assert.equal(d.players.length,1);assert.equal(d.players[0].account,'ram Shrestha');assert.ok(!('user_id' in d.players[0]));
 assert.deepEqual(d.moves.map(m=>[m.kind,m.amount,m.name]),[['back',50,'ram Shrestha'],['sell',300,'ram Shrestha'],['buy',1000,null]]);
 const p=await call('/v1/player?history','ram');assert.equal(p.player.credits,350);assert.deepEqual(p.moves.map(m=>m.amount),[-50,300,100]);assert.ok(!('note' in p.moves[0]));
 assert.equal((await call('/v1/admin/credits?q=nobody','admin')).players.length,0);assert.equal(total(env.APPS),0);
});
test('a repeated request moves the credits once, and an id cannot be reused for another amount',async()=>{
 const {call,desk}=await setup();await desk('buy',100,'',{id:'same'});assert.equal((await desk('buy',100,'',{id:'same'})).status,200);assert.equal((await desk('buy',500,'',{id:'same'})).status,409);
 assert.equal((await call('/v1/admin/credits','admin')).stock,100);
});
test('only the owner reaches the credit desk, and bad amounts are refused',async()=>{
 const {call,desk}=await setup(),x={id:'x',action:'buy',code:'',amount:5,note:''};
 assert.equal((await call('/v1/admin/credits','ram',x)).status,403);assert.equal((await call('/v1/admin/credits','ram')).status,403);assert.equal((await call('/v1/admin/credits',undefined,x)).status,401);
 for(const amount of [0,-5,1.5,'5',1000001,null])assert.equal((await desk('buy',amount)).status,400);
 assert.equal((await desk('sell',5,'NOBODY')).status,404);assert.equal((await desk('mint',5)).status,400);
});
test('a player changes only their own name and face',async()=>{
 const {call}=await setup();assert.equal((await call('/v1/player','ram',{name:'  Ram <b> दाइ ',av:3})).player.name,'Ram b दाइ');
 assert.equal((await call('/v1/player','sita')).player.name,'sita Shrestha');assert.equal((await call('/v1/player','ram',{name:' ',av:3})).status,400);assert.equal((await call('/v1/player','ram',{name:'x',av:12})).status,400);
 assert.equal((await call('/v1/player','ram',{name:'x',av:1,credits:99})).status,400);assert.equal((await call('/v1/player','ram',{name:'x',av:1},'sita')).status,412);assert.equal((await call('/v1/player')).status,401);
});
test('fees are taken from everyone or nobody, and the pot pays once',async()=>{
 const db=apps();await fund(db,'a',100);await fund(db,'b',100);await fund(db,'c',10);
 const m={match:'m1',game:'ludo',users:['a','b','c'],fee:50};assert.deepEqual(await takeFees(db,m),{ok:false,short:['c']});assert.equal(await balance(db,'u:a'),100);
 await fund(db,'c',45);assert.deepEqual(await takeFees(db,m),{ok:true});assert.deepEqual(await takeFees(db,m),{ok:true});assert.equal(await balance(db,'pot:m1'),150);assert.equal(await balance(db,'u:a'),50);
 const pay={match:'m1',game:'ludo',users:['a','b'],kind:'prize'};await payPot(db,pay);await payPot(db,pay);await payPot(db,{...pay,users:['c']});
 assert.deepEqual(await Promise.all(['a','b','c'].map(u=>balance(db,'u:'+u))),[125,125,5]);assert.equal(total(db),0);
 assert.deepEqual((await playerHistory(db,'a')).games,[{game:'ludo',played:1,won:1}]);
});
test('an odd pot loses no credit',async()=>{
 const db=apps();for(const u of 'abc')await fund(db,u,25);await takeFees(db,{match:'m',game:'marriage',users:['a','b','c'],fee:25});await payPot(db,{match:'m',game:'marriage',users:['b','c'],kind:'prize'});
 assert.deepEqual([await balance(db,'u:b'),await balance(db,'u:c'),await balance(db,'pot:m')],[38,37,0]);
});
test('a room that loses the database for a while still pays, and gives back what it could not start',async()=>{
 const db=apps(),box=new Map(),storage={get:async k=>box.get(k),put:async(k,v)=>{box.set(k,v);},delete:async k=>{box.delete(k);}},err=console.error;console.error=()=>{};
 try{
  await fund(db,'a',50);await fund(db,'b',50);const pot=new Pot(storage,db,'chess');
  db.fail=1;assert.equal((await pot.take('x1',['a','b'],50)).ok,false);assert.equal(pot.p,null);assert.equal(await balance(db,'u:a'),50);
  assert.equal((await pot.take('x2',['a','b'],50)).ok,true);assert.ok(pot.open);
  db.fail=1;await pot.pay(['b'],'prize');assert.ok(pot.waiting);
  const again=new Pot(storage,db,'chess');await again.load();await again.retry();assert.equal(again.p,null);assert.equal(await balance(db,'u:b'),100);
  // stopped between taking the fees and hearing about it
  await takeFees(db,{match:'x3',game:'chess',users:['b'],fee:30});box.set('pot',{id:'x3',users:['b'],fee:30,state:'taking'});await again.load();await again.retry();assert.equal(await balance(db,'u:b'),100);
 }finally{console.error=err;}
});
test('a deleted account gives its credits back to the stock',async()=>{
 const {env,call,desk}=await setup(),{player}=await call('/v1/player','ram');await desk('buy',100);await desk('sell',40,player.code);
 env.USERS.db.exec("INSERT INTO account_deletions VALUES('ram',0)");env.INVEST=d1('invest/0001.sql');env.CRICKET=d1('cricket/0001.sql');await processDeletions(env);
 const d=await call('/v1/admin/credits','admin');assert.deepEqual([d.stock,d.held],[200,0]);assert.equal(d.players.some(p=>p.code===player.code),false);
});
test('every account gets the welcome gift once, however often and however fast it asks',async()=>{
 const {env,call}=await setup();await Promise.all([1,2,3].map(()=>call('/v1/player','ram')));const p=await call('/v1/player?history','ram');
 assert.equal(p.player.credits,100);assert.deepEqual(p.moves.map(m=>[m.kind,m.amount]),[['welcome',100]]);assert.equal((await call('/v1/player','sita')).player.credits,100);assert.equal(total(env.APPS),0);
});
