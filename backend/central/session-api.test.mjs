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
test('a visit renews the session and its cookie once a day, and sign-out still ends it',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),{readFileSync}=await import('node:fs');
 const db=new DatabaseSync(':memory:');for(const n of ['0001','0002'])db.exec(readFileSync(new URL('./migrations/users/'+n+'.sql',import.meta.url),'utf8'));
 const USERS={prepare:sql=>({bind:(...a)=>({first:async()=>db.prepare(sql).get(...a)??null,run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...a).changes)}})})})};
 const token='c'.repeat(64),hash=await hashToken(token),now=Math.floor(Date.now()/1000),day=86400;
 db.prepare("INSERT INTO users(id,auth_issuer,auth_subject,display_name) VALUES('a','g','a','A')").run();
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(hash,'a',now-60,now+60);
 let signInAllowance=0;
 const env={ENABLE_PRIVATE_API:'true',AUTH_LIMITER:{limit:async()=>{signInAllowance++;return {success:true};}},BROADCAST_LIMITER:{limit:async()=>({success:true})},USERS};
 const call=(path,method='GET')=>api.fetch(new Request('https://example.test'+path,{method,headers:{Cookie:'__Host-praz_session='+token,'CF-Connecting-IP':'192.0.2.1',Origin:'https://prajapatijaishi.com.np'}}),env);
 const expires=()=>db.prepare('SELECT expires_at e FROM sessions').get()?.e;
 const first=await call('/v1/me');assert.equal(first.status,200);
 const age=Number(first.headers.get('Set-Cookie').match(/Max-Age=(\d+)/)[1]);assert.ok(age>29*day&&age<=30*day);assert.ok(expires()>now+29*day);
 assert.equal((await call('/v1/me')).headers.get('Set-Cookie'),null); // not again the same day
 db.prepare('UPDATE sessions SET expires_at=?').run(now+28*day);assert.ok((await call('/v1/me')).headers.get('Set-Cookie'));
 assert.equal(signInAllowance,0);
 db.prepare('UPDATE sessions SET expires_at=?').run(now);assert.equal((await call('/v1/me')).status,401); // an ended session is not revived
 db.prepare('UPDATE sessions SET expires_at=?').run(now+day);
 assert.equal((await call('/v1/logout','POST')).status,200);assert.equal(expires(),undefined);assert.equal((await call('/v1/me')).status,401);
});
