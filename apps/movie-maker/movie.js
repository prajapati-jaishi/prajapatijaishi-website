// AI Movie Maker: a topic becomes a story, a picture per shot and a movie put together in the browser.
// The story, pictures and voice come from the PrazBot Worker (free Workers AI, shared by all visitors).
// Real video clips are made by the visitor in their own Google Flow account: Google has no way for a website to spend
// a visitor's Flow credits, so this page only hands over the prompt and start picture and takes the finished clip back.
// The movie, pictures and clips are kept in this browser (IndexedDB), because a phone may reload the page while Flow is open.
(function () {
  'use strict';
  var API = 'https://prazbot.prajapatijaishi.workers.dev';
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d');
  var LOOKS = {
    cinema: 'Cinematic film still, natural light, shallow depth of field, realistic detail',
    cartoon: '3D animated family film, soft rounded shapes, warm light, expressive characters',
    anime: 'Hand-drawn anime film, painted backgrounds, clean lines, soft colours',
    paint: 'Watercolour storybook illustration, soft paper texture, gentle colours'
  };
  var movie = null, busy = false, show = null; // show: the playback that is running

  function say(id, text, bad) { $(id).textContent = text; $(id).classList.toggle('bad', !!bad); }
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // ---- Keeping the movie in this browser ----
  function store(mode, act) {
    return new Promise(function (ok, no) {
      var open = indexedDB.open('pj-movie', 1);
      open.onupgradeneeded = function () { open.result.createObjectStore('movie'); };
      open.onerror = function () { no(open.error); };
      open.onsuccess = function () {
        var db = open.result, tx = db.transaction('movie', mode), req = act(tx.objectStore('movie'));
        tx.oncomplete = function () { db.close(); ok(req.result); };
        tx.onerror = tx.onabort = function () { db.close(); no(tx.error); };
      };
    });
  }
  // Safari cannot always store a Blob, so files are kept as bytes and their type.
  async function pack(b) { return b && { type: b.type, bytes: await b.arrayBuffer() }; }
  function unpack(p) { return p ? new Blob([p.bytes], { type: p.type }) : null; }
  async function keep() {
    var m = movie; if (!m) return;
    try {
      var shots = await Promise.all(m.shots.map(async function (s) {
        return { say: s.say, picture: s.picture, move: s.move, image: await pack(s.image), clip: await pack(s.clip) };
      }));
      if (m === movie) await store('readwrite', function (o) { return o.put({ title: m.title, cast: m.cast, style: m.style, shape: m.shape, lang: m.lang, music: m.music, shots: shots }, 'now'); });
    } catch (e) { say('movieStatus', 'This browser could not keep a copy of your movie. Download it before you leave the page.', true); }
  }
  var later; function keepSoon() { clearTimeout(later); later = setTimeout(keep, 600); }

  // ---- Asking the AI ----
  async function ask(path, body, note) {
    for (var go = 0; ; go++) {
      var res;
      try { res = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
      catch (e) { throw new Error('No connection to the AI. Check your internet and try again.'); }
      if (res.ok) return res;
      // The AI allows a set number of requests a minute, and a whole movie can pass it.
      if (res.status === 429 && go < 4) { if (note) note(); await wait(16000); continue; }
      var data = await res.json().catch(function () { return {}; });
      throw new Error(data.error || 'The AI is not available right now. Try again later.');
    }
  }
  // Tried in turn. The larger Llama writes good English but makes mistakes in Nepali.
  var WRITERS = { English: ['llama-3.3-70b', 'gpt-oss-20b', 'mistral-small'], Nepali: ['sea-lion', 'gpt-oss-120b', 'sea-lion'], Hindi: ['sea-lion', 'llama-3.3-70b', 'gpt-oss-120b'] };
  var EXAMPLE = {
    English: 'Every morning, old Hari waited at the pier for a boat that never came back.',
    Nepali: 'हरेक बिहान बूढा हरि कहिल्यै नफर्किएको डुङ्गा पर्खेर घाटमा बसिरहन्थे।',
    Hindi: 'हर सुबह बूढ़ा हरि घाट पर उस नाव का इंतज़ार करता था जो कभी लौटी ही नहीं।'
  };
  function storyPrompt(topic, n, lang) {
    var script = lang === 'English' ? '' : ' written in Devanagari';
    return 'Write a short film as ' + n + ' shots. Topic: ' + topic + '\n\n' +
      'The film needs a clear beginning, a problem or surprise in the middle, and an ending with feeling. Every shot moves the story on.\n' +
      'Answer with these lines only, with no other words and no markdown:\n' +
      'TITLE: the film title in ' + lang + script + ', at most 6 words\n' +
      'CAST: in English, for each main character the age, build, hair, exact clothes and colours, 25 to 45 words\n' +
      'Then for each of the ' + n + ' shots, three lines:\n' +
      'SAY: what the storyteller says, in ' + lang + script + ', one or two natural sentences, 12 to 20 words\n' +
      'PICTURE: in English, who is in the shot, what they do, the place, the light and the camera distance, at most 35 words\n' +
      'MOVE: in English, how the characters and the camera move, at most 15 words\n\n' +
      'Write full, natural sentences, never lists of keywords. An example of the quality wanted, from another film:\n' +
      'CAST: Hari, a thin 70-year-old Nepali fisherman with a short white beard, a long yellow raincoat, a grey wool cap and brown rubber boots.\n' +
      'SAY: ' + EXAMPLE[lang] + '\n' +
      'PICTURE: Wide shot of an old fisherman in a yellow raincoat standing alone on a wooden pier at dawn, looking at an empty blue boat, mist over the lake.\n' +
      'MOVE: He slowly lifts his lantern while the camera glides towards him over the water.';
  }
  // Plain lines survive a cut-off answer better than JSON does.
  function readStory(text, n) {
    var out = { title: '', cast: '', shots: [] }, shot = null;
    String(text).split('\n').forEach(function (line) {
      var m = line.replace(/[*#_`]/g, '').match(/^\W*(?:SHOT\s*\d+\W+)?(TITLE|CAST|SAY|PICTURE|MOVE)\s*:\s*(.+)/i); if (!m) return;
      var key = m[1].toLowerCase(), val = m[2].trim().replace(/^["“](.*)["”]$/, '$1');
      if (key === 'title') { out.title = out.title || val.replace(/\s*\([^)]*\)$/, ''); return; }
      if (key === 'cast') { out.cast = (out.cast + ' ' + val).trim(); return; } // some models give each character a line
      if (key === 'say') { shot = { say: val, picture: '', move: '' }; out.shots.push(shot); } else if (shot) shot[key] = val;
    });
    out.shots = out.shots.filter(function (s) { return s.picture; }).slice(0, n);
    return out.shots.length >= Math.min(3, n) ? out : null;
  }
  function picturePrompt(s) { return LOOKS[movie.style] + '. ' + s.picture + ' Characters, the same in every shot: ' + movie.cast + ' Keep the main subject in the centre. No text, letters or watermark.'; }
  function flowPrompt(s) { return LOOKS[movie.style].replace('film still', 'film') + '. ' + s.picture + ' Characters: ' + movie.cast + ' Movement: ' + (s.move || 'slow, natural movement') + ' Natural sound, no speech, no text on screen.'; }

  async function draw(s) {
    s.error = ''; s.making = true; refresh(s);
    try {
      var res = await ask('/image', { model: 'flux-schnell', prompt: picturePrompt(s) }, function () { s.error = 'Waiting for a free turn'; refresh(s); });
      var blob = await res.blob(); await setImage(s, blob); s.error = '';
    } catch (e) { s.error = e.message; }
    s.making = false; refresh(s); still(); keepSoon();
    return !s.error;
  }
  async function setImage(s, blob) {
    var img = new Image(), url = URL.createObjectURL(blob); img.src = url; await img.decode();
    if (s.imgUrl) URL.revokeObjectURL(s.imgUrl);
    s.image = blob; s.img = img; s.imgUrl = url;
  }
  function setClip(s, blob) {
    return new Promise(function (ok, no) {
      var v = document.createElement('video'), url = URL.createObjectURL(blob);
      v.playsInline = true; v.preload = 'auto';
      v.onloadeddata = function () {
        if (!v.videoWidth || !isFinite(v.duration)) return no(new Error('bad'));
        dropClip(s); s.clip = blob; s.video = v; s.clipUrl = url; ok();
      };
      v.onerror = function () { URL.revokeObjectURL(url); no(new Error('bad')); };
      v.src = url; v.load();
    });
  }
  function dropClip(s) { if (s.clipUrl) URL.revokeObjectURL(s.clipUrl); s.clip = s.video = s.clipUrl = s.wire = null; }

  $('f').addEventListener('submit', async function (e) {
    e.preventDefault(); if (busy) return;
    var topic = $('topic').value.trim(); if (!topic) return;
    if (movie && movie.shots.some(function (s) { return s.clip; }) && !confirm('Start a new movie? The one below and its clips will be replaced.')) return;
    stop(); busy = true; $('make').disabled = true; $('make').textContent = 'Making your movie';
    try {
      say('status', 'Writing the story.');
      var n = +$('count').value, lang = $('lang').value, story = null;
      for (var go = 0; go < 3 && !story; go++) {
        var res = await ask('/chat', { auto: true, models: [WRITERS[lang][go]], messages: [{ role: 'user', content: storyPrompt(topic, n, lang) }] });
        var r = ((await res.json()).results || [])[0] || {};
        if (!r.ok) throw new Error(r.error || 'The AI is busy. Try again later.');
        story = readStory(r.text, n);
      }
      if (!story) throw new Error('The AI did not manage a story for this topic. Try other words.');
      if (movie) movie.shots.forEach(forget);
      movie = Object.assign(story, { title: story.title || topic.slice(0, 60), style: $('style').value, shape: $('shape').value, lang: lang, music: $('music').value });
      open(); $('work').scrollIntoView({ block: 'start' });
      var mine = movie, good = 0;
      for (var i = 0; i < mine.shots.length && movie === mine; i++) {
        say('status', 'Drawing picture ' + (i + 1) + ' of ' + mine.shots.length + '.');
        say('movieStatus', 'Drawing picture ' + (i + 1) + ' of ' + mine.shots.length + '. Keep this page open.');
        if (await draw(mine.shots[i])) good++;
      }
      var left = mine.shots.length - good;
      say('status', left ? '' : 'Your movie is ready below.');
      say('movieStatus', left ? left + (left > 1 ? ' pictures' : ' picture') + ' could not be made. Tap New picture on the shot to try again.' : 'Your movie is ready. Press Play.', left);
      await keep();
    } catch (err) { say('status', err.message, true); }
    busy = false; $('make').disabled = false; $('make').textContent = 'Make my movie';
  });

  // ---- The page ----
  function forget(s) { if (s.imgUrl) URL.revokeObjectURL(s.imgUrl); dropClip(s); }
  function open() {
    var tall = movie.shape === 'tall';
    cv.width = tall ? 720 : 1280; cv.height = tall ? 1280 : 720;
    $('title').textContent = movie.title; $('music').value = movie.music || 'warm';
    $('voiceBox').hidden = movie.lang !== 'English'; if (movie.lang !== 'English') $('voice').checked = false; // the free voice only speaks English
    $('shots').className = tall ? 'tall' : '';
    $('shots').replaceChildren.apply($('shots'), movie.shots.map(card));
    $('work').hidden = false; still();
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function button(text, act) { var b = el('button', 'btn', text); b.type = 'button'; b.onclick = function () { act(b); }; return b; }
  function field(name, s, key, rows) {
    var t = el('textarea'); t.rows = rows; t.value = s[key]; t.setAttribute('aria-label', name);
    t.oninput = function () { s[key] = t.value; if (key === 'say') { s.voice = null; still(); } keepSoon(); };
    return t;
  }
  function card(s, i) {
    var li = el('li', 'shot'), pic = el('div', 'pic'), box = el('div'), acts = el('div', 'acts'), more = el('details'), file = el('input');
    file.type = 'file'; file.accept = 'video/*'; file.hidden = true;
    file.onchange = async function () {
      var f = file.files[0]; file.value = ''; if (!f) return;
      stop();
      try { await setClip(s, f); s.error = ''; say('movieStatus', 'Clip added to shot ' + (i + 1) + '.'); }
      catch (e) { s.error = 'This file could not be opened as a video. Use the MP4 that Flow downloads.'; }
      refresh(s); still(); keepSoon();
    };
    s.savePic = button('Save picture', function () { savePicture(s, i); });
    s.addClip = button('Add my clip', function () { if (s.clip) { stop(); dropClip(s); refresh(s); still(); keepSoon(); } else file.click(); });
    s.redo = button('New picture', function () { if (!s.making) draw(s); });
    acts.append(s.savePic, button('Copy prompt', async function (b) {
      try { await navigator.clipboard.writeText(flowPrompt(s)); b.textContent = 'Copied'; }
      catch (e) { more.open = true; b.textContent = 'Copy it below'; full.select(); }
      setTimeout(function () { b.textContent = 'Copy prompt'; }, 2000);
    }), s.addClip, s.redo);
    var full = el('textarea'); full.readOnly = true; full.rows = 5; full.setAttribute('aria-label', 'Prompt for Google Flow, shot ' + (i + 1));
    more.append(el('summary', '', 'Change the picture or the prompt'), field('What the picture shows, shot ' + (i + 1), s, 'picture', 3), field('How it moves, shot ' + (i + 1), s, 'move', 2), full);
    more.addEventListener('toggle', function () { full.value = flowPrompt(s); });
    more.addEventListener('input', function () { full.value = flowPrompt(s); });
    s.pic = pic; s.note = el('p', 'bad'); s.note.setAttribute('role', 'status');
    box.append(el('h3', '', 'Shot ' + (i + 1)), field('Story, shot ' + (i + 1), s, 'say', 2), acts, s.note, more, file);
    li.append(pic, box); refresh(s);
    return li;
  }
  function refresh(s) {
    if (!s.pic) return;
    var view = null;
    if (s.clip) { view = el('video'); view.src = s.clipUrl; view.muted = view.playsInline = true; view.preload = 'metadata'; }
    else if (s.img) { view = el('img'); view.src = s.imgUrl; view.alt = s.picture; }
    s.pic.replaceChildren(view || el('span', '', s.making ? 'Drawing the picture' : s.error ? 'No picture yet' : 'Waiting for its turn'));
    s.savePic.disabled = !s.img; s.redo.disabled = !!s.making; s.redo.hidden = !!s.clip;
    s.addClip.textContent = s.clip ? 'Remove my clip' : 'Add my clip';
    s.note.textContent = s.error || '';
  }
  function give(blob, name) { var a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
  function savePicture(s, i) { // cut to the movie's shape, so Flow starts from the same frame the movie shows
    var c = el('canvas'); c.width = cv.width; c.height = cv.height; cover(c.getContext('2d'), s.img, s.img.naturalWidth, s.img.naturalHeight, 1, 0, 0);
    c.toBlob(function (b) { give(b, 'shot-' + (i + 1) + '.jpg'); }, 'image/jpeg', .94);
  }

  // ---- Drawing a frame ----
  function cover(g, src, w, h, zoom, dx, dy) { // fills the frame; dx and dy from -1 to 1 use up the spare edge
    var W = g.canvas.width, H = g.canvas.height, k = Math.max(W / w, H / h) * zoom, ww = w * k, hh = h * k;
    g.drawImage(src, (W - ww) / 2 + dx * (ww - W) / 2, (H - hh) / 2 + dy * (hh - H) / 2, ww, hh);
  }
  function lines(text, width) {
    var out = [], line = '';
    text.split(/\s+/).forEach(function (w) { var t = line ? line + ' ' + w : w; if (line && ctx.measureText(t).width > width) { out.push(line); line = w; } else line = t; });
    return line ? out.concat(line) : out;
  }
  function words(list, size, y) {
    ctx.lineWidth = size / 5; ctx.strokeStyle = '#000c'; ctx.lineJoin = 'round'; ctx.fillStyle = '#fff';
    list.forEach(function (l, i) { ctx.strokeText(l, cv.width / 2, y + i * size * 1.4); ctx.fillText(l, cv.width / 2, y + i * size * 1.4); });
  }
  function frame(i, p, title) { // p: how far through the shot, 0 to 1
    var s = movie.shots[i], W = cv.width, H = cv.height, tall = H > W;
    ctx.fillStyle = '#101a38'; ctx.fillRect(0, 0, W, H);
    if (s.video) cover(ctx, s.video, s.video.videoWidth, s.video.videoHeight, 1, 0, 0);
    else if (s.img) { // each still gets a different slow camera move
      var way = i % 4, e = p * p * (3 - 2 * p), side = way === 2 ? 1 - 2 * e : way === 3 ? 2 * e - 1 : 0;
      cover(ctx, s.img, s.img.naturalWidth, s.img.naturalHeight, way === 0 ? 1.02 + .16 * e : way === 1 ? 1.18 - .16 * e : 1.14, side * .8, tall ? 0 : -.1);
    }
    ctx.textAlign = 'center';
    if (title) {
      var big = tall ? 66 : 76; ctx.font = '800 ' + big + 'px Mukta,sans-serif'; var t = lines(movie.title, W * .86);
      ctx.fillStyle = '#0006'; ctx.fillRect(0, 0, W, H); words(t, big, H / 2 - (t.length - 1) * big * .7 + big * .3);
    }
  }
  function caption(i) {
    var s = movie.shots[i], W = cv.width, H = cv.height, tall = H > W;
    if ($('caps').checked && s.say) {
      ctx.textAlign = 'center';
      var size = tall ? 40 : 38; ctx.font = '600 ' + size + 'px Mukta,sans-serif'; var c = lines(s.say, W * .86);
      words(c, size, H - (tall ? 150 : 46) - (c.length - 1) * size * 1.4);
    }
  }
  function still() { if (movie && !show) frame(0, 0, true); }

  // ---- Sound ----
  var audio = null;
  function sound() { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); return audio; }
  var TUNES = { // chords in semitones from the root, seconds per chord, plucked notes per chord
    warm: { root: 220, chords: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]], len: 4, notes: 8 },
    bold: { root: 196, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], len: 2.4, notes: 8 },
    dark: { root: 146.8, chords: [[0, 3, 7], [1, 5, 8], [0, 3, 6], [-2, 1, 5]], len: 5, notes: 5 }
  };
  function music(name, out, at, length) { // a short original tune, made in the browser
    var t = TUNES[name], bus = audio.createGain(); if (!t) return bus;
    bus.gain.setValueAtTime(0, at); bus.gain.linearRampToValueAtTime(.5, at + 1.5); bus.gain.setValueAtTime(.5, at + Math.max(1.6, length - 2)); bus.gain.linearRampToValueAtTime(0, at + length); bus.connect(out);
    function note(semi, when, dur, type, vol, soft) {
      var o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = t.root * Math.pow(2, semi / 12);
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + soft); g.gain.exponentialRampToValueAtTime(.0008, when + dur);
      o.connect(g).connect(bus); o.start(when); o.stop(when + dur + .05);
    }
    for (var c = 0; c * t.len < length; c++) {
      var chord = t.chords[c % 4], when = at + c * t.len;
      chord.forEach(function (n) { note(n, when, t.len * 1.3, 'triangle', .1, t.len / 4); });
      note(chord[0] - 12, when, t.len * 1.2, 'sine', .22, .08);
      for (var k = 0; k < t.notes; k++) note(chord[(k * 2 + c) % 3] + 12 + (k % 4 === 3 ? 12 : 0), when + k * t.len / t.notes, 1.4, 'sine', .07, .01);
    }
    return bus;
  }
  async function voices(run) {
    if (!$('voice').checked) return;
    for (var i = 0; i < movie.shots.length; i++) {
      var s = movie.shots[i]; if (s.voice || !s.say.trim()) continue;
      say('movieStatus', 'Recording the voice, ' + (i + 1) + ' of ' + movie.shots.length + '.');
      var res = await ask('/speak', { text: s.say, voice: 'athena' });
      s.voice = await audio.decodeAudioData(await res.arrayBuffer());
      if (run.over) return;
    }
  }

  // ---- Playing and recording ----
  var OPEN = 2.4, FADE = .6;
  function length(s) {
    var read = Math.max(3.6, s.say.split(/\s+/).length * .42 + 1), v = $('voice').checked && s.voice ? s.voice.duration + .9 : 0;
    return s.video ? Math.max(s.video.duration, v) : Math.max(read, v);
  }
  function stop() { if (show) show.end(); }
  async function run(record) {
    if (!movie) return; if (show) { stop(); return; }
    var me = show = { over: false, end: null }, nodes = [], rec = null, chunks = [], type = '', done, lock = null;
    var finished = new Promise(function (r) { done = r; });
    me.end = function () { me.over = true; done(); };
    var ac = sound(), out = ac.createGain(), tape = null, shots = movie.shots;
    // Started inside the tap, so phones let the clips play with sound later on.
    shots.forEach(function (s) { if (s.video) { s.video.muted = false; var p = s.video.play(); s.video.pause(); if (p) p.catch(function () {}); } });
    $(record ? 'save' : 'play').textContent = 'Stop'; $(record ? 'play' : 'save').disabled = true;
    try {
      await voices(me); if (me.over) return;
      await document.fonts.load('800 40px Mukta', movie.title).catch(function () {});
      var starts = [], total = OPEN; shots.forEach(function (s) { starts.push(total); total += length(s); });
      if (record) {
        type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported(t); });
        if (!type || !cv.captureStream) throw new Error('This browser cannot save video. Try the latest Safari, Chrome or Edge.');
        tape = ac.createMediaStreamDestination(); out.connect(tape);
        rec = new MediaRecorder(new MediaStream(cv.captureStream(30).getVideoTracks().concat(tape.stream.getAudioTracks())), { mimeType: type, videoBitsPerSecond: 6e6 });
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        try { lock = await navigator.wakeLock.request('screen'); } catch (e) {}
      }
      out.connect(ac.destination); frame(0, 0, true); if (rec) rec.start(500);
      var t0 = ac.currentTime + .1, bed = music($('music').value, out, t0, total); nodes.push(bed);
      shots.forEach(function (s, i) {
        if ($('voice').checked && s.voice) { var b = ac.createBufferSource(); b.buffer = s.voice; b.connect(out); b.start(t0 + starts[i] + .3); nodes.push(b); }
        if (s.video && !s.wire) { s.wire = ac.createMediaElementSource(s.video); }
        if (s.video) { s.wire.disconnect(); s.wire.connect(out); s.video.currentTime = 0; }
      });
      say('movieStatus', record ? 'Saving your movie. It takes ' + Math.round(total) + ' seconds, so keep this page open and on screen.' : '');
      var last = null, old = el('canvas'); old.width = cv.width; old.height = cv.height;
      (function tick() {
        if (me.over) return;
        var t = Math.max(0, ac.currentTime - t0), i = -1; if (t >= total) { me.whole = true; me.end(); return; }
        while (i + 1 < shots.length && t >= starts[i + 1]) i++;
        if (i !== last) {
          if (last !== null) { frame(Math.max(0, last), last < 0 ? 0 : 1, last < 0); old.getContext('2d').drawImage(cv, 0, 0); }
          if (last >= 0 && last !== null && shots[last].video) shots[last].video.pause();
          if (i >= 0 && shots[i].video) shots[i].video.play().catch(function () {});
          last = i;
        }
        var begin = i < 0 ? 0 : starts[i], span = i < 0 ? OPEN : length(shots[i]);
        frame(Math.max(0, i), i < 0 ? 0 : Math.min(1, (t - begin) / span), i < 0);
        if (i >= 0 && t - begin < FADE) { ctx.globalAlpha = 1 - (t - begin) / FADE; ctx.drawImage(old, 0, 0); ctx.globalAlpha = 1; }
        if (i >= 0) caption(i);
        var edge = Math.min(1, t / .5, (total - t) / .8); if (edge < 1) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - edge) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
        requestAnimationFrame(tick);
      })();
      await finished;
      if (rec) {
        await new Promise(function (r) { rec.onstop = r; rec.stop(); });
        if (me.whole) { give(new Blob(chunks, { type: type.split(';')[0] }), 'my-movie.' + (/mp4/.test(type) ? 'mp4' : 'webm')); say('movieStatus', 'Your movie is saved. Look in your downloads.'); }
        else say('movieStatus', 'Stopped. The movie was not saved.');
      } else say('movieStatus', '');
    } catch (e) { say('movieStatus', e.message, true); }
    finally {
      me.over = true; if (show === me) show = null;
      nodes.forEach(function (n) { try { n.stop && n.stop(); } catch (e) {} n.disconnect(); }); out.disconnect();
      shots.forEach(function (s) { if (s.video) s.video.pause(); });
      if (lock) lock.release();
      $('play').textContent = 'Play'; $('save').textContent = 'Download movie'; $('play').disabled = $('save').disabled = false;
      still();
    }
  }
  $('play').onclick = function () { run(false); };
  $('save').onclick = function () { run(true); };
  $('caps').onchange = still;
  $('music').onchange = function () { if (movie) { movie.music = $('music').value; keepSoon(); } };
  document.addEventListener('visibilitychange', function () { // a hidden page stops drawing, which would leave a frozen movie
    if (document.hidden && show) { var saving = $('save').textContent === 'Stop'; stop(); if (saving) setTimeout(function () { say('movieStatus', 'Saving stopped because the page was hidden. Tap Download movie again and stay on this page.', true); }, 300); }
  });
  $('clear').onclick = function () {
    if (!confirm('Delete this movie, its pictures and clips from this browser?')) return;
    stop(); clearTimeout(later); if (movie) movie.shots.forEach(forget); movie = null; $('work').hidden = true; say('status', '');
    store('readwrite', function (o) { return o.delete('now'); }).catch(function () {}); $('topic').focus();
  };

  // Bring back the movie from the last visit.
  (async function () {
    try {
      var m = await store('readonly', function (o) { return o.get('now'); }); if (!m || movie || busy) return;
      for (var s of m.shots) {
        var image = unpack(s.image), clip = unpack(s.clip); s.image = s.clip = null;
        if (image) await setImage(s, image).catch(function () {});
        if (clip) await setClip(s, clip).catch(function () {});
      }
      if (movie || busy) return;
      movie = m; open(); say('status', 'Your last movie is below.');
    } catch (e) {}
  })();
  window.pjMovie = { readStory: readStory, now: function () { return movie; } }; // for tests
})();
