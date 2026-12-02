/* Atreya Ghoshal — Scroll-driven 3D Bitmoji Cameos
   Anchored cleanly on card/window edges with strict text-collision avoidance,
   crisp single-frame 3x3 gaze switching, and smooth 3D head-turn tracking. */
(function () {
  'use strict';
  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function baseH() {
    var w = innerWidth;
    return w <= 700 ? 126 : w < 1200 ? 176 : 206;
  }

  var ATLAS_SRC = 'assets/cameo_gaze_atlas.png?v=3';
  var ATLAS_TILE = 320;

  var PIC = {
    gaze:   { gaze: true, w: 320, h: 320 },
    sit:    { src: 'assets/cameo_sit.png',    w: 280, h: 560 },
    wave:   { src: 'assets/cameo_wave.png',   w: 406, h: 560 },
    folder: { src: 'assets/cameo_folder.png', w: 375, h: 560 }
  };

  var CAMEOS = [
    { id: 'hero-sandbox', sel: '#sandbox-win', kind: 'rise', pic: 'gaze', fx: [0.84, 0.76, 0.22], show: 0.90, scale: 0.88, landing: true },
    { id: 'terminal', sel: '#terminal .win', kind: 'rise', pic: 'gaze', fx: [0.86, 0.76, 0.5], show: 0.94, scale: 0.54 },
    { id: 'work-slot', sel: '.pslot .pslot-sill', kind: 'rise', pic: 'gaze', fx: [0.5], show: 0.94, scale: 0.94, stay: true },
    { id: 'experience', sel: '#experience .exp-grid > .exp-card:nth-child(2)', kind: 'border', side: 'right', pic: 'wave', at: 0.5, scale: 0.85 },
    { id: 'sit', sel: '#patents .pat-card:nth-child(2), #skills .skill-card:nth-child(2)', kind: 'sit', pic: 'sit', fx: [0.88, 0.14], seat: 0.54, scale: 0.72 },
    { id: 'contact', sel: '#contact .contact-card', kind: 'rise', pic: 'folder', fx: [0.88, 0.80], show: 0.64, scale: 0.78 }
  ];

  var page = document.querySelector('.page') || document.body;
  var layer = document.createElement('div');
  layer.className = 'cm-layer';
  layer.setAttribute('aria-hidden', 'true');
  page.appendChild(layer);

  var toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'cm-toggle';
  toggle.setAttribute('aria-label', 'Toggle interactive bitmoji guide');
  document.body.appendChild(toggle);

  var atlasImg = new Image();
  var atlasReady = false;
  atlasImg.onload = function () { atlasReady = true; kick(); };
  atlasImg.src = ATLAS_SRC;

  var blockers = [];
  function pr() { return page.getBoundingClientRect(); }

  function collect() {
    var p = pr(), out = [];
    var w = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var e = n.parentElement;
        return (!e || e.closest('.cm-layer, .floats, script, style, .cm-toggle'))
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var r = document.createRange(), n;
    while ((n = w.nextNode())) {
      r.selectNodeContents(n);
      var rs = r.getClientRects();
      for (var i = 0; i < rs.length; i++) {
        if (rs[i].width > 1) {
          out.push([rs[i].left - p.left - 6, rs[i].top - p.top - 6, rs[i].right - p.left + 6, rs[i].bottom - p.top + 6]);
        }
      }
    }
    page.querySelectorAll('input, button, .badge, canvas, .pcard, .pat-card, .exp-card, .skill-card, .sec-head').forEach(function (e) {
      if (e.closest('.cm-layer')) return;
      var b = e.getBoundingClientRect();
      if (b.width) out.push([b.left - p.left - 2, b.top - p.top - 2, b.right - p.left + 2, b.bottom - p.top + 2]);
    });
    blockers = out;
  }

  function hits(x0, y0, x1, y1) {
    for (var i = 0; i < blockers.length; i++) {
      var b = blockers[i];
      if (b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0) return true;
    }
    return false;
  }

  function rectOf(el) {
    var r = el.getBoundingClientRect(), p = pr();
    return { l: r.left - p.left, t: r.top - p.top, r: r.right - p.left, b: r.bottom - p.top, w: r.width, h: r.height };
  }

  function picSize(c) {
    var pic = PIC[c.pic], h = baseH() * c.scale;
    return pic.gaze ? { w: h, h: h } : { w: (pic.w / 560) * h, h: (pic.h / 560) * h };
  }

  function place(c) {
    var els = document.querySelectorAll(c.sel);
    for (var i = 0; i < els.length; i++) {
      var res = placeOne(c, els[i]);
      if (res) return res;
    }
    return null;
  }

  function placeOne(c, el) {
    var R = rectOf(el), sz = picSize(c), vw = innerWidth;
    if (R.w < 40) return null;

    if (c.kind === 'rise') {
      var showH = sz.h * c.show;
      for (var i = 0; i < c.fx.length; i++) {
        var x = R.l + R.w * c.fx[i];
        var box = { l: x - sz.w / 2, t: R.t - showH, w: sz.w, h: showH };
        if (box.l < 8 || box.l + box.w > vw - 8) continue;
        if (!hits(box.l + sz.w * 0.14, box.t, box.l + box.w - sz.w * 0.14, box.t + box.h - 6)) {
          return { box: box, axis: 'y', dist: showH, el: el, ref: R };
        }
      }
      return null;
    }

    if (c.kind === 'sit') {
      var seatY = sz.h * c.seat;
      for (var j = 0; j < c.fx.length; j++) {
        var sx = R.l + R.w * c.fx[j];
        var sbox = { l: sx - sz.w / 2, t: R.t - seatY, w: sz.w, h: sz.h };
        if (sbox.l < 8 || sbox.l + sbox.w > vw - 8) continue;
        if (!hits(sbox.l + sz.w * 0.15, sbox.t, sbox.l + sbox.w - sz.w * 0.15, R.t - 6)) {
          return { box: sbox, axis: 'y', dist: seatY * 0.45, fade: true, front: true, el: el, ref: R };
        }
      }
      return null;
    }

    if (c.kind === 'border') {
      if (vw < 1180) return null;
      var showW = sz.w * 0.72;
      var by = R.t + R.h * c.at - sz.h * 0.5;
      var bbox = { l: vw - showW, t: by, w: showW, h: sz.h };
      if (hits(bbox.l + 6, bbox.t + 6, bbox.l + bbox.w, bbox.t + bbox.h - 6)) return null;
      return { box: bbox, axis: 'x', dist: showW, el: el, ref: R };
    }
    return null;
  }

  var items = [];
  function build() {
    layer.innerHTML = '';
    items = [];
    collect();
    CAMEOS.forEach(function (c) {
      var p = place(c);
      if (!p) return;
      var pic = PIC[c.pic];
      var wrap = document.createElement('div');
      wrap.className = 'cm-clip' + (p.front ? ' cm-front' : '');
      wrap.style.cssText = 'left:' + p.box.l + 'px;top:' + p.box.t + 'px;width:' + p.box.w + 'px;height:' + p.box.h + 'px;perspective:520px;';
      var node;
      if (pic.gaze) {
        node = document.createElement('canvas');
        node.width = ATLAS_TILE;
        node.height = ATLAS_TILE;
        node.style.cssText = 'display:block;width:100%;height:auto;will-change:transform,opacity;filter:drop-shadow(0 6px 10px rgba(16,25,43,.22));';
      } else {
        node = document.createElement('img');
        node.src = pic.src;
        node.alt = '';
        node.loading = 'lazy';
        node.decoding = 'async';
      }
      wrap.appendChild(node);
      layer.appendChild(wrap);
      items.push({ c: c, p: p, wrap: wrap, img: node, gaze: !!pic.gaze, gx: 0, gy: 0, frame: -1, cur: c.landing ? 0.94 : 0, target: c.landing ? 0.98 : 0 });
    });
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function updateTargets() {
    var vh = innerHeight, sy = scrollY;
    items.forEach(function (it) {
      var r = it.p.el.getBoundingClientRect();
      if (it.c.landing) {
        it.target = sy < 200 ? clamp01(0.96 + sy / 400) : clamp01(1 - (sy - 200) / 260);
      } else {
        it.target = (r.top < vh * 0.94 && r.bottom > vh * 0.04) ? 1 : 0;
      }
      if (reduce) it.cur = it.target;
    });
  }

  var ptrX = innerWidth * 0.5, ptrY = innerHeight * 0.4, hasPtr = false;
  if (!reduce) {
    addEventListener('pointermove', function (e) {
      ptrX = e.clientX; ptrY = e.clientY; hasPtr = true;
      kick();
    }, { passive: true });
  }

  function drawGazeCrisp(it, gx, gy) {
    if (!atlasReady) return;
    var col = gx < -0.26 ? 0 : gx > 0.26 ? 2 : 1;
    var row = gy < -0.26 ? 0 : gy > 0.26 ? 2 : 1;
    var idx = row * 3 + col;
    if (idx === it.frame) return;
    it.frame = idx;
    var ctx = it.img.getContext('2d');
    ctx.clearRect(0, 0, ATLAS_TILE, ATLAS_TILE);
    ctx.drawImage(atlasImg, col * ATLAS_TILE + 2, row * ATLAS_TILE + 2, ATLAS_TILE - 4, ATLAS_TILE - 4, 0, 0, ATLAS_TILE, ATLAS_TILE);
  }

  var raf = 0;
  function tick() {
    raf = 0;
    updateTargets();
    var moving = false;
    items.forEach(function (it) {
      var d = it.target - it.cur;
      if (Math.abs(d) > 0.004) {
        it.cur += d * 0.14;
        moving = true;
      } else {
        it.cur = it.target;
      }

      var targetGx = 0, targetGy = 0;
      var targetRx = 0, targetRy = 0;
      if (hasPtr && it.cur > 0.08 && !reduce) {
        var b = it.wrap.getBoundingClientRect();
        if (b.bottom > -80 && b.top < innerHeight + 80) {
          var cx = b.left + b.width * 0.5, cy = b.top + b.height * 0.4;
          var dx = ptrX - cx, dy = ptrY - cy;
          targetGx = Math.tanh(dx / 240);
          targetGy = Math.tanh(dy / 220);
          targetRy = targetGx * 16;
          targetRx = -targetGy * 9;
        }
      }

      it.gx += (targetGx - it.gx) * 0.12;
      it.gy += (targetGy - it.gy) * 0.12;
      if (it.gaze) drawGazeCrisp(it, it.gx, it.gy);

      it.rx = (it.rx || 0) + (targetRx - (it.rx || 0)) * 0.12;
      it.ry = (it.ry || 0) + (targetRy - (it.ry || 0)) * 0.12;
      if (
        Math.abs(targetGx - it.gx) > 0.005 ||
        Math.abs(targetGy - it.gy) > 0.005 ||
        Math.abs(targetRy - it.ry) > 0.04 ||
        Math.abs(targetRx - it.rx) > 0.04
      ) moving = true;

      var off = (1 - it.cur) * it.p.dist;
      var tx = it.p.axis === 'x' ? off.toFixed(1) + 'px,0,0' : '0,' + off.toFixed(1) + 'px,0';
      it.img.style.transformOrigin = '50% 80%';
      it.img.style.transform = 'perspective(520px) translate3d(' + tx + ') rotateY(' + it.ry.toFixed(2) + 'deg) rotateX(' + it.rx.toFixed(2) + 'deg)';
      it.img.style.opacity = it.p.fade ? it.cur.toFixed(2) : (it.cur > 0.02 ? '1' : '0');
    });
    if (moving && !reduce) raf = requestAnimationFrame(tick);
  }

  function kick() {
    if (!raf) raf = requestAnimationFrame(tick);
  }

  var hidden = false;
  try { hidden = localStorage.getItem('ag_cameo_hide') === '1'; } catch (e) {}
  function syncToggle() {
    layer.style.display = hidden ? 'none' : '';
    toggle.textContent = hidden ? 'Show Bitmoji Guide' : 'Hide Bitmoji Guide';
  }
  toggle.addEventListener('click', function () {
    hidden = !hidden;
    try { localStorage.setItem('ag_cameo_hide', hidden ? '1' : '0'); } catch (e) {}
    syncToggle();
  });

  function init() {
    syncToggle();
    build();
    kick();
  }

  addEventListener('scroll', kick, { passive: true });
  var rt = 0;
  addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { build(); kick(); }, 160);
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 120); });
  } else {
    setTimeout(init, 120);
  }
})();
