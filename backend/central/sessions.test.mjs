import test from 'node:test';
import assert from 'node:assert/strict';
import {hashToken,createSession,readSession,revokeSession} from './sessions.mjs';
test('invalid session token rejected',async()=>assert.rejects(hashToken('invalid')));
test('hash is deterministic and not plaintext',async()=>{const t='a'.repeat(64);assert.equal(await hashToken(t),await hashToken(t));assert.notEqual(await hashToken(t),t);});
test('session lifecycle with mock database',async()=>{
 const rows=new Map();
 const db={prepare(sql){return {bind(...a){return {async run(){if(sql.startsWith('INSERT')) rows.set(a[0],{user_id:a[1],expires_at:a[3]});else if(sql.startsWith('DELETE'))rows.delete(a[0]);else throw Error('unexpected SQL');},async first(){const r=rows.get(a[0]);return r&&r.expires_at>a[1]?r:null;}};}};}};
 const a=await createSession(db,'user-a'),b=await createSession(db,'user-b');
 assert.notEqual(a.token,b.token);assert.equal(rows.has(a.token),false);
 assert.equal((await readSession(db,a.token)).user_id,'user-a');
 assert.equal((await readSession(db,b.token)).user_id,'user-b');
 rows.get(await hashToken(a.token)).expires_at=0;
 assert.equal(await readSession(db,a.token),null);
 await revokeSession(db,b.token);assert.equal(await readSession(db,b.token),null);
});
