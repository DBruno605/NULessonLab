/* Free lesson drafter: turns pasted or uploaded text into slides + activities with simple rules.
 * No AI and no cost. The teacher reviews and edits the draft.
 *   - headings / paragraphs        -> slides with short bullet points
 *   - "Term: definition" lines     -> Match Up, Quick Checks ("Which word means...?"), Fill the Blank
 *   - numbered or First/Next steps -> Put in Order
 *   - long sentences               -> Fill the Blank on key words, cloze Quick Checks
 *   - always                       -> warm-up Poll, Open Response, Draw It, exit Quick Check
 */
(function (root) {
  'use strict';
  var C = root.LessonCore;

  var STOP = ('a an the and or but if then than so of to in on at by for with from as is are was were be been being it its this that these those ' +
    'there their they them he she his her we our you your i me my not no do does did have has had can could will would should may might must ' +
    'also very more most some any each which who whom what when where why how all both into about over after before during while because').split(' ');
  var stop = {}; STOP.forEach(function (w) { stop[w] = 1; });

  function sentences(t) {
    return (String(t).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g) || [])
      .map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 3; });
  }
  function isHeading(line) {
    var t = line.trim();
    if (!t || t.length > 70) return false;
    if (/^#{1,6}\s/.test(t)) return true;
    if (/[.!?,;:]$/.test(t)) return false;
    var words = t.split(/\s+/);
    return words.length <= 9 && /^[A-Z0-9"“]/.test(t);
  }
  var DEF_RE = /^\s*(?:[-•*\d.)]+\s*)?([A-Za-z][\w '’-]{0,40}?)\s*(?::|\s[-–—]\s|=)\s*(.{8,240})$/;
  var MEANS_RE = /^([A-Z]?[a-z][\w'’-]*(?: [a-z][\w'’-]*){0,2}) (?:means|is defined as|refers to) (.{8,200}?)[.]?$/;

  function cap(s) { s = String(s).trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
  function clip(s, n) { s = String(s).trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; }
  function stripDot(s) { return String(s).trim().replace(/[.;:]+$/, ''); }

  function keyWords(text) {
    var counts = {};
    (String(text).toLowerCase().match(/[a-z][a-z'-]{3,}/g) || []).forEach(function (w) {
      if (!stop[w]) counts[w] = (counts[w] || 0) + 1;
    });
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || b.length - a.length; });
  }

  /* ---------- tidy text copied from Canvas pages, tabs, and Word ---------- */
  var CHECK_RE = /^\s*(?:[-•*]\s*)?(?:_{2,}|☐|□|\[\s?\])\s*(?=\S)/;
  var LABEL_RE = /^(?:[^\w\s]\s*)?([A-Z][\w'’&/-]*(?:\s+(?:[A-Z][\w'’&/-]*|to|of|the|a|an|and|or|for|in|on|you|your|with|&|#?\d+)){0,7})\s*:\s*$/;
  var PROMPT_LABEL = /^(?:[^\w\s]\s*)?((?:writing\s+|essay\s+|your\s+)?(?:prompt|task|essential\s+question|big\s+question|focus\s+question))\s*:\s*(?:→\s*)?(.{30,})$/i;
  function tidy(text) {
    var lines = [];
    String(text || '').replace(/\r/g, '').split('\n').forEach(function (l) {
      // a heading glued mid-line ("...in a story. # Summary tells") and checklists glued on one line start new lines
      l.split(/\s+(?=#{1,6}\s+\S)/).forEach(function (a) { a.split(/\s+(?=_{3,}\s+[A-Z])/).forEach(function (b) { lines.push(b); }); });
    });
    // tab menus: "Assignment Details | Prompt | Rubric" lines whose parts repeat on other lines
    var isTable = function (l) { return /^\s*\|.*\|\s*$/.test(l); };
    var parts = function (l) { return l.split(/\s*\|\s*/).map(function (x) { return x.trim(); }).filter(Boolean); };
    var navish = function (l) { return !isTable(l) && parts(l).length >= 3; };
    var seg = {};
    lines.forEach(function (l) { if (navish(l)) parts(l).forEach(function (x) { if (x.length <= 40) seg[x] = (seg[x] || 0) + 1; }); });
    var navs = Object.keys(seg).filter(function (x) { return seg[x] >= 2; }).sort(function (a, b) { return b.length - a.length; });
    lines = lines.map(function (l) {
      if (!navish(l)) return l;
      var ps = parts(l);
      if (ps.length >= 4 && ps.every(function (x) { return x.split(/\s+/).length <= 5 && !/[.!]$/.test(x); })) return '';
      var keep = ps.filter(function (x) { return !(seg[x] >= 2); }).map(function (x) {
        for (var i = 0; i < navs.length; i++) if (x.indexOf(navs[i] + ' ') === 0 && x.length > navs[i].length + 20) return x.slice(navs[i].length + 1);
        return x;
      });
      return keep.length < ps.length ? keep.join(' ') : l;
    });
    // a page banner repeated at the top of every tab ("Unit 3 | Lesson 20", "Writing Assignment") is kept once
    var count = {};
    lines.forEach(function (l) { var k = l.trim().toLowerCase(); if (k && !/^\|/.test(k)) count[k] = (count[k] || 0) + 1; });
    // the same line repeated in every tab is kept once; label lines ("Pre-Planning Check:") become headings
    var seen = {}, out = [], toc = false;
    lines.forEach(function (l) {
      var t = l.trim(), k = t.toLowerCase().replace(/\s+/g, ' ');
      if (/^#+\s*$/.test(t)) return;
      // a table of contents (tab names, "click through the tabs") is navigation, not lesson content
      if (/^(#+\s*)?(table\s+of\s+)?contents:?$/i.test(t)) { toc = true; return; }
      if (toc) { if (/^#/.test(t) || (LABEL_RE.test(t) && !/^\d/.test(t))) toc = false; else return; }
      if (count[t.toLowerCase()] >= 3 && k.length < 60 && !/^[-•*]|^_{2,}/.test(t)) { if (seen['~' + k]) return; seen['~' + k] = 1; }
      if (k.length >= 25 && !/^#|^\||^[-•*]\s|^_{2,}/.test(k)) { if (seen[k]) return; seen[k] = 1; }
      t = t.replace(/^→\s*/, ''); l = l.replace(/^(\s*)→\s*/, '$1');
      var pm = t.match(PROMPT_LABEL);
      if (pm) { out.push('# ' + (/prompt/i.test(pm[1]) ? 'Your Writing Prompt' : cap(pm[1]))); out.push(pm[2]); return; }
      var lm = !/^[-•*]/.test(t) && t.match(LABEL_RE);
      if (lm && !/^(note|step|example|name|date)$/i.test(lm[1])) { out.push('# ' + lm[1]); return; }
      out.push(l);
    });
    return out.join('\n');
  }
  /* words only ever written with a capital letter in the middle of a sentence: names */
  function namesOf(text) {
    var cap = {}, low = {};
    (String(text).match(/[A-Za-z][a-z'’]+/g) || []).forEach(function (w) { var k = w.toLowerCase().replace(/['’]s$/, ''); if (/^[A-Z]/.test(w)) cap[k] = 1; else low[k] = 1; });
    (String(text).match(/[a-z,;]\s+([A-Z][a-z]+)/g) || []).forEach(function () {});
    var out = {};
    Object.keys(cap).forEach(function (k) { if (!low[k] && !stop[k] && new RegExp('[a-z,;]\\s+' + k.charAt(0).toUpperCase() + k.slice(1) + '\\b').test(text)) out[k] = 1; });
    return out;
  }
  /* "A claim is an idea…", "Summary tells what happens…": a concept the text teaches */
  var CONCEPT_RE = /^(?:(?:an?|the|your)\s+)?([A-Za-z][a-z'’-]+(?:\s+[a-z'’-]+){0,3})\s+(is|are|means|refers to|tells|explains|describes|shows)\s+(.{12,200}?)[.!]?$/i;
  function conceptOf(sent, names) {
    var m = String(sent).trim().match(CONCEPT_RE);
    if (!m || /_{2,}/.test(sent)) return null;
    var term = m[1].trim(), first = term.split(/\s+/)[0].toLowerCase();
    if (stop[first] || /^(it|this|that|there|here|these|those|they|he|she|we|you|i|one|someone|everyone|nothing|something|what|which|who|story|book|novel|text|essay|reader|author|job|task|goal|purpose|assignment|answer|work|turn|challenge|paragraph|page|total)$/i.test(first) || names[first]) return null;
    if (term.split(/\s+/).some(function (w) { return stop[w.toLowerCase()] && !/^(of|and)$/i.test(w); })) return null;
    var verb = m[2].toLowerCase(), def = (verb === 'is' || verb === 'are' || verb === 'means' ? '' : verb + ' ') + m[3].trim();
    if (/^(not|also|very|so|important|true|false|why|because|where|when)\b/i.test(m[3]) || def.length < 12) return null;
    return [cap(term), stripDot(def)];
  }

  function parse(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    var title = '', sections = [], cur = null, defs = [], steps = [], seenDef = {}, goals = [], lastGoal = false, names = namesOf(text);
    lines.forEach(function (raw) {
      var line = raw.replace(/\t/g, ' ').trim();
      if (!line) { if (cur) cur.paras.push(''); return; }
      var media = line.match(/^\[\[(img|video):(\S+?)\]\]$/);
      if (media) {
        if (!cur) { cur = { heading: '', paras: [] }; sections.push(cur); }
        if (media[1] === 'img' && !cur.image) cur.image = media[2];
        if (media[1] === 'video' && !cur.video) cur.video = media[2];
        return;
      }
      line = line.replace(/\[\[(img|video):\S+?\]\]/g, '').trim();
      if (!line) return;
      if (/^\|.*\|$/.test(line)) { if (!cur) { cur = { heading: '', paras: [] }; sections.push(cur); } (cur.table = cur.table || []).push(line); return; }
      if (CHECK_RE.test(line)) { if (!cur) { cur = { heading: '', paras: [] }; sections.push(cur); } (cur.checks = cur.checks || []).push(line.replace(CHECK_RE, '').trim()); return; }
      if (/^i can\b/i.test(line.replace(/^[-•*]\s*/, '')) && goals.length < 3 && (!goals.length || lastGoal)) { goals.push(cap(line.replace(/^[-•*]\s*/, ''))); lastGoal = true; return; }
      lastGoal = false;
      var defLine = line.replace(/^[-•*]\s+/, '').replace(/^\*\*([^*]+?)\s*(:?)\s*\*\*\s*:?\s*/, '$1: ');
      var dm = defLine.match(DEF_RE) || defLine.match(MEANS_RE);
      // a real meaning, not an example sentence ("Summary: Harvey discovers…"), an instruction, or a label
      if (dm && dm[1].split(/\s+/).length <= 4 && !/^(note|step|example|directions?|name|date|title|by|remember|reminder|prompt|tip|hint|important|due|task|author|part of paragraph|your ideas|(essay\s+)?rubric|checklist|check|criteria|points?|score)$/i.test(dm[1].trim()) && !/\d/.test(dm[1]) &&
          !/_{2,}/.test(dm[2]) && !names[(dm[2].match(/^[“"]?([A-Za-z]+)/) || ['', ''])[1].toLowerCase()] && !isDirection(dm[2]) && dm[2].length <= 160) {
        var term = stripDot(dm[1].replace(/\*/g, '')), def = stripDot(dm[2].replace(/^\**\s*|\*\*/g, ''));
        if (!seenDef[term.toLowerCase()]) { seenDef[term.toLowerCase()] = 1; defs.push([term, def]); }
        // in the middle of a section ("A character might change their:") the list stays on the slide too
        if (cur && cur.paras.filter(Boolean).length) cur.paras.push('- **' + term + ':** ' + def);
        return;
      }
      var sm = line.match(/^\s*(?:step\s*)?(\d{1,2})[.)]\s+(.{4,})$/i) || line.match(/^\s*(first|second|third|next|then|after that|finally|last),?\s+(.{4,})$/i);
      if (sm && !/[?:]$/.test(sm[2].trim())) steps.push(stripDot(sm[2]));
      var hd = isHeading(line) && !(/^[^#][^:]{1,30}:\s+\S/.test(line));
      if (!title && hd) { title = line.replace(/^#+\s*/, ''); return; }
      if (hd) { cur = { heading: line.replace(/^#+\s*/, '').replace(/^\d{1,2}[.)]\s+(?=[A-Z])/, ''), paras: [] }; sections.push(cur); return; }
      if (!cur) { cur = { heading: '', paras: [] }; sections.push(cur); }
      cur.paras.push(line);
    });
    if (!title) {
      var first = sentences(text)[0] || 'New lesson';
      title = clip(stripDot(first), 60);
    }
    sections = sections.map(function (s) {
      var body = s.paras.join('\n').replace(/\n{2,}/g, '\n\n').trim();
      var units = [], acc = '';
      s.paras.forEach(function (l) {
        if (!l || /^[-•*]\s/.test(l) || /:$/.test(acc.trim()) || /[.!?]["”’)]?$/.test(acc.trim())) { if (acc.trim()) units.push(acc.trim()); acc = ''; }
        if (l) acc += (acc ? ' ' : '') + l;
      });
      if (acc.trim()) units.push(acc.trim());
      var sents = [].concat.apply([], units.map(function (u) { return /^[-•*]\s/.test(u) ? [u.replace(/^[-•*]\s+/, '')] : sentences(u); }));
      var org = organizer(s.table || []);
      return { heading: s.heading, body: body, sents: sents, image: s.image || '', video: s.video || '', table: org ? '' : (s.table || []).join('\n'), organizer: org, checks: s.checks || [] };
    }).filter(function (s) { return s.sents.length || s.image || s.video || s.table || s.organizer || s.checks.length; });
    // one huge section -> split into chunks of ~4 sentences
    var out = [];
    sections.forEach(function (s) {
      if (s.sents.length <= 8 || s.table || s.organizer || s.checks.length) { out.push(s); return; }
      var media = { image: s.image, video: s.video };
      // "Paragraph 1: Introduction" / "Paragraph 2: …" lists split at each part, titled by it
      var PART = /^(paragraph|part|step|section|body\s+paragraph)\s*#?\d+\s*:\s*(.+)$/i, starts = [];
      s.sents.forEach(function (x, k) { if (PART.test(x)) starts.push(k); });
      if (starts.length >= 2) {
        if (starts[0] > 0) out.push({ heading: s.heading, body: '', sents: s.sents.slice(0, starts[0]), image: media.image, video: media.video, table: '', organizer: null, checks: [] });
        starts.forEach(function (st, k) {
          var part = s.sents.slice(st + 1, starts[k + 1] || s.sents.length);
          out.push({ heading: s.sents[st].replace(/\s*:\s*/, ': '), body: '', sents: part, image: '', video: '', table: '', organizer: null, checks: [] });
        });
        return;
      }
      for (var i = 0, part = 1; i < s.sents.length; i += 4, part++) {
        out.push({ heading: s.heading ? s.heading + (i ? ' (continued)' : '') : '', body: s.sents.slice(i, i + 4).join(' '), sents: s.sents.slice(i, i + 4), image: i ? '' : media.image, video: i ? '' : media.video, table: '', organizer: null, checks: [] });
      }
    });
    var concepts = [], seenC = {};
    out.forEach(function (s) { s.concepts = []; s.sents.forEach(function (x) { var c = conceptOf(x, names); if (c && !seenC[c[0].toLowerCase()] && !seenDef[c[0].toLowerCase()]) { seenC[c[0].toLowerCase()] = 1; c.push(x); concepts.push(c); s.concepts.push(c); } }); });
    return { title: title, sections: out, defs: defs, goals: goals, concepts: concepts, names: names, steps: steps.length >= 3 && steps.length <= 10 ? steps : [] };
  }
  /* a table with an empty column to write in (a graphic organizer) -> planning questions */
  function organizer(rows) {
    var cells = rows.filter(function (r) { return !/^\|(\s*:?-{2,}:?\s*\|)+$/.test(r); }).map(function (r) { return r.replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }); });
    var body = cells.filter(function (c) { return c.length >= 2 && c[0] && !c.slice(0).every(function (x) { return /:$/.test(x); }); });
    if (body.length < 2 || body.filter(function (c) { return c.slice(1).every(function (x) { return !x; }); }).length < body.length * 0.7) return null;
    var out = [], group = '';
    cells.forEach(function (c) {
      if (c.length === 1 || c.slice(1).every(function (x) { return !x; }) && c.length >= 2 && /^[A-Z ]{4,}\b|→/.test(c[0]) && !/\?/.test(c[0])) {
        if (c.length === 1 || /→/.test(c[0])) { group = c[0].replace(/→.*$/, '').replace(/[\s·]+$/, '').trim(); return; }
      }
      if (c.length < 2 || c.every(function (x) { return /:$/.test(x) || !x; })) return;
      var bits = c[0].split(/\s+·\s+/), label = bits.shift();
      group = group.replace(/^([A-Z]+)(\s+\d+)/, function (m, a, b) { return a.charAt(0) + a.slice(1).toLowerCase() + b; });
      var starter = '', ask = [];
      bits.forEach(function (b) {
        var st = b.match(/^sentence\s+starters?(?:\s+for[^:]*)?:\s*(.+)$/i);
        if (st) starter = st[1].split(/(?:…|\.\.\.)\s*/)[0].replace(/_{3,}.*$/, '').trim() + ' ';
        else ask.push(b);
      });
      out.push({ group: group, label: stripDot(label), prompt: ask.join('\n'), starter: starter.trim() ? starter.replace(/\s+$/, ' ') : '' });
    });
    return out.length >= 2 ? out : null;
  }

  function bullets(sents) {
    return sents.slice(0, 8).map(function (s) { return '- ' + clip(s.replace(/^[-•*]\s+/, ''), 180); }).join('\n');
  }

  /* cloze: hide the best key word in a sentence */
  /* Directions, routines, and logistics are not lesson content, so never quiz on them. */
  var DIRECTION_RE = /^(please\s+)?(introduce|restate|summarize|present|identify|support|focus|avoid|organize|revise|proofread|cite|quote|plan|choose|select|list|give|provide|create|build|start|begin|end|conclude|type|write|choose|pick|select|click|tap|go|open|submit|turn\s+in|listen|play|watch|read|look|use|make|complete|finish|answer|respond|share|post|reply|discuss|talk|think|remember|don'?t|do\s+not|be|have|include|try|find|work|take|log|join|raise|unmute|mute|put|add|get|bring|keep|check|show|tell|explain|describe|draw|label|circle|underline|highlight|copy|fill|match|sort|drag|record|retry|review)\b/i;
  var LOGISTICS_RE = /\b(in\s+the\s+chat|chat\s*me|you\s+will|you'?ll|your\s+(challenge|task|job|turn|question|answer)|students\s+will|we\s+will|today\s+we|participation|points?\b|due\b|deadline|assignments?|grades?\b|quarter|semester|gimkit|blooket|kahoot|nearpod|quizizz|canvas|zoom|class\s*link|agenda|announcement|reminder|homework|rubric|directions|instructions|answer\s+choices|multiple[\s-]choice|correct\s+answer|school[\s-]appropriate|click|link|submit)/i;
  function isDirection(sent) { var t = String(sent).trim().replace(/^[-•*\d.)\s]+/, ''); return DIRECTION_RE.test(t) || LOGISTICS_RE.test(t); }
  var LOGISTICS_T = /\b(agenda|announcements?|reminders?|due|end\s+of\s+(the\s+)?(quarter|semester|year)|submit|directions|instructions|expectations|norms|participation|grades?|homework|schedule|how\s+to\s+(join|submit|log)|rubric|graded\s+on|game\s+time|gimkit|blooket|kahoot|nearpod)\b/i;

  var VERB_DEF = /^(tells|explains|describes|shows|refers to)\b/i;
  function means(d, blank) { var t = blank ? '[' + d[0] + ']' : d[0]; return VERB_DEF.test(d[1]) ? t + ' ' + stripDot(d[1]) : (blank ? 'The word ' : '') + t + ' means ' + stripDot(d[1]); }
  function cloze(sent, keys, used) {
    if (isDirection(sent)) return null;
    var words = sent.match(/[A-Za-z][A-Za-z'-]{3,}/g) || [];
    var best = null;
    words.forEach(function (w) {
      var lw = w.toLowerCase();
      if (stop[lw] || used[lw] || /ly$/.test(lw) || /^(only|just|also|even|still|more|most|four|three|five|many|much|each|every)$/.test(lw)) return;
      var rank = keys.indexOf(lw);
      if (rank < 0) rank = 999;
      if (/^[A-Z]/.test(w) && sent.indexOf(w) > 0) rank -= 5; // names / places mid-sentence
      if (!best || rank < best.rank) best = { w: w, rank: rank };
    });
    return best && best.rank < 60 ? best.w : null;
  }


  /* ---------- lesson plans: keep what students should learn, drop the teacher's logistics ---------- */
  var PLAN_MARK = /^(#+\s*)?(lesson\s*plan|objectives?|learning\s*(targets?|goals?|objectives?)|swbat|standards?|materials?|resources|procedures?|lesson\s*(sequence|procedure)|instructional\s*(sequence|strategies)|assessments?|differentiation|accommodations|modifications|closure|do\s*now|bell\s*ringer|warm[\s-]*up|anticipatory\s*set|hook|direct\s*instruction|guided\s*practice|independent\s*practice|i\s*do|we\s*do|you\s*do|exit\s*ticket|time|duration|homework|extensions?|teacher\s*notes?|essential\s*questions?|key\s*(vocabulary|terms|concepts|ideas|points)|vocabulary|background|content|notes|discussion\s*questions?|check\s*for\s*understanding)\b/i;
  var DROP_SEC = /^(standards?|materials?|resources|assessments?|differentiation|accommodations|modifications|time|duration|homework|extensions?|teacher\s*notes?|prep(aration)?|technology|grouping|reflection\s*\(teacher\)|ell|iep|sped|evaluation|rubric)/i;
  var GOAL_SEC = /^(objectives?|learning\s*(targets?|goals?|objectives?)|swbat|goals?|essential\s*questions?)/i;
  var WARM_SEC = /^(do\s*now|bell\s*ringer|warm[\s-]*up|anticipatory\s*set|hook|opener|activat)/i;
  var EXIT_SEC = /^(closure|exit\s*ticket|wrap[\s-]*up|summary|reflection)/i;
  var TEACHER_LINE = /^(-\s*)?(\(?\d+\s*(min|minutes)\)?[:.\s-]*)?(the\s+)?(teacher|t)\s*(will|should|:)|^(-\s*)?(\(?\d+\s*(min|minutes)\)?[:.\s-]*)?(have|ask|tell|explain|model|review|introduce|distribute|pass\s*out|hand\s*out|show|display|project|play|discuss|circulate|monitor|call\s*on|pair|group|collect|remind|give|walk\s*around|check|assign|read\s*aloud|lead|facilitate|guide|direct|instruct|prompt|allow|provide|set\s*up|post|write\s*on\s*the\s*board|students?\s*(will|should|work|complete|share|turn|write|read|discuss|answer)|ss\s*will|swbat)\b/i;

  function isPlan(text) {
    var lines = String(text).split('\n'), marks = 0, teacher = 0, strong = 0;
    lines.forEach(function (l) {
      var t = l.trim().replace(/^[-•*\d.)\s]+/, '');
      if (t.length < 60 && PLAN_MARK.test(t)) marks++;
      if (t.length < 60 && STRONG_PLAN.test(t.replace(/^#+\s*/, '').replace(/\s*\(.*\)\s*$/, ''))) strong++;
      if (TEACHER_LINE.test(t) || /\(\s*\d+\s*min/i.test(t)) teacher++;
    });
    return strong >= 2 || (strong >= 1 && teacher >= 3) || (marks >= 4 && teacher >= 3);
  }
  // headings that only appear in teacher lesson plans (a student page can have "Vocabulary" or "Content" headings too)
  var STRONG_PLAN = /^(#+\s*)?(lesson\s*plan|objectives?|swbat|standards?|materials?|procedures?|lesson\s*(sequence|procedure)|instructional\s*(sequence|strategies)|differentiation|accommodations|modifications|anticipatory\s*set|direct\s*instruction|guided\s*practice|independent\s*practice|i\s*do|we\s*do|you\s*do|teacher\s*notes?|duration|bell\s*ringer|do\s*now)\b\s*:?\s*$/i;
  function toGoal(s) {
    s = s.replace(/^[-•*\d.)\s]+/, '').replace(/^(objective|learning target|goal)s?\s*[:.-]\s*/i, '').trim();
    var m = s.match(/^(students|scholars|learners|ss)\s+(will\s+be\s+able\s+to|will|can)\s+(.+)$/i) || s.match(/^swbat\s+(.+)$/i);
    var rest = m ? m[m.length - 1] : s;
    if (/^i can /i.test(rest)) return cap(rest);
    return 'I can ' + rest.charAt(0).toLowerCase() + rest.slice(1);
  }
  /* "Explain that plants need light." -> "Plants need light."   "Ask: 'Why do leaves change?'" -> question */
  function contentOf(line) {
    var t = line.replace(/^[-•*]\s*/, '').replace(/^\(?\d+\s*(min|minutes)\)?[:.\s-]*/i, '').trim();
    var q = t.match(/[“"']([^“”"']{8,}\?)[”"']/) || (/\?\s*$/.test(t) && t.match(/(?:ask(?: students)?|discuss|pose|question)\s*[:,-]?\s*(.+\?)\s*$/i));
    if (q) return { q: cap(q[1].trim()) };
    if (/\?\s*$/.test(t) && !TEACHER_LINE.test(t)) return { q: cap(t) };
    var that = t.match(/^(?:the\s+teacher\s+will\s+|t\s*will\s+)?(?:explain|review|remind\s+students|tell\s+students|point\s+out|emphasize|note|stress|introduce\s+the\s+idea|share)\s+(?:that|how)\s+(.{12,})$/i);
    if (that) return { c: cap(that[1]) };
    if (TEACHER_LINE.test(t)) return null;
    return { c: t };
  }
  function fromPlan(text) {
    var lines = String(text).replace(/\r/g, '').split('\n');
    var title = '', goals = [], warm = [], exit = [], qs = [], out = [], mode = 'keep', heading = '';
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) { out.push(''); return; }
      var bare = line.replace(/^#+\s*/, '').replace(/^[-•*\d.)\s]+/, '').replace(/\*\*/g, '');
      if (/^(grade|grades|subject|teacher|date|class|course|unit|period|duration|time|length)\s*(level)?\s*[:\-]/i.test(bare)) return;
      var inline = bare.match(/^([A-Za-z][\w /&-]{2,40}?)\s*[:–-]\s+(.{3,})$/);
      var headLike = bare.length < 70 && !(inline && inline[2].length >= 15) && (PLAN_MARK.test(bare) || (isHeading(line) && !/:\s*\S/.test(bare))) && !/[.?!]$/.test(bare);
      if (!title && headLike && !PLAN_MARK.test(bare.replace(/^lesson\s*plan\s*[:-]?\s*/i, 'x'))) { title = bare.replace(/^lesson\s*plan\s*[:-]?\s*/i, ''); return; }
      if (!title && /^lesson\s*plan\s*[:-]\s*\S/i.test(bare)) { title = bare.replace(/^lesson\s*plan\s*[:-]\s*/i, ''); return; }
      var head = headLike ? bare.replace(/[:\s]+$/, '') : inline && PLAN_MARK.test(inline[1]) ? inline[1] : null;
      if (head) {
        mode = DROP_SEC.test(head) ? 'drop' : GOAL_SEC.test(head) ? 'goal' : WARM_SEC.test(head) ? 'warm' : EXIT_SEC.test(head) ? 'exit' : 'keep';
        var procedural = /^(procedures?|lesson\s*(sequence|procedure)|instructional|activities|direct\s*instruction|mini[\s-]*lesson|guided\s*practice|independent\s*practice|[iwy](\s*|ou\s*|e\s*)do)\b/i.test(head);
        heading = mode === 'keep' ? (procedural ? 'Key Ideas' : head.replace(/\s*\(\s*\d+\s*min[^)]*\)\s*$/i, '')) : '';
        if (heading) out.push('# ' + heading);
        if (!inline || headLike) return;
        line = inline[2];
      }
      if (mode === 'drop') return;
      if (mode === 'goal') { if (/\?\s*$/.test(line)) qs.push(cap(line.replace(/^[-•*\d.)\s]+/, ''))); else goals.push(toGoal(line)); return; }
      if (/^\s*(teacher\s*)?(note|tip)s?\s*:/i.test(line)) return;
      if (mode === 'warm' || mode === 'exit') {
        var quoted = line.match(/[“"]([^”"]{8,})[”"]/);
        if (quoted) { (mode === 'warm' ? warm : exit).push(cap(quoted[1].trim())); return; }
      }
      var c = contentOf(line);
      if (!c) return;
      if (c.q) { (mode === 'warm' ? warm : mode === 'exit' ? exit : qs).push(c.q); return; }
      if (mode === 'warm' || mode === 'exit') { if (c.c.length > 25) out.push(c.c); return; }
      out.push(c.c);
    });
    var body = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return { title: title, goals: goals, warm: warm, exit: exit, questions: qs, text: (title ? '# ' + title + '\n' : '') + body };
  }

  /* ---------- slide decks (Canva / PowerPoint / Google Slides exports) ----------
   * Text with "[[slide]]" lines between pages. Each page stays one card, in the teacher's order.
   */
  var SLIDE_MARK = /^\s*\[\[slide\]\]\s*$/m;
  var AGENDA_T = /\b(agenda|itinerary|schedule|today'?s?\s*(plan|lesson|class|schedule|agenda)?$|lesson\s*(overview|outline)|what\s*we('| a)re\s*(doing|learning)|class\s*plan|road\s*map|roadmap)\b/i;
  var GOAL_T = /\b(learning\s*(targets?|goals?|objectives?)|objectives?|success\s*criteria|i\s*can|goals?\s*for\s*today|essential\s*questions?)\b/i;
  var VOCAB_T = /\b(vocab(ulary)?|key\s*(terms|words|vocabulary)|words?\s*to\s*know|word\s*wall|glossary|academic\s*language|terms)\b/i;
  var WARM_T = /\b(warm[\s-]*up|do\s*now|bell\s*ringer|starter|hook|opener|think\s*about\s*it|quick\s*write)\b/i;
  var EXIT_T = /\b(exit\s*ticket|exit\s*slip|closure|wrap[\s-]*up|reflect(ion)?|check\s*out|ticket\s*out)\b/i;
  var TALK_T = /\b(turn\s*(and|&)\s*talk|discuss(ion)?|share|your\s*turn|try\s*it|stop\s*(and|&)\s*(think|jot)|think[\s-]*pair[\s-]*share|respond|answer|check\s*for\s*understanding|quick\s*check|question)\b/i;
  var END_T = /^(thank\s*you|thanks|any\s*questions|questions|the\s*end|great\s*(job|work)|see\s*you.*|bye)[\s!.?]*$/i;
  var CHAT_RE = /(\bchat\s*me\b|\bin\s*the\s*chat\b|(^|[.!?:]\s+)(type|write|share|tell)\s+(one|a|an|your|me|us)\b|\byour\s*turn\b)/i;
    var FIX_T = /\b(fix[\s-]*it|fix\s+(the|this|these)\s+sentences?|correct\s+(the|this|these)\s+sentences?|edit\s+(the|this)\s+sentence|daily\s+(oral\s+language|edit)|dol)\b/i;
  var CHOICE_RE = /^\s*(?:[A-Da-d][.)]|\(?[A-Da-d]\))\s+(.+)$/;

  function isDeck(text) { return SLIDE_MARK.test(String(text || '')); }

  function deckPages(text) {
    var num = 0;
    return String(text).replace(/\r/g, '').split(SLIDE_MARK).map(function (chunk, ci) {
      if (ci > 0 || chunk.trim()) num++;
      var shotM = chunk.match(/\[\[shot:(\S+?)\]\]/), shot = shotM ? shotM[1] : '';
      chunk = chunk.replace(/\[\[shot:\S+?\]\]/g, '');
      if (/^\s*\[\[blank\]\]\s*$/.test(chunk)) return { title: '', lines: [], blank: true, num: num, shot: shot };
      var lines = chunk.split('\n').map(function (l) { return l.replace(/\t/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      var title = '', body = [], image = '', video = '';
      lines.forEach(function (l) {
        var m = l.match(/^\[\[(img|video):(\S+?)\]\]$/);
        if (m) { if (m[1] === 'img' && !image) image = m[2]; if (m[1] === 'video' && !video) video = m[2]; return; }
        if (!title && /^#{1,6}\s/.test(l)) { var tt = l.replace(/^#+\s*/, ''); if (tt.replace(/[^A-Za-z0-9]/g, '').length >= 3) { title = tt; return; } l = tt; }
        body.push(/^\|/.test(l) ? l : l.replace(/^[•▪●◦○■□➢➤►✓✔-]\s*/, '- ').replace(/^\*\s+/, '- '));
      });
      if (!title && body.length && body[0].length <= 70 && !/^- /.test(body[0])) title = body.shift();
      // join lines a PDF broke mid-sentence
      var joined = [];
      body.forEach(function (l) {
        var prev = joined[joined.length - 1];
        if (prev && !/^- |^\|/.test(l) && !/^\|/.test(prev) && !CHOICE_RE.test(l) && !DEF_RE.test(l) && /[a-z,]$/.test(prev) && /^[a-z(]/.test(l)) joined[joined.length - 1] = prev + ' ' + l;
        else joined.push(l);
      });
      return { title: title, lines: joined, image: image, video: video, num: num, shot: shot };
    }).filter(function (p) { return p.blank || p.title || p.lines.length || p.image || p.video; });
  }
  function pageText(p) { return (p.title + ' ' + p.lines.join(' ')).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  // Canva and PowerPoint "builds" export one page per step: drop a page whose text is all on the next page
  function dropBuilds(pages) {
    return pages.filter(function (p, i) {
      var n = pages[i + 1];
      if (!n || p.image || p.video) return true;
      var a = pageText(p), b = pageText(n);
      if (a === b || (a && a.length < b.length && b.indexOf(a) === 0)) return false;
      if (p.title !== n.title || !p.lines.length) return true;
      var nx = {}; n.lines.forEach(function (l) { nx[l] = 1; });
      return p.lines.filter(function (l) { return nx[l]; }).length < p.lines.length * 0.9;
    });
  }
  function defsOf(lines) {
    var out = [];
    lines.forEach(function (l) {
      if (/^\|/.test(l)) return;
      var d = l.replace(/^-\s+/, '').replace(/^\*\*([^*]+?)\s*(:?)\s*\*\*\s*:?\s*/, '$1: ');
      var m = d.match(DEF_RE) || d.match(MEANS_RE);
      if (m && m[1].split(/\s+/).length <= 4) out.push([stripDot(m[1].replace(/\*/g, '')), stripDot(m[2].replace(/\*\*/g, ''))]);
    });
    return out;
  }
  function asBody(lines) {
    return lines.map(function (l) {
      var d = /^\|/.test(l) ? null : defsOf([l])[0];
      return d ? '- **' + d[0] + ':** ' + d[1] : l;
    }).join('\n');
  }

  function listNums(a) { return a.length < 2 ? String(a[0]) : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function draftDeck(text, opts) {
    opts = opts || {};
    var raw = deckPages(text), blanks = raw.filter(function (p) { return p.blank && !p.shot; }).map(function (p) { return p.num; });
    var pages = dropBuilds(raw.filter(function (p) { return !p.blank || p.shot; }));
    var shots = raw.some(function (p) { return p.shot; });
    var L = C.blankLesson();
    L.grade = opts.grade || '';
    L.fromDeck = true;
    var fixIts = 0, items = [], allDefs = [], learnRun = [], allKeys, keys = allKeys = keyWords(pages.filter(function (p) { return !AGENDA_T.test(p.title) && !GOAL_T.test(p.title); }).map(function (p) { return p.lines.filter(function (l) { return !isDirection(l); }).join(' '); }).join(' ')).filter(function (k) { return /^[a-z]+$/.test(k) && new RegExp('(^|[^A-Za-z])' + k + '([^a-z]|$)').test(text) && !new RegExp(k + '[’\']t\\b').test(text); }), used = {}, hasExit = false, built = 0;
    var curShot = '';
    function add(type, fields, section) {
      var it = C.newItem(type); Object.assign(it, fields); it.section = section || '';
      if (curShot) { if (type === 'slide') { it.image = curShot; it.layout = 'full'; } else if (/^(open|poll|check)$/.test(type) && !it.image) it.image = curShot; }
      items.push(it); return it;
    }
    function flushCheck() {
      var sents = [];
      learnRun.forEach(function (p) { p.lines.filter(function (l) { return !/[\[\]|]|\p{Extended_Pictographic}/u.test(l) && !defsOf([l]).length && /[.!]\s*["”’]?$/.test(l); }).forEach(function (l) { sentences(l.replace(/^- /, '')).forEach(function (s) { if (s.length > 40 && s.length < 240 && /^[A-Z"“]/.test(s) && /[.!]["”’]?$/.test(s)) sents.push(s); }); }); });
      learnRun = [];
      for (var i = 0; i < sents.length; i++) {
        var w = cloze(sents[i], keys, used);
        if (w) { var near = keyWords(sents.join(' ')).filter(function (k) { return keys.indexOf(k) >= 0; }); var ck = clozeCheck(sents[i], w, near.length >= 6 ? near : keys); if (!ck) continue; used[w.toLowerCase()] = 1; items.push(ck); built++; return; }
      }
    }
    pages.forEach(function (p, idx) {
      curShot = p.shot || '';
      var t = p.title, all = (t + ' ' + p.lines.join(' ')).trim();
      if (p.blank) { add('slide', { title: 'Slide ' + p.num, body: '' }, 'Learn'); return; }
      if (idx === 0 && !p.lines.filter(function (l) { return l.length > 60; }).length) {
        // cover page
        L.title = clip(t || p.lines.slice(0, 3).join(' ') || 'New lesson', 120);
        add('slide', { title: L.title, body: p.lines.join('\n'), image: p.image, video: p.video, layout: 'big' }, 'Warm-Up');
        return;
      }
      if (END_T.test(t) && !p.lines.length) return;
      var choices = [], stem = [];
      p.lines.forEach(function (l) { var m = !/^\|/.test(l) && l.match(CHOICE_RE); if (m) choices.push(stripDot(m[1])); else stem.push(l.replace(/^- /, '')); });
      var question = stem.filter(function (l) { return /\?\s*["”]?$/.test(l); });
      var isWarm = WARM_T.test(t), isExit = EXIT_T.test(t), isTalk = TALK_T.test(t);
      if (isExit && learnRun.length) flushCheck();
      if (GOAL_T.test(t)) {
        var goals = p.lines.map(function (l) { return l.replace(/^- /, ''); }).filter(function (l) { return l.length > 6; });
        if (goals.length) L.objective = goals.slice(0, 3).join('\n');
        add('slide', { title: t, body: p.lines.join('\n'), image: p.image }, 'Warm-Up');
        return;
      }
      if (AGENDA_T.test(t)) { add('slide', { title: t, body: p.lines.join('\n'), image: p.image }, 'Warm-Up'); return; }
      var defs = defsOf(p.lines);
      if (VOCAB_T.test(t) || (defs.length >= 2 && defs.length >= p.lines.length / 2)) {
        add('slide', { title: t || 'Key Vocabulary', body: asBody(p.lines), image: p.image, video: p.video }, 'Vocabulary');
        allDefs = allDefs.concat(defs);
        return;
      }
      if (choices.length >= 2 && (question.length || stem.length)) {
        add('poll', { prompt: (t && !question.length ? t + '\n' : '') + stem.join('\n'), options: choices.slice(0, 6) }, isExit ? 'Exit Ticket' : isWarm ? 'Warm-Up' : 'Check for Understanding');
        if (isExit) hasExit = true;
        return;
      }
      var plain = p.lines.filter(function (l) { return !/^\|/.test(l); });
      if (FIX_T.test(t) && plain.length && plain.length <= 3 && !defsOf(plain).length && plain.join(' ').length > 20 && !/\?$/.test(plain.join(' ').trim())) {
        add('open', { prompt: (t ? t + ': ' : '') + 'Rewrite the sentence with every mistake fixed.\n' + plain.join(' '), minWords: 0, mustMatch: true, model: '' }, 'Practice');
        fixIts++;
        return;
      }
      var chat = p.lines.concat([t]).some(function (l) { return CHAT_RE.test(l); });
      if (isWarm || isExit || isTalk || chat || (question.length && question.join(' ').length >= all.length * 0.5)) {
        var prompt = (stem.length ? stem.join('\n') : t);
        if (t && stem.length && (!question.length || chat) && !isTalk) prompt = t + '\n' + prompt;
        prompt = prompt.replace(/\bchat\s*me\b!?/ig, 'Type your answer below.').replace(/\bin\s+the\s+chat\b/ig, 'below');
        add('open', { prompt: prompt, minWords: isWarm ? 0 : 15 }, isExit ? 'Exit Ticket' : isWarm ? 'Warm-Up' : 'Think About It');
        if (isExit) hasExit = true;
        return;
      }
      add('slide', { title: t || '', body: asBody(p.lines), image: p.image, video: p.video }, 'Learn');
      if (!LOGISTICS_T.test(t)) learnRun.push(p);
      if (learnRun.length >= 3) flushCheck();
    });
    curShot = '';
    if (learnRun.length) flushCheck();
    if (!L.title) L.title = clip((pages[0] && (pages[0].title || pages[0].lines[0])) || 'New lesson', 120);
    var topic = L.title.replace(/^(lesson|unit|chapter)\s*[\d.]*[:.-]?\s*/i, '') || 'this topic';
    if (!L.objective) L.objective = 'I can explain the key ideas of ' + topic + '.';

    // vocabulary practice right after the last vocab slide
    if (allDefs.length >= 2) {
      var at = 0;
      items.forEach(function (it, i) { if (it.section === 'Vocabulary') at = i + 1; });
      var seen = {}, defs = allDefs.filter(function (d) { var k = d[0].toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 6);
      var m = C.newItem('match'); m.section = 'Vocabulary'; m.prompt = 'Match each word to its meaning.';
      m.pairs = defs.map(function (d) { return [d[0], clip(d[1], 120)]; });
      items.splice(at, 0, m); built++;
    }
    if (!hasExit) {
      add('open', { prompt: 'In your own words, explain the most important thing you learned about ' + topic + '. Use at least one detail from the lesson.', minWords: 20 }, 'Exit Ticket');
      built++;
    }
    function clozeCheck(sent, word, keys) {
      var inSent = sent.toLowerCase();
      var wrong = keys.filter(function (k) { return k !== word.toLowerCase() && inSent.indexOf(k) < 0 && k.length >= 4 && Math.abs(k.length - word.length) < 5; }).slice(0, 12);
      wrong = C.mix(wrong, word.length).slice(0, 3);
      if (wrong.length < 3 && keys !== allKeys) wrong = wrong.concat(C.mix(allKeys.filter(function (k) { return k !== word.toLowerCase() && wrong.indexOf(k) < 0 && inSent.indexOf(k) < 0 && k.length >= 4; }), word.length)).slice(0, 3);
      if (wrong.length < 3) return null;
      var match = function (k) { return /^[A-Z]/.test(word) ? cap(k) : k; };
      var choices = [word].concat(wrong.map(match));
      var order = C.mix([0, 1, 2, 3].slice(0, choices.length), sent.length);
      var it = C.newItem('check');
      it.section = 'Check for Understanding';
      it.prompt = 'Which word completes the sentence?\n' + sent.replace(new RegExp('\\b' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'), '_____');
      it.choices = order.map(function (k) { return choices[k]; });
      it.answer = it.choices.indexOf(word);
      it.why = 'The slide says: “' + clip(sent, 200) + '”';
      return it;
    }
    var first = pageText(pages[0] || { title: '', lines: [] }).split(' ').slice(0, 3).join(' '), starts = [];
    pages.forEach(function (p) { if (first && pageText(p).indexOf(first) === 0) starts.push(p.num); });
    var many = starts.length > 1 ? ' This file seems to hold ' + starts.length + ' lessons (slides ' + listNums(starts) + ' start the same way). For one lesson per assignment, upload them one at a time.' : '';
    L.items = items.slice(0, 60);
    L.deckNote = 'Lesson Lab kept your ' + pages.length + ' slides in order, one card each, turned question and discussion slides into activities, and added ' + built + ' quick activit' + (built === 1 ? 'y' : 'ies') + '. Words that were inside pictures on your slides can’t be read, so check those slides.' + (fixIts ? ' Add the corrected sentence to ' + (fixIts > 1 ? 'the ' + fixIts + ' Fix-It cards' : 'the Fix-It card') + ' (Correct answer box) so students can check their work.' : '') + (blanks.length ? ' Slide' + (blanks.length > 1 ? 's ' : ' ') + listNums(blanks) + (blanks.length > 1 ? ' were' : ' was') + ' only a picture, so ' + (blanks.length > 1 ? 'they were' : 'it was') + ' left out. Add a Slide card with a picture link if you need ' + (blanks.length > 1 ? 'them' : 'it') + '.' : '') + many;
    return L;
  }

  function draft(text, opts) {
    opts = opts || {};
    if (opts.deck !== false && isDeck(text)) return draftDeck(text, opts);
    text = tidy(text);
    var plan = opts.plan !== false && isPlan(text) ? fromPlan(text) : null;
    if (plan) text = plan.text;
    var P = parse(text);
    var L = C.blankLesson();
    L.title = clip(P.title, 120);
    L.grade = opts.grade || '';
    var contentText = sentences(text.replace(/\n/g, '. ')).filter(function (x) { return !isDirection(x); }).join(' ');
    var keys = keyWords(contentText).filter(function (k) { return new RegExp('(^|[^A-Za-z])' + k + '([^a-z]|$)').test(text); }), used = {}; // skip names: words only ever capitalized
    // "Unit 3 | Lesson 20" is a number, not a topic: use what the page teaches
    var topic = L.title.replace(/\b(unit|lesson|module|week|day|chapter|part|quarter|q)\s*[\dIVX]+\b/gi, '').replace(/^[\s|:.,–—-]+|[\s|:.,–—-]+$/g, '').trim();
    if (!/[A-Za-z]{3}/.test(topic)) {
      var wh = P.sections.map(function (x) { return (x.heading.match(/^what\s+(?:is|are)\s+(?:an?\s+|the\s+)?(.+?)\??$/i) || [])[1]; }).filter(Boolean)[0];
      topic = wh || (P.concepts[0] && P.concepts[0][0]) || 'today’s lesson';
      if (topic !== 'today’s lesson') topic = topic.split(/\s+/).map(function (w) { return P.names[w.toLowerCase().replace(/['’]s$/, '')] ? w : w.toLowerCase(); }).join(' ');
    }
    topic = topic.replace(/^(The|A|An) /, function (m) { return m.toLowerCase(); });
    L.objective = 'I can explain the key ideas of ' + topic + (P.defs.length ? ' and use the vocabulary words correctly.' : '.');
    if (P.goals.length) L.objective = P.goals.join('\n');
    if (plan && plan.goals.length) L.objective = plan.goals.slice(0, 3).join('\n');
    var concepts = P.concepts.slice(0, 8), useConcepts = concepts.length >= 3;
    var items = [];
    function add(type, fields, section) { var it = C.newItem(type); Object.assign(it, fields); it.section = section || ''; items.push(it); return it; }

    // Warm-up
    if (plan && plan.warm.length) plan.warm.slice(0, 2).forEach(function (q) { add('open', { prompt: q, minWords: 0 }, 'Warm-Up'); });
    else add('poll', { prompt: 'How much do you already know about ' + topic + '?', options: ['A lot. I could teach it!', 'Some. I have heard of it.', 'A little.', 'Nothing yet. It is all new!'] }, 'Warm-Up');

    // Vocabulary first, when the text has it
    var defs = P.defs.slice(0, 8);
    if (defs.length >= 2) {
      add('slide', { title: 'Key Vocabulary', body: defs.map(function (d) { return '- **' + d[0] + ':** ' + d[1]; }).join('\n') }, 'Vocabulary');
      defs.forEach(function (d) { used[d[0].toLowerCase()] = 1; });
    }

    // Content slides with a check after every one or two slides
    var cloze1 = [];
    var conceptQ = [];
    P.sections.forEach(function (s, i) {
      var head = s.heading || (i === 0 ? L.title : 'Part ' + (i + 1));
      if (s.organizer) {
        // a graphic organizer: one planning question per row, with its sentence starter
        if (s.sents.some(function (x) { return x.length > 45; })) add('slide', { title: head, body: bullets(s.sents) }, 'Plan Your Writing');
        s.organizer.slice(0, 12).forEach(function (r) {
          add('open', { prompt: (r.group && !/^paragraph/i.test(r.label) ? r.group + ' · ' : '') + r.label + (r.prompt ? ': ' + r.prompt : ''), starter: r.starter || '', minWords: 8 }, 'Plan Your Writing');
        });
        return;
      }
      var checks = s.checks.map(function (c) { return '- ☐ ' + c; }).join('\n');
      add('slide', { title: head, body: [bullets(s.sents), checks, s.table].filter(Boolean).join('\n\n').trim(), image: s.image || '', video: s.video || '' }, s.checks.length && !s.sents.length ? 'Checklist' : 'Learn');
      if (!s.sents.length) return;
      if (useConcepts) {
        // ask about what the page teaches, right after the slide that teaches it
        var mine = s.concepts.slice(0, 2);
        conceptQ = conceptQ.concat(s.concepts.slice(2));
        if (!mine.length && i % 2 === 1 && conceptQ.length) mine = [conceptQ.shift()];
        mine.forEach(function (c) { var cq = conceptCheck(c); if (cq) items.push(cq); });
        return;
      }
      var long = s.sents.filter(function (x) { return x.length > 50 && x.length < 260 && !isDirection(x) && !/_{2,}|⭐|^[^.?!]{2,40}:\s|^i can\b/i.test(x); });
      var target = long[0];
      var w = target && cloze(target, keys, used);
      if (w) { used[w.toLowerCase()] = 1; cloze1.push({ sent: target, word: w, heading: s.heading }); }
      if (i % 2 === 1 && cloze1.length) {
        var c = cloze1.shift();
        items.push(clozeCheck(c, keys));
      }
    });
    cloze1.forEach(function (c, i) { if (i < 2) items.push(clozeCheck(c, keys)); });
    conceptQ.forEach(function (c, i) { if (i < 3) { var cq = conceptCheck(c); if (cq) items.push(cq); } });

    function conceptCheck(c) {
      var others = concepts.filter(function (x) { return x !== c; }).map(function (x) { return x[0]; });
      if (others.length < 2) return null;
      var choices = C.mix([c[0]].concat(C.mix(others, c[0].length).slice(0, 3)), c[1].length);
      var shown = c[2].replace(new RegExp('^(?:(?:an?|the|your)\\s+)?' + c[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '_____');
      return Object.assign(C.newItem('check'), { section: 'Check for Understanding', prompt: 'Which term completes this?\n' + shown, choices: choices, answer: choices.indexOf(c[0]), why: c[2] });
    }

    function clozeCheck(c, keys) {
      var inSent = c.sent.toLowerCase();
      var wrong = keys.filter(function (k) { return k !== c.word.toLowerCase() && inSent.indexOf(k) < 0 && k.length >= 4 && Math.abs(k.length - c.word.length) < 5; }).slice(0, 12);
      wrong = C.mix(wrong, c.word.length).slice(0, 3);
      if (wrong.length < 2) wrong = wrong.concat(['nothing', 'everything']).slice(0, 3);
      var match = function (k) { return /^[A-Z]/.test(c.word) ? cap(k) : k; };
      var choices = [c.word].concat(wrong.map(match));
      var order = C.mix([0, 1, 2, 3].slice(0, choices.length), c.sent.length);
      var it = C.newItem('check');
      it.section = 'Check for Understanding';
      it.prompt = 'Which word completes the sentence?\n' + c.sent.replace(new RegExp('\\b' + c.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'), '_____');
      it.choices = order.map(function (k) { return choices[k]; });
      it.answer = it.choices.indexOf(c.word);
      it.why = 'The sentence says: “' + clip(c.sent, 200) + '”';
      return it;
    }

    // Vocabulary practice: vocabulary lines plus the ideas the page defines
    if (useConcepts) defs = defs.concat(concepts.map(function (c) { return [c[0], c[1]]; })).slice(0, 8);
    if (defs.length >= 2) {
      add('match', { prompt: 'Match each word to its meaning.', pairs: defs.slice(0, 6).map(function (d) { return [d[0], clip(d[1], 120)]; }) }, 'Practice');
      defs.slice(0, 3).forEach(function (d, k) {
        var others = defs.filter(function (x) { return x !== d; }).map(function (x) { return x[0]; });
        var choices = C.mix([d[0]].concat(C.mix(others, k + 3).slice(0, 3)), k + 11);
        add('check', { prompt: VERB_DEF.test(d[1]) ? 'Which term ' + clip(d[1], 160) + '?' : 'Which word means “' + clip(d[1], 160) + '”?', choices: choices, answer: choices.indexOf(d[0]), why: means(d) + '.' }, 'Practice');
      });
      if (defs.length >= 3) {
        var bl = defs.slice(0, 5).map(function (d) { return means(d, true) + '.'; }).join('\n');
        add('blanks', { prompt: 'Use the word bank to fill in each blank.', text: bl }, 'Practice');
      }
    } else {
      // fill-the-blank from content sentences
      var pool = [];
      P.sections.forEach(function (s) { if (LOGISTICS_T.test(s.heading || '')) return; s.sents.forEach(function (x) { if (x.length > 40 && x.length < 220 && !isDirection(x)) pool.push(x); }); });
      var picks = [], u2 = {};
      pool.forEach(function (sent) {
        if (picks.length >= 4) return;
        var w = cloze(sent, keys, u2);
        if (w) { u2[w.toLowerCase()] = 1; picks.push(sent.replace(new RegExp('\\b' + w + '\\b'), '[' + w + ']')); }
      });
      if (picks.length >= 2) add('blanks', { prompt: 'Use the word bank to fill in each blank.', text: picks.join('\n') }, 'Practice');
    }

    if (P.steps.length) add('order', { prompt: 'Put the steps in the right order.', steps: P.steps.map(function (s) { return clip(s, 140); }) }, 'Practice');

    if (!P.sections.some(function (x) { return x.organizer; })) add('draw', { prompt: 'Draw a picture or diagram that shows one big idea from ' + topic + '. Label the parts.' }, 'Practice');
    if (plan) plan.questions.slice(0, 4).forEach(function (q) { add('open', { prompt: q, minWords: 15 }, 'Think About It'); });
    if (plan && plan.exit.length) plan.exit.slice(0, 2).forEach(function (q) { add('open', { prompt: q, minWords: 15 }, 'Exit Ticket'); });
    else add('open', { prompt: 'In your own words, explain the most important thing you learned about ' + topic + '. Use at least one detail from the lesson.', minWords: 25 }, 'Reflect');
    add('poll', { prompt: 'How do you feel about ' + topic + ' now?', options: ['I’ve got it! 💪', 'Pretty good, a few questions', 'I need more help'] }, 'Exit Ticket');

    L.items = items;
    if (plan) {
      L.fromPlan = true;
      var words = (P.sections.map(function (x) { return x.body; }).join(' ').match(/\S+/g) || []).length;
      if (words < 50) L.warning = 'This looks like a lesson plan, and it has very little student content (the facts, reading, or notes students learn from). Lesson Lab kept the goals and questions. Paste the reading or notes below the plan too' + (opts.ai ? '' : ', or turn on Draft with Claude') + ' for a fuller lesson.';
    }
    return L;
  }

  root.LessonDraft = { draft: draft, parse: parse, sentences: sentences, isPlan: isPlan, fromPlan: fromPlan, isDirection: isDirection, isDeck: isDeck, draftDeck: draftDeck, deckPages: deckPages };
  if (typeof module !== 'undefined') module.exports = root.LessonDraft;
})(typeof window !== 'undefined' ? window : globalThis);
