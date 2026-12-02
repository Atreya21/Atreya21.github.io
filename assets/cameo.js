/* Atreya Ghoshal — Scroll-driven 3D Bitmoji Cameos with Continuous Bilinear Gaze Tracking
   Peeking cameos use bilinear 4-frame blending across the 3x3 gaze atlas on <canvas>
   combined with smooth 3D perspective tilt/lean for fluid 360-degree cursor tracking. */
(function () {
  'use strict';
  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function baseH() {
    var w = innerWidth;
    return w <= 700 ? 132 : w < 1200 ? 186 : 218;
  }

  var ATLAS_SRC = 'assets/cameo_gaze_atlas.png?v=2';
  var ATLAS_TILE = 320;

  var PIC = {
    gaze:   { gaze: true, w: 320, h: 320 },
    sit:    { src: 'assets/cameo_sit.png',    w: 280, h: 560 },
    wave:   { src: 'assets/cameo_wave.png',   w: 406, h: 560 },
    folder: { src: 'assets/cameo_folder.png', w: 375, h: 560 }
  };

  var CAMEOS = [
    { id: 'hero-sandbox', sel: '#sandbox-win', kind: 'rise', pic: 'gaze', fx: [0.84, 0.76, 0.22], show: 0.94, scale: 0.92, landing: true },
    { id: 'terminal', sel: '#terminal .win', kind: 'rise', pic: 'gaze', fx: [0.86, 0.78, 0.65], show: 0.94, scale: 0.90 },
    { id: 'work-slot', sel: '.pslot .pslot-sill', kind: 'rise', pic: 'gaze', fx: [0.5], show: 0.96, scale: 0.98, stay: true },
    { id: 'experience', sel: '#experience .exp-grid > .exp-card:nth-child(2)', kind: 'border', side: 'right', pic: 'wave', at: 0.45, scale: 0.96 },
    { id: 'sit', sel: '#patents .pat-card, #skills .skill-card, #contact .contact-card', kind: 'sit', pic: 'sit', fx: [0.92, 0.88, 0.12], seat: 0.56, scale: 0.84 },
    { id: 'contact', sel: '#contact .contact-card', kind: 'rise', pic: 'folder', fx: [0.88, 0.78], show: 0.78, scale: 0.95 }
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
          out.push([rs[i].left - p.left - 4, rs[i].top - p.top - 4, rs[i].right - p.left + 4, rs[i].bottom - p.top + 4]);
        }
      }
    }
    page.querySelectorAll('input, button, .badge, canvas, .pcard, .pat-card, .exp-card').forEach(function (e) {
      if (e.closest('.cm-layer')) return;
      var b = e.getBoundingClientRect();
      if (b.width) out.push([b.left - p.left, b.top - p.top, b.right - p.left, b.bottom - p.top]);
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
    var ratio = pic.gaze ? 1 : (pic.w / 560);
    return pic.gaze ? { w: h, h: h } : { w: ratio * h, h: (pic.h / 560) * h };
  }

  function place(c) {
    var els = document.querySelectorAll(c.sel);
    for (var i = 0; i < els.length; i++) {
      var res = placeOne(c, els[i], false);
      if (res) return res;
    }
    if (els.length) return placeOne(c, els[0], true);
    return null;
  }

  function placeOne(c, el, ignoreHits) {
    var R = rectOf(el), sz = picSize(c), vw = innerWidth;
    if (R.w < 40) return null;

    if (c.kind === 'rise') {
      var showH = sz.h * c.show;
      for (var i = 0; i < c.fx.length; i++) {
        var x = R.l + R.w * c.fx[i];
        var box = { l: Math.max(8, Math.min(vw - sz.w - 8, x - sz.w / 2)), t: R.t - showH, w: sz.w, h: showH };
        if (ignoreHits || !hits(box.l + sz.w * 0.14, box.t, box.l + box.w - sz.w * 0.14, box.t + box.h - 4)) {
          return { box: box, axis: 'y', dist: showH, el: el, ref: R };
        }
      }
      return null;
    }

    if (c.kind === 'sit') {
      var seatY = sz.h * c.seat;
      for (var j = 0; j < c.fx.length; j++) {
        var sx = R.l + R.w * c.fx[j];
        var sbox = { l: Math.max(8, Math.min(vw - sz.w - 8, sx - sz.w / 2)), t: R.t - seatY, w: sz.w, h: sz.h };
        if (ignoreHits || !hits(sbox.l + sz.w * 0.15, sbox.t, sbox.l + sbox.w - sz.w * 0.15, R.t - 4)) {
          return { box: sbox, axis: 'y', dist: seatY * 0.45, fade: true, front: true, el: el, ref: R };
        }
      }
      return null;
    }

    if (c.kind === 'border') {
      if (vw < 700) return null;
      var showW = sz.w * 0.72;
      var by = R.t + R.h * c.at - sz.h * 0.5;
      var bbox = { l: vw - showW, t: by, w: showW, h: sz.h };
      if (ignoreHits || !hits(bbox.l + 8, bbox.t + 8, bbox.l + bbox.w, bbox.t + bbox.h - 8)) {
        return { box: bbox, axis: 'x', dist: showW, el: el, ref: R };
      }
      return null;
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
      items.push({ c: c, p: p, wrap: wrap, img: node, gaze: !!pic.gaze, gx: 0, gy: 0, lastGx: -9, lastGy: -9, cur: c.landing ? 0.94 : 0, target: c.landing ? 0.98 : 0 });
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

  function drawGazeSmooth(it, gx, gy) {
    if (!atlasReady) return;
    if (Math.abs(gx - it.lastGx) < 0.008 && Math.abs(gy - it.lastGy) < 0.008) return;
    it.lastGx = gx;
    it.lastGy = gy;

    var fx = Math.max(0, Math.min(2, gx + 1));
    var fy = Math.max(0, Math.min(2, gy + 1));
    var c0 = Math.min(1, Math.floor(fx));
    var r0 = Math.min(1, Math.floor(fy));
    var c1 = c0 + 1;
    var r1 = r0 + 1;
    var tx = fx - c0;
    var ty = fy - r0;

    var ctx = it.img.getContext('2d');
    ctx.clearRect(0, 0, ATLAS_TILE, ATLAS_TILE);
    var pads = [
      [c0, r0, (1 - tx) * (1 - ty)],
      [c1, r0, tx * (1 - ty)],
      [c0, r1, (1 - tx) * ty],
      [c1, r1, tx * ty]
    ];
    pads.forEach(function (p) {
      if (p[2] > 0.02) {
        ctx.globalAlpha = p[2];
        ctx.drawImage(atlasImg, p[0] * ATLAS_TILE + 2, p[1] * ATLAS_TILE + 2, ATLAS_TILE - 4, ATLAS_TILE - 4, 0, 0, ATLAS_TILE, ATLAS_TILE);
      }
    });
    ctx.globalAlpha = 1;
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
      var targetRx = 0, targetRy = 0, targetRz = 0, targetLx = 0, targetLy = 0;
      if (hasPtr && it.cur > 0.08 && !reduce) {
        var b = it.wrap.getBoundingClientRect();
        if (b.bottom > -80 && b.top < innerHeight + 80) {
          var cx = b.left + b.width * 0.5, cy = b.top + b.height * 0.35;
          var dx = ptrX - cx, dy = ptrY - cy;
          var dist = Math.hypot(dx, dy);
          var prox = Math.max(0.35, 1 - dist / 680);
          targetGx = Math.tanh(dx / 240);
          targetGy = Math.tanh(dy / 220);
          targetRy = targetGx * 22 * prox;
          targetRx = -targetGy * 12 * prox;
          targetRz = targetGx * 5 * prox;
          targetLx = targetGx * 11 * prox;
          targetLy = targetGy * 6 * prox;
        }
      }

      it.gx += (targetGx - it.gx) * 0.22;
      it.gy += (targetGy - it.gy) * 0.22;
      if (it.gaze) drawGazeSmooth(it, it.gx, it.gy);

      it.rx = (it.rx || 0) + (targetRx - (it.rx || 0)) * 0.22;
      it.ry = (it.ry || 0) + (targetRy - (it.ry || 0)) * 0.22;
      it.rz = (it.rz || 0) + (targetRz - (it.rz || 0)) * 0.22;
      it.lx = (it.lx || 0) + (targetLx - (it.lx || 0)) * 0.22;
      it.ly = (it.ly || 0) + (targetLy - (it.ly || 0)) * 0.22;
      if (
        Math.abs(targetGx - it.gx) > 0.006 ||
        Math.abs(targetGy - it.gy) > 0.006 ||
        Math.abs(targetRy - it.ry) > 0.05 ||
        Math.abs(targetRx - it.rx) > 0.05
      ) moving = true;

      var off = (1 - it.cur) * it.p.dist;
      var tx = (it.p.axis === 'x' ? off + it.lx : it.lx).toFixed(1) + 'px,' + (it.p.axis === 'x' ? it.ly : off + it.ly).toFixed(1) + 'px,0';
      it.img.style.transformOrigin = '50% 70%';
      it.img.style.transform = 'perspective(480px) translate3d(' + tx + ') rotateY(' + it.ry.toFixed(2) + 'deg) rotateX(' + it.rx.toFixed(2) + 'deg) rotate(' + it.rz.toFixed(2) + 'deg)';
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
