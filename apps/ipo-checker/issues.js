// Open and upcoming issues, past IPO results and success by account.
(() => {
  const $ = id => document.getElementById(id), make = (tag, text, parent) => { const n = document.createElement(tag); n.textContent = text; parent.append(n); return n; };
  const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const today = new Date(Date.now() + 345 * 6e4).toISOString().slice(0, 10), left = d => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
  const get = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Error(); return r.json(); };
  function card(i) {
    const c = make('article', '', $('issue-list')); c.className = 'issue';
    make('small', i.type, c); make('h3', i.company, c);
    let when = 'Dates not announced yet';
    if (i.phase === 'open') { const n = left(i.last || i.closes); when = 'Open now · ' + (n <= 0 ? 'last day today' : n + (n === 1 ? ' day left' : ' days left')); }
    else if (i.opens) { const n = left(i.opens); when = day(i.opens) + ' to ' + day(i.closes) + ' · opens ' + (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days'); }
    else if (i.dates) when = i.dates;
    make('p', when, c).className = i.phase === 'open' ? 'open' : '';
    make('p', [i.units && Math.round(i.units).toLocaleString('en-IN') + ' units', i.price && 'Rs ' + i.price + ' each', i.ratio && 'Ratio ' + i.ratio].filter(Boolean).join(' · '), c);
    if (/^(IPO|FPO|Mutual fund)/.test(i.type)) {
      make('button', 'Plan applications', c).onclick = () => { $('apply-company').value = i.company; if (i.price) $('apply-price').value = i.price; location.hash = 'apply'; $('apply-company').dispatchEvent(new Event('input')); };
      if (i.phase !== 'approved') make('button', 'Track results', c).onclick = () => { $('company').value = i.company; location.hash = 'check'; $('save').click(); };
    }
  }
  async function issues() {
    try {
      const d = await get('https://prazbot.prajapatijaishi.workers.dev/nepse/issues'), rank = { open: 0, upcoming: 1, closed: 2, approved: 3 };
      const list = d.issues.filter(i => i.phase in rank).sort((a, b) => rank[a.phase] - rank[b.phase] || String(a.opens).localeCompare(String(b.opens))), open = list.filter(i => i.phase === 'open' || i.phase === 'upcoming');
      open.forEach(card);
      $('issue-status').textContent = open.length ? list.filter(i => i.phase === 'approved').length + ' more are approved and waiting for dates.' : 'Nothing is open or scheduled right now. ' + list.filter(i => i.phase === 'approved').length + ' issues are approved and waiting for dates.';
      const names = new Set(list.map(i => i.company)); for (const value of names) { const o = document.createElement('option'); o.value = value; $('issue-names').append(o); }
    } catch {
      try {
        const u = await get('https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/ipo/upcoming.json');
        for (const x of u) card({ type: 'IPO', company: x.company, units: Number(String(x.units).replace(/,/g, '')), dates: x.date_range, phase: 'announced' });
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
