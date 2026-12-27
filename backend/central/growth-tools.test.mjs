import test from 'node:test';
import assert from 'node:assert/strict';
import {compoundProjection,marketHeatmap} from '../../apps/prazinvest/planning.mjs';
import {dayKey,questionsFor,readAnswers,scoreAnswers} from '../../js/daily-challenge.mjs';
import {guidePath,parseReadingList,toggleSaved} from '../../js/reading-list.mjs';
import {engagement,dailyCSV} from '../../js/business-metrics.mjs';
import {validateDraft,draftsFrom} from '../../js/editorial-drafts.mjs';
test('compound: zero, positive, negative and invalid assumptions',()=>{
 const p={principal:1000,monthly:100,annualRate:0,years:2};
 assert.equal(compoundProjection(p).at(-1).balance,3400);
 assert.ok(compoundProjection({...p,annualRate:10}).at(-1).balance>3400);
 assert.ok(compoundProjection({...p,annualRate:-10}).at(-1).balance<3400);
 assert.throws(()=>compoundProjection({...p,years:0}));assert.throws(()=>compoundProjection({...p,monthly:NaN}));
});
test('heatmap excludes no-trade, stale, unreported percentages',()=>{
 const r={symbol:'A',fresh:true,hasPct:true,pct:0,stamp:'2026-12-27T10:00:00Z',turnover:12};
 assert.deepEqual(marketHeatmap([r,{...r,symbol:'B',pct:-1,turnover:20},{...r,symbol:'C',hasPct:false},{...r,symbol:'D',fresh:false},{...r,symbol:'E',turnover:0},{...r,symbol:'F',stamp:''}]).map(x=>[x.symbol,x.tone]),[['B','down'],['A','flat']]);
});
test('daily challenge rotates Nepal dates, validates and scores answers',()=>{
 assert.equal(dayKey(new Date('2026-12-26T18:30:00Z')),'2026-12-27');const day='2026-12-27',q=questionsFor(day);
 assert.equal(q.length,3);assert.notDeepEqual(q,questionsFor('2026-12-28'));const a=q.map(x=>x[3]);assert.equal(scoreAnswers(a,q),3);
 assert.deepEqual(readAnswers(JSON.stringify({day,answers:[0,9,0]}),day),[0]);assert.deepEqual(readAnswers(JSON.stringify({day:'2020-01-01',answers:a}),day),[]);
});
test('reading list rejects external paths, deduplicates, supports removal',()=>{
 assert.equal(guidePath('//evil.com'),null);assert.equal(guidePath('/techhub/../a.html'),null);
 const p='/techhub/sql-running-totals.html',r=toggleSaved([],p,'Running totals');assert.equal(r.length,1);
 assert.deepEqual(parseReadingList(JSON.stringify([...r,...r])),r);assert.deepEqual(toggleSaved(r,p,'Running totals'),[]);
});
test('engagement does not invent unavailable unique counts; CSV protects formulas',()=>{
 const data={since:'2026-12-01',series:[{day:'2026-12-02'}],totals:{people:10,fresh:7,visits:20,views:40}};
 assert.deepEqual(engagement(data),{returning:3,returnRate:30,viewsPerVisit:2});assert.equal(engagement({...data,since:'2026-12-03'}).returning,null);
 assert.equal(dailyCSV([{day:'=cmd',people:1},{day:'2026-12-02',people:'=cmd',visits:2,views:3}]),'date,unique_visitors,visits,page_views\r\n2026-12-02,0,2,3\r\n');
});
test('editorial review rejects unsafe source URLs or unknown categories',()=>{
 const r={title:'SQL guide',summary:'Original summary',source:'https://docs.oracle.com/',category:'TechHub'};
 assert.deepEqual(validateDraft(r),r);assert.equal(validateDraft({...r,source:'javascript:alert(1)'}),null);assert.equal(validateDraft({...r,source:'https://user:pw@example.com/'}),null);assert.equal(validateDraft({...r,category:'unknown'}),null);assert.deepEqual(draftsFrom(JSON.stringify([r,null])),[r]);
});
