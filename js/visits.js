// Counts this page view for the owner's traffic page. No cookie, no ID: this browser only remembers when it was last here
// and says how long ago that was, so the server can add up daily totals. See backend/central/visits.mjs.
(function () {
  if (location.hostname !== 'prajapatijaishi.com.np' || window.top !== window || navigator.webdriver) return;
  var KEY = 'pj-last-visit', script = document.currentScript;
  function send(page, from) {
    var data = { page: page };
    if (from) data.from = from;
    try {
      if (localStorage.getItem('pj-visits-off') === '1') return; // the owner's own devices, set on the traffic page
      var last = Number(localStorage.getItem(KEY)), now = Date.now();
      localStorage.setItem(KEY, String(now));
      data.ago = last > 0 ? Math.max(0, Math.round((now - last) / 1000)) : null;
    } catch (e) {} // storage is blocked: count the view, but not a person
    fetch('https://api.prajapatijaishi.com.np/v1/visit', { method: 'POST', body: JSON.stringify(data), credentials: 'omit', keepalive: true }).catch(function () {});
  }
  // The home page opens its sections by #name; each counts as a page of its own.
  function section() {
    var id = location.hash.slice(1);
    return location.pathname === '/' && /^[a-z-]{2,30}$/.test(id) && id !== 'home' && document.getElementById(id) ? '#' + id : '';
  }
  var from = '';
  try { from = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
  send(script && script.dataset.page || location.pathname.replace(/index\.html$/, '').toLowerCase() + section(), from);
  window.addEventListener('hashchange', function () { if (section()) send('/' + section()); });
})();
