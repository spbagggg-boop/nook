/* Nook — 오행의 계절 · front-end app
 * 정적 프론트엔드 + 실시간 SSE 동접 (server.py)
 * AI 가짜 유저·봇·가짜 동접 수 없음: 서버에 실제로 연결된 세션만 센다.
 */
(function () {
  'use strict';

  var NS = window.NookSaju;   // public/saju-data.js — 2D·3D 공용 사주 엔진
  var TAU = Math.PI * 2;
  function $(id) { return document.getElementById(id); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var reduceMotion = false;
  try { reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  var ls = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, String(v)); } catch (e) {} }
  };
  var ss = {
    get: function (k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.sessionStorage.setItem(k, String(v)); } catch (e) {} }
  };

  /* =========================================================
     오행 다섯 쉼터
     anchors: 원화(1296×1728) 기준 정규화 좌표 — 다른 실제 접속자가 머무는 자리
     glows: 원화의 등불·빛이 숨 쉬는 자리 [nx, ny, strength]
     ========================================================= */
  var ROOMS = {
    water: {
      key: 'water', ko: '수', han: '水', room: '겨울 밤 호수의 쉼터', season: '겨울 밤', markBg: '#134e78',
      seasonTint: 'linear-gradient(180deg, rgba(18,28,78,.34), rgba(10,16,46,.20) 58%, rgba(6,10,30,.10))',
      art: 'assets/room_water.jpg', focusY: 0.62, glowType: 'cool',
      anchors: [[0.35, 0.70], [0.60, 0.69], [0.45, 0.72], [0.70, 0.72], [0.30, 0.75], [0.62, 0.76], [0.40, 0.74], [0.55, 0.65]],
      glows: [[0.27, 0.20, 0.9], [0.78, 0.35, 0.55], [0.15, 0.42, 0.45], [0.25, 0.66, 0.6], [0.66, 0.47, 0.4], [0.54, 0.82, 0.6], [0.90, 0.86, 0.45]],
      base: { label: '호숫물 · 잔물결', sub: '고요한 겨울 밤 수면에 스치는 소리' },
      aux: { label: '먼 울림', sub: '멀리서 낮게 번지는 겨울 밤의 잔향' }
    },
    wood: {
      key: 'wood', ko: '목', han: '木', room: '봄 아침 숲의 쉼터', season: '봄', markBg: '#21683f',
      seasonTint: 'linear-gradient(180deg, rgba(188,240,170,.10), rgba(255,250,214,.05) 60%, rgba(255,255,255,0))',
      art: 'assets/room_wood.jpg', focusY: 0.66, glowType: 'warm',
      anchors: [[0.24, 0.78], [0.62, 0.78], [0.40, 0.79], [0.70, 0.78], [0.30, 0.70], [0.16, 0.72], [0.80, 0.72], [0.56, 0.68]],
      glows: [[0.52, 0.08, 0.95], [0.50, 0.32, 0.6], [0.44, 0.52, 0.5], [0.66, 0.62, 0.45], [0.30, 0.64, 0.45], [0.515, 0.79, 0.5], [0.86, 0.50, 0.4]],
      base: { label: '봄 숲 바람', sub: '꽃잎 사이를 지나는 봄 아침 바람' },
      aux: { label: '봄 새소리', sub: '멀리서 가끔, 아주 작게 들리는 지저귐' }
    },
    fire: {
      key: 'fire', ko: '화', han: '火', room: '여름 노을 온천의 쉼터', season: '여름', markBg: '#ad3723',
      seasonTint: 'linear-gradient(180deg, rgba(255,150,90,.10), rgba(255,186,116,.05) 60%, rgba(255,255,255,0))',
      art: 'assets/room_fire.jpg', focusY: 0.60, glowType: 'warm',
      anchors: [[0.42, 0.62], [0.66, 0.60], [0.52, 0.68], [0.72, 0.70], [0.18, 0.66], [0.80, 0.62], [0.46, 0.72], [0.62, 0.73]],
      glows: [[0.60, 0.31, 0.95], [0.25, 0.22, 0.6], [0.85, 0.20, 0.55], [0.66, 0.55, 0.5], [0.18, 0.72, 0.5], [0.86, 0.72, 0.5], [0.358, 0.77, 0.55], [0.52, 0.63, 0.45]],
      base: { label: '여름 온천 물결', sub: '잔잔하게 흐르는 따뜻한 물소리' },
      aux: { label: '장작 불티', sub: '가끔 톡톡, 작게 튀는 불꽃 소리' }
    },
    earth: {
      key: 'earth', ko: '토', han: '土', room: '환절기 황금 언덕의 쉼터', season: '환절기', markBg: '#7f561c',
      seasonTint: 'linear-gradient(180deg, rgba(255,206,130,.12), rgba(255,226,160,.06) 60%, rgba(255,255,255,0))',
      art: 'assets/room_earth.jpg', focusY: 0.66, glowType: 'warm',
      anchors: [[0.30, 0.80], [0.48, 0.79], [0.78, 0.80], [0.22, 0.75], [0.52, 0.74], [0.76, 0.74], [0.42, 0.84], [0.80, 0.86]],
      glows: [[0.67, 0.45, 0.95], [0.22, 0.17, 0.6], [0.86, 0.28, 0.5], [0.50, 0.56, 0.45], [0.64, 0.84, 0.6], [0.30, 0.86, 0.45]],
      base: { label: '환절기 억새 바람', sub: '황금빛 풀밭을 쓸어 가는 늦여름 바람' },
      aux: { label: '풀벌레', sub: '멀리서 울리는 가을 저녁 벌레 소리' }
    },
    metal: {
      key: 'metal', ko: '금', han: '金', room: '가을 저녁 은빛 호수의 쉼터', season: '가을', markBg: '#45576a',
      seasonTint: 'linear-gradient(180deg, rgba(214,222,242,.12), rgba(255,206,160,.06) 60%, rgba(255,255,255,0))',
      art: 'assets/room_metal.jpg', focusY: 0.62, glowType: 'cool',
      anchors: [[0.46, 0.66], [0.62, 0.64], [0.52, 0.70], [0.68, 0.70], [0.30, 0.62], [0.76, 0.62], [0.44, 0.72], [0.58, 0.73]],
      glows: [[0.27, 0.43, 0.9], [0.55, 0.32, 0.5], [0.50, 0.55, 0.45], [0.74, 0.45, 0.4], [0.36, 0.78, 0.55], [0.90, 0.42, 0.4]],
      base: { label: '가을 물안개', sub: '호수 위로 사각거리는 은빛 가을 공기' },
      aux: { label: '은빛 종', sub: '가끔 울려 퍼지는 유리 같은 종소리' }
    }
  };
  var ROOM_ORDER = ['wood', 'fire', 'earth', 'metal', 'water'];
  var ELEM_TO_ROOM = { '목': 'wood', '화': 'fire', '토': 'earth', '금': 'metal', '수': 'water' };
  var ROOM_TO_ELEM = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };

  var currentEl = null;
  var cfg = ROOMS.water;
  // 다섯 오행(목·화·토·금·수) 쉼터 모두 3D 월드(/world/world.html?el=…)가 기본. ?classic=1 이면 예전 2D 방으로 연다.
  var CLASSIC = /[?&]classic=1(?:&|$)/.test(location.search);
  // 친구 초대 링크(?inv=base64url(JSON {d,h,n})) — DB 없이 URL에만 담는다
  var PENDING_INVITE = NS.parseInvite(location.search);
  var INVITE_OPENED = false;

  function worldUrl(key) {
    // 2D → 3D 이동: 음소거 상태가 아니면 소리 자동 활성화(?sound=on)로 이어 간다
    var el = ROOMS[key] ? key : 'water';
    return 'world/world.html?el=' + el + (ls.get('nook_muted') === '1' ? '' : '&sound=on');
  }
  function openSajuUI(tab, compatOpts) {
    if (!window.NookSajuUI) return;
    var o = { tab: tab || 'tendency', onOhaeng: openSajuSheet };
    if (compatOpts) { o.compat = compatOpts.compat; o.notice = compatOpts.notice || ''; }
    window.NookSajuUI.open(o);
  }

  /* =========================================================
     서울 시간 · 시진(時辰)
     ========================================================= */
  function seoulNow() {
    var d = new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
      var o = {};
      for (var i = 0; i < parts.length; i++) { o[parts[i].type] = parts[i].value; }
      var h = parseInt(o.hour, 10); if (h === 24) h = 0;
      return { y: +o.year, m: +o.month, d: +o.day, h: h, min: +o.minute, key: o.year + '-' + o.month + '-' + o.day };
    } catch (e) {
      return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), min: d.getMinutes(),
        key: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) };
    }
  }

  var SIJIN = [
    { ko: '자시', hanja: '子', range: '23:00 – 01:00', tint: 'linear-gradient(180deg, rgba(16,26,74,.40), rgba(24,42,98,.24) 55%, rgba(30,52,110,.10))' },
    { ko: '축시', hanja: '丑', range: '01:00 – 03:00', tint: 'linear-gradient(180deg, rgba(16,26,74,.34), rgba(26,44,100,.18) 60%, rgba(30,52,110,.06))' },
    { ko: '인시', hanja: '寅', range: '03:00 – 05:00', tint: 'linear-gradient(180deg, rgba(52,48,116,.26), rgba(90,86,150,.12) 65%, rgba(255,220,200,.05))' },
    { ko: '묘시', hanja: '卯', range: '05:00 – 07:00', tint: 'linear-gradient(180deg, rgba(255,190,164,.20), rgba(255,226,190,.08) 60%, rgba(255,255,255,0))' },
    { ko: '진시', hanja: '辰', range: '07:00 – 09:00', tint: 'linear-gradient(180deg, rgba(255,236,206,.10), rgba(205,238,255,.05) 60%, rgba(255,255,255,0))' },
    { ko: '사시', hanja: '巳', range: '09:00 – 11:00', tint: 'linear-gradient(180deg, rgba(255,255,255,.05), rgba(200,240,255,.04))' },
    { ko: '오시', hanja: '午', range: '11:00 – 13:00', tint: 'linear-gradient(180deg, rgba(255,252,228,.07), rgba(255,255,255,0))' },
    { ko: '미시', hanja: '未', range: '13:00 – 15:00', tint: 'linear-gradient(180deg, rgba(255,228,174,.09), rgba(255,255,255,0))' },
    { ko: '신시', hanja: '申', range: '15:00 – 17:00', tint: 'linear-gradient(180deg, rgba(255,196,136,.12), rgba(255,255,255,0))' },
    { ko: '유시', hanja: '酉', range: '17:00 – 19:00', tint: 'linear-gradient(180deg, rgba(255,156,124,.16), rgba(255,206,160,.06) 60%, rgba(255,255,255,0))' },
    { ko: '술시', hanja: '戌', range: '19:00 – 21:00', tint: 'linear-gradient(180deg, rgba(72,60,140,.24), rgba(60,66,140,.10) 60%, rgba(255,255,255,0))' },
    { ko: '해시', hanja: '亥', range: '21:00 – 23:00', tint: 'linear-gradient(180deg, rgba(20,30,86,.32), rgba(28,44,100,.16) 60%, rgba(30,52,110,.05))' }
  ];
  function sijinIndex(h) { return Math.floor(((h + 1) % 24) / 2); }
  var curSijin = -1;
  function applySijin(idx, force) {
    if (idx === curSijin && !force) return;
    curSijin = idx;
    var s = SIJIN[idx];
    $('sijinKo').textContent = s.ko;
    $('sijinHanja').textContent = s.hanja;
    $('sijinRange').textContent = s.range;
    var tint = $('tint');
    tint.style.transition = 'none';
    tint.style.opacity = '0';
    tint.style.background = ((cfg && cfg.seasonTint) ? cfg.seasonTint + ', ' : '') + s.tint;
    if (reduceMotion) { tint.style.opacity = '1'; }
    else {
      requestAnimationFrame(function () {
        tint.style.transition = 'opacity 1.6s ease';
        tint.style.opacity = '1';
      });
    }
  }

  /* =========================================================
     사주 · 오행 (간이 만세력 — 클라이언트 계산)
     ========================================================= */
  var STEM_KO = NS.STEM_KO, STEM_HANJA = NS.STEM_HANJA, STEM_ELEM = NS.STEM_ELEM;
  var BRANCH_KO = NS.BRANCH_KO, BRANCH_HANJA = NS.BRANCH_HANJA, BRANCH_ELEM = NS.BRANCH_ELEM;
  var ELEMS = NS.ELEMS, ELEM_HAN = NS.ELEM_HAN;
  var ELEM_C = { '목': 'c-mok', '화': 'c-hwa', '토': 'c-to', '금': 'c-geum', '수': 'c-su' };
  var ELEM_HC = { '목': 'e-mok', '화': 'e-hwa', '토': 'e-to', '금': 'e-geum', '수': 'e-su' };
  var jdn = NS.jdn, dayPillar = NS.dayPillar, yearPillar = NS.yearPillar, monthPillar = NS.monthPillar, hourPillar = NS.hourPillar, calcSaju = NS.calcSaju;

  function pillarsHTML(res) {
    var h = '';
    res.pillars.forEach(function (pl) {
      var p = pl.p, se = STEM_ELEM[p.stem], be = BRANCH_ELEM[p.branch];
      h += '<div class="pillar"><span class="p-label">' + pl.label + '</span>' +
        '<span class="p-hanja"><b class="' + ELEM_HC[se] + '">' + STEM_HANJA[p.stem] + '</b><b class="' + ELEM_HC[be] + '">' + BRANCH_HANJA[p.branch] + '</b></span>' +
        '<span class="p-ko">' + STEM_KO[p.stem] + BRANCH_KO[p.branch] + '</span></div>';
    });
    return h;
  }
  function barsHTML(res) {
    var h = '';
    ELEMS.forEach(function (e) {
      var c = res.counts[e], pct = Math.round(c / res.total * 100);
      h += '<div class="elem-row' + (res.weak.indexOf(e) >= 0 ? ' weak' : '') + '">' +
        '<span class="elem-name">' + e + '<small>' + ELEM_HAN[e] + '</small></span>' +
        '<span class="e-bar"><i class="' + ELEM_C[e] + '" style="width:' + Math.max(pct, 3) + '%"></i></span>' +
        '<span class="e-val">' + c + '개 · ' + pct + '%</span></div>';
    });
    return h;
  }
  function weakTxt(res) { return res.weak.map(function (e) { return e + '(' + ELEM_HAN[e] + ')'; }).join(' · '); }
  function readHTML(res) {
    var strongTxt = res.strong.map(function (e) { return e + '(' + ELEM_HAN[e] + ')'; }).join(' · ');
    if (res.weak.length >= 4) {
      return '다섯 오행 중 <b>' + weakTxt(res) + '</b>가 비어 있어. 여러 오행이 함께 모자라는 사주야. 가장 먼저 채워 줄 오행은 <b>' + res.primary + '(' + ELEM_HAN[res.primary] + ')</b> 쪽이야.';
    }
    return '네 글자엔 <b>' + weakTxt(res) + '</b>가 비어 있어. 많은 오행은 ' + strongTxt + '. 가장 먼저 채워 줄 오행은 <b>' + res.primary + '(' + ELEM_HAN[res.primary] + ')</b>이야.';
  }
  function renderPillarsInto(res, pillarsId, barsId, readId, readEl) {
    var pEl = $(pillarsId);
    pEl.className = 'pillars' + (res.pillars.length === 3 ? ' three' : '');
    pEl.innerHTML = pillarsHTML(res);
    $(barsId).innerHTML = barsHTML(res);
    if (readId) $(readId).innerHTML = readHTML(res);
  }
  function renderElemStrip(res) {
    var el = $('elemStrip');
    if (!el) return;
    var h = '';
    ELEMS.forEach(function (e) {
      h += '<span class="es-item' + (res.weak.indexOf(e) >= 0 ? ' weak' : '') + '"><b>' + e + '</b>' + res.counts[e] + '</span>';
    });
    el.innerHTML = h;
  }

  /* =========================================================
     장면 효과 — 오행별 원화 위 캔버스 모션
     ========================================================= */
  var FX = (function () {
    var cv = $('fx'), ctx = cv.getContext('2d');
    var ART = { w: 1296, h: 1728 };
    var vw = 0, vh = 0, dpr = 1, ox = 0, oy = 0, dw = 0, dh = 0, K = 1;
    var el = 'water';
    var rain = [], orbs = [], sparks = [], leaves = [], spores = [], embers = [], dust = [], stars = [], ripples = [], waves = [], lanterns = [], snow = [];
    var rippleAcc = 0, lastT = 0, running = true;

    function mp(nx, ny) { return [ox + nx * dw, oy + ny * dh]; }

    function resize() {
      vw = window.innerWidth; vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(vw * dpr));
      cv.height = Math.max(1, Math.round(vh * dpr));
      cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var s = Math.max(vw / ART.w, vh / ART.h);
      dw = ART.w * s; dh = ART.h * s; ox = (vw - dw) / 2; oy = (vh - dh) * (cfg.focusY || 0.56);
      K = clamp(Math.min(vw, vh) / 844, 0.7, 1.25);
      seed();
    }

    function seed() {
      rain = []; orbs = []; sparks = []; leaves = []; spores = []; embers = []; dust = []; stars = []; ripples = []; waves = []; lanterns = []; snow = [];
      var area = vw * vh, i, n;
      if (el === 'water') {
        // 수(水) · 겨울 밤: 잔잔한 눈송이
        n = reduceMotion ? 20 : clamp(Math.round(area / 9500), 26, 90);
        for (i = 0; i < n; i++) snow.push(newSnow(true));
        n = reduceMotion ? 6 : clamp(Math.round(area / 30000), 8, 30);
        for (i = 0; i < n; i++) orbs.push(newOrb(true));
        n = reduceMotion ? 0 : clamp(Math.round(area / 5200), 20, 70);
        for (i = 0; i < n; i++) sparks.push({ nx: rand(.18, .82), ny: rand(.60, .71), ph: rand(0, TAU), f: rand(.5, 1.4), r: rand(.6, 1.5) * K });
      } else if (el === 'wood') {
        n = reduceMotion ? 8 : clamp(Math.round(area / 26000), 14, 40);
        for (i = 0; i < n; i++) leaves.push(newLeaf(true));
        n = reduceMotion ? 6 : clamp(Math.round(area / 22000), 10, 36);
        for (i = 0; i < n; i++) spores.push({ nx: rand(.22, .78), ny: rand(.42, .78), ph: rand(0, TAU), f: rand(.3, 1.0), r: rand(1.0, 2.2) * K, vx: rand(-.004, .004), vy: rand(-.012, -.003) });
      } else if (el === 'fire') {
        n = reduceMotion ? 6 : clamp(Math.round(area / 14000), 18, 54);
        for (i = 0; i < n; i++) embers.push(newEmber(true));
        n = reduceMotion ? 5 : clamp(Math.round(area / 34000), 8, 24);
        for (i = 0; i < n; i++) orbs.push(newOrb(true));
      } else if (el === 'earth') {
        n = reduceMotion ? 8 : clamp(Math.round(area / 17000), 20, 56);
        for (i = 0; i < n; i++) dust.push(newDust(true));
        n = reduceMotion ? 4 : clamp(Math.round(area / 40000), 6, 18);
        for (i = 0; i < n; i++) orbs.push(newOrb(true));
      } else { // metal · 가을 저녁
        n = reduceMotion ? 10 : clamp(Math.round(area / 9000), 24, 70);
        for (i = 0; i < n; i++) stars.push({ nx: rand(.02, .98), ny: rand(.06, .78), ph: rand(0, TAU), f: rand(.3, 1.2), r: rand(.6, 1.7) * K });
        n = reduceMotion ? 5 : clamp(Math.round(area / 32000), 8, 24);
        for (i = 0; i < n; i++) orbs.push(newOrb(true));
        // 은빛 갈대 · 가을 잔향 모트
        n = reduceMotion ? 6 : clamp(Math.round(area / 30000), 12, 36);
        for (i = 0; i < n; i++) dust.push({ x: rand(0, vw), y: rand(vh * .32, vh * .95), vx: rand(-16, -4) * K, vy: rand(-4, 2) * K, r: rand(.8, 2.1) * K, ph: rand(0, TAU), f: rand(.3, .9) });
      }
    }

    function newSnow(initial) {
      return { x: rand(-30, vw + 30), y: initial ? rand(-20, vh) : rand(-40, -8), r: rand(1.0, 2.6) * K, vy: rand(14, 36) * K, vx: rand(-9, 9) * K, ph: rand(0, TAU), f: rand(.3, .9), a: rand(.32, .78) };
    }
    function newRain(initial) {
      var len = rand(13, 40) * K;
      return { x: rand(-80, vw + 120), y: initial ? rand(-40, vh) : rand(-120, -10), len: len, sp: rand(430, 820) * K, a: rand(.05, .2), w: rand(.6, 1.25), dx: -len * .16, drift: rand(-14, -4) };
    }
    function newOrb(initial) {
      var warm = cfg.glowType === 'warm' ? Math.random() < .72 : Math.random() < .2;
      return { x: rand(vw * .05, vw * .95), y: initial ? rand(vh * .18, vh * .94) : rand(vh * .72, vh * .97), vx: rand(-7, 7) * K, vy: rand(-11, -2.5) * K, r: rand(1.5, 3.4) * K, ph: rand(0, TAU), f: rand(.5, 1.5), warm: warm };
    }
    var LEAF_COLS = ['rgba(255,214,226,', 'rgba(255,236,240,', 'rgba(255,196,212,', 'rgba(206,236,152,', 'rgba(164,214,120,', 'rgba(230,244,180,', 'rgba(122,190,104,'];
    function newLeaf(initial) {
      return { x: rand(-40, vw + 40), y: initial ? rand(-40, vh * .9) : rand(-80, -10), vy: rand(28, 70) * K, vx: rand(-26, -4) * K, rot: rand(0, TAU), vr: rand(-1.6, 1.6), size: rand(4.5, 9) * K, ph: rand(0, TAU), sway: rand(18, 42) * K, f: rand(.5, 1.3), col: pick(LEAF_COLS) };
    }
    function newEmber(initial) {
      return { x: rand(vw * .12, vw * .88), y: initial ? rand(vh * .35, vh * .98) : rand(vh * .86, vh * 1.02), vx: rand(-8, 8) * K, vy: rand(-34, -14) * K, r: rand(.9, 2.4) * K, ph: rand(0, TAU), f: rand(.8, 2.2), life: rand(3, 7), age: initial ? rand(0, 3) : 0 };
    }
    function newDust(initial) {
      return { x: initial ? rand(0, vw) : rand(-30, -6), y: rand(vh * .3, vh * .98), vx: rand(5, 20) * K, vy: rand(-3, 3) * K, r: rand(.8, 2.3) * K, ph: rand(0, TAU), f: rand(.3, 1.1) };
    }

    /* ---- 이벤트: 등불 · 파동 ---- */
    function lantern(nx, ny) {
      var p = mp(nx, ny);
      lanterns.push({ x: p[0], y: p[1], vy: rand(-26, -14) * K, age: 0, life: rand(8, 11), size: rand(3.4, 5.2) * K, ph: rand(0, TAU), kind: el });
    }
    function wave(nx, ny) {
      var p = mp(nx, ny);
      var parts = null, i, a;
      if (el === 'wood') {
        parts = [];
        for (i = 0; i < 18; i++) parts.push({ a: (i / 18) * TAU + rand(-.15, .15), sp: rand(46, 105) * K, sz: rand(3, 6) * K, rot: rand(0, TAU), vr: rand(-3, 3), col: pick(LEAF_COLS) });
      } else if (el === 'fire') {
        parts = [];
        for (i = 0; i < 26; i++) { a = rand(0, TAU); parts.push({ a: a, sp: rand(40, 140) * K, r: rand(1, 2.6) * K, lift: rand(-46, -10) * K }); }
      } else if (el === 'earth') {
        parts = [];
        for (i = 0; i < 24; i++) parts.push({ a: rand(0, TAU), sp: rand(36, 120) * K, r: rand(1, 2.4) * K, lift: rand(-14, 6) * K });
      } else if (el === 'metal') {
        parts = [];
        for (i = 0; i < 16; i++) parts.push({ a: rand(0, TAU), sp: rand(60, 130) * K, r: rand(.8, 1.9) * K, lift: rand(-10, 4) * K });
      } else {
        parts = [];
        for (i = 0; i < 14; i++) parts.push({ a: rand(0, TAU), sp: rand(40, 95) * K, r: rand(.8, 1.6) * K, lift: rand(-22, -4) * K });
      }
      waves.push({ x: p[0], y: p[1], age: 0, life: 2.9, baseR: 8 * K, maxR: 118 * K, parts: parts });
    }

    var WAVE_RGB = { water: '214,244,255', wood: '196,244,168', fire: '255,190,120', earth: '255,222,150', metal: '214,230,255' };
    var WAVE_ASPECT = { water: 0.32, wood: 0.5, fire: 0.55, earth: 0.45, metal: 0.38 };

    function drawGlows(t) {
      var warm = cfg.glowType === 'warm';
      ctx.globalCompositeOperation = 'lighter';
      for (var gi = 0; gi < cfg.glows.length; gi++) {
        var g = cfg.glows[gi], gp = mp(g[0], g[1]);
        if (gp[0] < -140 || gp[0] > vw + 140 || gp[1] < -140 || gp[1] > vh + 140) continue;
        var breathe = 0.5 + 0.5 * Math.sin(t * (TAU / (5.2 + gi * 0.9)) + gi * 1.7);
        var a = (0.09 + 0.15 * breathe) * g[2];
        var rad = (56 + 12 * breathe) * K * Math.max(.6, g[2]);
        var grd = ctx.createRadialGradient(gp[0], gp[1], 0, gp[0], gp[1], rad);
        if (el === 'fire') {
          grd.addColorStop(0, 'rgba(255,206,132,' + a.toFixed(3) + ')');
          grd.addColorStop(0.5, 'rgba(255,164,92,' + (a * .42).toFixed(3) + ')');
          grd.addColorStop(1, 'rgba(255,150,80,0)');
        } else if (el === 'wood') {
          grd.addColorStop(0, 'rgba(236,255,190,' + a.toFixed(3) + ')');
          grd.addColorStop(0.5, 'rgba(206,240,150,' + (a * .42).toFixed(3) + ')');
          grd.addColorStop(1, 'rgba(190,230,120,0)');
        } else if (!warm) {
          grd.addColorStop(0, 'rgba(226,240,255,' + a.toFixed(3) + ')');
          grd.addColorStop(0.5, 'rgba(190,216,255,' + (a * .42).toFixed(3) + ')');
          grd.addColorStop(1, 'rgba(170,200,255,0)');
        } else {
          grd.addColorStop(0, 'rgba(255,214,146,' + a.toFixed(3) + ')');
          grd.addColorStop(0.5, 'rgba(255,196,128,' + (a * .42).toFixed(3) + ')');
          grd.addColorStop(1, 'rgba(255,190,120,0)');
        }
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(gp[0], gp[1], rad, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawRipples(dt) {
      // 물: 수면의 잔잔한 동심원
      if (el === 'water') {
        rippleAcc += dt;
        var gap = (reduceMotion ? 1.6 : 0.62) * rand(0.65, 1.35);
        if (rippleAcc > gap) {
          rippleAcc = 0;
          if (ripples.length < 12) ripples.push({ nx: rand(.2, .8), ny: rand(.58, .70), age: 0, life: rand(2.6, 4), r0: rand(1.5, 3.5) * K, maxR: (Math.random() < .22 ? rand(26, 44) : rand(9, 22)) * K });
        }
      }
      for (var i = ripples.length - 1; i >= 0; i--) {
        var rp = ripples[i];
        rp.age += dt;
        var k = rp.age / rp.life;
        if (k >= 1) { ripples.splice(i, 1); continue; }
        var pp = mp(rp.nx, rp.ny);
        var ease = 1 - Math.pow(1 - k, 2.4);
        var rad1 = rp.r0 + (rp.maxR - rp.r0) * ease;
        var al = (1 - k) * (1 - k) * .62;
        ctx.lineWidth = Math.max(.8, 1.15 * K);
        ctx.strokeStyle = 'rgba(232,248,255,' + al.toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(pp[0], pp[1], rad1, rad1 * .34, 0, 0, TAU); ctx.stroke();
        var rad2 = rad1 * .6;
        ctx.strokeStyle = 'rgba(232,248,255,' + (al * .55).toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(pp[0], pp[1], rad2, rad2 * .34, 0, 0, TAU); ctx.stroke();
        if (k < .35) {
          ctx.fillStyle = 'rgba(255,250,235,' + ((1 - k / .35) * .55).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(pp[0], pp[1], 1.4 * K, 0, TAU); ctx.fill();
        }
      }
    }

    function drawWaves(dt) {
      for (var i = waves.length - 1; i >= 0; i--) {
        var w = waves[i];
        w.age += dt;
        var k = w.age / w.life;
        if (k >= 1) { waves.splice(i, 1); continue; }
        var ease = 1 - Math.pow(1 - k, 2.2);
        var rgb = WAVE_RGB[el], aspect = WAVE_ASPECT[el];
        var pr = w.baseR + (w.maxR - w.baseR) * ease;
        for (var r = 0; r < 3; r++) {
          var rr = pr * (1 - r * .2);
          var al = (1 - k) * (1 - k) * (.72 - r * .16);
          if (al <= 0.005) continue;
          ctx.lineWidth = Math.max(1, (2.0 - r * .45) * K);
          ctx.strokeStyle = 'rgba(' + rgb + ',' + al.toFixed(3) + ')';
          ctx.beginPath(); ctx.ellipse(w.x, w.y, rr, rr * aspect, 0, 0, TAU); ctx.stroke();
        }
        // 중심 섬광
        if (k < .25) {
          var cg = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, 46 * K * (1 - k * 2));
          cg.addColorStop(0, 'rgba(' + rgb + ',' + ((1 - k / .25) * .55).toFixed(3) + ')');
          cg.addColorStop(1, 'rgba(' + rgb + ',0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(w.x, w.y, 46 * K, 0, TAU); ctx.fill();
        }
        if (w.parts) {
          ctx.globalCompositeOperation = el === 'wood' || el === 'earth' ? 'source-over' : 'lighter';
          for (var p = 0; p < w.parts.length; p++) {
            var pt = w.parts[p];
            var dist = pt.sp * ease;
            var x = w.x + Math.cos(pt.a) * dist;
            var y = w.y + Math.sin(pt.a) * dist * aspect + (pt.lift || 0) * ease;
            var pa = (1 - k) * .95;
            if (pa <= .02) continue;
            if (el === 'wood') {
              ctx.save(); ctx.translate(x, y); ctx.rotate(pt.rot + w.age * pt.vr);
              ctx.fillStyle = pt.col + (pa * .85).toFixed(3) + ')';
              ctx.beginPath(); ctx.ellipse(0, 0, pt.sz, pt.sz * .42, 0, 0, TAU); ctx.fill();
              ctx.restore();
            } else if (el === 'fire') {
              var fg = ctx.createRadialGradient(x, y, 0, x, y, pt.r * 6);
              fg.addColorStop(0, 'rgba(255,224,150,' + pa.toFixed(3) + ')');
              fg.addColorStop(1, 'rgba(255,150,70,0)');
              ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, pt.r * 6, 0, TAU); ctx.fill();
              ctx.fillStyle = 'rgba(255,246,220,' + (pa * .9).toFixed(3) + ')';
              ctx.beginPath(); ctx.arc(x, y, pt.r * .7, 0, TAU); ctx.fill();
            } else if (el === 'earth') {
              ctx.fillStyle = 'rgba(255,226,150,' + (pa * .85).toFixed(3) + ')';
              ctx.beginPath(); ctx.arc(x, y, pt.r, 0, TAU); ctx.fill();
              if (pa > .4) { ctx.fillStyle = 'rgba(255,226,150,' + (pa * .25).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, pt.r * 3, 0, TAU); ctx.fill(); }
            } else if (el === 'metal') {
              ctx.fillStyle = 'rgba(230,240,255,' + pa.toFixed(3) + ')';
              ctx.beginPath(); ctx.arc(x, y, pt.r, 0, TAU); ctx.fill();
              if (pa > .4) { ctx.fillStyle = 'rgba(206,226,255,' + (pa * .32).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, pt.r * 3.4, 0, TAU); ctx.fill(); }
            } else {
              ctx.fillStyle = 'rgba(226,246,255,' + (pa * .8).toFixed(3) + ')';
              ctx.beginPath(); ctx.arc(x, y, pt.r, 0, TAU); ctx.fill();
            }
          }
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    }

    function drawOrbs(dt, t) {
      ctx.globalCompositeOperation = 'lighter';
      for (var o = 0; o < orbs.length; o++) {
        var ob = orbs[o];
        ob.x += ob.vx * dt; ob.y += ob.vy * dt;
        if (ob.y < -30 || ob.x < -40 || ob.x > vw + 40) { orbs[o] = newOrb(false); continue; }
        var pulse = .55 + .45 * Math.sin(t * ob.f + ob.ph);
        var oa = .2 + .48 * pulse;
        var gr = ob.r * 6.2 + pulse * ob.r * 2.2;
        var gg = ctx.createRadialGradient(ob.x, ob.y, 0, ob.x, ob.y, gr);
        if (ob.warm) {
          gg.addColorStop(0, 'rgba(255,236,196,' + oa.toFixed(3) + ')');
          gg.addColorStop(.35, 'rgba(255,208,140,' + (oa * .5).toFixed(3) + ')');
          gg.addColorStop(1, 'rgba(255,190,120,0)');
        } else {
          gg.addColorStop(0, 'rgba(226,248,255,' + oa.toFixed(3) + ')');
          gg.addColorStop(.35, 'rgba(176,232,255,' + (oa * .5).toFixed(3) + ')');
          gg.addColorStop(1, 'rgba(150,220,255,0)');
        }
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(ob.x, ob.y, gr, 0, TAU); ctx.fill();
        ctx.fillStyle = ob.warm ? 'rgba(255,250,236,' + (.55 + .4 * pulse).toFixed(3) + ')' : 'rgba(240,252,255,' + (.55 + .4 * pulse).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(ob.x, ob.y, ob.r * .62, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawLanterns(dt, t) {
      for (var i = lanterns.length - 1; i >= 0; i--) {
        var L = lanterns[i];
        L.age += dt;
        if (L.age >= L.life) { lanterns.splice(i, 1); continue; }
        L.x += Math.sin(t * .8 + L.ph) * 12 * K * dt;
        L.y += L.vy * dt * (1 - (L.age / L.life) * .35);
        var fadeIn = Math.min(1, L.age / .8), fadeOut = Math.min(1, (L.life - L.age) / 1.8);
        var a = fadeIn * fadeOut;
        var pulse = .82 + .18 * Math.sin(t * 2.1 + L.ph);
        var sz = L.size * (1 + .3 * (L.age / L.life));
        var cool = L.kind === 'metal';
        ctx.globalCompositeOperation = 'lighter';
        var gr = sz * 10;
        var g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, gr);
        if (cool) {
          g.addColorStop(0, 'rgba(220,236,255,' + (a * .55 * pulse).toFixed(3) + ')');
          g.addColorStop(.4, 'rgba(170,206,255,' + (a * .24).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(150,190,255,0)');
        } else {
          g.addColorStop(0, 'rgba(255,232,178,' + (a * .7 * pulse).toFixed(3) + ')');
          g.addColorStop(.4, 'rgba(255,186,110,' + (a * .3).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,160,80,0)');
        }
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, gr, 0, TAU); ctx.fill();
        // 등불 몸체
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = cool ? 'rgba(238,246,255,' + (a * .9).toFixed(3) + ')' : 'rgba(255,238,196,' + (a * .92).toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(L.x, L.y, sz * 1.45, sz * 2.0, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = cool ? 'rgba(200,222,255,' + (a * .7).toFixed(3) + ')' : 'rgba(255,170,100,' + (a * .7).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(L.x, L.y, sz * 1.45, sz * 2.0, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,' + (a * .95).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(L.x, L.y, sz * .55 * pulse, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawAmbient(dt, t) {
      var i;
      if (el === 'water') {
        // 반짝임
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < sparks.length; i++) {
          var sp = sparks[i], pp = mp(sp.nx, sp.ny);
          if (pp[0] < -20 || pp[0] > vw + 20 || pp[1] < -20 || pp[1] > vh + 20) continue;
          var va = Math.pow(Math.max(0, Math.sin(t * sp.f + sp.ph)), 3) * .75;
          if (va < .02) continue;
          ctx.fillStyle = 'rgba(235,250,255,' + va.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(pp[0], pp[1], sp.r, 0, TAU); ctx.fill();
          if (va > .4) { ctx.fillStyle = 'rgba(235,250,255,' + (va * .35).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(pp[0], pp[1], sp.r * 2.6, 0, TAU); ctx.fill(); }
        }
        ctx.globalCompositeOperation = 'source-over';
        // 수(水) · 겨울 밤: 잔잔한 눈송이
        for (i = 0; i < snow.length; i++) {
          var sn = snow[i];
          sn.y += sn.vy * dt;
          sn.x += (sn.vx + Math.sin(t * sn.f + sn.ph) * 10) * dt;
          if (sn.y > vh + 10) { snow[i] = newSnow(false); continue; }
          var sna = sn.a * (.6 + .4 * Math.sin(t * sn.f * 2 + sn.ph));
          ctx.fillStyle = 'rgba(232,242,255,' + sna.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(sn.x, sn.y, sn.r, 0, TAU); ctx.fill();
        }
      } else if (el === 'wood') {
        // 빛 포자 · 반딧불
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < spores.length; i++) {
          var s = spores[i];
          s.nx += s.vx * dt; s.ny += s.vy * dt;
          if (s.ny < .34) { s.ny = rand(.68, .8); s.nx = rand(.22, .78); }
          if (s.nx < .18) s.nx = .8; if (s.nx > .82) s.nx = .2;
          var sp2 = mp(s.nx, s.ny);
          var pu = .5 + .5 * Math.sin(t * s.f * 2 + s.ph);
          var aa = .18 + .55 * pu;
          var rr = s.r * (4.2 + pu * 2);
          var sg = ctx.createRadialGradient(sp2[0], sp2[1], 0, sp2[0], sp2[1], rr);
          sg.addColorStop(0, 'rgba(240,255,200,' + aa.toFixed(3) + ')');
          sg.addColorStop(.4, 'rgba(196,244,130,' + (aa * .4).toFixed(3) + ')');
          sg.addColorStop(1, 'rgba(170,230,110,0)');
          ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sp2[0], sp2[1], rr, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(252,255,232,' + (.5 + .4 * pu).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(sp2[0], sp2[1], s.r * .55, 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
        // 떨어지는 잎
        for (i = 0; i < leaves.length; i++) {
          var lf = leaves[i];
          lf.y += lf.vy * dt;
          lf.x += (lf.vx + Math.sin(t * lf.f + lf.ph) * lf.sway) * dt;
          lf.rot += lf.vr * dt;
          if (lf.y > vh + 30 || lf.x < -70) { leaves[i] = newLeaf(false); continue; }
          ctx.save(); ctx.translate(lf.x, lf.y); ctx.rotate(lf.rot);
          ctx.fillStyle = lf.col + '.78)';
          ctx.beginPath(); ctx.ellipse(0, 0, lf.size, lf.size * .42, 0, 0, TAU); ctx.fill();
          ctx.restore();
        }
      } else if (el === 'fire') {
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < embers.length; i++) {
          var em = embers[i];
          em.age += dt;
          em.x += (em.vx + Math.sin(t * 1.1 + em.ph) * 14) * dt;
          em.y += em.vy * dt;
          if (em.age > em.life || em.y < -20) { embers[i] = newEmber(false); continue; }
          var kk = em.age / em.life;
          var ea = Math.sin(Math.PI * Math.min(1, kk)) * (.5 + .5 * Math.sin(t * em.f + em.ph)) * .85;
          if (ea < .03) continue;
          var eg = ctx.createRadialGradient(em.x, em.y, 0, em.x, em.y, em.r * 5);
          eg.addColorStop(0, 'rgba(255,226,150,' + ea.toFixed(3) + ')');
          eg.addColorStop(.45, 'rgba(255,150,70,' + (ea * .45).toFixed(3) + ')');
          eg.addColorStop(1, 'rgba(255,120,50,0)');
          ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(em.x, em.y, em.r * 5, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,246,222,' + (ea * .9).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(em.x, em.y, em.r * .6, 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      } else if (el === 'earth') {
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < dust.length; i++) {
          var d = dust[i];
          d.x += d.vx * dt; d.y += (d.vy + Math.sin(t * d.f + d.ph) * 4) * dt;
          if (d.x > vw + 20) { dust[i] = newDust(false); continue; }
          var da = .18 + .55 * Math.pow(.5 + .5 * Math.sin(t * d.f * 1.4 + d.ph), 2);
          ctx.fillStyle = 'rgba(255,236,180,' + da.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill();
          if (da > .45) { ctx.fillStyle = 'rgba(255,224,150,' + (da * .28).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 3.2, 0, TAU); ctx.fill(); }
        }
        ctx.globalCompositeOperation = 'source-over';
      } else { // metal
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < stars.length; i++) {
          var st = stars[i], sp3 = mp(st.nx, st.ny);
          if (sp3[0] < -20 || sp3[0] > vw + 20 || sp3[1] < -20 || sp3[1] > vh + 20) continue;
          var sa = Math.pow(Math.max(0, Math.sin(t * st.f + st.ph)), 2) * .8;
          if (sa < .03) continue;
          ctx.fillStyle = 'rgba(232,242,255,' + sa.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(sp3[0], sp3[1], st.r, 0, TAU); ctx.fill();
          if (sa > .45) { ctx.fillStyle = 'rgba(210,230,255,' + (sa * .3).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(sp3[0], sp3[1], st.r * 3, 0, TAU); ctx.fill(); }
        }
        // 가을 은빛 갈대 모트
        for (i = 0; i < dust.length; i++) {
          var md = dust[i];
          md.x += md.vx * dt; md.y += (md.vy + Math.sin(t * md.f + md.ph) * 5) * dt;
          if (md.x < -20) { md.x = vw + 10; md.y = rand(vh * .32, vh * .95); }
          var ma = .16 + .5 * Math.pow(.5 + .5 * Math.sin(t * md.f * 1.3 + md.ph), 2);
          ctx.fillStyle = 'rgba(255,236,206,' + ma.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(md.x, md.y, md.r, 0, TAU); ctx.fill();
          if (ma > .45) { ctx.fillStyle = 'rgba(230,224,240,' + (ma * .25).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(md.x, md.y, md.r * 3, 0, TAU); ctx.fill(); }
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    function draw(now) {
      if (!running) { lastT = now; requestAnimationFrame(draw); return; }
      var dt = lastT ? Math.min(.05, (now - lastT) / 1000) : .016;
      lastT = now;
      var t = now / 1000;
      ctx.clearRect(0, 0, vw, vh);
      drawGlows(t);
      drawRipples(dt);
      drawWaves(dt);
      drawAmbient(dt, t);
      drawOrbs(dt, t);
      drawLanterns(dt, t);
      requestAnimationFrame(draw);
    }

    function setRoom(key) { el = key; resize(); }
    function project(nx, ny) { return mp(nx, ny); }

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
    document.addEventListener('visibilitychange', function () { running = !document.hidden; });
    resize();
    requestAnimationFrame(draw);

    return { setRoom: setRoom, project: project, lantern: lantern, wave: wave };
  })();

  /* =========================================================
     Web Audio — 오행별 합성 환경음 믹서 (외부 음원 0)
     ========================================================= */
  var Sound = (function () {
    var ACtor = window.AudioContext || window.webkitAudioContext || null;
    var SUPPORT = !!ACtor;
    var AC = null, master = null, delayBus = null;
    var el = 'water';
    var st = { on: false, base: .65, aux: .28, pad: .35, master: .8 };
    var G = {};
    var nodes = [];
    var whiteBuf = null, brownBuf = null, popBuf = null;
    var chordIdx = 0, nextChordT = 0, nextDropT = 0, nextEventT = 0, nextRumbleT = 0;
    var tickTimer = null;
    var bgm = null, isoMode = 'none';

    function readPrefs() {
      var m = ls.get('nook_muted');
      st.on = (m !== '1');            // 기본 ON — 사용자가 스피커로 음소거한 경우만 OFF 유지
      var a = ls.get('osh_sound_on');
      a = ls.get('osh_vol_base'); if (a !== null) st.base = clamp((parseInt(a, 10) || 0) / 100, 0, 1);
      a = ls.get('osh_vol_aux'); if (a !== null) st.aux = clamp((parseInt(a, 10) || 0) / 100, 0, 1);
      a = ls.get('osh_vol_pad'); if (a !== null) st.pad = clamp((parseInt(a, 10) || 0) / 100, 0, 1);
      a = ls.get('osh_vol_master'); if (a !== null) st.master = clamp((parseInt(a, 10) || 0) / 100, 0, 1);
    }
    function savePrefs() {
      ls.set('nook_muted', st.on ? '0' : '1');
      ls.set('osh_sound_on', st.on ? '1' : '0');
      ls.set('osh_vol_base', Math.round(st.base * 100));
      ls.set('osh_vol_aux', Math.round(st.aux * 100));
      ls.set('osh_vol_pad', Math.round(st.pad * 100));
      ls.set('osh_vol_master', Math.round(st.master * 100));
    }

    function noiseBuf(sec, brown) {
      var len = Math.floor(AC.sampleRate * sec);
      var buf = AC.createBuffer(2, len, AC.sampleRate);
      for (var ch = 0; ch < 2; ch++) {
        var d = buf.getChannelData(ch); var last = 0;
        for (var i = 0; i < len; i++) {
          var w = Math.random() * 2 - 1;
          if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.4; }
          else d[i] = w;
        }
      }
      return buf;
    }
    function loopSrc(buf) {
      var s = AC.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); nodes.push(s); return s;
    }
    function track(n) { nodes.push(n); return n; }
    function filt(type, freq, q) {
      var f = track(AC.createBiquadFilter()); f.type = type; f.frequency.value = freq; if (q != null) f.Q.value = q; return f;
    }
    function chain(src, filters, dest) {
      var prev = src;
      for (var i = 0; i < filters.length; i++) { prev.connect(filters[i]); prev = filters[i]; }
      prev.connect(dest);
      return prev;
    }

    var PAD_LP = { water: 780, wood: 1350, fire: 420, earth: 460, metal: 2600 };
    var PAD_GAIN = { water: 0.9, wood: 0.75, fire: 0.95, earth: 0.85, metal: 0.55 };
    function build() {
      for (var i = 0; i < nodes.length; i++) { try { if (nodes[i].stop) nodes[i].stop(); } catch (e) {} try { nodes[i].disconnect(); } catch (e) {} }
      nodes = []; G = {};
      if (!whiteBuf) { whiteBuf = noiseBuf(4, false); brownBuf = noiseBuf(5, true); popBuf = noiseBuf(0.14, false); }

      var baseGain = track(AC.createGain()); baseGain.gain.value = 0; baseGain.connect(master); G.baseGain = baseGain;
      var auxGain = track(AC.createGain()); auxGain.gain.value = 0; auxGain.connect(master); G.auxGain = auxGain;
      var padOut = track(AC.createGain()); padOut.gain.value = 0; padOut.connect(master); G.padOut = padOut;
      var padLp = track(AC.createBiquadFilter()); padLp.type = 'lowpass'; padLp.frequency.value = (PAD_LP[el] || 780); padLp.Q.value = 0.4; padLp.connect(padOut); G.padLp = padLp;

      var lfo, lg;
      if (el === 'wood') {
        // 木 · 봄 숲 — 나뭇잎 사각거림 + 맑은 시냇물 + 낮은 봄바람
        var w1 = loopSrc(whiteBuf); chain(w1, [filt('bandpass', 1350, 1.0)], baseGain);
        var w2 = loopSrc(whiteBuf); var whg = track(AC.createGain()); whg.gain.value = .05; chain(w2, [filt('bandpass', 5200, .9)], whg); whg.connect(baseGain);
        lfo = track(AC.createOscillator()); lfo.frequency.value = .33; lg = track(AC.createGain()); lg.gain.value = .035; lfo.connect(lg); lg.connect(whg.gain); lfo.start();
        var st = loopSrc(whiteBuf); st.playbackRate.value = 1.6; var sb = filt('bandpass', 2650, 1.5); var sg = track(AC.createGain()); sg.gain.value = .44; chain(st, [sb], sg); sg.connect(baseGain);
        var sl = track(AC.createOscillator()); sl.frequency.value = .47; var slg = track(AC.createGain()); slg.gain.value = .09; sl.connect(slg); slg.connect(sg.gain); sl.start();
        lfo = track(AC.createOscillator()); lfo.frequency.value = .07; lg = track(AC.createGain()); lg.gain.value = .08; lfo.connect(lg); lg.connect(baseGain.gain); lfo.start();
        var wb = loopSrc(brownBuf); var wlp = filt('lowpass', 190); var wbg = track(AC.createGain()); wbg.gain.value = .22; chain(wb, [wlp], wbg); wbg.connect(auxGain);
      } else if (el === 'fire') {
        // 火 · 여름 밤 — 장작 타닥거림 + 낮게 타오르는 불 + 따뜻한 저역 패드
        var f1 = loopSrc(whiteBuf); chain(f1, [filt('bandpass', 900, .8), filt('lowpass', 800, .5)], baseGain);
        lfo = track(AC.createOscillator()); lfo.frequency.value = .31; lg = track(AC.createGain()); lg.gain.value = .09; lfo.connect(lg); lg.connect(baseGain.gain); lfo.start();
        var fb2 = loopSrc(brownBuf); var flp = filt('lowpass', 180, .5); var fbg = track(AC.createGain()); fbg.gain.value = .85; chain(fb2, [flp], fbg); fbg.connect(auxGain);
      } else if (el === 'earth') {
        // 土 · 환절기 들판 — 넓은 들바람 + 풀밭 스침 + 낮은 바닥
        var e1 = loopSrc(whiteBuf); chain(e1, [filt('bandpass', 620, .8), filt('lowpass', 1200, .5)], baseGain);
        lfo = track(AC.createOscillator()); lfo.frequency.value = .055; lg = track(AC.createGain()); lg.gain.value = .1; lfo.connect(lg); lg.connect(baseGain.gain); lfo.start();
        var e2 = loopSrc(whiteBuf); var gh = track(AC.createGain()); gh.gain.value = .022; chain(e2, [filt('highpass', 3600)], gh); gh.connect(baseGain);
        var gl = track(AC.createOscillator()); gl.frequency.value = .13; var glg = track(AC.createGain()); glg.gain.value = .022; gl.connect(glg); glg.connect(gh.gain); gl.start();
        var eb = loopSrc(brownBuf); var elp = filt('lowpass', 140, .5); var ebg = track(AC.createGain()); ebg.gain.value = .12; chain(eb, [elp], ebg); ebg.connect(auxGain);
      } else if (el === 'metal') {
        // 金 · 가을 갈대밭 — 메인: 맑고 길게 울리는 싱잉볼(기본음+비조화 배음+느린 맥놀이/비브라토), 뒤쪽: 낮춘 갈대 바람
        [[392.0, .170, 0], [393.57, .100, 0], [1062.3, .060, 5], [2007.5, .026, -4]].forEach(function (pp, i) {
          var o = track(AC.createOscillator()); o.type = 'sine'; o.frequency.value = pp[0]; o.detune.value = pp[2]; o.start();
          var og = track(AC.createGain()); og.gain.value = pp[1]; o.connect(og); og.connect(baseGain);
          var vib = track(AC.createOscillator()); vib.frequency.value = .15 + i * .03; var vg = track(AC.createGain()); vg.gain.value = 1.4; vib.connect(vg); vg.connect(o.frequency); vib.start();
          var swell = track(AC.createOscillator()); swell.frequency.value = .07 + i * .01; var swg2 = track(AC.createGain()); swg2.gain.value = pp[1] * .25; swell.connect(swg2); swg2.connect(og.gain); swell.start();
        });
        var m1 = loopSrc(whiteBuf); var mb1 = filt('bandpass', 3900, 1.5); var mg = track(AC.createGain()); mg.gain.value = .22; chain(m1, [filt('highpass', 3000), mb1], mg); mg.connect(baseGain);
        var sw = track(AC.createOscillator()); sw.frequency.value = .07; var swg = track(AC.createGain()); swg.gain.value = 1300; sw.connect(swg); swg.connect(mb1.frequency); sw.start();
        var m2 = loopSrc(whiteBuf); var mg2 = track(AC.createGain()); mg2.gain.value = .10; chain(m2, [filt('bandpass', 6400, .9)], mg2); mg2.connect(baseGain);
        var mb = loopSrc(brownBuf); var mlp = filt('lowpass', 105); var mbg = track(AC.createGain()); mbg.gain.value = .03; chain(mb, [mlp], mbg); mbg.connect(auxGain);
      } else {
        // 水 · 겨울 밤 호수 — 잠 잘 오는 부드러운 빗소리 백색소음
        //   저역 빗줄기(~180–550Hz) + 중역 빗방울 베드(~800–2400Hz, 로우패스 롤오프, 5kHz+ 컷) + 물방울 톡톡(예약) + 은은한 유리 하프(예약)
        var lowRain = loopSrc(brownBuf); chain(lowRain, [filt('bandpass', 330, .5)], baseGain);
        var midRain = loopSrc(whiteBuf); var mrg = track(AC.createGain()); mrg.gain.value = .55; chain(midRain, [filt('bandpass', 1500, .45), filt('lowpass', 2400, .5)], mrg); mrg.connect(baseGain);
        lfo = track(AC.createOscillator()); lfo.frequency.value = .11; lg = track(AC.createGain()); lg.gain.value = .12; lfo.connect(lg); lg.connect(mrg.gain); lfo.start();
        var rum = loopSrc(brownBuf); var rlp = filt('lowpass', 90); var rumG = track(AC.createGain()); rumG.gain.value = .55; chain(rum, [rlp], rumG); rumG.connect(auxGain); G.rumG = rumG;
      }
      applyVolumes(true);
    }

    function applyVolumes(instant) {
      if (!AC) return;
      var t = AC.currentTime;
      function set(param, v) {
        if (instant) { try { param.cancelScheduledValues(t); } catch (e) {} param.setValueAtTime(v, t); }
        else param.setTargetAtTime(v, t, .25);
      }
      var baseMul = (isoMode === 'onlyBgm' || isoMode === 'muteAll') ? 0 : 1;
      var auxMul = (isoMode === 'onlyBgm' || isoMode === 'muteAll') ? 0 : 1;
      if (G.baseGain) set(G.baseGain.gain, st.base * 0.55 * baseMul);
      if (G.auxGain) set(G.auxGain.gain, st.aux * 0.55 * auxMul);
      if (G.padOut) set(G.padOut.gain, 0);
      if (bgm) bgm.setVolume((isoMode === 'onlyAmb' || isoMode === 'muteAll') ? 0 : st.pad * 1.5);
      var m = st.on ? st.master : 0;
      if (instant) { master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(m, t); }
      else master.gain.setTargetAtTime(m, t, .15);
    }

    /* ---- 오행별 보조 소리 스케줄 ---- */
    function drop(t) {
      var f = rand(520, 1100);
      var o = AC.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.56, t + 0.12);
      var g = AC.createGain();
      var amp = rand(0.016, 0.052) * st.base;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(amp, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + rand(0.18, 0.4));
      o.connect(g); g.connect(master); g.connect(delayBus);
      o.start(t); o.stop(t + 0.55);
    }
    function swellThunder() {
      if (!G.rumG) return;
      var t = AC.currentTime;
      var g = G.rumG.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0.8, t);
      g.linearRampToValueAtTime(2.2, t + 1.6);
      g.linearRampToValueAtTime(0.8, t + 6.5);
      var o = AC.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(52, t); o.frequency.exponentialRampToValueAtTime(34, t + 3.2);
      var og = AC.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.22, t + 0.6);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
      o.connect(og); og.connect(G.auxGain);
      o.start(t); o.stop(t + 4.4);
    }
    function chirp(t) {
      var n = 2 + Math.floor(Math.random() * 3);
      for (var i = 0; i < n; i++) {
        var t0 = t + i * rand(0.11, 0.19);
        var f0 = rand(2300, 3600);
        var o = AC.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(f0, t0);
        o.frequency.exponentialRampToValueAtTime(f0 * rand(1.15, 1.45), t0 + 0.07);
        var g = AC.createGain(); var a = rand(0.03, 0.07);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(a, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
        o.connect(g); g.connect(G.auxGain);
        o.start(t0); o.stop(t0 + 0.14);
      }
    }
    function crackle(t) {
      var n = Math.round(rand(3, 8));
      for (var i = 0; i < n; i++) {
        var t0 = t + i * rand(0.02, 0.07);
        var src = AC.createBufferSource(); src.buffer = popBuf;
        var bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rand(1200, 3400); bp.Q.value = 1.2;
        var g = AC.createGain();
        var amp = rand(0.05, 0.14);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(amp, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + rand(0.03, 0.07));
        src.connect(bp); bp.connect(g); g.connect(G.auxGain);
        src.start(t0, rand(0, 0.04), 0.09);
      }
    }
    function cricket(t) {
      var n = 3 + Math.floor(Math.random() * 3);
      var f = rand(3800, 4600);
      for (var i = 0; i < n; i++) {
        var t0 = t + i * 0.075;
        var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        var g = AC.createGain(); var a = rand(0.016, 0.032);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(a, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
        o.connect(g); g.connect(G.auxGain);
        o.start(t0); o.stop(t0 + 0.05);
      }
    }
    function bell(t) {
      var notes = [880, 1318.5];
      if (Math.random() < .4) notes.push(1760);
      for (var i = 0; i < notes.length; i++) {
        var t0 = t + i * 0.22;
        var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = notes[i];
        var g = AC.createGain(); var a = 0.085 / (1 + i * 0.35);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(a, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.0);
        o.connect(g); g.connect(G.auxGain); g.connect(delayBus);
        o.start(t0); o.stop(t0 + 3.2);
      }
    }

    var CHORDS_BY_EL = {
      water: [
        [146.83, 185.00, 220.00, 277.18, 329.63],
        [123.47, 146.83, 185.00, 220.00, 277.18],
        [98.00, 123.47, 146.83, 185.00, 220.00],
        [110.00, 138.59, 164.81, 185.00, 246.94]
      ],
      wood: [
        [293.66, 369.99, 440.00, 554.37, 659.25],
        [329.63, 415.30, 493.88, 587.33, 739.99],
        [246.94, 311.13, 369.99, 440.00, 554.37],
        [369.99, 466.16, 554.37, 739.99, 880.00]
      ],
      fire: [
        [98.00, 123.47, 146.83, 174.61, 220.00],
        [110.00, 130.81, 164.81, 196.00, 246.94],
        [87.31, 110.00, 130.81, 164.81, 196.00]
      ],
      earth: [
        [130.81, 196.00, 261.63, 293.66],
        [146.83, 220.00, 293.66, 329.63],
        [110.00, 164.81, 220.00, 261.63]
      ],
      metal: [
        [392.00, 587.33, 783.99, 880.00],
        [523.25, 783.99, 1046.50, 1174.66],
        [440.00, 659.25, 880.00, 987.77]
      ]
    };
    function schedPad(t) {
      if (t < nextChordT) return;
      var chords = CHORDS_BY_EL[el] || CHORDS_BY_EL.water;
      var gap = el === 'metal' ? 12.5 : (el === 'fire' ? 9.0 : (el === 'wood' ? 7.5 : 8.5));
      nextChordT = t + gap;
      if (st.pad < 0.02) return;
      var chord = chords[chordIdx % chords.length]; chordIdx++;
      var dur = 11.5, attack = 2.6, release = 3.2;
      for (var i = 0; i < chord.length; i++) {
        for (var k = 0; k < 2; k++) {
          var o = AC.createOscillator();
          o.type = k === 0 ? (el === 'metal' ? 'sine' : 'triangle') : 'sine';
          o.frequency.value = chord[i];
          o.detune.value = k === 0 ? rand(-6, 6) : rand(-3, 3);
          var g = AC.createGain();
          var amp = (k === 0 ? 0.05 : 0.04) * (i === 0 ? 1.1 : (i === 1 ? 0.9 : 0.6)) * (el === 'metal' ? 0.6 : 1);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(amp, t + attack);
          g.gain.setValueAtTime(amp, t + dur - release);
          g.gain.linearRampToValueAtTime(0.0001, t + dur);
          o.connect(g); g.connect(G.padLp);
          o.start(t); o.stop(t + dur + 0.1);
        }
      }
    }

    // ---- 오행별 자연음 신스 (새 · 도자기 공명 · 금속 차임 · 유리 하프) ----
    function birdCall(t) {
      var n = 2 + Math.floor(Math.random() * 4);
      var base = rand(2300, 3800);
      for (var i = 0; i < n; i++) {
        var t0 = t + i * rand(0.09, 0.17);
        var o = AC.createOscillator(); o.type = Math.random() < .5 ? 'sine' : 'triangle';
        var f0 = base * rand(0.9, 1.15);
        o.frequency.setValueAtTime(f0, t0);
        o.frequency.exponentialRampToValueAtTime(f0 * rand(1.18, 1.5), t0 + 0.055);
        o.frequency.exponentialRampToValueAtTime(f0 * 0.92, t0 + 0.12);
        var g = AC.createGain(); var a = rand(0.035, 0.075) * (st.aux + 0.4);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(a, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
        o.connect(g); g.connect(G.auxGain); g.connect(delayBus);
        o.start(t0); o.stop(t0 + 0.18);
      }
    }
    function celadon(t) {
      var notes = [196.0, 293.66, 392.0];
      for (var i = 0; i < notes.length; i++) {
        var t0 = t + i * 0.07;
        var o = AC.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = notes[i];
        var g = AC.createGain(); var a = (0.10 / (1 + i * 0.55)) * (st.aux + 0.3);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(a, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.2 - i * 0.5);
        o.connect(g); g.connect(G.auxGain); g.connect(delayBus);
        o.start(t0); o.stop(t0 + 4.5);
      }
    }
    function windChime(t) {
      var bases = [440.0, 523.25, 587.33, 659.25];
      var base = pick(bases);
      var parts = [[1, 0.080], [1.004, 0.048], [2.71, 0.032], [5.12, 0.014]];
      for (var i = 0; i < parts.length; i++) {
        var t0 = t + i * rand(0.02, 0.06);
        var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = base * parts[i][0];
        var g = AC.createGain(); var a = parts[i][1] * (st.aux + 0.3);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(a, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.6 / (1 + i * 0.3));
        o.connect(g); g.connect(G.auxGain); g.connect(delayBus);
        o.start(t0); o.stop(t0 + 5.0);
      }
    }
    function glassHarp(t) {
      var f = pick([587.33, 659.25, 739.99, 880.0, 987.77, 1174.66]);
      var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      var g = AC.createGain(); var a = 0.032 * (st.aux + 0.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(a, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
      o.connect(g); g.connect(G.auxGain); g.connect(delayBus);
      o.start(t); o.stop(t + 4.0);
    }

    var nextCricketT = 0, nextHarpT = 0;
    function schedTick() {
      if (!AC || !st.on) return;
      var t = AC.currentTime;
      if (isoMode === 'onlyBgm' || isoMode === 'muteAll') return;
      if (el === 'water') {
        if (t >= nextDropT) { nextDropT = t + rand(0.22, 0.95); if (st.base > 0.02 && Math.random() < 0.7) drop(t); }
        if (t > nextRumbleT) { nextRumbleT = t + rand(26, 60); if (st.aux > 0.03) swellThunder(); }
        if (t > nextHarpT) { nextHarpT = t + rand(15, 28); if (st.aux > 0.02) glassHarp(t + 0.05); }
      } else if (el === 'wood') {
        if (t >= nextEventT) { nextEventT = t + rand(1.4, 4.6); if (st.aux > 0.02) birdCall(t + 0.05); }
      } else if (el === 'fire') {
        if (t >= nextEventT) { nextEventT = t + rand(0.6, 1.9); if (st.aux > 0.02) crackle(t + 0.05); }
        if (t >= nextCricketT) { nextCricketT = t + rand(2.2, 5.5); if (st.aux > 0.02) cricket(t + 0.05); }
      } else if (el === 'earth') {
        if (t >= nextEventT) { nextEventT = t + rand(6.0, 13.0); if (st.aux > 0.02) celadon(t + 0.05); }
      } else {
        if (t >= nextEventT) { nextEventT = t + rand(4.2, 8.0); if (st.aux > 0.02) windChime(t + 0.05); }
      }
    }

    function chime(soft) {
      if (!AC || !st.on) return;
      var t = AC.currentTime + 0.02;
      var notes = soft ? [659.25, 987.77] : [659.25, 830.61, 987.77, 1318.51];
      for (var i = 0; i < notes.length; i++) {
        var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = notes[i];
        var g = AC.createGain(); var a = (soft ? 0.07 : 0.11) / (1 + i * 0.35);
        var t0 = t + i * 0.16;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(a, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.6);
        o.connect(g); g.connect(master); g.connect(delayBus);
        o.start(t0); o.stop(t0 + 2.8);
      }
    }

    function unlock() {
      if (!SUPPORT) return false;
      if (!AC) {
        try {
          AC = new ACtor();
          master = AC.createGain(); master.gain.value = 0; master.connect(AC.destination);
          delayBus = AC.createDelay(0.6); delayBus.delayTime.value = 0.11;
          var fb = AC.createGain(); fb.gain.value = 0.3;
          var wet = AC.createGain(); wet.gain.value = 0.55;
          delayBus.connect(fb); fb.connect(delayBus); delayBus.connect(wet); wet.connect(master);
          build(); applyVolumes(true);
          if (window.NookBGM && !bgm) {
            bgm = window.NookBGM.make(AC, master, { element: el, volume: st.pad * 1.5 });
          }
          if (bgm) { bgm.setElement(el); bgm.setVolume(st.pad * 1.5); if (!bgm.isRunning()) bgm.start(); }
          tickTimer = setInterval(schedTick, 150);
        } catch (e) { AC = null; return false; }
      }
      if (AC.state === 'suspended') { try { AC.resume(); } catch (e) {} }
      return true;
    }

    function setOn(v) {
      st.on = !!v;
      if (st.on) { unlock(); if (AC) { try { AC.resume(); } catch (e) {} } if (bgm && !bgm.isRunning()) bgm.start(); }
      applyVolumes();
      savePrefs();
    }
    function setVol(name, v) { st[name] = clamp(v, 0, 1); if (AC) applyVolumes(); savePrefs(); }
    function setRoom(key) {
      if (el === key) { return; }
      el = key; nextChordT = 0; nextEventT = 0; nextRumbleT = 0; nextDropT = 0; nextCricketT = 0; nextHarpT = 0;
      if (AC) { build(); applyVolumes(true); }
      if (bgm) bgm.setElement(key);
    }
    function get(name) { return st[name]; }
    function isOn() { return st.on; }
    function state() { return { supported: SUPPORT, on: st.on, ctx: AC ? AC.state : 'none', initialized: !!AC, iso: isoMode, bgm: !!bgm }; }
    function setIsolate(mode) { isoMode = mode || 'none'; if (AC) applyVolumes(); return isoMode; }
    readPrefs();
    return { SUPPORT: SUPPORT, unlock: unlock, setOn: setOn, setVol: setVol, get: get, isOn: isOn, chime: chime, setRoom: setRoom, state: state, setIsolate: setIsolate };
  })();

  /* =========================================================
     뽀모도로 타이머 (25/5 · 50/10 · 자유)
     ========================================================= */
  var MODES = { '25': { focus: 25 * 60, rest: 5 * 60 }, '50': { focus: 50 * 60, rest: 10 * 60 }, 'free': { focus: 0, rest: 0 } };
  var T = { mode: '25', phase: 'focus', running: false, remain: 25 * 60, elapsed: 0, lastTs: 0, iv: null };
  var timerEl = $('timer'), phaseTxt = $('phaseTxt'), phaseEl = $('phase');
  var btnStart = $('btnStart'), btnStartTxt = $('btnStartTxt');
  var lastDisp = '';

  function fmt2(n) { n = Math.floor(n); return n < 10 ? '0' + n : '' + n; }
  function curSeconds() { return T.mode === 'free' ? T.elapsed : T.remain; }
  function paintTimer() {
    var s = Math.max(0, Math.floor(curSeconds()));
    var mm = Math.floor(s / 60), ss = s % 60;
    if (mm > 99) { mm = 99; ss = 59; }
    var text = fmt2(mm) + fmt2(ss);
    if (text === lastDisp) return;
    lastDisp = text;
    timerEl.innerHTML = '<span class="dg">' + text[0] + '</span><span class="dg">' + text[1] + '</span><span class="cl">:</span><span class="dg">' + text[2] + '</span><span class="dg">' + text[3] + '</span>';
    timerEl.setAttribute('aria-label', (T.mode === 'free' ? '지난 시간 ' : '남은 시간 ') + mm + '분 ' + fmt2(ss) + '초');
  }
  function hasProgress() {
    if (T.mode === 'free') return T.elapsed > 0.5;
    if (T.phase === 'rest') return false;
    return T.remain < MODES[T.mode].focus - 0.5;
  }
  function paintControls() {
    var running = T.running;
    btnStartTxt.textContent = running ? '멈춤' : (T.phase === 'rest' ? '휴식' : (hasProgress() ? '이어서' : '시작'));
    btnStart.setAttribute('aria-label', running ? '타이머 멈추기' : '타이머 시작');
    timerEl.classList.toggle('running', running);
    phaseTxt.textContent = T.mode === 'free' ? '자유' : (T.phase === 'rest' ? '휴식' : '집중');
    phaseEl.classList.toggle('is-rest', T.phase === 'rest' && T.mode !== 'free');
    var svg = btnStart.querySelector('svg');
    svg.innerHTML = running ? '<path d="M8.5 6v12M15.5 6v12"/>' : '<path d="M8 5.6v12.8l10-6.4z"/>';
  }
  function startTick() {
    if (T.iv) clearInterval(T.iv);
    T.lastTs = performance.now();
    T.iv = setInterval(onTick, 200);
  }
  function stopTick() { if (T.iv) { clearInterval(T.iv); T.iv = null; } }
  function onTick() {
    var now = performance.now();
    var dt = Math.min(0.5, (now - T.lastTs) / 1000);
    T.lastTs = now;
    if (T.mode === 'free') { T.elapsed += dt; }
    else { T.remain -= dt; if (T.remain <= 0) completePhase(); }
    paintTimer();
  }
  function beginTimer() {
    if (T.running) return;
    if (T.mode !== 'free' && T.phase === 'rest' && T.remain <= 0) T.remain = MODES[T.mode].rest;
    if (T.mode !== 'free' && T.phase === 'focus' && T.remain <= 0) T.remain = MODES[T.mode].focus;
    T.running = true;
    startTick();
    paintControls();
    Sound.unlock();
  }
  function pauseTimer() {
    if (!T.running) return;
    T.running = false;
    stopTick();
    paintControls();
  }
  function completePhase() {
    if (T.mode === 'free') return;
    if (T.phase === 'focus') {
      recordSession(MODES[T.mode].focus / 60);
      T.phase = 'rest'; T.remain = MODES[T.mode].rest;
      Sound.chime(false);
    } else {
      T.phase = 'focus'; T.remain = MODES[T.mode].focus; T.running = false; stopTick();
      Sound.chime(true);
    }
    paintControls(); paintTimer();
  }
  function resetTimer() {
    if (T.mode === 'free' && T.elapsed >= 60) recordSession(Math.floor(T.elapsed / 60));
    T.running = false;
    stopTick();
    if (T.mode === 'free') T.elapsed = 0; else { T.phase = 'focus'; T.remain = MODES[T.mode].focus; }
    lastDisp = '';
    paintTimer(); paintControls();
  }
  function setMode(mode) {
    if (!MODES[mode]) return;
    T.running = false; stopTick();
    T.mode = mode; T.phase = 'focus'; T.elapsed = 0; T.remain = mode === 'free' ? 0 : MODES[mode].focus;
    var chips = document.querySelectorAll('.mode-chip');
    for (var i = 0; i < chips.length; i++) chips[i].setAttribute('aria-pressed', chips[i].getAttribute('data-mode') === mode ? 'true' : 'false');
    lastDisp = '';
    paintTimer(); paintControls();
  }
  function recordSession(mins) {
    var k = seoulNow().key;
    var s = parseInt(ls.get('osh_sessions_' + k) || '0', 10) || 0;
    var m = parseInt(ls.get('osh_minutes_' + k) || '0', 10) || 0;
    ls.set('osh_sessions_' + k, s + 1);
    ls.set('osh_minutes_' + k, m + mins);
    paintToday();
  }
  function paintToday() {
    var k = seoulNow().key;
    var s = parseInt(ls.get('osh_sessions_' + k) || '0', 10) || 0;
    var m = parseInt(ls.get('osh_minutes_' + k) || '0', 10) || 0;
    $('todayRec').textContent = '오늘 ' + s + '회 · ' + Math.round(m) + '분';
  }

  /* =========================================================
     실시간 동접 (SSE) · 말 없는 함께하기
     ========================================================= */
  var sid = ss.get('osh_sid');
  if (!sid) {
    try { sid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('s' + Date.now() + Math.floor(Math.random() * 1e9)); } catch (e) { sid = 's' + Date.now() + Math.floor(Math.random() * 1e9); }
    ss.set('osh_sid', sid);
  }
  var es = null;
  var myState = null;
  var myStatus = '';
  var mySlot = 0;
  var myBreath = false;
  var breathStart = 0;
  var dwellers = {};
  var presetsCache = '';
  var roomCounts = { water: 0, wood: 0, fire: 0, earth: 0, metal: 0 };
  window.__osh = { lanternCount: 0, rippleCount: 0, lastLantern: null, lastRipple: null, stateLog: [] };
  var pulseTimer = null;
  function showPulse(text) {
    var el = $('pulseNote');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    if (pulseTimer) clearTimeout(pulseTimer);
    pulseTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function postJSON(url, data) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), keepalive: true })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .catch(function () { return { ok: false }; });
  }
  function postLeave(el) {
    if (!el) return;
    try {
      var blob = new Blob([JSON.stringify({ sid: sid })], { type: 'application/json' });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/room/' + el + '/leave', blob);
      else fetch('/api/room/' + el + '/leave', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid: sid }), keepalive: true });
    } catch (e) {}
  }

  function connectRoom(el) {
    if (es) { try { es.close(); } catch (e) {} es = null; }
    $('countText').textContent = '…';
    $('countDot').classList.add('off');
    es = new EventSource('/api/room/' + el + '/events?sid=' + encodeURIComponent(sid));
    es.addEventListener('state', function (ev) { try { handleState(JSON.parse(ev.data)); } catch (e) {} });
    es.addEventListener('lantern', function (ev) { try { onLanternEvent(JSON.parse(ev.data)); } catch (e) {} });
    es.addEventListener('ripple', function (ev) { try { onRippleEvent(JSON.parse(ev.data)); } catch (e) {} });
    es.onopen = function () { $('countDot').classList.remove('off'); };
    es.onerror = function () { $('countDot').classList.add('off'); };
  }

  function handleState(d) {
    myState = d;
    window.__osh.stateLog.push({ count: d.count, breathCount: d.breathCount, ts: d.ts });
    if (window.__osh.stateLog.length > 60) window.__osh.stateLog.shift();
    $('countDot').classList.remove('off');
    $('countText').textContent = d.count;
    var me = null;
    for (var i = 0; i < d.occupants.length; i++) { if (d.occupants[i].id === sid) { me = d.occupants[i]; break; } }
    if (me) { mySlot = me.slot; myStatus = me.status || ''; if (myBreath && !me.breath) { myBreath = false; } if (me.breath && !myBreath) { myBreath = true; breathStart = Date.now(); } }
    renderStatusChips(d.presets || []);
    paintStatus(myStatus);
    renderDwellers(d);
    updateBreath(d);
  }

  function renderDwellers(state) {
    var box = $('others');
    var seen = {};
    var list = state.occupants || [];
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      seen[o.id] = true;
      if (o.id === sid) continue;             // 나 자신은 원화 속 주인공 자리 — 다른 실제 접속자만 표시
      var b = dwellers[o.id];
      if (!b) {
        b = document.createElement('div');
        b.className = 'dweller';
        b.innerHTML = '<div class="dw-in"><svg class="dw-fig" viewBox="0 0 40 50" aria-hidden="true"><path d="M20 3c6.4 0 10.6 5.4 9.6 12.2-.7 4.8-3.8 7.6-3.8 11.4 5.8 2.1 9.8 7 10.8 15.4H3.4c1-8.4 5-13.3 10.8-15.4 0-3.8-3.1-6.6-3.8-11.4C9.4 8.4 13.6 3 20 3z"/></svg><svg class="dw-lamp" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 2.5c3 2.7 4.6 6.1 4.6 9.7 0 4.6-2 8.3-4.6 10.8-2.6-2.5-4.6-6.2-4.6-10.8 0-3.6 1.6-7 4.6-9.7z"/><path d="M12 25.5v2.5" stroke="#FFE9B5" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg><span class="dw-status"></span><span class="dw-halo"></span></div>';
        box.appendChild(b);
        dwellers[o.id] = b;
      }
      b.dataset.slot = o.slot;
      b.classList.toggle('breathing', !!o.breath);
      var stEl = b.querySelector('.dw-status');
      if (o.status) { stEl.textContent = o.status; stEl.style.display = ''; } else { stEl.style.display = 'none'; }
      positionDweller(b, o.slot);
    }
    for (var k in dwellers) {
      if (!seen[k]) { try { dwellers[k].remove(); } catch (e) {} delete dwellers[k]; }
    }
  }
  function positionDweller(b, slot) {
    var anchors = cfg.anchors;
    var a = anchors[slot % anchors.length];
    var p = FX.project(a[0], a[1]);
    b.style.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)';
  }
  function clearDwellers() {
    for (var k in dwellers) { try { dwellers[k].remove(); } catch (e) {} }
    dwellers = {};
  }

  function renderStatusChips(list) {
    var key = list.join('|');
    if (key === presetsCache) return;
    presetsCache = key;
    var box = $('statusChips');
    box.innerHTML = '';
    list.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'st-chip'; b.dataset.status = p; b.textContent = p;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', onStatusClick);
      box.appendChild(b);
    });
    paintStatus(myStatus);
  }
  function paintStatus(status) {
    var chips = document.querySelectorAll('#statusChips .st-chip');
    for (var i = 0; i < chips.length; i++) chips[i].setAttribute('aria-pressed', chips[i].dataset.status === status ? 'true' : 'false');
    var bub = $('myStatusBubble');
    if (bub) {
      if (status) { bub.textContent = status; bub.hidden = false; }
      else { bub.hidden = true; }
    }
  }
  function onStatusClick(e) {
    if (!currentEl) return;
    var s = e.currentTarget.dataset.status;
    var next = (myStatus === s) ? '' : s;
    myStatus = next;
    paintStatus(next);
    postJSON('/api/room/' + currentEl + '/status', { sid: sid, status: next });
    if (sheetOpen === 'sheetStatus') setTimeout(closeSheet, 220);
  }

  function updateBreath(state) {
    var bc = state.breathCount || 0;
    var banner = $('breathBanner');
    if (bc > 0) {
      banner.hidden = false;
      banner.textContent = bc >= 2 ? ('함께 숨 고르는 중 · ' + bc + '명') : '숨 고르는 중';
    } else {
      banner.hidden = true;
    }
    document.body.classList.toggle('breathing', myBreath);
    $('btnBreath').setAttribute('aria-pressed', myBreath ? 'true' : 'false');
  }

  function onLanternEvent(d) {
    var anchors = cfg.anchors;
    var slot = (typeof d.slot === 'number') ? d.slot : mySlot;
    var a = anchors[slot % anchors.length];
    FX.lantern(a[0], a[1]);
    window.__osh.lanternCount++;
    window.__osh.lastLantern = d;
    if (d.from === sid) { flashBtn($('btnLantern')); showPulse('등불 하나를 띄웠어'); }
    else showPulse('다른 이가 등불을 띄웠어');
  }
  function onRippleEvent(d) {
    var anchors = cfg.anchors;
    var slot = (typeof d.slot === 'number') ? d.slot : mySlot;
    var a = anchors[slot % anchors.length];
    FX.wave(a[0], a[1]);
    window.__osh.rippleCount++;
    window.__osh.lastRipple = d;
    if (d.from === sid) { flashBtn($('btnRipple')); showPulse('파동을 보냈어'); }
    else showPulse('다른 이가 파동을 보내왔어');
  }
  function flashBtn(btn) {
    btn.classList.remove('flash');
    void btn.offsetWidth;
    btn.classList.add('flash');
    setTimeout(function () { btn.classList.remove('flash'); }, 520);
  }

  /* =========================================================
     첫 입장 — 오행 진단
     ========================================================= */
  var diag = null;

  function parseDateVal(v) {
    var p = (v || '').split('-');
    if (p.length !== 3) return null;
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    if (!(y >= 1900 && y <= 2100) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
    return { y: y, m: m, d: d };
  }

  function renderAltChips(counts) {
    var box = $('altChips');
    box.innerHTML = '';
    ROOM_ORDER.forEach(function (key) {
      var r = ROOMS[key];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'alt-chip'; b.dataset.room = key;
      b.title = r.ko + '(' + r.han + ') · ' + r.room;
      b.setAttribute('aria-label', r.ko + '(' + r.han + ') ' + r.season + ' 쉼터');
      b.innerHTML = '<i>' + r.han + '</i><small data-cnt="' + key + '">' + (counts[key] || 0) + '명</small>';
      b.addEventListener('click', function () { enterRoom(key); });
      box.appendChild(b);
    });
  }
  function refreshAltCounts() {
    var els = document.querySelectorAll('#altChips [data-cnt]');
    for (var i = 0; i < els.length; i++) els[i].textContent = (roomCounts[els[i].dataset.cnt] || 0) + '명';
    var dc = $('diagCount');
    if (dc && diag) dc.textContent = roomCounts[ELEM_TO_ROOM[diag.res.primary]] || 0;
  }

  function refreshRoomCounts() {
    return fetch('/api/rooms', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.counts) { roomCounts = d.counts; refreshAltCounts(); renderRoomList(roomCounts); } })
      .catch(function () {});
  }

  // 오늘의 운세 — public/saju-data.js 의 공용 엔진(일간 × 오늘 일진 십성/상생·상극) + 팔자 원국의 보완 오행(res.weak)
  var computeFortune = NS.computeFortune;
  function readHourFromSelect(sel) {
    if (!sel) return null;
    var v = sel.value;
    if (v === '' || v == null) return null;
    var h = parseInt(v, 10);
    return isNaN(h) ? null : h;
  }

  function runDiagnose() {
    if (Sound.isOn()) Sound.unlock();
    var errEl = $('entryErr');
    errEl.textContent = '';
    var dv = $('bdate').value;
    var pd = parseDateVal(dv);
    if (!pd) { errEl.textContent = '생년월일을 먼저 넣어 줘.'; return; }
    var hour = readHourFromSelect($('bsijin'));
    var res = calcSaju(pd.y, pd.m, pd.d, hour);
    var fortune = computeFortune(res);
    diag = { res: res, fortune: fortune };
    var primRoom = ELEM_TO_ROOM[res.primary];
    var r = ROOMS[primRoom];
    var cnt = roomCounts[primRoom] || 0;
    var pKo = res.primary + '(' + ELEM_HAN[res.primary] + ')';

    // 2단계 빌드 — 오늘의 점수 · 운세 · 보완할 오행(타고난 팔자 원국만으로 계산, 일진 미포함)
    $('scoreNum').textContent = fortune.score;
    var arc = $('scoreArc');
    if (arc) {
      var C = 2 * Math.PI * 60;
      arc.style.strokeDasharray = C.toFixed(1);
      arc.style.strokeDashoffset = C.toFixed(1);
      setTimeout(function () { arc.style.strokeDashoffset = (C * (1 - fortune.score / 100)).toFixed(1); }, 80);
    }
    if ($('todayDate')) {
      var sn = seoulNow();
      var wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(sn.y, sn.m - 1, sn.d)).getUTCDay()];
      $('todayDate').textContent = sn.y + '년 ' + sn.m + '월 ' + sn.d + '일 ' + wd + '요일';
    }
    $('fortuneLine').textContent = fortune.text;
    $('weakLine').innerHTML = '내 팔자에 보완해야 하는 오행은 <b>' + esc(weakTxt(res)) + '</b> · 지금 실제 <b id="diagCount">' + cnt + '</b>명 머무는 중';
    if ($('enterHan')) $('enterHan').textContent = r.han;
    if ($('enterLabel')) $('enterLabel').textContent = '';
    $('btnEnter').setAttribute('aria-label', pKo + ' ' + r.season + ' 입장');
    $('btnEnter').dataset.room = primRoom;
    renderAltChips(roomCounts);

    // 배경을 부족한 오행 방 원화로 부드럽게 크로스페이드
    var next = $('entryBgNext');
    next.style.backgroundImage = 'url("' + r.art + '")';
    next.classList.add('show');
    setTimeout(function () {
      $('entryBg').style.backgroundImage = 'url("' + r.art + '")';
      next.classList.remove('show');
      setTimeout(function () { next.style.backgroundImage = ''; }, 1600);
    }, 1650);

    $('step1').hidden = true;
    $('step2').hidden = false;
    $('entryScreen').dataset.step = '2';
    $('altChips').hidden = true;
    $('btnOtherRooms').setAttribute('aria-expanded', 'false');
    ls.set('osh_birth_date', dv);
    ls.set('osh_birth_time', hour === null ? '' : String(hour));
    NS.setProfile(dv, hour);
    fetch('/api/rooms', { cache: 'no-store' }).then(function (x) { return x.json(); }).then(function (d) {
      if (d && d.counts) { roomCounts = d.counts; refreshAltCounts(); }
    }).catch(function () {});
    // 초대 링크로 들어온 친구: 생년월일을 넣으면 자동으로 궁합 결과가 열리고 +30P 보너스
    if (PENDING_INVITE && !INVITE_OPENED) {
      var ipd = parseDateVal(PENDING_INVITE.d);
      if (ipd) {
        INVITE_OPENED = true;
        var inviterRes = calcSaju(ipd.y, ipd.m, ipd.d, PENDING_INVITE.h);
        var compat = NS.compatibility(res, inviterRes, { aName: '나', bName: PENDING_INVITE.n || '친구' });
        var bonus = NS.claimInviteBonus(PENDING_INVITE);
        setTimeout(function () {
          openSajuUI('compat', {
            compat: compat,
            notice: bonus > 0 ? ('🎉 초대 링크로 들어온 보너스 +' + bonus + 'P가 지급됐어요! ' + (PENDING_INVITE.n || '친구') + '와의 궁합을 열어 봐.') : ''
          });
        }, 420);
      }
    }
  }

  function backToStep1() {
    $('step2').hidden = true;
    $('step1').hidden = false;
    $('entryScreen').dataset.step = '1';
    $('entryBg').style.backgroundImage = '';
  }

  /* 상단 HUD: 水 · N 중앙 표시와 우상단 버튼(3D·사주·소리·감상)이 겹치지 않게 6px 간격으로 왼쪽으로 밀어 준다 */
  function layoutTopHud() {
    var tc = document.querySelector('#roomScreen .hud-topcenter');
    var nav = document.querySelector('#roomScreen .hud-topright');
    if (!tc || !nav || !nav.offsetWidth) return;
    // transform과 무관하게 자연 위치(화면 중앙) 기준으로 겹침을 계산해 6px 간격만큼 왼쪽으로 민다
    var navLeft = nav.getBoundingClientRect().left;
    var naturalRight = window.innerWidth / 2 + tc.offsetWidth / 2;
    var shift = Math.max(0, Math.ceil(naturalRight + 6 - navLeft));
    tc.style.transform = shift ? 'translateX(calc(-50% - ' + shift + 'px))' : 'translateX(-50%)';
  }

  /* =========================================================
     입장 · 방 이동
     ========================================================= */
  function enterRoom(key) {
    if (Sound.isOn()) Sound.unlock();
    if (!ROOMS[key]) key = 'water';
    if (!CLASSIC) { window.location.href = worldUrl(key); return; }
    var old = currentEl;
    if (old === key) return;
    currentEl = key; cfg = ROOMS[key];    document.body.dataset.screen = 'room';
    document.body.dataset.el = key;
    document.documentElement.style.setProperty('--focusY', (cfg.focusY * 100).toFixed(1) + '%');
    $('entryScreen').hidden = true;
    $('roomScreen').hidden = false;
    var b3 = $('btn3d'); if (b3) { b3.hidden = false; b3.href = worldUrl(key); }
    $('art').style.backgroundImage = 'url("' + cfg.art + '")';
    $('giunHan').textContent = cfg.han;
    showRoomTitle(cfg.ko + '(' + cfg.han + ') · ' + cfg.room);
    FX.setRoom(key);
    Sound.setRoom(key);
    paintSoundSheetLabels();
    paintSliders();

    clearDwellers();
    myStatus = ''; myBreath = false; breathStart = 0; mySlot = 0;
    myState = null;
    document.body.classList.remove('breathing');
    updateBreath({ breathCount: 0 });
    closeSheet();

    if (old && old !== key) postLeave(old);
    connectRoom(key);

    paintToday();
    applySijin(sijinIndex(seoulNow().h), true);
    renderRoomList(roomCounts);
    layoutTopHud();
    requestAnimationFrame(layoutTopHud);
    setTimeout(layoutTopHud, 120);
  }

  function renderRoomList(counts) {
    var ul = $('roomList');
    if (!ul) return;
    var h = '';
    ROOM_ORDER.forEach(function (key) {
      var r = ROOMS[key];
      var now = (key === currentEl);
      h += '<li><button type="button" class="room-item' + (now ? ' now' : '') + '" data-room="' + key + '" title="' + r.ko + '(' + r.han + ') · ' + r.room + '">' +
        '<span class="r-mark">' + r.han + '</span><b>' + r.ko + ' · ' + r.season + '</b>' +
        '<span class="tag">' + (counts[key] || 0) + '</span></button></li>';
    });
    ul.innerHTML = h;
    var btns = ul.querySelectorAll('.room-item');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () { enterRoom(this.dataset.room); });
    }
  }

  /* =========================================================
     시트 · 사운드 UI
     ========================================================= */
  var roomTitleTimer = null;
  function showRoomTitle(text) {
    var el = $('roomTitle');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    if (roomTitleTimer) clearTimeout(roomTitleTimer);
    roomTitleTimer = setTimeout(function () { el.classList.remove('show'); }, 2800);
  }
  var sheetOpen = null;
  function openSheet(id) {
    if (sheetOpen) closeSheet();
    var el = $(id);
    el.classList.add('on'); el.setAttribute('aria-hidden', 'false');
    $('scrim').classList.add('on');
    sheetOpen = id;
    var f = el.querySelector('button');
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 360);
  }
  function closeSheet() {
    if (!sheetOpen) return;
    var el = $(sheetOpen);
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true');
    $('scrim').classList.remove('on');
    sheetOpen = null;
  }

  var SHEET_SAJU_SYNCED = false;
  function openSajuSheet() {
    openSheet('sheetSaju');
    // 첫 입장 폼과 시트 폼 동기화
    if (!SHEET_SAJU_SYNCED || !$('sdate').value) {
      $('sdate').value = $('bdate').value;
      $('ssijin').value = $('bsijin').value;
      SHEET_SAJU_SYNCED = true;
    }
    if (diag) {
      renderPillarsInto(diag.res, 'sPillars', 'sElemBars', null);
      $('sajuRead').innerHTML = readHTML(diag.res);
      $('sajuOut').hidden = false;
    }
    renderRoomList(roomCounts);
    refreshRoomCounts();
  }
  function runSajuSheet() {
    var err = $('sajuErr'); err.textContent = '';
    var pd = parseDateVal($('sdate').value);
    if (!pd) { err.textContent = '생년월일을 먼저 넣어 줘.'; return; }
    var hour = readHourFromSelect($('ssijin'));
    var res = calcSaju(pd.y, pd.m, pd.d, hour);
    diag = { res: res };
    renderPillarsInto(res, 'sPillars', 'sElemBars', null);
    $('sajuRead').innerHTML = readHTML(res);
    $('sajuOut').hidden = false;
    ls.set('osh_birth_date', $('sdate').value);
    ls.set('osh_birth_time', hour === null ? '' : String(hour));
  }

  function paintSoundSheetLabels() {
    if (!currentEl) return;
    $('lblBase').textContent = cfg.base.label; $('subBase').textContent = cfg.base.sub;
    $('lblAux').textContent = cfg.aux.label; $('subAux').textContent = cfg.aux.sub;
  }
  var Paint = {
    sound: function () {
      var on = Sound.isOn();
      $('btnSoundOn').setAttribute('aria-pressed', on ? 'true' : 'false');
      $('soundOnTxt').textContent = on ? '소리 끄기' : '소리 켜기';
      $('btnSound').setAttribute('aria-pressed', on ? 'true' : 'false');
      $('btnSound').setAttribute('aria-label', on ? '소리 켜짐 — 누르면 음소거' : '음소거됨 — 누르면 소리 켜기');
    }
  };
  function paintSliders() {
    var map = { base: 'vBase', aux: 'vAux', pad: 'vPad', master: 'vMaster' };
    Object.keys(map).forEach(function (k) {
      var el = $(map[k]);
      var v = Math.round(Sound.get(k) * 100);
      el.value = v;
      el.style.setProperty('--fill', v + '%');
      $('o' + k.charAt(0).toUpperCase() + k.slice(1)).textContent = v;
    });
  }

  /* =========================================================
     이벤트 배선
     ========================================================= */
  $('entryForm').addEventListener('submit', function (e) { e.preventDefault(); runDiagnose(); });
  $('btnEnter').addEventListener('click', function () {
    var room = this.dataset.room || 'water';
    var sec = $('step2');
    if (sec && !sec.classList.contains('entering')) {
      sec.classList.add('entering');
      setTimeout(function () { enterRoom(room); }, 480);
      setTimeout(function () { sec.classList.remove('entering'); }, 2400);
    } else if (!sec) { enterRoom(room); }
  });
  $('btnOtherRooms').addEventListener('click', function () {
    var box = $('altChips');
    if ($('shareSheet')) $('shareSheet').hidden = true;
    box.hidden = !box.hidden;
    this.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
  });
  $('btnBack').addEventListener('click', backToStep1);
  if ($('btnScore')) $('btnScore').addEventListener('click', function () { openSajuUI('tendency'); });
  (function wireShare() {
    var sheet = $('shareSheet');
    if (!sheet) return;
    $('btnShare').addEventListener('click', function () {
      var box = $('altChips'); if (box) { box.hidden = true; $('btnOtherRooms').setAttribute('aria-expanded', 'false'); }
      sheet.hidden = !sheet.hidden;
    });
    function invText() {
      var inv = NS.makeInviteLink(NS.getProfile());
      var nm = (NS.getProfile() && NS.getProfile().n) || '나';
      return { url: inv.url, msg: '[Nook] ' + nm + '의 사주 링크야. 링크로 들어가서 생년월일 넣으면 우리 궁합 5유형 풀이랑 +30P 보너스가 열려 ' + inv.url };
    }
    $('shareNative').addEventListener('click', function () {
      var t = invText();
      if (navigator.share) { try { navigator.share({ title: 'Nook 사주 궁합', text: t.msg, url: t.url }).catch(function () {}); } catch (e) { copyPlain(t.url); } }
      else copyPlain(t.url);
      sheet.hidden = true;
    });
    $('shareSms').addEventListener('click', function () {
      var t = invText();
      try { location.href = 'sms:?&body=' + encodeURIComponent(t.msg); } catch (e) {}
      sheet.hidden = true;
    });
    $('shareCopy').addEventListener('click', function () {
      var t = invText(); copyPlain(t.url); sheet.hidden = true;
      if (typeof showPulse === 'function') showPulse('초대 링크를 복사했어');
    });
  })();
  function copyPlain(text) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).catch(function () {}); return true; } } catch (e) {}
    try {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); return true;
    } catch (e2) { return false; }
  }
  (function buildPortalMotes() {
    var host = $('portalMotes');
    if (!host) return;
    for (var i = 0; i < 18; i++) {
      var s = document.createElement('span');
      s.className = 'mote';
      var ang = (i / 18) * Math.PI * 2 + (i % 3) * 0.4;
      var rad = 42 + (i * 37 % 46);
      s.style.setProperty('--mx', (Math.cos(ang) * rad).toFixed(1) + 'px');
      s.style.setProperty('--my', (Math.sin(ang) * rad * 0.82 + 24).toFixed(1) + 'px');
      s.style.left = '0px'; s.style.top = '0px';
      s.style.animationDuration = (4.8 + (i * 0.73) % 4.2).toFixed(2) + 's';
      s.style.animationDelay = (-(i * 0.61) % 6).toFixed(2) + 's';
      s.style.width = s.style.height = (2.2 + (i % 4) * 0.9).toFixed(1) + 'px';
      host.appendChild(s);
    }
  })();

  $('btnStatus').addEventListener('click', function () {
    openSheet('sheetStatus');
    paintStatus(myStatus);
  });
  $('btnSaju').addEventListener('click', function () { openSajuUI('tendency'); });
  if ($('btnEntrySaju')) $('btnEntrySaju').addEventListener('click', function () { openSajuUI('tendency'); });
  if (window.NookSajuUI) window.NookSajuUI.setOhaengHandler(openSajuSheet);
  $('btnSound').addEventListener('click', function () {
    var willOn = !Sound.isOn();
    Sound.setOn(willOn);
    if (willOn) Sound.unlock();
    Paint.sound();
    if (typeof showPulse === 'function') showPulse(willOn ? '소리 켜짐' : '음소거');
  });
  if ($('btnOpenMixer')) $('btnOpenMixer').addEventListener('click', function () {
    openSheet('sheetSound');
    if (Sound.isOn()) Sound.unlock();
    Paint.sound(); paintSliders(); paintSoundSheetLabels();
  });
  $('btnCalm').addEventListener('click', function () {
    document.body.classList.add('calm');
    var hint = $('calmHint');
    hint.classList.add('show');
    setTimeout(function () { hint.classList.remove('show'); }, 2600);
  });
  $('calmTap').addEventListener('click', function () { document.body.classList.remove('calm'); });
  $('scrim').addEventListener('click', closeSheet);
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) { b.addEventListener('click', closeSheet); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (sheetOpen) closeSheet();
      else if (document.body.classList.contains('calm')) document.body.classList.remove('calm');
    }
  });

  $('btnSoundOn').addEventListener('click', function () {
    if (!Sound.isOn() && !Sound.SUPPORT) { $('audioNote').textContent = '이 기기에서는 소리를 만들 수 없어. (AudioContext를 지원하지 않아.)'; return; }
    var willOn = !Sound.isOn();
    Sound.setOn(willOn);
    if (willOn) Sound.unlock();
    Paint.sound();
  });
  ['base', 'aux', 'pad', 'master'].forEach(function (k) {
    var map = { base: 'vBase', aux: 'vAux', pad: 'vPad', master: 'vMaster' };
    var el = $(map[k]);
    el.addEventListener('input', function () {
      var v = parseInt(el.value, 10) || 0;
      Sound.setVol(k, v / 100);
      el.style.setProperty('--fill', v + '%');
      $('o' + k.charAt(0).toUpperCase() + k.slice(1)).textContent = v;
      if (!Sound.isOn() && Sound.SUPPORT) { Sound.setOn(true); Sound.unlock(); Paint.sound(); }
    });
  });

  btnStart.addEventListener('click', function () { if (T.running) pauseTimer(); else beginTimer(); });
  $('btnReset').addEventListener('click', resetTimer);
  Array.prototype.forEach.call(document.querySelectorAll('.mode-chip'), function (chip) {
    chip.addEventListener('click', function () { var m = chip.getAttribute('data-mode'); if (m !== T.mode) setMode(m); });
  });

  $('btnLantern').addEventListener('click', function () {
    if (!currentEl) return;
    postJSON('/api/room/' + currentEl + '/lantern', { sid: sid });
  });
  $('btnRipple').addEventListener('click', function () {
    if (!currentEl) return;
    postJSON('/api/room/' + currentEl + '/ripple', { sid: sid });
  });
  $('btnBreath').addEventListener('click', function () {
    if (!currentEl) return;
    var next = !myBreath;
    myBreath = next;
    breathStart = Date.now();
    document.body.classList.toggle('breathing', myBreath);
    $('btnBreath').setAttribute('aria-pressed', myBreath ? 'true' : 'false');
    postJSON('/api/room/' + currentEl + '/breath', { sid: sid, on: next });
  });

  $('btnSajuGo').addEventListener('click', runSajuSheet);

  window.addEventListener('pagehide', function () { postLeave(currentEl); });
  window.addEventListener('resize', function () { if (myState) renderDwellers(myState); layoutTopHud(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { if (myState) renderDwellers(myState); }, 250); });

  // 숨 고르기 문구 주기 (들숨 4초 · 날숨 6초)
  setInterval(function () {
    if (!document.body.classList.contains('breathing')) return;
    var t = (Date.now() - breathStart) % 10000;
    $('breathTxt').textContent = t < 4000 ? '들이쉬어…' : '내쉬어…';
  }, 150);

  // 가끔 서버와 세션을 맞춰 둔다 (하트비트)
  setInterval(function () {
    if (!currentEl) return;
    postJSON('/api/heartbeat', { sid: sid });
  }, 20000);

  /* =========================================================
     접속 화면 캔버스 — 은은한 안개 · 빛 입자 흐름
     ========================================================= */
  (function EntryFX() {
    var cv = $('entryFx'); if (!cv) return;
    var ctx = cv.getContext('2d');
    var w = 0, h = 0, dpr = 1, parts = [], mists = [], lastT = 0;
    function resize() {
      w = window.innerWidth; h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts = []; mists = [];
      var n = reduceMotion ? 14 : clamp(Math.round(w * h / 22000), 22, 64);
      for (var i = 0; i < n; i++) parts.push({ x: rand(0, w), y: rand(0, h), r: rand(.8, 2.4), vy: rand(-9, -2), vx: rand(-5, 5), ph: rand(0, TAU), f: rand(.3, 1.2) });
      for (var j = 0; j < 3; j++) mists.push({ x: rand(-.2, .8) * w, y: rand(.15, .7) * h, r: rand(.35, .55) * w, vx: rand(4, 12) * (j % 2 ? 1 : -0.6), ph: rand(0, TAU), a: rand(.05, .1) });
    }
    function draw(now) {
      requestAnimationFrame(draw);
      if (document.body.dataset.screen !== 'entry' || $('entryScreen').hidden) { lastT = now; return; }
      var dt = lastT ? Math.min(.05, (now - lastT) / 1000) : .016; lastT = now;
      var t = now / 1000;
      ctx.clearRect(0, 0, w, h);
      for (var m = 0; m < mists.length; m++) {
        var ms = mists[m];
        ms.x += ms.vx * dt;
        if (ms.x > w + ms.r) ms.x = -ms.r; if (ms.x < -ms.r) ms.x = w + ms.r;
        var my = ms.y + Math.sin(t * .12 + ms.ph) * 18;
        var g = ctx.createRadialGradient(ms.x, my, 0, ms.x, my, ms.r);
        g.addColorStop(0, 'rgba(214,232,255,' + ms.a.toFixed(3) + ')');
        g.addColorStop(1, 'rgba(214,232,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ms.x, my, ms.r, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.x += (p.vx + Math.sin(t * p.f + p.ph) * 6) * dt;
        p.y += p.vy * dt;
        if (p.y < -10) { p.y = h + 10; p.x = rand(0, w); }
        if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
        var a = .25 + .55 * Math.pow(.5 + .5 * Math.sin(t * p.f * 1.6 + p.ph), 2);
        ctx.fillStyle = 'rgba(255,240,208,' + (a * .75).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        if (a > .5) { ctx.fillStyle = 'rgba(255,236,196,' + (a * .22).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.4, 0, TAU); ctx.fill(); }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(draw);
  })();

  /* =========================================================
     초기화
     ========================================================= */
  (function init() {
    // ---- 사운드 자동 시작: 기본 ON, 첫 제스처(스피커 음소거 버튼 제외)에서 unlock ----
    if (Sound.SUPPORT) {
      if (Sound.isOn()) Sound.unlock();   // 데스크톱: 즉시 재생 / iOS: 제스처 전까지 suspended
      var armEvents = ['pointerdown', 'touchstart', 'click', 'keydown'];
      var cleanupArm = function () { armEvents.forEach(function (n) { document.removeEventListener(n, armAudio, true); }); };
      var armAudio = function (e) {
        var t = e && e.target;
        if (t && t.closest && t.closest('#btnSound, #btnSoundOn')) return;   // 음소거 버튼은 제외
        cleanupArm();
        if (Sound.isOn()) Sound.unlock();
      };
      armEvents.forEach(function (n) { document.addEventListener(n, armAudio, true); });
    }
    window.__nook2d = {
      audio: function () { return Sound.state(); },
      iso: function (mode) { return Sound.setIsolate(mode); },
      isOn: function () { return Sound.isOn(); }
    };
    applySijin(sijinIndex(seoulNow().h));
    paintTimer(); paintControls(); paintToday();
    Paint.sound(); paintSliders();

    // ?classic=1&room=water — 3D 월드에서 "2D 방으로 보기"로 들어온 경우 바로 2D 방을 연다
    var qRoom = (location.search.match(/[?&]room=(water|wood|fire|earth|metal)(?:&|$)/) || [])[1];
    if (CLASSIC && qRoom) setTimeout(function () { enterRoom(qRoom); }, 0);

    var sd = ls.get('osh_birth_date');
    if (sd) $('bdate').value = sd;
    var stv = ls.get('osh_birth_time');
    if (stv !== null) { $('bsijin').value = stv; }
    if (PENDING_INVITE) {
      var invEl = $('entryInvite');
      if (invEl) {
        invEl.hidden = false;
        invEl.innerHTML = '💌 <b>' + esc(PENDING_INVITE.n || '친구') + '</b>님이 보낸 사주 초대예요. 네 생년월일을 넣으면 <b>궁합 5유형 풀이</b>가 열리고 <b>+30P</b>가 지급돼.';
      }
      if (!sd) $('bdate').value = '';
      $('step1').setAttribute('data-invite', '1');
    }
    if (!Sound.SUPPORT) {
      $('audioNote').textContent = '이 기기에서는 소리를 만들 수 없어. (AudioContext를 지원하지 않아.)';
      ['vBase', 'vAux', 'vPad', 'vMaster'].forEach(function (id) { $(id).disabled = true; });
      $('btnSoundOn').disabled = true;
    }

    renderAltChips(roomCounts);
    refreshRoomCounts();
    setInterval(function () {
      if (document.body.dataset.screen === 'entry' || sheetOpen === 'sheetSaju') refreshRoomCounts();
      var n = seoulNow();
      var idx = sijinIndex(n.h);
      if (idx !== curSijin) applySijin(idx);
      paintToday();
    }, 8000);
  })();
})();
