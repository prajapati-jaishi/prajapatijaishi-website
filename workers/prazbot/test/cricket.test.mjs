import test from 'node:test';
import assert from 'node:assert/strict';
import { cricket } from '../src/cricket.js';
test('shared Nepal-day rankings, validation, limits and privacy',async()=>{
 const items=new Map();
 const limit=async()=>({success:true});
 const env={LIVE:{put:async(k,v,o)=>items.set(k,o.metadata),list:async({prefix,limit})=>({keys:[...items.keys()].filter(k=>k.startsWith(prefix)).sort().slice(0,limit).map(k=>({metadata:items.get(k)}))})},PER_VISITOR:{limit},SITE_WIDE:{limit}};
 const url='https://example.com/cricket/daily';
 const get=async()=> (await cricket(new Request(url),env)).json();
 const {day,target}=await get();
 const post=async(o,origin='https://prajapatijaishi.com.np')=>{
  const body=JSON.stringify({alias:'AAA00000',runs:target,wickets:0,balls:5,day,...o});
  return (await cricket(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json','content-length':String(body.length)},body}),env)).status;
 };
 assert.equal(await post({day:'2000-01-01'}),409);
 assert.equal(await post({},'https://example.org'),403);
 for(const bad of [{runs:99},{alias:'<script>'},{balls:7},{wickets:2},{runs:0},{runs:1.2}])assert.equal(await post(bad),400);
 assert.equal(await post({}),201);
 assert.equal(await post({balls:4,name:'private'}),201);
 assert.equal(await post({alias:'BBBBBBBB',runs:target-1,balls:6}),201);
 const board=await get();
 assert.deepEqual(board.rows.map(r=>r.balls),[4,6]);
 assert(!JSON.stringify(board).includes('private'));
 env.PER_VISITOR.limit=async()=>({success:false});
 assert.equal(await post({}),429);
});
