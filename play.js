/* Student player: self-paced lessons.
 * Lesson comes from the link (#L=...), from the builder's preview (postMessage), or from
 * a Canvas launch (?ctx=... signed by the server, which also carries grade pass-back info).
 * Progress autosaves in this browser. "Turn in" sends the score to Canvas when launched from Canvas.
 */
(function () {
  'use strict';
  var C = window.LessonCore, app = document.getElementById('app');
  var params = new URLSearchParams(location.search);
  var preview = params.get('preview') === '1';
  var ctx = params.get('ctx') || '';
  var teacher = params.get('teacher') === '1';
  if (teacher) preview = false;
  var L = null, code = '', state = null, at = -1, key = '';

  function store(k, v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null');
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v));
    } catch (e) { return null; }
  }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function save() { if (!preview) store(key, state); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  var esc = C.esc;

  async function boot() {
    try {
      if (preview) {
        window.addEventListener('message', function (ev) {
          if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'lesson-preview') return;
          L = C.shareable(ev.data.lesson); C.applyTheme(L.theme);
          state = { started: Date.now(), at: 0, results: {} };
          var go = typeof ev.data.at === 'number' ? ev.data.at : -1;
          if (go >= 0) show(Math.min(go, L.items.length - 1)); else startScreen();
        });
        if (window.parent !== window) window.parent.postMessage({ type: 'preview-ready' }, location.origin);
        return;
      }
      code = (location.hash.match(/L=([^&]+)/) || [])[1] || '';
      if (!code) throw new Error('no lesson');
      L = await C.decode(code); C.applyTheme(L.theme);
      key = 'lesson:' + hash(code + '|' + (params.get('u') || ''));
      state = store(key) || { started: Date.now(), at: 0, results: {} };
      document.title = L.title;
      if (state.turnedIn || Object.keys(state.results).length) show(state.at || 0); else startScreen();
    } catch (e) {
      app.innerHTML = '<div class="card start"><h1>Lesson not found</h1><p>This link looks incomplete. Return to Canvas and open the lesson again, or ask your instructor for a new link.</p></div>';
    }
  }

  /* ---------- badges + XP (when the teacher turns the game on) ---------- */
  var G = window.LessonGame;
  function gameOn() { return !!(G && L.game && L.game.on); }
  function checkBadges() {
    if (!gameOn()) return;
    var got = G.earned(L, state), seen = state.badges || (state.badges = {}), fresh = [];
    G.all(L).forEach(function (b) { if (got[b.id] && !seen[b.id]) { seen[b.id] = Date.now(); fresh.push(b); } });
    if (!fresh.length) return;
    save();
    if (!preview) {
      try {
        var tro = JSON.parse(localStorage.getItem('lessonlab:trophies') || '[]');
        fresh.forEach(function (b) { tro.push({ lesson: L.title, emoji: b.emoji, name: b.name, at: Date.now() }); });
        localStorage.setItem('lessonlab:trophies', JSON.stringify(tro.slice(-500)));
      } catch (e) {}
    }
    if (fresh.length > 2) toast({ emoji: fresh.map(function (b) { return b.emoji; }).join(''), name: fresh.length + ' new badges!' });
    else fresh.forEach(function (b, i) { setTimeout(function () { toast(b); }, i * 1700); });
    if (ctx && !preview && !teacher) {
      fetch('api/trophies', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ctx: ctx, action: 'add', lesson: L.title, badges: fresh.map(function (b) { return { id: b.id, emoji: b.emoji, name: b.name }; }) }) }).catch(function () {});
    }
  }
  function fxSet() { return window.LessonFx ? window.LessonFx.clean(L.fx) : null; }
  function fx(which, from) {
    var f = fxSet();
    if (!f) { if (which !== 'badge') confetti(); return; }
    if (!f.on) return;
    window.LessonFx.burst(f[which], { from: from, size: f.size, emoji: f.emoji });
  }
  function ambientNow() {
    var f = fxSet(); if (!f) return;
    window.LessonFx.ambient(f.on && !document.body.classList.contains('focus') ? f.ambient : 'none');
  }
  function toast(b) {
    [].forEach.call(document.querySelectorAll('.badge-toast'), function (x) { x.remove(); });
    var t = el('<div class="badge-toast" role="status"><span class="bt-emoji"></span><span><small>Badge unlocked!</small><b></b></span></div>');
    t.querySelector('.bt-emoji').textContent = b.emoji; t.querySelector('b').textContent = b.name;
    document.body.appendChild(t);
    fx('badge', t.querySelector('.bt-emoji'));
    setTimeout(function () { t.classList.add('out'); }, 2600);
    setTimeout(function () { t.remove(); }, 3200);
  }
  function shelf(showLocked) {
    var got = state.badges || {}, list = G.all(L);
    var w = el('<div class="shelf"></div>');
    list.forEach(function (b) {
      if (!got[b.id] && !showLocked) return;
      var d = el('<div class="badge' + (got[b.id] ? ' got' : '') + '"><span class="b-emoji"></span><b></b><small></small></div>');
      d.querySelector('.b-emoji').textContent = got[b.id] ? b.emoji : '🔒';
      d.querySelector('b').textContent = b.name; d.querySelector('small').textContent = b.how;
      w.appendChild(d);
    });
    return w;
  }
  async function trophyCase() {
    var tro = []; try { tro = JSON.parse(localStorage.getItem('lessonlab:trophies') || '[]'); } catch (e) {}
    var everywhere = false;
    if (ctx && !preview) {
      try {
        var r = await fetch('api/trophies', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ctx: ctx, action: 'list' }) });
        var d = await r.json();
        if (r.ok && d.trophies) { tro = d.trophies.slice().reverse(); everywhere = true; }
      } catch (e) {}
    }
    var s = el('<section class="card start"><div class="big-emoji">🏆</div><h1>My trophy case</h1><p class="small"></p></section>');
    s.querySelector('.small').textContent = everywhere ? 'Every badge you have earned in Lesson Lab lessons, on any device.' : 'Badges you earned in Lesson Lab lessons on this device.';
    if (!tro.length) s.appendChild(el('<p>No badges yet. Finish activities to earn some!</p>'));
    var w = el('<div class="shelf"></div>');
    tro.slice().reverse().forEach(function (x) {
      var d = el('<div class="badge got"><span class="b-emoji"></span><b></b><small></small></div>');
      d.querySelector('.b-emoji').textContent = x.emoji; d.querySelector('b').textContent = x.name;
      d.querySelector('small').textContent = x.lesson + ' · ' + new Date(x.at).toLocaleDateString();
      w.appendChild(d);
    });
    s.appendChild(w);
    var back = el('<button class="btn" type="button">← Back</button>');
    back.addEventListener('click', finishScreen);
    s.appendChild(back);
    app.innerHTML = ''; app.appendChild(s);
  }

  /* printable paper version of an annotation card (or the whole lesson) */
  async function openPaper(it) {
    var c = code || await C.encode(L);
    var url = 'paper.html#L=' + c + (it ? '&i=' + it.id : '');
    var w = window.open(url, '_blank');
    if (!w) location.href = url;
  }

  function asks() { return L.items.filter(function (it) { return it.type !== 'slide'; }).length; }
  function minutes() {
    var m = 0;
    L.items.forEach(function (it) { m += { slide: 1, poll: 0.5, check: 1, open: 4, draw: 3, match: 2, blanks: 2, order: 2, sort: 2, annotate: 10, coach: 8, reflect: 5 }[it.type] || 1; });
    return Math.max(5, Math.round(m / 5) * 5);
  }

  function startScreen() {
    at = -1; syncFocus();
    var s = el('<section class="card start"></section>');
    s.innerHTML =
      (preview ? '<p class="small">Instructor preview: nothing is saved or turned in.</p>' : '') +
      (teacher ? '<p class="feedback show try">You are viewing this as an instructor. Students turn in from the last screen and their work goes to the gradebook. <a href="index.html#import=' + code + '" target="_blank" rel="noopener">Edit a copy in Lesson Lab</a></p>' : '') +
      (L.theme && L.theme.banner ? '<img class="banner" alt="" src="' + esc(L.theme.banner) + '">' : '') +
      ((L.subject || L.grade) ? '<p class="course-line">' + esc([L.subject, L.grade].filter(Boolean).join(', ')) + '</p>' : '') + '<h1>' + esc(L.title) + '</h1>' +
      (L.objective ? '<div class="goal"><b>Learning objective</b><br>' + C.rich(L.objective) + '</div>' : '') +
      '<div class="stats"><div class="stat"><b>' + L.items.length + '</b>cards</div><div class="stat"><b>' + asks() + '</b>activities</div><div class="stat"><b>~' + minutes() + '</b>minutes</div>' + (gameOn() ? '<div class="stat"><b>' + G.all(L).length + '</b>badges to earn</div>' : '') + '</div>' +
      '<p class="small">Your work saves on this device as you go, so you can stop and come back.</p>';
    if (L.items.some(function (x) { return x.type === 'annotate'; })) {
      s.innerHTML += '<p class="small">Prefer to annotate on paper? <a href="#" id="paperKit">Print the paper kit</a> with the same codes, then log your annotations back in.</p>';
    }
    var b = el('<button class="btn primary" type="button">Begin →</button>');
    b.addEventListener('click', function () { show(0); });
    s.appendChild(b);
    app.innerHTML = ''; app.appendChild(s); if (!preview) b.focus();
    var pk = document.getElementById('paperKit'); if (pk) pk.addEventListener('click', function (e) { e.preventDefault(); openPaper(null); });
  }

  function show(i) {
    if (!L.items.length) { app.innerHTML = '<div class="card start"><h1>This lesson is empty</h1></div>'; return; }
    at = Math.max(0, Math.min(i, L.items.length - 1));
    state.at = at; save();
    var it = L.items[at];
    if (it.type === 'slide' && !state.results[it.id]) { state.results[it.id] = { done: true, score: 1, at: Date.now() }; save(); setTimeout(checkBadges, 300); }
    app.innerHTML = '';
    var band = el('<header class="band"><div class="band-row"><span class="ltitle"></span><span class="spacer"></span></div></header>');
    band.querySelector('.ltitle').textContent = L.title;
    var foc = el('<button class="band-btn" type="button" aria-pressed="false" title="Hide everything but this card (F)">Focus</button>');
    foc.addEventListener('click', toggleFocus);
    var fin = el('<button class="band-btn sun" type="button">' + (state.turnedIn ? '✓ Turned in' : 'Finish') + '</button>');
    fin.addEventListener('click', finishScreen);
    band.firstChild.appendChild(foc); band.firstChild.appendChild(fin);
    band.appendChild(trail());
    band.appendChild(el('<div class="band-meta"><span class="counter"></span><span class="stars"></span></div>'));
    app.appendChild(band);
    syncFocus();
    var card = el('<section class="card stage" data-type="' + it.type + '"></section>');
    if (it.section) card.appendChild(el('<div class="section-tag">' + esc(it.section) + '</div>'));
    card.appendChild(C.render(it, L, state.results[it.id], {
      onResult: function (r) {
        if (state.turnedIn && !preview) return;
        var old = state.results[it.id];
        r.at = Date.now();
        if (old && old.done && C.isGraded(it)) return; // graded cards lock after done
        state.results[it.id] = r; save(); refreshNav(); checkBadges();
      },
      celebrate: function (from) { fx('right', from); },
      results: state.results,
      paper: openPaper
    }));
    if (state.turnedIn && !preview) card.appendChild(el('<p class="small">You already turned this lesson in, so changes here are not sent.</p>'));
    app.appendChild(card);
    if (window.LessonFx) window.LessonFx.enter(card, fxSet());
    ambientNow();
    var nav = el('<div class="navbar"></div>');
    var back = el('<button class="btn" type="button">← Back</button>');
    back.disabled = at === 0;
    back.addEventListener('click', function () { show(at - 1); });
    var count = el('<span class="spacer"></span>');
    var next = el('<button class="btn blue" type="button" id="next"></button>');
    next.addEventListener('click', function () { if (at === L.items.length - 1) finishScreen(); else show(at + 1); });
    nav.appendChild(back); nav.appendChild(count); nav.appendChild(next);
    app.appendChild(nav);
    refreshNav();
    var h = card.querySelector('h2'); if (h) { h.tabIndex = -1; if (!preview) h.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }

  function refreshNav() {
    var it = L.items[at], next = document.getElementById('next');
    if (!next) return;
    var r = state.results[it.id];
    var needs = it.type !== 'slide' && !(r && r.done) && !state.turnedIn;
    next.textContent = at === L.items.length - 1 ? 'Finish' : (needs ? 'Skip for now →' : 'Next →');
    next.className = 'btn ' + (needs ? '' : 'blue');
    var t = document.querySelector('.trail');
    if (t) t.replaceWith(trail());
    var c = document.querySelector('.band .counter');
    if (c) c.textContent = 'Card ' + (at + 1) + ' of ' + L.items.length;
    var sc = C.scoreLesson(L, state), st = document.querySelector('.band .stars');
    if (st) st.textContent = sc.answered + ' of ' + sc.asks + ' activities complete';
    if (st && gameOn()) st.textContent = (L.game.xp ? '⚡ ' + G.xp(L, state) + ' XP · ' : '') + '🏅 ' + Object.keys(state.badges || {}).length + ' of ' + G.all(L).length + ' badges · ⭐ ' + sc.answered + '/' + sc.asks;
  }

  function trail() {
    var t = el('<nav class="trail" aria-label="Lesson progress"></nav>');
    L.items.forEach(function (it, i) {
      var r = state.results[it.id];
      var b = el('<button type="button"></button>');
      b.className = (it.type === 'slide' ? 'slide ' : '') + (r && r.done ? 'done ' : r ? 'part ' : '') + (i === at ? 'here' : '');
      b.setAttribute('aria-label', 'Card ' + (i + 1) + ', ' + C.TYPES[it.type].label + (r && r.done ? ', done' : ''));
      b.title = (i + 1) + '. ' + C.TYPES[it.type].label;
      if (i === at) b.setAttribute('aria-current', 'step');
      b.addEventListener('click', function () { show(i); });
      t.appendChild(b);
    });
    return t;
  }

  /* Focus mode: dim everything but the current card */
  var focusOn = false;
  try { focusOn = localStorage.getItem('lesson:focus') === '1'; } catch (e) {}
  function toggleFocus() {
    focusOn = !focusOn;
    try { localStorage.setItem('lesson:focus', focusOn ? '1' : '0'); } catch (e) {}
    syncFocus();
  }
  function syncFocus() {
    document.body.classList.toggle('focus', focusOn && at >= 0);
    var b = document.querySelector('.band-btn[aria-pressed]');
    if (b) { b.setAttribute('aria-pressed', String(focusOn)); b.textContent = focusOn ? 'Focus on' : 'Focus'; }
    ambientNow();
  }
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'f' || e.key === 'F') && at >= 0 && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.metaKey && !e.ctrlKey) toggleFocus();
  });

  function finishScreen() {
    at = -1; syncFocus();
    var sc = C.scoreLesson(L, state);
    var missing = L.items.map(function (it, i) { return { it: it, i: i }; }).filter(function (x) {
      var r = state.results[x.it.id]; return x.it.type !== 'slide' && !(r && r.done);
    });
    var s = el('<section class="card start"></section>');
    s.innerHTML = (preview ? '<p class="small">Instructor preview: nothing is saved or turned in.</p>' : '') +
      '<h1>' + (missing.length ? 'Not quite finished' : 'Lesson complete') + '</h1>' +
      '<div class="stats"><div class="stat"><b>' + sc.pct + '%</b>score</div><div class="stat"><b>' + sc.answered + '/' + sc.asks + '</b>activities complete</div></div>';
    if (missing.length) {
      var ul = el('<div><p>You still have ' + missing.length + ' activit' + (missing.length === 1 ? 'y' : 'ies') + ' to do:</p><div class="row" style="justify-content:center"></div></div>');
      missing.forEach(function (x) {
        var b = el('<button class="chip" type="button"></button>');
        b.textContent = (x.i + 1) + '. ' + C.TYPES[x.it.type].label;
        b.addEventListener('click', function () { show(x.i); });
        ul.querySelector('.row').appendChild(b);
      });
      s.appendChild(ul);
    }
    var msg = el('<div class="feedback" role="status"></div>');
    var row = el('<div class="row" style="justify-content:center;margin-top:16px"></div>');
    var backBtn = el('<button class="btn" type="button">← Back to the lesson</button>');
    backBtn.addEventListener('click', function () { show(missing.length ? missing[0].i : 0); });
    row.appendChild(backBtn);
    if (state.turnedIn && !preview) {
      msg.className = 'feedback show good';
      msg.innerHTML = '✓ Turned in ' + new Date(state.turnedIn).toLocaleString() + '. Your score went to Canvas.';
    } else if (ctx) {
      var tin = el('<button class="btn primary" type="button">' + (missing.length ? 'Turn in anyway' : 'Turn in ✓') + '</button>');
      tin.addEventListener('click', function () { turnIn(tin, msg, sc); });
      row.appendChild(tin);
    }
    if (!ctx || teacher) {
      var sub = el('<div class="pdf-submit"><h2>Submit your work to Canvas</h2><p class="small">Download a PDF of everything you did in this lesson, then upload it to the Canvas assignment.</p>' +
        '<label class="field" for="pdfName"><span>Your name, as it appears in Canvas</span><input id="pdfName" class="text" autocomplete="name"></label>' +
        '<ol class="small pdf-steps"><li>Download the PDF.</li><li>Open the assignment in Canvas and choose <b>Start Assignment</b>.</li><li>Upload the PDF and submit.</li></ol></div>');
      var nm = sub.querySelector('#pdfName'); nm.value = state.name || '';
      nm.addEventListener('input', function () { state.name = nm.value; save(); });
      var dl = el('<button class="btn primary" type="button">Download my work as a PDF</button>');
      dl.addEventListener('click', function () {
        if (!nm.value.trim()) { msg.className = 'feedback show try'; msg.textContent = 'Type your name first so your instructor knows whose work it is.'; nm.focus(); return; }
        if (missing.length && dl.dataset.sure !== '1') { dl.dataset.sure = '1'; dl.textContent = 'Download anyway (' + missing.length + ' not done)'; msg.className = 'feedback show try'; msg.textContent = 'You still have ' + missing.length + ' activit' + (missing.length === 1 ? 'y' : 'ies') + ' to finish. Go back, or download anyway.'; return; }
        makePdf(nm.value.trim(), dl, msg);
      });
      sub.appendChild(dl);
      if (state.pdfAt) sub.appendChild(el('<p class="small">Last downloaded ' + esc(new Date(state.pdfAt).toLocaleString()) + '. Download again if you changed anything.</p>'));
      s.appendChild(sub);
    }
    var pr = el('<button class="btn" type="button">Print</button>');
    pr.addEventListener('click', printCopy);
    row.appendChild(pr);
    var redo = el('<button class="btn" type="button">↺ Start over</button>');
    redo.addEventListener('click', function () {
      if (redo.dataset.sure !== '1') { redo.dataset.sure = '1'; redo.textContent = state.turnedIn ? 'Clear my answers? Turning in again replaces your score' : 'Clear all my answers?'; redo.classList.add('orange'); return; }
      state = { started: Date.now(), at: 0, results: {} }; save(); startScreen();
    });
    row.appendChild(redo);
    if (gameOn()) {
      checkBadges();
      var gb = el('<div class="game-sum"><h2></h2></div>');
      gb.querySelector('h2').textContent = (L.game.xp ? '⚡ ' + G.xp(L, state) + ' XP · ' : '') + '🏅 ' + Object.keys(state.badges || {}).length + ' of ' + G.all(L).length + ' badges';
      gb.appendChild(shelf(true));
      var tc = el('<button class="btn small" type="button">🏆 My trophy case</button>');
      tc.addEventListener('click', trophyCase);
      gb.appendChild(tc);
      s.appendChild(gb);
    }
    s.appendChild(row); s.appendChild(msg);
    app.innerHTML = ''; app.appendChild(s);
    if (!missing.length && sc.pct >= 70) fx('finish');
  }

  function summary(sc) {
    return {
      title: L.title, pct: sc.pct, earned: sc.earned, possible: sc.possible,
      badges: gameOn() ? G.all(L).filter(function (b) { return (state.badges || {})[b.id]; }).map(function (b) { return b.emoji + ' ' + b.name; }) : [],
      xp: gameOn() && L.game.xp ? G.xp(L, state) : undefined,
      items: L.items.filter(function (it) { return it.type !== 'slide'; }).map(function (it) {
        var r = state.results[it.id];
        return {
          id: it.id, type: it.type, prompt: (it.prompt || '').slice(0, 300), done: !!(r && r.done),
          score: r ? Math.round((C.isGraded(it) ? r.score || 0 : r.done ? 1 : 0) * 100) / 100 : 0,
          tries: r ? r.tries || 0 : 0, answer: C.answerText(it, r).slice(0, 2000),
          image: it.type === 'draw' && r && r.answer ? r.answer : undefined
        };
      })
    };
  }

  async function turnIn(btn, msg, sc) {
    if (preview || teacher) { msg.className = 'feedback show try'; msg.textContent = 'Preview only: when a student presses this, their work and score go to the Canvas gradebook.'; return; }
    if (!ctx) {
      msg.className = 'feedback show try';
      msg.innerHTML = 'Use <b>Download my work as a PDF</b> above and upload the file to your Canvas assignment.';
      return;
    }
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      var res = await fetch('api/turnin', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ctx: ctx, lesson: code, result: summary(sc) })
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || 'Canvas did not accept it (' + res.status + ').');
      state.turnedIn = Date.now(); save();
      fx('finish');
      finishScreen();
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Try again';
      msg.className = 'feedback show bad';
      msg.textContent = 'Could not turn it in: ' + e.message + ' Your work is still saved here.';
    }
  }

  /* ---------- PDF of the student's work, to upload to a Canvas assignment ---------- */
  var JSPDF_URLS = ['vendor/jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
  function loadScript(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src;
      s.onload = function () { window.jspdf ? ok(window.jspdf.jsPDF) : no(new Error('PDF tool did not load')); };
      s.onerror = function () { no(new Error('PDF tool could not load. Check your connection and try again.')); };
      document.head.appendChild(s);
    });
  }
  function loadJsPdf() {
    if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
    return loadScript(JSPDF_URLS[0]).catch(function () { return loadScript(JSPDF_URLS[1]); });
  }
  /* the built-in PDF fonts cover Western European text; swap the few symbols they lack */
  function pdfText(s) {
    return String(s == null ? '' : s).replace(/→/g, '->').replace(/[✓✔]/g, 'v').replace(/[–—]/g, '-').replace(/¶/g, 'Para. ')
      .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF‘’“”…•]/g, '');
  }
  async function makePdf(name, btn, msg) {
    var old = btn.textContent; btn.disabled = true; btn.textContent = 'Making your PDF…';
    try {
      var JsPDF = await loadJsPdf();
      var doc = new JsPDF({ unit: 'pt', format: 'letter' }), W = 612, M = 56, y = M, maxW = W - M * 2;
      var sc = C.scoreLesson(L, state), navy = [19, 41, 75], gold = [184, 144, 42], grey = [88, 99, 119];
      function page() { doc.addPage(); y = M; }
      function need(hgt) { if (y + hgt > 792 - M) page(); }
      function para(t, o) {
        o = o || {}; doc.setFont(o.font || 'helvetica', o.style || 'normal'); doc.setFontSize(o.size || 11); doc.setTextColor.apply(doc, o.color || [20, 33, 61]);
        var lh = (o.size || 11) * 1.4;
        doc.splitTextToSize(pdfText(t), maxW - (o.indent || 0)).forEach(function (ln) { need(lh); doc.text(ln, M + (o.indent || 0), y + (o.size || 11)); y += lh; });
        y += o.after == null ? 4 : o.after;
      }
      // header
      doc.setFillColor.apply(doc, navy); doc.rect(0, 0, W, 6, 'F'); doc.setFillColor.apply(doc, gold); doc.rect(0, 6, W, 2, 'F');
      if (L.subject || L.grade) para([L.subject, L.grade].filter(Boolean).join(', '), { size: 10, style: 'bold', color: gold, after: 2 });
      para(L.title, { font: 'times', style: 'bold', size: 20, after: 6 });
      para('Student: ' + (name || '(name not entered)'), { size: 11, style: 'bold', after: 0 });
      para('Submitted from Lesson Lab: ' + new Date().toLocaleString(), { size: 10, color: grey, after: 0 });
      para('Score on scored items: ' + sc.pct + '%    Activities complete: ' + sc.answered + ' of ' + sc.asks, { size: 10, color: grey, after: 10 });
      doc.setDrawColor(201, 208, 220); doc.line(M, y, W - M, y); y += 14;
      var n = 0;
      L.items.forEach(function (it) {
        if (it.type === 'slide') return;
        n++;
        var r = state.results[it.id], ans = C.answerText(it, r);
        need(60);
        para(n + '. ' + C.TYPES[it.type].label + (it.section ? '  |  ' + it.section : ''), { size: 9, style: 'bold', color: gold, after: 1 });
        para(String(it.prompt || '').replace(/\*+/g, ''), { font: 'times', style: 'bold', size: 12.5, after: 3 });
        if (r && r.done && C.isGraded(it)) para('Score: ' + Math.round((r.score || 0) * 100) + '%' + (r.tries > 1 ? ' after ' + r.tries + ' tries' : ''), { size: 9.5, color: grey, after: 2 });
        if (it.type === 'draw' && r && r.answer) {
          need(190);
          try { doc.addImage(r.answer, 'PNG', M, y, 315, 182); y += 192; } catch (e) { para('(drawing could not be added)', { size: 10, color: grey }); }
        } else if (!ans) para('Not answered.', { size: 10.5, style: 'italic', color: grey });
        else String(ans).split('\n').forEach(function (ln, k) { para(ln, { size: 10.5, indent: k && it.type === 'annotate' ? 10 : 0, after: 2 }); });
        y += 10;
      });
      var pages = doc.getNumberOfPages();
      for (var i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(8.5); doc.setTextColor.apply(doc, grey); doc.text(pdfText((name ? name + '  |  ' : '') + L.title).slice(0, 90), M, 792 - 28); doc.text('Page ' + i + ' of ' + pages, W - M, 792 - 28, { align: 'right' }); }
      var file = ((name || 'Student').replace(/[^\w ,.-]+/g, '').trim() + ' - ' + L.title.replace(/[^\w ,.-]+/g, '').trim()).slice(0, 100) + '.pdf';
      doc.save(file);
      state.pdfAt = Date.now(); save();
      msg.className = 'feedback show good';
      msg.innerHTML = '<b>Your PDF is ready:</b> ' + esc(file) + '. Find it in your Downloads, then open the Canvas assignment, choose <b>Start Assignment</b> (or New Attempt), and upload it.';
    } catch (e) {
      msg.className = 'feedback show bad';
      msg.textContent = 'Could not make the PDF: ' + e.message + ' You can use Print instead and choose "Save as PDF".';
    }
    btn.disabled = false; btn.textContent = old;
  }

  function printCopy() {
    var sc = C.scoreLesson(L, state);
    var w = window.open('', '_blank');
    if (!w) return;
    var rows = L.items.map(function (it, i) {
      if (it.type === 'slide') return '';
      var r = state.results[it.id];
      var ans = it.type === 'draw' && r && r.answer ? '<img src="' + r.answer + '" style="max-width:100%;border:1px solid #999">' : '<div style="white-space:pre-wrap">' + esc(C.answerText(it, r) || '(not answered)') + '</div>';
      return '<li><b>' + esc(it.prompt) + '</b>' + ans + '</li>';
    }).join('');
    w.document.write('<!doctype html><title>' + esc(L.title) + '</title><body style="font:16px/1.5 Georgia,serif;color:#14213d;max-width:760px;margin:20px auto;padding:0 16px">' +
      '<h1>' + esc(L.title) + '</h1><p>Score: ' + sc.pct + '% · ' + sc.answered + ' of ' + sc.asks + ' activities done · ' + new Date().toLocaleString() + '</p><ol>' + rows + '</ol>' +
      '<script>setTimeout(function(){print()},300)<\/script></body>');
    w.document.close();
  }

  /* little confetti burst */
  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cv = document.getElementById('confetti'), ctx2 = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight;
    var cols = ['#ff8a3d', '#3aa0ff', '#2fbf71', '#ef476f', '#ffd23f', '#8e6cf0'], ps = [];
    for (var i = 0; i < 90; i++) ps.push({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - .5) * 14, vy: Math.random() * -12 - 2, c: cols[i % 6], r: Math.random() * 6 + 4, a: Math.random() * 6 });
    var t = 0;
    (function frame() {
      ctx2.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += .45; p.a += .2; ctx2.save(); ctx2.translate(p.x, p.y); ctx2.rotate(p.a); ctx2.fillStyle = p.c; ctx2.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * .6); ctx2.restore(); });
      if (++t < 80) requestAnimationFrame(frame); else ctx2.clearRect(0, 0, cv.width, cv.height);
    })();
  }

  boot();
})();
