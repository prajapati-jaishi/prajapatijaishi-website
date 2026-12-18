import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanIssue, phase, parsePipeline, nepalToday, shareIssues } from '../src/nepse.js';
import worker from '../src/main.js';

const row = (o = {}) => ({ total_units: '729000.00', issue_price: '100.00', opening_date: '2027-01-01', closing_date: '2027-01-06', final_date: '2027-01-06', issue_manager: 'NIMB Ace Capital', listing_date: null, ratio_value: null, announcement_link: 'https://www.sharesansar.com/announcementdetail/x', status: -1, company: { symbol: "<a href='https://www.sharesansar.com/company/kpl'>KPL</a>", companyname: "<a href='x'>Kantipur Pharmaceuticals Lab Limited</a>" }, ...o });

test('cleanIssue strips links and reads numbers and dates', () => {
  const i = cleanIssue(row(), 1);
  assert.equal(i.symbol, 'KPL');
  assert.equal(i.company, 'Kantipur Pharmaceuticals Lab Limited');
  assert.equal(i.type, 'IPO');
  assert.equal(i.units, 729000);
  assert.equal(i.last, null);
});

test('phase: approved, upcoming, open until the last date, closed', () => {
  assert.equal(phase(cleanIssue(row({ opening_date: '', closing_date: '', final_date: '', status: -2 }), 1), '2026-12-18'), 'approved');
  assert.equal(phase(cleanIssue(row(), 1), '2026-12-18'), 'upcoming');
  assert.equal(phase(cleanIssue(row({ final_date: '2027-01-15' }), 1), '2027-01-10'), 'open');
  assert.equal(phase(cleanIssue(row(), 1), '2027-01-07'), 'closed');
  assert.equal(phase(cleanIssue(row({ final_date: '2027-01-15', status: 1 }), 1), '2027-01-10'), 'closed', 'closed early once subscribed');
});

test('nepalToday uses UTC+5:45', () => {
  assert.equal(nepalToday(Date.parse('2026-12-18T18:20:00Z')), '2026-12-19');
  assert.equal(nepalToday(Date.parse('2026-12-18T18:10:00Z')), '2026-12-18');
});

const sebon = '<table class="table"><thead><tr><th>Title</th></tr></thead><tbody> <tr> <td>List of Applications for IPO -2083/08/09</td> <td>2026-11-25</td> <td><a href="https://www.sebon.gov.np/uploads/2026/11/25/a.pdf" target="_blank">English</a></td> <td></td> </tr></tbody></table>';

test('parsePipeline reads title, date and PDF', () => {
  assert.deepEqual(parsePipeline(sebon), [{ title: 'List of Applications for IPO -2083/08/09', date: '2026-11-25', pdf: 'https://www.sebon.gov.np/uploads/2026/11/25/a.pdf' }]);
});

test('/nepse/issues combines issues and pipeline; other paths still reach Break time and PrazBot', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async u => String(u).includes('sharesansar') ? Response.json({ data: [row()] }) : new Response(sebon);
  try {
    const d = await shareIssues(Date.parse('2026-12-18T06:00:00Z'));
    assert.equal(d.issues[0].phase, 'upcoming');
    assert.equal(d.pipeline.length, 4);
    assert.deepEqual(d.errors, []);
    const res = await worker.fetch(new Request('https://x.workers.dev/nepse/issues', { headers: { Origin: 'https://prajapatijaishi.com.np' } }), {}, {});
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://prajapatijaishi.com.np');
    assert.ok((await res.json()).issues.length > 0);
    const other = await worker.fetch(new Request('https://x.workers.dev/models'), {}, {});
    assert.equal(other.status, 200);
  } finally { globalThis.fetch = realFetch; }
});
