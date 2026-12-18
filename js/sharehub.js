// ShareHub: live NEPSE market, IPO/FPO/right share issues, price history and technical analysis.
// Market data: the open yonepse feed (github.com/Shubhamnpk/yonepse, MIT), refreshed every few
// minutes from NEPSE. Share issues and SEBON's pipeline: the PrazBot Worker's /nepse/issues.
// Charts: TradingView Lightweight Charts (js/vendor, Apache-2.0), loaded when Charts opens.
(function () {
  'use strict';
  var RAW = 'https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/';
  var API = 'https://prazbot.prajapatijaishi.workers.dev';
  var LIB = 'js/vendor/lightweight-charts.standalone.production.js';
  var INDICES = { NEPSE: 'NEPSE Index', SENSIND: 'Sensitive Index', FLOATIND: 'Float Index', SENSFLTIND: 'Sensitive Float Index', BANKSUBIND: 'Banking', DEVBANKIND: 'Development Bank', FININD: 'Finance', HOTELIND: 'Hotels and Tourism', HYDPOWIND: 'Hydropower', INVIDX: 'Investment', LIFINSIND: 'Life Insurance', MANPROCIND: 'Manufacturing and Processing', MICRFININD: 'Microfinance', MUTUALIND: 'Mutual Fund', NONLIFIND: 'Non-Life Insurance', OTHERSIND: 'Others', TRDIND: 'Trading' };

  var root = document.getElementById('sharehub');
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var nf = function (x, d) { return x == null || isNaN(x) ? '–' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }); };
  var pct = function (x) { return x == null || isNaN(x) ? '–' : (x > 0 ? '+' : '') + nf(x) + '%'; };
  var cls = function (x) { return x > 0 ? 'up' : x < 0 ? 'dn' : ''; };
  var crore = function (x) { return x >= 1e9 ? 'Rs ' + nf(x / 1e9) + ' arba' : 'Rs ' + nf(x / 1e7) + ' crore'; };
  var dfmt = function (s) { if (!s) return '–'; var d = new Date(s + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  var nepalToday = function () { return new Date(Date.now() + 345 * 6e4).toISOString().slice(0, 10); };
  var json = function (url, fresh) {
    return fetch(url + (fresh ? (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Math.floor(Date.now() / 6e4) : ''))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  };
  var raw = function (p, fresh) { return json(RAW + p, fresh); };

  // ---------- View switching ----------
  var views = ['market', 'issues', 'charts', 'tools'], view = null, started = {};
  function show(v) {
    if (views.indexOf(v) < 0) v = 'market';
    view = v;
    try { localStorage.setItem('shView', v); } catch (e) {}
    root.querySelectorAll('#shTabs button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === v)); });
    views.forEach(function (k) { $('shv-' + k).hidden = k !== v; });
    if (!started[v]) { started[v] = true; ({ market: loadMarket, issues: loadIssues, charts: startCharts, tools: function () {} })[v](); }
    if (v === 'charts' && chart) setTimeout(function () { chart.applyOptions({ width: $('shChart').clientWidth }); }, 0);
  }
  root.querySelector('#shTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (b) show(b.dataset.v); });
  function active() { return root.classList.contains('on') && !document.hidden; }
  function init() {
    if (!root.classList.contains('on') || view) return;
    var v = 'market'; try { v = localStorage.getItem('shView') || v; } catch (e) {}
    show(v);
  }
  addEventListener('hashchange', function () { setTimeout(init, 0); });

  // ---------- Market ----------
  var live = [], names = {}, moverKey = 'gain', sortKey = 'turnover', sortDir = -1, timer = null;
  function loadMarket(fresh) {
    $('shMkMsg').textContent = fresh ? 'Refreshing…' : 'Loading the market…';
    return Promise.all([raw('market/status.json', fresh), raw('market/indices.json', fresh), raw('market/summary.json', fresh), raw('market/live.json', fresh)])
      .then(function (r) {
        var st = r[0], idx = r[1], sum = r[2];
        live = (r[3] || []).filter(function (s) { return s && s.symbol; });
        live.forEach(function (s) { names[s.symbol] = s.name; });
        var t = (idx[0] && idx[0].generatedTime) || (live[0] && live[0].last_updated) || st.last_checked;
        $('shStatus').className = 'sh-pill ' + (st.is_open ? 'open' : '');
        $('shStatus').textContent = st.is_open ? 'Market open' : 'Market closed';
        $('shMkMsg').textContent = 'NEPSE data as of ' + (t ? new Date(t.replace(/(\.\d+)?$/, '') + (/[Z+]/.test(t.slice(10)) ? '' : '+05:45')).toLocaleString('en-GB', { timeZone: 'Asia/Kathmandu', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' Nepal time' : 'today') + (st.is_open ? ' · updates every minute while open' : '');
        var order = ['NEPSE Index', 'Sensitive Index', 'Float Index', 'Sensitive Float Index'];
        idx.sort(function (a, b) { return order.indexOf(a.index) - order.indexOf(b.index); });
        $('shIdx').innerHTML = idx.map(function (i, n) {
          var v = i.currentValue || i.close, code = { 'NEPSE Index': 'NEPSE', 'Sensitive Index': 'SENSIND', 'Float Index': 'FLOATIND', 'Sensitive Float Index': 'SENSFLTIND' }[i.index];
          return '<button type="button" class="sh-idx' + (n ? '' : ' main') + '" data-sym="' + esc(code || 'NEPSE') + '"><span>' + esc(i.index) + '</span><b>' + nf(v) + '</b><em class="' + cls(i.perChange) + '">' + (i.change > 0 ? '▲ ' : i.change < 0 ? '▼ ' : '') + nf(Math.abs(i.change)) + ' (' + pct(i.perChange) + ')</em><small>Day ' + nf(i.low) + ' – ' + nf(i.high) + ' · 52 wk ' + nf(i.fiftyTwoWeekLow, 0) + ' – ' + nf(i.fiftyTwoWeekHigh, 0) + '</small></button>';
        }).join('');
        var S = {}; (sum || []).forEach(function (x) { S[x.detail] = x.value; });
        var up = live.filter(function (s) { return s.change > 0; }).length, dn = live.filter(function (s) { return s.change < 0; }).length;
        $('shSum').innerHTML = [['Turnover', crore(S['Total Turnover Rs:'] || 0)], ['Shares traded', nf(S['Total Traded Shares'], 0)], ['Transactions', nf(S['Total Transactions'], 0)], ['Scrips traded', nf(S['Total Scrips Traded'], 0)], ['Advancing / declining', '<span class="up">' + up + '</span> / <span class="dn">' + dn + '</span> / ' + (live.length - up - dn)]]
          .map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('');
        renderMovers(); renderTable(); fillSymbols();
        clearTimeout(timer);
        if (st.is_open) timer = setTimeout(function tick() { if (active() && view === 'market') loadMarket(true); else timer = setTimeout(tick, 6e4); }, 6e4);
      })
      .catch(function (e) { $('shMkMsg').textContent = 'Could not load live market data right now (' + e.message + '). Try again in a minute.'; });
  }
  function loadSectors() {
    raw('indices/manifest.json').then(function (m) { return raw('indices/monthly/' + m.availableMonths[m.availableMonths.length - 1] + '.json').then(function (cur) { return { m: m, cur: cur }; }); })
      .then(function (o) {
        var cur = o.cur, rows = [];
        var need = Object.keys(cur.series).some(function (k) { return cur.series[k].length < 2; });
        var prevP = need ? raw('indices/monthly/' + o.m.availableMonths[o.m.availableMonths.length - 2] + '.json') : Promise.resolve(null);
        return prevP.then(function (prev) {
          Object.keys(INDICES).forEach(function (k) {
            var s = cur.series[k]; if (!s || !s.length) return;
            var last = s[s.length - 1], before = s.length > 1 ? s[s.length - 2] : prev && prev.series[k] && prev.series[k][prev.series[k].length - 1];
            if (!before) return;
            rows.push({ k: k, v: last[1], c: (last[1] - before[1]) / before[1] * 100, d: cur.dates[last[0]] });
          });
          var sect = rows.filter(function (r) { return ['NEPSE', 'SENSIND', 'FLOATIND', 'SENSFLTIND'].indexOf(r.k) < 0; }).sort(function (a, b) { return b.c - a.c; });
          var mx = Math.max.apply(null, sect.map(function (r) { return Math.abs(r.c); }).concat([0.5]));
          $('shSect').innerHTML = sect.map(function (r) {
            return '<button type="button" data-sym="' + r.k + '"><span>' + esc(INDICES[r.k]) + '</span><i><b class="' + cls(r.c) + '" style="width:' + (Math.abs(r.c) / mx * 100).toFixed(1) + '%"></b></i><em class="' + cls(r.c) + '">' + pct(r.c) + '</em><small>' + nf(r.v) + '</small></button>';
          }).join('') + '<p class="sh-note">Sub-index change on ' + dfmt(sect[0] && sect[0].d) + ' against the session before. Tap a sector to chart it.</p>';
        });
      }).catch(function () { $('shSect').textContent = 'Sector indices are not available right now.'; });
  }
  function loadTurnover() {
    raw('market/history.json').then(function (h) {
      var d = h.slice(0, 40).reverse(), mx = Math.max.apply(null, d.map(function (x) { return x.totalTurnover; })), w = 100 / d.length;
      $('shTurn').innerHTML = '<svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Daily turnover, last ' + d.length + ' sessions">' + d.map(function (x, i) {
        var hgt = Math.max(0.6, x.totalTurnover / mx * 38);
        return '<rect x="' + (i * w + w * 0.15).toFixed(2) + '" y="' + (40 - hgt).toFixed(2) + '" width="' + (w * 0.7).toFixed(2) + '" height="' + hgt.toFixed(2) + '"><title>' + dfmt(x.businessDate) + ': ' + crore(x.totalTurnover) + '</title></rect>';
      }).join('') + '</svg><div class="sh-axis"><span>' + dfmt(d[0].businessDate) + '</span><span>Highest ' + crore(mx) + '</span><span>' + dfmt(d[d.length - 1].businessDate) + '</span></div>';
    }).catch(function () { $('shTurn').textContent = 'Turnover history is not available right now.'; });
  }
  function renderMovers() {
    var f = { gain: function (a, b) { return b.percent_change - a.percent_change; }, lose: function (a, b) { return a.percent_change - b.percent_change; }, turn: function (a, b) { return b.turnover - a.turnover; }, vol: function (a, b) { return b.volume - a.volume; } }[moverKey];
    var list = live.slice().sort(f).slice(0, 10);
    $('shMovers').innerHTML = list.map(function (s, i) {
      return '<button type="button" data-sym="' + esc(s.symbol) + '"><span class="n">' + (i + 1) + '</span><span class="s"><b>' + esc(s.symbol) + '</b><small>' + esc(s.name) + '</small></span><span class="v">' + nf(s.ltp) + '<small class="' + cls(s.percent_change) + '">' + pct(s.percent_change) + '</small></span><span class="x">' + (moverKey === 'turn' ? crore(s.turnover) : moverKey === 'vol' ? nf(s.volume, 0) + ' sh' : nf(s.change)) + '</span></button>';
    }).join('');
  }
  $('shMvTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-m]'); if (!b) return; moverKey = b.dataset.m; this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); renderMovers(); });
  function renderTable() {
    var q = $('shFind').value.trim().toUpperCase();
    var list = live.filter(function (s) { return !q || s.symbol.indexOf(q) >= 0 || String(s.name).toUpperCase().indexOf(q) >= 0; });
    list.sort(function (a, b) { var x = a[sortKey], y = b[sortKey]; return (typeof x === 'string' ? String(x).localeCompare(y) : (x || 0) - (y || 0)) * sortDir; });
    $('shRows').innerHTML = list.map(function (s) {
      return '<tr data-sym="' + esc(s.symbol) + '"><th scope="row"><b>' + esc(s.symbol) + '</b><small>' + esc(s.name) + '</small></th><td>' + nf(s.ltp) + '</td><td class="' + cls(s.change) + '">' + pct(s.percent_change) + '</td><td>' + nf(s.high) + '</td><td>' + nf(s.low) + '</td><td>' + nf(s.previous_close) + '</td><td>' + nf(s.volume, 0) + '</td><td>' + nf(s.turnover / 1e5) + '</td></tr>';
    }).join('') || '<tr><td colspan="8">No stock matches “' + esc(q) + '”.</td></tr>';
    $('shCount').textContent = list.length + ' of ' + live.length + ' traded scrips';
  }
  $('shFind').addEventListener('input', renderTable);
  root.querySelector('#shTable thead').addEventListener('click', function (e) {
    var th = e.target.closest('th[data-k]'); if (!th) return;
    sortDir = sortKey === th.dataset.k ? -sortDir : (th.dataset.k === 'symbol' ? 1 : -1); sortKey = th.dataset.k;
    this.querySelectorAll('th[data-k]').forEach(function (x) { x.setAttribute('aria-sort', x === th ? (sortDir > 0 ? 'ascending' : 'descending') : 'none'); });
    renderTable();
  });
  $('shRefresh').addEventListener('click', function () { loadMarket(true); });
  // Any element with data-sym opens that symbol in Charts.
  root.addEventListener('click', function (e) {
    var el = e.target.closest('[data-sym]'); if (!el || !root.contains(el)) return;
    $('shSym').value = el.dataset.sym; show('charts'); loadChart(el.dataset.sym);
    $('shv-charts').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  var mk = loadMarket; loadMarket = function (fresh) { if (!fresh) { loadSectors(); loadTurnover(); } return mk(fresh); };

  // ---------- Issues: IPO, FPO, right share, mutual fund, debenture ----------
  var issues = null, issueFilter = 'all';
  function loadIssues() {
    $('shIssueMsg').textContent = 'Loading share issues…';
    json(API + '/nepse/issues').then(function (d) {
      issues = d; renderIssues();
      $('shIssueMsg').textContent = 'From ShareSansar and SEBON, checked ' + new Date(d.updated).toLocaleString('en-GB', { timeZone: 'Asia/Kathmandu', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' Nepal time.';
    }).catch(function () {
      // Backup: upcoming IPO announcements from the yonepse feed.
      raw('ipo/upcoming.json').then(function (u) {
        $('shIssueMsg').textContent = 'The full issue list is unavailable right now. Upcoming IPO announcements:';
        $('shIssues').innerHTML = '<div class="sh-cards">' + u.map(function (x) { return '<article class="sh-issue"><span class="sh-badge">IPO</span><h4>' + esc(x.company) + '</h4><p>' + esc(x.units) + ' units · ' + esc(x.date_range) + '</p><p><a href="' + esc(x.url) + '" target="_blank" rel="noopener">Announcement</a></p></article>'; }).join('') + '</div>';
      }).catch(function () { $('shIssueMsg').textContent = 'Share issues could not be loaded right now. Try again later.'; });
    });
  }
  function daysTo(d) { return Math.round((Date.parse(d) - Date.parse(nepalToday())) / 864e5); }
  function issueCard(i) {
    var when = '';
    if (i.phase === 'open') { var left = daysTo(i.last || i.closes); when = '<p class="sh-when open">Open now · ' + (left <= 0 ? 'last day today' : left === 1 ? 'closes tomorrow' : left + ' days left') + '</p>'; }
    else if (i.phase === 'upcoming') { var n = daysTo(i.opens); when = '<p class="sh-when soon">Opens ' + (n === 1 ? 'tomorrow' : 'in ' + n + ' days') + '</p>'; }
    else if (i.phase === 'approved') when = '<p class="sh-when">Approved by SEBON · dates not announced</p>';
    else when = '<p class="sh-when">Closed</p>';
    var dates = i.opens ? dfmt(i.opens) + ' to ' + dfmt(i.closes) + (i.last ? ' (may stay open until ' + dfmt(i.last) + ')' : '') : '';
    return '<article class="sh-issue ' + i.phase + '"><span class="sh-badge">' + esc(i.type) + '</span>' + when + '<h4>' + esc(i.company) + (i.symbol ? ' <small>' + esc(i.symbol) + '</small>' : '') + '</h4><dl>' +
      (i.units ? '<div><dt>Units</dt><dd>' + nf(i.units, 0) + '</dd></div>' : '') + (i.price ? '<div><dt>Price</dt><dd>Rs ' + nf(i.price, 0) + '</dd></div>' : '') + (i.ratio ? '<div><dt>Ratio</dt><dd>' + esc(i.ratio) + '</dd></div>' : '') +
      (dates ? '<div class="w"><dt>Dates</dt><dd>' + dates + '</dd></div>' : '') + (i.manager ? '<div class="w"><dt>Issue manager</dt><dd>' + esc(i.manager) + '</dd></div>' : '') + '</dl><p class="sh-links">' +
      (i.phase === 'open' ? '<a class="go" href="https://meroshare.cdsc.com.np/" target="_blank" rel="noopener">Apply on MeroShare</a>' : '') + (i.link ? '<a href="' + esc(i.link) + '" target="_blank" rel="noopener">Announcement</a>' : '') + '</p></article>';
  }
  function renderIssues() {
    if (!issues) return;
    var f = function (i) { return issueFilter === 'all' || (issueFilter === 'IPO' ? i.type.indexOf('IPO') === 0 : i.type === issueFilter); };
    var groups = [['open', 'Open now'], ['upcoming', 'Upcoming'], ['approved', 'Approved, waiting for dates'], ['closed', 'Closed in the last 30 days']];
    var html = groups.map(function (g) {
      var list = issues.issues.filter(function (i) { return i.phase === g[0] && f(i); });
      if (g[0] === 'upcoming' || g[0] === 'open') list.sort(function (a, b) { return a.opens.localeCompare(b.opens); });
      return '<h3 class="sub">' + g[1] + ' <span class="sh-count">' + list.length + '</span></h3>' + (list.length ? '<div class="sh-cards">' + list.map(issueCard).join('') + '</div>' : '<p class="sh-note">Nothing here right now.</p>');
    }).join('');
    var pipe = issues.pipeline.filter(function (p) { return issueFilter === 'all' || issueFilter === 'IPO' && p.kind === 'IPO' || p.kind === issueFilter; });
    html += '<h3 class="sub">Waiting for SEBON approval</h3><p class="sh-note">SEBON publishes the list of companies whose applications are still being reviewed (the pipeline) as PDFs. Latest lists:</p>' +
      (pipe.length ? '<ul class="shl">' + pipe.map(function (p) { return '<li><a href="' + esc(p.pdf || 'https://www.sebon.gov.np/') + '" target="_blank" rel="noopener">' + esc(p.title) + '<small>' + esc(p.kind) + ' · ' + dfmt(p.date) + ' · PDF</small></a></li>'; }).join('') + '</ul>' : '<p class="sh-note">No pipeline list found for this type.</p>');
    $('shIssues').innerHTML = html;
  }
  $('shIssueTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (!b) return; issueFilter = b.dataset.f; this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); renderIssues(); });

  // ---------- Charts and technical analysis ----------
  var LC = null, chart = null, series = {}, months = {}, manifests = {}, current = null, range = 6, ind = { sma20: true, sma50: true, sma200: false, bb: false, rsi: true, macd: false }, vlRange = null;
  function fillSymbols() {
    var opts = Object.keys(INDICES).map(function (k) { return '<option value="' + k + '">' + esc(INDICES[k]) + ' (index)</option>'; })
      .concat(live.slice().sort(function (a, b) { return a.symbol.localeCompare(b.symbol); }).map(function (s) { return '<option value="' + esc(s.symbol) + '">' + esc(s.name) + '</option>'; }));
    $('shSyms').innerHTML = opts.join('');
  }
  function lib() {
    if (window.LightweightCharts) return Promise.resolve(window.LightweightCharts);
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = LIB; s.onload = function () { ok(window.LightweightCharts); }; s.onerror = no; document.head.appendChild(s); });
  }
  function startCharts() {
    if (!live.length) raw('market/live.json').then(function (l) { live = l; l.forEach(function (s) { names[s.symbol] = s.name; }); fillSymbols(); }).catch(function () {});
    else fillSymbols();
    root.querySelectorAll('#shInd input').forEach(function (c) { c.checked = !!ind[c.value]; });
    loadChart($('shSym').value || 'NEPSE');
  }
  function month(kind, m) {
    var key = kind + m;
    if (!months[key]) months[key] = raw(kind + '/monthly/' + m + '.json', m === new Date().toISOString().slice(0, 7)).catch(function (e) { delete months[key]; throw e; });
    return months[key];
  }
  function manifest(kind) { return manifests[kind] || (manifests[kind] = raw(kind + '/manifest.json', true)); }
  // Bars for a symbol over the last n months, plus 12 months of warm-up for the indicators.
  function bars(sym, n) {
    var isIdx = !!INDICES[sym], kind = isIdx ? 'indices' : 'ltp';
    return manifest(kind).then(function (m) {
      var list = m.availableMonths.slice(-(n + 12));
      return Promise.all(list.map(function (x) { return month(kind, x); }));
    }).then(function (files) {
      var out = [];
      files.forEach(function (f) {
        (f.series[sym] || []).forEach(function (r) {
          var t = f.dates[r[0]];
          if (isIdx) out.push({ time: t, close: r[1], open: r[2] || r[1], high: r[3] || r[1], low: r[4] || r[1], value: r[6], turnover: r[5] });
          else out.push({ time: t, close: r[1], open: r[1], high: r[1], low: r[1], value: r[2], turnover: r[3] });
        });
      });
      return { isIdx: isIdx, data: out.filter(function (b) { return b.close > 0; }) };
    });
  }
  var sma = function (v, n) { var o = [], s = 0; for (var i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; o.push(i >= n - 1 ? s / n : null); } return o; };
  var ema = function (v, n) { var o = [], k = 2 / (n + 1), e = null; for (var i = 0; i < v.length; i++) { if (v[i] == null) { o.push(null); continue; } e = e == null ? v[i] : v[i] * k + e * (1 - k); o.push(e); } return o; };
  function rsi(v, n) {
    var o = [null], g = 0, l = 0;
    for (var i = 1; i < v.length; i++) {
      var d = v[i] - v[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
      if (i <= n) { g += up / n; l += dn / n; o.push(i === n ? (l === 0 ? 100 : 100 - 100 / (1 + g / l)) : null); }
      else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); }
    }
    return o;
  }
  function macd(v) {
    var a = ema(v, 12), b = ema(v, 26), m = v.map(function (_, i) { return i >= 25 ? a[i] - b[i] : null; });
    var sig = ema(m, 9).map(function (x, i) { return i >= 33 ? x : null; });
    return { m: m, s: sig, h: m.map(function (x, i) { return x != null && sig[i] != null ? x - sig[i] : null; }) };
  }
  function bb(v, n, k) {
    var mid = sma(v, n);
    return mid.map(function (m, i) { if (m == null) return null; var s = 0; for (var j = i - n + 1; j <= i; j++) s += (v[j] - m) * (v[j] - m); var sd = Math.sqrt(s / n); return [m + k * sd, m - k * sd]; });
  }
  var pts = function (d, arr) { var o = []; arr.forEach(function (x, i) { if (x != null && isFinite(x)) o.push({ time: d[i].time, value: x }); }); return o; };
  function draw(sym, res) {
    var L = LC, d = res.data, close = d.map(function (b) { return b.close; });
    if (chart) { chart.remove(); chart = null; }
    var el = $('shChart');
    var narrow = el.clientWidth < 640, extra = (ind.rsi ? 1 : 0) + (ind.macd ? 1 : 0), mainH = narrow ? 300 : 360;
    chart = L.createChart(el, { width: el.clientWidth, height: mainH + extra * (narrow ? 110 : 120), layout: { background: { color: '#081a4a' }, textColor: '#c9d2ec', panes: { separatorColor: '#2a4590' } }, grid: { vertLines: { color: '#14306f' }, horzLines: { color: '#14306f' } }, rightPriceScale: { borderColor: '#2a4590' }, timeScale: { borderColor: '#2a4590' }, crosshair: { mode: 0 } });
    var main = res.isIdx
      ? chart.addSeries(L.CandlestickSeries, { upColor: '#2bb673', downColor: '#e5484d', borderVisible: false, wickUpColor: '#2bb673', wickDownColor: '#e5484d' })
      : chart.addSeries(L.AreaSeries, { lineColor: '#f5b700', topColor: '#f5b70055', bottomColor: '#f5b70005', lineWidth: 2 });
    main.setData(res.isIdx ? d.map(function (b) { return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }; }) : d.map(function (b) { return { time: b.time, value: b.close }; }));
    var vol = chart.addSeries(L.HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    vol.setData(d.map(function (b, i) { return { time: b.time, value: b.value || 0, color: i && b.close < d[i - 1].close ? '#e5484d55' : '#2bb67355' }; }));
    var line = function (arr, color, pane, w) { var s = chart.addSeries(L.LineSeries, { color: color, lineWidth: w || 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, pane || 0); s.setData(pts(d, arr)); return s; };
    var s20 = sma(close, 20), s50 = sma(close, 50), s200 = sma(close, 200);
    if (ind.sma20) line(s20, '#4cc9f0');
    if (ind.sma50) line(s50, '#f72585');
    if (ind.sma200) line(s200, '#ffffff', 0, 2);
    if (ind.bb) { var b = bb(close, 20, 2); line(b.map(function (x) { return x && x[0]; }), '#9d8df1', 0, 1); line(b.map(function (x) { return x && x[1]; }), '#9d8df1', 0, 1); }
    // Golden and death crosses of SMA 20 over SMA 50.
    var marks = [];
    for (var i = 1; i < d.length; i++) if (s20[i - 1] != null && s50[i - 1] != null) {
      if (s20[i - 1] <= s50[i - 1] && s20[i] > s50[i]) marks.push({ time: d[i].time, position: 'belowBar', color: '#2bb673', shape: 'arrowUp', text: narrow ? '' : 'Golden cross' });
      if (s20[i - 1] >= s50[i - 1] && s20[i] < s50[i]) marks.push({ time: d[i].time, position: 'aboveBar', color: '#e5484d', shape: 'arrowDown', text: narrow ? '' : 'Death cross' });
    }
    if (ind.sma20 && ind.sma50 && L.createSeriesMarkers) L.createSeriesMarkers(main, marks);
    var pane = 1, R = rsi(close, 14), M = macd(close);
    if (ind.rsi) {
      var rs = line(R, '#f5b700', pane);
      rs.createPriceLine({ price: 70, color: '#e5484d', lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
      rs.createPriceLine({ price: 30, color: '#2bb673', lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
      pane++;
    }
    if (ind.macd) {
      var h = chart.addSeries(L.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, pane);
      h.setData(pts(d, M.h).map(function (p) { p.color = p.value >= 0 ? '#2bb67399' : '#e5484d99'; return p; }));
      line(M.m, '#4cc9f0', pane); line(M.s, '#f72585', pane);
    }
    var panes = chart.panes ? chart.panes() : [];
    panes.forEach(function (p, i) { if (p.setStretchFactor) p.setStretchFactor(i ? (narrow ? 110 : 120) : mainH); });
    var from = new Date(); from.setMonth(from.getMonth() - range);
    var fromT = from.toISOString().slice(0, 10), first = d.findIndex(function (b) { return b.time >= fromT; });
    if (first >= 0) chart.timeScale().setVisibleRange({ from: d[first].time, to: d[d.length - 1].time });
    analyse(sym, res, { s20: s20, s50: s50, s200: s200, R: R, M: M, first: Math.max(0, first) });
    history(sym, res);
  }
  function analyse(sym, res, t) {
    var d = res.data, n = d.length - 1, last = d[n], prev = d[n - 1] || last, c = last.close, votes = 0, total = 0, rows = [];
    var vote = function (name, val, v, txt) { if (v != null) { votes += v; total++; } rows.push('<tr><th scope="row">' + name + '</th><td>' + val + '</td><td class="' + (v > 0 ? 'up' : v < 0 ? 'dn' : '') + '">' + txt + '</td></tr>'); };
    [['SMA 20', t.s20], ['SMA 50', t.s50], ['SMA 200', t.s200]].forEach(function (x) { var m = x[1][n]; if (m == null) vote(x[0], '–', null, 'Not enough history'); else vote(x[0], nf(m), c > m ? 1 : -1, c > m ? 'Price above: bullish' : 'Price below: bearish'); });
    var r = t.R[n];
    if (r != null) vote('RSI (14)', nf(r, 1), r < 30 ? 1 : r > 70 ? -1 : 0, r < 30 ? 'Oversold: possible bounce' : r > 70 ? 'Overbought: possible pullback' : r >= 50 ? 'Neutral, leaning strong' : 'Neutral, leaning weak');
    var mm = t.M.m[n], ms = t.M.s[n];
    if (mm != null && ms != null) {
      var cross = ''; for (var i = n; i > n - 5 && i > 0; i--) if (t.M.h[i] != null && t.M.h[i - 1] != null && (t.M.h[i] > 0) !== (t.M.h[i - 1] > 0)) { cross = ' (crossed ' + (n - i ? n - i + ' sessions ago' : 'today') + ')'; break; }
      vote('MACD (12, 26, 9)', nf(mm) + ' / ' + nf(ms), mm > ms ? 1 : -1, (mm > ms ? 'Above signal: bullish' : 'Below signal: bearish') + cross);
    }
    var yr = d.filter(function (b) { return b.time >= new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10); });
    var hi = Math.max.apply(null, yr.map(function (b) { return b.high; })), lo = Math.min.apply(null, yr.map(function (b) { return b.low; }));
    var w = function (k) { var s = d.slice(-k); return [Math.min.apply(null, s.map(function (b) { return b.low; })), Math.max.apply(null, s.map(function (b) { return b.high; }))]; };
    var s20 = w(20), s60 = w(60), av = d.slice(-21, -1).reduce(function (a, b) { return a + (b.value || 0); }, 0) / Math.min(20, Math.max(1, n));
    var score = total ? votes / total : 0, verdict = score > 0.5 ? ['Strong buy', 'up'] : score > 0.1 ? ['Buy', 'up'] : score < -0.5 ? ['Strong sell', 'dn'] : score < -0.1 ? ['Sell', 'dn'] : ['Neutral', ''];
    var first = d[t.first] || d[0], chg = (c - prev.close) / prev.close * 100, rchg = (c - first.close) / first.close * 100;
    $('shAna').innerHTML = '<div class="sh-head"><div><h3>' + esc(INDICES[sym] ? INDICES[sym] : sym) + '</h3><p>' + esc(INDICES[sym] ? 'NEPSE index' : names[sym] || '') + '</p></div><div class="sh-px"><b>' + nf(c) + '</b><em class="' + cls(chg) + '">' + pct(chg) + ' on ' + dfmt(last.time) + '</em></div></div>' +
      '<div class="sh-gauge"><span>Technical summary</span><b class="' + verdict[1] + '">' + verdict[0] + '</b><i><u style="left:' + ((score + 1) * 50).toFixed(0) + '%"></u></i><small><span>Strong sell</span><span>Neutral</span><span>Strong buy</span></small></div>' +
      '<dl class="sh-stats"><div><dt>Change over ' + (range >= 12 ? range / 12 + ' year' + (range > 12 ? 's' : '') : range + ' months') + '</dt><dd class="' + cls(rchg) + '">' + pct(rchg) + '</dd></div><div><dt>52-week range</dt><dd>' + nf(lo) + ' – ' + nf(hi) + '</dd></div><div><dt>From 52-week high</dt><dd class="' + cls(c - hi) + '">' + pct((c - hi) / hi * 100) + '</dd></div>' +
      '<div><dt>Support / resistance (20 sessions)</dt><dd>' + nf(s20[0]) + ' / ' + nf(s20[1]) + '</dd></div><div><dt>Support / resistance (60 sessions)</dt><dd>' + nf(s60[0]) + ' / ' + nf(s60[1]) + '</dd></div><div><dt>Volume vs 20-day average</dt><dd class="' + cls((last.value || 0) - av) + '">' + (av ? nf((last.value || 0) / av * 100, 0) + '%' : '–') + '</dd></div></dl>' +
      '<table class="sh-sig"><thead><tr><th scope="col">Indicator</th><th scope="col">Value</th><th scope="col">Signal</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>' +
      '<p class="sh-links">' + (INDICES[sym]
        ? '<a href="https://www.nepalstock.com/" target="_blank" rel="noopener">Live on NEPSE</a><a href="https://www.sharesansar.com/live-trading" target="_blank" rel="noopener">Live on ShareSansar</a>'
        : '<a href="https://www.sharesansar.com/company/' + encodeURIComponent(sym.toLowerCase()) + '" target="_blank" rel="noopener">' + esc(sym) + ' live on ShareSansar</a><a href="https://merolagani.com/CompanyDetail.aspx?symbol=' + encodeURIComponent(sym) + '" target="_blank" rel="noopener">on Merolagani</a><a href="apps/nepse-calculator/index.html">Fee and profit calculator</a>') + '</p>' +
      '<p class="sh-note">Computed from daily closing prices. ' + (res.isIdx ? '' : 'Stock prices are not adjusted for bonus or right shares, so a big drop on a book-close date can be an adjustment, not a loss. ') + 'This is an automatic reading of indicators, not investment advice.</p>';
  }
  var lastHist = null;
  function history(sym, res) {
    lastHist = { sym: sym, res: res };
    var d = res.data.slice(-30).reverse(), all = res.data;
    $('shHist').innerHTML = '<table class="sh-tbl"><thead><tr><th scope="col">Date</th>' + (res.isIdx ? '<th scope="col">Open</th><th scope="col">High</th><th scope="col">Low</th>' : '') + '<th scope="col">Close</th><th scope="col">Change</th><th scope="col">Volume</th><th scope="col">Turnover (Rs lakh)</th></tr></thead><tbody>' +
      d.map(function (b) { var i = all.indexOf(b), p = all[i - 1], ch = p ? (b.close - p.close) / p.close * 100 : null; return '<tr><th scope="row">' + dfmt(b.time) + '</th>' + (res.isIdx ? '<td>' + nf(b.open) + '</td><td>' + nf(b.high) + '</td><td>' + nf(b.low) + '</td>' : '') + '<td>' + nf(b.close) + '</td><td class="' + cls(ch) + '">' + pct(ch) + '</td><td>' + nf(b.value, 0) + '</td><td>' + nf((b.turnover || 0) / 1e5) + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  $('shCsv').addEventListener('click', function () {
    if (!lastHist) return;
    var r = lastHist.res, csv = 'date,open,high,low,close,volume,turnover\n' + r.data.map(function (b) { return [b.time, b.open, b.high, b.low, b.close, b.value || 0, b.turnover || 0].join(','); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = lastHist.sym + '-history.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  // Today's live bar from the market feed, so charts don't stop at yesterday.
  var MAIN = { NEPSE: 'NEPSE Index', SENSIND: 'Sensitive Index', FLOATIND: 'Float Index', SENSFLTIND: 'Sensitive Float Index' };
  function liveBar(sym) {
    if (MAIN[sym]) return raw('market/indices.json', true).then(function (l) {
      var i = l.filter(function (x) { return x.index === MAIN[sym]; })[0];
      return i && i.generatedTime ? { time: i.generatedTime.slice(0, 10), open: i.previousClose, high: i.high, low: i.low, close: i.currentValue || i.close } : null;
    });
    if (INDICES[sym]) return Promise.resolve(null);
    return (live.length ? Promise.resolve(live) : raw('market/live.json', true)).then(function (l) {
      var s = l.filter(function (x) { return x.symbol === sym; })[0];
      return s && s.last_updated && s.ltp ? { time: s.last_updated.slice(0, 10), close: s.ltp, open: s.ltp, high: s.ltp, low: s.ltp, value: s.volume, turnover: s.turnover } : null;
    });
  }
  function merge(res, lb) {
    var d = res.data, last = d[d.length - 1];
    if (!lb || !last || !(lb.close > 0)) return res;
    if (lb.time === last.time) {
      if (res.isIdx) { last.close = lb.close; last.high = Math.max(last.high, lb.high || 0); last.low = Math.min(last.low, lb.low || Infinity); }
      else { last.close = last.open = last.high = last.low = lb.close; if (lb.value > (last.value || 0)) { last.value = lb.value; last.turnover = lb.turnover; } }
    } else if (lb.time > last.time) {
      d.push(res.isIdx ? { time: lb.time, open: lb.open || last.close, high: lb.high || lb.close, low: lb.low || lb.close, close: lb.close } : lb);
    }
    return res;
  }
  function loadChart(sym) {
    sym = String(sym || '').trim().toUpperCase();
    if (!sym) return;
    current = sym;
    $('shChartMsg').textContent = 'Loading ' + sym + '…';
    Promise.all([lib(), bars(sym, range), liveBar(sym).catch(function () { return null; })]).then(function (r) {
      if (current !== sym) return;
      LC = r[0]; merge(r[1], r[2]);
      if (r[1].data.length < 2) { $('shChartMsg').textContent = 'No price history found for “' + sym + '”. Pick a symbol from the list.'; return; }
      $('shChartMsg').textContent = '';
      draw(sym, r[1]);
    }).catch(function (e) { $('shChartMsg').textContent = 'Could not load the chart (' + e.message + '). Try again in a minute.'; });
  }
  $('shChartForm').addEventListener('submit', function (e) { e.preventDefault(); loadChart($('shSym').value); });
  $('shRange').addEventListener('click', function (e) { var b = e.target.closest('button[data-r]'); if (!b) return; range = +b.dataset.r; this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); if (current) loadChart(current); });
  $('shInd').addEventListener('change', function (e) { if (e.target.value in ind) { ind[e.target.value] = e.target.checked; if (current) loadChart(current); } });
  addEventListener('resize', function () { if (chart) chart.applyOptions({ width: $('shChart').clientWidth }); });
  init();
})();
