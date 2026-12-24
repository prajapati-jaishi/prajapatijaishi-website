// The Tech Hub side menu, shared by the hub, the guides and the Oracle Data Guard lessons.
// Load it without defer directly after the top bar, so the page never jumps. To add a page to the menu, add it here.
// From 1000px it is pinned beside the page unless the visitor unpins it; narrower, a button opens it over the page.
(function () {
  'use strict';
  var GROUPS = [
    ['', [['/techhub/', 'All guides'], ['/techhub/#oracle', 'Oracle'], ['/techhub/#databases', 'Databases'], ['/techhub/#systems', 'Linux and cloud'], ['/techhub/#code', 'Code and AI']]],
    ['Oracle Data Guard', [
      ['/oracle/data-guard/', 'Course overview'],
      ['/oracle/data-guard/how-it-works/', '1. How it works'],
      ['/oracle/data-guard/prepare-primary/', '2. Prepare the primary'],
      ['/oracle/data-guard/build-standby/', '3. Build the standby'],
      ['/oracle/data-guard/broker/', '4. Set up the broker'],
      ['/oracle/data-guard/switchover/', '5. Switchover'],
      ['/oracle/data-guard/failover/', '6. Failover'],
      ['/oracle/data-guard/monitor-troubleshoot/', '7. Monitor and troubleshoot']]],
    ['Tools', [['/techhub/#headlines', 'Trending news'], ['/techhub/#copy-scripts', 'Scripts to copy'], ['/techhub/#interview', 'Interview practice']]]
  ];
  var body = document.body, here = document.currentScript, PIN = 'techhub-pin', wide = matchMedia('(min-width:1000px)'), pinned = true;
  try { pinned = localStorage.getItem(PIN) !== '0'; } catch (e) {}

  var side = document.createElement('nav'), button = document.createElement('button');
  side.className = 'th-menu'; side.id = 'thMenu'; side.setAttribute('aria-label', 'Tech Hub');
  GROUPS.forEach(function (g) {
    if (g[0]) { var h = document.createElement('b'); h.textContent = g[0]; side.append(h); }
    g[1].forEach(function (p) {
      var a = document.createElement('a'); a.href = p[0]; a.textContent = p[1];
      if (/^\/oracle\/data-guard\/./.test(p[0])) a.className = 'lesson';
      side.append(a);
    });
  });
  button.type = 'button'; button.className = 'th-slide'; button.setAttribute('aria-controls', 'thMenu');
  button.innerHTML = '<i aria-hidden="true"></i><span>Topics and lessons</span>';
  here.after(button, side);

  function mark() {
    var path = location.pathname.replace(/index\.html$/, ''), links = [].slice.call(side.querySelectorAll('a')), on;
    on = links.find(function (a) { return a.pathname === path && a.hash === location.hash; }) || links.find(function (a) { return a.pathname === path && !a.hash; });
    links.forEach(function (a) { if (a === on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  // The page beside the menu is narrower than the window, so its columns follow the room that is left.
  function room() {
    var left = innerWidth - (wide.matches ? (body.classList.contains('side-open') ? 250 : 50) : 0);
    body.classList.toggle('two-cols', left >= 900); body.classList.toggle('toc-beside', left >= 1080);
  }
  function slide(open) {
    body.classList.toggle('side-open', open);
    button.setAttribute('aria-expanded', String(open)); button.title = !wide.matches ? '' : open ? 'Unpin and hide the side menu' : 'Show and pin the side menu';
    room();
  }
  function reset() { slide(pinned && wide.matches); }
  body.classList.add('has-side'); mark(); reset();
  wide.addEventListener('change', reset); addEventListener('resize', room); addEventListener('hashchange', mark);
  button.addEventListener('click', function () {
    var open = !body.classList.contains('side-open');
    if (wide.matches) { pinned = open; try { localStorage.setItem(PIN, open ? '1' : '0'); } catch (e) {} }
    slide(open);
  });
  document.addEventListener('click', function (e) {
    if (!wide.matches && body.classList.contains('side-open') && !button.contains(e.target) && (!side.contains(e.target) || e.target.closest('a'))) slide(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !wide.matches && body.classList.contains('side-open')) { slide(false); button.focus(); } });
})();
