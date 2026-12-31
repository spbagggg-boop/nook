/* Nook v6 — 사주 · 일간궁합 · 운세 · 궁합 바텀시트 (무채색 SKY 유리)
 * window.NookSaju (saju-data.js) 위에서 동작. window.NookSajuUI 로 공개.
 */
(function (global) {
  'use strict';
  var NS = global.NookSaju;
  if (!NS) return;
  var doc = global.document;

  var SIJIN_ROWS = [
    [0, '자시 子 · 23:00–01:00'], [2, '축시 丑 · 01:00–03:00'], [4, '인시 寅 · 03:00–05:00'], [6, '묘시 卯 · 05:00–07:00'],
    [8, '진시 辰 · 07:00–09:00'], [10, '사시 巳 · 09:00–11:00'], [12, '오시 午 · 11:00–13:00'], [14, '미시 未 · 13:00–15:00'],
    [16, '신시 申 · 15:00–17:00'], [18, '유시 酉 · 17:00–19:00'], [20, '술시 戌 · 19:00–21:00'], [22, '해시 亥 · 21:00–23:00']
  ];
  var TABS = [
    { key: 'tendency', label: '성향' },
    { key: 'ilgan', label: '일간궁합' },
    { key: 'y2027', label: '2027' },
    { key: 'wealth', label: '재물' },
    { key: 'love', label: '애정' },
    { key: 'work', label: '직장' },
    { key: 'compat', label: '궁합' }
  ];
  var FREE = { tendency: 1, ilgan: 1, compat: 1 };

  var st = {
    open: false, tab: 'tendency', profile: null, editingProfile: false,
    inviteKey: null, compat: null, compatError: '', notice: '', onOhaeng: null
  };
  var cache = { chartKey: '', res: null, texts: null, scores: null, ilgan: null, months: null, balance: null };
  var root = null, scrim = null, panel = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return doc.getElementById(id); }
  function sijinLabel(h) {
    if (h === null || h === undefined) return '시 모름';
    for (var i = 0; i < SIJIN_ROWS.length; i++) if (SIJIN_ROWS[i][0] === h) return SIJIN_ROWS[i][1];
    return '시 모름';
  }
  function sjSelect(id, withUnknown) {
    var h = '<select id="' + id + '" aria-label="태어난 시진">';
    if (withUnknown) h += '<option value="">모름</option>';
    SIJIN_ROWS.forEach(function (r) { h += '<option value="' + r[0] + '">' + r[1] + '</option>'; });
    h += '</select>';
    return h;
  }
  function profileKey(p) { return (p ? p.d + '|' + (p.h === null || p.h === undefined ? '' : p.h) : 'none'); }
  function dateLabel(p) {
    if (!p) return '';
    var parts = String(p.d).split('-');
    var s = parts[0] + '.' + parts[1] + '.' + parts[2];
    if (p.h !== null && p.h !== undefined) {
      var hh = p.h + 1; // 시진 중심 시각 (자시 0→00:00, 묘시 6→06:00 …)
      s += ' · ' + (hh < 10 ? '0' : '') + hh + ':00';
    }
    return s;
  }
  function getData() {
    var p = st.profile;
    if (!p) return null;
    if (cache.chartKey !== profileKey(p)) {
      var res = NS.sajuFromProfile(p);
      cache.chartKey = profileKey(p);
      cache.res = res;
      cache.texts = res ? NS.allCategoryTexts(res) : null;
      cache.scores = res ? NS.v6Scores(res) : null;
      cache.ilgan = res ? NS.ilganCompat(res) : null;
      cache.months = res ? NS.monthly2027(res) : null;
      cache.balance = res ? NS.v6Balance(res) : null;
    }
    return cache.res ? cache : null;
  }

  /* ---------- DOM ---------- */
  function build() {
    if (root) return;
    root = doc.createElement('div');
    root.id = 'sajuRoot';
    root.innerHTML =
      '<div class="saju-scrim" id="sajuScrim"></div>' +
      '<section class="saju-panel" id="sajuPanel" role="dialog" aria-modal="true" aria-labelledby="sajuUiTitle" aria-hidden="true">' +
        '<div class="saju-handle" aria-hidden="true"></div>' +
        '<div class="saju-top">' +
          '<h2 id="sajuUiTitle">사주</h2>' +
          '<span class="saju-pts" id="sajuPts" aria-label="내 포인트"></span>' +
          '<div class="saju-date-wrap"><span class="saju-date" id="sajuDate"></span>' +
          '<button class="saju-edit" type="button" data-act="edit-profile">바꾸기</button></div>' +
          '<button class="saju-close" type="button" data-act="close" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '</div>' +
        '<div id="sajuProfile"></div>' +
        '<nav class="saju-tabs" id="sajuTabs" role="tablist" aria-label="사주 카테고리"></nav>' +
        '<div class="saju-body" id="sajuBody"></div>' +
      '</section>';
    doc.body.appendChild(root);
    scrim = $('sajuScrim'); panel = $('sajuPanel');
    scrim.addEventListener('click', close);
    panel.addEventListener('click', onPanelClick);
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st.open) close(); });
    global.addEventListener('nook:points', function () { refreshPoints(); });
  }

  function onPanelClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act === 'close') { close(); return; }
    if (act === 'tab') { selectTab(t.getAttribute('data-tab')); return; }
    if (act === 'edit-profile') { st.editingProfile = !st.editingProfile; renderProfile(); return; }
    if (act === 'save-profile') { saveProfileForm(); return; }
    if (act === 'unlock-points') { unlockWithPoints(t.getAttribute('data-key')); return; }
    if (act === 'show-invite') { st.inviteKey = t.getAttribute('data-key'); renderBody(); return; }
    if (act === 'invite') { sendInvite(t.getAttribute('data-method'), t.getAttribute('data-key')); return; }
    if (act === 'compat-go') { runCompatForm(); return; }
    if (act === 'compat-again') { st.compat = null; st.compatError = ''; st.notice = ''; renderBody(); return; }
    if (act === 'ohaeng') { if (typeof st.onOhaeng === 'function') { close(); st.onOhaeng(); } return; }
  }

  /* ---------- open / close ---------- */
  function open(opts) {
    opts = opts || {};
    build();
    st.open = true;
    st.profile = NS.getProfile();
    st.editingProfile = false;
    if (opts.onOhaeng) st.onOhaeng = opts.onOhaeng;
    if (opts.compat) { st.compat = opts.compat; st.notice = opts.notice || ''; st.tab = 'compat'; }
    else if (opts.tab) { st.tab = opts.tab; }
    if (opts.notice && !opts.compat) st.notice = opts.notice;
    panel.classList.add('on');
    panel.setAttribute('aria-hidden', 'false');
    scrim.classList.add('on');
    doc.body.classList.add('saju-open');
    refreshPoints();
    renderTabs();
    renderProfile();
    renderBody();
    var body = $('sajuBody'); if (body) body.scrollTop = 0;
  }
  function close() {
    if (!st.open) return;
    st.open = false;
    if (panel) { panel.classList.remove('on'); panel.setAttribute('aria-hidden', 'true'); }
    if (scrim) scrim.classList.remove('on');
    doc.body.classList.remove('saju-open');
  }
  function isOpen() { return st.open; }
  function refreshPoints() {
    var el = $('sajuPts');
    if (el) el.textContent = NS.getPoints() + 'P';
    var btns = doc.querySelectorAll('[data-act="unlock-points"]');
    for (var i = 0; i < btns.length; i++) {
      var pts = NS.getPoints();
      btns[i].textContent = NS.LOCK_PRICE + 'P로 열기 (보유 ' + pts + 'P)';
      btns[i].setAttribute('aria-disabled', pts < NS.LOCK_PRICE ? 'true' : 'false');
      if (pts < NS.LOCK_PRICE) btns[i].style.opacity = '.55';
    }
  }

  function selectTab(key) {
    st.tab = key;
    st.inviteKey = null;
    renderTabs();
    renderBody();
    var body = $('sajuBody'); if (body) body.scrollTop = 0;
  }

  function renderTabs() {
    var el = $('sajuTabs'); if (!el) return;
    var h = '';
    TABS.forEach(function (t) {
      var locked = !FREE[t.key] && !NS.isUnlocked(t.key);
      h += '<button class="saju-tab" type="button" role="tab" data-act="tab" data-tab="' + t.key + '" aria-selected="' + (st.tab === t.key ? 'true' : 'false') + '">' +
        esc(t.label) + (locked ? '<span class="lock" aria-label="잠김"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg></span>' : '') + '</button>';
    });
    el.innerHTML = h;
    if (el.scrollWidth <= el.clientWidth + 1) { el.scrollLeft = 0; return; }
    var act = el.querySelector('[aria-selected="true"]');
    if (act) {
      var l = act.offsetLeft, w = act.offsetWidth, vl = el.scrollLeft, vw = el.clientWidth;
      if (l < vl + 12) el.scrollLeft = Math.max(0, l - 12);
      else if (l + w > vl + vw - 12) el.scrollLeft = l + w - vw + 12;
    }
  }

  function renderProfile() {
    var host = $('sajuProfile'); if (!host) return;
    var p = st.profile;
    var dt = $('sajuDate');
    if (dt) dt.textContent = p ? dateLabel(p) : '';
    var h = '';
    if (st.editingProfile || !p) {
      h += '<div class="saju-profile-form">' +
        '<input type="date" id="sajuProfDate" aria-label="생년월일" min="1900-01-01" max="2100-12-31" value="' + (p ? esc(p.d) : '') + '">' +
        sjSelect('sajuProfSijin', true) +
        '<button class="saju-mini-btn" type="button" data-act="save-profile">적용</button>' +
        '</div>';
    }
    host.innerHTML = h;
    if (p && $('sajuProfSijin')) $('sajuProfSijin').value = (p.h === null || p.h === undefined) ? '' : String(p.h);
  }
  function saveProfileForm() {
    var dv = $('sajuProfDate').value;
    if (!NS.parseDateStr(dv)) return;
    var hv = $('sajuProfSijin').value;
    var hour = hv === '' ? null : parseInt(hv, 10);
    NS.setProfile(dv, hour);
    var bd = $('bdate'), bs = $('bsijin');
    if (bd) bd.value = dv;
    if (bs) bs.value = hv;
    st.profile = NS.getProfile();
    st.editingProfile = false;
    cache.chartKey = '';
    renderProfile();
    renderBody();
  }

  /* ---------- helpers ---------- */
  function toParas(body) {
    var sents = String(body || '').match(/[^.!?…]+[.!?…]+["')\]」』]?|[^.!?…]+$/g) || [String(body || '')];
    sents = sents.map(function (s) { return s.trim(); }).filter(Boolean);
    var out = [];
    for (var i = 0; i < sents.length; i += 2) out.push(sents.slice(i, i + 2).join(' '));
    return out;
  }
  function secHTML(b, delay) {
    var h = '<section class="sec rv" style="--d:' + delay + 's">' +
      '<div class="sec-head"><span class="sec-n">' + esc(b.n) + '</span><span class="sec-title">' + esc(b.hook) + '</span>' +
      (b.ev ? '<span class="sec-tag">' + esc(b.ev) + '</span>' : '') + '</div>';
    toParas(b.body).forEach(function (p) { h += '<p>' + esc(p) + '</p>'; });
    return h + '</section>';
  }
  function blocksHTML(blocks, startDelay) {
    var h = '';
    (blocks || []).forEach(function (b, i) { h += secHTML(b, +(((startDelay || 0) + i * 0.06)).toFixed(2)); });
    return h;
  }

  /* ---------- 기둥 + 신살 매트릭스 ---------- */
  function matrixHTML(res) {
    var a = NS.analyze(res);
    var ss = NS.pillarSinsal(res);
    var pls = res.pillars;
    var h = '<div class="matrix rv" style="--d:.02s">';
    // 시주 → 일주 → 월주 → 년주 (오른쪽에서 왼쪽으로 이어지는 전통 배열)
    for (var i = pls.length - 1; i >= 0; i--) {
      var pl = pls[i].p;
      var han = NS.STEM_HANJA[pl.stem] + NS.BRANCH_HANJA[pl.branch];
      var tg1 = a.tgStems[i], tg2 = a.tgBranches[i];
      var tags = (ss[i] || []).map(function (t) { return esc(t); }).join('<i>·</i>');
      h += '<div class="mx-col">' +
        '<div class="mx-label">' + esc(pls[i].label) + '</div>' +
        '<div class="mx-stem">' + NS.STEM_HANJA[pl.stem] + '</div>' +
        '<div class="mx-branch">' + NS.BRANCH_HANJA[pl.branch] + '</div>' +
        '<div class="mx-ko">' + esc(NS.STEM_KO[pl.stem] + NS.BRANCH_KO[pl.branch]) + '</div>' +
        '<div class="mx-tg">' + esc(tg1 + ' · ' + tg2) + '</div>' +
        '<div class="mx-ss">' + tags + '</div>' +
        '</div>';
    }
    return h + '</div>';
  }

  /* ---------- 성향 균형 슬라이더 ---------- */
  function balanceHTML(bal) {
    var h = '<div class="balance rv" style="--d:.10s"><div class="balance-cap">성향 균형</div>';
    bal.forEach(function (row, i) {
      var pct = Math.round(row.v * 100);
      var side = row.v >= 0.5 ? 'to-right' : 'to-left';
      h += '<div class="bal-row ' + side + '">' +
        '<div class="bal-top"><span class="l">' + esc(row.left) + '</span><span class="r">' + esc(row.right) + '</span></div>' +
        '<div class="bal-track"><span class="bal-fill" style="left:' + Math.min(50, pct) + '%;width:' + Math.abs(pct - 50) + '%"></span>' +
        '<span class="bal-dot rv-dot" style="--p:' + pct + '%;--d:' + (0.18 + i * 0.09) + 's"></span></div>' +
        '</div>';
    });
    return h + '</div>';
  }

  /* ---------- 오행 5각형 레이더 ---------- */
  function radarGeometry() {
    var cx = 160, cy = 122, R = 84;
    var keys = ['목', '화', '토', '금', '수'];
    var pts = keys.map(function (k, i) {
      var ang = -Math.PI / 2 + i * (Math.PI * 2 / 5);
      return { key: k, dx: Math.cos(ang), dy: Math.sin(ang) };
    });
    return { cx: cx, cy: cy, R: R, pts: pts };
  }
  function radarPoly(counts, scale) {
    var g = radarGeometry();
    return g.pts.map(function (p) {
      var v = Math.max(0, Math.min(1, (counts[p.key] || 0) / scale));
      var r = Math.max(v, 0.06) * g.R;
      return (g.cx + p.dx * r).toFixed(1) + ',' + (g.cy + p.dy * r).toFixed(1);
    }).join(' ');
  }
  function radarSVG(counts, otherCounts, opts) {
    opts = opts || {};
    var g = radarGeometry();
    var maxC = 1;
    NS.ELEMS.forEach(function (e) { if (counts[e] > maxC) maxC = counts[e]; if (otherCounts && otherCounts[e] > maxC) maxC = otherCounts[e]; });
    var scale = Math.max(3, maxC);
    var h = '<svg class="radar-svg" viewBox="0 0 320 246" role="img" aria-label="오행 분포 5각형 레이더">';
    // rings
    [0.25, 0.5, 0.75, 1].forEach(function (k) {
      var p = g.pts.map(function (q) { return (g.cx + q.dx * g.R * k).toFixed(1) + ',' + (g.cy + q.dy * g.R * k).toFixed(1); }).join(' ');
      h += '<polygon points="' + p + '" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="1"/>';
    });
    // spokes
    g.pts.forEach(function (q) {
      h += '<line x1="' + g.cx + '" y1="' + g.cy + '" x2="' + (g.cx + q.dx * g.R).toFixed(1) + '" y2="' + (g.cy + q.dy * g.R).toFixed(1) + '" stroke="rgba(255,255,255,.09)" stroke-width="1"/>';
    });
    if (otherCounts) {
      h += '<polygon points="' + radarPoly(otherCounts, scale) + '" fill="rgba(242,238,227,.03)" stroke="rgba(242,238,227,.55)" stroke-width="1.2" stroke-dasharray="4 4" class="rvf" style="--d:.5s"/>';
    }
    var poly = radarPoly(counts, scale);
    var len = 5 * g.R * 1.05;
    h += '<polygon points="' + poly + '" fill="rgba(242,238,227,.11)" stroke="rgba(242,238,227,.94)" stroke-width="1.5" stroke-linejoin="round" class="draw-poly" style="--len:' + len.toFixed(0) + ';stroke-dasharray:' + len.toFixed(0) + ';stroke-dashoffset:' + len.toFixed(0) + ';--d:.15s"/>';
    g.pts.forEach(function (q, i) {
      var v = Math.max(0, Math.min(1, (counts[q.key] || 0) / scale));
      var r = Math.max(v, 0.06) * g.R;
      var x = g.cx + q.dx * r, y = g.cy + q.dy * r;
      h += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.4" fill="#f2eee3" class="pt-dot" style="--d:' + (0.55 + i * 0.07) + 's"/>';
      var lx = g.cx + q.dx * (g.R + 24), ly = g.cy + q.dy * (g.R + 26) + 4;
      h += '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" fill="rgba(242,238,227,.86)" font-size="12.5" font-family="Hahmlet, Noto Serif KR, Georgia, serif">' +
        NS.ELEM_HAN[q.key] + ' <tspan fill="rgba(242,238,227,.6)" font-size="11">' + (counts[q.key] || 0) + '</tspan></text>';
    });
    h += '</svg>';
    return h;
  }
  function radarBlockHTML(res) {
    var sum = NS.ELEMS.map(function (e) { return e + ' ' + res.counts[e]; }).join(' · ');
    return '<div class="radar-wrap rv" style="--d:.22s"><div class="radar-head"><span class="radar-title">오행 분포</span><span class="radar-sum">' + esc(sum) + '</span></div>' +
      radarSVG(res.counts) + '</div>';
  }

  /* ---------- 2027 월별 흐름 파형 ---------- */
  function waveSVG(mf) {
    var W = 340, H = 150, padL = 8, padR = 8, top = 24, bot = 26;
    var ms = mf.months;
    var scores = ms.map(function (x) { return x.score; });
    var lo = Math.min.apply(null, scores), hi = Math.max.apply(null, scores);
    var range = Math.max(8, hi - lo);
    var yMin = Math.max(20, lo - range * 0.45), yMax = Math.min(100, hi + range * 0.35);
    var x = function (i) { return padL + (i / 11) * (W - padL - padR); };
    var y = function (s) { return top + (1 - (s - yMin) / (yMax - yMin)) * (H - top - bot); };
    var pts = scores.map(function (s, i) { return [x(i), y(s)]; });
    // Catmull-Rom → cubic bezier
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ',' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ',' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    var area = d + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (H - bot + 4) + ' L' + pts[0][0].toFixed(1) + ' ' + (H - bot + 4) + ' Z';
    var avgY = y(mf.avg).toFixed(1);
    var h = '<svg class="wave-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="2027 월별 흐름 곡선">' +
      '<defs><linearGradient id="waveGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(242,238,227,.22)"/><stop offset="1" stop-color="rgba(242,238,227,0)"/></linearGradient></defs>';
    h += '<line class="wave-grid" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + top + '" y2="' + top + '"/>';
    h += '<line class="wave-grid" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + (H - bot) + '" y2="' + (H - bot) + '"/>';
    h += '<line class="wave-avg" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + avgY + '" y2="' + avgY + '"/>';
    h += '<path class="wave-area" d="' + area + '"/>';
    h += '<path class="wave-line draw-line" d="' + d + '" style="--len:620;stroke-dasharray:620;stroke-dashoffset:620;--d:.15s"/>';
    // peak marker
    var pi = mf.peak - 1, px = pts[pi][0], py = pts[pi][1];
    h += '<line x1="' + px.toFixed(1) + '" x2="' + px.toFixed(1) + '" y1="' + py.toFixed(1) + '" y2="' + (H - bot) + '" stroke="rgba(242,238,227,.35)" stroke-width="1" class="rvf" style="--d:.6s"/>';
    h += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="8" fill="rgba(242,238,227,.14)" class="pt-glow"/>';
    h += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="3.6" fill="#f2eee3" class="pt-dot" style="--d:.7s"/>';
    var lblY = Math.max(12, py - 9);
    h += '<text class="wave-lbl" x="' + px.toFixed(1) + '" y="' + lblY.toFixed(1) + '" text-anchor="' + (px > W - 50 ? 'end' : px < 50 ? 'start' : 'middle') + '">' + mf.peak + '월 고점 · ' + mf.peakScore + '</text>';
    // x labels
    for (var k = 0; k < 12; k++) {
      h += '<text class="wave-x" x="' + x(k).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + (k + 1) + '</text>';
    }
    h += '</svg>';
    var mini = '<div class="wave-mini">';
    ms.forEach(function (m) { mini += '<span class="' + (m.m === mf.peak ? 'peak' : '') + '"><b>' + m.score + '</b>' + m.m + '월</span>'; });
    mini += '</div>';
    return h + mini;
  }
  function waveBlockHTML(mf) {
    return '<div class="wave-wrap rv" style="--d:.10s"><div class="wave-head"><span class="wave-title">2027 월별 흐름</span><span class="wave-sub">월운 간지 · 절입 기준 · 평균 ' + mf.avg + '</span></div>' +
      waveSVG(mf) + '</div>';
  }

  /* ---------- body ---------- */
  function renderBody() {
    var el = $('sajuBody'); if (!el) return;
    var h = st.notice ? '<div class="saju-notice" role="status">' + esc(st.notice) + '</div>' : '';
    if (st.tab === 'compat') {
      h += renderCompatTab();
      el.innerHTML = h;
      bindCompatDefaults();
      return;
    }
    var data = getData();
    if (!data) {
      h += '<div class="saju-lock"><h3>생년월일이 필요해요</h3><p>위 <b>바꾸기</b>를 눌러 생년월일과 태어난 시진을 넣어 주세요. 넣는 즉시 이 사주로 풀어 드립니다.</p></div>';
      el.innerHTML = h;
      return;
    }
    var res = data.res;
    var locked = !FREE[st.tab] && !NS.isUnlocked(st.tab);
    if (st.tab === 'tendency') {
      var bl = data.texts.tendency.blocks;
      h += matrixHTML(res);
      h += secHTML(bl[0], 0.05);
      h += balanceHTML(data.balance);
      h += blocksHTML(bl.slice(1, 4), 0.14);
      h += radarBlockHTML(res);
      h += blocksHTML(bl.slice(4, 6), 0.26);
      h += '<p class="saju-meta">한국 시계 시각 정시 경계 · 절입일 ±1일 간이 만세력 기준입니다. 신살은 실제 원국 글자에서 계산한 것만 담았습니다.</p>';
    } else if (st.tab === 'ilgan') {
      h += ilganHTML(data.ilgan, res);
    } else if (locked) {
      var cat = NS.CATS.filter(function (c) { return c.key === st.tab; })[0];
      h += renderLockHTML(st.tab, cat ? cat.label : st.tab);
    } else if (st.tab === 'y2027') {
      var sc = data.scores, mf = data.months;
      h += '<div class="score-hero rv" style="--d:.02s"><span class="num">' + sc.y2027 + '</span><span class="of">/ 100</span><span class="cap">2027 정미년<br>한 해의 흐름</span></div>';
      h += '<p class="score-note rv" style="--d:.06s">' + esc('월별 흐름의 평균에 그해 천간 丁이 일간 ' + NS.STEM_HANJA[data.res.pillars[2].p.stem] + '에게 들어오는 자리를 함께 반영했습니다. 고점은 ' + mf.peak + '월, 잠잠한 달은 ' + mf.low + '월입니다.') + '</p>';
      h += waveBlockHTML(mf);
      h += blocksHTML(data.texts.y2027.blocks, 0.14);
      h += '<p class="saju-meta">' + esc(NS.chartLine(res)) + ' · 2027 정미(丁未)년 · 월운은 절입일 기준 간이 계산입니다.</p>';
    } else if (st.tab === 'wealth' || st.tab === 'love' || st.tab === 'work') {
      var capMap = { wealth: '재물의 흐름', love: '애정의 흐름', work: '일의 흐름' };
      var scoreKey = st.tab;
      h += '<div class="score-hero thin rv" style="--d:.02s"><span class="num">' + data.scores[scoreKey] + '</span><span class="of">/ 100</span><span class="cap">' + capMap[st.tab] + '</span></div>';
      h += blocksHTML(data.texts[st.tab].blocks, 0.08);
      h += '<p class="saju-meta">' + esc(NS.chartLine(res)) + ' · 일주 ' + esc(NS.analyze(res).dayKo) + ' 기준입니다.</p>';
    }
    el.innerHTML = h;
    refreshPoints();
  }

  /* ---------- 일간궁합 ---------- */
  function ilganHTML(ig, res) {
    var h = '<p class="ilgan-lead rv" style="--d:.02s">내 일간 <b>' + esc(ig.meName) + ' (' + esc(ig.meHan) + ')</b> · 일주 ' + esc(ig.meDay) + ' 기준으로 천간의 합·충과 십성 관계를 계산했습니다.</p>';
    function group(title, sub, arr, cls, delay) {
      var g = '<div class="ilgan-group"><div class="ilgan-group-head rv" style="--d:' + delay + 's"><h3>' + esc(title) + '</h3><span>' + esc(sub) + '</span></div>';
      arr.forEach(function (r, i) {
        g += '<div class="ilgan-item rv" style="--d:' + (delay + 0.05 + i * 0.06).toFixed(2) + 's">' +
          '<div class="ig-top"><span class="ig-name">' + esc(r.name) + '</span><span class="ig-han">' + esc(r.han) + '</span>' +
          '<span class="ig-score">' + r.score + '<i>/ 100</i></span></div>' +
          '<div class="ig-tag"><b>' + esc(r.tag) + '</b></div>' +
          '<div class="ig-body">' + r.paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
          '</div>';
      });
      return g + '</div>';
    }
    h += group('잘 맞는 일간', '천간합 · 정인 · 정관 · 정재 · 식신 · 보완 오행', ig.good, 'good', 0.08);
    h += group('안 맞는 일간', '천간충 · 편관 · 상관 · 겁재', ig.bad, 'bad', 0.24);
    h += '<p class="saju-meta">천간 10개의 합(甲己·乙庚·丙辛·丁壬·戊癸)과 충(甲庚·乙辛·丙壬·丁癸), 십성 관계와 내게 얇은 오행을 채워 주는지를 함께 계산한 순서입니다.</p>';
    return h;
  }

  /* ---------- 잠금 · 초대 ---------- */
  function renderLockHTML(key, label) {
    var pts = NS.getPoints();
    var h = '<div class="saju-lock" id="sajuLockMsgWrap">' +
      '<h3>' + esc(label) + '</h3>' +
      '<p>이 운세는 아직 잠겨 있습니다. 달빛 아래에서 물고기를 낚아 모은 포인트 <b>' + NS.LOCK_PRICE + 'P</b>로 바로 열거나, 친구에게 사주 링크를 한 번 보내면 열립니다. 친구가 링크로 들어와 생년월일을 넣으면 친구에게도 <b>+30P</b>가 지급됩니다.</p>' +
      '<div class="saju-lock-btns">' +
        '<button class="saju-btn gold" type="button" data-act="unlock-points" data-key="' + key + '"' + (pts < NS.LOCK_PRICE ? ' aria-disabled="true" style="opacity:.55"' : '') + '>' + NS.LOCK_PRICE + 'P로 열기 (보유 ' + pts + 'P)</button>' +
        '<button class="saju-btn" type="button" data-act="show-invite" data-key="' + key + '">친구 초대하고 열기</button>' +
      '</div>' +
      '<p class="saju-lock-msg" id="sajuLockMsg" role="status"></p>';
    if (st.inviteKey === key) {
      var inv = NS.makeInviteLink(st.profile);
      var msg = '[Nook] ' + (st.profile.n !== '친구' ? st.profile.n : '나') + '의 사주 링크입니다. 링크로 들어가 생년월일을 넣으면 우리 궁합 풀이와 +30P 보너스가 열립니다. ' + inv.url;
      h += '<div class="saju-invite" id="sajuInviteBox">' +
        '<p>내 사주 링크를 보내면 <b>' + esc(label) + '</b>이 바로 열립니다. 친구가 링크로 들어와 생년월일을 넣으면 친구에게도 <b>+30P</b> 보너스가 지급됩니다.</p>' +
        '<div class="saju-inv-row">' +
          '<button type="button" data-act="invite" data-method="share" data-key="' + key + '">공유하기</button>' +
          '<button type="button" data-act="invite" data-method="sms" data-key="' + key + '">문자로 초대</button>' +
          '<button type="button" data-act="invite" data-method="copy" data-key="' + key + '">링크 복사</button>' +
        '</div>' +
        '<input class="saju-inv-url" id="sajuInvUrl" type="text" readonly aria-label="초대 링크" value="' + esc(inv.url) + '">' +
      '</div>';
      st._invMsg = msg;
    }
    h += '</div>';
    return h;
  }

  function unlockWithPoints(key) {
    var pts = NS.getPoints();
    var msg = $('sajuLockMsg');
    if (pts < NS.LOCK_PRICE) {
      if (msg) msg.textContent = '포인트가 부족합니다 (보유 ' + pts + 'P / 필요 ' + NS.LOCK_PRICE + 'P). 물가에서 물고기를 낚아 모아 보세요.';
      return;
    }
    NS.addPoints(-NS.LOCK_PRICE);
    NS.unlock(key);
    st.notice = '포인트 ' + NS.LOCK_PRICE + 'P를 내고 잠금을 열었습니다.';
    st.inviteKey = null;
    refreshPoints();
    renderTabs();
    renderBody();
  }

  function copyText(text, inputEl) {
    try {
      if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
        return true;
      }
    } catch (e) {}
    try {
      if (inputEl) { inputEl.focus(); inputEl.select(); doc.execCommand('copy'); return true; }
      var ta = doc.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      doc.body.appendChild(ta); ta.select(); doc.execCommand('copy'); doc.body.removeChild(ta);
      return true;
    } catch (e2) { return false; }
  }

  function finishInvite(key) {
    var arr = [];
    try { arr = JSON.parse(global.localStorage.getItem(NS.KEYS.sentInv) || '[]'); } catch (e) { arr = []; }
    try { var inv = NS.makeInviteLink(st.profile); if (arr.indexOf(inv.token) < 0) arr.push(inv.token); global.localStorage.setItem(NS.KEYS.sentInv, JSON.stringify(arr)); } catch (e2) {}
    NS.unlock(key);
    NS.reserveInviteCategory(key);
    var cat = NS.CATS.filter(function (c) { return c.key === key; })[0];
    st.notice = '초대 링크를 보냈습니다. ' + (cat ? '[' + cat.label + '] ' : '') + '잠금이 열렸습니다. 친구가 링크로 들어와 생년월일을 넣으면 친구에게도 +30P.';
    st.inviteKey = null;
    renderTabs();
    renderBody();
  }

  function sendInvite(method, key) {
    var inv = NS.makeInviteLink(st.profile);
    var msg = st._invMsg || ('[Nook] 내 사주 링크입니다. 링크로 들어가 생년월일을 넣으면 우리 궁합 풀이와 +30P 보너스가 열립니다. ' + inv.url);
    var urlInput = $('sajuInvUrl');
    if (method === 'copy') { copyText(inv.url, urlInput); finishInvite(key); return; }
    if (method === 'sms') { try { global.location.href = 'sms:?&body=' + encodeURIComponent(msg); } catch (e) {} finishInvite(key); return; }
    if (method === 'share') {
      if (global.navigator && typeof navigator.share === 'function') {
        try {
          var p = navigator.share({ title: 'Nook 사주 궁합', text: msg, url: inv.url });
          if (p && typeof p.then === 'function') {
            p.then(function () { finishInvite(key); }).catch(function (err) {
              if (err && err.name === 'AbortError') return;
              copyText(inv.url, urlInput); finishInvite(key);
            });
          } else { finishInvite(key); }
        } catch (e) { copyText(inv.url, urlInput); finishInvite(key); }
      } else { copyText(inv.url, urlInput); finishInvite(key); }
    }
  }

  /* ---------- 궁합 ---------- */
  function bindCompatDefaults() {
    var d = $('compatDate');
    if (d && !d.value) { d.max = '2100-12-31'; }
  }
  function renderCompatTab() {
    if (st.compat) return compatHTML(st.compat);
    var h = '<div class="saju-lock" style="padding-top:22px"><h3>친구와의 궁합</h3>' +
      '<p>친구의 생년월일과 태어난 시진을 넣으면 두 사람의 사주를 맞춰 봅니다. 오행 분포와 일간·일지의 합과 충을 계산해 점수와 풀이를 보여 드립니다.</p></div>' +
      '<div class="compat-form">' +
        '<div class="row">' +
          '<label>친구 별명 (선택)<input type="text" id="compatName" maxlength="10" placeholder="예: 봄이 아빠" autocomplete="off"></label>' +
          '<label>친구 생년월일<input type="date" id="compatDate" min="1900-01-01" max="2100-12-31"></label>' +
        '</div>' +
        '<label>친구 태어난 시진' + sjSelect('compatSijin', true) + '</label>' +
        '<button class="saju-btn gold" type="button" data-act="compat-go">궁합 보기</button>' +
        '<p class="saju-lock-msg" id="compatErr" role="alert">' + esc(st.compatError || '') + '</p>' +
      '</div>';
    return h;
  }
  function runCompatForm() {
    var dv = $('compatDate') ? $('compatDate').value : '';
    var nick = $('compatName') ? $('compatName').value.trim() : '';
    var hv = $('compatSijin') ? $('compatSijin').value : '';
    var pd = NS.parseDateStr(dv);
    var err = $('compatErr');
    st.compatError = '';
    if (!pd) { st.compatError = '친구 생년월일을 먼저 넣어 주세요.'; if (err) err.textContent = st.compatError; return; }
    var data = getData();
    if (!data) { st.compatError = '내 생년월일을 먼저 넣어 주세요.'; if (err) err.textContent = st.compatError; return; }
    var hour = hv === '' ? null : parseInt(hv, 10);
    var resB = NS.calcSaju(pd.y, pd.m, pd.d, hour);
    st.compat = NS.compatibility(data.res, resB, { aName: '나', bName: nick || '친구' });
    st.notice = '';
    renderBody();
    var body = $('sajuBody'); if (body) body.scrollTop = 0;
  }

  function compatHTML(c) {
    var h = '';
    var badgeTxt = String(c.badge || '').replace(/^[^\uAC00-\uD7A3A-Za-z0-9]+/, '').trim();
    h += '<div class="compat-hero rv" style="--d:.02s">' +
      '<div class="compat-score" aria-label="궁합 점수 ' + c.score + '점"><b>' + c.score + '</b><i>/ 100</i></div>' +
      '<div class="compat-type"><span class="compat-badge">' + esc(badgeTxt) + '</span><h3>' + esc(c.label) + '</h3></div>' +
      '</div>';
    h += '<blockquote class="compat-lead rv" style="--d:.06s">' + esc(c.headline) + '</blockquote>';
    h += '<div class="compat-names rv" style="--d:.08s"><span><b>나</b>' + esc(c.a.dayKo) + ' · ' + esc(c.a.dayHan) + '</span><span><b>' + esc(c.bName) + '</b>' + esc(c.b.dayKo) + ' · ' + esc(c.b.dayHan) + '</span></div>';
    h += '<div class="radar-wrap rv" style="--d:.10s"><div class="radar-head"><span class="radar-title">오행 분포</span><span class="radar-sum">나 vs ' + esc(c.bName) + '</span></div>' +
      radarSVG(c.a.counts, c.b.counts) +
      '<div class="radar-legend"><span><i></i>나</span><span><i class="dash"></i>' + esc(c.bName) + '</span></div></div>';
    if (c.facts && c.facts.length) {
      h += '<ul class="compat-facts rv" style="--d:.14s">';
      c.facts.slice(0, 4).forEach(function (f) { h += '<li>' + esc(f) + '</li>'; });
      h += '</ul>';
    }
    h += blocksHTML(c.sections.map(function (s, i) {
      return { n: s.n || ('0' + (i + 1)), hook: s.hook || s.title, ev: s.ev || '', body: s.body || s.text };
    }), 0.16);
    h += '<div class="compat-foot"><button class="saju-btn small ghost" type="button" data-act="compat-again">다른 친구와 보기</button></div>';
    return h;
  }

  /* ---------- 공개 ---------- */
  var API = {
    open: open, close: close, isOpen: isOpen, refreshPoints: refreshPoints, build: build,
    setOhaengHandler: function (fn) { st.onOhaeng = fn; }
  };
  global.NookSajuUI = API;
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build); else build();
})(typeof window !== 'undefined' ? window : this);
