/* Lesson Lab reading lessons: one text -> Introduction, Vocabulary, Reading, Close Reading, Try It Yourself.
 * The AI (Gemini by copy and paste, or Claude when the site has a key) writes ONLY short JSON fields.
 * Lesson Lab builds the lesson and the Canvas page itself, so the teacher's text is never retyped
 * and the markup is the same every time. Quotes from the AI are checked against the text.
 * Works in the browser (window.LessonReading) and in Node (routes/reading.mjs builds the same prompt).
 */
(function (root) {
  'use strict';

  /* ---------- the text ---------- */
  function paragraphs(text) {
    var t = String(text || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim();
    if (!t) return [];
    var parts = /\n\s*\n/.test(t) ? t.split(/\n\s*\n+/) : t.split(/\n/);
    return parts.map(function (p) {
      return p.split('\n').filter(function (l) { return !/^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*$/.test(l); })
        .map(function (l) { return l.replace(/^\s*#{1,6}\s+/, '').replace(/^\s*\[\[(slide|blank)\]\]\s*$/, ''); })
        .join(' ').replace(/[ \t]+/g, ' ').trim();
    }).filter(Boolean);
  }
  function key(x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  /* the first short line that does not end like a sentence */
  function titleOf(text) {
    var first = paragraphs(text)[0] || '';
    return first.length <= 110 && !/[.!?,;:]$/.test(first) && paragraphs(text).length > 1 ? first.replace(/^["“]|["”]$/g, '') : '';
  }
  /* body paragraphs: drops a first line that just repeats the title */
  function bodyParas(text, title) {
    var ps = paragraphs(text);
    var t = key(title || titleOf(text));
    if (ps.length > 1 && t && (key(ps[0]) === t || key(ps[0].replace(/^["“]|["”]$/g, '')) === t)) ps.shift();
    return ps;
  }
  function words(text) { return String(text || '').split(/\s+/).filter(Boolean).length; }

  /* ---------- close reading steps ---------- */
  var STEPS = {
    ms: [
      { name: 'Notice', icon: '👀', job: 'point out the words, details, or repetition that stand out in the passage, and say why they caught a careful reader\'s attention' },
      { name: 'Ask', icon: '❓', job: 'ask the questions a careful reader asks here (Why did the author include this? What does this word suggest?) and begin answering them from the passage' },
      { name: 'Explain', icon: '💡', job: 'explain what the passage shows about the focus skill or central idea, using a short quote as evidence' }
    ],
    hs: [
      { name: 'Notice', icon: '👀', job: 'identify the author\'s specific choices in the passage: diction, syntax, structure, tone shifts, or rhetorical moves' },
      { name: 'Analyze', icon: '🔍', job: 'analyze how one or two of those choices create meaning or effect, quoting precisely' },
      { name: 'Interpret', icon: '💡', job: 'state what the passage suggests or implies beyond its literal meaning, including a possible alternate reading' },
      { name: 'Connect', icon: '🔗', job: 'connect the passage to the central idea, argument, or development of the text as a whole' }
    ]
  };
  /* 'auto' picks by grade: 9 and up is high school, everything else middle school */
  function level(grade, sel) {
    sel = sel || 'auto';
    if (sel === 'off') return '';
    if (sel === 'ms' || sel === 'hs') return sel;
    var m = String(grade || '').match(/(\d+)/g);
    return m && parseInt(m[0], 10) >= 9 ? 'hs' : 'ms';
  }

  /* ---------- the prompt ---------- */
  /* o: { title, grade, subject, skill, standard, count, must, close, focus, questions } */
  function prompt(text, o) {
    o = o || {};
    var title = String(o.title || titleOf(text) || '').trim();
    var grade = o.grade ? 'grade ' + o.grade : 'middle school';
    var subject = o.subject || 'ELA';
    var n = Math.max(3, Math.min(10, parseInt(o.count, 10) || 5));
    var lvl = level(o.grade, o.close);
    var wantQ = o.questions !== false;
    var p = 'You are an expert reading teacher preparing a ' + grade + ' ' + subject + ' reading lesson. Read the text below, then return ONLY one JSON object in a single code block. No HTML, no commentary before or after it. I will build the lesson myself from your JSON.\n\n';
    p += 'JSON FORMAT (use these exact keys):\n{\n';
    p += '  "title": "the title of the text' + (title ? '' : ', taken from the text or, if it has none, a short accurate title') + '",\n';
    p += '  "purpose": "one sentence that starts with \'To learn\' or \'To understand\' telling students why they are reading this text",\n';
    p += '  "focus_skill": "the lesson\'s reading skill as a phrase that completes \'In this lesson, I will ...\', e.g. \'analyze how an author makes connections between ideas\'",\n';
    if (wantQ) p += '  "guiding_questions": ["2 short questions students keep in mind while reading, tied to the focus skill and answerable from the text"],\n';
    if (lvl) {
      var steps = STEPS[lvl];
      p += '  "close_reading": {\n';
      p += '    "excerpt": "1 to 4 consecutive sentences copied exactly from the text: the section that matters most for the focus skill",\n';
      p += '    "location": "where it is, e.g. Paragraph 4",\n';
      p += '    "why": "one sentence telling students why this section is worth slowing down for",\n';
      p += '    "steps": [\n';
      steps.forEach(function (st, i) {
        p += '      {"name": "' + st.name + '", "model": "a 2-4 sentence think-aloud in first person (\'I notice...\', \'I wonder...\') where a skilled reader models how to ' + st.job + '", "question": "one question asking students to do this step themselves on a different detail of the same excerpt", ' +
          (lvl === 'ms' ? '"starter": "a sentence starter for the answer", ' : '') + '"answer": "a strong sample answer to that question, 1-3 sentences"}' + (i < steps.length - 1 ? ',' : '') + '\n';
      });
      p += '    ],\n';
      p += '    "try_it": {"excerpt": "a DIFFERENT 1-4 sentence section copied exactly from the text, for students to close read on their own", "location": "e.g. Paragraph 7", "prompts": ["' + steps.length + ' short prompts, one per step, in the same order: ' + steps.map(function (s) { return s.name; }).join(', ') + '"], "sample": "a sample response a teacher would call strong, 3-5 sentences"}\n';
      p += '  },\n';
    }
    p += '  "vocabulary": [\n    {"word": "the word exactly as it appears in the text", "pronunciation": "simple respelling, syllables joined by hyphens, STRESSED syllable in capitals, schwa written uh, e.g. dih-PRESH-uhn", "part_of_speech": "noun", "definition": "student-friendly meaning as it is used in THIS text", "sentence": "the full sentence from the text where the word appears, copied exactly"}\n  ]\n}\n\n';
    p += 'RULES:\n';
    if (title) p += '- The title is "' + title + '". Use it exactly.\n';
    if (o.skill) p += '- The focus skill is "' + o.skill + '". Use it exactly (you may only fix capitalization).\n';
    else p += '- Choose the single reading skill this text is best for teaching at this grade.\n';
    if (o.standard) p += '- The standard is "' + o.standard + '". The focus skill must match it.\n';
    p += '- Exactly ' + n + ' vocabulary words, listed in the order they first appear in the text. Every word must appear in the text.\n';
    if (o.must) p += '- These words must be on the list: ' + o.must + '. Fill the remaining spots yourself.\n';
    p += '- Choose words a ' + grade + ' student needs to understand this text and probably doesn\'t know yet (academic and topic words), not names or easy words.\n';
    p += '- Definitions: 15 words or fewer, plain language at grade level, no dictionary jargon, and never use the word itself in its definition.\n';
    p += '- Copy each "sentence" from the text character for character. Do not shorten or fix it.\n';
    if (lvl) {
      p += '- Close reading is for ' + (lvl === 'hs' ? 'high school' : 'middle school') + ' readers. ' + (lvl === 'hs'
        ? 'Model sophisticated, precise analysis of the author\'s craft. Keep the think-alouds natural, not lecture-like. Questions should push students toward nuance and evidence, not recall.'
        : 'Keep the think-alouds short, friendly, and concrete. Questions should be answerable in 1-2 sentences with one piece of evidence. Sentence starters should be fill-in-the-blank style.') + '\n';
      if (o.focus) p += '- For the modeled excerpt, use this section of the text: ' + o.focus + '.\n';
      p += '- Both excerpts must be copied character for character from the text and must not overlap. Choose sections rich enough to reward rereading.\n';
    }
    p += '- Use straight double quotes in the JSON, and escape any double quote inside a value as \\".\n';
    p += '- The paragraphs are numbered [1], [2], ... below. The numbers are not part of the text: never copy them into a quote. Use them for any "location" (e.g. Paragraph 3).\n\n';
    p += 'THE TEXT' + (title ? ' (title: ' + title + ')' : '') + ':\n"""\n' + bodyParas(text, title).map(function (x, i) { return '[' + (i + 1) + '] ' + x; }).join('\n\n') + '\n"""';
    return p;
  }

  /* ---------- the answer ---------- */
  /* pulls the JSON out of whatever came back (code fences, chatter, smart quotes, trailing commas) */
  function parse(raw) {
    var s = String(raw || '').trim();
    if (!s) return { err: '' };
    s = s.replace(/```(?:json)?/gi, '');
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a === -1 || b <= a) return { err: 'No { … } block found. Paste the whole answer.' };
    var body = s.slice(a, b + 1), data = null;
    try { data = JSON.parse(body); } catch (e) {
      try { data = JSON.parse(body.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1')); } catch (e2) {
        return { err: 'The answer is not complete JSON (' + e.message + '). Ask: "Send only the JSON again in one code block."' };
      }
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.vocabulary)) return { err: 'The answer has no "vocabulary" list. Ask for the JSON again.' };
    data.vocabulary = data.vocabulary.filter(function (w) { return w && w.word; }).slice(0, 12);
    if (!Array.isArray(data.guiding_questions)) data.guiding_questions = [];
    if (data.close_reading && typeof data.close_reading !== 'object') data.close_reading = null;
    return { data: data };
  }

  function normQ(s) { return String(s || '').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[—–]/g, '-').replace(/\s+/g, ' ').trim(); }
  function inText(nt, q) { q = normQ(q); return !q || nt.indexOf(q.slice(0, 60)) >= 0; }
  /* a vocabulary word (plus a short ending like -s, -ed, -ing) as a whole word */
  function wordRe(w, flags) {
    return new RegExp('(^|[^A-Za-z])(' + String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]{0,3})(?![A-Za-z])', flags || 'i');
  }
  /* notes for the teacher: anything the AI did not copy exactly */
  function check(d, text, o) {
    var warn = [], nt = normQ(paragraphs(text).join(' '));
    var missing = d.vocabulary.filter(function (w) { return !wordRe(w.word).test(nt) && nt.indexOf(normQ(w.word).slice(0, Math.max(4, w.word.length - 2))) === -1; }).map(function (w) { return w.word; });
    if (missing.length) warn.push('Not found in your text: ' + missing.join(', ') + '.');
    var changed = d.vocabulary.filter(function (w) { return w.sentence && !inText(nt, w.sentence) && missing.indexOf(w.word) === -1; }).map(function (w) { return w.word; });
    if (changed.length) warn.push('The "In the text" sentence is not an exact copy for: ' + changed.join(', ') + '. Lesson Lab used the real sentence from your text where it could find one.');
    var lvl = level(o && o.grade, o && o.close), cr = lvl ? d.close_reading : null;
    if (lvl && !(cr && cr.excerpt)) warn.push('The answer left out the close reading part, so it was skipped.');
    if (cr && cr.excerpt && !inText(nt, cr.excerpt)) warn.push('The modeled close reading section does not match your text exactly. Check it.');
    if (cr && cr.try_it && cr.try_it.excerpt && !inText(nt, cr.try_it.excerpt)) warn.push('The Try It section does not match your text exactly. Check it.');
    // vocabulary in text order
    var pos = d.vocabulary.map(function (w) { var m = wordRe(w.word).exec(nt); return m ? m.index : 1e9; });
    if (pos.some(function (p, i) { return i && p < pos[i - 1] && p < 1e9; })) warn.push('Vocabulary was put in the order the words appear in the text.');
    return warn;
  }
  /* the vocabulary sorted by first appearance, each with the real sentence from the text when the AI's copy drifted */
  function vocabOf(d, text) {
    var paras = paragraphs(text), all = paras.join(' '), nt = normQ(all);
    var sents = all.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g) || [];
    var list = d.vocabulary.map(function (w) {
      var m = wordRe(w.word).exec(all), sentence = String(w.sentence || '').trim();
      if (m && (!sentence || !inText(nt, sentence))) {
        var hit = sents.filter(function (s) { return wordRe(w.word).test(s); })[0];
        if (hit) sentence = hit.trim();
      }
      return { word: String(w.word).trim(), pronunciation: String(w.pronunciation || '').trim(), part_of_speech: String(w.part_of_speech || '').trim(),
        definition: String(w.definition || '').trim(), sentence: sentence, at: m ? m.index : 1e9 };
    });
    return list.sort(function (a, b) { return a.at - b.at; });
  }

  /* "dih-PRESH-uhn" -> [dih-**presh**-*uh*n] (lesson) or HTML (Canvas page) */
  function pronounce(p, html) {
    p = String(p || '').trim().replace(/^[\[\(\/]+|[\]\)\/]+$/g, '');
    if (!p) return '';
    return '[' + p.split(/(\s+|-)/).map(function (syl) {
      if (syl === '-' || !syl || /^\s+$/.test(syl)) return syl;
      if (/[A-Z]/.test(syl) && syl === syl.toUpperCase()) return html ? '<strong>' + esc(syl.toLowerCase()) + '</strong>' : '**' + syl.toLowerCase() + '**';
      return html ? esc(syl).replace(/uh/g, '<em>uh</em>') : syl.replace(/uh/g, '*uh*');
    }).join('') + ']';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mdSafe(s) { return String(s || '').replace(/\*/g, '∗').replace(/\n+/g, ' '); }
  function skillOf(d, o) { return String((o && o.skill) || d.focus_skill || '').replace(/^\s*(in this lesson,?\s*)?i will\s*/i, '').replace(/\.\s*$/, '').trim(); }

  /* bold each vocabulary word where it first appears; wrap(m) returns the bolded form */
  function boldFirst(paras, vocab, wrap, escape) {
    var done = {};
    return paras.map(function (para) {
      var s = escape(para);
      vocab.forEach(function (w) {
        var k = w.word.toLowerCase();
        if (done[k]) return;
        var re = wordRe(escape(w.word));
        if (re.test(s)) { s = s.replace(re, function (all, pre, word) { return pre + wrap(word); }); done[k] = 1; }
      });
      return s;
    });
  }


  /* ---------- free draft: no AI, no cost ---------- */
  var STOP = ('about above across after again against along among another around because before behind being below beside between beyond cannot could during either enough every everyone everything several should since something sometimes their themselves there these thing things those though through together toward towards under until upon whatever where whether which while within without would people really little always almost already another become became before better called coming different doing during getting going having important instead known later makes making might number other others perhaps person place point right school second seemed small someone started still taking takes thought three today trying wanted where world years young').split(' ');
  /* everyday words students already know (checked without -s, -es) */
  var COMMON = ('action active actually address advice afraid animal answer anyone anything appear arrive asleep attack attention author autumn balance basket beautiful bedroom believe belong bottle bottom branch breakfast bridge bright broken brother budget butter button camera candle career carry castle center chance change chapter cheese choice church circle classroom clever climate closet clothes coffee collect college colour color common complete computer contest corner cotton country couple course cousin create creature credit culture danger daughter decide degree dentist design detail dinner direct doctor dollar double dream drawing driver during easily effect effort eleven energy engine enjoy enough entire escape evening event exactly example except excite expect expert explain family famous farmer father favorite feeling female figure finger finish flower follow forest forget forward friend friends garden gather gentle global golden ground growth guitar happen happy health heavy helpful history holiday honest hospital hundred hungry husband idea imagine income indeed inside instead interest island itself jacket journey kitchen ladder language laptop launch leader learn learned lesson letter likely listen little lonely machine manage market master matter member memory message method middle minute mirror missing moment money monkey morning mostly mother motion movie music nature nearly needed nobody normal notice number object office online orange outside paint parent parents partner people pencil perfect period person phone photo picture planet plastic player please pocket police popular pretty prince print prison private problem produce program project protect public purpose question quickly rather reader really reason receive record release remember report rescue result return river science screen search season second secret select sentence series settle shadow should shower signal silver simple single sister social soldier someone special spirit spring square station sticky street strong student studied study subject sudden summer supper support surprise system teacher temple thirty though thousand ticket timing tomorrow tonight travel trouble twelve twenty unless useful usually valley village visit voice wanted wealth weather weekend window winter without wonder wooden worried writer yellow yourself').split(' ');
  var commonW = {}; COMMON.forEach(function (w) { commonW[w] = 1; });
  function isCommon(k) { return commonW[k] || commonW[k.replace(/e?s$/, '')] || commonW[k.replace(/s$/, '')]; }
  var stopW = {}; STOP.forEach(function (w) { stopW[w] = 1; });
  var ACAD = /(tion|sion|ity|ous|ive|ate|ize|ise|ence|ance|ment|ism|ist|ical|ible|able|ology|graphy|ify|ure)$/;
  /* teacher's words: "word: meaning" lines (or a comma list of words) */
  function mustList(s) {
    s = String(s || '').trim(); if (!s) return [];
    var parts = /[:\n;]/.test(s) ? s.split(/\n|;/) : s.split(',');
    return parts.map(function (x) {
      var m = x.match(/^\s*([^:=–—-][^:=]*?)\s*(?::|=|\s[-–—]\s)\s*(.+)$/);
      return m ? { word: m[1].trim(), definition: m[2].trim() } : { word: x.trim(), definition: '' };
    }).filter(function (w) { return w.word && w.word.length < 40; });
  }
  function pickVocab(text, n, must, lvl) {
    var all = paragraphs(text).join(' '), counts = {}, lower = {}, first = {};
    (all.match(/[A-Za-z][a-z'’-]+/g) || []).forEach(function (w, i) {
      var k = w.toLowerCase().replace(/[’']s$/, '');
      counts[k] = (counts[k] || 0) + 1; if (w === k) lower[k] = 1; if (!(k in first)) first[k] = i;
    });
    var min = lvl === 'hs' ? 7 : 6, seen = {}, out = [];
    must.forEach(function (w) { seen[w.word.toLowerCase().slice(0, 6)] = 1; });
    Object.keys(counts).filter(function (k) { return lower[k] && k.length >= min && !stopW[k] && !isCommon(k) && !/['’-]/.test(k) && (ACAD.test(k) || !/(ing|ed|ly)$/.test(k)); })
      .map(function (k) {
        // a word the text explains right away ("dopamine, a chemical…") is a great context-clue word
        var clue = new RegExp('\\b' + k + '\\b\\s*(,\\s*(a|an|the|which|or|meaning)\\b|\\(|[-–—]\\s*(a|an|the)\\b|,?\\s*(which|that) (means|is called))', 'i').test(all);
        return { k: k, s: k.length + (ACAD.test(k) ? 4 : 0) + (clue ? 8 : 0) - Math.min(counts[k], 4) * 1.5 };
      })
      .sort(function (a, b) { return b.s - a.s; })
      .forEach(function (c) { var st = c.k.slice(0, 6); if (seen[st]) return; seen[st] = 1; out.push(c.k); });
    return must.concat(out.slice(0, Math.max(0, n - must.length)).map(function (k) { return { word: k, definition: '' }; }));
  }
  function sentencesOf(p) { return (p.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g) || []).map(function (s) { return s.trim(); }).filter(Boolean); }
  /* the 1-4 consecutive sentences of a paragraph that are richest to reread */
  function bestSpan(p, vocab) {
    var ss = sentencesOf(p), best = null;
    for (var a = 0; a < ss.length; a++) for (var b = a; b < Math.min(ss.length, a + 4); b++) {
      var t = ss.slice(a, b + 1).join(' ');
      if (t.length > 520) break;
      var sc = (t.length >= 120 ? 4 : t.length / 30) + vocab.filter(function (w) { return wordRe(w.word).test(t); }).length * 3 + (/[;:—"“]/.test(t) ? 2 : 0) + (/\b(but|however|yet|although|instead)\b/i.test(t) ? 2 : 0);
      if (!best || sc > best.sc) best = { t: t, sc: sc };
    }
    return best;
  }
  function pickSection(paras, vocab, focus, avoid) {
    var f = String(focus || '').trim(), m;
    if (f && (m = f.match(/^(?:para(?:graph)?\.?\s*)?(\d+)\s*$/i)) && paras[m[1] - 1]) { var b0 = bestSpan(paras[m[1] - 1], vocab); return { i: m[1] - 1, t: b0 ? b0.t : paras[m[1] - 1] }; }
    if (f) {
      var nf = normQ(f).slice(0, 50);
      for (var j = 0; j < paras.length; j++) if (normQ(paras[j]).indexOf(nf) >= 0) {
        var ss = sentencesOf(paras[j]), k = 0;
        while (k < ss.length && normQ(ss.slice(0, k + 1).join(' ')).indexOf(nf) < 0) k++;
        var from = 0, acc = ''; for (var q = 0; q <= k && q < ss.length; q++) { acc = ss.slice(q, k + 1).join(' '); if (normQ(acc).indexOf(nf) >= 0) from = q; }
        return { i: j, t: ss.slice(from, Math.min(ss.length, from + 3)).join(' ') };
      }
    }
    var best = null;
    paras.forEach(function (p, i) {
      if (avoid != null && Math.abs(i - avoid) < 2) return;
      if (paras.length > 2 && i === 0 && avoid == null) return;
      var b = bestSpan(p, vocab); if (b && (!best || b.sc > best.sc)) best = { i: i, t: b.t, sc: b.sc };
    });
    if (!best && avoid != null) paras.forEach(function (p, i) { if (i !== avoid && !best) { var b = bestSpan(p, vocab); if (b) best = { i: i, t: b.t }; } });
    return best;
  }
  var GENERIC = {
    ms: [
      { model: 'Careful readers reread slowly and mark the words or details that stand out: a strong word, a surprising detail, or something the author repeats.', question: 'Which word or detail in this section stands out most to you? Why?', starter: 'The word or detail “___” stands out to me because ___.' },
      { model: 'Careful readers ask questions like “Why did the author include this?” or “What does this word suggest?” Then they look back at the text to answer.', question: 'What is one question this section makes you ask? Try to answer it with the text.', starter: 'I wonder ___. I think ___ because the text says “___.”' },
      { model: 'Careful readers explain what the section shows about the big idea, and they prove it with a short quote.', question: 'What does this section show about the big idea of the text? Use a short quote.', starter: 'This section shows ___. I know because the text says “___.”' }
    ],
    hs: [
      { model: 'A careful reader looks for the author’s specific choices: a loaded word (diction), an unusual sentence shape (syntax), where the section sits (structure), or a shift in tone.', question: 'Identify one specific choice the author makes in this section. Quote it exactly.', starter: '' },
      { model: 'A careful reader asks how that choice works: what it makes the reader feel, picture, or believe, and why the author might want that effect.', question: 'How does that choice create meaning or an effect on the reader? Explain with evidence.', starter: '' },
      { model: 'A careful reader goes beyond the literal meaning and considers what the section implies, including a second, different way to read it.', question: 'What does this section suggest beyond what it literally says? Offer one other possible reading.', starter: '' },
      { model: 'A careful reader connects the section to the whole text: how it builds the central idea, argument, or a change in the text.', question: 'How does this section connect to the central idea or development of the whole text?', starter: '' }
    ]
  };
  var TRY = {
    ms: ['What word or detail stands out to you?', 'What question does it make you ask, and what is your answer?', 'What does it show about the big idea? Use a short quote.'],
    hs: ['Identify one specific choice the author makes.', 'Analyze its effect on meaning.', 'Interpret what it implies, with one alternate reading.', 'Connect it to the text as a whole.']
  };
  function freeDraft(text, o) {
    o = o || {};
    var lvl = level(o.grade, o.close), title = String(o.title || titleOf(text) || 'Reading').trim();
    var n = Math.max(3, Math.min(10, parseInt(o.count, 10) || 5));
    var vocab = pickVocab(text, n, mustList(o.must), lvl).map(function (w) { return { word: w.word, pronunciation: '', part_of_speech: '', definition: w.definition, sentence: '' }; });
    var skill = o.skill || (lvl === 'hs' ? 'analyze how the author develops a central idea' : 'find the central idea and the details that support it');
    var d = { title: title, generic: true, purpose: 'To understand the main ideas in “' + title + '” and the details that support them.', focus_skill: skill,
      guiding_questions: lvl === 'hs' ? ['What central idea is the author developing, and how does it change?', 'Which choices in the writing make that idea stand out?'] : ['What is the most important idea in this text?', 'Which details show that idea best?'],
      vocabulary: vocab };
    if (lvl) {
      var paras = bodyParas(text, title), sec = pickSection(paras, vocab, o.focus);
      if (sec) {
        var tr = pickSection(paras, vocab, '', sec.i);
        d.close_reading = { excerpt: sec.t, location: 'Paragraph ' + (sec.i + 1), why: 'This part is packed with meaning, so rereading it slowly pays off.',
          steps: STEPS[lvl].map(function (st, i) { return Object.assign({ name: st.name }, GENERIC[lvl][i], { answer: '' }); }),
          try_it: tr ? { excerpt: tr.t, location: 'Paragraph ' + (tr.i + 1), prompts: TRY[lvl], sample: '' } : null };
      }
    }
    return d;
  }

  /* ---------- the interactive Lesson Lab lesson ---------- */
  var n = 0;
  function id() { return 'r' + (++n).toString(36) + Math.random().toString(36).slice(2, 6); }
  function slide(section, title, body, extra) { return Object.assign({ id: id(), type: 'slide', section: section, title: title, body: body, image: '', video: '', layout: 'big', color: '' }, extra || {}); }
  function quoteMd(ex, loc) { return (loc ? '**' + mdSafe(loc) + '**\n' : '') + '> ' + mdSafe(ex); }

  function toLesson(d, text, o) {
    o = o || {};
    var title = String(o.title || d.title || titleOf(text) || 'Reading').trim();
    var vocab = vocabOf(d, text), skill = skillOf(d, o), items = [], lvl = level(o.grade, o.close);
    var label = String(o.label || '').trim();
    // Introduction
    var intro = [];
    if (d.purpose) intro.push('**Purpose of reading:** ' + mdSafe(d.purpose));
    if (skill) intro.push('🎯 **Focus skill:** In this lesson, I will ' + mdSafe(skill) + '.');
    if (o.standard) intro.push('**Standard:** ' + mdSafe(o.standard));
    intro.push('**Your path:** meet the words, read the text' + (lvl && d.close_reading && d.close_reading.excerpt ? ', watch a close reading, then try one yourself.' : ', then show what you understood.'));
    items.push(slide('Introduction', (label ? label + ': ' : '') + title, intro.join('\n\n')));
    // Vocabulary
    if (vocab.length) {
      var rows = vocab.map(function (w) {
        var say = pronounce(w.pronunciation);
        return '- **' + mdSafe(w.word) + '** ' + say + (w.part_of_speech ? ' *(' + mdSafe(w.part_of_speech) + ')*' : '') + (w.definition ? ': ' + mdSafe(w.definition) : '');
      });
      items.push(slide('Vocabulary', '🔤 Words to know', (vocab.some(function (w) { return !w.definition; }) ? 'Say each word out loud. Next you will use clues in the text to figure out what the new ones mean.\n\n' : 'Say each word out loud, then read what it means.\n\n') + rows.join('\n')));
      var inText2 = vocab.filter(function (w) { return w.sentence; });
      if (inText2.length) items.push(slide('Vocabulary', '🔎 Find them in the text', inText2.map(function (w) {
        return '**' + mdSafe(w.word) + '**\n> ' + boldFirst([w.sentence], [w], function (m) { return '**' + m + '**'; }, mdSafe)[0];
      }).join('\n\n')));
      var pairs = vocab.filter(function (w) { return w.definition; }).slice(0, 10).map(function (w) { return [w.word, w.definition]; });
      if (pairs.length >= 2) items.push({ id: id(), type: 'match', section: 'Vocabulary', prompt: 'Match each word to its meaning.', pairs: pairs });
      // fill the blank from the text's own sentences
      var blanks = [];
      inText2.filter(function (w) { return w.definition; }).forEach(function (w) {
        if (blanks.length >= 5) return;
        var m = wordRe(w.word).exec(w.sentence);
        if (m && w.sentence.length <= 300) blanks.push(w.sentence.slice(0, m.index + m[1].length) + '[' + m[2] + ']' + w.sentence.slice(m.index + m[0].length));
      });
      // no meaning given: students work it out from context clues in the real sentence
      inText2.filter(function (w) { return !w.definition; }).slice(0, 3).forEach(function (w) {
        items.push({ id: id(), type: 'open', section: 'Vocabulary', prompt: 'What do you think **' + mdSafe(w.word) + '** means here? Which clues in the sentence helped you?',
          quote: w.sentence, starter: 'I think “' + w.word + '” means ___ because the clue “___” ', minWords: 8, model: '', mustMatch: false });
      });
      if (pairs.length >= 2 && blanks.length >= 2) items.push({ id: id(), type: 'blanks', section: 'Vocabulary', prompt: 'These sentences come from the text. Fill in each missing word.', text: blanks.join('\n\n') });
    }
    // Reading
    var qs = (o.questions === false ? [] : d.guiding_questions || []).filter(Boolean).slice(0, 4);
    if (qs.length) items.push(slide('Reading', '🤔 As you read, think about…', qs.map(function (q) { return '- ' + mdSafe(q); }).join('\n')));
    var paras = boldFirst(bodyParas(text, title), vocab, function (m) { return '**' + m + '**'; }, mdSafe);
    var chunks = [], cur = [], len = 0;
    paras.forEach(function (p, i) {
      var line = '**[' + (i + 1) + ']** ' + p;
      if (cur.length && len + line.length > 1600) { chunks.push(cur); cur = []; len = 0; }
      cur.push(line); len += line.length;
    });
    if (cur.length) chunks.push(cur);
    chunks = chunks.slice(0, 30);
    chunks.forEach(function (c, i) {
      items.push(slide('Reading', '📖 ' + title + (chunks.length > 1 ? ' (part ' + (i + 1) + ' of ' + chunks.length + ')' : ''), c.join('\n\n').slice(0, 3990)));
    });
    // Close Reading
    var cr = lvl ? d.close_reading : null;
    if (cr && cr.excerpt) {
      var defs = STEPS[lvl];
      items.push(slide('Close Reading', '🔍 Close reading: slow down here',
        'Strong readers slow down on the parts that matter most. Watch how a careful reader works through this section, step by step. Then it is your turn.\n\n' +
        quoteMd(cr.excerpt, cr.location) + (cr.why ? '\n\n**Why this section?** ' + mdSafe(cr.why) : '')));
      (Array.isArray(cr.steps) ? cr.steps : []).filter(function (st) { return st && (st.model || st.question); }).slice(0, 4).forEach(function (st, i) {
        var def = defs[i] || { name: st.name || 'Step ' + (i + 1), icon: '✅' }, nm = st.name || def.name;
        if (st.model) items.push(slide('Close Reading', def.icon + ' Step ' + (i + 1) + ': ' + nm, (d.generic ? '**How a careful reader does this:**\n\n*' : '**A reader’s thinking:**\n\n*') + mdSafe(st.model) + '*'));
        if (st.question) items.push({ id: id(), type: 'open', section: 'Close Reading', prompt: 'Step ' + (i + 1) + ', ' + nm + ': ' + st.question,
          quote: (cr.location ? cr.location + ': ' : '') + cr.excerpt, starter: st.starter || '', minWords: lvl === 'hs' ? 15 : 8, model: st.answer || '', mustMatch: false });
      });
      var t = cr.try_it;
      if (t && t.excerpt) {
        var pr = (Array.isArray(t.prompts) ? t.prompts : []).filter(Boolean).slice(0, 4);
        items.push(slide('Try It Yourself', '✍️ Try it yourself', 'Now close read this section on your own, using the same steps.\n\n' + quoteMd(t.excerpt, t.location) +
          (pr.length ? '\n\n' + pr.map(function (q, i) { return '- **' + ((defs[i] && defs[i].name) || 'Step ' + (i + 1)) + ':** ' + mdSafe(q); }).join('\n') : '')));
        items.push({ id: id(), type: 'open', section: 'Try It Yourself', prompt: 'Your close reading: work through ' + defs.map(function (s) { return s.name; }).join(', ').replace(/, ([^,]*)$/, ', and $1') + ' for this section.',
          quote: (t.location ? t.location + ': ' : '') + t.excerpt, minWords: lvl === 'hs' ? 60 : 30, model: t.sample || '', mustMatch: false });
      }
    } else if (qs.length) {
      items.push({ id: id(), type: 'open', section: 'Reading', prompt: 'Answer one question you kept in mind while reading. Use a detail from the text. ' + qs[0], minWords: 15, model: '', mustMatch: false });
    }
    return {
      v: 1, title: title, grade: o.grade || '', subject: o.subject || 'ELA', objective: skill ? 'In this lesson, I will ' + skill + '.' : '',
      passPct: 0, tries: 2, items: items, theme: { preset: 'pop', font: 'readable' }
    };
  }

  /* ---------- the Canvas page (DesignPLUS tabs and expanders, Lesson Lab look, Lexend) ---------- */
  /* t: { accent, accent2, bg } from the lesson's look (defaults: Lesson Lab Pop) */
  function toPage(d, text, o, t) {
    o = o || {}; t = t || {};
    var A = t.accent || '#ff3f80', B = t.accent2 || '#2f6bff', BG = t.bg || '#eef5ff', INK = '#1d1d3b';
    var title = String(o.title || d.title || titleOf(text) || 'Reading').trim();
    var vocab = vocabOf(d, text), skill = skillOf(d, o), lvl = level(o.grade, o.close), label = String(o.label || '').trim();
    var vertical = o.layout !== 'horizontal';
    var font = "font-family: Lexend, 'Lato Extended', Lato, 'Helvetica Neue', Helvetica, Arial, sans-serif;";
    var card = function (border, fill) { return 'border: 3px solid ' + border + '; border-radius: 18px; background-color: ' + fill + '; padding: 14px 18px; margin: 14px 0; color: ' + INK + ';'; };
    var chip = function (c) { return 'display: inline-block; background-color: ' + c + '; color: #ffffff; border-radius: 999px; padding: 4px 14px; font-weight: bold;'; };
    var h = [], I = '    ';
    var tabs = [];
    function nudge(next, line) { return '<p style="' + card(B, '#ffffff') + ' font-weight: bold;">' + esc(line) + ' Click <strong>' + esc(next) + '</strong> ➡️</p>'; }
    function quote(ex, loc) {
      return '<div style="' + card(A, '#fff4f8') + '">' + (loc ? '<p style="margin-top: 0;"><span style="' + chip(A) + '">' + esc(loc) + '</span></p>' : '') +
        '<blockquote style="font-size: 1.15em; margin: 0; border-left: 5px solid ' + A + '; padding-left: 14px;"><p style="margin: 0;">' + esc(ex) + '</p></blockquote></div>';
    }
    function expander(head, body, tag) {
      return '<div class="dp-panels-wrapper dp-expander-default"><div class="dp-panel-group"><' + tag + ' class="dp-panel-heading">' + head + '</' + tag + '><div class="dp-panel-content">' + body + '</div></div></div>';
    }
    // Introduction
    var intro = ['<h4>📘 Purpose of Reading</h4>', '<p>' + esc(d.purpose || '') + '</p>'];
    var slides = embedUrl(o.slides, 'slides');
    if (slides) intro.push('<h4>🖥️ Lesson Slides</h4>', '<div class="dp-embed-wrapper"><iframe title="Lesson slides: ' + esc(title) + '" src="' + esc(slides) + '" width="960" height="569" loading="lazy" allowfullscreen="allowfullscreen"></iframe></div>');
    tabs.push({ name: 'Introduction', icon: '🧭', body: intro, next: ['Vocabulary', 'Next, meet the words you’ll need for this reading.'] });
    // Vocabulary
    var vb = ['<p>Open each word to see how to say it, what it means, and where it is in the text.</p>', '<div class="dp-panels-wrapper dp-expander-default">'];
    vocab.forEach(function (w) {
      var pr = pronounce(w.pronunciation, true);
      vb.push('<div class="dp-panel-group"><h4 class="dp-panel-heading">' + esc(w.word) + '</h4><div class="dp-panel-content">' +
        (pr || w.part_of_speech ? '<p><strong>Say it:</strong> ' + pr + (w.part_of_speech ? ' <em>(' + esc(w.part_of_speech) + ')</em>' : '') + '</p>' : '') +
        (w.definition ? '<p><strong>Meaning:</strong> ' + esc(w.definition) + '</p>' : '<p><strong>Meaning:</strong> Use the clues in the sentence below to figure it out.</p>') +
        (w.sentence ? '<p><strong>In the text:</strong> “' + boldFirst([w.sentence], [w], function (m) { return '<strong>' + m + '</strong>'; }, esc)[0] + '”</p>' : '') +
        '</div></div>');
    });
    vb.push('</div>');
    tabs.push({ name: 'Vocabulary', icon: '🔤', body: vb, next: ['Reading', 'Now you’re ready to read.'] });
    // Reading
    var rb = [], qs = (o.questions === false ? [] : d.guiding_questions || []).filter(Boolean);
    if (qs.length) rb.push('<div style="' + card(B, BG) + '"><h4 style="margin-top: 0;">🤔 As you read, think about:</h4><ul>' + qs.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul></div>');
    boldFirst(bodyParas(text, title), vocab, function (m) { return '<strong>' + m + '</strong>'; }, esc).forEach(function (p, i) {
      rb.push('<p><span style="' + chip(B) + ' font-size: 0.8em; padding: 1px 9px;">' + (i + 1) + '</span> ' + p + '</p>');
    });
    var cr = lvl ? d.close_reading : null, hasCR = !!(cr && cr.excerpt);
    tabs.push({ name: 'Reading', icon: '📖', body: rb, next: hasCR ? ['Close Reading', 'Finished reading? Let’s slow down and dig into one important part.'] : null });
    // Close Reading
    if (hasCR) {
      var defs = STEPS[lvl], cb = [];
      cb.push('<p>Strong readers slow down on the parts that matter most. Watch how a careful reader works through this section, step by step. Then answer each question and check your thinking.</p>');
      cb.push(quote(cr.excerpt, cr.location));
      if (cr.why) cb.push('<p><strong>Why this section?</strong> ' + esc(cr.why) + '</p>');
      (Array.isArray(cr.steps) ? cr.steps : []).filter(function (st) { return st && (st.model || st.question); }).slice(0, 4).forEach(function (st, i) {
        var def = defs[i] || { name: st.name || 'Step ' + (i + 1), icon: '✅' }, nm = st.name || def.name;
        cb.push('<h4>' + def.icon + ' Step ' + (i + 1) + ': ' + esc(nm) + '</h4>');
        if (st.model) cb.push('<div style="' + card('#d9dcef', '#ffffff') + '"><p style="margin: 0;"><strong>' + (d.generic ? 'How a careful reader does this:' : 'A reader’s thinking:') + '</strong> <em>' + esc(st.model) + '</em></p></div>');
        if (st.question) cb.push('<p><strong>Your turn:</strong> ' + esc(st.question) + '</p>');
        if (st.starter) cb.push('<p class="dp-textarea" data-rows="2">' + esc(st.starter) + '</p>');
        else if (st.question) cb.push('<p class="dp-textarea" data-rows="3">Write your answer here.</p>');
        if (st.answer) cb.push(expander('✅ Check your thinking: Step ' + (i + 1), '<p>' + esc(st.answer) + '</p>', 'h5'));
      });
      var t2 = cr.try_it;
      if (t2 && t2.excerpt) {
        cb.push('<h4>✍️ Try It Yourself</h4>', '<p>Now close read this section on your own, using the same steps.</p>', quote(t2.excerpt, t2.location));
        var pr = (Array.isArray(t2.prompts) ? t2.prompts : []).filter(Boolean);
        if (pr.length) cb.push('<ol>' + pr.map(function (q, i) { var nm = (defs[i] && defs[i].name) || ''; return '<li>' + (nm ? '<strong>' + nm + ':</strong> ' : '') + esc(q) + '</li>'; }).join('') + '</ol>');
        cb.push('<p class="dp-textarea" data-rows="5">Write your close reading here.</p>');
        if (t2.sample) cb.push(expander('⭐ Compare with a sample response', '<p>' + esc(t2.sample) + '</p>', 'h5'));
      }
      tabs.push({ name: 'Close Reading', icon: '🔍', body: cb, next: o.lessonUrl ? ['Practice', 'Ready to practice?'] : null });
    }
    if (o.lessonUrl) {
      var last = tabs[tabs.length - 1]; if (!last.next) last.next = ['Practice', 'Ready to practice?'];
      tabs.push({ name: 'Practice', icon: '🧪', body: ['<p>Practice with the words and the text in Lesson Lab.</p>',
        '<p><iframe title="Lesson Lab: ' + esc(title) + '" src="' + esc(o.lessonUrl) + '" width="100%" height="760" style="border: 0;" allow="fullscreen"></iframe></p>'] });
    }

    h.push('<div id="dp-wrapper" class="dp-wrapper" style="' + font + ' color: ' + INK + ';">');
    h.push(I + '<header class="dp-header" style="background-color: ' + A + '; color: #ffffff; border-radius: 22px; padding: 20px 24px; margin-bottom: 14px; border-bottom: 6px solid ' + B + ';">');
    h.push(I + I + '<h2 class="dp-heading" style="color: #ffffff; margin: 0;">' + (label ? '<span class="dp-header-pre"><span class="dp-header-pre-1" style="' + chip(B) + ' font-size: 0.55em;">' + esc(label) + '</span></span><br>' : '') +
      '<span class="dp-header-title">' + esc(title) + '</span></h2>');
    h.push(I + '</header>');
    if (skill || o.standard) {
      h.push(I + '<div style="' + card(B, BG) + '">');
      h.push(I + I + '<h3 style="margin-top: 0;">🎯 Focus Skill</h3>');
      if (skill) h.push(I + I + '<p style="font-size: 1.15em;">In this lesson, I will ' + esc(skill) + '.</p>');
      if (o.standard) h.push(I + I + '<p><strong>Standard:</strong> ' + esc(o.standard) + '</p>');
      h.push(I + '</div>');
    }
    h.push(I + '<div class="dp-panels-wrapper ' + (vertical ? 'dp-tabs-buttons-vertical' : 'dp-tabs-buttons') + ' dp-panel-active-color-dp-primary">');
    tabs.forEach(function (tb) {
      h.push(I + I + '<div class="dp-panel-group">');
      h.push(I + I + I + '<h3 class="dp-panel-heading">' + tb.icon + ' ' + esc(tb.name) + '</h3>');
      h.push(I + I + I + '<div class="dp-panel-content">');
      tb.body.forEach(function (x) { h.push(I + I + I + I + x); });
      if (tb.next) h.push(I + I + I + I + nudge(tb.next[0], tb.next[1]));
      h.push(I + I + I + '</div>');
      h.push(I + I + '</div>');
    });
    h.push(I + '</div>');
    h.push('</div>');
    return h.join('\n');
  }

  /* Google Slides / Docs links -> embeddable links */
  function embedUrl(url, kind) {
    url = String(url || '').trim();
    if (!url || !/^https:\/\//.test(url)) return '';
    var m;
    if (kind === 'slides') {
      if ((m = url.match(/docs\.google\.com\/presentation\/d\/e\/([\w-]+)/))) return 'https://docs.google.com/presentation/d/e/' + m[1] + '/pubembed?start=false&loop=false&delayms=60000';
      if ((m = url.match(/docs\.google\.com\/presentation\/d\/([\w-]+)/))) return 'https://docs.google.com/presentation/d/' + m[1] + '/embed?start=false&loop=false&delayms=60000';
    }
    return url;
  }

  root.LessonReading = { paragraphs: paragraphs, bodyParas: bodyParas, titleOf: titleOf, words: words, level: level, STEPS: STEPS,
    prompt: prompt, parse: parse, freeDraft: freeDraft, mustList: mustList, check: check, vocabOf: vocabOf, pronounce: pronounce, toLesson: toLesson, toPage: toPage, embedUrl: embedUrl };
  if (typeof module !== 'undefined') module.exports = root.LessonReading;
})(typeof window !== 'undefined' ? window : globalThis);
