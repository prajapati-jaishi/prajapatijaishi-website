// TechTalk article pages: a like that is kept on this device, the phone's own share sheet, and copying the link.
// Nothing is sent anywhere; the Facebook and WhatsApp buttons are plain links that work without this file.
(function () {
  'use strict';
  var box = document.querySelector('.tt-actions');
  if (!box) return;
  var slug = box.dataset.slug, title = box.dataset.title, said = box.querySelector('.tt-said'), KEY = 'pj-techtalk-liked';
  var like = box.querySelector('.tt-like'), share = box.querySelector('.tt-share'), copy = box.querySelector('.tt-copy');
  var url = copy.dataset.url;
  function liked() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function draw() {
    var on = liked().indexOf(slug) >= 0;
    like.setAttribute('aria-pressed', String(on));
    like.firstChild.textContent = on ? '♥' : '♡';
    like.lastChild.textContent = on ? 'Liked' : 'Like';
  }
  try { localStorage.getItem(KEY); like.hidden = false; draw(); } catch (e) {} // no storage, no like button
  like.addEventListener('click', function () {
    var list = liked(), i = list.indexOf(slug);
    if (i >= 0) list.splice(i, 1); else list.unshift(slug);
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 500))); } catch (e) {}
    draw();
  });
  addEventListener('storage', function (e) { if (e.key === KEY) draw(); });

  if (navigator.share) {
    share.hidden = false;
    share.addEventListener('click', function () { navigator.share({ title: title, url: url }).catch(function () {}); });
  }
  if (navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener('click', function () {
      navigator.clipboard.writeText(url).then(function () { said.textContent = 'Link copied.'; }, function () { said.textContent = 'Could not copy the link.'; });
      setTimeout(function () { said.textContent = ''; }, 2500);
    });
  }
})();
