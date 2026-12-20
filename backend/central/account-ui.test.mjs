import test from 'node:test';import assert from 'node:assert/strict';import {accountState} from '../../account/state.mjs';
test('account UI allows approved sign-in only when API returns unauthorized',()=>{assert.equal(accountState(401).login,true);assert.equal(accountState(503).login,undefined);assert.equal(accountState(429).login,undefined);});
test('account UI shows signed-in profile and logout',()=>{assert.deepEqual(accountState(200,{id:'a',display_name:'Member'}),{message:'Signed in as Member',logout:true});assert.equal(accountState(200,{}).logout,undefined);});
