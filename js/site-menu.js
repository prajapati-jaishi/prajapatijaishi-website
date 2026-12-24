// Shared top bar: marks the current page, and closes the menu after a choice, a tap outside it, or Escape.
// The home page has two bars: one on the opening screen and one on the sections that open over it.
document.querySelectorAll('.sitebar details').forEach(function (menu) {
  var path = location.pathname.replace(/index\.html$/, '');
  menu.querySelectorAll('a').forEach(function (a) { if (!a.hash && a.pathname === path) a.setAttribute('aria-current', 'page'); });
  document.addEventListener('click', function (e) {
    if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
});

// The menu's account item reads "Sign in" (opens the account page) or, when signed in, "Sign out" (signs out here),
// with "My dashboard" above it.
(function () {
  var links = [].slice.call(document.querySelectorAll('.sitebar .sb-list a[href="/account/"], details.menu a[href="/account/"]'));
  if (!links.length) return;
  var client, signedIn = false, busy = false;
  var dashboards = links.map(function (a) {
    var d = a.cloneNode(); d.textContent = 'My dashboard'; a.removeAttribute('aria-current'); return d;
  });
  function label(text) { links.forEach(function (a) { a.textContent = text; }); }
  // Remembers on this device only that someone is signed in, never who, so every page and tab shows it at once.
  // The server still decides: the check below corrects it, and no account data depends on it.
  var KEY = 'pj-signed-in';
  function remembered() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function render(signed) { document.dispatchEvent(new CustomEvent('pj-session', { detail: signed })); } // the message icon follows this too
  document.addEventListener('pj-session', function (e) {
    try { if (e.detail) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (x) {}
    show(e.detail);
  });
  function show(signed) {
    signedIn = signed; label(signed ? 'Sign out' : 'Sign in');
    links.forEach(function (a) { if (signed) a.setAttribute('role', 'button'); else a.removeAttribute('role'); });
    dashboards.forEach(function (d, i) { if (signed) links[i].before(d); else d.remove(); });
  }
  function api() {
    return client || (client = import('/js/auth-client.mjs').then(function (m) { return m.createAuthClient('https://api.prajapatijaishi.com.np'); }));
  }
  async function check() {
    if (busy) return;
    busy = true;
    try { var data = await (await api()).me(); render(Boolean(data.user && data.user.id)); }
    catch (e) { if (e.status === 401) render(false); } // offline: keep what is shown
    finally { busy = false; }
  }
  async function signOut() {
    if (busy) return;
    busy = true; label('Signing out…');
    try { await (await api()).logout(); }
    catch (e) { if (e.status !== 401) { label('Sign-out failed. Try again'); busy = false; return; } }
    busy = false; render(false);
    // These pages show saved account data, so load them again without it.
    if (/^\/(account|apps\/prazinvest)\//.test(location.pathname)) location.reload();
  }
  links.forEach(function (a) {
    a.addEventListener('click', function (e) { if (signedIn) { e.preventDefault(); e.stopPropagation(); signOut(); } }); // the menu stays open to show the result
    a.addEventListener('keydown', function (e) { if (signedIn && e.key === ' ') { e.preventDefault(); signOut(); } });
  });
  if (remembered()) { show(true); check(); }
  window.addEventListener('storage', function (e) { if (e.key === KEY) render(remembered()); }); // signed in or out in another tab
  window.addEventListener('pageshow', function (e) { if (e.persisted && remembered() !== signedIn) render(remembered()); });
  // A visitor who is not known to be signed in is checked only when a menu opens.
  document.querySelectorAll('.sitebar details, details.menu').forEach(function (menu) {
    menu.addEventListener('toggle', function () { if (menu.open) check(); });
  });
})();

// The message icon beside the Menu.
import('/js/messages.mjs').catch(function () {});
