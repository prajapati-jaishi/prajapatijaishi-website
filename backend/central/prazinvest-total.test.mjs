import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../../apps/prazinvest/total.mjs';
import {normalizePreferences} from '../../account/preferences.mjs';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const usd = {npr: 136, inr: 85, eur: 0.92, gbp: 0.79, aud: 1.52, btc: 0.00001, xau: 0.0005};
const fx = T.fxFrom(usd);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b);

test('exchange rates: every display currency is needed, and amounts convert through the dollar', () => {
  assert.deepEqual(fx, {USD: 1, NPR: 136, INR: 85, EUR: 0.92, GBP: 0.79, AUD: 1.52});
  assert.equal(T.fxFrom({npr: 136}), null);
  assert.equal(T.fxFrom({...usd, gbp: 0}), null);
  close(T.convert(136, 'NPR', 'USD', fx), 1);
  close(T.convert(1, 'GBP', 'NPR', fx), 136 / 0.79);
  assert.equal(T.convert(5, 'NPR', 'NPR', null), 5);
  assert.equal(T.convert(5, 'NPR', 'USD', null), null);
});

test('total adds every kind in one currency and keeps out what cannot be converted', () => {
  const items = [
    {group: 'NEPSE shares', label: 'NABIL', currency: 'NPR', value: 13600, invested: 10880},
    {group: 'Crypto', label: 'BITCOIN', currency: 'USD', value: 100, invested: 150},
    {group: 'Cash', label: 'Bank', currency: 'NPR', value: 2720, invested: 2720},
    {group: 'NEPSE shares', label: 'Main profit taken', currency: 'NPR', value: 0, invested: 0, realized: 1360}];
  const t = T.total(items, 'NPR', fx);
  close(t.value, 13600 + 13600 + 2720); close(t.invested, 10880 + 20400 + 2720); close(t.realized, 1360);
  close(t.profit, t.value - t.invested + 1360);
  assert.deepEqual(t.groups.map(g => g.name), ['NEPSE shares', 'Crypto', 'Cash']);
  close(t.groups.reduce((n, g) => n + g.pct, 0), 100);
  const noRates = T.total(items, 'NPR', null);
  assert.deepEqual(noRates.missing, ['BITCOIN']); close(noRates.value, 16320);
  close(T.total(items, 'USD', fx).value, 100 + 100 + 20);
});

test('saved values: one entry a day, readable in any currency at that day’s rate', () => {
  const e = T.entry('2026-12-01', {value: 1000.123, invested: 900, realized: 10}, fx);
  assert.deepEqual(e, ['2026-12-01', 1000.12, 900, 10, 136, 85, 0.92, 0.79, 1.52]);
  const v = T.inCurrency(e, 'NPR'); close(v.value, 1000.12 * 136); close(v.put, 890 * 136); close(v.profit, 110.12 * 136);
  assert.deepEqual(T.readHistory([e, ['bad'], ['2026-13-40', 1, 1, 0, 1, 1, 1, 1, 1], {...e}, ['2026-11-30', -1, 0, 0, 1, 1, 1, 1, 1]]), [e]);
  const later = T.entry('2026-12-01', {value: 5, invested: 5, realized: 0}, fx), list = T.addEntry([e], later);
  assert.equal(list.length, 1); assert.equal(list[0][1], 5);
  assert.deepEqual(T.mergeHistory([e], [later]).map(x => x[1]), [5]);
});

test('older saved values are thinned but month ends stay, and the list fits in one account record', () => {
  let list = [];
  for (let d = Date.parse('2023-01-01'); d <= Date.parse('2026-12-29'); d += 864e5) {
    const day = new Date(d).toISOString().slice(0, 10);
    list = T.addEntry(list, T.entry(day, {value: 1e7 + d / 1e6, invested: 9e6, realized: 12345.67}, fx), day);
  }
  assert.ok(JSON.stringify({v: 1, cash: [], history: list}).length < 32768);
  const days = new Set(list.map(e => e[0]));
  for (const m of ['2023-01-31', '2024-02-29', '2025-06-30', '2026-11-30']) assert.ok(days.has(m), m);
  assert.ok(days.has('2026-12-29') && days.has('2026-09-15'));
  assert.ok(!days.has('2023-03-15'));
});

