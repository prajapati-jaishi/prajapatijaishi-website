import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
const ORIGIN='https://prajapatijaishi.com.np',tokens={admin:'a'.repeat(64),member:'b'.repeat(64)};
// A real SQLite database behind the small part of the D1 interface the Worker uses.
function d1(...files){
 const db=new DatabaseSync(':memory:');for(const f of files)db.exec(readFileSync(new URL('./migrations/'+f,import.meta.url),'utf8'));
 return {db,prepare:sql=>({bind:(...a)=>({first:async()=>db.prepare(sql).get(...a)??null,all:async()=>({results:db.prepare(sql).all(...a)}),run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...a).changes)}})})})};
}
async function setup(extra={}){
 const USERS=d1('users/0001.sql','users/0002.sql','users/0003.sql','users/0004.sql','users/0005.sql'),APPS=d1('apps/0001.sql','apps/0002.sql'),AUDIT=d1('audit/0001.sql');
 const now=Math.floor(Date.now()/1000);
 for(const [who,t] of Object.entries(tokens)){
  USERS.db.prepare('INSERT INTO users(id,auth_issuer,auth_subject,display_name) VALUES(?,?,?,?)').run(who,'g',who,'Prajapati Jaishi');
  USERS.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hashToken(t),who,now-1,now+3600);
 }
 const ok={limit:async()=>({success:true})};
 const env={ENABLE_PRIVATE_API:'true',AUTH_LIMITER:ok,BROADCAST_LIMITER:ok,ADMIN_USER_IDS:'someone, admin',USERS,APPS,AUDIT,INVEST:{},CRICKET:{},...extra};
 const call=(path,who,data,origin=ORIGIN)=>api.fetch(new Request('https://example.test'+path,{method:data?'POST':'GET',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',...(who?{Authorization:'Bearer '+tokens[who],'X-Expected-Owner':who}:{}),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})}),env);
 return {call,env};
}
const list=async(call,who='member')=>(await (await call('/v1/broadcasts',who)).json()).broadcasts;

test('admin sends and deletes; every signed-in account can read',async()=>{
 const {call}=await setup();
 assert.deepEqual(await list(call),[]);
 assert.equal((await call('/v1/broadcasts','admin',{id:'m1',body:'  Hello <b>all</b> '})).status,201);
 assert.equal((await call('/v1/broadcasts','admin',{id:'m1',body:'Hello again'})).status,201); // a retry does not post twice
 const rows=await list(call);assert.equal(rows.length,1);assert.equal(rows[0].body,'Hello <b>all</b>');
 assert.deepEqual(Object.keys(rows[0]).sort(),['body','created_at','id']);
 assert.equal((await call('/v1/broadcasts/delete','admin',{id:'m1'})).status,200);
 assert.deepEqual(await list(call),[]);
});
test('a member with the same display name, or a visitor, cannot send or delete',async()=>{
 const {call}=await setup();
 await call('/v1/broadcasts','admin',{id:'m1',body:'Hello'});
 for(const [who,status] of [['member',403],[undefined,401]]){
  assert.equal((await call('/v1/broadcasts',who,{id:'m2',body:'Fake'})).status,status);
  assert.equal((await call('/v1/broadcasts/delete',who,{id:'m1'})).status,status);
 }
 assert.equal((await call('/v1/broadcasts','admin',{id:'m3',body:'x'},'https://evil.example')).status,403);
 assert.equal((await list(call)).length,1);
});
test('only the admin account is told it is an admin',async()=>{
 const {call}=await setup();
 assert.equal((await (await call('/v1/me','admin')).json()).admin,true);
 assert.equal('admin' in await (await call('/v1/me','member')).json(),false);
});
test('nobody is an admin when the secret is missing or empty',async()=>{
 for(const ADMIN_USER_IDS of [undefined,'',','])assert.equal((await (await setup({ADMIN_USER_IDS})).call('/v1/broadcasts','admin',{id:'m',body:'x'})).status,403);
});
test('bad messages are refused',async()=>{
 const {call}=await setup();
 for(const data of [{id:'m',body:'  '},{id:'m',body:'x'.repeat(1001)},{id:'m',body:5},{id:'a b',body:'x'},{body:'x'},{id:'m',body:'x',user:'y'}])assert.equal((await call('/v1/broadcasts','admin',data)).status,400,JSON.stringify(data).slice(0,60));
 assert.equal((await call('/v1/broadcasts','admin',{id:'m',body:'x'.repeat(1000)})).status,201);
});
test('signed-out visitors cannot read messages',async()=>{
 const {call}=await setup();
 await call('/v1/broadcasts','admin',{id:'m1',body:'Members only'});
 const res=await call('/v1/broadcasts');assert.equal(res.status,401);assert.doesNotMatch(await res.text(),/Members only/);
 const read=await call('/v1/broadcasts','member');assert.equal(read.status,200);assert.equal(read.headers.get('Cache-Control'),'no-store');
 const member=await read.json(),admin=await (await call('/v1/broadcasts','admin')).json();
 assert.equal(member.user,'member');assert.equal('admin' in member,false);assert.equal(admin.admin,true);
});
test('reading has its own rate limit',async()=>{
 const {call,env}=await setup({AUTH_LIMITER:{limit:async()=>{throw Error('not used');}}});
 assert.equal((await call('/v1/broadcasts','member')).status,200);
 env.BROADCAST_LIMITER={limit:async()=>({success:false})};assert.equal((await call('/v1/broadcasts','member')).status,429);
 delete env.BROADCAST_LIMITER;assert.equal((await call('/v1/broadcasts','member')).status,503);
});
