import test from 'node:test';import assert from 'node:assert/strict';
import * as C from '../../marketplace/core.mjs';
const good={id:'d-1',title:'My shop',platform:'Website',country:'Nepal',category:'Retail',audience:'10',profit:'',price:'500',currency:'NPR',about:''};
test('listing input is cleaned and bad input refused',()=>{
 const x=C.readListing(good);assert.equal(x.price,500);assert.equal(x.audience,10);assert.equal(x.profit,null);
 for(const bad of [{title:'  '},{price:0},{price:'1.005'},{price:2e6},{platform:'Bank'},{currency:'EUR'},{audience:-1},{audience:1.5},{id:'a b'}])assert.equal(C.readListing({...good,...bad}),null,JSON.stringify(bad));
 for(const s of C.SAMPLES)assert.deepEqual(C.readListing(s),s);
});
test('saved state survives a round trip and drops only damaged parts',()=>{
 const s={...C.emptyState(),saved:['s1'],compare:['s1','s2'],offers:{s4:{amount:9000.5,note:'hi'}},drafts:[C.readListing(good)],checks:{s1:['owner']},show:'NPR',fx:148.5};
 assert.deepEqual(C.readState(JSON.stringify(s)),{state:s,dropped:0});
 const r=C.readState({...s,saved:['s1','s1','gone'],compare:['s1','s2','s3','s4'],drafts:[...s.drafts,...s.drafts,{id:'x'}],offers:{s1:{amount:'no'}},fx:-1});
 assert.deepEqual(r.state.saved,['s1']);assert.equal(r.state.compare.length,3);assert.equal(r.state.drafts.length,1);assert.equal(r.dropped,3);assert.equal(r.state.fx,null);
 for(const bad of ['null','[]','{"version":2}','x'])assert.throws(()=>C.readState(bad));
});
test('price filters and sorting compare in one currency',()=>{
 const ids=(f,fx)=>C.browse(C.SAMPLES,f,fx).map(x=>x.id);
 assert.deepEqual(ids({sort:'low',unit:'USD'},150),['s3','s4','s1','s2','s6','s5']);
 assert.deepEqual(ids({sort:'low',unit:'USD'},null),['s3','s1','s2','s6','s4','s5']);
 assert.deepEqual(ids({sort:'high',unit:'USD'},null).slice(-2),['s4','s5']);
 assert.deepEqual(ids({max:'100',unit:'USD'},150),['s1','s3','s4']);
 assert.deepEqual(ids({q:'nepal food'},150),['s5']);
 assert.equal(ids({earning:true}).includes('s3'),false);
 assert.equal(ids({sort:'payback'}).at(-1),'s3');
});
test('tools add up',()=>{
 assert.deepEqual(C.valuation(100,24,36),{low:2400,high:3600});assert.equal(C.valuation(100,36,24),null);assert.equal(C.valuation(NaN,1,2),null);
 assert.deepEqual(C.dealCost({price:1000,buyerFee:2,extra:30,sellerFee:3,cost:470,tax:10}),{pays:1050,fee:30,tax:50,receives:920});
 assert.equal(C.dealCost({price:100,cost:500,tax:10}).tax,0);assert.equal(C.dealCost({price:0}),null);
 assert.equal(C.listingScore({}).score,0);assert.equal(C.listingScore({title:'A long enough title',about:'Includes the domain. '.repeat(5),profit:0,audience:1,price:1}).score,100);
});
