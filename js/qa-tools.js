// Interview prep pages: reading mode, page colours (dark, light, sepia), text size,
// a reading-progress bar, a search box over the questions and a button to open or close every answer.
(function () {
  'use strict';
  var root = document.documentElement, tools = document.querySelector('.read-tools');
  function save(store, key, value) { try { if (value) store.setItem(key, value); else store.removeItem(key); } catch (e) {} }
  function set(name, value) { if (value) root.dataset[name] = value; else delete root.dataset[name]; }
  var all = [].slice.call(document.querySelectorAll('article.post > details.qa'));

  if (tools) {
    var focusBtn = tools.querySelector('[data-read=focus]'), toc = document.querySelector('article.post .toc'), tocHome = toc && toc.nextSibling;
    var themes = [].slice.call(tools.querySelectorAll('[data-theme]')), sizes = tools.querySelectorAll('[data-size]');
    function showTheme() { var on = root.dataset.reading || 'dark'; themes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.theme === on)); }); }
    themes.forEach(function (b) {
      b.addEventListener('click', function () { var v = b.dataset.theme === 'dark' ? '' : b.dataset.theme; set('reading', v); save(localStorage, 'pj-reading', v); showTheme(); });
    });
    [].forEach.call(sizes, function (b) {
      b.addEventListener('click', function () {
        var n = Math.max(-2, Math.min(2, (parseInt(root.dataset.readingSize, 10) || 0) + parseInt(b.dataset.size, 10)));
        set('readingSize', n ? String(n) : ''); save(localStorage, 'pj-reading-size', n ? String(n) : ''); sizeState(n); progress();
      });
    });
    function sizeState(n) { sizes[0].disabled = n <= -2; sizes[1].disabled = n >= 2; }
    function focus(on) {
      set('focus', on ? 'on' : ''); save(sessionStorage, 'pj-focus', on ? 'on' : '');
      focusBtn.setAttribute('aria-pressed', String(on));
      focusBtn.textContent = on ? '✕ Exit reading mode' : '📖 Reading mode';
      if (toc) {
        if (on) tools.append(toc);
        else if (tocHome && tocHome.parentNode) tocHome.parentNode.insertBefore(toc, tocHome);
        toc.classList.remove('open');
        var fold = toc.querySelector('button'); if (fold) fold.setAttribute('aria-expanded', 'false');
      }
      if (on) all.forEach(function (d) { d.open = true; });
      progress();
    }
    focusBtn.addEventListener('click', function () { focus(root.dataset.focus !== 'on'); if (root.dataset.focus === 'on') scrollTo({ top: 0 }); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.dataset.focus === 'on') focus(false); });
    // Picking a question in the contents list closes the list so the answer is in view.
    if (toc) toc.addEventListener('click', function (e) { if (e.target.closest('a') && root.dataset.focus === 'on') { toc.classList.remove('open'); } });
    showTheme(); sizeState(parseInt(root.dataset.readingSize, 10) || 0);
    if (root.dataset.focus === 'on') focus(true);
  }

  var bar = document.querySelector('.read-progress span'), waiting = false;
  function progress() {
    waiting = false;
    var max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.width = (max > 0 ? Math.min(100, scrollY / max * 100) : 0) + '%';
  }
  addEventListener('scroll', function () { if (!waiting) { waiting = true; requestAnimationFrame(progress); } }, { passive: true });
  addEventListener('resize', progress); progress();

  if (all.length < 6) return;
  var qt = document.createElement('div'); qt.className = 'qa-tools';
  var box = document.createElement('input'); box.type = 'search'; box.placeholder = 'Search these ' + all.length + ' questions'; box.setAttribute('aria-label', 'Search questions');
  var btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Open all answers';
  var out = document.createElement('output'); out.setAttribute('aria-live', 'polite');
  qt.append(box, btn, out);
  all[0].before(qt);
  btn.addEventListener('click', function () {
    var open = btn.textContent.indexOf('Open') === 0;
    all.forEach(function (d) { if (!d.hidden) d.open = open; });
    btn.textContent = open ? 'Close all answers' : 'Open all answers';
    progress();
  });
  box.addEventListener('input', function () {
    var words = box.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
    all.forEach(function (d) {
      var text = d.textContent.toLowerCase(), hit = words.every(function (w) { return text.indexOf(w) >= 0; });
      d.hidden = !hit; if (hit) shown++;
    });
    out.textContent = words.length ? shown + ' of ' + all.length + ' match' : '';
    progress();
  });
  all.forEach(function (d) { d.addEventListener('toggle', progress); });
})();
