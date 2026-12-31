/* Nook v6 — 첫 입장 (생년월일 · 성별 · 시진 → 오늘의 운세 리빌 → 빛나는 ▷ 포털 → 중앙 광장 hub)
 * Nook은 순수 3D 월드 전용입니다 (2D 방 · classic 모드 없음).
 */
(function () {
  'use strict';
  var NS = window.NookSaju;
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var ls = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var ELEM_HAN = NS.ELEM_HAN, ELEMS = NS.ELEMS;
  var ELEM_TO_ROOM = { '목': 'wood', '화': 'fire', '토': 'earth', '금': 'metal', '수': 'water' };
  var ROOM_SUB = { wood: '봄 거목의 계곡', fire: '여름 밤 절벽 신전', earth: '황금 사암 유적', metal: '가을 구름 위 종루', water: '겨울 밤 바다' };
  var PENDING_INVITE = NS.parseInvite(location.search);
  var INVITE_OPENED = false;
  var gender = 'f';
  var diag = null;

  /* ---------------- 오늘 날짜 (서울) ---------------- */
  function seoulNow() { return NS.seoulNow(); }

  /* ---------------- 별 · 빛 알갱이 캔버스 ---------------- */
  (function starfield() {
    var cv = $('entryFx'); if (!cv) return;
    var ctx = cv.getContext('2d');
    var W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2), stars = [], motes = [];
    function seed() {
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      stars = []; motes = [];
      var n = Math.round(W * H / 5200);
      for (var i = 0; i < n; i++) {
        stars.push({ x: Math.random() * W, y: Math.random() * H * 0.72, r: 0.35 + Math.random() * 0.9, p: Math.random() * 6.28, s: 0.4 + Math.random() * 1.4 });
      }
      for (var k = 0; k < 16; k++) motes.push({ x: Math.random() * W, y: H * (0.35 + Math.random() * 0.6), r: 1 + Math.random() * 1.8, sp: 4 + Math.random() * 9, p: Math.random() * 6.28, dx: (Math.random() - 0.5) * 6 });
    }
    var t0 = performance.now();
    function tick(now) {
      requestAnimationFrame(tick);
      var t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var tw = 0.45 + 0.55 * Math.abs(Math.sin(t * st.s + st.p));
        ctx.globalAlpha = tw * 0.85;
        ctx.fillStyle = '#dfeaff';
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.283); ctx.fill();
      }
      for (var k = 0; k < motes.length; k++) {
        var m = motes[k];
        var y = H - ((t * m.sp + m.p * 30) % (H * 0.78));
        var x = m.x + Math.sin(t * 0.5 + m.p) * 14 + m.dx * t * 0.2;
        ctx.globalAlpha = 0.28 + 0.32 * Math.abs(Math.sin(t * 1.3 + m.p));
        var g = ctx.createRadialGradient(x, y, 0, x, y, m.r * 5);
        g.addColorStop(0, 'rgba(251,236,177,.9)'); g.addColorStop(1, 'rgba(251,236,177,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, m.r * 5, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    seed();
    window.addEventListener('resize', seed);
    requestAnimationFrame(tick);
  })();

  /* ---------------- 배경: Dreamina 원화 (다섯 계절 · 100% 풀스크린) ---------------- */
  var ART = { wood: 'assets/room_wood.jpg', fire: 'assets/room_fire.jpg', earth: 'assets/room_earth.jpg', metal: 'assets/room_metal.jpg', water: 'assets/room_water.jpg' };
  function setEntryBg(roomKey, soft) {
    var el = $('entryBg'); if (!el) return;
    var url = 'url("' + (ART[roomKey] || ART.water) + '")';
    if (soft) { el.style.transition = 'opacity .5s ease'; el.style.opacity = '0.25'; setTimeout(function () { el.style.backgroundImage = url; el.style.opacity = '1'; }, 260); }
    else el.style.backgroundImage = url;
    el.classList.add('has-art');
  }
  setEntryBg('water', false);

  /* ---------------- 1단계: 입력 ---------------- */
  var savedDate = ls.get('osh_birth_date');
  var savedHour = ls.get('osh_birth_time');
  var savedGender = ls.get('nook_gender');
  if (savedDate) $('bdate').value = savedDate;
  if (savedHour !== null && savedHour !== '') $('bsijin').value = savedHour;
  if (savedGender === 'm' || savedGender === 'f') gender = savedGender;
  function paintGender() {
    var opts = document.querySelectorAll('.gender-opt');
    for (var i = 0; i < opts.length; i++) opts[i].setAttribute('aria-checked', opts[i].dataset.g === gender ? 'true' : 'false');
  }
  paintGender();
  (function bindGender() {
    var opts = document.querySelectorAll('.gender-opt');
    for (var i = 0; i < opts.length; i++) opts[i].addEventListener('click', function () {
      gender = this.dataset.g; paintGender();
    });
  })();

  function parseDateVal(v) {
    var p = (v || '').split('-');
    if (p.length !== 3) return null;
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    if (!(y >= 1900 && y <= 2100) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
    return { y: y, m: m, d: d };
  }
  function readHour() {
    var v = $('bsijin').value;
    if (v === '' || v == null) return null;
    var h = parseInt(v, 10);
    return isNaN(h) ? null : h;
  }

  function openSaju(tab, compatOpts) {
    if (!window.NookSajuUI) return;
    if (compatOpts) window.NookSajuUI.open({ compat: compatOpts.compat, notice: compatOpts.notice, tab: 'compat' });
    else window.NookSajuUI.open({ tab: tab || 'tendency' });
  }

  /* ---------------- 2단계: 오늘의 운세 리빌 ---------------- */
  function runDiagnose() {
    var errEl = $('entryErr');
    errEl.textContent = '';
    var dv = $('bdate').value;
    var pd = parseDateVal(dv);
    if (!pd) { errEl.textContent = '생년월일을 먼저 넣어 주세요.'; return; }
    var hour = readHour();
    var res = NS.calcSaju(pd.y, pd.m, pd.d, hour);
    var fortune = NS.computeFortune(res);
    diag = { res: res, fortune: fortune };
    var primRoom = ELEM_TO_ROOM[res.primary];
    var pKo = res.primary + '(' + ELEM_HAN[res.primary] + ')';

    $('scoreNum').textContent = fortune.score;
    var sn = seoulNow();
    var wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(sn.y, sn.m - 1, sn.d)).getUTCDay()];
    $('todayDate').textContent = sn.y + '년 ' + sn.m + '월 ' + sn.d + '일 ' + wd + '요일';
    $('fortuneLine').textContent = fortune.text;
    var weakTxt = res.weak.map(function (e) { return e + '(' + ELEM_HAN[e] + ')'; }).join(' · ');
    $('weakLine').innerHTML = '내 팔자에 보완해야 하는 오행은 <b>' + esc(weakTxt) + '</b> · 지금 실제 <b id="diagCount">0</b>명 머무는 중';
    $('btnEnter').setAttribute('aria-label', '중앙 광장 입장 · 빛나는 문은 ' + pKo);
    fetch('/api/rooms', { cache: 'no-store' }).then(function (x) { return x.json(); }).then(function (d) {
      if (!d || !d.counts) return;
      var n = 0; Object.keys(d.counts).forEach(function (k) { if (k !== 'hub') n += d.counts[k]; });
      var dc = $('diagCount'); if (dc) dc.textContent = String(d.counts.hub || n);
    }).catch(function () {});

    // 배경을 부족한 오행 방 원화로 부드럽게 바꾼다 (Dreamina 고화질 원화 풀스크린)
    (function crossfadeArt() {
      var el = $('entryBg'); if (!el) return;
      var next = document.createElement('div');
      next.className = 'entry-bg has-art';
      next.style.cssText = 'position:absolute;inset:-2%;background-image:url("' + ART[primRoom] + '");background-size:cover;background-position:center 42%;opacity:0;transition:opacity 1.4s ease;pointer-events:none;';
      el.parentNode.insertBefore(next, el.nextSibling);
      requestAnimationFrame(function () { next.style.opacity = '1'; });
      setTimeout(function () {
        el.style.backgroundImage = 'url("' + ART[primRoom] + '")';
        next.remove();
      }, 1500);
    })();
    $('step1').hidden = true;
    $('step2').hidden = false;
    $('entryScreen').dataset.step = '2';
    var ac = $('altChips'); if (ac) ac.hidden = true;
    $('btnOtherRooms').setAttribute('aria-expanded', 'false');
    ls.set('osh_birth_date', dv);
    ls.set('osh_birth_time', hour === null ? '' : String(hour));
    ls.set('nook_gender', gender);
    NS.setProfile(dv, hour, gender);
    buildPortalMotes();

    // 초대 링크로 들어온 친구: 생년월일을 넣으면 궁합이 열리고 +30P 보너스
    if (PENDING_INVITE && !INVITE_OPENED) {
      var ipd = parseDateVal(PENDING_INVITE.d);
      if (ipd) {
        INVITE_OPENED = true;
        var inviterRes = NS.calcSaju(ipd.y, ipd.m, ipd.d, PENDING_INVITE.h);
        var compat = NS.compatibility(res, inviterRes, { aName: '나', bName: PENDING_INVITE.n || '친구' });
        var bonus = NS.claimInviteBonus(PENDING_INVITE);
        setTimeout(function () {
          openSaju('compat', {
            compat: compat,
            notice: bonus > 0 ? ('초대 링크로 들어온 보너스 +' + bonus + 'P가 지급됐습니다. ' + (PENDING_INVITE.n || '친구') + '와의 궁합을 열어 보세요.') : ''
          });
        }, 520);
      }
    }
  }

  function buildPortalMotes() {
    var host = $('portalMotes'); if (!host) return;
    host.innerHTML = '';
    for (var i = 0; i < 16; i++) {
      var s = document.createElement('span');
      s.className = 'portal-mote';
      s.style.left = (14 + Math.random() * 72) + '%';
      s.style.setProperty('--t', (4.4 + Math.random() * 4.2).toFixed(2) + 's');
      s.style.setProperty('--dl', (-Math.random() * 6).toFixed(2) + 's');
      host.appendChild(s);
    }
  }

  /* ---------------- 4번째 아이콘: 문 (다른 문으로 바로 가기) ---------------- */
  var CHIP_ORDER = ['wood', 'fire', 'earth', 'metal', 'water'];
  var CHIP_LABEL = { wood: '목 · 봄 거목의 계곡', fire: '화 · 여름 밤 신전', earth: '토 · 황금 사암 유적', metal: '금 · 가을 종루', water: '수 · 겨울 밤 바다' };
  function renderAltChips() {
    var box = $('altChips'); if (!box || box.childNodes.length) return;
    CHIP_ORDER.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'alt-chip'; b.dataset.room = k;
      b.setAttribute('aria-label', CHIP_LABEL[k] + ' 문으로 바로 들어가기');
      b.innerHTML = '<i>' + ELEM_HAN[({ wood: '목', fire: '화', earth: '토', metal: '금', water: '수' })[k]] + '</i><small>' + CHIP_LABEL[k].split(' · ')[1] + '</small>';
      b.addEventListener('click', function () { goWorld(k); });
      box.appendChild(b);
    });
  }
  function goWorld(key) {
    var muted = ls.get('nook_muted') === '1';
    window.location.href = 'world/world.html?el=' + key + (muted ? '' : '&sound=on');
  }
  function backToStep1() {
    $('step2').hidden = true;
    $('step1').hidden = false;
    $('entryScreen').dataset.step = '1';
    $('shareSheet').hidden = true;
  }

  /* ---------------- 입장: 중앙 광장 hub ---------------- */
  function enterHub() {
    var btn = $('btnEnter');
    var muted = ls.get('nook_muted') === '1';
    var url = 'world/world.html?el=hub' + (muted ? '' : '&sound=on');
    btn.classList.add('entering');
    $('entryScreen').classList.add('flash');
    setTimeout(function () { window.location.href = url; }, 500);
  }

  /* ---------------- 공유 · 초대 ---------------- */
  function shareOpen() { $('shareSheet').hidden = !$('shareSheet').hidden; }
  function inviteUrl() {
    var p = NS.getProfile();
    return NS.makeInviteLink(p).url;
  }
  function shareText() {
    var p = NS.getProfile();
    return '[Nook] 다섯 계절의 중앙 광장에서 함께 머물러요. 이 링크로 들어가 생년월일을 넣으면 우리 궁합과 +30P 보너스가 열립니다. ' + inviteUrl();
  }
  function copyLink() {
    var url = inviteUrl();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () {}, function () {}); return; }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea'); ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    } catch (e2) {}
    var ss = $('shareSheet'); if (ss) ss.hidden = true;
  }
  function shareNative() {
    var url = inviteUrl(), text = shareText();
    if (navigator.share) {
      navigator.share({ title: 'Nook', text: text, url: url }).then(function () { $('shareSheet').hidden = true; }).catch(function () { copyLink(); });
    } else copyLink();
  }
  function shareSms() {
    try { window.location.href = 'sms:?&body=' + encodeURIComponent(shareText()); } catch (e) {}
  }

  /* ---------------- bind ---------------- */
  $('entryForm').addEventListener('submit', function (e) { e.preventDefault(); runDiagnose(); });
  $('btnEnter').addEventListener('click', enterHub);
  $('btnBack').addEventListener('click', backToStep1);
  $('btnScore').addEventListener('click', function () { openSaju('tendency'); });
  $('btnShare').addEventListener('click', shareOpen);
  $('btnOtherRooms').addEventListener('click', function () {
    renderAltChips();
    var box = $('altChips'); if (!box) return;
    box.hidden = !box.hidden;
    this.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
  });
  $('shareNative').addEventListener('click', shareNative);
  $('shareSms').addEventListener('click', shareSms);
  $('shareCopy').addEventListener('click', copyLink);

  if (PENDING_INVITE) {
    var invEl = $('entryInvite');
    invEl.hidden = false;
    invEl.textContent = (PENDING_INVITE.n || '친구') + '님이 보낸 사주 링크입니다. 생년월일을 넣으면 궁합과 +30P 보너스가 열립니다.';
  }

  // verification handle (only with ?debug)
  if (/[?&]debug/.test(location.search)) {
    window.__entry = {
      get diag() { return diag ? { primary: diag.res.primary, score: diag.fortune.score, day: NS.pillarLabel(diag.res.pillars[2].p) } : null; },
      get gender() { return gender; },
      diagnose: runDiagnose,
      openSaju: openSaju,
      enterHub: enterHub
    };
  }
})();
