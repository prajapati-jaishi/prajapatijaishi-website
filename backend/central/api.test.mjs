import test from 'node:test';
import assert from 'node:assert/strict';
import api from './api.mjs';
const call=(path,options={})=>api.fetch(new Request('https://example.test'+path,options),{});
test('health is public',async()=>assert.equal((await call('/health')).status,200));
test('foreign origin rejected',async()=>assert.equal((await call('/health',{headers:{Origin:'https://evil.example'}})).status,403));
for(const path of ['/v1/me','/v1/portfolios','/v1/matches']) {
 test(path+' rejects missing credentials',async()=>assert.equal((await call(path)).status,401));
 test(path+' rejects malformed credentials',async()=>assert.equal((await call(path,{headers:{Authorization:'Bearer invalid'}})).status,401));
}
test('preflight restricted to website',async()=>{
 const res=await call('/v1/me',{method:'OPTIONS',headers:{Origin:'https://prajapatijaishi.com.np'}});
 assert.equal(res.status,204);
 assert.equal(res.headers.get('Access-Control-Allow-Origin'),'https://prajapatijaishi.com.np');
});
