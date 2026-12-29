import test from 'node:test';import assert from 'node:assert/strict';
import {readShares,merge,compare,purchase,amount,lastPrices} from '../../account/share-list.mjs';
import {validRow} from './transactions.mjs';
const get=t=>readShares(t).rows.map(r=>[r.symbol,r.qty,r.cost]);
test('typed lists are read, with or without a cost',()=>{assert.deepEqual(get('nabil 120\nCHCL 1,250 480.50\r\nHBL, 30\nNTC: 10\nNICA,120,450'),[['NABIL','120',null],['CHCL','1250','480.5'],['HBL','30',null],['NTC','10',null],['NICA','120','450']]);});
test('the Mero Share portfolio is read when copied as a table',()=>{const t='S.N\tScrip\tCurrent Balance\tPrevious Closing Price\tValue as of Previous Closing Price\tLast Transaction Price (LTP)\tValue as of LTP\n1\tNABIL\t120\t500.00\t60,000.00\t505.00\t60,600.00\n2\tCHCL\t1,250\t480\t600,000\t482\t602,500\nTotal :\t\t\t\t660,000\t\t663,100';assert.deepEqual(get(t),[['NABIL','120',null],['CHCL','1250',null]]);});
test('and when a phone puts every cell on its own line, or drops the headings',()=>{assert.deepEqual(get('Scrip\nCurrent Balance\nLast Transaction Price (LTP)\nValue as of LTP\n1\nNABIL\n120\n500.00\n60,000.00\n2\nCHCL\n50\n480\n24,000\nTotal\n84,000'),[['NABIL','120',null],['CHCL','50',null]]);assert.deepEqual(get('1 NABIL 120 500.00 60,000.00\n2 CHCL 50 480 24,000'),[['NABIL','120',null],['CHCL','50',null]]);});
test('the My Shares CSV and a cost list fit together',()=>{
 const a=readShares('"#","Scrip","Current Balance","Pledge Balance","Free balance","Remarks"\n1,NABIL,"1,120",0,1120,\n2,CHCL,15,15,0,Pledged');let m=merge([],a.rows);assert.deepEqual(m.draft.map(r=>[r.symbol,r.qty,r.cost]),[['NABIL','1120',null],['CHCL','15',null]]);
 m=merge(m.draft,readShares('Scrip,WACC Rate\nNABIL,455.129\nNTC,800').rows);assert.equal(m.costs,1);assert.equal(m.extra,1);assert.equal(m.draft.length,2);assert.equal(m.draft[0].cost,'455.129');
});
test('a share count that cannot be read is reported, not guessed',()=>{const r=readShares('Scrip,Quantity\nNABIL,abc\nCHCL,0\nHBL,5');assert.deepEqual(r.bad,['NABIL','CHCL']);assert.equal(r.rows.length,1);assert.deepEqual(readShares('hello there').rows,[]);assert.equal(amount('0.00'),null);assert.equal(amount('100'),'100');assert.equal(amount('10.50'),'10.5');});
test('only shares that are not in the portfolio yet are added',()=>{
 const t=(symbol,quantity_decimal)=>({id:symbol,symbol,kind:'BUY',quantity_decimal,unit_price_decimal:'9',fee_decimal:'0',currency:'NPR',trade_date:'2026-01-01'}),draft=merge([],readShares('A1 10\nB1 10\nC1 10.5 7\nD1 10').rows).draft;
 const r=compare(draft,[t('B1','10'),t('C1','4'),t('D1','12')],'NPR');assert.deepEqual(r.map(x=>[x.state,x.add]),[['new','10'],['same',null],['more','6.5'],['fewer',null]]);
 assert.ok(validRow(purchase(r[2],'2026-02-01','NPR')));
});
test('the last closing price wins, whatever the order',()=>{const p=lastPrices([{series:{A:[[0,1]],B:[[0,5]]}},null,{series:{A:[[2,3],[1,2]]}}]);assert.deepEqual([...p],[['A',3],['B',5]]);});
