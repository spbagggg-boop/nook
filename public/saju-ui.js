/* Nook — 사주 · 궁합 바텀시트 UI (2D index.html + 3D world.html 공용)
 * window.NookSaju (saju-data.js) 위에서 동작. window.NookSajuUI 로 공개.
 */
(function (global) {
  'use strict';
  var NS = global.NookSaju;
  if (!NS) return;
  var doc = global.document;

  var ELEM_C = { '목': 'em-mok', '화': 'em-hwa', '토': 'em-to', '금': 'em-geum', '수': 'em-su' };
  var ELEM_T = { '목': 'tx-mok', '화': 'tx-hwa', '토': 'tx-to', '금': 'tx-geum', '수': 'tx-su' };
  var SIJIN_ROWS = [
    [0, '자시 子 · 23:00–01:00'], [2, '축시 丑 · 01:00–03:00'], [4, '인시 寅 · 03:00–05:00'], [6, '묘시 卯 · 05:00–07:00'],
    [8, '진시 辰 · 07:00–09:00'], [10, '사시 巳 · 09:00–11:00'], [12, '오시 午 · 11:00–13:00'], [14, '미시 未 · 13:00–15:00'],
    [16, '신시 申 · 15:00–17:00'], [18, '유시 酉 · 17:00–19:00'], [20, '술시 戌 · 19:00–21:00'], [22, '해시 亥 · 21:00–23:00']
  ];
  var SIJIN_KO = ['자시', '축시', '인시', '묘시', '진시', '사시', '오시', '미시', '신시', '유시', '술시', '해시'];
  var TABS = [
    { key: 'tendency', label: '성향' },
    { key: 'y2027', label: '2027 신년운세', short: '2027 신년운세' },
    { key: 'wealth', label: '재물운' },
    { key: 'love', label: '애정운' },
    { key: 'work', label: '직장운' },
    { key: 'compat', label: '궁합' }
  ];

  var st = {
    open: false, tab: 'tendency', profile: null, editingProfile: false,
    inviteKey: null, compat: null, compatError: '', notice: '', onOhaeng: null
  };
  var cache = { chartKey: '', texts: null, res: null };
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
  function getResAndTexts() {
    var p = st.profile;
    if (!p) return null;
    if (cache.chartKey !== profileKey(p)) {
      var res = NS.sajuFromProfile(p);
      cache.chartKey = profileKey(p);
      cache.res = res;
      cache.texts = res ? NS.allCategoryTexts(res) : null;
    }
    return cache.res ? { res: cache.res, texts: cache.texts } : null;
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
          '<span class="saju-pts" id="sajuPts" aria-label="내 포인트">' + NS.getPoints() + ' P</span>' +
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
    if (act === 'edit-profile') { st.editingProfile = !st.editingProfile; renderProfile(); renderBody(); return; }
    if (act === 'save-profile') { saveProfileForm(); return; }
    if (act === 'unlock-points') { unlockWithPoints(t.getAttribute('data-key')); return; }
    if (act === 'show-invite') { st.inviteKey = t.getAttribute('data-key'); renderBody(); return; }
    if (act === 'invite') { sendInvite(t.getAttribute('data-method'), st.inviteKey); return; }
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
    st.editingProfile = !st.profile;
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
    // 새로 열면 body 맨 위부터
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
    if (el) el.textContent = NS.getPoints() + ' P';
    // 잠금 버튼 라벨도 갱신
    var btns = doc.querySelectorAll('[data-act="unlock-points"]');
    for (var i = 0; i < btns.length; i++) {
      var key = btns[i].getAttribute('data-key');
      var pts = NS.getPoints();
      btns[i].textContent = NS.LOCK_PRICE + 'P로 열기 (보유 ' + pts + 'P)';
      btns[i].disabled = false;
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
      var locked = (t.key !== 'compat') && !NS.isUnlocked(t.key);
      h += '<button class="saju-tab" type="button" role="tab" data-act="tab" data-tab="' + t.key + '" aria-selected="' + (st.tab === t.key ? 'true' : 'false') + '">' +
        esc(t.label) + (locked ? ' <span class="lock" aria-label="잠김"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg></span>' : '') + '</button>';
    });
    el.innerHTML = h;
    var act = el.querySelector('[aria-selected="true"]');
    if (act && act.scrollIntoView) { try { act.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {} }
  }

  function renderProfile() {
    var host = $('sajuProfile'); if (!host) return;
    var p = st.profile;
    var h = '';
    if (p) {
      h += '<div class="saju-profile"><span>내 사주</span> <b>' + esc(p.d) + ' · ' + esc(sijinLabel(p.h)) + '</b>' +
        '<button class="saju-mini-btn" type="button" data-act="edit-profile">' + (st.editingProfile ? '닫기' : '바꾸기') + '</button>' +
        (st.onOhaeng ? '<button class="saju-mini-btn" type="button" data-act="ohaeng">오행 · 쉼터</button>' : '') + '</div>';
    } else {
      h += '<div class="saju-profile"><span>생년월일을 넣으면 사주를 풀어 줄게.</span></div>';
    }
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
    if (!NS.parseDateStr(dv)) { return; }
    var hv = $('sajuProfSijin').value;
    var hour = hv === '' ? null : parseInt(hv, 10);
    NS.setProfile(dv, hour);
    // 2D 입장 폼이 있으면 같이 맞춰 둔다
    var bd = $('bdate'), bs = $('bsijin');
    if (bd) bd.value = dv;
    if (bs) bs.value = hv;
    st.profile = NS.getProfile();
    st.editingProfile = false;
    cache.chartKey = '';
    renderProfile();
    renderBody();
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
    var data = getResAndTexts();
    if (!data) {
      h += '<div class="saju-lock"><h3>생년월일이 필요해</h3><p>위 칸에 생년월일과 태어난 시진을 넣고 <b>적용</b>을 눌러 줘. 넣는 즉시 네 사주로 풀어 줄게.</p></div>';
      el.innerHTML = h;
      return;
    }
    var cat = NS.CATS.filter(function (c) { return c.key === st.tab; })[0];
    if (cat && cat.free) {
      h += summaryHTML(data.res);
      var tx = data.texts[st.tab];
      h += '<h3 class="saju-cat-title">' + esc(tx.label) + ' · 무료 공개</h3>';
      tx.paras.forEach(function (p) { h += '<p class="saju-para">' + esc(p) + '</p>'; });
      h += '<p class="saju-meta">사주 간지는 한국 시계 시각 정시 경계 · 절입일 ±1일 간이 만세력 기준이야.</p>';
    } else if (cat && NS.isUnlocked(st.tab)) {
      var tx2 = data.texts[st.tab];
      h += '<h3 class="saju-cat-title">' + esc(tx2.label) + '</h3>';
      tx2.paras.forEach(function (p) { h += '<p class="saju-para">' + esc(p) + '</p>'; });
      h += '<p class="saju-meta">' + esc(summaryLine(data.res)) + '</p>';
    } else if (cat) {
      h += renderLockHTML(st.tab, cat.label, data.res);
    }
    el.innerHTML = h;
    refreshPoints();
  }

  function summaryLine(res) {
    var line = res.pillars.map(function (pl) { return NS.pillarHan(pl.p) + '(' + NS.pillarLabel(pl.p) + ')'; }).join(' · ');
    return NS.chartLine(res) + ' · ' + line;
  }
  function summaryHTML(res) {
    var a = NS.analyze(res);
    var h = '<div class="saju-summary">';
    h += '<div class="chart"><b>' + esc(NS.chartLine(res)) + '</b><span>' + esc(res.pillars.map(function (pl) { return pl.label; }).join(' · ')) + '</span></div>';
    h += '<div class="pills">' +
      '<span class="saju-pill">일간 ' + NS.STEM_HANJA[a.dayStem] + '(' + NS.STEM_KO[a.dayStem] + ')</span>' +
      '<span class="saju-pill">일주 ' + esc(a.dayKo) + '</span>' +
      '<span class="saju-pill">월지 ' + NS.BRANCH_HANJA[a.monthBranch] + '(' + NS.BRANCH_KO[a.monthBranch] + ')</span>' +
      (a.hasHour ? '<span class="saju-pill">시주 ' + NS.STEM_HANJA[a.hourP.stem] + NS.BRANCH_HANJA[a.hourP.branch] + '</span>' : '<span class="saju-pill">시주 모름</span>') +
      '<span class="saju-pill">강한 십성 ' + esc(a.domGroup) + '</span>' +
      '<span class="saju-pill weak">얇은 오행 ' + esc(a.weak.join('·')) + '</span>' +
      '</div>';
    h += '<div class="e-mini">';
    NS.ELEMS.forEach(function (e) {
      var c = res.counts[e], pct = Math.round(c / res.total * 100);
      h += '<div class="e-mini-item' + (res.weak.indexOf(e) >= 0 ? ' weak' : '') + '"><b>' + NS.ELEM_HAN[e] + '</b>' + c + '개' +
        '<div class="bar"><i class="' + ELEM_C[e] + '" style="width:' + Math.max(pct, 4) + '%"></i></div></div>';
    });
    h += '</div></div>';
    return h;
  }

  function renderLockHTML(key, label, res) {
    var pts = NS.getPoints();
    var h = '<div class="saju-lock">' +
      '<h3>' + esc(label) + '</h3>' +
      '<p>이 운세는 아직 잠겨 있어. 호숫가에서 물고기를 낚아 모은 포인트 <b>' + NS.LOCK_PRICE + 'P</b>로 바로 열거나, 친구에게 사주 링크를 한 번 보내면 열려. 친구가 링크로 들어와 생년월일을 넣으면 친구에게도 <b>+30P</b>가 지급돼.</p>' +
      '<div class="saju-lock-btns">' +
        '<button class="saju-btn gold" type="button" data-act="unlock-points" data-key="' + key + '"' + (pts < NS.LOCK_PRICE ? ' aria-disabled="true" style="opacity:.55"' : '') + '>' + NS.LOCK_PRICE + 'P로 열기 (보유 ' + pts + 'P)</button>' +
        '<button class="saju-btn" type="button" data-act="show-invite" data-key="' + key + '">친구 초대하고 열기</button>' +
      '</div>' +
      '<p class="saju-lock-msg" id="sajuLockMsg" role="status"></p>';
    if (st.inviteKey === key) {
      var inv = NS.makeInviteLink(st.profile);
      var msg = '[Nook] ' + (st.profile.n !== '친구' ? st.profile.n : '나') + '의 사주 링크야. 링크로 들어가서 생년월일 넣으면 우리 궁합 5유형 풀이랑 +30P 보너스가 열려 🎣 ' + inv.url;
      h += '<div class="saju-invite" id="sajuInviteBox">' +
        '<p>내 사주 링크를 보내면 <b>' + esc(label) + '</b>이 바로 열려. 친구가 링크로 들어와 생년월일을 넣으면 친구에게도 <b>+30P</b> 보너스가 지급돼.</p>' +
        '<div class="saju-inv-row">' +
          '<button type="button" data-act="invite" data-method="share" data-key="' + key + '">공유하기</button>' +
          '<button type="button" data-act="invite" data-method="sms" data-key="' + key + '">문자로 초대</button>' +
          '<button type="button" data-act="invite" data-method="copy" data-key="' + key + '">링크 복사</button>' +
        '</div>' +
        '<input class="saju-inv-url" id="sajuInvUrl" type="text" readonly aria-label="초대 링크" value="' + esc(inv.url) + '">' +
      '</div>';
      // 공유 메시지는 함수에서 다시 만든다
      st._invMsg = msg;
    }
    h += '</div>';
    return h;
  }

  function unlockWithPoints(key) {
    var pts = NS.getPoints();
    var msg = $('sajuLockMsg');
    if (pts < NS.LOCK_PRICE) {
      if (msg) msg.textContent = '포인트가 부족해 (보유 ' + pts + 'P / 필요 ' + NS.LOCK_PRICE + 'P). 호숫가에서 물고기를 낚아 모아 봐!';
      return;
    }
    NS.addPoints(-NS.LOCK_PRICE);
    NS.unlock(key);
    st.notice = '포인트 ' + NS.LOCK_PRICE + 'P를 내고 잠금을 열었어.';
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
    st.notice = '초대 링크를 보냈어. ' + (cat ? '[' + cat.label + '] ' : '') + '잠금이 풀렸어. 친구가 링크로 들어와 생년월일을 넣으면 친구에게도 +30P.';
    st.inviteKey = null;
    renderTabs();
    renderBody();
  }

  function sendInvite(method, key) {
    var inv = NS.makeInviteLink(st.profile);
    var msg = st._invMsg || ('[Nook] 내 사주 링크야. 링크로 들어가서 생년월일 넣으면 우리 궁합 5유형 풀이랑 +30P 보너스가 열려 🎣 ' + inv.url);
    var urlInput = $('sajuInvUrl');
    if (method === 'copy') {
      copyText(inv.url, urlInput);
      finishInvite(key);
      return;
    }
    if (method === 'sms') {
      try { global.location.href = 'sms:?&body=' + encodeURIComponent(msg); } catch (e) {}
      finishInvite(key);
      return;
    }
    if (method === 'share') {
      if (global.navigator && typeof navigator.share === 'function') {
        try {
          var p = navigator.share({ title: 'Nook 사주 궁합', text: msg, url: inv.url });
          if (p && typeof p.then === 'function') {
            p.then(function () { finishInvite(key); }).catch(function (err) {
              if (err && err.name === 'AbortError') return;
              copyText(inv.url, urlInput);
              finishInvite(key);
            });
          } else { finishInvite(key); }
        } catch (e) { copyText(inv.url, urlInput); finishInvite(key); }
      } else {
        copyText(inv.url, urlInput);
        finishInvite(key);
      }
    }
  }

  /* ---------- 궁합 ---------- */
  function bindCompatDefaults() {
    var d = $('compatDate');
    if (d && !d.value) { d.max = '2100-12-31'; }
  }
  function renderCompatTab() {
    if (st.compat) return compatHTML(st.compat);
    var h = '<h3 class="saju-cat-title">친구와의 궁합</h3>' +
      '<p class="saju-para" style="font-size:13.5px;line-height:1.7;color:var(--s-ivory-3)">친구의 생년월일과 태어난 시진을 넣으면 두 사람의 사주를 맞춰 봐. 5가지 유형 중 어디에 가까운지, 점수와 자세한 풀이를 보여 줄게.</p>' +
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
    if (!pd) { st.compatError = '친구 생년월일을 먼저 넣어 줘.'; if (err) err.textContent = st.compatError; return; }
    var data = getResAndTexts();
    if (!data) { st.compatError = '내 생년월일을 먼저 넣어 줘.'; if (err) err.textContent = st.compatError; return; }
    var hour = hv === '' ? null : parseInt(hv, 10);
    var resB = NS.calcSaju(pd.y, pd.m, pd.d, hour);
    st.compat = NS.compatibility(data.res, resB, { aName: '나', bName: nick || '친구' });
    st.notice = '';
    renderBody();
    var body = $('sajuBody'); if (body) body.scrollTop = 0;
  }

  function butterflyHTML(c) {
    var mine = c.a.counts, theirs = c.b.counts;
    var maxA = 1, maxB = 1;
    NS.ELEMS.forEach(function (e) { if (mine[e] > maxA) maxA = mine[e]; if (theirs[e] > maxB) maxB = theirs[e]; });
    var h = '<div class="compat-bfly" role="img" aria-label="오행 분포 비교">' +
      '<div class="bfly-head"><span>' + esc(c.a.dayKo) + '</span><span class="bfly-mid">오행</span><span>' + esc(c.bName) + '</span></div>';
    NS.ELEMS.forEach(function (e) {
      var a = mine[e], b = theirs[e];
      var aw = a ? Math.max(Math.round(a / maxA * 100), 8) : 0;
      var bw = b ? Math.max(Math.round(b / maxB * 100), 8) : 0;
      h += '<div class="bfly-row">' +
        '<span class="bfly-n bfly-n-l">' + a + '</span>' +
        '<span class="bfly-bar bfly-bar-l"><i class="bf-' + e + '" style="width:' + aw + '%"></i></span>' +
        '<span class="bfly-el bf-' + e + '">' + NS.ELEM_HAN[e] + '</span>' +
        '<span class="bfly-bar bfly-bar-r"><i class="bf-' + e + '" style="width:' + bw + '%"></i></span>' +
        '<span class="bfly-n bfly-n-r">' + b + '</span>' +
        '</div>';
    });
    h += '</div>';
    return h;
  }
  function compatHTML(c) {
    var h = '';
    var badgeTxt = String(c.badge || '').replace(/^[^\uAC00-\uD7A3A-Za-z0-9]+/, '').trim();
    h += '<div class="compat-hero">' +
      '<div class="compat-score" aria-label="궁합 점수 ' + c.score + '점"><b>' + c.score + '</b><i>/ 100</i></div>' +
      '<div class="compat-type"><span class="compat-badge">' + esc(badgeTxt) + '</span><h3>' + esc(c.label) + '</h3></div>' +
      '</div>';
    h += '<blockquote class="compat-lead">' + esc(c.headline) + '</blockquote>';
    h += '<div class="compat-chart"><span><b>나</b>' + esc(c.a.dayKo) + ' · ' + esc(c.chartA) + '</span><span><b>' + esc(c.bName) + '</b>' + esc(c.b.dayKo) + ' · ' + esc(c.chartB) + '</span></div>';
    h += butterflyHTML(c);
    if (c.facts && c.facts.length) {
      h += '<ul class="compat-facts">';
      c.facts.slice(0, 4).forEach(function (f) { h += '<li>' + esc(f) + '</li>'; });
      h += '</ul>';
    }
    c.sections.forEach(function (s) {
      h += '<section class="compat-sec"><h5>' + esc(s.title) + '</h5><p>' + esc(s.text) + '</p></section>';
    });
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
