// Interview topic pages: a search box over the questions and a button to open or close every answer.
(function () {
  'use strict';
  var all = [].slice.call(document.querySelectorAll('article.post > details.qa'));
  if (all.length < 6) return;
  var bar = document.createElement('div'); bar.className = 'qa-tools';
  var box = document.createElement('input'); box.type = 'search'; box.placeholder = 'Search these ' + all.length + ' questions'; box.setAttribute('aria-label', 'Search questions');
  var btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Open all answers';
  var out = document.createElement('output'); out.setAttribute('aria-live', 'polite');
  bar.append(box, btn, out);
  all[0].before(bar);
  btn.addEventListener('click', function () {
    var open = btn.textContent.indexOf('Open') === 0;
    all.forEach(function (d) { if (!d.hidden) d.open = open; });
    btn.textContent = open ? 'Close all answers' : 'Open all answers';
  });
  box.addEventListener('input', function () {
    var words = box.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
    all.forEach(function (d) {
      var text = d.textContent.toLowerCase(), hit = words.every(function (w) { return text.indexOf(w) >= 0; });
      d.hidden = !hit; if (hit) shown++;
    });
    out.textContent = words.length ? shown + ' of ' + all.length + ' match' : '';
  });
})();
