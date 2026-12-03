/* Printable paper versions of Annotate the Text and Coaching Conference cards.
 * paper.html#L=<lesson code>[&i=<card id>] */
(function () {
  'use strict';
  var C = window.LessonCore, out = document.getElementById('out'), esc = C.esc;
  document.getElementById('printBtn').addEventListener('click', function () { try { window.print(); } catch (e) {} });
  function lines(n) { var h = '<div class="lines">'; for (var i = 0; i < n; i++) h += '<div></div>'; return h + '</div>'; }
  var ORDER = ['guided', 'supported', 'independent'];
  var PAPER_DO = {
    guided: 'Read the model annotations first. Then mark at least {n} passages of your own: underline the words, write the code in the left column, and your note in the right margin. Use a stem if you are stuck.',
    supported: 'Mark at least {n} passages on your own: underline, code in the left column, note in the right margin. Stems are below. Look at your instructor’s annotations only after you have logged yours in the lesson.',
    independent: 'Annotate on your own, with no stems or models. Mark at least {n} passages. Afterward, log them in the lesson to see how your reading compares with your instructor’s.'
  };
  function head(L, kicker, title) {
    return '<div class="top"><div><div class="kicker">' + esc(kicker) + '</div><h1>' + esc(title) + '</h1></div><div class="kicker">' + esc([L.subject, L.grade].filter(Boolean).join(', ')) + '</div></div>' +
      '<div class="who"><span>Name</span><span>Course and section</span><span>Date</span></div>';
  }
  function foot(L, page) { return '<div class="foot"><span>' + esc(L.title) + '</span><span>Lesson Lab paper kit, page ' + page + '</span></div>'; }

  function annotateSheets(L, it, n0) {
    var codes = C.annCodes(it), lv = C.ANN_LEVELS[it.level] ? it.level : 'guided', ps = C.parasOf(it.passage), k = ORDER.indexOf(lv);
    var h = '<section class="sheet flow">' + head(L, (it.section || 'Annotate the Text') + ', ' + C.ANN_LEVELS[lv].label + ' level', it.prompt);
    h += '<div class="lvl">' + ORDER.map(function (o, i) { return '<div class="' + (i === k ? 'on' : i < k ? 'past' : '') + '">' + (i + 1) + '. ' + C.ANN_LEVELS[o].label + '</div>'; }).join('') + '</div>';
    h += '<div class="instr">' + esc(PAPER_DO[lv].replace('{n}', it.target || 5)) + '</div>';
    h += '<div class="cols"><div><h2>Codes</h2><table><tbody>' + codes.map(function (c) { return '<tr><td class="code">' + esc(c.k) + '</td><td><b>' + esc(c.name) + '</b> ' + esc(c.hint) + '</td></tr>'; }).join('') + '</tbody></table></div><div>';
    if (it.lookfors) h += '<h2>Look for</h2><div style="font-size:9.5pt">' + C.rich(it.lookfors) + '</div>';
    if (lv !== 'independent') h += '<h2>Sentence stems</h2><ul class="stems">' + codes.map(function (c) { var s = C.ANN_STEMS[c.name]; return s ? '<li><b>' + esc(c.k) + '</b> ' + esc(s.join(' / ')) + '</li>' : ''; }).join('') + '</ul>';
    if (lv === 'guided' && (it.models || []).some(function (m) { return m.q; })) {
      h += '<h2>Model annotations</h2><ol class="models">' + it.models.filter(function (m) { return m.q; }).map(function (m, i) { var at = C.findQuote(ps, m.q); return '<li><b>M' + (i + 1) + ' ' + esc(m.code) + (at ? ', ¶' + (at.p + 1) : '') + '</b> <q>' + esc(m.q) + '</q>: ' + esc(m.note) + '</li>'; }).join('') + '</ol>';
    }
    h += '</div></div>';
    h += '<div class="passage"><div class="hd">Code</div><div class="hd">Passage</div><div class="hd">Your notes</div>';
    ps.forEach(function (p, i) { h += '<div class="gut">¶' + (i + 1) + '</div><div class="txt">' + esc(p) + '</div><div class="mar"></div>'; });
    h += '</div>' + foot(L, n0) + '</section>';

    var rows = Math.max(12, (it.target || 5) + 4), r = '';
    for (var i = 0; i < rows; i++) r += '<tr><td></td><td></td><td></td><td></td></tr>';
    h += '<section class="sheet">' + head(L, 'Annotation log', 'Bring your paper annotations back on screen');
    h += '<div class="instr">Copy each annotation here as you go. In the lesson, open this card and choose <b>Annotated on paper? Log those annotations here</b>. Enter the paragraph, code, the exact words you marked, and your note. They are highlighted on screen and count toward your target.</div>';
    h += '<table class="log"><thead><tr><th>¶</th><th>Code</th><th>Words I marked (copy exactly)</th><th>My note: what the author is doing and why it matters</th></tr></thead><tbody>' + r + '</tbody></table>';
    if (lv === 'independent') h += '<h2>After you submit online: how did your reading compare?</h2><div class="cmp"><div><b></b>of my instructor’s passages I also marked</div><div><b></b>marked with the same code</div><div><b></b>passages only I marked, to discuss</div></div>';
    h += foot(L, n0 + 1) + '</section>';
    return h;
  }

  function coachSheet(L, it, n0) {
    var levels = it.levels && it.levels.length > 1 ? it.levels : C.COACH_LEVELS, crit = (it.criteria || []).filter(function (c) { return c.name; });
    var h = '<section class="sheet flow">' + head(L, it.section || 'Coaching Conference', it.prompt);
    if (crit.length) {
      h += '<h2>Rate your own work</h2><table class="rate"><thead><tr><th>Criterion</th>' + levels.map(function (l) { return '<th>' + esc(l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        crit.map(function (c) { return '<tr><td><b>' + esc(c.name) + '</b><br><span style="color:#586377">' + esc(c.desc) + '</span><div style="border-bottom:1px solid #c9d0dc;height:.3in;margin-top:2px;font-size:8pt;color:#586377">Evidence:</div></td>' + levels.map(function () { return '<td class="box"></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    }
    (it.reflect || []).filter(Boolean).forEach(function (q) { h += '<h2>' + esc(q) + '</h2>' + lines(3); });
    if (it.goal) h += '<h2>One goal for next time</h2><div class="goalgrid"><div>My goal</div><div>What I will do</div><div>How I will know</div><div>By when</div></div>';
    h += '<h2>My next step</h2><ul class="next">' + C.NEXT_STEPS.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
    h += foot(L, n0) + '</section>';
    return h;
  }

  function reflectSheet(L, it, n0) {
    var box = function (list) { return '<ul class="next">' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; };
    var h = '<section class="sheet flow">' + head(L, it.section || 'Growth Reflection', it.prompt);
    if (it.feel !== false) h += '<h2>How did this session feel?</h2>' + box(C.REFLECT_FEEL);
    if (it.help !== false) h += '<h2>What helped you learn? Check all that apply.</h2><div class="cols"><div>' + box(C.REFLECT_HELP.slice(0, 4)) + '</div><div>' + box(C.REFLECT_HELP.slice(4)) + '</div></div>';
    var qs = it.mode !== 'auto' && (it.own || []).filter(Boolean).length ? it.own.filter(Boolean).slice(0, 3) : C.REFLECT_QS.any.slice(0, Math.max(2, it.nq || 1));
    h += '<h2>Think it through</h2>';
    qs.forEach(function (q) { h += '<p style="margin:8px 0 2px;font-weight:600">' + esc(q) + '</p>' + lines(4); });
    if (it.conf !== false) h += '<h2>How confident are you that you could do this independently now?</h2><table class="rate"><tbody><tr>' + C.REFLECT_CONF.map(function (c, i) { return '<td class="box">' + (i + 1) + ' ' + esc(c[0]) + '<br><small>' + esc(c[1]) + '</small></td>'; }).join('') + '</tr></tbody></table>';
    h += '<p style="font-size:9pt;color:#586377;margin-top:10px">On screen, the questions adapt to how you did on the scored items. Copy your answers into the lesson so your instructor sees them before your conference.</p>';
    h += foot(L, n0) + '</section>';
    return h;
  }

  async function boot() {
    try {
      var hash = location.hash, code = (hash.match(/L=([^&]+)/) || [])[1], id = (hash.match(/[&#]i=([^&]+)/) || [])[1];
      var L = await C.decode(code);
      document.title = 'Paper kit: ' + L.title;
      var items = L.items.filter(function (it) { return (it.type === 'annotate' || it.type === 'coach' || it.type === 'reflect') && (!id || it.id === id); });
      if (!items.length) { out.innerHTML = '<p class="sheet">This lesson has no Annotate the Text or Coaching Conference cards yet.</p>'; return; }
      var page = 1, h = '';
      items.forEach(function (it) { if (it.type === 'annotate') { h += annotateSheets(L, it, page); page += 2; } else if (it.type === 'reflect') { h += reflectSheet(L, it, page); page += 1; } else { h += coachSheet(L, it, page); page += 1; } });
      out.innerHTML = h;
    } catch (e) {
      out.innerHTML = '<p class="sheet">This paper kit link looks incomplete. Open it again from the lesson.</p>';
    }
  }
  boot();
})();
