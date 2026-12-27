// Tech Hub: trending news, topics, search inside every guide, scripts to copy and interview practice.
// Nothing is indexed by hand: the guides listed on the page are read in the visitor's browser, so a new guide
// only needs a row in techhub/index.html to appear in the search.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var rows = [].slice.call(document.querySelectorAll('.th-row:not(.door)'));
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
  // each one opens the original article. The words below sort the stories into AI and IT.
  var AI = /\b(AI|A\.I\.|AGI|LLMs?|GPT[\w.-]*|ChatGPT|OpenAI|Anthropic|Claude|Opus|Sonnet|Gemini|DeepSeek|Mistral|Llama|Qwen|Kimi|Grok|Copilot|machine learning|neural|chatbots?|agentic|(coding|AI) agents?|(open|language|reasoning) models?)\b/i;
  var IT = /\b(linux|kernel|debian|ubuntu|fedora|nixos|windows|mac ?os|macbook|ios|iphone|android|apple|microsoft|google|aws|azure|cloud\w*|meta|nvidia|intel|amd|arm|risc-v|cpus?|gpus?|chips?|raspberry|laptops?|servers?|data ?cent(er|re)s?|databases?|postgres\w*|\w*sql\w*|redis|kubernetes|docker|github|gitlab|git|open[- ]source|software|programming|programmers?|developers?|python|javascript|typescript|rust|ruby|golang|java|c\+\+|zig|compilers?|browsers?|firefox|chrome|safari|web|internet|wi-?fi|dns|vpns?|routers?|encryption|passwords?|passkeys?|security|vulnerabilit\w+|cves?|exploits?|[01]-(click|day)|malware|ransomware|backdoor\w*|hack(s|ed|ers?|ing)?|breach\w*|phishing|outages?|privacy|apis?|apps?|computers?|computing|terminal|emails?|spyware)\b/i;
  var stories = [], newsOn = 'all', newsAll = false, newsState = 'new', KEPT = 'pj-news';
  function ask(query, seconds) {
    return fetch('https://hn.algolia.com/api/v1/search?query=&attributesToRetrieve=title,url,points,created_at_i&attributesToHighlight=none&' + query, { signal: AbortSignal.timeout(seconds * 1000) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
        return d.hits.map(function (h) { return { title: h.title, url: h.url, points: h.points, created_at_i: h.created_at_i }; });
      });
  }
  function sortNews(hits) {
    var now = Date.now() / 1000, kept = [];
    hits.filter(function (h) { return h.title && !/\((19|20)\d\d\)$/.test(h.title) && /^https?:\/\//.test(h.url || ''); }).map(function (h) {
      var hours = Math.max(0, (now - h.created_at_i) / 3600);
      return { title: h.title, url: h.url, points: h.points, hours: hours, heat: h.points / Math.pow(hours + 12, 1.1), kind: AI.test(h.title) ? 'ai' : IT.test(h.title) ? 'it' : '',
        words: h.title.toLowerCase().split(/[^a-z0-9.]+/).filter(function (w) { return w.length > 3; }) };
    }).filter(function (n) { return n.kind; }).sort(function (a, b) { return b.heat - a.heat; }).forEach(function (n) {
      // Several sites often report one event: keep the most popular headline.
      var told = kept.some(function (k) {
        var same = n.words.filter(function (w) { return k.words.indexOf(w) >= 0; }).length;
        return k.url === n.url || same >= 3 && same >= 0.6 * Math.min(k.words.length, n.words.length);
      });
      if (!told) kept.push(n);
    });
    return kept;
  }
  // The full list can take ten seconds, so the last one is kept on this device and shown at once; a first visit starts with the front page.
  function getNews() {
    if (newsState !== 'new') return;
    newsState = 'loading';
    var last = null, full = false;
    try { last = JSON.parse(localStorage.getItem(KEPT)); if (last) stories = sortNews(last.hits); } catch (e) { last = null; }
    if (stories.length && Date.now() - last.at < 36e5) { newsState = 'done'; return; }
    if (!stories.length) ask('tags=front_page&hitsPerPage=60', 12).then(function (hits) { if (!full) { stories = sortNews(hits); drawNews(); } }).catch(function () {});
    ask('tags=story&hitsPerPage=300&numericFilters=' + encodeURIComponent('created_at_i>' + (Math.floor(Date.now() / 1000) - 5 * 86400) + ',points>30'), 25).then(function (hits) {
      var shown = stories.length > 0;
      full = true; newsState = 'done'; stories = sortNews(hits);
      try { localStorage.setItem(KEPT, JSON.stringify({ at: Date.now(), hits: hits })); } catch (e) {}
      if (!shown || scrollY < 60) drawNews(); // never swap headlines under someone who is reading
    }).catch(function () { newsState = 'failed'; if (!stories.length) drawNews(); });
  }
  // "Trending now" takes turns between AI and IT, so one of them never fills the page.
  function pick(list, name) {
    var ai = list.filter(function (n) { return n.kind === 'ai'; }), it = list.filter(function (n) { return n.kind === 'it'; }), both = [];
    if (name !== 'all') return name === 'ai' ? ai : it;
    var first = ai[0] && it[0] && it[0].heat > ai[0].heat ? [it, ai] : [ai, it];
    for (var i = 0; i < Math.max(ai.length, it.length); i++) first.forEach(function (l) { if (l[i]) both.push(l[i]); });
    return both;
  }
  function age(h) { var n = h < 1 ? 0 : h < 24 ? Math.floor(h) : Math.floor(h / 24), u = h < 24 ? ' hour' : ' day'; return n ? n + u + (n === 1 ? '' : 's') + ' ago' : 'Just now'; }
  function story(n, cls) {
    var a = el('a', cls); a.href = n.url; a.target = '_blank'; a.rel = 'noopener nofollow';
    a.append(el('b', '', n.title), el('small', '', new URL(n.url).hostname.replace(/^www\./, '') + ' · ' + age(n.hours) + ' · ' + n.points + ' votes'));
    return a;
  }
  function drawNews() {
    getNews();
    document.querySelectorAll('[data-news]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.news === newsOn)); });
    var list = pick(stories, newsOn), box = el('div', 'th-list');
    $('moreNews').hidden = list.length < 10; $('moreNews').textContent = newsAll ? 'Show fewer' : 'Show more';
    if (list.length) {
      list.slice(1, newsAll ? 25 : 9).forEach(function (n) { box.append(story(n, 'th-item')); });
      $('news').replaceChildren(story(list[0], 'th-item lead'), box);
    } else if (newsState === 'failed') {
      var again = el('button', 'th-btn', 'Try again'); again.type = 'button';
      again.addEventListener('click', function () { newsState = 'new'; drawNews(); });
      $('news').replaceChildren(el('p', 'th-wait', 'Headlines could not load.'), again);
    } else $('news').replaceChildren(el('p', 'th-wait', newsState === 'loading' ? 'Loading headlines…' : 'No headlines right now.'));
  }
  document.querySelector('.th-tabs').addEventListener('click', function (e) { if (e.target.dataset.news) { newsOn = e.target.dataset.news; newsAll = false; drawNews(); } });
  $('moreNews').addEventListener('click', function () { newsAll = !newsAll; drawNews(); });

  // The address picks what shows: /techhub/ is the news, /techhub/#databases is that topic's guides and popular sites.
  var TOPICS = { oracle: 'Oracle', databases: 'Databases', systems: 'Linux and cloud', code: 'Code and AI', 'everyday-tools': 'Everyday tools' }, INSIDE = { 'copy-scripts': 'oracle', interview: 'oracle' };
  function topic() {
    var hash = location.hash.slice(1), name = TOPICS[hash] ? hash : INSIDE[hash] || '';
    document.body.classList.toggle('home', !name);
    $('title').textContent = TOPICS[name] || 'Tech Hub';
    $('guidesTitle').textContent = name === 'everyday-tools' ? 'Free, and nothing to install' : 'Guides';
    rows.forEach(function (a) { a.hidden = a.dataset.topic !== name; });
    document.querySelectorAll('[data-for],[data-door]').forEach(function (s) { s.hidden = (s.dataset.for || s.dataset.door) !== name; });
    if (!name) drawNews();
    if (INSIDE[hash]) $(hash).scrollIntoView(); else if (hash) scrollTo(0, 0);
  }
  // Choosing a topic also leaves a search. The news has no hash, so it needs no reload from this page either.
  document.addEventListener('click', function (e) {
    var a = e.target.closest('.th-menu a,.th-learn a,.door'); if (!a || a.pathname !== '/techhub/') return;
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

import("/js/reading-list.mjs").then(m=>m.mountReadingList()).catch(()=>{});
