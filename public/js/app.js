/* Nook v9c · option SKY6 · 첫 화면 + 오늘의 운세 4장(전체운 → 재물운 → 직장운 → 연애·대인관계) → 월드 입장
   + 우상단 ≡ 「운세 보기」 드로어(상세 운세 6종 · 10년 인생 그래프 · 신살·스탯·기둥·궁합)
   · transform: translate3d 로만 트랙을 움직인다(스크롤·스냅 없음) · GPU 합성 전용
   · 드래그/트랜지션 중에는 캔버스·쉬머 애니메이션을 멈춘다 */
(function () {
  'use strict';
  var S = window.Nook9Saju, V = window.Nook9Vfx;
  var $ = function (id) { return document.getElementById(id); };
  var LS = { profile: 'nook9.profile', gender: 'nook6.gender' };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function clampNum(v, a, b) { return v < a ? a : (v > b ? b : v); }

  var state = {
    screen: 'cover', page: 0, profile: null,
    res: null, analyze: null, fortune: null, stats: null, ilgan: null, tendency: null, deep: null, now: null,
    shActive: null, pages: [],
    topics: null, gender: 'female', detail: null, menuOpen: false, daeun: null, daeunSel: 0, compat: null,
    yearR: null, wealthR: null, loveR: null, careerR: null,
    hubOpen: false, hubFrom: null, monthSel: null, monthR: null,
    menuFrom: null, detailFrom: null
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
    state.topics = S.computeTodayTopics(state.res, state.analyze, state.fortune, state.now);
    state.shActive = null;
    state.daeun = null; state.daeunSel = 0;
    state.yearR = null; state.wealthR = null; state.loveR = null; state.careerR = null;
    state.monthSel = null; state.monthR = null;
    state.compat = null;
    state.pages = [];
    if (state.detail) closeDetail();
    if ($('deck')) $('deck').innerHTML = '';
  }

  /* ---------- 첫 화면 · 언제나 생년월일 입력 폼 + 작은 → 버튼 ---------- */
  function weekdayKo(y, m, d) { return ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; }
  function fmtDateLong(n) { return n.y + '년 ' + n.m + '월 ' + n.d + '일 ' + weekdayKo(n.y, n.m, n.d) + '요일'; }
  // 지금 보고 있는 사주가 누구 것인지 그래프 상단에 작게 보여 준다: 봄 · 1995.07.22 · 14시
  function profileLabel(prof) {
    if (!prof || !prof.date) return '';
    var parts = String(prof.date).split('-');
    var h = (prof.hour === null || prof.hour === undefined || prof.hour === '') ? '시간 모름' : ((+prof.hour < 10 ? '0' : '') + (+prof.hour) + '시');
    var s = parts[0] + '.' + parts[1] + '.' + parts[2] + ' · ' + h + ' · ' + (state.gender === 'male' ? '남' : '여');
    return prof.nick ? (prof.nick + ' · ' + s) : s;
  }
  function syncGenderUI() {
    var box = $('inGender'); if (!box) return;
    var bs = box.querySelectorAll('.fg-btn');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', bs[i].getAttribute('data-g') === state.gender ? 'true' : 'false');
  }
  function renderCover() {
    var now = S.seoulNow();
    $('covDate').textContent = fmtDateLong(now);
    if (state.profile) setForm(state.profile);   // 다시 돌아왔을 때는 적어 둔 생년월일이 그대로 채워져 있다
    syncGenderUI();
    if (state.analyze) document.body.setAttribute('data-water', state.analyze.primary);
  }

  /* =========================================================
     덱 페이지 · 0 오늘의 운세 → 1 성향 → (2 신살) → 3 스탯 → 4 기둥 → 5 궁합·오늘
     ========================================================= */
  function owned() { return state.analyze ? state.analyze.shinsal : []; }

  /* 0 오늘의 운세 · 생년월일을 넣고 → 를 누르면 바로 나오는 첫 장 (Nook · 오늘 날짜 · 작은 점수 · 운세 · 강약·용신 칩 · 보완 오행) */
  function pageFortune() {
    var now = state.now || S.seoulNow();
    var weak = state.analyze.primary, st = state.analyze.strength, ys = state.analyze.ys;
    var chips = [['강약', st.label + ' ' + st.score + '점'], ['용신', ys.yong], ['희신', ys.hui]];
    return '<p class="p0-wm">Nook</p>'
      + '<p class="p0-date">' + fmtDateLong(now) + '<span class="p0-score">· ' + state.fortune.score + '점</span></p>'
      + '<div class="d-chips p0-chips">' + chips.map(function (c) {
        return '<span class="d-chip"><em>' + c[0] + '</em><b>' + c[1] + '</b></span>';
      }).join('') + '</div>'
      + '<p class="p0-text">' + state.fortune.text + '</p>'
      + '<p class="p0-weak"><span>보완이 필요한 오행</span><b>' + weak + '</b></p>';
  }

  /* 오늘의 재물운 · 직장운 · 연애·대인관계 (SKY6 덱 2~4장) */
  function pageTodayWealth() {
    var t = state.topics.wealth;
    return '<p class="kicker sheen">오늘의 재물운</p>'
      + '<h2 class="pg-title sheen">' + t.title + '</h2>'
      + '<p class="tk-line"><b>' + t.score + '</b>점<span>·</span>' + t.tg + ' 일진</p>'
      + t.paras.map(function (x) { return '<p class="pg-line tk-p">' + x + '</p>'; }).join('')
      + '<div class="hr-sheen"></div>'
      + '<div class="sec"><h3 class="sec-head">오늘의 재물 한 수</h3>'
      + '<p class="td-row"><em>할 일</em>' + t.doIt + '</p>'
      + '<p class="td-row"><em>피할 일</em>' + t.avoid + '</p></div>'
      + '<p class="pg-fine">' + t.meta + '</p>';
  }
  function pageTodayWork() {
    var t = state.topics.work;
    return '<p class="kicker sheen">오늘의 직장운</p>'
      + '<h2 class="pg-title sheen">' + t.title + '</h2>'
      + '<p class="tk-line"><b>' + t.score + '</b>점<span>·</span>' + t.tg + ' 일진</p>'
      + t.paras.map(function (x) { return '<p class="pg-line tk-p">' + x + '</p>'; }).join('')
      + '<div class="hr-sheen"></div>'
      + '<div class="sec"><h3 class="sec-head">오늘의 일처리</h3>'
      + '<p class="td-row"><em>할 일</em>' + t.doIt + '</p>'
      + '<p class="td-row"><em>피할 일</em>' + t.avoid + '</p></div>'
      + '<p class="pg-fine">' + t.meta + '</p>';
  }
  function pageTodayLove() {
    var lv = state.topics.love, sc = state.topics.social;
    return '<p class="kicker sheen">오늘의 연애 · 대인관계</p>'
      + '<h2 class="pg-title sheen">' + lv.title + '</h2>'
      + '<div class="sec tk-sec"><h3 class="sec-head">오늘의 연애운 <em class="tk-sc">' + lv.score + '점</em></h3>'
      + lv.paras.map(function (x) { return '<p class="pg-line tk-p">' + x + '</p>'; }).join('') + '</div>'
      + '<div class="hr-sheen"></div>'
      + '<div class="sec tk-sec"><h3 class="sec-head">오늘의 대인관계 <em class="tk-sc">' + sc.score + '점</em></h3>'
      + sc.paras.map(function (x) { return '<p class="pg-line tk-p">' + x + '</p>'; }).join('') + '</div>';
  }

  /* ① 성향 · 제목·태그 3개·4단락 */
  function pageChar() {
    var p = state.deep.persona;
    var h = '<p class="kicker sheen">' + p.kicker + '</p>'
      + '<h2 class="pg-title sheen">' + p.title + '</h2>'
      + '<p class="tags">' + p.tags.map(function (t) { return '<span>' + t + '</span>'; }).join('<i>·</i>') + '</p>'
      + (p.chips ? chipsHtml(p.chips) : '')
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
      + '<p class="tips-head">부족한 <b>' + st.elem + '</b>, 일상에서 채우는 두 가지</p>'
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

  /* ⑤ 일간 궁합 · 천간 열 글자와 지지 열두 글자를 모두 보는 일주 종합 궁합 */
  function compatMe() { var p = state.res.pillars[2].p; return { stem: p.stem, branch: p.branch }; }
  function compatEnsure() {
    if (!state.compat) {
      var me = compatMe();
      var rk = S.iljuCompatRank(me.stem, me.branch);
      state.compat = { stem: rk.best.stem, branch: rk.best.branch };
    }
    return state.compat;
  }
  function setCompat(stem, branch) {
    if (!state.res) return false;
    stem = +stem; branch = +branch;
    if (!(stem >= 0 && stem <= 9 && branch >= 0 && branch <= 11)) return false;
    if ((stem % 2) !== (branch % 2)) branch = (branch + ((stem % 2) ? 1 : 11)) % 12;
    state.compat = { stem: stem, branch: branch };
    return true;
  }
  function compatRerender(toResult) {
    if (state.detail !== 'compat' || !state.res) return;
    var body = $('detailBody'), sc = $('detailScroll');
    body.innerHTML = pageIlgan();
    drawDynamic();
    if (toResult && sc) {
      var el = $('cpResult');
      if (el) sc.scrollTop = Math.max(0, sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12);
    }
  }
  function cpRankItem(x, good) {
    return '<li class="cp-ritem"><button type="button" class="cp-rbtn' + (good && (x.tier === 'top' || x.tier === 'good') ? ' top' : '') + '" data-i="' + x.idx + '" aria-label="' + x.ko + ' ' + x.score + '점 ' + x.tierLabel + '"><b>' + x.ko + '(' + x.hanja + ')</b><em>' + x.basis + '</em><i>' + x.score + '</i></button></li>';
  }
  function pageIlgan() {
    var me = compatMe(), cur = compatEnsure();
    var r = S.iljuCompatFull(me.stem, me.branch, cur.stem, cur.branch);
    var rank = S.iljuCompatRank(me.stem, me.branch);
    var h = '<p class="kicker sheen">일간 궁합</p>'
      + '<h2 class="pg-title sm sheen">내 일주 ' + r.meKo + '(' + r.meHanja + ')</h2>'
      + '<p class="g-who">일간 ' + S.STEM_FULL[me.stem] + ' · 일지 ' + S.BRANCH_FULL[me.branch] + '</p>';
    var sc = '', bc = '';
    for (var i = 0; i < 10; i++) sc += '<button type="button" class="cp-chip cp-stem' + (i === cur.stem ? ' on' : '') + '" data-cs="' + i + '" aria-pressed="' + (i === cur.stem ? 'true' : 'false') + '" aria-label="상대 천간 ' + S.STEM_KO[i] + '">' + S.STEM_KO[i] + '</button>';
    for (var j = 0; j < 12; j++) {
      var okb = (j % 2) === (cur.stem % 2);
      bc += '<button type="button" class="cp-chip cp-branch' + (j === cur.branch ? ' on' : '') + '" data-cb="' + j + '" aria-pressed="' + (j === cur.branch ? 'true' : 'false') + '"' + (okb ? '' : ' disabled') + ' aria-label="상대 지지 ' + S.BRANCH_KO[j] + '">' + S.BRANCH_KO[j] + '</button>';
    }
    h += '<div class="cp-pick">'
      + '<p class="cp-lab">상대 일주 고르기</p>'
      + '<div class="cp-chips cp-stems" role="group" aria-label="상대 천간 열 글자">' + sc + '</div>'
      + '<div class="cp-chips cp-branches" role="group" aria-label="상대 지지 열두 글자">' + bc + '</div>'
      + '<div class="cp-birth"><label class="cp-birth-lab" for="cpBirth">상대 생년월일</label>'
      + '<input id="cpBirth" class="cp-date" type="date" min="1930-01-01" max="2027-12-31" aria-label="상대 생년월일">'
      + '<button type="button" id="cpBirthBtn" class="cp-go">일주 보기</button></div>'
      + '</div>';
    h += '<div id="cpResult" class="cp-result">'
      + '<div class="cp-head">'
      + '<p class="cp-pair">' + r.meKo + '(' + r.meHanja + ') <i>×</i> ' + r.thKo + '(' + r.thHanja + ')</p>'
      + '<p class="cp-score"><b>' + r.total + '</b>점<span>·</span>' + r.tierLabel + '</p>'
      + '<div class="d-chips">'
      + '<span class="d-chip"><em>천간</em><b>' + r.stem.short + '</b></span>'
      + '<span class="d-chip"><em>지지</em><b>' + r.branch.chip + '</b></span>'
      + '<span class="d-chip"><em>십성</em><b>' + r.stem.tgMe + ' · ' + r.stem.tgYou + '</b></span>'
      + '</div></div>'
      + '<div class="sec"><h3 class="sec-head">' + r.stem.headline + '</h3><p class="prose">' + r.stem.text + '</p></div>'
      + '<div class="sec"><h3 class="sec-head">' + r.branch.headline + '</h3>' + r.branch.texts.map(function (t) { return '<p class="prose">' + t + '</p>'; }).join('') + '</div>'
      + '<div class="sec"><h3 class="sec-head">둘 사이 흐름</h3>' + r.summary.map(function (t) { return '<p class="prose">' + t + '</p>'; }).join('') + '</div>'
      + '<div class="sec"><h3 class="sec-head">대화와 갈등</h3>' + r.talk.map(function (x) { return '<p class="td-row"><em>' + x.k + '</em>' + x.v + '</p>'; }).join('') + '</div>'
      + '<div class="sec"><h3 class="sec-head">현실 팁</h3>' + r.tips.map(function (x) { return '<p class="td-row"><em>' + x.k + '</em>' + x.v + '</p>'; }).join('') + '</div>'
      + '</div>';
    h += '<div class="hr-sheen"></div>'
      + '<div class="sec cp-rank-sec">'
      + '<h3 class="sec-head">나와 잘 맞는 일주</h3>'
      + '<ul class="ig-list cp-rank" aria-label="잘 맞는 일주">' + rank.top.map(function (x) { return cpRankItem(x, true); }).join('') + '</ul>'
      + '<h3 class="sec-head cp-low-head">주의할 일주</h3>'
      + '<ul class="ig-list cp-rank cp-rank-low" aria-label="주의할 일주">' + rank.bottom.map(function (x) { return cpRankItem(x, false); }).join('') + '</ul>'
      + '</div>';
    h += '<p class="pg-fine">점수는 내 일주 ' + r.meKo + '와 상대 일주의 천간 관계와 지지 관계를 전통 명리의 합·충·형·파·해·원진으로 헤아린 상대 지표입니다. 상대 생년월일은 그날의 일주로 풀이합니다. 잘 맞는 일주나 주의할 일주를 누르면 그 조합의 풀이가 위에 열립니다.</p>';
    return h;
  }
  function selectCompatChip(cs, cb) {
    if (!state.res) return;
    var cur = compatEnsure();
    var st = cs !== null ? +cs : cur.stem;
    var br = cb !== null ? +cb : cur.branch;
    if (cs !== null && (st % 2) !== (br % 2)) br = (br + ((st % 2) ? 1 : 11)) % 12;
    setCompat(st, br);
    compatRerender(false);
  }
  function applyCompatBirth() {
    var inp = $('cpBirth'); if (!inp || !inp.value) return;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inp.value); if (!m) return;
    var dp = S.dayPillar(+m[1], +m[2], +m[3]);
    setCompat(dp.stem, dp.branch);
    compatRerender(true);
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
    addPage('p1', pageTodayWealth());
    addPage('p2', pageTodayWork());
    addPage('p3', pageTodayLove());
    addPage('p4', pageEnter(), 'enter');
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
    if (field && field.on) field.stop();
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
    if (!fxPaused && field && field.on) field.stop();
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
      if (state.menuOpen) { if (e.key === 'Escape') dismissMenu(); return; }
      if (state.detail) { if (e.key === 'Escape') closeDetail(); return; }
      if (state.hubOpen) { if (e.key === 'Escape') closeHub(); return; }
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
    var items = document.querySelectorAll('#detailBody .sh-item');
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

  /* =========================================================
     SKY6 · 우상단 ≡ 「운세 보기」 드로어 + 상세 운세 6종 + 기존 기능(신살·스탯·기둥·궁합)
     ========================================================= */
  var CUR_YEAR = 2027;
  var PREMIUM_IDS = ['guin', 'mograph', 'money', 'move', 'couple', 'health', 'luck'];
  var DETAIL_IDS = ['persona', 'year', 'wealth', 'love', 'career', 'graph', 'shinstats', 'pillars', 'compat', 'supplement'].concat(PREMIUM_IDS);
  var HUB_MAIN = [
    ['persona', '내 성향', '타고난 성격과 강점'],
    ['year', '2027 신년운세', '정미년 한 해의 흐름'],
    ['wealth', '재물운', '타고난 재물 구조와 2027 재물'],
    ['love', '애정운', '배우자궁과 잘 맞는 인연'],
    ['career', '직장/사업운', '일·돈 버는 방식과 2027 일'],
    ['graph', '10년 인생 그래프', '대운 8개 곡선과 1년 흐름']
  ];
  var HUB_SUB = [
    ['shinstats', '신살 · 스탯', '실제로 가진 신살과 6대 스탯'],
    ['pillars', '사주 기둥', '사주 네 기둥 깊이 읽기'],
    ['compat', '일간 궁합', '천간과 지지로 보는 일주 궁합 · 내 일주 기준'],
    ['supplement', '보완할 점', '마음가짐과 주의할 행동']
  ];
  var PREMIUM_ITEMS = [
    ['guin', '27년 귀인운', '천을·태극·천덕·월덕으로 보는 귀인 달'],
    ['mograph', '27년 월별 그래프', '입춘부터 열두 달 월건별 점수 곡선'],
    ['money', '27년 돈·투자 타이밍', '들어오는 달, 새는 달, 큰돈 쓸 때'],
    ['move', '27년 이사·이동·문서운', '이직·계약·이사·시험에 유리한 달'],
    ['couple', '27년 인연·부부 흐름', '새 인연과 갈등, 말 조심할 달'],
    ['health', '타고난 건강·컨디션 리듬', '오행 과다·부족과 계절 관리법'],
    ['luck', '나만의 개운법', '용신·희신으로 고른 색·방위·숫자·습관']
  ];
  function buildMenuLists() {
    var main = $('hubMain'), sub = $('hubSub'), hpl = $('hubPremList'), mpl = $('menuPremList');
    if (!main || !sub) return;
    main.innerHTML = HUB_MAIN.map(function (it) {
      return '<button class="hub-card" type="button" data-detail="' + it[0] + '"><b>' + it[1] + '</b><em>' + it[2] + '</em></button>';
    }).join('');
    sub.innerHTML = HUB_SUB.map(function (it) {
      return '<button class="hub-card" type="button" data-detail="' + it[0] + '"><b>' + it[1] + '</b><em>' + it[2] + '</em></button>';
    }).join('');
    if (hpl) hpl.innerHTML = '<div class="prem-inner">' + PREMIUM_ITEMS.map(function (it) {
      return '<button class="hub-card" type="button" data-detail="' + it[0] + '"><b>' + it[1] + '</b><em>' + it[2] + '</em></button>';
    }).join('') + '</div>';
    if (mpl) mpl.innerHTML = '<div class="prem-inner">' + PREMIUM_ITEMS.map(function (it) {
      return '<button class="prem-item" type="button" data-detail="' + it[0] + '"><span class="mi-txt"><b>' + it[1] + '</b><em>' + it[2] + '</em></span><i aria-hidden="true">›</i></button>';
    }).join('') + '</div>';
  }
  function bindPremToggle(btnId) {
    var b = $(btnId); if (!b) return;
    b.addEventListener('click', function () {
      var host = b.parentNode;
      var open = !host.classList.contains('open');
      host.classList.toggle('open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  function chipsHtml(chips) {
    return '<div class="d-chips">' + chips.map(function (c) {
      return '<span class="d-chip"><em>' + c[0] + '</em><b>' + c[1] + '</b></span>';
    }).join('') + '</div>';
  }
  function detailReadingHtml(r, kind) {
    var h = '<p class="kicker sheen">' + r.kicker + '</p>'
      + '<h2 class="pg-title sm sheen">' + r.title + '</h2>';
    if (r.score !== null && r.score !== undefined) {
      h += '<p class="tk-line"><b>' + r.score + '</b>점' + (r.scoreLabel ? '<span>·</span>' + r.scoreLabel : '') + '</p>';
    }
    if (r.chips) h += chipsHtml(r.chips);
    h += r.paras.map(function (s) { return '<p class="pg-line tk-p">' + s + '</p>'; }).join('');
    if (r.lukLine) h += '<p class="pg-fine">' + r.lukLine + '</p>';
    if (r.doIt) {
      h += '<div class="hr-sheen"></div><div class="sec"><h3 class="sec-head">' + (kind === 'year' ? '2027년 이렇게 써라' : '한 해 이렇게 써라') + '</h3>'
        + '<p class="td-row"><em>할 일</em>' + r.doIt + '</p>'
        + '<p class="td-row"><em>피할 일</em>' + r.avoid + '</p></div>';
    }
    return h;
  }

  function ensureDaeun(force) {
    if (force || !state.daeun) state.daeun = window.Nook9Saju.daeunReading(state.res, state.analyze, state.profile, state.gender, CUR_YEAR);
    return state.daeun;
  }
  function graphSvgHtml(d) {
    var W = 320, H = 152, L = 16, R = 16, T = 18, B = 36;
    var list = d.list, n = list.length;
    var plotW = W - L - R, plotH = H - T - B, minS = 30, maxS = 95;
    function px(i) { return n > 1 ? L + plotW * i / (n - 1) : W / 2; }
    function py(s) { return T + plotH * (1 - (s - minS) / (maxS - minS)); }
    var pts = list.map(function (it, i) { return [px(i), py(it.score)]; });
    var line = '';
    if (n > 1) {
      line = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
      for (var i = 0; i < n - 1; i++) {
        var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        line += ' C' + c1x.toFixed(1) + ',' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ',' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
      }
    }
    var baseY = T + plotH;
    var area = line + ' L' + pts[n - 1][0].toFixed(1) + ',' + baseY + ' L' + pts[0][0].toFixed(1) + ',' + baseY + ' Z';
    var svg = '<svg class="g-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="10년 대운 곡선">'
      + '<defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(230,198,144,.34)"/><stop offset="1" stop-color="rgba(230,198,144,0)"/></linearGradient></defs>'
      + '<line class="g-base" x1="' + L + '" y1="' + baseY + '" x2="' + (W - R) + '" y2="' + baseY + '"/>'
      + '<path class="g-area" d="' + area + '"/>'
      + '<path class="g-line" d="' + line + '"/>';
    list.forEach(function (it, i) {
      var sel = i === state.daeunSel, cur = i === d.curIdx;
      svg += '<circle class="g-dot' + (sel ? ' sel' : '') + (cur ? ' cur' : '') + '" cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="' + (sel ? 4.4 : 2.9) + '"/>';
      svg += '<text class="g-lab' + (sel ? ' sel' : '') + '" x="' + pts[i][0].toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle">' + it.startAge + '세</text>';
      svg += '<text class="g-val' + (sel ? ' sel' : '') + '" x="' + pts[i][0].toFixed(1) + '" y="' + Math.max(11, pts[i][1] - 8).toFixed(1) + '" text-anchor="middle">' + it.score + '</text>';
    });
    for (var k = 0; k < n; k++) {
      var x0 = k === 0 ? L - 4 : (pts[k - 1][0] + pts[k][0]) / 2;
      var x1 = k === n - 1 ? W - R + 4 : (pts[k][0] + pts[k + 1][0]) / 2;
      svg += '<rect class="dc-hit" data-i="' + k + '" x="' + x0.toFixed(1) + '" y="4" width="' + (x1 - x0).toFixed(1) + '" height="' + (H - 6) + '" fill="rgba(0,0,0,0)" pointer-events="all" role="button" tabindex="0" aria-label="제' + (k + 1) + '대운 ' + list[k].ko + ' ' + list[k].startAge + '세부터 ' + list[k].score + '점" aria-pressed="' + (k === state.daeunSel ? 'true' : 'false') + '"></rect>';
    }
    svg += '</svg>';
    return svg;
  }
  function graphPanelHtml(d) {
    var dec = d.list[state.daeunSel] || d.list[0];
    var years = window.Nook9Saju.yearFlow(state.res, state.analyze, dec, CUR_YEAR);
    var h = '<div class="dp-head"><span class="dp-idx">제' + dec.n + '대운</span><span class="dp-name">' + dec.ko + '(' + dec.hanja + ')</span><span class="dp-age">' + dec.startAge + '~' + dec.endAge + '세</span><span class="dp-years">' + dec.startYear + '~' + dec.endYear + '</span></div>'
      + '<p class="dp-score"><b>' + dec.score + '점</b><span>' + dec.headline + '</span></p>'
      + '<p class="dp-ym">' + dec.startYM + '에 바뀌어 ' + dec.endYM + '까지 이어진다</p>'
      + '<p class="pg-line tk-p">' + dec.text + '</p>'
      + '<h3 class="sec-head yf-head">1년 흐름</h3><div class="year-flow">';
    years.forEach(function (y) {
      h += '<div class="yf-row' + (y.cur ? ' cur' : '') + '" data-year="' + y.year + '">'
        + '<div class="yf-l1"><span class="yf-year">' + y.year + (y.cur ? ' · 올해' : '') + '</span><span class="yf-pillar">' + y.ko + '(' + y.hanja + ')</span><span class="yf-tg">' + y.tg + '</span><span class="yf-score">' + y.score + '점</span></div>'
        + '<div class="yf-bar"><i style="width:' + y.score + '%"></i></div>'
        + '<p class="yf-line">' + y.line + '</p>'
        + '</div>';
    });
    h += '</div>';
    return h;
  }
  function graphHtml() {
    ensureDaeun();
    var d = state.daeun;
    var h = '<p class="kicker sheen">10년 인생 그래프</p>'
      + '<h2 class="pg-title sm sheen">인생의 큰 곡선</h2>'
      + '<p class="g-who">' + profileLabel(state.profile) + '</p>'
      + '<div class="d-chips g-chips">' + state.deep.persona.chips.map(function (c) {
        return '<span class="d-chip"><em>' + c[0] + '</em><b>' + c[1] + '</b></span>';
      }).join('') + '</div>'
      + '<div class="g-top"><p class="g-sub">첫 대운 ' + d.startYears + '세' + (d.startMonths ? ' ' + d.startMonths + '개월' : '') + ' 무렵 시작<span>·</span>' + d.dirKo + '</p>'
      + '<div class="g-gender" role="group" aria-label="성별">'
      + '<button type="button" data-g="male" aria-pressed="' + (d.gender === 'male' ? 'true' : 'false') + '">남</button>'
      + '<button type="button" data-g="female" aria-pressed="' + (d.gender === 'female' ? 'true' : 'false') + '">여</button>'
      + '</div></div>'
      + '<div class="g-wrap">' + graphSvgHtml(d) + '</div>'
      + '<div id="daeunPanel" class="daeun-panel">' + graphPanelHtml(d) + '</div>'
      + '<p class="pg-fine">' + (d.hourKnown ? '태어난 시각까지 반영했습니다. ' : '태어난 시각을 모르는 사주라 정오 기준으로 셈했습니다. ') + '대운은 태어난 때부터 다음 절입이나 지난 절입까지의 날짜를 3일=1년으로 세어 시작 나이와 바뀌는 달을 정하고, 월주를 기준으로 간지를 열 칸씩 옮겨 나눴습니다. 곡선 점수는 대운 간지가 내 용신·희신·기신 가운데 어디에 드는지, 지지의 합·충·형·파·해와 공망, 조후를 함께 넣어 계산했습니다.</p>';
    return h;
  }
  function monthSvgHtml(mf) {
    var W = 320, H = 152, L = 16, R = 16, T = 18, B = 36;
    var list = mf.list, n = list.length;
    var plotW = W - L - R, plotH = H - T - B, minS = 30, maxS = 95;
    function px(i) { return n > 1 ? L + plotW * i / (n - 1) : W / 2; }
    function py(s) { return T + plotH * (1 - (s - minS) / (maxS - minS)); }
    var pts = list.map(function (it, i) { return [px(i), py(it.score)]; });
    var line = '';
    if (n > 1) {
      line = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
      for (var i = 0; i < n - 1; i++) {
        var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        line += ' C' + c1x.toFixed(1) + ',' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ',' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
      }
    }
    var baseY = T + plotH;
    var area = line + ' L' + pts[n - 1][0].toFixed(1) + ',' + baseY + ' L' + pts[0][0].toFixed(1) + ',' + baseY + ' Z';
    var svg = '<svg class="g-svg m-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="2027년 월별 곡선">'
      + '<defs><linearGradient id="gAreaM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(230,198,144,.34)"/><stop offset="1" stop-color="rgba(230,198,144,0)"/></linearGradient></defs>'
      + '<line class="g-base" x1="' + L + '" y1="' + baseY + '" x2="' + (W - R) + '" y2="' + baseY + '"/>'
      + '<path class="g-area" d="' + area + '" fill="url(#gAreaM)"/>'
      + '<path class="g-line" d="' + line + '"/>';
    list.forEach(function (it, i) {
      var sel = i === state.monthSel;
      svg += '<circle class="g-dot' + (sel ? ' sel' : '') + (it.cur ? ' cur' : '') + '" cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="' + (sel ? 4.4 : 2.9) + '"/>';
      svg += '<text class="g-lab' + (sel ? ' sel' : '') + '" x="' + pts[i][0].toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle">' + it.hanja.charAt(1) + '</text>';
      svg += '<text class="g-val' + (sel ? ' sel' : '') + '" x="' + pts[i][0].toFixed(1) + '" y="' + Math.max(11, pts[i][1] - 8).toFixed(1) + '" text-anchor="middle">' + it.score + '</text>';
    });
    for (var k = 0; k < n; k++) {
      var x0 = k === 0 ? L - 4 : (pts[k - 1][0] + pts[k][0]) / 2;
      var x1 = k === n - 1 ? W - R + 4 : (pts[k][0] + pts[k + 1][0]) / 2;
      svg += '<rect class="dc-hit m-hit" data-i="' + k + '" x="' + x0.toFixed(1) + '" y="4" width="' + (x1 - x0).toFixed(1) + '" height="' + (H - 6) + '" fill="rgba(0,0,0,0)" pointer-events="all" role="button" tabindex="0" aria-label="' + list[k].label + ' ' + list[k].ko + ' ' + list[k].score + '점" aria-pressed="' + (k === state.monthSel ? 'true' : 'false') + '"></rect>';
    }
    svg += '</svg>';
    return svg;
  }
  function monthPanelHtml(mf) {
    var it = mf.list[state.monthSel] || mf.list[0];
    return '<div class="dp-head"><span class="dp-idx">' + mf.year + '년</span><span class="dp-name">' + it.label + ' ' + it.ko + '(' + it.hanja + ')</span><span class="dp-age">' + it.from + '~' + it.to + '</span></div>'
      + '<p class="dp-score"><b>' + it.score + '점</b><span>' + it.tg + ' · ' + it.grp + '</span></p>'
      + '<p class="pg-line tk-p">' + it.line + '</p>'
      + '<div class="sec"><h3 class="sec-head">이 달 이렇게 써라</h3>'
      + '<p class="td-row"><em>할 일</em>' + it.doIt + '</p>'
      + '<p class="td-row"><em>피할 일</em>' + it.avoid + '</p></div>';
  }
  function selectMonth(i) {
    if (state.detail !== 'mograph' || !state.monthR) return;
    var mf = state.monthR.flow;
    i = clampNum(i, 0, mf.list.length - 1);
    if (i === state.monthSel) return;
    state.monthSel = i;
    var wrap = document.querySelector('#detailBody .m-wrap');
    var panel = $('monthPanel');
    if (wrap) wrap.innerHTML = monthSvgHtml(mf);
    if (panel) panel.innerHTML = monthPanelHtml(mf);
  }
  function premiumHtml(r) {
    var h = '<p class="kicker sheen">' + r.kicker + '</p>'
      + '<h2 class="pg-title sm sheen">' + r.title + '</h2>';
    if (r.chips) h += chipsHtml(r.chips);
    h += r.paras.map(function (s) { return '<p class="pg-line tk-p">' + s + '</p>'; }).join('');
    if (r.cards) {
      h += '<div class="luck-cards">' + r.cards.map(function (c) {
        return '<div class="luck-card"><span class="lk">' + c.k + '</span><span class="lv">' + c.v + '</span><span class="ln">' + c.note + '</span></div>';
      }).join('') + '</div>';
    }
    if (r.doIt) {
      h += '<div class="hr-sheen"></div><div class="sec"><h3 class="sec-head">이렇게 써라</h3>'
        + '<p class="td-row"><em>할 일</em>' + r.doIt + '</p>'
        + '<p class="td-row"><em>피할 일</em>' + r.avoid + '</p></div>';
    }
    return h;
  }
  function detailHtml(id) {
    var SA = window.Nook9Saju;
    if (id === 'persona') return { cls: 'd-persona', html: pageChar() };
    if (id === 'year') {
      if (!state.yearR) state.yearR = SA.yearReading(state.res, state.analyze, state.deep, CUR_YEAR);
      return { cls: 'd-year', html: detailReadingHtml(state.yearR, 'year') };
    }
    if (id === 'wealth') {
      if (!state.wealthR) state.wealthR = SA.wealthReading(state.res, state.analyze, state.stats);
      return { cls: 'd-wealth', html: detailReadingHtml(state.wealthR, 'wealth') };
    }
    if (id === 'love') {
      if (!state.loveR) state.loveR = SA.loveReading(state.res, state.analyze, state.stats, SA.ilganCompat(state.res, state.analyze));
      return { cls: 'd-love', html: detailReadingHtml(state.loveR, 'love') };
    }
    if (id === 'career') {
      if (!state.careerR) state.careerR = SA.careerReading(state.res, state.analyze, state.stats);
      return { cls: 'd-career', html: detailReadingHtml(state.careerR, 'career') };
    }
    if (id === 'graph') {
      if (state.daeunSel === null || state.daeunSel === undefined) state.daeunSel = 0;
      return { cls: 'd-graph', html: graphHtml() };
    }
    if (id === 'shinstats') {
      var many = owned().length >= 3 ? ' many' : '';
      return { cls: 'd-shinstats slide-p2 slide-p3' + many, html: '<p class="kicker sheen">신살 · 스탯</p>' + (owned().length ? pageShinsal() : '') + pageStats() };
    }
    if (id === 'pillars') return { cls: 'd-pillars slide-p4', html: pageTendency() };
    if (id === 'compat') return { cls: 'd-compat slide-p5', html: pageIlgan() };
    if (id === 'supplement') {
      var sp = SA.supplementReading(state.res, state.analyze, state.stats, state.ilgan);
      var sh = '<p class="kicker sheen">' + sp.kicker + '</p>'
        + '<h2 class="pg-title sm sheen">' + sp.title + '</h2>'
        + sp.paras.map(function (sx) { return '<p class="pg-line tk-p">' + sx + '</p>'; }).join('')
        + '<div class="hr-sheen"></div>'
        + '<div class="sec"><h3 class="sec-head">챙기면 좋은 마음가짐</h3>'
        + sp.minds.map(function (sx, i) { return '<p class="td-row"><em>마음 ' + (i + 1) + '</em>' + sx + '</p>'; }).join('') + '</div>'
        + '<div class="sec"><h3 class="sec-head">특히 주의할 행동</h3>'
        + sp.cautions.map(function (sx, i) { return '<p class="td-row"><em>주의 ' + (i + 1) + '</em>' + sx + '</p>'; }).join('') + '</div>'
        + '<div class="sec"><h3 class="sec-head">일상에서 쓰는 균형 팁</h3>'
        + sp.tips.map(function (sx, i) { return '<p class="td-row"><em>팁 ' + (i + 1) + '</em>' + sx + '</p>'; }).join('') + '</div>';
      return { cls: 'd-supplement', html: sh };
    }
    if (PREMIUM_IDS.indexOf(id) >= 0) {
      var pr = SA.premiumReading(id, state.res, state.analyze, state.profile, state.gender, CUR_YEAR);
      if (!pr) return { cls: '', html: '' };
      if (id === 'mograph') {
        state.monthR = pr;
        if (state.monthSel === null || state.monthSel === undefined) state.monthSel = pr.flow.curIdx;
        var mh = '<p class="kicker sheen">' + pr.kicker + '</p>'
          + '<h2 class="pg-title sm sheen">' + pr.title + '</h2>'
          + '<p class="g-who">' + profileLabel(state.profile) + '</p>'
          + chipsHtml(pr.chips)
          + pr.paras.map(function (sx) { return '<p class="pg-line tk-p">' + sx + '</p>'; }).join('')
          + '<div class="g-wrap m-wrap">' + monthSvgHtml(pr.flow) + '</div>'
          + '<div id="monthPanel" class="daeun-panel">' + monthPanelHtml(pr.flow) + '</div>'
          + '<p class="pg-fine">점수는 그 달의 월건과 2027 정미년의 기세를 함께 본 값입니다. 점을 누르면 그 달의 풀이가 바뀝니다.</p>';
        return { cls: 'd-mograph', html: mh };
      }
      return { cls: 'd-' + id, html: premiumHtml(pr) };
    }
    return { cls: '', html: '' };
  }
  function markMenuActive(id) {
    var items = document.querySelectorAll('#menuDrawer .menu-item, #menuDrawer .prem-item');
    for (var i = 0; i < items.length; i++) items[i].classList.toggle('on', items[i].getAttribute('data-detail') === id);
  }
  function renderDetailBody(id) {
    var body = $('detailBody');
    if (!state.res) { body.className = 'detail-body'; body.innerHTML = '<p class="pg-line">생년월일을 먼저 넣어 주세요.</p>'; return; }
    var out = detailHtml(id);
    body.className = 'detail-body ' + out.cls;
    body.innerHTML = out.html;
    drawDynamic();
  }
  function openDetail(id) {
    if (DETAIL_IDS.indexOf(id) < 0) return;
    if (state.screen !== 'deck') return;
    if (!state.res) { toast('생년월일을 먼저 넣어 주세요.'); return; }
    if (animTimer) { clearTimeout(animTimer); animTimer = 0; deck.classList.remove('animating'); resumeFx(); }
    dragging = null;
    var fromDrawer = state.menuOpen ? state.menuFrom : null;
    state.detailFrom = (fromDrawer === 'cover') ? 'cover' : 'deck';
    closeMenu();
    if (id === 'graph') { state.daeun = null; ensureDaeun(); state.daeunSel = state.daeun.curIdx; }
    if (id === 'mograph') { state.monthSel = null; state.monthR = null; }
    state.detail = id;
    document.body.setAttribute('data-detail', id);
    if (field && field.on) field.stop();
    var dv = $('detailView'); dv.classList.add('open'); dv.setAttribute('aria-hidden', 'false');
    var sc = $('detailScroll'); if (sc) { sc.scrollTop = 0; sc.classList.remove('can-up'); }
    renderDetailBody(id);
    markMenuActive(id);
  }
  function closeDetail() {
    if (!state.detail) return;
    state.detail = null;
    document.body.removeAttribute('data-detail');
    var dv = $('detailView'); if (dv) { dv.classList.remove('open'); dv.setAttribute('aria-hidden', 'true'); }
    markMenuActive(null);
    var from = state.detailFrom; state.detailFrom = null; state.menuFrom = null;
    if (from === 'cover') { goCover(); return; }
    if (state.screen === 'deck' && deck && !state.hubOpen) goPage(0, true);
  }
  function openHub(from) {
    if (state.screen !== 'deck' || !state.res) return;
    state.hubOpen = true; state.hubFrom = from || 'deck';
    document.body.setAttribute('data-hub', '1');
    var hub = $('totalHub'); if (hub) { hub.classList.add('open'); hub.setAttribute('aria-hidden', 'false'); }
    var sc = $('totalScroll'); if (sc) sc.scrollTop = 0;
  }
  function closeHub() {
    if (!state.hubOpen) return;
    state.hubOpen = false;
    document.body.removeAttribute('data-hub');
    var hub = $('totalHub'); if (hub) { hub.classList.remove('open'); hub.setAttribute('aria-hidden', 'true'); }
    var from = state.hubFrom; state.hubFrom = null;
    if (from === 'cover') { goCover(); return; }
    if (state.screen === 'deck' && deck) goPage(0, true);
  }
  function openMenu(from) {
    if (state.screen !== 'deck' || state.menuOpen) return;
    state.menuOpen = true;
    state.menuFrom = (from === 'cover') ? 'cover' : 'deck';
    $('menuScrim').classList.add('open');
    $('menuDrawer').classList.add('open');
    $('menuDrawer').setAttribute('aria-hidden', 'false');
    $('btnMenu').setAttribute('aria-expanded', 'true');
    markMenuActive(state.detail);
  }
  function closeMenu() {
    if (!state.menuOpen) return;
    state.menuOpen = false;
    $('menuScrim').classList.remove('open');
    $('menuDrawer').classList.remove('open');
    $('menuDrawer').setAttribute('aria-hidden', 'true');
    $('btnMenu').setAttribute('aria-expanded', 'false');
  }
  // 드로어를 닫기만 했을 때: 첫 화면의 운세총운으로 열었다면 첫 화면으로 돌아간다
  function dismissMenu() {
    var from = state.menuFrom;
    closeMenu();
    if (from === 'cover') { state.menuFrom = null; goCover(); }
  }
  function selectDaeun(i) {
    if (state.detail !== 'graph') return;
    var d = ensureDaeun();
    i = clampNum(i, 0, d.list.length - 1);
    if (i === state.daeunSel) return;
    state.daeunSel = i;
    var wrap = document.querySelector('#detailBody .g-wrap');
    var panel = $('daeunPanel');
    if (wrap) wrap.innerHTML = graphSvgHtml(d);
    if (panel) panel.innerHTML = graphPanelHtml(d);
  }
  function setGender(g) {
    g = g === 'male' ? 'male' : 'female';
    state.gender = g; lsSet(LS.gender, g);
    syncGenderUI();
    state.daeun = null;   // 성별을 쓰는 모든 풀이 캐시(대운·1년 흐름)를 비운다
    if (state.detail === 'graph') {
      ensureDaeun();
      state.daeunSel = state.daeun.curIdx;
      var body = $('detailBody');
      var sc = $('detailScroll');
      if (sc) sc.classList.remove('can-up');
      body.className = 'detail-body d-graph';
      body.innerHTML = graphHtml();
      if (sc) sc.scrollTop = 0;
      drawDynamic();
    } else if (state.detail === 'mograph') {
      var who = document.querySelector('#detailBody .g-who');
      if (who) who.textContent = profileLabel(state.profile);
    }
  }
  function bindMenu() {
    $('btnMenu').addEventListener('click', function () { if (state.menuOpen) dismissMenu(); else openMenu('deck'); });
    $('menuScrim').addEventListener('click', function () { dismissMenu(); });
    $('menuClose').addEventListener('click', function () { dismissMenu(); });
    $('menuDrawer').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.menu-item, .prem-item') : null;
      if (b) openDetail(b.getAttribute('data-detail'));
    });
    $('totalHub').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.hub-card') : null;
      if (b) openDetail(b.getAttribute('data-detail'));
    });
    bindPremToggle('hubPremToggle');
    bindPremToggle('menuPremToggle');
    $('menuToday').addEventListener('click', function () {
      closeMenu(); closeDetail();
      state.menuFrom = null; state.detailFrom = null;
      if (state.screen === 'deck' && deck) goPage(0, true);
    });
    $('detailBody').addEventListener('click', function (e) {
      var g = e.target.closest ? e.target.closest('.g-gender button') : null;
      if (g) { setGender(g.getAttribute('data-g')); return; }
      var cs = e.target.closest ? e.target.closest('.cp-chip') : null;
      if (cs) { selectCompatChip(cs.hasAttribute('data-cs') ? cs.getAttribute('data-cs') : null, cs.hasAttribute('data-cb') ? cs.getAttribute('data-cb') : null); return; }
      var rb = e.target.closest ? e.target.closest('.cp-rbtn') : null;
      if (rb) { var ri = +rb.getAttribute('data-i'); setCompat(ri % 10, ri % 12); compatRerender(true); return; }
      var bb = e.target.closest ? e.target.closest('#cpBirthBtn') : null;
      if (bb) { applyCompatBirth(); return; }
      var hit = e.target.closest ? e.target.closest('.dc-hit') : null;
      if (hit) { if (state.detail === 'mograph') selectMonth(+hit.getAttribute('data-i')); else selectDaeun(+hit.getAttribute('data-i')); return; }
    });
    $('detailBody').addEventListener('change', function (e) {
      if (e.target && e.target.id === 'cpBirth') applyCompatBirth();
    });
    $('detailBody').addEventListener('keydown', function (e) {
      var hit = e.target.closest ? e.target.closest('.dc-hit') : null;
      if (hit && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (state.detail === 'mograph') selectMonth(+hit.getAttribute('data-i')); else selectDaeun(+hit.getAttribute('data-i')); }
    });
    var dsc = $('detailScroll');
    if (dsc) dsc.addEventListener('scroll', function () { dsc.classList.toggle('can-up', dsc.scrollTop > 2); }, { passive: true });
  }

  /* ---------- 부트 ---------- */
  function boot() {
    buildDateSelects('in');
    try {
      var p = JSON.parse(lsGet(LS.profile, 'null'));
      if (p && p.date && S.parseDateStr(p.date)) state.profile = { date: p.date, hour: (p.hour === null || p.hour === undefined) ? null : +p.hour, nick: String(p.nick || '').slice(0, 10) };
    } catch (e) {}
    state.gender = lsGet(LS.gender, 'female') === 'male' ? 'male' : 'female';
    if (state.profile) { computeAll(); setForm(state.profile); }
    renderCover();
    buildMenuLists();
    bindDeck();
    bindMenu();

    ambient = new V.Ambient($('ambCanvas'), { hue: 42, sat: 52, light: 84, n: 20, alpha: 0.30 }); ambient.start();
    field = new V.ShinsalField($('shinCanvas'), { intensity: 0.85, glowX: 0.5, glowY: 0.42 });

    heroBind();
    heroStart();   // 첫 진입: 히어로 영상이 맨 먼저 재생 → 끝나면 부드럽게 첫 화면(cover)으로

    $('inGender').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.fg-btn') : null;
      if (b) setGender(b.getAttribute('data-g'));
    });
    function submitProfile() {
      var prof = readProfile();
      if (!S.parseDateStr(prof.date)) { toast('생년월일을 다시 살펴봐 주세요.'); return false; }
      // 첫 화면에서 고른 성별(state.gender)을 그대로 쓴다. 날짜·시각을 바꿔도 성별을 덮어쓰지 않고, 모든 풀이 캐시만 다시 비운다
      state.profile = prof; lsSet(LS.profile, JSON.stringify(prof));
      computeAll(); renderCover();
      return true;
    }
    $('btnMain').addEventListener('click', function () {   // 사주 보기 → 덱 p0 부터
      if (!submitProfile()) return;
      openDeck(0);
    });
    $('btnTotal').addEventListener('click', function () {   // 운세총운 → 우상단 ≡ 「운세 보기」 드로어를 바로 연다
      if (!submitProfile()) return;
      openDeck(0);
      state.menuFrom = 'cover';
      openMenu('cover');
    });
    $('btnWorldDirect').addEventListener('click', function () {   // 월드입장 → 오프닝 트랜지션으로 바로 초원
      if (!submitProfile()) return;
      openWorld();
    });
    $('btnBack').addEventListener('click', function () {
      if (state.screen !== 'deck') return;
      if (state.menuOpen) { dismissMenu(); return; }
      if (state.detail) { closeDetail(); return; }
      if (state.hubOpen) { closeHub(); return; }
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
    openMenu: openMenu, closeMenu: dismissMenu, openDetail: openDetail, closeDetail: closeDetail,
    openHub: openHub, closeHub: closeHub, selectMonth: selectMonth,
    selectDaeun: selectDaeun, setGender: setGender,
    setCompat: function (s, b) { if (!setCompat(s, b)) return false; if (state.detail === 'compat') compatRerender(false); return true; },
    setCompatBirth: function (dateStr) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '')); if (!m) return false; var dp = S.dayPillar(+m[1], +m[2], +m[3]); if (!setCompat(dp.stem, dp.branch)) return false; if (state.detail === 'compat') compatRerender(true); return true; },
    compat: function () {
      if (!state.res) return null;
      var me = compatMe(), th = compatEnsure();
      var r = S.iljuCompatFull(me.stem, me.branch, th.stem, th.branch);
      return { meKo: r.meKo, thKo: r.thKo, thStem: th.stem, thBranch: th.branch, total: r.total, tier: r.tier, tierLabel: r.tierLabel,
        stemKey: r.stem.key, stemShort: r.stem.short, stemHeadline: r.stem.headline, tgMe: r.stem.tgMe, tgYou: r.stem.tgYou,
        branchKeys: r.branch.rels.map(function (x) { return x.key; }), branchChips: r.branch.rels.map(function (x) { return x.chip; }),
        branchHeadline: r.branch.headline, basis: r.basis, summary: r.summary };
    },
    detail: function () { return { id: state.detail, menuOpen: state.menuOpen, gender: state.gender, sel: state.daeunSel, hubOpen: state.hubOpen, monthSel: state.monthSel }; },
    hero: {
      state: function () { return { done: introDone, active: hero.active, played: hero.played, phase: hero.phase, shown: !!(hero.root && hero.root.classList.contains('on')) }; },
      skip: function () { heroFinish(); }
    },
    debug: function () { return { x: x, deckW: deckW, fxPaused: fxPaused, animating: !!animTimer, dragging: !!dragging,
      ambPaused: !!(ambient && ambient._paused), ambOn: !!(ambient && ambient.on), fieldPaused: !!(field && field._paused), fieldOn: !!(field && field.on), lift: liftNow }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
