import test from 'node:test';
import assert from 'node:assert/strict';
import api from './api.mjs';
const origin='https://prajapatijaishi.com.np',token='a'.repeat(64);
function call(path,env,method='GET'){return api.fetch(new Request('https://api.prajapatijaishi.com.np'+path,{method,headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-praz_session='+token}}),env);}
const base={ENABLE_ACCOUNT_PILOT:'true',PILOT_GOOGLE_SUBJECT:'approved-sub',AUTH_LIMITER:{limit:async()=>({success:true})}};
function db(userId){return {prepare(sql){return {bind(){return {first:async()=>sql.includes('FROM sessions')?{user_id:userId}:sql.includes('auth_subject')?{id:'approved'}:{id:userId,display_name:'Test'}};}};}};}
test('pilot defaults locked and fails closed without subject',async()=>{assert.equal((await call('/v1/me',{})).status,503);assert.equal((await call('/v1/me',{...base,PILOT_GOOGLE_SUBJECT:''})).status,503);});
test('pilot blocks private data and registration routes',async()=>{for(const path of ['/v1/portfolios','/v1/matches','/v1/register'])assert.equal((await call(path,base)).status,503);});
test('pilot rejects existing session for a different account',async()=>{assert.equal((await call('/v1/me',{...base,USERS:db('other')})).status,401);});
test('pilot accepts approved existing session',async()=>{assert.equal((await call('/v1/me',{...base,USERS:db('approved')})).status,200);});
test('pilot rejects invalid Google credential',async()=>{assert.equal((await call('/v1/session',base,'POST')).status,401);});