test('performance leaves out money added or taken out', () => {
  const day = (d, value, invested, realized = 0) => T.entry(d, {value, invested, realized}, {...fx, NPR: 100});
  const h = [day('2026-10-31', 1000, 1000), day('2026-11-15', 2100, 2000), day('2026-11-30', 2200, 2000), day('2026-12-10', 1900, 1700, 100)];
  const nov = T.change(h, 'USD', '2026-11-01', '2026-11-31');
  close(nov.gain, 200); assert.equal(nov.partial, false); close(nov.pct, 200 / (1000 + 500) * 100);
  const dec = T.change(h, 'USD', '2026-12-01');
  close(dec.gain, 100); // a sale of shares that cost 300 took 400 out; its 100 profit stays counted
  assert.equal(T.change(h, 'USD', '2027-01-01'), null);
  const first = T.change(h.slice(1), 'USD', '2026-11-01');
  assert.equal(first.partial, true); assert.equal(first.from, '2026-11-15');
  assert.deepEqual(T.months(h, 'USD').map(m => m.month), ['2026-12', '2026-11']);
  close(T.months(h, 'NPR')[1].gain, 200 * 100);
});

test('what is counted: account portfolios, the device list and Global Portfolio rows', () => {
  const tx = (symbol, kind, q, p, date, id) => ({id, symbol, kind, quantity_decimal: q, unit_price_decimal: p, fee_decimal: '0', currency: 'NPR', trade_date: date});
  const nepal = T.accountItems({name: 'Main', market: 'NEPAL', currency: 'NPR'}, [tx('NABIL', 'BUY', '10', '500', '2026-01-01', 'a'), tx('NABIL', 'SELL', '5', '600', '2026-02-01', 'b'), tx('NABIL', 'CASH_DIVIDEND', '5', '10', '2026-03-01', 'c')], s => s === 'NABIL' ? 700 : undefined);
  assert.deepEqual(nepal.map(i => [i.label, i.value, i.invested, i.realized ?? 0]), [['Main NABIL', 3500, 2500, 0], ['Main profit taken', 0, 0, 550]]);
  const global = T.accountItems({name: 'US', market: 'GLOBAL', currency: 'NPR'}, [tx('AAPL', 'BUY', '2', '100', '2026-01-01', 'd')], () => 999);
  assert.deepEqual(global.map(i => [i.group, i.value, i.atCost]), [['Global shares', 200, true]]);
  assert.equal(T.accountItems({name: 'X', market: 'NEPAL', currency: 'NPR'}, [tx('NABIL', 'SELL', '1', '1', '2026-01-01', 'e')], () => 1), null);
  const dev = T.deviceItems([{symbol: 'NABIL', qty: 10, buy: null, price: 500}, {symbol: 'CHCL', qty: 2, buy: 300, price: 350}], s => s === 'NABIL' ? 520 : undefined, new Set(['CHCL']));
  assert.deepEqual(dev.map(i => [i.label, i.value, i.invested]), [['NABIL', 5200, 5200]]);
  const glob = T.globalItems([{symbol: 'Bitcoin', kind: 'Crypto', currency: 'USD', qty: 0.5, buy: 50000, price: 1}, {symbol: 'Gold', kind: 'Gold', currency: 'NPR', qty: 2, buy: 100, price: 120}], {date: '2026-12-29', usd}, new Map());
  assert.deepEqual(glob.map(i => [i.group, Math.round(i.value), i.invested]), [['Crypto', 50000, 25000], ['Gold and silver', 240, 200]]);
});

test('cash entries are checked, and the currency setting takes the six display currencies', () => {
  assert.deepEqual(T.readCash([{name: ' Bank ', amount: 10, currency: 'AUD'}, {name: '', amount: 1, currency: 'NPR'}, {name: 'x', amount: -1, currency: 'NPR'}, {name: 'y', amount: 1, currency: 'JPY'}, null]), [{name: 'Bank', amount: 10, currency: 'AUD'}]);
  assert.equal(T.readCash(Array.from({length: 40}, (_, i) => ({name: 'c' + i, amount: 1, currency: 'NPR'}))).length, T.MAX_CASH);
  for (const c of T.CURRENCIES) assert.equal(normalizePreferences({currency: c}).currency, c);
  assert.equal(normalizePreferences({currency: 'JPY'}).currency, 'NPR');
  const page = read('apps/prazinvest/index.html'), account = read('account/index.html');
  for (const c of T.CURRENCIES) { assert.match(page, new RegExp('<option>' + c + '</option>')); assert.match(account, new RegExp('<option>' + c + '</option>')); }
  assert.doesNotMatch(account, /portfolio-snapshots/);
});
