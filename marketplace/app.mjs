// PrazMarket pages: browse, listing details, offers, compare, selling drafts and tools.
import * as C from './core.mjs';
import {loadRates} from '../apps/global-portfolio/rates.mjs';
const $ = id => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids.filter(x => x != null)); return n; };
const btn = (textContent, onclick, more = {}) => h('button', {type: 'button', textContent, onclick, ...more});
const money = (n, c) => c + ' ' + n.toLocaleString(c === 'NPR' ? 'en-IN' : 'en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const count = n => n.toLocaleString('en-IN');
const TITLES = {browse: 'Browse', listing: 'Listing', saved: 'Saved and offers', compare: 'Compare', sell: 'Sell', tools: 'Tools', account: 'Account listings'};
const OLD = {market: 'browse', buyer: 'saved', seller: 'sell', cloudWorkspace: 'account'};
let state = C.emptyState(), undo = null, editing = null, rateDate = '', last = 'browse', cloud = null;

// ---------- Saving ----------
function tell(text, canUndo = false) { $('notice').hidden = !text; $('notice-text').textContent = text; $('undo').hidden = !canUndo; }
function save() { try { localStorage.setItem(C.KEY, JSON.stringify(state)); return true; } catch { return false; } }
function load() {
  let raw = null; try { raw = localStorage.getItem(C.KEY); } catch {}
  if (!raw) { state = C.emptyState(); return; }
  try { const r = C.readState(raw); state = r.state; if (r.dropped) tell(r.dropped + ' saved item' + (r.dropped > 1 ? 's' : '') + ' could not be read and ' + (r.dropped > 1 ? 'were' : 'was') + ' left out.'); }
  catch { state = C.emptyState(); try { localStorage.setItem(C.KEY + '-unreadable', raw); } catch {} tell('Your saved items could not be read. A copy of the original is kept in this browser.'); }
}
// Every change goes through here, so it is saved and can be undone once.
function change(edit, text = '') {
  const before = structuredClone(state); edit(state); undo = text ? before : null;
  const kept = save(); tell(kept ? text : 'This browser did not allow saving. Download a backup in Tools before you close the page.', !!undo); render();
}
$('undo').onclick = () => { if (!undo) return; state = undo; undo = null; save(); tell('The last change was undone.'); resetForm(); render(); };
$('notice-close').onclick = () => tell('');
window.addEventListener('storage', e => { if (e.key === C.KEY || e.key === null) { load(); undo = null; $('undo').hidden = true; render(); } });

// ---------- Shared pieces ----------
const find = id => C.SAMPLES.find(x => x.id === id) || state.drafts.find(x => x.id === id);
const unit = () => state.show || 'USD';
// The price in the chosen currency, and the seller's own currency when that differs.
function price(x) {
  const v = C.convert(x.price, x.currency, unit(), state.fx);
  return v == null || x.currency === unit() ? [money(x.price, x.currency), ''] : ['≈ ' + money(v, unit()), 'Asking ' + money(x.price, x.currency)];
}
const months = x => { const m = C.earnBack(x); return m == null ? '–' : (m < 10 ? m.toFixed(1) : Math.round(m)) + ' months'; };
const toggle = (list, id) => { const i = list.indexOf(id); i < 0 ? list.push(id) : list.splice(i, 1); };
const saveBtn = x => btn(state.saved.includes(x.id) ? '★ Saved' : '☆ Save', () => change(s => toggle(s.saved, x.id)), {ariaPressed: String(state.saved.includes(x.id)), 'aria-label': 'Save ' + x.title, 'data-focus': 'save-' + x.id});
const compareBtn = x => btn(state.compare.includes(x.id) ? '✓ Comparing' : 'Compare', () => {
  if (!state.compare.includes(x.id) && state.compare.length >= C.MAX_COMPARE) { tell('You can compare up to 3 listings. Remove one first.'); return; }
  change(s => toggle(s.compare, x.id));
}, {ariaPressed: String(state.compare.includes(x.id)), 'aria-label': 'Compare ' + x.title, 'data-focus': 'compare-' + x.id});
function card(x, ...actions) {
  const [main, sub] = price(x);
  return h('article', {className: 'card'}, h('span', {className: 'tag', textContent: (x.id.startsWith('s') ? 'Sample' : 'My draft') + ' · ' + x.platform}), h('h4', {}, h('a', {href: '#listing-' + x.id, textContent: x.title})),
    h('p', {className: 'muted small', textContent: x.category + ' · ' + x.country + (x.audience ? ' · ' + count(x.audience) + ' audience' : '')}), h('span', {className: 'price', textContent: main}), sub ? h('small', {textContent: sub}) : null,
    x.profit > 0 ? h('small', {textContent: 'Earns back in about ' + months(x)}) : null, h('div', {className: 'actions'}, ...actions));
}
const browseCard = x => card(x, h('a', {href: '#listing-' + x.id, textContent: 'Details', 'aria-label': 'Details of ' + x.title}), saveBtn(x), compareBtn(x));
const empty = (text, href, label) => h('p', {className: 'muted'}, text + ' ', h('a', {href, textContent: label}));

// ---------- Browse ----------
const FILTERS = ['q', 'platform', 'category', 'country', 'sort', 'min', 'max'];
for (const key of ['category', 'country']) $(key).append(...[...new Set(C.SAMPLES.map(x => x[key]))].sort().map(textContent => h('option', {textContent})));
function renderBrowse() {
  const f = Object.fromEntries(FILTERS.map(k => [k, $(k).value])); f.earning = $('earning').checked; f.unit = unit();
  const rows = C.browse(C.SAMPLES, f, state.fx), priced = f.min || f.max || f.sort === 'low' || f.sort === 'high';
  $('count').textContent = rows.length + ' of ' + C.SAMPLES.length + ' sample listings' + (priced && !state.fx ? '. Set an exchange rate in Tools to include prices in the other currency.' : '');
  $('cards').replaceChildren(...rows.length ? rows.map(browseCard) : [h('p', {className: 'muted', textContent: 'Nothing matches these filters.'})]);
  document.querySelectorAll('[data-unit]').forEach(n => n.textContent = unit());
  document.querySelectorAll('[data-show]').forEach(b => b.ariaPressed = String(b.dataset.show === unit()));
}
$('filters').oninput = renderBrowse; $('earning').onchange = renderBrowse; $('filters').onsubmit = e => e.preventDefault();
$('clear').onclick = () => { $('filters').reset(); $('earning').checked = false; renderBrowse(); };
$('show').onclick = e => { const v = e.target.dataset.show; if (v) change(s => { s.show = v; }); };

// ---------- One listing ----------
function renderListing(id) {
  const x = find(id); if (!x) { $('detail').replaceChildren(empty('This listing is not here any more.', '#browse', 'Browse listings')); $('page-title').textContent = 'Listing'; return; }
  const mine = state.drafts.includes(x), [main, sub] = price(x), per = C.perThousand(x); $('page-title').textContent = x.title;
  const facts = [['Platform', x.platform], ['Category', x.category], ['Country', x.country], ['Audience', x.audience ? count(x.audience) : '–'], ['Price per 1,000 audience', per == null ? '–' : money(per, x.currency)], ['Monthly profit', x.profit == null ? 'Not given' : money(x.profit, x.currency)], ['Time to earn back', months(x)]];
  const left = h('section', {className: 'panel'}, h('small', {textContent: mine ? 'PREVIEW OF MY DRAFT' : 'SAMPLE LISTING'}), h('h2', {className: 'big', textContent: main}), sub ? h('p', {className: 'muted', textContent: sub}) : null,
    C.RULES[x.platform] ? h('p', {className: 'banner gap', textContent: C.RULES[x.platform]}) : null, h('p', {className: 'about gap', textContent: x.about || 'No description yet.'}),
    h('div', {className: 'gap'}, ...facts.map(([k, v]) => h('div', {className: 'line'}, h('span', {className: 'muted', textContent: k}), h('b', {textContent: v})))),
    h('div', {className: 'actions gap'}, ...mine ? [h('a', {href: '#sell', textContent: 'Edit draft', onclick: () => edit(x)}), copyBtn(x)] : [saveBtn(x), compareBtn(x)]));
  if (mine) { $('detail').replaceChildren(left); return; }
  const offer = state.offers[x.id], amount = h('input', {type: 'number', min: '0.01', max: String(C.MAX_PRICE), step: '0.01', required: true, inputMode: 'decimal', value: offer?.amount ?? ''}), note = h('textarea', {rows: 2, maxLength: 500, value: offer?.note ?? ''}), gap = h('p', {className: 'muted small'});
  const difference = () => { const n = amount.valueAsNumber, d = (n - x.price) / x.price * 100; gap.textContent = !(n > 0) ? 'Asking price: ' + money(x.price, x.currency) : Math.abs(d) < 0.05 ? 'Same as the asking price' : Math.abs(d).toFixed(1) + '% ' + (d < 0 ? 'below' : 'above') + ' the asking price'; };
  amount.oninput = difference; difference();
  const form = h('form', {className: 'filters', onsubmit(e) { e.preventDefault(); if (!C.validPrice(amount.valueAsNumber)) return; change(s => { s.offers[x.id] = {amount: amount.valueAsNumber, note: note.value.trim()}; }, 'Offer draft saved. Nothing was sent.'); }},
    h('label', {className: 'wide'}, 'My offer (' + x.currency + ')', amount), h('label', {className: 'wide'}, 'Private note', note), h('button', {className: 'primary', textContent: offer ? 'Update offer draft' : 'Save offer draft'}), offer ? btn('Remove offer draft', () => change(s => { delete s.offers[x.id]; }, 'Offer draft removed.')) : null);
  const items = C.checklist(x.platform), done = state.checks[x.id] || [], ticked = items.filter(i => done.includes(i[0])).length;
  const checks = h('section', {className: 'panel gap'}, h('div', {className: 'row'}, h('h3', {textContent: 'Before you buy'}), h('b', {textContent: ticked + ' of ' + items.length})), ...items.map(([key, label]) => h('label', {className: 'check'}, h('input', {type: 'checkbox', checked: done.includes(key), 'data-focus': 'check-' + key, onchange: () => change(s => toggle(s.checks[x.id] ||= [], key))}), label)));
  $('detail').replaceChildren(left, h('div', {}, h('section', {className: 'panel'}, h('h3', {textContent: 'Plan an offer'}), form, gap), checks));
}

// ---------- Saved, offers, compare ----------
function renderSaved() {
  const offers = Object.entries(state.offers).map(([id, o]) => [find(id), o]), totals = offers.map(([x, o]) => C.convert(o.amount, x.currency, unit(), state.fx)), sure = totals.every(n => n != null);
  $('buyer-stats').replaceChildren(...[['Saved listings', state.saved.length], ['Offer drafts', offers.length], ['Total of my offers', !offers.length ? '–' : sure ? money(totals.reduce((a, b) => a + b, 0), unit()) : 'Needs an exchange rate'], ['In compare', state.compare.length + ' of ' + C.MAX_COMPARE]].map(([k, v]) => h('div', {className: 'tile'}, h('small', {textContent: k}), h('strong', {textContent: v}))));
  $('offers').replaceChildren(...offers.length ? offers.map(([x, o]) => h('li', {}, h('span', {}, h('b', {textContent: x.title}), h('small', {textContent: money(o.amount, x.currency) + ' offered, ' + money(x.price, x.currency) + ' asked'}), o.note ? h('small', {className: 'about', textContent: o.note}) : null), h('a', {href: '#listing-' + x.id, textContent: 'Open', 'aria-label': 'Open offer for ' + x.title}))) : [empty('No offers yet.', '#browse', 'Browse listings')]);
  $('saved').replaceChildren(...state.saved.length ? state.saved.map(id => browseCard(find(id))) : [empty('Nothing saved yet.', '#browse', 'Browse listings')]);
}
function renderCompare() {
  const rows = state.compare.map(find);
  if (!rows.length) { $('compare-table').replaceChildren(empty('Tap Compare on a listing to add it.', '#browse', 'Browse listings')); return; }
  const lines = [['Price', x => price(x)[0]], ['Asked in', x => money(x.price, x.currency)], ['Platform', x => x.platform], ['Category', x => x.category], ['Country', x => x.country], ['Audience', x => x.audience ? count(x.audience) : '–'], ['Per 1,000 audience', x => { const n = C.perThousand(x), v = n == null ? null : C.convert(n, x.currency, unit(), state.fx); return n == null ? '–' : v == null ? money(n, x.currency) : money(v, unit()); }], ['Monthly profit', x => x.profit == null ? 'Not given' : money(C.convert(x.profit, x.currency, unit(), state.fx) ?? x.profit, C.convert(1, x.currency, unit(), state.fx) == null ? x.currency : unit())], ['Earns back in', months], ['Checks done', x => { const all = C.checklist(x.platform); return all.filter(i => (state.checks[x.id] || []).includes(i[0])).length + ' of ' + all.length; }]];
  $('compare-table').replaceChildren(h('table', {}, h('tbody', {}, h('tr', {}, h('td', {}), ...rows.map(x => h('td', {}, h('a', {href: '#listing-' + x.id, textContent: x.title})))), ...lines.map(([k, f]) => h('tr', {}, h('td', {className: 'muted', textContent: k}), ...rows.map(x => h('td', {textContent: f(x)})))),
    h('tr', {}, h('td', {}), ...rows.map(x => h('td', {}, btn('Remove', () => change(s => toggle(s.compare, x.id)), {'aria-label': 'Remove ' + x.title + ' from compare'})))))));
}

// ---------- Sell ----------
const form = $('draft'), fields = () => Object.fromEntries(new FormData(form));
function renderScore() {
  const x = fields(), {score, tips} = C.listingScore({...x, audience: Number(x.audience), price: Number(x.price), profit: x.profit === '' ? null : Number(x.profit)});
  $('score').textContent = score + ' / 100'; $('score-bar').style.width = score + '%';
  $('tips').replaceChildren(...(tips.length ? tips : ['Your listing has everything a buyer looks for first.']).map(textContent => h('li', {textContent})));
  const rule = C.RULES[x.platform]; $('platform-rule').hidden = !rule; $('platform-rule').textContent = rule || '';
}
function resetForm() { editing = null; form.reset(); }
form.addEventListener('reset', () => { editing = null; $('form-title').textContent = 'Create a listing draft'; setTimeout(renderScore); });
form.oninput = renderScore;
function edit(x) {
  resetForm(); editing = x.id; for (const [k, v] of Object.entries(x)) { const f = form.elements.namedItem(k); if (f) f.value = v ?? ''; }
  $('form-title').textContent = 'Edit listing draft'; renderScore(); $('form-title').scrollIntoView({block: 'center'}); form.elements.namedItem('title').focus({preventScroll: true});
}
form.onsubmit = e => {
  e.preventDefault(); const old = editing && state.drafts.some(d => d.id === editing), x = C.readListing(fields(), old ? editing : 'd-' + crypto.randomUUID());
  if (!x) { tell('Check the title, category, country, price and audience. They cannot be blank spaces.'); return; }
  if (!old && state.drafts.length >= C.MAX_DRAFTS) { tell('You can keep up to ' + C.MAX_DRAFTS + ' drafts. Delete one first.'); return; }
  resetForm(); change(s => { old ? s.drafts[s.drafts.findIndex(d => d.id === x.id)] = x : s.drafts.unshift(x); }, old ? 'Draft updated.' : 'Draft saved in this browser.');
};
const copyBtn = x => btn('Copy text', async () => { try { await navigator.clipboard.writeText(C.listingText(x, money)); tell('Listing text copied.'); } catch { tell('This browser did not allow copying.'); } });
function renderDrafts() {
  $('drafts').replaceChildren(...state.drafts.length ? state.drafts.map(x => card(x, btn('Edit', () => edit(x), {'aria-label': 'Edit ' + x.title}), h('a', {href: '#listing-' + x.id, textContent: 'Preview'}), btn('Delete', () => { if (editing === x.id) resetForm(); change(s => { s.drafts = s.drafts.filter(d => d.id !== x.id); }, 'Draft deleted.'); }, {className: 'red', 'aria-label': 'Delete ' + x.title}))) : [h('p', {className: 'muted', textContent: 'No drafts yet. Fill in the form to start one.'})]);
}

// ---------- Tools ----------
function renderValue() {
  const v = C.valuation($('v-profit').valueAsNumber, $('v-low').valueAsNumber, $('v-high').valueAsNumber), f = n => n.toLocaleString('en-IN', {maximumFractionDigits: 0});
  $('v-out').textContent = v ? 'About ' + f(v.low) + ' to ' + f(v.high) : 'Enter the monthly profit to see a price range.';
}
function renderDeal() {
  const r = C.dealCost(Object.fromEntries([...new FormData($('deal-form'))].map(([k, v]) => [k, Number(v)]))), f = n => n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  $('deal-out').replaceChildren(...r ? [['Buyer pays', r.pays], ['Seller\'s fee', r.fee], ['Seller\'s tax', r.tax], ['Seller receives', r.receives]].map(([k, v]) => h('div', {className: 'line'}, h('span', {textContent: k}), h('b', {textContent: f(v)}))) : [h('p', {className: 'muted', textContent: 'Enter the agreed price to see both sides.'})]);
}
for (const id of ['value-form', 'deal-form', 'fx-form']) $(id).onsubmit = e => e.preventDefault();
$('value-form').oninput = renderValue; $('deal-form').oninput = renderDeal;
$('fx').onchange = () => { const n = $('fx').valueAsNumber; rateDate = ''; change(s => { s.fx = n > 0 && n <= 1e5 ? n : null; }); };
async function getRate(asked) {
  $('fx-get').disabled = true;
  try { const r = await loadRates(); rateDate = r.date; const fx = Math.round(r.usd.npr * 100) / 100; if (asked || !state.fx) { state.fx = fx; save(); render(); } }
  catch { if (asked) $('fx-note').textContent = 'The rate could not be loaded. Type it in instead.'; }
  finally { $('fx-get').disabled = false; }
}
$('fx-get').onclick = () => getRate(true);
$('export').onclick = () => { const a = h('a', {href: URL.createObjectURL(new Blob([JSON.stringify(state, null, 1)], {type: 'application/json'})), download: 'prazmarket-backup.json'}); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
$('import').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try { if (file.size > 1e6) throw Error(); const r = C.readState(await file.text()); resetForm(); change(s => Object.assign(s, r.state), 'Backup restored.' + (r.dropped ? ' ' + r.dropped + ' damaged items were left out.' : '')); }
  catch { tell('This is not a PrazMarket backup file. Nothing was changed.'); }
  e.target.value = '';
};
$('wipe').onclick = () => { resetForm(); change(s => Object.assign(s, C.emptyState(), {fx: s.fx, show: s.show}), 'Saved items, offers and drafts were deleted.'); };

// ---------- Pages ----------
function where() {
  const hash = location.hash.slice(1), listing = hash.match(/^listing-(.+)$/);
  if (listing) return ['listing', listing[1]];
  if (new URLSearchParams(location.search).has('order')) return ['account']; // Coming back from a Khalti payment.
  const page = Object.hasOwn(OLD, hash) ? OLD[hash] : hash; return [Object.hasOwn(TITLES, page) && page !== 'listing' ? page : 'browse'];
}
function render() {
  const focus = document.activeElement?.dataset?.focus, [page, id] = where();
  if (page === 'listing') renderListing(id); renderBrowse(); renderSaved(); renderCompare(); renderDrafts();
  $('fx').value = state.fx ?? ''; $('fx-note').textContent = state.fx ? '1 USD = NPR ' + state.fx.toFixed(2) + (rateDate ? ' (rate checked for ' + rateDate + ')' : '') : 'No rate yet, so each price shows in the seller\'s currency.';
  if (focus) document.querySelector('[data-page="' + page + '"] [data-focus="' + focus + '"]')?.focus({preventScroll: true});
}
function route(moved) {
  const [page, id] = where();
  document.querySelectorAll('[data-page]').forEach(n => n.hidden = n.dataset.page !== page);
  if (page !== 'listing') { last = page; $('page-title').textContent = TITLES[page]; } else { renderListing(id); $('back').href = '#' + last; $('back').textContent = '← Back to ' + TITLES[last]; }
  document.title = $('page-title').textContent + ' | PrazMarket';
  document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === (page === 'listing' ? last : page) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (page === 'account') cloud ||= import('./cloud.mjs').then(m => m.start(() => state.drafts, money)).catch(() => { cloud = null; $('cloudWorkspace').textContent = 'This page could not be loaded. Check your connection and refresh.'; });
  if (moved && !(page === 'sell' && editing)) { tell(''); scrollTo(0, 0); $('page-title').focus({preventScroll: true}); }
}
window.addEventListener('hashchange', () => route(true));
load(); render(); renderScore(); renderValue(); renderDeal(); route(false); getRate(false);
