// Guide pages: marks the section being read in the contents list, opens a linked question, and remembers finished guides.
(function () {
  'use strict';
  function openLinked() { var d = location.hash && document.getElementById(location.hash.slice(1)); if (d && d.matches('details')) { d.open = true; d.scrollIntoView(); } }
  openLinked(); addEventListener('hashchange', openLinked);

  // The contents list opens and closes where it is not beside the text.
  var toc = document.querySelector('.toc'), name = toc && toc.querySelector('b');
  if (name) {
    var fold = document.createElement('button'); fold.type = 'button'; fold.textContent = name.textContent; fold.setAttribute('aria-expanded', 'false');
    fold.addEventListener('click', function () { fold.setAttribute('aria-expanded', String(toc.classList.toggle('open'))); });
    name.replaceWith(fold);
  }

  var links = [].slice.call(document.querySelectorAll('.toc a')), heads = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });
  var end = document.querySelector('article.post .next'), waiting = false, saved = false, current;
  function update() {
    waiting = false;
    var on = -1;
    heads.forEach(function (h, i) { if (h && h.getBoundingClientRect().top < 140) on = i; });
    if (on !== current) { current = on; links.forEach(function (a, i) { if (i === on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
    if (!saved && end && scrollY > 0 && end.getBoundingClientRect().top < innerHeight) {
      saved = true;
      try {
        var key = 'pj-guides-read', list = JSON.parse(localStorage.getItem(key) || '[]'), path = location.pathname.replace(/index\.html$/, '');
        if (list.indexOf(path) < 0) { list.push(path); localStorage.setItem(key, JSON.stringify(list)); }
      } catch (e) {}
    }
  }
  addEventListener('scroll', function () { if (!waiting) { waiting = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();

import("/js/reading-list.mjs").then(m=>m.mountArticle()).catch(()=>{});
