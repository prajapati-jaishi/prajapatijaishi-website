// The "Ask PrazBot" button in the corner of every page except PrazBot itself, and the small chat it opens.
// Load this file with defer on every new page. For a new app, also add its name and two sample questions below.
// What PrazBot knows about the website is in js/site-guide.js, which loads when the chat first opens.
// It sends only what the visitor types, the page's name and public facts from that guide. It never reads the numbers or holdings on the page.
// Games hide it during play: body.in-game (chess, Ludo), or the cricket games' visible #play area and big screen.
(function () {
  'use strict';
  var API = 'https://prazbot.prajapatijaishi.workers.dev', KEY = 'ask-prazbot', KEEP = 24;
  var APPS = {
    'prazinvest': ['PrazInvest portfolio', 'What does P/E ratio mean?', 'How do I spread risk across shares?'],
    'global-portfolio': ['Global Portfolio', 'How does the exchange rate affect my returns?', 'What is an ETF?'],
    'global-markets': ['Global Markets', 'What does a stock index measure?', 'Why do share prices move together?'],
    'ipo-checker': ['IPO Center', 'How does IPO allotment work in Nepal?', 'What is a BOID?'],
    'nepse-calculator': ['NEPSE share calculator', 'Which fees apply when I sell shares?', 'What does break-even price mean?'],
    'ipo-calculator': ['Nepal IPO calculator', 'How does IPO allotment work in Nepal?', 'What is a premium on an IPO?'],
    'broker-commission': ['NEPSE broker commission calculator', 'Why do brokers charge by tiers?', 'What is a DP charge?'],
    'capital-gains': ['Capital gains tax calculator', 'What counts as a capital gain?', 'What does holding period mean?'],
    'sip-calculator': ['SIP calculator', 'How does compounding work?', 'SIP or lump sum: what is the difference?'],
    'loan-emi': ['Loan EMI planner', 'Is 9.5% a good home loan rate in Nepal?', 'Should I prepay my loan or invest?'],
    'nepali-date': ['Nepali date converter', 'Why is Bikram Sambat ahead of AD?', 'Name the Nepali months in order'],
    'remittance': ['Remittance helper', 'What is an exchange rate margin?', 'How do I compare transfer services?'],
    'nepal-time': ['Nepal time planner', 'Why is Nepal 5:45 ahead of UTC?', 'What is daylight saving time?'],
    'movie-maker': ['AI Movie Maker', 'Give me 5 short movie ideas', 'What makes a good short film story?'],
    'explainer-video': ['Explainer Video Studio', 'Give me 5 video ideas about Nepal', 'How do I write a strong opening line?'],
    'iso-simulator': ['ISO simulator', 'What is an ISO 8583 bitmap?', 'What does response code 91 mean?'],
    'live-scores': ['Live cricket and football scores', 'What is net run rate?', 'Explain the offside rule simply'],
    'gully-cricket': ['Gully Cricket game', 'Explain LBW simply', 'What is a yorker?'],
    'gully-cricket-3d': ['Gully Cricket 3D game', 'Explain LBW simply', 'What is a yorker?'],
    'marriage': ['Marriage card game', 'How do I play Marriage?', 'What are Tiplu, Poplu and Jhiplu?'],
    'ludo': ['Ludo game', 'What are good Ludo tactics?', 'Where does Ludo come from?'],
    'chess': ['Chess game', 'Teach me a simple opening', 'What is a fork in chess?']
  };
  var path = location.pathname.replace(/index\.html$/, ''), title = document.title.split(' | ')[0];
  var app = APPS[(path.match(/^\/apps\/([^/]+)\//) || [])[1]], page = app ||
    (path === '/' ? ['home', 'What can I do on this website?', 'Take me to a cricket game'] :
    /^\/(oracle|techhub)\/$/.test(path) ? [title, 'What should a new DBA learn first?', 'Explain a database to a beginner'] :
    /^\/(oracle|techhub)\//.test(path) ? [title, 'Explain this topic in simple words', 'Quiz me on this topic'] :
    [title, 'What can I do on this website?', 'How do I play Ludo?']);

  var BOT = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7V4M10 4h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="4" y="7" width="16" height="12" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9.5" cy="13" r="1.6" fill="currentColor"/><circle cx="14.5" cy="13" r="1.6" fill="currentColor"/></svg>';
  var CSS = ':host{font:16px/1.5 system-ui,sans-serif;color:#edf1ff;color-scheme:dark;text-align:left}*{box-sizing:border-box}[hidden]{display:none!important}' +
    'button,a,textarea{font:inherit;color:inherit}button{cursor:pointer}:focus-visible{outline:2px solid #a5b4fc;outline-offset:2px}' +
    '.open{position:fixed;z-index:26;right:max(12px,env(safe-area-inset-right));bottom:calc(var(--lift,0px) + max(12px,env(safe-area-inset-bottom)));display:flex;align-items:center;gap:8px;min-height:48px;padding:0 16px 0 13px;border:1px solid #ffffff40;border-radius:999px;background:#c41236;color:#fff;font-weight:600;box-shadow:0 4px 16px #0006}.open:hover{background:#a90f2e}' +
    // The button floats gently while the visitor is at the top of a page, and rests while they read on, point at it or prefer less motion.
    '@media(prefers-reduced-motion:no-preference){.open{animation:float 3s ease-in-out infinite}.open:is(.small,:hover,:focus-visible){animation-play-state:paused}@keyframes float{50%{translate:0 -7px;box-shadow:0 12px 22px #0005}}}' +
    '.panel{position:fixed;z-index:40;right:16px;bottom:16px;width:380px;height:min(600px,calc(100dvh - 100px));display:flex;flex-direction:column;overflow:hidden;background:#15223e;border:1px solid #2c3d5e;border-radius:16px;box-shadow:0 12px 40px #0009}' +
    '.head{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 14px;border-bottom:1px solid #2c3d5e;background:#0b142b}.head h2{margin:0 auto 0 0;font-size:17px;line-height:1.3}' +
    '.head :is(button,a){display:grid;place-items:center;min-width:44px;min-height:44px;padding:0 8px;border:0;border-radius:9px;background:none;color:#d6def5;font-size:14px;text-decoration:none}.head :is(button,a):hover{background:#ffffff14}.head .x{font-size:18px}' +
    '.log{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:14px;display:flex;flex-direction:column;gap:12px;position:relative}.log>*{flex:none;max-width:100%;overflow-wrap:anywhere}' +
    '.hello p{margin:0 0 10px}.hello button{display:block;width:100%;min-height:44px;margin-top:8px;padding:8px 12px;border:1px solid #3d5078;border-radius:10px;background:none;text-align:left}.hello button:hover{background:#ffffff12}' +
    '.me{align-self:flex-end;max-width:88%!important;padding:8px 13px;border-radius:14px 14px 4px 14px;background:#4048b8;color:#fff;white-space:pre-wrap}.wait{color:#a5b2cc}.err{color:#ffa3a3}' +
    '.bot>:first-child{margin-top:0}.bot>:last-child{margin-bottom:0}.bot :is(p,ul,ol,pre,table,h3){margin:0 0 10px}.bot h3{font-size:16px}.bot :is(ul,ol){padding-left:22px}.bot a{color:#a5b4fc}.bot a.big{display:inline-block;margin:3px 0;padding:5px 12px;border:1px solid #818cf8;border-radius:999px;text-decoration:none}.bot a.big::after{content:" →"}.bot code{font:14px ui-monospace,monospace}.bot pre{padding:10px;overflow-x:auto;border-radius:8px;background:#0b142b}.bot table{display:block;overflow-x:auto;border-collapse:collapse;font-size:14px}.bot :is(td,th){padding:5px 8px;border:1px solid #3d5078;text-align:left;overflow-wrap:normal}' +
    'form{display:flex;gap:8px;align-items:flex-end;padding:10px 12px 6px;border-top:1px solid #2c3d5e}textarea{flex:1;min-width:0;height:46px;max-height:120px;padding:10px 12px;resize:none;border:1px solid #5a70a0;border-radius:10px;background:#0b142b}textarea::placeholder{color:#a5b2cc;opacity:1}' +
    'form button{min-height:46px;padding:0 16px;border:0;border-radius:10px;background:#c41236;color:#fff;font-weight:600}form button:disabled{opacity:.5;cursor:default}.note{margin:0;padding:0 12px 10px;color:#a5b2cc;font-size:13px;line-height:1.4}' +
    '@media(max-width:700px){.panel{inset:var(--top,0px) 0 auto;width:auto;height:var(--tall,100dvh);border:0;border-radius:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}}' +
    '@media(max-width:700px){.open.small{width:48px;padding:0;justify-content:center}.open.small span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}' +
    '@media print{:host{display:none}}';
  // These depend on the page around the button, so they live in the page and not with the styles above.
  // The space under the footer keeps its links clear of the button.
  // On the home page it also makes way for the galaxy tour, and on phones sits above the line about it.
  var PAGE = 'body:has(.stage:is(.trip,.guided)):not(:has(.sheet.on))>ask-prazbot{display:none}body:has(>ask-prazbot) footer,body:not(:has(footer)):has(>ask-prazbot){padding-bottom:76px!important}' +
    'body:is(.in-game,.big,.fs,:has(div#play:not([hidden])))>ask-prazbot{display:none}' +
    '@media(max-width:999px){body.side-open>ask-prazbot{display:none}}@media(max-width:700px){body:has(nav.mobile)>ask-prazbot{--lift:56px}body:has(.stage):not(:has(.sheet.on))>ask-prazbot{--lift:48px}}';

  var chat = [];
  try { chat = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) {}
  function save() { chat = chat.slice(-KEEP); try { sessionStorage.setItem(KEY, JSON.stringify(chat)); } catch (e) {} }

  // Answers come from an AI, so everything is escaped first and only the tags made here are added.
  function inline(s) {
    var alone = /^\s*\[[^\]]+\]\([^)\s]+\)\.?\s*$/.test(s);
    return s.split(/(`[^`]+`)/).map(function (part, i) {
      if (i % 2) return '<code>' + part.slice(1, -1) + '</code>';
      // A link to this website is shown only when the guide knows the page: as a button on a line of its own,
      // as a plain link inside a sentence, and as words when it is the page being read.
      part = part.replace(/\[([^\]]+)\]\((https?:\/\/(?:www\.)?prajapatijaishi\.com\.np[^\s)]*|\/[^\s)]*)\)/g, function (_, name, to) { to = window.pjSite && pjSite.path(to); return !to || to === path + location.hash ? name : '<a class="to' + (alone ? ' big' : '') + '" href="' + to + '">' + (alone ? pjSite.name(to) : name) + '</a>'; });
      return part.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener nofollow">$1</a>')
        .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, '$1<i>$2</i>');
    }).join('');
  }
  function html(text) {
    var out = '', open = '', para = [], code = null;
    function end() { if (para.length) out += '<p>' + para.map(inline).join('<br>') + '</p>'; para = []; if (open) out += '</' + open + '>'; open = ''; }
    function into(tag, row) { if (open !== tag) { end(); out += '<' + tag + '>'; open = tag; } out += row; }
    String(text).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }).split('\n').forEach(function (line) {
      var m;
      if (/^\s*```/.test(line)) { if (code) { out += '<pre>' + code.join('\n') + '</pre>'; code = null; } else { end(); code = []; } }
      else if (code) code.push(line);
      else if (!line.trim()) { if (para.length) end(); } // a blank line between list items keeps the list together
      else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) end();
      else if ((m = line.match(/^\s*#{1,6}\s+(.*)/))) { end(); out += '<h3>' + inline(m[1]) + '</h3>'; }
      else if ((m = line.match(/^\s*[-*•]\s+(.*)/))) into(open === 'ol' && /^\s/.test(line) ? 'ol' : 'ul', open === 'ol' && /^\s/.test(line) ? '<div>• ' + inline(m[1]) + '</div>' : '<li>' + inline(m[1]) + '</li>');
      else if ((m = line.match(/^\s*(\d+)[.)]\s+(.*)/))) into('ol', '<li value="' + m[1] + '">' + inline(m[2]) + '</li>');
      else if (/^\s*\|.*\|\s*$/.test(line)) { if (!/^[\s|:-]+$/.test(line)) { var cell = open === 'table' ? 'td' : 'th'; into('table', '<tr>' + line.trim().slice(1, -1).split('|').map(function (c) { return '<' + cell + '>' + inline(c.trim()) + '</' + cell + '>'; }).join('') + '</tr>'); } }
      else { if (open) end(); para.push(line.trim()); }
    });
    end();
    return code ? out + '<pre>' + code.join('\n') + '</pre>' : out;
  }

  var style = document.createElement('style'); style.textContent = PAGE; document.head.append(style);
  var host = document.createElement('ask-prazbot'), root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + CSS + '</style><button type="button" class="open" aria-expanded="false">' + BOT + '<span>Ask PrazBot</span></button>' +
    '<section class="panel" role="dialog" aria-label="Ask PrazBot" hidden><div class="head">' + BOT + '<h2>PrazBot</h2><button type="button" class="new">New chat</button><a href="/apps/prazbot/" target="_blank" rel="noopener">Full page ↗</a><button type="button" class="x" aria-label="Close PrazBot">✕</button></div>' +
    '<div class="log" role="log" tabindex="0" aria-label="Chat"></div><form><textarea rows="1" maxlength="3000" aria-label="Your question" placeholder="Ask a question…" enterkeyhint="send"></textarea><button type="submit">Send</button></form>' +
    '<p class="note">PrazBot knows this website but can’t see your numbers. It can be wrong.</p></section>';
  document.body.append(host);
  function $(s) { return root.querySelector(s); }
  var button = $('.open'), panel = $('.panel'), log = $('.log'), form = $('form'), box = $('textarea'), send = $('form button'), request = null, loading = null, going = 0;

  function add(kind, text) {
    var el = document.createElement('div'); el.className = kind;
    if (kind === 'bot') el.innerHTML = html(text); else el.textContent = text;
    log.append(el); return el;
  }
  function draw() {
    log.replaceChildren();
    if (!chat.length) {
      var hello = add('hello', ''), p = document.createElement('p'); p.textContent = 'Ask me anything while you ' + (app ? 'use the ' + app[0] : 'browse') + '.'; hello.append(p);
      page.slice(1).forEach(function (q) { var b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = function () { ask(q); }; hello.append(b); });
    }
    chat.forEach(function (m) { add(m.role === 'user' ? 'me' : 'bot', m.content); });
    log.scrollTop = log.scrollHeight;
  }

  async function ask(text) {
    text = text.trim();
    if (!text || request) return;
    clearTimeout(going);
    var mine = request = new AbortController(), timer = setTimeout(function () { mine.abort(); }, 60000), hello = $('.hello');
    if (hello) hello.remove();
    log.querySelectorAll('.err').forEach(function (e) { e.remove(); });
    var asked = add('me', text), wait = add('wait', 'Thinking…'); log.scrollTop = log.scrollHeight;
    box.value = ''; grow(); send.disabled = true;
    try {
      await guide();
      if (mine !== request) return;
      // The server drops system messages, so what PrazBot should know goes first as a message of its own.
      var last = chat.filter(function (m) { return m.role === 'user'; }).pop(), here = path + (path === '/' && location.hash !== '#home' ? location.hash : '');
      var about = window.pjSite ? pjSite.context(text, last && last.content, here) + (pjSite.name(here) ? '' : '\nI am on the page "' + page[0] + '".')
        : 'You are PrazBot on the website prajapatijaishi.com.np. I am on the page "' + page[0] + '". Do not guess facts about the website or its owner. Answer briefly, in my language.';
      var res = await fetch(API + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: mine.signal,
        body: JSON.stringify({ models: ['llama-3.3-70b'], auto: true, messages: [{ role: 'user', content: about }, { role: 'assistant', content: 'Understood.' }].concat(chat.slice(-8), { role: 'user', content: text }) }) });
      var data = await res.json(), r = (data.results || [])[0];
      if (mine !== request) return; // a new chat was started meanwhile
      if (!r || !r.ok) throw new Error('said:' + (data.error || (r && r.error) || 'PrazBot could not answer. Please try again.'));
      var said = window.pjSite ? pjSite.split(r.text, text) : { go: '', link: '', text: r.text };
      if (said.link && said.text.indexOf('](' + said.link + ')') < 0) said.text += '\n\n[' + pjSite.name(said.link) + '](' + said.link + ')';
      chat.push({ role: 'user', content: text }, { role: 'assistant', content: said.text }); save();
      wait.remove(); add('bot', said.text); if (said.go) leave(said.go); log.scrollTop = asked.offsetTop - 10; // start reading at the question
    } catch (e) {
      if (mine !== request) return;
      wait.remove(); asked.remove(); if (!box.value) { box.value = text; grow(); } // nothing typed is lost
      add('err', /^said:/.test(e.message) ? e.message.slice(5) : e.name === 'AbortError' ? 'PrazBot took too long. Please try again.' : 'Could not reach PrazBot. Check your connection and try again.');
      log.scrollTop = log.scrollHeight;
    } finally { clearTimeout(timer); if (mine === request) { request = null; send.disabled = false; } }
  }

  function guide() {
    return window.pjSite ? Promise.resolve() : loading || (loading = new Promise(function (done) {
      var tag = document.createElement('script'); tag.src = '/js/site-guide.js?v=3'; tag.onload = done;
      tag.onerror = function () { loading = null; done(); }; document.head.append(tag);
    }));
  }
  // The visitor asked to be taken somewhere: show the answer for a moment, then go. Closing the chat first cancels it.
  function leave(to) { clearTimeout(going); going = setTimeout(function () { if (!panel.hidden) { show(false); location.href = to; } }, 1200); }
  function grow() { box.style.height = ''; box.style.height = Math.min(120, box.scrollHeight + 2) + 'px'; }
  // On a phone the chat fills the part of the screen above the keyboard.
  var view = window.visualViewport;
  function fit() { if (view && !panel.hidden) { panel.style.setProperty('--tall', view.height + 'px'); panel.style.setProperty('--top', view.offsetTop + 'px'); } }
  if (view) { view.addEventListener('resize', fit); view.addEventListener('scroll', fit); }
  function show(open) {
    panel.hidden = !open; button.hidden = open; button.setAttribute('aria-expanded', String(open));
    if (open) { fit(); guide().then(function () { if (!request && chat.length) draw(); }); if (!request) draw(); box.focus(); } else button.focus();
  }
  // On a phone the button shrinks to its icon once the page is scrolled, so it covers less.
  function shrink(e) { // the home page's sections scroll inside their own sheet
    var el = e && e.target.id === 'sheet' ? e.target : document.scrollingElement;
    if (!e || el === e.target || e.target === document) button.classList.toggle('small', el.scrollTop > 40);
  }
  addEventListener('scroll', shrink, { passive: true, capture: true }); addEventListener('hashchange', function () { button.classList.remove('small'); }); shrink();
  button.addEventListener('click', function () { show(true); });
  $('.x').addEventListener('click', function () { show(false); });
  $('.new').addEventListener('click', function () { if (request) { request.abort(); request = null; send.disabled = false; } chat = []; save(); draw(); box.focus(); });
  log.addEventListener('click', function (e) { if (e.target.closest('a.to')) show(false); });
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(box.value); });
  box.addEventListener('input', grow);
  panel.addEventListener('keydown', function (e) {
    e.stopPropagation(); // typing here must not reach a game's or page's shortcuts
    if (e.key === 'Escape') show(false);
    else if (e.key === 'Enter' && e.target === box && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });
  ['keyup', 'keypress'].forEach(function (t) { panel.addEventListener(t, function (e) { e.stopPropagation(); }); });
})();
