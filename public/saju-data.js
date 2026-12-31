/* Nook — shared saju engine (2D index.html + 3D world.html)
 *  · 간지·사주 계산 (한국 시계 정시 경계 05:00~07:00 묘시 · 11:00~13:00 오시, 진태양시 보정 없음)
 *  · 오늘의 운세 · 사주 5개 카테고리 풀이 · 친구 궁합 5유형
 *  · 낚시 포인트/어획 도감/잠금 해제 저장 · 초대 링크 인코딩
 * Classic script → window.NookSaju
 */
(function (global) {
  'use strict';

  /* =========================================================
     기본 상수
     ========================================================= */
  var STEM_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var STEM_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEM_ELEM = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  var BRANCH_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var BRANCH_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCH_ELEM = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var BRANCH_MAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];   // 지지 본기(本氣) 천간 인덱스
  var ELEMS = ['목', '화', '토', '금', '수'];
  var ELEM_HAN = { '목': '木', '화': '火', '토': '土', '금': '金', '수': '水' };
  var ELEM_GEN = { '목': '화', '화': '토', '토': '금', '금': '수', '수': '목' };
  var ELEM_CONQ = { '목': '토', '토': '수', '수': '화', '화': '금', '금': '목' };
  var TG_GROUP = { '비견': '비겁', '겁재': '비겁', '식신': '식상', '상관': '식상', '편재': '재성', '정재': '재성', '편관': '관성', '정관': '관성', '편인': '인성', '정인': '인성' };
  var GROUPS = ['비겁', '식상', '재성', '관성', '인성'];

  function $id(v, list) { for (var i = 0; i < list.length; i++) if (list[i] === v) return i; return -1; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function hashStr(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pickDet(seed, arr) { return arr[hashStr(String(seed)) % arr.length]; }
  function pickN(seed, arr, offset) { return arr[(hashStr(String(seed)) + (offset || 0) * 7) % arr.length]; }
  // 받침 유무에 따른 조사 선택 (한글 마지막 글자 기준, 괄호·한자 등은 앞 글자로 판단)
  function hasBatchim(word) {
    var s = String(word).replace(/[^가-힣]/g, '');
    if (!s) return false;
    var c = s.charCodeAt(s.length - 1) - 0xAC00;
    return (c % 28) !== 0;
  }
  function josa(word, withBat, withoutBat) { return word + (hasBatchim(word) ? withBat : withoutBat); }

  /* =========================================================
     사주 간지 계산 (app.js 기존 로직 그대로)
     ========================================================= */
  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  function dayPillar(y, m, d) {
    var i = ((jdn(y, m, d) + 49) % 60 + 60) % 60;
    return { stem: i % 10, branch: i % 12, idx: i };
  }
  var TERM_DAY = [6, 4, 6, 5, 6, 6, 7, 8, 8, 8, 7, 7];       // 절입일 근사 (월별, ±1일)
  var MONTH_BRANCH = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]; // 1월=축, 2월=인 ... 12월=자
  function yearPillar(y, m, d) {
    var yy = y;
    if (m < 2 || (m === 2 && d < TERM_DAY[1])) yy = y - 1;     // 입춘(2/4 무렵) 전은 전년
    return { year: yy, stem: ((yy - 4) % 10 + 10) % 10, branch: ((yy - 4) % 12 + 12) % 12, idx: ((yy - 4) % 60 + 60) % 60 };
  }
  function monthPillar(m, d, yp) {
    var branch = MONTH_BRANCH[m - 1];
    if (d < TERM_DAY[m - 1]) {
      var pm = m - 1; if (pm === 0) pm = 12;
      branch = MONTH_BRANCH[pm - 1];
    }
    var yinStem = (yp.stem * 2 + 2) % 10;
    var off = (branch - 2 + 12) % 12;
    var stem = (yinStem + off) % 10;
    return { stem: stem, branch: branch, idx: ((6 * stem - 5 * branch) % 60 + 60) % 60 };
  }
  // 시주: 한국 시계 시각 정시 경계 — 23:00~01:00 자시 ... 05:00~07:00 묘시, 11:00~13:00 오시
  function hourPillar(dayStem, hour) {
    var branch = Math.floor(((hour + 1) % 24) / 2);
    var stem = (dayStem * 2 + branch) % 10;
    return { stem: stem, branch: branch, idx: ((6 * stem - 5 * branch) % 60 + 60) % 60 };
  }
  function calcSaju(y, m, d, hour) {
    var py = y, pm = m, pd = d;
    if (hour !== null && hour >= 23) { // 자시(23시~)는 다음 날 일주로
      var nx = new Date(Date.UTC(y, m - 1, d) + 86400000);
      py = nx.getUTCFullYear(); pm = nx.getUTCMonth() + 1; pd = nx.getUTCDate();
    }
    var yp = yearPillar(y, m, d);
    var mp = monthPillar(m, d, yp);
    var dp = dayPillar(py, pm, pd);
    var hp = hour === null ? null : hourPillar(dp.stem, hour);
    var pillars = [{ label: '년주', p: yp }, { label: '월주', p: mp }, { label: '일주', p: dp }];
    if (hp) pillars.push({ label: '시주', p: hp });
    var counts = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    pillars.forEach(function (x) {
      counts[STEM_ELEM[x.p.stem]] += 1;
      counts[BRANCH_ELEM[x.p.branch]] += 1;
    });
    var total = 0; ELEMS.forEach(function (e) { total += counts[e]; });
    var minC = Math.min.apply(null, ELEMS.map(function (e) { return counts[e]; }));
    var maxC = Math.max.apply(null, ELEMS.map(function (e) { return counts[e]; }));
    var weak = ELEMS.filter(function (e) { return counts[e] === minC; });
    var strong = ELEMS.filter(function (e) { return counts[e] === maxC; });
    return { pillars: pillars, counts: counts, total: total, weak: weak, strong: strong, primary: weak[0] };
  }
  function pillarLabel(p) { return STEM_KO[p.stem] + BRANCH_KO[p.branch]; }
  function pillarHan(p) { return STEM_HANJA[p.stem] + BRANCH_HANJA[p.branch]; }

  /* =========================================================
     서울 시간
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
        key: d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) };
    }
  }
  // 초대 링크 payload {d:'YYYY-MM-DD', h:시각(0~22 짝수) | null, n:'닉네임'}
  function parseDateStr(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y: y, m: mo, d: d };
  }
  var ELEM_YEARS = { '목': '목', '화': '화', '토': '토', '금': '금', '수': '수' };

  /* =========================================================
     십성(十星) · 관계 분석
     ========================================================= */
  function tenGod(dayStem, otherStem) {
    var e1 = STEM_ELEM[dayStem], e2 = STEM_ELEM[otherStem];
    var samePol = (dayStem % 2) === (otherStem % 2);
    if (e1 === e2) return samePol ? '비견' : '겁재';
    if (ELEM_GEN[e1] === e2) return samePol ? '식신' : '상관';
    if (ELEM_CONQ[e1] === e2) return samePol ? '편재' : '정재';
    if (ELEM_CONQ[e2] === e1) return samePol ? '편관' : '정관';
    return samePol ? '편인' : '정인';
  }
  // 십성의 5그룹 기준: 오늘 천간이 내 일간에게 무엇인지 (생조회: 내가 생하면 식상, 내가 극하면 재성 …)
  function godOfElem(dayStem, otherStem) { return TG_GROUP[tenGod(dayStem, otherStem)]; }

  var CHUNG = { 0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3, 4: 10, 10: 4, 5: 11, 11: 5 };        // 자오 축미 인신 묘유 진술 사해
  var YUKHAP = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };        // 자축 인해 묘술 진유 사신 오미
  var WONJIN = { 0: 7, 7: 0, 1: 6, 6: 1, 2: 9, 9: 2, 3: 8, 8: 3, 4: 11, 11: 4, 5: 10, 10: 5 };        // 자미 축오 인유 묘신 진해 사술
  var PA = { 0: 9, 9: 0, 3: 6, 6: 3, 1: 4, 4: 1, 7: 10, 10: 7, 5: 8, 8: 5, 2: 11, 11: 2 };             // 자유 묘오 진축 술미 신사 해인
  var SAMHAP = [ { name: '수국', b: [8, 0, 4] }, { name: '목국', b: [11, 3, 7] }, { name: '화국', b: [2, 6, 10] }, { name: '금국', b: [5, 9, 1] } ];
  var HYEONG_SETS = [ [2, 5, 8], [1, 10, 7], [0, 3] ];   // 인사신 · 축술미 · 자묘
  function branchRel(a, b) {
    var out = [];
    if (a === b) return out;
    if (YUKHAP[a] === b) out.push('육합');
    if (CHUNG[a] === b) out.push('충');
    if (WONJIN[a] === b) out.push('원진');
    if (PA[a] === b) out.push('파');
    for (var i = 0; i < HYEONG_SETS.length; i++) if (HYEONG_SETS[i].indexOf(a) >= 0 && HYEONG_SETS[i].indexOf(b) >= 0) { out.push('형'); break; }
    return out;
  }
  function samhapWith(branch, other) {   // 삼합 반합 여부 (other = 기준 지지)
    for (var i = 0; i < SAMHAP.length; i++) { if (SAMHAP[i].b.indexOf(other) >= 0 && SAMHAP[i].b.indexOf(branch) >= 0 && branch !== other) return SAMHAP[i]; }
    return null;
  }
  var CHEONEUL = { 0: [1, 7], 4: [1, 7], 6: [1, 7], 1: [0, 8], 5: [0, 8], 2: [11, 9], 3: [11, 9], 8: [3, 5], 9: [3, 5], 7: [2, 6] }; // 천을귀인: 갑무경→축미, 을기→자신, 병정→해유, 임계→묘사, 신→인오
  var STEM_HAP = { 0: 5, 5: 0, 1: 6, 6: 1, 2: 7, 7: 2, 3: 8, 8: 3, 4: 9, 9: 4 }; // 갑기 을경 병신 정임 무계

  var MONTH_LINE = [
    '한겨울 한복판의 찬 물터', '겨울 끝, 얼음 아래 숨어 있는 흙', '봄이 막 트기 시작하는 이른 숲', '봄 한복판, 싹이 오르는 자리',
    '늦봄의 젖은 흙, 다가올 여름을 품은 자리', '초여름, 열기가 이제 막 올라오는 자리', '한여름 한복판의 뜨거운 불터', '늦여름, 곡식이 여무는 흙',
    '초가을, 서리가 막 내리기 시작하는 자리', '가을 한복판, 맑고 단단한 금의 자리', '늦가을, 불씨를 품은 마른 흙', '초겨울, 큰물이 시작되는 자리'
  ];
  var MONTH_SEASON = ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울'];

  function analyze(res) {
    var pls = res.pillars;
    var dayP = pls[2].p;
    var monthP = pls[1].p;
    var stems = [], branches = [], tgStems = [], tgBranches = [];
    pls.forEach(function (pl) { stems.push(pl.p.stem); branches.push(pl.p.branch); });
    pls.forEach(function (pl, i) {
      tgStems.push(i === 2 ? '일간' : tenGod(dayP.stem, pl.p.stem));
      tgBranches.push(tenGod(dayP.stem, BRANCH_MAIN[pl.p.branch]));
    });
    var tgCounts = { '비견': 0, '겁재': 0, '식신': 0, '상관': 0, '편재': 0, '정재': 0, '편관': 0, '정관': 0, '편인': 0, '정인': 0 };
    // 천간 3(일간 제외) + 지지 본기 4
    for (var i = 0; i < pls.length; i++) {
      if (i !== 2) tgCounts[tenGod(dayP.stem, pls[i].p.stem)] += 1;
      tgCounts[tenGod(dayP.stem, BRANCH_MAIN[pls[i].p.branch])] += 1;
    }
    var groupCounts = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
    Object.keys(tgCounts).forEach(function (k) { groupCounts[TG_GROUP[k]] += tgCounts[k]; });
    var domGroup = GROUPS[0];
    GROUPS.forEach(function (g) { if (groupCounts[g] > groupCounts[domGroup]) domGroup = g; });
    // 동점이면 일간과 가까운 월지·일지 순으로 우선
    var second = null, best2 = -1;
    GROUPS.forEach(function (g) { if (g !== domGroup && groupCounts[g] > best2) { best2 = groupCounts[g]; second = g; } });
    var domTG = [];
    Object.keys(tgCounts).forEach(function (k) { if (TG_GROUP[k] === domGroup && tgCounts[k] > 0) domTG.push(k + ' ' + tgCounts[k]); });
    var dohwa = 0;
    branches.forEach(function (b) { if (b === 0 || b === 3 || b === 6 || b === 9) dohwa += 1; });
    var support = groupCounts.비겁 + groupCounts.인성;
    return {
      res: res, pls: pls, stems: stems, branches: branches,
      tgStems: tgStems, tgBranches: tgBranches, tgCounts: tgCounts,
      groupCounts: groupCounts, domGroup: domGroup, domTG: domTG, second: second, groupTotal: pls.length * 2 - 1,
      dayStem: dayP.stem, dayBranch: dayP.branch, dayIdx: dayP.idx,
      dayElem: STEM_ELEM[dayP.stem], dayBranchElem: BRANCH_ELEM[dayP.branch],
      dayKo: STEM_KO[dayP.stem] + BRANCH_KO[dayP.branch], dayHan: STEM_HANJA[dayP.stem] + BRANCH_HANJA[dayP.branch],
      monthStem: monthP.stem, monthBranch: monthP.branch, monthElem: BRANCH_ELEM[monthP.branch],
      monthHan: STEM_HANJA[monthP.stem] + BRANCH_HANJA[monthP.branch],
      hasHour: pls.length === 4, hourP: pls.length === 4 ? pls[3].p : null,
      counts: res.counts, weak: res.weak, strong: res.strong, primary: res.primary,
      support: support, strongBody: support >= Math.ceil((pls.length * 2) / 2),
      dohwa: dohwa
    };
  }
  function chartLine(res) {
    var s = res.pillars.map(function (pl) { return pillarHan(pl.p); }).join(' · ');
    return s;
  }

  /* =========================================================
     오늘의 운세 (4~6문장 · 약 180~280자)
     ========================================================= */
  var GEN_SCORE = { 'gen-me': 84, 'same': 76, 'me-conq': 74, 'gen-out': 68, 'conq-me': 62 };
  function elemRelation(todayE, myE) {
    if (todayE === myE) return 'same';
    if (ELEM_GEN[todayE] === myE) return 'gen-me';
    if (ELEM_GEN[myE] === todayE) return 'gen-out';
    if (ELEM_CONQ[myE] === todayE) return 'me-conq';
    if (ELEM_CONQ[todayE] === myE) return 'conq-me';
    return 'same';
  }
  var TODAY_1 = {
    '인성': [
      '오늘 일진은 {tk}, 네 일간 {mk}에게 {tgJ} 붙는 날이야. 어지럽던 생각이 갑자기 한 줄로 꿰지고, 누군가의 말 한마디가 오래 남을 수 있어.',
      '오늘은 {tk} 일진, {tgJ} 들어오는 날이야. 새로 벌이기보다 어제 못 다 본 것 하나를 다시 훑으면 숨은 힌트가 손에 잡혀.'
    ],
    '비겁': [
      '오늘 일진은 {tk}, 네 일간 {mk}와 같은 뿌리의 {tgJ} 서는 날이야. 내 주관이 평소보다 또렷해지고, 남이 뭐라 해도 내 방식대로 밀어붙이고 싶어.',
      '오늘은 {tk} 일진, {tgJ} 함께하는 날이야. 같은 편이 생기기 쉬운 대신 사소한 자존심 싸움이 커질 수 있어 말의 온도를 한 단계 낮춰야 해.'
    ],
    '식상': [
      '오늘 일진은 {tk}, 네 일간 {mk}에서 뻗어 나가는 {tg}의 날이야. 말과 손이 먼저 움직이고, 표현하거나 만들어 내는 일에서 실력이 드러나.',
      '{tk} 일진이 오늘 지면을 밝히는 날이야. 머리에 맴돌던 말을 밖으로 꺼내야 정리가 되고, 작은 산출물 하나가 하루의 성적표가 돼.'
    ],
    '재성': [
      '오늘 일진은 {tk}, 네 일간 {mk}가 담아내는 {tg}의 날이야. 눈에 보이는 숫자와 성과에 욕심이 붙고, 실제로 손에 쥐는 게 생기는 흐름이야.',
      '{tk} 일진이 들어오는 날이야. 현실 감각이 또렷해져 돈도 시간도 금방 계산이 되고, 아낄 곳과 쓸 곳이 분명하게 보여.'
    ],
    '관성': [
      '오늘 일진은 {tk}, 네 일간 {mk}를 다듬는 {tg}의 날이야. 해야 할 일과 지켜야 할 선이 분명해지고, 누군가의 요구가 평소보다 무겁게 느껴질 수 있어.',
      '{tk} 일진이 하루의 기준을 세우는 날이야. 맡은 일은 잘 되는데 스스로에게 거는 잣대가 지나치게 날카로워지기 쉬워.'
    ]
  };
  var TODAY_2 = {
    '인성': '일은 문서·정리·공부 쪽에서 속도가 나. 미뤄 둔 서류나 답장 하나를 오전에 처리하면 오후가 가벼워져.',
    '비겁': '일은 혼자 밀어붙이면 빠르지만, 몫을 나눌 때 감정이 상할 수 있으니 업무 경계만 미리 말해 둬.',
    '식상': '일은 기획·글·말·영상처럼 밖으로 꺼내는 쪽이 잘 풀려. 머뭇대기 전에 초안부터 던지면 반응이 따라와.',
    '재성': '돈 쪽은 작은 지출과 자동이체를 훑어보기에 좋은 날이야. 새로 벌이는 것보다 이미 새는 곳을 막는 쪽이 와 닿아.',
    '관성': '일은 위에서 내려오는 일정과 기한을 먼저 정리해야 꼬이지 않아. 책임 범위를 글로 남겨 두면 남의 일까지 떠안지 않아.'
  };
  var TODAY_3 = {
    '인성': '사람 사이에선 말보다 분위기를 읽는 쪽이 맞아. 오래 미뤄 둔 연락 하나가 오늘 안부가 될 수 있어.',
    '비겁': '감정은 겉으로 잘 드러나지 않는데 속은 팽팽해. 친한 사람일수록 한 번 끊고 말하듯 얘기해 봐.',
    '식상': '감정은 말로 꺼내야 가라앉아. 고맙다는 말, 서운하다는 말 모두 한 번에 짧게 전하는 게 좋아.',
    '재성': '일이 먼저 보여서 가까운 사람이 서운할 수 있어. 짧은 전화 한 통으로 온도를 맞춰 둬.',
    '관성': '사람 사이에선 참는 쪽이 되기 쉬워. 오늘 다 맞춰 주면 내일 지치니, 안 되는 건 안 된다고 말하는 편이 좋아.'
  };
  var TODAY_4 = {
    '인성': '오늘 딱 하나: 미뤄 둔 답장 한 통을 오전 안에 보내.',
    '비겁': '오늘 딱 하나: 남에게 부탁하기 전에 내 몫부터 먼저 챙겨.',
    '식상': '오늘 딱 하나: 머릿속 생각을 메모 한 장으로 꺼내.',
    '재성': '오늘 딱 하나: 구독이나 자동 지출 한 곳을 확인해서 정리해.',
    '관성': '오늘 딱 하나: 오늘의 할 일을 딱 세 개로 줄여.'
  };
  var TODAY_MATCH = [
    '부족한 {wkj} 오늘 일진에 붙어, 막혀 있던 쪽이 조금 열려.',
    '오늘은 비어 있던 {wk} 쪽이 받쳐 주니, 그 부분을 한 번 더 밀어 봐도 좋아.',
    '네게 얇은 {wkj} 일진에서 채워지는 날이라, 평소 버거웠던 자리도 숨이 트여.'
  ];
  var TODAY_MISS = [
    '얇은 {wkj2} 오늘 억지로 채우려 하지 말고 내버려 둬.',
    '다만 비어 있는 {wk} 쪽은 오늘 무리해서 메우려 하지 않는 게 낫겠어.',
    '얇은 {wkj2} 오늘 조금 묵혀 둬도 괜찮아.'
  ];
  // 판단론적 점수 (기존 app.js와 같은 뼈대: 오늘 천간/지지 오행 × 내 일간)
  function computeFortune(res) {
    var now = seoulNow();
    var tp = dayPillar(now.y, now.m, now.d);
    var tStemE = STEM_ELEM[tp.stem], tBranchE = BRANCH_ELEM[tp.branch];
    var dayStem = res.pillars[2].p.stem;
    var myStemE = STEM_ELEM[dayStem];
    var rel = elemRelation(tStemE, myStemE);
    var score = GEN_SCORE[rel];
    var weak = res.primary, match = '';
    if (tStemE === weak) { score += 8; match = 'stem'; }
    else if (tBranchE === weak) { score += 5; match = 'branch'; }
    if (ELEM_CONQ[tStemE] === weak) score -= 3;
    score = Math.max(52, Math.min(96, score));
    var tg = tenGod(dayStem, tp.stem), grp = TG_GROUP[tg];
    var seed = [now.key, dayStem, res.pillars[2].p.branch, tp.stem, tp.branch].join('|');
    var tk = STEM_KO[tp.stem] + BRANCH_KO[tp.branch] + '(' + STEM_HANJA[tp.stem] + BRANCH_HANJA[tp.branch] + ')';
    var mk = STEM_HANJA[dayStem] + '(' + STEM_KO[dayStem] + ')';
    function fill(s) {
      var wk = weak + '(' + ELEM_HAN[weak] + ')';
      var wkBat = (weak === '목' || weak === '금');
      return s.replace('{tk}', tk).replace('{mk}', mk).replace('{tg}', tg).replace('{tgJ}', tg + (hasBatchim(tg) ? '이' : '가'))
        .replace('{wkj}', wk + (wkBat ? '이' : '가')).replace('{wkj2}', wk + (wkBat ? '은' : '는')).replace('{wk}', wk);
    }
    var b1 = pickDet(seed + '|1', TODAY_1[grp]);
    var b2 = pickDet(seed + '|2', [TODAY_2[grp]]);
    var b3 = pickDet(seed + '|3', [TODAY_3[grp]]);
    var b4 = pickDet(seed + '|4', [TODAY_4[grp]]);
    var mid = fill(pickDet(seed + '|w', match ? TODAY_MATCH : TODAY_MISS));
    var text = fill(b1) + ' ' + fill(b2) + ' ' + mid + ' ' + fill(b3) + ' ' + fill(b4);
    return { score: score, rel: rel, text: text, todayStem: tStemE, todayBranch: tBranchE, myStem: myStemE, match: match, tenGod: tg, todayKo: STEM_KO[tp.stem] + BRANCH_KO[tp.branch] };
  }

  /* =========================================================
     일간(日干) 성향 뱅크
     ========================================================= */
  var DM = {
    0: { el: '목', image: '하늘로 곧게 뻗는 큰 나무',
      outer: '처음 보면 키가 크고 우직한 인상이라, 말수가 적어도 앞에 서면 사람들이 먼저 눈을 맞춰',
      inner: '속에는 작은 서운함 하나를 오래 접어 두는 편이라, 힘들다는 말 대신 괜찮다는 말부터 나와',
      work: '계획을 세우고 첫 삽을 뜨는 쪽에 강해. 큰 그림을 먼저 그리고 시작하면 사람을 끌고 가는 추진력이 붙어',
      like: '떠먹여 주는 설명보다 직접 부딪혀 알려 주는 사람, 말이 앞뒤가 맞는 사람',
      hate: '자기 자리를 함부로 넘보는 사람, 방향 없이 흔들리는 분위기',
      shadow: '고집이 한번 굳으면 남의 말이 잘 안 들어오고, 혼자 다 짊어지다 몸이 먼저 신호를 보내' },
    1: { el: '목', image: '바위와 담을 타고 오르는 유연한 넝쿨',
      outer: '부드럽고 얌전해 보이지만 눈치가 빠르고, 어디에 어떻게 붙으면 이득인지 본능적으로 알아',
      inner: '속은 생각이 많아서 조용한 시간에 머릿속 회의가 끊이지 않아. 웃는 얼굴 뒤에서 이미 정리를 다 끝낸 사람',
      work: '사람 사이를 잇거나 디테일을 살리는 일, 손끝이 여린 쪽에 재능이 붙어. 어색한 공기를 한마디로 풀어 놓는 데 강해',
      like: '말이 예쁜 사람보다 행동이 변함없는 사람, 내 이야기를 끝까지 들어 주는 사람',
      hate: '목소리만 큰 사람, 분위기를 갑자기 끊는 무뚝뚝한 말',
      shadow: '시작은 잘하는데 마무리에서 힘이 빠지기 쉬워. 거절하지 못하고 떠안다가 속으로 삭이는 일이 많아' },
    2: { el: '화', image: '한낮에 가장 높이 뜬 해',
      outer: '웃음이 크고 표정이 환해서 어디서든 금방 눈에 띄어. 감정이 얼굴에 그대로 쓰이는 사람',
      inner: '속은 의외로 쓸쓸함을 잘 타서, 밝은 모습 뒤에 말 못 한 서운함을 접어 둬',
      work: '무대에 서거나 사람 앞에서 말하는 일, 판을 밝히는 쪽에 강해. 마음을 먹으면 행동이 빠르고 시작하는 순간 공기가 달아올라',
      like: '시원시원하게 터놓는 사람, 함께 있으면 기분이 올라가는 사람',
      hate: '눈치 보고 뒤에서 말하는 사람, 온도가 낮은 분위기',
      shadow: '열이 오르면 참지 못하고 지르고 마는데 뒤끝은 금방 사라져서 오히려 주변을 헷갈리게 해' },
    3: { el: '화', image: '어둠을 뚫는 촛불이자 밤하늘의 별빛',
      outer: '조용하고 차분해 보이는데 눈빛이 또렷하고, 관심 있는 것에는 열이 유난히 높아',
      inner: '속은 감정의 온도가 세밀해서 상대의 말투 하나에 한참 생각하게 돼',
      work: '집중력이 붙으면 한 우물을 깊게 파는 쪽. 섬세함이 필요한 기획·연구·손끝 작업에서 빛이 나',
      like: '조용히 내 곁을 지켜 주는 사람, 디테일을 알아봐 주는 사람',
      hate: '앞에서만 친한 사람, 소란스럽게 다가와 내 영역을 넘는 사람',
      shadow: '혼자 끙끙 앓다가 갑자기 연락을 끊는 패턴이 있어. 상처받은 걸 바로 말하지 않아 오해가 쌓이기 쉬워' },
    4: { el: '토', image: '묵직하게 자리 잡은 큰 산',
      outer: '느긋하고 듬직한 인상이라 사람들이 기대고 싶어 해. 말보다 행동으로 보여 주는 쪽이야',
      inner: '속은 생각보다 섬세하고, 나를 향한 평가에 의외로 예민하게 반응해',
      work: '중간에서 중심을 잡고 버텨 주는 역할이 어울려. 큰일이 터졌을 때 침착하게 수습하는 사람이 바로 이 자리야',
      like: '변덕 없이 꾸준한 사람, 말을 지키는 사람',
      hate: '재촉하고 정신없이 흔드는 사람, 얕은 거짓말',
      shadow: '버티다 버티다 한 번에 지쳐 쓰러지지. 도와달라는 말을 먼저 못해서 밖에서 보면 멀쩡해 보여' },
    5: { el: '토', image: '곡식을 품은 기름진 논밭',
      outer: '다정하고 포근해서 곁에 있으면 편안해. 사람 살리는 데 타고난 재주가 있어',
      inner: '속은 꼼꼼하고 셈이 빨라서, 말은 안 해도 머릿속에 계산이 다 끝나 있어',
      work: '사람을 챙기고 일정과 살림을 정리하는 쪽이 타고났어. 디테일과 현실감각이 있어 굴러가는 일을 오래 유지해',
      like: '나를 소중히 다뤄 주는 사람, 작은 성의를 표현하는 사람',
      hate: '감정을 함부로 대하는 사람, 배려 없는 무관심',
      shadow: '다른 사람 챙기다 정작 내 몫을 맨 뒤로 밀어. 착한 사람 가면을 쓰고 속으로 삭이는 경우가 많아' },
    6: { el: '금', image: '단단하게 벼려진 무쇠',
      outer: '말이 직설적이고 판단이 빨라 시원한 인상이야. 안 맞는 사람에겐 선을 바로 긋는 냉정함이 있어',
      inner: '속은 의외로 정이 많아서 한 번 사람을 내 편으로 두면 오래 챙겨',
      work: '문제의 핵심을 잘라내는 일, 정리하고 판을 새로 짜는 쪽에 강해',
      like: '돌려 말하지 않는 사람, 약속을 칼같이 지키는 사람',
      hate: '우물쭈물 책임을 미루는 사람, 감정으로 일을 흔드는 사람',
      shadow: '화가 나면 독한 말이 먼저 나가서 분위기를 얼려. 뒤에 후회해도 타이밍을 놓치기 쉬워' },
    7: { el: '금', image: '서리처럼 날카롭고 보석처럼 맑은 쇠',
      outer: '깔끔하고 도도한 인상, 미감이 살아 있어 적은 말로도 품격이 드러나',
      inner: '속은 예민하고 자존심이 세서 아무한테나 속마음을 안 보여 줘',
      work: '디자인·편집·분석처럼 정밀함과 미감이 필요한 일에서 실력이 살아. 남들이 못 본 허점을 먼저 잡아',
      like: '센스 있는 사람, 나의 기준을 존중해 주는 사람',
      hate: '촌스럽고 대충대충 하는 사람, 단정하며 나를 후려치는 말',
      shadow: '기준이 높아 스스로에게 칼을 겨누기 쉬워. 완벽하지 않으면 아예 못 하는 식이라 시작을 미루게 돼' },
    8: { el: '수', image: '크게 굽이치는 강과 바다',
      outer: '스케일이 크고 유쾌한 인상이라 어디서든 사람을 끌어 모으고, 흐름을 읽는 눈이 있어',
      inner: '속은 바다처럼 넓고 깊어서 정작 가장 중요한 걱정은 말로 안 꺼내',
      work: '큰 판을 그리고 사람과 자원을 엮는 일에 타고났어. 흐름을 읽고 빈틈을 메우는 순발력이 좋아',
      like: '기개 있는 사람, 생각이 자유로운 사람',
      hate: '옹졸하고 작은 것에 매달리는 사람, 흐름을 끊는 사람',
      shadow: '여기저기 확산하다 마무리를 놓치기 쉬워. 감정이 오르면 한 번에 쏟아 놓고 후에 냉정해지지' },
    9: { el: '수', image: '조용히 내려앉는 이슬과 봄비',
      outer: '잔잔하고 부드러운 인상에 말투가 다정해 처음 만난 사람도 마음을 놓아',
      inner: '속은 생각이 깊고 직관이 예민해서, 말하지 않은 것까지 읽어 버려',
      work: '눈치와 공감으로 상대의 마음을 읽는 쪽, 기획·상담·연구에서 섬세한 힘이 나와',
      like: '다정하고 표현 잘해 주는 사람, 내 감정을 놓치지 않아 주는 사람',
      hate: '무뚝뚝하게 툭툭 던지는 사람, 내 말을 끊고 답만 정해서 말하는 사람',
      shadow: '남의 감정을 다 받아 버려서 지치고, 정작 내 속은 아무도 모르게 쌓여만 가' }
  };

  var GROUP = {
    '비겁': {
      trait: '주관이 뚜렷하고 내 일은 내 손으로 정리해야 직성이 풀려. 함께하는 일도 내 방식이 틀어지면 쉽게 흥이 식어.',
      work: '혼자 치고 나가는 추진력이 좋아. 다만 동료와 역할을 나눌 때 선을 먼저 말해 두지 않으면 감정이 앞서.',
      relation: '친구와 동료 사이에선 의리가 세고 먼저 손을 내밀어 가며, 참았던 말이 한 번에 터지면 세게 나가.',
      shadow: '남과 비교하는 마음이 올라오면 속은 급한데 겉으론 태연한 척해. 돈이 들어오고 나가는 것도 사람에 따라 흔들려.',
      money: '벌면 바로 쓰고 사람과 나누는 자리에 지출이 몰려. 모으는 힘보다 지키는 규칙이 중요해.',
      tip: '혼자 판단하려는 습관을 잠깐 멈추고, 큰 지출은 하루 재워 두고 다시 보는 편이 좋아.'
    },
    '식상': {
      trait: '생각을 밖으로 꺼내는 힘이 좋아. 말과 글, 손끝으로 표현할 때 살아나고 혼자 가만히 있으면 머리가 먼저 지쳐.',
      work: '기획과 제작, 발표처럼 내 색이 드러나는 자리에서 실력이 살아. 시키는 일도 내 방식으로 하려는 고집이 있어.',
      relation: '재치와 유머가 있어 사람들이 주변에 붙지만, 기분이 나쁠 때는 말이 먼저 날카롭게 나가.',
      shadow: '모든 걸 말로 풀어 버리려다 오히려 사람을 다치게 해. 흥이 오르면 지출이 커지는 것도 조심.',
      money: '아이디어로 수익을 내는 쪽에 재능이 있지만, 손에 쥐어 주는 사람이 따로 필요해.',
      tip: '떠오른 생각을 그날 안에 한 줄이라도 적어 두면, 재능이 실적까지 이어져.'
    },
    '재성': {
      trait: '눈앞의 성과와 숫자에 감각이 밝아, 이게 나한테 얼마를 남길까를 본능적으로 계산해.',
      work: '거래와 협상, 영업과 관리처럼 현실을 다루는 판에서 강해. 한 번 해 본 일이면 속도를 잘 내.',
      relation: '사람을 챙기는 것 같으면서도 속으로는 셈을 저울질해. 호의가 지나치면 내가 먼저 지쳐.',
      shadow: '돈과 시간, 재능이 새는 지점을 잘 못 막아. 여러 욕심을 동시에 잡으면 하나도 손에 안 남아.',
      money: '버는 재주와 쓰는 재주가 같이 커서, 모으려면 자동 지출부터 막는 게 빠르다.',
      tip: '들어오는 돈의 일부를 손대지 않는 계좌로 먼저 옮겨 두는 방식이 잘 맞아.'
    },
    '관성': {
      trait: '해야 할 일과 지켜야 할 선이 분명해. 기준이 서 있으면 강하고 기준이 없으면 오히려 불안해.',
      work: '조직과 자격, 책임처럼 규칙이 있는 자리에서 신뢰를 쌓아. 위에서 내려오는 일정에 치일 때 지름길을 찾게 돼.',
      relation: '남을 먼저 배려하고 맞춰 주다가 도를 넘으면 단호하게 손을 건져. 오해받는 걸 오래 참는 편.',
      shadow: '스스로에게 잣대를 세게 들이대서 남보다 나를 더 매질해. 남의 요구도 다 받아들이다 지쳐.',
      money: '돈은 안정적으로 굴러가지만 융통성이 부족해 작은 기회를 놓치기 쉬워.',
      tip: '해야 할 일 목록에서 남이 준 것과 내가 세운 것을 나눠 적으면 숨통이 트여.'
    },
    '인성': {
      trait: '생각이 깊고 머리에 담는 게 많아. 한번 꽂히면 파고들어 오래도 끌고 가지.',
      work: '공부와 연구, 문서, 상담처럼 머리를 쓰는 자리에서 강해. 시작이 느린 대신 완성도가 높아.',
      relation: '말은 적어도 상대를 잘 관찰해서, 겉으론 무관심해 보여도 필요한 건 다 기억해.',
      shadow: '머릿속으로만 돌려 보다 시작을 늦춰. 받아들이기만 하고 속을 안 꺼내서 답답해질 때가 많아.',
      money: '큰돈보다는 안정 쪽이야. 배우고 자격을 쌓는 데 쓴 돈이 끝내 남아.',
      tip: '생각을 세 번 이상 굴리게 되면, 완벽하지 않아도 한 번에 하나씩 밖으로 꺼내 봐.'
    }
  };

  var WEAK_GAP = {
    '목': '목(木)이 얇아서 계획을 세우고 첫 삽을 뜨는 힘이 약해. 벼르다 끝내 안 하게 되는 일이 생겨.',
    '화': '화(火)가 얇아서 표현하고 드러내는 데 힘이 많이 들어. 좋아해도 티를 잘 못 내.',
    '토': '토(土)가 얇아서 버티는 바닥이 약해. 중간에 흔들리면 생활 리듬부터 무너져.',
    '금': '금(金)이 얇아서 끊어 내고 정리하는 힘이 약해. 안 되는 일도 오래 붙들고 있어.',
    '수': '수(水)가 얇아서 쉬고 흘려보내는 데 서툴어. 머리는 식었는데 몸은 계속 달려.'
  };
  var WEAK_SOCIAL = {
    '목': '사람들 사이에서 판을 먼저 짜기보다 분위기가 잡히면 잘 따라가는 편이야.',
    '화': '좋아하는 마음을 표현하는 게 서툴어서 오해받기 쉬워.',
    '토': '새로운 환경에 적응하는 데 남보다 시간이 걸려.',
    '금': '정리 안 된 관계를 오래 끌고 가다 마음고생을 하기 쉬워.',
    '수': '혼자만의 시간이 부족하면 금세 예민해져.'
  };
  var WEAK_OVERLOAD = {
    '목': '시작을 못 해서 미루는 일이 쌓이면, 갑자기 모든 걸 한꺼번에 벌이다 지쳐.',
    '화': '속에 담아 둔 말이 한 번에 터지면 주변보다 나부터 놀라게 돼.',
    '토': '버틸 바닥이 얇은 날엔 사소한 말에도 판단을 못 내리고 같은 자리를 맴돌아.',
    '금': '끝낼 때를 놓치면 관계도 일도 질척하게 늘어져서 끝내 더 크게 지쳐.',
    '수': '쉬는 걸 죄처럼 여겨서 몸이 보내는 신호를 한참 뒤에야 알아차려.'
  };
  var SUPPORT_LINE = {
    true: '일간에 힘이 실려 있어 주관이 쉽게 흔들리지 않는 편이야.',
    false: '일간을 받쳐 주는 글자가 적어서 주변 분위기에 따라 생각이 흔들리기 쉽고, 혼자 있는 시간이 회복에 꼭 필요해.'
  };

  /* =========================================================
     카테고리별 뱅크 (2027 / 재물 / 애정 / 직장)
     ========================================================= */
  var Y27 = { stem: 3, branch: 7, ko: '정미', han: '丁未' };
  var G27_OPEN = {
    '인성': '배움과 문서, 자격 쪽에 판이 열리고 주변의 조언이 실제 돈과 자리로 이어지는 해야.',
    '비겁': '내 편이 늘고 내 목소리가 커지는 해야. 다만 경쟁과 자존심 싸움도 같이 커져.',
    '식상': '표현과 산출물이 밖으로 나가는 해야. 만들어 낸 것이 이름을 얻고 사람들 입에 오르내려.',
    '재성': '돈과 성과가 눈에 보이게 움직이는 해야. 벌어들이는 자리가 새로 열리고 손에 쥐는 게 생겨.',
    '관성': '책임과 자리가 한 칸 올라가는 해야. 압박도 같이 오지만 버티고 나면 단단해져.'
  };
  var G27_BRANCH = {
    '인성': '未는 네게 인성으로 들어와, 윗사람이나 문서가 나를 받쳐 주는 쪽으로 작용해.',
    '비겁': '未는 네게 비겁으로 들어와, 동료와 친구가 늘고 그만큼 씀씀이도 커져.',
    '식상': '未는 네게 식상으로 들어와, 말과 손이 바빠지고 밖으로 꺼낼 것이 많아져.',
    '재성': '未는 네게 재성으로 들어와, 현실적인 수입과 지출이 또렷하게 드러나는 해야.',
    '관성': '未는 네게 관성으로 들어와, 지켜야 할 규칙과 책임이 무거워지는 대신 자리도 따라와.'
  };
  var G27_HALF = {
    '인성': '상반기에는 배우고 준비하는 데 시간을 쓰고, 하반기로 갈수록 그 준비가 사람과 자리로 바뀌어.',
    '비겁': '상반기에는 함께 뭉쳐 판을 벌이기 좋고, 하반기에는 나누는 몫에서 다툼이 생기지 않게 선을 그어 둬.',
    '식상': '상반기에는 아이디어를 꺼내고 시도하는 쪽이 좋고, 하반기에는 그것을 정리해 하나로 모으는 데 집중해.',
    '재성': '상반기에는 벌어들이는 자리를 넓히고, 하반기에는 새는 구멍을 막아 남기는 쪽에 집중해.',
    '관성': '상반기에는 맡은 책임을 정리하고, 하반기에는 그 성과로 자리나 조건을 협상하기 좋아.'
  };
  var G27_CAUTION = {
    '인성': '생각만 늘리고 실행을 미루다 해가 지나가기 쉬워. 배운 것은 한 달 안에 한 번씩 꼭 써먹어.',
    '비겁': '친한 사람과 돈이나 역할을 나누는 일에서 감정이 상하기 쉬워. 말로 정한 건 글로 한 번 더 남겨.',
    '식상': '말이 앞서 나가서 사람을 다치게 하거나, 흥이 오른 자리에서 지출이 커지지 않게 조심해.',
    '재성': '욕심을 동시에 여러 군데 걸면 몸이 먼저 지쳐. 하나를 손에 넣었으면 다음으로 넘어가기 전에 숨을 돌려.',
    '관성': '남의 요구를 다 받아 주다가 지쳐 쓰러지지 않게, 안 되는 일은 미리 분명히 말해 두는 편이 낫겠어.'
  };
  var G27_TIP = {
    '인성': '올해 배운 것 하나를 자격이나 산출물로 남겨 둬. 기록이 쌓이면 그것이 연봉과 자리를 끌어올려.',
    '비겁': '함께 벌인 일의 몫과 기한을 시작 전에 적어 두고, 친구와는 돈 이야기를 따로 해 두는 게 좋아.',
    '식상': '떠오른 생각은 그날 안에 하나 이상 밖으로 꺼내. 꾸준히 남긴 기록이 올해의 가장 큰 재산이 돼.',
    '재성': '들어오는 돈의 20%를 손대지 않는 계좌로 먼저 옮기고, 자동이체 목록은 분기마다 한 번씩 정리해.',
    '관성': '올해 맡는 책임은 눈에 보이게 적어 두고, 위에서 내려오는 일정은 혼자 감당하지 말고 주변에 나눠.'
  };

  var WEALTH_1 = [
    '원국에 재성이 드러나 있지 않아서, 돈은 버는 쪽보다 만들어 내는 쪽에서 나오는 구조야. 안정된 월급 하나에만 기대기보다 손으로 만든 산출물이 수입으로 이어질 때 훨씬 커져.',
    '원국에 재성이 적당히 자리해 현실 감각은 나쁘지 않아. 버는 힘과 지키는 힘이 고루 있으나, 큰 돈은 한 번에 들어오기보다 작은 거래가 쌓여 만들어져.',
    '원국에 재성이 여러 글자로 드러나 있어 돈에 대한 감각이 빠르고 기회가 보이면 바로 뛰어들어. 다만 들어오는 만큼 빠져나가는 것도 커서, 남기는 힘을 따로 길러야 해.'
  ];
  var WEALTH_2 = {
    '비겁': '동료나 지인과의 돈 거래에서 새기 쉬워. 함께 하는 사업은 몫과 기한을 먼저 적어 두지 않으면 양쪽 모두 기분이 상할 수 있어.',
    '식상': '흥에 겨워 시작한 일에 비용이 몰려. 작은 시도부터 해 보고 반응이 확인되면 키우는 순서가 안전해.',
    '재성': '쟁일 때 더 벌려는 욕심이 새는 구멍이 돼. 하나를 정리하고 다음을 잡는 속도가 오히려 유리해.',
    '관성': '안전해 보이는 쪽에만 기대다가 기회를 놓치거나, 남의 부탁을 떠안다가 대신 손해를 떠안을 수 있어.',
    '인성': '모으는 데는 유리한데 굴리는 데가 약해. 예금만 쌓다가 물가를 놓치지 않게 작은 투자 공부가 필요해.'
  };
  var WEALTH_3 = {
    '인성': '2027년 丁은 네게 인성으로 들어와, 배움과 자격이 수입의 밑천으로 이어지기 좋아. 공인된 자격 하나가 해를 지날수록 크게 남아.',
    '비겁': '2027년 丁은 네게 비겁으로 들어와, 함께 하는 사람이 늘고 지출을 부르는 자리도 늘어. 수입보다 씀씀이가 먼저 커지지 않게 규칙을 정해.',
    '식상': '2027년 丁은 네게 식상으로 들어와, 손으로 만든 것이 밖으로 나가 수입으로 잡히는 해야. 아이디어를 꾸준히 기록해 산출물로 묶어.',
    '재성': '2027년 丁은 네게 재성으로 들어와, 수입의 문이 새로 열리는 해야. 다만 未와 부딪히는 자리가 있으면 들어온 돈이 마무리에서 샐 수 있으니 계약서를 꼼꼼히 봐.',
    '관성': '2027년 丁은 네게 관성으로 들어와, 월급이나 실적이 조건에 따라 올라갈 여지가 있어. 조건을 말로만 듣지 말고 문서로 남겨 둬.'
  };
  var WEALTH_4 = [
    '이번 달 쓰는 돈 중에 없어도 됐을 것을 세 개만 골라 봐. 그리고 구독과 자동이체를 한 번에 정리해.',
    '들어오는 돈의 일부를 손대지 않는 계좌로 먼저 옮겨 두고, 남은 금액으로만 생활해 봐.',
    '큰 지출은 하루 재워 두고 다시 보고, 20만 원 넘는 건 넘겨 보는 습관 하나만 붙여.'
  ];

  var LOVE_BASE = {
    '비겁': '연인에게는 친구 같은 편안함을 바라면서도 내 자리를 존중해 주지 않으면 금세 마음이 식어. 마음에 드는 사람이 있어도 먼저 고백하기보다 상대가 다가오길 기다리는 편이야.',
    '식상': '연애에서 재미와 대화가 밥보다 중요해. 성의가 없다고 느끼면 흥이 식고, 설렘이 없으면 관계를 오래 못 가져가.',
    '재성': '연인에게 현실적으로 잘해 주는 쪽이야. 챙겨 주고 선물하는 데는 인색하지 않지만, 내가 쓴 만큼 들어오지 않으면 서운해하고 혼자 참아.',
    '관성': '연애에 기준이 높고 한 번 마음 열면 상대를 오래 챙기고 책임을 지려 해. 다만 나를 흔드는 사람에게 끌리는 모순이 있어.',
    '인성': '상대의 마음을 먼저 읽으려 하고, 마음을 열기까지 시간이 오래 걸려. 한 번 들어간 사람은 오래 붙드는 편이야.'
  };
  var LOVE_ATTRACT = {
    '목': '생각이 곧고 말이 앞뒤가 맞는 사람, 나를 편하게 받아 주는 사람을 보면 마음이 간다.',
    '화': '표정이 밝고 표현이 시원한 사람, 함께 있으면 기분이 올라가는 사람에게 끌려.',
    '토': '변덕 없이 꾸준하고 놓치지 않고 챙겨 주는 사람, 편안함을 주는 사람에게 마음이 간다.',
    '금': '센스 있고 자기 일에 단단한 사람, 말보다 행동으로 보여 주는 사람에게 끌려.',
    '수': '생각이 넓고 유쾌한 사람, 나를 알아봐 주고 감정을 놓치지 않는 사람에게 마음이 간다.'
  };
  var LOVE_Y27_REL = {
    '육합': '2027년 未가 네 일지와 육합으로 묶여, 인연이 한 단계 깊어지기 좋은 해야. 오래 미뤄 둔 감정이 있다면 올해가 표현하기에 딱 좋아.',
    '충': '2027년 未가 네 일지와 충을 이뤄 마음이 흔들리기 쉬운 해야. 기존 관계가 재정비되거나 새 인연이 갑자기 들어올 수 있으니, 감정이 오르는 순간의 말은 하루 재워 둬.',
    '형': '2027년 未가 네 일지와 형을 이뤄 서운함이 쌓이기 쉬운 해야. 말하지 않으면 오해가 커지니, 작은 감정도 그날 안에 꺼내는 편이 좋아.',
    '원진': '2027년 未가 네 일지와 원진을 이뤄 유난히 한쪽이 더 지치는 해야. 좋아하는 마음과 따로 피로가 쌓이지 않게 내 시간을 꼭 남겨 둬.',
    '반합': '2027년 未가 네 일지와 반합을 이뤄 사람을 통해 인연이 자연스럽게 이어지는 해야. 소개나 모임에서 온 인연을 가볍게 넘기지 마.',
    '없음': '2027년 未와 네 일지가 크게 부딪히지 않아 감정선은 잔잔하게 흘러. 속도를 내기보다 천천히 쌓는 편이 오래 남아.'
  };
  var LOVE_TIP = [
    '좋아하는 마음은 상대가 세 번 물어보기 전에 한 번 먼저 말해 봐. 그 한마디가 관계의 온도를 바꿔.',
    '싸울 때 핵심을 서두르지 말고, 내가 무엇이 서운했는지를 사건이 아니라 감정으로 말해 봐.',
    '한 달에 한 번은 둘만의 시간을 미리 달력에 적어 둬. 바쁜 날에도 지켜지는 약속이 안정감을 만들어.'
  ];

  var WORK_BASE = {
    '비겁': '혼자서도 잘 굴러가는 사람이지만 동료와 호흡이 맞으면 훨씬 커져. 경쟁이 붙으면 오히려 독해지니, 내 몫과 남의 몫을 분명히 해 두는 게 도움이 돼.',
    '식상': '실력이 밖으로 드러나는 자리에서 힘이 나. 반복 업무에 갇히면 금세 지루해지므로, 내가 만든 산출물을 눈에 보이게 남기는 일이 중요해.',
    '재성': '실적과 숫자로 말하는 자리에 강해. 목표가 분명할수록 집중이 되지만, 대충 넘기는 환경에서는 금세 흥이 식어.',
    '관성': '조직과 규칙 속에서 신뢰를 쌓는 타입이야. 윗사람이 기대면 끝까지 해내는 만큼, 부당한 요구에는 선을 그어야 오래 버텨.',
    '인성': '배우고 정리하는 힘이 좋아 전문직이나 기획 쪽에 잘 맞아. 완성도를 높이려다 기한을 놓치지 않게, 마감을 먼저 정해 두는 게 좋아.'
  };
  var WORK_27 = {
    '인성': '2027년 丁은 네게 인성으로 들어와, 자격·교육·내부 이동에 좋은 문이 열려. 지금 준비해 둔 것이 있으면 올해 안에 손을 떼.',
    '비겁': '2027년 丁은 네게 비겁으로 들어와, 동료나 팀원이 늘고 내 목소리를 낼 자리가 생겨. 다만 윗사람과의 충돌에는 말을 골라 써야 해.',
    '식상': '2027년 丁은 네게 식상으로 들어와, 내가 만든 산출물이 위에서 눈에 띄기 좋은 해야. 발표나 제안 기회가 오면 마다하지 말고 나서.',
    '재성': '2027년 丁은 네게 재성으로 들어와, 실적과 연봉이 머리 위로 보이는 해야. 숫자를 문서로 남겨 두고 협상할 때 꺼내 써.',
    '관성': '2027년 丁은 네게 관성으로 들어와, 책임이 늘거나 자리가 한 칸 올라갈 수 있어. 과한 업무를 떠안지 않게 범위를 글로 남겨.'
  };
  var WORK_TIP = [
    '이번 주에 하나만: 내가 잘하는 일을 한 줄로 적어 두고, 그 일에 시간을 먼저 배분해.',
    '상사에게 보고할 일은 핵심부터 한 줄로 먼저 말하고, 이유는 뒤에 붙여. 그 한 줄이 기억에 남아.',
    '해야 할 일 중에 내가 안 해도 되는 걸 하나 골라 거절하거나 넘겨. 그 자리에 진짜 중요한 일이 들어와.'
  ];

  function padToMint(paras, min, extras, seed) {
    var total = paras.join('').length;
    var i = 0;
    while (total < min && i < extras.length) { paras.push(extras[i]); total += extras[i].length; i++; }
    return paras;
  }

  function monthLine(a) {
    var b = a.monthBranch;
    return '태어난 달은 ' + a.monthHan + ', 그 지지가 ' + BRANCH_KO[b] + '(' + BRANCH_HANJA[b] + ')이고 ' + MONTH_LINE[b] + '이야.';
  }

  /* =========================================================
     사주 풀이 5개 카테고리
     ========================================================= */
  var CATS = [
    { key: 'tendency', label: '성향', free: true },
    { key: 'y2027', label: '2027년 신년운세 (정미년)', tab: '2027 신년운세', free: false },
    { key: 'wealth', label: '재물운', free: false },
    { key: 'love', label: '애정운', free: false },
    { key: 'work', label: '직장운', free: false }
  ];
  var LOCK_PRICE = 40;

  function tendencyText(res) {
    var a = analyze(res);
    var dm = DM[a.dayStem], grp = GROUP[a.domGroup];
    var monthBranch = a.monthBranch;
    var p1 = '타고난 일간은 ' + STEM_HANJA[a.dayStem] + '(' + STEM_KO[a.dayStem] + ') ' + dm.image + '이야. ' + dm.outer + '. ' + dm.inner + '. ' + monthLine(a);
    // 시주 한 줄
    if (a.hasHour) {
      var hp = a.hourP;
      p1 += ' 시주는 ' + STEM_HANJA[hp.stem] + BRANCH_HANJA[hp.branch] + '(' + STEM_KO[hp.stem] + BRANCH_KO[hp.branch] + ')로 ' + a.tgBranches[3] + '이 맨 끝자리를 받쳐 주고 있어.';
    }
    p1 += ' ' + SUPPORT_LINE[a.strongBody];

    var p2 = '원국에서 가장 많이 보이는 십성은 ' + a.domGroup + '(' + a.domTG.join(', ') + ')이야. ' + grp.trait + ' ' + dm.work + '. ' +
      (a.second ? '여기에 ' + a.second + '도 ' + a.groupCounts[a.second] + '글자 붙어 있어서, ' + GROUP[a.second].trait : '') +
      ' 일할 때는 ' + grp.work;

    var p3 = '사람 사이에서는 ' + grp.relation + ' 좋아하는 쪽은 ' + dm.like + '이고, ' + josa(dm.hate, '은', '는') + ' 특히 못 견뎌. ' +
      (a.dohwa > 0 ? '지지에 도화(子午卯酉)가 ' + a.dohwa + '개 있어 눈에 띄는 자리도 분명한 편이라, 사람들이 먼저 말을 거는 일이 많아. ' : '') +
      '게다가 ' + WEAK_SOCIAL[a.primary] + ' 이 점만 알면 인간관계에서 스스로를 덜 탓하게 될 거야.';

    var p4 = dm.shadow + '. ' + grp.shadow + ' ' + WEAK_GAP[a.primary] + ' ' + WEAK_OVERLOAD[a.primary] + ' ' +
      '과부하가 오는 신호는 잠들기 전에 같은 생각을 세 번 이상 되씹는 순간이야. 그때는 답을 내려 하지 말고 몸부터 눕혀. ' +
      '타고난 강점을 살리려면 ' + grp.tip;

    var paras = [p1, p2, p3, p4];
    paras = padToMint(paras, 1180, [
      '오행을 세어 보면 ' + a.strong.map(function (e) { return e + '(' + ELEM_HAN[e] + ')'; }).join('·') + ' 쪽이 두텁고 ' + a.weak.map(function (e) { return e + '(' + ELEM_HAN[e] + ')'; }).join('·') + ' 쪽이 얇아. 두터운 쪽은 자동으로 잘하니 거기서 자존심을 세우고, 얇은 쪽은 일부러 한 줄이라도 챙겨 주는 편이 좋아.',
      '살면서 가장 조심할 건 ' + josa(dm.hate, '을', '를') + ' 만났을 때 흥분해서 되돌릴 수 없는 말을 해 버리는 순간이야. 그 순간을 넘기면 관계는 대체로 오래 간다.',
      '이 사주는 겉으로 보이는 모습과 속이 다를수록 사람을 더 끌어. 처음엔 차가워 보이다가 한 번 마음을 열면 의외로 장난기가 많은 사람이라, 그 간격을 즐기는 사람과 잘 맞아.',
      '선택을 앞두면 오래 고민하는 편인데, 같은 생각을 세 번 이상 되씹고 있다면 그때는 한쪽을 골라도 된다고 생각해. 이 사주는 일단 움직이기 시작하면 생각보다 빨리 적응하는 힘이 있어.',
      '앞으로 사람을 볼 때는 말이 예쁜 쪽보다 힘들 때 곁을 지키는 쪽을 기억해. 이 사주는 쉽게 사람을 들이지 않는 대신 한 번 들이면 오래 가는 쪽이라, 그 시간을 아껴 주는 사람이 끝까지 남아.',
      '배우고 익힌 것을 남에게 설명해 주는 자리에서 이 사주는 특히 빛을 내. 가르치듯 말하는 순간 내 안의 것도 한층 단단해지니, 아는 것을 아끼지 말고 나눠 봐.'
    ], a.dayStem);
    return paras;
  }

  function y2027Text(res) {
    var a = analyze(res);
    var tg = tenGod(a.dayStem, Y27.stem), grp = TG_GROUP[tg];
    var tgB = tenGod(a.dayStem, BRANCH_MAIN[Y27.branch]), grpB = TG_GROUP[tgB];
    // 원국 지지와 未의 관계
    var hits = [];
    for (var i = 0; i < a.branches.length; i++) {
      var b = a.branches[i], rels = branchRel(b, Y27.branch);
      var sm = samhapWith(b, Y27.branch);
      var nm = BRANCH_KO[b] + '(' + BRANCH_HANJA[b] + ')';
      if (rels.indexOf('육합') >= 0) hits.push(nm + '와 육합');
      if (rels.indexOf('충') >= 0) hits.push(nm + '와 충');
      if (rels.indexOf('형') >= 0) hits.push(nm + '와 형');
      if (rels.indexOf('원진') >= 0) hits.push(nm + '와 원진');
      if (rels.indexOf('파') >= 0) hits.push(nm + '와 파');
      if (sm) hits.push(nm + '와 ' + sm.name + ' 반합');
    }
    var uniq = hits.filter(function (v, idx, arr) { return arr.indexOf(v) === idx; });
    var hitLine;
    if (uniq.length) {
      hitLine = '원국을 펼쳐 보면 2027년 未와 ' + uniq.slice(0, 3).join(', ') + '이 겹쳐. ' +
        (uniq.join(' ').indexOf('충') >= 0 ? '충이 들어오는 자리는 생활의 판이 흔들리기 쉬우니, 크게 바꾸기 전에 작은 시도부터 해 봐. ' : '') +
        (uniq.join(' ').indexOf('육합') >= 0 ? '육합은 사람과 사람을 엮어 주는 쪽으로 좋게 작용해. ' : '') +
        (uniq.join(' ').indexOf('형') >= 0 || uniq.join(' ').indexOf('원진') >= 0 ? '형과 원진은 사소한 서운함이 쌓이기 쉬우니 말을 아끼지 마. ' : '');
    } else {
      hitLine = '원국과 크게 부딪히는 합이나 충이 없어 판이 급하게 흔들리지는 않아. 대신 잔잔하게 흐르는 만큼 스스로 움직여야 변화가 생겨. ';
    }
    var hStem = a.stems.indexOf(8) >= 0 ? '원국 천간에 壬이 있어 丁壬 합이 이뤄져, 올해는 사람 사이에 주고받는 일이 유난히 많아져. ' : '';
    if (a.stems.indexOf(8) >= 0 && a.stems.indexOf(3) >= 0) hStem = '원국 천간에 이미 壬과 丁이 있어 합이 부딪히는 자리가 생겨. 사람 사이의 약속이 겹치지 않게 하나씩 정리해. ';

    var p1 = '2027년은 정미(丁未)년이야. 하늘의 丁(정화)이 네 일간 ' + STEM_HANJA[a.dayStem] + '(' + STEM_KO[a.dayStem] + ')에게 ' + josa(tg, '으로', '로') + ' 들어와. ' + G27_OPEN[grp] + ' ' + G27_BRANCH[grpB];
    var p2 = G27_HALF[grp] + ' 여름인 未의 계절에는 ' + BRANCH_ELEM[Y27.branch] + '(土)의 속성처럼 성과를 눈에 보이게 정리하는 쪽에 힘이 실려.';
    var p3 = hitLine + hStem;
    var p4 = G27_CAUTION[grp] + ' 앞으로 ' + G27_TIP[grp];
    var paras = [p1, p2, p3, p4];
    paras = padToMint(paras, 880, [
      '한 해를 크게 잡기보다 분기마다 한 번씩 목표를 다시 적어 보는 편이 ' + STEM_HANJA[a.dayStem] + ' 일간에게 잘 맞아. 손에 쥔 것이 적어도 꾸준히 이어 가는 태도가 끝내 이득이 돼.',
      '2027년에 특히 눈여겨볼 달은 봄이 지나고 여름으로 넘어가는 5~7월이야. 이 시기에 사람을 만나거나 일을 시작하면 흐름이 빨라지니, 미뤄 둔 연락과 제안을 그때 몰아서 해 봐.',
      '돈처럼 판이 크게 바뀌는 일은 세운 기준을 적어 두고 하루 뒤에 다시 확인해. 그날의 기분으로 정한 것은 대체로 되돌아오더라.',
      '건강 쪽은 未의 해에 소화기와 뼈 주변을 조심해. 밤늦게 먹는 습관만 줄여도 올해 체력 기복이 확 줄어들어.',
      '인간관계에서는 윗사람보다 또래나 후배 쪽에서 도움이 오는 해야. 나보다 어린 사람의 말도 끝까지 들어 보면 의외의 힌트가 잡혀.',
      '새해 첫 달에 올해 꼭 해 보고 싶은 세 가지를 적어 벽에 붙여 둬. 눈에 보이게 걸어 두면 잊히지 않고, 연말에 하나쯤은 이뤄져 있어.',
      '기회가 왔을 때 완벽해질 때까지 기다리지 마. 올해는 반쯤 준비된 상태에서 문을 두드리는 쪽이 오히려 더 좋은 자리를 잡아.',
      '올해는 사람을 통해 운이 오는 해라, 좋은 소문이 도는 자리에 얼굴을 자주 비춰. 오래 만나지 못한 사람에게 먼저 안부를 보내는 것도 이 해에 특히 잘 통해.'
    ]);
    return paras;
  }

  function wealthText(res) {
    var a = analyze(res);
    var g = a.groupCounts;
    var moneyLine;
    if (g.재성 === 0) moneyLine = WEALTH_1[0];
    else if (g.재성 >= 3 || (g.재성 >= 2 && a.strongBody)) moneyLine = WEALTH_1[2];
    else moneyLine = WEALTH_1[1];
    var leak = WEALTH_2[a.domGroup];
    var tg = tenGod(a.dayStem, Y27.stem), grp = TG_GROUP[tg];
    var p1 = moneyLine + ' 원국 기준으로 재성은 ' + g.재성 + '글자, 식상은 ' + g.식상 + '글자, 비겁은 ' + g.비겁 + '글자야.' +
      (g.식상 > 0 && g.재성 > 0 ? ' 식상이 재성을 받쳐 주는 자리가 있어 만들어 낸 것이 돈으로 바뀌기 좋아.' : '') +
      (g.재성 >= 3 && g.비겁 + g.인성 <= 2 ? ' 재성은 많은데 나를 받쳐 주는 글자가 적은 재다신약 구조라 버는 만큼 빠져나갈 수 있어.' : '') +
      ' ' + GROUP[a.domGroup].money;
    var LEAK_SPOT = { '비겁': '사람과 함께 시작한 일', '식상': '흥이 오른 자리에서의 지출', '재성': '동시에 여러 군데 걸은 욕심', '관성': '남의 부탁을 떠안은 자리', '인성': '공부만 하고 굴리지 않는 자리' };
    var WEALTH_ACT = {
      '비겁': '사람과 돈 이야기가 오갈 때는 기분이 아니라 숫자로 적어 두는 습관이 재산을 지켜 줘.',
      '식상': '아이디어가 떠오르면 그날 밤에 작은 시도 하나로 꺼내 봐. 반응이 오면 거기서 수입이 자라.',
      '재성': '들어오는 돈은 몇 통장으로 나눠 두는 것만으로도 새는 구멍이 줄어.',
      '관성': '안정된 수입을 택하더라도 내 몫을 늘릴 협상은 한 번씩 걸어 봐.',
      '인성': '배운 것을 자격이나 산출물로 남겨. 배움 자체로 끝나면 돈은 안 따라와.'
    };
    var p2 = leak + ' ' + WEAK_GAP[a.primary] + ' 돈이 새는 지점은 대체로 ' + LEAK_SPOT[a.domGroup] + '이야.';
    var p3 = WEALTH_3[grp] + (a.hourP ? ' 시주가 ' + a.tgBranches[3] + '이라 늦게라도 만년의 살림을 받쳐 주니, 서두르지 말고 오래 길게 보면 좋아.' : ' 시주가 없어 젊을 때보다 나이 들면서 돈 그릇이 커지는 타입이야.');
    var p4 = pickDet(a.dayStem + '|wealth|4', WEALTH_4) + ' ' + WEALTH_ACT[a.domGroup];
    var paras = [p1, p2, p3, p4];
    paras = padToMint(paras, 880, [
      '돈을 쓰는 데도 기준을 하나 세워 두면 편해. 내가 좋아하는 것과 꼭 필요한 것에만 크게 쓰고, 남의 시선으로 쓰는 돈은 줄여 봐.',
      '수입이 들어오는 통로를 월급과 부업, 정리 수입처럼 나눠 적어 보면 어느 길이 새는지 금방 보여. 많이 버는 것보다 오래 남는 통로 하나를 굵게 만드는 편이 낫겠어.',
      '빚이나 할부가 있다면 올해 안에 하나씩 줄이는 순서를 적어 둬. 갚는 날을 정해 두면 마음의 짐도 같이 가벼워져.',
      '지인에게 빌려준 돈은 미리 돌아온다고 기대하지 말고, 잃어도 괜찮은 금액만 정해 두는 게 안전해.',
      '한 달에 한 번은 지난달 카드 내역을 훑어 보는 시간을 정해 둬. 눈에 보이지 않는 자동이체 하나가 새는 구멍인 경우가 가장 많아.',
      '목돈이 생기면 바로 쓰지 말고 열흘만 묶어 둬. 열흘이 지난 뒤에도 사고 싶으면 그때 지르는 쪽이 후회가 적어.',
      '돈을 쓸 때는 내가 이 지출을 기억하고 싶은지 스스로 물어봐. 기억에 남을 경험이면 크게 써도 후회가 없고, 그냥 흘러가는 소비라면 한 번 접어.'
    ]);
    return paras;
  }

  function loveText(res) {
    var a = analyze(res);
    var base = LOVE_BASE[a.domGroup];
    var attract = LOVE_ATTRACT[a.primary] + (a.dohwa >= 2 ? ' 지지에 도화가 ' + a.dohwa + '개라 사람을 끌어들이는 자리의 힘이 커.' : '');
    var rels = branchRel(a.dayBranch, Y27.branch);
    var key = '없음';
    if (rels.indexOf('육합') >= 0) key = '육합';
    else if (rels.indexOf('충') >= 0) key = '충';
    else if (rels.indexOf('원진') >= 0) key = '원진';
    else if (rels.indexOf('형') >= 0) key = '형';
    else if (samhapWith(a.dayBranch, Y27.branch)) key = '반합';
    var yline = LOVE_Y27_REL[key];
    var p1 = '연애할 때의 기본 바탕은 이래. ' + base + ' ' + (a.hasHour ? '시주가 ' + a.tgBranches[3] + '의 자리라 나이 들어서도 설렘을 잃지 않으려는 마음이 커.' : '시주가 없어 감정선을 겉으로 다 드러내기보다 속으로 삭이는 편이야.');
    var p2 = '마음이 끌리는 자리는 ' + attract + ' ' + '관성은 ' + a.groupCounts.관성 + '글자, 재성은 ' + a.groupCounts.재성 + '글자로 ' + (a.groupCounts.관성 > a.groupCounts.재성 ? '관계에서 상대를 챙기고 이끄는 쪽에 더 익숙해.' : '상대의 마음을 먼저 읽고 맞춰 주는 쪽에 익숙해.');
    var p3 = yline + ' 일지는 ' + BRANCH_KO[a.dayBranch] + '(' + BRANCH_HANJA[a.dayBranch] + ')로 ' + a.tgBranches[2] + '의 기질이 깃들어 있어, ' + (a.tgBranches[2].indexOf('관') === 0 ? '자존심이 세고 책임을 다하는 쪽에 마음이 쏠려.' : a.tgBranches[2].indexOf('재') === 0 ? '현실적이고 챙겨 주는 사람에게 약해.' : a.tgBranches[2].indexOf('식') === 0 ? '말이 재미있는 사람에게 약해.' : '나를 편하게 받아 주는 사람에게 약해.');
    var p4 = pickDet(a.dayStem + '|love|4', LOVE_TIP) + ' ' + (a.primary === '수' ? '감정을 혼자 끙끙 앓지 말고, 한 번에 한 문장씩만 꺼내도 관계가 훨씬 가벼워져.' : '서운한 건 그날 안에 말로 꺼내 두면 다음 날까지 쌓이지 않아.');
    var paras = [p1, p2, p3, p4];
    paras = padToMint(paras, 880, [
      '사람을 판단할 때 말보다 작은 행동을 오래 보는 습관을 들이면, 나를 지치게 하는 사람을 일찍 걸러 낼 수 있어.',
      '상대를 알아가는 데 시간이 걸리는 편이라 첫인상만으로 사람을 자르지 않는 게 좋아. 세 번은 만나 봐야 그 사람의 진짜 속도가 보여.',
      '싸울 때는 지난 일을 끌고 오지 말고 지금 서운한 한 가지만 말해. 그 한마디가 관계를 오래 살려.',
      '연락의 빈도보다 질이 중요해. 하루 종일 붙어 있기보다 하루 한 번 진심으로 묻는 말이 오래 남아.',
      '혼자 있는 시간을 죄책감 없이 챙겨. 내가 채워져야 상대에게도 다정할 수 있어.',
      '좋아하는 사람에게 과하게 맞춰 주려는 습관이 있다면, 한 번은 내가 원하는 걸 먼저 말해 봐. 그 한 번이 관계의 균형을 잡아 줘.',
      '오래된 서운함이 있다면 상대가 마음이 편한 날에 짧게 꺼내. 바쁜 날 밤에 꺼내면 같은 말도 부딪히기 쉬워.',
      '상대가 바쁠 때는 답장의 속도로 마음을 재지 마. 돌아오는 말의 온도를 보면 그 사람의 마음은 생각보다 잘 보여.'
    ]);
    return paras;
  }

  function workText(res) {
    var a = analyze(res);
    var g = a.groupCounts;
    var tg = tenGod(a.dayStem, Y27.stem), grp = TG_GROUP[tg];
    var p1 = '일하는 기본 바탕은 ' + WORK_BASE[a.domGroup] + ' 원국 기준으로 관성은 ' + g.관성 + '글자, 인성은 ' + g.인성 + '글자, 식상은 ' + g.식상 + '글자야. ' +
      (g.관성 === 0 ? '관성이 드러나 있지 않아 누가 시키지 않아도 스스로 일을 찾는 쪽이야. 반대로 규칙만 많은 자리에서는 답답함을 먼저 느껴.' :
        g.관성이 >= 3 ? '관성이 여러 글자라 책임감이 강하고 맡은 일은 끝까지 해내. 다만 부당한 요구를 거절하는 연습이 필요해.' :
          '관성이 적당히 있어 맡은 자리를 안정적으로 지켜 나가.');
    var p2 = '조직에서 먹히는 포인트는 ' + (a.domGroup === '비겁' ? '힘든 때에 앞장서는 추진력' : a.domGroup === '식상' ? '말과 산출물로 사람을 움직이는 재치' : a.domGroup === '재성' ? '숫자로 성과를 증명하는 힘' : a.domGroup === '관성' ? '책임을 지고 기준을 지키는 신뢰' : '새겨 듣고 정리해 내는 분석력') + '이야. ' +
      (a.primary === '금' ? '정리와 마감이 약점이라 기한을 눈에 보이게 적어 두면 실수가 줄어.' : a.primary === '수' ? '일이 몰릴 때 잠과 휴식을 먼저 챙기지 않으면 능률이 뚝 떨어져.' : a.primary === '화' ? '내 성과를 직접 드러내는 데 서툴러서, 기록으로 남겨 두면 위에서 알아봐.' : a.primary === '토' ? '중간에서 흔들리지 않게 일의 순서를 정해 두는 게 좋아.' : '시작할 때 우선순위 세 개만 정해 두면 하루가 부드러워져.') +
      ' ' + dmWorkLine(a);
    var WORK_CAUTION = {
      '인성': '생각만 늘리고 실행을 미루다 기한을 놓치지 마.',
      '비겁': '동료와의 경쟁이 감정으로 번지지 않게 내 몫만 조용히 해내.',
      '식상': '말이 앞서 나가서 윗사람이나 동료를 다치게 하지 않게 조심해.',
      '재성': '여러 일을 동시에 잡으면 몸이 먼저 지쳐. 하나를 끝내고 다음을 잡아.',
      '관성': '남의 업무를 다 떠안지 않게 범위를 미리 말해 두는 편이 좋아.'
    };
    var WORK_ACT = {
      '비겁': '내가 앞장설 일과 맡길 일을 구분해서 적어 두는 것만으로도 일이 가벼워져.',
      '식상': '시킨 일은 중간 점검을 먼저 올려서 방향이 어긋나지 않게 해.',
      '재성': '실적을 숫자로 남기는 습관을 들여 두면 협상할 때 힘이 실려.',
      '관성': '해야 할 일과 해야 할 말을 구분해서 처리하면 지치는 날이 줄어.',
      '인성': '정리한 내용을 문서로 남겨 두면 그 문서가 곧 내 능력의 증거가 돼.'
    };
    var p3 = WORK_27[grp] + ' ' + G27_HALF[grp] + ' 2027년 未가 원국과 부딪히는 자리는 ' + (a.branches.indexOf(1) >= 0 ? '丑과 未의 충이라 책임이 갑자기 바뀌거나 업무 범위가 흔들릴 수 있어. ' : '크지 않아 급격한 변화보다 쌓아 온 성과가 자리 잡는 쪽이야. ') + WORK_CAUTION[grp];
    var p4 = pickDet(a.dayStem + '|work|4', WORK_TIP) + ' ' + WORK_ACT[a.domGroup];
    var paras = [p1, p2, p3, p4];
    paras = padToMint(paras, 880, [
      '한 달에 한 번은 내가 한 일을 세 줄로 적어 두는 습관을 들이면, 성과를 정리할 때 남에게 보여 줄 근거가 생겨.',
      '일이 손에 안 잡히는 날에는 책상 정리부터 시작해 봐. 눈앞의 작은 질서가 잡히면 생각의 순서도 금방 돌아와.',
      '중요한 메일이나 제안서는 핵심부터 쓰고 이유를 뒤에 붙여. 읽는 사람이 한눈에 요점을 잡게 만드는 것만으로도 평가가 달라져.',
      '한 분기에 한 번은 내가 한 일을 숫자와 함께 세 줄로 정리해 둬. 이직이든 협상이든 그때 꺼내 쓸 근거가 돼.',
      '일과 마음이 같이 지칠 때는 커피보다 열 시 전에 잠자리에 드는 쪽이 더 빨리 회복돼.',
      '동료에게 도움을 요청하는 것은 약점이 아니야. 일을 혼자 감당하려는 습관만 줄여도 올해의 과부하가 절반으로 줄어.',
      '내 자리를 지키는 가장 좋은 방법은 대체 불가능한 일 하나를 맡는 것이야. 남이 하기 싫어하는 일을 내 방식으로 정리해 두면 오래 남아.',
      '일이 잘 풀리는 달에는 다음 분기 목표를 한 칸 높여 잡아 봐. 이 사주는 도전받을 때 오히려 눈이 반짝이는 쪽이야.',
      '내 일을 대신해 줄 사람을 한 명 키워 둬. 혼자 다 하는 것보다 내 방식을 나눠 주는 쪽이 더 큰 일을 맡게 돼.'
    ]);
    return paras;
  }
  function dmWorkLine(a) {
    return DM[a.dayStem].work + '.';
  }

  var GENERATORS = { tendency: tendencyText, y2027: y2027Text, wealth: wealthText, love: loveText, work: workText };

  function categoryText(res, key) {
    if (!GENERATORS[key]) return null;
    var paras = GENERATORS[key](res);
    var meta = CATS.filter(function (c) { return c.key === key; })[0] || {};
    return { key: key, label: meta.label || key, paras: paras, chars: paras.join('').replace(/\s/g, '').length, charsRaw: paras.join('').length };
  }
  function allCategoryTexts(res) {
    var out = {};
    CATS.forEach(function (c) { out[c.key] = categoryText(res, c.key); });
    return out;
  }

  /* =========================================================
     친구 궁합 5유형
     ========================================================= */
  var COMPAT_TYPES = [
    { key: 'guide', label: '나에게 도움을 주는 귀인', badge: '🧭 귀인', base: 78 },
    { key: 'synergy', label: '함께할 때 시너지가 나는 궁합', badge: '⚡ 시너지', base: 84 },
    { key: 'soul', label: '소름 돋게 닮은 영혼의 단짝', badge: '🫧 영혼의 단짝', base: 88 },
    { key: 'fray', label: '끌리는데 자꾸 엇갈리는 관계', badge: '🌀 엇갈림', base: 58 },
    { key: 'drain', label: '한쪽이 지치는 관계', badge: '🪫 지침 주의', base: 42 }
  ];
  var COMPAT_HEAD = {
    guide: [
      '내가 막혀 있을 때 힌트를 들고 나타나는 사람. 말 한마디로 판을 바꿔 놓는 타입이에요.',
      '길이 안 보일 때 문을 열어 주는 사람. 곁에만 있어도 답답함이 풀리는 타입이에요.'
    ],
    synergy: [
      '혼자 하면 50점, 둘이 붙으면 120점. 각자 잘하는 판이 달라서 같이 굴리면 속도가 붙어요.',
      '한쪽이 판을 깔고 다른 쪽이 마무리하는 조합. 같은 일을 둘로 나누면 서로 다른 성과가 나와요.'
    ],
    soul: [
      '설명 안 해도 벌써 알아듣는 사이. 편한 건 최고인데, 가끔 같은 이유로 같이 꺾일 때만 조심해요.',
      '같은 말을 해도 같은 곳에서 웃는 사이. 말이 필요 없지만, 둘 다 닮은 약점이 있다는 건 함정이에요.'
    ],
    fray: [
      '분명 끌리는데 타이밍이 반 박자씩 어긋나요. 솔직한 게 아니라 세게 말하면 바로 벽이 생겨요.',
      '가까워질수록 서로 자존심이 먼저 나서요. 좋아하는 게 티 나는데 표현이 비뚤어져요.'
    ],
    drain: [
      '좋아서 만나도 집에 오면 배터리가 바닥나요. 늘 먼저 맞추는 쪽이 누군지 한 번쯤 짚고 가야 해요.',
      '한쪽이 계속 넓혀 주는 관계. 맞춰 주는 쪽이 지쳐 멀어지기 전에 선을 정해야 해요.'
    ]
  };
  var COMPAT_WHY = {
    guide: '{fact} 그래서 이 사람 곁에 있으면 내가 막힌 자리에서 예상 못 한 힌트가 들어와요. 내가 스스로 못 채우는 부분을 이 사람은 숨 쉬듯이 해내니까, 겉으론 그냥 수다 떠는 사이처럼 보여도 속으로는 꽤 많이 기대고 있게 돼요.',
    synergy: '{fact} 각자 강한 자리가 달라서 같은 일을 해도 서로 다른 성과가 나와요. 한 명이 막히면 다른 한 명이 다른 문으로 열어 주니, 혼자였다면 멈췄을 자리에서도 같이 있으면 속도가 붙어요.',
    soul: '{fact} 말을 길게 하지 않아도 같은 지점에서 웃고 같은 지점에서 서운해해요. 그래서 처음 만난 날에도 오래된 친구 같은 느낌이 들고, 곁에 있으면 내가 덜 이상한 사람처럼 느껴져요.',
    fray: '{fact} 끌리는 마음과 부딪히는 자리가 같이 있어서 가까워졌다가도 한 발 물러서는 일이 반복돼요. 서로 아끼는 마음이 없어서가 아니라, 같은 순간에 같은 방식으로 상처받기 때문이에요.',
    drain: '{fact} 한쪽이 맞추고 다른 쪽이 받는 자리가 굳어져 있어요. 좋아하는 마음이 커도 그 기울기가 오래가면 맞추는 쪽이 먼저 지쳐서, 어느 날 갑자기 연락이 뜸해지는 식으로 끝나기 쉬워요.'
  };
  var COMPAT_SCENE = {
    guide: '잘 맞는 장면: 내가 뭘 해야 할지 모르겠다고 털어놓을 때, 이 사람은 해답을 정해 주지 않아도 딱 필요한 힌트 한 마디를 던져요. 함께 무언가를 시작할 때도 이 사람이 옆에 있으면 내가 놓친 부분이 저절로 메워져요.',
    synergy: '잘 맞는 장면: 한 명이 아이디어를 던지고 다른 한 명이 현실적인 순서를 짜는 식으로 굴러가요. 여행이나 프로젝트처럼 둘이서 치고 나가야 하는 일에서 특히 잘 붙어요.',
    soul: '잘 맞는 장면: 말 없이 같은 카페에 오래 앉아 있어도 어색하지 않고, 한 사람이 말을 꺼내면 다른 한 명이 이미 같은 생각을 하고 있어요. 힘든 일이 생겼을 때 설명을 길게 안 해도 돼요.',
    fray: '잘 맞는 장면: 오랜만에 만나서 밤새 이야기하다가도, 다음 날이면 사소한 말 한마디에 서로 연락을 끊어요. 반대로 화해할 때는 그 누구보다 빠르게 마음이 풀리기도 해요.',
    drain: '잘 맞는 장면: 이 사람이 원하는 시간과 장소에 내가 맞추는 쪽으로 흘러가요. 함께 있으면 즐거운데 돌아오는 길에 이상하게 몸이 무거워 있거나, 왜 내가 이렇게까지 맞췄을까 하는 생각이 들어요.'
  };
  var COMPAT_CLASH = {
    guide: '부딪히는 포인트: 이 사람이 준 조언을 내가 너무 당연하게 받아들일 때, 어느 순간 내 판단을 이 사람 쪽에 맡기고 있게 돼요. 고마운 것과 의지하는 것은 다르니, 내 판단은 내가 해야 해요.',
    synergy: '부딪히는 포인트: 서로 잘하는 판이 달라서, 일이 반대로 흘러갈 때 상대를 이해하기보다 답답해해요. 내 방식만 옳다고 밀어붙이면 둘 다 지쳐요.',
    soul: '부딪히는 포인트: 닮은 만큼 같은 곳에서 같이 무너져요. 한쪽이 불안할 때 다른 쪽도 덩달아 불안해지니, 둘 다 표정이 굳는 날은 누군가 한 명이 먼저 자리를 떼어 주는 게 좋아요.',
    fray: '부딪히는 포인트: 서운한 마음을 말 대신 표정이나 말투로 티 내다가, 상대가 그걸 자존심 싸움으로 알아들어요. 특히 바쁠 때 보낸 짧은 답장이 오해를 키워요.',
    drain: '부딪히는 포인트: 내가 참은 횟수를 세기 시작하면 이미 기울어져 있어요. 괜찮다는 말로 넘기다가 어느 날 갑자기 모든 것이 버겁게 느껴지고, 상대는 왜 갑자기 그러냐고 되묻게 돼요.'
  };
  var COMPAT_TIP = {
    guide: '오래 가는 팁: 고맙다는 말을 아끼지 말고, 이 사람의 조언을 받은 뒤에는 내 방식으로 한 번 바꿔 적용해 봐요. 서로 다른 방식을 주고받는 관계로 두면 오래 곁에 둘 수 있어요.',
    synergy: '오래 가는 팁: 함께 하는 일의 몫을 시작 전에 가볍게라도 나눠 두고, 각자 잘하는 자리는 서로 믿고 맡겨요. 상대의 속도가 나와 다르다는 걸 인정하는 것만으로도 관계가 훨씬 편해져요.',
    soul: '오래 가는 팁: 서로가 안 된다고 생각하는 날에는 무리하게 위로하지 말고, 각자 혼자만의 시간을 잠깐씩 가져요. 같은 곳에서 같이 넘어지지 않으려면 가끔은 다른 자리에 서로 서 있어야 해요.',
    fray: '오래 가는 팁: 감정이 올라온 순간에는 답을 미루고 하루 뒤에 다시 이야기해요. 말로 싸우기보다 내가 무엇이 서운했는지 한 문장으로 적어서 전하면 훨씬 잘 통해요.',
    drain: '오래 가는 팁: 내가 무엇을 참고 있는지 한 번 글로 적어 봐요. 이번에는 내가 맞춰 주지 않아도 괜찮다고 말해 보고, 그때 상대가 내 시간을 얼마나 존중하는지 보면 정리 단서가 생겨요.'
  };

  function elemVec(res) { return ELEMS.map(function (e) { return res.counts[e]; }); }
  function cosine(a, b) {
    var dot = 0, na = 0, nb = 0;
    for (var i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
    if (!na || !nb) return 0;
    return dot / Math.sqrt(na * nb);
  }

  function compatibility(resA, resB, opts) {
    opts = opts || {};
    var a = analyze(resA), b = analyze(resB);
    var nameA = opts.aName || '나', nameB = opts.bName || '친구';
    var facts = [];
    var w = { guide: 0, synergy: 0, soul: 0, fray: 0, drain: 0 };

    // 1) 천을귀인
    var ceA = CHEONEUL[a.dayStem], ceB = CHEONEUL[b.dayStem];
    if (b.branches.some(function (x) { return ceA.indexOf(x) >= 0; })) {
      w.guide += 34;
      var hitB = b.branches.filter(function (x) { return ceA.indexOf(x) >= 0; })[0];
      facts.push(josa(nameB + '의 지지 ' + BRANCH_KO[hitB] + '(' + BRANCH_HANJA[hitB] + ')', '은', '는') + ' ' + nameA + ' 일간 ' + STEM_HANJA[a.dayStem] + '에게 천을귀인이에요');
    }
    if (a.branches.some(function (x) { return ceB.indexOf(x) >= 0; })) {
      w.guide += 22;
      var hitA = a.branches.filter(function (x) { return ceB.indexOf(x) >= 0; })[0];
      facts.push(josa(nameA + '의 지지 ' + BRANCH_KO[hitA] + '(' + BRANCH_HANJA[hitA] + ')', '은', '는') + ' ' + nameB + ' 일간 ' + STEM_HANJA[b.dayStem] + '에게 천을귀인이에요');
    }
    // 부족 오행 채움
    var bFillA = b.counts[a.primary], aFillB = a.counts[b.primary];
    if (bFillA >= 2 && a.counts[a.primary] <= 1) { w.guide += 22; facts.push('내게 얇은 ' + a.primary + '(' + ELEM_HAN[a.primary] + ')를 ' + nameB + '는 ' + bFillA + '글자 지님'); }
    if (aFillB >= 2 && b.counts[b.primary] <= 1) { w.guide += 18; facts.push(nameB + '에게 얇은 ' + b.primary + '를 ' + nameA + '가 ' + aFillB + '글자로 채워 줌'); }
    if (b.strong.indexOf(a.primary) >= 0 && a.weak.indexOf(a.primary) >= 0) w.guide += 8;
    if (a.strong.indexOf(b.primary) >= 0 && b.weak.indexOf(b.primary) >= 0) w.guide += 6;

    // 2) 시너지: 천간합·지지육합·반합·상호 보완
    var stemHap = false;
    for (var i = 0; i < a.stems.length; i++) if (STEM_HAP[a.stems[i]] === b.dayStem) { stemHap = true; break; }
    if (stemHap) { w.synergy += 20; facts.push('천간에 합(合)이 걸려 서로의 말이 잘 맞물림'); }
    var yukhap = false, chung = false, hyeong = false, wonjin = false, pa = false, banhap = false;
    var pairNotes = [];
    for (var i2 = 0; i2 < a.branches.length; i2++) {
      var rels = branchRel(a.branches[i2], b.dayBranch);
      if (rels.indexOf('육합') >= 0) { yukhap = true; pairNotes.push('내 ' + BRANCH_KO[a.branches[i2]] + '와 친구 ' + BRANCH_KO[b.dayBranch] + '가 육합'); }
      if (rels.indexOf('충') >= 0) chung = true;
      if (rels.indexOf('형') >= 0) hyeong = true;
      if (rels.indexOf('원진') >= 0) wonjin = true;
      if (rels.indexOf('파') >= 0) pa = true;
    }
    // 일지끼리 직접 관계
    var dayRels = branchRel(a.dayBranch, b.dayBranch);
    var dayChung = dayRels.indexOf('충') >= 0, dayYuk = dayRels.indexOf('육합') >= 0, dayHyeong = dayRels.indexOf('형') >= 0, dayWonjin = dayRels.indexOf('원진') >= 0, dayPa = dayRels.indexOf('파') >= 0;
    if (dayYuk) { yukhap = true; pairNotes.push('일지 ' + BRANCH_KO[a.dayBranch] + '–' + BRANCH_KO[b.dayBranch] + '가 육합'); }
    if (dayChung) { chung = true; pairNotes.push('일지 ' + BRANCH_KO[a.dayBranch] + '–' + BRANCH_KO[b.dayBranch] + '가 충'); }
    if (dayHyeong) { hyeong = true; pairNotes.push('일지 ' + BRANCH_KO[a.dayBranch] + '–' + BRANCH_KO[b.dayBranch] + '가 형'); }
    if (dayWonjin) { wonjin = true; pairNotes.push('일지 ' + BRANCH_KO[a.dayBranch] + '–' + BRANCH_KO[b.dayBranch] + '가 원진'); }
    if (dayPa) { pa = true; pairNotes.push('일지 ' + BRANCH_KO[a.dayBranch] + '–' + BRANCH_KO[b.dayBranch] + '가 파'); }
    var samhap = samhapWith(a.dayBranch, b.dayBranch);
    if (samhap) { banhap = true; pairNotes.push('일지 ' + BRANCH_KO[a.dayBranch] + '·' + BRANCH_KO[b.dayBranch] + '가 ' + samhap.name + ' 반합'); }
    if (yukhap) w.synergy += 22;
    if (banhap) w.synergy += 14;
    var comp = (b.strong.indexOf(a.primary) >= 0 && b.strong.indexOf(b.primary) < 0) || (a.strong.indexOf(b.primary) >= 0);
    if (a.primary !== b.primary && b.counts[a.primary] >= 2 && a.counts[b.primary] >= 2) { w.synergy += 16; comp = true; }
    if (comp) facts.push('오행 보완: 내 ' + a.primary + ' ↔ 친구 ' + b.primary + '를 서로 채워 줌');
    // 3) 영혼의 단짝
    var cos = cosine(elemVec(resA), elemVec(resB));
    if (a.dayIdx === b.dayIdx) { w.soul += 42; facts.push('일주가 똑같은 ' + a.dayKo + ' 동갑내기 같은 사주'); }
    else if (a.dayStem === b.dayStem) { w.soul += 18; facts.push('일간이 같은 ' + STEM_HANJA[a.dayStem] + '(' + STEM_KO[a.dayStem] + ') 동류'); }
    if (cos >= 0.93) { w.soul += 24; facts.push('오행 분포가 거의 겹침 (닮은 정도 ' + Math.round(cos * 100) + '%)'); }
    else if (cos >= 0.86) { w.soul += 12; }
    if (a.domGroup === b.domGroup) { w.soul += 10; facts.push('가장 강한 십성이 둘 다 ' + a.domGroup); }
    if (a.primary === b.primary) { w.soul += 6; }
    // 4) 엇갈림 (충·형·파·원진·일간 극)
    if (dayChung) w.fray += 30; else if (chung) w.fray += 14;
    if (dayHyeong) w.fray += 16; else if (hyeong) w.fray += 6;
    if (dayPa) w.fray += 12; else if (pa) w.fray += 4;
    if (dayWonjin) w.fray += 10;
    var dayConq = ELEM_CONQ[a.dayElem] === b.dayElem || ELEM_CONQ[b.dayElem] === a.dayElem;
    if (dayConq) { w.fray += 12; facts.push('일간 ' + a.dayElem + '–' + josa(b.dayElem, '이', '가') + ' 서로 극(剋)하는 자리예요'); }
    if (pairNotes.length) facts.push('지지: ' + pairNotes.slice(0, 2).join(', '));
    // 5) 지침: 원진·일방적 극·과한 소모
    if (dayWonjin) w.drain += 26;
    if (chung && dayChung) w.drain += 10;
    var oneWay = (ELEM_CONQ[a.dayElem] === b.dayElem && b.counts[b.dayElem] <= 1) || (ELEM_CONQ[b.dayElem] === a.dayElem && a.counts[a.dayElem] <= 1);
    if (oneWay) { w.drain += 22; facts.push('한쪽 오행이 다른 쪽을 누르는 일방적인 극'); }
    if (a.domGroup === '관성' && b.domGroup === '식상') w.drain += 10;
    if (b.domGroup === '관성' && a.domGroup === '식상') w.drain += 10;
    if (b.counts[a.primary] === 0 && a.counts[a.primary] <= 1 && (a.domGroup === '비겁' || a.domGroup === '관성')) w.drain += 8;

    // 점수 보정(상호)
    if (w.soul >= 60) w.soul += 8;
    if (w.guide >= 60) w.guide += 6;
    // 최댓값 유형 선택 (동점이면 귀인→시너지→단짝→엇갈림→지침 순)
    var order = ['soul', 'synergy', 'guide', 'fray', 'drain'];
    var bestKey = order[0], bestW = -1;
    order.forEach(function (k) { if (w[k] > bestW) { bestW = w[k]; bestKey = k; } });
    // 아무 신호도 없으면 잔잔한 시너지/단짝 사이로
    if (bestW <= 0) { bestKey = 'synergy'; bestW = 12; facts.push('원국 사이에 강한 합이나 충은 없이 잔잔하게 흐르는 조합'); }
    var typeIdx = 0;
    for (var t = 0; t < COMPAT_TYPES.length; t++) if (COMPAT_TYPES[t].key === bestKey) typeIdx = t;
    var type = COMPAT_TYPES[typeIdx];
    var score = type.base + clamp(Math.round(bestW / 6), 0, 12) - (bestKey === 'drain' ? Math.round(bestW / 10) : 0);
    score = clamp(score, 18, 99);
    var fact = facts.slice(0, 3).join('. ') + (facts.length ? '.' : '오행과 일주가 서로 크게 부딪히지 않는 조합이에요.');
    var seed = [a.dayIdx, b.dayIdx, a.dayStem, b.dayStem].join('|');
    var head = pickDet(seed + '|h', COMPAT_HEAD[bestKey]);
    var why = COMPAT_WHY[bestKey].replace('{fact}', fact);
    var sections = [
      { title: '왜 이런 관계인지', text: why },
      { title: '잘 맞는 장면', text: COMPAT_SCENE[bestKey].replace(/^잘 맞는 장면: /, '') },
      { title: '부딪히는 포인트', text: COMPAT_CLASH[bestKey].replace(/^부딪히는 포인트: /, '') },
      { title: '오래 가는 팁', text: COMPAT_TIP[bestKey].replace(/^오래 가는 팁: /, '') }
    ];
    // 유형별 한 줄 더하기 (분량 보강)
    var whyKey = bestKey === 'guide' ? '귀인과 보완' : bestKey === 'synergy' ? '합과 보완' : bestKey === 'soul' ? '닮은 기질' : bestKey === 'fray' ? '부딪히는 자리' : '기우는 자리';
    sections[0].text += ' ' + type.label + ' 유형은 두 사람의 원국에서 ' + josa(whyKey, '이', '가') + ' 가장 크게 드러났기 때문에 나온 풀이예요.';
    sections[3].text += ' ' + type.label + '의 강도는 ' + score + '점으로 나왔어요. 점수가 높다고 무조건 편한 사이는 아니고, 낮다고 나쁜 사이도 아니니 서로가 어떤 쪽으로 기우는지만 기억해 둬요.';
    var totalChars = (head + sections.map(function (s) { return s.title + s.text; }).join('')).replace(/\s/g, '').length;
    // 분량이 부족하면 보충 문단
    if (totalChars < 420) {
      sections[1].text += ' ' + nameA + '와 ' + nameB + '는 서로의 말을 끝까지 듣는 습관을 들이면 작은 오해가 커지지 않아요.';
    }
    return {
      typeIndex: typeIdx, key: bestKey, label: type.label, badge: type.badge, score: score,
      headline: head, sections: sections,
      aName: nameA, bName: nameB,
      a: { dayKo: a.dayKo, dayHan: a.dayHan, dayElem: a.dayElem, counts: resA.counts, primary: a.primary, dayStem: a.dayStem },
      b: { dayKo: b.dayKo, dayHan: b.dayHan, dayElem: b.dayElem, counts: resB.counts, primary: b.primary, dayStem: b.dayStem },
      chartA: chartLine(resA), chartB: chartLine(resB),
      facts: facts, weights: w, chars: totalChars,
      types: COMPAT_TYPES.map(function (t) { return t.label; })
    };
  }
  function compatTypeLabel(resA, resB, opts) { return compatibility(resA, resB, opts).label; }

  /* =========================================================
     낚시 — 물고기 도감
     ========================================================= */
  var FISH = [
    { id: 'smelt', name: '은빛 빙어', rarity: '일반', tier: 0, points: 10, weight: 26, emoji: '🐟', note: '얼음 밑을 떼로 다니는 작고 맑은 물고기' },
    { id: 'minnow', name: '서리 피라미', rarity: '일반', tier: 0, points: 15, weight: 20, emoji: '🐠', note: '물가 자갈 사이를 빠르게 오가는 녀석' },
    { id: 'trout', name: '겨울 송어', rarity: '고급', tier: 1, points: 20, weight: 17, emoji: '🐟', note: '찬물에서만 살이 오르는 은빛 줄무늬' },
    { id: 'nuchi', name: '한빛 누치', rarity: '고급', tier: 1, points: 25, weight: 11, emoji: '🐠', note: '호수 아래를 느긋하게 지키는 밤색 물고기' },
    { id: 'carp', name: '청록 잉어', rarity: '고급', tier: 1, points: 30, weight: 10, emoji: '🎏', note: '비늘에 호수 빛이 그대로 번지는 잉어' },
    { id: 'catfish', name: '별빛 메기', rarity: '희귀', tier: 2, points: 40, weight: 7, emoji: '🐡', note: '밤이 되면 수염 끝이 별처럼 반짝인다' },
    { id: 'lenok', name: '오로라 열목어', rarity: '희귀', tier: 2, points: 60, weight: 4.5, emoji: '🐟', note: '등줄기에 초록빛 오로라가 흐르는 고산 어종' },
    { id: 'koi', name: '달빛 비단잉어', rarity: '전설', tier: 3, points: 80, weight: 2.4, emoji: '🐉', note: '달이 뜬 밤에만 모습을 보이는 비단처럼 빛나는 물고기' },
    { id: 'sturgeon', name: '눈꽃 철갑상어', rarity: '전설', tier: 3, points: 120, weight: 1.1, emoji: '🐋', note: '호수 가장 깊은 곳에 사는 고대의 주인' }
  ];
  var FISH_MAP = {};
  FISH.forEach(function (f) { FISH_MAP[f.id] = f; });
  function rollFish() {
    var total = 0; FISH.forEach(function (f) { total += f.weight; });
    var r = Math.random() * total;
    for (var i = 0; i < FISH.length; i++) { r -= FISH[i].weight; if (r <= 0) return FISH[i]; }
    return FISH[0];
  }

  /* =========================================================
     저장소: 포인트 · 어획 도감 · 잠금 해제 · 초대
     ========================================================= */
  var K = { points: 'nook_points', bag: 'nook_fish_bag', unlocked: 'nook_unlocked', nick: 'nook_nick', date: 'osh_birth_date', hour: 'osh_birth_time', sentInv: 'nook_invites_sent' };
  function lsGet(k, d) { try { var v = global.localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { global.localStorage.setItem(k, String(v)); } catch (e) {} }
  function emitPoints() { try { global.dispatchEvent(new CustomEvent('nook:points', { detail: getPoints() })); } catch (e) {} }
  function getPoints() { var n = parseInt(lsGet(K.points, '0'), 10); return isNaN(n) ? 0 : n; }
  function setPoints(n) { n = Math.max(0, Math.floor(n)); lsSet(K.points, n); emitPoints(); return n; }
  function addPoints(n) { return setPoints(getPoints() + n); }
  function getBag() { try { var o = JSON.parse(lsGet(K.bag, '{}')); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } }
  function bagCount(bag) { var c = 0; Object.keys(bag).forEach(function (k) { c += bag[k]; }); return c; }
  function bagSpecies(bag) { var c = 0; Object.keys(bag).forEach(function (k) { if (bag[k] > 0 && FISH_MAP[k]) c += 1; }); return c; }
  function addFish(id) { var bag = getBag(); bag[id] = (bag[id] || 0) + 1; lsSet(K.bag, JSON.stringify(bag)); return bag[id]; }
  function getUnlocked() { try { var a = JSON.parse(lsGet(K.unlocked, '[]')); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function isUnlocked(key) { return key === 'tendency' || getUnlocked().indexOf(key) >= 0; }
  function unlock(key) { var a = getUnlocked(); if (a.indexOf(key) < 0) { a.push(key); lsSet(K.unlocked, JSON.stringify(a)); } return true; }
  function getNick() { return lsGet(K.nick, '') || ''; }
  function setNick(n) { lsSet(K.nick, String(n || '').slice(0, 12)); }
  function getProfile() {
    var d = lsGet(K.date, ''), h = lsGet(K.hour, '');
    if (!parseDateStr(d)) return null;
    var hour = (h === '' || h === null) ? null : parseInt(h, 10);
    if (hour !== null && (isNaN(hour) || hour < 0 || hour > 23)) hour = null;
    return { d: d, h: hour, n: getNick() || '친구' };
  }
  function setProfile(d, hour) {
    if (!parseDateStr(d)) return null;
    lsSet(K.date, d); lsSet(K.hour, (hour === null || hour === undefined) ? '' : String(hour));
    return getProfile();
  }
  function sajuFromProfile(p) {
    var pd = parseDateStr(p.d); if (!pd) return null;
    return calcSaju(pd.y, pd.m, pd.d, (p.h === null || p.h === undefined) ? null : p.h);
  }

  function b64urlEnc(str) {
    var b = btoa(unescape(encodeURIComponent(str)));
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDec(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  }
  function makeInviteLink(profile, base) {
    var p = profile || getProfile() || { d: '1987-01-10', h: null, n: '친구' };
    var payload = { d: p.d, h: (p.h === null || p.h === undefined) ? null : p.h, n: p.n || '친구' };
    var token = b64urlEnc(JSON.stringify(payload));
    var origin = base || (global.location ? global.location.origin : '');
    return { url: origin + '/?inv=' + token, token: token, payload: payload };
  }
  function parseInvite(search) {
    var q = search !== undefined ? search : (global.location ? global.location.search : '');
    var m = /[?&]inv=([A-Za-z0-9_-]+)/.exec(q || '');
    if (!m) return null;
    try {
      var p = JSON.parse(b64urlDec(m[1]));
      if (!p || !parseDateStr(p.d)) return null;
      return { token: m[1], d: p.d, h: (p.h === null || p.h === undefined) ? null : p.h, n: p.n || '친구' };
    } catch (e) { return null; }
  }
  function claimInviteBonus(invite) {
    if (!invite || !invite.token) return 0;
    var key = 'nook_inv_bonus_' + hashStr(invite.token).toString(36);
    if (lsGet(key, '')) return 0;
    lsSet(key, '1');
    addPoints(30);
    return 30;
  }
  function reserveInviteCategory(key) {
    // 초대 1회로 잠금 해제한 카테고리 기록(표시용)
    try { var a = JSON.parse(lsGet('nook_inv_unlocked', '[]')); if (a.indexOf(key) < 0) { a.push(key); lsSet('nook_inv_unlocked', JSON.stringify(a)); } } catch (e) {}
  }

  /* =========================================================
     공개 API
     ========================================================= */
  var API = {
    STEM_KO: STEM_KO, STEM_HANJA: STEM_HANJA, STEM_ELEM: STEM_ELEM,
    BRANCH_KO: BRANCH_KO, BRANCH_HANJA: BRANCH_HANJA, BRANCH_ELEM: BRANCH_ELEM,
    ELEMS: ELEMS, ELEM_HAN: ELEM_HAN, ELEM_GEN: ELEM_GEN, ELEM_CONQ: ELEM_CONQ, TG_GROUP: TG_GROUP,
    jdn: jdn, dayPillar: dayPillar, yearPillar: yearPillar, monthPillar: monthPillar, hourPillar: hourPillar, calcSaju: calcSaju,
    pillarLabel: pillarLabel, pillarHan: pillarHan, chartLine: chartLine,
    seoulNow: seoulNow, parseDateStr: parseDateStr,
    tenGod: tenGod, analyze: analyze, branchRel: branchRel, elemRelation: elemRelation,
    computeFortune: computeFortune,
    CATS: CATS, LOCK_PRICE: LOCK_PRICE, categoryText: categoryText, allCategoryTexts: allCategoryTexts, tendencyText: tendencyText,
    compatibility: compatibility, compatTypeLabel: compatTypeLabel, COMPAT_TYPES: COMPAT_TYPES,
    FISH: FISH, FISH_MAP: FISH_MAP, rollFish: rollFish,
    getPoints: getPoints, setPoints: setPoints, addPoints: addPoints,
    getBag: getBag, addFish: addFish, bagCount: bagCount, bagSpecies: bagSpecies,
    getUnlocked: getUnlocked, isUnlocked: isUnlocked, unlock: unlock,
    getNick: getNick, setNick: setNick, getProfile: getProfile, setProfile: setProfile, sajuFromProfile: sajuFromProfile,
    makeInviteLink: makeInviteLink, parseInvite: parseInvite, claimInviteBonus: claimInviteBonus, reserveInviteCategory: reserveInviteCategory,
    KEYS: K
  };
  global.NookSaju = API;
})(typeof window !== 'undefined' ? window : this);
