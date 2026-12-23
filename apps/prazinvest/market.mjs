// Market page summary: index tiles, sector moves and daily turnover.
import * as feed from './feed.mjs';
import {plot, formatDay} from './plot.mjs';
export const MAIN_INDICES = {NEPSE: 'NEPSE Index', SENSIND: 'Sensitive Index', FLOATIND: 'Float Index', SENSFLTIND: 'Sensitive Float Index'};
export const INDICES = {...MAIN_INDICES, BANKSUBIND: 'Banking', DEVBANKIND: 'Development Bank', FININD: 'Finance', HOTELIND: 'Hotels and Tourism', HYDPOWIND: 'Hydropower', INVIDX: 'Investment', LIFINSIND: 'Life Insurance', MANPROCIND: 'Manufacturing', MICRFININD: 'Microfinance', MUTUALIND: 'Mutual Fund', NONLIFIND: 'Non-Life Insurance', OTHERSIND: 'Others', TRDIND: 'Trading'};

// Latest change of each sector index. files: monthly index files, oldest first.
export function sectorMoves(files) {
  const out = [];
  for (const [key, name] of Object.entries(INDICES)) {
    if (Object.hasOwn(MAIN_INDICES, key)) continue;
    const v = files.flatMap(f => (f.series[key] || []).filter(r => r[1] > 0).map(r => ({date: f.dates[r[0]], close: r[1]}))), last = v.at(-1), was = v.at(-2);
    if (was) out.push({key, name, pct: (last.close / was.close - 1) * 100, date: last.date, close: last.close});
  }
  return out.sort((a, b) => b.pct - a.pct);
}

const $ = id => document.getElementById(id), make = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const n2 = n => n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2}), pct = n => (n > 0 ? '+' : '') + n.toFixed(2) + '%', tone = n => n > 0 ? 'green' : n < 0 ? 'red' : '';
export const rupees = n => 'NPR ' + (n >= 1e9 ? n2(n / 1e9) + ' Arba' : n >= 1e7 ? n2(n / 1e7) + ' Cr' : n.toLocaleString('en-IN', {maximumFractionDigits: 0}));

export async function renderSummary(quotes, open) {
  try {
    const {indices, summary} = await feed.market(), get = k => summary.find(x => x.detail === k)?.value, live = [...quotes.values()].filter(q => q.fresh), up = live.filter(q => q.pct > 0).length, down = live.filter(q => q.pct < 0).length;
    $('index-tiles').replaceChildren(...Object.entries(MAIN_INDICES).flatMap(([key, name]) => {
      const i = indices.find(x => x.index === name); if (!i) return [];
      return [make('button', {type: 'button', className: 'tile', onclick: () => open(key)}, name, make('strong', {textContent: n2(i.currentValue || i.close)}), make('span', {className: tone(i.perChange), textContent: (i.change > 0 ? '▲ ' : i.change < 0 ? '▼ ' : '') + n2(Math.abs(i.change)) + ' (' + pct(i.perChange) + ')'}), make('small', {textContent: '52 weeks: ' + Math.round(i.fiftyTwoWeekLow).toLocaleString('en-IN') + ' – ' + Math.round(i.fiftyTwoWeekHigh).toLocaleString('en-IN')}))];
    }));
    $('market-summary').replaceChildren(...[['Turnover today', rupees(get('Total Turnover Rs:') || 0)], ['Shares traded', (get('Total Traded Shares') || 0).toLocaleString('en-IN')], ['Transactions', (get('Total Transactions') || 0).toLocaleString('en-IN')], ['Up / down / same', up + ' / ' + down + ' / ' + (live.length - up - down)]].map(([k, v]) => make('div', {className: 'tile'}, k, make('strong', {textContent: v}))));
  } catch { if (!$('index-tiles').children.length) $('index-tiles').replaceChildren(make('p', {className: 'muted', textContent: 'Index values could not be loaded.'})); }
}
let started = false;
export async function renderSectors(open) {
  if (started) return; started = true;
  const sectors = feed.months('indices', 2).then(files => {
    const list = sectorMoves(files), most = Math.max(.5, ...list.map(x => Math.abs(x.pct)));
    $('sector-bars').replaceChildren(...list.map(x => make('button', {type: 'button', className: 'sector', title: 'Open the ' + x.name + ' chart', onclick: () => open(x.key)}, x.name, make('i', {}, make('b', {style: 'width:' + (Math.abs(x.pct) / most * 100).toFixed(1) + '%;background:var(--' + (x.pct < 0 ? 'down' : 'up') + ')'})), make('em', {className: tone(x.pct), textContent: pct(x.pct)}))));
    $('sector-note').textContent = list.length ? 'Change on ' + formatDay(list[0].date) + ' against the session before. Tap a sector to chart it.' : '';
  }).catch(() => { started = false; $('sector-note').textContent = 'Sector indices could not be loaded.'; });
  const turnover = feed.turnover().then(all => {
    const d = all.slice(0, 40).reverse();
    plot($('turnover-plot'), {label: 'Daily turnover', height: 170, dates: d.map(x => x.businessDate), columns: {values: d.map(x => x.totalTurnover), colors: d.map(() => 'var(--s1)')}, format: v => v >= 1e9 ? +(v / 1e9).toFixed(1) + ' Arba' : v ? +(v / 1e7).toFixed(0) + ' Cr' : '0', tip: i => [['Turnover', rupees(d[i].totalTurnover)], ['Transactions', d[i].totalTransactions.toLocaleString('en-IN')]]});
  }).catch(() => { started = false; $('turnover-plot').textContent = 'Turnover history could not be loaded.'; });
  await Promise.all([sectors, turnover]);
}
