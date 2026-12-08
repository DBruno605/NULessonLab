/* Lesson core: lesson format, link encoding, activity rendering and scoring.
 * Shared by the teacher builder (index.html) and the student player (play.html).
 *
 * A lesson is plain JSON:
 * { v:1, title, grade, subject, objective, passPct, tries, items:[ item, ... ] }
 * item = { id, type, section, ...fields for that type }
 *   slide  : title, body (lines; "- " bullets; **bold**), image, video
 *   poll   : prompt, options[]                         (completion credit)
 *   check  : prompt, choices[], answer (index), why    (scored, `tries` attempts)
 *   open   : prompt, minWords                          (completion credit, teacher can review)
 *   draw   : prompt, image                             (completion credit)
 *   match  : prompt, pairs[[left,right],...]           (scored, % correct pairs)
 *   blanks : prompt, text with [answer] or [a|b] blanks (scored, % blanks)
 *   order  : prompt, steps[] (in the right order)      (scored, % in place)
 *   sort   : prompt, groups[{name, items[]}]           (scored, % items)
 */
(function (root) {
  'use strict';

  var TYPES = {
    slide:    { label: 'Slide',              icon: '▤', graded: false },
    annotate: { label: 'Annotate the Text',  icon: '✎', graded: false },
    coach:    { label: 'Coaching Conference', icon: '◎', graded: false },
    reflect:  { label: 'Growth Reflection',  icon: '↗', graded: false },
    poll:     { label: 'Poll',               icon: '◔', graded: false },
    check:    { label: 'Concept Check',      icon: '✓', graded: true },
    open:     { label: 'Written Response',   icon: '¶', graded: false },
    draw:     { label: 'Sketch or Diagram',  icon: '✐', graded: false },
    match:    { label: 'Term Match',         icon: '⇄', graded: true },
    blanks:   { label: 'Cloze',              icon: '▁', graded: true },
    order:    { label: 'Sequence',           icon: '↕', graded: true },
    sort:     { label: 'Categorize',         icon: '▦', graded: true }
  };

  /* ---------- annotation + coaching defaults ---------- */
  var ANN_COLORS = ['#1d4ed8', '#047857', '#b45309', '#7c3aed', '#be123c', '#0e7490', '#4d7c0f', '#9d174d'];
  var ANN_CODES = [
    { k: 'C', name: 'Claim', hint: 'The author’s central argument or a key assertion' },
    { k: 'E', name: 'Evidence', hint: 'Data, examples, or sources that support a claim' },
    { k: '?', name: 'Question', hint: 'Something unclear, debatable, or worth raising in seminar' },
    { k: '+', name: 'Connection', hint: 'A link to another reading, a course concept, or your field placement' },
    { k: '!', name: 'Critique', hint: 'An assumption, limitation, or counterargument' }
  ];
  var ANN_LEVELS = {
    guided: { label: 'Guided', desc: 'Your instructor’s model annotations and sentence stems are shown. Study the models, then add your own.' },
    supported: { label: 'Supported', desc: 'Sentence stems are on. Your instructor’s annotations unlock once you reach the target.' },
    independent: { label: 'Independent', desc: 'Annotate on your own with no models or stems. When you submit, compare your reading with your instructor’s.' }
  };
  var ANN_STEMS = {
    Claim: ['The author argues that…', 'The central claim here is…'],
    Evidence: ['This supports the claim that…', 'The evidence offered is…'],
    Question: ['I wonder whether…', 'How would this hold when…'],
    Connection: ['This connects to … because…', 'In my field placement, I saw…'],
    Critique: ['This assumes that…', 'A counterargument would be…'],
    Cut: ['A listener does not need this because…', 'I can say this more briefly as…'],
    Signpost: ['Out loud, I will signal this with…', 'Listeners need to hear that…'],
    'Say it simpler': ['Spoken aloud, this becomes…', 'I will split this into…'],
    'Pause and stress': ['I will pause here because…', 'I will stress the word … because…'],
    Bridge: ['This connects to my panelmates because…', 'An audience member might ask…']
  };
  var COACH_LEVELS = ['Beginning', 'Developing', 'Proficient', 'Exemplary'];
  var NEXT_STEPS = ['Schedule a coaching conference with my instructor', 'Trade annotations with a peer for feedback', 'Revise my annotations and resubmit', 'Move on to independent annotation next time'];
  function annCodes(it) { var c = (it.codes || []).filter(function (x) { return x && x.k && x.name; }); return (c.length ? c : ANN_CODES).map(function (x, i) { return { k: x.k, name: x.name, hint: x.hint || '', color: ANN_COLORS[i % ANN_COLORS.length] }; }); }
  function parasOf(text) { return String(text || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function findQuote(paras, q, p) {
    q = String(q || '').trim(); if (!q) return null;
    var list = p != null ? [p] : paras.map(function (x, i) { return i; });
    for (var k = 0; k < list.length; k++) { var t = paras[list[k]] || '', at = t.toLowerCase().indexOf(q.toLowerCase()); if (at >= 0) return { p: list[k], s: at, e: at + q.length }; }
    return null;
  }

  /* ---------- small helpers ---------- */
  function uid() { return Math.random().toString(36).slice(2, 9); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function shuffle(a, seed) {
    a = a.slice();
    var x = seed || 1;
    for (var i = a.length - 1; i > 0; i--) {
      x = (x * 9301 + 49297) % 233280;
      var j = Math.floor((x / 233280) * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  /* shuffle that never returns the original order when it can avoid it */
  function mix(a, seed) {
    var s = shuffle(a, seed);
    if (a.length > 1 && s.every(function (v, i) { return v === a[i]; })) s.push(s.shift());
    return s;
  }
  function seedOf(str) { var h = 7; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 100000; return h + 1; }

  /* very small formatter: **bold**, *italic*, "- " bullets, blank line = paragraph */
  function rich(text) {
    var lines = String(text || '').split(/\r?\n/), out = [], list = false, table = null;
    var inline = function (s) {
      return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|\W)\*(\S.*?)\*(?=\W|$)/g, '$1<em>$2</em>');
    };
    function endTable() {
      if (!table) return;
      var rows = table.rows, head = table.head ? rows.shift() : null, n = 0;
      (head ? [head] : []).concat(rows).forEach(function (r) { n = Math.max(n, r.length); });
      var cells = function (r, tag) { var h = ''; for (var i = 0; i < n; i++) h += '<' + tag + '>' + inline(r[i] || '') + '</' + tag + '>'; return '<tr>' + h + '</tr>'; };
      out.push('<div class="table-wrap"><table>' + (head ? '<thead>' + cells(head, 'th') + '</thead>' : '') + '<tbody>' + rows.map(function (r) { return cells(r, 'td'); }).join('') + '</tbody></table></div>');
      table = null;
    }
    lines.forEach(function (ln) {
      var t = ln.trim();
      if (/^\|.*\|$/.test(t)) {
        if (list) { out.push('</ul>'); list = false; }
        if (!table) table = { rows: [], head: false };
        if (/^\|(\s*:?-{2,}:?\s*\|)+$/.test(t)) { if (table.rows.length === 1) table.head = true; return; }
        table.rows.push(t.slice(1, -1).split('|').map(function (c) { return c.trim(); }));
        return;
      }
      endTable();
      if (/^>\s?/.test(t)) {
        if (list) { out.push('</ul>'); list = false; }
        out.push('<blockquote>' + inline(t.replace(/^>\s?/, '')) + '</blockquote>');
      } else if (/^[-•*]\s+/.test(t)) {
        if (!list) { out.push('<ul>'); list = true; }
        out.push('<li>' + inline(t.replace(/^[-•*]\s+/, '')) + '</li>');
      } else {
        if (list) { out.push('</ul>'); list = false; }
        if (t) out.push('<p>' + inline(t) + '</p>');
      }
    });
    endTable();
    if (list) out.push('</ul>');
    return out.join('');
  }

  function youtubeId(url) {
    var m = String(url || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  /* ---------- lesson format ---------- */
  function blankLesson() {
    return { v: 1, title: 'Untitled lesson', grade: '', subject: '', objective: '', passPct: 0, tries: 2, items: [] };
  }

  function newItem(type) {
    var it = { id: uid(), type: type, section: '' };
    switch (type) {
      case 'slide': it.title = ''; it.body = ''; it.image = ''; it.video = ''; it.layout = 'right'; it.color = ''; break;
      case 'poll': it.prompt = ''; it.options = ['', '']; break;
      case 'check': it.prompt = ''; it.choices = ['', '', '', '']; it.answer = 0; it.why = ''; break;
      case 'open': it.prompt = ''; it.minWords = 0; it.model = ''; it.mustMatch = false; break;
      case 'draw': it.prompt = ''; it.image = ''; break;
      case 'match': it.prompt = 'Match each term to its meaning.'; it.pairs = [['', ''], ['', ''], ['', '']]; break;
      case 'blanks': it.prompt = 'Fill in the missing words.'; it.text = ''; break;
      case 'order': it.prompt = 'Put these in the right order.'; it.steps = ['', '', '']; break;
      case 'sort': it.prompt = 'Sort each card into the right group.'; it.groups = [{ name: '', items: [''] }, { name: '', items: [''] }]; break;
      case 'annotate': it.prompt = 'Annotate the passage using the course codes.'; it.passage = ''; it.level = 'guided'; it.target = 5; it.lookfors = ''; it.codes = ANN_CODES.map(function (c) { return { k: c.k, name: c.name, hint: c.hint }; }); it.models = []; break;
      case 'reflect': it.prompt = 'Look back at your learning. Honest answers help you, and your instructor, decide what comes next.'; it.mode = 'auto'; it.nq = 1; it.own = [];
        it.feel = true; it.help = true; it.conf = true; it.minWords = 20; break;
      case 'coach': it.prompt = 'Prepare for your coaching conference.'; it.criteria = [{ name: '', desc: '' }, { name: '', desc: '' }]; it.levels = COACH_LEVELS.slice(); it.reflect = ['']; it.goal = true; it.feedforward = ''; break;
    }
    return it;
  }

  function str(v, max) { return String(v == null ? '' : v).slice(0, max || 4000); }
  function strs(a, max, n) { return (Array.isArray(a) ? a : []).slice(0, n || 12).map(function (s) { return str(s, max || 300); }); }

  /* Clean anything that came from a link, a file, or Claude into a safe lesson. */
  function clean(raw) {
    var L = blankLesson();
    if (!raw || typeof raw !== 'object') return L;
    L.title = str(raw.title, 160) || L.title;
    L.grade = str(raw.grade, 20);
    L.subject = str(raw.subject, 60);
    L.objective = str(raw.objective, 600);
    L.passPct = Math.max(0, Math.min(100, parseInt(raw.passPct, 10) || 0));
    L.tries = Math.max(1, Math.min(5, parseInt(raw.tries, 10) || 2));
    if (raw.points) L.points = Math.max(1, Math.min(1000, parseInt(raw.points, 10) || 10));
    if (raw.theme) L.theme = cleanTheme(raw.theme);
    if (raw.game && root.LessonGame) L.game = root.LessonGame.clean(raw.game);
    if (raw.fx && root.LessonFx) L.fx = root.LessonFx.clean(raw.fx);
    L.items = (Array.isArray(raw.items) ? raw.items : []).slice(0, 80).map(function (r) {
      if (!r || !TYPES[r.type]) return null;
      var it = newItem(r.type);
      it.id = str(r.id, 20).replace(/[^\w-]/g, '') || it.id;
      it.section = str(r.section, 40);
      switch (r.type) {
        case 'slide': it.title = str(r.title, 200); it.body = str(r.body, 4000); it.image = str(r.image, 1000); it.video = str(r.video, 500);
          it.layout = ['right', 'left', 'top', 'big', 'full'].indexOf(r.layout) >= 0 ? r.layout : 'right'; it.color = hex(r.color, ''); break;
        case 'poll': it.prompt = str(r.prompt, 600); it.options = strs(r.options, 200, 8); if (r.image) it.image = str(r.image, 1000); break;
        case 'check':
          it.prompt = str(r.prompt, 800); it.choices = strs(r.choices, 300, 6);
          it.answer = Math.max(0, Math.min(it.choices.length - 1, parseInt(r.answer, 10) || 0)); it.why = str(r.why, 600); if (r.image) it.image = str(r.image, 1000); break;
        case 'open': it.prompt = str(r.prompt, 800); it.minWords = Math.max(0, Math.min(500, parseInt(r.minWords, 10) || 0)); it.model = str(r.model, 800); it.mustMatch = !!r.mustMatch; if (r.image) it.image = str(r.image, 1000); if (r.quote) it.quote = str(r.quote, 1500); if (r.starter) it.starter = str(r.starter, 300); break;
        case 'draw': it.prompt = str(r.prompt, 600); it.image = str(r.image, 1000); break;
        case 'match': it.prompt = str(r.prompt, 400) || it.prompt;
          it.pairs = (Array.isArray(r.pairs) ? r.pairs : []).slice(0, 10).map(function (p) { return [str(p && p[0], 200), str(p && p[1], 300)]; }); break;
        case 'blanks': it.prompt = str(r.prompt, 400) || it.prompt; it.text = str(r.text, 3000); break;
        case 'order': it.prompt = str(r.prompt, 400) || it.prompt; it.steps = strs(r.steps, 300, 10); break;
        case 'sort': it.prompt = str(r.prompt, 400) || it.prompt;
          it.groups = (Array.isArray(r.groups) ? r.groups : []).slice(0, 4).map(function (g) { return { name: str(g && g.name, 80), items: strs(g && g.items, 200, 10) }; }); break;
        case 'annotate': it.prompt = str(r.prompt, 600) || it.prompt; it.passage = str(r.passage, 12000);
          it.level = ANN_LEVELS[r.level] ? r.level : 'guided'; it.target = Math.max(1, Math.min(40, parseInt(r.target, 10) || 5)); it.lookfors = str(r.lookfors, 800);
          if (Array.isArray(r.codes)) it.codes = r.codes.slice(0, 8).map(function (c) { return { k: str(c && c.k, 3), name: str(c && c.name, 30), hint: str(c && c.hint, 160) }; }).filter(function (c) { return c.k && c.name; });
          if (!it.codes.length) it.codes = ANN_CODES.map(function (c) { return { k: c.k, name: c.name, hint: c.hint }; });
          it.models = (Array.isArray(r.models) ? r.models : []).slice(0, 20).map(function (m) { return { q: str(m && m.q, 400), code: str(m && m.code, 3), note: str(m && m.note, 600) }; }); break;
        case 'reflect': it.prompt = str(r.prompt, 600) || it.prompt; it.mode = ['auto', 'own', 'both'].indexOf(r.mode) >= 0 ? r.mode : 'auto';
          it.nq = Math.max(1, Math.min(3, parseInt(r.nq, 10) || 1)); it.own = strs(r.own, 400, 4); it.feel = r.feel !== false; it.help = r.help !== false; it.conf = r.conf !== false;
          it.minWords = r.minWords == null ? 20 : Math.max(0, Math.min(200, parseInt(r.minWords, 10) || 0));
          if (it.mode !== 'auto' && !it.own.filter(Boolean).length) it.mode = 'auto'; break;
        case 'coach': it.prompt = str(r.prompt, 600) || it.prompt;
          it.criteria = (Array.isArray(r.criteria) ? r.criteria : []).slice(0, 8).map(function (c) { return { name: str(c && c.name, 80), desc: str(c && c.desc, 300) }; });
          it.levels = strs(r.levels, 30, 5).filter(Boolean); if (it.levels.length < 2) it.levels = COACH_LEVELS.slice();
          it.reflect = strs(r.reflect, 300, 6); it.goal = r.goal !== false; it.feedforward = str(r.feedforward, 2000); break;
      }
      return it;
    }).filter(Boolean);
    return L;
  }

  /* Items with nothing filled in are dropped when a lesson is shared. */
  function isEmpty(it) {
    switch (it.type) {
      case 'slide': return !(it.title || it.body || it.image || it.video);
      case 'match': return usablePairs(it).length < 2;
      case 'blanks': return blanksOf(it.text).length === 0;
      case 'order': return it.steps.filter(Boolean).length < 2;
      case 'sort': return sortCards(it).length < 2;
      case 'check': return !it.prompt || it.choices.filter(Boolean).length < 2;
      case 'poll': return !it.prompt || it.options.filter(Boolean).length < 2;
      case 'annotate': return !parasOf(it.passage).length;
      case 'reflect': return false;
      case 'coach': return !(it.criteria || []).some(function (c) { return c.name; }) && !(it.reflect || []).some(Boolean);
      default: return !it.prompt;
    }
  }
  function problems(L) {
    var out = [];
    L.items.forEach(function (it, i) {
      var n = 'Card ' + (i + 1) + ' (' + TYPES[it.type].label + ')';
      if (isEmpty(it)) out.push(n + ' is not filled in yet, so students will skip it.');
      else if (it.type === 'check' && !it.choices[it.answer]) out.push(n + ': the correct answer choice is blank.');
      else if (it.type === 'open' && it.mustMatch && !it.model) out.push(n + ': add the correct answer so it can be graded (until then students just get credit for answering).');
      else if (it.type === 'annotate') {
        var ps = parasOf(it.passage), lost = (it.models || []).filter(function (m) { return m.q && !findQuote(ps, m.q); }).length;
        if (lost) out.push(n + ': ' + lost + ' model annotation' + (lost === 1 ? '' : 's') + ' quote words that are not in the passage, so students won’t see ' + (lost === 1 ? 'it' : 'them') + ' highlighted.');
        if (it.level === 'independent' && !(it.models || []).some(function (m) { return m.q; })) out.push(n + ': add your own annotations so students have something to compare with after they submit.');
      }
    });
    return out;
  }
  function usablePairs(it) { return (it.pairs || []).filter(function (p) { return p[0] && p[1]; }); }
  function sortCards(it) {
    var out = [];
    (it.groups || []).forEach(function (g, gi) { if (g.name) g.items.forEach(function (t) { if (t) out.push({ text: t, group: gi }); }); });
    return out;
  }
  function blanksOf(text) {
    var out = [], re = /\[([^\]]+)\]/g, m;
    while ((m = re.exec(String(text || '')))) out.push(m[1].split('|').map(function (s) { return s.trim(); }).filter(Boolean));
    return out;
  }

  /* ---------- share links: lesson JSON -> deflate -> base64url in the #hash ---------- */
  function b64u(bytes) {
    var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(t) {
    t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '=';
    var s = atob(t), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  async function pipe(bytes, stream) {
    var r = new Blob([bytes]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(r).arrayBuffer());
  }
  async function encode(L) {
    var json = JSON.stringify(shareable(L));
    var bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream === 'function') return 'z' + b64u(await pipe(bytes, new CompressionStream('deflate-raw')));
    return 'j' + b64u(bytes);
  }
  async function decode(code) {
    code = String(code || '').replace(/^#?L=/, '');
    var kind = code[0], bytes = unb64u(code.slice(1));
    if (kind === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    return clean(JSON.parse(new TextDecoder().decode(bytes)));
  }
  function shareable(L) {
    var c = clean(L);
    c.items = c.items.filter(function (it) { return !isEmpty(it); });
    return c;
  }

  /* ---------- scoring ---------- */
  /* Points: every card that asks something is worth 1. Graded cards earn their
     fraction correct (best try); completion cards earn 1 when answered. */
  function isGraded(it) { return !!(TYPES[it.type] && TYPES[it.type].graded) || (it.type === 'open' && !!it.mustMatch && !!it.model); }
  /* compare a typed sentence to the teacher's: ignore extra spaces and curly vs straight quotes, keep capitals and punctuation */
  function sameText(a, b) {
    var n = function (s) { return String(s || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim(); };
    return n(a) === n(b);
  }
  function scoreLesson(L, state) {
    var earned = 0, possible = 0, answered = 0, asks = 0;
    L.items.forEach(function (it) {
      if (it.type === 'slide') return;
      asks++; possible++;
      var r = state.results[it.id];
      if (r && r.done) { answered++; earned += isGraded(it) ? (r.score || 0) : 1; }
    });
    return { earned: earned, possible: possible, pct: possible ? Math.round((earned / possible) * 100) : 100, answered: answered, asks: asks };
  }

  /* ---------- activity rendering ----------
   * render(item, lesson, saved, api) -> HTMLElement
   * api.onResult(result) is called when the student finishes the card:
   *   { done:true, score:0..1, answer:any, tries:n }
   * saved is the earlier result (answers are restored, card is locked if done).
   */
  function h(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    if (html != null) e.innerHTML = html;
    return e;
  }

  function promptEl(it) {
    var t = TYPES[it.type];
    var box = h('div', { class: 'act-head' });
    box.appendChild(h('div', { class: 'act-tag act-' + it.type }, t.icon + ' ' + esc(t.label)));
    box.appendChild(h('h2', { class: 'act-prompt' }, rich(it.prompt).replace(/^<p>|<\/p>$/g, '')));
    if (it.image && it.type !== 'draw') {
      var im = h('img', { class: 'act-img', src: it.image, alt: '' });
      im.addEventListener('error', function () { im.replaceWith(h('p', { class: 'small' }, '🖼 This picture could not load.')); });
      box.appendChild(im);
    }
    return box;
  }

  function feedbackEl() { return h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' }); }
  function say(fb, kind, html) { fb.className = 'feedback show ' + kind; fb.innerHTML = html; }
  function praise(seed) {
    var p = ['Correct.', 'Well reasoned.', 'That’s right.', 'Exactly.', 'Correct, well done.', 'Right.'];
    return p[seed % p.length];
  }

  var R = {};

  R.slide = function (it) {
    if (it.layout === 'full' && it.image) {
      // the teacher's own slide, shown as a picture; its words stay available for screen readers and close reading
      var f = h('div', { class: 'slide-card layout-full' });
      if (it.title) f.appendChild(h('h2', { class: 'slide-title sr-only' }, esc(it.title)));
      var pic = h('img', { class: 'slide-shot', src: it.image, alt: it.title || 'Slide' });
      pic.addEventListener('error', function () { pic.replaceWith(h('p', { class: 'small' }, '🖼 This slide picture could not load. Make sure you are signed in to Canvas.')); });
      f.appendChild(pic);
      if (it.body) { var d = h('details', { class: 'slide-words' }); d.appendChild(h('summary', null, '📝 Show the words on this slide')); d.appendChild(h('div', { class: 'slide-body' }, rich(it.body))); f.appendChild(d); }
      return f;
    }
    var e = h('div', { class: 'slide-card layout-' + (it.layout || 'right') });
    if (it.color) { e.classList.add('tinted'); e.style.setProperty('--tint', it.color); e.style.setProperty('--tint-ink', inkOn(it.color)); }
    if (it.title) e.appendChild(h('h2', { class: 'slide-title' }, esc(it.title)));
    var yt = youtubeId(it.video);
    if (yt) e.appendChild(h('div', { class: 'video' }, '<iframe src="https://www.youtube-nocookie.com/embed/' + yt + '?rel=0" title="Video" allowfullscreen loading="lazy"></iframe>'));
    else if (it.video) e.appendChild(h('p', null, '<a href="' + esc(it.video) + '" target="_blank" rel="noopener">▶ Watch the video</a>'));
    var cols = h('div', { class: it.image && it.body ? 'slide-cols' : '' });
    var img = it.image ? h('img', { class: 'slide-img', src: it.image, alt: '' }) : null;
    if (img) img.addEventListener('error', function () { img.replaceWith(h('p', { class: 'small' }, '🖼 This picture could not load.')); });
    if (img && (it.layout === 'left' || it.layout === 'top')) cols.appendChild(img);
    if (it.body) cols.appendChild(h('div', { class: 'slide-body' }, rich(it.body)));
    if (img && !(it.layout === 'left' || it.layout === 'top')) cols.appendChild(img);
    e.appendChild(cols);
    return e;
  };

  R.poll = function (it, L, saved, api) {
    var e = h('div', { class: 'act' }); e.appendChild(promptEl(it));
    var list = h('div', { class: 'choices' });
    var opts = it.options.filter(Boolean);
    opts.forEach(function (o, i) {
      var b = h('button', { class: 'choice', type: 'button' }, '<span class="dot">' + String.fromCharCode(65 + i) + '</span><span>' + esc(o) + '</span>');
      b.addEventListener('click', function () {
        [].forEach.call(list.children, function (c) { c.classList.remove('picked'); });
        b.classList.add('picked');
        api.onResult({ done: true, score: 1, answer: o, tries: 1 });
        say(fb, 'good', 'Response recorded. You can change it any time.');
      });
      if (saved && saved.answer === o) b.classList.add('picked');
      list.appendChild(b);
    });
    e.appendChild(list);
    var fb = feedbackEl(); e.appendChild(fb);
    return e;
  };

  R.check = function (it, L, saved, api) {
    var e = h('div', { class: 'act' }); e.appendChild(promptEl(it));
    var tries = (saved && saved.tries) || 0, max = L.tries || 2, locked = saved && saved.done;
    var list = h('div', { class: 'choices' });
    var fb = feedbackEl();
    var idx = it.choices.map(function (c, i) { return i; }).filter(function (i) { return it.choices[i]; });
    idx.forEach(function (ci, n) {
      var b = h('button', { class: 'choice', type: 'button' }, '<span class="dot">' + String.fromCharCode(65 + n) + '</span><span>' + esc(it.choices[ci]) + '</span>');
      b.dataset.ci = ci;
      b.addEventListener('click', function () {
        if (locked || b.disabled) return;
        tries++;
        if (ci === it.answer) {
          b.classList.add('right'); locked = true; lockAll();
          var sc = tries === 1 ? 1 : Math.max(0, 1 - (tries - 1) / max);
          say(fb, 'good', '<b>' + praise(tries + ci) + '</b>' + (it.why ? ' ' + esc(it.why) : ''));
          api.onResult({ done: true, score: sc, answer: ci, tries: tries });
          api.celebrate && api.celebrate(b);
        } else {
          b.classList.add('wrong'); b.disabled = true;
          if (tries >= max) {
            locked = true; lockAll(true);
            say(fb, 'bad', 'Not quite. The answer is <b>' + esc(it.choices[it.answer]) + '</b>.' + (it.why ? ' ' + esc(it.why) : ''));
            api.onResult({ done: true, score: 0, answer: ci, tries: tries });
          } else {
            say(fb, 'try', 'Not quite. Revisit the material and try again. You have ' + (max - tries) + (max - tries === 1 ? ' try' : ' tries') + ' left.');
            api.onResult({ done: false, score: 0, answer: ci, tries: tries });
          }
        }
      });
      list.appendChild(b);
    });
    function lockAll(showRight) {
      [].forEach.call(list.children, function (c) {
        c.disabled = true;
        if (showRight && +c.dataset.ci === it.answer) c.classList.add('right');
      });
    }
    e.appendChild(list); e.appendChild(fb);
    if (locked) {
      lockAll(true);
      say(fb, saved.score > 0 ? 'good' : 'bad', saved.score > 0 ? 'You got this one.' + (it.why ? ' ' + esc(it.why) : '') : 'The answer is <b>' + esc(it.choices[it.answer]) + '</b>.');
    }
    return e;
  };

  function words(s) { return (String(s).match(/[A-Za-z0-9'’-]+/g) || []).length; }

  R.open = function (it, L, saved, api) {
    var e = h('div', { class: 'act' }); e.appendChild(promptEl(it));
    if (it.quote) e.appendChild(h('blockquote', { class: 'act-quote' }, esc(it.quote)));
    var ta = h('textarea', { class: 'answer', rows: '6', placeholder: 'Type your answer here…', 'aria-label': 'Your answer' });
    ta.value = (saved && saved.answer) || it.starter || '';
    var meta = h('div', { class: 'row small' });
    var count = h('span'); meta.appendChild(count);
    var fb = feedbackEl();
    var graded = isGraded(it), max = L.tries || 2, tries = (saved && saved.tries) || 0;
    var btn = h('button', { class: 'btn primary', type: 'button' }, graded ? 'Check my answer' : 'Save my answer');
    function model() { return '<div class="model-ans"><small>' + (graded ? 'Correct version' : 'One strong answer') + '</small>' + esc(it.model) + '</div>'; }
    function upd() {
      var n = words(ta.value);
      count.textContent = n + ' word' + (n === 1 ? '' : 's') + (it.minWords ? ' (at least ' + it.minWords + ')' : '');
    }
    ta.addEventListener('input', upd); upd();
    btn.addEventListener('click', function () {
      var n = words(ta.value);
      if (!n) { say(fb, 'try', 'Write your answer first.'); return; }
      if (/_{3,}/.test(ta.value)) { say(fb, 'try', 'Fill in each ___ blank with your own words first.'); return; }
      if (it.minWords && n < it.minWords) { say(fb, 'try', 'Add a little more. Aim for at least ' + it.minWords + ' words.'); return; }
      if (graded) {
        tries++;
        if (sameText(ta.value, it.model)) {
          var sc = tries === 1 ? 1 : Math.max(0, 1 - (tries - 1) / max);
          api.onResult({ done: true, score: sc, answer: ta.value.trim(), tries: tries });
          say(fb, 'good', '<b>' + praise(tries) + '</b> That matches exactly.');
          api.celebrate && api.celebrate(btn);
          ta.readOnly = true; btn.disabled = true;
        } else if (tries >= max) {
          api.onResult({ done: true, score: 0, answer: ta.value.trim(), tries: tries });
          say(fb, 'bad', 'Not quite. Compare yours with the correct version.' + model());
          ta.readOnly = true; btn.disabled = true;
        } else {
          api.onResult({ done: false, score: 0, answer: ta.value.trim(), tries: tries });
          say(fb, 'try', 'Not quite. Check capital letters, spelling, and punctuation. You have ' + (max - tries) + (max - tries === 1 ? ' try' : ' tries') + ' left.');
        }
        return;
      }
      api.onResult({ done: true, score: 1, answer: ta.value.trim(), tries: 1 });
      say(fb, 'good', 'Saved! You can still edit it and save again.' + (it.model ? model() : ''));
    });
    e.appendChild(ta); meta.appendChild(h('span', { class: 'spacer' })); meta.appendChild(btn); e.appendChild(meta); e.appendChild(fb);
    if (saved && saved.done) {
      if (graded) { ta.readOnly = true; btn.disabled = true; say(fb, saved.score ? 'good' : 'bad', (saved.score ? 'Checked. It matches.' : 'Checked.') + model()); }
      else say(fb, 'good', 'Saved. You can still edit it and save again.' + (it.model ? model() : ''));
    }
    return e;
  };

  R.draw = function (it, L, saved, api) {
    var e = h('div', { class: 'act' }); e.appendChild(promptEl(it));
    var colors = ['#1d1d3b', '#ef4a3c', '#1f8fff', '#1aa865', '#ff9f1c', '#9b5de5'];
    var tools = h('div', { class: 'draw-tools row' });
    var pad = h('div', { class: 'draw-pad' });
    if (it.image) pad.style.backgroundImage = 'url("' + it.image.replace(/"/g, '%22') + '")';
    var cv = h('canvas', { width: '900', height: '520', 'aria-label': 'Drawing space' });
    pad.appendChild(cv);
    var ctx = cv.getContext('2d'), color = colors[0], size = 5, drawing = false, last = null, dirty = false, undo = [];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    colors.forEach(function (c, i) {
      var b = h('button', { class: 'swatch' + (i ? '' : ' on'), type: 'button', 'aria-label': 'Color ' + (i + 1) });
      b.style.background = c;
      b.addEventListener('click', function () { color = c; size = 5; [].forEach.call(tools.querySelectorAll('.swatch'), function (s) { s.classList.remove('on'); }); b.classList.add('on'); });
      tools.appendChild(b);
    });
    var er = h('button', { class: 'chip', type: 'button' }, '🧽 Eraser');
    er.addEventListener('click', function () { color = 'erase'; size = 22; [].forEach.call(tools.querySelectorAll('.swatch'), function (s) { s.classList.remove('on'); }); });
    var un = h('button', { class: 'chip', type: 'button' }, '↩ Undo');
    un.addEventListener('click', function () { if (undo.length) ctx.putImageData(undo.pop(), 0, 0); });
    var cl = h('button', { class: 'chip', type: 'button' }, '🗑 Clear');
    cl.addEventListener('click', function () { undo.push(ctx.getImageData(0, 0, cv.width, cv.height)); ctx.clearRect(0, 0, cv.width, cv.height); });
    tools.appendChild(er); tools.appendChild(un); tools.appendChild(cl);
    function pt(ev) { var r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) * cv.width / r.width, y: (ev.clientY - r.top) * cv.height / r.height }; }
    cv.addEventListener('pointerdown', function (ev) {
      drawing = true; last = pt(ev); cv.setPointerCapture(ev.pointerId);
      undo.push(ctx.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 20) undo.shift();
      dot(last, last);
    });
    cv.addEventListener('pointermove', function (ev) { if (!drawing) return; var p = pt(ev); dot(last, p); last = p; });
    cv.addEventListener('pointerup', function () { drawing = false; });
    cv.addEventListener('pointercancel', function () { drawing = false; });
    function dot(a, b) {
      dirty = true;
      ctx.globalCompositeOperation = color === 'erase' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = color === 'erase' ? '#000' : color; ctx.lineWidth = size;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    if (saved && saved.answer) { var img = new Image(); img.onload = function () { ctx.drawImage(img, 0, 0); }; img.src = saved.answer; }
    var fb = feedbackEl();
    var btn = h('button', { class: 'btn primary', type: 'button' }, 'Save my drawing');
    btn.addEventListener('click', function () {
      if (!dirty && !(saved && saved.answer)) { say(fb, 'try', 'Draw something first.'); return; }
      var small = document.createElement('canvas'); small.width = 450; small.height = 260;
      small.getContext('2d').drawImage(cv, 0, 0, 450, 260);
      api.onResult({ done: true, score: 1, answer: small.toDataURL('image/png'), tries: 1 });
      say(fb, 'good', 'Saved! Nice work.');
    });
    e.appendChild(tools); e.appendChild(pad);
    var row = h('div', { class: 'row' }); row.appendChild(h('span', { class: 'spacer' })); row.appendChild(btn); e.appendChild(row); e.appendChild(fb);
    return e;
  };

  /* tap-to-pair matching (works with touch, mouse, keyboard) */
  R.match = function (it, L, saved, api) {
    var e = h('div', { class: 'act' }); e.appendChild(promptEl(it));
    var pairs = usablePairs(it), seed = seedOf(it.id);
    var rights = mix(pairs.map(function (p, i) { return i; }), seed);
    var grid = h('div', { class: 'match' });
    var colL = h('div', { class: 'match-col' }), colR = h('div', { class: 'match-col' });
    var pick = null, links = {}, tries = (saved && saved.tries) || 0, locked = saved && saved.done;
    var hues = ['#ffd166', '#8ecae6', '#b8f2a1', '#ffadad', '#cdb4db', '#ffc6a5', '#a0e7e5', '#fbe7a1', '#d0f4de', '#e4c1f9'];
    var lefts = pairs.map(function (p, i) {
      var b = h('button', { class: 'tile', type: 'button' }, esc(p[0])); b.dataset.i = i;
      b.addEventListener('click', function () { if (locked) return; pick = i; paint(); });
      colL.appendChild(b); return b;
    });
    var rightsEl = rights.map(function (ri) {
      var b = h('button', { class: 'tile', type: 'button' }, esc(pairs[ri][1])); b.dataset.r = ri;
      b.addEventListener('click', function () {
        if (locked) return;
        if (pick == null) { var owner = Object.keys(links).find(function (k) { return links[k] === ri; }); if (owner != null) { delete links[owner]; paint(); } return; }
        Object.keys(links).forEach(function (k) { if (links[k] === ri) delete links[k]; });
        links[pick] = ri; pick = null; paint();
      });
      colR.appendChild(b); return b;
    });
    function paint() {
      lefts.forEach(function (b, i) {
        b.classList.toggle('sel', pick === i);
        b.style.background = links[i] != null ? hues[i % hues.length] : '';
      });
      rightsEl.forEach(function (b) {
        var ri = +b.dataset.r, owner = Object.keys(links).find(function (k) { return links[k] === ri; });
        b.style.background = owner != null ? hues[owner % hues.length] : '';
      });
      btn.disabled = locked || Object.keys(links).length < pairs.length;
    }
    grid.appendChild(colL); grid.appendChild(colR);
    var fb = feedbackEl();
    var btn = h('button', { class: 'btn primary', type: 'button' }, 'Check my matches');
    btn.addEventListener('click', function () {
      tries++;
      var right = 0;
      lefts.forEach(function (b, i) {
        var ok = links[i] === i; if (ok) right++;
        b.classList.toggle('right', ok); b.classList.toggle('wrong', !ok);
      });
      var sc = right / pairs.length, max = L.tries || 2;
      if (right === pairs.length || tries >= max) {
        locked = true; paint();
        if (right < pairs.length) {
          rightsEl.forEach(function (b) { b.disabled = true; });
          say(fb, 'bad', 'You matched ' + right + ' of ' + pairs.length + '. Correct pairs: ' + pairs.map(function (p) { return '<b>' + esc(p[0]) + '</b> → ' + esc(p[1]); }).join('; ') + '.');
        } else { say(fb, 'good', '<b>' + praise(tries) + '</b> All ' + pairs.length + ' matched.'); api.celebrate && api.celebrate(btn); }
        api.onResult({ done: true, score: sc, answer: links, tries: tries });
      } else {
        lefts.forEach(function (b, i) { if (links[i] !== i) delete links[i]; });
        setTimeout(function () { lefts.forEach(function (b) { b.classList.remove('wrong'); }); paint(); }, 900);
        say(fb, 'try', right + ' of ' + pairs.length + ' are right. The green ones stay. Fix the rest and check again.');
        api.onResult({ done: false, score: sc, answer: links, tries: tries });
      }
    });
    e.appendChild(h('p', { class: 'small hint' }, 'Tap a card on the left, then tap its match on the right.'));
    e.appendChild(grid);
    var row = h('div', { class: 'row' }); row.appendChild(h('span', { class: 'spacer' })); row.appendChild(btn); e.appendChild(row); e.appendChild(fb);
    if (locked) {
      links = saved.answer || {}; paint();
      lefts.forEach(function (b, i) { b.classList.add(links[i] === i ? 'right' : 'wrong'); });
      say(fb, saved.score === 1 ? 'good' : 'bad', 'Done. You matched ' + Math.round(saved.score * pairs.length) + ' of ' + pairs.length + '.');
    } else paint();
    return e;
  };

  R.blanks = function (it, L, saved, api) {
    var e = h('div', { class: 'act' }); e.appendChild(promptEl(it));
    var keys = blanksOf(it.text), n = 0, inputs = [];
    var body = h('div', { class: 'blanks-text' });
    String(it.text).split(/\n\s*\n|\n/).forEach(function (para) {
      if (!para.trim()) return;
      var p = h('p'), parts = para.split(/\[([^\]]+)\]/);
      parts.forEach(function (seg, k) {
        if (k % 2 === 0) { if (seg) p.appendChild(document.createTextNode(seg)); return; }
        var i = n++, w = Math.max(5, Math.min(18, keys[i][0].length + 2));
        var inp = h('input', { class: 'blank', size: String(w), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Blank ' + (i + 1) });
        inputs.push(inp); p.appendChild(inp);
      });
      body.appendChild(p);
    });
    // word bank
    var bank = h('div', { class: 'bank' });
    mix(keys.map(function (k) { return k[0]; }), seedOf(it.id)).forEach(function (w) { bank.appendChild(h('span', { class: 'bank-word' }, esc(w))); });
    var tries = (saved && saved.tries) || 0, locked = saved && saved.done;
    var fb = feedbackEl();
    var btn = h('button', { class: 'btn primary', type: 'button' }, 'Check my answers');
    btn.addEventListener('click', function () {
      if (inputs.some(function (x) { return !x.value.trim(); })) { say(fb, 'try', 'Fill in every blank first.'); return; }
      tries++;
      var right = 0;
      inputs.forEach(function (x, i) {
        var ok = keys[i].some(function (k) { return norm(k) === norm(x.value); });
        if (ok) right++;
        x.classList.toggle('right', ok); x.classList.toggle('wrong', !ok);
        if (ok) x.readOnly = true;
      });
      var sc = right / keys.length;
      if (right === keys.length || tries >= (L.tries || 2)) {
        locked = true; inputs.forEach(function (x) { x.readOnly = true; });
        if (right < keys.length) {
          inputs.forEach(function (x, i) { if (x.classList.contains('wrong')) x.value = x.value + ' → ' + keys[i][0]; });
          say(fb, 'bad', 'You got ' + right + ' of ' + keys.length + '. The correct words are filled in.');
        } else { say(fb, 'good', '<b>' + praise(tries) + '</b> Every blank is right.'); api.celebrate && api.celebrate(btn); }
        btn.disabled = true;
        api.onResult({ done: true, score: sc, answer: inputs.map(function (x) { return x.value; }), tries: tries });
      } else {
        say(fb, 'try', right + ' of ' + keys.length + ' are right. Fix the red ones and check again.');
        api.onResult({ done: false, score: sc, answer: inputs.map(function (x) { return x.value; }), tries: tries });
      }
    });
    e.appendChild(h('div', { class: 'small hint' }, 'Word bank:')); e.appendChild(bank); e.appendChild(body);
    var row = h('div', { class: 'row' }); row.appendChild(h('span', { class: 'spacer' })); row.appendChild(btn); e.appendChild(row); e.appendChild(fb);
    if (locked) {
      inputs.forEach(function (x, i) { x.value = (saved.answer || [])[i] || ''; x.readOnly = true; });
      btn.disabled = true;
      say(fb, saved.score === 1 ? 'good' : 'bad', 'Done. You got ' + Math.round(saved.score * keys.length) + ' of ' + keys.length + '.');
    }
    return e;
  };

  R.order = function (it, L, saved, api) {
    var e = h('div', { class: 'act' }); e.appendChild(promptEl(it));
    var steps = it.steps.filter(Boolean);
    var cur = (saved && saved.answer) || mix(steps.map(function (s, i) { return i; }), seedOf(it.id));
    var list = h('ol', { class: 'order' });
    var tries = (saved && saved.tries) || 0, locked = saved && saved.done;
    function paint(marks) {
      list.innerHTML = '';
      cur.forEach(function (si, pos) {
        var li = h('li', { class: 'order-item' + (marks ? (marks[pos] ? ' right' : ' wrong') : '') });
        li.appendChild(h('span', { class: 'order-text' }, esc(steps[si])));
        if (!locked) {
          var up = h('button', { class: 'mini', type: 'button', 'aria-label': 'Move up' }, '▲');
          var dn = h('button', { class: 'mini', type: 'button', 'aria-label': 'Move down' }, '▼');
          up.disabled = pos === 0; dn.disabled = pos === cur.length - 1;
          up.addEventListener('click', function () { swap(pos, pos - 1); });
          dn.addEventListener('click', function () { swap(pos, pos + 1); });
          li.appendChild(up); li.appendChild(dn);
          li.draggable = true;
          li.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/plain', pos); });
          li.addEventListener('dragover', function (ev) { ev.preventDefault(); });
          li.addEventListener('drop', function (ev) { ev.preventDefault(); var from = +ev.dataTransfer.getData('text/plain'); move(from, pos); });
        }
        list.appendChild(li);
      });
    }
    function swap(a, b) { var t = cur[a]; cur[a] = cur[b]; cur[b] = t; paint(); focusBtn(b, a > b ? 0 : 1); }
    function move(a, b) { var x = cur.splice(a, 1)[0]; cur.splice(b, 0, x); paint(); }
    function focusBtn(pos, which) { var li = list.children[pos]; var bs = li && li.querySelectorAll('button'); if (bs && bs[which] && !bs[which].disabled) bs[which].focus(); }
    var fb = feedbackEl();
    var btn = h('button', { class: 'btn primary', type: 'button' }, 'Check my order');
    btn.addEventListener('click', function () {
      tries++;
      var marks = cur.map(function (si, pos) { return si === pos; });
      var right = marks.filter(Boolean).length, sc = right / steps.length;
      if (right === steps.length || tries >= (L.tries || 2)) {
        locked = true; paint(marks); btn.disabled = true;
        if (right < steps.length) {
          say(fb, 'bad', right + ' of ' + steps.length + ' in the right place. The right order: ' + steps.map(function (s, i) { return (i + 1) + '. ' + esc(s); }).join(' '));
        } else { say(fb, 'good', '<b>' + praise(tries) + '</b> Perfect order.'); api.celebrate && api.celebrate(btn); }
        api.onResult({ done: true, score: sc, answer: cur.slice(), tries: tries });
      } else {
        paint(marks);
        say(fb, 'try', right + ' of ' + steps.length + ' are in the right place. Move the red ones and check again.');
        api.onResult({ done: false, score: sc, answer: cur.slice(), tries: tries });
      }
    });
    e.appendChild(h('p', { class: 'small hint' }, 'Use the arrows (or drag) to put the cards in order.'));
    e.appendChild(list);
    var row = h('div', { class: 'row' }); row.appendChild(h('span', { class: 'spacer' })); row.appendChild(btn); e.appendChild(row); e.appendChild(fb);
    if (locked) { paint(cur.map(function (si, pos) { return si === pos; })); btn.disabled = true; say(fb, saved.score === 1 ? 'good' : 'bad', 'Done. ' + Math.round(saved.score * steps.length) + ' of ' + steps.length + ' in the right place.'); }
    else paint();
    return e;
  };

  R.sort = function (it, L, saved, api) {
    var e = h('div', { class: 'act' }); e.appendChild(promptEl(it));
    var groups = it.groups.filter(function (g) { return g.name; });
    var cards = sortCards(it);
    var order = mix(cards.map(function (c, i) { return i; }), seedOf(it.id));
    var place = (saved && saved.answer) || {}; // card index -> group index
    var pick = null, tries = (saved && saved.tries) || 0, locked = saved && saved.done;
    var tray = h('div', { class: 'tray' });
    var bins = h('div', { class: 'bins' });
    var binEls = it.groups.map(function (g, gi) {
      if (!g.name) return null;
      var b = h('div', { class: 'bin', role: 'button', tabindex: '0' });
      b.appendChild(h('div', { class: 'bin-name' }, esc(g.name)));
      b.appendChild(h('div', { class: 'bin-cards' }));
      function drop() { if (locked || pick == null) return; place[pick] = gi; pick = null; paint(); }
      b.addEventListener('click', function (ev) { if (ev.target.closest('.card-chip')) return; drop(); });
      b.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); drop(); } });
      b.addEventListener('dragover', function (ev) { ev.preventDefault(); });
      b.addEventListener('drop', function (ev) { ev.preventDefault(); pick = +ev.dataTransfer.getData('text/plain'); drop(); });
      bins.appendChild(b); return b;
    });
    function chip(ci, marks) {
      var c = h('button', { class: 'card-chip' + (pick === ci ? ' sel' : '') + (marks ? (place[ci] === cards[ci].group ? ' right' : ' wrong') : ''), type: 'button', draggable: 'true' }, esc(cards[ci].text));
      c.addEventListener('click', function () { if (locked) return; pick = pick === ci ? null : ci; paint(); });
      c.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/plain', ci); });
      return c;
    }
    function paint(marks) {
      tray.innerHTML = '';
      binEls.forEach(function (b) { if (b) b.querySelector('.bin-cards').innerHTML = ''; });
      order.forEach(function (ci) {
        if (place[ci] != null && binEls[place[ci]]) binEls[place[ci]].querySelector('.bin-cards').appendChild(chip(ci, marks));
        else tray.appendChild(chip(ci));
      });
      if (!tray.children.length) tray.appendChild(h('span', { class: 'small' }, locked ? '' : 'All sorted! Check when you are ready. Tap a card to move it again.'));
      binEls.forEach(function (b) { if (b) b.classList.toggle('ready', pick != null); });
      btn.disabled = locked || Object.keys(place).length < cards.length;
    }
    var fb = feedbackEl();
    var btn = h('button', { class: 'btn primary', type: 'button' }, 'Check my sorting');
    btn.addEventListener('click', function () {
      tries++;
      var right = cards.filter(function (c, ci) { return place[ci] === c.group; }).length, sc = right / cards.length;
      if (right === cards.length || tries >= (L.tries || 2)) {
        locked = true; paint(true);
        if (right < cards.length) say(fb, 'bad', right + ' of ' + cards.length + ' sorted correctly. ' + groups.map(function (g) { return '<b>' + esc(g.name) + ':</b> ' + g.items.filter(Boolean).map(esc).join(', '); }).join('; '));
        else { say(fb, 'good', '<b>' + praise(tries) + '</b> Everything is in the right group.'); api.celebrate && api.celebrate(btn); }
        api.onResult({ done: true, score: sc, answer: place, tries: tries });
      } else {
        paint(true);
        say(fb, 'try', right + ' of ' + cards.length + ' are right. The red cards went back to the tray. Try again.');
        api.onResult({ done: false, score: sc, answer: place, tries: tries });
        setTimeout(function () { cards.forEach(function (c, ci) { if (place[ci] !== c.group) delete place[ci]; }); paint(); }, 1100);
      }
    });
    e.appendChild(h('p', { class: 'small hint' }, 'Tap a card, then tap the group it belongs in (or drag it).'));
    e.appendChild(tray); e.appendChild(bins);
    var row = h('div', { class: 'row' }); row.appendChild(h('span', { class: 'spacer' })); row.appendChild(btn); e.appendChild(row); e.appendChild(fb);
    if (locked) { paint(true); say(fb, saved.score === 1 ? 'good' : 'bad', 'Done. ' + Math.round(saved.score * cards.length) + ' of ' + cards.length + ' sorted correctly.'); }
    else paint();
    return e;
  };

  /* ---------- Annotate the Text ----------
   * Students select words in the passage, pick a code, and write a note.
   * Levels fade the support: guided (models + stems), supported (stems; models unlock
   * at the target), independent (nothing until they submit, then a comparison with the
   * instructor's annotations). Paper annotations can be logged back in.
   * answer = { notes:[{p,s,e,q,code,note,src}], submitted, revealed, agree, codeAgree }
   */
  function textOffset(root, node, off) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, total = 0;
    if (node.nodeType !== 3) { // element boundary: count the text before child[off]
      var tmp = document.createRange(); tmp.setStart(root, 0); tmp.setEnd(node, off);
      var frag = tmp.cloneContents(); [].forEach.call(frag.querySelectorAll ? frag.querySelectorAll('.ann-n') : [], function (x) { x.remove(); });
      return frag.textContent.length;
    }
    while ((n = w.nextNode())) {
      if (n.parentNode.closest && n.parentNode.closest('.ann-n')) continue;
      if (n === node) return total + off;
      total += n.nodeValue.length;
    }
    return total;
  }
  function calibrate(it, notes) {
    var ps = parasOf(it.passage), models = (it.models || []).map(function (m, i) { var at = findQuote(ps, m.q); return at ? { i: i, m: m, at: at } : null; }).filter(Boolean);
    var rows = models.map(function (x) {
      var hits = notes.filter(function (n) { return n.p === x.at.p && n.s >= 0 && n.s < x.at.e && n.e > x.at.s; });
      var same = hits.some(function (n) { return n.code === x.m.code; });
      return { m: x.m, i: x.i, at: x.at, hit: hits.length > 0, same: same, yours: hits.map(function (n) { return n.code; }) };
    });
    var extra = notes.filter(function (n) { return !models.some(function (x) { return n.p === x.at.p && n.s >= 0 && n.s < x.at.e && n.e > x.at.s; }); }).length;
    var n = rows.length || 1;
    return { rows: rows, extra: extra, agree: Math.round(rows.filter(function (r) { return r.hit; }).length / n * 100), codeAgree: Math.round(rows.filter(function (r) { return r.same; }).length / n * 100), count: rows.length };
  }

  R.annotate = function (it, L, saved, api) {
    var e = h('div', { class: 'act ann-card' }); e.appendChild(promptEl(it));
    var codes = annCodes(it), lv = ANN_LEVELS[it.level] ? it.level : 'guided', paras = parasOf(it.passage), target = it.target || 5;
    var st = saved && saved.answer && typeof saved.answer === 'object' ? JSON.parse(JSON.stringify(saved.answer)) : {};
    st.notes = Array.isArray(st.notes) ? st.notes : [];
    var active = codes[0].k, pend = null;
    function codeOf(k) { return codes.filter(function (c) { return c.k === k; })[0] || { k: k, name: k, color: '#555' }; }
    function showModels() { return lv === 'guided' || (lv === 'supported' && st.revealed) || (lv === 'independent' && st.submitted); }
    function push(done) { api.onResult({ done: !!done, score: 1, answer: JSON.parse(JSON.stringify(st)), tries: 1 }); }

    var steps = h('ol', { class: 'ann-release', 'aria-label': 'Path to independent annotation' });
    ['guided', 'supported', 'independent'].forEach(function (k, i) {
      var on = k === lv, past = ['guided', 'supported', 'independent'].indexOf(lv) > i;
      steps.appendChild(h('li', { class: (on ? 'on' : '') + (past ? ' past' : '') }, '<b>' + ANN_LEVELS[k].label + '</b>' + (on ? '<span>' + esc(ANN_LEVELS[k].desc) + '</span>' : '')));
    });
    e.appendChild(steps);
    if (it.lookfors) e.appendChild(h('div', { class: 'ann-look' }, '<b>As you read, look for</b>' + rich(it.lookfors)));

    var key = h('div', { class: 'ann-key', role: 'group', 'aria-label': 'Annotation codes' });
    codes.forEach(function (c) {
      var b = h('button', { type: 'button', class: 'ann-code', 'data-k': c.k, title: c.hint }, '<i style="background:' + c.color + '">' + esc(c.k) + '</i>' + esc(c.name));
      b.addEventListener('click', function () { active = c.k; paintKey(); if (pend) drawComposer(); });
      key.appendChild(b);
    });
    function paintKey() { [].forEach.call(key.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === active)); }); }
    e.appendChild(key);
    e.appendChild(h('p', { class: 'small hint' }, 'Select words in the passage, choose a code, and write a short note on why it matters.'));

    var pass = h('div', { class: 'ann-passage' });
    var comp = h('div', { class: 'ann-comp' }); comp.hidden = true;
    var tally = h('div', { class: 'ann-tally' });
    var list = h('div', { class: 'ann-lists' });
    var fb = feedbackEl();
    var foot = h('div', { class: 'row ann-foot' });

    function paintPassage() {
      pass.innerHTML = '';
      paras.forEach(function (txt, pi) {
        var spans = [];
        st.notes.forEach(function (n, ni) { if (n.p === pi && n.s >= 0) spans.push({ s: n.s, e: n.e, c: codeOf(n.code).color, n: ni + 1, mine: true }); });
        if (showModels()) (it.models || []).forEach(function (m, mi) { var at = findQuote(paras, m.q, pi); if (at) spans.push({ s: at.s, e: at.e, c: codeOf(m.code).color, n: 'M' + (mi + 1), mine: false }); });
        var cuts = [0, txt.length]; spans.forEach(function (sp) { cuts.push(sp.s, sp.e); });
        cuts = cuts.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
        var html = '';
        for (var k = 0; k < cuts.length - 1; k++) {
          var a = cuts[k], b = cuts[k + 1], seg = esc(txt.slice(a, b));
          var cover = spans.filter(function (sp) { return sp.s <= a && sp.e >= b; });
          if (!cover.length) html += seg;
          else {
            var mine = cover.filter(function (c) { return c.mine; }), top = (mine.length ? mine : cover)[(mine.length ? mine : cover).length - 1];
            var model = cover.some(function (c) { return !c.mine; });
            html += '<mark class="ann-m' + (mine.length ? '' : ' only-model') + (model ? ' has-model' : '') + '" style="--mc:' + top.c + '">' + seg + '</mark>';
          }
          spans.filter(function (sp) { return sp.e === b; }).forEach(function (sp) { html += '<sup class="ann-n' + (sp.mine ? '' : ' model') + '">' + sp.n + '</sup>'; });
        }
        var p = h('p', { 'data-p': String(pi) }, html);
        var wrap = h('div', { class: 'ann-para' }); wrap.appendChild(h('span', { class: 'ann-pn', 'aria-hidden': 'true' }, String(pi + 1))); wrap.appendChild(p);
        pass.appendChild(wrap);
      });
    }

    function onSel() {
      if (!document.body.contains(pass)) { document.removeEventListener('selectionchange', onSel); return; }
      var sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      var r = sel.getRangeAt(0);
      var pa = r.startContainer.nodeType === 3 ? r.startContainer.parentNode : r.startContainer, pb = r.endContainer.nodeType === 3 ? r.endContainer.parentNode : r.endContainer;
      pa = pa.closest && pa.closest('[data-p]'); pb = pb.closest && pb.closest('[data-p]');
      if (!pa || !pass.contains(pa)) return;
      if (pa !== pb) { pend = null; comp.hidden = false; comp.innerHTML = '<p class="small">Keep each annotation inside one paragraph.</p>'; return; }
      var pi = +pa.dataset.p, s = textOffset(pa, r.startContainer, r.startOffset), en = textOffset(pa, r.endContainer, r.endOffset), txt = paras[pi];
      while (s < en && /\s/.test(txt[s])) s++; while (en > s && /\s/.test(txt[en - 1])) en--;
      if (en - s < 2) return;
      if (st.notes.some(function (n) { return n.p === pi && n.s === s && n.e === en; })) return; // already annotated (e.g. a selection restored after Add)
      var keep = comp.querySelector('textarea'); keep = keep ? keep.value : '';
      pend = { p: pi, s: s, e: en, q: txt.slice(s, en) };
      drawComposer(keep);
    }
    document.addEventListener('selectionchange', onSel);

    function drawComposer(keepText) {
      if (!pend) return;
      var c = codeOf(active);
      comp.hidden = false; comp.innerHTML = '';
      comp.appendChild(h('div', { class: 'ann-q' }, '<small>¶' + (pend.p + 1) + ', marked as <b style="color:' + c.color + '">' + esc(c.k + ' ' + c.name) + '</b></small>“' + esc(pend.q.length > 220 ? pend.q.slice(0, 220) + '…' : pend.q) + '”'));
      var ta = h('textarea', { class: 'answer', rows: '3', placeholder: lv === 'independent' ? 'Why does this matter?' : 'Start with a stem below, or write your own.', 'aria-label': 'Your note' });
      ta.value = keepText || '';
      if (lv !== 'independent') {
        var stems = h('div', { class: 'ann-stems' });
        (ANN_STEMS[c.name] || ['This matters because…']).forEach(function (sx) {
          var b = h('button', { type: 'button', class: 'chip' }, esc(sx));
          b.addEventListener('click', function () { ta.value = sx.replace('…', ' ').replace(/\s+$/, ' '); ta.focus(); });
          stems.appendChild(b);
        });
        comp.appendChild(stems);
      }
      comp.appendChild(ta);
      var row = h('div', { class: 'row' });
      var add = h('button', { type: 'button', class: 'btn primary small' }, 'Add annotation');
      add.addEventListener('click', function () {
        var note = ta.value.trim();
        if (!note) { ta.focus(); ta.placeholder = 'Add a short note first: what is the author doing here, and why does it matter?'; return; }
        st.notes.push({ p: pend.p, s: pend.s, e: pend.e, q: pend.q, code: active, note: note.slice(0, 600), src: 'screen' });
        pend = null; comp.hidden = true; try { window.getSelection().removeAllRanges(); } catch (x) {}
        push(st.submitted); redraw();
      });
      var cancel = h('button', { type: 'button', class: 'btn small' }, 'Cancel');
      cancel.addEventListener('click', function () { pend = null; comp.hidden = true; });
      row.appendChild(add); row.appendChild(cancel); comp.appendChild(row);
    }

    function noteLi(n, i, model) {
      var c = codeOf(n.code);
      var li = h('li', { class: model ? 'model' : '' });
      li.appendChild(h('span', { class: 'ann-badge', style: 'background:' + c.color, title: c.name }, esc(c.k)));
      var body = h('div', { class: 'ann-body' }, '<b>' + (model ? 'M' + (i + 1) : (i + 1)) + '.</b> ' + (n.p >= 0 || model ? '' : '') +
        '<q>' + esc(n.q) + '</q>' + (n.src === 'paper' ? ' <span class="ann-src">from paper' + (n.s < 0 ? ', words not found in ¶' + (n.p + 1) : '') + '</span>' : '') + '<div>' + esc(n.note) + '</div>');
      li.appendChild(body);
      if (!model) {
        var x = h('button', { type: 'button', class: 'x', 'aria-label': 'Remove annotation ' + (i + 1) }, '✕');
        x.addEventListener('click', function () { st.notes.splice(i, 1); push(st.submitted); redraw(); });
        li.appendChild(x);
      }
      return li;
    }

    function drawLists() {
      list.innerHTML = '';
      var mine = h('section'); mine.appendChild(h('h3', null, 'Your annotations'));
      if (!st.notes.length) mine.appendChild(h('p', { class: 'small' }, 'None yet. Your first one appears here.'));
      else { var ol = h('ol', { class: 'ann-ol' }); st.notes.forEach(function (n, i) { ol.appendChild(noteLi(n, i)); }); mine.appendChild(ol); }
      list.appendChild(mine);
      var models = (it.models || []).filter(function (m) { return m.q; });
      if (models.length) {
        var ms = h('section', { class: 'ann-models' });
        ms.appendChild(h('h3', null, lv === 'guided' ? 'Your instructor’s model annotations' : 'Your instructor’s annotations'));
        if (showModels()) { var ol2 = h('ol', { class: 'ann-ol' }); (it.models || []).forEach(function (m, i) { if (m.q) ol2.appendChild(noteLi({ q: m.q, code: m.code, note: m.note, p: 0 }, i, true)); }); ms.appendChild(ol2); }
        else if (lv === 'supported') {
          var need = Math.max(0, target - st.notes.length);
          if (need) ms.appendChild(h('p', { class: 'small' }, 'Locked. Add ' + need + ' more annotation' + (need === 1 ? '' : 's') + ' of your own to compare with ' + models.length + ' from your instructor.'));
          else { var rv = h('button', { type: 'button', class: 'btn small blue' }, 'Show my instructor’s annotations'); rv.addEventListener('click', function () { st.revealed = true; push(st.submitted); redraw(); }); ms.appendChild(rv); }
        } else ms.appendChild(h('p', { class: 'small' }, 'Hidden until you submit, so your reading stays your own.'));
        list.appendChild(ms);
      }
    }

    function drawTally() {
      var n = st.notes.length, pct = Math.min(100, Math.round(n / target * 100));
      var used = {}; st.notes.forEach(function (x) { used[x.code] = (used[x.code] || 0) + 1; });
      tally.innerHTML = '<div class="ann-bar"><i style="width:' + pct + '%"></i></div><span><b>' + n + '</b> of ' + target + ' annotations</span>' +
        codes.map(function (c) { return '<span class="ann-use" style="--mc:' + c.color + '">' + esc(c.k) + ' ' + (used[c.k] || 0) + '</span>'; }).join('');
    }

    function drawCalibration() {
      var old = e.querySelector('.ann-cal'); if (old) old.remove();
      if (!st.submitted || !(it.models || []).some(function (m) { return m.q; })) return;
      var cal = calibrate(it, st.notes);
      var box = h('div', { class: 'ann-cal' });
      box.innerHTML = '<h3>How your reading compares</h3><div class="ann-cal-figs"><div><b>' + cal.agree + '%</b>of your instructor’s passages you also marked</div><div><b>' + cal.codeAgree + '%</b>marked with the same code</div><div><b>' + cal.extra + '</b>passages only you marked</div></div>';
      var ul = h('ul', { class: 'ann-cal-list' });
      cal.rows.forEach(function (r) {
        var c = codeOf(r.m.code);
        ul.appendChild(h('li', { class: r.same ? 'same' : r.hit ? 'hit' : 'miss' }, '<b>M' + (r.i + 1) + '</b> <q>' + esc(r.m.q) + '</q><br>' +
          (r.same ? 'You marked this as ' + esc(c.name) + ' too.' : r.hit ? 'You marked this, as ' + r.yours.map(function (k) { return esc(codeOf(k).name); }).join(', ') + '; your instructor used ' + esc(c.name) + '.' : 'You did not mark this. Your instructor coded it ' + esc(c.name) + '.')));
      });
      box.appendChild(ul);
      box.appendChild(h('p', { class: 'small' }, cal.extra ? 'Passages only you marked are not wrong. Bring them to your coaching conference; they are often the best conversations.' : 'Bring this comparison to your coaching conference.'));
      st.agree = cal.agree; st.codeAgree = cal.codeAgree;
      list.after(box);
    }

    function drawFoot() {
      foot.innerHTML = '';
      if (api.paper) { var pp = h('button', { type: 'button', class: 'btn small' }, 'Print the paper version'); pp.addEventListener('click', function () { api.paper(it); }); foot.appendChild(pp); }
      foot.appendChild(h('span', { class: 'spacer' }));
      var sub = h('button', { type: 'button', class: 'btn primary' }, st.submitted ? 'Update submission' : 'Submit annotations');
      sub.addEventListener('click', function () {
        if (st.notes.length < target) { say(fb, 'try', 'Add ' + (target - st.notes.length) + ' more annotation' + (target - st.notes.length === 1 ? '' : 's') + ' to reach the target of ' + target + '.'); return; }
        var first = !st.submitted; st.submitted = true; redraw(); push(true);
        say(fb, 'good', first ? 'Submitted. ' + (lv === 'independent' && (it.models || []).length ? 'Your instructor’s annotations are now visible for comparison.' : 'You can keep refining and update your submission.') : 'Submission updated.');
      });
      foot.appendChild(sub);
    }

    /* paper bridge */
    var paper = h('details', { class: 'ann-paper' });
    paper.appendChild(h('summary', null, 'Annotated on paper? Log those annotations here'));
    var pf = h('div', { class: 'ann-pf' });
    var pSel = h('select', { 'aria-label': 'Paragraph' }); paras.forEach(function (x, i) { pSel.appendChild(h('option', { value: String(i) }, '¶' + (i + 1))); });
    var cSel = h('select', { 'aria-label': 'Code' }); codes.forEach(function (c) { cSel.appendChild(h('option', { value: c.k }, esc(c.k + ' ' + c.name))); });
    var qIn = h('input', { type: 'text', class: 'text', placeholder: 'Words you marked, copied exactly' });
    var nIn = h('input', { type: 'text', class: 'text', placeholder: 'Your margin note' });
    var pAdd = h('button', { type: 'button', class: 'btn small' }, 'Add from paper');
    var pMsg = h('span', { class: 'small' });
    pAdd.addEventListener('click', function () {
      var pi = +pSel.value, q = qIn.value.trim(), note = nIn.value.trim();
      if (!q || !note) { pMsg.textContent = 'Add the words you marked and your note.'; return; }
      var at = findQuote(paras, q, pi);
      st.notes.push({ p: pi, s: at ? at.s : -1, e: at ? at.e : -1, q: at ? paras[pi].slice(at.s, at.e) : q, code: cSel.value, note: note.slice(0, 600), src: 'paper' });
      qIn.value = ''; nIn.value = ''; pMsg.textContent = at ? 'Added and highlighted in ¶' + (pi + 1) + '.' : 'Added. Those exact words were not found in ¶' + (pi + 1) + ', so it is kept as a note without a highlight.';
      push(st.submitted); redraw();
    });
    [pSel, cSel, qIn, nIn, pAdd, pMsg].forEach(function (x) { pf.appendChild(x); });
    paper.appendChild(pf);

    function redraw() { paintPassage(); drawTally(); drawLists(); drawCalibration(); drawFoot(); }
    e.appendChild(tally); e.appendChild(pass); e.appendChild(comp); e.appendChild(list); e.appendChild(paper); e.appendChild(foot); e.appendChild(fb);
    paintKey(); redraw();
    if (st.submitted) say(fb, 'good', 'Submitted. You can keep refining your annotations and update your submission.');
    return e;
  };

  /* ---------- Coaching Conference ----------
   * Self-assessment against the instructor's criteria, reflection, a goal, and a next step.
   * Pulls in the student's annotation record from Annotate cards in the same lesson.
   * answer = { ratings:{i:level}, evidence:{i:text}, reflect:[...], goal:{what,how,evidence,by}, next }
   */
  R.coach = function (it, L, saved, api) {
    var e = h('div', { class: 'act coach-card' }); e.appendChild(promptEl(it));
    var a = saved && saved.answer && typeof saved.answer === 'object' ? JSON.parse(JSON.stringify(saved.answer)) : {};
    a.ratings = a.ratings || {}; a.evidence = a.evidence || {}; a.reflect = a.reflect || []; a.goal = a.goal || {};
    var levels = it.levels && it.levels.length > 1 ? it.levels : COACH_LEVELS;
    var crit = (it.criteria || []).filter(function (c) { return c.name; });
    var results = api.results || {};

    var anns = L.items.filter(function (x) { return x.type === 'annotate'; });
    if (anns.length) {
      var rec = h('div', { class: 'coach-rec' });
      rec.appendChild(h('h3', null, 'Your annotation record in this lesson'));
      var rows = anns.map(function (x) {
        var r = results[x.id], ans = r && r.answer || {}, n = (ans.notes || []).length, paper = (ans.notes || []).filter(function (z) { return z.src === 'paper'; }).length;
        var agree = ans.submitted && (x.models || []).some(function (m) { return m.q; }) ? calibrate(x, ans.notes || []).agree + '%' : '–';
        return '<tr><td>' + esc(x.section || x.prompt.slice(0, 40)) + '</td><td>' + esc(ANN_LEVELS[x.level].label) + '</td><td>' + n + (paper ? ' (' + paper + ' paper)' : '') + '</td><td>' + (ans.submitted ? 'Submitted' : n ? 'In progress' : 'Not started') + '</td><td>' + agree + '</td></tr>';
      }).join('');
      rec.appendChild(h('div', { class: 'table-wrap' }, '<table><thead><tr><th>Card</th><th>Support</th><th>Annotations</th><th>Status</th><th>Matched instructor</th></tr></thead><tbody>' + rows + '</tbody></table>'));
      e.appendChild(rec);
    }

    if (crit.length) {
      var rub = h('div', { class: 'coach-rub' });
      rub.appendChild(h('h3', null, 'Rate your own work'));
      crit.forEach(function (c, ci) {
        var row = h('div', { class: 'coach-row' });
        row.appendChild(h('div', { class: 'coach-crit' }, '<b>' + esc(c.name) + '</b>' + (c.desc ? '<span>' + esc(c.desc) + '</span>' : '')));
        var g = h('div', { class: 'coach-lv', role: 'radiogroup', 'aria-label': c.name });
        levels.forEach(function (lvName, li) {
          var b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(a.ratings[ci] === li) }, '<b>' + (li + 1) + '</b>' + esc(lvName));
          b.addEventListener('click', function () { a.ratings[ci] = li; [].forEach.call(g.children, function (x, k) { x.setAttribute('aria-checked', String(k === li)); }); });
          g.appendChild(b);
        });
        row.appendChild(g);
        var ev = h('input', { type: 'text', class: 'text', placeholder: 'Evidence, e.g. annotation 4 in the independent round', 'aria-label': 'Evidence for ' + c.name });
        ev.value = a.evidence[ci] || '';
        ev.addEventListener('input', function () { a.evidence[ci] = ev.value; });
        row.appendChild(ev);
        rub.appendChild(row);
      });
      e.appendChild(rub);
    }

    var qs = (it.reflect || []).filter(Boolean);
    if (qs.length) {
      var rf = h('div', { class: 'coach-ref' }); rf.appendChild(h('h3', null, 'Reflect'));
      qs.forEach(function (q, qi) {
        var lab = h('label', { class: 'field' }, '<span>' + esc(q) + '</span>');
        var ta = h('textarea', { class: 'answer', rows: '3' }); ta.value = a.reflect[qi] || '';
        ta.addEventListener('input', function () { a.reflect[qi] = ta.value; });
        lab.appendChild(ta); rf.appendChild(lab);
      });
      e.appendChild(rf);
    }

    if (it.goal) {
      var gl = h('div', { class: 'coach-goal' }); gl.appendChild(h('h3', null, 'Set one goal for next time'));
      [['what', 'My goal', 'e.g. Code evidence accurately without stems'], ['how', 'What I will do', 'e.g. Annotate the next article before looking at any model'], ['evidence', 'How I will know', 'e.g. At least 70% of my codes match my instructor’s'], ['by', 'By when', 'e.g. Week 6 reading']].forEach(function (f) {
        var lab = h('label', { class: 'field' }, '<span>' + f[1] + '</span>');
        var inp = h('input', { type: 'text', class: 'text', placeholder: f[2] }); inp.value = a.goal[f[0]] || '';
        inp.addEventListener('input', function () { a.goal[f[0]] = inp.value; });
        lab.appendChild(inp); gl.appendChild(lab);
      });
      e.appendChild(gl);
    }

    var nx = h('div', { class: 'coach-next' }); nx.appendChild(h('h3', null, 'My next step'));
    NEXT_STEPS.forEach(function (s) {
      var lab = h('label', { class: 'check' }); var r = h('input', { type: 'radio', name: 'next-' + it.id, value: s });
      if (a.next === s) r.checked = true;
      r.addEventListener('change', function () { a.next = s; });
      lab.appendChild(r); lab.appendChild(h('span', null, esc(s))); nx.appendChild(lab);
    });
    e.appendChild(nx);

    var fb = feedbackEl();
    var ff = h('div', { class: 'coach-ff' });
    function showFF() { if (it.feedforward) { ff.innerHTML = '<h3>From your instructor</h3>' + rich(it.feedforward); ff.hidden = false; } }
    ff.hidden = true;
    var row = h('div', { class: 'row' }); row.appendChild(h('span', { class: 'spacer' }));
    var btn = h('button', { type: 'button', class: 'btn primary' }, 'Save for my conference');
    btn.addEventListener('click', function () {
      var rated = Object.keys(a.ratings).length;
      if (crit.length && rated < crit.length) { say(fb, 'try', 'Rate all ' + crit.length + ' criteria first (' + rated + ' done).'); return; }
      if (qs.length && !a.reflect.some(function (x) { return x && x.trim(); })) { say(fb, 'try', 'Answer at least one reflection question.'); return; }
      if (it.goal && !(a.goal.what || '').trim()) { say(fb, 'try', 'Write your goal for next time.'); return; }
      api.onResult({ done: true, score: 1, answer: JSON.parse(JSON.stringify(a)), tries: 1 });
      say(fb, 'good', 'Saved. This goes with your submission, so your instructor sees it before you meet. You can still edit and save again.');
      showFF();
    });
    row.appendChild(btn);
    e.appendChild(row); e.appendChild(fb); e.appendChild(ff);
    if (saved && saved.done) { say(fb, 'good', 'Saved for your conference. You can still edit and save again.'); showFF(); }
    return e;
  };

  /* ---------- Growth Reflection (ported from the BVA Lesson Lab, collegiate wording) ----------
   * Metacognition with growth-mindset questions picked from how the student did on the scored cards before it,
   * how the session felt, and (new here) their annotation comparison. Credit for completing it.
   * answer = { f: feeling, h: [strategies], o: other, c: confidence 1-4, q: [questions], t: [answers], r: [swaps], p: score %, b: band }
   */
  var REFLECT_FEEL = ['Comfortable', 'Appropriately challenging', 'Difficult, but I persisted', 'I got stuck'];
  var REFLECT_HELP = ['Re-read the text closely', 'Revised after a mistake', 'Took structured notes', 'Mapped or diagrammed ideas', 'Checked my reasoning', 'Reviewed the slides or models', 'Asked a peer or my instructor', 'Stepped away and came back'];
  var REFLECT_CONF = [['Not yet', 'I need more practice'], ['With support', 'I can do it with notes or models'], ['Mostly', 'I can do most of it independently'], ['I could teach it', 'I could explain it to a peer']];
  var REFLECT_STARTERS = ['I used to think…, but now I think…', 'At first I…, but then I…', 'A strategy that worked for me was…', 'My mistake on … showed me…', 'I am still developing…', 'Next time I will…'];
  var REFLECT_QS = {
    tough: [
      'Which item challenged you most? What made it difficult, and what approach would you try next time?',
      'Choose one error from this session. What does it reveal about your current understanding?',
      'You have not mastered this yet. What is one concrete next step that would move you closer?',
      'When you got stuck, what did you do? What other strategy could you try next time?',
      'What resource, person, or office hour could help you here? What specifically will you ask?',
      'Think of a skill that was once hard for you and is now routine. What got you there, and how could you apply that here?'
    ],
    mixed: [
      'What do you understand now that you did not understand at the start of this session?',
      'Which strategy served you best today, and why do you think it worked?',
      'Look at an item you missed. How would you explain the error to a classmate who made the same one?',
      'What still feels unclear? What will you do to clarify it before the next class?',
      'Where did you have to work hardest today? What did that effort help you learn?'
    ],
    strong: [
      'What contributed to your success here? How could you transfer that strategy to another course?',
      'Did any of this feel easy? How could you raise the level of challenge for yourself next time?',
      'How would you teach this to a peer who is struggling with it?',
      'Which item made you think hardest, even though you answered it correctly? Walk through your reasoning.',
      'What harder question about this topic would you like to pursue next?'
    ],
    any: [
      'I used to think ___. Now I think ___. Explain what changed your thinking.',
      'What was the most challenging part of this session, and how did you work through it?',
      'What is one goal for the next session, and what will you do to reach it?',
      'What did this session teach you about how you learn best?'
    ]
  };
  var REFLECT_NOTE = {
    tough: 'Thank you for an honest reflection. Productive struggle is where durable learning happens.',
    mixed: 'Thank you. Noticing which strategies work for you is how you become a more effective learner.',
    strong: 'Thank you. Look for your next challenge; that is where you will grow most.',
    any: 'Thank you. Reflecting on how you learn makes you a stronger learner.'
  };
  var REFLECT_BANDS = { tough: 'After a struggle (below 60%, or stuck)', mixed: 'In the middle (60 to 84%)', strong: 'After a strong session (85% and up)', any: 'No scored items before it' };
  function reflectSoFar(it, L, results) {
    var out = { n: 0, pct: null, missed: [], ann: [] }, at = L && L.items ? L.items.indexOf(it) : -1;
    if (!results || at < 0) return out;
    var sum = 0;
    L.items.slice(0, at).forEach(function (x) {
      var r = results[x.id];
      if (x.type === 'annotate' && r && r.answer && r.answer.submitted && (x.models || []).some(function (m) { return m.q; })) {
        out.ann.push({ name: x.section || 'Annotation', level: (ANN_LEVELS[x.level] || ANN_LEVELS.guided).label, agree: calibrate(x, r.answer.notes || []).agree });
      }
      if (!isGraded(x) || !r || !r.done) return;
      var s = Math.max(0, Math.min(1, Number(r.score) || 0));
      out.n++; sum += s;
      if (s < 1) out.missed.push(String(x.prompt || TYPES[x.type].label).replace(/\*+/g, '').replace(/\s+/g, ' ').trim());
    });
    if (out.n) out.pct = Math.round(sum / out.n * 100);
    return out;
  }
  function reflectBand(pct, f) {
    var b = pct == null ? (f == null ? 'any' : f === 0 ? 'strong' : f === 1 ? 'mixed' : 'tough') : pct < 60 ? 'tough' : pct < 85 ? 'mixed' : 'strong';
    if (pct != null && f === 3 && b === 'strong') b = 'mixed';
    if (pct != null && f === 0 && b === 'tough') b = 'mixed';
    return b;
  }
  function reflectQs(it, band, r) {
    var own = (it.own || []).filter(Boolean);
    if (it.mode === 'own' && own.length) return own.slice(0, 3);
    var bank = REFLECT_QS[band] || REFLECT_QS.any, n = Math.max(1, Math.min(3, it.nq || 1)), start = seedOf(String(it.id) + band), out = [];
    for (var i = 0; i < n; i++) {
      var k = (start + i + n * ((r && r[i]) || 0)) % bank.length, guard = 0;
      while (out.indexOf(bank[k]) >= 0 && guard++ < bank.length) k = (k + 1) % bank.length;
      out.push(bank[k]);
    }
    if (it.mode === 'both' && own.length) out = own.slice(0, 2).concat(out).slice(0, 4);
    return out;
  }
  function reflectDetail(it, a) {
    a = a || {};
    var helped = (a.h || []).map(function (i) { return REFLECT_HELP[i]; }).filter(Boolean);
    if (a.o) helped.push(String(a.o));
    return {
      feel: a.f != null && REFLECT_FEEL[a.f] ? REFLECT_FEEL[a.f] : '',
      conf: a.c || null, confLabel: a.c && REFLECT_CONF[a.c - 1] ? REFLECT_CONF[a.c - 1][0] : '',
      helped: helped, pct: a.p == null ? null : a.p, band: a.b || '',
      qa: (a.q || []).map(function (q, i) { return { q: q, a: String((a.t || [])[i] || '') }; })
    };
  }

  R.reflect = function (it, L, saved, api) {
    var e = h('div', { class: 'act act-reflect' }); e.appendChild(promptEl(it));
    var so = reflectSoFar(it, L, api.results);
    var a = saved && saved.answer ? JSON.parse(JSON.stringify(saved.answer)) : { f: null, h: [], o: '', c: null, q: [], t: [], r: [] };
    a.r = a.r || []; a.t = a.t || []; a.h = a.h || []; a.q = a.q || [];
    var fb = feedbackEl();
    if (so.n || so.ann.length) {
      var how = h('div', { class: 'rf-how' });
      if (so.n) how.appendChild(h('p', null, '<b>How it went:</b> you earned <b>' + so.pct + '%</b> on the ' + (so.n === 1 ? 'scored item' : so.n + ' scored items') + ' so far.' + (so.missed.length ? '' : ' You answered every one correctly, so this is a good moment to stretch.')));
      if (so.missed.length) {
        how.appendChild(h('p', { class: 'small' }, '<b>Not yet</b> is not <b>never</b>. These are worth revisiting:'));
        var ul = h('ul', { class: 'rf-notyet' });
        so.missed.slice(0, 3).forEach(function (p) { ul.appendChild(h('li', null, esc(p.length > 120 ? p.slice(0, 119) + '…' : p))); });
        if (so.missed.length > 3) ul.appendChild(h('li', { class: 'small' }, 'and ' + (so.missed.length - 3) + ' more'));
        how.appendChild(ul);
      }
      so.ann.forEach(function (x) { how.appendChild(h('p', { class: 'small' }, '<b>' + esc(x.name) + '</b> (' + esc(x.level) + '): you marked ' + x.agree + '% of the passages your instructor marked.')); });
      e.appendChild(how);
    }
    function sec(title, sub) { var s = h('div', { class: 'rf-sec' }); s.appendChild(h('h3', null, title)); if (sub) s.appendChild(h('p', { class: 'small hint' }, sub)); e.appendChild(s); return s; }
    function chips(box, list, isOn, onTap, role) {
      var row = h('div', { class: 'rf-chips', role: role === 'radio' ? 'radiogroup' : 'group' });
      list.forEach(function (lab, i) {
        var b = h('button', { type: 'button', class: 'rf-chip' + (isOn(i) ? ' on' : ''), role: role, 'aria-checked': String(isOn(i)) }, lab);
        b.addEventListener('click', function () { onTap(i); [].forEach.call(row.children, function (c, j) { c.classList.toggle('on', isOn(j)); c.setAttribute('aria-checked', String(isOn(j))); }); });
        row.appendChild(b);
      });
      box.appendChild(row); return row;
    }
    var n = 1;
    if (it.feel !== false) {
      var s1 = sec((n++) + '. How did this session feel?');
      chips(s1, REFLECT_FEEL.map(esc), function (i) { return a.f === i; }, function (i) { a.f = i; pickQs(); }, 'radio');
    }
    if (it.help !== false) {
      var s2 = sec((n++) + '. What helped you learn?', 'Choose all that apply.');
      chips(s2, REFLECT_HELP.map(esc), function (i) { return a.h.indexOf(i) >= 0; }, function (i) { var k = a.h.indexOf(i); if (k >= 0) a.h.splice(k, 1); else a.h.push(i); }, 'checkbox');
      var other = h('input', { type: 'text', class: 'rf-other', placeholder: 'Another strategy that helped (optional)', 'aria-label': 'Another strategy that helped', maxlength: '200' });
      other.value = a.o || ''; other.addEventListener('input', function () { a.o = other.value; });
      s2.appendChild(other);
    }
    var s3 = sec((n++) + '. Think it through', it.minWords ? 'Write at least ' + it.minWords + ' words for each. Use a sentence starter if it helps.' : 'Use a sentence starter if it helps.');
    var qBox = h('div', { class: 'rf-qs' }); s3.appendChild(qBox);
    function band() { return reflectBand(so.n ? so.pct : null, a.f); }
    function pickQs() {
      var fresh = reflectQs(it, band(), a.r);
      if (!a.q.length || !a.t.some(function (t) { return t && t.trim(); })) a.q = fresh;
      drawQs();
    }
    function drawQs() {
      qBox.innerHTML = '';
      a.q.forEach(function (q, qi) {
        var w = h('div', { class: 'rf-q' });
        var top = h('div', { class: 'rf-qtop' });
        top.appendChild(h('p', { class: 'rf-qtext', id: it.id + '-q' + qi }, esc(q)));
        if (it.mode !== 'own' && !(it.mode === 'both' && qi < (it.own || []).filter(Boolean).slice(0, 2).length)) {
          var sw = h('button', { type: 'button', class: 'chip small rf-swap', title: 'Get a different question' }, 'Different question');
          sw.addEventListener('click', function () { a.r[qi] = (a.r[qi] || 0) + 1; var next = reflectQs(it, band(), a.r); a.q[qi] = next[qi]; drawQs(); });
          top.appendChild(sw);
        }
        w.appendChild(top);
        var ta = h('textarea', { class: 'answer', rows: '4', placeholder: 'Your thinking…', 'aria-labelledby': it.id + '-q' + qi });
        ta.value = a.t[qi] || '';
        var cnt = h('span', { class: 'small' });
        function upd() { a.t[qi] = ta.value; var k = words(ta.value); cnt.textContent = k + ' word' + (k === 1 ? '' : 's') + (it.minWords ? ' (at least ' + it.minWords + ')' : ''); }
        ta.addEventListener('input', upd); upd();
        var st = h('div', { class: 'rf-starters', 'aria-label': 'Sentence starters' });
        REFLECT_STARTERS.forEach(function (s) {
          var b = h('button', { type: 'button', class: 'rf-starter' }, esc(s));
          b.addEventListener('click', function () {
            var add = s.replace(/…/g, ' ___ ').replace(/\s+,/g, ',').replace(/ +/g, ' ').trim();
            var from = ta.value.trim() ? ta.value.replace(/\s*$/, ' ').length : 0;
            ta.value = (from ? ta.value.replace(/\s*$/, ' ') : '') + add; upd(); ta.focus();
            var p = ta.value.indexOf('___', from); try { if (p >= 0) ta.setSelectionRange(p, p + 3); } catch (x) {}
          });
          st.appendChild(b);
        });
        w.appendChild(ta); w.appendChild(cnt); w.appendChild(st);
        qBox.appendChild(w);
      });
    }
    if (!a.q.length) pickQs(); else drawQs();
    if (it.conf !== false) {
      var s4 = sec((n++) + '. How confident are you that you could do this independently now?');
      chips(s4, REFLECT_CONF.map(function (c, i) { return '<b>' + (i + 1) + '</b> ' + esc(c[0]) + '<small>' + esc(c[1]) + '</small>'; }), function (i) { return a.c === i + 1; }, function (i) { a.c = i + 1; }, 'radio').classList.add('rf-conf');
    }
    var row = h('div', { class: 'row' }); row.appendChild(h('span', { class: 'spacer' }));
    var go = h('button', { type: 'button', class: 'btn primary' }, 'Save my reflection');
    go.addEventListener('click', function () {
      if (it.feel !== false && a.f == null) { say(fb, 'try', 'Choose how this session felt first.'); return; }
      var need = it.minWords || 3, short = a.q.findIndex(function (q, i) { return words(a.t[i] || '') < need; });
      if (short >= 0) { say(fb, 'try', a.q.length > 1 ? 'Add more to question ' + (short + 1) + '. Aim for at least ' + need + ' words.' : 'Add a little more. Aim for at least ' + need + ' words.'); return; }
      if (/_{3,}/.test(a.t.join(' '))) { say(fb, 'try', 'Fill in each ___ blank with your own words first.'); return; }
      if (it.conf !== false && !a.c) { say(fb, 'try', 'Choose how confident you are (1 to 4) first.'); return; }
      a.p = so.n ? so.pct : null; a.b = band();
      a.t = a.t.slice(0, a.q.length).map(function (t) { return String(t || '').trim().slice(0, 2000); });
      api.onResult({ done: true, score: 1, answer: JSON.parse(JSON.stringify(a)), tries: 1 });
      say(fb, 'good', '<b>' + REFLECT_NOTE[a.b] + '</b> You can still revise it and save again.');
    });
    row.appendChild(go); e.appendChild(row); e.appendChild(fb);
    if (saved && saved.done) say(fb, 'good', 'Saved. You can still revise it and save again.');
    return e;
  };

  function render(it, L, saved, api) {
    var fn = R[it.type];
    return fn ? fn(it, L, saved || null, api || { onResult: function () {} }) : h('div', null, 'Unknown card');
  }

  /* answer text for the Canvas submission / CSV */
  function answerText(it, r) {
    if (!r) return '';
    var a = r.answer;
    switch (it.type) {
      case 'poll': return String(a || '');
      case 'check': return it.choices[a] != null ? it.choices[a] : '';
      case 'open': return String(a || '');
      case 'draw': return a ? '(drawing)' : '';
      case 'blanks': return (a || []).join(', ');
      case 'order': return (a || []).map(function (si) { return it.steps.filter(Boolean)[si]; }).join(' > ');
      case 'match': var p = usablePairs(it); return Object.keys(a || {}).map(function (k) { return p[k][0] + ' = ' + (p[a[k]] ? p[a[k]][1] : '?'); }).join('; ');
      case 'sort': var cs = sortCards(it), gs = it.groups; return Object.keys(a || {}).map(function (k) { return cs[k].text + ' -> ' + (gs[a[k]] ? gs[a[k]].name : '?'); }).join('; ');
      case 'annotate':
        if (!a || !a.notes) return '';
        var cds = annCodes(it), nm = function (k) { var c = cds.filter(function (x) { return x.k === k; })[0]; return c ? c.name : k; };
        var cal = a.submitted && (it.models || []).some(function (m) { return m.q; }) ? calibrate(it, a.notes) : null;
        return (it.level ? ANN_LEVELS[it.level].label + ' level. ' : '') + a.notes.length + ' annotations' + (cal ? ', matched ' + cal.agree + '% of instructor passages (' + cal.codeAgree + '% same code)' : '') + '.\n' +
          a.notes.map(function (n, i) { return (i + 1) + '. [' + nm(n.code) + '] ¶' + (n.p + 1) + ' "' + n.q + '": ' + n.note + (n.src === 'paper' ? ' (from paper)' : ''); }).join('\n');
      case 'reflect': var rd = reflectDetail(it, a); return [rd.feel ? 'Felt: ' + rd.feel : '', rd.helped.length ? 'Helped: ' + rd.helped.join(', ') : '', rd.conf ? 'Confidence: ' + rd.conf + ' of 4 (' + rd.confLabel + ')' : '']
        .concat(rd.qa.map(function (x) { return x.q + '\n' + x.a; })).filter(Boolean).join('\n');
      case 'coach':
        if (!a) return '';
        var lv = it.levels && it.levels.length > 1 ? it.levels : COACH_LEVELS, cr = (it.criteria || []).filter(function (c) { return c.name; }), qs = (it.reflect || []).filter(Boolean);
        return cr.map(function (c, i) { return c.name + ': ' + (a.ratings && a.ratings[i] != null ? lv[a.ratings[i]] : 'not rated') + (a.evidence && a.evidence[i] ? ' (evidence: ' + a.evidence[i] + ')' : ''); }).join('\n') +
          (qs.length ? '\n' + qs.map(function (q, i) { return q + ' ' + ((a.reflect || [])[i] || '(no answer)'); }).join('\n') : '') +
          (a.goal && a.goal.what ? '\nGoal: ' + a.goal.what + (a.goal.how ? '. Plan: ' + a.goal.how : '') + (a.goal.evidence ? '. Measure: ' + a.goal.evidence : '') + (a.goal.by ? '. By: ' + a.goal.by : '') : '') +
          (a.next ? '\nNext step: ' + a.next : '');
    }
    return '';
  }


  /* ---------- lesson look (themes) ---------- */
  var FONTS = {
    rounded:  { label: 'Rounded and friendly', d: 'Fredoka, Nunito, system-ui, sans-serif', b: 'Nunito, system-ui, sans-serif' },
    clean:    { label: 'Clean and modern', d: '"Segoe UI", system-ui, -apple-system, Helvetica, Arial, sans-serif', b: '"Segoe UI", system-ui, -apple-system, Helvetica, Arial, sans-serif' },
    readable: { label: 'Extra readable (Lexend)', d: 'Lexend, system-ui, sans-serif', b: 'Lexend, system-ui, sans-serif', gf: 'Lexend:wght@400;600;700' },
    hyper:    { label: 'Low-vision friendly (Atkinson)', d: '"Atkinson Hyperlegible", system-ui, sans-serif', b: '"Atkinson Hyperlegible", system-ui, sans-serif', gf: 'Atkinson+Hyperlegible:wght@400;700' },
    scholarly: { label: 'Scholarly (Source Serif + Source Sans)', d: '"Source Serif 4", Georgia, serif', b: '"Source Sans 3", "Segoe UI", system-ui, sans-serif', gf: 'Source+Serif+4:opsz,wght@8..60,600;8..60,700&family=Source+Sans+3:wght@400;600;700' },
    classic:  { label: 'Classic book', d: 'Georgia, "Times New Roman", serif', b: 'Georgia, "Times New Roman", serif' },
    marker:   { label: 'Hand-lettered titles', d: '"Patrick Hand", "Comic Sans MS", cursive', b: 'Nunito, system-ui, sans-serif', gf: 'Patrick+Hand' },
    typewriter: { label: 'Typewriter', d: '"Courier Prime", "Courier New", monospace', b: 'Nunito, system-ui, sans-serif', gf: 'Courier+Prime:wght@400;700' }
  };
  var PATTERNS = { dots: 'Dots', grid: 'Graph paper', lines: 'Notebook lines', waves: 'Waves', none: 'Plain' };
  var CARDS = { bold: 'Bold outline', soft: 'Soft shadow', flat: 'Flat' };
  var THEMES = {
    neumann:    { label: 'Navy and Gold', accent: '#1d3a69', accent2: '#13294b', bg: '#f3f4f7', pattern: 'none', font: 'scholarly', cards: 'soft', corners: 'square' },
    seminar:    { label: 'Seminar',    accent: '#13294b', accent2: '#8a6d1f', bg: '#ffffff', pattern: 'none',  font: 'scholarly', cards: 'flat', corners: 'square' },
    pop:        { label: 'Pop',        accent: '#ff3f80', accent2: '#2f6bff', bg: '#eef5ff', pattern: 'dots',  font: 'rounded',  cards: 'bold', corners: 'round' },
    trail:      { label: 'Trail',      accent: '#2fbf71', accent2: '#8e6cf0', bg: '#e6f7f1', pattern: 'dots',  font: 'rounded',  cards: 'bold', corners: 'round' },
    ocean:      { label: 'Ocean',      accent: '#1f7ae0', accent2: '#0f9fae', bg: '#e4f0fc', pattern: 'waves', font: 'rounded',  cards: 'bold', corners: 'round' },
    sunset:     { label: 'Sunset',     accent: '#e2445c', accent2: '#f07b22', bg: '#fff0e4', pattern: 'dots',  font: 'rounded',  cards: 'bold', corners: 'round' },
    chalkboard: { label: 'Chalkboard', accent: '#ffd23f', accent2: '#4cc9f0', bg: '#26443a', pattern: 'none',  font: 'marker',   cards: 'soft', corners: 'round' },
    notebook:   { label: 'Notebook',   accent: '#2f55d4', accent2: '#d1495b', bg: '#fbfaf4', pattern: 'lines', font: 'classic',  cards: 'flat', corners: 'square' },
    studio:     { label: 'Studio',     accent: '#4338ca', accent2: '#0f766e', bg: '#f3f4f7', pattern: 'none',  font: 'clean',    cards: 'soft', corners: 'square' },
    space:      { label: 'Night Sky',  accent: '#a78bfa', accent2: '#f472b6', bg: '#151a3a', pattern: 'dots',  font: 'readable', cards: 'soft', corners: 'round' }
  };
  function hex(c, d) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : d; }
  function lum(c) {
    var n = parseInt(c.slice(1), 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  function inkOn(c) { return lum(c) > 0.42 ? '#14213d' : '#ffffff'; }
  function mixHex(a, b, t) {
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), out = '#';
    [16, 8, 0].forEach(function (sh) { var v = Math.round(((x >> sh) & 255) * (1 - t) + ((y >> sh) & 255) * t); out += ('0' + v.toString(16)).slice(-2); });
    return out;
  }
  function cleanTheme(t) {
    t = t && typeof t === 'object' ? t : {};
    var base = THEMES[t.preset] || THEMES.neumann;
    return {
      preset: THEMES[t.preset] ? t.preset : 'neumann',
      accent: hex(t.accent, base.accent), accent2: hex(t.accent2, base.accent2), bg: hex(t.bg, base.bg),
      pattern: PATTERNS[t.pattern] ? t.pattern : base.pattern,
      font: FONTS[t.font] ? t.font : base.font,
      cards: CARDS[t.cards] ? t.cards : base.cards,
      corners: t.corners === 'square' || t.corners === 'round' ? t.corners : base.corners,
      banner: str(t.banner, 1000),
      size: t.size === 'big' ? 'big' : 'normal'
    };
  }
  function themeCss(raw) {
    var t = cleanTheme(raw), f = FONTS[t.font], dark = lum(t.bg) < 0.18;
    var dots = dark ? mixHex(t.bg, '#ffffff', 0.12) : mixHex(t.bg, '#1d1d3b', 0.1);
    var pat = {
      dots: ['radial-gradient(' + dots + ' 2px, transparent 2.5px)', '26px 26px'],
      grid: ['linear-gradient(' + dots + ' 1px, transparent 1px), linear-gradient(90deg, ' + dots + ' 1px, transparent 1px)', '28px 28px'],
      lines: ['linear-gradient(transparent 31px, ' + dots + ' 32px)', '100% 32px'],
      waves: ['radial-gradient(circle at 50% 100%, transparent 14px, ' + dots + ' 15px, ' + dots + ' 17px, transparent 18px)', '40px 22px'],
      none: ['none', 'auto']
    }[t.pattern];
    var css = ':root{--bg:' + t.bg + ';--accent:' + t.accent + ';--accent-ink:' + inkOn(t.accent) + ';--accent2:' + t.accent2 + ';--accent2-ink:' + inkOn(t.accent2) +
      ';--page-ink:' + (dark ? '#f4f3ff' : '#14213d') + ';--pattern:' + pat[0] + ';--pattern-size:' + pat[1] + ';--font-d:' + f.d + ';--font-b:' + f.b + ';' +
      (t.corners === 'square' ? '--r:6px;' : '') + '}';
    if (t.cards === 'soft') {
      css += '.card{border:0;box-shadow:0 10px 30px rgba(20,20,50,.18)}' +
        '.btn,.choice,.tile,.order-item,.bin,.stat,.chip,textarea.answer,.draw-pad{border-width:1.5px;border-color:#cfd2e0;box-shadow:0 2px 6px rgba(20,20,50,.08)}' +
        '.btn:active:not(:disabled){box-shadow:none}.btn.primary,.btn.blue,.btn.orange{border-color:transparent}';
    } else if (t.cards === 'flat') {
      css += '.card{border-width:1.5px;box-shadow:none}' +
        '.btn,.choice,.tile,.order-item,.bin,.stat,.chip,textarea.answer,.draw-pad{border-width:1.5px;box-shadow:none}.btn:active:not(:disabled){transform:none}';
    }
    if (t.corners === 'square') css += '.btn,.choice,.tile,.order-item,.bin,.stat,.chip,.goal,.feedback,.act-tag,.section-tag,.card-chip,.slide-img,.video,.draw-pad,textarea.answer{border-radius:6px}.choice .dot,.trail button{border-radius:6px}';
    if (t.size === 'big') css += '.slide-body,.act-prompt{font-size:24px}.slide-title{font-size:36px}.choice,.tile,.order-item{font-size:20px}';
    if (dark) css += '.wrap > p.small{color:#cfd3f0}';
    return { css: css, font: f.gf ? 'https://fonts.googleapis.com/css2?family=' + f.gf + '&display=swap' : '' };
  }
  function applyTheme(raw, doc) {
    doc = doc || document;
    var th = themeCss(raw);
    var st = doc.getElementById('lesson-theme');
    if (!st) { st = doc.createElement('style'); st.id = 'lesson-theme'; doc.head.appendChild(st); }
    st.textContent = th.css;
    var ln = doc.getElementById('lesson-font');
    if (th.font) {
      if (!ln) { ln = doc.createElement('link'); ln.id = 'lesson-font'; ln.rel = 'stylesheet'; doc.head.appendChild(ln); }
      if (ln.href !== th.font) ln.href = th.font;
    } else if (ln) ln.remove();
  }

  var api = {
    TYPES: TYPES, uid: uid, esc: esc, rich: rich, norm: norm, mix: mix, youtubeId: youtubeId,
    blankLesson: blankLesson, newItem: newItem, clean: clean, isEmpty: isEmpty, problems: problems, shareable: shareable,
    encode: encode, decode: decode, scoreLesson: scoreLesson, isGraded: isGraded, sameText: sameText, render: render, answerText: answerText,
    blanksOf: blanksOf, usablePairs: usablePairs, sortCards: sortCards,
    ANN_CODES: ANN_CODES, ANN_LEVELS: ANN_LEVELS, ANN_STEMS: ANN_STEMS, COACH_LEVELS: COACH_LEVELS, NEXT_STEPS: NEXT_STEPS, annCodes: annCodes, REFLECT_QS: REFLECT_QS, REFLECT_FEEL: REFLECT_FEEL, REFLECT_HELP: REFLECT_HELP, REFLECT_CONF: REFLECT_CONF, REFLECT_BANDS: REFLECT_BANDS, reflectDetail: reflectDetail, parasOf: parasOf, findQuote: findQuote, calibrate: calibrate,
    THEMES: THEMES, FONTS: FONTS, PATTERNS: PATTERNS, CARDS: CARDS, cleanTheme: cleanTheme, themeCss: themeCss, applyTheme: applyTheme, inkOn: inkOn
  };
  root.LessonCore = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
