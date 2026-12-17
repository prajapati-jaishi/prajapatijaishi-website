// Google AdSense switch. Ads stay off until you paste your publisher ID below.
// 1. Get approved at https://adsense.google.com (the ID looks like ca-pub-XXXXXXXXXXXXXXXX).
// 2. Paste it into CLIENT, and the same number into /ads.txt.
// 3. Optional: create display ad units in AdSense and put their slot numbers in SLOTS.
//    Without slot numbers, AdSense "Auto ads" decides where ads go.
(function () {
  var CLIENT = '';          // e.g. 'ca-pub-1234567890123456'
  var SLOTS = {             // name used in data-ad="..." on pages -> AdSense ad unit slot id
    tool: '',
    article: ''
  };
  if (!CLIENT) return;
  var s = document.createElement('script');
  s.async = true; s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(CLIENT);
  document.head.appendChild(s);
  document.querySelectorAll('.ad-slot[data-ad]').forEach(function (el) {
    var slot = SLOTS[el.getAttribute('data-ad')];
    if (!slot) return;
    var ins = document.createElement('ins');
    ins.className = 'adsbygoogle'; ins.style.display = 'block';
    ins.setAttribute('data-ad-client', CLIENT); ins.setAttribute('data-ad-slot', slot);
    ins.setAttribute('data-ad-format', 'auto'); ins.setAttribute('data-full-width-responsive', 'true');
    el.appendChild(ins);
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  });
})();
