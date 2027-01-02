/* Nook SKY5 · 광활한 초원 2.5D 오픈월드 (js/world.js)
 *  · 배경 assets/world_meadow_wide.jpg (1920×1080) 를 세로 화면 높이에 맞춰 파노라마로 펼치고 카메라가 따라간다
 *  · 여행자 = 확정 버건디 망토 + 헤어 8종 스프라이트(살짝 투명) · 일주 두 글자(기미) · 전구빛(일간+일지 궁합)
 *  · 고퀄 6모션(인사·앉기·안아주기·춤추기·울기·웃기) · 동시 오픈 무료 궁합 리포트 · 친구 목록/관계/차단
 *  · server.py SSE(hub) 로 공개 표식(ds·db·g·hair·name·uid)만 주고받는다 · 생년월일 원본은 보내지 않는다
 */
(function (global) {
  'use strict';
  var S = global.Nook9Saju;
  var $ = function (id) { return document.getElementById(id); };

  var ROOM = 'hub';
  var BG_W = 1920, BG_H = 1080;
  var HAIR_N = 8;
  var SPEED = 0.24;                       // 걷는 속도 (원화 px / ms) = 240px/s
  var TOUCH_RANGE = 5.2;                  // server.py TOUCH_RANGE 6.0 보다 살짝 안쪽
  var HUG_DIST = 1.65;                    // 안아주기 위해 붙는 거리 (unit)
  var X_MIN = 0.03, X_MAX = 0.97, Y_MIN = 0.665, Y_MAX = 0.945;
  var PS_MIN = 0.62, PS_MAX = 1.15;       // 멀리(y 작음) 갈수록 작아지는 원근 스케일
  var ELEM_C = { '목': '#93dcaa', '화': '#ff9d7c', '토': '#f0cf95', '금': '#e2e9f4', '수': '#8ec9ff' };

  var REL_TYPE = { hap: '영혼의 단짝', gensMe: '귀인', meGens: '시너지', same: '닮은꼴', meConq: '엇갈림', conqMe: '지침 주의' };
  var REL_LINE = {
    hap: '천간으로 딱 붙는 합이다. 처음 만나도 오래 알던 사람처럼 말이 통하고, 한 사람이 흔들리면 다른 사람이 조용히 붙잡아 준다.',
    gensMe: '상대가 내게 힘을 보태 주는 사이다. 지칠 때 먼저 연락이 오고, 막힐 때 한 걸음 앞을 보는 한마디를 준다.',
    meGens: '내가 아껴 주고 키워 주는 사이다. 같이 뭔가를 만들 때 손이 잘 맞고, 곁에 두면 상대 재주가 밖으로 드러난다.',
    same: '같은 뿌리를 둔 사이다. 설명을 안 해도 통해서 편하지만, 둘 다 고집이 세서 한 번 부딪히면 양보를 잘 안 한다.',
    meConq: '내가 이끌어야 편한 사이다. 자극이 돼서 성장에 힘이 되지만, 주도권을 두고 팽팽해지기 쉽다.',
    conqMe: '나를 누르는 사이다. 배울 점이 많지만 오래 곁에 두면 맞추느라 지친다. 적당히 거리를 두고 가끔 보는 사이가 오래 간다.'
  };
  var BR_SHORT = {
    '육합': '일지도 육합으로 붙는다.', '반합': '일지도 반합으로 통해 준다.', '충': '다만 일지가 충이라 생활 리듬이 부딪힌다.',
    '원진': '일지가 원진이라 작은 오해가 쌓이기 쉽다.', '파': '일지가 파라 약속이 자주 어긋난다.', '형': '일지가 형이라 고집이 부딪힌다.'
  };
  var MOTION_MS = { greet: 1900, dance: 3200, cry: 3800, laugh: 2600, hug: 4200 };
  var REL_LABEL = { lover: '연인', friend: '친구', partner: '파트너', family: '가족' };
  var RELS = ['lover', 'friend', 'partner', 'family'];

  // 한 줄 대화 금지 목록 · server.py clean_chat 과 같은 규칙
  var CHAT_FORBIDDEN = ['기운', '쉬어 가', '비어 있는', '공기', '축', 'http', 'www.', '.com', '.net', '.kr', '카톡', '오픈채팅', '텔레그램', '대출', '광고', '판매', '구매', '링크', '@'];

  var FIG = '<div class="tw-shadow" aria-hidden="true"></div>'
    + '<div class="tw-glow" aria-hidden="true"></div>'
    + '<div class="tw-pool" aria-hidden="true"></div>'
    + '<div class="tw-lamp" aria-hidden="true"></div>'
    + '<div class="tw-sprite" aria-hidden="true"><div class="tw-fig"><img class="tw-img" alt="" draggable="false"></div></div>';
  var HEAD = '<div class="tw-head"><span class="tw-bulb" aria-hidden="true"><i class="s1"></i><i class="s2"></i><i class="s3"></i></span><span class="tw-stem"></span></div>'
    + '<div class="tw-bubble" aria-live="polite"></div>';

  // 시작 자리 (정규화 좌표 · 서로 조금씩 떨어져)
  var SEATS = [[0.44, 0.785], [0.56, 0.785], [0.40, 0.82], [0.60, 0.82], [0.47, 0.845], [0.53, 0.845]];

  var W = {
    active: false, sid: '', uid: '', myName: '', myHair: 0, myStem: -1, myBranch: -1,
    es: null, me: null, players: {}, selected: '', autoSel: false, barKey: '',
    chatOpen: false, sitting: false, motionOpen: false, hairOpen: false,
    raf: 0, last: 0, vw: 0, vh: 0, worldW: 1500, worldH: 800, camX: 0, camInit: false,
    count: 0, touchCool: 0, chatCool: 0, lampCool: 0, motionCool: 0,
    pendingTouch: null, pendingMotion: null, noteTimer: 0, selCheckAt: 0,
    friends: [], friendsOpen: false, menu: null, asks: [], askCur: null,
    opening: null, lastOpening: null, motionUntil: 0, invite: null, inviteDone: false, compatSent: null, friendSentAt: {}
  };

  /* ---------- 저장소 ---------- */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function hashStr(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function getUid() {
    var v = lsGet('nook5.uid', '');
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(v)) {
      v = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
      lsSet('nook5.uid', v);
    }
    return v;
  }
  function getSid() {
    var v = '';
    try { v = sessionStorage.getItem('nook9.wsid') || ''; } catch (e) {}
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(v)) {
      v = 'nw' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
      try { sessionStorage.setItem('nook9.wsid', v); } catch (e) {}
    }
    return v;
  }
  function loadFriends() {
    try { var a = JSON.parse(lsGet('nook5.friends', '[]')); return Array.isArray(a) ? a.filter(function (f) { return f && typeof f.uid === 'string' && f.uid; }) : []; } catch (e) { return []; }
  }
  function saveFriends() { lsSet('nook5.friends', JSON.stringify(W.friends)); }
  function friendByUid(uid) { for (var i = 0; i < W.friends.length; i++) if (W.friends[i].uid === uid) return W.friends[i]; return null; }
  function isBlockedUid(uid) { var f = uid ? friendByUid(uid) : null; return !!(f && f.blocked); }
  function addFriend(rec) {
    if (!rec || !rec.uid) return null;
    var f = friendByUid(rec.uid);
    if (f) { f.name = rec.name || f.name; if (rec.ds >= 0) f.ds = rec.ds; if (rec.db >= 0) f.db = rec.db; if (rec.hair >= 0) f.hair = rec.hair; }
    else {
      f = { uid: rec.uid, name: rec.name || '여행자', ds: rec.ds, db: rec.db, hair: rec.hair || 0,
        rel: rec.rel || (rec.ds >= 0 && rec.ds <= 9 && rec.db >= 0 && rec.db <= 11 ? (S.iljuCompat(W.myStem, W.myBranch, rec.ds, rec.db).total >= 85 ? 'lover' : 'friend') : 'friend'),
        blocked: false, since: Date.now() };
      W.friends.push(f);
    }
    saveFriends(); renderFriends();
    return f;
  }
  function iljuText(ds, db) {
    if (typeof ds !== 'number' || ds < 0 || ds > 9) return '';
    if (typeof db === 'number' && db >= 0 && db <= 11) return S.STEM_KO[ds] + S.BRANCH_KO[db];
    return S.STEM_KO[ds];
  }

  /* ---------- 좌표 · 원근 ---------- */
  function psOf(ny) { return PS_MIN + Math.max(0, Math.min(1, (ny - Y_MIN) / (Y_MAX - Y_MIN))) * (PS_MAX - PS_MIN); }
  function clampN(nx, ny) { return [Math.max(X_MIN, Math.min(X_MAX, nx)), Math.max(Y_MIN, Math.min(Y_MAX, ny))]; }
  function applyPos(p) { p.x = p.nx * W.worldW; p.y = p.ny * W.worldH; }
  function place(p) {
    if (!p || !p.el) return;
    p.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0)';
    p.el.style.zIndex = String(2000 + Math.round(p.ny * 1000));
    p.el.style.setProperty('--ps', psOf(p.ny).toFixed(3));
  }
  function applyFace(p) { if (p && p.el) p.el.style.setProperty('--face', p.face < 0 ? '-1' : '1'); }
  function distU(a, b) { var dx = (a.nx - b.nx) * 70, dz = (a.ny - b.ny) * 40; return Math.sqrt(dx * dx + dz * dz); }
  function scrub(x) { return Math.round(x * 10000) / 10000; }
  function sendX(nx) { return Math.round((nx - 0.5) * 70 * 100) / 100; }
  function sendZ(ny) { return Math.round((ny - 0.5) * 40 * 100) / 100; }
  function recvNx(sx) { return (Math.max(-40, Math.min(40, sx)) / 70) + 0.5; }
  function recvNy(sz) { return (Math.max(-40, Math.min(40, sz)) / 40) + 0.5; }

  function layout() {
    var dev = $('device'); if (!dev) return;
    W.vw = dev.clientWidth; W.vh = dev.clientHeight;
    if (!W.vw || !W.vh) return;
    W.worldW = Math.round(W.vh * BG_W / BG_H); W.worldH = W.vh;
    var ww = $('wWorld'); if (ww) { ww.style.width = W.worldW + 'px'; ww.style.height = W.worldH + 'px'; }
    var fx = $('wFx'); if (fx) fx.setAttribute('viewBox', '0 0 ' + W.worldW + ' ' + W.worldH);
    if (W.me) { applyPos(W.me); place(W.me); }
    for (var id in W.players) { applyPos(W.players[id]); place(W.players[id]); }
    if (W.me) { if (!W.camInit) { W.camX = camTarget(); W.camInit = true; } applyCam(); }
  }
  function camTarget() {
    if (!W.me) return 0;
    var t = W.me.x - W.vw * 0.5;
    return Math.max(0, Math.min(Math.max(0, W.worldW - W.vw), t));
  }
  function applyCam() { var ww = $('wWorld'); if (ww) ww.style.transform = 'translate3d(' + (-W.camX).toFixed(1) + 'px,0,0)'; }
  function seatFor(sid, taken) {
    var n = SEATS.length, h = hashStr(String(sid)) % n, k, i;
    for (k = 0; k < n; k++) {
      var s = SEATS[(h + k) % n];
      var c = clampN(s[0], s[1]);
      var free = true;
      if (taken) for (i = 0; i < taken.length; i++) { if (Math.sqrt(Math.pow((taken[i].nx - c[0]) * 70, 2) + Math.pow((taken[i].ny - c[1]) * 40, 2)) < 3.2) { free = false; break; } }
      if (free) return c;
    }
    var s0 = SEATS[h]; return clampN(s0[0], s0[1]);
  }
  function takenSpots() {
    var out = [];
    if (W.me) out.push({ nx: W.me.nx, ny: W.me.ny });
    for (var id in W.players) out.push({ nx: W.players[id].nx, ny: W.players[id].ny });
    return out;
  }

  /* ---------- 여행자 DOM ---------- */
  function newPlayer(sid, o, isMe) {
    var p = { sid: sid, uid: (o && o.uid) || '', ds: -1, db: -1, hair: -1, name: '', pose: '', motion: '', isMe: !!isMe,
      nx: 0.5, ny: 0.84, x: 0, y: 0, tx: 0, ty: 0, face: 1,
      walk: null, walking: false, ringAt: 0, bubbleTimer: 0, lampTimer: 0, bowTimer: 0, motionTimer: 0,
      fxTimers: [], el: null, imgEl: null, stemEl: null, bubbleEl: null, hitEl: null, ic: null };
    var el = document.createElement('div');
    el.className = 'tw-traveler' + (isMe ? ' me' : '');
    el.setAttribute('data-sid', sid);
    el.innerHTML = FIG + HEAD + (isMe ? '' : '<button class="tw-hit" type="button" aria-label="여행자"></button>');
    $('wTravelers').appendChild(el);
    p.el = el;
    p.imgEl = el.querySelector('.tw-img');
    p.stemEl = el.querySelector('.tw-stem');
    p.bubbleEl = el.querySelector('.tw-bubble');
    p.hitEl = el.querySelector('.tw-hit');
    setHair(p, o && typeof o.hair === 'number' ? o.hair : 0);
    setName(p, o && o.name ? o.name : '');
    setDay(p, o ? o.ds : -1, o ? o.db : -1);
    return p;
  }
  function setHair(p, h) {
    h = (typeof h === 'number' && h >= 0 && h < HAIR_N) ? Math.floor(h) : 0;
    if (p.hair === h) return;
    p.hair = h;
    if (p.imgEl) p.imgEl.src = 'assets/hair/hair_' + h + '.png';
    if (p.el) p.el.setAttribute('data-hair', String(h));
  }
  function setName(p, name) {
    name = String(name || '').slice(0, 10);
    if (p.name === name) return;
    p.name = name;
    if (p.hitEl) p.hitEl.setAttribute('aria-label', (name || '여행자') + (p.ds >= 0 ? ' · 일주 ' + iljuText(p.ds, p.db) : ''));
  }
  function setDay(p, ds, db) {
    ds = (typeof ds === 'number' && ds >= 0 && ds <= 9) ? ds : -1;
    db = (typeof db === 'number' && db >= 0 && db <= 11) ? db : -1;
    if (p.ds === ds && p.db === db) return;
    p.ds = ds; p.db = db;
    updateHead(p);
  }
  function compatWith(p) {
    if (W.myStem < 0 || p.ds < 0) return null;
    if (p.db >= 0 && W.myBranch >= 0) return S.iljuCompat(W.myStem, W.myBranch, p.ds, p.db);
    var rel = (p.ds === W.myStem) ? 'same' : S.ilganRelation(W.myStem, p.ds);
    return { rel: rel, brs: [], brKey: '', total: S.ILGAN_SCORE[rel] + (p.ds % 3), tier: '', basis: S.ILGAN_BASIS[rel] };
  }
  function updateHead(p) {
    var el = p.el; if (!el) return;
    if (p.ds < 0) {
      p.stemEl.textContent = ''; p.ic = null;
      el.classList.remove('match', 'match-top');
      el.removeAttribute('data-ilju'); el.setAttribute('data-rel', ''); el.setAttribute('data-tier', ''); el.removeAttribute('data-br');
      if (!p.isMe && p.hitEl) p.hitEl.setAttribute('aria-label', (p.name || '여행자'));
      return;
    }
    var ko = iljuText(p.ds, p.db);
    p.stemEl.textContent = ko;
    el.setAttribute('data-ilju', ko);
    el.style.setProperty('--el', ELEM_C[S.STEM_ELEM[p.ds]] || '#a9c3e0');
    if (p.isMe) { el.classList.remove('match', 'match-top'); el.setAttribute('data-rel', 'me'); el.setAttribute('data-tier', ''); return; }
    var c = compatWith(p); p.ic = c;
    var m = !!(c && (c.tier === 'top' || c.tier === 'good'));
    var top = !!(c && c.tier === 'top');
    el.classList.toggle('match', m);
    el.classList.toggle('match-top', top);
    el.setAttribute('data-rel', c.rel);
    el.setAttribute('data-tier', c.tier || '');
    el.setAttribute('data-br', c.brKey || '');
    if (p.hitEl) p.hitEl.setAttribute('aria-label', (p.name || '여행자') + ' · 일주 ' + ko + ' · ' + c.basis + ' ' + c.total);
  }
  function applyPose(p, pose) {
    if (!p || !p.el) return;
    pose = pose || '';
    p.pose = pose;
    var sit = pose === 'sit';
    p.el.classList.toggle('sitting', sit);
    if (sit) { ['m-greet', 'm-hug', 'm-dance', 'm-cry', 'm-laugh'].forEach(function (c) { p.el.classList.remove(c); }); p.motion = ''; }
    if (p.isMe) { W.sitting = sit; var b = $('wMotionTray'); if (b) { var sb = b.querySelector('[data-m="sit"]'); if (sb) sb.classList.toggle('on', sit); } }
  }
  function clearFxTimers(p) { (p.fxTimers || []).forEach(function (id) { clearTimeout(id); clearInterval(id); }); p.fxTimers = []; }
  function addFxTimer(p, id) { p.fxTimers.push(id); return id; }
  function removePlayer(id) {
    var p = W.players[id]; if (!p) return;
    clearTimeout(p.bubbleTimer); clearTimeout(p.lampTimer); clearTimeout(p.bowTimer); clearTimeout(p.motionTimer);
    clearFxTimers(p);
    if (p.el && p.el.parentNode) p.el.parentNode.removeChild(p.el);
    delete W.players[id];
    if (W.selected === id) deselect();
    if (W.friendsOpen) renderFriends();
  }

  /* ---------- 안내 · 인원 ---------- */
  function note(msg, ms) {
    var el = $('wNote'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(W.noteTimer);
    W.noteTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2000);
  }
  function updateCount(n) { W.count = n; var el = $('wCount'); if (el) el.textContent = String(n); }

  function post(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { d = d || {}; d._status = r.status; return d; }, function () { return { ok: false, _status: r.status }; }); })
      .catch(function () { return { ok: false, _status: 0 }; });
  }

  /* ---------- SSE ---------- */
  function openStream() {
    closeStream();
    var es = new EventSource('/api/room/' + ROOM + '/events?sid=' + encodeURIComponent(W.sid));
    W.es = es;
    es.addEventListener('state', function (e) { try { onState(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('move', function (e) { try { onMoveEv(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('chat', function (e) { try { onChatEv(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('lantern_touch', function (e) { try { onTouchEv(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('lantern', function (e) { try { onLanternEv(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('motion', function (e) { try { onMotionEv(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('compat_req', function (e) { try { onCompatReq(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('compat_ok', function (e) { try { onCompatOk(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('compat_no', function (e) { try { onCompatNo(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('friend_req', function (e) { try { onFriendReq(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('friend_ok', function (e) { try { onFriendOk(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('friend_no', function (e) { try { onFriendNo(JSON.parse(e.data)); } catch (err) {} });
  }
  function closeStream() { if (W.es) { try { W.es.close(); } catch (e) {} W.es = null; } }

  function sendProfile() {
    if (!W.active || !W.me) return;
    post('/api/room/' + ROOM + '/profile', { sid: W.sid, ds: W.myStem, db: W.myBranch, g: '', hair: W.myHair, name: W.myName, uid: W.uid });
  }
  function sendMoveTo(nx, ny, dir) {
    if (!W.active || !W.me) return;
    post('/api/room/' + ROOM + '/move', { sid: W.sid, x: sendX(nx), z: sendZ(ny), dir: dir === undefined ? W.me.face : dir });
  }

  function onState(snap) {
    if (!W.active || !snap) return;
    var occ = snap.occupants || [], seen = {}, i;
    var otherPos = [];
    for (i = 0; i < occ.length; i++) { var oo = occ[i]; if (oo.id !== W.sid && !(oo.x === 0 && oo.z === 0)) otherPos.push({ nx: recvNx(oo.x), ny: recvNy(oo.z) }); }
    for (i = 0; i < occ.length; i++) {
      var o = occ[i]; seen[o.id] = 1;
      if (o.id === W.sid) {
        if (o.ds !== W.myStem || o.db !== W.myBranch || o.hair !== W.myHair || (o.name || '') !== W.myName || o.uid !== W.uid) sendProfile();
        if (o.x === 0 && o.z === 0) {
          if (W.me && !W.seatAdjusted) {
            var clash = false;
            for (var q = 0; q < otherPos.length; q++) {
              if (Math.hypot((otherPos[q].nx - W.me.nx) * 70, (otherPos[q].ny - W.me.ny) * 40) < 3.0) { clash = true; break; }
            }
            if (clash) {
              W.seatAdjusted = true;
              var st2 = seatFor(W.sid, otherPos);
              W.me.nx = st2[0]; W.me.ny = st2[1]; W.me.walk = null; W.me.walking = false;
              W.me.el.classList.remove('walking');
              applyPos(W.me); place(W.me);
            }
          }
          sendMoveTo(W.me.nx, W.me.ny);
          if (W.me) W.seatAdjusted = true;
        }
        if (o.pose) applyPose(W.me, o.pose); else if (W.me.pose) applyPose(W.me, '');
        continue;
      }
      var p = W.players[o.id];
      if (!p) {
        p = newPlayer(o.id, o, false);
        var st = (o.x === 0 && o.z === 0) ? seatFor(o.id, takenSpots()) : [recvNx(o.x), recvNy(o.z)];
        p.nx = st[0]; p.ny = st[1];
        applyPos(p);
        if (o.dir < -0.3) p.face = -1; else if (o.dir > 0.3) p.face = 1;
        applyFace(p);
        W.players[o.id] = p;
        place(p);
        p.el.classList.add('ready');
      } else {
        setDay(p, o.ds, o.db);
        setHair(p, typeof o.hair === 'number' ? o.hair : 0);
        if (o.uid && p.uid !== o.uid) p.uid = o.uid;
        setName(p, o.name || '');
        if (!(o.x === 0 && o.z === 0)) { var wn = clampN(recvNx(o.x), recvNy(o.z)); p.tnx = wn[0]; p.tny = wn[1]; }
      }
      if (o.uid && o.uid !== p.uid && !p.walking && p.tnx === undefined) { /* uid learned later */ }
      applyPose(p, o.pose || '');
    }
    for (var id in W.players) if (!seen[id]) removePlayer(id);
    updateCount(typeof snap.count === 'number' ? snap.count : occ.length);
    if (W.selected) renderBar();
    if (W.friendsOpen) refreshFriendLights();
  }
  function onMoveEv(d) {
    if (!W.active || d.id === W.sid) return;
    var p = W.players[d.id]; if (!p) return;
    var wn = clampN(recvNx(d.x), recvNy(d.z));
    p.tnx = wn[0]; p.tny = wn[1];
    if (d.dir < -0.3) { p.face = -1; applyFace(p); } else if (d.dir > 0.3) { p.face = 1; applyFace(p); }
  }
  function onChatEv(d) {
    if (!W.active) return;
    var from = W.players[d.from] || (d.from === W.sid ? W.me : null);
    if (d.from !== W.sid && from && isBlockedUid(from.uid)) return;   // 차단한 사람의 말은 보이지 않는다
    if (!from) return;
    showBubble(from, d.text);
  }
  function onLanternEv(d) {
    if (!W.active || d.from === W.sid) return;
    lanternFx(playerOf(d.from));
  }
  function onTouchEv(d) {
    if (!W.active) return;
    var a = playerOf(d.from), b = playerOf(d.to);
    if (a) { bow(a); pulseAt(a, 0); spawnRing(a, 'amber'); }
    if (b) { bow(b); pulseAt(b, 90); spawnRing(b, 'amber'); }
    if (a && b) spawnBeam(a, b);
    if (d.from === W.sid || d.to === W.sid) {
      note('등불을 맞댔어요 · 궁합 ' + d.score + '점' + (d.tag ? ' · ' + d.tag : ''), 2800);
      var bar = $('wBar');
      if (bar && !bar.classList.contains('hidden')) bar.classList.add('mini');
    }
  }
  function onMotionEv(d) {
    if (!W.active || d.from === W.sid) return;
    var p = playerOf(d.from); if (!p) return;
    if (d.motion === 'hug') {
      var q = d.to ? playerOf(d.to) : null;
      if (q && q !== p) {
        var dir = (q.nx >= p.nx) ? 1 : -1;
        playMotion(p, 'hug', { partner: q, lean: 7.5 * dir, leanX: 2.5 * dir });
        playMotion(q, 'hug', { partner: p, lean: -7.5 * dir, leanX: -2.5 * dir });
      } else playMotion(p, 'hug', {});
    } else playMotion(p, d.motion);
  }
  function playerOf(sid) { return sid === W.sid ? W.me : W.players[sid]; }

  /* ---------- 궁합 · 친구 · 리포트 이벤트 ---------- */
  function evInfo(d) { return { uid: d.uid || '', name: d.name || '', ds: typeof d.ds === 'number' ? d.ds : -1, db: typeof d.db === 'number' ? d.db : -1, hair: typeof d.hair === 'number' ? d.hair : 0 }; }
  function onCompatReq(d) {
    if (!W.active || d.to !== W.sid) return;
    if (isBlockedUid(d.uid)) return;
    pushAsk({ kind: 'compat', from: d.from, rel: d.rel, info: evInfo(d) });
  }
  function onCompatOk(d) {
    if (!W.active) return;
    if (d.from === W.sid) { var p = W.players[d.to]; if (p) openReport(p, d.rel); }
    else if (d.to === W.sid) { var q = W.players[d.from]; if (q) openReport(q, d.rel); else openReport(evInfo(d), d.rel); }
  }
  function onCompatNo(d) { if (W.active && d.from === W.sid) note('상대가 지금은 어렵다고 했어요', 2000); }
  function onFriendReq(d) {
    if (!W.active || d.to !== W.sid) return;
    if (isBlockedUid(d.uid)) return;
    pushAsk({ kind: 'friend', from: d.from, info: evInfo(d) });
  }
  function onFriendOk(d) {
    if (!W.active) return;
    if (d.to === W.sid) {
      var info = evInfo(d);
      if (isBlockedUid(info.uid)) return;
      var f = addFriend(info);
      if (f) note((f.name || '여행자') + '님과 친구가 되었어요', 2000);
    }
  }
  function onFriendNo(d) { if (W.active && d.to === W.sid) note('상대가 지금은 어렵다고 했어요', 2000); }

  /* ---------- 유리 알림 (거절 / OK) ---------- */
  function pushAsk(a) {
    if (a.info && isBlockedUid(a.info.uid)) return;
    a.until = performance.now() + 20000;
    W.asks.push(a);
    if (!W.askCur) showNextAsk();
  }
  function showNextAsk() {
    var host = $('wAsk'); if (!host) return;
    var now = performance.now();
    while (W.asks.length && W.asks[0].until < now) W.asks.shift();
    var a = W.asks[0];
    if (!a) { W.askCur = null; host.classList.add('hidden'); host.innerHTML = ''; return; }
    W.askCur = a;
    var who = a.info || {};
    var name = who.name || '여행자';
    var ilju = iljuText(who.ds, who.db);
    var title, text, okLabel;
    if (a.kind === 'compat') { title = name; text = name + '님이 같이 일간 궁합 보자고 해요'; okLabel = 'OK'; }
    else if (a.kind === 'friend') { title = name; text = name + '님이 친구로 추가해도 될까요'; okLabel = '수락'; }
    else { title = name; text = name + '님이 친구로 초대했어요'; okLabel = '수락'; }
    host.innerHTML = '<div class="ask-card" data-kind="' + a.kind + '">'
      + '<div class="ask-who"><span class="ask-name">' + esc(title) + '</span>'
      + (ilju ? '<span class="ask-ilju">일주 ' + ilju + '</span>' : '')
      + (a.kind === 'compat' ? '<span class="ask-ilju">' + (REL_LABEL[a.rel] || '연인') + '</span>' : '') + '</div>'
      + '<p class="ask-text">' + esc(text) + '</p>'
      + '<div class="ask-act"><button class="ask-no" type="button">거절</button><button class="ask-ok" type="button">' + okLabel + '</button></div></div>';
    host.classList.remove('hidden');
    host.querySelector('.ask-no').addEventListener('click', function () { answerAsk(false); });
    host.querySelector('.ask-ok').addEventListener('click', function () { answerAsk(true); });
    clearTimeout(W.askTimer);
    W.askTimer = setTimeout(function () { if (W.askCur === a) { W.asks.shift(); showNextAsk(); } }, Math.max(500, a.until - now));
  }
  function answerAsk(ok) {
    var a = W.askCur; if (!a) return;
    W.asks.shift(); W.askCur = null; clearTimeout(W.askTimer);
    if (a.kind === 'compat') {
      if (ok) { post('/api/room/' + ROOM + '/compat_ok', { sid: W.sid, to: a.from, rel: a.rel }); var p = W.players[a.from]; if (p) openReport(p, a.rel); }
      else post('/api/room/' + ROOM + '/compat_no', { sid: W.sid, to: a.from, rel: a.rel });
    } else if (a.kind === 'friend') {
      if (ok) {
        addFriend(a.info);
        post('/api/room/' + ROOM + '/friend_ok', { sid: W.sid, to: a.from });
        note('친구가 되었어요', 1800);
      } else post('/api/room/' + ROOM + '/friend_no', { sid: W.sid, to: a.from });
    } else if (a.kind === 'invite') {
      if (ok) {
        var f = addFriend(a.info);
        var inv = findPlayerByUid(a.info.uid);
        if (inv) post('/api/room/' + ROOM + '/friend_ok', { sid: W.sid, to: inv.sid, invite: true });
        note((f && f.name ? f.name : '여행자') + '님을 친구로 추가했어요', 2000);
      }
      W.inviteDone = true;
      clearInviteQuery();
    }
    showNextAsk();
  }
  function clearInviteQuery() {
    try { if (location.search.indexOf('friend=') >= 0) history.replaceState(null, '', location.pathname); } catch (e) {}
  }
  function findPlayerByUid(uid) { if (!uid) return null; for (var id in W.players) if (W.players[id].uid === uid) return W.players[id]; return null; }
  function onlineByUid(uid) { return !!findPlayerByUid(uid); }

  /* ---------- 리포트 열기 ---------- */
  function openReport(them, rel) {
    if (!W.me || W.myStem < 0 || !global.NookReport) return;
    var t = { name: (them.name || '여행자').slice(0, 10), ds: them.ds, db: them.db };
    if (t.ds < 0 || t.ds > 9) { note('아직 상대의 일주를 읽지 못했어요', 1800); return; }
    if (t.db === undefined || t.db === null) t.db = 0;
    closeFMenu(); closeFriends(); closeChat();
    global.NookReport.open({ name: W.myName || '나', ds: W.myStem, db: W.myBranch }, t, rel || 'lover');
  }

  /* ---------- 말풍선 · 기본 효과 ---------- */
  function showBubble(p, text) {
    if (!p || !p.bubbleEl) return;
    var b = p.bubbleEl;
    b.textContent = text;
    b.style.setProperty('--bx', '0px');
    var r = b.getBoundingClientRect(), dx = 0;
    if (r.left < 8) dx = 8 - r.left; else if (r.right > W.vw - 8) dx = (W.vw - 8) - r.right;
    if (dx) b.style.setProperty('--bx', dx.toFixed(1) + 'px');
    b.classList.add('show');
    clearTimeout(p.bubbleTimer);
    p.bubbleTimer = setTimeout(function () { b.classList.remove('show'); }, 6000);
  }
  function bow(p) {
    if (!p || !p.el) return;
    p.el.classList.remove('touchfx'); void p.el.offsetWidth;
    p.el.classList.add('touchfx');
    clearTimeout(p.bowTimer);
    p.bowTimer = setTimeout(function () { if (p.el) p.el.classList.remove('touchfx'); }, 1300);
  }
  function lanternFx(p) {
    if (!p || !p.el) return;
    p.el.classList.remove('lamp'); void p.el.offsetWidth;
    p.el.classList.add('lamp');
    clearTimeout(p.lampTimer);
    p.lampTimer = setTimeout(function () { if (p.el) p.el.classList.remove('lamp'); }, 2500);
    pulseAt(p, 140);
  }
  function fxHost() { return $('wRings'); }
  function addNode(cls, x, y, life, delay) {
    var host = fxHost(); if (!host) return null;
    var el = document.createElement('div'); el.className = cls;
    el.style.left = x.toFixed(1) + 'px'; el.style.top = y.toFixed(1) + 'px';
    if (delay) el.style.animationDelay = delay + 'ms';
    host.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, life + (delay || 0));
    return el;
  }
  function spawnRing(p, kind) {
    if (!p) return;
    var ps = psOf(p.ny);
    var el = addNode('w-ring' + (kind ? ' ' + kind : ''), p.x, p.y + 1, 900);
    if (el) el.style.transformOrigin = '50% 50%';
    return el;
  }
  function pulseAt(p, delay) {
    if (!p) return;
    addNode('w-pulse', p.x, p.y - 34 * psOf(p.ny), 1300, delay);
  }
  function spawnSpark(x, y, o) {
    o = o || {};
    var el = addNode('w-spark', x, y, (o.life || 1250) + 60, o.delay || 0);
    if (!el) return;
    if (o.size) { el.style.width = o.size + 'px'; el.style.height = o.size + 'px'; el.style.margin = (-o.size / 2) + 'px 0 0 ' + (-o.size / 2) + 'px'; }
    el.style.setProperty('--dx', (o.dx || 0) + 'px'); el.style.setProperty('--dy', (o.dy || -24) + 'px');
  }
  function spawnMote(x, y, dx, dy, delay, life) {
    var el = addNode('w-mote', x, y, (life || 2.2) * 1000 + 120, delay || 0);
    if (!el) return;
    el.style.setProperty('--dx', dx + 'px'); el.style.setProperty('--dy', dy + 'px');
    if (life) el.style.animationDuration = life + 's';
  }
  function spawnOrb(x, y, dx, dy, delay) {
    var el = addNode('w-orb', x, y, 2800, delay || 0);
    if (!el) return;
    el.style.setProperty('--dx', dx + 'px'); el.style.setProperty('--dy', dy + 'px');
  }
  function spawnWave(x, y, scale) {
    var el = addNode('w-wave', x, y, 1400);
    if (el && scale) el.style.setProperty('--ws', scale);
  }
  function spawnTrail(x, y, dx, life) {
    var el = addNode('w-trail', x, y, (life || 900) + 60);
    if (el) el.style.setProperty('--dx', dx + 'px');
  }
  function spawnTear(x, y, dy, dx) {
    var el = addNode('w-tear', x, y, 960);
    if (!el) return;
    el.style.setProperty('--dx', dx + 'px'); el.style.setProperty('--dy', dy + 'px');
    setTimeout(function () { spawnSplash(x + dx, y + dy); }, 800);
  }
  function spawnSplash(x, y) { addNode('w-splash', x, y, 950); }
  function spawnRippleBlue(x, y) { addNode('w-ripple-blue', x, y, 1650); }

  function addArc(d, life) {
    var svg = $('wFx'); if (!svg) return;
    var NS = 'http://www.w3.org/2000/svg';
    var g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'w-arc-g');
    var p1 = document.createElementNS(NS, 'path'); p1.setAttribute('class', 'w-arc-glow'); p1.setAttribute('d', d); p1.setAttribute('pathLength', '1');
    var p2 = document.createElementNS(NS, 'path'); p2.setAttribute('class', 'w-arc'); p2.setAttribute('d', d); p2.setAttribute('pathLength', '1');
    g.appendChild(p1); g.appendChild(p2); svg.appendChild(g);
    setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, life || 1500);
  }
  function spawnBeam(a, b) {
    var svg = $('wFx'); if (!svg) return;
    var ax = a.x + 8, ay = a.y - 34, bx = b.x + 8, by = b.y - 34;
    var mx = (ax + bx) / 2, my = Math.min(ay, by) - 26;
    var dfl = 'M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
    var NS = 'http://www.w3.org/2000/svg';
    var g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'w-beam-g');
    var p1 = document.createElementNS(NS, 'path'); p1.setAttribute('class', 'w-beam-glow'); p1.setAttribute('d', dfl); p1.setAttribute('pathLength', '1');
    var p2 = document.createElementNS(NS, 'path'); p2.setAttribute('class', 'w-beam'); p2.setAttribute('d', dfl); p2.setAttribute('pathLength', '1');
    g.appendChild(p1); g.appendChild(p2); svg.appendChild(g);
    setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 2100);
    var cx = mx, cy = (ay + by) / 2 - 6;
    for (var i = 0; i < 12; i++) {
      var ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.5;
      var rad = 20 + Math.random() * 34;
      spawnSpark(cx, cy, { dx: Math.cos(ang) * rad, dy: Math.sin(ang) * rad - 8, delay: Math.round(Math.random() * 140), life: 1250 });
    }
  }

  /* ---------- 고퀄 6모션 ---------- */
  function playMotion(p, m, opt) {
    if (!p || !p.el) return;
    opt = opt || {};
    if (p.isMe) { var tnow = performance.now(); W.motionCool = tnow + 350; W.motionUntil = Math.max(W.motionUntil || 0, tnow + MOTION_MS[m] + 900); }
    clearFxTimers(p);
    clearTimeout(p.motionTimer);
    ['m-greet', 'm-hug', 'm-dance', 'm-cry', 'm-laugh'].forEach(function (c) { p.el.classList.remove(c); });
    if (p.pose === 'sit') applyPose(p, '');
    void p.el.offsetWidth;
    p.el.classList.add('m-' + m);
    if (m === 'hug') {
      p.el.style.setProperty('--lean', (opt.lean || 0) + 'deg');
      p.el.style.setProperty('--lean-x', (opt.leanX || 0) + 'px');
    }
    p.motion = m;
    p.motionTimer = addFxTimer(p, setTimeout(function () { if (p.el) p.el.classList.remove('m-' + m); if (p.motion === m) p.motion = ''; }, MOTION_MS[m] + 80));
    if (m === 'greet') fxGreet(p);
    else if (m === 'dance') fxDance(p);
    else if (m === 'cry') fxCry(p);
    else if (m === 'laugh') fxLaugh(p);
    else if (m === 'hug') fxHug(p, opt);
  }
  function fxGreet(p) {
    var ps = psOf(p.ny), dir = p.face || 1;
    var ax = p.x + 10 * dir * ps, ay = p.y - 46 * ps;
    var bx = ax + 30 * dir, by = ay - 38 * ps;
    var cx = ax + 58 * dir, cy = ay - 4;
    addArc('M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' Q' + bx.toFixed(1) + ' ' + by.toFixed(1) + ' ' + cx.toFixed(1) + ' ' + cy.toFixed(1), 1550);
    for (var i = 1; i <= 7; i++) {
      var t = i / 8, mt = 1 - t;
      var px = mt * mt * ax + 2 * mt * t * bx + t * t * cx;
      var py = mt * mt * ay + 2 * mt * t * by + t * t * cy;
      spawnSpark(px, py, { dx: 5 * dir + (Math.random() - .5) * 8, dy: -8 - Math.random() * 8, delay: 80 + i * 78, life: 1050, size: 4 + Math.random() * 3 });
    }
    spawnRing(p, 'amber');
    addFxTimer(p, setTimeout(function () { pulseAt(p, 0); spawnRing(p, 'amber'); }, 420));
  }
  function fxDance(p) {
    var host = fxHost(); if (!host) return;
    var ring = document.createElement('div'); ring.className = 'w-starring';
    ring.style.left = p.x.toFixed(1) + 'px'; ring.style.top = (p.y - 1).toFixed(1) + 'px';
    ring.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>';
    host.appendChild(ring);
    addFxTimer(p, setTimeout(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 3400));
    var n = 0;
    var iv = setInterval(function () {
      n++;
      if (!W.active || n > 21) { clearInterval(iv); return; }
      spawnTrail(p.x + (Math.random() - .5) * 24, p.y - 2, (Math.random() - .5) * 8, 850);
      if (n % 5 === 0) spawnRing(p, 'amber');
    }, 140);
    addFxTimer(p, iv);
    for (var k = 0; k < 6; k++) {
      var a = (Math.PI * 2 * k) / 6;
      spawnSpark(p.x, p.y - 34, { dx: Math.cos(a) * 26, dy: -14 + Math.sin(a) * 18, delay: k * 120, life: 1150, size: 5 });
    }
    addFxTimer(p, setTimeout(function () { pulseAt(p, 0); }, 800));
  }
  function fxCry(p) {
    var stage = $('wStage'); if (stage) stage.classList.add('crying');
    addFxTimer(p, setTimeout(function () { if (stage) stage.classList.remove('crying'); }, 3650));
    var n = 0;
    var iv = setInterval(function () {
      n++;
      if (!W.active || n > 27) { clearInterval(iv); return; }
      var ps = psOf(p.ny);
      var sx = p.x + (Math.random() - .5) * 15 * ps, sy = p.y - (58 + Math.random() * 6) * ps;
      var dy = (p.y - sy) + 3;
      spawnTear(sx, sy, dy, (Math.random() - .5) * 12);
    }, 112);
    addFxTimer(p, iv);
    for (var k = 0; k < 3; k++) addFxTimer(p, setTimeout(function () { spawnRippleBlue(p.x + (Math.random() - .5) * 18, p.y + 1); }, 650 + k * 820));
  }
  function fxLaugh(p) {
    var ps = psOf(p.ny), hx = p.x, hy = p.y - 54 * ps;
    for (var i = 0; i < 14; i++) {
      var a = (Math.PI * 2 * i) / 14 + Math.random() * .4, rad = 16 + Math.random() * 28;
      spawnSpark(hx, hy, { dx: Math.cos(a) * rad, dy: Math.sin(a) * rad - 12, delay: Math.round(Math.random() * 160), life: 1200, size: 4 + Math.random() * 4 });
    }
    for (var k = 0; k < 6; k++) spawnOrb(hx + (Math.random() - .5) * 34, hy - 4 + Math.random() * 14, (Math.random() - .5) * 22, -26 - Math.random() * 20, k * 130);
    spawnRing(p, 'amber');
    addFxTimer(p, setTimeout(function () { spawnRing(p, 'amber'); pulseAt(p, 0); }, 260));
  }
  function fxHug(p, opt) {
    var ps = psOf(p.ny), q = opt.partner;
    if (q) {
      var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2 - 42 * ps;
      for (var i = 0; i < 3; i++) addFxTimer(p, (function (k) { return setTimeout(function () { spawnWave(mx, my); }, k * 230); })(i));
      for (var k = 0; k < 12; k++) {
        var a = Math.random() * Math.PI * 2, rad = 16 + Math.random() * 44;
        spawnMote(mx + Math.cos(a) * rad * .85, my + Math.sin(a) * rad * .5 + 12, (Math.random() - .5) * 16, -30 - Math.random() * 40, Math.round(Math.random() * 500), 2.2);
      }
      for (var j = 0; j < 3; j++) spawnOrb(mx + (Math.random() - .5) * 40, my + (Math.random() - .5) * 18, (Math.random() - .5) * 18, -22 - Math.random() * 16, 180 + j * 280);
      addFxTimer(p, setTimeout(function () { spawnWave(mx, my); }, 1350));
      addFxTimer(p, setTimeout(function () { spawnWave(mx, my); }, 2250));
      addFxTimer(p, setTimeout(function () { spawnRing(p, 'amber'); spawnRing(q, 'amber'); }, 300));
    } else {
      var hx = p.x, hy = p.y - 44 * ps;
      for (var i2 = 0; i2 < 2; i2++) addFxTimer(p, (function (k) { return setTimeout(function () { spawnWave(hx, hy); }, k * 320); })(i2));
      for (var k2 = 0; k2 < 8; k2++) {
        var a2 = Math.random() * Math.PI * 2;
        spawnMote(hx + Math.cos(a2) * 30, hy + Math.sin(a2) * 16 + 10, (Math.random() - .5) * 12, -26 - Math.random() * 26, Math.round(k2 * 140), 1.9);
      }
      spawnRing(p, 'amber');
    }
  }

  /* ---------- 걷기 ---------- */
  function startWalk(nx, ny) {
    if (!W.active || !W.me) return;
    var c = clampN(nx, ny);
    var m = W.me;
    if (m.pose === 'sit') setSit(false);
    if (m.walk) { m.nx = m.walk.nx1; m.ny = m.walk.ny1; applyPos(m); }
    var dpx = Math.hypot((c[0] - m.nx) * W.worldW, (c[1] - m.ny) * W.worldH);
    if (dpx < 3) return;
    m.face = c[0] < m.nx ? -1 : 1; applyFace(m);
    cancelMotion(m);
    m.walk = { nx0: m.nx, ny0: m.ny, nx1: c[0], ny1: c[1], t0: performance.now(), dur: Math.max(300, Math.min(5200, dpx / SPEED)) };
    m.ringAt = 0;
    m.el.classList.add('walking');
    sendMoveTo(c[0], c[1], m.face);
  }
  function cancelMotion(p) {
    if (!p || !p.el) return;
    clearFxTimers(p); clearTimeout(p.motionTimer);
    ['m-greet', 'm-hug', 'm-dance', 'm-cry', 'm-laugh'].forEach(function (c) { p.el.classList.remove(c); });
    p.motion = '';
  }
  function updateMe(now) {
    var m = W.me; if (!m) return;
    if (m.walk) {
      var w = m.walk, t = (now - w.t0) / w.dur;
      if (t >= 1) {
        m.nx = w.nx1; m.ny = w.ny1; m.walk = null;
        m.el.classList.remove('walking');
        applyPos(m); place(m); spawnRing(m, 'leaf');
        sendMoveTo(m.nx, m.ny, m.face);
      } else {
        var k = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        m.nx = w.nx0 + (w.nx1 - w.nx0) * k;
        m.ny = w.ny0 + (w.ny1 - w.ny0) * k;
        applyPos(m); place(m);
        if (now - m.ringAt > 250) { m.ringAt = now; spawnRing(m, 'leaf'); }
      }
    }
    // 카메라가 내 캐릭터를 부드럽게 따라간다
    var tgt = camTarget();
    W.camX += (tgt - W.camX) * Math.min(1, 0.16);
    if (Math.abs(tgt - W.camX) < 0.15) W.camX = tgt;
    applyCam();
  }
  function updateRemote(p, dt, now) {
    if (p.tnx === undefined) return;
    var dx = (p.tnx - p.nx) * W.worldW, dy = (p.tny - p.ny) * W.worldH;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0.8) {
      var step = Math.min(d, Math.max(SPEED * dt * 1000, 0.4));
      p.nx += (dx / d) * (step / W.worldW); p.ny += (dy / d) * (step / W.worldH);
      if (Math.abs(dx) > 0.6) { var f = dx < 0 ? -1 : 1; if (f !== p.face) { p.face = f; applyFace(p); } }
      if (!p.walking) { p.walking = true; p.el.classList.add('walking'); }
      if (now - p.ringAt > 300) { p.ringAt = now; spawnRing(p, 'leaf'); }
      applyPos(p); place(p);
      if (d - step <= 0.8) {
        p.nx = p.tnx; p.ny = p.tny; p.walking = false; p.el.classList.remove('walking');
        applyPos(p); place(p); spawnRing(p, 'leaf');
      }
    } else if (p.walking) {
      p.nx = p.tnx; p.ny = p.tny; p.walking = false; p.el.classList.remove('walking'); applyPos(p); place(p);
    }
  }

  /* ---------- 고르기 · 액션 바 ---------- */
  function select(sid, auto) {
    var p = W.players[sid]; if (!p || p.ds < 0) return;
    W.selected = sid; W.autoSel = !!auto;
    renderBar();
  }
  function deselect() {
    W.selected = ''; W.autoSel = false; W.barKey = '';
    var bar = $('wBar'); if (bar) { bar.classList.add('hidden'); bar.classList.remove('mini'); bar.innerHTML = ''; }
  }
  function renderBar() {
    var bar = $('wBar'); if (!bar) return;
    var p = W.players[W.selected];
    if (!p || p.ds < 0) { deselect(); return; }
    var c = compatWith(p);
    var fr = friendByUid(p.uid);
    var blocked = !!(fr && fr.blocked);
    var pending = W.friendSentAt[p.uid] && (performance.now() - W.friendSentAt[p.uid] < 30000);
    var key = [p.sid, p.ds, p.db, p.name, p.hair, W.myStem, W.myBranch, fr ? fr.blocked : 0, pending ? 1 : 0].join(':');
    if (key === W.barKey && !bar.classList.contains('hidden')) return;
    W.barKey = key;
    var m = (c.tier === 'top' || c.tier === 'good');
    var line = REL_LINE[c.rel] + (c.brKey && BR_SHORT[c.brKey] ? ' ' + BR_SHORT[c.brKey] : '');
    var ko = iljuText(p.ds, p.db);
    var h = '<div class="w-bar-head"><span class="w-bar-who">' + (p.name ? esc(p.name) + ' · ' : '') + '일주 <b>' + ko + '</b></span>'
      + '<span class="w-bar-type' + (m ? ' match' : '') + '" id="wBarType">' + REL_TYPE[c.rel] + ' · ' + c.total + '</span></div>'
      + '<p class="w-bar-line" id="wBarLine"><em class="w-basis">' + c.basis + '</em>' + line + '</p>';
    if (blocked) {
      h += '<div class="w-bar-act"><span class="w-basis">차단한 사람</span></div>';
    } else {
      h += '<div class="w-bar-act"><button id="wTouch" class="w-chip primary" type="button">등불 맞대기</button>'
        + '<button id="wCompat" class="w-chip" type="button">일간 궁합</button>'
        + (fr ? '<button id="wFriendAdd" class="w-chip done" type="button" disabled>친구</button>'
              : (pending ? '<button id="wFriendAdd" class="w-chip done" type="button" disabled>요청 보냄</button>'
                         : '<button id="wFriendAdd" class="w-chip" type="button">친구 추가</button>'))
        + '</div>';
    }
    bar.innerHTML = h;
    bar.classList.remove('mini', 'hidden');
    var wt = $('wTouch'); if (wt) wt.addEventListener('click', function (e) { e.stopPropagation(); doTouch(); });
    var wc = $('wCompat'); if (wc) wc.addEventListener('click', function (e) { e.stopPropagation(); doCompat(p, 'lover'); });
    var wf = $('wFriendAdd'); if (wf && !wf.disabled) wf.addEventListener('click', function (e) { e.stopPropagation(); doFriendReq(p); });
  }
  function doTouch() {
    var p = W.players[W.selected]; if (!p || p.ds < 0) return;
    var now = performance.now();
    if (now < W.touchCool) return;
    var c = compatWith(p);
    if (distU(W.me, p) > TOUCH_RANGE) {
      W.pendingTouch = { to: p.sid, until: now + 6000 };
      approach(p, 3.2);
      note('조금 더 가까이 다가갈게요', 1700);
      return;
    }
    sendTouch(p, c);
  }
  function approach(p, units) {
    if (!W.me || !p) return;
    var ux = (W.me.nx - p.nx) * 70, uz = (W.me.ny - p.ny) * 40;
    var len = Math.sqrt(ux * ux + uz * uz);
    if (len < 0.01) { ux = -1; uz = 0; len = 1; }
    var tx = p.nx + (ux / len) * (units / 70), ty = p.ny + (uz / len) * (units / 40);
    startWalk(tx, ty);
  }
  function sendTouch(p, c) {
    W.touchCool = performance.now() + 2600;
    post('/api/room/' + ROOM + '/touch', { sid: W.sid, to: p.sid, score: c.total, tag: REL_TYPE[c.rel], line: REL_LINE[c.rel] }).then(function (d) {
      if (d && d.ok) return;
      if (d && d._status === 409) note('조금 더 가까이 다가가야 해요', 1700);
      else if (d && d._status === 429) note('잠깐 숨을 고르고 다시', 1500);
      else if (d && d._status === 404) note('상대가 방금 떠났어요', 1700);
    });
  }
  function checkPending(now) {
    var pt = W.pendingTouch;
    if (pt) {
      var p = W.players[pt.to];
      if (!p) W.pendingTouch = null;
      else if (distU(W.me, p) <= TOUCH_RANGE - 0.6) { W.pendingTouch = null; sendTouch(p, compatWith(p)); }
      else if (now > pt.until) W.pendingTouch = null;
    }
    var pm = W.pendingMotion;
    if (pm) {
      var q = W.players[pm.to];
      if (!q) W.pendingMotion = null;
      else if (distU(W.me, q) <= HUG_DIST + 0.45) { W.pendingMotion = null; startHug(q); }
      else if (now > pm.until) W.pendingMotion = null;
    }
  }

  /* ---------- 궁합 요청 · 친구 요청 ---------- */
  function doCompat(target, rel) {
    rel = REL_LABEL[rel] ? rel : 'lover';
    if (!target) return;
    var p = target.sid ? W.players[target.sid] : null;
    if (!p && target.uid) p = findPlayerByUid(target.uid);
    if (p) {
      if (isBlockedUid(p.uid)) { note('차단한 사람이에요', 1600); return; }
      var now = performance.now();
      if (W.compatSent && W.compatSent.to === p.sid && now < W.compatSent.until) { note('이미 같이 보자고 물었어요', 1600); return; }
      W.compatSent = { to: p.sid, rel: rel, until: now + 20000 };
      post('/api/room/' + ROOM + '/compat_req', { sid: W.sid, to: p.sid, rel: rel }).then(function (d) {
        if (d && d.ok) { note('같이 보자고 물었어요', 1600); return; }
        W.compatSent = null;
        if (d && d._status === 404) openReport(p, rel);
        else if (d && d._status === 429) note('잠깐 숨을 고르고 다시', 1500);
      });
    } else {
      openReport(target, rel);
    }
  }
  function doFriendReq(p) {
    if (!p || p.ds < 0) return;
    if (friendByUid(p.uid)) { note('이미 친구예요', 1500); return; }
    var now = performance.now();
    if (W.friendSentAt[p.uid] && now - W.friendSentAt[p.uid] < 15000) { note('이미 요청을 보냈어요', 1500); return; }
    W.friendSentAt[p.uid] = now;
    post('/api/room/' + ROOM + '/friend_req', { sid: W.sid, to: p.sid }).then(function (d) {
      if (d && d.ok) note('친구로 추가해 달라고 보냈어요', 1800);
      else if (d && d._status === 404) note('상대가 방금 떠났어요', 1700);
      else if (d && d._status === 429) note('조금 천천히 보내 주세요', 1500);
    });
  }

  /* ---------- 모션 ---------- */
  function nearestPlayer(maxU) {
    var best = null, bd = maxU || 99;
    for (var id in W.players) {
      var p = W.players[id]; if (p.ds < 0) continue;
      var d = distU(W.me, p);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function doMotion(m) {
    if (!W.active || !W.me) return;
    if (m === 'sit') { setSit(!W.sitting); return; }
    var now = performance.now();
    if (now < W.motionCool) return;
    W.motionUntil = now + 5300;
    if (m === 'hug') {
      var t = W.players[W.selected] || nearestPlayer(6.5);
      deselect();
      if (!t) { playMotion(W.me, 'hug', {}); note('혼자여도 마음은 따뜻해요', 1500); return; }
      if (isBlockedUid(t.uid)) { note('차단한 사람이에요', 1400); return; }
      if (distU(W.me, t) > HUG_DIST + 0.6) {
        W.pendingMotion = { to: t.sid, until: now + 8000 };
        approach(t, HUG_DIST);
        note('곁으로 다가가요', 1400);
        return;
      }
      startHug(t);
      return;
    }
    deselect();
    playMotion(W.me, m);
    post('/api/room/' + ROOM + '/motion', { sid: W.sid, motion: m });
  }
  function startHug(t) {
    if (!t || !W.me) return;
    deselect();
    var me = W.me;
    me.face = (t.nx >= me.nx) ? 1 : -1; applyFace(me);
    t.face = (me.nx >= t.nx) ? 1 : -1; applyFace(t);
    var dir = (t.nx >= me.nx) ? 1 : -1;
    playMotion(me, 'hug', { partner: t, lean: 7.5 * dir, leanX: 2.5 * dir });
    playMotion(t, 'hug', { partner: me, lean: -7.5 * dir, leanX: -2.5 * dir });
    post('/api/room/' + ROOM + '/motion', { sid: W.sid, motion: 'hug', to: t.sid });
  }

  /* ---------- 대화 · 자세 · 등불 ---------- */
  function chatAllowed(t) {
    if (!t || t.length > 40) return false;
    var low = t.toLowerCase();
    for (var i = 0; i < CHAT_FORBIDDEN.length; i++) if (low.indexOf(CHAT_FORBIDDEN[i]) >= 0) return false;
    if (/\d[\d\-\s]{5,}\d/.test(t)) return false;
    return true;
  }
  function openChat() {
    if (W.chatOpen) return;
    W.chatOpen = true;
    deselect();
    $('wChat').classList.remove('hidden');
    $('wTalk').classList.add('on'); $('wTalk').setAttribute('aria-pressed', 'true');
    var inp = $('wChatIn'); inp.value = '';
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 40);
  }
  function closeChat() {
    if (!W.chatOpen) return;
    W.chatOpen = false;
    $('wChat').classList.add('hidden');
    $('wTalk').classList.remove('on'); $('wTalk').setAttribute('aria-pressed', 'false');
    try { $('wChatIn').blur(); } catch (e) {}
  }
  function submitChat() {
    var inp = $('wChatIn'); if (!inp) return;
    var t = String(inp.value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!t) return;
    if (!chatAllowed(t)) { note('그 말은 보낼 수 없어요. 다른 말로 해 볼까요?', 2100); return; }
    var now = performance.now();
    if (now < W.chatCool) { note('조금 천천히 보내 주세요', 1500); return; }
    W.chatCool = now + 1700;
    post('/api/room/' + ROOM + '/chat', { sid: W.sid, text: t }).then(function (d) {
      if (d && d.ok) { inp.value = ''; closeChat(); return; }
      if (d && d._status === 429) note('조금 천천히 보내 주세요', 1500);
      else note('그 말은 보낼 수 없어요. 다른 말로 해 볼까요?', 2100);
    });
  }
  function setSit(on) {
    on = !!on;
    applyPose(W.me, on ? 'sit' : '');
    post('/api/room/' + ROOM + '/pose', { sid: W.sid, pose: on ? 'sit' : '' });
  }
  function doLamp() {
    if (!W.active) return;
    var now = performance.now();
    if (now < W.lampCool) return;
    W.lampCool = now + 1300;
    lanternFx(W.me);
    post('/api/room/' + ROOM + '/lantern', { sid: W.sid });
  }

  /* ---------- 헤어 8종 ---------- */
  function pickHair(i) {
    i = Math.max(0, Math.min(HAIR_N - 1, i | 0));
    if (!W.me) return;
    W.myHair = i;
    lsSet('nook5.hair', String(i));
    setHair(W.me, i);
    updateHairTray();
    sendProfile();
  }
  function buildHairTray() {
    var host = $('wHairTray'); if (!host) return;
    var h = '<div class="wh-scroll" style="display:flex;gap:8px">';
    for (var i = 0; i < HAIR_N; i++) {
      h += '<button class="wh-btn" type="button" role="option" data-h="' + i + '" aria-label="헤어 ' + (i + 1) + '">'
        + '<img src="assets/hair/hair_' + i + '.png" alt="" draggable="false"></button>';
    }
    h += '</div>';
    host.innerHTML = h;
    host.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.wh-btn') : null;
      if (!b) return;
      pickHair(+b.getAttribute('data-h'));
    });
    updateHairTray();
  }
  function updateHairTray() {
    var host = $('wHairTray'); if (!host) return;
    var bs = host.querySelectorAll('.wh-btn');
    for (var i = 0; i < bs.length; i++) {
      var on = (+bs[i].getAttribute('data-h')) === W.myHair;
      bs[i].classList.toggle('on', on);
      bs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }
  function toggleHairTray(force) {
    var t = $('wHairTray'); if (!t) return;
    W.hairOpen = (force === undefined) ? !W.hairOpen : !!force;
    t.classList.toggle('hidden', !W.hairOpen);
    $('wStyle').classList.toggle('on', W.hairOpen);
    if (W.hairOpen) { toggleMotionTray(false); closeChat(); deselect(); } else { $('wStyle').classList.remove('on'); }
  }
  function toggleMotionTray(force) {
    var t = $('wMotionTray'); if (!t) return;
    W.motionOpen = (force === undefined) ? !W.motionOpen : !!force;
    t.classList.toggle('hidden', !W.motionOpen);
    $('wMotion').classList.toggle('on', W.motionOpen);
    $('wMotion').setAttribute('aria-pressed', W.motionOpen ? 'true' : 'false');
    if (W.motionOpen) { toggleHairTray(false); closeChat(); }
    var sb = t.querySelector('[data-m="sit"]'); if (sb) sb.classList.toggle('on', !!W.sitting);
  }
  function closeTrays() { toggleHairTray(false); toggleMotionTray(false); }

  /* ---------- 친구 목록 시트 ---------- */
  function openFriends() {
    W.friendsOpen = true;
    renderFriends();
    $('wFriends').classList.remove('hidden');
    $('wFriendsBtn').classList.add('on');
    closeTrays(); closeChat(); deselect();
  }
  function closeFriends() {
    W.friendsOpen = false;
    $('wFriends').classList.add('hidden');
    $('wFriendsBtn').classList.remove('on');
    closeFMenu();
  }
  function renderFriends() {
    var host = $('wFriends'); if (!host || !W.friendsOpen) return;
    var act = W.friends.filter(function (f) { return !f.blocked; });
    var blk = W.friends.filter(function (f) { return f.blocked; });
    var h = '<div class="sheet-head"><span class="sheet-title">친구</span><span class="sheet-tools">'
      + '<button class="sheet-btn" id="wInviteCopy" type="button">초대 링크</button>'
      + '<button class="sheet-btn close" id="wFriendsClose" type="button" aria-label="닫기">✕</button></span></div><div class="fr-list">';
    if (!act.length) h += '<p class="fr-empty">아직 친구가 없어요.<br>광장에서 마음이 가는 여행자를 탭해 친구로 추가해 보세요.</p>';
    act.forEach(function (f) {
      var on = onlineByUid(f.uid);
      h += '<button class="fr-row" type="button" data-uid="' + esc(f.uid) + '">'
        + '<span class="fr-name">' + esc(f.name || '여행자') + '</span><span class="fr-sep">·</span>'
        + '<span class="fr-ilju">' + iljuText(f.ds, f.db) + '</span>'
        + '<span class="fr-light' + (on ? ' on' : '') + '"></span></button>';
    });
    if (blk.length) {
      h += '<p class="fr-blocked-head">차단한 사람</p>';
      blk.forEach(function (f) {
        h += '<button class="fr-row blocked" type="button" data-uid="' + esc(f.uid) + '">'
          + '<span class="fr-name">' + esc(f.name || '여행자') + '</span><span class="fr-sep">·</span>'
          + '<span class="fr-ilju">' + iljuText(f.ds, f.db) + '</span>'
          + '<span class="fr-light"></span></button>';
      });
    }
    h += '</div>';
    host.innerHTML = h;
    host.querySelector('#wFriendsClose').addEventListener('click', closeFriends);
    host.querySelector('#wInviteCopy').addEventListener('click', copyInviteLink);
    var rows = host.querySelectorAll('.fr-row');
    for (var i = 0; i < rows.length; i++) rows[i].addEventListener('click', function () { openFMenu(this.getAttribute('data-uid')); });
  }
  function refreshFriendLights() {
    if (!W.friendsOpen) return;
    var host = $('wFriends'); if (!host || !host.classList.contains('hidden')) {
      var rows = host.querySelectorAll('.fr-row');
      for (var i = 0; i < rows.length; i++) {
        var f = friendByUid(rows[i].getAttribute('data-uid')); if (!f) continue;
        var l = rows[i].querySelector('.fr-light'); if (l) l.classList.toggle('on', !f.blocked && onlineByUid(f.uid));
      }
    }
    if (W.menu) renderFMenu();
  }
  function copyInviteLink() {
    var link = makeInviteLink();
    var done = function () { note('초대 링크를 복사했어요', 1800); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(link).then(done, function () { note(link, 4000); }); } else note(link, 4000); }
    catch (e) { note(link, 4000); }
  }
  function makeInviteLink() {
    var payload = { n: W.myName || '여행자', d: W.myStem, b: W.myBranch, h: W.myHair, u: W.uid };
    var s = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return location.origin + location.pathname + '?friend=' + s;
  }
  function parseInvite() {
    try {
      var q = new URLSearchParams(location.search).get('friend');
      if (!q) return null;
      var s = decodeURIComponent(q).replace(/-/g, '+').replace(/_/g, '/');
      var o = JSON.parse(decodeURIComponent(escape(atob(s))));
      if (!o || typeof o.n !== 'string' || !(o.d >= 0 && o.d <= 9) || !(o.b >= 0 && o.b <= 11)) return null;
      if (typeof o.u !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(o.u)) return null;
      return { name: o.n.slice(0, 10), ds: o.d, db: o.b, hair: (o.h >= 0 && o.h < HAIR_N) ? o.h : 0, uid: o.u };
    } catch (e) { return null; }
  }

  /* ---------- 친구 이름 탭 → 작은 메뉴 ---------- */
  function fmenuHost() {
    var el = $('wFMenu');
    if (!el) { el = document.createElement('div'); el.id = 'wFMenu'; el.className = 'w-fmenu hidden'; el.setAttribute('role', 'menu'); $('device').appendChild(el); }
    return el;
  }
  function openFMenu(uid) {
    var f = friendByUid(uid); if (!f) return;
    W.menu = { uid: uid, view: 'main' };
    renderFMenu();
  }
  function closeFMenu() { W.menu = null; var el = $('wFMenu'); if (el) { el.classList.add('hidden'); el.innerHTML = ''; } }
  function renderFMenu() {
    if (!W.menu) return;
    var f = friendByUid(W.menu.uid);
    var host = fmenuHost();
    if (!f) { closeFMenu(); return; }
    var h = '';
    if (W.menu.view === 'main') {
      h = '<button class="fm-item" type="button" data-a="talk">대화하기</button>'
        + '<button class="fm-item" type="button" data-a="compat">일간 궁합</button>'
        + '<button class="fm-item" type="button" data-a="manage">관리</button>';
    } else if (W.menu.view === 'compat') {
      h = '<p class="fm-label">어떤 사이로 볼까</p><div class="fm-chips">';
      RELS.forEach(function (r) { h += '<button class="fm-chip' + (f.rel === r ? ' on' : '') + '" type="button" data-rel="' + r + '">' + REL_LABEL[r] + '</button>'; });
      h += '</div><div class="fm-sep"></div><button class="fm-item" type="button" data-a="back">뒤로</button>';
    } else if (W.menu.view === 'manage') {
      if (f.blocked) {
        h = '<p class="fm-label">관리</p><button class="fm-item" type="button" data-a="unblock">차단 해제</button><div class="fm-sep"></div><button class="fm-item" type="button" data-a="back">뒤로</button>';
      } else {
        h = '<p class="fm-label">관계 설정</p><div class="fm-chips">';
        RELS.forEach(function (r) { h += '<button class="fm-chip' + (f.rel === r ? ' on' : '') + '" type="button" data-setrel="' + r + '">' + REL_LABEL[r] + '</button>'; });
        h += '</div><div class="fm-sep"></div><button class="fm-item fm-danger" type="button" data-a="block">차단하기</button><button class="fm-item" type="button" data-a="back">뒤로</button>';
      }
    }
    host.innerHTML = h;
    host.classList.remove('hidden');
    host.onclick = function (e) {
      var t = e.target.closest ? e.target.closest('button') : null; if (!t) return;
      var a = t.getAttribute('data-a');
      var rr = t.getAttribute('data-rel');
      var sr = t.getAttribute('data-setrel');
      if (rr) { doCompatFriend(f, rr); return; }
      if (sr) { f.rel = sr; saveFriends(); note(f.name + '님과의 관계를 ' + REL_LABEL[sr] + '로 저장했어요', 1800); renderFMenu(); return; }
      if (a === 'back') { W.menu.view = 'main'; renderFMenu(); return; }
      if (a === 'compat') { W.menu.view = 'compat'; renderFMenu(); return; }
      if (a === 'manage') { W.menu.view = 'manage'; renderFMenu(); return; }
      if (a === 'talk') {
        var p = findPlayerByUid(f.uid);
        closeFMenu(); closeFriends();
        if (p) { openChat(); note(f.name + '님에게 한마디 남겨 보세요', 1700); }
        else note('지금은 오프라인이에요. 접속하면 바로 말을 걸 수 있어요', 2200);
        return;
      }
      if (a === 'block') { f.blocked = true; saveFriends(); closeFMenu(); renderFriends(); note('차단했어요. 대화와 요청이 보이지 않아요', 2200); return; }
      if (a === 'unblock') { f.blocked = false; saveFriends(); closeFMenu(); renderFriends(); note('차단을 풀었어요', 1600); return; }
    };
  }
  function doCompatFriend(f, rel) {
    closeFMenu(); closeFriends();
    var p = findPlayerByUid(f.uid);
    if (p) doCompat(p, rel);
    else openReport({ name: f.name, ds: f.ds, db: f.db }, rel);
  }

  /* ---------- 화면 조작 ---------- */
  function onHit(e) {
    var hit = e.target.closest ? e.target.closest('.tw-hit') : null; if (!hit) return;
    var tw = hit.closest('.tw-traveler'); var sid = tw && tw.getAttribute('data-sid');
    if (!sid || sid === W.sid) return;
    var p = W.players[sid]; if (!p) return;
    if (p.ds < 0) { note('아직 상대의 일주를 읽지 못했어요', 1600); return; }
    select(sid, false);
    if (distU(W.me, p) > 3.4) approach(p, 3.2);
  }
  function onWorldClick(e) {
    if (!W.active) return;
    if (e.target.closest && e.target.closest('#wDock,#wBar,#wChat,#wTop,#wNote,#wHairTray,#wMotionTray,#wFriends,#wAsk,#wReport,#wFMenu')) return;
    var hit = e.target.closest ? e.target.closest('.tw-hit') : null;
    if (hit) { onHit(e); return; }
    var dev = $('device').getBoundingClientRect();
    var wx = (e.clientX - dev.left + W.camX) / W.worldW;
    var wy = (e.clientY - dev.top) / W.worldH;
    if (W.selected) deselect();
    if (W.chatOpen) closeChat();
    if (W.hairOpen) toggleHairTray(false);
    if (W.motionOpen) toggleMotionTray(false);
    startWalk(wx, wy);
  }

  /* ---------- 프레임 ---------- */
  function loop(now) {
    if (!W.active) { W.raf = 0; return; }
    W.raf = requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - (W.last || now)) / 1000); W.last = now;
    updateMe(now);
    for (var id in W.players) updateRemote(W.players[id], dt, now);
    if (W.pendingTouch || W.pendingMotion) checkPending(now);
    if (W.selected && W.autoSel) {
      var p = W.players[W.selected];
      if (!p || distU(W.me, p) > 5.0) deselect();
    } else if (!W.selected && !W.me.walk && !W.hairOpen && !W.motionOpen && !W.friendsOpen && !W.menu && now > W.motionUntil && now - W.selCheckAt > 200) {
      W.selCheckAt = now;
      var best = null, bd = 2.4;
      for (var k in W.players) {
        var q = W.players[k]; if (q.ds < 0) continue;
        var d = distU(W.me, q);
        if (d < bd) { bd = d; best = q; }
      }
      if (best) select(best.sid, true);
    }
  }

  /* ---------- 게임 오프닝 (페이드아웃 → 로딩 → 페이드인) ---------- */
  function preload(done) {
    var urls = ['assets/world_meadow_wide.jpg'];
    for (var i = 0; i < HAIR_N; i++) urls.push('assets/hair/hair_' + i + '.png');
    var left = urls.length, finished = false;
    function one() { if (--left <= 0 && !finished) { finished = true; done(); } }
    urls.forEach(function (u) { var im = new Image(); im.onload = one; im.onerror = one; im.src = u; });
    setTimeout(function () { if (!finished) { finished = true; done(); } }, 2600);
  }
  function openingEl() { return $('wOpening'); }
  function open() {
    if (W.opening) return;
    var app = global.__nook9c;
    if (!app || !app.state || !app.state.res) return;
    var ov = openingEl(); if (!ov) return;
    var t0 = performance.now();
    W.opening = { active: true, phase: 'out', t0: t0, loadAt: 0, readyAt: 0 };
    ov.classList.remove('hidden', 'show-load');
    void ov.offsetWidth;
    ov.classList.add('on');
    setTimeout(function () {
      if (!W.opening) return;
      W.opening.phase = 'load'; W.opening.loadAt = performance.now();
      ov.classList.add('show-load');
      preload(function () {
        var el = performance.now() - W.opening.loadAt;
        var wait = Math.max(0, 1050 - el);          // 오프닝 호흡 (최소 1.05s)
        setTimeout(function () {
          W.opening.readyAt = performance.now();
          app.enterWorldScreen();                    // 암전 뒤에서 세계를 켠다
          W.opening.phase = 'in';
          requestAnimationFrame(function () { ov.classList.remove('on'); });
          setTimeout(function () {
            ov.classList.add('hidden'); ov.classList.remove('show-load');
            var lo = W.opening || {};
            W.lastOpening = { active: false, phase: 'done', t0: t0, loadAt: lo.loadAt, readyAt: lo.readyAt, doneAt: performance.now() };
            W.opening = null;
          }, 860);
        }, wait);
      });
    }, 640);
  }
  function leave() {
    if (!W.active || W.opening) return;
    var ov = openingEl();
    var app = global.__nook9c;
    W.opening = { active: true, phase: 'out' };
    if (ov) { ov.classList.remove('hidden', 'show-load'); void ov.offsetWidth; ov.classList.add('on'); }
    setTimeout(function () {
      doLeave();
      if (app && app.finishLeaveWorld) app.finishLeaveWorld();
      if (ov) requestAnimationFrame(function () { ov.classList.remove('on'); });
      setTimeout(function () {
        if (ov) ov.classList.add('hidden');
        W.lastOpening = { active: false, phase: 'done', doneAt: performance.now() };
        W.opening = null;
      }, 760);
    }, 480);
  }
  function doLeave() {
    if (!W.active) return;
    W.active = false;
    closeStream();
    post('/api/room/' + ROOM + '/leave', { sid: W.sid, keepalive: true });
    if (W.raf) { cancelAnimationFrame(W.raf); W.raf = 0; }
    closeFMenu(); 
    if (W.friendsOpen) closeFriends();
    if (global.NookReport && global.NookReport.isOpen()) global.NookReport.close();
    $('wTravelers').innerHTML = ''; $('wRings').innerHTML = ''; $('wFx').innerHTML = '';
    $('wBar').classList.add('hidden'); $('wBar').innerHTML = '';
    $('wChat').classList.add('hidden');
    $('wNote').classList.remove('show');
    $('wAsk').classList.add('hidden'); $('wAsk').innerHTML = '';
    $('wHairTray').classList.add('hidden'); $('wMotionTray').classList.add('hidden');
    $('wStyle').classList.remove('on'); $('wMotion').classList.remove('on'); $('wMotion').setAttribute('aria-pressed', 'false');
    var st = $('wStage'); if (st) st.classList.remove('crying');
    W.players = {}; W.me = null; W.selected = ''; W.barKey = ''; W.chatOpen = false;
    W.sitting = false; W.motionOpen = false; W.hairOpen = false; W.asks = []; W.askCur = null; W.inviteDone = false;
    updateCount(0);
  }

  /* ---------- 드나들기 ---------- */
  function enter() {
    if (W.active) return;
    var app = global.__nook9c;
    if (!app || !app.state || !app.state.res) return;
    var a = app.state.analyze;
    W.myStem = a.dayStem; W.myBranch = a.dayBranch;
    W.sid = getSid();
    W.uid = getUid();
    W.myName = String((app.state.profile && app.state.profile.nick) || '').slice(0, 10);
    var hs = parseInt(lsGet('nook5.hair', ''), 10);
    W.myHair = (hs >= 0 && hs < HAIR_N) ? hs : (hashStr(W.uid) % HAIR_N);
    W.friends = loadFriends();
    W.active = true; W.count = 0; W.selected = ''; W.autoSel = false; W.barKey = '';
    W.seatAdjusted = false; W.camInit = false;
    W.chatOpen = false; W.sitting = false; W.motionOpen = false; W.hairOpen = false;
    W.pendingTouch = null; W.pendingMotion = null; W.compatSent = null; W.friendSentAt = {};
    W.touchCool = 0; W.chatCool = 0; W.lampCool = 0; W.motionCool = 0; W.selCheckAt = 0; W.last = 0;
    W.asks = []; W.askCur = null; W.menu = null;
    $('wTravelers').innerHTML = ''; $('wRings').innerHTML = ''; $('wFx').innerHTML = '';
    $('wBar').classList.add('hidden'); $('wBar').innerHTML = '';
    $('wChat').classList.add('hidden');
    $('wNote').classList.remove('show'); $('wNote').textContent = '';
    $('wAsk').classList.add('hidden'); $('wAsk').innerHTML = '';
    $('wHairTray').classList.add('hidden'); $('wMotionTray').classList.add('hidden');
    $('wFriends').classList.add('hidden'); $('wFriendsBtn').classList.remove('on');
    var fm = $('wFMenu'); if (fm) { fm.classList.add('hidden'); fm.innerHTML = ''; }
    W.friendsOpen = false;
    $('wStyle').classList.remove('on'); $('wMotion').classList.remove('on'); $('wMotion').setAttribute('aria-pressed', 'false');
    W.players = {};
    W.me = newPlayer(W.sid, { ds: W.myStem, db: W.myBranch, hair: W.myHair, name: W.myName, uid: W.uid }, true);
    var st2 = seatFor(W.sid, null);
    W.me.nx = st2[0]; W.me.ny = st2[1];
    layout();
    applyPos(W.me); place(W.me);
    updateHead(W.me);
    updateHairTray();
    W.me.el.classList.add('ready');
    updateCount(0);
    openStream();
    if (!W.raf) W.raf = requestAnimationFrame(loop);
    // 초대 링크(?friend=) 로 들어오면 친구 추가 확인 팝업
    if (!W.inviteDone) {
      var inv = parseInvite();
      if (inv && inv.uid !== W.uid) pushAsk({ kind: 'invite', info: inv });
    }
  }

  function bind() {
    $('wBack').addEventListener('click', leave);
    $('screenWorld').addEventListener('click', onWorldClick);
    $('wLamp').addEventListener('click', doLamp);
    $('wTalk').addEventListener('click', function () { if (W.chatOpen) closeChat(); else openChat(); });
    $('wStyle').addEventListener('click', function (e) { e.stopPropagation(); toggleHairTray(); });
    $('wMotion').addEventListener('click', function (e) { e.stopPropagation(); toggleMotionTray(); });
    $('wMotionTray').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.w-mchip') : null; if (!b) return;
      e.stopPropagation();
      doMotion(b.getAttribute('data-m'));
    });
    $('wFriendsBtn').addEventListener('click', function (e) { e.stopPropagation(); if (W.friendsOpen) closeFriends(); else openFriends(); });
    $('wChat').addEventListener('submit', function (e) { e.preventDefault(); submitChat(); });
    $('wReport').addEventListener('click', function (e) { if (e.target === $('wReport')) { if (global.NookReport) global.NookReport.close(); } });
    global.addEventListener('resize', function () { if (W.active) layout(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && W.active) { if (W.menu) closeFMenu(); else if (W.friendsOpen) closeFriends(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { bind(); buildHairTray(); });
  else { bind(); buildHairTray(); }

  /* ---------- 검증용 API ---------- */
  global.NookWorld = {
    enter: enter, leave: leave, open: open,
    walkTo: function (nx, ny) { startWalk(nx, ny); },
    select: function (sid) { select(sid, false); },
    say: function (t) { $('wChatIn').value = t; submitChat(); },
    setHair: pickHair,
    motion: doMotion,
    openFriends: openFriends, closeFriends: closeFriends,
    openMenu: openFMenu,
    debug: function () {
      var me = null;
      if (W.me && W.me.el) {
        var r = W.me.el.getBoundingClientRect();
        me = { x: W.me.x, y: W.me.y, nx: W.me.nx, ny: W.me.ny, stem: W.me.stemEl.textContent, ilju: iljuText(W.myStem, W.myBranch),
          hair: W.me.hair, name: W.me.name, pose: W.me.pose, motion: W.me.motion, walking: !!W.me.walk, cls: W.me.el.className,
          rect: [r.x, r.y, r.width, r.height], ps: psOf(W.me.ny), img: W.me.imgEl ? W.me.imgEl.getAttribute('src') : '',
          imgOpacity: W.me.imgEl ? getComputedStyle(W.me.imgEl).opacity : '' };
      }
      var ps = [];
      for (var id in W.players) {
        var p = W.players[id], br = p.el.getBoundingClientRect(), bb = p.bubbleEl.getBoundingClientRect();
        ps.push({ id: id, uid: p.uid, name: p.name, ds: p.ds, db: p.db, hair: p.hair, stem: p.stemEl.textContent,
          ilju: iljuText(p.ds, p.db), match: p.el.classList.contains('match'), matchTop: p.el.classList.contains('match-top'),
          rel: p.el.getAttribute('data-rel'), tier: p.el.getAttribute('data-tier'), br: p.el.getAttribute('data-br'),
          basis: p.ic ? p.ic.basis : '', total: p.ic ? p.ic.total : 0,
          pose: p.pose, motion: p.motion, sx: p.x, sy: p.y, nx: p.nx, ny: p.ny, walking: p.walking,
          d: W.me ? distU(W.me, p) : -1, bubble: p.bubbleEl.textContent, bubbleShown: p.bubbleEl.classList.contains('show'),
          bubbleRect: [bb.x, bb.y, bb.width, bb.height], rect: [br.x, br.y, br.width, br.height] });
      }
      var bar = $('wBar');
      var rep = global.NookReport ? global.NookReport.debug() : { open: false };
      return {
        active: W.active, sid: W.sid, uid: W.uid, myStem: W.myStem, myBranch: W.myBranch, myHair: W.myHair, myName: W.myName,
        count: W.count, countText: $('wCount').textContent,
        selected: W.selected, autoSel: W.autoSel, sse: W.es ? W.es.readyState : -1, me: me, players: ps,
        bar: { hidden: bar.classList.contains('hidden'), text: bar.innerText },
        chat: { hidden: $('wChat').classList.contains('hidden') },
        hairTray: { hidden: $('wHairTray').classList.contains('hidden'), on: W.hairOpen, count: document.querySelectorAll('#wHairTray .wh-btn').length, active: (function () { var a = document.querySelector('#wHairTray .wh-btn.on'); return a ? +a.getAttribute('data-h') : -1; })() },
        motionTray: { hidden: $('wMotionTray').classList.contains('hidden'), on: W.motionOpen },
        note: $('wNote').textContent, noteShown: $('wNote').classList.contains('show'),
        ask: { hidden: $('wAsk').classList.contains('hidden'), text: $('wAsk').innerText, kind: W.askCur ? W.askCur.kind : '' },
        friends: { open: W.friendsOpen, list: W.friends.slice(), rows: document.querySelectorAll('#wFriends .fr-row').length },
        menu: W.menu ? { uid: W.menu.uid, view: W.menu.view, text: (document.getElementById('wFMenu') || {}).innerText || '' } : null,
        report: { open: rep.open, rel: rep.rel },
        opening: (W.opening || W.lastOpening) ? { active: !!(W.opening && W.opening.active), phase: (W.opening || W.lastOpening).phase, loadAt: (W.opening || W.lastOpening).loadAt, readyAt: (W.opening || W.lastOpening).readyAt } : null,
        cam: { x: W.camX, max: Math.max(0, W.worldW - W.vw), worldW: W.worldW, worldH: W.worldH },
        fx: { beams: document.querySelectorAll('#wFx .w-beam-g').length, arcs: document.querySelectorAll('#wFx .w-arc-g').length,
          sparks: document.querySelectorAll('#wRings .w-spark').length, pulses: document.querySelectorAll('#wRings .w-pulse').length,
          rings: document.querySelectorAll('#wRings .w-ring').length, waves: document.querySelectorAll('#wRings .w-wave').length,
          motes: document.querySelectorAll('#wRings .w-mote').length, orbs: document.querySelectorAll('#wRings .w-orb').length,
          tears: document.querySelectorAll('#wRings .w-tear').length, splashes: document.querySelectorAll('#wRings .w-splash').length,
          starring: document.querySelectorAll('#wRings .w-starring').length, trails: document.querySelectorAll('#wRings .w-trail').length,
          cold: $('wStage').classList.contains('crying') },
        view: { vw: W.vw, vh: W.vh }
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
