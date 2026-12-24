// Light and dark setting, and the sliding side menu, shared by every PrazInvest page. Loaded at the top of <body> so the page never flashes.
(function () {
  var KEY = 'prazinvest-theme', body = document.body, light = false;
  try { light = localStorage.getItem(KEY) === 'light'; } catch (e) {}
  function apply() { body.classList.toggle('light', light); var b = document.getElementById('theme'); if (b) b.textContent = light ? '☾ Dark' : '☀ Light'; }
  body.classList.toggle('light', light);
  document.addEventListener('DOMContentLoaded', apply);
  // The side menu on computers. Pinned, it stays open on every PrazInvest page; there is only room for that from 1000px.
  var PIN = 'prazinvest-pin', wide = matchMedia('(min-width:1000px)'), pinned = false;
  try { pinned = localStorage.getItem(PIN) === '1'; } catch (e) {}
  function held() { return pinned && wide.matches; }
  function slide(open, focus) {
    body.classList.toggle('side-open', open);
    var b = document.querySelector('.slide'), p = document.querySelector('.pin');
    if (b) { b.setAttribute('aria-expanded', String(open)); if (focus) b.focus(); }
    if (p) { p.setAttribute('aria-pressed', String(pinned)); p.textContent = pinned ? 'Pinned' : 'Pin menu'; }
  }
  function pin(on) { pinned = on; try { on ? localStorage.setItem(PIN, '1') : localStorage.removeItem(PIN); } catch (e) {} }
  if (held()) slide(true);
  document.addEventListener('DOMContentLoaded', function () { slide(held()); });
  wide.addEventListener('change', function () { slide(held()); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('side-open') && !held()) slide(false, true); });
  document.addEventListener('click', function (e) {
    var open = body.classList.contains('side-open'), t = e.target;
    if (t.closest && t.closest('.slide')) { if (open && held()) pin(false); slide(!open); } // Hiding a pinned menu unpins it.
    else if (t.closest && t.closest('.pin')) { pin(!pinned); slide(true); }
    else if (open && !held() && t.closest && (!t.closest('.side') || t.closest('a'))) slide(false); // Closes after a choice or a click outside it.
    var menu = document.querySelector('.menu[open]'); // The phone menu closes after a choice or a tap outside it.
    if (menu && e.target.closest && !e.target.closest('.menu summary') && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
    if (!e.target.closest || !e.target.closest('#theme')) return;
    light = !light; apply(); try { localStorage.setItem(KEY, light ? 'light' : 'dark'); } catch (x) {}
    dispatchEvent(new Event('prazinvest-theme'));
  });
})();
