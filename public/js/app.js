/* Nook v9c · option SKY4 · 첫 화면 + 고정 그라데이션 스크림 위 활자 가로 스와이프 덱
   (0 오늘의 운세 → 1 성향 → 2 신살 → 3 스탯 → 4 기둥 → 5 궁합·오늘 → Nook world)
   · transform: translate3d 로만 트랙을 움직인다(스크롤·스냅 없음) · GPU 합성 전용
   · 드래그/트랜지션 중에는 캔버스·쉬머 애니메이션을 멈춘다 */
(function () {
  'use strict';
  var S = window.Nook9Saju, V = window.Nook9Vfx;
  var $ = function (id) { return document.getElementById(id); };
  var LS = { profile: 'nook9.profile' };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function clampNum(v, a, b) { return v < a ? a : (v > b ? b : v); }

  var state = {
    screen: 'cover', page: 0, profile: null,
    res: null, analyze: null, fortune: null, stats: null, ilgan: null, tendency: null, deep: null, now: null,
    shActive: null, pages: []
  };
  var ambient = null, field = null;

  /* ---------- 토스트 ---------- */
  var toastTimer = 0;
  function toast(msg, ms) {
    var el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2000);
  }

  /* ---------- 날짜 셀렉트 ---------- */
  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function hourLabel(h) {
    var br = Math.floor(((h + 1) % 24) / 2);
    return (h < 10 ? '0' + h : h) + '시 · ' + S.BRANCH_KO[br] + '시';
  }
  function rebuildDays(prefix, sel) {
    var y = +$(prefix + 'Year').value, m = +$(prefix + 'Month').value, dSel = $(prefix + 'Day');
    var n = daysInMonth(y, m), html = '';
    for (var d = 1; d <= n; d++) html += '<option value="' + d + '"' + (d === Math.min(sel || 15, n) ? ' selected' : '') + '>' + d + '일</option>';
    dSel.innerHTML = html;
  }
  function clampDay(prefix) { var dSel = $(prefix + 'Day'), prev = +dSel.value || 15; rebuildDays(prefix, prev); }
  function buildDateSelects(prefix) {
    var ySel = $(prefix + 'Year'), mSel = $(prefix + 'Month'), hSel = $(prefix + 'Hour');
    var cur = new Date().getFullYear(), html = '';
    for (var y = cur; y >= 1930; y--) html += '<option value="' + y + '"' + (y === 1990 ? ' selected' : '') + '>' + y + '년</option>';
    ySel.innerHTML = html;
    html = '';
    for (var m = 1; m <= 12; m++) html += '<option value="' + m + '"' + (m === 6 ? ' selected' : '') + '>' + m + '월</option>';
    mSel.innerHTML = html;
    rebuildDays(prefix, 15);
    html = '<option value="" selected>모름</option>';
    for (var h = 0; h < 24; h++) html += '<option value="' + h + '">' + hourLabel(h) + '</option>';
    hSel.innerHTML = html;
    ySel.addEventListener('change', function () { clampDay(prefix); });
    mSel.addEventListener('change', function () { clampDay(prefix); });
  }
  function setForm(prof) {
    if (!prof) { $('inNick').value = ''; return; }
    var parts = String(prof.date).split('-');
    $('inYear').value = parts[0]; $('inMonth').value = +parts[1]; rebuildDays('in', +parts[2]);
    $('inHour').value = prof.hour === null || prof.hour === undefined ? '' : String(prof.hour);
    $('inNick').value = prof.nick || '';
  }
  function readProfile() {
    var y = +$('inYear').value, m = +$('inMonth').value, d = +$('inDay').value, hv = $('inHour').value;
    var nick = $('inNick').value.trim().slice(0, 10);
    return { date: y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d), hour: hv === '' ? null : +hv, nick: nick };
  }

  /* ---------- 계산 ---------- */
  function computeAll() {
    var p = state.profile; if (!p) return;
    var pd = S.parseDateStr(p.date); if (!pd) return;
    state.res = S.calcSaju(pd.y, pd.m, pd.d, p.hour === null ? null : p.hour, 0);
    state.analyze = S.analyze(state.res);
    state.now = S.seoulNow();
    state.fortune = S.computeFortune(state.res, state.analyze, state.now);
    state.stats = S.computeStats(state.res, state.analyze);
    state.ilgan = S.ilganCompat(state.res, state.analyze);
    state.tendency = S.tendencyText(state.res, state.analyze);
    state.deep = S.deepReading(state.res, state.analyze, state.fortune);
    state.shActive = null;
    state.pages = [];
    if ($('deck')) $('deck').innerHTML = '';
  }

  /* ---------- 첫 화면 · 언제나 생년월일 입력 폼 + 작은 → 버튼 ---------- */
  function weekdayKo(y, m, d) { return ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; }
  function fmtDateLong(n) { return n.y + '년 ' + n.m + '월 ' + n.d + '일 ' + weekdayKo(n.y, n.m, n.d) + '요일'; }
  function renderCover() {
    var now = S.seoulNow();
    $('covDate').textContent = fmtDateLong(now);
    if (state.profile) setForm(state.profile);   // 다시 돌아왔을 때는 적어 둔 생년월일이 그대로 채워져 있다
    if (state.analyze) document.body.setAttribute('data-water', state.analyze.primary);
  }

  /* =========================================================
     덱 페이지 · 0 오늘의 운세 → 1 성향 → (2 신살) → 3 스탯 → 4 기둥 → 5 궁합·오늘
     ========================================================= */
  function owned() { return state.analyze ? state.analyze.shinsal : []; }

  /* 0 오늘의 운세 · 생년월일을 넣고 → 를 누르면 바로 나오는 첫 장 (Nook · 오늘 날짜 · 작은 점수 · 운세 · 보완 오행) */
  function pageFortune() {
    var now = state.now || S.seoulNow();
    var weak = state.analyze.primary;
    return '<p class="p0-wm">Nook</p>'
      + '<p class="p0-date">' + fmtDateLong(now) + '<span class="p0-score">· ' + state.fortune.score + '점</span></p>'
      + '<p class="p0-text">' + state.fortune.text + '</p>'
      + '<p class="p0-weak"><span>보완이 필요한 오행</span><b>' + weak + '(' + S.ELEM_HAN[weak] + ')</b></p>';
  }

  /* ① 성향 · 제목·태그 3개·4단락 */
  function pageChar() {
    var p = state.deep.persona;
    var h = '<p class="kicker sheen">' + p.kicker + '</p>'
      + '<h2 class="pg-title sheen">' + p.title + '</h2>'
      + '<p class="tags">' + p.tags.map(function (t) { return '<span>' + t + '</span>'; }).join('<i>·</i>') + '</p>'
      + p.paras.map(function (s) { return '<p class="pg-line">' + s + '</p>'; }).join('');
    return h;
  }

  /* ② 실제 보유 신살만 · 붙은 글자 근거 · 겉모습 · 강점 · 주의 */
  function pageShinsal() {
    var list = state.deep.shinsal;
    if (!state.shActive) state.shActive = list[0].id;
    return list.map(function (it) {
      return '<div class="sh-item' + (it.id === state.shActive ? ' active' : '') + '" data-sh="' + it.id + '">'
        + '<div class="sh-head"><h2 class="sh-name sheen">' + it.name + '</h2><p class="sh-tag">' + it.tagline + '</p></div>'
        + '<p class="sh-basis">' + it.basis + '</p>'
        + '<p class="sh-desc">' + it.desc + '</p>'
        + '<p class="sh-more"><em>강점</em>' + it.strong + '</p>'
        + '<p class="sh-more"><em>주의</em>' + it.caution + '</p>'
        + '</div>';
    }).join('');
  }

  /* ③ 헤어라인 스탯표 + 오행 오각형 + 높은/낮은 스탯 해석 + 부족 오행 보완법 */
  function pageStats() {
    var st = state.deep.stats;
    var h = '<div class="stats-grid">';
    h += '<div class="stat-table">';
    st.rows.forEach(function (s) {
      h += '<div class="stat-row"><span class="sr-ko">' + s.label + '</span><span class="sr-val">' + s.value + '</span></div>';
    });
    h += '</div>';
    h += '<div class="pent-wrap"><canvas id="pentCanvas"></canvas></div>';
    h += '<div class="stat-read">'
      + '<p class="sr-read"><em>가장 높은 건</em><b>' + st.top.label + ' ' + st.top.value + '</b> ' + st.top.line + '</p>'
      + '<p class="sr-read"><em>가장 낮은 건</em><b>' + st.low.label + ' ' + st.low.value + '</b> ' + st.low.line + '</p>'
      + '</div>';
    h += '<div class="stat-tips">'
      + '<p class="tips-head">부족한 <b>' + st.elem + '(' + st.elemHan + ')</b>, 일상에서 채우는 두 가지</p>'
      + '<ol>' + st.tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ol>'
      + '</div>';
    h += '</div>';
    return h;
  }

  /* ④ 기둥·성향 심화 · 네 단락 (첫 줄은 꼬리표, 그 아래 본문) */
  function pageTendency() {
    var p = state.deep.pillars;
    var h = '<h2 class="pg-title sm sheen">' + p.title + '</h2>';
    p.sections.forEach(function (sec) {
      h += '<div class="sec"><h3 class="sec-head">' + sec.head + '</h3>'
        + sec.paras.map(function (t) {
          var k = t.indexOf('\n');
          if (k > 0) return '<p class="prose"><span class="pl-head">' + t.slice(0, k) + '</span>' + t.slice(k + 1) + '</p>';
          return '<p class="prose">' + t + '</p>';
        }).join('')
        + '</div>';
    });
    return h;
  }

  /* ⑤ 일간궁합 심화 + 오늘의 운세 실전 */
  function pageIlgan() {
    var ig = state.deep.ilgan, td = state.deep.today;
    var h = '<h2 class="pg-title sm sheen">내 일간 ' + ig.meKo + '</h2>';
    h += '<div class="ig-rows">'
      + '<div class="ig-row"><span class="ig-lab">잘 맞는 일간</span><span class="ig-names">' + ig.goodNames + '</span></div>'
      + '<div class="ig-row"><span class="ig-lab">안 맞는 일간</span><span class="ig-names">' + ig.badNames + '</span></div>'
      + '</div>';
    // 잘 맞는 일간 5명을 오행 근거와 함께 한 명씩 (천간합 · 나를 돕는 일간 · 내가 돕는 일간)
    h += '<ul class="ig-list" aria-label="잘 맞는 일간과 오행 근거">'
      + ig.goodList.map(function (x) {
        return '<li class="ig-item' + (x.rel === 'hap' ? ' top' : '') + '"><b>' + x.ko + '</b><em>' + x.basis + '</em><i>' + x.score + '</i></li>';
      }).join('')
      + '</ul>';
    h += '<div class="sec">'
      + '<h3 class="sec-head">가장 잘 맞는 대표: ' + ig.good.ko + '(' + ig.good.hanja + ')</h3>'
      + '<p class="prose">' + ig.good.text + '</p>'
      + '<h3 class="sec-head">부딪히는 상대: ' + ig.bad.ko + '(' + ig.bad.hanja + ')</h3>'
      + '<p class="prose">' + ig.bad.text + '</p>'
      + '</div>';
    h += '<div class="hr-sheen"></div>';
    h += '<p class="p5-fortune sheen">' + td.score + '점<span>·</span>' + td.tg + ' · ' + td.grp + '의 날</p>';
    h += '<div class="sec today">'
      + '<h3 class="sec-head">오늘 ' + td.ko + '일, 이렇게 써라</h3>'
      + '<p class="td-row"><em>할 일</em>' + td.doIt + '</p>'
      + '<p class="td-row"><em>피할 일</em>' + td.avoid + '</p>'
      + '<p class="td-row"><em>한마디</em>' + td.word + '</p>'
      + (td.relLine ? '<p class="td-row"><em>일지</em>' + td.relLine + '</p>' : '')
      + '</div>';
    h += '<p class="pg-fine">' + ig.summary + '</p>';
    return h;
  }

  /* ⑥ 월드 입장하기 · 마지막 장. 글씨 없이 배경 정중앙에 단독 버튼 하나 */
  function pageEnter() {
    return '<div class="enter-page">'
      + '<p class="enter-kicker">Nook world</p>'
      + '<button id="btnWorld" class="enter-btn" type="button" aria-label="월드 입장하기"><span>월드 입장하기</span></button>'
      + '</div>';
  }

  var slideEls = [];
  function addPage(id, html, extraClass) {
    var sec = document.createElement('article');
    sec.className = 'slide slide-' + id + (extraClass ? ' ' + extraClass : '');
    sec.setAttribute('data-page', id);
    sec.innerHTML = '<div class="scroller"><div class="slide-body">' + html + '</div></div>';
    $('deck').appendChild(sec);
    state.pages.push(id);
    slideEls.push(sec);
    var sc = sec.querySelector('.scroller');
    sc.addEventListener('scroll', function () { updateFade(sec); }, { passive: true });
    return sec;
  }
  function buildDeck() {
    var host = $('deck'); host.innerHTML = ''; state.pages = []; slideEls = []; state.page = 0;
    addPage('p0', pageFortune());
    addPage('p1', pageChar());
    if (owned().length) addPage('p2', pageShinsal(), owned().length >= 3 ? 'many' : '');
    addPage('p3', pageStats());
    addPage('p4', pageTendency());
    addPage('p5', pageIlgan());
    addPage('p6', pageEnter(), 'enter');
    var d = $('dots'); d.innerHTML = '';
    state.pages.forEach(function (id, i) {
      var b = document.createElement('button'); b.className = 'dot' + (i === 0 ? ' active' : ''); b.setAttribute('data-i', i);
      b.setAttribute('role', 'tab'); b.setAttribute('aria-label', (i + 1) + ' / ' + state.pages.length); d.appendChild(b);
    });
    deckW = host.clientWidth || $('device').clientWidth || 390;
    deck.classList.remove('animating');
    applyX(0, false);
    drawDynamic();
    updatePageState(true);
    requestAnimationFrame(refreshFades);
  }
  function drawDynamic() {
    var pc = $('pentCanvas');
    if (pc) {
      var res = state.res;
      var draw = function () { V.drawPentagon(pc, S.ELEMS, res.counts, {
        stroke: 'rgba(244,242,236,0.94)', grid: 'rgba(154,208,230,0.26)', fill: 'rgba(154,208,230,0.12)',
        label: 'rgba(240,236,224,0.92)', font: '500 12px "Pretendard Variable",sans-serif', labelGapX: 24, labelGapY: 19 }); };
      draw();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(); refreshFades(); });
    }
  }

  /* ---------- 세로 내부 스크롤 페이드 힌트 + 위쪽 스크림 완만한 보강 ---------- */
  var scrimEl = null, liftNow = 0;
  function setLift(top) {
    if (!scrimEl) scrimEl = document.querySelector('#screenDeck .deck-scrim');
    if (!scrimEl) return;
    var v = Math.round(clampNum(top / 150, 0, 1) * 20) / 20;   // 5% 단위로만 바꿔 스타일 재계산을 최소로
    if (v === liftNow) return;
    liftNow = v;
    scrimEl.style.setProperty('--lift', v.toFixed(2));
  }
  function updateFade(sl) {
    if (!sl) return;
    var sc = sl.querySelector('.scroller'); if (!sc) return;
    var max = sc.scrollHeight - sc.clientHeight;
    sl.classList.toggle('can-up', sc.scrollTop > 2);
    sl.classList.toggle('can-down', max > 3 && sc.scrollTop < max - 2);
    if (sl.classList.contains('active')) setLift(sc.scrollTop);   // 보이는 장만 · 글씨가 위로 올라갈수록 덱 상단을 살짝 어둡게
  }
  function refreshFades() { for (var i = 0; i < slideEls.length; i++) updateFade(slideEls[i]); }

  /* =========================================================
     덱 조작 · transform: translate3d 하나로 전부 처리
     ========================================================= */
  var deck = null, deckW = 0, x = 0, animTimer = 0, dragging = null, fxPaused = false, suppressClick = false;
  function pageCount() { return state.pages.length; }
  function prefersReduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function activeScroller() { return slideEls[state.page] ? slideEls[state.page].querySelector('.scroller') : null; }

  function applyX(px, animate) {
    x = px;
    if (animate) deck.classList.add('animating'); else deck.classList.remove('animating');
    deck.style.transform = 'translate3d(' + (-px).toFixed(2) + 'px, 0, 0)';
  }
  function pauseFx() {
    if (fxPaused) return;
    fxPaused = true;
    document.body.classList.add('fx-paused');
    if (ambient && ambient.pause) ambient.pause();
    if (field && field.pause) field.pause();
  }
  function resumeFx() {
    if (!fxPaused) return;
    fxPaused = false;
    document.body.classList.remove('fx-paused');
    if (ambient && ambient.resume) ambient.resume();
    var id = state.pages[state.page];
    if (state.screen === 'deck' && id === 'p2' && owned().length) {
      if (field && field.on) { if (field.resume) field.resume(); }
      else if (field) field.play(state.shActive || owned()[0].id);
    } else if (field && field.on) field.stop();
  }
  function finishTransition() {
    clearTimeout(animTimer); animTimer = 0;
    deck.classList.remove('animating');
    x = state.page * deckW;
    deck.style.transform = 'translate3d(' + (-x).toFixed(2) + 'px, 0, 0)';
    resumeFx();
  }
  function resetScrollOf(sl) {
    if (!sl) return;
    var sc = sl.querySelector('.scroller');
    if (sc && sc.scrollTop !== 0) sc.scrollTop = 0;
  }
  function goPage(i, instant) {
    if (!deck || !pageCount()) return;
    i = clampNum(i, 0, pageCount() - 1);
    clearTimeout(animTimer); animTimer = 0;
    var moved = i !== state.page;
    state.page = i;
    if (moved) resetScrollOf(slideEls[i]);   // 새 장은 언제나 첫 줄부터 · 위가 잘린 채로 도착하지 않는다
    updatePageState();
    var target = i * deckW;
    if (instant || prefersReduced() || !deckW) {
      deck.classList.remove('animating');
      applyX(target, false);
      if (fxPaused) resumeFx();
      return;
    }
    pauseFx();
    applyX(target, true);
    animTimer = setTimeout(finishTransition, 360);
  }
  function updatePageState(force) {
    var i = state.page;
    var dots = $('dots').children;
    for (var k = 0; k < dots.length; k++) dots[k].classList.toggle('active', k === i);
    for (var s = 0; s < slideEls.length; s++) slideEls[s].classList.toggle('active', s === i);
    var nh = $('nextHint'); if (nh) nh.classList.toggle('hidden', i >= pageCount() - 1);   // 마지막 장에서는 숨김
    if (!fxPaused) {
      var id = state.pages[i];
      if (id === 'p2' && owned().length) {
        if (field) field.play(state.shActive || owned()[0].id);
      } else if (field && field.on) field.stop();
    }
    updateFade(slideEls[i]);
  }

  function onDown(e) {
    if (state.screen !== 'deck') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (animTimer) finishTransition();
    dragging = { id: e.pointerId, sx: e.clientX, sy: e.clientY, sx0: x, lastX: e.clientX, lastT: performance.now(), vx: 0, axis: null, t0: performance.now(), moved: false };
  }
  function onMove(e) {
    var d = dragging; if (!d || e.pointerId !== d.id) return;
    var dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.axis) {
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
      d.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
      if (d.axis === 'x') { pauseFx(); deck.classList.remove('animating'); }
    }
    if (d.axis !== 'x') return;
    if (e.cancelable) e.preventDefault();
    var now = performance.now();
    var dt = now - d.lastT;
    if (dt > 0) { d.vx = d.vx * 0.72 + ((e.clientX - d.lastX) / dt) * 0.28; d.lastX = e.clientX; d.lastT = now; }
    var nx = d.sx0 - dx;
    var maxX = (pageCount() - 1) * deckW;
    if (nx < 0) nx = nx * 0.35; else if (nx > maxX) nx = maxX + (nx - maxX) * 0.35;
    d.moved = true;
    applyX(nx, false);
  }
  function onUp(e) {
    var d = dragging; if (!d || e.pointerId !== d.id) return;
    dragging = null;
    if (d.axis !== 'x') { return; }
    suppressClick = true;
    setTimeout(function () { suppressClick = false; }, 80);
    var W = deckW || 1;
    var cur = x, dx = cur - d.sx0;
    var vScroll = -d.vx;
    var base = clampNum(Math.round(d.sx0 / W), 0, pageCount() - 1);
    var target = base;
    if (dx > W * 0.2 || (dx > 10 && vScroll > 0.35)) target = base + 1;
    else if (dx < -W * 0.2 || (dx < -10 && vScroll < -0.35)) target = base - 1;
    if (Math.abs(dx) > W * 1.15) target = Math.round(cur / W);
    goPage(target);
  }

  var wheelAcc = 0, wheelLock = 0;
  function bindDeck() {
    deck = $('deck');
    deck.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    deck.addEventListener('wheel', function (e) {
      if (state.screen !== 'deck') return;
      var now = performance.now();
      var hx = e.deltaX, vy = e.deltaY;
      if (Math.abs(hx) > Math.abs(vy)) {
        e.preventDefault();
        if (now < wheelLock) return;
        wheelAcc += hx;
        if (Math.abs(wheelAcc) > 30) { var hd = wheelAcc > 0 ? 1 : -1; wheelAcc = 0; wheelLock = now + 420; goPage(state.page + hd); }
        return;
      }
      var sc = e.target && e.target.closest ? e.target.closest('.scroller') : null;
      if (sc) {
        var max = sc.scrollHeight - sc.clientHeight;
        if (max > 3 && ((vy > 0 && sc.scrollTop < max - 1) || (vy < 0 && sc.scrollTop > 1))) return; // 내용 스크롤에 맡긴다
      }
      e.preventDefault();
      if (now < wheelLock) return;
      wheelAcc += vy;
      if (Math.abs(wheelAcc) > 34) {
        var dir = wheelAcc > 0 ? 1 : -1; wheelAcc = 0; wheelLock = now + 620;
        goPage(state.page + dir);
      }
    }, { passive: false });

    deck.addEventListener('click', function (e) {
      if (suppressClick) return;
      var wb = e.target.closest ? e.target.closest('#btnWorld') : null; if (wb) { openWorld(); return; }
      var t = e.target.closest ? e.target.closest('.sh-item') : null; if (t) pickShinsal(t.getAttribute('data-sh'));
    });
    $('dots').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.dot') : null; if (b) goPage(+b.getAttribute('data-i'));
    });
    $('nextHint').addEventListener('click', function () {
      if (state.screen !== 'deck' || suppressClick) return;
      goPage(state.page + 1);
    });
    document.addEventListener('keydown', function (e) {
      if (state.screen !== 'deck') return;
      if (e.key === 'ArrowRight') goPage(state.page + 1);
      if (e.key === 'ArrowLeft') goPage(state.page - 1);
      if (e.key === 'Escape') goCover();
    });
    window.addEventListener('resize', function () {
      deckW = deck.clientWidth || deckW;
      drawDynamic();
      if (state.screen === 'deck') goPage(state.page, true);
      refreshFades();
    });
  }
  function pickShinsal(id) {
    if (!owned().some(function (s) { return s.id === id; })) return;
    state.shActive = id;
    var items = document.querySelectorAll('#deck .sh-item');
    for (var i = 0; i < items.length; i++) items[i].classList.toggle('active', items[i].getAttribute('data-sh') === id);
    if (field && field.on && !fxPaused) field.play(id);
  }

  /* ---------- 화면 전환 ---------- */
  function openDeck(page) {
    if (!state.profile) return;
    if (!state.pages.length) buildDeck();
    state.screen = 'deck'; document.body.setAttribute('data-screen', 'deck');
    deckW = deck.clientWidth || $('device').clientWidth || 390;
    for (var k = 0; k < slideEls.length; k++) resetScrollOf(slideEls[k]);   // 덱에 들어올 때는 다섯 장 모두 맨 위에서 시작
    requestAnimationFrame(function () { if (deck) goPage(page || 0, true); });
    setTimeout(function () { if (deck) { deckW = deck.clientWidth || deckW; goPage(page || 0, true); refreshFades(); } }, 80);
  }
  function goCover() {
    state.screen = 'cover'; document.body.setAttribute('data-screen', 'cover');
    if (fxPaused) resumeFx();
    if (field && field.on) field.stop();
    renderCover();   // 0번 장의 < 로 돌아오면 생년월일을 다시 고칠 수 있게 폼이 채워진 채로 보인다
  }

  /* ---------- Nook world (밤 호수 2.5D 광장) · 같은 페이지 안의 화면 전환 ---------- */
  /* 게임 오프닝처럼: 페이드아웃 → 로딩(프리로드) → 페이드인 은 world.js 의 NookWorld.open() 이 맡는다 */
  function openWorld() {
    if (!state.profile || !state.res) return;
    if (window.NookWorld) window.NookWorld.open();
  }
  /* world.js 가 프리로드를 마치고 암전 너머에서 세계를 켤 때 부른다 */
  function enterWorldScreen() {
    if (!fxPaused) pauseFx();
    if (field && field.on) field.stop();
    state.screen = 'world'; document.body.setAttribute('data-screen', 'world');
    if (window.NookWorld) window.NookWorld.enter();
  }
  /* world.js 가 페이드아웃 뒤 덱 p6(월드 입장하기)으로 되돌릴 때 부른다 */
  function finishLeaveWorld() {
    if (!state.pages.length) buildDeck();
    state.screen = 'deck'; document.body.setAttribute('data-screen', 'deck');
    deckW = deck.clientWidth || deckW;
    if (fxPaused) resumeFx();
    goPage(pageCount() - 1, true);
  }

  /* ---------- 히어로 오프닝 · 반딧불 Nook 영상 → 부드럽게 페이드아웃 → 첫 화면(cover) ----------
     · 한 페이지 로드당 1회만(introDone) — 뒤로 돌아와도 다시 나오지 않고, 새로고침하면 처음부터 다시 나온다
     · 자동재생이 막히거나 2초 안에 재생을 시작 못 하거나 에러가 나면 멈추지 않고 첫 화면으로 넘어간다 */
  var introDone = false;
  var hero = { active: false, played: false, phase: 'idle', root: null, video: null, to: [], iv: 0, lastT: -1, lastAt: 0 };

  function heroFadeMs() {
    var ms = 520;
    try { var d = parseFloat(getComputedStyle(hero.root).transitionDuration) || 0.52; if (d > 0) ms = Math.round(d * 1000); } catch (e) {}
    return ms;
  }
  function heroClearTimers() {
    for (var i = 0; i < hero.to.length; i++) clearTimeout(hero.to[i]);
    hero.to = [];
    if (hero.iv) { clearInterval(hero.iv); hero.iv = 0; }
  }
  function heroHide() {
    var root = hero.root, v = hero.video;
    if (root) { root.classList.remove('on'); root.classList.add('done'); }
    try {
      if (v) { while (v.firstChild) v.removeChild(v.firstChild); v.removeAttribute('src'); v.load(); }   // <source> 를 덜어내고 디코더·버퍼를 놓아 준다
    } catch (e) {}
    hero.active = false; hero.played = false; hero.phase = 'done'; introDone = true;
    document.body.setAttribute('data-hero', 'done');
  }
  function heroFinish(instant) {
    if (!hero.active) { introDone = true; return; }
    heroClearTimers();
    hero.active = false; hero.phase = 'out'; introDone = true;
    document.body.setAttribute('data-hero', 'out');
    try { if (hero.video && !hero.video.paused) hero.video.pause(); } catch (e) {}
    if (instant || !hero.root) { heroHide(); return; }
    hero.root.classList.add('out');
    hero.to.push(setTimeout(heroHide, heroFadeMs() + 60));
  }
  function heroOnPlaying() {
    if (!hero.active || hero.played) return;
    var v = hero.video;
    hero.played = true; hero.phase = 'playing'; hero.lastT = -1; hero.lastAt = Date.now();
    document.body.setAttribute('data-hero', 'playing');
    var d = (isFinite(v.duration) && v.duration > 0) ? v.duration : 5.7;
    hero.to.push(setTimeout(function () { if (hero.active) heroFinish(); }, Math.ceil(d * 1000) + 2200));   // ended 가 안 와도 여기서 첫 화면으로
    hero.iv = setInterval(function () {
      if (!hero.active) return;
      if (document.hidden) { hero.lastAt = Date.now(); return; }        // 앱을 잠깐 벗어난 사이의 멈춤은 넘긴다
      var t = v.currentTime;
      if (t !== hero.lastT) { hero.lastT = t; hero.lastAt = Date.now(); return; }
      if (Date.now() - hero.lastAt > 1300) heroFinish();                // 재생이 멈춰 있으면 첫 화면으로
    }, 250);
  }
  function heroStart() {
    if (introDone || hero.active) return;
    var root = $('heroIntro'), v = $('heroVideo');
    if (!root || !v) { introDone = true; return; }
    hero.root = root; hero.video = v;
    if (prefersReduced()) { introDone = true; hero.phase = 'reduced'; heroHide(); return; }   // 움직임 최소화 설정이면 영상 없이 첫 화면
    hero.active = true; hero.phase = 'loading';
    document.body.setAttribute('data-hero', 'on');
    root.classList.add('on');
    try { v.muted = true; v.defaultMuted = true; v.playsInline = true; } catch (e) {}
    var p = null;
    try { p = v.play(); } catch (e) {}
    if (p && p.catch) p.catch(function () { if (hero.active && !hero.played) heroFinish(); });   // 자동재생이 막히면 바로 첫 화면으로
    hero.to.push(setTimeout(function () { if (hero.active && !hero.played) heroFinish(); }, 2000));   // 2초 안에 재생을 시작 못 하면 안전하게 첫 화면으로
  }
  function heroBind() {
    var v = $('heroVideo'), skip = $('heroSkip');
    if (v) {
      v.addEventListener('playing', heroOnPlaying);
      v.addEventListener('ended', function () { if (hero.active) heroFinish(); });
      v.addEventListener('error', function () { if (hero.active) heroFinish(); }, true);
    }
    if (skip) skip.addEventListener('click', function (e) { e.preventDefault(); if (hero.active) heroFinish(); });
    document.addEventListener('visibilitychange', function () {
      if (!hero.active || !hero.played || document.hidden || !hero.video) return;
      var vv = hero.video; hero.lastAt = Date.now();
      if (vv.paused && !vv.ended) { try { var q = vv.play(); if (q && q.catch) q.catch(function () {}); } catch (e) {} }
    });
  }

  /* ---------- 부트 ---------- */
  function boot() {
    buildDateSelects('in');
    try {
      var p = JSON.parse(lsGet(LS.profile, 'null'));
      if (p && p.date && S.parseDateStr(p.date)) state.profile = { date: p.date, hour: (p.hour === null || p.hour === undefined) ? null : +p.hour, nick: String(p.nick || '').slice(0, 10) };
    } catch (e) {}
    if (state.profile) { computeAll(); setForm(state.profile); }
    renderCover();
    bindDeck();

    ambient = new V.Ambient($('ambCanvas'), { hue: 42, sat: 52, light: 84, n: 20, alpha: 0.30 }); ambient.start();
    field = new V.ShinsalField($('shinCanvas'), { intensity: 0.85, glowX: 0.5, glowY: 0.42 });

    heroBind();
    heroStart();   // 첫 진입: 히어로 영상이 맨 먼저 재생 → 끝나면 부드럽게 첫 화면(cover)으로

    function submitProfile() {
      var prof = readProfile();
      if (!S.parseDateStr(prof.date)) { toast('생년월일을 다시 살펴봐 주세요.'); return false; }
      state.profile = prof; lsSet(LS.profile, JSON.stringify(prof));
      computeAll(); renderCover();
      return true;
    }
    $('btnMain').addEventListener('click', function () {   // 사주 보기 → 덱 p0 부터
      if (!submitProfile()) return;
      openDeck(0);
    });
    $('btnWorldDirect').addEventListener('click', function () {   // 월드 입장 → 오프닝 트랜지션으로 바로 초원
      if (!submitProfile()) return;
      openWorld();
    });
    $('btnBack').addEventListener('click', function () {
      if (state.screen !== 'deck') return;
      if (state.page <= 0) goCover(); else goPage(state.page - 1);
    });
  }

  /* ---------- 자동화/검증 API ---------- */
  window.__nook9c = {
    state: state,
    goCover: goCover,
    openDeck: openDeck,
    goPage: goPage,
    pickShinsal: pickShinsal,
    openWorld: openWorld,
    enterWorldScreen: enterWorldScreen,
    finishLeaveWorld: finishLeaveWorld,
    fillProfile: function (prof) { state.profile = prof; lsSet(LS.profile, JSON.stringify(prof)); computeAll(); renderCover(); },
    hero: {
      state: function () { return { done: introDone, active: hero.active, played: hero.played, phase: hero.phase, shown: !!(hero.root && hero.root.classList.contains('on')) }; },
      skip: function () { heroFinish(); }
    },
    debug: function () { return { x: x, deckW: deckW, fxPaused: fxPaused, animating: !!animTimer, dragging: !!dragging,
      ambPaused: !!(ambient && ambient._paused), ambOn: !!(ambient && ambient.on), fieldPaused: !!(field && field._paused), fieldOn: !!(field && field.on), lift: liftNow }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
