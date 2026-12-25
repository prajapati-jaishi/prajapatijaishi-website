// Tech Hub: topics, search inside every guide, scripts to copy and interview practice.
// Nothing is indexed by hand: the guides listed on the page are read in the visitor's browser, so a new guide
// only needs a row in techhub/index.html to appear in the search.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var rows = [].slice.call(document.querySelectorAll('.th-row'));
  // Everything the search reads: the guides on this page and the lessons in the side menu.
  var sources = rows.map(function (a) { return { href: a.href, title: a.querySelector('b').textContent, about: a.querySelector('span').textContent }; })
    .concat([].map.call(document.querySelectorAll('.th-menu [data-course] a:not(:first-of-type)'), function (a) { return { href: a.href, title: a.parentNode.dataset.course + ': ' + a.textContent.replace(/^\d+\. /, ''), about: '' }; }))
    .filter(function (x, i, all) { return all.findIndex(function (y) { return y.href.replace(/index\.html$/, '') === x.href.replace(/index\.html$/, ''); }) === i; }); // a guide can also be part of a course

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function copyButton(code, cls) {
    var b = el('button', cls, 'Copy'); b.type = 'button';
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(code).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = 'Copy failed'; })
        .then(function () { setTimeout(function () { b.textContent = 'Copy'; }, 1500); });
    });
    return b;
  }

  // Guides read to the end on this device (saved by guide.js).
  try {
    var read = JSON.parse(localStorage.getItem('pj-guides-read') || '[]');
    rows.forEach(function (a) { if (read.indexOf(a.pathname.replace(/index\.html$/, '')) >= 0) a.querySelector('small').append(' · ', el('span', 'done', '✓ Read')); });
  } catch (e) {}

  // Trending headlines from the public Hacker News search (hn.algolia.com). Only the headline, site, age and votes are shown;
  // each one opens the original article. Every word is one small request, and `fits` drops matches on part of another word.
  var NEWS = {
    ai: { title: 'Trending AI news', days: 5, words: ['AI', 'LLM', 'OpenAI', 'Anthropic', 'Gemini'], fits: /\b(AI|A\.I\.|AGI|LLMs?|GPT[\w.-]*|ChatGPT|OpenAI|Anthropic|Claude|Gemini|DeepSeek|Mistral|Llama|Qwen|Copilot|machine learning|neural)\b/i },
    databases: { title: 'Trending in databases', days: 45, words: ['Postgres', 'database', 'SQL', 'SQLite', 'MySQL'], fits: /\b(postgres\w*|databases?|\w*sql\w*|duckdb|mongodb|redis|oracle)\b/i },
    systems: { title: 'Trending in Linux and cloud', days: 30, words: ['Linux', 'AWS', 'kernel', 'Kubernetes', 'cloud'], fits: /\b(linux|aws|kernel|kubernetes|k8s|cloud\w*|azure|debian|ubuntu|systemd|docker)\b/i }
  };
  var news = {}, newsOn = '', newsAll = false;
  function getNews(name) {
    if (news[name]) return news[name];
    var set = NEWS[name], since = Math.floor(Date.now() / 1000) - set.days * 86400;
    var jobs = set.words.map(function (w) {
      return fetch('https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=40&query=' + encodeURIComponent(w) + '&numericFilters=' + encodeURIComponent('created_at_i>' + since + ',points>20'))
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { return d.hits; }).catch(function () { return null; });
    });
    return news[name] = Promise.all(jobs).then(function (lists) {
      if (lists.every(function (l) { return !l; })) { delete news[name]; throw new Error('offline'); }
      var seen = {}, now = Date.now() / 1000;
      return [].concat.apply([], lists.filter(Boolean)).filter(function (h) {
        if (!h.title || !/^https?:\/\//.test(h.url || '') || !set.fits.test(h.title) || seen[h.url]) return false;
        return seen[h.url] = true;
      }).map(function (h) {
        var hours = Math.max(0, (now - h.created_at_i) / 3600);
        return { title: h.title, url: h.url, points: h.points, hours: hours, heat: h.points / Math.pow(hours + 12, 1.1) };
      }).sort(function (a, b) { return b.heat - a.heat; }).slice(0, 15);
    });
  }
  function age(h) { var n = h < 1 ? 0 : h < 24 ? Math.floor(h) : Math.floor(h / 24), u = h < 24 ? ' hour' : ' day'; return n ? n + u + (n === 1 ? '' : 's') + ' ago' : 'Just now'; }
  function drawNews(name) {
    newsOn = name;
    $('newsTitle').textContent = NEWS[name].title;
    $('news').replaceChildren(el('p', 'th-wait', 'Loading headlines…')); $('moreNews').hidden = true;
    getNews(name).then(function (list) {
      if (newsOn !== name) return;
      $('news').className = newsAll ? '' : 'few';
      $('news').replaceChildren.apply($('news'), list.slice(0, newsAll ? 15 : 5).map(function (n) {
        var a = el('a', 'th-item'); a.href = n.url; a.target = '_blank'; a.rel = 'noopener nofollow';
        a.append(el('b', '', n.title), el('small', '', new URL(n.url).hostname.replace(/^www\./, '') + ' · ' + age(n.hours) + ' · ' + n.points + ' votes'));
        return a;
      }));
      if (!list.length) $('news').append(el('p', 'th-wait', 'No headlines right now.'));
      $('moreNews').hidden = list.length < 4; $('moreNews').textContent = newsAll ? 'Show fewer' : 'Show more';
    }, function () {
      if (newsOn !== name) return;
      var again = el('button', 'th-btn', 'Try again'); again.type = 'button'; again.addEventListener('click', function () { drawNews(name); });
      $('news').replaceChildren(el('p', 'th-wait', 'Headlines could not load.'), again);
    });
  }
  $('moreNews').addEventListener('click', function () { newsAll = !newsAll; drawNews(newsOn); });

  // Topics: each has its own guides, headlines and popular sites. "All" also shows the Oracle tools.
  // The side menu picks the topic through the address: /techhub/#databases.
  var TOPICS = { oracle: 'Oracle guides', databases: 'Database guides', systems: 'Linux and cloud guides', code: 'Code and AI guides' };
  function topic() {
    var hash = location.hash.slice(1), name = TOPICS[hash] ? hash : '';
    $('browse').classList.toggle('one-topic', Boolean(name));
    $('guidesTitle').textContent = TOPICS[name] || 'All guides';
    rows.forEach(function (a) { a.hidden = Boolean(name) && a.dataset.topic !== name; });
    document.querySelectorAll('[data-for]').forEach(function (s) { s.hidden = s.dataset.for !== (name || 'oracle'); });
    var want = NEWS[name] ? name : 'ai';
    if (want !== newsOn) drawNews(want);
    if (hash && !name && $(hash)) $(hash).scrollIntoView();
    else if (hash) scrollTo(0, 0);
  }
  // Choosing from the menu also leaves a search. "All guides" on this page has no hash, so it needs no reload either.
  document.addEventListener('click', function (e) {
    var a = e.target.closest('.th-menu a'); if (!a || a.pathname !== '/techhub/') return;
    if (q.value) { q.value = ''; search(); }
    if (!a.hash) { e.preventDefault(); history.pushState(null, '', '/techhub/'); dispatchEvent(new HashChangeEvent('hashchange')); scrollTo(0, 0); }
    else if (a.hash === location.hash) topic();
  });
  addEventListener('hashchange', topic); addEventListener('popstate', topic);

  // Reading a guide: one entry for the guide, one for each section and one for each question.
  var pages = {};
  function load(href) {
    return pages[href] || (pages[href] = fetch(href).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (html) { return parse(new DOMParser().parseFromString(html, 'text/html'), href); }).catch(function (e) { delete pages[href]; throw e; }));
  }
  function parse(doc, href) {
    var source = sources.find(function (x) { return x.href === href; }), guide = source.title;
    var now = { kind: 'Guide', title: guide, guide: guide, href: href, text: source.about + ' ', code: [] }, all = [now];
    [].forEach.call(doc.querySelector('article.post').children, function (n) {
      if (n.matches('nav,aside,.next')) return;
      if (n.matches('h2')) {
        now = { kind: 'Section', title: n.textContent.replace(/^\d+\.\s*/, ''), guide: guide, href: href + (n.id ? '#' + n.id : ''), text: '', code: [], skip: !n.id };
        if (!now.skip) all.push(now);
      } else if (n.matches('details.qa')) {
        all.push({ kind: 'Answer', title: n.querySelector('summary').textContent.replace(/^\d+\.\s*/, ''), guide: guide, href: href + '#' + n.id, text: n.querySelector('div').textContent, code: [] });
      } else {
        var c = n.cloneNode(true);
        (c.matches('pre') ? [c] : [].slice.call(c.querySelectorAll('pre'))).forEach(function (p) { now.code.push(p.textContent.trim()); if (p !== c) p.remove(); });
        if (!c.matches('pre')) now.text += c.textContent + ' ';
      }
    });
    all.forEach(function (e) {
      e.text = e.text.replace(/\s+/g, ' ').trim();
      if (e.kind === 'Section' && e.code.length) e.kind = 'Script';
      e.find = { title: plain(e.title), guide: plain(e.guide), text: plain(e.text), code: plain(e.code.join('\n')) };
    });
    return all;
  }
  // ORA-1653, ORA 01653 and ora-01653 are the same error.
  function plain(s) { return s.toLowerCase().replace(/\bora[- ]?0*(\d+)/g, 'ora-$1'); }

  // Search
  var q = $('q'), turn = 0, timer;
  function score(e, terms) {
    var total = e.kind === 'Guide' ? 2 : 0, f = e.find;
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i], s = 0;
      if (f.title.indexOf(t) >= 0) s += 8;
      if (f.code.indexOf(t) >= 0) s += 3;
      if (f.text.indexOf(t) >= 0) s += 2;
      if (f.guide.indexOf(t) >= 0) s += 1;
      if (!s) return 0;
      total += s;
    }
    return total;
  }
  // The part of the entry that matched, with the words marked.
  function snippet(e, terms) {
    var p = el('p'), src = e.text, at = -1;
    function first(s) { var low = s.toLowerCase(), hits = marks.map(function (t) { return low.indexOf(t); }).filter(function (i) { return i >= 0; }); return hits.length ? Math.min.apply(null, hits) : -1; }
    var marks = terms.map(function (t) { return t.replace(/^ora-(?=\d)/, ''); });
    at = first(src);
    if (at < 0) {
      var line = e.code.join('\n').split('\n').find(function (l) { return first(l) >= 0; });
      if (line) { src = line.trim(); at = first(src); p.className = 'code'; } else if (!src && e.code[0]) { src = e.code[0].split('\n')[0]; p.className = 'code'; }
    }
    var from = at > 90 ? src.lastIndexOf(' ', at - 60) + 1 : 0, part = src.slice(from, from + 210);
    if (from + 210 < src.length) part = part.replace(/\s\S*$/, '') + '…';
    if (from) part = '…' + part;
    while (part) {
      var low = part.toLowerCase(), best = -1, len = 0;
      marks.forEach(function (t) { var i = low.indexOf(t); if (i >= 0 && (best < 0 || i < best || i === best && t.length > len)) { best = i; len = t.length; } });
      if (best < 0) { p.append(part); break; }
      p.append(part.slice(0, best), el('mark', '', part.slice(best, best + len)));
      part = part.slice(best + len);
    }
    return p;
  }
  function hit(e, terms) {
    var box = el('div', 'th-hit'), a = el('a'), n = e.code.length;
    a.href = e.href;
    a.append(el('b', '', e.title), snippet(e, terms), el('small', '', e.kind === 'Guide' ? 'Guide' : e.kind + ' · ' + e.guide));
    box.append(a);
    if (e.kind === 'Script' && n === 1) box.append(copyButton(e.code[0], 'th-btn'));
    return box;
  }
  function search() {
    var text = q.value.trim(), terms = plain(text).split(/\s+/).filter(Boolean), mine = ++turn;
    history.replaceState(null, '', location.pathname + (text ? '?q=' + encodeURIComponent(text) : '') + location.hash);
    $('browse').hidden = Boolean(text); $('results').hidden = !text;
    if (!text) return;
    if (!$('hits').children.length) $('count').textContent = 'Searching the guides…';
    Promise.all(sources.map(function (a) { return load(a.href).catch(function () { return null; }); })).then(function (list) {
      if (mine !== turn) return;
      var failed = list.filter(function (x) { return !x; }).length;
      var found = [].concat.apply([], list.filter(Boolean)).map(function (e) { return { e: e, s: score(e, terms) }; })
        .filter(function (x) { return x.s; }).sort(function (a, b) { return b.s - a.s; });
      var shown = found.slice(0, 20);
      $('count').textContent = (found.length ? (found.length > 20 ? 'Best 20 of ' + found.length + ' matches' : found.length + (found.length === 1 ? ' match' : ' matches')) : 'Nothing found for “' + text + '”. Try one word, an error number or a view name.') +
        (failed ? ' ' + failed + (failed === 1 ? ' guide' : ' guides') + ' could not load, so some matches may be missing.' : '');
      $('hits').replaceChildren.apply($('hits'), shown.map(function (x) { return hit(x.e, terms); }));
    });
  }
  q.addEventListener('focus', function () { sources.forEach(function (a) { load(a.href).catch(function () {}); }); }, { once: true });
  q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(search, 120); });
  document.querySelector('.th-try').addEventListener('click', function (e) { if (e.target.matches('button')) { q.value = e.target.textContent; search(); } });
  $('clear').addEventListener('click', function () { q.value = ''; search(); q.focus(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); }
    if (e.key === 'Escape' && document.activeElement === q && q.value) { q.value = ''; search(); }
  });
  var asked = new URLSearchParams(location.search).get('q');
  if (asked) { q.value = asked; search(); }
  topic();

  // Scripts to copy
  load(new URL('/oracle/dba-sql-scripts/index.html', location.href).href).then(function (all) {
    $('scripts').replaceChildren.apply($('scripts'), all.filter(function (e) { return e.kind === 'Script'; }).map(function (e) {
      var d = el('details', 'th-script'), pre = el('pre');
      pre.append(el('code', '', e.code.join('\n\n')), copyButton(e.code.join('\n\n'), 'copy'));
      d.append(el('summary', '', e.title), pre);
      return d;
    }));
  }).catch(function () {}); // the link under the list still works

  // Interview practice: the questions in a random order, answer hidden until asked for.
  load(new URL('/oracle/dba-interview-questions/index.html', location.href).href).then(function (all) {
    var list = all.filter(function (e) { return e.kind === 'Answer'; }), at = 0;
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    function show() {
      $('question').textContent = list[at].title; $('answer').textContent = list[at].text;
      $('answer').hidden = true; $('reveal').hidden = false;
      $('place').textContent = 'Question ' + (at + 1) + ' of ' + list.length;
    }
    $('reveal').addEventListener('click', function () { $('answer').hidden = false; $('reveal').hidden = true; $('next').focus(); });
    $('next').addEventListener('click', function () { at = (at + 1) % list.length; show(); });
    if (list.length) { show(); $('practice').hidden = false; }
  }).catch(function () {});
})();
