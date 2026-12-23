// Light and dark setting shared by every PrazInvest page. Loaded at the top of <body> so the page never flashes.
(function () {
  var KEY = 'prazinvest-theme', body = document.body, light = false;
  try { light = localStorage.getItem(KEY) === 'light'; } catch (e) {}
  function apply() { body.classList.toggle('light', light); var b = document.getElementById('theme'); if (b) b.textContent = light ? '☾ Dark' : '☀ Light'; }
  body.classList.toggle('light', light);
  document.addEventListener('DOMContentLoaded', apply);
  document.addEventListener('click', function (e) {
    var menu = document.querySelector('.menu[open]'); // The phone menu closes after a choice or a tap outside it.
    if (menu && e.target.closest && !e.target.closest('.menu summary') && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
    if (!e.target.closest || !e.target.closest('#theme')) return;
    light = !light; apply(); try { localStorage.setItem(KEY, light ? 'light' : 'dark'); } catch (x) {}
    dispatchEvent(new Event('prazinvest-theme'));
  });
})();
