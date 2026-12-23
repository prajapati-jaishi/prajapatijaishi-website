// Open and upcoming issues, past IPO results and success by account.
(() => {
  const $ = id => document.getElementById(id), make = (tag, text, parent) => { const n = document.createElement(tag); n.textContent = text; parent.append(n); return n; };
  const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const today = new Date(Date.now() + 345 * 6e4).toISOString().slice(0, 10), left = d => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
  const get = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Error(); return r.json(); };
  const GROUPS = [['open', 'Open now'], ['upcoming', 'Upcoming'], ['approved', 'Approved, waiting for dates'], ['closed', 'Closed in the last 30 days']];
  let data = null, type = '';
  const link = (text, href, parent) => { if (!/^https?:\/\//.test(href || '')) return; const a = make('a', text, parent); a.href = href; a.target = '_blank'; a.rel = 'noopener'; };
  function card(i, box) {
    const c = make('article', '', box); c.className = 'card ' + i.phase;
    make('small', i.type, c); make('h4', i.company + (i.symbol ? ' (' + i.symbol + ')' : ''), c);
    let when = i.dates || (i.opens ? day(i.opens) + ' to ' + day(i.closes) : '');
    if (i.phase === 'open') { const n = left(i.last || i.closes); when = (n <= 0 ? 'Last day today' : n + (n === 1 ? ' day left' : ' days left')) + (i.closes ? ' · closes ' + day(i.closes) + (i.last && i.last !== i.closes ? ', may stay open until ' + day(i.last) : '') : ''); }
    else if (i.phase === 'upcoming') { const n = left(i.opens); when += ' · opens ' + (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days'); }
    if (when) make('p', when, c).className = i.phase === 'open' ? 'green' : '';
    make('p', [i.units && Math.round(i.units).toLocaleString('en-IN') + ' units', i.price && 'NPR ' + i.price + ' each', i.ratio && 'Ratio ' + i.ratio].filter(Boolean).join(' · '), c);
    if (i.manager) make('small', 'Issue manager: ' + i.manager, c);
    const row = make('div', '', c); row.className = 'actions';
    if (/^(IPO|FPO|Mutual fund)/.test(i.type)) {
      if (i.phase === 'open' || i.phase === 'upcoming') make('button', 'Plan applications', row).onclick = () => { $('apply-company').value = i.company; if (i.price) $('apply-price').value = i.price; location.hash = 'apply'; $('apply-company').dispatchEvent(new Event('input')); };
      if (i.phase === 'open' || i.phase === 'closed') make('button', 'Check results', row).onclick = () => { $('company').value = i.company; location.hash = 'check'; $('save').click(); };
    }
    if (i.phase === 'open') link('Mero Share', 'https://meroshare.cdsc.com.np/', row);
    link('Announcement', i.link, row);
  }
  function group(title, list, box) { make('h3', title + ' (' + list.length + ')', box).className = 'gap'; if (!list.length) { make('p', 'Nothing here right now.', box).className = 'muted'; return; } const cards = make('div', '', box); cards.className = 'cards'; list.forEach(i => card(i, cards)); }
  function draw() {
    if (!data) return; const box = $('issue-list'); box.replaceChildren();
    for (const [phase, title] of GROUPS) group(title, data.issues.filter(i => i.phase === phase && (!type || String(i.type).startsWith(type))).sort((a, b) => phase === 'closed' ? String(b.closes).localeCompare(String(a.closes)) : String(a.opens).localeCompare(String(b.opens))), box);
    const wait = (data.pipeline || []).filter(p => !type || p.kind === type); if (!wait.length) return;
    make('h3', 'Waiting for SEBON approval', box).className = 'gap'; make('p', "SEBON's latest lists of applications under review, as PDF files.", box).className = 'muted small';
    const row = make('div', '', box); row.className = 'links'; for (const p of wait) link(p.title + ' (' + day(p.date) + ')', p.pdf || 'https://www.sebon.gov.np/', row);
  }
  $('issue-types').onclick = e => { const b = e.target.closest('[data-type]'); if (!b) return; type = b.dataset.type; document.querySelectorAll('[data-type]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); };
  async function issues() {
    try {
      const d = await get('https://prazbot.prajapatijaishi.workers.dev/nepse/issues'); if (!Array.isArray(d.issues)) throw Error(); data = d;
      $('issue-status').textContent = d.updated ? 'Checked ' + new Date(d.updated).toLocaleString('en-GB', { timeZone: 'Asia/Kathmandu', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' Nepal time' : ''; draw();
      for (const value of new Set(d.issues.map(i => i.company))) { const o = document.createElement('option'); o.value = value; $('issue-names').append(o); }
    } catch {
      try {
        const u = await get('https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/ipo/upcoming.json');
        group('IPO announcements', u.map(x => ({ type: 'IPO', company: x.company, units: Number(String(x.units).replace(/,/g, '')), dates: x.date_range, link: x.url, phase: 'announced' })), $('issue-list')); $('issue-types').hidden = true;
        $('issue-status').textContent = 'The full list is unavailable, so this shows IPO announcements only.';
      } catch { $('issue-status').textContent = 'Issues could not be loaded right now. Try again later.'; }
    }
  }
  function history() {
    const box = $('history-list'), past = ipoHistory(); box.replaceChildren();
    if (!past.length) make('p', 'No past IPOs yet. When you start a new IPO, the results of the current one are kept here.', box);
    past.forEach(e => {
      const d = make('details', '', box), won = e.results.filter(r => r.status === 'Allotted');
      make('summary', e.company + ' · ' + won.length + ' of ' + e.results.length + ' allotted · ' + won.reduce((n, r) => n + r.kitta, 0) + ' kitta', d);
      for (const r of e.results) make('p', r.name + ' · ••••' + r.boid.slice(-4) + ' · ' + r.status + (r.kitta ? ' · ' + r.kitta + ' kitta' : ''), d);
      make('button', 'Delete this IPO', d).onclick = () => { if (confirm('Delete the results for ' + e.company + '?')) removeIpo(e.id); };
    });
    const by = new Map();
    for (const r of past.flatMap(e => e.results)) { const a = by.get(r.boid) || { name: r.name, tries: 0, won: 0, kitta: 0 }; a.name = r.name; a.tries++; if (r.status === 'Allotted') { a.won++; a.kitta += r.kitta; } by.set(r.boid, a); }
    const body = $('luck-rows'); body.replaceChildren(); $('luck').hidden = !by.size || location.hash !== '#history';
    for (const a of [...by.values()].sort((x, y) => y.won / y.tries - x.won / x.tries || y.tries - x.tries)) { const tr = body.insertRow(); for (const v of [a.name, a.won + ' of ' + a.tries, Math.round(a.won / a.tries * 100) + '%', a.kitta]) tr.insertCell().textContent = v; }
  }
  addEventListener('ipo-saved', history); history(); issues();
})();
