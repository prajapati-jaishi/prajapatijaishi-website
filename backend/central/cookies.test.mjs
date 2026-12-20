import test from 'node:test';
import assert from 'node:assert/strict';
import api from './api.mjs';
import {sessionCookie,clearCookie,readCookie} from './cookies.mjs';
import {hashToken} from './sessions.mjs';
const token='a'.repeat(64), cookie='__Host-praz_session='+token, origin='https://prajapatijaishi.com.np';
test('cookie is host only, secure, HttpOnly, strict and expiring',()=>{const s=sessionCookie(token,Math.floor(Date.now()/1000)+1800);for(const a of ['Path=/','Secure','HttpOnly','SameSite=Strict','Max-Age='])assert.ok(s.includes(a));assert.ok(!s.includes('Domain='));assert.match(clearCookie(),/Max-Age=0/);});
test('cookie parser rejects duplicate and invalid values',()=>{assert.equal(readCookie('other=x; '+cookie),token);assert.equal(readCookie(cookie+'; '+cookie),null);assert.equal(readCookie('__Host-praz_session=bad'),null);});
test('browser cookie session, origin checks and logout',async()=>{
 const hash=await hashToken(token);let active=true;
 const env={ENABLE_PRIVATE_API:'true',AUTH_LIMITER:{limit:async()=>({success:true})},USERS:{prepare(sql){return {bind(...args){return {async first(){if(sql.includes('FROM sessions'))return active&&args[0]===hash?{user_id:'a'}:null;return {id:'a'};},async run(){assert.match(sql,/DELETE FROM sessions/);assert.equal(args[0],hash);active=false;}};}};}}};
 const call=(path,method='GET',extra={})=>api.fetch(new Request('https://api.example.test'+path,{method,headers:{Cookie:cookie,Origin:origin,'CF-Connecting-IP':'192.0.2.1',...extra}}),env);
 const me=await call('/v1/me');assert.equal(me.status,200);assert.equal(me.headers.get('Access-Control-Allow-Credentials'),'true');
 assert.equal((await call('/v1/logout','POST',{Origin:'https://evil.test'})).status,403);
 assert.equal((await call('/v1/logout','POST',{Origin:''})).status,403);
 assert.equal((await call('/v1/me','GET',{Authorization:'Bearer '+token})).status,401);
 const logout=await call('/v1/logout','POST');assert.equal(logout.status,200);assert.match(logout.headers.get('Set-Cookie'),/Max-Age=0/);
 const expired=await call('/v1/me');assert.equal(expired.status,401);assert.match(expired.headers.get('Set-Cookie'),/Max-Age=0/);
});
