// The side menu shared by every app page outside PrazInvest, which has its own. Each group is one part of the website.
// In Break time (that section of the home page, the scores and every game) it lists only the games, as Playtime.
// Load it without defer directly after the top bar, so the page never jumps. To add an app to the menu, add it below.
// From 1000px it is pinned beside the page unless the visitor unpins it; narrower, a button opens it over the page.
(function () {
  'use strict';
  var GROUPS = [
    ['Share market', [
      ['/apps/prazinvest/', 'PrazInvest'],
      ['/apps/nepse-calculator/', 'NEPSE share calculator'],
      ['/apps/ipo-calculator/', 'IPO calculator'],
      ['/apps/broker-commission/', 'Broker commission'],
      ['/apps/capital-gains/', 'Capital gains tax'],
      ['/apps/sip-calculator/', 'SIP calculator']]],
    ['Everyday tools', [
      ['/techhub/', 'Tech Hub'],
      ['/apps/loan-emi/', 'Loan EMI planner'],
      ['/apps/nepali-date/', 'Nepali date converter'],
      ['/apps/remittance/', 'Remittance helper'],
      ['/apps/nepal-time/', 'Nepal time planner'],
      ['/apps/prazbot/', 'PrazBot'],
      ['/apps/movie-maker/', 'AI Movie Maker'],
      ['/apps/explainer-video/', 'Explainer Video Studio'],
      ['/apps/iso-simulator/', 'ISO simulator']]],
    ['Sports and games', [
      ['/#breaktime', 'Break Time'],
      ['/apps/live-scores/', 'Live cricket and football'],
      ['/apps/gully-cricket/', 'Gully Cricket'],
      ['/apps/gully-cricket-3d/', 'Gully Cricket 3D (beta)', 'off home'],
      ['/apps/marriage/', 'Marriage card game'],
      ['/apps/ludo/', 'Ludo'],
      ['/apps/chess/', 'Chess']]]
  ];
  var here = document.currentScript, host = here.parentElement, home = host.id === 'sheet', // the home page's sections open on a sheet
    PIN = 'apps-pin', wide = matchMedia('(min-width:1000px)'), pinned = true;
  try { pinned = localStorage.getItem(PIN) !== '0'; } catch (e) {}

  var side = document.createElement('nav'), button = document.createElement('button'), path = location.pathname.replace(/index\.html$/, '');
  var play = home || GROUPS[2][1].some(function (p) { return p[0] === path; }); // Break time's own pages
  side.id = 'appsMenu'; side.setAttribute('aria-label', play ? 'Playtime' : 'Apps');
  function link(href, text, box) {
    var a = document.createElement('a'); a.href = href; a.textContent = text;
    if (href === path) { a.setAttribute('aria-current', 'page'); box.classList.add('here'); }
    box.append(a);
  }
  if (play) {
    var title = document.createElement('b'); title.textContent = 'Playtime'; side.append(title);
    GROUPS[2][1].forEach(function (p, i) {
      if (home && (i < 2 || p[2])) return; // Break Time and the scores are on this page; the owner took Cricket 3D off it
      link(p[0], p[1], side);
    });
  } else GROUPS.forEach(function (g) {
    // Every category starts closed, as the owner asked; the one holding this app is highlighted.
    var d = document.createElement('details'), h = document.createElement('summary'); h.textContent = g[0]; d.append(h);
    g[1].forEach(function (p) { link(p[0], p[1], d); });
    side.append(d);
  });
  button.type = 'button'; button.id = 'appsSlide'; button.setAttribute('aria-controls', 'appsMenu');
  button.innerHTML = '<i aria-hidden="true"></i><span>' + (play ? 'Playtime' : 'More apps') + '</span>';
  here.after(button, side);

  function slide(open) {
    host.classList.toggle('apps-open', open);
    button.setAttribute('aria-expanded', String(open)); button.title = !wide.matches ? '' : open ? 'Unpin and hide the side menu' : 'Show and pin the side menu';
  }
  function reset() {
    var shown = !home || location.hash === '#breaktime';
    host.classList.toggle('has-apps', shown); slide(shown && pinned && wide.matches);
  }
  reset(); if (home) addEventListener('hashchange', reset);
  wide.addEventListener('change', reset);
  button.addEventListener('click', function (e) {
    var open = !host.classList.contains('apps-open');
    if (wide.matches) { pinned = open; try { localStorage.setItem(PIN, open ? '1' : '0'); } catch (x) {} }
    slide(open);
    if (e.detail) button.blur(); // after a mouse click or tap, Space belongs to the game again
  });
  document.addEventListener('click', function (e) {
    if (!wide.matches && host.classList.contains('apps-open') && !button.contains(e.target) && (!side.contains(e.target) || e.target.closest('a'))) slide(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !wide.matches && host.classList.contains('apps-open')) { e.stopPropagation(); slide(false); button.focus(); } });
})();
