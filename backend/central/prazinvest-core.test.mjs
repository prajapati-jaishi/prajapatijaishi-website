import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as C from '../../apps/prazinvest/core.mjs';
import * as H from '../../apps/prazinvest/holdings.mjs';
import {sectorMoves} from '../../apps/prazinvest/market.mjs';
import {indicators} from '../../apps/prazinvest/technical.mjs';
const scope = {}; new Function('window', readFileSync(new URL('../../apps/shared/nepse-fees.js', import.meta.url), 'utf8'))(scope); const F = scope.NEPSE;

test('one importer reads Mero Share, exported and purchase cost files', () => {
  const csv = '\uFEFF"S.N","Scrip","Current Balance","Previous Closing Price","Value as of Previous Closing Price","Last Transaction Price (LTP)","Value as of LTP"\r\n"1","NABIL","1,000","500","500000","552.5","552500"\r\n"2","ZERO","0","1","0","1","0"\r\n"Total :","","","","500000","","552500"\r\n';
  assert.deepEqual(C.parseHoldings(csv), {holdings: [{symbol: 'NABIL', qty: 1000, cost: null, price: 552.5}]});
  assert.throws(() => C.parseHoldings('a,b\n1,2')); assert.throws(() => C.parseHoldings(csv + '"3","NABIL","1","1","1","1","1"'));
  assert.deepEqual([...C.parseHoldings('S.N,Scrip Name,WACC Calculated Quantity,WACC Rate,Total Cost\n1,NABIL,10,"1,450.50",14505').costs], [['NABIL', 1450.5]]);
  assert.deepEqual(C.parseHoldings('symbol,quantity,buy_price,current_price\nnica,5,300,310\nNICA,5,400,310').holdings, [{symbol: 'NICA', qty: 10, cost: 350, price: 310}]);
  assert.deepEqual(C.parseHoldings('Scrip,Current Balance,Last Transaction Price (LTP),WACC Rate\nNICA,3,250,\nNABIL,2,500,480.5').holdings.map(x => x.cost), [null, 480.5]);
});
test('saved holdings: old rows open unchanged, repeats combine, unreadable rows are counted', () => {
  const plain = {symbol: 'CHCL', qty: 50, buy: 390, price: 332}, bonus = {symbol: 'NABIL', qty: 12, buy: 500, price: 550, base: {qty: 10, buy: 600}, actions: [{kind: 'BONUS', qty: 2, price: 0, fee: 0}]};
  assert.deepEqual(H.readRows(JSON.stringify([plain, bonus])), {rows: [plain, bonus], dropped: 0});
  const r = H.readRows(JSON.stringify([{symbol: 'NABIL', qty: 10, buy: 500, price: 550}, bonus, {symbol: '<b>', qty: 1, buy: 1, price: 1}]));
  assert.equal(r.dropped, 1); assert.equal(r.rows.length, 1); assert.equal(r.rows[0].qty, 22); assert.equal(r.rows[0].buy, 500); assert.equal(H.extra(r.rows[0]), 2);
  assert.throws(() => H.readRows('{"a":1}')); assert.deepEqual(H.readRows(null).rows, []);
});
test('the older Mero Share list moves over without changing Nepal Portfolio share counts', () => {
  const old = C.readSaved(JSON.stringify({rows: [['NABIL', 'Unclassified', 120, null, 500], ['NICA', 'x', 30, 301.5, 250], ['CHCL', 'x', 50, 400, 330]], source: 'CSV prices'})).holdings;
  const m = H.mergeOld([{symbol: 'NABIL', qty: 100, buy: 480, price: 552}, {symbol: 'CHCL', qty: 50, buy: 390, price: 332}], old);
  assert.deepEqual(m.rows, [{symbol: 'NABIL', qty: 100, buy: 480, price: 552}, {symbol: 'CHCL', qty: 50, buy: 390, price: 332}, {symbol: 'NICA', qty: 30, buy: 301.5, price: 250}]);
  assert.deepEqual(m.added, ['NICA']); assert.deepEqual(m.different, [{symbol: 'NABIL', qty: 120, buy: null}]);
  assert.equal(C.readSaved(null), null); assert.throws(() => C.readSaved('{"rows":[["bad symbol","",1,null,1]]}'));
});
test('importing again keeps costs, bonus details and stocks missing from the file', () => {
  const bonus = H.build('NABIL', {qty: 10, buy: 600}, 550, [{kind: 'BONUS', qty: 2, price: 0, fee: 0}]), rows = [bonus, {symbol: 'NICA', qty: 5, buy: 300, price: 1}, {symbol: 'SOLD', qty: 1, buy: 1, price: 1}];
  const m = H.applyImport(rows, [{symbol: 'NABIL', qty: 12, cost: null, price: 560}, {symbol: 'NICA', qty: 8, cost: null, price: 250}, {symbol: 'CHCL', qty: 1, cost: null, price: 3}]);
  assert.deepEqual(m.rows[0], {...bonus, price: 560}); assert.deepEqual(m.rows[1], {symbol: 'NICA', qty: 8, buy: 300, price: 250});
  assert.deepEqual([m.added, m.changed, m.missing], [['CHCL'], ['NICA'], ['SOLD']]); assert.equal(m.rows.length, 4); assert.equal(m.rows[3].buy, null);
  assert.equal(H.setCost(bonus, 1200).buy, 1000); assert.equal(H.build('A', {qty: 10, buy: null}, 1, bonus.actions).buy, null);
});
test('sector moves use the last two sessions across a month change', () => {
  const m = sectorMoves([{dates: ['2026-11-30'], series: {BANKSUBIND: [[0, 100]], NEPSE: [[0, 1]]}}, {dates: ['2026-12-01'], series: {BANKSUBIND: [[0, 102]], NEPSE: [[0, 2]], TRDIND: [[0, 5]]}}]);
  assert.deepEqual(m.map(x => [x.name, +x.pct.toFixed(6), x.date]), [['Banking', 2, '2026-12-01']]);
});
test('every PrazInvest page has the same menu, styles, logo and light/dark script', () => {
  const pages = ['prazinvest', 'global-portfolio', 'global-markets', 'ipo-checker'].map(p => readFileSync(new URL('../../apps/' + p + '/index.html', import.meta.url), 'utf8'));
  const menu = s => [s.match(/<div class="side">[\s\S]*?<\/div>/)[0], s.match(/<div class="topbar">[\s\S]*?<\/details><\/div>/)[0], s.match(/<nav class="mobile"[\s\S]*?<\/nav>/)[0]].join('').replaceAll(' aria-current="page"', '');
  for (const s of pages) { assert.equal(menu(s), menu(pages[0])); assert.match(s, /href="\/css\/prazinvest\.css\?v=\d+"/); assert.match(s, /<body><script src="\/js\/prazinvest-theme\.js\?v=\d+">/); assert.doesNotMatch(s, /<style/); assert.match(menu(s), /class="topbar">[\s\S]*?href="\/">⌂ Home/); assert.match(s, /\| PrazInvest<\/title>/); }
});
test('summary: today, partial costs and after-tax profit', () => {
  const {quotes} = C.readQuotes([{symbol: 'AAA', ltp: 110, change: 10, percent_change: 10, last_updated: '2026-12-23T12:00'}, {symbol: 'BBB', ltp: 50, change: 5, percent_change: 11, last_updated: '2026-12-21'}]);
  const s = C.summarize([{symbol: 'AAA', qty: 100, cost: 90, price: 1}, {symbol: 'BBB', qty: 10, cost: null, price: 1}], {quotes, fees: F});
  assert.equal(s.value, 11500); assert.equal(s.today, 1000); assert.equal(s.gain, 2000); assert.equal(s.costed, 1);
  // 11,000 sale: commission 39.60, SEBON 1.65, DP 25; tax 5% of the 1,933.75 gain.
  assert.ok(Math.abs(s.netProfit - (1933.75 - 96.69)) < .011);
});
test('selling at break-even returns the cost, and a loss has no tax', () => {
  const p = C.breakEven(100, 500, F), r = C.sellResult(100, p, 500, .05, F);
  assert.ok(r.gain >= 0 && r.gain < 1.5); assert.ok(C.sellResult(100, p - .01, 500, .05, F).gain < 0); assert.equal(C.sellResult(100, 400, 500, .05, F).tax, 0);
  const a = C.averageDown(100, 500, 100, 400, F); assert.equal(a.qty, 200); assert.ok(a.cost > 450 && a.cost < 451);
});
test('value history fills gaps, flags adjustments and reports missing stocks', () => {
  const files = [{dates: ['2026-11-30'], series: {AAA: [[0, 100]]}}, {dates: ['2026-12-01', '2026-12-02', '2026-12-03'], series: {AAA: [[0, 102], [2, 80]], BBB: [[1, 10]]}}];
  const v = C.valueHistory([{symbol: 'AAA', qty: 1}, {symbol: 'BBB', qty: 1}, {symbol: 'CCC', qty: 1}], files, '2026-12-01');
  assert.deepEqual(v.points.map(p => p.value), [112, 112, 90]); assert.deepEqual(v.missing, ['CCC']); assert.deepEqual(v.late, ['BBB']); assert.deepEqual(v.jumps, [{symbol: 'AAA', date: '2026-12-03'}]);
});
test('risk: a portfolio moving twice as much as the index has beta 2', () => {
  let a = 100, b = 100; const p = [], m = [];
  for (let i = 0; i < 40; i++) { const x = i % 2 ? .01 : -.008; const date = 'd' + i; p.push({date, value: a}); m.push({date, value: b}); a *= 1 + 2 * x; b *= 1 + x; }
  assert.ok(Math.abs(C.risk(p, m).beta - 2) < 1e-9);
  assert.ok(Math.abs(C.risk([{date: 'a', value: 100}, {date: 'b', value: 80}, {date: 'c', value: 90}]).drawdown - 20) < 1e-9); assert.equal(C.risk([{date: 'a', value: 1}]), null);
});
test('company figures use the newest report and drop stale ones', () => {
  const r = C.latestReport([{fy: '2024-2025', eps: 1, net_worth_per_share: 1}, {fy: '2025-2026', quarter: 'Second Quarter', eps: 2}, {fy: '2025-2026', quarter: 'Third Quarter', eps: 20, net_worth_per_share: 200, paid_up_capital: 1000}]);
  assert.equal(r.eps, 20); const f = C.fundamentals(400, r, {recent: true, cash: 8, bonus: 0}, {year: 2026});
  assert.equal(f.pe, 20); assert.equal(f.pbv, 2); assert.equal(f.yield, 2); assert.equal(f.cap, 4000); assert.equal(C.fundamentals(400, r, null, {year: 2030}).pe, null);
  const d = C.latestDividends({symbols: ['A', 'B'], columns: ['symbol', 'bonus', 'cash', 'total', 'announce', 'bookclose', 'fiscalYear'], records: [[0, '5.00', null, '5', '2025-01-01', null, '2081/2082'], [0, null, '10', '10', '2026-01-01', null, '2082/2083'], [1, null, '7', '7', '2020-01-01', null, '2076/2077']]});
  assert.equal(d.get('A').cash, 10); assert.equal(d.get('A').bonus, 0); assert.equal(d.get('B').recent, false);
});
test('book close dates: US, day-first and Bikram Sambat', () => {
  const body = s => 'Book Close Date : ' + s, bs = x => (assert.deepEqual([x.y, x.m, x.d], [2083, 9, 17]), '2027-01-01');
  const e = C.bookCloses([{symbol: 'A', body: body('12/29/2026') + '\nCash Dividend: 4.42%\nBonus Shares: 14%'}, {symbol: 'B', body: body('30/12/2026')}, {symbol: 'C', body: body('9/17/2083')}, {symbol: 'D', body: body('12/1/2026')}, {symbol: 'A', body: body('12/29/2026')}, {symbol: 'E', body: body('99/99/2026')}], '2026-12-23', bs);
  assert.deepEqual(e.map(x => [x.symbol, x.date]), [['A', '2026-12-29'], ['B', '2026-12-30'], ['C', '2027-01-01']]); assert.equal(e[0].bonus, '14');
});
test('screener filters, sorts missing figures last, and alerts fire once', () => {
  const rows = [{symbol: 'A', name: 'Alpha', sector: 'X', pe: 10, pct: 1, fresh: true}, {symbol: 'B', name: 'Beta', sector: 'Y', pe: null, pct: -1, fresh: true}, {symbol: 'C', name: 'Gamma', sector: 'X', pe: 30, pct: 0, fresh: true}], ids = o => C.screen(rows, o).map(r => r.symbol).join('');
  assert.equal(ids({sort: 'pe', dir: 1}), 'ACB'); assert.equal(ids({sort: 'pe', dir: -1}), 'CAB'); assert.equal(ids({maxPe: 15}), 'A'); assert.equal(ids({text: 'gam'}), 'C'); assert.equal(ids({preset: 'watch', watch: new Set('B')}), 'B');
  const a = [{symbol: 'A', side: 'above', price: 100}], q = new Map([['A', {price: 100}]]); assert.equal(C.checkAlerts(a, q, 't').length, 1); assert.equal(C.checkAlerts(a, q, 't').length, 0);
  assert.deepEqual(C.readList('not json', C.validAlert), []);
});
test('MACD signal lines up with its first possible day', () => {
  const s = indicators(Array.from({length: 40}, (_, i) => ({close: 100 + i})));
  assert.equal(s.signal[32], null); assert.notEqual(s.signal[33], null); assert.equal(s.rsi.at(-1), 100);
});
test('global portfolio automatic prices', async () => {
  const {autoPrice, readRates} = await import('../../apps/global-portfolio/rates.mjs'), r = readRates({date: '2026-12-23', usd: {npr: 150, xau: 1 / 4000, btc: 1 / 50000}});
  assert.ok(Math.abs(autoPrice({kind: 'Gold', symbol: 'Gold', unit: 'tola', currency: 'NPR'}, r) - 4000 * 11.6638038 / 31.1034768 * 150) < 1e-6);
  assert.equal(autoPrice({kind: 'Gold', symbol: 'Gold', currency: 'USD'}, r), null); assert.equal(Math.round(autoPrice({kind: 'Crypto', symbol: 'Bitcoin', currency: 'USD'}, r)), 50000);
  assert.equal(autoPrice({kind: 'US stock', symbol: 'BTC', currency: 'USD'}, r), null); assert.equal(autoPrice({kind: 'Nepal stock', symbol: 'nabil', currency: 'NPR'}, null, new Map([['NABIL', 552]])), 552);
  assert.throws(() => readRates({}));
});
test('old dashboard address forwards to the new one', () => {
  const s = readFileSync(new URL('../../apps/prazinvest-beta/index.html', import.meta.url), 'utf8');
  assert.match(s, /location\.replace\('\.\.\/prazinvest\/' \+ location\.search \+ location\.hash\)/); assert.match(s, /name="robots" content="noindex"/);
  const p = readFileSync(new URL('../../apps/portfolio/index.html', import.meta.url), 'utf8'); assert.match(p, /location\.replace\('\.\.\/prazinvest\/#holdings'\)/); assert.match(p, /name="robots" content="noindex"/);
});
