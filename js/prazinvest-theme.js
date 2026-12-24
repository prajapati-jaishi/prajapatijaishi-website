// Light and dark setting, and the sliding side menu, shared by every PrazInvest page. Loaded at the top of <body> so the page never flashes.
(function () {
  var KEY = 'prazinvest-theme', body = document.body, light = false;
  try { light = localStorage.getItem(KEY) === 'light'; } catch (e) {}
  function apply() { body.classList.toggle('light', light); var b = document.getElementById('theme'); if (b) b.textContent = light ? '☾ Dark' : '☀ Light'; }
  body.classList.toggle('light', light);
  document.addEventListener('DOMContentLoaded', apply);
  function slide(open, focus) { // The side menu on computers.
    var b = document.querySelector('.slide'); if (!b) return;
    body.classList.toggle('side-open', open); b.setAttribute('aria-expanded', String(open)); if (focus) b.focus();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('side-open')) slide(false, true); });
  document.addEventListener('click', function (e) {
    var open = body.classList.contains('side-open'), t = e.target;
    if (t.closest && t.closest('.slide')) slide(!open);
    else if (open && t.closest && (!t.closest('.side') || t.closest('a'))) slide(false); // Closes after a choice or a click outside it.
    var menu = document.querySelector('.menu[open]'); // The phone menu closes after a choice or a tap outside it.
    if (menu && e.target.closest && !e.target.closest('.menu summary') && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
    if (!e.target.closest || !e.target.closest('#theme')) return;
    light = !light; apply(); try { localStorage.setItem(KEY, light ? 'light' : 'dark'); } catch (x) {}
    dispatchEvent(new Event('prazinvest-theme'));
  });
})();
