// Shared top bar: marks the current page, and closes the menu after a choice, a tap outside it, or Escape.
(function () {
  var menu = document.querySelector('.sitebar details'); if (!menu) return;
  var path = location.pathname.replace(/index\.html$/, '');
  menu.querySelectorAll('a').forEach(function (a) { if (!a.hash && a.pathname === path) a.setAttribute('aria-current', 'page'); });
  document.addEventListener('click', function (e) {
    if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
})();
