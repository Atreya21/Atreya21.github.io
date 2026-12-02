/* Atreya Ghoshal — Scroll-driven 3D Bitmoji Cameos
   Each pose pops out from behind a card/section edge or peeks in from the screen border,
   driven smoothly by scroll position with automatic text-collision avoidance and a toggle. */
(function () {
  'use strict';
  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function baseH() {
    var w = innerWidth;
    return w <= 700 ? 132 : w < 1200 ? 186 : 218;
  }

  var PIC = {
    thumbs:   { src: 'assets/cameo_peek_thumbs.png', w: 513, h: 560 },
    thinking: { src: 'assets/cameo_thinking.png',    w: 439, h: 560 },
    laptop:   { src: 'assets/cameo_laptop.png',      w: 463, h: 560 },
    sit:      { src: 'assets/cameo_sit.png',         w: 280, h: 560 },
    wave:     { src: 'assets/cameo_wave.png',        w: 406, h: 560 },
    folder:   { src: 'assets/cameo_folder.png',      w: 375, h: 560 }
  };

  var CAMEOS = [
    { id: 'hero-sandbox', sel: '#sandbox-win', kind: 'rise', pic: 'thumbs', fx: [0.84, 0.76, 0.22], show: 0.88, scale: 1.04, landing: true },
    { id: 'terminal', sel: '#terminal .win', kind: 'rise', pic: 'thinking', fx: [0.86, 0.78, 0.65], show: 0.68, scale: 0.95 },
    { id: 'work-slot', sel: '.pslot .pslot-sill', kind: 'rise', pic: 'laptop', fx: [0.5], show: 0.88, scale: 1.08, stay: true },
    { id: 'experience', sel: '#experience .exp-grid > .exp-card:nth-child(2)', kind: 'border', side: 'right', pic: 'wave', at: 0.45, scale: 0.96 },
    { id: 'sit', sel: '#patents .pat-card, #skills .skill-card, #contact .contact-card', kind: 'sit', pic: 'sit', fx: [0.92, 0.88, 0.1], seat: 0.56, scale: 0.84 },
    { id: 'contact', sel: '#contact .contact-head h2', kind: 'beside', pic: 'folder', scale: 1.05 }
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
    return { w: (pic.w / 560) * h, h: (pic.h / 560) * h };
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
        if (!hits(box.l + sz.w * 0.14, box.t, box.l + box.w - sz.w * 0.14, box.t + box.h - 4)) {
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
        if (!hits(sbox.l + sz.w * 0.15, sbox.t, sbox.l + sbox.w - sz.w * 0.15, R.t - 4)) {
          return { box: sbox, axis: 'y', dist: seatY * 0.45, fade: true, front: true, el: el, ref: R };
        }
      }
      return null;
    }

    if (c.kind === 'border') {
      var showW = sz.w * 0.72;
      var by = R.t + R.h * c.at - sz.h * 0.5;
      var bbox = { l: vw - showW, t: by, w: showW, h: sz.h };
      if (vw < 760) return null;
      if (hits(bbox.l + 8, bbox.t + 8, bbox.l + bbox.w, bbox.t + bbox.h - 8)) return null;
      return { box: bbox, axis: 'x', dist: showW, el: el, ref: R };
    }

    if (c.kind === 'beside') {
      var cx = R.r + 24;
      if (cx + sz.w > vw - 12) return null;
      var cbox = { l: cx, t: R.b - sz.h + 12, w: sz.w, h: sz.h };
      if (hits(cbox.l, cbox.t, cbox.l + cbox.w, cbox.t + cbox.h)) return null;
      return { box: cbox, axis: 'y', dist: 20, fade: true, el: el, ref: R };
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
      var wrap = document.createElement('div');
      wrap.className = 'cm-clip' + (p.front ? ' cm-front' : '');
      wrap.style.cssText = 'left:' + p.box.l + 'px;top:' + p.box.t + 'px;width:' + p.box.w + 'px;height:' + p.box.h + 'px;';
      var img = document.createElement('img');
      img.src = PIC[c.pic].src;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      wrap.appendChild(img);
      layer.appendChild(wrap);
      items.push({ c: c, p: p, wrap: wrap, img: img, cur: c.landing ? 0.92 : 0, target: c.landing ? 0.96 : 0 });
    });
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function updateTargets() {
    var vh = innerHeight, sy = scrollY;
    items.forEach(function (it) {
      var r = it.p.el.getBoundingClientRect();
      if (it.c.landing) {
        it.target = sy < 180 ? clamp01(0.96 + sy / 400) : clamp01(1 - (sy - 180) / 260);
      } else if (it.c.stay) {
        it.target = r.top < vh * 0.92 && r.bottom > vh * 0.05 ? 1 : 0;
      } else {
        var mid = r.top + r.height * 0.35;
        var enter = clamp01((vh * 0.96 - mid) / (vh * 0.35));
        var leave = clamp01((mid + r.height * 0.4) / (vh * 0.25));
        it.target = Math.min(enter, leave);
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

      var targetRx = 0, targetRy = 0, targetRz = 0, targetLx = 0, targetLy = 0;
      if (hasPtr && it.cur > 0.1 && !reduce) {
        var b = it.wrap.getBoundingClientRect();
        if (b.bottom > -60 && b.top < innerHeight + 60) {
          var cx = b.left + b.width * 0.5, cy = b.top + b.height * 0.32;
          var dx = ptrX - cx, dy = ptrY - cy;
          var dist = Math.hypot(dx, dy);
          var prox = Math.max(0.25, 1 - dist / 620);
          var nx = Math.max(-1, Math.min(1, dx / 260));
          var ny = Math.max(-1, Math.min(1, dy / 240));
          targetRy = nx * 24 * prox;
          targetRx = -ny * 12 * prox;
          targetRz = nx * 6 * prox;
          targetLx = nx * 10 * prox;
          targetLy = ny * 5 * prox;
        }
      }
      it.rx = (it.rx || 0) + (targetRx - (it.rx || 0)) * 0.2;
      it.ry = (it.ry || 0) + (targetRy - (it.ry || 0)) * 0.2;
      it.rz = (it.rz || 0) + (targetRz - (it.rz || 0)) * 0.2;
      it.lx = (it.lx || 0) + (targetLx - (it.lx || 0)) * 0.2;
      it.ly = (it.ly || 0) + (targetLy - (it.ly || 0)) * 0.2;
      if (Math.abs(targetRy - it.ry) > 0.05 || Math.abs(targetRx - it.rx) > 0.05 || Math.abs(targetLx - it.lx) > 0.05) moving = true;

      var off = (1 - it.cur) * it.p.dist;
      var tx = (it.p.axis === 'x' ? off + it.lx : it.lx).toFixed(1) + 'px,' + (it.p.axis === 'x' ? it.ly : off + it.ly).toFixed(1) + 'px,0';
      it.img.style.transformOrigin = '50% 65%';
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
