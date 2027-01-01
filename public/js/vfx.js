/* Nook v9c · Canvas VFX (full-bleed)
 *  · Ambient       : 아주 미세한 빛 알갱이 (배경 위를 천천히 떠다님)
 *  · ShinsalField  : 보유 신살의 효과를 화면 전체에 흩날리게 (상자 없이)
 *  · fit / pentagon 그리기 보조
 */
(function (global) {
  'use strict';
  var TAU = Math.PI * 2;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function hsla(h, s, l, a) { return 'hsla(' + h + ',' + s + '%,' + l + '%,' + a + ')'; }
  function fit(cv) {
    var dpr = Math.min(2, global.devicePixelRatio || 1);
    var r = cv.getBoundingClientRect();
    var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g: g, w: w, h: h };
  }

  /* =========================================================
     Ambient · 미세한 빛 알갱이
     ========================================================= */
  function Ambient(cv, opts) {
    opts = opts || {};
    this.cv = cv; this.on = false; this.raf = 0; this.last = 0;
    this.hue = opts.hue === undefined ? 42 : opts.hue;
    this.sat = opts.sat === undefined ? 48 : opts.sat;
    this.light = opts.light === undefined ? 88 : opts.light;
    this.n = opts.n || 26;
    this.alpha = opts.alpha === undefined ? 0.42 : opts.alpha;
    this.motes = [];
    for (var i = 0; i < this.n; i++) {
      this.motes.push({ x: Math.random(), y: Math.random(), r: rnd(0.7, 1.9), ph: rnd(0, TAU), tw: rnd(0.35, 0.9), a: rnd(0.3, 0.85), vy: rnd(0.006, 0.02), vx: rnd(-0.006, 0.006) });
    }
    this._loop = this._loop.bind(this);
  }
  Ambient.prototype.start = function () { if (this.on) return; this.on = true; this._paused = false; this.last = performance.now(); this.raf = requestAnimationFrame(this._loop); };
  Ambient.prototype.stop = function () { this.on = false; this._paused = false; cancelAnimationFrame(this.raf); };
  Ambient.prototype.pause = function () { if (!this.on || this._paused) return; this._paused = true; cancelAnimationFrame(this.raf); };
  Ambient.prototype.resume = function () { if (!this.on || !this._paused) return; this._paused = false; this.last = performance.now(); this.raf = requestAnimationFrame(this._loop); };
  Ambient.prototype._loop = function () {
    if (!this.on || this._paused) return;
    var now = performance.now();
    if (!this._f || now - this._fT > 800) { this._f = fit(this.cv); this._fT = now; }
    var f = this._f, g = f.g, w = f.w, h = f.h;
    var dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    var t = now / 1000;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.motes.length; i++) {
      var m = this.motes[i];
      m.y -= m.vy * dt * 0.55; m.x += (m.vx + Math.sin(t * 0.25 + m.ph) * 0.004) * dt;
      if (m.y < -0.04) { m.y = 1.04; m.x = Math.random(); }
      if (m.x < -0.04) m.x = 1.04; if (m.x > 1.04) m.x = -0.04;
      var a = m.a * this.alpha * (0.45 + 0.55 * Math.abs(Math.sin(t * m.tw + m.ph)));
      var px = m.x * w, py = m.y * h, rr = m.r * 3.6;
      var rg = g.createRadialGradient(px, py, 0, px, py, rr);
      rg.addColorStop(0, hsla(this.hue, this.sat, this.light, a.toFixed(3)));
      rg.addColorStop(0.45, hsla(this.hue, this.sat, this.light, (a * 0.35).toFixed(3)));
      rg.addColorStop(1, hsla(this.hue, this.sat, this.light, 0));
      g.fillStyle = rg; g.beginPath(); g.arc(px, py, rr, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    this.raf = requestAnimationFrame(this._loop);
  };

  /* =========================================================
     ShinsalField · 신살 11종 전체 화면 효과
     ========================================================= */
  var KIND = {
    dohwa:    { t: 'petal', hue: [338, 352], n: 46, vy: [0.014, 0.034], vx: [-0.014, 0.018], size: [3.4, 7.8], alpha: [0.34, 0.9], sway: 0.05 },
    yeokma:   { t: 'streak', hue: [192, 212], n: 20, vy: [-0.006, 0.006], vx: [0.16, 0.4], size: [20, 90], alpha: [0.16, 0.55] },
    hwagae:   { t: 'dot', hue: [244, 276], n: 44, vy: [-0.014, 0.004], vx: [-0.01, 0.01], size: [0.8, 2.4], alpha: [0.2, 0.7] },
    baekho:   { t: 'bolt', hue: [204, 218], n: 26, vy: [-0.03, 0.02], vx: [-0.03, 0.03], size: [0.8, 2.0], alpha: [0.25, 0.9] },
    hongyeom: { t: 'ember', hue: [6, 30], n: 54, vy: [-0.07, -0.024], vx: [-0.012, 0.012], size: [1.2, 3.2], alpha: [0.3, 0.9] },
    gwimun:   { t: 'dot', hue: [274, 300], n: 36, vy: [-0.02, 0.008], vx: [-0.012, 0.012], size: [0.8, 2.2], alpha: [0.2, 0.65] },
    cheoneul: { t: 'dot', hue: [40, 52], n: 50, vy: [-0.03, -0.006], vx: [-0.008, 0.008], size: [0.9, 2.6], alpha: [0.25, 0.8] },
    jangseong:{ t: 'dot', hue: [36, 48], n: 48, vy: [-0.06, -0.02], vx: [-0.01, 0.01], size: [0.9, 2.5], alpha: [0.25, 0.85] },
    gwaegang: { t: 'shard', hue: [190, 206], n: 30, vy: [0.02, 0.05], vx: [-0.03, 0.03], size: [4, 11], alpha: [0.25, 0.7] },
    munchang: { t: 'glyph', hue: [160, 182], n: 22, vy: [-0.034, -0.012], vx: [-0.006, 0.006], size: [7, 20], alpha: [0.18, 0.5] },
    wonjin:   { t: 'dot', hue: [286, 312], n: 36, vy: [-0.02, 0.008], vx: [-0.014, 0.014], size: [0.8, 2.2], alpha: [0.2, 0.62] }
  };
  var ALIAS = { petals: 'dohwa', wind: 'yeokma', nebula: 'hwagae', lightning: 'baekho', flame: 'hongyeom', rift: 'gwimun', halo: 'cheoneul', crown: 'jangseong', frost: 'gwaegang', ink: 'munchang', dusk: 'wonjin' };

  function ShinsalField(cv, opts) {
    opts = opts || {};
    this.cv = cv; this.on = false; this.raf = 0; this.id = null; this.parts = []; this.last = 0; this.t0 = 0;
    this.intensity = opts.intensity === undefined ? 1 : opts.intensity;
    this.glowX = opts.glowX === undefined ? 0.5 : opts.glowX;
    this.glowY = opts.glowY === undefined ? 0.34 : opts.glowY;
    this._loop = this._loop.bind(this);
  }
  ShinsalField.prototype.play = function (id) {
    var k = ALIAS[id] || id; if (!KIND[k]) k = 'cheoneul';
    if (this.id !== k) { this.id = k; this._init(KIND[k]); }
    if (!this.on) { this.on = true; this._paused = false; this._f = null; this.last = performance.now(); this.t0 = performance.now() / 1000; this.raf = requestAnimationFrame(this._loop); }
  };
  ShinsalField.prototype.stop = function () {
    this.on = false; this._paused = false; cancelAnimationFrame(this.raf); this.id = null; this.parts = [];
    var f = fit(this.cv); f.g.clearRect(0, 0, f.w, f.h);
  };
  ShinsalField.prototype.pause = function () { if (!this.on || this._paused) return; this._paused = true; cancelAnimationFrame(this.raf); };
  ShinsalField.prototype.resume = function () { if (!this.on || !this._paused) return; this._paused = false; this.last = performance.now(); this.raf = requestAnimationFrame(this._loop); };
  ShinsalField.prototype._init = function (K) {
    this.parts = []; this.bolts = [];
    var n = Math.round(K.n * this.intensity);
    for (var i = 0; i < n; i++) {
      this.parts.push(this._mk(K, true));
    }
  };
  ShinsalField.prototype._mk = function (K, spread) {
    var z = rnd(0.25, 1);
    return {
      x: Math.random(), y: spread ? Math.random() : (K.vy[0] < 0 ? 1.05 : -0.05),
      vx: rnd(K.vx[0], K.vx[1]), vy: rnd(K.vy[0], K.vy[1]),
      size: rnd(K.size[0], K.size[1]) * (0.6 + 0.55 * z),
      hue: rnd(K.hue[0], K.hue[1]), alpha: rnd(K.alpha[0], K.alpha[1]) * (0.55 + 0.45 * z),
      rot: rnd(0, TAU), vr: rnd(-1.3, 1.3), ph: rnd(0, TAU), z: z,
      len: K.t === 'streak' ? rnd(K.size[0], K.size[1]) * (0.5 + 0.7 * z) : 0
    };
  };
  ShinsalField.prototype._loop = function () {
    if (!this.on || this._paused) return;
    var now = performance.now();
    if (!this._f || now - this._fT > 800) { this._f = fit(this.cv); this._fT = now; }
    var f = this._f, g = f.g, w = f.w, h = f.h;
    var dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    var t = now / 1000 - this.t0;
    var K = KIND[this.id];
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    var i, p;

    // 아주 옅은 은은한 빛무리 (상자처럼 보이지 않게 화면 절반 크기로)
    if (this.id === 'dohwa') {
      var rg0 = g.createRadialGradient(w * this.glowX, h * 0.4, 0, w * this.glowX, h * 0.4, Math.max(w, h) * 0.72);
      rg0.addColorStop(0, hsla(340, 80, 72, 0.085)); rg0.addColorStop(0.55, hsla(338, 75, 60, 0.030)); rg0.addColorStop(1, hsla(335, 70, 55, 0));
      g.fillStyle = rg0; g.fillRect(0, 0, w, h);
    } else if (this.id === 'jangseong' || this.id === 'cheoneul') {
      var rg1 = g.createRadialGradient(w * this.glowX, h * this.glowY, 0, w * this.glowX, h * this.glowY, Math.max(w, h) * 0.7);
      rg1.addColorStop(0, hsla(K.hue[0] + 6, 80, 74, 0.075)); rg1.addColorStop(1, hsla(K.hue[0], 75, 60, 0));
      g.fillStyle = rg1; g.fillRect(0, 0, w, h);
    }

    if (K.t === 'petal') {
      // 먼 꽃잎은 작고 옅게, 가까운 꽃잎은 또렷하게 · 두 겹 (canvas blur 필터는 쓰지 않는다: 소프트웨어 래스터에서 프레임이 250ms까지 튄다)
      for (var layer = 0; layer < 2; layer++) {
        var far = layer === 0;
        for (i = 0; i < this.parts.length; i++) {
          p = this.parts[i];
          if (far ? p.z >= 0.52 : p.z < 0.52) continue;
          p.x += (p.vx + Math.sin(t * 0.5 + p.ph) * 0.008) * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt * 0.6;
          if (p.y > 1.06) { p.y = -0.06; p.x = Math.random(); }
          if (p.x < -0.06) p.x = 1.06; if (p.x > 1.06) p.x = -0.06;
          var px = p.x * w, py = p.y * h + Math.sin(t * 0.7 + p.ph) * 5;
          var sz = p.size * (far ? 0.72 : 1);
          g.save(); g.translate(px, py); g.rotate(p.rot + Math.sin(t * 0.9 + p.ph) * 0.45 + Math.PI / 2);
          g.fillStyle = hsla(p.hue, 78, 72, (far ? p.alpha * 0.30 : p.alpha).toFixed(3));
          g.beginPath(); g.moveTo(0, -sz); g.bezierCurveTo(sz * 0.95, -sz * 0.55, sz * 0.72, sz * 0.72, 0, sz); g.bezierCurveTo(-sz * 0.72, sz * 0.72, -sz * 0.95, -sz * 0.55, 0, -sz); g.fill();
          if (!far) {
            g.fillStyle = hsla(348, 100, 93, (p.alpha * 0.42).toFixed(3));
            g.beginPath(); g.ellipse(0, -sz * 0.1, sz * 0.24, sz * 0.52, 0, 0, TAU); g.fill();
          }
          g.restore();
        }
      }
    } else if (K.t === 'dot' || K.t === 'ember') {
      for (i = 0; i < this.parts.length; i++) {
        p = this.parts[i];
        p.x += (p.vx + Math.sin(t * 0.4 + p.ph) * 0.006) * dt; p.y += p.vy * dt;
        if (p.y < -0.06) { p.y = 1.06; p.x = Math.random(); }
        if (p.y > 1.06) { p.y = -0.06; p.x = Math.random(); }
        if (p.x < -0.05) p.x = 1.05; if (p.x > 1.05) p.x = -0.05;
        var tw = 0.55 + 0.45 * Math.sin(t * 1.2 + p.ph);
        var a = p.alpha * tw; var rr2 = p.size * (K.t === 'ember' ? 5.2 : 4.4);
        var dg = g.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, rr2);
        dg.addColorStop(0, hsla(p.hue + 8, 95, 86, a.toFixed(3))); dg.addColorStop(0.4, hsla(p.hue, 90, 68, (a * 0.5).toFixed(3))); dg.addColorStop(1, hsla(p.hue, 85, 60, 0));
        g.fillStyle = dg; g.beginPath(); g.arc(p.x * w, p.y * h, rr2, 0, TAU); g.fill();
      }
    } else if (K.t === 'streak') {
      for (i = 0; i < this.parts.length; i++) {
        p = this.parts[i];
        p.x += p.vx * dt; p.y += (p.vy + Math.sin(t * 0.8 + p.ph) * 0.03) * dt;
        if (p.x > 1.25) { p.x = -0.25; p.y = Math.random(); }
        var x1 = p.x * w, y1 = p.y * h, x2 = x1 - p.len, y2 = y1 - p.vy * p.len * 1.2;
        var sg = g.createLinearGradient(x1, y1, x2, y2);
        sg.addColorStop(0, hsla(p.hue, 92, 88, p.alpha * 0.9)); sg.addColorStop(1, hsla(p.hue, 90, 70, 0));
        g.strokeStyle = sg; g.lineWidth = 1 + p.z * 1.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      }
    } else if (K.t === 'shard') {
      for (i = 0; i < this.parts.length; i++) {
        p = this.parts[i];
        p.x += (p.vx + Math.sin(t * 0.6 + p.ph) * 0.01) * dt; p.y += p.vy * dt; p.rot += p.vr * dt * 0.4;
        if (p.y > 1.06) { p.y = -0.06; p.x = Math.random(); }
        var sx = p.x * w, sy = p.y * h, sl = p.size * 0.9;
        g.save(); g.translate(sx, sy); g.rotate(p.rot + 0.5);
        g.fillStyle = hsla(p.hue, 55, 90, p.alpha.toFixed(3));
        g.beginPath(); g.moveTo(-sl, 0); g.lineTo(0, -1.5); g.lineTo(sl, 0); g.lineTo(0, 1.5); g.closePath(); g.fill(); g.restore();
      }
    } else if (K.t === 'glyph') {
      for (i = 0; i < this.parts.length; i++) {
        p = this.parts[i];
        p.x += (p.vx + Math.sin(t * 0.5 + p.ph) * 0.004) * dt; p.y += p.vy * dt; p.rot += p.vr * dt * 0.15;
        if (p.y < -0.08) { p.y = 1.08; p.x = Math.random(); }
        var gx = p.x * w, gy = p.y * h, gs = p.size;
        g.save(); g.translate(gx, gy); g.rotate(p.rot);
        g.strokeStyle = hsla(p.hue, 70, 82, p.alpha.toFixed(3)); g.lineWidth = 1.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-gs / 2, -gs * 0.22); g.lineTo(gs / 2, -gs * 0.22);
        g.moveTo(0, -gs * 0.5); g.lineTo(0, gs * 0.5);
        g.moveTo(-gs * 0.32, gs * 0.6); g.lineTo(gs * 0.32, gs * 0.6); g.stroke();
        g.restore();
      }
    } else if (K.t === 'bolt') {
      // 가끔씩 아주 가늘게 스치는 은빛 번개 + 잔불티
      if (!this.bolts) this.bolts = [];
      if (t - (this._lastBolt === undefined ? -9 : this._lastBolt) > 3.4) {
        this._lastBolt = t;
        var x0 = rnd(0.15, 0.85) * w, y0 = -10, y1 = rnd(0.34, 0.62) * h, pts = [[x0, y0]];
        var seg = 9, cx0 = x0, cy0 = y0, dy = (y1 - y0) / seg;
        for (var s = 1; s <= seg; s++) { cx0 += rnd(-0.11, 0.11) * w; cy0 += dy; pts.push([cx0, cy0]); }
        this.bolts.push({ pts: pts, t0: t });
      }
      for (var bi = this.bolts.length - 1; bi >= 0; bi--) {
        var b = this.bolts[bi], age = t - b.t0;
        if (age > 0.5) { this.bolts.splice(bi, 1); continue; }
        var fade = Math.max(0, 1 - age / 0.5);
        g.strokeStyle = hsla(210, 60, 92, (0.75 * fade).toFixed(3)); g.lineWidth = 1.3; g.lineJoin = 'round';
        g.beginPath(); b.pts.forEach(function (pt, k) { if (k === 0) g.moveTo(pt[0], pt[1]); else g.lineTo(pt[0], pt[1]); }); g.stroke();
        g.strokeStyle = hsla(214, 80, 80, (0.25 * fade).toFixed(3)); g.lineWidth = 5; g.stroke();
      }
      for (i = 0; i < this.parts.length; i++) {
        p = this.parts[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y < -0.03) p.y = 1.03; if (p.y > 1.03) p.y = -0.03; if (p.x < 0) p.x = 1; if (p.x > 1) p.x = 0;
        var btw = 0.5 + 0.5 * Math.sin(t * 2.2 + p.ph);
        var br = p.size * 4.2; var bg2 = g.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, br);
        bg2.addColorStop(0, hsla(p.hue, 80, 92, (p.alpha * btw).toFixed(3))); bg2.addColorStop(1, hsla(p.hue, 80, 75, 0));
        g.fillStyle = bg2; g.beginPath(); g.arc(p.x * w, p.y * h, br, 0, TAU); g.fill();
      }
    }
    g.globalCompositeOperation = 'source-over';
    this.raf = requestAnimationFrame(this._loop);
  };

  /* =========================================================
     오행 오각형 (미니멀 선 그래프)
     ========================================================= */
  function drawPentagon(cv, elems, counts, opts) {
    opts = opts || {};
    var f = fit(cv), g = f.g, w = f.w, h = f.h;
    g.clearRect(0, 0, w, h);
    var stroke = opts.stroke || 'rgba(244,241,232,0.9)';
    var grid = opts.grid || 'rgba(244,241,232,0.16)';
    var fill = opts.fill || 'rgba(244,241,232,0.075)';
    var label = opts.label || 'rgba(244,241,232,0.72)';
    var font = opts.font || '500 11px "Pretendard Variable","Noto Sans CJK KR",sans-serif';
    var cx = w / 2, cy = h / 2 + 2;
    var R = Math.min(w * 0.30, h * 0.335);
    var maxC = Math.max.apply(null, elems.map(function (e) { return counts[e]; })) || 1;
    var i, e, ang;
    g.lineWidth = 1;
    for (var ring = 1; ring <= 4; ring++) {
      g.strokeStyle = grid; g.beginPath();
      for (e = 0; e < 5; e++) {
        ang = -Math.PI / 2 + e * TAU / 5; var rr = R * ring / 4;
        var x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr;
        if (e === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.stroke();
    }
    for (e = 0; e < 5; e++) {
      ang = -Math.PI / 2 + e * TAU / 5;
      g.strokeStyle = grid; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); g.stroke();
    }
    g.beginPath();
    for (e = 0; e < 5; e++) {
      ang = -Math.PI / 2 + e * TAU / 5; var r3 = R * (0.14 + 0.86 * counts[elems[e]] / maxC);
      var px = cx + Math.cos(ang) * r3, py = cy + Math.sin(ang) * r3;
      if (e === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fillStyle = fill; g.fill();
    g.strokeStyle = stroke; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke();
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (e = 0; e < 5; e++) {
      ang = -Math.PI / 2 + e * TAU / 5; var r4 = R * (0.14 + 0.86 * counts[elems[e]] / maxC);
      var vx = cx + Math.cos(ang) * r4, vy = cy + Math.sin(ang) * r4;
      g.fillStyle = stroke; g.beginPath(); g.arc(vx, vy, 2.4, 0, TAU); g.fill();
      g.fillStyle = label;
      var gapX = opts.labelGapX === undefined ? 24 : opts.labelGapX;
      var gapY = opts.labelGapY === undefined ? 20 : opts.labelGapY;
      var lx = cx + Math.cos(ang) * (R + gapX), ly = cy + Math.sin(ang) * (R + gapY);
      g.fillText(elems[e] + ' ' + counts[elems[e]], lx, ly);
    }
  }

  global.Nook9Vfx = { Ambient: Ambient, ShinsalField: ShinsalField, drawPentagon: drawPentagon, fit: fit, KIND: KIND };
})(window);
