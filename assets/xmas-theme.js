(function (global) {
  "use strict";

  var STORAGE_KEY = "xmasThemeState";

  var defaultState = {
    snowDots: true,
    snowFlakes: true,
    snowDensity: "medium", // "low" | "medium" | "high"
    buttonSnow: true,
    garland: true,
    ornaments: true,
    icicles: true,
    snowPile: true,
    ornamentLength: "medium" // "short" | "medium" | "long" | "tall"
  };

  var DENSITY_MULTIPLIER = { low: 0.45, medium: 1, high: 1.9 };
  var ORN_LENGTH_MULT = { short: 0.55, medium: 1, long: 1.6, tall: 2.3 };
  var TOP_MAX_PX = 22;
  // snow on light pages is tinted so it stays visible
  var LIGHT_SNOW = ["#8cbcf0", "#a3c2f5", "#b3a9f0", "#8fd3e8"];

  var state = loadState();
  var canvas, ctx, flakes = [], rafId = null;
  var garlandEl = null;
  var buttonSnowTimer = null;
  var particles = [];
  var particleRafId = null;
  var lastParticleTime = 0;

  function loadState() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return Object.assign({}, defaultState, saved);
    } catch (e) {
      return Object.assign({}, defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  // ---------- Snowfall ----------

  function snowfallActive() {
    return state.snowDots || state.snowFlakes;
  }

  function pickFlakeIsGlyph() {
    if (state.snowDots && state.snowFlakes) return Math.random() < 0.5;
    return !!state.snowFlakes;
  }

  var softSprite = null;
  var lastTick = 0;
  var lightPage = false;
  var lightCheck = -1e9;

  function pageIsLight() {
    var nodes = [document.body, document.documentElement];
    for (var i = 0; i < nodes.length; i++) {
      var m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(nodes[i]).backgroundColor || "");
      if (!m) continue;
      var c = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat);
      if ((c.length > 3 ? c[3] : 1) > 0.1) {
        return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 > 0.6;
      }
    }
    return !(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }

  // white snow is invisible on a light page, so switch to a pale blue-grey
  function refreshLight(now) {
    if (now - lightCheck < 2000) return;
    lightCheck = now;
    var was = lightPage;
    lightPage = pageIsLight();
    document.documentElement.classList.toggle("xmas-on-light", lightPage);
    if (was !== lightPage) {
      capItems.forEach(function (it) { buildParts(it); updateCap(it); });
      if (pile) drawPile();
    }
  }

  function getSoftSprite() {
    if (softSprite) return softSprite;
    var sc = document.createElement("canvas");
    sc.width = sc.height = 32;
    var g = sc.getContext("2d");
    var grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.4, "rgba(255,255,255,0.7)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    softSprite = sc;
    return sc;
  }

  // z = depth: far flakes are small, slow, faint; near flakes are big, faster, brighter
  function makeFlake(w, h) {
    var z = Math.pow(Math.random(), 1.6);
    return {
      x: Math.random() * w,
      y: Math.random() * -h,
      z: z,
      r: 1.2 + z * 4.5,
      fs: 8 + z * 16,
      fall: 28 + z * 70,
      phase: Math.random() * 6.28,
      swayFreq: 0.6 + Math.random() * 1.2,
      swayAmp: 8 + Math.random() * 16,
      angle: Math.random() * 6.28,
      spin: (Math.random() - 0.5) * 1.6,
      glyph: pickFlakeIsGlyph() ? (Math.random() < 0.5 ? "\u2746" : "\u2745") : null,
      opacity: 0.3 + z * 0.65,
      tint: LIGHT_SNOW[Math.floor(Math.random() * LIGHT_SNOW.length)]
    };
  }

  function startSnowfall() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.className = "xmas-snow-canvas";
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    var mult = DENSITY_MULTIPLIER[state.snowDensity] || 1;
    var count = Math.round(((canvas.width * canvas.height) / 14000) * mult);
    flakes = [];
    for (var i = 0; i < count; i++) {
      flakes.push(makeFlake(canvas.width, canvas.height));
    }
    lastTick = 0;
    tick();
  }

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function tick(now) {
    if (!canvas) return;
    now = now || performance.now();
    var dt = Math.min((now - (lastTick || now)) / 1000, 0.05);
    lastTick = now;
    // slow wind gusts that push every flake the same way, light flakes more
    var gust = getWind(now);
    var sprite = getSoftSprite();
    refreshLight(now);
    var surf = getSurfaces(now);
    var w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.phase += f.swayFreq * dt;
      var py = f.y;
      f.y += f.fall * dt;
      f.x += (gust * (1.3 - f.z * 0.6) + Math.cos(f.phase) * f.swayAmp) * dt;
      f.angle += f.spin * dt;
      // near flakes that land on a button's snow stick to it and build the drift
      if (f.z > 0.25) {
        for (var si = 0; si < surf.length; si++) {
          var sf = surf[si];
          if (!sf.item || f.x <= sf.l || f.x >= sf.r) continue;
          var tp = sf.top - sf.item.hAt(f.x - sf.l);
          if (py < tp && f.y >= tp) {
            addAt(sf.item, f.x - sf.l, 30 + f.z * 40);
            Object.assign(f, makeFlake(w, 10));
            f.y = -10;
            break;
          }
        }
      }
      // near flakes that reach the pile at the bottom of the page add to it
      if (pile && f.z > 0.25) {
        var ty = h - pileH(f.x);
        if (py < ty && f.y >= ty) {
          addPile(f.x, 100 + f.z * 120);
          Object.assign(f, makeFlake(w, 10));
          f.y = -10;
        }
      }
      if (f.y > h + 10) {
        Object.assign(f, makeFlake(w, 10));
        f.y = -10;
      }
      if (f.x > w + 20) f.x = -20;
      else if (f.x < -20) f.x = w + 20;
      ctx.globalAlpha = f.opacity;
      if (f.glyph) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.angle);
        ctx.font = f.fs + "px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = lightPage ? f.tint : "#ffffff";
        ctx.fillText(f.glyph, 0, 0);
        if (lightPage) {
          ctx.strokeStyle = "rgba(60,95,150,.5)";
          ctx.lineWidth = 0.8;
          ctx.strokeText(f.glyph, 0, 0);
        }
        ctx.restore();
      } else if (lightPage) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.2832);
        ctx.fillStyle = f.tint;
        ctx.fill();
        if (f.r > 1.8) {
          ctx.strokeStyle = "rgba(60,95,150,.4)";
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      } else {
        var size = f.r * 2.6;
        ctx.drawImage(sprite, f.x - size / 2, f.y - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(tick);
  }

  function stopSnowfall() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (canvas) {
      canvas.remove();
      canvas = null;
    }
    window.removeEventListener("resize", resizeCanvas);
  }

  function applySnowfall() {
    if (snowfallActive()) {
      if (canvas) stopSnowfall(); // restart so density/type changes take effect
      startSnowfall();
    } else {
      stopSnowfall();
    }
  }

  // ---------- Falling snow particles (physics + collisions) ----------

  var KINDS = {
    chunk: { vt: 460, g: 1100 },  // heavy lumps: fall fast, barely feel the wind
    powder: { vt: 85, g: 650 },   // loose snow: drags hard, drifts on the wind
    flake: { vt: 60, g: 500 }
  };
  var surfaceCache = [];
  var surfaceAt = -1;
  var solidEls = [];
  var solidCheck = -1e9;

  // one wind shared by falling snow and shed snow
  function getWind(now) {
    return Math.sin(now * 0.0004) * 22 + Math.sin(now * 0.0013 + 1.7) * 10;
  }

  // things snow can land on: capped buttons, plus anything marked .xmas-solid
  function getSurfaces(now) {
    if (now === surfaceAt) return surfaceCache;
    surfaceAt = now;
    var out = [], i, r;
    for (i = 0; i < capItems.length; i++) {
      var it = capItems[i];
      if (it.node.style.display === "none") continue;
      r = it.btn.getBoundingClientRect();
      if (r.width > 0) out.push({ btn: it.btn, item: it, l: r.left, r: r.right, top: r.top });
    }
    if (now - solidCheck > 600) {
      solidCheck = now;
      solidEls = Array.prototype.slice.call(document.querySelectorAll(".xmas-solid"));
    }
    for (i = 0; i < solidEls.length; i++) {
      r = solidEls[i].getBoundingClientRect();
      if (r.width > 0) out.push({ btn: solidEls[i], item: null, l: r.left, r: r.right, top: r.top });
    }
    if (pile) out.push({ btn: PILE_SENTINEL, item: null, pile: true, l: 0, r: window.innerWidth, top: window.innerHeight });
    surfaceCache = out;
    return out;
  }

  // snow lands on the crest of the drift, not on the button's bare edge
  function surfTop(sf, x) {
    if (sf.pile) return sf.top - pileH(x);
    return sf.item ? sf.top - sf.item.hAt(x - sf.l) : sf.top;
  }

  function makeParticle(kind, x, y, size, vx, vy, vol) {
    var K = KINDS[kind];
    return {
      kind: kind,
      el: null,
      x: x,
      y: y,
      vx: vx,
      vy: vy,
      size: size,
      vol: vol,
      glyph: null,
      g: K.g,
      k: (K.g / (K.vt * K.vt)) * (0.85 + Math.random() * 0.3), // quadratic drag, sets terminal speed
      rotation: Math.random() * 360,
      vrot: (Math.random() - 0.5) * (kind === "chunk" ? 260 : 480),
      phase: Math.random() * 6.28,
      swayFreq: 1.5 + Math.random() * 2,
      flutter: kind === "chunk" ? 0 : 30 + Math.random() * 50,
      born: performance.now(),
      life: kind === "chunk" ? 3500 : 1300 + Math.random() * 700,
      bounces: 0,
      settled: false,
      settledAt: 0,
      burstAt: 0,
      src: null,
      ignoreUntil: 0
    };
  }

  function addParticle(p) {
    refreshLight(performance.now());
    var el = document.createElement("div");
    el.className = "xmas-snow-particle" + (p.kind === "chunk" ? " xmas-snow-clump" : "");
    if (lightPage) el.style.setProperty("--xs", LIGHT_SNOW[Math.floor(Math.random() * LIGHT_SNOW.length)]);
    if (p.glyph) {
      el.textContent = p.glyph;
      el.style.fontSize = p.size * 2.8 + "px";
      el.style.background = "none";
    } else {
      el.style.width = p.size + "px";
      el.style.height = p.size + "px";
      if (p.kind === "chunk") {
        var r = function () { return 38 + Math.random() * 24; };
        el.style.borderRadius =
          r() + "% " + r() + "% " + r() + "% " + r() + "% / " + r() + "% " + r() + "% " + r() + "% " + r() + "%";
      }
    }
    document.body.appendChild(el);
    p.el = el;
    particles.push(p);
    startParticleTicker();
  }

  function powderAt(x, y, vx, vy, life, vol) {
    var glyph = pickFlakeIsGlyph() ? (Math.random() < 0.5 ? "\u2746" : "\u2745") : null;
    var p = makeParticle(
      glyph ? "flake" : "powder",
      x,
      y,
      glyph ? 3.5 + Math.random() * 2.5 : 2.5 + Math.random() * 3.5,
      vx,
      vy,
      vol || 14
    );
    p.glyph = glyph;
    if (life) p.life = life;
    addParticle(p);
    return p;
  }

  // a lump hits something: it explodes into a fan of powder that carries its snow
  function splat(p, topY, speed, vol) {
    var n = 9 + Math.floor(Math.random() * 5);
    var power = Math.max(0.5, Math.min(1.3, speed / 500));
    for (var i = 0; i < n; i++) {
      var ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      var sp = (50 + Math.random() * 150) * power;
      powderAt(
        p.x + (Math.random() - 0.5) * p.size,
        topY - 1,
        Math.cos(ang) * sp + p.vx * 0.2,
        Math.sin(ang) * sp,
        700 + Math.random() * 500,
        vol / n
      );
    }
  }

  // a lump that falls far enough without hitting anything crumbles in the air
  function airBurst(p) {
    for (var i = 0; i < 8; i++) {
      var ang = Math.random() * 6.28;
      var sp = 30 + Math.random() * 90;
      powderAt(p.x, p.y, Math.cos(ang) * sp + p.vx * 0.5, Math.sin(ang) * sp + p.vy * 0.3, 700 + Math.random() * 500, p.vol / 8);
    }
  }

  // returns true if the particle is used up by the impact
  function impact(p, sf, tp, now) {
    if (p.kind === "chunk") {
      var speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (sf.item) addAt(sf.item, p.x - sf.l, p.vol * 0.4); // part of it sticks
      else if (sf.pile) addPile(p.x, p.vol * 0.4);
      splat(p, tp, speed, sf.item || sf.pile ? p.vol * 0.6 : p.vol);
      return true;
    }
    // loose snow: dull bounce (snow barely rebounds), then it settles into the drift
    p.y = tp - p.size * 0.4;
    if (p.bounces < 2 && p.vy > 55) {
      p.vy = -p.vy * 0.16;
      p.vx *= 0.55;
      p.bounces++;
      return false;
    }
    p.settled = true;
    p.settledAt = now;
    p.vx = p.vy = 0;
    if (sf.item) addAt(sf.item, p.x - sf.l, p.vol);
    else if (sf.pile) addPile(p.x, p.vol);
    return false;
  }

  function tickParticles(now) {
    var dt = Math.min((now - lastParticleTime) / 1000, 0.05);
    lastParticleTime = now;
    var surf = getSurfaces(now);
    var wind = getWind(now);
    var steps = dt > 0.02 ? 2 : 1;
    var h = dt / steps;
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      var age = now - p.born;
      var gone = false;

      if (p.kind === "chunk" && now >= p.burstAt) {
        airBurst(p);
        gone = true;
      } else if (p.settled) {
        var fade = 1 - (now - p.settledAt) / 420;
        if (fade <= 0) gone = true;
        else p.el.style.opacity = fade;
      } else {
        for (var st = 0; st < steps && !gone; st++) {
          var wv = p.kind === "chunk" ? wind * 0.25 : wind;
          var rvx = p.vx - wv;
          var sp = Math.sqrt(rvx * rvx + p.vy * p.vy);
          p.vx += (-p.k * sp * rvx + Math.cos(p.phase) * p.flutter) * h;
          p.vy += (p.g - p.k * sp * p.vy) * h;
          p.phase += p.swayFreq * h;
          var py = p.y;
          p.x += p.vx * h;
          p.y += p.vy * h;
          p.rotation += p.vrot * h;
          if (p.vy > 0) {
            var rad = p.size * 0.4;
            for (var s = 0; s < surf.length; s++) {
              var sf = surf[s];
              if (sf.btn === p.src && now < p.ignoreUntil) continue;
              if (p.x <= sf.l - rad || p.x >= sf.r + rad) continue;
              var tp = surfTop(sf, p.x);
              if (py + rad <= tp && p.y + rad >= tp) {
                if (impact(p, sf, tp, now)) gone = true;
                break;
              }
            }
          }
        }
        if (!gone && (age > p.life || p.y > window.innerHeight + 60 || p.x < -100 || p.x > window.innerWidth + 100)) {
          gone = true;
        }
        if (!gone && !p.settled) {
          var fadeStart = p.life - 350;
          p.el.style.opacity = age > fadeStart ? Math.max(0, 1 - (age - fadeStart) / 350) : 1;
        }
      }

      if (gone) {
        p.el.remove();
        particles.splice(i, 1);
        continue;
      }
      p.el.style.transform =
        "translate(" + (p.x - p.size / 2) + "px," + (p.y - p.size / 2) + "px) rotate(" + p.rotation + "deg)";
    }
    if (particles.length > 0) {
      particleRafId = requestAnimationFrame(tickParticles);
    } else {
      particleRafId = null;
    }
  }

  function startParticleTicker() {
    if (particleRafId) return;
    lastParticleTime = performance.now();
    particleRafId = requestAnimationFrame(tickParticles);
  }

  // vol is how much snow it carries (px^2 of drift): big ones are lumps, small ones powder
  function spawnParticle(x, y, vx, src, vol, vy) {
    var p;
    if (vol >= 50) {
      var size = Math.max(6, Math.min(13, 4 + Math.sqrt(vol) * 0.55));
      p = makeParticle("chunk", x, y, size, vx, vy !== undefined ? vy : -10 + Math.random() * 40, vol);
      p.burstAt = p.born + 650 + Math.random() * 350;
      addParticle(p);
    } else {
      p = powderAt(x, y, vx, vy !== undefined ? vy : -30 - Math.random() * 60, 0, vol);
    }
    p.src = src;
    p.ignoreUntil = p.born + 250;
  }

  // ---------- Snow on buttons (heightfield drifts) ----------
  // Each button gets a row of snow columns. Snow lands on them, slumps to its
  // angle of repose, slides off the ends when crowded, and is knocked off
  // where you touch it. Drawn as an SVG overlay that follows the button, so
  // the button's own markup is never touched.

  var SVGNS = "http://www.w3.org/2000/svg";
  // phones and tablets can't wipe snow off with a cursor, so they keep only a thin dusting
  var touchMQ = window.matchMedia ? window.matchMedia("(hover: none) and (pointer: coarse)") : null;
  function isTouch() {
    return !!(touchMQ && touchMQ.matches);
  }
  var OVER = 3; // px the drawing overhangs each side of the button
  var capLayer = null;
  var capItems = [];
  var capId = 0;
  var capRaf = 0;
  var capObserver = null;
  var followUntil = 0;
  var followRaf = 0;
  var capSimRaf = 0;
  var lastSim = 0;
  var simFrame = 0;
  var MOTION_EVENTS = ["animationstart", "animationend", "transitionrun", "transitionend"];

  function svgEl(tag, attrs) {
    var n = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function makeSeed() {
    var lumps = [], i;
    var n = 4 + Math.floor(Math.random() * 3);
    for (i = 0; i < n; i++) {
      lumps.push({ c: Math.random(), w: 0.1 + Math.random() * 0.18, h: 0.55 + Math.random() * 0.6 });
    }
    var sparkles = [], drips = [];
    for (i = 0; i < 8; i++) {
      sparkles.push({ t: Math.random(), d: 0.3 + Math.random() * 0.5, delay: Math.random() * 3 });
    }
    for (i = 0; i < 12; i++) {
      drips.push({ t: Math.random(), w: Math.random(), d: Math.random() });
    }
    return { lumps: lumps, sparkles: sparkles, drips: drips, p1: Math.random() * 6.28, p2: Math.random() * 6.28 };
  }

  function lumpProfile(seed, t) {
    var best = 0;
    for (var k = 0; k < seed.lumps.length; k++) {
      var L = seed.lumps[k];
      var d = (t - L.c) / L.w;
      if (d > -1 && d < 1) best = Math.max(best, L.h * Math.sqrt(1 - d * d));
    }
    return best;
  }

  function capMaxH(width) {
    var m = Math.max(10, Math.min(TOP_MAX_PX, Math.round(width * 0.16)));
    return isTouch() ? Math.min(m, 6) : m;
  }

  function cornerRadii(btn, width) {
    var cs = getComputedStyle(btn);
    var lim = Math.min(24, width / 2, btn.offsetHeight / 2);
    function px(v) {
      var f = parseFloat(v) || 0;
      return Math.max(0, Math.min(lim, /%/.test(v) ? (f / 100) * Math.min(width, btn.offsetHeight) : f));
    }
    return [px(cs.borderTopLeftRadius), px(cs.borderTopRightRadius)];
  }

  // ----- the snow columns -----

  function initGrid(item, width, keepFrom) {
    var n = Math.max(12, Math.round(width / 4));
    var maxH = capMaxH(width);
    var h = new Float32Array(n);
    if (keepFrom) {
      var scale = maxH / keepFrom.maxH;
      for (var i = 0; i < n; i++) h[i] = keepFrom.h[Math.floor((i * keepFrom.n) / n)] * scale;
    }
    // wind sculpts the drift: each column has its own maximum, so a full pile stays lumpy
    var shape = new Float32Array(n);
    for (var j = 0; j < n; j++) shape[j] = Math.min(1, lumpProfile(item.seed, (j + 0.5) / n) / 1.15);
    item.shape = shape;
    item.dep = isTouch() ? 0.3 : 1;          // snow sticks less on touch screens
    item.spillMin = isTouch() ? 18 : 55;     // and sheds in smaller bits
    item.width = width;
    item.n = n;
    item.cw = width / n;
    item.maxH = maxH;
    item.h = h;
  }

  function hAt(item, x) {
    var i = Math.floor(x / item.cw);
    if (i < 0) i = 0;
    else if (i >= item.n) i = item.n - 1;
    return item.h[i];
  }

  // drop `vol` px^2 of snow at x; it spreads over three columns and then settles
  function addAt(item, x, vol) {
    var n = item.n, h = item.h;
    var c = Math.max(0, Math.min(n - 1, Math.floor(x / item.cw)));
    var per = (vol * item.dep) / item.cw;
    h[c] += per * 0.5;
    h[c > 0 ? c - 1 : c] += per * 0.25;
    h[c < n - 1 ? c + 1 : c] += per * 0.25;
    wakeCaps(item);
  }

  function capacity(item) {
    return item.maxH * item.width * 0.7;
  }

  function wakeCaps(item) {
    item.active = true;
    if (!capSimRaf) {
      lastSim = performance.now();
      capSimRaf = requestAnimationFrame(simCaps);
    }
  }

  function emitSpill(item, side, vol) {
    var r = item.btn.getBoundingClientRect();
    var dir = side === "L" ? -1 : 1;
    var edgeH = item.h[side === "L" ? 0 : item.n - 1];
    spawnParticle(
      (side === "L" ? r.left : r.right) + dir,
      r.top - edgeH * 0.8,
      dir * (25 + Math.random() * 60),
      item.btn,
      vol
    );
  }

  // one physics step for a drift: slump to the angle of repose, spill off the ends
  function stepItem(item, dt) {
    var h = item.h, n = item.n, cw = item.cw, maxH = item.maxH, slick = item.slick;
    var maxDiff = cw * (1.1 - 0.9 * slick); // freshly disturbed snow is slippery
    var rate = 0.4 + 0.45 * slick;
    var moved = false, i, d, ad, m;
    var fwd = (simFrame & 1) === 0;
    for (var pass = 0; pass < 2; pass++) {
      for (var k = 0; k < n - 1; k++) {
        i = fwd ? k : n - 2 - k;
        d = h[i] - h[i + 1];
        ad = d < 0 ? -d : d;
        if (ad > maxDiff) {
          m = (ad - maxDiff) * 0.5 * rate;
          if (d > 0) { h[i] -= m; h[i + 1] += m; } else { h[i] += m; h[i + 1] -= m; }
          if (m > 0.002) moved = true;
        }
      }
      fwd = !fwd;
    }
    // a column can't pile higher than the cap: the extra slides sideways
    for (i = 0; i < n; i++) {
      var top = (maxH - 0.5) * (0.6 + 0.4 * item.shape[i]);
      if (h[i] > top) {
        var ex = h[i] - top;
        h[i] = top;
        var j = i === 0 ? 1 : i === n - 1 ? n - 2 : h[i - 1] <= h[i + 1] ? i - 1 : i + 1;
        h[j] += ex;
        moved = true;
      }
    }
    // the ends can't hold much: the rest slides off and falls
    var lim = maxH * 0.55 * (1 - 0.6 * slick);
    if (h[0] > lim) { item.spillL += (h[0] - lim) * cw; h[0] = lim; moved = true; }
    if (h[n - 1] > lim) { item.spillR += (h[n - 1] - lim) * cw; h[n - 1] = lim; moved = true; }
    if (item.spillL >= item.spillMin) { emitSpill(item, "L", item.spillL); item.spillL = 0; }
    if (item.spillR >= item.spillMin) { emitSpill(item, "R", item.spillR); item.spillR = 0; }
    item.slick = Math.max(0, slick - dt * 1.5);
    item.active = moved || item.slick > 0.01;
  }

  function simCaps(now) {
    capSimRaf = 0;
    var dt = Math.min(0.033, (now - lastSim) / 1000);
    lastSim = now;
    simFrame++;
    var any = false;
    for (var i = 0; i < capItems.length; i++) {
      var it = capItems[i];
      if (!it.active) continue;
      stepItem(it, dt);
      if (!it.active || simFrame % 2 === 0) updateCap(it);
      if (it.active) any = true;
    }
    if (any) capSimRaf = requestAnimationFrame(simCaps);
  }

  // touching the snow knocks it off; the neighbours slump into the gap
  function carve(item, x, vx, r) {
    var h = item.h, n = item.n, cw = item.cw;
    var R = Math.min(24, 13 + Math.abs(vx) * 0.6);
    var i0 = Math.max(0, Math.floor((x - R) / cw)), i1 = Math.min(n - 1, Math.floor((x + R) / cw));
    var vol = 0, hit = [];
    for (var i = i0; i <= i1; i++) {
      var cx = (i + 0.5) * cw, dist = Math.abs(cx - x);
      if (dist >= R) continue;
      var take = h[i] * Math.min(1, 1.5 * (1 - dist / R));
      if (take < 0.2) continue;
      vol += take * cw;
      hit.push({ x: cx, h: h[i] });
      h[i] -= take;
    }
    if (vol < 8) return;
    item.slick = 1;
    wakeCaps(item);
    var nChunk = Math.min(5, Math.floor(vol / 90));
    var rest = vol - nChunk * 90;
    var nPow = Math.min(14, Math.ceil(rest / 14));
    var c, k;
    for (k = 0; k < nChunk; k++) {
      c = hit[Math.floor(Math.random() * hit.length)];
      spawnParticle(r.left + c.x, r.top - c.h * 0.8, vx * 0.35 + (c.x - x) * 3 + (Math.random() - 0.5) * 40, item.btn, 90);
    }
    for (k = 0; k < nPow; k++) {
      c = hit[Math.floor(Math.random() * hit.length)];
      spawnParticle(r.left + c.x, r.top - c.h * 0.8, vx * 0.3 + (c.x - x) * 3 + (Math.random() - 0.5) * 60, item.btn, rest / nPow);
    }
  }

  function onCapPointer(e) {
    if (!capLayer) return;
    for (var i = 0; i < capItems.length; i++) {
      var it = capItems[i];
      if (it.node.style.display === "none") continue;
      var r = it.btn.getBoundingClientRect();
      var lx = e.clientX - r.left;
      var ly = r.top - e.clientY; // height above the button's top edge
      var tol = isTouch() ? 14 : 3;
      if (lx < 0 || lx > r.width || ly < -2 || ly > it.maxH + 3 + tol) continue;
      // only the snow itself counts, not the button underneath
      if (ly <= hAt(it, lx) + tol) carve(it, lx, e.movementX || 0, r);
    }
  }

  // ----- drawing -----

  function buildParts(item) {
    var node = item.node;
    node.textContent = "";
    var W = item.width + OVER * 2, H = item.maxH + 12, e = item.maxH;
    var rad = cornerRadii(item.btn, item.width);
    item.rL = rad[0];
    item.rR = rad[1];
    var svg = svgEl("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H });
    var defs = svgEl("defs");
    var gid = "xmcg" + item.id, sid = "xmcs" + item.id, fid = "xmcf" + item.id;
    var grad = svgEl("linearGradient", { id: gid, gradientUnits: "userSpaceOnUse", x1: 0, x2: 0 });
    (lightPage
      ? [["0%", "#f4f9ff"], ["50%", "#dcebfb"], ["85%", "#bcd6f2"], ["100%", "#9fc2ea"]]
      : [["0%", "#ffffff"], ["50%", "#f6fafd"], ["85%", "#e2ebf4"], ["100%", "#c8d9ea"]]
    ).forEach(function (st) {
      grad.appendChild(svgEl("stop", { offset: st[0], "stop-color": st[1] }));
    });
    defs.appendChild(grad);
    var sh = svgEl("linearGradient", { id: sid, gradientUnits: "userSpaceOnUse", x1: 0, y1: e, x2: 0, y2: e + 6 });
    sh.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#0a1428", "stop-opacity": lightPage ? "0.22" : "0.4" }));
    sh.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#0a1428", "stop-opacity": "0" }));
    defs.appendChild(sh);
    // fine powdery grain: turbulence noise tinted cool blue, clipped to the snow
    var flt = svgEl("filter", { id: fid, x: "0", y: "0", width: "100%", height: "100%" });
    flt.appendChild(svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: "0.8", numOctaves: "2", seed: String((item.id * 7) % 90 + 1), result: "n" }));
    flt.appendChild(svgEl("feColorMatrix", { in: "n", type: "matrix", values: "0 0 0 0 0.52  0 0 0 0 0.66  0 0 0 0 0.82  0 0 0 1.5 -0.6", result: "c" }));
    flt.appendChild(svgEl("feComposite", { in: "c", in2: "SourceGraphic", operator: "in" }));
    defs.appendChild(flt);
    svg.appendChild(defs);

    var shRect = svgEl("rect", {
      x: (OVER + item.rL * 0.7).toFixed(1), y: e,
      width: Math.max(0, W - 2 * OVER - (item.rL + item.rR) * 0.7).toFixed(1), height: 6, fill: "url(#" + sid + ")"
    });
    svg.appendChild(shRect);
    var bodyAttrs = { fill: "url(#" + gid + ")", "stroke-linejoin": "round" };
    if (lightPage) { bodyAttrs.stroke = "rgba(80,125,185,0.6)"; bodyAttrs["stroke-width"] = "0.8"; }
    var body = svgEl("path", bodyAttrs);
    var grain = svgEl("path", { fill: "#ffffff", filter: "url(#" + fid + ")", opacity: "0.6" });
    svg.appendChild(body);
    svg.appendChild(grain);
    var sparks = item.seed.sparkles.map(function (sp) {
      var c = svgEl("circle", { r: 0.9, fill: "#ffffff", class: "xmas-sparkle" });
      c.style.animationDelay = sp.delay.toFixed(2) + "s";
      svg.appendChild(c);
      return c;
    });
    node.appendChild(svg);
    item.parts = { svg: svg, grad: grad, body: body, grain: grain, sparks: sparks };
  }

  function updateCap(item) {
    if (!item.parts) return;
    var P = item.parts, seed = item.seed, h = item.h, n = item.n;
    var vol = 0, hMax = 0, i;
    for (i = 0; i < n; i++) { vol += h[i]; if (h[i] > hMax) hMax = h[i]; }
    item.vol = vol * item.cw;
    if (hMax < 0.6 || item.vol < 12) { P.svg.style.display = "none"; return; }
    P.svg.style.display = "";

    var width = item.width, W = width + OVER * 2, e = item.maxH, maxH = item.maxH;
    var rL = item.rL, rR = item.rR, k45 = 0.2929;
    var xL = OVER + rL * k45 - 0.5, xR = W - OVER - rR * k45 + 0.5;
    var yL = e + rL * k45, yR = e + rR * k45;

    function outlineY(x) {
      if (x < OVER + rL) {
        var dl = OVER + rL - x;
        return e + rL - Math.sqrt(Math.max(0, rL * rL - dl * dl));
      }
      if (x > W - OVER - rR) {
        var dr = x - (W - OVER - rR);
        return e + rR - Math.sqrt(Math.max(0, rR * rR - dr * dr));
      }
      return e;
    }
    // column heights, smoothly interpolated between column centres
    function heightAtX(x) {
      var f = (x - OVER) / item.cw - 0.5;
      if (f <= 0) return h[0];
      if (f >= n - 1) return h[n - 1];
      var a = Math.floor(f), t = f - a;
      return h[a] * (1 - t) + h[a + 1] * t;
    }

    var span = xR - xL;
    var np = Math.max(10, Math.round(span / 6));
    var re = Math.min(hMax * 0.9 + 2, 9);
    var pts = [];
    for (i = 0; i <= np; i++) {
      var x = xL + (span * i) / np;
      var u = Math.min(x - xL, xR - x);
      var taper = u >= re ? 1 : Math.pow(Math.sqrt(Math.max(0, 1 - Math.pow((re - u) / re, 2))), 0.55);
      var hc = heightAtX(x);
      var fine = (Math.sin(x * 0.7 + seed.p1) * 0.05 + Math.sin(x * 0.33 + seed.p2) * 0.09) * Math.min(hMax, hc + 2) * 0.35;
      var hh = Math.min(maxH - 0.5, Math.max(0.6, (hc + fine) * taper));
      pts.push({ x: x, y: outlineY(x) - hh });
    }
    var d = "M" + xL.toFixed(1) + " " + yL.toFixed(1) + " L" + pts[0].x.toFixed(1) + " " + pts[0].y.toFixed(1);
    for (i = 0; i < np; i++) {
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(np, i + 2)];
      d += " C" + (p1.x + (p2.x - p0.x) / 6).toFixed(1) + " " + (p1.y + (p2.y - p0.y) / 6).toFixed(1) +
        " " + (p2.x - (p3.x - p1.x) / 6).toFixed(1) + " " + (p2.y - (p3.y - p1.y) / 6).toFixed(1) +
        " " + p2.x.toFixed(1) + " " + p2.y.toFixed(1);
    }
    var yb = e + 0.4;
    d += " L" + xR.toFixed(1) + " " + yR.toFixed(1) +
      " A" + rR + " " + rR + " 0 0 0 " + (W - OVER - rR).toFixed(1) + " " + yb;
    // underside: snow melting into small drips over the button's top edge
    var frac = Math.min(1, hMax / maxH);
    var xa = W - OVER - rR - 2, xb = OVER + rL + 2;
    var cnt = Math.max(1, Math.round((xa - xb) / 55));
    for (var k = cnt - 1; k >= 0; k--) {
      var sd = seed.drips[k % seed.drips.length];
      var cx = xb + ((k + 0.25 + sd.t * 0.5) / cnt) * (xa - xb);
      var dw = 3 + sd.w * 2.5;
      var dd = (1.2 + sd.d * 3) * Math.max(0.35, frac);
      d += " L" + (cx + dw).toFixed(1) + " " + yb + " Q" + cx.toFixed(1) + " " +
        (yb + dd * 1.9).toFixed(1) + " " + (cx - dw).toFixed(1) + " " + yb;
    }
    d += " L" + (OVER + rL).toFixed(1) + " " + yb +
      " A" + rL + " " + rL + " 0 0 0 " + xL.toFixed(1) + " " + yL.toFixed(1) + " Z";

    P.body.setAttribute("d", d);
    P.grain.setAttribute("d", d);
    P.grad.setAttribute("y1", (e - hMax * 1.1).toFixed(1));
    P.grad.setAttribute("y2", (e + 5).toFixed(1));
    // sparkles glint on the crest wherever the drift is deep enough
    for (i = 0; i < P.sparks.length; i++) {
      var sp = seed.sparkles[i];
      var sx = sp.t * width;
      var sh = hAt(item, sx);
      var c = P.sparks[i];
      if (sh < 5) { c.style.display = "none"; continue; }
      c.style.display = "";
      c.setAttribute("cx", (OVER + sx).toFixed(1));
      c.setAttribute("cy", (e - sh * sp.d).toFixed(1));
    }
  }

  // opacity of an element including its ancestors, so caps fade with it
  function seenOpacity(n) {
    var o = 1;
    for (; n && n !== document.body && o > 0.01; n = n.parentElement) {
      o *= parseFloat(getComputedStyle(n).opacity) || 0;
    }
    return o;
  }

  function placeCaps() {
    capRaf = 0;
    var vh = window.innerHeight;
    for (var i = 0; i < capItems.length; i++) {
      var it = capItems[i], r = it.btn.getBoundingClientRect();
      var visible = r.width > 0 && r.height > 0 && r.bottom > -60 && r.top < vh + 60 &&
        getComputedStyle(it.btn).visibility === "visible";
      var fade = visible ? seenOpacity(it.btn) : 0;
      if (fade < 0.02) visible = false;
      it.node.style.display = visible ? "" : "none";
      if (!visible) continue;
      it.node.style.opacity = fade > 0.98 ? "" : fade.toFixed(2);
      var w = Math.round(r.width);
      if (w !== it.width) {
        initGrid(it, w, { h: it.h, n: it.n, maxH: it.maxH });
        buildParts(it);
        updateCap(it);
      }
      it.node.style.transform = "translate(" + (r.left - OVER) + "px," + (r.top - it.maxH) + "px)";
    }
  }

  function scheduleCaps() {
    if (!capRaf) capRaf = requestAnimationFrame(placeCaps);
  }

  // buttons that move without scrolling (hover transitions, entrance
  // animations): keep re-placing every frame for a moment
  function followFrame() {
    followRaf = 0;
    placeCaps();
    if (Date.now() < followUntil) followRaf = requestAnimationFrame(followFrame);
  }

  function followCaps(ms) {
    followUntil = Math.max(followUntil, Date.now() + ms);
    if (!followRaf) followRaf = requestAnimationFrame(followFrame);
  }

  function onCapMotion(e) {
    if (capLayer && !capLayer.contains(e.target)) {
      followCaps(e.type === "animationend" || e.type === "transitionend" ? 120 : 1500);
    }
  }

  function startCaps() {
    if (capLayer) return;
    capLayer = document.createElement("div");
    capLayer.className = "xmas-cap-layer";
    capLayer.setAttribute("aria-hidden", "true");
    document.body.appendChild(capLayer);
    if ("ResizeObserver" in window) capObserver = new ResizeObserver(scheduleCaps);
    window.addEventListener("scroll", scheduleCaps, { passive: true, capture: true });
    window.addEventListener("resize", scheduleCaps);
    window.addEventListener("pointermove", onCapPointer, { passive: true });
    window.addEventListener("pointerdown", onCapPointer, { passive: true });
    MOTION_EVENTS.forEach(function (t) { document.addEventListener(t, onCapMotion, true); });
  }

  function stopCaps() {
    if (!capLayer) return;
    if (capRaf) cancelAnimationFrame(capRaf);
    if (followRaf) cancelAnimationFrame(followRaf);
    if (capSimRaf) cancelAnimationFrame(capSimRaf);
    capRaf = followRaf = capSimRaf = 0;
    window.removeEventListener("scroll", scheduleCaps, { capture: true });
    window.removeEventListener("resize", scheduleCaps);
    window.removeEventListener("pointermove", onCapPointer);
    window.removeEventListener("pointerdown", onCapPointer);
    MOTION_EVENTS.forEach(function (t) { document.removeEventListener(t, onCapMotion, true); });
    if (capObserver) capObserver.disconnect();
    capObserver = null;
    capItems.forEach(function (it) { it.btn._xmasItem = null; });
    capItems = [];
    capLayer.remove();
    capLayer = null;
  }

  function registerButtons() {
    if (!capLayer) return;
    capItems = capItems.filter(function (it) {
      if (document.body.contains(it.btn)) return true;
      it.node.remove();
      if (capObserver) capObserver.unobserve(it.btn);
      return false;
    });
    Array.prototype.forEach.call(document.querySelectorAll(".xmas-snow-btn"), function (btn) {
      if (btn._xmasItem) return;
      var node = document.createElement("div");
      node.className = "xmas-cap";
      node.setAttribute("aria-hidden", "true");
      capLayer.appendChild(node);
      var item = { btn: btn, node: node, seed: makeSeed(), id: ++capId, slick: 0, active: false, spillL: 0, spillR: 0, vol: 0, parts: null };
      item.hAt = function (x) { return hAt(item, x); };
      initGrid(item, Math.max(20, Math.round(btn.getBoundingClientRect().width)), null);
      btn._xmasItem = item;
      capItems.push(item);
      if (capObserver) capObserver.observe(btn);
      buildParts(item);
      updateCap(item);
    });
    scheduleCaps();
  }

  // pick where new snow lands: wind-drift makes some spots collect more
  function pickX(item) {
    for (var i = 0; i < 8; i++) {
      var x = Math.random() * item.width;
      if (Math.random() < (0.4 + 0.6 * lumpProfile(item.seed, x / item.width)) / 1.2) return x;
    }
    return Math.random() * item.width;
  }

  function startButtonSnow() {
    startCaps();
    registerButtons();
    if (buttonSnowTimer) return;
    // slow baseline snowfall onto every button; flakes that land add more
    buttonSnowTimer = setInterval(function () {
      capItems.forEach(function (it) {
        if (!document.body.contains(it.btn)) return;
        var v = capacity(it) * 0.0037;
        for (var i = 0; i < 3; i++) addAt(it, pickX(it), v);
      });
    }, 400);
  }

  function stopButtonSnow() {
    if (buttonSnowTimer) clearInterval(buttonSnowTimer);
    buttonSnowTimer = null;
    stopCaps();
  }

  // ---------- Garland ----------

  function buildGarlandSVG(width) {
    var colors = ["red", "gold", "green", "blue"];
    var segments = Math.max(6, Math.round(width / 140));
    var segW = width / segments;
    var path = "M0,10 ";
    var lights = "";
    for (var i = 0; i <= segments; i++) {
      var x = i * segW;
      var dipY = i % 2 === 0 ? 34 : 14;
      path += "Q" + (x - segW / 2) + ",40 " + x + "," + dipY + " ";
      lights +=
        '<g class="xmas-light" style="animation-delay:' + (i * 0.15) + 's" transform="translate(' + x + "," + dipY + ')">' +
        '<rect x="-2" y="0" width="4" height="4" rx="1" class="xmas-sock"/>' +
        '<path d="M-3.2 3 Q-4.8 9 0 13.5 Q4.8 9 3.2 3 Z" class="xo-' + colors[i % colors.length] + '"/>' +
        '<ellipse cx="-1.2" cy="7" rx="0.9" ry="1.8" fill="#fff" opacity="0.6"/></g>';
    }
    return (
      '<svg viewBox="0 0 ' + width + ' 60" preserveAspectRatio="none">' +
      '<path d="' + path + '" fill="none" class="xmas-wire" stroke-width="3"/>' +
      lights +
      "</svg>"
    );
  }

  function startGarland() {
    if (garlandEl) return;
    garlandEl = document.createElement("div");
    garlandEl.className = "xmas-garland";
    garlandEl.innerHTML = buildGarlandSVG(window.innerWidth);
    document.body.appendChild(garlandEl);
    startDecorWatch();
    garlandEl._resize = function () {
      garlandEl.innerHTML = buildGarlandSVG(window.innerWidth);
    };
    window.addEventListener("resize", garlandEl._resize);
  }

  function stopGarland() {
    if (!garlandEl) return;
    window.removeEventListener("resize", garlandEl._resize);
    garlandEl.remove();
    garlandEl = null;
    stopDecorWatch();
  }

  // ---------- Hanging decorations: ornaments + icicles ----------
  // Colors come from CSS variables, so they switch with the page's light/dark
  // look (the .xmas-on-light class) without redrawing.

  var ornEl = null;
  var iceEl = null;
  var ornPlan = null;
  var decorTimer = null;
  var decorResizeTimer = null;
  var decorResizeBound = false;

  // the light/dark check normally rides on the falling snow; this keeps it running without it
  function startDecorWatch() {
    if (!decorTimer) {
      decorTimer = setInterval(function () { refreshLight(performance.now()); }, 1000);
    }
    refreshLight(performance.now());
    if (!decorResizeBound) {
      decorResizeBound = true;
      window.addEventListener("resize", function () {
        clearTimeout(decorResizeTimer);
        decorResizeTimer = setTimeout(function () {
          if (ornEl) buildOrnaments();
          if (iceEl) buildIcicles();
        }, 150);
      });
    }
  }

  function stopDecorWatch() {
    if (decorTimer && !garlandEl && !ornEl && !iceEl) {
      clearInterval(decorTimer);
      decorTimer = null;
    }
  }

  function starPoints(cx, cy, ro, ri) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro;
      pts.push((cx + Math.cos(a) * r).toFixed(1) + "," + (cy + Math.sin(a) * r).toFixed(1));
    }
    return pts.join(" ");
  }

  // each shape is drawn hanging from (0,0), the end of its string
  function ornamentBody(kind, color) {
    if (kind === "star") {
      return '<polygon points="' + starPoints(0, 17, 15, 6.5) + '" class="xo-gold xo-s" stroke-linejoin="round"/>' +
        '<polygon points="' + starPoints(0, 17, 9, 4) + '" fill="#fff" opacity="0.35"/>';
    }
    if (kind === "bell") {
      return '<circle cx="0" cy="2.5" r="2.4" class="xo-gold xo-s"/>' +
        '<path d="M-12 27 C-12 11 -8 5 0 5 C8 5 12 11 12 27 Z" class="xo-gold xo-s"/>' +
        '<rect x="-14" y="26" width="28" height="4" rx="2" class="xo-gold xo-s"/>' +
        '<circle cx="0" cy="33" r="3" class="xo-gold xo-s"/>' +
        '<path d="M-6 10 Q-8 18 -8 24" stroke="#fff" stroke-width="2" fill="none" opacity="0.5" stroke-linecap="round"/>';
    }
    if (kind === "cane") {
      var d = "M0 2 L0 30 Q0 43 -9 43 Q-17 43 -17 34";
      return '<path d="' + d + '" fill="none" stroke-width="8.5" stroke-linecap="round" style="stroke:var(--xd-line)"/>' +
        '<path d="' + d + '" fill="none" stroke-width="6" stroke-linecap="round" style="stroke:var(--xd-cane)"/>' +
        '<path d="' + d + '" fill="none" stroke-width="6" stroke-dasharray="4 5" style="stroke:var(--xd-red)"/>';
    }
    if (kind === "flake") {
      var arms = "";
      for (var a = 0; a < 6; a++) {
        arms += '<g transform="rotate(' + a * 60 + ' 0 17)"><line x1="0" y1="17" x2="0" y2="4"/>' +
          '<line x1="0" y1="9" x2="-3.5" y2="5.5"/><line x1="0" y1="9" x2="3.5" y2="5.5"/></g>';
      }
      return '<g style="stroke:var(--xd-flake)" stroke-width="1.8" stroke-linecap="round" fill="none">' + arms + "</g>" +
        '<circle cx="0" cy="17" r="2" style="fill:var(--xd-flake)"/><circle cx="0" cy="2" r="1.8" class="xo-gold"/>';
    }
    return '<rect x="-3.5" y="0" width="7" height="5.5" rx="1.2" class="xo-gold xo-s"/>' +
      '<circle cx="0" cy="20" r="14.5" class="xo-' + color + ' xo-s"/>' +
      '<path d="M-14 20 Q0 28 14 20" fill="none" stroke="#fff" stroke-width="2.2" opacity="0.55"/>' +
      '<ellipse cx="-5.5" cy="13.5" rx="3.6" ry="6" fill="#fff" opacity="0.5" transform="rotate(28 -5.5 13.5)"/>' +
      '<circle cx="5" cy="27" r="1.6" fill="#000" opacity="0.12"/>';
  }

  function ornamentSVG(kind, color, len) {
    var h = len + 50;
    return '<svg width="48" height="' + h + '" viewBox="0 0 48 ' + h + '">' +
      '<line class="xmas-str" x1="24" y1="0" x2="24" y2="' + len + '"/>' +
      '<g transform="translate(24,' + len + ')">' + ornamentBody(kind, color) + "</g></svg>";
  }

  function makeOrnPlan() {
    var kinds = ["bauble", "bauble", "bauble", "bauble", "bauble", "bauble", "bauble", "star", "star", "bell", "bell", "cane", "cane", "flake", "flake", "bauble"];
    var colors = ["red", "gold", "green", "blue"];
    for (var i = kinds.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = kinds[i];
      kinds[i] = kinds[j];
      kinds[j] = t;
    }
    return kinds.map(function (k, idx) {
      return {
        kind: k,
        color: colors[idx % colors.length],
        baseLen: 30 + Math.random() * 52,
        j: Math.random(),
        dur: 3 + Math.random() * 3,
        delay: -Math.random() * 5,
        amp: 2.5 + Math.random() * 3
      };
    });
  }

  function buildOrnaments() {
    if (!ornPlan) ornPlan = makeOrnPlan();
    ornEl.textContent = "";
    var W = window.innerWidth;
    var n = Math.max(3, Math.min(ornPlan.length, Math.round(W / 150)));
    for (var i = 0; i < n; i++) {
      var p = ornPlan[Math.floor((i * ornPlan.length) / n)];
      var x = ((i + 0.5 + (p.j - 0.5) * 0.6) / n) * W;
      var len = p.baseLen * (ORN_LENGTH_MULT[state.ornamentLength] || 1);
      var el = document.createElement("div");
      el.className = "xmas-orn";
      el.style.left = x - 24 + "px";
      el.style.setProperty("--dur", p.dur.toFixed(2) + "s");
      el.style.setProperty("--delay", p.delay.toFixed(2) + "s");
      el.style.setProperty("--amp", p.amp.toFixed(1) + "deg");
      el.innerHTML = ornamentSVG(p.kind, p.color, len);
      ornEl.appendChild(el);
    }
  }

  function startOrnaments() {
    if (ornEl) return;
    ornEl = document.createElement("div");
    ornEl.className = "xmas-orn-layer";
    ornEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(ornEl);
    buildOrnaments();
    startDecorWatch();
  }

  function stopOrnaments() {
    if (!ornEl) return;
    ornEl.remove();
    ornEl = null;
    stopDecorWatch();
  }

  // a snowy ledge along the top edge with icicles hanging from it
  function buildIcicles() {
    var W = window.innerWidth, H = 44, x;
    var ledge = "M0 0 L" + W + " 0 L" + W + " 5";
    for (x = W; x > 0; x -= 22) {
      ledge += " Q" + (x - 11) + " " + (9 + Math.random() * 3).toFixed(1) + " " + Math.max(0, x - 22) + " 5";
    }
    ledge += " Z";
    var ice = "";
    x = 6 + Math.random() * 8;
    while (x < W - 4) {
      var w = 6 + Math.random() * 7;
      var L = 9 + Math.pow(Math.random(), 2.4) * 26;
      ice += '<path d="M' + (x - w / 2).toFixed(1) + " 5 Q" + (x - w * 0.12).toFixed(1) + " " + (L * 0.6).toFixed(1) + " " +
        x.toFixed(1) + " " + L.toFixed(1) + " Q" + (x + w * 0.12).toFixed(1) + " " + (L * 0.6).toFixed(1) + " " +
        (x + w / 2).toFixed(1) + ' 5 Z" fill="url(#xicg)" stroke-width="0.8" style="stroke:var(--xd-ice-stroke)"/>' +
        '<path d="M' + (x - w * 0.22).toFixed(1) + " 8 L" + (x - w * 0.04).toFixed(1) + " " + (L * 0.7).toFixed(1) +
        '" stroke="#fff" stroke-width="1" opacity="0.7" stroke-linecap="round" fill="none"/>';
      x += w + 4 + Math.random() * 16;
    }
    iceEl.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="xicg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" style="stop-color:var(--xd-ice-top)"/><stop offset="1" style="stop-color:var(--xd-ice-bot)"/>' +
      "</linearGradient></defs>" +
      '<path d="' + ledge + '" stroke-width="0.8" style="fill:var(--xd-snow);stroke:var(--xd-ice-stroke)"/>' +
      ice + "</svg>";
  }

  function startIcicles() {
    if (iceEl) return;
    iceEl = document.createElement("div");
    iceEl.className = "xmas-icicles";
    iceEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(iceEl);
    buildIcicles();
    startDecorWatch();
  }

  function stopIcicles() {
    if (!iceEl) return;
    iceEl.remove();
    iceEl = null;
    stopDecorWatch();
  }

  // ---------- Snow pile at the bottom of the page (shovel it with the cursor) ----------
  // A row of snow columns along the bottom edge. Falling flakes and shed snow
  // add to it; moving the cursor through it shovels it away and throws it.

  var pile = null;
  var pileRaf = 0;
  var pileLast = 0;
  var pileFrame = 0;
  var pileResizeT = 0;
  var PILE_SENTINEL = {};
  var PILE_W = [0.02, 0.06, 0.12, 0.2, 0.2, 0.2, 0.12, 0.06, 0.02];
  var grainTile = null;

  function getGrainTile() {
    if (grainTile) return grainTile;
    var gc = document.createElement("canvas");
    gc.width = gc.height = 64;
    var g = gc.getContext("2d");
    for (var x = 0; x < 64; x++) {
      for (var y = 0; y < 64; y++) {
        var r = Math.random();
        if (r < 0.3) {
          g.fillStyle = "rgba(140,170,205," + Math.random() * 0.3 + ")";
          g.fillRect(x, y, 1, 1);
        } else if (r < 0.5) {
          g.fillStyle = "rgba(255,255,255," + Math.random() * 0.7 + ")";
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    grainTile = gc;
    return gc;
  }

  function pileMaxH() {
    var m = Math.max(36, Math.min(90, window.innerHeight * 0.1));
    return isTouch() ? Math.min(m, 16) : m;
  }

  function pileH(x) {
    if (!pile) return 0;
    var i = Math.floor(x / pile.cw);
    if (i < 0) i = 0;
    else if (i >= pile.n) i = pile.n - 1;
    return pile.h[i];
  }

  function sizePile(old) {
    var W = window.innerWidth;
    var n = Math.max(20, Math.round(W / 4));
    var maxH = pileMaxH();
    var h = new Float32Array(n), shape = new Float32Array(n), i;
    var p1 = old ? old.p1 : Math.random() * 6.28;
    var p2 = old ? old.p2 : Math.random() * 6.28;
    for (i = 0; i < n; i++) {
      shape[i] = 0.5 + 0.5 * Math.sin(i * 0.05 + p1) * Math.cos(i * 0.021 + p2);
      if (old) h[i] = old.h[Math.floor((i * old.n) / n)] * (maxH / old.maxH);
    }
    var cv = old ? old.cv : document.createElement("canvas");
    cv.className = "xmas-pile";
    cv.width = W;
    cv.height = maxH + 14;
    cv.style.width = W + "px";
    cv.style.height = maxH + 14 + "px";
    pile = {
      h: h, shape: shape, n: n, cw: W / n, W: W, maxH: maxH, p1: p1, p2: p2,
      slick: 0, active: false, cv: cv, c2d: cv.getContext("2d"), dep: isTouch() ? 0.3 : 1
    };
    drawPile();
  }

  function wakePile() {
    pile.active = true;
    if (!pileRaf) {
      pileLast = performance.now();
      pileRaf = requestAnimationFrame(simPile);
    }
  }

  function addPile(x, vol, raw) {
    if (!pile) return;
    var n = pile.n, h = pile.h;
    var c = Math.floor(x / pile.cw);
    var per = (raw ? vol : vol * pile.dep) / pile.cw;
    // soft landing: spread over nine columns, heaviest in the middle
    for (var k = -4; k <= 4; k++) {
      h[Math.max(0, Math.min(n - 1, c + k))] += per * PILE_W[k + 4];
    }
    wakePile();
  }

  // slump to the angle of repose; whatever won't fit blows away
  function stepPile(dt) {
    var P = pile, h = P.h, n = P.n, cw = P.cw, slick = P.slick;
    var maxDiff = cw * (0.6 - 0.45 * slick); // loose snow settles to a gentle slope
    var rate = 0.4 + 0.45 * slick;
    var moved = false, i, d, ad, m;
    var fwd = (pileFrame & 1) === 0;
    for (var pass = 0; pass < 2; pass++) {
      for (var k = 0; k < n - 1; k++) {
        i = fwd ? k : n - 2 - k;
        d = h[i] - h[i + 1];
        ad = d < 0 ? -d : d;
        if (ad > maxDiff) {
          m = (ad - maxDiff) * 0.5 * rate;
          if (d > 0) { h[i] -= m; h[i + 1] += m; } else { h[i] += m; h[i + 1] -= m; }
          if (m > 0.002) moved = true;
        }
      }
      fwd = !fwd;
    }
    for (i = 0; i < n; i++) {
      var top = P.maxH * (0.55 + 0.45 * P.shape[i]);
      if (h[i] > top) {
        var ex = h[i] - top;
        h[i] = top;
        var j = i === 0 ? 1 : i === n - 1 ? n - 2 : h[i - 1] <= h[i + 1] ? i - 1 : i + 1;
        var tj = P.maxH * (0.55 + 0.45 * P.shape[j]);
        if (h[j] < tj) { h[j] += Math.min(ex, tj - h[j]); moved = true; }
      }
    }
    P.slick = Math.max(0, slick - dt * 1.5);
    P.active = moved || P.slick > 0.01;
  }

  function simPile(now) {
    pileRaf = 0;
    if (!pile) return;
    var dt = Math.min(0.033, (now - pileLast) / 1000);
    pileLast = now;
    pileFrame++;
    stepPile(dt);
    drawPile();
    if (pile.active) pileRaf = requestAnimationFrame(simPile);
  }

  function drawPile() {
    var P = pile, c = P.c2d, W = P.cv.width, Hc = P.cv.height, n = P.n, cw = P.cw, h = P.h, i;
    c.clearRect(0, 0, W, Hc);
    var any = false;
    for (i = 0; i < n; i++) if (h[i] > 0.5) { any = true; break; }
    if (!any) return;
    var pts = [];
    for (i = 0; i < n; i++) {
      var x = (i + 0.5) * cw;
      var rip = (Math.sin(x * 0.7 + P.p1) * 0.05 + Math.sin(x * 0.33 + P.p2) * 0.09) * Math.min(h[i], 8);
      pts.push({ x: x, y: Hc - Math.max(0, h[i] + rip) });
    }
    function crest() {
      c.moveTo(0, pts[0].y);
      c.lineTo(pts[0].x, pts[0].y);
      for (var k = 0; k < n - 1; k++) {
        c.quadraticCurveTo(pts[k].x, pts[k].y, (pts[k].x + pts[k + 1].x) / 2, (pts[k].y + pts[k + 1].y) / 2);
      }
      c.lineTo(pts[n - 1].x, pts[n - 1].y);
      c.lineTo(W, pts[n - 1].y);
    }
    c.beginPath();
    c.moveTo(0, Hc);
    crest();
    c.lineTo(W, Hc);
    c.closePath();
    var g = c.createLinearGradient(0, Hc - P.maxH, 0, Hc);
    if (lightPage) {
      g.addColorStop(0, "#f2f8ff"); g.addColorStop(0.5, "#d3e5fa"); g.addColorStop(1, "#9bc0ea");
    } else {
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, "#eef6fb"); g.addColorStop(1, "#c3d6e8");
    }
    c.fillStyle = g;
    c.fill();
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = c.createPattern(getGrainTile(), "repeat");
    c.fillRect(0, 0, W, Hc);
    c.globalCompositeOperation = "source-over";
    c.beginPath();
    crest();
    c.lineWidth = 1.2;
    c.strokeStyle = lightPage ? "rgba(80,125,185,0.6)" : "rgba(255,255,255,0.9)";
    c.stroke();
  }

  // move the cursor through the pile: a plough of snow is thrown ahead and a berm builds up
  function shovel(x, vx) {
    var P = pile, h = P.h, n = P.n, cw = P.cw, H = window.innerHeight;
    var R = Math.min(46, 26 + Math.abs(vx) * 0.8);
    var dir = vx > 0 ? 1 : vx < 0 ? -1 : Math.random() < 0.5 ? -1 : 1;
    var i0 = Math.max(0, Math.floor((x - R) / cw)), i1 = Math.min(n - 1, Math.floor((x + R) / cw));
    var vol = 0, hit = [];
    for (var i = i0; i <= i1; i++) {
      var cx = (i + 0.5) * cw, dist = Math.abs(cx - x);
      if (dist >= R) continue;
      var take = h[i] * Math.min(1, 1.4 * (1 - dist / R));
      if (take < 0.3) continue;
      vol += take * cw;
      hit.push({ x: cx, h: h[i] });
      h[i] -= take;
    }
    if (vol < 10) return;
    P.slick = 1;
    wakePile();
    var thrown = vol * 0.6;
    var nChunk = Math.min(4, Math.floor(thrown / 90));
    var rest = thrown - nChunk * 90;
    var nPow = Math.min(18, Math.ceil(rest / 14));
    var c, k;
    for (k = 0; k < nChunk; k++) {
      c = hit[Math.floor(Math.random() * hit.length)];
      spawnParticle(c.x, H - c.h, dir * (60 + Math.random() * 150) + vx * 0.5, null, 90, -(90 + Math.random() * 220));
    }
    for (k = 0; k < nPow; k++) {
      c = hit[Math.floor(Math.random() * hit.length)];
      spawnParticle(c.x, H - c.h, dir * (30 + Math.random() * 170) + vx * 0.4 + (Math.random() - 0.5) * 60, null, rest / nPow, -(60 + Math.random() * 240));
    }
    addPile(x + dir * R * 1.25, vol * 0.4, true);
  }

  function onPilePointer(e) {
    if (!pile) return;
    if (e.clientY < window.innerHeight - pileH(e.clientX) - 8) return;
    shovel(e.clientX, e.movementX || 0);
  }

  function onPileResize() {
    clearTimeout(pileResizeT);
    pileResizeT = setTimeout(function () { if (pile) sizePile(pile); }, 150);
  }

  function startPile() {
    if (pile) return;
    sizePile(null);
    document.body.appendChild(pile.cv);
    window.addEventListener("pointermove", onPilePointer, { passive: true });
    window.addEventListener("pointerdown", onPilePointer, { passive: true });
    window.addEventListener("resize", onPileResize);
    refreshLight(performance.now());
  }

  function stopPile() {
    if (!pile) return;
    if (pileRaf) cancelAnimationFrame(pileRaf);
    pileRaf = 0;
    window.removeEventListener("pointermove", onPilePointer);
    window.removeEventListener("pointerdown", onPilePointer);
    window.removeEventListener("resize", onPileResize);
    pile.cv.remove();
    pile = null;
  }

  // ---------- Controls UI ----------

  function makeToggle(key, icon, label) {
    var el = document.createElement("div");
    el.className = "xmas-toggle";
    el.setAttribute("role", "button");
    el.setAttribute("aria-pressed", String(!!state[key]));
    el.innerHTML =
      '<span class="xmas-toggle-icon">' + icon + "</span>" +
      '<span>' + label + "</span>" +
      '<span class="xmas-toggle-state">' + (state[key] ? "On" : "Off") + "</span>" +
      '<span class="xmas-toggle-switch"></span>';
    el.addEventListener("click", function () {
      toggle(key);
      el.setAttribute("aria-pressed", String(!!state[key]));
      el.querySelector(".xmas-toggle-state").textContent = state[key] ? "On" : "Off";
    });
    return el;
  }

  function makeCycleControl(icon, label, getText, onClick) {
    var el = document.createElement("div");
    el.className = "xmas-toggle xmas-cycle";
    el.setAttribute("role", "button");
    el.innerHTML =
      '<span class="xmas-toggle-icon">' + icon + "</span>" +
      "<span>" + label + "</span>" +
      '<span class="xmas-cycle-value">' + getText() + "</span>";
    el.addEventListener("click", function () {
      onClick();
      el.querySelector(".xmas-cycle-value").textContent = getText();
    });
    return el;
  }

  function makeDensityControl() {
    return makeCycleControl(
      "\u2744",
      "Snowfall",
      function () { return state.snowDensity.charAt(0).toUpperCase() + state.snowDensity.slice(1); },
      cycleDensity
    );
  }

  function makeOrnamentLengthControl() {
    return makeCycleControl(
      "\uD83D\uDD14",
      "Ornament Length",
      function () {
        var v = state.ornamentLength;
        return v === "_custom" ? "Custom" : v.charAt(0).toUpperCase() + v.slice(1);
      },
      cycleOrnamentLength
    );
  }

  function mountControls(target) {
    var host =
      typeof target === "string" ? document.querySelector(target) : target;
    if (!host) {
      host = document.createElement("div");
      host.className = "xmas-controls";
      document.body.appendChild(host);
    }
    host.appendChild(makeToggle("snowDots", "\u2744", "Snow"));
    host.appendChild(makeToggle("snowFlakes", "\u2745", "Snowflakes"));
    host.appendChild(makeDensityControl());
    host.appendChild(makeToggle("buttonSnow", "\u26C4", "Button Frost"));
    host.appendChild(makeToggle("garland", "\uD83C\uDF84", "Garland"));
    host.appendChild(makeToggle("ornaments", "\uD83D\uDD14", "Ornaments"));
    host.appendChild(makeOrnamentLengthControl());
    host.appendChild(makeToggle("icicles", "\uD83E\uDDCA", "Icicles"));
    host.appendChild(makeToggle("snowPile", "\uD83C\uDFD4", "Snow Pile"));
  }

  // ---------- Public API ----------

  function applyFeature(key) {
    if (key === "snowDots" || key === "snowFlakes" || key === "snowDensity") {
      applySnowfall();
    } else if (key === "ornamentLength") {
      if (ornEl) buildOrnaments();
    } else if (key === "buttonSnow") {
      state.buttonSnow ? startButtonSnow() : stopButtonSnow();
    } else if (key === "garland") {
      state.garland ? startGarland() : stopGarland();
    } else if (key === "ornaments") {
      state.ornaments ? startOrnaments() : stopOrnaments();
    } else if (key === "icicles") {
      state.icicles ? startIcicles() : stopIcicles();
    } else if (key === "snowPile") {
      state.snowPile ? startPile() : stopPile();
    }
  }

  function toggle(key) {
    if (!(key in state) || typeof state[key] !== "boolean") return;
    state[key] = !state[key];
    saveState();
    applyFeature(key);
  }

  function cycleDensity() {
    var order = ["low", "medium", "high"];
    var idx = order.indexOf(state.snowDensity);
    state.snowDensity = order[(idx + 1) % order.length];
    saveState();
    applyFeature("snowDensity");
  }

  function cycleOrnamentLength() {
    var order = ["short", "medium", "long", "tall"];
    var idx = order.indexOf(state.ornamentLength);
    state.ornamentLength = order[(idx + 1) % order.length];
    saveState();
    applyFeature("ornamentLength");
  }

  // direct numeric control: any positive scale, 1 = default length
  function setOrnamentLength(scale) {
    if (typeof scale !== "number" || !isFinite(scale) || scale <= 0) return;
    ORN_LENGTH_MULT._custom = scale;
    state.ornamentLength = "_custom";
    saveState();
    applyFeature("ornamentLength");
  }

  function isEnabled(key) {
    return !!state[key];
  }

  function init(options) {
    state = Object.assign({}, state, options || {});
    saveState();
    applySnowfall();
    state.buttonSnow ? startButtonSnow() : stopButtonSnow();
    state.garland ? startGarland() : stopGarland();
    state.ornaments ? startOrnaments() : stopOrnaments();
    state.icicles ? startIcicles() : stopIcicles();
    state.snowPile ? startPile() : stopPile();
  }

  global.XmasTheme = {
    init: init,
    toggle: toggle,
    cycleDensity: cycleDensity,
    cycleOrnamentLength: cycleOrnamentLength,
    setOrnamentLength: setOrnamentLength,
    isEnabled: isEnabled,
    mountControls: mountControls,
    refreshButtons: registerButtons
  };
})(window);
