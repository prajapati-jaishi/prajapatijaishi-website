import test from 'node:test';import assert from 'node:assert/strict';
import {validAction,applyActions,sharesFromPercent,ledger} from '../../js/share-lots.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
const t=(kind,q,p,date,fee='0',symbol='NABIL')=>({symbol,kind,quantity_decimal:String(q),unit_price_decimal:String(p),fee_decimal:fee,currency:'NPR',trade_date:date});
test('bonus shares add units but no cost, rights add their issue price',()=>{
 const bonus=applyActions({qty:100,buy:500},[{kind:'BONUS',qty:20,price:0,fee:0}]);assert.equal(bonus.qty,120);near(bonus.buy,50000/120);
 const both=applyActions({qty:100,buy:500},[{kind:'BONUS',qty:20,price:0,fee:100},{kind:'RIGHTS',qty:60,price:100,fee:5}]);assert.equal(both.qty,180);near(both.buy*both.qty,56105);
});
test('announced percentages give whole shares',()=>{assert.equal(sharesFromPercent(115,10),11);assert.equal(sharesFromPercent(100,7),7);assert.equal(sharesFromPercent(300,1.1),3);assert.equal(sharesFromPercent(5,10),0);});
test('invalid bonus or rights entries are refused',()=>{for(const a of [null,{kind:'BONUS',qty:1.5,price:0,fee:0},{kind:'BONUS',qty:1,price:100,fee:0},{kind:'RIGHTS',qty:1,price:0,fee:0},{kind:'SPLIT',qty:1,price:0,fee:0},{kind:'BONUS',qty:1,price:0,fee:-1}])assert.equal(validAction(a),false);});
test('ledger counts bonus and rights in cost and realized profit',()=>{
 const r=ledger([t('SELL',90,450,'2026-04-01'),t('BONUS',20,0,'2026-02-01','100'),t('RIGHTS',60,100,'2026-03-01'),t('BUY',100,500,'2026-01-01')],'NPR');
 const h=r.holdings.get('NABIL');assert.equal(h.q,90);near(h.cost,28050);near(r.realized,90*450-28050);
});
test('ledger handles same-day additions and a bonus credited after selling out',()=>{
 assert.equal(ledger([t('BONUS',10,0,'2026-01-01'),t('BUY',100,500,'2026-01-01')],'NPR').holdings.get('NABIL').q,110);
 const r=ledger([t('BUY',100,500,'2026-01-01'),t('SELL',100,600,'2026-02-01'),t('BONUS',10,0,'2026-03-01')],'NPR');assert.deepEqual(r.holdings.get('NABIL'),{q:10,cost:0});
});
test('ledger refuses ambiguous or incomplete history',()=>{assert.equal(ledger([t('BONUS',10,0,'2026-01-01')],'NPR'),null);assert.equal(ledger([t('BUY',10,5,'2026-01-01'),t('SELL',11,5,'2026-01-02')],'NPR'),null);assert.equal(ledger([t('SPLIT',10,0,'2026-01-01')],'NPR'),null);});
test('a sale uses shares already held before the purchases of that day',()=>{
 const r=ledger([t('BUY',10,100,'2026-01-01'),t('BUY',10,200,'2026-02-01'),t('SELL',10,300,'2026-02-01')],'NPR');near(r.realized,2000);near(r.holdings.get('NABIL').cost,2000);
 assert.equal(ledger([t('BUY',10,5,'2026-01-01'),t('SELL',4,5,'2026-01-01')],'NPR').holdings.get('NABIL').q,6);
});
test('dividends are income and do not change shares or cost',()=>{
 const r=ledger([t('BUY',100,500,'2026-01-01'),t('SELL',100,600,'2026-02-01'),t('CASH_DIVIDEND',100,10,'2026-03-01','50')],'NPR');near(r.dividends,950);near(r.realized,10000);assert.equal(r.holdings.get('NABIL').q,0);
 assert.equal(ledger([t('CASH_DIVIDEND',1,10,'2026-01-01')],'NPR'),null);
});
test('small decimal quantities add up exactly',()=>{assert.equal(ledger([t('BUY','0.1',5,'2026-01-01'),t('BUY','0.2',5,'2026-01-02'),t('SELL','0.3',5,'2026-01-03')],'NPR').holdings.get('NABIL').q,0);});
