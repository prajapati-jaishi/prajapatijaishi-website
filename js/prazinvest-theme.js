// Light and dark setting, and the sliding side menu, shared by every PrazInvest page. Loaded at the top of <body> so the page never flashes.
(function () {
  var KEY = 'prazinvest-theme', body = document.body, light = false;
  try { light = localStorage.getItem(KEY) === 'light'; } catch (e) {}
  function apply() { body.classList.toggle('light', light); var b = document.getElementById('theme'); if (b) b.textContent = light ? '☾ Dark' : '☀ Light'; }
  body.classList.toggle('light', light);
  document.addEventListener('DOMContentLoaded', apply);
  // The side menu on computers. From 1000px it is pinned beside the page unless the visitor unpins it; that choice is
  // remembered on every PrazInvest page. Narrower windows have no room, so there it slides over the page and closes again.
  var PIN = 'prazinvest-pin', wide = matchMedia('(min-width:1000px)'), pinned = true;
  try { pinned = localStorage.getItem(PIN) !== '0'; } catch (e) {}
  function slide(open, focus) {
    body.classList.toggle('side-open', open);
    var b = document.querySelector('.slide'); if (!b) return;
    b.setAttribute('aria-expanded', String(open)); b.title = !wide.matches ? '' : open ? 'Unpin and hide the side menu' : 'Show and pin the side menu';
    if (focus) b.focus();
  }
  function reset() { slide(pinned && wide.matches); }
  reset();
  document.addEventListener('DOMContentLoaded', reset);
  wide.addEventListener('change', reset);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('side-open') && !wide.matches) slide(false, true); });
  document.addEventListener('click', function (e) {
    var open = body.classList.contains('side-open'), t = e.target;
    if (t.closest && t.closest('.slide')) {
      if (wide.matches) { pinned = !open; try { localStorage.setItem(PIN, pinned ? '1' : '0'); } catch (x) {} }
      slide(!open);
    } else if (open && !wide.matches && t.closest && (!t.closest('.side') || t.closest('a'))) slide(false); // Closes after a choice or a click outside it.
    var menu = document.querySelector('.menu[open]'); // The phone menu closes after a choice or a tap outside it.
    if (menu && e.target.closest && !e.target.closest('.menu summary') && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
    if (!e.target.closest || !e.target.closest('#theme')) return;
    light = !light; apply(); try { localStorage.setItem(KEY, light ? 'light' : 'dark'); } catch (x) {}
    dispatchEvent(new Event('prazinvest-theme'));
  });
})();
