/* Lesson Lab game layer: badges and XP.
 * lesson.game = { on, xp, badges: [built-in ids], custom: [{ id, name, emoji, card, how: 'done'|'perfect' }] }
 * Badges are worked out from the player's state, so they never need their own saving rules.
 */
(function (root) {
  'use strict';
  var C = root.LessonCore;

  var BUILT_IN = {
    sharp:    { emoji: '🎯', name: 'Sharpshooter', how: 'Get 3 scored activities right on the first try in a row' },
    fire:     { emoji: '🔥', name: 'On Fire', how: 'Get 5 scored activities right on the first try in a row' },
    comeback: { emoji: '💪', name: 'Comeback', how: 'Miss on the first try, then get it right' },
    thinker:  { emoji: '💡', name: 'Deep Thinker', how: 'Answer every Open Response' },
    artist:   { emoji: '🎨', name: 'Artist', how: 'Save every Draw It' },
    voice:    { emoji: '📣', name: 'Voice Heard', how: 'Vote in every Poll' },
    explorer: { emoji: '🧭', name: 'Explorer', how: 'Visit every slide' },
    finisher: { emoji: '🏁', name: 'Finisher', how: 'Finish every activity' },
    perfect:  { emoji: '🏆', name: 'Perfect Score', how: 'Finish with 100%' }
  };
  var DEFAULT = ['sharp', 'fire', 'comeback', 'thinker', 'artist', 'explorer', 'finisher', 'perfect'];
  var EMOJIS = ['⭐', '🏅', '🚀', '🧠', '📚', '🔬', '🌎', '🧪', '🦉', '🐉', '💎', '👑', '⚡', '🌟', '🎉', '🦄'];

  function str(v, n) { return String(v == null ? '' : v).slice(0, n); }
  function clean(g) {
    g = g && typeof g === 'object' ? g : {};
    var ids = Array.isArray(g.badges) ? g.badges.filter(function (b) { return BUILT_IN[b]; }) : DEFAULT.slice();
    return {
      on: !!g.on,
      xp: g.xp !== false,
      badges: ids,
      custom: (Array.isArray(g.custom) ? g.custom : []).slice(0, 12).map(function (c) {
        return { id: str(c && c.id, 20).replace(/[^\w-]/g, '') || C.uid(), name: str(c && c.name, 40), emoji: str(c && c.emoji, 8) || '⭐', card: str(c && c.card, 20), how: c && c.how === 'perfect' ? 'perfect' : 'done' };
      })
    };
  }

  function all(L) {
    var g = clean(L.game), out = [];
    g.badges.forEach(function (id) {
      var b = BUILT_IN[id];
      var has = function (t) { return L.items.some(function (it) { return it.type === t; }); };
      if (id === 'thinker' && !has('open')) return;
      if (id === 'artist' && !has('draw')) return;
      if (id === 'voice' && !has('poll')) return;
      if (id === 'explorer' && !has('slide')) return;
      out.push({ id: id, emoji: b.emoji, name: b.name, how: b.how });
    });
    g.custom.forEach(function (c) {
      var idx = L.items.findIndex(function (it) { return it.id === c.card; });
      if (!c.name || idx < 0) return;
      var it = L.items[idx];
      out.push({ id: 'c-' + c.id, emoji: c.emoji, name: c.name, card: c.card,
        how: (c.how === 'perfect' && C.isGraded(it) ? 'Get card ' + (idx + 1) + ' all right' : 'Finish card ' + (idx + 1)) + ' (' + C.TYPES[it.type].label + ')', rule: c.how });
    });
    return out;
  }

  /* Which badges the current state has earned. */
  function earned(L, state) {
    var R = state.results || {}, got = {};
    var graded = L.items.filter(function (it) { return C.isGraded(it) && R[it.id] && R[it.id].done; })
      .sort(function (a, b) { return (R[a.id].at || 0) - (R[b.id].at || 0); });
    var run = 0, best = 0;
    graded.forEach(function (it) {
      var r = R[it.id];
      if (r.tries === 1 && r.score === 1) { run++; best = Math.max(best, run); } else run = 0;
      if (r.tries > 1 && r.score > 0) got.comeback = 1;
    });
    if (best >= 3) got.sharp = 1;
    if (best >= 5) got.fire = 1;
    function every(type) {
      var list = L.items.filter(function (it) { return it.type === type; });
      return list.length && list.every(function (it) { return R[it.id] && R[it.id].done; });
    }
    if (every('open')) got.thinker = 1;
    if (every('draw')) got.artist = 1;
    if (every('poll')) got.voice = 1;
    if (every('slide')) got.explorer = 1;
    var sc = C.scoreLesson(L, state);
    if (sc.asks && sc.answered === sc.asks) got.finisher = 1;
    if (sc.asks && sc.answered === sc.asks && sc.pct === 100) got.perfect = 1;
    var out = {};
    all(L).forEach(function (b) {
      if (b.card) { var r = R[b.card]; if (r && r.done && (b.rule !== 'perfect' || r.score === 1)) out[b.id] = 1; }
      else if (got[b.id]) out[b.id] = 1;
    });
    return out;
  }

  /* XP: first try right 10, right later 5 (or partial), answered 5, slide 1. */
  function xp(L, state) {
    var R = state.results || {}, n = 0;
    L.items.forEach(function (it) {
      var r = R[it.id]; if (!r || !r.done) return;
      if (it.type === 'slide') n += 1;
      else if (C.isGraded(it)) n += r.tries === 1 && r.score === 1 ? 10 : Math.max(2, Math.round(5 * (r.score || 0)));
      else n += 5;
    });
    return n + Object.keys(earned(L, state)).length * 15;
  }

  root.LessonGame = { BUILT_IN: BUILT_IN, DEFAULT: DEFAULT, EMOJIS: EMOJIS, clean: clean, all: all, earned: earned, xp: xp };
})(typeof window !== 'undefined' ? window : globalThis);
