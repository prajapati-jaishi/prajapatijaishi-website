import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCheckpoint} from '../../js/cricket-checkpoint.mjs';
const valid=()=>({version:1,bw:0,lastBw:-1,fours:0,sixes:0,feed:['Ready'],state:{cfg:{team:'NEP'},bat:[{},{}],bowlers:[{}],runs:0,wk:0,legal:0,str:0,non:1,target:10}});
test('checkpoint envelope accepts bounded plain data',()=>assert.deepEqual(validateCheckpoint(valid()),valid()));
test('checkpoint rejects malformed indices and scores',()=>{for(const patch of [{bw:2},{version:2},{state:{...valid().state,runs:-1}}])assert.throws(()=>validateCheckpoint({...valid(),...patch}));});
test('checkpoint rejects HTML and prototype keys',()=>{const x=valid();x.state.bat[0].face='<img>';assert.throws(()=>validateCheckpoint(x));const y=valid();y.state.bat[0]=JSON.parse('{"__proto__":{}}');assert.throws(()=>validateCheckpoint(y));});
test('checkpoint rejects oversized payload and unexpected envelope keys',()=>{const x=valid();x.feed=Array(60).fill('a'.repeat(1000));assert.throws(()=>validateCheckpoint(x));assert.throws(()=>validateCheckpoint({...valid(),extra:1}));});
