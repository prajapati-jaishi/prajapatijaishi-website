import test from 'node:test';
import assert from 'node:assert/strict';
import api from './api.mjs';
const call=(path,options={},env={ENABLE_PRIVATE_API:'true'})=>api.fetch(new Request('https://example.test'+path,options),env);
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

for(const path of ['/v1/me','/v1/portfolios','/v1/matches']) {
 test(path+' locked by default',async()=>assert.equal((await call(path,{},{})).status,503));
}
test('registration locked by default',async()=>assert.equal((await call('/v1/me',{method:'POST'},{})).status,503));
test('health remains public during lockdown',async()=>assert.equal((await call('/health',{},{})).status,200));
test('security headers',async()=>{const res=await call('/health');assert.equal(res.headers.get('X-Frame-Options'),'DENY');assert.equal(res.headers.get('Cache-Control'),'no-store');assert.equal(res.headers.get('Referrer-Policy'),'no-referrer');});
