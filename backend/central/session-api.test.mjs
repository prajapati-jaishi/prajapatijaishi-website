import test from 'node:test';
import assert from 'node:assert/strict';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
test('session routes enforce ownership and logout',async()=>{
 const token='a'.repeat(64),hash=await hashToken(token);
 let active=true;
 const users={prepare(sql){return {bind(...args){return {async first(){if(sql.includes('FROM sessions'))return active&&args[0]===hash?{user_id:'owner-a',expires_at:9999999999}:null;if(sql.includes('FROM users WHERE id=')){assert.equal(args[0],'owner-a');return {id:'owner-a'};}throw Error('unexpected query');},async run(){assert.match(sql,/DELETE FROM sessions/);assert.equal(args[0],hash);active=false;}};}};}};
 const owned={prepare(sql){assert.match(sql,/WHERE user_id=\?/);return {bind(id){assert.equal(id,'owner-a');return {async all(){return {results:[{id:'owned'}]};}};}};}};
 const env={ENABLE_PRIVATE_API:'true',AUTH_LIMITER:{limit:async()=>({success:true})},USERS:users,INVEST:owned,CRICKET:owned};
 const call=(path,method='GET',t=token)=>api.fetch(new Request('https://example.test'+path,{method,headers:{Authorization:'Bearer '+t,'CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np'}}),env);
 assert.equal((await call('/v1/me')).status,200);
 assert.deepEqual(await (await call('/v1/portfolios?user_id=owner-b')).json(),{portfolios:[{id:'owned'}]});
 assert.equal((await call('/v1/matches')).status,200);
 assert.equal((await call('/v1/me','GET','b'.repeat(64))).status,401);
 assert.equal((await call('/v1/me','POST')).status,404);
 assert.equal((await call('/v1/logout','POST')).status,200);
 assert.equal((await call('/v1/me')).status,401);
});
