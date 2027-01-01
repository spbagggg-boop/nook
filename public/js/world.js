/* Nook world · 밤 호수 2.5D 광장 (js/world.js)
 * sky_nook_v14.png 원화 위에 여행자(나 + 실제 SSE 접속자)를 띄운다.
 * server.py 의 /api/room/hub/events(SSE) · move · profile · pose · chat · touch · lantern 를 그대로 쓴다.
 * 생년월일 원본은 보내지 않는다 · 공개 표식 ds(일간 0~9) · db(일지 0~11) · g 만 보낸다.
 */
(function (global) {
  'use strict';
  var S = global.Nook9Saju;
  var $ = function (id) { return document.getElementById(id); };

  var ROOM = 'hub';
  var IMG_W = 756, IMG_H = 1344;      // 원화 픽셀 크기
  var CX = 497, CY = 950, U = 20;      // 시작점 = 원화 속 여행자가 서 있는 둔덕. 1 world 단위 = 원화 20px
  var SPEED = 150;                     // 다른 여행자가 따라 걷는 속도 (원화 px / s)
  var WALK_MIN_X = 70, WALK_MAX_X = 690, WALK_MAX_Y = 1112;
  var TOUCH_RANGE = 5.3;               // server.py 의 TOUCH_RANGE 6.0 보다 살짝 안쪽
  var ELEM_C = { '목': '#93dcaa', '화': '#ff9d7c', '토': '#f0cf95', '금': '#e2e9f4', '수': '#8ec9ff' };

  var REL_TYPE = { hap: '영혼의 단짝', gensMe: '귀인', meGens: '시너지', same: '닮은꼴', meConq: '엇갈림', conqMe: '지침 주의' };
  // 관계의 오행 근거 (saju.js 와 같은 문구) · 잘 맞는 관계는 천간합(1순위) + 나를 돕는 일간 2 + 내가 돕는 일간 2 = 모두 다섯
  var REL_BASIS = S.ILGAN_BASIS || { hap: '천간합', gensMe: '나를 돕는 일간', meGens: '내가 돕는 일간', same: '같은 오행', meConq: '내가 이끄는 일간', conqMe: '나를 누르는 일간' };
  var REL_LINE = {
    hap: '천간으로 딱 붙는 합이다. 처음 만나도 오래 알던 사람처럼 말이 통하고, 한 사람이 흔들리면 다른 사람이 조용히 붙잡아 준다.',
    gensMe: '상대가 내게 힘을 보태 주는 사이다. 지칠 때 먼저 연락이 오고, 막힐 때 한 걸음 앞을 보는 한마디를 준다.',
    meGens: '내가 아껴 주고 키워 주는 사이다. 같이 뭔가를 만들 때 손이 잘 맞고, 곁에 두면 상대 재주가 밖으로 드러난다.',
    same: '같은 뿌리를 둔 사이다. 설명을 안 해도 통해서 편하지만, 둘 다 고집이 세서 한 번 부딪히면 양보를 잘 안 한다.',
    meConq: '내가 이끌어야 편한 사이다. 자극이 돼서 성장에 힘이 되지만, 주도권을 두고 팽팽해지기 쉽다.',
    conqMe: '나를 누르는 사이다. 배울 점이 많지만 오래 곁에 두면 맞추느라 지친다. 적당히 거리를 두고 가끔 보는 사이가 오래 간다.'
  };
  // 한 줄 대화 금지 목록 · server.py clean_chat 과 같은 규칙 (한 줄에 적어 정적 검사에서 이름으로 건너뛴다)
  var CHAT_FORBIDDEN = ['기운', '쉬어 가', '비어 있는', '공기', '축', 'http', 'www.', '.com', '.net', '.kr', '카톡', '오픈채팅', '텔레그램', '대출', '광고', '판매', '구매', '링크', '@'];

  var FIG = '<div class="tw-glow" aria-hidden="true"></div>'
    + '<div class="tw-lamp" aria-hidden="true"></div>'
    + '<div class="tw-sprite" aria-hidden="true">'
    + '<svg class="tw-fig" viewBox="0 0 56 56" focusable="false">'
    + '<ellipse cx="28" cy="52.8" rx="11" ry="2.4" fill="#05060f" opacity=".5"/>'
    + '<rect x="24.4" y="46.2" width="4.8" height="7" rx="2.2" fill="#151220"/>'
    + '<rect x="29.8" y="46.2" width="4.8" height="7" rx="2.2" fill="#151220"/>'
    + '<path class="tw-cloak" d="M28 16.4 C22.6 18.2 19.4 25.6 17.8 37.4 C17 44.4 19.6 48 28 48 C36.4 48 39 44.4 38.2 37.4 C36.6 25.6 33.4 18.2 28 16.4 Z"/>'
    + '<path class="tw-hem" d="M19.6 43.2 C22.6 46.2 33.4 46.2 36.4 43.2"/>'
    + '<path class="tw-rim" d="M21.6 21.6 C19.8 26.6 18.5 32.6 18 38.8"/>'
    + '<circle class="tw-clasp" cx="28" cy="26.6" r="1.5"/>'
    + '<circle cx="36.8" cy="34.2" r="5.2" fill="#ffd98a" opacity=".22"/>'
    + '<circle cx="36.8" cy="34.2" r="2.2" fill="#ffd98a"/>'
    + '<ellipse cx="28" cy="16.6" rx="15" ry="4.4" fill="#8c7a66" opacity=".45"/>'
    + '<ellipse cx="28" cy="15.2" rx="15.2" ry="4.8" fill="#f1e6d2"/>'
    + '<path class="tw-crown" d="M19.6 14.8 C20.4 8 23.6 5 28 5 C32.4 5 35.6 8 36.4 14.8 C33.6 16.8 22.4 16.8 19.6 14.8 Z"/>'
    + '<path d="M20.2 13.6 C23.8 15.2 32.2 15.2 35.8 13.6" stroke="#c9b79a" stroke-width="1" fill="none" opacity=".7"/>'
    + '</svg></div>';
  var HEAD = '<div class="tw-head"><span class="tw-bulb" aria-hidden="true"><i class="s1"></i><i class="s2"></i><i class="s3"></i></span><span class="tw-stem"></span></div>'
    + '<div class="tw-bubble" aria-live="polite"></div>';

  // 풀밭에 흩어진 빈 자리 여섯 (sid 해시로 골라 겹치지 않게 · 서로 4유닛 이상 떨어짐)
  var SEATS = [[150, 65], [75, 110], [-75, 110], [-150, 65], [-75, 20], [75, 20]];

  var W = {
    active: false, sid: '', myStem: -1, myBranch: -1,
    es: null, me: null, players: {},
    selected: '', autoSel: false, barKey: '',
    chatOpen: false, sitting: false,
    raf: 0, last: 0,
    vw: 0, vh: 0, scale: 1, offX: 0, offY: 0,
    count: 0, touchCool: 0, chatCool: 0, lampCool: 0,
    pendingTouch: null, noteTimer: 0, selCheckAt: 0
  };

  /* ---------- 자리 · 좌표 ---------- */
  function hashStr(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function grassTop(px) { return 968 - 38 * Math.exp(-Math.pow((px - 505) / 105, 2)); }   // 풀밭이 시작되는 원화 y
  function clampWalk(px, py) {
    var x = Math.max(WALK_MIN_X, Math.min(WALK_MAX_X, px));
    var top = grassTop(x) + 6;
    var y = Math.max(top, Math.min(WALK_MAX_Y, py));
    return [x, y];
  }
  function seatFor(sid, taken) {
    // sid 해시로 고른 자리부터 살펴, 이미 누가 서 있는 자리(56px 안)는 건너뛰고 빈 자리를 잡는다
    var n = SEATS.length, h = hashStr(String(sid)) % n, k, i;
    for (k = 0; k < n; k++) {
      var s = SEATS[(h + k) % n];
      var c = clampWalk(CX + s[0], CY + s[1]);
      var free = true;
      if (taken) for (i = 0; i < taken.length; i++) { if (Math.sqrt(Math.pow(taken[i].x - c[0], 2) + Math.pow(taken[i].y - c[1], 2)) < 56) { free = false; break; } }
      if (free) return c;
    }
    var s0 = SEATS[h]; return clampWalk(CX + s0[0], CY + s0[1]);
  }
  function takenSpots() {
    var out = [];
    if (W.me) out.push({ x: W.me.x, y: W.me.y });
    for (var id in W.players) out.push({ x: W.players[id].x, y: W.players[id].y });
    return out;
  }
  function imgX(wx) { return CX + wx * U; }
  function imgY(wz) { return CY + wz * U; }
  function wxOf(px) { return (px - CX) / U; }
  function wzOf(py) { return (py - CY) / U; }
  function scrX(px) { return W.offX + px * W.scale; }
  function scrY(py) { return W.offY + py * W.scale; }
  function distU(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy) / U; }

  function layout() {
    var dev = $('device'); if (!dev) return;
    W.vw = dev.clientWidth; W.vh = dev.clientHeight;
    if (!W.vw || !W.vh) return;
    var s = Math.max(W.vw / IMG_W, W.vh / IMG_H);
    W.scale = s;
    W.offX = (W.vw - IMG_W * s) * 0.5;
    W.offY = (W.vh - IMG_H * s) * 0.5;
    if (W.me) place(W.me);
    for (var id in W.players) place(W.players[id]);
  }
  function place(p) {
    if (!p.el) return;
    p.el.style.transform = 'translate3d(' + scrX(p.x).toFixed(1) + 'px,' + scrY(p.y).toFixed(1) + 'px,0)';
    p.el.style.zIndex = String(1000 + Math.round(p.y));
  }
  function applyFace(p) { if (p && p.el) p.el.style.setProperty('--face', p.face < 0 ? '-1' : '1'); }

  /* ---------- 여행자 DOM ---------- */
  function newPlayer(sid, ds, db, isMe) {
    var p = { sid: sid, ds: -1, db: -1, pose: '', isMe: !!isMe, x: 0, y: 0, tx: 0, ty: 0, face: 1,
      walk: null, walking: false, ringAt: 0, bubbleTimer: 0, lampTimer: 0, bowTimer: 0, el: null, stemEl: null, bubbleEl: null, hitEl: null };
    var el = document.createElement('div');
    el.className = 'tw-traveler' + (isMe ? ' me' : '');
    el.setAttribute('data-sid', sid);
    el.innerHTML = FIG + HEAD + (isMe ? '' : '<button class="tw-hit" type="button" aria-label="여행자"></button>');
    $('wTravelers').appendChild(el);
    p.el = el;
    p.stemEl = el.querySelector('.tw-stem');
    p.bubbleEl = el.querySelector('.tw-bubble');
    p.hitEl = el.querySelector('.tw-hit');
    setDay(p, ds, db);
    return p;
  }
  function setDay(p, ds, db) {
    ds = (typeof ds === 'number' && ds >= 0 && ds <= 9) ? ds : -1;
    db = (typeof db === 'number' && db >= 0 && db <= 11) ? db : -1;
    if (p.ds === ds && p.db === db) return;
    p.ds = ds; p.db = db;
    updateHead(p);
  }
  function relWith(stem) {
    var rel = (stem === W.myStem) ? 'same' : S.ilganRelation(W.myStem, stem);
    return { rel: rel, score: S.ILGAN_SCORE[rel] + (stem % 3), basis: REL_BASIS[rel] || '' };
  }
  function isMatch(rel) { return rel === 'hap' || rel === 'gensMe' || rel === 'meGens'; }
  function updateHead(p) {
    var el = p.el; if (!el) return;
    if (p.ds < 0) {
      p.stemEl.textContent = '';
      el.classList.remove('match'); el.classList.remove('match-top');
      el.removeAttribute('data-stem'); el.setAttribute('data-rel', ''); el.setAttribute('data-tier', '');
      if (!p.isMe && p.hitEl) p.hitEl.setAttribute('aria-label', '여행자');
      return;
    }
    var ko = S.STEM_KO[p.ds];
    p.stemEl.textContent = ko;
    el.setAttribute('data-stem', ko);
    el.style.setProperty('--el', ELEM_C[S.STEM_ELEM[p.ds]] || '#a9c3e0');
    if (p.isMe) { el.classList.remove('match'); el.classList.remove('match-top'); el.setAttribute('data-rel', 'me'); el.setAttribute('data-tier', ''); return; }
    var r = relWith(p.ds);
    var m = isMatch(r.rel);
    var top = r.rel === 'hap';
    el.classList.toggle('match', m);            // 잘 맞는 일간(상생 둘 · 천간합) → 머리 위 전구빛
    el.classList.toggle('match-top', top);      // 천간합이면 가장 선명한 골드 전구빛 + 강한 할로우
    el.setAttribute('data-rel', r.rel);
    el.setAttribute('data-tier', top ? 'top' : (m ? 'good' : ''));
    if (p.hitEl) p.hitEl.setAttribute('aria-label', '일간 ' + ko + ' 여행자' + (top ? ' · 천간합' : (m ? ' · ' + r.basis : '')));
  }
  function applyPose(p, pose) {
    if (!p || !p.el) return;
    pose = pose || '';
    p.pose = pose;
    p.el.classList.toggle('sitting', pose === 'sit');
  }
  function removePlayer(id) {
    var p = W.players[id]; if (!p) return;
    clearTimeout(p.bubbleTimer); clearTimeout(p.lampTimer); clearTimeout(p.bowTimer);
    if (p.el && p.el.parentNode) p.el.parentNode.removeChild(p.el);
    delete W.players[id];
    if (W.selected === id) deselect();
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
  function getSid() {
    var k = 'nook9.wsid', v = '';
    try { v = sessionStorage.getItem(k) || ''; } catch (e) {}
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(v)) {
      v = 'nw' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
      try { sessionStorage.setItem(k, v); } catch (e) {}
    }
    return v;
  }
  function openStream() {
    closeStream();
    var es = new EventSource('/api/room/' + ROOM + '/events?sid=' + encodeURIComponent(W.sid));
    W.es = es;
    es.addEventListener('state', function (e) { try { onState(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('move', function (e) { try { onMoveEv(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('chat', function (e) { try { onChatEv(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('lantern_touch', function (e) { try { onTouchEv(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('lantern', function (e) { try { onLanternEv(JSON.parse(e.data)); } catch (err) {} });
  }
  function closeStream() { if (W.es) { try { W.es.close(); } catch (e) {} W.es = null; } }

  function sendProfile() {
    if (!W.active || !W.me) return;
    post('/api/room/' + ROOM + '/profile', { sid: W.sid, ds: W.myStem, db: W.myBranch, g: '' });
  }
  function sendMoveTo(px, py, dir) {
    if (!W.active || !W.me) return;
    post('/api/room/' + ROOM + '/move', {
      sid: W.sid,
      x: Math.round(wxOf(px) * 100) / 100,
      z: Math.round(wzOf(py) * 100) / 100,
      dir: dir === undefined ? W.me.face : dir
    });
  }

  function onState(snap) {
    if (!W.active || !snap) return;
    var occ = snap.occupants || [], seen = {}, i;
    // 다른 사람들이 앉은 자리(서버에 올라와 있는 자리) · 내가 난 뒤 들어온 사람이 내 자리와 겹치면 내가 비켜 선다
    var otherPos = [];
    for (i = 0; i < occ.length; i++) { var oo = occ[i]; if (oo.id !== W.sid && !(oo.x === 0 && oo.z === 0)) otherPos.push([imgX(oo.x), imgY(oo.z)]); }
    for (i = 0; i < occ.length; i++) {
      var o = occ[i]; seen[o.id] = 1;
      if (o.id === W.sid) {
        if (o.ds !== W.myStem || o.db !== W.myBranch) sendProfile();          // 처음 접속 · 다시 이어질 때 내 공개 표식 올리기
        if (o.x === 0 && o.z === 0) {
          // 내 자리가 아직 서버에 없을 때 · 이미 누가 앉은 자리와 56px 안으로 겹치면 빈 자리로 비켜서서 알린다
          if (W.me && !W.seatAdjusted) {
            var clash = false;
            for (var q = 0; q < otherPos.length; q++) if (Math.sqrt(Math.pow(otherPos[q][0] - W.me.x, 2) + Math.pow(otherPos[q][1] - W.me.y, 2)) < 56) { clash = true; break; }
            if (clash) {
              W.seatAdjusted = true;
              var st2 = seatFor(W.sid, otherPos.map(function (xy) { return { x: xy[0], y: xy[1] }; }));
              W.me.x = st2[0]; W.me.y = st2[1]; W.me.tx = st2[0]; W.me.ty = st2[1]; W.me.walk = null; W.me.walking = false;
              place(W.me);
            }
          }
          sendMoveTo(W.me.x, W.me.y);
        }
        applyPose(W.me, o.pose || '');
        W.sitting = (o.pose === 'sit');
        var sb = $('wSit');
        sb.classList.toggle('on', W.sitting);
        sb.setAttribute('aria-pressed', W.sitting ? 'true' : 'false');
        sb.setAttribute('aria-label', W.sitting ? '일어나기' : '앉기');
        sb.setAttribute('title', W.sitting ? '일어나기' : '앉기');
        continue;
      }
      var p = W.players[o.id];
      if (!p) {
        p = newPlayer(o.id, o.ds, o.db, false);
        var st = (o.x === 0 && o.z === 0) ? seatFor(o.id, takenSpots()) : [imgX(o.x), imgY(o.z)];
        p.x = st[0]; p.y = st[1]; p.tx = st[0]; p.ty = st[1];
        if (o.dir < -0.3) p.face = -1; else if (o.dir > 0.3) p.face = 1;
        applyFace(p);
        W.players[o.id] = p;
        place(p);
        p.el.classList.add('ready');
      } else {
        setDay(p, o.ds, o.db);
        if (!(o.x === 0 && o.z === 0)) { p.tx = imgX(o.x); p.ty = imgY(o.z); }
      }
      applyPose(p, o.pose || '');
    }
    for (var id in W.players) if (!seen[id]) removePlayer(id);
    updateCount(typeof snap.count === 'number' ? snap.count : occ.length);
    if (W.selected) renderBar();
  }
  function onMoveEv(d) {
    if (!W.active || d.id === W.sid) return;
    var p = W.players[d.id]; if (!p) return;
    p.tx = imgX(d.x); p.ty = imgY(d.z);
    if (d.dir < -0.3) { p.face = -1; applyFace(p); } else if (d.dir > 0.3) { p.face = 1; applyFace(p); }
  }
  function onChatEv(d) {
    if (!W.active) return;
    var p = playerOf(d.from); if (!p) return;
    showBubble(p, d.text);
  }
  function onLanternEv(d) {
    if (!W.active || d.from === W.sid) return;   // 내 등불은 누른 순간 바로 재생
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
      if (bar && !bar.classList.contains('hidden')) bar.classList.add('mini');   // 설명줄은 접고 점수 줄만 · 두 사람의 모션이 가려지지 않게
    }
  }
  function playerOf(sid) { return sid === W.sid ? W.me : W.players[sid]; }

  /* ---------- 말풍선 · 효과 ---------- */
  function showBubble(p, text) {
    if (!p || !p.bubbleEl) return;
    var b = p.bubbleEl;
    b.textContent = text;
    b.style.setProperty('--bx', '0px');
    var r = b.getBoundingClientRect(), dx = 0;          // 화면 밖으로 넘치면 안쪽으로 당겨 온다 (숨은 상태에서 미리 재고 나서 띄운다)
    if (r.left < 8) dx = 8 - r.left; else if (r.right > W.vw - 8) dx = (W.vw - 8) - r.right;
    if (dx) b.style.setProperty('--bx', dx.toFixed(1) + 'px');
    b.classList.add('show');
    clearTimeout(p.bubbleTimer);
    p.bubbleTimer = setTimeout(function () { b.classList.remove('show'); }, 6000);
  }
  function bow(p) {
    if (!p || !p.el) return;
    p.el.classList.remove('touchfx');
    void p.el.offsetWidth;
    p.el.classList.add('touchfx');
    clearTimeout(p.bowTimer);
    p.bowTimer = setTimeout(function () { if (p.el) p.el.classList.remove('touchfx'); }, 1300);
  }
  function lanternFx(p) {
    if (!p || !p.el) return;
    p.el.classList.remove('lamp');
    void p.el.offsetWidth;
    p.el.classList.add('lamp');
    clearTimeout(p.lampTimer);
    p.lampTimer = setTimeout(function () { if (p.el) p.el.classList.remove('lamp'); }, 2500);
    pulseAt(p, 140);
  }
  function spawnRing(p, kind) {
    var host = $('wRings'); if (!host || !p) return;
    var el = document.createElement('div');
    el.className = 'w-ring' + (kind ? ' ' + kind : '');
    el.style.left = scrX(p.x).toFixed(1) + 'px';
    el.style.top = (scrY(p.y) + 1).toFixed(1) + 'px';
    host.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 860);
  }
  function pulseAt(p, delay) {
    var host = $('wRings'); if (!host || !p) return;
    var el = document.createElement('div');
    el.className = 'w-pulse';
    el.style.left = (scrX(p.x) + 8).toFixed(1) + 'px';
    el.style.top = (scrY(p.y) - 32).toFixed(1) + 'px';
    if (delay) el.style.animationDelay = delay + 'ms';
    host.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1250 + (delay || 0));
  }
  function spawnBeam(a, b) {
    var svg = $('wFx'), host = $('wRings');
    if (!svg || !host) return;
    var ax = scrX(a.x) + 8, ay = scrY(a.y) - 32;
    var bx = scrX(b.x) + 8, by = scrY(b.y) - 32;
    var mx = (ax + bx) / 2, my = Math.min(ay, by) - 26;
    var dfl = 'M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
    var NS = 'http://www.w3.org/2000/svg';
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'w-beam-g');
    var p1 = document.createElementNS(NS, 'path');
    p1.setAttribute('class', 'w-beam-glow'); p1.setAttribute('d', dfl); p1.setAttribute('pathLength', '1');
    var p2 = document.createElementNS(NS, 'path');
    p2.setAttribute('class', 'w-beam'); p2.setAttribute('d', dfl); p2.setAttribute('pathLength', '1');
    g.appendChild(p1); g.appendChild(p2); svg.appendChild(g);
    setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 2100);
    // 반짝 파티클 · 두 사람 사이 가운데에서 둥글게 퍼진다
    var cx = mx, cy = (ay + by) / 2 - 6;
    for (var i = 0; i < 12; i++) {
      var s = document.createElement('div');
      s.className = 'w-spark';
      var ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.5;
      var rad = 20 + Math.random() * 34;
      s.style.left = cx.toFixed(1) + 'px'; s.style.top = cy.toFixed(1) + 'px';
      s.style.setProperty('--dx', (Math.cos(ang) * rad).toFixed(1) + 'px');
      s.style.setProperty('--dy', (Math.sin(ang) * rad - 8).toFixed(1) + 'px');
      s.style.animationDelay = Math.round(Math.random() * 140) + 'ms';
      host.appendChild(s);
      (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1650); })(s);
    }
  }

  /* ---------- 걷기 ---------- */
  function startWalk(px, py) {
    if (!W.active || !W.me) return;
    var c = clampWalk(px, py);
    var m = W.me;
    if (m.pose === 'sit') setSit(false);
    if (m.walk) { m.x = m.walk.x1; m.y = m.walk.y1; }
    var dx = c[0] - m.x, dy = c[1] - m.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 2) return;
    m.face = dx < 0 ? -1 : 1;
    applyFace(m);
    m.walk = { x0: m.x, y0: m.y, x1: c[0], y1: c[1], t0: performance.now(), dur: Math.max(340, Math.min(3600, dist / 0.16)) };
    m.ringAt = 0;
    m.el.classList.add('walking');
    sendMoveTo(c[0], c[1], m.face);
  }
  function updateMe(now) {
    var m = W.me; if (!m || !m.walk) return;
    var w = m.walk, t = (now - w.t0) / w.dur;
    if (t >= 1) {
      m.x = w.x1; m.y = w.y1; m.walk = null; m.tx = m.x; m.ty = m.y;
      m.el.classList.remove('walking');
      place(m); spawnRing(m, '');
      sendMoveTo(m.x, m.y, m.face);
      return;
    }
    var k = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    m.x = w.x0 + (w.x1 - w.x0) * k;
    m.y = w.y0 + (w.y1 - w.y0) * k;
    m.tx = m.x; m.ty = m.y;
    place(m);
    if (now - m.ringAt > 240) { m.ringAt = now; spawnRing(m, ''); }
  }
  function updateRemote(p, dt, now) {
    var dx = p.tx - p.x, dy = p.ty - p.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0.6) {
      var step = Math.min(d, Math.max(SPEED * dt, 0.35));
      p.x += dx / d * step; p.y += dy / d * step;
      if (Math.abs(dx) > 0.4) { var f = dx < 0 ? -1 : 1; if (f !== p.face) { p.face = f; applyFace(p); } }
      if (!p.walking) { p.walking = true; p.el.classList.add('walking'); }
      if (now - p.ringAt > 280) { p.ringAt = now; spawnRing(p, ''); }
      place(p);
      if (d - step <= 0.6) {
        p.x = p.tx; p.y = p.ty; p.walking = false; p.el.classList.remove('walking');
        place(p); spawnRing(p, '');
      }
    } else if (p.walking) {
      p.x = p.tx; p.y = p.ty; p.walking = false; p.el.classList.remove('walking'); place(p);
    }
  }

  /* ---------- 고르기 · 궁합 바 · 등불 맞대기 ---------- */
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
    var r = relWith(p.ds);
    var key = p.sid + ':' + p.ds + ':' + W.myStem;
    if (key === W.barKey && !bar.classList.contains('hidden')) return;
    W.barKey = key;
    var m = isMatch(r.rel);
    bar.innerHTML = '<div class="w-bar-head"><span class="w-bar-who">일간 <b>' + S.STEM_KO[p.ds] + '</b></span>'
      + '<span class="w-bar-type' + (m ? ' match' : '') + '" id="wBarType">' + REL_TYPE[r.rel] + ' · ' + r.score + '</span></div>'
      + '<p class="w-bar-line" id="wBarLine"><em class="w-basis">' + r.basis + '</em>' + REL_LINE[r.rel] + '</p>'
      + '<div class="w-bar-act"><button id="wTouch" class="w-chip" type="button">등불 맞대기</button></div>';
    bar.classList.remove('mini');
    bar.classList.remove('hidden');
    $('wTouch').addEventListener('click', function (e) { e.stopPropagation(); doTouch(); });
  }
  function doTouch() {
    var p = W.players[W.selected]; if (!p || p.ds < 0) return;
    var now = performance.now();
    if (now < W.touchCool) return;
    var r = relWith(p.ds);
    if (distU(W.me, p) > TOUCH_RANGE) {
      W.pendingTouch = { to: p.sid, until: now + 5200 };
      var ang = Math.atan2(W.me.y - p.y, W.me.x - p.x);
      startWalk(p.x + Math.cos(ang) * 70, p.y + Math.sin(ang) * 70);
      note('조금 더 가까이 다가갈게요', 1700);
      return;
    }
    sendTouch(p, r);
  }
  function sendTouch(p, r) {
    W.touchCool = performance.now() + 2600;
    post('/api/room/' + ROOM + '/touch', { sid: W.sid, to: p.sid, score: r.score, tag: REL_TYPE[r.rel], line: REL_LINE[r.rel] }).then(function (d) {
      if (d && d.ok) return;
      if (d && d._status === 409) note('조금 더 가까이 다가가야 해요', 1700);
      else if (d && d._status === 429) note('잠깐 숨을 고르고 다시', 1500);
      else if (d && d._status === 404) note('상대가 방금 떠났어요', 1700);
    });
  }
  function checkPending(now) {
    var pt = W.pendingTouch; if (!pt) return;
    var p = W.players[pt.to];
    if (!p) { W.pendingTouch = null; return; }
    if (distU(W.me, p) <= TOUCH_RANGE - 0.6) { W.pendingTouch = null; sendTouch(p, relWith(p.ds)); return; }
    if (now > pt.until) W.pendingTouch = null;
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
    W.sitting = on;
    applyPose(W.me, on ? 'sit' : '');
    var b = $('wSit');
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? '일어나기' : '앉기');
    b.setAttribute('title', on ? '일어나기' : '앉기');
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

  /* ---------- 화면 조작 ---------- */
  function onHit(e) {
    var hit = e.target.closest ? e.target.closest('.tw-hit') : null; if (!hit) return;
    var tw = hit.closest('.tw-traveler'); var sid = tw && tw.getAttribute('data-sid');
    if (!sid || sid === W.sid) return;
    var p = W.players[sid]; if (!p) return;
    if (p.ds < 0) { note('아직 상대의 일간을 읽지 못했어요', 1600); return; }
    select(sid, false);
    if (distU(W.me, p) > 3.2) {
      var ang = Math.atan2(W.me.y - p.y, W.me.x - p.x);
      startWalk(p.x + Math.cos(ang) * 70, p.y + Math.sin(ang) * 70);
    }
  }
  function onWorldClick(e) {
    if (!W.active) return;
    if (e.target.closest && e.target.closest('#wDock,#wBar,#wChat,#wTop,#wNote')) return;
    var hit = e.target.closest ? e.target.closest('.tw-hit') : null;
    if (hit) { onHit(e); return; }
    var dev = $('device').getBoundingClientRect();
    var px = (e.clientX - dev.left - W.offX) / W.scale;
    var py = (e.clientY - dev.top - W.offY) / W.scale;
    if (W.selected) deselect();
    if (W.chatOpen) closeChat();
    startWalk(px, py);
  }

  /* ---------- 프레임 ---------- */
  function loop(now) {
    if (!W.active) { W.raf = 0; return; }
    W.raf = requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - (W.last || now)) / 1000); W.last = now;
    updateMe(now);
    for (var id in W.players) updateRemote(W.players[id], dt, now);
    if (W.pendingTouch) checkPending(now);
    if (W.selected && W.autoSel) {
      var p = W.players[W.selected];
      if (!p || distU(W.me, p) > 4.8) deselect();
    } else if (!W.selected && !W.me.walk && now - W.selCheckAt > 180) {
      W.selCheckAt = now;
      var best = null, bd = 2.2;
      for (var k in W.players) {
        var q = W.players[k]; if (q.ds < 0) continue;
        var d = distU(W.me, q);
        if (d < bd) { bd = d; best = q; }
      }
      if (best) select(best.sid, true);   // 가까이 다가가면 조용히 액션 바
    }
  }

  /* ---------- 드나들기 ---------- */
  function enter() {
    if (W.active) return;
    var app = global.__nook9c;
    if (!app || !app.state || !app.state.res) return;
    var a = app.state.analyze;
    W.myStem = a.dayStem; W.myBranch = a.dayBranch;
    W.sid = getSid();
    W.active = true; W.count = 0; W.selected = ''; W.autoSel = false; W.barKey = '';
    W.seatAdjusted = false;
    W.chatOpen = false; W.sitting = false; W.pendingTouch = null;
    W.touchCool = 0; W.chatCool = 0; W.lampCool = 0; W.selCheckAt = 0; W.last = 0;
    $('wTravelers').innerHTML = ''; $('wRings').innerHTML = ''; $('wFx').innerHTML = '';
    $('wBar').classList.add('hidden'); $('wBar').innerHTML = '';
    $('wChat').classList.add('hidden');
    $('wNote').classList.remove('show'); $('wNote').textContent = '';
    $('wSit').classList.remove('on'); $('wSit').setAttribute('aria-pressed', 'false');
    $('wTalk').classList.remove('on'); $('wTalk').setAttribute('aria-pressed', 'false');
    W.players = {};
    W.me = newPlayer(W.sid, W.myStem, W.myBranch, true);
    var st = seatFor(W.sid, null);
    W.me.x = st[0]; W.me.y = st[1]; W.me.tx = st[0]; W.me.ty = st[1];
    layout();
    place(W.me);
    updateHead(W.me);
    W.me.el.classList.add('ready');
    updateCount(0);
    openStream();
    if (!W.raf) W.raf = requestAnimationFrame(loop);
  }
  function leave() {
    if (!W.active) return;
    W.active = false;
    closeStream();
    post('/api/room/' + ROOM + '/leave', { sid: W.sid, keepalive: true });
    if (W.raf) { cancelAnimationFrame(W.raf); W.raf = 0; }
    $('wTravelers').innerHTML = ''; $('wRings').innerHTML = ''; $('wFx').innerHTML = '';
    $('wBar').classList.add('hidden'); $('wBar').innerHTML = '';
    $('wChat').classList.add('hidden');
    $('wNote').classList.remove('show');
    W.players = {}; W.me = null; W.selected = ''; W.barKey = ''; W.chatOpen = false;
    updateCount(0);
  }

  function bind() {
    $('wBack').addEventListener('click', function () { if (global.__nook9c && global.__nook9c.leaveWorld) global.__nook9c.leaveWorld(); });
    $('screenWorld').addEventListener('click', onWorldClick);
    $('wSit').addEventListener('click', function () { setSit(!W.sitting); });
    $('wLamp').addEventListener('click', doLamp);
    $('wTalk').addEventListener('click', function () { if (W.chatOpen) closeChat(); else openChat(); });
    $('wChat').addEventListener('submit', function (e) { e.preventDefault(); submitChat(); });
    global.addEventListener('resize', function () { if (W.active) layout(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();

  /* ---------- 검증용 API ---------- */
  global.NookWorld = {
    enter: enter, leave: leave,
    walkTo: function (px, py) { startWalk(px, py); },
    select: function (sid) { select(sid, false); },
    say: function (t) { $('wChatIn').value = t; submitChat(); },
    toScreen: function (px, py) { return { x: scrX(px), y: scrY(py) }; },
    debug: function () {
      var me = null;
      if (W.me && W.me.el) {
        var r = W.me.el.getBoundingClientRect();
        me = { x: W.me.x, y: W.me.y, sx: scrX(W.me.x), sy: scrY(W.me.y), stem: W.me.stemEl.textContent, pose: W.me.pose,
          walking: !!W.me.walk, cls: W.me.el.className, rect: [r.x, r.y, r.width, r.height], wx: wxOf(W.me.x), wz: wzOf(W.me.y) };
      }
      var ps = [];
      for (var id in W.players) {
        var p = W.players[id], br = p.el.getBoundingClientRect(), bb = p.bubbleEl.getBoundingClientRect();
        ps.push({ id: id, ds: p.ds, db: p.db, stem: p.stemEl.textContent, match: p.el.classList.contains('match'), matchTop: p.el.classList.contains('match-top'), rel: p.el.getAttribute('data-rel'), tier: p.el.getAttribute('data-tier'),
          pose: p.pose, sx: scrX(p.x), sy: scrY(p.y), x: p.x, y: p.y, walking: p.walking, d: W.me ? distU(W.me, p) : -1,
          bubble: p.bubbleEl.textContent, bubbleShown: p.bubbleEl.classList.contains('show'), bubbleRect: [bb.x, bb.y, bb.width, bb.height], rect: [br.x, br.y, br.width, br.height] });
      }
      var bar = $('wBar');
      return {
        active: W.active, sid: W.sid, myStem: W.myStem, myBranch: W.myBranch, count: W.count, countText: $('wCount').textContent,
        selected: W.selected, autoSel: W.autoSel, sse: W.es ? W.es.readyState : -1, me: me, players: ps,
        bar: { hidden: bar.classList.contains('hidden'), text: bar.innerText },
        chat: { hidden: $('wChat').classList.contains('hidden') },
        note: $('wNote').textContent, noteShown: $('wNote').classList.contains('show'),
        fx: { beams: document.querySelectorAll('#wFx .w-beam-g').length, sparks: document.querySelectorAll('#wRings .w-spark').length,
          pulses: document.querySelectorAll('#wRings .w-pulse').length, rings: document.querySelectorAll('#wRings .w-ring').length },
        view: { vw: W.vw, vh: W.vh, scale: W.scale, offX: W.offX, offY: W.offY }
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
