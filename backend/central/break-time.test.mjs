import test from 'node:test';
import assert from 'node:assert/strict';
import api from './api.mjs';
import {admin} from '../../workers/prazbot/src/reels.js';
const ORIGIN='https://prajapatijaishi.com.np',tokens={boss:'a'.repeat(64),member:'b'.repeat(64)};
const item={k:'video',v:'7yfOYCxy4Wg',n:'Test'};
function setup(){
 const store={},LIVE={get:async k=>store[k]?JSON.parse(store[k]):null,put:async(k,v)=>{store[k]=v;}},ok={limit:async()=>({success:true})};
 let who;
 const USERS={prepare:sql=>({bind:()=>({first:async()=>/sessions/.test(sql)?who&&{user_id:who,expires_at:Math.floor(Date.now()/1000)+2e6}:{id:who,display_name:'Same name'},run:async()=>({success:true,meta:{changes:1}})})})};
 const env={ENABLE_PRIVATE_API:'true',ADMIN_USER_IDS:'boss',AUTH_LIMITER:ok,BROADCAST_LIMITER:ok,USERS,BREAKTIME:{fetch:(u,o)=>admin.fetch(new Request(u,o),{LIVE})}};
 const call=(user,path,data,headers={})=>{who=user;return api.fetch(new Request('https://api.test'+path,{method:'POST',headers:{Origin:ORIGIN,'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json',...(user?{Cookie:'__Host-praz_session='+tokens[user],'X-Expected-Owner':user}:{}),...headers},body:JSON.stringify(data)}),env);};
 return {call,store};
}
test('the admin account adds and removes a shared video',async()=>{
 const {call}=setup();
 const r=await call('boss','/v1/break-time/saved',{action:'add',item});assert.equal(r.status,200);
 const {items}=await r.json();assert.equal(items[0].v,item.v);
 assert.deepEqual(await (await call('boss','/v1/break-time/saved',{action:'remove',sid:items[0].sid})).json(),{items:[]});
});
test('members, visitors and other sites change nothing',async()=>{
 const {call,store}=setup(),add={action:'add',item};
 assert.equal((await call('member','/v1/break-time/saved',add)).status,403);
 assert.equal((await call('member','/v1/break-time/live',{action:'remove',id:'x'})).status,403);
 assert.equal((await call(null,'/v1/break-time/saved',add)).status,401);
 assert.equal((await call('boss','/v1/break-time/saved',add,{Origin:'https://evil.example'})).status,403);
 assert.equal((await call('boss','/v1/break-time/saved',add,{'X-Expected-Owner':'member'})).status,412);
 assert.deepEqual(store,{});
});
