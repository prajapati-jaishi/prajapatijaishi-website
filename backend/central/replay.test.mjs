import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { consumeGoogleToken } from './replay.mjs';
function store(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('./migrations/users/0003.sql',import.meta.url),'utf8'));
 return {db,prepare(sql){return {bind(...args){return {async run(){return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}};}};}};}};
}
const expiry=()=>Math.floor(Date.now()/1000)+300;
test('first exchange accepted and repeat rejected',async()=>{const s=store();assert.equal(await consumeGoogleToken(s,'a.b.c',expiry()),true);assert.equal(await consumeGoogleToken(s,'a.b.c',expiry()),false);});
test('alternate signature encoding cannot bypass replay check',async()=>{const s=store();assert.equal(await consumeGoogleToken(s,'a.b.c',expiry()),true);assert.equal(await consumeGoogleToken(s,'a.b.c=',expiry()),false);});
test('concurrent exchanges accept only one',async()=>{const s=store();const results=await Promise.all(Array.from({length:10},()=>consumeGoogleToken(s,'a.b.c',expiry())));assert.equal(results.filter(Boolean).length,1);});
test('expired tokens rejected and expired records removed',async()=>{const s=store();assert.equal(await consumeGoogleToken(s,'a.b.c',0),false);s.db.prepare('INSERT INTO google_token_replays VALUES(?,?)').run('old',0);await consumeGoogleToken(s,'a.b.c',expiry());assert.equal(s.db.prepare('SELECT count(*) AS n FROM google_token_replays').get().n,1);});
test('database failure rejects exchange',async()=>{await assert.rejects(consumeGoogleToken({prepare(){throw Error('offline')}},'a.b.c',expiry()));});
