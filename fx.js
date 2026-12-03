/* Lesson Lab effects: celebration bursts, card moves, and gentle background motion.
 * Teachers pick them per lesson (lesson.fx). Everything turns off for students who ask
 * their device for reduced motion, and background motion stops in Focus mode.
 */
(function (root) {
  'use strict';
  var EFFECTS = { none: 'None', confetti: '🎊 Confetti', fireworks: '🎆 Fireworks', glitter: '✨ Glitter', stars: '⭐ Star burst', bubbles: '🫧 Bubbles', balloons: '🎈 Balloons', hearts: '💖 Hearts', emoji: '🎉 Emoji rain' };
  var MOVES = { none: 'None', fade: 'Fade in', slide: 'Slide in', pop: 'Pop in', flip: 'Flip in' };
  var AMBIENT = { none: 'None (best for focus)', glitter: '✨ Twinkling glitter', snow: '❄️ Falling snow', bubbles: '🫧 Floating bubbles', stars: '⭐ Starry sky' };
  var SIZES = { small: 'Small', medium: 'Medium', big: 'Big' };
  var EMOJI_SETS = { party: '🎉🥳🎊⭐', fire: '🔥💯⚡', science: '🧪🔬🌱⚛️', reading: '📚✏️💡', space: '🚀🪐🌟', sports: '⚽🏀🏆', animals: '🐶🐱🦊🐼', food: '🍕🍩🍎' };
  var DEFAULT = { on: false, right: 'confetti', badge: 'stars', finish: 'fireworks', size: 'medium', move: 'none', reveal: false, ambient: 'none', emoji: 'party' };

  function pick(v, list, d) { return Object.prototype.hasOwnProperty.call(list, v) ? v : d; }
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    return {
      on: raw.on === true,
      right: pick(raw.right, EFFECTS, DEFAULT.right),
      badge: pick(raw.badge, EFFECTS, DEFAULT.badge),
      finish: pick(raw.finish, EFFECTS, DEFAULT.finish),
      size: pick(raw.size, SIZES, DEFAULT.size),
      move: pick(raw.move, MOVES, DEFAULT.move),
      reveal: !!raw.reveal,
      ambient: pick(raw.ambient, AMBIENT, DEFAULT.ambient),
      emoji: pick(raw.emoji, EMOJI_SETS, DEFAULT.emoji),
    };
  }
  function calm() { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  var COLORS = ['#ff4d8d', '#3aa0ff', '#2fbf71', '#ffd23f', '#8e6cf0', '#ff8a3d', '#22d3ee'];
  var GOLD = ['#ffd23f', '#ffe9a8', '#fff7d6', '#f5c542', '#ffffff', '#ffb3d1', '#c9b6ff'];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function any(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* ---------- one shared overlay canvas for bursts ---------- */
  var cv, cx, parts = [], born = [], running = false, W = 0, H = 0, dpr = 1;
  function layer() {
    if (!cv) {
      cv = document.createElement('canvas'); cv.className = 'fx-layer'; cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
      document.body.appendChild(cv); cx = cv.getContext('2d');
    }
    dpr = Math.min(2, root.devicePixelRatio || 1); W = root.innerWidth; H = root.innerHeight;
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function loop() {
    if (running) return; running = true;
    (function frame() {
      cx.clearRect(0, 0, W, H);
      if (born.length) { parts = parts.concat(born); born = []; }
      parts = parts.filter(function (p) { p.t++; if (p.wait > 0) { p.wait--; return true; } var keep = p.step(p); if (keep) p.draw(p); return keep && p.t < p.life + (p.wait0 || 0); });
      if (parts.length || born.length) requestAnimationFrame(frame); else { running = false; cx.clearRect(0, 0, W, H); }
    })();
  }
  function star(c, x, y, r, n) {
    c.beginPath();
    for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  }
  function heart(c, x, y, s) {
    c.beginPath(); c.moveTo(x, y + s * 0.3);
    c.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.1, x - s * 0.5, y + s * 0.25);
    c.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.75, x, y + s);
    c.bezierCurveTo(x, y + s * 0.75, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.25);
    c.bezierCurveTo(x + s * 0.5, y - s * 0.1, x, y, x, y + s * 0.3); c.fill();
  }
  function sparkle(c, x, y, r) { // four-point glint
    c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
  }
  function fade(p) { return Math.max(0, Math.min(1, (p.life - p.t) / 25)); }

  var MAKERS = {
    confetti: function (o, n) {
      for (var i = 0; i < 90 * n; i++) parts.push({ x: o.x, y: o.y, vx: rnd(-9, 9), vy: rnd(-14, -3), r: rnd(5, 10), a: rnd(0, 6), va: rnd(-.3, .3), c: any(COLORS), life: rnd(70, 110), t: 0,
        step: function (p) { p.x += p.vx; p.y += p.vy; p.vy += .38; p.vx *= .985; p.a += p.va; return p.y < H + 20; },
        draw: function (p) { cx.save(); cx.globalAlpha = fade(p); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, Math.cos(p.t * .2)); cx.fillStyle = p.c; cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); cx.restore(); } });
    },
    fireworks: function (o, n) {
      var shots = Math.round(4 * n) || 2;
      for (var s = 0; s < shots; s++) (function (s) {
        var tx = W * rnd(.15, .85), ty = H * rnd(.12, .42), col = any(COLORS), sx = tx + rnd(-40, 40);
        parts.push({ x: sx, y: H + 10, tx: tx, ty: ty, wait: s * 14, wait0: s * 14, life: 200, t: 0, trail: [],
          step: function (p) {
            p.trail.push([p.x, p.y]); if (p.trail.length > 8) p.trail.shift();
            p.x += (p.tx - p.x) * .08; p.y += (p.ty - p.y) * .08;
            if (Math.abs(p.y - p.ty) < 6) { boom(p.x, p.y, col, n); return false; }
            return true;
          },
          draw: function (p) { cx.strokeStyle = col; cx.lineWidth = 3; cx.lineCap = 'round'; cx.beginPath(); p.trail.forEach(function (q, i) { i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); }); cx.stroke(); } });
      })(s);
      function boom(x, y, col, n) {
        var k = Math.round(70 * Math.max(.7, n));
        for (var i = 0; i < k; i++) {
          var a = i / k * Math.PI * 2, sp = rnd(3, 8);
          born.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: Math.random() < .3 ? '#ffffff' : col, life: rnd(45, 70), t: 0, px: x, py: y,
            step: function (p) { p.px = p.x; p.py = p.y; p.x += p.vx; p.y += p.vy; p.vx *= .955; p.vy = p.vy * .955 + .07; return true; },
            draw: function (p) { cx.globalAlpha = fade(p); cx.strokeStyle = p.c; cx.lineWidth = 3.5; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(p.px - p.vx * 1.5, p.py - p.vy * 1.5); cx.lineTo(p.x, p.y); cx.stroke(); cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, 2.6, 0, 7); cx.fill(); cx.globalAlpha = 1; } });
        }
      }
    },
    glitter: function (o, n) {
      for (var i = 0; i < 150 * n; i++) parts.push({ x: o.x + rnd(-30, 30), y: o.y + rnd(-10, 10), vx: rnd(-6, 6), vy: rnd(-9, -1), r: rnd(1.5, 4.5), c: any(GOLD), ph: rnd(0, 6), glint: Math.random() < .25, life: rnd(80, 130), t: 0,
        step: function (p) { p.x += p.vx; p.y += p.vy; p.vx *= .96; p.vy = p.vy * .96 + .12; return true; },
        draw: function (p) { cx.globalAlpha = fade(p) * (.45 + .55 * Math.abs(Math.sin(p.ph + p.t * .25))); cx.fillStyle = p.c; if (p.glint) sparkle(cx, p.x, p.y, p.r * 2.2); else cx.fillRect(p.x, p.y, p.r, p.r); cx.globalAlpha = 1; } });
    },
    stars: function (o, n) {
      for (var i = 0; i < 26 * n; i++) { var a = rnd(0, Math.PI * 2), sp = rnd(3, 9);
        parts.push({ x: o.x, y: o.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, r: rnd(7, 15), a: 0, c: any(['#ffd23f', '#ffe066', '#ffb703', '#fff']), life: rnd(50, 75), t: 0,
          step: function (p) { p.x += p.vx; p.y += p.vy; p.vx *= .93; p.vy = p.vy * .93 + .15; p.a += .08; return true; },
          draw: function (p) { cx.save(); cx.globalAlpha = fade(p); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = p.c; star(cx, 0, 0, p.r * (1 - p.t / p.life * .5), 5); cx.restore(); } }); }
    },
    bubbles: function (o, n) {
      for (var i = 0; i < 30 * n; i++) parts.push({ x: rnd(0, W), y: H + rnd(10, 160), r: rnd(8, 26), ph: rnd(0, 6), vy: rnd(2, 4.5), c: any(['#7dd3fc', '#a5b4fc', '#f9a8d4', '#86efac']), life: rnd(110, 170), t: 0,
        step: function (p) { p.y -= p.vy; p.x += Math.sin(p.ph + p.t * .06) * .8; return p.y > -40; },
        draw: function (p) { cx.globalAlpha = fade(p) * .85; cx.strokeStyle = p.c; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.stroke(); cx.fillStyle = 'rgba(255,255,255,.7)'; cx.beginPath(); cx.arc(p.x - p.r * .35, p.y - p.r * .35, p.r * .22, 0, 7); cx.fill(); cx.globalAlpha = 1; } });
    },
    balloons: function (o, n) {
      for (var i = 0; i < 12 * n; i++) parts.push({ x: rnd(30, W - 30), y: H + rnd(30, 260), r: rnd(18, 28), ph: rnd(0, 6), vy: rnd(2.5, 4.5), c: any(COLORS), life: 220, t: 0,
        step: function (p) { p.y -= p.vy; p.x += Math.sin(p.ph + p.t * .04) * .6; return p.y > -120; },
        draw: function (p) {
          cx.fillStyle = p.c; cx.beginPath(); cx.ellipse(p.x, p.y, p.r * .85, p.r, 0, 0, 7); cx.fill();
          cx.beginPath(); cx.moveTo(p.x, p.y + p.r); cx.lineTo(p.x - 4, p.y + p.r + 7); cx.lineTo(p.x + 4, p.y + p.r + 7); cx.fill();
          cx.strokeStyle = 'rgba(80,80,80,.6)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(p.x, p.y + p.r + 7);
          cx.quadraticCurveTo(p.x + Math.sin(p.t * .1) * 8, p.y + p.r + 30, p.x, p.y + p.r + 55); cx.stroke();
          cx.fillStyle = 'rgba(255,255,255,.45)'; cx.beginPath(); cx.ellipse(p.x - p.r * .35, p.y - p.r * .4, p.r * .15, p.r * .28, -.5, 0, 7); cx.fill();
        } });
    },
    hearts: function (o, n) {
      for (var i = 0; i < 24 * n; i++) parts.push({ x: o.x + rnd(-40, 40), y: o.y, vx: rnd(-2.5, 2.5), vy: rnd(-5, -2), s: rnd(12, 24), ph: rnd(0, 6), c: any(['#ff4d8d', '#ff7aa8', '#ef476f', '#c084fc']), life: rnd(70, 110), t: 0,
        step: function (p) { p.x += p.vx + Math.sin(p.ph + p.t * .1) * .6; p.y += p.vy; p.vy *= .99; return true; },
        draw: function (p) { cx.globalAlpha = fade(p); cx.fillStyle = p.c; heart(cx, p.x, p.y, p.s); cx.globalAlpha = 1; } });
    },
    emoji: function (o, n, set) {
      var list = Array.from(EMOJI_SETS[set] || EMOJI_SETS.party);
      for (var i = 0; i < 26 * n; i++) parts.push({ x: rnd(10, W - 10), y: rnd(-260, -20), vy: rnd(3, 6), a: rnd(-.4, .4), va: rnd(-.03, .03), s: rnd(22, 38), e: any(list), life: 170, t: 0,
        step: function (p) { p.y += p.vy; p.a += p.va; return p.y < H + 50; },
        draw: function (p) { cx.save(); cx.globalAlpha = fade(p); cx.translate(p.x, p.y); cx.rotate(p.a); cx.font = p.s + 'px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; cx.textAlign = 'center'; cx.fillText(p.e, 0, 0); cx.restore(); } });
    },
  };

  /* burst(kind, {from: element or {x,y}, size, emoji, force}) */
  function burst(kind, opts) {
    opts = opts || {};
    if (!kind || kind === 'none' || !MAKERS[kind] || (calm() && !opts.force)) return false;
    layer();
    var o = { x: W / 2, y: H / 3 }, f = opts.from;
    if (f && f.getBoundingClientRect) { var r = f.getBoundingClientRect(); if (r.width) o = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    else if (f && typeof f.x === 'number') o = f;
    var n = { small: .5, medium: 1, big: 1.8 }[opts.size] || 1;
    if (parts.length > 1400) parts = parts.slice(-600);
    MAKERS[kind](o, n, opts.emoji);
    loop();
    return true;
  }

  /* ---------- gentle background motion, behind the card ---------- */
  var bg, bx, bgKind = 'none', bgParts = [], bgRun = false;
  function ambient(kind) {
    kind = pick(kind, AMBIENT, 'none');
    if (calm()) kind = 'none';
    if (kind === bgKind) return;
    bgKind = kind; bgParts = [];
    if (kind === 'none') { if (bg) bg.style.display = 'none'; return; }
    if (!bg) {
      bg = document.createElement('canvas'); bg.className = 'fx-ambient'; bg.setAttribute('aria-hidden', 'true');
      bg.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0';
      document.body.insertBefore(bg, document.body.firstChild); bx = bg.getContext('2d');
    }
    bg.style.display = '';
    var w = root.innerWidth, h = root.innerHeight, count = Math.round(Math.min(70, w * h / 22000));
    for (var i = 0; i < count; i++) bgParts.push({ x: rnd(0, w), y: rnd(0, h), r: kind === 'bubbles' ? rnd(4, 14) : kind === 'snow' ? rnd(1.5, 3.5) : rnd(2.5, 5.5), ph: rnd(0, 6), v: rnd(.2, .7), c: any(kind === 'glitter' ? ['#ffd23f', '#f5c542', '#ff7aa8', '#c9b6ff', '#7dd3fc'] : kind === 'stars' ? ['#ffd23f', '#ffb703', '#ff7aa8', '#8e6cf0', '#3aa0ff'] : ['#ffffff']) });
    if (!bgRun) { bgRun = true; requestAnimationFrame(bgFrame); }
  }
  function bgFrame(ts) {
    if (bgKind === 'none') { bgRun = false; return; }
    var d = Math.min(2, root.devicePixelRatio || 1), w = root.innerWidth, h = root.innerHeight;
    if (bg.width !== w * d || bg.height !== h * d) { bg.width = w * d; bg.height = h * d; }
    bx.setTransform(d, 0, 0, d, 0, 0); bx.clearRect(0, 0, w, h);
    var t = ts / 1000;
    bgParts.forEach(function (p) {
      if (bgKind === 'snow') { p.y += p.v; p.x += Math.sin(t + p.ph) * .25; if (p.y > h + 5) { p.y = -5; p.x = rnd(0, w); } }
      if (bgKind === 'bubbles') { p.y -= p.v * .8; p.x += Math.sin(t * .8 + p.ph) * .3; if (p.y < -20) { p.y = h + 20; p.x = rnd(0, w); } }
      var tw = .35 + .65 * Math.abs(Math.sin(t * 1.3 + p.ph));
      if (bgKind === 'glitter') { bx.globalAlpha = tw * .8; bx.fillStyle = p.c; sparkle(bx, p.x, p.y, p.r * 1.8); }
      else if (bgKind === 'stars') { bx.globalAlpha = tw * .9; bx.fillStyle = p.c; star(bx, p.x, p.y, p.r * 1.4, 5); }
      else if (bgKind === 'snow') { bx.globalAlpha = .85; bx.fillStyle = '#ffffff'; bx.strokeStyle = 'rgba(90,140,220,.45)'; bx.lineWidth = 1; bx.beginPath(); bx.arc(p.x, p.y, p.r + .8, 0, 7); bx.fill(); bx.stroke(); }
      else { bx.globalAlpha = .45; bx.strokeStyle = 'rgba(58,160,255,.8)'; bx.lineWidth = 1.5; bx.beginPath(); bx.arc(p.x, p.y, p.r + 4, 0, 7); bx.stroke(); }
    });
    bx.globalAlpha = 1;
    requestAnimationFrame(bgFrame);
  }

  /* card entrance + bullets one at a time (CSS in style.css) */
  function enter(card, fx) {
    if (!card || !fx || !fx.on || calm()) return;
    if (fx.move && fx.move !== 'none') card.classList.add('fx-move', 'fx-' + fx.move);
    if (fx.reveal && card.getAttribute('data-type') === 'slide') {
      var bits = card.querySelectorAll('.slide-body li, .slide-body p, .slide-body > *:not(ul):not(ol)');
      [].forEach.call(bits, function (b, i) { b.classList.add('fx-reveal'); b.style.animationDelay = (0.25 + i * 0.45) + 's'; });
    }
  }

  root.LessonFx = { EFFECTS: EFFECTS, MOVES: MOVES, AMBIENT: AMBIENT, SIZES: SIZES, EMOJI_SETS: EMOJI_SETS, DEFAULT: DEFAULT, clean: clean, burst: burst, ambient: ambient, enter: enter, calm: calm };
})(typeof window !== 'undefined' ? window : globalThis);
