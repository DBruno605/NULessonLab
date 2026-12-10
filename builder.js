/* Lesson Lab teacher builder. */
(function () {
  'use strict';
  var C = window.LessonCore, D = window.LessonDraft, RD = window.LessonReading;
  var $ = function (id) { return document.getElementById(id); };
  var esc = C.esc;
  var statusLoaded = false;
  var L = null, cur = 0, lessonId = null, saveTimer = null, server = { ai: false, lti: false };
  var DL = new URLSearchParams(location.search).get('dl') || '';
  var SECTIONS = ['Introduction', 'Key Concepts', 'Guided Annotation', 'Supported Annotation', 'Independent Annotation', 'Check for Understanding', 'Application', 'Growth Reflection', 'Coaching Conference'];

  /* ---------- storage ---------- */
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function allLessons() { return load('lessonlab:lessons', []); }
  function saveNow() {
    if (!L) return;
    var list = allLessons().filter(function (x) { return x.id !== lessonId; });
    list.unshift({ id: lessonId, title: L.title, updated: Date.now(), lesson: L });
    var ok = put('lessonlab:lessons', list.slice(0, 60));
    $('saved').textContent = ok ? 'Saved ✓' : 'Could not save in this browser. Use Back up.';
  }
  function changed(opts) {
    $('saved').textContent = 'Saving…';
    clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500);
    if (!opts || !opts.noDeck) drawDeck();
    pushPreview();
    drawIssues();
  }

  /* ---------- server features (optional) ---------- */
  fetch('api/status').then(function (r) { return r.ok ? r.json() : {}; }).then(function (s) {
    server = Object.assign(server, s || {});
    statusLoaded = true;
    if (server.ai) $('aiWrap').classList.remove('hidden');
  }).catch(function () { statusLoaded = true; });

  /* ---------- start screen ---------- */
  function showStart() {
    L = null;
    $('start').classList.remove('hidden'); $('editor').classList.add('hidden');
    ['homeBtn', 'previewBtn', 'shareBtn', 'paperBtn'].forEach(function (b) { $(b).classList.add('hidden'); });
    $('saved').textContent = '';
    drawMine();
  }
  var mineSel = {};
  function drawMine() {
    var ul = $('mineList'), list = allLessons();
    Object.keys(mineSel).forEach(function (id) { if (!list.some(function (x) { return x.id === id; })) delete mineSel[id]; });
    ul.innerHTML = list.length ? '' : '<li class="small">No lessons yet.</li>';
    list.forEach(function (x) {
      var li = document.createElement('li');
      var cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'pick-box'; cb.checked = !!mineSel[x.id];
      cb.setAttribute('aria-label', 'Select ' + x.title);
      cb.addEventListener('change', function () { if (cb.checked) mineSel[x.id] = 1; else delete mineSel[x.id]; drawMineBar(); });
      li.appendChild(cb);
      li.insertAdjacentHTML('beforeend', '<span class="t"></span><span class="small"></span>');
      li.querySelector('.t').textContent = x.title;
      li.querySelector('.small').textContent = new Date(x.updated).toLocaleDateString() + ' · ' + x.lesson.items.length + ' cards';
      var o = btn('Open', 'btn small blue', function () { openLesson(x.lesson, x.id); });
      var c = btn('Copy', 'btn small', function () { var k = C.clean(JSON.parse(JSON.stringify(x.lesson))); k.title += ' (copy)'; openLesson(k); });
      var d = btn('Delete', 'btn small', function () {
        if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = 'Really delete?'; d.classList.add('orange'); return; }
        put('lessonlab:lessons', allLessons().filter(function (y) { return y.id !== x.id; })); drawMine();
      });
      if (DL) li.appendChild(btn('Add to Canvas ✓', 'btn small primary', function () { addToCanvas(C.clean(x.lesson)); }));
      li.appendChild(o); li.appendChild(c); li.appendChild(d); ul.appendChild(li);
    });
    drawMineBar();
  }
  function drawMineBar() {
    var bar = $('mineBar'), list = allLessons(), n = Object.keys(mineSel).length;
    bar.innerHTML = '';
    if (!list.length) return;
    var all = btn(n === list.length ? 'Select none' : 'Select all', 'chip', function () {
      if (n === list.length) mineSel = {}; else list.forEach(function (x) { mineSel[x.id] = 1; });
      drawMine();
    });
    bar.appendChild(all);
    if (!n) return;
    var del = btn('🗑 Delete ' + n + ' selected', 'btn small', function () {
      if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Really delete ' + n + ' lesson' + (n === 1 ? '' : 's') + '? Click again'; del.classList.add('orange'); return; }
      put('lessonlab:lessons', allLessons().filter(function (y) { return !mineSel[y.id]; }));
      mineSel = {}; drawMine();
    });
    bar.appendChild(del);
    bar.appendChild(Object.assign(document.createElement('span'), { className: 'small', textContent: 'Lessons already in Canvas keep working.' }));
  }
  function btn(label, cls, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; b.addEventListener('click', fn); return b; }
  function msg(el, kind, text) { el.className = 'feedback show ' + kind; el.textContent = text; }

  $('makeBtn').addEventListener('click', async function () {
    var text = $('src').value.trim();
    if ($('kind').value === 'wordup') { goWordUp(text); return; }
    if (text.length < 40 && !(pendingPics && $('usePics').checked)) { msg($('startMsg'), 'try', 'Paste at least a paragraph of lesson text first (or upload a file).'); return; }
    if (pendingPics && server.canvas && $('usePics').checked && /\[\[slide\]\]/.test(text)) {
      $('makeBtn').disabled = true;
      try { await canvasSignIn(); text = await addPictures(text); pendingPics = null; }
      catch (e) { msg($('startMsg'), 'bad', e.message + ' Making the lesson without pictures.'); }
      $('makeBtn').disabled = false;
    }
    var grade = $('grade').value;
    if ($('kind').value === 'reading') { makeReading(text, grade); return; }
    if ($('useAi').checked && server.ai) {
      msg($('startMsg'), 'try', 'Claude is drafting your lesson. This takes about 20 to 40 seconds…');
      $('makeBtn').disabled = true;
      try {
        var r = await fetch('api/draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 30000), grade: grade }) });
        var data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Claude could not draft it.');
        $('makeBtn').disabled = false;
        openLesson(C.clean(data.lesson)); return;
      } catch (e) {
        $('makeBtn').disabled = false;
        msg($('startMsg'), 'bad', e.message + ' Making a quick draft without Claude instead.');
      }
    }
    var lesson = D.draft(text, { grade: grade, ai: server.ai });
    lesson.grade = grade;
    openLesson(lesson);
    draftNote = lesson.deckNote || lesson.warning || (lesson.fromPlan ? 'Lesson Lab read this as a lesson plan: it used the goals, vocabulary, content, and questions, and left out standards, materials, timing, and teacher directions.' : '');
    drawIssues();
  });
  /* ---------- reading lessons (one text) ---------- */
  function readOpts(grade) {
    return { title: $('rdTitle').value.trim(), label: $('rdLabel').value.trim(), grade: grade, subject: 'ELA', skill: $('rdSkill').value.trim(),
      standard: $('rdStd').value.trim(), count: parseInt($('rdCount').value, 10) || 5, must: $('rdMust').value.trim(), close: $('rdClose').value,
      focus: $('rdFocus').value.trim(), slides: $('rdSlides').value.trim() };
  }
  /* Word Up vocabulary games live in public/wordup/: hand the pasted words (and the Canvas picker session) to its teacher page */
  function goWordUp(text) {
    try { if (text) sessionStorage.setItem('wordup_paste', text); } catch (e) {}
    location.href = 'wordup/teacher.html' + (DL ? '?dl=' + encodeURIComponent(DL) : '');
  }
  function setKind() {
    var r = $('kind').value === 'reading', w = $('kind').value === 'wordup';
    $('readWrap').classList.toggle('hidden', !r);
    $('makeBtn').textContent = w ? 'Make vocabulary games' : r ? 'Make my reading lesson' : 'Make my lesson';
    $('aiWrap').lastChild.textContent = r ? ' Write meanings, think-alouds, and sample answers with Claude (small cost)' : ' Draft with Claude (better questions, small cost)';
  }
  $('kind').addEventListener('change', setKind);
  async function makeReading(text, grade) {
    var o = readOpts(grade), d = null, notes = [];
    if (RD.words(text) < 60) { msg($('startMsg'), 'try', 'Paste or upload the whole text first (at least a few paragraphs).'); return; }
    if ($('useAi').checked && server.ai) {
      msg($('startMsg'), 'try', 'Claude is writing the vocabulary and close reading. This takes about 20 to 40 seconds…');
      $('makeBtn').disabled = true;
      try {
        var r = await fetch('api/reading', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 30000), opts: o }) });
        var data = await r.json();
        if (!r.ok || !data.data) throw new Error(data.error || 'Claude could not write it.');
        d = data.data; notes = RD.check(d, text, o);
      } catch (e) { notes = [e.message + ' Lesson Lab made it on its own instead.']; }
      $('makeBtn').disabled = false;
    }
    if (!d) d = RD.freeDraft(text, o);
    var lesson = RD.toLesson(d, text, o);
    openLesson(lesson);
    put('lessonlab:reading:' + lessonId, { d: d, text: text.slice(0, 30000), o: o });
    draftNote = 'Reading lesson made from your text: ' + d.vocabulary.length + ' vocabulary words' + (d.close_reading && d.close_reading.excerpt ? ', a modeled close reading of ' + (d.close_reading.location || 'one section') : '') + '. ' +
      (d.generic ? 'Check the words and the sections it picked, and add meanings or your own think-alouds if you like. ' : '') + notes.join(' ') + ' A Canvas page version is under Share to Canvas.';
    drawIssues();
  }
  $('blankBtn').addEventListener('click', function () {
    var b = C.blankLesson(); b.grade = $('grade').value;
    var s = C.newItem('slide'); s.section = 'Introduction'; s.title = 'Overview'; b.items.push(s);
    openLesson(b);
  });
  /* ---------- Pictures saved in the teacher's Canvas course ---------- */
  var pendingPics = null, cvSession = '', cvCourse = null;
  try { cvCourse = JSON.parse(localStorage.getItem('lessonlab:course') || 'null'); } catch (e) {}
  function setPics(p) {
    pendingPics = p;
    var w = $('picWrap'); if (!w) return;
    w.classList.toggle('hidden', !server.canvas);
    $('picLabel').textContent = p.kind === 'pdf' ? ' Keep each slide’s look (saves a picture of every slide in your Canvas course)' : ' Bring the pictures too (saves them in your Canvas course)';
    $('usePics').checked = true;
  }
  function pageJpeg(page) {
    var vp1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: Math.min(2.5, 1600 / vp1.width) });
    var cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () { return new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', 0.82); }); });
  }
  function shrink(file) { // big photos -> 1600px JPEG
    return new Promise(function (ok) {
      if (file.size < 900000 && /png|jpe?g|gif|webp/.test(file.type)) { ok(file); return; }
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
        cv.toBlob(ok, 'image/jpeg', 0.85);
      };
      img.onerror = function () { ok(file); };
      img.src = u;
    });
  }
  function b64(blob) { return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.readAsDataURL(blob); }); }
  // Must be called straight from a click so the sign-in window is allowed to open.
  function canvasSignIn() {
    if (cvSession) return Promise.resolve(true);
    var pop = window.open('api/canvas/start', 'cv-auth', 'width=520,height=700');
    if (!pop) return Promise.reject(new Error('Your browser blocked the Canvas sign-in window. Allow pop-ups for this site and try again.'));
    return waitForAuth().then(function (a) { if (!a || !a.ok) throw new Error('Canvas sign-in did not finish. Try again.'); cvSession = a.session; return true; });
  }
  async function pickCourse(force) {
    if (cvCourse && !force) return cvCourse;
    var r = await fetch('api/canvas/courses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session: cvSession }) });
    var d = await r.json().catch(function () { return {}; });
    if (r.status === 401) { cvSession = ''; throw new Error(d.error || 'Canvas sign-in expired. Try again.'); }
    if (!d.ok || !d.courses || !d.courses.length) throw new Error(d.error || 'Canvas did not list any courses you teach.');
    return new Promise(function (resolve, reject) {
      var body = $('dlgBody'); body.innerHTML = '<h2>Where should the pictures go?</h2><p class="small">Pick the Canvas course this lesson is for. Pictures go in a hidden “Lesson Lab” folder in its Files, so students in that course can see them.</p>';
      var sel = document.createElement('select'); sel.className = 'pick'; sel.style.width = '100%';
      d.courses.forEach(function (c) { var o = document.createElement('option'); o.value = c.id; o.textContent = c.name; if (cvCourse && cvCourse.id == c.id) o.selected = true; sel.appendChild(o); });
      body.appendChild(sel);
      var row = document.createElement('div'); row.className = 'row'; row.style.marginTop = '14px';
      row.appendChild(btn('Cancel', 'btn', function () { $('dlg').close(); reject(new Error('No course picked, so the pictures were not saved.')); }));
      row.appendChild(Object.assign(document.createElement('span'), { className: 'spacer' }));
      row.appendChild(btn('Save pictures here', 'btn primary', function () {
        cvCourse = { id: sel.value, name: sel.options[sel.selectedIndex].textContent };
        try { localStorage.setItem('lessonlab:course', JSON.stringify(cvCourse)); } catch (e) {}
        $('dlg').close(); resolve(cvCourse);
      }));
      body.appendChild(row); $('dlg').showModal();
    });
  }
  async function savePicture(blob, name) {
    var course = await pickCourse();
    var r = await fetch('api/canvas/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session: cvSession, course: course.id, name: name, type: blob.type || 'image/jpeg', data: await b64(blob) }) });
    var d = await r.json().catch(function () { return {}; });
    if (r.status === 401) cvSession = '';
    if (!r.ok || !d.ok) throw new Error(d.error || 'Canvas did not save the picture.');
    return d.url;
  }
  window.addEventListener('pagehide', function () { if (cvSession && navigator.sendBeacon) navigator.sendBeacon('api/canvas/done', JSON.stringify({ session: cvSession })); });
  // Put the saved pictures into the deck text: [[shot:]] for a whole PDF slide, [[img:]] for a PowerPoint picture.
  async function addPictures(text) {
    var P = pendingPics, parts = text.split(/^\s*\[\[slide\]\]\s*$/m), made = 0;
    for (var k = 0; k < P.count && k + 1 < parts.length; k++) {
      msg($('startMsg'), 'try', 'Saving slide pictures to Canvas… ' + (k + 1) + ' of ' + P.count);
      var blob = await P.get(k);
      if (!blob) continue;
      var url = await savePicture(blob, (($('src').dataset.name || 'slide').replace(/\.\w+$/, '')) + ' ' + (k + 1));
      parts[k + 1] = '\n[[' + (P.kind === 'pdf' ? 'shot' : 'img') + ':' + url + ']]' + parts[k + 1];
      made++;
    }
    msg($('startMsg'), 'good', 'Saved ' + made + ' picture' + (made === 1 ? '' : 's') + ' to “' + cvCourse.name + '”.');
    return parts.join('[[slide]]');
  }

  /* ---------- Import from Canvas (teacher's own sign-in) ---------- */
  var framed = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  var CV_RE = /courses\/\d+\/(pages\/[^/?#\s]+|assignments\/\d+|discussion_topics\/\d+|modules)/;
  $('cvBtn').addEventListener('click', async function () {
    var url = $('cvLink').value.trim();
    if (!CV_RE.test(url)) { msg($('startMsg'), 'try', 'Paste a link to a Canvas page, assignment, discussion, or module. It should have /courses/ in it.'); return; }
    if (!server.canvas) { msg($('startMsg'), 'try', 'Canvas import turns on once the site has its Canvas key settings (see the README, "Import from Canvas"). For now, copy the page text and paste it below.'); return; }
    if (!framed) {
      try { sessionStorage.setItem('cv-pending', JSON.stringify({ url: url, grade: $('grade').value })); } catch (e) {}
      msg($('startMsg'), 'try', 'Taking you to Canvas to sign in…');
      location.href = 'api/canvas/start?return=' + encodeURIComponent(location.href.split('#')[0]);
      return;
    }
    var pop = window.open('api/canvas/start', 'cv-auth', 'width=520,height=700');
    if (!pop) { msg($('startMsg'), 'try', 'Your browser blocked the Canvas sign-in window. Allow pop-ups for this site, then press Get it again.'); return; }
    msg($('startMsg'), 'try', 'Sign in to Canvas in the window that opened…');
    cvFetch(url, await waitForAuth());
  });
  function waitForAuth() {
    return new Promise(function (resolve) {
      try { localStorage.removeItem('cv-auth'); } catch (e) {}
      var done = false;
      function finish(v) { if (done) return; done = true; window.removeEventListener('message', onMsg); clearInterval(poll); resolve(v); }
      function onMsg(e) { if (e.origin === location.origin && e.data && e.data.type === 'cv-auth') finish(e.data); }
      window.addEventListener('message', onMsg);
      var poll = setInterval(function () {
        try { var v = JSON.parse(localStorage.getItem('cv-auth') || 'null'); if (v) { localStorage.removeItem('cv-auth'); finish(v); } } catch (e) {}
      }, 600);
      setTimeout(function () { finish({ ok: false }); }, 5 * 60 * 1000);
    });
  }
  async function cvFetch(url, auth) {
    try {
      if (!auth || !auth.ok) throw new Error('Canvas sign-in did not finish. Press Get it to try again.');
      msg($('startMsg'), 'try', 'Reading it from Canvas…');
      var r = await fetch('api/canvas/fetch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: url, session: auth.session }) });
      var out = await r.json().catch(function () { return {}; });
      if (!r.ok || !out.ok) throw new Error(out.error || 'Canvas did not answer.');
      $('src').value = '# ' + out.title + '\n' + out.text;
      msg($('startMsg'), 'good', 'Got "' + out.title + '" from Canvas. Making your lesson…');
      $('makeBtn').click();
    } catch (e) { msg($('startMsg'), 'bad', e.message); }
  }
  // back from same-tab sign-in
  (function () {
    var m = location.hash.match(/^#cv-(session|failed)=?(.*)$/);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    var pend = null;
    try { pend = JSON.parse(sessionStorage.getItem('cv-pending')); sessionStorage.removeItem('cv-pending'); } catch (e) {}
    if (!pend) return;
    setTimeout(function () {
      $('cvLink').value = pend.url; if (pend.grade != null) $('grade').value = pend.grade;
      var wait = setInterval(function () { if (statusLoaded) { clearInterval(wait); cvFetch(pend.url, { ok: m[1] === 'session', session: decodeURIComponent(m[2]) }); } }, 100);
    }, 0);
  })();

  $('panelBtn').addEventListener('click', function () {
    if (window.PANEL_LESSON) openLesson(C.clean(JSON.parse(JSON.stringify(window.PANEL_LESSON))));
  });
  $('surveyBtn').addEventListener('click', function () {
    if (window.SURVEY_LESSON) openLesson(C.clean(JSON.parse(JSON.stringify(window.SURVEY_LESSON))));
  });
  $('sampleBtn').addEventListener('click', function () {
    if (window.SAMPLE_LESSON) { openLesson(C.clean(JSON.parse(JSON.stringify(window.SAMPLE_LESSON)))); return; }
    $('src').value = window.SAMPLE_TEXT; $('makeBtn').click();
  });

  $('file').addEventListener('change', async function () {
    var f = this.files[0]; this.value = '';
    if (!f) return;
    msg($('startMsg'), 'try', 'Reading ' + f.name + '…');
    try {
      var name = f.name.toLowerCase();
      if (name.endsWith('.json')) { openLesson(C.clean(JSON.parse(await f.text()))); return; }
      pendingPics = null; $('picWrap').classList.add('hidden');
      $('src').value = await readFile(f); $('src').dataset.name = f.name;
      msg($('startMsg'), 'good', 'Got it. Check the text, then press Make my lesson.');
    } catch (e) { msg($('startMsg'), 'bad', 'Could not read that file. Try copying and pasting the text instead.'); }
  });
  function loadScript(src) {
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  /* Word (via HTML) -> lesson text: headings, bullets, and tables kept */
  function htmlText(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html'), out = [];
    // a cell with several paragraphs keeps them apart ("Introduce the novel · Title: …")
    function cell(c) {
      var ps = c.querySelectorAll('p, li');
      var t = ps.length > 1 ? [].map.call(ps, function (p) { return p.textContent.trim(); }).filter(Boolean).join(' · ') : c.textContent;
      return t.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
    }
    [].forEach.call(doc.body.children, function walk(n) {
      var tag = n.tagName;
      if (tag === 'TABLE') {
        [].forEach.call(n.querySelectorAll('tr'), function (tr, i) {
          var cs = [].map.call(tr.children, cell);
          if (cs.join('')) out.push('| ' + cs.join(' | ') + ' |');
          if (i === 0 && tr.querySelector('th')) out.push('|' + cs.map(function () { return ' --- |'; }).join(''));
        });
        out.push('');
      } else if (/^H[1-4]$/.test(tag)) out.push('# ' + n.textContent.trim());
      // a list item's own words only: its sub-list items follow as their own lines (no "IntroductionIntroduce the novel…")
      else if (tag === 'UL' || tag === 'OL') [].forEach.call(n.querySelectorAll('li'), function (li) {
        var own = [].map.call(li.childNodes, function (c) { return /^(UL|OL)$/.test(c.nodeName) ? '' : c.textContent; }).join(' ').replace(/\s+/g, ' ').trim();
        if (own) out.push('- ' + own);
      });
      else { var t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(t); }
    });
    return out.join('\n');
  }

  /* PDF text items -> lines. Canva draws some text twice (and in pieces) for shadows and effects, so drop repeats. */
  function pdfLines(items) {
    var lines = [];
    items.forEach(function (i) {
      if (!i.str) return;
      var t = i.transform, x = t[4], y = t[5], h = Math.abs(t[3]) || i.height || 10, w = i.width || 0;
      if (Math.abs(t[1]) > Math.abs(t[0]) * 0.08 || Math.abs(t[2]) > Math.abs(t[3]) * 0.08) return; // turned or curved words
      var line = null;
      for (var k = 0; k < lines.length; k++) {
        var L2 = lines[k];
        if (Math.abs(L2.y - y) < Math.min(L2.h, h) * 0.35 && Math.abs(L2.h - h) < Math.max(L2.h, h) * 0.25) { line = L2; break; }
      }
      if (!line) { if (!i.str.trim()) return; line = { y: y, h: h, x0: x, x1: x + w, spans: [] }; lines.push(line); }
      line.x0 = Math.min(line.x0, x); line.x1 = Math.max(line.x1, x + w);
      var blank = !i.str.trim();
      if (!blank && w > 0) {
        var cover = 0;
        line.spans.forEach(function (sp) { if (!sp.blank) cover += Math.max(0, Math.min(sp.x + sp.w, x + w) - Math.max(sp.x, x)); });
        if (cover > w * 0.6) return; // already have these words
      }
      line.h = Math.max(line.h, h);
      line.spans.push({ x: x, w: w, text: i.str, blank: blank });
    });
    return lines.map(function (l) {
      var sp = l.spans.slice().sort(function (a, b) { return a.x - b.x; }), cells = [''], end = null;
      sp.forEach(function (s) {
        if (s.blank) { if (s.w > l.h * 1.5 && cells[cells.length - 1].trim()) { cells.push(''); } else cells[cells.length - 1] += ' '; end = Math.max(end || 0, s.x + s.w); return; }
        var gap = end === null ? 0 : s.x - end;
        if (end !== null && gap > l.h * 1.5 && cells[cells.length - 1].trim()) cells.push('');
        else if (end !== null && gap > l.h * 0.3 && !/\s$/.test(cells[cells.length - 1])) cells[cells.length - 1] += ' ';
        cells[cells.length - 1] += s.text; end = Math.max(end || 0, s.x + s.w);
      });
      cells = cells.map(function (c) { return c.replace(/\s+/g, ' ').trim().replace(/^(\d{1,2})\.(?=[A-Za-z])/, '$1. '); }).filter(Boolean);
      return { h: l.h, cells: cells, text: cells.join('  ') };
    }).filter(function (l) {
      if (!l.text || /^[A-Za-z]$|^[a-z]{1,3}$/.test(l.text)) return false;
      var bits = l.text.split(' ');
      return !(bits.length >= 3 && bits.filter(function (b) { return b.length <= 2; }).length >= bits.length * 0.7); // letters scattered along a curve
    });
  }

  /* tiny zip reader (PowerPoint files are zips) */
  async function unzip(buf) {
    var dv = new DataView(buf), u8 = new Uint8Array(buf), end = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('not a zip');
    var n = dv.getUint16(end + 10, true), off = dv.getUint32(end + 16, true), files = {}, dec = new TextDecoder();
    for (var k = 0; k < n; k++) {
      var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true), xl = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
      files[dec.decode(u8.subarray(off + 46, off + 46 + nl))] = { method: method, csize: csize, lho: lho };
      off += 46 + nl + xl + cl;
    }
    async function raw(name) {
      var e = files[name]; if (!e) return null;
      var start = e.lho + 30 + dv.getUint16(e.lho + 26, true) + dv.getUint16(e.lho + 28, true), data = u8.subarray(start, start + e.csize);
      if (e.method === 0) return data.slice();
      var ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(ds).arrayBuffer());
    }
    var read = async function (name) { var b = await raw(name); return b ? dec.decode(b) : null; };
    read.bytes = raw;
    return read;
  }
  async function readPptx(buf) {
    var read = await unzip(buf), xml = function (t) { return new DOMParser().parseFromString(t, 'application/xml'); };
    var pres = xml(await read('ppt/presentation.xml') || ''), rels = xml(await read('ppt/_rels/presentation.xml.rels') || ''), target = {};
    Array.prototype.forEach.call(rels.getElementsByTagName('Relationship'), function (r) { target[r.getAttribute('Id')] = r.getAttribute('Target'); });
    var order = Array.prototype.map.call(pres.getElementsByTagNameNS('*', 'sldId'), function (s) {
      var t = target[s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')] || '';
      return 'ppt/' + t.replace(/^\/?ppt\//, '').replace(/^\.\.\//, '');
    });
    var out = [], pics = [];
    for (var i = 0; i < Math.min(order.length, 60); i++) {
      // biggest picture on the slide (its relationships file says which media files it uses)
      var relPath = order[i].replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels'), best = null;
      try {
        var srels = xml(await read(relPath) || '<x/>');
        for (var q = 0, rs = srels.getElementsByTagName('Relationship'); q < rs.length; q++) {
          var tg = rs[q].getAttribute('Target') || '';
          if (!/\/image$/.test(rs[q].getAttribute('Type') || '') || !/\.(png|jpe?g|gif|webp)$/i.test(tg)) continue;
          var mpath = 'ppt/' + tg.replace(/^(\.\.\/)+/, '').replace(/^\/?ppt\//, '');
          var bytes = await read.bytes(mpath);
          if (bytes && bytes.length > 8000 && (!best || bytes.length > best.bytes.length)) best = { bytes: bytes, name: mpath.split('/').pop() };
        }
      } catch (e) { /* no pictures */ }
      pics.push(best);
      var doc = xml(await read(order[i]) || '<x/>'), title = '', lines = [], shapes = [];
      Array.prototype.forEach.call(doc.getElementsByTagNameNS('*', 'sp'), function (sp, k) {
        var ph = sp.getElementsByTagNameNS('*', 'ph')[0], type = ph && ph.getAttribute('type');
        var off = sp.getElementsByTagNameNS('*', 'off')[0];
        var paras = [];
        Array.prototype.forEach.call(sp.getElementsByTagNameNS('*', 'p'), function (p) {
          var runs = p.getElementsByTagNameNS('*', 't');
          var t = Array.prototype.map.call(runs, function (x) { return x.textContent; }).join('').replace(/\s+/g, ' ').trim();
          if (!t) return;
          var sz = 0;
          Array.prototype.forEach.call(p.querySelectorAll('*'), function (e) { if (/^(rPr|endParaRPr|defRPr)$/.test(e.localName) && e.getAttribute('sz')) sz = Math.max(sz, +e.getAttribute('sz')); });
          var bullet = p.getElementsByTagNameNS('*', 'buChar').length || p.getElementsByTagNameNS('*', 'buAutoNum').length || (ph && type !== 'title' && type !== 'ctrTitle' && type !== 'subTitle');
          paras.push({ text: t && bullet && !/^[-•]/.test(t) ? '- ' + t : t, sz: sz || 1800 });
        });
        if (!paras.length) return;
        if ((type === 'title' || type === 'ctrTitle') && !title) { title = paras.map(function (x) { return x.text; }).join(' ').replace(/^- /, ''); return; }
        shapes.push({ y: off ? +off.getAttribute('y') : 0, x: off ? +off.getAttribute('x') : 0, k: k, paras: paras });
      });
      // Canva has no title boxes: read shapes top to bottom and use the biggest words as the title
      shapes.sort(function (a, b) { return Math.abs(a.y - b.y) > 200000 ? a.y - b.y : a.x - b.x || a.k - b.k; });
      if (!title) {
        var all = [], big = 0, small = Infinity;
        shapes.forEach(function (sh) { sh.paras.forEach(function (p) { all.push(p); if (p.text.replace(/[^A-Za-z0-9]/g, '').length >= 3) { big = Math.max(big, p.sz); small = Math.min(small, p.sz); } }); });
        if (big && (big > small * 1.15 || all.length <= 2)) {
          var best = null;
          shapes.forEach(function (sh) { if (!best && sh.paras.some(function (p) { return p.sz >= big * 0.97 && p.text.replace(/[^A-Za-z0-9]/g, '').length >= 3; })) best = sh; });
          if (best) {
            var tl = best.paras.filter(function (p) { return p.sz >= big * 0.97; });
            if (tl.map(function (p) { return p.text; }).join(' ').length <= 90) {
              title = tl.map(function (p) { return p.text.replace(/^- /, ''); }).join(' ');
              best.paras = best.paras.filter(function (p) { return tl.indexOf(p) < 0; });
            }
          }
        }
      }
      shapes.forEach(function (sh) { sh.paras.forEach(function (p) { lines.push(p.text); }); });
      Array.prototype.forEach.call(doc.getElementsByTagNameNS('*', 'tbl'), function (tbl) {
        Array.prototype.forEach.call(tbl.getElementsByTagNameNS('*', 'tr'), function (tr, i) {
          var cs = Array.prototype.map.call(tr.getElementsByTagNameNS('*', 'tc'), function (tc) {
            return Array.prototype.map.call(tc.getElementsByTagNameNS('*', 'p'), function (p) { return Array.prototype.map.call(p.getElementsByTagNameNS('*', 't'), function (x) { return x.textContent; }).join(''); }).join(' ').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
          });
          lines.push('| ' + cs.join(' | ') + ' |');
          if (i === 0) lines.push('|' + cs.map(function () { return ' --- |'; }).join(''));
        });
      });
      out.push('[[slide]]' + (!title && !lines.length && !best ? '\n[[blank]]' : '') + (title ? '\n# ' + title : '') + (lines.length ? '\n' + lines.join('\n') : ''));
    }
    pendingPics = null;
    if (pics.some(Boolean)) setPics({ kind: 'pptx', count: pics.length, get: async function (k) { var p = pics[k]; return p ? new Blob([p.bytes], { type: /\.png$/i.test(p.name) ? 'image/png' : /\.gif$/i.test(p.name) ? 'image/gif' : /\.webp$/i.test(p.name) ? 'image/webp' : 'image/jpeg' }) : null; } });
    return out.join('\n');
  }
  async function readFile(f) {
    var n = f.name.toLowerCase();
    if (n.endsWith('.docx')) {
      if (!window.mammoth) await loadScript('vendor/mammoth.browser.min.js');
      return htmlText((await window.mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() })).value);
    }
    if (n.endsWith('.pptx')) return readPptx(await f.arrayBuffer());
    if (n.endsWith('.pdf')) {
      if (!window.pdfjsLib) await loadScript('vendor/pdf.min.js');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
      var pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, pages = [], wide = 0;
      pendingPics = null;
      for (var p = 1; p <= Math.min(pdf.numPages, 60); p++) {
        var pg = await pdf.getPage(p), vp = pg.getViewport({ scale: 1 });
        if (vp.width > vp.height * 1.15) wide++;
        var tc = await pg.getTextContent();
        var lines = pdfLines(tc.items);
        pages.push(lines);
      }
      var words = pages.reduce(function (a, ls) { return a + ls.map(function (l) { return l.text; }).join(' ').split(' ').length; }, 0);
      var deck = pages.length > 1 && wide >= pages.length / 2 && words / pages.length < 160;
      if (deck) setPics({ kind: 'pdf', count: Math.min(pdf.numPages, 60), get: async function (k) { return pageJpeg(await pdf.getPage(k + 1)); } });
      if (!deck) return pages.map(function (ls) { return ls.map(function (l) { return l.text; }).join('\n'); }).join('\n\n');
      return pages.map(function (ls) {
        var words = ls.filter(function (l) { return l.text.replace(/[^A-Za-z0-9]/g, '').length >= 3; });
        var big = words.reduce(function (m, l) { return Math.max(m, l.h); }, 0), small = words.reduce(function (m, l) { return Math.min(m, l.h); }, big), title = [], out = [];
        ls.forEach(function (l) {
          // the biggest words on the slide are its title (a title can wrap onto 2 or 3 lines)
          if (l.text.replace(/[^A-Za-z0-9]/g, '').length >= 3 && l.h >= big * 0.97 && (big > small * 1.15 || ls.length <= 3) && title.length < 3 && (title.join(' ') + l.text).length <= 90) title.push(l.text);
          else out.push(l.text);
        });
        if (!ls.length) return '[[slide]]\n[[blank]]';
        var cellsOf = {}; ls.forEach(function (l) { cellsOf[l.text] = l.cells; });
        var rows = [];
        out.forEach(function (t, k) {
          var c = cellsOf[t] || [t], prev = cellsOf[out[k - 1]], next = cellsOf[out[k + 1]];
          var inTable = c.length >= 2 && ((prev && prev.length >= 2) || (next && next.length >= 2));
          rows.push(inTable ? '| ' + c.map(function (x) { return x.replace(/\|/g, '/'); }).join(' | ') + ' |' : t);
        });
        return '[[slide]]\n' + (title.length ? '# ' + title.join(' ') + '\n' : '') + rows.join('\n');
      }).join('\n');
    }
    return f.text();
  }
  $('backupBtn').addEventListener('click', function () { download('lesson-lab-backup.json', JSON.stringify(allLessons(), null, 1)); });
  $('restore').addEventListener('change', async function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    try {
      var data = JSON.parse(await f.text());
      var list = Array.isArray(data) ? data : [{ id: C.uid(), updated: Date.now(), lesson: data }];
      var have = allLessons(), ids = {};
      have.forEach(function (x) { ids[x.id] = 1; });
      list.forEach(function (x) { if (x && x.lesson && !ids[x.id]) { var l = C.clean(x.lesson); have.push({ id: x.id || C.uid(), title: l.title, updated: x.updated || Date.now(), lesson: l }); } });
      put('lessonlab:lessons', have); drawMine();
    } catch (e) { alert('That file is not a Lesson Lab backup.'); }
  });
  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: /\.html$/.test(name) ? 'text/html' : 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- editor ---------- */
  function openLesson(lesson, id) {
    draftNote = '';
    L = C.clean(lesson); lessonId = id || C.uid(); cur = 0;
    $('start').classList.add('hidden'); $('editor').classList.remove('hidden');
    ['homeBtn', 'previewBtn', 'shareBtn', 'paperBtn'].forEach(function (b) { $(b).classList.remove('hidden'); });
    $('title').value = L.title;
    drawDeck(); drawForm(); drawIssues(); saveNow();
    pushPreview();
    window.scrollTo(0, 0);
  }
  $('homeBtn').addEventListener('click', function () { saveNow(); showStart(); });
  $('title').addEventListener('input', function () { L.title = this.value; changed(); });

  function summary(it) {
    switch (it.type) {
      case 'slide': return it.title || (it.body || '').replace(/[-*#]/g, '').slice(0, 60);
      default: return String(it.prompt || '').replace(/\*+/g, '');
    }
  }
  var picking = false, picked = {};
  function drawDeck() {
    var ol = $('deck'); ol.innerHTML = '';
    ol.classList.toggle('picking', picking);
    L.items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = (i === cur && !picking ? 'on ' : '') + (C.isEmpty(it) ? 'empty ' : '') + (picked[it.id] ? 'picked' : '');
      li.dataset.type = it.type;
      li.innerHTML = (picking ? '<input type="checkbox" class="pick-box" tabindex="-1" aria-hidden="true">' : '') + '<span class="num">' + (i + 1) + '</span><span class="ico">' + C.TYPES[it.type].icon + '</span><span class="sum"><span class="sec"></span><span class="s"></span></span>';
      if (picking) li.querySelector('input').checked = !!picked[it.id];
      li.querySelector('.sec').textContent = it.section || C.TYPES[it.type].label;
      li.querySelector('.s').textContent = summary(it) || '(empty ' + C.TYPES[it.type].label + ')';
      li.tabIndex = 0;
      li.setAttribute('role', picking ? 'checkbox' : 'button');
      if (picking) li.setAttribute('aria-checked', String(!!picked[it.id]));
      var act = function () { if (picking) { if (picked[it.id]) delete picked[it.id]; else picked[it.id] = 1; drawDeck(); } else pick(i); };
      li.addEventListener('click', act);
      li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || (picking && e.key === ' ')) { e.preventDefault(); act(); } });
      ol.appendChild(li);
    });
    drawDeckBar();
  }
  function drawDeckBar() {
    var bar = $('deckBar'); bar.innerHTML = '';
    if (!picking) {
      bar.appendChild(btn('☑ Select cards', 'chip', function () { picking = true; picked = {}; drawDeck(); }));
      return;
    }
    var n = Object.keys(picked).length;
    bar.appendChild(btn(n === L.items.length ? 'None' : 'All', 'chip', function () {
      if (n === L.items.length) picked = {}; else L.items.forEach(function (it) { picked[it.id] = 1; });
      drawDeck();
    }));
    if (n) {
      var del = btn('🗑 Delete ' + n, 'chip', function () {
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Sure? Delete ' + n; del.classList.add('on'); return; }
        var curId = L.items[cur] && L.items[cur].id;
        L.items = L.items.filter(function (it) { return !picked[it.id]; });
        cur = Math.max(0, L.items.findIndex(function (it) { return it.id === curId; }));
        picked = {}; picking = false; mode = 'card'; changed(); drawForm();
      });
      bar.appendChild(del);
    }
    bar.appendChild(btn('Done', 'chip', function () { picking = false; picked = {}; drawDeck(); }));
  }
  function pick(i) { cur = i; mode = 'card'; drawDeck(); drawForm(); pushPreview(); }

  var add = $('addRow');
  Object.keys(C.TYPES).forEach(function (t) {
    add.appendChild(btn(C.TYPES[t].icon + ' ' + C.TYPES[t].label, '', function () {
      mode = 'card';
      var it = C.newItem(t);
      var prev = L.items[cur]; if (prev) it.section = prev.section;
      L.items.splice(cur + 1, 0, it); cur = Math.min(cur + 1, L.items.length - 1);
      changed(); drawForm();
      var f = document.querySelector('#form input, #form textarea'); if (f) f.focus();
    }));
  });

  /* form helpers */
  function field(label, tip, input) {
    var w = document.createElement('label'); w.className = 'field';
    w.innerHTML = '<span></span>'; w.firstChild.textContent = label;
    w.appendChild(input);
    if (tip) { var t = document.createElement('span'); t.className = 'tip'; t.textContent = tip; w.appendChild(t); }
    return w;
  }
  function text(obj, key, rows, ph) {
    var e = document.createElement(rows ? 'textarea' : 'input');
    if (rows) e.rows = rows; else e.type = 'text';
    e.value = obj[key] == null ? '' : obj[key]; if (ph) e.placeholder = ph;
    e.addEventListener('input', function () { obj[key] = e.value; changed(); });
    return e;
  }
  function picField(obj, label, tip) {
    var w = document.createElement('div'); w.className = 'pic-row';
    var inp = text(obj, 'image', 0, 'https://…'); w.appendChild(inp);
    if (server.canvas) {
      var fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*'; fi.className = 'hidden';
      var up = btn('📤 Upload', 'chip', function () { canvasSignIn().then(function () { fi.click(); }).catch(function (e) { alert(e.message); }); });
      fi.addEventListener('change', async function () {
        var f = fi.files[0]; fi.value = ''; if (!f) return;
        up.disabled = true; up.textContent = 'Saving…';
        try { obj.image = await savePicture(await shrink(f), f.name); inp.value = obj.image; changed(); }
        catch (e) { alert(e.message); }
        up.disabled = false; up.textContent = '📤 Upload';
      });
      w.appendChild(up); w.appendChild(fi);
    }
    return field(label, (tip || '') + (server.canvas ? ' Or upload one: it is saved in your Canvas course.' : ''), w);
  }
  function num(obj, key, min, max) {
    var e = document.createElement('input'); e.type = 'number'; e.min = min; e.max = max; e.value = obj[key];
    e.addEventListener('input', function () { obj[key] = Math.max(min, Math.min(max, parseInt(e.value, 10) || 0)); changed(); });
    return e;
  }
  function listEd(arr, opts) {
    var box = document.createElement('div'); box.className = 'list-ed';
    function draw() {
      box.innerHTML = '';
      arr.forEach(function (v, i) {
        var row = document.createElement('div'); row.className = 'li';
        if (opts.radio) {
          var r = document.createElement('input'); r.type = 'radio'; r.name = 'ans'; r.checked = opts.radio.get() === i; r.title = 'Correct answer';
          r.setAttribute('aria-label', 'Mark choice ' + (i + 1) + ' correct');
          r.addEventListener('change', function () { opts.radio.set(i); changed(); });
          row.appendChild(r);
        }
        var inp = document.createElement('input'); inp.type = 'text'; inp.value = v; inp.placeholder = (opts.ph || 'Item') + ' ' + (i + 1);
        inp.addEventListener('input', function () { arr[i] = inp.value; changed(); });
        row.appendChild(inp);
        var x = btn('✕', 'x', function () {
          if (arr.length <= (opts.min || 1)) return;
          arr.splice(i, 1);
          if (opts.radio && opts.radio.get() >= arr.length) opts.radio.set(0);
          else if (opts.radio && opts.radio.get() > i) opts.radio.set(opts.radio.get() - 1);
          draw(); changed();
        });
        x.setAttribute('aria-label', 'Remove'); row.appendChild(x);
        box.appendChild(row);
      });
      if (arr.length < (opts.max || 10)) box.appendChild(btn('+ Add', 'chip', function () { arr.push(''); draw(); changed(); var ins = box.querySelectorAll('input[type=text]'); ins[ins.length - 1].focus(); }));
    }
    draw(); return box;
  }

  function select(obj, key, opts, after) {
    var e = document.createElement('select');
    Object.keys(opts).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = opts[k]; if (obj[key] === k) o.selected = true; e.appendChild(o); });
    e.addEventListener('change', function () { obj[key] = e.value; if (after) after(); changed(); });
    return e;
  }
  var SWATCHES = ['#13294b', '#1d3a69', '#c9a33a', '#8a6d1f', '#047857', '#7c3aed', '#be123c', '#4b5563'];
  function colorPick(obj, key, allowNone, after) {
    var w = document.createElement('div'); w.className = 'color-pick';
    function draw() {
      w.innerHTML = '';
      if (allowNone) {
        var n = btn('None', 'chip' + (!obj[key] ? ' on' : ''), function () { obj[key] = ''; draw(); if (after) after(); changed(); });
        w.appendChild(n);
      }
      SWATCHES.forEach(function (c) {
        var b = btn('', 'sw' + (obj[key] === c ? ' on' : ''), function () { obj[key] = c; draw(); if (after) after(); changed(); });
        b.style.background = c; b.setAttribute('aria-label', 'Color ' + c); w.appendChild(b);
      });
      var custom = document.createElement('input'); custom.type = 'color'; custom.value = obj[key] || '#2f6bff'; custom.title = 'Pick any color';
      custom.setAttribute('aria-label', 'Pick any color');
      custom.addEventListener('input', function () { obj[key] = custom.value; if (after) after(); changed(); });
      custom.addEventListener('change', draw);
      w.appendChild(custom);
    }
    draw(); return w;
  }

  /* ---------- Look panel: the lesson's theme ---------- */
  var mode = 'card';
  $('lookBtn').addEventListener('click', function () { mode = mode === 'look' ? 'card' : 'look'; drawForm(); });
  function drawLook() {
    var f = $('form'); f.innerHTML = '';
    var T = L.theme = C.cleanTheme(L.theme);
    var top = document.createElement('div'); top.className = 'form-top';
    top.innerHTML = '<h2>🎨 Lesson look</h2><span class="spacer"></span>';
    top.appendChild(btn('Back to cards', 'chip', function () { mode = 'card'; drawForm(); }));
    f.appendChild(top);
    f.appendChild(Object.assign(document.createElement('p'), { className: 'small', textContent: 'Students see this look. Pick a theme, then change anything you like. The student view on the right updates as you go.' }));
    var grid = document.createElement('div'); grid.className = 'themes';
    Object.keys(C.THEMES).forEach(function (k) {
      var th = C.THEMES[k];
      var b = btn('', 'theme-tile' + (T.preset === k ? ' on' : ''), function () {
        L.theme = C.cleanTheme({ preset: k, banner: T.banner, size: T.size }); changed(); drawLook();
      });
      b.innerHTML = '<span class="tt-bg"><span class="tt-band"></span><span class="tt-card"><i></i><i></i></span><span class="tt-btn"></span></span><span class="tt-name"></span>';
      b.querySelector('.tt-bg').style.background = th.bg;
      b.querySelector('.tt-band').style.background = th.accent2;
      b.querySelector('.tt-btn').style.background = th.accent;
      b.querySelector('.tt-name').textContent = th.label;
      b.setAttribute('aria-pressed', String(T.preset === k));
      grid.appendChild(b);
    });
    f.appendChild(field('Theme', '', grid));
    var redo = function () { Object.assign(L.theme, C.cleanTheme(L.theme)); };
    var cols = document.createElement('div'); cols.className = 'look-cols';
    cols.appendChild(field('Button color', '', colorPick(T, 'accent', false, redo)));
    cols.appendChild(field('Top bar color', '', colorPick(T, 'accent2', false, redo)));
    cols.appendChild(field('Background color', '', colorPick(T, 'bg', false, redo)));
    f.appendChild(cols);
    var sel = document.createElement('div'); sel.className = 'look-cols';
    sel.appendChild(field('Background pattern', '', select(T, 'pattern', C.PATTERNS, redo)));
    var fonts = {}; Object.keys(C.FONTS).forEach(function (k) { fonts[k] = C.FONTS[k].label; });
    sel.appendChild(field('Lettering', '', select(T, 'font', fonts, redo)));
    sel.appendChild(field('Card style', '', select(T, 'cards', C.CARDS, redo)));
    sel.appendChild(field('Corners', '', select(T, 'corners', { round: 'Rounded', square: 'Square' }, redo)));
    sel.appendChild(field('Text size', '', select(T, 'size', { normal: 'Normal', big: 'Big (easier to read)' }, redo)));
    f.appendChild(sel);
    f.appendChild(field('Cover picture (optional)', 'Shown at the top of the first screen. Paste an image address.', text(T, 'banner', 0, 'https://…')));
  }

  /* ---------- Game panel: badges and XP ---------- */
  var G = window.LessonGame;
  $('gameBtn').addEventListener('click', function () { mode = mode === 'game' ? 'card' : 'game'; drawForm(); });
  function check(label, on, fn) {
    var w = document.createElement('label'); w.className = 'check';
    var c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!on;
    c.addEventListener('change', function () { fn(c.checked); changed(); });
    w.appendChild(c); w.appendChild(document.createTextNode(' ' + label));
    return w;
  }
  /* ---------- Effects panel ---------- */
  var FX = window.LessonFx;
  $('fxBtn').addEventListener('click', function () { mode = mode === 'fx' ? 'card' : 'fx'; drawForm(); });
  function drawFx() {
    var f = $('form'); f.innerHTML = '';
    var x = L.fx = FX.clean(L.fx);
    var top = document.createElement('div'); top.className = 'form-top';
    top.innerHTML = '<h2>✨ Effects</h2><span class="spacer"></span>';
    top.appendChild(btn('Back to cards', 'chip', function () { mode = 'card'; drawForm(); }));
    f.appendChild(top);
    var onBox = check('Turn on effects for this lesson', x.on, function (v) { x.on = v; drawFx(); });
    onBox.classList.add('big-check'); f.appendChild(onBox);
    if (!x.on) { f.appendChild(Object.assign(document.createElement('p'), { className: 'small', textContent: 'Effects are off. Students see no celebrations or motion.' })); return; }
    f.appendChild(Object.assign(document.createElement('p'), { className: 'small', textContent: 'Celebrations last about two seconds, so they reward students without pulling them off task. Press ▶ to see one. Students whose device is set to reduce motion never see effects, and 🎯 Focus mode stops background motion.' }));
    function effectRow(label, key, hint) {
      var w = document.createElement('div'); w.className = 'fx-row';
      var s = select(x, key, FX.EFFECTS, function () { drawFx(); });
      w.appendChild(s);
      var play = btn('▶ Try it', 'chip', function () { FX.burst(x[key], { from: play, size: x.size, emoji: x.emoji, force: true }); });
      play.disabled = x[key] === 'none';
      w.appendChild(play);
      return field(label, hint, w);
    }
    f.appendChild(effectRow('Right answer', 'right', 'Plays when a student gets a Quick Check, Match Up, Fill the Blank, Put in Order, or Sort It right.'));
    f.appendChild(effectRow('Badge earned', 'badge', 'Plays when a badge pops up (turn on badges in 🏆 Game).'));
    f.appendChild(effectRow('Finishing the lesson', 'finish', 'Plays on the finish screen (score 70% or more) and after Turn in.'));
    var cols = document.createElement('div'); cols.className = 'look-cols';
    cols.appendChild(field('How big', '', select(x, 'size', FX.SIZES)));
    var em = {}; Object.keys(FX.EMOJI_SETS).forEach(function (k) { em[k] = FX.EMOJI_SETS[k] + ' ' + k.charAt(0).toUpperCase() + k.slice(1); });
    if ([x.right, x.badge, x.finish].indexOf('emoji') >= 0) cols.appendChild(field('Emoji rain uses', '', select(x, 'emoji', em)));
    f.appendChild(cols);
    var c2 = document.createElement('div'); c2.className = 'look-cols';
    c2.appendChild(field('Card entrance', 'How each card appears.', select(x, 'move', FX.MOVES)));
    c2.appendChild(field('Background motion', 'Gentle motion behind the card. Keep it None for lessons that need deep focus.', select(x, 'ambient', FX.AMBIENT)));
    f.appendChild(c2);
    f.appendChild(check('Show slide bullets one at a time', x.reveal, function (v) { x.reveal = v; }));
  }

  function drawGame() {
    var f = $('form'); f.innerHTML = '';
    var g = L.game = G.clean(L.game);
    var top = document.createElement('div'); top.className = 'form-top';
    top.innerHTML = '<h2>🏆 Badges and XP</h2><span class="spacer"></span>';
    top.appendChild(btn('Back to cards', 'chip', function () { mode = 'card'; drawForm(); }));
    f.appendChild(top);
    var onBox = check('Turn on badges for this lesson', g.on, function (v) { g.on = v; drawGame(); });
    onBox.classList.add('big-check'); f.appendChild(onBox);
    if (!g.on) { f.appendChild(Object.assign(document.createElement('p'), { className: 'small', textContent: 'Students earn badges as they work, see them pop up, and collect them in a trophy case. Badges and XP also show in the Canvas submission comment.' })); return; }
    f.appendChild(check('Show XP points (first try right = 10, badges = 15)', g.xp, function (v) { g.xp = v; }));
    var box = document.createElement('div'); box.className = 'badge-pick';
    Object.keys(G.BUILT_IN).forEach(function (id) {
      var b = G.BUILT_IN[id];
      var c = check(b.emoji + ' ' + b.name + ': ' + b.how, g.badges.indexOf(id) >= 0, function (v) {
        g.badges = g.badges.filter(function (x) { return x !== id; }); if (v) g.badges.push(id);
      });
      box.appendChild(c);
    });
    f.appendChild(field('Built-in badges', 'Badges that do not fit this lesson (like Artist with no Draw It cards) are skipped automatically.', box));
    var cards = {}; L.items.forEach(function (it, i) { cards[it.id] = (i + 1) + '. ' + C.TYPES[it.type].label + ': ' + (summary(it) || '').slice(0, 40); });
    var cw = document.createElement('div'); cw.className = 'list-ed';
    g.custom.forEach(function (c, k) {
      var row = document.createElement('div'); row.className = 'group-box';
      var em = select(c, 'emoji', G.EMOJIS.reduce(function (o, e) { o[e] = e; return o; }, {}));
      em.className = 'emoji-pick'; em.setAttribute('aria-label', 'Badge picture');
      var nm = text(c, 'name', 0, 'Badge name, like "Volcano Expert"');
      var line = document.createElement('div'); line.className = 'li'; line.appendChild(em); line.appendChild(nm);
      var x = btn('✕', 'x', function () { g.custom.splice(k, 1); changed(); drawGame(); }); x.setAttribute('aria-label', 'Remove badge'); line.appendChild(x);
      row.appendChild(line);
      if (!cards[c.card]) c.card = Object.keys(cards)[0] || '';
      var two = document.createElement('div'); two.className = 'look-cols';
      two.appendChild(field('Earned on', '', select(c, 'card', cards)));
      two.appendChild(field('When they', '', select(c, 'how', { done: 'finish that card', perfect: 'get it all right' })));
      row.appendChild(two);
      cw.appendChild(row);
    });
    if (g.custom.length < 12) cw.appendChild(btn('+ Make your own badge', 'chip', function () {
      g.custom.push({ id: C.uid(), name: '', emoji: '⭐', card: '', how: 'done' }); changed(); drawGame();
    }));
    f.appendChild(field('Your own badges', 'Reward a key moment, like the big Quick Check or the final Draw It.', cw));
  }

  function drawForm() {
    if (mode === 'look') { drawLook(); return; }
    if (mode === 'fx') { drawFx(); return; }
    if (mode === 'game') { drawGame(); return; }
    var f = $('form'); f.innerHTML = '';
    var it = L.items[cur];
    if (!it) { f.innerHTML = '<p>Add a card from the list on the left.</p>'; return; }
    var top = document.createElement('div'); top.className = 'form-top';
    top.innerHTML = '<h2>' + C.TYPES[it.type].icon + ' ' + esc(C.TYPES[it.type].label) + '</h2><span class="spacer"></span>';
    top.appendChild(btn('▲', 'x', function () { move(-1); })).setAttribute('aria-label', 'Move card up');
    top.appendChild(btn('▼', 'x', function () { move(1); })).setAttribute('aria-label', 'Move card down');
    top.appendChild(btn('⧉ Copy', 'chip', function () {
      var c = C.clean({ items: [it] }).items[0]; c.id = C.uid(); L.items.splice(cur + 1, 0, c); cur++; changed(); drawForm();
    }));
    top.appendChild(btn('🗑 Delete', 'chip', function () {
      L.items.splice(cur, 1); cur = Math.max(0, Math.min(cur, L.items.length - 1)); changed(); drawForm();
    }));
    f.appendChild(top);

    var sec = document.createElement('input'); sec.type = 'text'; sec.value = it.section; sec.setAttribute('list', 'secList');
    sec.addEventListener('input', function () { it.section = sec.value; changed(); });
    var dl = document.createElement('datalist'); dl.id = 'secList';
    SECTIONS.forEach(function (s) { var o = document.createElement('option'); o.value = s; dl.appendChild(o); });
    f.appendChild(dl);
    f.appendChild(field('Lesson part', 'Shown to students as a label, like Warm-Up or Practice.', sec));

    switch (it.type) {
      case 'annotate':
        f.appendChild(field('Directions', 'What students should do with this text.', text(it, 'prompt', 2)));
        f.appendChild(field('Passage', 'Paste the reading. Each line becomes a numbered paragraph students can annotate, on screen or on paper.', text(it, 'passage', 10)));
        f.appendChild(field('Level of support', 'Plan the fade: start Guided, move to Supported, finish Independent.', select(it, 'level', { guided: 'Guided: models and sentence stems shown', supported: 'Supported: stems shown, models unlock at the target', independent: 'Independent: no supports, compare after submitting' }, function () { drawForm(); })));
        f.appendChild(field('Target number of annotations', 'Students submit once they reach it.', num(it, 'target', 1, 40)));
        f.appendChild(field('Look-fors (optional)', 'What a strong reader notices in this text. Shown above the codes. Use "- " for bullets.', text(it, 'lookfors', 3)));
        f.appendChild(codesEd(it));
        f.appendChild(modelsEd(it));
        var tools = document.createElement('div'); tools.className = 'row';
        tools.appendChild(btn('Split into a gradual release set', 'chip', function () { releaseSet(it); }));
        tools.appendChild(btn('Open the paper version', 'chip', function () { openPaper(it); }));
        f.appendChild(field('Release and paper', 'The release set splits the passage across three cards: Guided, Supported, then Independent. The paper version prints the passage with a margin, the code key, and a log students use to bring paper annotations back in.', tools));
        break;
      case 'reflect':
        f.appendChild(field('Directions', 'Shown at the top of the card.', text(it, 'prompt', 2)));
        f.appendChild(field('Questions', '', select(it, 'mode', { auto: 'Growth-mindset questions picked for each student (recommended)', own: 'My own questions', both: 'My questions, then picked growth-mindset questions' }, function () { drawForm(); })));
        if (it.mode !== 'auto' && !it.own.length) it.own.push('');
        if (it.mode !== 'own') f.appendChild(field('How many picked questions', 'Lesson Lab looks at how the student did on the scored cards before this one, how the session felt, and their annotation comparison. A student who struggled gets "not yet" questions about errors and next steps; a student who did well gets stretch questions. They can ask for a different one.', num(it, 'nq', 1, 3)));
        if (it.mode !== 'auto') f.appendChild(field('My questions', 'Up to 4' + (it.mode === 'both' ? ' (the first 2 are asked)' : '') + '.', listEd(it.own, { ph: 'Question', min: 1, max: 4 })));
        f.appendChild(field('Minimum words per answer (0 = a short sentence)', '', num(it, 'minWords', 0, 200)));
        f.appendChild(check('Ask how the session felt', it.feel, function (v) { it.feel = v; }));
        f.appendChild(check('Ask which strategies helped (checklist)', it.help, function (v) { it.help = v; }));
        f.appendChild(check('Ask how confident they are working independently (1 to 4)', it.conf, function (v) { it.conf = v; }));
        var rtip = document.createElement('div'); rtip.className = 'small';
        rtip.innerHTML = '<p>Place this card after the scored cards and annotation rounds so it can see how the student did, and before the Coaching Conference so the conference can build on it. Students get credit for completing it.</p><details><summary>See the growth-mindset questions</summary>' +
          Object.keys(C.REFLECT_BANDS).map(function (b) { return '<p><b>' + esc(C.REFLECT_BANDS[b]) + '</b></p><ul>' + C.REFLECT_QS[b].map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>'; }).join('') + '</details>';
        f.appendChild(rtip);
        break;
      case 'coach':
        f.appendChild(field('Directions', '', text(it, 'prompt', 2)));
        f.appendChild(critEd(it));
        f.appendChild(field('Rating levels', 'Lowest to highest, separated by commas.', (function () {
          var e = document.createElement('input'); e.type = 'text'; e.value = it.levels.join(', ');
          e.addEventListener('input', function () { var v = e.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); if (v.length >= 2) { it.levels = v.slice(0, 5); changed(); } });
          return e;
        })()));
        f.appendChild(field('Reflection questions', '', listEd(it.reflect, { ph: 'Question', min: 1, max: 6 })));
        f.appendChild(check('Ask students to set a goal (goal, plan, measure, date)', it.goal, function (v) { it.goal = v; }));
        f.appendChild(field('Your coaching notes (shown after they save)', 'Feedforward for the whole group, like what you will look at together in the conference. Use **bold** and "- " bullets.', text(it, 'feedforward', 4)));
        var tip = document.createElement('p'); tip.className = 'small'; tip.textContent = 'Students also see their annotation record from every Annotate the Text card in this lesson: support level, count, paper annotations, and how much they matched your annotations.';
        f.appendChild(tip);
        break;
      case 'slide':
        f.appendChild(field('Slide title', '', text(it, 'title')));
        f.appendChild(field('Slide text', 'Start a line with "- " for a bullet. Use **double stars** for bold. For a table, write each row as | cell | cell |.', text(it, 'body', 8)));
        f.appendChild(picField(it, 'Picture (optional)', 'Paste an image address (right-click an image, Copy image address).'));
        f.appendChild(field('Video link (optional)', 'A YouTube link plays right on the slide.', text(it, 'video', 0, 'https://www.youtube.com/watch?v=…')));
        f.appendChild(field('Layout', 'Where the picture goes.', select(it, 'layout', { right: 'Picture on the right', left: 'Picture on the left', top: 'Picture on top', big: 'Big picture, text below', full: 'Whole slide is the picture (words tucked under it)' })));
        f.appendChild(field('Slide color', 'Make a slide stand out, like a title or "Big idea" slide.', colorPick(it, 'color', true)));
        break;
      case 'poll':
        f.appendChild(field('Question', 'Polls have no right answer. Students get credit for voting.', text(it, 'prompt', 2)));
        f.appendChild(field('Choices', '', listEd(it.options, { ph: 'Choice', min: 2, max: 8 })));
        f.appendChild(picField(it, 'Picture (optional)', 'Shown above the question.'));
        break;
      case 'check':
        f.appendChild(field('Question', '', text(it, 'prompt', 3)));
        f.appendChild(field('Choices (pick the correct one)', 'Students get ' + L.tries + ' tries. Full credit on the first try, partial after.', listEd(it.choices, {
          ph: 'Choice', min: 2, max: 6, radio: { get: function () { return it.answer; }, set: function (v) { it.answer = v; } }
        })));
        f.appendChild(field('Why it is right (shown after they answer)', '', text(it, 'why', 2)));
        f.appendChild(picField(it, 'Picture (optional)', 'Shown above the question.'));
        break;
      case 'open':
        f.appendChild(field('Question', 'Students get credit for answering. You can read every answer in the Canvas submission.', text(it, 'prompt', 3)));
        f.appendChild(field('Minimum words (0 = none)', '', num(it, 'minWords', 0, 500)));
        f.appendChild(field('Passage to show (optional)', 'A quote from the text, shown under the question.', text(it, 'quote', 3)));
        f.appendChild(field('Sentence starter (optional)', 'Starts their answer for them. Use ___ for blanks they must fill in.', text(it, 'starter', 0)));
        f.appendChild(picField(it, 'Picture (optional)', 'Shown above the question.'));
        f.appendChild(field('Correct answer (optional)', 'For example the corrected sentence. Students see it after they answer.', text(it, 'model', 2, 'Type the correct version…')));
        f.appendChild(check('Grade it: their answer must match exactly (capitals and punctuation count; extra spaces don’t)', it.mustMatch, function (v) { it.mustMatch = v; }));
        break;
      case 'draw':
        f.appendChild(field('What should they draw?', 'Credit for saving a drawing. The drawing comes with their turn-in.', text(it, 'prompt', 3)));
        f.appendChild(field('Background picture link (optional)', 'For example a map or diagram to label.', text(it, 'image', 0, 'https://…')));
        break;
      case 'match':
        f.appendChild(field('Directions', '', text(it, 'prompt')));
        f.appendChild(pairsEd(it));
        break;
      case 'blanks':
        f.appendChild(field('Directions', '', text(it, 'prompt')));
        f.appendChild(field('Text with blanks', 'Put [square brackets] around each missing word. Allow other answers with a bar: [car|automobile]. Students get a word bank.', text(it, 'text', 7)));
        break;
      case 'order':
        f.appendChild(field('Directions', '', text(it, 'prompt')));
        f.appendChild(field('Steps, in the RIGHT order', 'Students see them mixed up.', listEd(it.steps, { ph: 'Step', min: 2, max: 10 })));
        break;
      case 'sort':
        f.appendChild(field('Directions', '', text(it, 'prompt')));
        it.groups.forEach(function (g, gi) {
          var box = document.createElement('div'); box.className = 'group-box';
          box.appendChild(field('Group ' + (gi + 1) + ' name', '', text(g, 'name')));
          box.appendChild(field('Cards that belong here', '', listEd(g.items, { ph: 'Card', min: 1, max: 10 })));
          if (it.groups.length > 2) box.appendChild(btn('Remove this group', 'chip', function () { it.groups.splice(gi, 1); changed(); drawForm(); }));
          f.appendChild(box);
        });
        if (it.groups.length < 4) f.appendChild(btn('+ Add a group', 'chip', function () { it.groups.push({ name: '', items: [''] }); changed(); drawForm(); }));
        break;
    }
  }
  /* annotation codes: one per row, symbol + name + hint */
  function codesEd(it) {
    var box = document.createElement('div'); box.className = 'field';
    box.innerHTML = '<span>Annotation codes</span><div class="pair-hd code-hd"><span>Mark</span><span>Name</span><span>What it means</span><span></span></div>';
    var list = document.createElement('div'); list.className = 'list-ed'; box.appendChild(list);
    function draw() {
      list.innerHTML = '';
      it.codes.forEach(function (c, i) {
        var row = document.createElement('div'); row.className = 'li code-row';
        [['k', 3, 'C'], ['name', 30, 'Claim'], ['hint', 160, 'What students mark with it']].forEach(function (f) {
          var inp = document.createElement('input'); inp.type = 'text'; inp.value = c[f[0]] || ''; inp.maxLength = f[1]; inp.placeholder = f[2];
          inp.addEventListener('input', function () { c[f[0]] = inp.value; changed(); });
          row.appendChild(inp);
        });
        var x = btn('✕', 'x', function () { if (it.codes.length > 2) { it.codes.splice(i, 1); draw(); changed(); } });
        x.setAttribute('aria-label', 'Remove code'); row.appendChild(x);
        list.appendChild(row);
      });
      var r = document.createElement('div'); r.className = 'row';
      if (it.codes.length < 8) r.appendChild(btn('+ Add a code', 'chip', function () { it.codes.push({ k: '', name: '', hint: '' }); draw(); changed(); }));
      r.appendChild(btn('Use the course defaults', 'chip', function () { it.codes = C.ANN_CODES.map(function (c) { return { k: c.k, name: c.name, hint: c.hint }; }); draw(); changed(); }));
      list.appendChild(r);
    }
    draw();
    var t = document.createElement('span'); t.className = 'tip'; t.textContent = 'Keep the same codes all term so students can use them from memory on paper.'; box.appendChild(t);
    return box;
  }
  /* the instructor's own annotations: models in Guided, the comparison key in Independent */
  function modelsEd(it) {
    var box = document.createElement('div'); box.className = 'field';
    var lead = { guided: 'shown from the start as worked examples', supported: 'unlocked once students reach the target', independent: 'hidden until students submit, then used for the comparison' }[it.level];
    box.innerHTML = '<span>Your annotations</span><span class="tip"></span>';
    box.querySelector('.tip').textContent = 'Students see these ' + lead + '. Copy the words exactly from the passage so they highlight.';
    var list = document.createElement('div'); list.className = 'list-ed'; box.appendChild(list);
    var ps = C.parasOf(it.passage);
    function draw() {
      list.innerHTML = '';
      it.models.forEach(function (m, i) {
        var g = document.createElement('div'); g.className = 'group-box';
        var row = document.createElement('div'); row.className = 'li';
        var q = document.createElement('input'); q.type = 'text'; q.value = m.q; q.placeholder = 'Words from the passage';
        var ok = document.createElement('span'); ok.className = 'small';
        function chk() { ok.textContent = !m.q ? '' : C.findQuote(ps, m.q) ? '✓ found in ¶' + (C.findQuote(ps, m.q).p + 1) : 'Not found in the passage'; }
        q.addEventListener('input', function () { m.q = q.value; chk(); changed(); });
        var cs = document.createElement('select');
        C.annCodes(it).forEach(function (c) { var o = document.createElement('option'); o.value = c.k; o.textContent = c.k + ' ' + c.name; if (m.code === c.k) o.selected = true; cs.appendChild(o); });
        if (!m.code) m.code = cs.value;
        cs.addEventListener('change', function () { m.code = cs.value; changed(); });
        cs.style.width = 'auto';
        var x = btn('✕', 'x', function () { it.models.splice(i, 1); draw(); changed(); }); x.setAttribute('aria-label', 'Remove annotation');
        row.appendChild(cs); row.appendChild(q); row.appendChild(x);
        var n = document.createElement('input'); n.type = 'text'; n.value = m.note; n.placeholder = 'Your note: what the author is doing and why it matters';
        n.addEventListener('input', function () { m.note = n.value; changed(); });
        g.appendChild(row); g.appendChild(n); g.appendChild(ok); chk();
        list.appendChild(g);
      });
      if (it.models.length < 20) list.appendChild(btn('+ Add an annotation', 'chip', function () { it.models.push({ q: '', code: '', note: '' }); draw(); changed(); }));
    }
    draw(); return box;
  }
  function critEd(it) {
    var box = document.createElement('div'); box.className = 'field';
    box.innerHTML = '<span>Criteria students rate themselves on</span><div class="pair-hd"><span>Criterion</span><span>What it looks like</span><span></span></div>';
    var list = document.createElement('div'); list.className = 'list-ed'; box.appendChild(list);
    function draw() {
      list.innerHTML = '';
      it.criteria.forEach(function (c, i) {
        var row = document.createElement('div'); row.className = 'li';
        [['name', 'Criterion ' + (i + 1)], ['desc', 'What strong work looks like']].forEach(function (f) {
          var inp = document.createElement('input'); inp.type = 'text'; inp.value = c[f[0]]; inp.placeholder = f[1];
          inp.addEventListener('input', function () { c[f[0]] = inp.value; changed(); });
          row.appendChild(inp);
        });
        var x = btn('✕', 'x', function () { if (it.criteria.length > 1) { it.criteria.splice(i, 1); draw(); changed(); } }); x.setAttribute('aria-label', 'Remove criterion');
        row.appendChild(x); list.appendChild(row);
      });
      if (it.criteria.length < 8) list.appendChild(btn('+ Add a criterion', 'chip', function () { it.criteria.push({ name: '', desc: '' }); draw(); changed(); }));
    }
    draw(); return box;
  }
  /* split one annotate card into Guided, Supported, Independent cards across the passage */
  function releaseSet(it) {
    var ps = C.parasOf(it.passage);
    if (ps.length < 3) { alertBox('Add at least three paragraphs to the passage first, so each stage gets its own section.'); return; }
    var n = ps.length, cut1 = Math.max(1, Math.round(n / 3)), cut2 = Math.max(cut1 + 1, Math.round(n * 2 / 3));
    var parts = [ps.slice(0, cut1), ps.slice(cut1, cut2), ps.slice(cut2)];
    var lv = ['guided', 'supported', 'independent'], names = ['Guided Annotation', 'Supported Annotation', 'Independent Annotation'];
    var cards = parts.map(function (p, k) {
      var c = C.clean({ items: [it] }).items[0]; c.id = C.uid(); c.passage = p.join('\n'); c.level = lv[k]; c.section = names[k];
      c.target = Math.max(2, Math.round((it.target || 6) / 2));
      c.models = it.models.filter(function (m) { return m.q && C.findQuote(p, m.q); });
      c.prompt = ['Study the model annotations, then annotate paragraphs ' + (cut1 > 1 ? '1 to ' + cut1 : '1') + ' yourself.', 'Annotate with stems for support. Your instructor’s annotations unlock at the target.', 'Annotate on your own. When you submit, compare your reading with your instructor’s.'][k];
      return c;
    });
    L.items.splice.apply(L.items, [cur, 1].concat(cards));
    changed(); drawForm();
    draftNote = 'Made three annotation cards that fade support across the passage. Check each one, and add your own annotations to the Independent card so students have something to compare with.';
    drawIssues();
  }
  function alertBox(t) { var b = $('dlgBody'); b.innerHTML = '<h2>One more step</h2>'; var p = document.createElement('p'); p.textContent = t; b.appendChild(p); b.appendChild(btn('OK', 'btn primary', function () { $('dlg').close(); })); $('dlg').showModal(); }
  async function openPaper(it) {
    var code = await C.encode(L);
    var url = 'paper.html#L=' + code + (it ? '&i=' + it.id : '');
    var w = window.open(url, '_blank');
    if (!w) location.href = url;
  }
  $('paperBtn').addEventListener('click', function () { saveNow(); openPaper(null); });

  function pairsEd(it) {
    var box = document.createElement('div'); box.className = 'field';
    box.innerHTML = '<span>Pairs</span><div class="pair-hd"><span>Term or left side</span><span>Its match</span><span></span></div>';
    var list = document.createElement('div'); list.className = 'list-ed'; box.appendChild(list);
    function draw() {
      list.innerHTML = '';
      it.pairs.forEach(function (p, i) {
        var row = document.createElement('div'); row.className = 'li';
        [0, 1].forEach(function (k) {
          var inp = document.createElement('input'); inp.type = 'text'; inp.value = p[k]; inp.placeholder = k ? 'Meaning ' + (i + 1) : 'Term ' + (i + 1);
          inp.addEventListener('input', function () { p[k] = inp.value; changed(); });
          row.appendChild(inp);
        });
        var x = btn('✕', 'x', function () { if (it.pairs.length > 2) { it.pairs.splice(i, 1); draw(); changed(); } });
        x.setAttribute('aria-label', 'Remove pair'); row.appendChild(x);
        list.appendChild(row);
      });
      if (it.pairs.length < 10) list.appendChild(btn('+ Add a pair', 'chip', function () { it.pairs.push(['', '']); draw(); changed(); }));
    }
    draw(); return box;
  }
  function move(d) {
    var j = cur + d; if (j < 0 || j >= L.items.length) return;
    var t = L.items[cur]; L.items[cur] = L.items[j]; L.items[j] = t; cur = j; changed();
  }
  var draftNote = '';
  function drawIssues() {
    var box = $('issues'); box.innerHTML = '';
    if (draftNote) {
      var n = document.createElement('div'); n.className = 'feedback show ' + (/very little/.test(draftNote) ? 'try' : 'good'); n.style.marginBottom = '6px';
      n.textContent = draftNote + ' ';
      n.appendChild(btn('OK', 'chip', function () { draftNote = ''; drawIssues(); }));
      box.appendChild(n);
    }
    C.problems(L).slice(0, 5).forEach(function (p) { var d = document.createElement('div'); d.className = 'feedback try'; d.style.marginBottom = '6px'; d.textContent = p; box.appendChild(d); });
  }

  /* ---------- live preview ---------- */
  var pvReady = false;
  window.addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'preview-ready') { pvReady = true; pushPreview(); } });
  var pvTimer = null;
  function pushPreview() {
    clearTimeout(pvTimer);
    pvTimer = setTimeout(function () {
      if (!pvReady || !L) return;
      var it = L.items[cur];
      var shown = C.shareable(L).items;
      var at = it ? shown.findIndex(function (x) { return x.id === it.id; }) : -1;
      $('pv').contentWindow.postMessage({ type: 'lesson-preview', lesson: L, at: at }, location.origin);
    }, 250);
  }

  /* settings */
  $('settingsBtn').addEventListener('click', function () {
    var b = $('dlgBody'); b.innerHTML = '<h2>Lesson settings</h2>';
    var g = document.createElement('select');
    ['', '100-level', '200-level', '300-level', '400-level', 'Graduate'].forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v || 'Any'; if (L.grade === v) o.selected = true; g.appendChild(o); });
    g.addEventListener('change', function () { L.grade = g.value; changed(); });
    b.appendChild(field('Course', 'Shown above the title, like EDUC 210: Foundations of Learning and Instruction.', text(L, 'subject', 0)));
    b.appendChild(field('Learning objective (shown on the first screen)', 'Write it the way students should read it, like "I can explain…".', text(L, 'objective', 3)));
    b.appendChild(field('Course level', '', g));
    if (!L.points) L.points = 10;
    b.appendChild(field('Canvas points', 'Points for the Canvas assignment. The lesson score (%) is scaled to this.', num(L, 'points', 1, 1000)));
    b.appendChild(field('Tries on scored activities', 'Concept Check, Term Match, Cloze, Sequence, Categorize.', num(L, 'tries', 1, 5)));
    var zone = document.createElement('div'); zone.className = 'danger';
    zone.innerHTML = '<b>Start over</b><span class="small">Removes every card in this lesson but keeps its title, goal, look, and badges.</span>';
    var wipe = btn('Remove all cards', 'btn small', function () {
      if (wipe.dataset.sure !== '1') { wipe.dataset.sure = '1'; wipe.textContent = 'Really remove all ' + L.items.length + ' cards?'; wipe.classList.add('orange'); return; }
      var s0 = C.newItem('slide'); s0.title = L.title; L.items = [s0]; cur = 0; mode = 'card';
      $('dlg').close(); changed(); drawForm();
    });
    zone.appendChild(wipe);
    b.appendChild(zone);
    var close = btn('Done', 'btn primary', function () { $('dlg').close(); drawForm(); });
    b.appendChild(close);
    $('dlg').showModal();
  });

  /* try it as a student in a new tab */
  $('previewBtn').addEventListener('click', async function () {
    var code = await C.encode(L);
    var w = window.open('play.html#L=' + code, '_blank');
    if (!w) location.href = 'play.html#L=' + code;
  });

  /* share */
  $('shareBtn').addEventListener('click', async function () {
    saveNow();
    if (DL) { addToCanvas(L); return; }
    var code = await C.encode(L), url = new URL('play.html#L=' + code, location.href).href;
    var probs = C.problems(L);
    var b = $('dlgBody'); b.innerHTML = '<h2>Share to Canvas</h2>';
    if (probs.length) {
      var w = document.createElement('div'); w.className = 'feedback show try';
      w.textContent = probs.length + ' card' + (probs.length === 1 ? ' is' : 's are') + ' not finished, so students will skip ' + (probs.length === 1 ? 'it' : 'them') + '.';
      b.appendChild(w);
    }
    if (server.lti) {
      b.insertAdjacentHTML('beforeend',
        '<p><b>Graded (recommended):</b> in Canvas, make an assignment with <b>Submission type: External Tool</b>, click <b>Find</b>, choose <b>Lesson Lab</b>, and pick this lesson. Scores go to the gradebook when students turn in.</p>');
    } else {
      b.insertAdjacentHTML('beforeend', '<div class="feedback show try"><b>How students turn in work:</b> post this link in a Canvas assignment set to accept file uploads. When students finish, they type their name and tap <b>Download my work as a PDF</b>, then upload that PDF to the assignment.</div>');
    }
    b.insertAdjacentHTML('beforeend', '<p><b>Student link</b> (also works for a Canvas page, module link, or announcement):</p>');
    b.appendChild(copyBox(url));
    b.insertAdjacentHTML('beforeend', '<p><b>Embed on a Canvas page</b> (Edit page, then the <code>&lt;/&gt;</code> HTML editor, paste):</p>');
    b.appendChild(copyBox('<iframe src="' + url + '" width="100%" height="760" style="border:0" allow="fullscreen" title="' + esc(L.title) + '"></iframe>', true));
    var rec = load('lessonlab:reading:' + lessonId, null);
    if (rec && rec.d && RD) {
      var o2 = Object.assign({}, rec.o, { title: L.title, lessonUrl: url });
      var page = RD.toPage(rec.d, rec.text, o2, L.theme);
      b.insertAdjacentHTML('beforeend', '<p><b>Canvas page version</b> (tabs for Introduction, Vocabulary, Reading, and Close Reading, in Lexend, with this lesson as a Practice tab). Edit a Canvas page, open the <code>&lt;/&gt;</code> HTML editor, and paste:</p>');
      b.appendChild(copyBox(page, true));
    }
    var row = document.createElement('div'); row.className = 'row';
    if (page) row.appendChild(btn('⬇ Download Canvas page', 'btn small', function () { download(L.title.replace(/[^\w -]+/g, '').slice(0, 60) + ' - Canvas page.html', page); }));
    row.appendChild(btn('⬇ Download lesson file', 'btn small', function () { download(L.title.replace(/[^\w -]+/g, '').slice(0, 60) + '.lesson.json', JSON.stringify(L, null, 1)); }));
    row.appendChild(document.createElement('span')).className = 'spacer';
    row.appendChild(btn('Done', 'btn primary', function () { $('dlg').close(); }));
    b.appendChild(row);
    if (url.length > 7000) b.insertAdjacentHTML('beforeend', '<p class="small">This lesson makes a long link. It works, but very long lessons may be easier to split in two.</p>');
    $('dlg').showModal();
  });
  function copyBox(value, area) {
    var w = document.createElement('div'); w.className = 'copy';
    var i = document.createElement(area ? 'textarea' : 'input'); i.readOnly = true; i.value = value; if (area) i.rows = 3;
    var c = btn('Copy', 'btn small orange', function () {
      i.select();
      (navigator.clipboard ? navigator.clipboard.writeText(value) : Promise.reject()).catch(function () { document.execCommand('copy'); });
      c.textContent = 'Copied ✓'; setTimeout(function () { c.textContent = 'Copy'; }, 1500);
    });
    w.appendChild(i); w.appendChild(c); return w;
  }

  /* ---------- Canvas assignment picker (LTI deep linking) ---------- */
  async function addToCanvas(lesson) {
    var probs = C.problems(lesson);
    if (!C.shareable(lesson).items.length) { alert('This lesson has no finished cards yet.'); return; }
    if (probs.length && !confirm(probs.length + ' card(s) are not finished, so students will skip them. Add the lesson anyway?')) return;
    try {
      var code = await C.encode(lesson);
      var r = await fetch('api/lti/deeplink', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dl: DL, code: code, title: lesson.title, points: lesson.points || 10 }) });
      var data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Canvas link failed.');
      var f = document.createElement('form'); f.method = 'POST'; f.action = data.action;
      var i = document.createElement('input'); i.type = 'hidden'; i.name = 'JWT'; i.value = data.jwt; f.appendChild(i);
      document.body.appendChild(f); f.submit();
    } catch (e) { alert('Could not add it to Canvas: ' + e.message + ' Close this window and click Find again.'); }
  }
  if (DL) {
    document.body.classList.add('picking');
    var bar = document.createElement('div'); bar.className = 'dl-bar';
    bar.innerHTML = '<b>Pick a lesson for your Canvas assignment.</b> Open or make one, then press <b>Add to Canvas</b>. Scores go to the gradebook when students turn in. ' +
      '<a href="/wordup/teacher.html?dl=' + encodeURIComponent(DL) + '"><b>Or make vocabulary games instead →</b></a>';
    document.querySelector('.bhead').after(bar);
    $('shareBtn').textContent = 'Add to Canvas ✓';
  }

  /* "Edit a copy" from the teacher view of a Canvas lesson */
  var imp = (location.hash.match(/import=([^&]+)/) || [])[1];
  if (imp) {
    history.replaceState(null, '', location.pathname + location.search);
    C.decode(imp).then(function (l) { openLesson(l); }).catch(function () { showStart(); });
  } else showStart();
})();
