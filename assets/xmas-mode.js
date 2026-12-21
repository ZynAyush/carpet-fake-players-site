/*! xmas-mode web v1.0.0 · MIT License
 *  Christmas decorations for any website: falling snow, snow caps on your
 *  elements, a string of lights, a Santa hat on your logo and an on/off switch.
 *  Zero dependencies. Turns itself off after the season ends.
 *
 *  Usage (script tag):   <script src="xmas-mode.js" data-xmas-auto>
 *  Usage (code):         const xmas = XmasMode.init({ intensity: 'light' });
 *                        xmas.destroy();  // remove everything
 *  Mark elements:        data-xmas-cap  → snow on top of it
 *                        data-xmas-hat  → Santa hat on its top-left corner
 *  Preview any day:      add ?xmas=on to the URL (?xmas=off forces it off)
 *  Strict CSP:           also load xmas-mode.css; nothing inline is needed then
 */
(function (global, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else global.XmasMode = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var STORAGE_KEY = 'xmas-mode';
  var DEFAULTS = {
    start: '12-01',            // MM-DD, first day decorations show
    end: '01-06',              // MM-DD, last day (inclusive); wraps over New Year
    force: undefined,          // true / false to ignore the date window
    snow: true,                // falling snow canvas
    intensity: 'medium',       // 'light' | 'medium' | 'heavy'
    snowColor: 'auto',         // 'auto' picks a visible colour for light or dark pages
    lights: true,              // true = top of window, or a CSS selector to hang under
    caps: '[data-xmas-cap]',   // selector for elements that get snow on top, or false
    hat: '[data-xmas-hat]',    // selector for elements that get a Santa hat, or false
    toggle: true,              // floating on/off button
    togglePosition: 'bottom-right', // 'bottom-right' | 'bottom-left'
    toggleIn: false,           // selector: put the switch inside this element (e.g. the header)
                               // instead of floating; or { before: selector } to insert before it
    scope: false,              // selector: show decorations only while this element is on screen
    avoid: false,              // selector of sticky / fixed bars that caps and hats must not cover
    zIndex: 2147483000,
    respectReducedMotion: true, // no falling snow or twinkling when the OS asks for less motion
    styles: 'auto'             // 'auto' = use xmas-mode.css if loaded, else inject a <style>;
                               // 'external' = never inject (strict CSP); { nonce } = inject with a CSP nonce
  };

  // ---------- styles (also shipped as xmas-mode.css) ----------

  var CSS = [
    '.xm-layer{position:fixed;inset:0;pointer-events:none;overflow:hidden;contain:none}',
    '.xm-layer *{pointer-events:none}',
    '.xm-snow{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none}',
    '.xm-cap,.xm-hat{position:fixed;top:0;left:0;will-change:transform}',
    '.xm-cap svg{display:block;overflow:visible;filter:drop-shadow(0 2px 2px rgba(30,50,80,.28))}',
    '.xm-hat svg{display:block;overflow:visible;filter:drop-shadow(0 2px 2px rgba(0,0,0,.25))}',
    '.xm-lights{position:fixed;left:0;top:0;width:100%;height:46px}',
    '.xm-lights svg{display:block;overflow:visible}',
    '.xm-bulb{animation:xm-twinkle 2.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}',
    '@keyframes xm-twinkle{0%,100%{opacity:1}50%{opacity:.35}}',
    '.xm-reduced .xm-bulb{animation:none}',
    '.xm-toggle{position:fixed;bottom:calc(16px + env(safe-area-inset-bottom, 0px));width:44px;height:44px;border-radius:50%;border:1px solid rgba(0,0,0,.12);',
    'background:rgba(255,255,255,.88);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);',
    'box-shadow:0 4px 14px rgba(0,0,0,.18);font-size:22px;line-height:1;cursor:pointer;padding:0;',
    'display:flex;align-items:center;justify-content:center;transition:transform .15s ease,opacity .15s ease}',
    '.xm-toggle:hover{transform:scale(1.08)}',
    '.xm-toggle:focus-visible{outline:3px solid #2f7d4f;outline-offset:2px}',
    '.xm-toggle[aria-pressed="false"]{opacity:.55;filter:grayscale(1)}',
    '.xm-toggle.xm-right{right:16px}.xm-toggle.xm-left{left:16px}',
    '.xm-toggle.xm-inline{position:static;flex:0 0 auto;width:40px;height:40px;font-size:19px;box-shadow:none}',
    '@media print{.xm-layer,.xm-toggle{display:none!important}}'
  ].join('');

  var noop = function () {};
  var SSR_HANDLE = {
    enabled: false, enable: noop, disable: noop, toggle: noop, destroy: noop,
    refresh: noop, isInSeason: function () { return false; }, version: VERSION
  };

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { init: function () { return SSR_HANDLE; }, isInSeason: function () { return false; }, version: VERSION, css: CSS };
  }

  // ---------- helpers ----------

  function md(str) {
    var p = String(str).split('-');
    return parseInt(p[0], 10) * 100 + parseInt(p[1], 10);
  }

  function isInSeason(opts, date) {
    opts = opts || DEFAULTS;
    var d = date || new Date();
    var now = (d.getMonth() + 1) * 100 + d.getDate();
    var s = md(opts.start || DEFAULTS.start);
    var e = md(opts.end || DEFAULTS.end);
    return s <= e ? (now >= s && now <= e) : (now >= s || now <= e);
  }

  function urlOverride() {
    try {
      var v = new URLSearchParams(window.location.search).get('xmas');
      if (v === null) return undefined;
      if (['off', '0', 'false'].includes(v)) return false;
      if (['on', '1', 'true'].includes(v)) return true;
    } catch (_) { return undefined; }
  }

  function readPref() {
    try { return window.localStorage.getItem(STORAGE_KEY); } catch (_) { return null; }
  }
  function writePref(v) {
    try { window.localStorage.setItem(STORAGE_KEY, v); } catch (_) {}
  }

  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  var SVGNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs) {
    var n = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  // Deterministic random so caps keep their shape between redraws.
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return ((s >>> 0) % 10000) / 10000;
    };
  }

  function parseRgb(str) {
    var m = /rgba?\(([^)]+)\)/.exec(str || '');
    if (!m) return null;
    var p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }

  function pageIsLight() {
    var nodes = [document.body, document.documentElement];
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i]) continue;
      var c = parseRgb(getComputedStyle(nodes[i]).backgroundColor);
      if (c && c.a > 0.1) {
        return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255 > 0.6;
      }
    }
    return !(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function hasStyles() {
    // A probe element tells us whether xmas-mode rules are active (inline or from xmas-mode.css).
    var probe = el('div', 'xm-layer');
    probe.style.display = 'none';
    (document.body || document.documentElement).appendChild(probe);
    var ok = getComputedStyle(probe).position === 'fixed';
    probe.remove();
    return ok;
  }

  var warned = false;
  function ensureStyles(mode) {
    if (hasStyles()) return;
    if (mode !== 'external' && !document.getElementById('xmas-mode-style')) {
      var s = el('style', null, { id: 'xmas-mode-style' });
      if (typeof mode === 'object' && mode.nonce) s.setAttribute('nonce', mode.nonce);
      s.textContent = CSS;
      (document.head || document.documentElement).appendChild(s);
      if (hasStyles()) return;
    }
    if (!warned && window.console) {
      warned = true;
      console.warn('[xmas-mode] Styles are missing. If your Content-Security-Policy blocks inline <style>, ' +
        'serve xmas-mode.css with <link rel="stylesheet" href="/xmas-mode.css"> or pass styles: { nonce: "..." }.');
    }
  }

  // ---------- snow ----------

  var DENSITY = { light: 0.00005, medium: 0.0001, heavy: 0.0002 };
  var MAX_FLAKES = { light: 120, medium: 240, heavy: 420 };

  function Snow(layer, opts) {
    var canvas = el('canvas', 'xm-snow', { 'aria-hidden': 'true' });
    layer.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var auto = opts.snowColor === 'auto', light, color, palette = [], edge, lastCheck = 0;
    function pickColor() {
      light = auto ? pageIsLight() : false;
      if (auto) {
        // Soft colour variation keeps the snowfall visible without turning it into confetti.
        palette = light
          ? ['#719bc8', '#917fc2', '#65a895', '#bd83a2']
          : ['#b8e1ff', '#d7c8ff', '#b9efdf', '#ffd0e6'];
        color = palette[0];
      } else {
        color = opts.snowColor;
        palette = [color];
      }
      edge = light ? 'rgba(90,115,150,.45)' : null;
    }
    pickColor();
    var density = DENSITY[opts.intensity] || DENSITY.medium;
    var cap = MAX_FLAKES[opts.intensity] || MAX_FLAKES.medium;
    var flakes = [], w = 0, h = 0, dpr = 1, raf = 0, last = 0, slow = 0, budget = 1;

    function flake(anyY) {
      var z = Math.random();
      return {
        x: Math.random() * w,
        y: anyY ? Math.random() * h : -10 - Math.random() * 40,
        z: z,
        r: 0.75 + z * 0.9,
        vy: 22 + z * 58,
        amp: 6 + Math.random() * 18,
        freq: 0.4 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        tone: Math.floor(Math.random() * 4),
        a: 0.35 + z * 0.6
      };
    }

    function resize() {
      w = window.innerWidth; h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var target = Math.min(cap, Math.round(w * h * density * budget));
      while (flakes.length < target) flakes.push(flake(true));
      if (flakes.length > target) flakes.length = target;
    }

    function frame(t) {
      raf = window.requestAnimationFrame(frame);
      if (!last) { last = t; return; }
      var ms = t - last; last = t;
      // Thin out the snow if the device struggles (sustained < ~40fps).
      slow = ms > 25 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 90 && budget > 0.3) { budget *= 0.75; slow = 0; resize(); }
      // Follow the page if it switches between light and dark themes.
      if (auto && t - lastCheck > 2000) { lastCheck = t; pickColor(); }
      var dt = Math.min(ms, 50) / 1000;
      var sec = t / 1000;
      var wind = Math.sin(sec / 7) * 14 + Math.sin(sec / 2.3) * 4;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.vy * dt;
        f.x += (wind * (0.4 + f.z) + Math.cos(sec * f.freq + f.phase) * f.amp * 0.6) * dt;
        if (f.y > h + 8) { flakes[i] = flake(false); continue; }
        if (f.x > w + 8) f.x = -8; else if (f.x < -8) f.x = w + 8;
        // Small, soft snow dots (no decorative crystal/snowflake shapes).
        ctx.beginPath();
        ctx.globalAlpha = f.a;
        ctx.fillStyle = palette[f.tone % palette.length] || color;
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        if (edge) {
          ctx.globalAlpha = f.a * 0.35;
          ctx.lineWidth = 0.45;
          ctx.strokeStyle = edge;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    function start() { if (!raf) { last = 0; raf = window.requestAnimationFrame(frame); } }
    function stop() { if (raf) { window.cancelAnimationFrame(raf); raf = 0; } }
    function onVis() { document.hidden ? stop() : start(); }

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    onVis();

    return {
      destroy: function () {
        stop();
        window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', onVis);
        canvas.remove();
      }
    };
  }

  // ---------- lights ----------

  var BULB_COLORS = ['#ff3b3b', '#ffc934', '#2fd16a', '#3aa0ff', '#ff6fd0', '#ff8a2a'];

  function buildLights(width) {
    var s = svg('svg', { width: width, height: 46, viewBox: '0 0 ' + width + ' 46' });
    var defs = svg('defs');
    BULB_COLORS.forEach(function (c, i) {
      var g = svg('radialGradient', { id: 'xm-g' + i, cx: '40%', cy: '35%', r: '70%' });
      g.appendChild(svg('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '.9' }));
      g.appendChild(svg('stop', { offset: '35%', 'stop-color': c }));
      g.appendChild(svg('stop', { offset: '100%', 'stop-color': c, 'stop-opacity': '.85' }));
      defs.appendChild(g);
      var glow = svg('filter', { id: 'xm-glow' + i, x: '-150%', y: '-150%', width: '400%', height: '400%' });
      glow.appendChild(svg('feDropShadow', { dx: '0', dy: '0', stdDeviation: '3', 'flood-color': c, 'flood-opacity': '.9' }));
      defs.appendChild(glow);
    });
    s.appendChild(defs);

    var span = width < 600 ? 90 : 130;
    var spans = Math.max(2, Math.round(width / span));
    span = width / spans;
    var sag = Math.min(20, span * 0.16);
    var d = 'M0 2';
    for (var i = 0; i < spans; i++) {
      var x0 = i * span, x1 = x0 + span;
      d += ' Q' + (x0 + span / 2) + ' ' + (2 + sag * 2) + ' ' + x1 + ' 2';
    }
    s.appendChild(svg('path', { d: d, fill: 'none', stroke: '#1f3b2a', 'stroke-width': '2', 'stroke-linecap': 'round' }));

    var perSpan = span < 110 ? 2 : 3, n = 0;
    for (var j = 0; j < spans; j++) {
      for (var k = 1; k <= perSpan; k++) {
        var t = k / (perSpan + 1);
        var bx = j * span + span * t;
        var by = 2 + 2 * (1 - t) * t * sag * 2; // point on the quadratic curve
        var ci = n % BULB_COLORS.length;
        var g2 = svg('g', { transform: 'translate(' + bx.toFixed(1) + ' ' + by.toFixed(1) + ')' });
        g2.appendChild(svg('rect', { x: '-2.6', y: '0', width: '5.2', height: '5', rx: '1', fill: '#3b4a3f' }));
        var bulb = svg('ellipse', {
          class: 'xm-bulb', cx: '0', cy: '11', rx: '4.6', ry: '7',
          fill: 'url(#xm-g' + ci + ')', filter: 'url(#xm-glow' + ci + ')'
        });
        bulb.style.animationDelay = (-((n * 0.37) % 2.4)).toFixed(2) + 's';
        g2.appendChild(bulb);
        s.appendChild(g2);
        n++;
      }
    }
    return s;
  }

  // ---------- caps & hats (tracked overlays) ----------

  function buildCap(width, seed) {
    var r = rng(seed);
    var over = Math.min(5, Math.max(2, width * 0.008)), W = width + over * 2;
    // Thin pastel frost instead of a thick white snow bank.
    var H = Math.max(4, Math.min(6, width * 0.012));
    var bumps = Math.max(3, Math.round(W / 55));
    var step = W / bumps;
    var base = H + 1.2;
    var d = 'M0 ' + base + ' C' + (step * 0.14) + ' ' + (H * 0.52) + ' ' +
      (step * 0.28) + ' ' + (H * 0.30) + ' ' + (step * 0.5) + ' ' + (H * 0.34);
    for (var i = 1; i < bumps; i++) {
      var x = i * step;
      var y = H * (0.12 + r() * 0.16);
      d += ' S' + (x - step * 0.18) + ' ' + (H * (0.28 + r() * 0.12)) + ' ' + x + ' ' + y;
    }
    d += ' C' + (W - step * 0.28) + ' ' + (H * 0.30) + ' ' +
      (W - step * 0.14) + ' ' + (H * 0.52) + ' ' + W + ' ' + base + ' Z';
    var s = svg('svg', { width: W, height: base + 2, viewBox: '0 0 ' + W + ' ' + (base + 2) });
    var id = 'xm-cg' + seed;
    var g = svg('linearGradient', { id: id, x1: '0', y1: '0', x2: '0', y2: '1' });
    var tones = [
      ['#d7eaff', '#a9d4ff', '#78b4ee'],
      ['#e5ddff', '#c5b5ff', '#9b8de5'],
      ['#d5f5ed', '#a7e8d7', '#70c5ad'],
      ['#ffe1ef', '#ffc0dc', '#e99abb'],
      ['#d8e8ff', '#b7cfff', '#8caeea']
    ];
    var tone = tones[Math.abs(seed) % tones.length];
    g.appendChild(svg('stop', { offset: '0%', 'stop-color': tone[0], 'stop-opacity': '.96' }));
    g.appendChild(svg('stop', { offset: '65%', 'stop-color': tone[1], 'stop-opacity': '.90' }));
    g.appendChild(svg('stop', { offset: '100%', 'stop-color': tone[2], 'stop-opacity': '.78' }));
    var defs = svg('defs'); defs.appendChild(g); s.appendChild(defs);
    s.appendChild(svg('path', { d: d, fill: 'url(#' + id + ')', stroke: tone[2], 'stroke-opacity': '.58', 'stroke-width': '.7', 'stroke-linejoin': 'round' }));
    return { node: s, height: H, over: -over };
  }

  function buildHat() {
    var s = svg('svg', { viewBox: '0 0 100 92', width: '100%', height: '100%' });
    s.appendChild(svg('path', {
      d: 'M12 70 C16 40 34 12 62 8 C78 6 92 14 96 30 C98 38 96 46 92 50 C88 40 80 34 72 38 C64 42 62 56 66 70 Z',
      fill: '#d7262f'
    }));
    s.appendChild(svg('path', {
      d: 'M30 66 C34 44 46 24 64 16 C54 28 46 46 46 66 Z', fill: '#ff5a5f', opacity: '.55'
    }));
    s.appendChild(svg('rect', { x: '4', y: '64', width: '72', height: '20', rx: '10', fill: '#ffffff' }));
    s.appendChild(svg('rect', { x: '4', y: '76', width: '72', height: '8', rx: '4', fill: '#dfe7f1' }));
    s.appendChild(svg('circle', { cx: '91', cy: '52', r: '9', fill: '#ffffff' }));
    s.appendChild(svg('circle', { cx: '93', cy: '55', r: '5', fill: '#dfe7f1' }));
    return s;
  }

  function Tracker(layer, opts) {
    var nextSeed = 1, items = [], raf = 0, ro = null, mo = null;

    function collect() {
      var want = [];
      if (opts.caps) document.querySelectorAll(opts.caps).forEach(function (n) { want.push({ el: n, kind: 'cap' }); });
      if (opts.hat) document.querySelectorAll(opts.hat).forEach(function (n) { want.push({ el: n, kind: 'hat' }); });
      if (typeof opts.lights === 'string') document.querySelectorAll(opts.lights).forEach(function (n) { want.push({ el: n, kind: 'lights' }); });
      // Drop items whose element left the page.
      items = items.filter(function (it) {
        var keep = want.some(function (w) { return w.el === it.el && w.kind === it.kind; });
        if (!keep) {
          it.node.remove();
          if (it.changedPosition && it.host && it.host.style.position === 'relative') {
            it.host.style.position = it.previousPosition;
          }
          if (ro && !want.some(function (w) { return w.el === it.el; })) ro.unobserve(it.el);
        }
        return keep;
      });
      want.forEach(function (w) {
        if (items.some(function (it) { return it.el === w.el && it.kind === w.kind; })) return;
        var node = el('div', w.kind === 'hat' ? 'xm-hat' : (w.kind === 'lights' ? 'xm-lights' : 'xm-cap'), { 'aria-hidden': 'true' });
        if (w.kind === 'hat') node.appendChild(buildHat());

        // Keep snow caps in the fixed decoration layer, not inside cards.
        // This prevents :hover opacity, overflow and transforms from hiding them.
        var host = w.kind === 'hat' ? w.el.parentElement : layer;
        var previousPosition = host && host !== layer ? host.style.position : '';
        var changedPosition = false;
        if (w.kind === 'cap' || host === layer) {
          node.style.position = 'fixed';
          node.style.left = '0';
          node.style.top = '0';
          node.style.zIndex = String(opts.zIndex);
          node.style.pointerEvents = 'none';
          layer.appendChild(node);
        } else if (host) {
          if (getComputedStyle(host).position === 'static') {
            host.style.position = 'relative';
            changedPosition = true;
          }
          node.style.position = 'absolute';
          node.style.zIndex = '20';
          node.style.pointerEvents = 'none';
          host.appendChild(node);
        }

        var it = {
          el: w.el, host: host, kind: w.kind, node: node, width: -1,
          seed: nextSeed++ * 7919, changedPosition: changedPosition,
          previousPosition: previousPosition
        };
        items.push(it);
        if (ro) ro.observe(w.el);
      });
    }

    function avoidBars() {
      // Bars pinned near the top of the window (sticky or fixed headers).
      var bars = [];
      if (opts.avoid) document.querySelectorAll(opts.avoid).forEach(function (n) {
        var b = n.getBoundingClientRect();
        if (b.height > 0 && b.top < window.innerHeight / 2) bars.push({ el: n, bottom: b.bottom });
      });
      return bars;
    }

    // Opacity of an element including its ancestors, so decorations fade in and out with it.
    function seenOpacity(n) {
      var o = 1;
      for (; n && n !== document.body && o > 0.01; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity) || 0;
      return o;
    }

    function place() {
      raf = 0;
      var vh = window.innerHeight, bars = avoidBars();
      for (var i = 0; i < items.length; i++) {
        var it = items[i], r = it.el.getBoundingClientRect();
        var hostRect = it.host && it.host !== layer ? it.host.getBoundingClientRect() : null;
        var visible = getComputedStyle(it.el).visibility === 'visible' && r.width > 0 && r.height > 0 && r.bottom > -60 && r.top < vh + 60;
        // Hide caps and hats that would draw over a sticky header (but not ones that sit in it).
        if (visible && it.kind !== 'lights') {
          for (var b = 0; b < bars.length; b++) {
            if (!bars[b].el.contains(it.el) && r.top - 18 < bars[b].bottom) { visible = false; break; }
          }
        }
        var fade = visible ? (it.kind === 'cap' ? 1 : seenOpacity(it.el)) : 0;
        if (fade < 0.02) visible = false;
        it.node.style.display = visible ? '' : 'none';
        if (!visible) continue;
        it.node.style.opacity = fade > 0.98 ? '' : fade.toFixed(2);
        if (it.kind === 'cap') {
          var w = Math.round(r.width);
          if (w !== it.width) {
            it.width = w;
            it.node.textContent = '';
            var cap = buildCap(w, it.seed);
            it.node.appendChild(cap.node);
            it.offY = cap.height; it.offX = cap.over;
          }
          it.node.style.left = '0px';
          it.node.style.top = '0px';
          it.node.style.transform = 'translate3d(' + (r.left + it.offX) + 'px,' + (r.top - it.offY) + 'px,0)';
        } else if (it.kind === 'hat') {
          var size = Math.max(20, Math.min(72, r.height * 0.95));
          it.node.style.width = size + 'px';
          it.node.style.height = (size * 0.92) + 'px';
          it.node.style.left = (r.left - hostRect.left - size * 0.3) + 'px';
          it.node.style.top = (r.top - hostRect.top - size * 0.58) + 'px';
          it.node.style.transform = 'rotate(-16deg)';
        } else if (it.kind === 'lights') {
          var lw = Math.round(r.width);
          if (lw !== it.width) { it.width = lw; it.node.textContent = ''; it.node.appendChild(buildLights(lw)); }
          it.node.style.width = lw + 'px';
          it.node.style.transform = 'translate(' + (r.left) + 'px,' + (r.bottom - 3) + 'px)';
        }
      }
    }

    function schedule() { if (!raf) raf = window.requestAnimationFrame(place); }

    // Follow elements that move without scrolling (entrance animations, transitions):
    // re-place every frame for a short while after an animation starts or ends.
    var followUntil = 0, followRaf = 0;
    function followFrame() {
      followRaf = 0;
      place();
      if (Date.now() < followUntil) followRaf = window.requestAnimationFrame(followFrame);
    }
    function follow(ms) {
      followUntil = Math.max(followUntil, Date.now() + ms);
      if (!followRaf) followRaf = window.requestAnimationFrame(followFrame);
    }
    function onMotion(e) {
      if (!layer.contains(e.target)) follow(e.type === 'animationend' || e.type === 'transitionend' ? 120 : 1500);
    }
    var MOTION_EVENTS = ['animationstart', 'animationend', 'transitionrun', 'transitionend'];
    var collectTimer = 0;
    function recollect() {
      if (collectTimer) return;
      collectTimer = window.setTimeout(function () { collectTimer = 0; collect(); schedule(); }, 150);
    }

    if ('ResizeObserver' in window) ro = new ResizeObserver(schedule);
    collect();
    place();
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    MOTION_EVENTS.forEach(function (t) { document.addEventListener(t, onMotion, true); });
    follow(1500); // the page's own entrance animations may already be running
    window.addEventListener('resize', schedule);
    if ('MutationObserver' in window) {
      mo = new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          if (!layer.contains(list[i].target)) { recollect(); return; }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-xmas-cap', 'data-xmas-hat', 'class', 'hidden', 'id'] });
    }

    return {
      refresh: function () { collect(); schedule(); },
      destroy: function () {
        if (raf) window.cancelAnimationFrame(raf);
        if (followRaf) window.cancelAnimationFrame(followRaf);
        MOTION_EVENTS.forEach(function (t) { document.removeEventListener(t, onMotion, true); });
        if (collectTimer) window.clearTimeout(collectTimer);
        window.removeEventListener('scroll', schedule, { capture: true });
        window.removeEventListener('resize', schedule);
        if (ro) ro.disconnect();
        if (mo) mo.disconnect();
        items.forEach(function (it) {
          it.node.remove();
          if (it.changedPosition && it.host && it.host.style.position === 'relative') {
            it.host.style.position = it.previousPosition;
          }
        });
        items = [];
      }
    };
  }

  function TopLights(layer) {
    var node = el('div', 'xm-lights', { 'aria-hidden': 'true' });
    layer.appendChild(node);
    var width = -1;
    function draw() {
      var w = document.documentElement.clientWidth || window.innerWidth;
      if (w === width) return;
      width = w; node.textContent = ''; node.appendChild(buildLights(w));
    }
    draw();
    window.addEventListener('resize', draw);
    return { destroy: function () { window.removeEventListener('resize', draw); node.remove(); } };
  }

  // ---------- main ----------

  var active = null;

  function init(userOpts) {
    if (active) active.destroy();
    var opts = {};
    for (var k in DEFAULTS) opts[k] = DEFAULTS[k];
    for (var j in (userOpts || {})) if (userOpts[j] !== undefined) opts[j] = userOpts[j];

    var override = urlOverride();
    var fixed = override !== undefined ? override : opts.force;
    var motion = opts.respectReducedMotion && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var reduced = motion && motion.matches;
    var timer, available = false, disposed = false, inScope = true, scopeObserver = null;
    var layer = null, parts = [], toggleBtn = null;
    var handle;

    function mount() {
      if (layer || !inScope) return;
      layer = el('div', 'xm-layer' + (reduced ? ' xm-reduced' : ''), { 'aria-hidden': 'true', 'data-xmas-mode': VERSION });
      layer.style.zIndex = String(opts.zIndex);
      document.body.appendChild(layer);
      if (opts.snow && !reduced) parts.push(Snow(layer, opts));
      if (opts.lights === true) parts.push(TopLights(layer));
      if (opts.caps || opts.hat || typeof opts.lights === 'string') parts.push(Tracker(layer, opts));
    }

    function unmount() {
      parts.forEach(function (p) { p.destroy(); });
      parts = [];
      if (layer) { layer.remove(); layer = null; }
    }

    function sync() {
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-pressed', String(handle.enabled));
        toggleBtn.title = handle.enabled ? 'Turn off Christmas decorations' : 'Turn on Christmas decorations';
        toggleBtn.setAttribute('aria-label', 'Christmas decorations');
      }
    }

    handle = {
      version: VERSION,
      enabled: false,
      isInSeason: function () { return isInSeason(opts); },
      enable: function () { if (!available) return; if (opts.persist !== false) writePref('on'); handle.enabled = true; mount(); sync(); },
      disable: function () { if (!available) return; if (opts.persist !== false) writePref('off'); handle.enabled = false; unmount(); sync(); },
      toggle: function () { handle.enabled ? handle.disable() : handle.enable(); },
      refresh: function () { parts.forEach(function (p) { if (p.refresh) p.refresh(); }); },
      destroy: function () {
        if (disposed) return;
        disposed = true;
        document.removeEventListener('DOMContentLoaded', start);
        document.removeEventListener('visibilitychange', checkDate);
        window.removeEventListener('pageshow', checkDate);
        window.clearTimeout(timer);
        if (motion) motion.removeEventListener('change', updateMotion);
        hide();
        if (active === handle) active = null;
      }
    };

    function updateMotion() {
      reduced = motion.matches;
      if (layer) { unmount(); mount(); }
    }

    function watchScope() {
      var target = opts.scope && document.querySelector(opts.scope);
      if (!target || !('IntersectionObserver' in window)) return;
      // Count the area under a sticky header as off screen.
      var top = 0;
      if (opts.avoid) document.querySelectorAll(opts.avoid).forEach(function (n) {
        var b = n.getBoundingClientRect();
        if (b.top < window.innerHeight / 2) top = Math.max(top, Math.round(b.bottom));
      });
      var tr = target.getBoundingClientRect();
      inScope = tr.bottom > top && tr.top < window.innerHeight;
      scopeObserver = new IntersectionObserver(function (entries) {
        inScope = entries[entries.length - 1].isIntersecting;
        if (inScope && handle.enabled) mount(); else unmount();
      }, { rootMargin: (-top) + 'px 0px 0px 0px' });
      scopeObserver.observe(target);
    }

    function hide() {
      if (scopeObserver) { scopeObserver.disconnect(); scopeObserver = null; inScope = true; }
      available = handle.enabled = false;
      unmount();
      if (toggleBtn) { toggleBtn.remove(); toggleBtn = null; }
    }

    function start() {
      if (motion) motion.addEventListener('change', updateMotion);
      if (fixed === undefined) {
        document.addEventListener('visibilitychange', checkDate);
        window.addEventListener('pageshow', checkDate);
      }
      checkDate();
    }

    function checkDate() {
      if (disposed) return;
      if (fixed === undefined) {
        window.clearTimeout(timer);
        var now = new Date();
        var midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        timer = window.setTimeout(checkDate, midnight - now + 50);
      }
      var show = fixed === undefined ? isInSeason(opts) : !!fixed;
      if (show === available) return;
      if (!show) { hide(); return; }
      available = true;
      ensureStyles(opts.styles);
      watchScope();
      if (opts.toggle) {
        var spot = opts.toggleIn && typeof opts.toggleIn === 'object' ? opts.toggleIn.before : opts.toggleIn;
        var host = spot ? document.querySelector(spot) : null;
        var floating = !host;
        toggleBtn = el('button', 'xm-toggle ' + (floating ? (opts.togglePosition === 'bottom-left' ? 'xm-left' : 'xm-right') : 'xm-inline'), { type: 'button' });
        toggleBtn.textContent = '🎄';
        toggleBtn.addEventListener('click', handle.toggle);
        if (floating) { toggleBtn.style.zIndex = String(opts.zIndex + 1); document.body.appendChild(toggleBtn); }
        else if (typeof opts.toggleIn === 'object') host.before(toggleBtn);
        else host.appendChild(toggleBtn);
      }
      if (opts.persist === false || readPref() !== 'off') { handle.enabled = true; mount(); }
      sync();
    }

    active = handle;
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });

    return handle;
  }

  // <script src="xmas-mode.js" data-xmas-auto data-intensity="light">
  var me = document.currentScript;
  if (me && me.hasAttribute('data-xmas-auto')) {
    var ds = me.dataset, o = {};
    if (ds.intensity) o.intensity = ds.intensity;
    if (ds.start) o.start = ds.start;
    if (ds.end) o.end = ds.end;
    if (ds.toggle) o.toggle = ds.toggle !== 'false';
    if (ds.lights) o.lights = ds.lights === 'false' ? false : (ds.lights === 'true' ? true : ds.lights);
    if (ds.snow) o.snow = ds.snow !== 'false';
    if (ds.styles) o.styles = ds.styles;
    if (ds.toggleIn) o.toggleIn = ds.toggleIn;
    if (ds.toggleBefore) o.toggleIn = { before: ds.toggleBefore };
    if (ds.scope) o.scope = ds.scope;
    if (ds.avoid) o.avoid = ds.avoid;
    if (ds.nonce || me.nonce) o.styles = o.styles === 'external' ? 'external' : { nonce: ds.nonce || me.nonce };
    init(o);
  }

  return { init: init, isInSeason: function (o, d) { return isInSeason(o || DEFAULTS, d); }, version: VERSION, defaults: DEFAULTS, css: CSS };
});
