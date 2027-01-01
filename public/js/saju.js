/* Nook v9 · 오늘의 운세 · 신살 RPG 스탯 · 궁합 엔진
 *  · 절입 시각(천문 계산, 한국 시계) 기준 월주·연주 경계 · 진태양시 보정 없음
 *  · 시주는 한국 시계 정시 경계 (05:00~07:00 묘시, 11:00~13:00 오시)
 *  · 신살 11종 · 6대 RPG 스탯 · 오늘의 운세 · 일간궁합 · 등불 궁합 5유형
 * Classic script → window.Nook9
 */
(function (global) {
  'use strict';

  var STEM_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var STEM_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEM_ELEM = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  var BRANCH_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var BRANCH_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCH_ELEM = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var BRANCH_MAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];
  var ELEMS = ['목', '화', '토', '금', '수'];
  var ELEM_HAN = { '목': '木', '화': '火', '토': '土', '금': '金', '수': '水' };
  var ELEM_GEN = { '목': '화', '화': '토', '토': '금', '금': '수', '수': '목' };
  var ELEM_CONQ = { '목': '토', '토': '수', '수': '화', '화': '금', '금': '목' };
  var ELEM_HEX = { '목': '#7fd6a4', '화': '#ff8a6b', '토': '#e8c48a', '금': '#dfe6f2', '수': '#6fb7ff' };
  var TG_GROUP = { '비견': '비겁', '겁재': '비겁', '식신': '식상', '상관': '식상', '편재': '재성', '정재': '재성', '편관': '관성', '정관': '관성', '편인': '인성', '정인': '인성' };
  var GROUPS = ['비겁', '식상', '재성', '관성', '인성'];

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function hashStr(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pickDet(seed, arr) { return arr[hashStr(String(seed)) % arr.length]; }
  function hasBatchim(word) {
    var s = String(word).replace(/[^가-힣]/g, '');
    if (!s) return false;
    var c = s.charCodeAt(s.length - 1) - 0xAC00;
    return (c % 28) !== 0;
  }
  function josa(word, withBat, withoutBat) { return word + (hasBatchim(word) ? withBat : withoutBat); }

  /* =========================================================
     천문 계산 · 절입 시각 (Meeus 태양 겉보기 황경 + ΔT)
     ========================================================= */
  function deltaTDays(year) {
    var t, dt;
    if (year < 1920) { t = year - 1900; dt = -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * t * t * t * t; }
    else if (year < 1941) { t = year - 1920; dt = 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
    else if (year < 1961) { t = year - 1950; dt = 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
    else if (year < 1986) { t = year - 1975; dt = 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
    else if (year < 2005) { t = year - 2000; dt = 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * t * t * t * t + 0.00002373599 * t * t * t * t * t; }
    else { t = year - 2000; dt = 62.92 + 0.32217 * t + 0.005589 * t * t; }
    return dt / 86400.0;
  }
  function sunAppLong(jde) {
    var T = (jde - 2451545.0) / 36525.0;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var Mr = (M % 360) * Math.PI / 180;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr) + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) + 0.000289 * Math.sin(3 * Mr);
    var Om = 125.04 - 1934.136 * T;
    return ((L0 + C - 0.00569 - 0.00478 * Math.sin(Om * Math.PI / 180)) % 360 + 360) % 360;
  }
  // 그레고리력 → JD (입력은 UTC 기준 연·월·일·시·분)
  function jdOfUTC(y, m, d, h, mi) {
    var yy = y, mm = m;
    if (mm <= 2) { yy -= 1; mm += 12; }
    var A = Math.floor(yy / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + d + B - 1524.5 + ((h || 0) + (mi || 0) / 60) / 24;
  }
  // 12절(節): 달을 여는 절기. 소한부터 대설 순
  var TERM_DEG = [285, 315, 345, 15, 45, 75, 105, 135, 165, 195, 225, 255];
  var TERM_NAME = ['소한', '입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설'];
  var TERM_BRANCH = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]; // 소한→축, 입춘→인 … 대설→자
  var TERM_CAL_OFFSET = -0.00239; // 근사식 보정(°) 약 +3.5분 (겉보기 황경을 조금 늦춰 절입을 뒤로)
  var termCache = {};
  function termJD(year, k) {
    var key = year + ':' + k;
    if (termCache[key] !== undefined) return termCache[key];
    var deg = TERM_DEG[k];
    var jd = jdOfUTC(year, 1, 1, 0, 0) + (((deg - 280) % 360 + 360) % 360) / 0.9856;
    for (var i = 0; i < 16; i++) {
      var lon = (sunAppLong(jd) + TERM_CAL_OFFSET) % 360;
      var diff = ((deg - lon + 540) % 360) - 180;
      jd += diff / 0.9856;
      if (Math.abs(diff) < 1e-7) break;
    }
    var utc = jd - deltaTDays(year);
    termCache[key] = utc;
    return utc;
  }
  // KST 연·월·일·시 → 절기 기준 (연주 해 · 월지 · 절기명)
  function solarMonth(y, m, d, hh, mm) {
    var jd = jdOfUTC(y, m, d, hh || 0, mm || 0) - 9 / 24; // KST → UTC
    var k = -1;
    for (var i = 0; i < 12; i++) { if (termJD(y, i) <= jd) k = i; else break; }
    var branch, termName, termYear = y;
    if (k < 0) { branch = 0; termName = '대설'; termYear = y - 1; }
    else { branch = TERM_BRANCH[k]; termName = TERM_NAME[k]; }
    // 연주: 입춘 시각 기준
    var ipchun = termJD(y, 1);
    var yearForPillar = (jd >= ipchun) ? y : y - 1;
    return { branch: branch, termName: termName, termYear: termYear, pillarYear: yearForPillar, jd: jd };
  }

  /* =========================================================
     사주 간지
     ========================================================= */
  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  function dayPillar(y, m, d) {
    var i = ((jdn(y, m, d) + 49) % 60 + 60) % 60;
    return { stem: i % 10, branch: i % 12, idx: i };
  }
  function yearPillar(y, m, d, hh, mm) {
    var sm = solarMonth(y, m, d, hh === null ? 12 : hh, mm === undefined ? 0 : mm);
    var yy = sm.pillarYear;
    return { year: yy, stem: ((yy - 4) % 10 + 10) % 10, branch: ((yy - 4) % 12 + 12) % 12, idx: ((yy - 4) % 60 + 60) % 60 };
  }
  function monthPillar(y, m, d, hh, mm, yp) {
    var sm = solarMonth(y, m, d, hh === null ? 12 : hh, mm === undefined ? 0 : mm);
    var branch = sm.branch;
    var yinStem = (yp.stem * 2 + 2) % 10;
    var off = (branch - 2 + 12) % 12;
    var stem = (yinStem + off) % 10;
    return { stem: stem, branch: branch, idx: ((6 * stem - 5 * branch) % 60 + 60) % 60, term: sm.termName };
  }
  // 시주: 한국 시계 시각 정시 경계
  function hourPillar(dayStem, hour) {
    var branch = Math.floor(((hour + 1) % 24) / 2);
    var stem = (dayStem * 2 + branch) % 10;
    return { stem: stem, branch: branch, idx: ((6 * stem - 5 * branch) % 60 + 60) % 60 };
  }
  // calcSaju(y,m,d,hour|null, minute)
  function calcSaju(y, m, d, hour, minute) {
    var mm = minute || 0;
    var py = y, pm = m, pd = d;
    if (hour !== null && hour >= 23) { // 자시(23시~)는 다음 날 일주
      var nx = new Date(Date.UTC(y, m - 1, d) + 86400000);
      py = nx.getUTCFullYear(); pm = nx.getUTCMonth() + 1; pd = nx.getUTCDate();
    }
    var yp = yearPillar(y, m, d, hour, mm);
    var mp = monthPillar(y, m, d, hour, mm, yp);
    var dp = dayPillar(py, pm, pd);
    var hp = hour === null ? null : hourPillar(dp.stem, hour);
    var pillars = [{ label: '년주', p: yp }, { label: '월주', p: mp }, { label: '일주', p: dp }];
    if (hp) pillars.push({ label: '시주', p: hp });
    var counts = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    pillars.forEach(function (x) { counts[STEM_ELEM[x.p.stem]] += 1; counts[BRANCH_ELEM[x.p.branch]] += 1; });
    var total = 0; ELEMS.forEach(function (e) { total += counts[e]; });
    var minC = Math.min.apply(null, ELEMS.map(function (e) { return counts[e]; }));
    var maxC = Math.max.apply(null, ELEMS.map(function (e) { return counts[e]; }));
    var weak = ELEMS.filter(function (e) { return counts[e] === minC; });
    var strong = ELEMS.filter(function (e) { return counts[e] === maxC; });
    return { y: y, m: m, d: d, hour: hour, minute: mm, pillars: pillars, counts: counts, total: total, weak: weak, strong: strong, primary: weak[0], monthTerm: mp.term };
  }
  function pillarLabel(p) { return STEM_KO[p.stem] + BRANCH_KO[p.branch]; }
  function pillarHan(p) { return STEM_HANJA[p.stem] + BRANCH_HANJA[p.branch]; }

  function seoulNow() {
    var d = new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
      var o = {};
      for (var i = 0; i < parts.length; i++) o[parts[i].type] = parts[i].value;
      var h = parseInt(o.hour, 10); if (h === 24) h = 0;
      return { y: +o.year, m: +o.month, d: +o.day, h: h, min: +o.minute, key: o.year + '-' + pad2(o.month) + '-' + pad2(o.day) };
    } catch (e) {
      return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), min: d.getMinutes(), key: d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) };
    }
  }
  function parseDateStr(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y: y, m: mo, d: d };
  }

  /* =========================================================
     십성 · 지지 관계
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
  var CHUNG = { 0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3, 4: 10, 10: 4, 5: 11, 11: 5 };
  var YUKHAP = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };
  var WONJIN = { 0: 7, 7: 0, 1: 6, 6: 1, 2: 9, 9: 2, 3: 8, 8: 3, 4: 11, 11: 4, 5: 10, 10: 5 };
  var PA = { 0: 9, 9: 0, 3: 6, 6: 3, 1: 4, 4: 1, 7: 10, 10: 7, 5: 8, 8: 5, 2: 11, 11: 2 };
  var SAMHAP = [{ name: '수국', b: [8, 0, 4] }, { name: '목국', b: [11, 3, 7] }, { name: '화국', b: [2, 6, 10] }, { name: '금국', b: [5, 9, 1] }];
  var HYEONG_SETS = [[2, 5, 8], [1, 10, 7], [0, 3]];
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
  function samhapWith(branch, other) {
    for (var i = 0; i < SAMHAP.length; i++) if (SAMHAP[i].b.indexOf(other) >= 0 && SAMHAP[i].b.indexOf(branch) >= 0 && branch !== other) return SAMHAP[i];
    return null;
  }
  var STEM_HAP = { 0: 5, 5: 0, 1: 6, 6: 1, 2: 7, 7: 2, 3: 8, 8: 3, 4: 9, 9: 4 };

  /* =========================================================
     신살 11종
     ========================================================= */
  var CHEONEUL = { 0: [1, 7], 4: [1, 7], 6: [1, 7], 1: [0, 8], 5: [0, 8], 2: [11, 9], 3: [11, 9], 8: [3, 5], 9: [3, 5], 7: [2, 6] };
  var MUNCHANG = { 0: 5, 1: 6, 2: 8, 3: 9, 4: 8, 5: 9, 6: 11, 7: 0, 8: 2, 9: 3 };
  var HONGYEOM = { 0: 6, 1: 8, 2: 2, 3: 7, 4: 4, 5: 4, 6: 10, 7: 9, 8: 0, 9: 8 };
  var GWAEGANG = [[4, 10], [6, 4], [6, 10], [8, 4]];
  var BAEKHO = [[0, 4], [1, 7], [2, 10], [3, 1], [4, 4], [8, 10], [9, 1]];
  // 삼합 그룹별 도화·역마·화개·장성 (寅午戌 / 申子辰 / 亥卯未 / 巳酉丑)
  var SAM_GROUP = (function () {
    var g = {}; var sets = [[2, 6, 10], [8, 0, 4], [11, 3, 7], [5, 9, 1]];
    sets.forEach(function (s) { s.forEach(function (b) { g[b] = s[0]; }); });
    return g;
  })();
  var DOHWA_T = { 2: 3, 8: 9, 11: 0, 5: 6 };
  var YEOKMA_T = { 2: 8, 8: 2, 11: 5, 5: 11 };
  var HWAGAE_T = { 2: 10, 8: 4, 11: 7, 5: 1 };
  var JANGSEONG_T = { 2: 6, 8: 0, 11: 3, 5: 9 };

  var SHINSAL_DEF = [
    { id: 'dohwa', name: '도화살', hanja: '桃花煞', prefix: '붉은 꽃', hue: 345, vfx: 'petals',
      tagline: '먼저 눈에 꽂히는 사람',
      desc: '꾸미지 않아도 먼저 눈에 띈다. 이성뿐 아니라 사람들이 자꾸 모여들어서, 가만히 있어도 시선이 따라붙는다.',
      basis: '{hit}에서 도화가 잡혔다. 삼합의 한가운데 글자 옆에서 꽃이 피는 구조라, 사람을 끄는 힘이 얼굴과 분위기로 먼저 드러난다.',
      strong: '연애든 일이든 먼저 눈에 띄어 기회가 따라붙는다. 사람을 상대로 하는 일에서 유리하다.',
      caution: '호의를 호감으로 착각하지 마라. 선을 넘는 부탁은 처음에 잘라 내는 게 좋다.' },
    { id: 'yeokma', name: '역마살', hanja: '驛馬煞', prefix: '먼 길', hue: 200, vfx: 'wind',
      tagline: '가만히 못 있는 발',
      desc: '한곳에 묶여 있으면 답답해한다. 여행, 출장, 이사처럼 장소가 바뀔 때 이상하게 일이 잘 풀린다.',
      basis: '{hit}에서 역마가 잡혔다. 삼합을 이끄는 글자와 짝을 이뤄, 가만히 있기보다 옮겨 다닐 때 재주가 살아나는 구조다.',
      strong: '새 환경에 던져져도 금방 적응한다. 영업, 이동이 잦은 일, 해외 일에서 강하다.',
      caution: '자주 옮기다 보면 하나를 끝내지 못한다. 잘 맞는 한 곳을 정해 뿌리를 내려라.' },
    { id: 'hwagae', name: '화개살', hanja: '華蓋煞', prefix: '깊은 밤', hue: 262, vfx: 'nebula',
      tagline: '혼자만의 방이 필요한 사람',
      desc: '사람들 속에 있어도 머릿속 한켠은 늘 혼자다. 예술, 공부, 종교처럼 눈에 안 보이는 것에 깊이 빠진다.',
      basis: '{hit}에서 화개가 잡혔다. 삼합의 끝에서 안으로 모으는 글자라, 밖의 소란과 안의 고요가 한 사람 안에 같이 있다.',
      strong: '몰입력이 남다르다. 한 분야를 깊이 파는 일, 글·그림·연구에서 실력이 쌓인다.',
      caution: '혼자 있는 시간이 길어지면 사람이 멀어진다. 일주일에 한 번은 먼저 연락해라.' },
    { id: 'baekho', name: '백호살', hanja: '白虎煞', prefix: '은빛 번개', hue: 208, vfx: 'lightning',
      tagline: '조용하다가 터지면 단호한 사람',
      desc: '평소엔 조용하다가 화가 나면 주변을 놀랄 만큼 단호해진다. 그 힘을 조절할 줄 알면 진짜 실력이 된다.',
      basis: '일주 {day}가 백호다. 날이 선 강한 글자가 일주에 앉아서, 평소의 부드러움 밑에 단단한 고집이 깔려 있다.',
      strong: '단호하게 정해야 할 순간에 망설이지 않는다. 위기일수록 오히려 또렷해진다.',
      caution: '화날 때의 한마디가 오래 남는다. 답을 미루고 하루 뒤에 말하는 습관을 들여라.' },
    { id: 'hongyeom', name: '홍염살', hanja: '紅艶煞', prefix: '붉은 열기', hue: 10, vfx: 'flame',
      tagline: '표정에 온도가 남는 사람',
      desc: '표정, 말투, 웃음소리에 사람을 끄는 열기가 있다. 감정 기복도 같이 커서 좋았다가 갑자기 식는다.',
      basis: '{hit}에서 홍염이 잡혔다. 일간 {dk}의 감정 온도가 한껏 올라가는 글자라, 표정과 말투에 붉은 열이 먼저 묻어난다.',
      strong: '사람이 따르고 표현이 살아 있어서 연애도 일도 지루할 틈이 없다.',
      caution: '감정 온도가 오르내림이 크다. 설렐 때 한 약속은 식은 뒤에도 지켜야 한다.' },
    { id: 'gwimun', name: '귀문관살', hanja: '鬼門關煞', prefix: '보랏빛 문', hue: 286, vfx: 'rift',
      tagline: '눈치가 유난히 빠른 사람',
      desc: '사람 표정이나 분위기 변화를 남보다 먼저 알아챈다. 예민한 게 재능이지만, 밤만 되면 생각이 꼬리를 물어 잠이 얕다.',
      basis: '{hit}에서 귀문이 열렸다. 일지 {day}와 원진으로 얽힌 글자라, 눈에 안 보이는 기색 변화를 유난히 잘 잡아낸다.',
      strong: '남들이 못 보는 디테일을 잡는다. 상대 마음을 읽는 일, 기획이나 케어에서 강하다.',
      caution: '밤에 혼자 생각을 키우면 꼬인다. 예민한 날은 일기를 쓰거나 일찍 잠드는 게 낫다.' },
    { id: 'cheoneul', name: '천을귀인', hanja: '天乙貴人', prefix: '황금 등불', hue: 45, vfx: 'halo',
      tagline: '막힐 때 도와주는 사람이 있다',
      desc: '막다른 순간마다 도와주는 사람이 한 명씩 나타난다. 큰 고비를 남의 손을 빌려 넘기고, 본인도 남을 잘 돕는다.',
      basis: '{hit}에서 천을귀인이 잡혔다. 일간 {dk}가 막혔을 때 힘을 보태는 가장 좋은 글자가 들어온 구조라, 어려울 때 기댈 곳이 있다.',
      strong: '어려울 때 도와주는 사람이 생긴다. 윗사람이나 선배와 엮이는 일이 잘 풀린다.',
      caution: '도움을 당연하게 여기면 인연이 끊긴다. 고맙다는 말을 아끼지 마라.' },
    { id: 'jangseong', name: '장성살', hanja: '將星煞', prefix: '금빛 왕관', hue: 35, vfx: 'crown',
      tagline: '무리 앞에 서게 되는 사람',
      desc: '책임이 맡겨지면 자연스럽게 무리 앞에 선다. 그 역할이 외로울 때가 있어서, 곁 사람 얘기를 가볍게 넘기면 안 된다.',
      basis: '{hit}에서 장성이 잡혔다. 삼합의 중심을 다스리는 글자가 들어와서, 책임이 맡겨지면 자연스레 앞에 서게 된다.',
      strong: '책임을 맡으면 주변이 믿고 따른다. 팀을 꾸리거나 이끄는 일에서 강하다.',
      caution: '혼자 다 짊어지려다 지친다. 일을 나눠 맡기는 연습이 필요하다.' },
    { id: 'gwaegang', name: '괴강살', hanja: '魁罡煞', prefix: '푸른 서리', hue: 192, vfx: 'frost',
      tagline: '한 번 그은 선은 안 넘는 사람',
      desc: '한 번 정한 선은 쉽게 안 넘는다. 옳고 그름이 또렷하고 미는 힘이 세지만, 차갑게 보일 때가 있다.',
      basis: '일주 {day}가 괴강이다. 강한 글자가 일주에 겹쳐 앉아서, 옳고 그름이 또렷하고 미는 힘이 남다르다.',
      strong: '밀어붙여야 할 때 뒤로 안 물러난다. 추진하는 일, 협상에서 강하다.',
      caution: '뒤끝이 없어 보여서 오히려 상대가 상처받는다. 말이 칼처럼 나갈 때 한 박자 멈춰라.' },
    { id: 'munchang', name: '문창귀인', hanja: '文昌貴人', prefix: '먹빛 서재', hue: 168, vfx: 'ink',
      tagline: '글로 풀면 답이 나오는 사람',
      desc: '머릿속을 글로 옮기면 생각이 정리된다. 글, 말, 배움, 자격증에서 재주가 좋고 글 쓰는 일이 잘 맞는다.',
      basis: '{hit}에서 문창이 잡혔다. 일간 {dk}의 글재주를 살려 주는 글자가 들어와서, 생각이 글로 잘 옮겨진다.',
      strong: '글과 말로 설득하는 데 강하다. 문서, 발표, 교육, 콘텐츠 일이 잘 맞는다.',
      caution: '머리로만 정리하다 끝내지 마라. 글로 쓰면 바로 보여 줘라.' },
    { id: 'wonjin', name: '원진살', hanja: '怨嗔煞', prefix: '보랏빛 회랑', hue: 300, vfx: 'dusk',
      tagline: '가까울수록 서운해지는 사이',
      desc: '미워하면서도 곁을 맴돈다. 가까운 사이라 작은 말이 오래 남으니, 서운하면 쌓지 말고 그때그때 꺼내야 한다.',
      basis: '{hit}에서 원진이 걸렸다. 년지와 미워하면서도 끌리는 짝이라, 가까운 사이일수록 감정의 골이 깊다.',
      strong: '상대의 아픈 곳을 누구보다 잘 안다. 깊게 들어가는 상담이나 케어에 강하다.',
      caution: '서운함을 쌓아 두면 한 번에 터진다. 그때그때 짧게 말하는 게 좋다.' }
  ];
  var SHINSAL_BY_ID = {};
  SHINSAL_DEF.forEach(function (s) { SHINSAL_BY_ID[s.id] = s; });

  function computeShinsal(stems, branches, dayStem, dayBranch) {
    var hits = {};
    function add(id, pos, branch) { (hits[id] || (hits[id] = [])).push({ pos: pos, branch: branch }); }
    var POS = ['년지', '월지', '일지', '시지'];
    var n = branches.length;
    // 년지 기준 (pos 0)
    var yb = branches[0];
    var grpY = SAM_GROUP[yb];
    for (var i = 0; i < n; i++) {
      var b = branches[i];
      if (i !== 0 && b === DOHWA_T[grpY]) add('dohwa', i, b);
      if (i !== 0 && b === YEOKMA_T[grpY]) add('yeokma', i, b);
      if (i !== 0 && b === HWAGAE_T[grpY]) add('hwagae', i, b);
      if (i !== 0 && b === JANGSEONG_T[grpY]) add('jangseong', i, b);
    }
    // 일지 기준 (pos 2)
    var db = dayBranch;
    var grpD = SAM_GROUP[db];
    for (var j = 0; j < n; j++) {
      if (j === 2) continue;
      var b2 = branches[j];
      if (b2 === DOHWA_T[grpD]) add('dohwa', j, b2);
      if (b2 === YEOKMA_T[grpD]) add('yeokma', j, b2);
      if (b2 === HWAGAE_T[grpD]) add('hwagae', j, b2);
      if (b2 === JANGSEONG_T[grpD]) add('jangseong', j, b2);
    }
    // 일주 기준 신살
    if (BAEKHO.some(function (p) { return p[0] === dayStem && p[1] === dayBranch; })) add('baekho', 2, dayBranch);
    if (GWAEGANG.some(function (p) { return p[0] === dayStem && p[1] === dayBranch; })) add('gwaegang', 2, dayBranch);
    // 일간 기준
    for (var k = 0; k < n; k++) {
      var bk = branches[k];
      if (bk === HONGYEOM[dayStem]) add('hongyeom', k, bk);
      if ((CHEONEUL[dayStem] || []).indexOf(bk) >= 0) add('cheoneul', k, bk);
      if (bk === MUNCHANG[dayStem]) add('munchang', k, bk);
    }
    // 귀문관살: 일지 ↔ 다른 지지의 원진 짝
    for (var m = 0; m < n; m++) {
      if (m !== 2 && WONJIN[db] === branches[m]) add('gwimun', m, branches[m]);
    }
    // 원진살: 년지 ↔ 다른 지지의 원진 짝
    for (var q = 0; q < n; q++) {
      if (q !== 0 && WONJIN[yb] === branches[q]) add('wonjin', q, branches[q]);
    }
    var list = [];
    SHINSAL_DEF.forEach(function (d) {
      if (hits[d.id] && hits[d.id].length) {
        var h = hits[d.id];
        var uniq = [];
        h.forEach(function (x) { if (!uniq.some(function (u) { return u.pos === x.pos; })) uniq.push(x); });
        list.push({ id: d.id, count: uniq.length, hits: uniq.map(function (x) { return POS[x.pos] + ' ' + BRANCH_KO[x.branch] + '(' + BRANCH_HANJA[x.branch] + ')'; }) });
      }
    });
    // 강도 순: count 내림차순, 정의 순서 유지
    list.sort(function (a, b) { return b.count - a.count; });
    return list;
  }

  function analyze(res) {
    var pls = res.pillars;
    var dayP = pls[2].p, monthP = pls[1].p;
    var stems = [], branches = [], tgStems = [], tgBranches = [];
    pls.forEach(function (pl) { stems.push(pl.p.stem); branches.push(pl.p.branch); });
    pls.forEach(function (pl, i) {
      tgStems.push(i === 2 ? '일간' : tenGod(dayP.stem, pl.p.stem));
      tgBranches.push(tenGod(dayP.stem, BRANCH_MAIN[pl.p.branch]));
    });
    var tgCounts = { '비견': 0, '겁재': 0, '식신': 0, '상관': 0, '편재': 0, '정재': 0, '편관': 0, '정관': 0, '편인': 0, '정인': 0 };
    for (var i = 0; i < pls.length; i++) {
      if (i !== 2) tgCounts[tenGod(dayP.stem, pls[i].p.stem)] += 1;
      tgCounts[tenGod(dayP.stem, BRANCH_MAIN[pls[i].p.branch])] += 1;
    }
    var groupCounts = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
    Object.keys(tgCounts).forEach(function (k) { groupCounts[TG_GROUP[k]] += tgCounts[k]; });
    var domGroup = GROUPS[0];
    GROUPS.forEach(function (g) { if (groupCounts[g] > groupCounts[domGroup]) domGroup = g; });
    var second = null, best2 = -1;
    GROUPS.forEach(function (g) { if (g !== domGroup && groupCounts[g] > best2) { best2 = groupCounts[g]; second = g; } });
    var domTG = [];
    Object.keys(tgCounts).forEach(function (k) { if (TG_GROUP[k] === domGroup && tgCounts[k] > 0) domTG.push(k); });
    var support = groupCounts.비겁 + groupCounts.인성;
    var groupTotal = pls.length * 2 - 1;
    var counts = res.counts;
    var primary = res.weak[0];
    var shinsal = computeShinsal(stems, branches, dayP.stem, dayP.branch);
    var shMap = {};
    shinsal.forEach(function (s) { shMap[s.id] = s.count; });
    return {
      res: res, pls: pls, stems: stems, branches: branches,
      tgStems: tgStems, tgBranches: tgBranches, tgCounts: tgCounts,
      groupCounts: groupCounts, domGroup: domGroup, domTG: domTG, second: second, groupTotal: groupTotal,
      dayStem: dayP.stem, dayBranch: dayP.branch, dayIdx: dayP.idx,
      dayElem: STEM_ELEM[dayP.stem], dayBranchElem: BRANCH_ELEM[dayP.branch],
      dayKo: STEM_KO[dayP.stem] + BRANCH_KO[dayP.branch], dayHan: STEM_HANJA[dayP.stem] + BRANCH_HANJA[dayP.branch],
      monthStem: monthP.stem, monthBranch: monthP.branch, monthElem: BRANCH_ELEM[monthP.branch],
      monthHan: STEM_HANJA[monthP.stem] + BRANCH_HANJA[monthP.branch],
      hasHour: pls.length === 4, hourP: pls.length === 4 ? pls[3].p : null,
      counts: counts, weak: res.weak, strong: res.strong, primary: primary,
      support: support, strongBody: support >= Math.ceil((pls.length * 2) / 2),
      shinsal: shinsal, shMap: shMap,
      dayMaster: DM_BANK[dayP.stem]
    };
  }

  /* =========================================================
     일간 성향 뱅크
     ========================================================= */
  var DM_BANK = [
    { ko: '갑', hanja: '甲', elem: '목', tag: '개척', image: '큰 나무',
      line: '앞장서서 길을 내는 사람이다. 한번 마음먹으면 남 눈치 안 보고 밀어붙이는데, 고개를 숙여야 할 순간을 놓치면 고집으로 보인다.',
      love: '좋아하는 사람이 생기면 돌아가지 않고 직진한다. 서운해도 말로 잘 안 해서, 곁에 있는 사람이 눈치로 알아차려야 한다.' },
    { ko: '을', hanja: '乙', elem: '목', tag: '유연', image: '덩굴',
      line: '막히면 돌아가서라도 목적지까지 가는 사람이다. 부드러워 보여도 한번 정한 목표는 끝까지 물고 늘어지고, 남 눈치를 많이 봐서 속이 먼저 지친다.',
      love: '상대 기분을 먼저 살피느라 정작 자기 마음은 늦게 꺼낸다. 편하게 기댈 사람 한 명만 있어도 훨씬 밝아진다.' },
    { ko: '병', hanja: '丙', elem: '화', tag: '활력', image: '한낮의 해',
      line: '숨기는 게 없고 표현이 크다. 처음 만난 사람도 금방 마음을 놓고 분위기를 한 방에 띄우지만, 감정 온도가 높아서 식는 것도 빠르다.',
      love: '좋아하면 티를 확 낸다. 그 직진이 설레지만, 상대 속도를 맞춰 주는 연습이 필요하다.' },
    { ko: '정', hanja: '丁', elem: '화', tag: '섬세', image: '촛불',
      line: '작은 변화를 먼저 알아채는 사람이다. 한 사람에게 마음을 오래 쓰고, 생각이 많아 밤늦게까지 혼자 앓는다.',
      love: '한 사람에게 깊게 빠진다. 표현은 잔잔한데, 속에는 생각보다 훨씬 큰 마음이 들어 있다.' },
    { ko: '무', hanja: '戊', elem: '토', tag: '묵직', image: '큰 산',
      line: '쉽게 흔들리지 않고 속을 잘 안 내보인다. 주변에서 힘든 일이 생기면 제일 먼저 찾는 사람이 되고, 맡은 일은 끝까지 진다.',
      love: '마음은 넓은데 표현이 느긋하다. 곁에 있는 사람에게는 먼저 한마디 더 건네는 편이 좋다.' },
    { ko: '기', hanja: '己', elem: '토', tag: '살뜰', image: '논밭',
      line: '현실을 살뜰히 챙기는 사람이다. 가족이나 팀의 살림을 하나하나 돌보고, 걱정이 많아서 남 일까지 끌어안고 혼자 무거워진다.',
      love: '챙겨 주는 방식으로 마음을 보인다. 그게 당연해지지 않게, 가끔은 말로도 표현하면 좋다.' },
    { ko: '경', hanja: '庚', elem: '금', tag: '단호', image: '원석과 칼',
      line: '옳고 그름을 가리는 눈이 맑고 무르지 않다. 마음먹으면 빠르게 밀어붙이고 뒤끝이 없어서 신뢰를 받지만, 말이 칼처럼 날카로워질 때가 있다.',
      love: '마음을 정하면 시원하게 표현한다. 말끝만 조금 눅여 주면 된다.' },
    { ko: '신', hanja: '辛', elem: '금', tag: '미감', image: '보석',
      line: '고운 것과 아닌 것을 바로 알아보는 눈이 있다. 세밀하고 미감이 좋아 작은 부분에서 사람을 감탄시키지만, 예민해서 스스로 피곤해질 때가 많다.',
      love: '좋아하는 티가 은근히 난다. 서운하면 말 안 하고 혼자 삭인다.' },
    { ko: '임', hanja: '壬', elem: '수', tag: '스케일', image: '큰 강',
      line: '생각이 크고 시야가 넓다. 막히면 돌아가서라도 바다까지 가고, 한곳에 오래 머무는 건 답답해한다.',
      love: '자유로운 게 중요하다. 곁에 있는 사람을 자주 챙기면 충분하다.' },
    { ko: '계', hanja: '癸', elem: '수', tag: '감수성', image: '이슬비',
      line: '작은 변화도 먼저 느낀다. 조용히 남을 돕고 한번 마음을 열면 깊게 이어 가지만, 생각이 꼬리에 꼬리를 물어 밤에 잠이 얕아진다.',
      love: '남몰래 깊게 좋아한다. 한 번은 눈에 보이게 꺼내야 상대가 안다.' }
  ];

  var GROUP_TEXT = {
    비겁: {
      title: '내 주관',
      body: '내 생각을 굽히지 않는다. 같은 편과 뭉치면 몇 배로 세지지만, 몫을 나누는 순간에 서운함이 먼저 올라온다.'
    },
    식상: {
      title: '표현과 산출',
      body: '머릿속에만 담아 두면 답이 안 나온다. 말하고 쓰고 만들어서 밖으로 꺼내야 속이 시원하고, 손이 바쁠수록 기분이 좋아진다.'
    },
    재성: {
      title: '현실과 성과',
      body: '숫자와 시간, 사람 사정을 현실적으로 계산하는 감각이 좋다. 눈앞의 성과를 손에 쥐는 데 빠르고, 그만큼 스스로를 몰아붙인다.'
    },
    관성: {
      title: '책임과 명예',
      body: '해야 할 일과 지켜야 할 선이 분명하다. 맡은 일은 끝까지 해내서 신뢰를 받고, 남이 곤란할 때 기준을 세워 준다. 자기한테만 너무 엄격하다.'
    },
    인성: {
      title: '배움과 회복',
      body: '읽고 헤아리는 힘이 좋고, 한번 이해하면 오래 기억한다. 남 얘기를 잘 들어 주지만, 생각이 길어지면 발이 먼저 멈춘다.'
    }
  };

  var MONTH_LINE = [
    '초겨울, 첫 추위가 시작되는 때', '한겨울, 얼음이 가장 단단한 때', '이른 봄, 땅이 녹기 시작하는 때', '봄 한가운데, 꽃이 한창인 때',
    '늦봄, 비가 잦고 흙이 질척이는 때', '초여름, 해가 갑자기 길어지는 때', '한여름, 더위가 정점인 때', '늦여름, 장마가 지나고 무더위가 남은 때',
    '초가을, 아침저녁으로 바람이 서늘해지는 때', '가을 한가운데, 하늘이 맑고 건조한 때', '늦가을, 낙엽이 지고 찬바람이 부는 때', '겨울 한가운데, 밤이 가장 긴 때'
  ];
  var MONTH_SEASON = ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울'];
  var MONTH_BRANCH_INDEX = { 11: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 0: 11 };

  /* =========================================================
     오늘의 운세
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
      '{tk} 일진이 들어온다. 오늘은 벼르던 일보다 미뤄 둔 것을 다시 꺼내 보게 되고, 누가 한 말이 오래 남는다.',
      '{tk} 일진이다. 새로 벌이기보다 정리하고 다시 읽을 때 답이 보인다.'
    ],
    '비겁': [
      '{tk} 일진이 들어온다. 내 주관이 평소보다 세져서, 남이 뭐라 해도 내 방식대로 하고 싶어진다.',
      '{tk} 일진이다. 편이 생기기 쉽고 같이 뭉치면 힘도 세진다. 다만 사소한 자존심 싸움이 같이 커진다.'
    ],
    '식상': [
      '{tk} 일진이 오늘의 문을 연다. 머릿속에만 두면 답이 안 나오고, 밖으로 꺼내야 정리가 된다.',
      '{tk} 일진은 말하고 만들기 좋은 날이다. 작게라도 하나 만들어 놓아야 하루가 깔끔하게 끝난다.'
    ],
    '재성': [
      '{tk} 일진이 들어온다. 현실 감각이 또렷해져서 돈 계산이 금방 되고, 아낄 곳과 쓸 곳이 눈에 보인다.',
      '{tk} 일진은 눈에 보이는 성과를 챙기기 좋은 날이다. 실제로 손에 들어오는 게 하나쯤 생긴다.'
    ],
    '관성': [
      '{tk} 일진이 오늘의 기준을 세운다. 해야 할 일이 분명해지고, 누가 하는 부탁이 평소보다 무겁게 다가온다.',
      '{tk} 일진은 하루를 반듯하게 매만지는 날이다. 맡은 일은 잘 되지만, 나한테만 잣대가 날카로워진다.'
    ]
  };
  var TODAY_2 = {
    '인성': '미뤄 둔 서류나 답장 하나를 오전에 처리하면 오후가 가볍다.',
    '비겁': '혼자 밀면 빠르지만 몫을 나눌 때 말이 상할 수 있다. 선을 미리 말해 두면 탈이 없다.',
    '식상': '기획서나 글, 말, 영상처럼 밖으로 꺼내는 일이 잘 된다. 완벽하게 다듬느라 오래 고민하지 말고 초안부터 던져라. 다듬는 건 반응을 본 뒤에 해도 늦지 않다.',
    '재성': '구독료, 자동이체처럼 새는 돈을 훑어보기 좋다. 새로 버는 것보다 새는 곳을 막는 게 낫다.',
    '관성': '위에서 내려오는 일정과 마감부터 정리해라. 책임 범위를 글로 남겨 두면 남의 일까지 떠안지 않는다.'
  };
  var TODAY_3 = {
    '인성': '사람 사이에서는 말보다 분위기를 먼저 읽는다. 오래 끊긴 연락 하나가 오늘 안부가 된다.',
    '비겁': '겉은 괜찮은데 속은 팽팽하다. 가까운 사람일수록 한 박자 멈추고 말해라.',
    '식상': '서운한 마음은 말로 꺼내야 가라앉는다. 고맙다는 말도 서운하다는 말도 짧게 한 번에 전해라.',
    '재성': '일이 먼저 눈에 들어와 곁에 있는 사람이 서운해할 수 있다. 짧은 전화 한 통이면 금방 풀린다.',
    '관성': '사람 사이에서 참는 역할이 되기 쉽다. 오늘 다 맞춰 주면 내일 지치니, 안 되는 건 안 된다고 말해라.'
  };
  var TODAY_MATCH = [
    '부족한 {wk}이 오늘 일진 덕에 채워진다. 막혀 있던 부분이 조금씩 풀린다.',
    '오늘은 부족한 {wk}이 보태진다. 평소 버거웠던 일을 밀어붙여도 되는 날이다.',
    '뜻밖에 {wk} 일진이 도움을 준다. 미뤄 둔 일이 술술 풀릴 수 있다.'
  ];
  var TODAY_MISS = [
    '다만 부족한 {wk}은 오늘 억지로 채우지 않아도 된다.',
    '부족한 {wk}은 오늘 무리해서 보충하지 않는 게 낫다.',
    '그래도 부족한 {wk}은 오늘 조금 묵혀 두어도 괜찮다.'
  ];
  var TODAY_REL = {
    '육합': '오늘 일진이 내 일지와 육합으로 이어진다. 사람을 통한 일이 부드럽게 풀린다.',
    '충': '오늘 일진이 내 일지와 부딪힌다. 서두르면 일이 꼬이니 한 박자 늦추면 좋다.',
    '원진': '오늘 일진이 내 일지와 어긋난다. 가까운 사람이 한 말이 오래 남을 수 있다.',
    '파': '오늘 일진이 내 일지와 틀어진다. 잡아 둔 일정이 흔들릴 수 있으니 여유를 남겨 두면 좋다.',
    '형': '오늘 일진이 내 일지와 부딪힌다. 마음이 급해지니 답은 천천히 보내는 게 낫다.',
    '반합': '오늘 일진이 내 일지와 반합을 이룬다. 미뤄 둔 이야기가 사람을 통해 다시 돌아온다.'
  };

  function computeFortune(res, a, now) {
    now = now || seoulNow();
    var tp = dayPillar(now.y, now.m, now.d);
    var tStemE = STEM_ELEM[tp.stem], tBranchE = BRANCH_ELEM[tp.branch];
    var dayStem = res.pillars[2].p.stem, myStemE = STEM_ELEM[dayStem];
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
      var wkBase = weak + '(' + ELEM_HAN[weak] + ')';
      var wk = wkBase;
      var wkEun = wk + (hasBatchim(weak) ? '은' : '는');
      var wkI = wk + (hasBatchim(weak) ? '이' : '가');
      var wkReul = wk + (hasBatchim(weak) ? '을' : '를');
      return s.replace('{tk}', tk).replace('{mk}', mk).replace('{tg}', tg)
        .replace('{wk}은', wkEun).replace('{wk}이', wkI).replace('{wk}를', wkReul).replace('{wk}', wk);
    }
    var b1 = pickDet(seed + '|1', TODAY_1[grp]);
    var b2 = TODAY_2[grp];
    var b3 = TODAY_3[grp];
    var mid = fill(match ? pickDet(seed + '|w', TODAY_MATCH) : pickDet(seed + '|m', TODAY_MISS));
    // 일지 관계 한 줄
    var dayRel = branchRel(res.pillars[2].p.branch, tp.branch);
    var relKey = null;
    ['육합', '충', '원진', '파', '형'].forEach(function (k) { if (!relKey && dayRel.indexOf(k) >= 0) relKey = k; });
    if (!relKey && samhapWith(res.pillars[2].p.branch, tp.branch)) relKey = '반합';
    var relLine = relKey ? TODAY_REL[relKey] : '';
    var text = fill(b1) + ' ' + fill(b2) + ' ' + mid + ' ' + fill(b3) + (relLine ? ' ' + relLine : '');
    return {
      score: score, rel: rel, text: text, sentences: text.split(/(?<=[.!])\s+/).length,
      todayStem: tStemE, todayBranch: tBranchE, myStem: myStemE, match: match, tenGod: tg,
      todayKo: STEM_KO[tp.stem] + BRANCH_KO[tp.branch], todayHan: STEM_HANJA[tp.stem] + BRANCH_HANJA[tp.branch],
      relKey: relKey, relLine: relLine, dateKey: now.key, tenGodGroup: grp
    };
  }

  /* =========================================================
     6대 RPG 스탯
     ========================================================= */
  var STAT_DEF = [
    { key: 'CHA', label: '매력', en: 'CHARISMA', desc: '사람의 시선을 붙드는 힘' },
    { key: 'INT', label: '통찰력', en: 'INSIGHT', desc: '숨은 흐름을 읽어 내는 눈' },
    { key: 'AGI', label: '기동력', en: 'AGILITY', desc: '새로운 길로 나서는 발' },
    { key: 'ATK', label: '존재감', en: 'PRESENCE', desc: '앞에 섰을 때의 무게' },
    { key: 'LUK', label: '재물 센스', en: 'FORTUNE', desc: '현실을 쥐어 내는 감각' },
    { key: 'DEF', label: '멘탈', en: 'RESOLVE', desc: '흔들려도 다시 서는 힘' }
  ];
  function gradeFor(v) {
    if (v >= 92) return 'SS'; if (v >= 86) return 'S+'; if (v >= 80) return 'S';
    if (v >= 74) return 'A+'; if (v >= 68) return 'A'; if (v >= 62) return 'B+';
    if (v >= 56) return 'B'; if (v >= 50) return 'C+'; return 'C';
  }
  var CLASS_NOUN = { 비겁: '중심', 식상: '기록자', 재성: '설계자', 관성: '기준', 인성: '탐구자' };
  var PREFIX_PRIORITY = ['cheoneul', 'baekho', 'gwaegang', 'dohwa', 'hongyeom', 'hwagae', 'gwimun', 'jangseong', 'yeokma', 'munchang', 'wonjin'];
  var STAT_LINE = {
    CHA: ['분위기로 사람을 끌어당긴다.', '웃는 얼굴 하나로 좌중 분위기를 바꾼다.', '꾸미지 않아도 먼저 눈에 들어온다.'],
    INT: ['말의 속뜻을 먼저 읽는다.', '겉으로 지나가는 일도 한 겹 더 들여다본다.', '조용히 오래 보는 눈이 있다.'],
    AGI: ['새로운 곳에 가면 적응이 빠르다.', '발이 먼저 움직이고, 가는 곳마다 길이 생긴다.', '변화가 와도 겁이 적다.'],
    ATK: ['여럿 앞에서 목소리에 힘이 실린다.', '앞에 서면 사람들이 눈치를 본다.', '한번 마음을 먹으면 밀어붙인다.'],
    LUK: ['계산이 빠르고 손안이 알뜰하다.', '기회가 오면 놓치지 않고 쥔다.', '큰돈보다 새는 돈을 잘 막는다.'],
    DEF: ['크게 흔들려도 다시 일어선다.', '참는 힘이 세고 쉽게 무너지지 않는다.', '어려운 시기를 조용히 견뎌 낸다.']
  };

  function computeStats(res, a) {
    var c = res.counts, total = res.total;
    var pct = {}; ELEMS.forEach(function (e) { pct[e] = c[e] / total; });
    var gp = {}; GROUPS.forEach(function (g) { gp[g] = a.groupCounts[g] / a.groupTotal; });
    var sh = a.shMap;
    var yang = a.dayStem % 2 === 0;
    var dom = a.domGroup;
    var weakPct = pct[a.primary];
    var v = {};
    v.CHA = 34 + 52 * gp['식상'] + 10 * pct['화'] + 6 * pct['수'] + 14 * Math.min(2, sh.dohwa || 0) + 16 * (sh.hongyeom ? 1 : 0) + 5 * (sh.hwagae ? 1 : 0) + (yang ? 2 : 0) + (dom === '식상' ? 5 : 0);
    v.INT = 32 + 56 * gp['인성'] + 14 * pct['수'] + 9 * pct['금'] + 12 * (sh.munchang ? 1 : 0) + 9 * (sh.hwagae ? 1 : 0) + 8 * (sh.cheoneul ? 1 : 0) + 5 * (sh.gwimun ? 1 : 0) + (dom === '인성' ? 5 : 0) + (sh.munchang ? 5 : 0);
    v.AGI = 34 + 50 * gp['식상'] + 26 * gp['비겁'] + 16 * pct['목'] + 10 * pct['화'] + 16 * (sh.yeokma ? 1 : 0) + 4 * (sh.dohwa ? 1 : 0) + (dom === '식상' ? 5 : 0);
    v.ATK = 34 + 54 * gp['관성'] + 30 * gp['비겁'] + 13 * (sh.jangseong ? 1 : 0) + 15 * (sh.gwaegang ? 1 : 0) + 11 * (sh.baekho ? 1 : 0) + (yang ? 4 : 0) + (dom === '관성' ? 5 : 0) + 8 * pct['금'];
    v.LUK = 30 + 64 * gp['재성'] + 16 * gp['식상'] + 16 * pct['토'] + 12 * pct['금'] + 8 * (sh.cheoneul ? 1 : 0) + 4 * (sh.hongyeom ? 1 : 0) + 3 * (sh.yeokma ? 1 : 0) + (dom === '재성' ? 6 : 0);
    v.DEF = 32 + 52 * gp['인성'] + 36 * gp['비겁'] + 20 * pct['토'] + 12 * pct['금'] + 10 * (sh.gwaegang ? 1 : 0) + 8 * (sh.baekho ? 1 : 0) + 3 * (sh.gwimun ? 1 : 0) + (a.strongBody ? 5 : 0) + ((dom === '인성' || dom === '비겁') ? 4 : 0);
    // 부족 오행을 많이 가질수록 한 끗씩 보완되는 잔잔한 가산
    if (sh.cheoneul) v.DEF += 3;
    var stats = STAT_DEF.map(function (d, i) {
      var val = clamp(Math.round(v[d.key] + 16), 18, 99);
      var seed = [res.pillars[2].p.stem, res.pillars[2].p.branch, res.m, res.d, d.key].join('|');
      return { key: d.key, label: d.label, en: d.en, desc: d.desc, value: val, grade: gradeFor(val), line: pickDet(seed, STAT_LINE[d.key]) };
    });
    var sum = stats.reduce(function (s, x) { return s + x.value; }, 0);
    var avg = Math.round(sum / stats.length);
    var top = stats.slice().sort(function (x, y) { return y.value - x.value; })[0];
    var prefix = null;
    for (var i = 0; i < PREFIX_PRIORITY.length; i++) { if (sh[PREFIX_PRIORITY[i]]) { prefix = SHINSAL_BY_ID[PREFIX_PRIORITY[i]].prefix; break; } }
    var className = CLASS_NOUN[dom];
    var prefixPhrase = prefix || '고요한 밤';
    var title = prefixPhrase + '의 ' + className;
    return {
      stats: stats, total: avg, grade: gradeFor(avg), title: title, className: className,
      topStat: top, prefix: prefixPhrase, weakElem: a.primary, finalLine: summaryLine(stats, a)
    };
  }
  function summaryLine(stats, a) {
    var sorted = stats.slice().sort(function (x, y) { return y.value - x.value; });
    var top = sorted[0], low = sorted[sorted.length - 1];
    var nameOf = { CHA: '매력', INT: '통찰력', AGI: '기동력', ATK: '존재감', LUK: '재물 센스', DEF: '멘탈' };
    var s1 = {
      CHA: '사람을 끄는 힘',
      INT: '읽고 헤아리는 눈',
      AGI: '새 길로 발을 옮기는 힘',
      ATK: '앞에 서는 순간',
      LUK: '현실을 쥐어 내는 감각',
      DEF: '버티고 다시 서는 힘'
    }[top.key];
    return '가장 높은 건 ' + nameOf[top.key] + '(' + top.value + '점), 가장 낮은 건 ' + nameOf[low.key] + '(' + low.value + '점)이다. ' +
      '부족한 ' + josa(a.primary, '을', '를') + ' 채우면 ' + josa(s1, '이', '가') + ' 더 안정된다.';
  }

  /* =========================================================
     사주 성향 읽기 (2~3문단)
     ========================================================= */
  function tendencyText(res, a) {
    var dm = DM_BANK[a.dayStem];
    var mi = MONTH_BRANCH_INDEX[a.monthBranch];
    var season = MONTH_SEASON[mi];
    var p1 = dm.line;
    var p2 = '태어난 달은 ' + MONTH_LINE[mi] + '다. ' + season + '에 태어난 사주라 계절의 성격이 그대로 묻어난다. 가장 센 십성은 ' + a.domGroup + '이다. ' + GROUP_TEXT[a.domGroup].body;
    var weakTxt = res.weak.join('·');
    var p3 = '오행은 ' + josa(res.strong.join('·'), '이', '가') + ' 많고 ' + josa(weakTxt, '이', '가') + ' 적다. ' +
      (a.strongBody ? '버티는 힘을 주는 글자가 많아서 스스로를 믿고 밀고 나간다. ' : '밖으로 꺼내는 글자가 많아서 아이디어와 재주는 많은데 중간에 체력이 떨어진다. ') +
      '부족한 ' + weakTxt + '(' + ELEM_HAN[a.primary] + ')을 일상에서 챙기면 하루가 훨씬 편해진다. ' + dm.love;
    return [p1, p2, p3];
  }

  /* =========================================================
     무료 일간궁합
     ========================================================= */
  function ilganRelation(me, other) {
    if (me === other) return 'same';
    if (STEM_HAP[me] === other) return 'hap';
    var e1 = STEM_ELEM[me], e2 = STEM_ELEM[other];
    if (ELEM_GEN[e2] === e1) return 'gensMe';
    if (ELEM_GEN[e1] === e2) return 'meGens';
    if (ELEM_CONQ[e1] === e2) return 'meConq';
    return 'conqMe';
  }
  var ILGAN_SCORE = { hap: 96, gensMe: 84, meGens: 79, same: 71, meConq: 62, conqMe: 52 };
  // 관계의 오행 근거 한 마디 (잘 맞는 일간 = 천간합 · 나를 돕는 일간 · 내가 돕는 일간, 그 밖의 관계도 각자 근거를 붙인다)
  var ILGAN_BASIS = { hap: '천간합', gensMe: '나를 돕는 일간', meGens: '내가 돕는 일간', same: '같은 오행', meConq: '내가 이끄는 일간', conqMe: '나를 누르는 일간' };
  var ILGAN_TEXT = {
    hap: '{o}은 {m}와 천간으로 딱 붙는 합이다. 처음 만나도 오래 알던 사람처럼 말이 통하고, 한 사람이 흔들리면 다른 사람이 조용히 붙잡아 준다. 같이 있으면 돈도 같이 모인다. 다만 너무 가까워져 서로 노력하기를 멈추면 금세 시들해진다.',
    gensMe: '{o}은 {m}에게 힘을 보태 주는 사람이다. 내가 지쳐 있을 때 먼저 연락이 오고, 일이 막힐 때 한 걸음 앞을 내다보는 한마디를 준다. 손윗사람이나 선배가 이 유형이면 오래 가는 인연이 된다.',
    meGens: '{o}은 내가 아껴 주고 키워 주는 사람이다. 곁에 두면 상대 재주가 밖으로 드러나고, 같이 뭔가를 만들 때 손이 잘 맞는다. 다만 내가 주기만 하는 관계가 오래가면 어느 날 급하게 지친다.',
    same: '{o}은 {m}와 같은 뿌리다. 설명을 안 해도 통해서 편하지만, 둘 다 고집이 세서 한 번 부딪히면 양보를 잘 안 한다. 한 사람이 먼저 접으면 관계가 오래 간다.',
    meConq: '{o}은 내가 이끌어야 편한 사람이다. 자극이 돼서 성장에 힘이 되지만, 주도권을 두고 팽팽해지기 쉽다. 한 발 물러서는 연습을 하면 의외로 오래 간다.',
    conqMe: '{o}은 나를 누르는 사람이다. 배울 점이 많지만 오래 곁에 두면 맞추느라 지친다. 적당히 거리를 두고 가끔 보는 사이가 오히려 오래 간다.'
  };

  // ---- SKY5 · 일주(일간+일지) 전체 궁합: 천간 관계 + 일지 육합/반합/충/원진/파/형 ----
  var ILJU_BR_LABEL = { '육합': '육합', '반합': '반합', '충': '충', '원진': '원진', '파': '파', '형': '형' };
  var ILJU_BR_DELTA = { '육합': 12, '반합': 6, '충': -12, '원진': -7, '파': -6, '형': -4 };
  function iljuBranch(meB, thB) {
    var brs = branchRel(meB, thB);
    var sam = samhapWith(meB, thB);
    var out = [], i;
    if (brs.indexOf('육합') >= 0) out.push('육합');
    if (sam) out.push('반합');
    for (i = 0; i < brs.length; i++) if (brs[i] !== '육합') out.push(brs[i]);
    return out;
  }
  function iljuCompat(meS, meB, thS, thB) {
    var rel = ilganRelation(meS, thS);
    var base = ILGAN_SCORE[rel] + (thS % 3);
    var brs = iljuBranch(meB, thB);
    var delta = 0, i;
    for (i = 0; i < brs.length; i++) delta += (ILJU_BR_DELTA[brs[i]] || 0);
    var total = Math.max(30, Math.min(99, Math.round(base + delta)));
    var goodStem = (rel === 'hap' || rel === 'gensMe' || rel === 'meGens');
    var clash = brs.indexOf('충') >= 0;
    var brGood = brs.indexOf('육합') >= 0 || brs.indexOf('반합') >= 0;
    var tier = '';
    if (rel === 'hap' || total >= 88 || (goodStem && brGood && !clash)) tier = 'top';
    else if ((goodStem && !clash) || (rel === 'same' && brGood) || total >= 77) tier = 'good';
    var basis = ILGAN_BASIS[rel] + (brs.length ? ' · ' + brs[0] : '');
    return { rel: rel, brs: brs, brKey: brs.length ? brs[0] : '', stemScore: base, total: total, tier: tier, basis: basis };
  }

  function ilganCompat(res, a) {
    var me = a.dayStem, meKo = STEM_KO[me] + '(' + STEM_HANJA[me] + ')';
    var list = [];
    for (var i = 0; i < 10; i++) {
      if (i === me) continue;
      var rel = ilganRelation(me, i);
      list.push({ stem: i, ko: STEM_KO[i], hanja: STEM_HANJA[i], rel: rel, score: ILGAN_SCORE[rel] + (i % 3), img: DM_BANK[i].image });
    }
    list.sort(function (x, y) { return y.score - x.score; });
    var good = list.slice(0, 5), bad = list.slice(-4).reverse();
    function reason(x) {
      var oKo = STEM_KO[x.stem] + '(' + STEM_HANJA[x.stem] + ')';
      var oEun = oKo + (hasBatchim(STEM_KO[x.stem]) ? '은' : '는');
      var meWa = meKo + (hasBatchim(STEM_KO[me]) ? '과' : '와');
      var meReul = meKo + (hasBatchim(STEM_KO[me]) ? '을' : '를');
      return ILGAN_TEXT[x.rel].replace('{o}은', oEun).replace('{o}', oKo).replace('{m}와', meWa).replace('{m}를', meReul).replace('{m}', meKo).replace('{img}', x.img);
    }
    good.forEach(function (x) { x.reason = reason(x); });
    bad.forEach(function (x) { x.reason = reason(x); });
    var lines = [
      reason(good[0]),
      reason(good[1]),
      reason(bad[0]),
      '한마디로, ' + good.map(function (x) { return x.ko; }).join('·') + ' 일간에게서는 힘을 얻고, ' + bad.slice(0, 2).map(function (x) { return x.ko; }).join('·') + ' 일간에게서는 배울 점이 있어도 오래 부대끼면 지친다.'
    ];
    return { me: me, meKo: meKo, good: good, bad: bad, lines: lines };
  }

  function chartLine(res) { return res.pillars.map(function (pl) { return pillarHan(pl.p); }).join(' · '); }
  function pillarMark(res) { return res.pillars.map(function (pl) { return pillarLabel(pl.p); }).join(' · '); }

  /* =========================================================
     초대 링크 (base64url JSON {d, h, n})
     ========================================================= */
  function b64urlEnc(str) {
    var bytes = unescape(encodeURIComponent(str));
    var b = (typeof btoa !== 'undefined') ? btoa(bytes) : Buffer.from(str, 'utf8').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDec(s) {
    s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var raw = (typeof atob !== 'undefined') ? atob(s) : Buffer.from(s, 'base64').toString('binary');
    try { return decodeURIComponent(escape(raw)); } catch (e) { return raw; }
  }
  function makeInvite(profile, base) {
    var payload = { d: profile.date, h: (profile.hour === null || profile.hour === undefined) ? null : profile.hour, n: profile.nick || '' };
    return (base || (location.origin + location.pathname)) + '?inv=' + b64urlEnc(JSON.stringify(payload));
  }
  function parseInvite(search) {
    var m = /[?&]inv=([^&]+)/.exec(search || '');
    if (!m) return null;
    try {
      var o = JSON.parse(b64urlDec(m[1]));
      var p = parseDateStr(o.d);
      if (!p) return null;
      return { date: o.d, hour: (o.h === null || o.h === undefined) ? null : +o.h, nick: String(o.n || '').slice(0, 12) };
    } catch (e) { return null; }
  }

  /* =========================================================
     금지어 자체 점검 (허용: 간지 고유명사)
     ========================================================= */
  var FORBIDDEN = ['기운', '결', '쉬어 가', '비어 있는', '판', '공기', '축', '자리'];
  function findForbidden(text) {
    var masked = String(text || '')
      .replace(/[갑을병정무기경신임계]축/g, '░')
      .replace(/축오원진/g, '░')
      .replace(/축\s*\(丑\)/g, '░')
      .replace(/丑/g, '░');
    var out = [];
    FORBIDDEN.forEach(function (w) {
      var idx = masked.indexOf(w);
      while (idx >= 0) { out.push({ word: w, ctx: masked.slice(Math.max(0, idx - 10), idx + w.length + 10) }); idx = masked.indexOf(w, idx + 1); }
    });
    return out;
  }

  /* =========================================================
     깊은 풀이 · ① 성향 심화 · ② 신살 근거/장단점 · ③ 스탯 해석/보완법 ·
     ④ 타고난 네 글자·일·돈 버는 방식·연애할 때 부딪힐 때·오래 보는 사이 · ⑤ 일간궁합·오늘 할 일
     ========================================================= */
  var GROUP_TAG = { 비겁: '주관', 식상: '표현', 재성: '현실', 관성: '책임감', 인성: '공부' };
  var STAT_WEAPON = {
    CHA: '분위기로 사람을 끌어당기는 힘이 가장 세다.',
    INT: '남들이 그냥 넘기는 걸 한 번 더 들여다보는 눈이 가장 밝다.',
    AGI: '새로운 곳에 발을 들여도 금방 적응하는 속도가 가장 빠르다.',
    ATK: '여럿 앞에 서도 목소리에 힘이 실리는 존재감이 가장 크다.',
    LUK: '돈과 숫자를 현실적으로 계산하는 감각이 가장 좋다.',
    DEF: '크게 흔들려도 다시 일어서는 버티는 힘이 가장 좋다.'
  };
  var DOM_STRENGTH = {
    비겁: '혼자 정해도 흔들리지 않고, 같은 편과 뭉치면 몇 배로 세진다.',
    식상: '머릿속 생각을 말과 글로 바로 꺼내서 사람을 설득한다.',
    재성: '기회가 보이면 계산이 먼저 끝나 있고, 쥐어야 할 것은 놓치지 않는다.',
    관성: '해야 할 일과 지켜야 할 선을 또렷하게 세워서 주변이 믿는다.',
    인성: '읽고 헤아려서 남들이 놓친 맥락을 붙잡는다.'
  };
  var GROUP_TIRED = {
    비겁: '다만 몫을 나누는 순간에 자존심이 먼저 올라와서, 가까운 동료일수록 사소한 말에 지친다.',
    식상: '다만 밖으로 많이 꺼낸 날일수록 속이 허해져서, 혼자 조용히 아무것도 안 하는 시간이 필요하다.',
    재성: '다만 눈앞의 성과를 쫓다 보면 스스로를 몰아세워서, 일정이 비는 날 오히려 불안해한다.',
    관성: '다만 자기한테 들이대는 잣대가 너무 날카로워서, 남의 일까지 떠안고 나서야 지친 걸 안다.',
    인성: '다만 생각이 길어지면 발이 먼저 멈춰서, 준비만 하다가 기회를 놓치기 쉽다.'
  };
  var ENV = {
    비겁: '주도권을 쥘 수 있는 작은 팀이나 내 이름이 걸린 일에서 실력이 제대로 나온다.',
    식상: '만들고 바로 보여 줄 수 있는 일이 잘 맞는다. 글, 영상, 수업, 소개하는 일에서 재주가 크게 드러난다.',
    재성: '성과가 숫자로 보이고 보상으로 이어지는 일에서 실력이 돈이 된다.',
    관성: '역할과 권한이 분명한 조직, 규칙을 직접 정리할 수 있는 직책에서 가장 단단해진다.',
    인성: '조용히 깊이 파고들 수 있는 연구, 기획, 기록 환경에서 집중력이 오래 간다.'
  };
  var SEASON_FIT = {
    겨울: '겨울 태생답게 차분하고 규칙적인 환경에서 실력이 고르게 쌓인다.',
    봄: '봄 태생답게 사람과 아이디어가 오가는 곳에서 새 일이 빠르게 붙는다.',
    여름: '여름 태생답게 밖으로 드러나고 경쟁이 있는 환경에서 의욕이 살아난다.',
    가을: '가을 태생답게 목표가 또렷하고 마무리가 중요한 일에서 성과가 깔끔하게 남는다.'
  };
  var TOP_STAT_LINE = {
    CHA: '사람을 상대하는 일, 첫인상이 중요한 일에서 강하다. 상담, 영업, 무대처럼 얼굴을 비추는 일이 잘 맞는다.',
    INT: '남들이 대충 넘기는 부분을 짚어낸다. 기획, 분석, 상담처럼 한 번 더 파고드는 일이 잘 맞는다.',
    AGI: '새 일을 벌이고 옮겨 다니는 데 거침이 없다. 이직, 외주, 여행처럼 변화가 많은 환경에서 앞서 나간다.',
    ATK: '앞에 세워 두면 믿음이 간다. 리더, 발표, 협상처럼 대표로 나서는 일이 어울린다.',
    LUK: '돈이 오가는 계산이 빠르다. 장사, 협상, 살림처럼 숫자를 챙기는 일에서 실력이 드러난다.',
    DEF: '버티는 힘이 남다르다. 오래 걸리는 프로젝트나 힘든 시기를 견디는 일에서 끝내 이긴다.'
  };
  var LOW_TIP = {
    CHA: '표정을 조금만 풀어도 반응이 달라진다. 첫인사에서 한마디 더 붙이는 습관을 들여라.',
    INT: '바로 단정하지 말고 하루 묵혔다가 답해라. 메모를 쓰면 놓치는 걸 줄일 수 있다.',
    AGI: '새 일은 작게라도 일단 시작하고, 일정에 마감을 적어 두면 움직임이 붙는다.',
    ATK: '큰 무대보다 소규모에서 말을 먼저 꺼내 보라. 발표 전에 소리 내어 한 번 읽으면 훨씬 낫다.',
    LUK: '용돈 장부와 자동이체 정리를 한 달에 한 번만 해도 새는 돈이 눈에 보인다.',
    DEF: '힘들 때 혼자 버티지 말고 사람을 불러라. 잠과 밥을 먼저 챙기면 회복이 빨라진다.'
  };
  var ELEM_TIPS = {
    목: ['아침에 창문 열고 10분 산책하기. 나무가 많은 길이면 더 좋다.', '책상에 초록 잎 화분 하나 두고, 주말마다 흙을 직접 만져 주기.'],
    화: ['점심때 밖에 나가 햇빛을 10분쯤 쬐기.', '따뜻한 차 한 잔 곁에 두고, 붉은색이나 주황색 소품 하나 들이기.'],
    토: ['세 끼 제때 먹고 밤 12시 전에 눕는 리듬 만들기.', '베이지색이나 노란색 소품을 들이고, 화분 흙을 직접 만져 보기.'],
    금: ['흰색, 회색, 은색 소품을 곁에 두고 옷장을 한 번 정리하기.', '숨을 길게 내쉬는 호흡을 5분씩, 잠들기 전에 하기.'],
    수: ['물 한 잔을 자주 마시고, 일주일에 한두 번 물가를 걷기.', '밤에 일기 세 줄 쓰기. 어두운 파랑이나 검정 소품도 좋다.']
  };
  var YEAR_BODY = {
    비겁: '어릴 때부터 내 고집이 또렷해서, 친구들 사이에서도 앞에 서는 편이었다.',
    식상: '어릴 때부터 말과 만들기로 재주를 보였다. 가만히 있는 걸 못 견뎠다.',
    재성: '어릴 때부터 현실감각이 빨라서, 용돈과 집안일을 먼저 챙겼다.',
    관성: '어릴 때부터 어른 말을 잘 듣고 규칙을 지켜서 주변의 기대를 받았다.',
    인성: '어릴 때부터 책과 혼자 노는 시간을 좋아했다. 생각이 깊은 아이였다.'
  };
  var MONTH_BODY = {
    비겁: '직장에서도 같은 편과 뭉칠 때 힘이 나고, 여럿이 함께 성과를 내는 일이 잘 맞는다.',
    식상: '직장에서도 내가 만든 걸로 평가받는 일이 잘 맞는다. 보고서, 발표, 기획처럼 보여 주는 일에서 앞선다.',
    재성: '직장에서도 성과와 숫자로 평가받는 일이 잘 맞는다. 영업이나 관리처럼 성과가 돈으로 이어지는 곳에서 강하다.',
    관성: '직장에서도 책임과 직급으로 인정받는다. 조직 안에서 기준을 세우고 관리하는 일이 잘 맞는다.',
    인성: '직장에서도 배우고 가르치는 일이 잘 맞는다. 연구, 교육, 기획처럼 파고드는 일에서 오래 간다.'
  };
  var DAY_BODY = {
    비겁: '배우자나 가까운 사람과는 친구처럼 편하게 지내지만, 주도권을 두고 다투면 서로 안 물러난다.',
    식상: '배우자에게 편하게 기대고, 집에서 밥상 얘기처럼 소소한 즐거움을 중요하게 여긴다.',
    재성: '배우자에게 알뜰하고 가정을 현실적으로 꾸려 간다. 돈 얘기를 편하게 꺼내는 사이가 좋다.',
    관성: '배우자에게 예의를 갖추고 집안 규칙을 잘 챙긴다. 다만 고개 숙이는 데 시간이 걸린다.',
    인성: '배우자도 혼자만의 시간이 필요하다는 걸 알아준다. 집에서 조용히 책을 읽는 시간을 좋아한다.'
  };
  var HOUR_BODY = {
    비겁: '나이가 들어서도 자기 일을 놓지 않고 계속 일한다.',
    식상: '나이가 들어서도 취미나 재주를 사람들 앞에 보여 주는 일이 이어진다.',
    재성: '나이가 들어서도 살림을 챙기고 돈을 굴리는 감각이 더 또렷해진다.',
    관성: '나이가 들어서도 책임을 맡고 사람을 이끄는 역할이 남는다.',
    인성: '나이가 들어서도 배우고 가르치는 일로 오래 활동한다.'
  };
  var WORK_MONEY = {
    비겁: ['일은 남이 시키는 것보다 내가 규칙을 정하는 일이 잘 맞는다. 혼자 움직일 때 속도가 나고, 내가 정할 권한이 없으면 금세 지친다.',
      '돈은 같이 벌기보다 내 손으로 챙길 때 남는다. 동업이나 공동 지출은 처음에 분담을 확실히 정해 둬야 뒤에 안 다툰다.'],
    식상: ['일은 머리보다 손이 먼저 움직인다. 기획하고 만들어서 보여 주는 일이면 지치지 않고 오래 한다.',
      '돈은 재주를 팔아 번 돈이 오래 남는다. 글, 영상, 수업, 수리처럼 기술이나 취향을 돈으로 바꾸는 일이 잘 맞는다.'],
    재성: ['일은 목표가 숫자로 보이면 몰입이 빠르다. 성과급, 수수료처럼 성과가 바로 돈이 되는 일에서 강하다.',
      '돈은 버는 것보다 새는 걸 먼저 막아야 모인다. 구독료, 자동이체, 카드 할부를 달마다 한 번씩 훑어라.'],
    관성: ['일은 맡은 범위를 또렷하게 받아야 성과가 난다. 책임과 권한이 분명한 직책에서 신뢰가 쌓인다.',
      '돈은 월급처럼 정해진 흐름이 안정적이다. 단타보다 모아서 목돈으로 묶는 방식이 잘 맞는다.'],
    인성: ['일은 준비가 끝났을 때 실력이 나온다. 자격증이나 공부처럼 증명이 쌓이는 일에서 강하다.',
      '돈은 급하게 쫓으면 안 모인다. 남보다 조금 늦어도 꼼꼼하게 계획한 게 오래 남는다.']
  };
  var BODYLINE = {
    1: '앞에 나서면 사람들이 따라온다. 일을 맡게 되면 끝까지 해낸다.',
    0: '아이디어는 많은데 마무리 단계에서 체력이 떨어진다. 마감 전에 잠과 밥을 먼저 챙겨야 한다.'
  };
  var LOVE_CONFLICT = {
    비겁: '다툴 때 지지 않으려고 해서 이겨도 손해다. 가까운 사람일수록 한 발 먼저 물러서는 게 낫다.',
    식상: '기분이 올라오면 말이 먼저 나간다. 말끝을 조금만 다듬어도 다툼이 절반으로 줄어든다.',
    재성: '일이 바쁘면 연애가 뒤로 밀린다. "바빠서"라고 말한 뒤에 안부를 한 줄 꼭 붙여라.',
    관성: '참다가 한 번에 터진다. 서운할 때 그때그때 말하는 연습이 필요하다.',
    인성: '서운해도 말 안 하고 속으로 쌓는다. 상대는 눈치를 못 채서 나만 더 서운해진다.'
  };
  var SHINSAL_LOVE = {
    dohwa: '도화 때문에 연애 기회는 많은데, 여러 사람을 동시에 챙기다 한 사람이 지칠 수 있다.',
    hongyeom: '홍염 때문에 감정 표현이 세다. 설렐 때보다 식은 뒤의 태도가 관계를 가른다.',
    wonjin: '원진이 걸려 있어 가까운 사람일수록 서운함이 크다. 말을 쌓아 두지 마라.',
    gwimun: '귀문 때문에 상대 기색을 지나치게 읽는다. 안 해도 될 생각으로 혼자 상처받는다.',
    baekho: '백호 때문에 화가 나면 말이 세게 나간다. 소리부터 낮추는 게 좋다.',
    gwaegang: '괴강 때문에 한 번 정하면 상대가 뭐라 해도 안 꺾인다. 양보할 한 가지는 미리 정해 둬라.',
    yeokma: '역마 때문에 한곳에 오래 못 있어서, 떨어져 사는 연애나 서로 자주 움직이는 관계가 오히려 잘 맞는다.',
    hwagae: '화개 때문에 혼자 있는 시간이 길어지면 연락이 뜸해진다. 먼저 안부를 보내는 습관이 필요하다.',
    cheoneul: '천을귀인 덕에 힘들 때마다 도와주는 사람이 있다. 그 사람들을 소홀히 하지 마라.',
    jangseong: '장성 때문에 관계에서도 앞에 서려고 해서, 상대가 조용히 지칠 수 있다.',
    munchang: '문창 때문에 좋았을 때는 글로 마음을 잘 표현하지만, 화나면 말 대신 문자로만 한다.'
  };
  var RELATE_COND = {
    목: '나를 존중하면서도 내 선택을 관리하려 하지 않는 사람. 각자 할 일이 뚜렷한 관계가 오래 간다.',
    화: '감정을 숨기지 않고 바로 말해 주는 사람. 내가 뜨거울 때 한 박자 차분하게 맞춰 주는 사람이 좋다.',
    토: '약속을 지키고 흔들리지 않는 사람. 신뢰가 한 번 쌓이면 좀처럼 안 바뀐다.',
    금: '말과 행동이 앞뒤가 같은 사람. 어물쩍 넘어가거나 변명을 늘어놓으면 바로 마음이 닫힌다.',
    수: '대화가 통하고 생각이 넓은 사람. 같이 읽고 상상할 거리가 있는 관계가 오래 간다.'
  };
  var RELATE_KEEP = {
    1: '곁에 사람을 오래 두려면 내가 먼저 약한 모습을 보여 줘야 한다. 끝까지 센 모습만 보이면 사람이 떠난다.',
    0: '곁에 사람을 오래 두려면 서로 혼자만의 시간을 허락해야 한다. 붙어 있으려 할수록 먼저 지친다.'
  };
  var TODAY_DO = {
    인성: '미뤄 둔 서류 하나, 답장 하나부터 끝내라. 오전에 책상 위만 10분 정리해도 머리가 맑아진다.',
    비겁: '혼자 정해야 할 일은 오전에 끝내고, 돈이나 역할을 나누는 얘기는 숫자를 적어서 꺼내라.',
    식상: '머릿속 아이디어를 세 줄로 적어서 하나 보내라. 오늘은 말보다 짧은 글이 잘 먹힌다.',
    재성: '구독료, 자동이체, 카드 내역을 한 번 훑어라. 안 쓰는 구독 한두 개를 지우면 기분이 좋아진다.',
    관성: '오늘 할 일 세 개만 적어라. 윗사람이 준 일은 마감과 범위를 글로 확인해 둬라.'
  };
  var TODAY_AVOID = {
    인성: '생각만 하다 하루를 보내지 마라. 밤늦게 혼자 곱씹지 말고 일찍 자라.',
    비겁: '지난 일로 자존심 싸움 하지 마라. 오늘 "내가 맞다"를 이기려 해 봐야 남는 게 없다.',
    식상: '감정이 실린 카톡을 그대로 보내지 마라. 초안을 쓰고 10분 뒤에 다시 읽어라.',
    재성: '충동구매, 큰 지출은 하루 미뤄라. 오늘은 새로 쓰기보다 새는 데를 막는 날이다.',
    관성: '남이 시킨 일까지 다 떠안지 마라. "그건 내 일이 아니다"를 부드럽게 말해라.'
  };
  var TODAY_WORD = {
    인성: '오늘은 안 하던 걸 다시 꺼내는 날.',
    비겁: '내 방식대로 밀되, 한 번은 남 말을 끝까지 들어라.',
    식상: '말보다 한 줄 글이 오늘의 무기다.',
    재성: '새는 돈부터 막아라. 오늘은 그게 돈 버는 일이다.',
    관성: '기준을 세우되, 나한테만은 한 칸 느슨하게.'
  };

  function deepReading(res, a, fortune) {
    var stats = computeStats(res, a);
    var ic = ilganCompat(res, a);
    var dm = DM_BANK[a.dayStem];
    var mi = MONTH_BRANCH_INDEX[a.monthBranch];
    var season = MONTH_SEASON[mi];
    var rows = stats.stats;
    var top = rows.slice().sort(function (x, y) { return y.value - x.value; })[0];
    var low = rows.slice().sort(function (x, y) { return x.value - y.value; })[0];
    var yang = a.dayStem % 2 === 0;
    var tag3 = a.strongBody ? (yang ? '직진형' : '뚝심형') : (yang ? '확산형' : '차분형');
    var tags = [dm.tag, GROUP_TAG[a.domGroup], tag3];
    var persona = [
      dm.line,
      STAT_WEAPON[top.key],
      GROUP_TIRED[a.domGroup],
      ENV[a.domGroup] + ' ' + SEASON_FIT[season]
    ];

    var shin = a.shinsal.map(function (it) {
      var d = SHINSAL_BY_ID[it.id];
      var where = it.hits.join(', ');
      var basis = d.basis.replace('{hit}', where).replace('{day}', a.dayKo)
        .replace('{dk}', STEM_HANJA[a.dayStem] + '(' + STEM_KO[a.dayStem] + ')');
      return { id: it.id, name: d.name, hanja: d.hanja, tagline: d.tagline, where: where, basis: basis, desc: d.desc, strong: d.strong, caution: d.caution };
    });

    function pillarPara(i, body) {
      var pl = res.pillars[i], p = pl.p;
      var tgS = i === 2 ? '일간' : a.tgStems[i];
      var tgB = a.tgBranches[i];
      var head = pl.label + ' ' + STEM_KO[p.stem] + BRANCH_KO[p.branch] + '(' + tgS + '·' + tgB + ')';
      return head + '\n' + body;      // 꼬리표 줄 + 바로 이어지는 이야기 (대시나 정의 문장 없이)
    }
    var pillarsParas = [
      pillarPara(0, YEAR_BODY[TG_GROUP[a.tgStems[0]]]),
      pillarPara(1, MONTH_BODY[TG_GROUP[a.tgStems[1]]]),
      pillarPara(2, DAY_BODY[TG_GROUP[a.tgBranches[2]]]),
      a.hasHour ? pillarPara(3, HOUR_BODY[TG_GROUP[a.tgStems[3]]])
        : '시주는 모름으로 남긴다. 후반 흐름은 아직 열려 있으니 지금 선택으로 만들어 가면 된다.'
    ];
    var workParas = [WORK_MONEY[a.domGroup][0], WORK_MONEY[a.domGroup][1], BODYLINE[a.strongBody ? 1 : 0]];
    var loveParas = [dm.love, LOVE_CONFLICT[a.domGroup]];
    for (var si = 0; si < a.shinsal.length; si++) {
      var sl = SHINSAL_LOVE[a.shinsal[si].id];
      if (sl) { loveParas.push(sl); break; }
    }
    var relateParas = [RELATE_COND[a.primary], RELATE_KEEP[a.strongBody ? 1 : 0]];

    var g0 = ic.good[0], b0 = ic.bad[0];
    var ilgan = {
      meKo: ic.meKo, goodNames: ic.good.map(function (x) { return x.ko; }).join(' · '), badNames: ic.bad.map(function (x) { return x.ko; }).join(' · '),
      goodList: ic.good.map(function (x) { return { ko: x.ko, hanja: x.hanja, rel: x.rel, score: x.score, basis: ILGAN_BASIS[x.rel] }; }),
      badList: ic.bad.map(function (x) { return { ko: x.ko, hanja: x.hanja, rel: x.rel, score: x.score, basis: ILGAN_BASIS[x.rel] }; }),
      good: { ko: g0.ko, hanja: g0.hanja, text: g0.reason }, bad: { ko: b0.ko, hanja: b0.hanja, text: b0.reason },
      summary: ic.lines[ic.lines.length - 1]
    };
    var f = fortune || {};
    var grp = f.tenGodGroup || '식상';
    var today = {
      ko: f.todayKo || '', score: f.score || 0, tg: f.tenGod || '', grp: grp,
      scoreLine: (f.score || 0) + '점 · ' + (f.tenGod || '') + ' · ' + grp + '의 날',
      doIt: TODAY_DO[grp], avoid: TODAY_AVOID[grp], word: TODAY_WORD[grp], relKey: f.relKey || null, relLine: f.relLine || ''
    };
    return {
      persona: { kicker: stats.title, title: dm.image, tags: tags, paras: persona },
      shinsal: shin,
      stats: {
        rows: rows, total: stats.total, grade: stats.grade,
        top: { key: top.key, label: top.label, value: top.value, line: TOP_STAT_LINE[top.key] },
        low: { key: low.key, label: low.label, value: low.value, line: LOW_TIP[low.key] },
        elem: a.primary, elemHan: ELEM_HAN[a.primary], tips: ELEM_TIPS[a.primary]
      },
      pillars: {
        title: pillarMark(res),
        sections: [
          { head: '타고난 네 글자', paras: pillarsParas },
          { head: '일·돈 버는 방식', paras: workParas },
          { head: '연애할 때, 부딪힐 때', paras: loveParas },
          { head: '오래 보는 사이', paras: relateParas }
        ]
      },
      ilgan: ilgan,
      today: today
    };
  }


  /* =========================================================
     SKY6 · 오늘의 주제별 운세(재물운 · 직장운 · 연애·대인관계) + 10년 인생 그래프(대운)
     ========================================================= */
  function fillTpl(s, map) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return map[k] !== undefined ? map[k] : m; }); }
  function yearPillarOf(year) { return { stem: ((year - 4) % 10 + 10) % 10, branch: ((year - 4) % 12 + 12) % 12 }; }
  function sexaIdx(stem, branch) { for (var i = 0; i < 60; i++) if (i % 10 === stem && i % 12 === branch) return i; return 0; }
  function branchRelList(a, b) {
    var out = [];
    if (a === b) return out;
    if (YUKHAP[a] === b) out.push('육합');
    if (samhapWith(a, b)) out.push('반합');
    if (CHUNG[a] === b) out.push('충');
    if (WONJIN[a] === b) out.push('원진');
    if (PA[a] === b) out.push('파');
    for (var i = 0; i < HYEONG_SETS.length; i++) if (HYEONG_SETS[i].indexOf(a) >= 0 && HYEONG_SETS[i].indexOf(b) >= 0) { out.push('형'); break; }
    return out;
  }
  function isYangStem(s) { return s % 2 === 0; }   // 갑·병·무·경·임

  /* ---------- 오늘 주제별 점수 ---------- */
  function clampScore(v) { return Math.max(42, Math.min(98, Math.round(v))); }

  var W_TITLE = {
    재성: ['들어오는 돈을 세는 날', '돈이 눈에 또렷해지는 날'],
    식상: ['재주가 돈으로 이어지는 날', '만든 것이 값이 되는 날'],
    관성: ['새는 돈을 틀어막는 날', '숫자를 맞춰 보는 날'],
    인성: ['쓰기보다 아껴 둘 날', '미뤄 둔 계산을 꺼내는 날'],
    비겁: ['지갑이 열리기 쉬운 날', '지출을 한 번 더 보는 날']
  };
  var W_HEAD = {
    재성: '오늘은 {tk} 일진이 들어와 돈의 감각이 또렷해진다. 어제는 지나쳤던 숫자가 눈에 들어오고, 어디에 얼마를 써야 하는지 금방 가려진다.',
    식상: '오늘은 {tk} 일진이 말과 손끝에 힘을 싣는다. 머릿속에만 두었던 재주를 밖으로 꺼내면 그게 그대로 값이 된다.',
    관성: '오늘은 {tk} 일진이 규칙과 기준을 세운다. 새로 벌이기보다 새는 돈을 막고, 내야 할 것과 받아야 할 것을 가려내기 좋다.',
    인성: '오늘은 {tk} 일진이 생각과 기록에 무게를 싣는다. 급하게 쓰기보다 계산기를 오래 두드릴수록 답이 깔끔하게 나온다.',
    비겁: '오늘은 {tk} 일진이 내 고집을 세운다. 같이 쓰는 돈이나 나눠 내는 몫에서 말이 어긋나기 쉬워, 지갑을 조금 단단히 쥐는 게 낫다.'
  };
  var W_BRANCH = {
    재성: '지지에도 재성이 함께해 오후로 갈수록 계산이 빨라진다.',
    식상: '지지에 식상이 함께해 누군가에게 보여 주거나 말로 꺼내는 일이 돈으로 이어진다.',
    관성: '지지에 관성이 함께해 정해진 기한과 금액을 지키는 태도가 신뢰를 만든다.',
    인성: '지지에 인성이 함께해 서류와 약관을 꼼꼼히 읽는 데서 이득이 나온다.',
    비겁: '지지에 비겁이 함께해 누군가와 나눠 쓰거나 함께 벌자는 말에 흔들리기 쉽다.'
  };
  var W_REL = {
    육합: '일지와 육합을 이뤄, 집안 살림이나 가까운 사람과 얽힌 돈이 부드럽게 풀린다.',
    반합: '일지와 반합을 이뤄, 미뤄 둔 거래나 정산이 사람을 통해 다시 돌아온다.',
    충: '일지와 충을 이뤄, 예상 못 한 지출이나 일정 변경이 생기기 쉽다. 여유분을 남겨 둬라.',
    원진: '일지와 원진이 걸려, 가까운 사람과 돈 얘기를 꺼내다 서운한 말이 오갈 수 있다.',
    파: '일지와 파가 걸려, 잡아 둔 일정이나 견적이 중간에 틀어지기 쉽다.',
    형: '일지와 형이 이뤄, 서로의 계산이 부딪히니 숫자를 글로 남겨 두는 게 좋다.'
  };
  var W_DO = {
    재성: '구독료, 자동이체, 카드 내역을 한 번 훑어라. 안 쓰는 내역 한두 개만 지워도 속이 시원하다.',
    식상: '재주를 파는 일을 하나 걸어라. 글, 사진, 수업, 손재주처럼 보여 줄 수 있는 걸 꺼내면 반응이 온다.',
    관성: '청구서와 날짜를 확인하고, 새는 돈의 구멍을 하나만 막아라.',
    인성: '약관과 영수증을 다시 읽어라. 미뤄 둔 정산 하나를 오전에 끝내면 마음이 가볍다.',
    비겁: '같이 쓰는 돈은 오늘 숫자를 적어서 말해라. 누가 얼마를 냈는지 종이에 남기면 뒤에 안 다툰다.'
  };
  var W_AVOID = {
    재성: '충동구매와 큰 지출은 하루만 미뤄라. 오늘 산 물건은 내일 보면 절반은 필요 없어 보인다.',
    식상: '완벽하게 다듬느라 올리지 못하는 일을 조심해라. 초안부터 내보내는 게 낫다.',
    관성: '남의 부탁을 떠안아 대신 내주는 일을 삼가라. 오늘은 내 몫의 계산부터 끝내라.',
    인성: '생각만 하다 하루를 넘기지 마라. 계산은 초안으로 끝내고 선택은 내일로 미뤄라.',
    비겁: '친구나 동료를 대신해 돈을 내주지 마라. 오늘은 내 지갑부터 챙겨라.'
  };

  var J_TITLE = {
    관성: ['맡은 일이 커지는 날', '기준을 세우는 날'],
    식상: ['만든 걸 보여 주는 날', '말과 손이 앞서는 날'],
    인성: ['미룬 서류를 꺼내는 날', '배운 걸 꺼내 쓰는 날'],
    비겁: ['내 방식이 먹히는 날', '앞에 서게 되는 날'],
    재성: ['성과가 숫자로 보이는 날', '일이 손에 잡히는 날']
  };
  var J_HEAD = {
    관성: '오늘은 {tk} 일진이 일의 기준을 세운다. 해야 할 일이 분명해지고, 누가 맡긴 일도 범위가 눈에 들어온다.',
    식상: '오늘은 {tk} 일진이 만들기와 표현에 힘을 싣는다. 기획서, 보고, 발표처럼 밖으로 꺼내는 일이 잘 풀린다.',
    인성: '오늘은 {tk} 일진이 배움과 회복에 무게를 싣는다. 밀어붙이기보다 읽고 다시 고치는 일에서 답이 나온다.',
    비겁: '오늘은 {tk} 일진이 내 주관을 세운다. 남이 뭐라 해도 내 방식대로 밀고 싶어지고, 동료와 힘을 합치면 몇 배로 커진다.',
    재성: '오늘은 {tk} 일진이 성과와 숫자를 앞에 둔다. 눈에 보이는 성과를 챙기기 좋아서, 오늘 마무리한 일은 바로 평가가 남는다.'
  };
  var J_BRANCH = {
    관성: '지지에 관성이 함께해 윗사람이나 일정의 압박이 더 커지지만, 그만큼 책임도 분명해진다.',
    식상: '지지에 식상이 함께해 오후로 갈수록 말이 잘 통하고 손이 빨리 움직인다.',
    인성: '지지에 인성이 함께해 누가 준 조언이나 자료에서 힌트를 얻는다.',
    비겁: '지지에 비겁이 함께해 동료와 뭉치거나 역할을 나누는 일이 생긴다.',
    재성: '지지에 재성이 함께해 오늘 애쓴 일이 성과나 보상으로 이어지기 쉽다.'
  };
  var J_REL = {
    육합: '일지와 육합을 이뤄, 같이 일하는 사람이나 거래처와 손이 잘 맞는다.',
    반합: '일지와 반합을 이뤄, 다른 사람을 통해 막힌 업무가 풀린다.',
    충: '일지와 충을 이뤄, 일정이 갑자기 바뀌거나 지시가 틀어지기 쉽다. 마감을 일찍 잡아라.',
    원진: '일지와 원진이 걸려, 가까운 동료의 말이 유난히 신경 쓰일 수 있다.',
    파: '일지와 파가 걸려, 약속한 일정이 어긋나기 쉬우니 확인 문자를 한 번 더 남겨라.',
    형: '일지와 형이 이뤄, 윗사람이나 동료와 고집이 부딪히기 쉽다.'
  };
  var J_DO = {
    관성: '오늘 할 일 세 개만 적어라. 윗사람이 맡긴 일은 마감과 범위를 글로 확인해 둬라.',
    식상: '머릿속 아이디어를 세 줄로 적어 하나 보내라. 오늘은 말보다 짧은 글이 잘 먹힌다.',
    인성: '미뤄 둔 서류 하나, 답장 하나부터 끝내라. 책상 위만 10분 치워도 머리가 맑아진다.',
    비겁: '혼자 정해야 할 일은 오전에 끝내고, 역할을 나누는 얘기는 숫자를 적어서 꺼내라.',
    재성: '오늘 마무리할 일을 하나만 정해 끝을 봐라. 성과를 숫자로 남겨 두면 보고가 쉬워진다.'
  };
  var J_AVOID = {
    관성: '남이 시킨 일까지 다 떠안지 마라. 안 되는 건 안 된다고 부드럽게 말해라.',
    식상: '감정이 실린 답장을 그대로 보내지 마라. 초안을 쓰고 10분 뒤에 다시 읽어라.',
    인성: '생각만 하다 하루를 넘기지 마라. 밤늦게 혼자 곱씹지 말고 일찍 자라.',
    비겁: '지난 일로 자존심 싸움 하지 마라. 오늘 "내가 맞다"를 이기려 해 봐야 남는 게 없다.',
    재성: '충동적으로 새 일을 벌이지 마라. 오늘은 벌여 둔 일을 닫는 게 먼저다.'
  };

  var L_HEAD = {
    식상: '오늘은 {tk} 일진이 표현에 힘을 싣는다. 마음에 둔 말이 있다면 오늘 꺼내는 게 훨씬 잘 먹힌다.',
    관성: '오늘은 {tk} 일진이 진지한 대화를 부른다. 가벼운 농담보다 한 번 더 진심을 보여 주는 게 통한다.',
    인성: '오늘은 {tk} 일진이 마음을 읽는 눈을 밝힌다. 상대의 빈말이 아닌 진심을 헤아리게 된다.',
    비겁: '오늘은 {tk} 일진이 내 생각을 세운다. 내 마음이 앞서고 상대 기분은 뒤로 밀리기 쉬워 조심해야 한다.',
    재성: '오늘은 {tk} 일진이 현실 감각을 깨운다. 설렘만큼이나 약속과 시간 같은 실제 조건이 눈에 들어온다.'
  };
  var L_TAIL = {
    식상: '짧게라도 먼저 안부를 보내라. 오늘 먼저 건넨 말이 관계의 온도를 올린다.',
    관성: '약속한 시간과 말을 정확히 지켜라. 오늘의 성실함이 신뢰를 한 칸 쌓는다.',
    인성: '상대 말을 끊지 말고 끝까지 들어라. 오늘은 들은 만큼 마음이 가까워진다.',
    비겁: '한 박자 멈추고 상대 얘기를 먼저 들어라. 오늘 내 고집이 관계를 멀게 만든다.',
    재성: '비용이나 일정처럼 눈에 보이는 걸 맞춰 두면 다툼이 줄어든다.'
  };
  var L_REL = {
    육합: '오늘 일진이 내 일지와 육합을 이뤄, 곁에 있는 사람과 마음이 나란히 맞춰진다. 고백이나 화해를 하기에도 좋은 날이다.',
    반합: '오늘 일진이 내 일지와 반합을 이뤄, 오래 끊겼던 연락이 사람을 통해 다시 이어진다.',
    충: '오늘 일진이 내 일지와 부딪힌다. 서운한 말이 튀어나오기 쉬우니 답장은 한 박자 늦게 보내라.',
    원진: '오늘 일진이 내 일지와 어긋난다. 가까운 사람의 한마디가 오래 남을 수 있으니 마음에 담아 두지 마라.',
    파: '오늘 일진이 내 일지와 틀어진다. 잡아 둔 약속이 흔들릴 수 있으니 시간을 여유 있게 잡아라.',
    형: '오늘 일진이 내 일지와 부딪힌다. 서로 고집이 세져 같은 말을 반복하게 된다. 한 번은 양보해라.'
  };
  var L_EXTRA = {
    hap: '천간합이 들어와 누구와도 말이 부드럽게 통한다. 첫인상이 오래 남는 날이다.',
    dohwa: '도화 글자가 들어와, 가만히 있어도 눈길이 먼저 꽂힌다. 새 인연이 붙기 쉬운 날이다.',
    hongyeom: '홍염이 함께해 표정과 목소리에 온도가 오른다. 설렘이 얼굴에 그대로 묻는다.'
  };

  var S_HEAD = {
    비겁: '오늘은 {tk} 일진이 사람과 사람을 붙여 준다. 동료나 친구가 먼저 다가오고, 같이 뭉치면 힘이 커진다.',
    식상: '오늘은 {tk} 일진이 말을 잘 통하게 한다. 모임이나 대화에서 내 한마디가 분위기를 바꾼다.',
    인성: '오늘은 {tk} 일진이 귀와 눈을 열어 준다. 윗사람이나 선배가 건네는 한마디가 큰 도움이 된다.',
    관성: '오늘은 {tk} 일진이 예의와 선을 또렷하게 만든다. 어른 앞에서는 조심스럽지만, 맡은 역할은 믿음을 준다.',
    재성: '오늘은 {tk} 일진이 현실적인 얘기를 꺼내게 한다. 사람과 만나 밥값이나 일정 같은 실제 이야기가 오간다.'
  };
  var S_TAIL = {
    비겁: '여럿이 어울리는 모임에서 한 번은 남 말을 끝까지 들어라. 오늘은 내 고집이 벽이 된다.',
    식상: '고맙다는 말도 서운하다는 말도 짧게 한 번에 전해라.',
    인성: '소식이 끊긴 사람에게 안부를 보내기 좋다. 다만 생각이 길어지면 연락을 미루게 되니 지금 문자를 보내라.',
    관성: '참는 역할이 되기 쉬운 날이다. 다 맞춰 주다 지치니 안 되는 건 안 된다고 말해라.',
    재성: '일 얘기로 사람이 서운해할 수 있다. 짧은 안부 한 통이면 금방 풀린다.'
  };

  function computeTodayTopics(res, a, fortune, now) {
    now = now || seoulNow();
    var f = fortune || computeFortune(res, a, now);
    var tp = dayPillar(now.y, now.m, now.d);
    var dayStem = a.dayStem, dayElem = STEM_ELEM[dayStem], dayBranch = a.dayBranch;
    var ts = tp.stem, tb = tp.branch;
    var tS = STEM_ELEM[ts], tB = BRANCH_ELEM[tb];
    var tg = tenGod(dayStem, ts), grp = TG_GROUP[tg];
    var btg = tenGod(dayStem, BRANCH_MAIN[tb]), bgrp = TG_GROUP[btg];
    var tk = STEM_KO[ts] + BRANCH_KO[tb] + '(' + STEM_HANJA[ts] + BRANCH_HANJA[tb] + ')';
    var rel = f.relKey || '';
    var seed = [now.key, dayStem, dayBranch, ts, tb].join('|');

    /* --- 재물운 --- */
    var wd = 0;
    var WGS = { 재성: 7, 식상: 4, 관성: 0, 인성: -1, 비겁: -5 };
    var WGB = { 재성: 5, 식상: 3, 관성: 0, 인성: 0, 비겁: -4 };
    wd += WGS[grp] + WGB[bgrp];
    if (tS === ELEM_CONQ[dayElem]) wd += 3;
    if (tB === ELEM_CONQ[dayElem]) wd += 2;
    if (rel === '충' || rel === '원진' || rel === '파') wd -= 3;
    else if (rel === '육합' || rel === '반합') wd += 1;
    var wealthScore = clampScore(f.score + wd);
    var wParas = [fillTpl(W_HEAD[grp], { tk: tk }), W_BRANCH[bgrp]];
    if (rel && W_REL[rel]) wParas.push(W_REL[rel]);
    var wTitle = pickDet(seed + '|wt', W_TITLE[grp]);
    var jaeT = a.tgCounts.편재 + a.tgCounts.정재;
    var wealth = {
      score: wealthScore, title: wTitle, tg: tg, grp: grp, bgrp: bgrp,
      paras: wParas, doIt: W_DO[grp], avoid: W_AVOID[grp],
      meta: '타고난 재성 편재 ' + a.tgCounts.편재 + ' · 정재 ' + a.tgCounts.정재
    };

    /* --- 직장운 --- */
    var jd = 0;
    var JGS = { 관성: 7, 식상: 4, 인성: 3, 재성: 2, 비겁: 0 };
    var JGB = { 관성: 5, 식상: 3, 인성: 2, 재성: 1, 비겁: -2 };
    jd += JGS[grp] + JGB[bgrp];
    if (rel === '충' || rel === '형') jd -= 3;
    else if (rel === '육합' || rel === '반합') jd += 2;
    var workScore = clampScore(f.score + jd);
    var jParas = [fillTpl(J_HEAD[grp], { tk: tk }), J_BRANCH[bgrp]];
    if (rel && J_REL[rel]) jParas.push(J_REL[rel]);
    var work = {
      score: workScore, title: pickDet(seed + '|jt', J_TITLE[grp]), tg: tg, grp: grp, bgrp: bgrp,
      paras: jParas, doIt: J_DO[grp], avoid: J_AVOID[grp],
      meta: '타고난 관성 ' + a.groupCounts.관성 + ' · 식상 ' + a.groupCounts.식상 + ' · 인성 ' + a.groupCounts.인성
    };

    /* --- 연애운 --- */
    var ld = 0, lEx = [];
    var hapHit = (STEM_HAP[dayStem] === ts);
    var dohwaHit = (tb === DOHWA_T[SAM_GROUP[dayBranch]] || tb === DOHWA_T[SAM_GROUP[a.branches[0]]]);
    var hongHit = (tb === HONGYEOM[dayStem]);
    if (hapHit) { ld += 7; lEx.push(L_EXTRA.hap); }
    if (dohwaHit) { ld += 6; lEx.push(L_EXTRA.dohwa); }
    if (hongHit) { ld += 5; lEx.push(L_EXTRA.hongyeom); }
    if (rel === '육합') ld += 6; else if (rel === '반합') ld += 5; else if (rel === '충') ld -= 6;
    else if (rel === '원진') ld -= 5; else if (rel === '파') ld -= 3; else if (rel === '형') ld -= 2;
    if (grp === '식상') ld += 2; else if (grp === '관성') ld += 1; else if (grp === '비겁') ld += 1;
    if (bgrp === '식상') ld += 1;
    var loveScore = clampScore(f.score + ld);
    var lParas = [fillTpl(L_HEAD[grp], { tk: tk })];
    for (var le = 0; le < lEx.length; le++) lParas.push(lEx[le]);
    if (rel && L_REL[rel]) lParas.push(L_REL[rel]);
    lParas.push(L_TAIL[grp]);
    var loveTitle;
    if (hapHit) loveTitle = '마음이 먼저 통하는 날';
    else if (dohwaHit || hongHit) loveTitle = '눈길이 먼저 꽂히는 날';
    else if (rel === '육합' || rel === '반합') loveTitle = '마음이 나란히 맞춰지는 날';
    else if (rel === '충' || rel === '원진') loveTitle = '한 박자 늦춰 말할 날';
    else if (grp === '식상') loveTitle = '표현이 통하는 날';
    else if (grp === '관성') loveTitle = '진지한 얘기가 오가는 날';
    else if (grp === '비겁') loveTitle = '어울리는 사이가 넓어지는 날';
    else if (grp === '재성') loveTitle = '현실적인 얘기가 설렘을 타는 날';
    else loveTitle = '마음을 읽고 돌아보는 날';
    var love = { score: loveScore, title: loveTitle, tg: tg, grp: grp, paras: lParas, rel: rel };

    /* --- 대인관계 --- */
    var sd = 0, sEx = [];
    var SGS = { 비겁: 6, 식상: 4, 인성: 3, 관성: 0, 재성: -1 };
    var SGB = { 비겁: 4, 식상: 2, 인성: 2, 관성: 0, 재성: -1 };
    sd += SGS[grp] + SGB[bgrp];
    var guiin = (CHEONEUL[dayStem] || []).indexOf(tb) >= 0;
    if (guiin) { sd += 5; sEx.push('오늘 일진이 내 천을귀인 글자라, 막힌 일이 있으면 누군가 먼저 손을 내민다.'); }
    var hitCnt = { 육합: 0, 반합: 0, 충: 0, 원진: 0, 파: 0, 형: 0 };
    for (var bi = 0; bi < a.branches.length; bi++) {
      var rl = branchRelList(tb, a.branches[bi]);
      for (var ri = 0; ri < rl.length; ri++) hitCnt[rl[ri]] += 1;
    }
    if (hitCnt.육합 + hitCnt.반합 > 0) { sd += 2 * (hitCnt.육합 + hitCnt.반합); sEx.push('오늘 일진이 내 사주 지지와 합을 이뤄, 누군가와 손이 잘 맞는다.'); }
    if (hitCnt.충 > 0) { sd -= 2 * hitCnt.충; sEx.push('오늘 일진이 내 지지와 부딪혀, 약속이나 말이 틀어지기 쉽다.'); }
    if (hitCnt.원진 > 0) { sd -= 2 * hitCnt.원진; sEx.push('원진이 걸려 가까운 사이일수록 서운한 말이 오간다.'); }
    if (hitCnt.파 + hitCnt.형 > 0) { sd -= 1; sEx.push('크게 부딪히는 날은 아니지만, 말이 앞서면 오해를 살 수 있다.'); }
    var socialScore = clampScore(f.score + sd);
    var sParas = [fillTpl(S_HEAD[grp], { tk: tk })];
    for (var se = 0; se < sEx.length; se++) sParas.push(sEx[se]);
    sParas.push(S_TAIL[grp]);
    var social = { score: socialScore, paras: sParas, guiin: guiin };

    return { tick: now.key, todayKo: f.todayKo, todayHan: f.todayHan, tg: tg, grp: grp, btg: btg, bgrp: bgrp, rel: rel,
      wealth: wealth, work: work, love: love, social: social };
  }

  /* ---------- 10년 인생 그래프 · 대운 ---------- */
  var DAEUN_N = 8;
  var GROUP_WORD = { 비겁: '주관', 식상: '표현', 재성: '재물', 관성: '일과 책임', 인성: '배움' };
  var DAEUN_GROUP_TEXT = {
    비겁: [
      '{tg}이 이끄는 10년이다. 내 이름을 걸고 정해야 할 일이 늘고, 남에게 맞춰 주던 시간이 줄어든다. 같은 편과 뭉치면 몇 배로 세지지만, 몫을 나누는 순간에 서운함이 먼저 올라온다.',
      '{tg}이 들어오는 10년이다. 내 고집이 또렷해지고 내 방식대로 밀어붙이는 일이 많아진다. 동료나 형제와 힘을 합치면 큰일을 해내지만, 자존심 싸움으로 시간을 흘려보내지 않게 조심해라.'
    ],
    식상: [
      '{tg}이 이끄는 10년이다. 머릿속에만 담아 두면 답이 안 나오고, 말하고 쓰고 만들어서 밖으로 꺼내야 길이 열린다. 손이 바쁠수록 기분이 좋아지고, 내가 만든 것을 사람들이 알아보는 일이 생긴다.',
      '{tg}이 들어오는 10년이다. 재주를 피우고 보여 주는 기회가 잇달아 온다. 다만 밖으로 많이 꺼낸 날일수록 속이 허해지니, 혼자 아무것도 안 하는 시간을 따로 두어야 오래 간다.'
    ],
    재성: [
      '{tg}이 이끄는 10년이다. 현실 감각이 또렷해지고, 숫자로 확인되는 성과를 쥐는 일이 많아진다. 벌이는 것보다 모으고 굴리는 데 눈이 밝아지는 시기다.',
      '{tg}이 들어오는 10년이다. 돈과 일, 사람 사이의 실제 조건이 앞에 놓인다. 기회가 보이면 계산이 먼저 끝나지만, 욕심이 앞서면 몸이 먼저 지친다.'
    ],
    관성: [
      '{tg}이 이끄는 10년이다. 맡는 일이 커지고 이름이 따라붙는다. 기준과 책임이 분명해져 주변이 믿고 맡기지만, 그만큼 스스로에게 엄격해진다.',
      '{tg}이 들어오는 10년이다. 해야 할 일과 지켜야 할 선이 또렷해진다. 조직이나 윗사람과의 일이 늘고, 그 안에서 신뢰를 쌓으면 오래 남는다.'
    ],
    인성: [
      '{tg}이 이끄는 10년이다. 배우고 헤아리는 시간이 길어진다. 새로 벌이기보다 자격, 공부, 기록처럼 나를 쌓는 일에서 힘이 나고, 어려울 때 도와주는 사람도 생긴다.',
      '{tg}이 들어오는 10년이다. 한번 이해한 것을 오래 기억하게 되고, 남 얘기를 잘 들어 주게 된다. 다만 생각이 길어지면 발이 먼저 멈추니 작게라도 움직여야 한다.'
    ]
  };
  var DAEUN_REL_LINE = {
    육합: '일지와 육합을 이뤄, 가까운 사람이나 짝을 통해 일이 부드럽게 풀린다.',
    반합: '일지와 반합을 이뤄, 멀리 있던 인연이나 미뤄 둔 일이 다시 이어진다.',
    충: '일지와 충을 이뤄, 사는 곳이나 가까운 관계에 큰 변화가 생기기 쉽다.',
    원진: '일지와 원진이 걸려, 가까운 사람과 서운한 일이 생기면 그때그때 말로 풀어라.',
    파: '일지와 파가 걸려, 잡아 둔 계획이 중간에 틀어지기 쉬우니 길을 둘로 나눠 둬라.',
    형: '일지와 형을 이뤄, 서로 고집이 부딪히니 한 번은 접는 연습이 필요하다.'
  };
  var REL_PTS = { 'gen-me': 6, 'me-conq': 3, 'gen-out': 4, 'same': 0, 'conq-me': -5 };
  var GRP_PTS_STRONG = { 비겁: -3, 식상: 6, 재성: 7, 관성: 2, 인성: -2 };
  var GRP_PTS_WEAK = { 비겁: 5, 식상: 2, 재성: -2, 관성: 1, 인성: 7 };
  var BR_PTS = { 육합: 6, 반합: 3, 충: -9, 원진: -5, 파: -4, 형: -3 };

  function scorePillar(stem, branch, res, a) {
    var dE = STEM_ELEM[a.dayStem];
    var ts = STEM_ELEM[stem], bs = BRANCH_ELEM[branch];
    var s = 50;
    s += REL_PTS[elemRelation(ts, dE)] || 0;
    var g = TG_GROUP[tenGod(a.dayStem, stem)];
    s += (a.strongBody ? GRP_PTS_STRONG : GRP_PTS_WEAK)[g] || 0;
    if (res.weak.indexOf(ts) >= 0) s += 7;
    if (res.weak.indexOf(bs) >= 0) s += 7;
    if (res.strong.indexOf(ts) >= 0) s -= 3;
    if (res.strong.indexOf(bs) >= 0) s -= 2;
    var rels = branchRelList(a.dayBranch, branch);
    for (var i = 0; i < rels.length; i++) s += BR_PTS[rels[i]] || 0;
    if (a.dayBranch === branch) s -= 2;
    var relsM = branchRelList(a.monthBranch, branch);
    for (var j = 0; j < relsM.length; j++) s += Math.round((BR_PTS[relsM[j]] || 0) * 0.4);
    return clamp(Math.round(s), 32, 96);
  }
  function daeunBranchLine(branch, res, a, rel) {
    var be = BRANCH_ELEM[branch], han = ELEM_HAN[be];
    var iEun = hasBatchim(be) ? '이' : '가';
    var out;
    if (res.weak.indexOf(be) >= 0) out = '지지의 ' + be + '(' + han + ')' + iEun + ' 평소 아쉬웠던 부분을 채워 주어 숨통이 틔는 10년이다.';
    else if (res.strong.indexOf(be) >= 0) out = '지지의 ' + be + '(' + han + ')' + iEun + ' 이미 넘치는 오행이라, 욕심을 내면 몸과 마음이 먼저 지친다.';
    else out = '지지의 ' + be + '(' + han + ')' + iEun + ' 무리 없이 들어와, 하던 일을 꾸준히 이어 가기 좋다.';
    if (rel && DAEUN_REL_LINE[rel]) out += ' ' + DAEUN_REL_LINE[rel];
    return out;
  }
  function daeunReading(res, a, profile, gender, curYear) {
    gender = gender === 'male' ? 'male' : 'female';
    curYear = curYear || 2027;
    var birthY = profile ? +String(profile.date).slice(0, 4) : res.y;
    var hour = (profile && profile.hour !== null && profile.hour !== undefined && profile.hour !== '') ? +profile.hour : 12;
    var birthJD = jdOfUTC(birthY, res.m, res.d, hour, 0) - 9 / 24;
    var terms = [];
    for (var yy = birthY - 1; yy <= birthY + 1; yy++) for (var k = 0; k < 12; k++) terms.push(termJD(yy, k));
    terms.sort(function (x, y) { return x - y; });
    var prev = terms[0], next = terms[terms.length - 1];
    for (var i = 0; i < terms.length; i++) {
      if (terms[i] <= birthJD) prev = terms[i];
      if (terms[i] > birthJD) { next = terms[i]; break; }
    }
    var dir = (isYangStem(res.pillars[0].p.stem) === (gender === 'male')) ? 'forward' : 'backward';
    var days = dir === 'forward' ? (next - birthJD) : (birthJD - prev);
    var totalMonths = Math.max(1, Math.round(days * 4));
    var startYears = Math.floor(totalMonths / 12), startMonths = totalMonths % 12;
    var mp = res.pillars[1].p;
    var mIdx = sexaIdx(mp.stem, mp.branch);
    var list = [];
    for (var n = 1; n <= DAEUN_N; n++) {
      var idx = dir === 'forward' ? (mIdx + n) % 60 : (mIdx - n + 600) % 60;
      var stem = idx % 10, branch = idx % 12;
      var startAge = startYears + (n - 1) * 10;
      var startYear = birthY + startAge;
      var ko = STEM_KO[stem] + BRANCH_KO[branch], hanja = STEM_HANJA[stem] + BRANCH_HANJA[branch];
      var tg = tenGod(a.dayStem, stem), grp = TG_GROUP[tg];
      var score = scorePillar(stem, branch, res, a);
      var rels = branchRelList(a.dayBranch, branch);
      var rel = rels.length ? rels[0] : '';
      var seed = [profile ? profile.date : res.y, gender, n, ko].join('|');
      var text = fillTpl(pickDet(seed + '|ds', DAEUN_GROUP_TEXT[grp]), { tg: tg, ko: ko, age: startAge });
      text += ' ' + daeunBranchLine(branch, res, a, rel);
      list.push({ n: n, stem: stem, branch: branch, ko: ko, hanja: hanja, tg: tg, grp: grp,
        startAge: startAge, endAge: startAge + 9, startYear: startYear, endYear: startYear + 9,
        score: score, rel: rel, text: text, headline: tg + ' · ' + GROUP_WORD[grp] });
    }
    var curIdx = 0;
    for (var q = 0; q < list.length; q++) if (curYear >= list[q].startYear && curYear <= list[q].endYear) curIdx = q;
    return { dir: dir, dirKo: dir === 'forward' ? '순행' : '역행', startYears: startYears, startMonths: startMonths,
      birthY: birthY, gender: gender, hourKnown: !!(profile && profile.hour !== null && profile.hour !== undefined && profile.hour !== ''), list: list, curIdx: curIdx };
  }

  var YEAR_FLOW_HEAD = {
    비겁: ['내 고집이 세지는 해. 내 이름으로 할 일을 정하기 좋다.', '동료와 힘을 합치기 좋은 해. 몫을 나눌 때는 글로 남겨라.'],
    식상: ['재주를 밖으로 꺼내기 좋은 해. 만들고 보여 주면 반응이 온다.', '말과 손이 바쁜 해. 미뤄 둔 기획을 꺼내라.'],
    재성: ['돈과 성과가 눈에 보이는 해. 숫자로 목표를 잡아라.', '현실 감각이 밝아지는 해. 새는 돈을 막기 좋다.'],
    관성: ['맡는 일과 책임이 커지는 해. 기준을 세우면 신뢰가 쌓인다.', '일과 이름이 따라붙는 해. 마감과 범위를 확인해라.'],
    인성: ['배우고 다시 챙기는 해. 공부와 자격이 힘이 된다.', '생각이 깊어지는 해. 미룬 서류를 꺼내기 좋다.']
  };
  var YEAR_FLOW_REL = {
    육합: '일지와 합을 이뤄 사람을 통해 풀린다.',
    반합: '일지와 반합을 이뤄 미뤄 둔 일이 이어진다.',
    충: '일지와 부딪혀 변화가 크니 서두르지 마라.',
    원진: '일지와 어긋나 가까운 사이에 서운함이 쌓인다.',
    파: '일지와 틀어져 일정이 흔들리기 쉽다.',
    형: '일지와 고집이 부딪히니 한 번은 양보해라.',
    same: '일지와 같은 글자가 겹쳐 그 일이 무거워진다.'
  };
  function yearFlow(res, a, decade, curYear) {
    var out = [];
    for (var k = 0; k < 10; k++) {
      var year = decade.startYear + k;
      var yp = yearPillarOf(year);
      var base = scorePillar(yp.stem, yp.branch, res, a);
      var score = clamp(Math.round(base * 0.72 + decade.score * 0.28), 30, 97);
      var tg = tenGod(a.dayStem, yp.stem), grp = TG_GROUP[tg];
      var rels = branchRelList(a.dayBranch, yp.branch);
      var rel = rels.length ? rels[0] : (yp.branch === a.dayBranch ? 'same' : '');
      var seed = [year, a.dayKo, decade.ko].join('|');
      var line = pickDet(seed + '|y', YEAR_FLOW_HEAD[grp]);
      if (rel && YEAR_FLOW_REL[rel]) line += ' ' + YEAR_FLOW_REL[rel];
      out.push({ year: year, stem: yp.stem, branch: yp.branch, ko: STEM_KO[yp.stem] + BRANCH_KO[yp.branch],
        hanja: STEM_HANJA[yp.stem] + BRANCH_HANJA[yp.branch], tg: tg, grp: grp, rel: rel, score: score, line: line, cur: year === curYear });
    }
    return out;
  }

  /* =========================================================
     SKY6 · 상세 운세 6종 리딩 (2027 신년운세 · 재물운 · 애정운 · 직장/사업운)
     ========================================================= */
  var POS_KO = ['년지', '월지', '일지', '시지'];
  function ida(w) { return w + (hasBatchim(w) ? '이다' : '다'); }

  var YEAR_TITLE = {
    비겁: '내 편을 세우는 해',
    식상: '재주를 꺼내 보이는 해',
    재성: '손에 쥐는 해',
    관성: '이름을 걸고 맡는 해',
    인성: '배우고 가다듬는 해'
  };
  var YEAR_HEAD = {
    비겁: [
      '2027년은 정미(丁未)의 해다. {ytg}이 연간으로 들어와 나를 세우는 힘이 강해진다. 남에게 맞춰 주던 것을 멈추고, 내 이름을 걸고 할 일을 골라 밀고 나가기 좋다.',
      '2027년은 정미(丁未)의 해다. {ytg}이 들어와 내 생각과 고집이 또렷해진다. 같은 편과 뭉치면 힘이 세지니, 나와 잘 맞는 사람을 곁에 두고 오래 가는 일을 만들어라.'
    ],
    식상: [
      '2027년은 정미(丁未)의 해다. {ytg}이 연간으로 들어와 밖으로 꺼내는 기회가 많아진다. 글, 말, 사진, 사업 아이디어처럼 내 손에서 나온 것들이 사람들 눈에 띄는 한 해다.',
      '2027년은 정미(丁未)의 해다. {ytg}이 들어와 말과 재주가 바쁘게 움직인다. 완벽하게 다듬느라 숨겨 두기보다, 거친 것이라도 먼저 꺼내 보여 줄 때 길이 열린다.'
    ],
    재성: [
      '2027년은 정미(丁未)의 해다. {ytg}이 연간으로 들어와 현실 감각과 성과에 눈이 밝아진다. 손에 쥐고 싶은 것이 생기고, 숫자로 확인되는 일이 올라온다.',
      '2027년은 정미(丁未)의 해다. {ytg}이 들어와 돈과 일의 실제 조건이 또렷해진다. 기회가 보이면 계산이 먼저 끝나니, 욕심보다 순서를 정해 차근차근 밟아라.'
    ],
    관성: [
      '2027년은 정미(丁未)의 해다. {ytg}이 연간으로 들어와 책임과 이름이 따라붙는다. 맡는 일이 늘고 주변에서 나를 먼저 찾는 한 해라 부담도 함께 커진다.',
      '2027년은 정미(丁未)의 해다. {ytg}이 들어와 해야 할 일과 지켜야 할 선이 분명해진다. 윗사람이나 조직과의 일이 늘지만, 맡은 범위를 지키면 신뢰가 오래 남는다.'
    ],
    인성: [
      '2027년은 정미(丁未)의 해다. {ytg}이 연간으로 들어와 배우고 다시 헤아리는 시간이 길어진다. 새로 벌이기보다 공부, 자격, 서류처럼 나를 쌓는 일이 잘 맞는다.',
      '2027년은 정미(丁未)의 해다. {ytg}이 들어와 생각이 깊어지고 한번 이해한 것을 오래 기억한다. 어려울 때 도와주는 사람이 나타나지만, 생각만 길어지면 발이 멈추니 작게라도 움직여라.'
    ]
  };
  var YEAR_BRANCH_LINE = {
    비겁: '연지의 십성은 {bda}. 가까운 동료나 형제 같은 사람과 어울릴 일이 늘고, 내 몫과 역할을 분명히 해 둘수록 편하다.',
    식상: '연지의 십성은 {bda}. 연간의 힘을 받아 말과 재주가 밖으로 잘 뻗는다. 만든 것을 기록으로 남겨 두면 다음 해에 자산이 된다.',
    재성: '연지의 십성은 {bda}. 연간의 뜻이 현실로 내려와 성과와 보상으로 이어지기 좋다. 숫자를 적어 두면 흐름이 눈에 보인다.',
    관성: '연지의 십성은 {bda}. 연간의 책임이 실제 일과 직책으로 이어진다. 맡은 일의 범위를 글로 남겨 두면 억울할 일이 줄어든다.',
    인성: '연지의 십성은 {bda}. 연간의 배움이 생활 속으로 스며들어, 공부하거나 기록하는 습관이 몸에 붙는다.'
  };
  var YEAR_REL_LINE = {
    육합: '{pos} {pb}({ph}){pwa} 육합을 이룬다. 사람을 통해 일이 부드럽게 풀리고, 약속이 잘 지켜지는 한 해다.',
    반합: '{pos} {pb}({ph}){pwa} 반합을 이룬다. 멀리 있던 인연이나 미뤄 둔 거래가 다시 이어진다.',
    충: '{pos} {pb}({ph}){pwa} 충을 이룬다. 그 부분에 기대 둔 계획이 흔들릴 수 있으니 길을 두 갈래로 준비해라.',
    원진: '{pos} {pb}({ph})와 원진이 걸린다. 가까운 사람 사이에 서운함이 쌓이기 쉬워 그때그때 말로 풀어라.',
    파: '{pos} {pb}({ph}){pwa} 파가 걸린다. 약속이나 일정이 중간에 틀어지기 쉬우니 여유를 남겨 둬라.',
    형: '{pos} {pb}({ph}){pwa} 형이 이뤄진다. 서로 고집이 부딪히니 한 번은 접는 연습이 필요하다.'
  };
  var YEAR_SAME_LINE = '{pos} {pb}({ph}){pwa} 같은 글자로 겹친다. 그 해의 일이 두 배로 무거워지니 하나를 내려놓고 골라서 해라.';
  var YEAR_DO = {
    비겁: '내 이름으로 할 일 하나를 정해 끝까지 해라. 동업이나 공동 지출은 처음에 몫을 글로 남겨 둬라.',
    식상: '만든 것을 하나라도 밖에 내보여라. 글, 사진, 짧은 영상처럼 손끝에서 나온 것을 꾸준히 올려라.',
    재성: '목표 하나를 숫자로 적어라. 줄이고 싶은 지출 한 가지를 정해 매달 확인해라.',
    관성: '맡은 일의 범위와 마감을 글로 남겨라. 책임지는 일 하나를 끝까지 해내면 신뢰가 오래 남는다.',
    인성: '자격증이나 공부처럼 증명이 남는 일을 하나 시작해라. 매일 20분이라도 꾸준히 하면 쌓인다.'
  };
  var YEAR_AVOID = {
    비겁: '남 따라 나선 큰 지출은 한 달만 미뤄라. 오늘의 기분으로 돈을 움직이면 뒤에 후회한다.',
    식상: '완벽해질 때까지 감춰 두지 마라. 거친 초안도 먼저 내놓아야 반응이 온다.',
    재성: '눈앞의 이익만 쫓다 큰 계획을 놓치지 마라. 빌린 돈으로 새로 벌이지 마라.',
    관성: '남의 일까지 다 떠안지 마라. 안 되는 부탁은 처음에 부드럽게 끊어라.',
    인성: '준비만 하다 한 해를 보내지 마라. 배운 것은 이번 달 안에 한 번 써먹어라.'
  };

  function yearReading(res, a, deep, year) {
    year = year || 2027;
    var yp = yearPillarOf(year);
    var ys = yp.stem, yb = yp.branch;
    var ytg = tenGod(a.dayStem, ys), ygrp = TG_GROUP[ytg];
    var btg = tenGod(a.dayStem, BRANCH_MAIN[yb]), bgrp = TG_GROUP[btg];
    var yKo = STEM_KO[ys] + BRANCH_KO[yb], yHan = STEM_HANJA[ys] + BRANCH_HANJA[yb];
    var ytk = yKo + '(' + yHan + ')';
    var seed = [year, a.dayKo, a.dayStem].join('|');
    var paras = [];
    paras.push(fillTpl(pickDet(seed + '|yh', YEAR_HEAD[ygrp]), { ytg: ytg }));
    // 지지 관계 (일지 → 월지 → 년지 → 시지 순으로 최대 두 개)
    var order = [2, 1, 0, 3].filter(function (i) { return i < res.pillars.length; });
    var relSents = [], used = {};
    for (var oi = 0; oi < order.length && relSents.length < 2; oi++) {
      var pi = order[oi], pb = res.pillars[pi].p.branch;
      var map = { pos: POS_KO[pi], pb: BRANCH_KO[pb], ph: BRANCH_HANJA[pb], pwa: hasBatchim(BRANCH_KO[pb]) ? '과' : '와' };
      if (pb === yb) { if (!used.same) { relSents.push(fillTpl(YEAR_SAME_LINE, map)); used.same = true; } continue; }
      var rels = branchRelList(yb, pb);
      for (var rj = 0; rj < rels.length && relSents.length < 2; rj++) {
        if (used[rels[rj]]) continue;
        used[rels[rj]] = true;
        relSents.push(fillTpl(pickDet(seed + '|yr' + rels[rj], [YEAR_REL_LINE[rels[rj]]]), map));
      }
    }
    var relText = relSents.length ? (year + '년 ' + BRANCH_KO[yb] + '(' + BRANCH_HANJA[yb] + ')' + (hasBatchim(BRANCH_KO[yb]) ? '이' : '가') + ' 내 ' + relSents.join(' '))
      : year + '년 ' + BRANCH_KO[yb] + '(' + BRANCH_HANJA[yb] + ')' + (hasBatchim(BRANCH_KO[yb]) ? '은' : '는') + ' 내 사주 지지와 크게 부딪히지 않아 한 해가 잔잔하게 지나간다. 꾸준히 하던 일을 이어 가기 좋다.';
    paras.push('해의 지지는 미(未)로 토(土)다. ' + relText);
    paras.push(fillTpl(YEAR_BRANCH_LINE[bgrp], { btg: btg, bda: ida(btg) }));
    // 부족 오행
    var tS = STEM_ELEM[ys], tB = BRANCH_ELEM[yb], wk = res.primary;
    var weakLine;
    if (res.weak.indexOf(tS) >= 0) weakLine = '부족한 ' + wk + '(' + ELEM_HAN[wk] + ')' + (hasBatchim(wk) ? '이' : '가') + ' 올해 천간으로 들어와, 평소 아쉬웠던 부분이 조금 채워진다.';
    else if (res.weak.indexOf(tB) >= 0) weakLine = '부족한 ' + wk + '(' + ELEM_HAN[wk] + ')' + (hasBatchim(wk) ? '이' : '가') + ' 올해 지지로 들어와, 평소 아쉬웠던 부분이 조금 채워진다.';
    else if (ELEM_GEN[tS] === wk || ELEM_GEN[tB] === wk) weakLine = '부족한 ' + wk + '(' + ELEM_HAN[wk] + ')' + (hasBatchim(wk) ? '을' : '를') + ' 올해의 ' + tS + '·' + tB + (hasBatchim(tB) ? '이' : '가') + ' 도와 간접으로 힘이 된다.';
    else weakLine = '부족한 ' + wk + '(' + ELEM_HAN[wk] + ')' + (hasBatchim(wk) ? '은' : '는') + ' 올해 크게 채워지지 않으니, 일상에서 따로 챙기는 게 좋다.';
    var score = clampScore(scorePillar(ys, yb, res, a));
    paras.push(weakLine + ' ' + ELEM_TIPS[wk][0]);
    return {
      year: year, ko: yKo, hanja: yHan, kicker: year + ' ' + yKo + '년 · ' + ytg, title: YEAR_TITLE[ygrp],
      score: score, paras: paras, doIt: YEAR_DO[ygrp], avoid: YEAR_AVOID[ygrp],
      chips: [['간지', ytk], ['연간 십성', ytg], ['연지 십성', btg], ['운세 점수', score + '점']]
    };
  }

  /* ---------- 재물운 (타고난 재물 구조) ---------- */
  var W_DETAIL_TITLE = {
    strong: ['돈이 눈에 먼저 들어오는 사주', '기회를 놓치지 않는 사주'],
    solid: ['성과를 손에 쥐는 사주', '현실을 잘 챙기는 사주'],
    one: ['한 우물에서 돈을 캐는 사주', '한 가지 재주로 버는 사주'],
    none: ['재주가 돈을 부르는 사주', '이름이 돈으로 바뀌는 사주']
  };
  var W_HOLD = {
    비겁: '내 이름으로 버는 돈이 오래 남는다. 공동 지출은 처음에 몫을 적어야 뒤에 안 다툰다.',
    식상: '재주를 팔아 번 돈이 오래 남는다. 하나의 기술이나 취향을 꾸준히 내보여라.',
    재성: '들어오는 돈을 세고 새는 곳을 막는 데 강하다. 통장을 몇 갈래로 나눠 두면 더 불어난다.',
    관성: '정해진 월급처럼 흐름이 안정적이다. 모아서 목돈으로 묶는 방식이 잘 맞는다.',
    인성: '꼼꼼하게 계획한 돈이 오래 남는다. 급하게 쫓으면 흩어지니 천천히 굴려라.'
  };
  var YEAR_MONEY = {
    재성: '2027년은 재성이 들어오는 해라 벌이의 기회가 눈에 보인다. 다만 욕심이 앞서면 새는 돈도 함께 커진다.',
    식상: '2027년은 식상이 들어오는 해라 재주와 아이디어가 돈으로 이어지기 좋다. 만든 것을 밖으로 꺼내 보여라.',
    비겁: '2027년은 비겁이 들어오는 해라 같이 나누는 돈이 늘기 쉽다. 공동 지출과 큰돈을 빌려주는 일은 조심해라.',
    관성: '2027년은 관성이 들어오는 해라 고정 수입과 안정된 흐름이 힘을 준다. 무리한 확장은 미뤄라.',
    인성: '2027년은 인성이 들어오는 해라 공부와 준비가 자산이 된다. 급한 지출보다 미래에 남는 곳에 써라.'
  };

  function wealthReading(res, a, stats) {
    var jae = a.groupCounts.재성, sik = a.groupCounts.식상, big = a.groupCounts.비겁, gwan = a.groupCounts.관성, inc = a.groupCounts.인성;
    var p = a.tgCounts.편재, j = a.tgCounts.정재;
    var cat = jae >= 3 ? 'strong' : (jae === 2 ? 'solid' : (jae === 1 ? 'one' : 'none'));
    var luk = null;
    for (var i = 0; i < stats.stats.length; i++) if (stats.stats[i].key === 'LUK') luk = stats.stats[i];
    var seed = [res.pillars[2].p.stem, res.pillars[2].p.branch, 'wealth'].join('|');
    var paras = [];
    var sJae;
    if (p > 0 && j > 0) sJae = '편재 ' + p + '개와 정재 ' + j + '개가 함께 있다. 크게 벌리는 방식과 꼼꼼하게 모으는 방식에 모두 손이 간다.';
    else if (p > 0) sJae = '편재가 ' + p + '개 있다. 한곳에 묶이기보다 크게 벌리고 넓게 쓰는 방식이 몸에 맞는다.';
    else if (j > 0) sJae = '정재가 ' + j + '개 있다. 들어오는 돈을 꼼꼼히 세고, 쓸 곳과 아낄 곳을 또렷하게 나눈다.';
    else sJae = '편재도 정재도 사주에 들어와 있지 않다. 대신 식상으로 뻗는 재주, 또는 관성으로 쌓이는 이름이 돈의 통로가 된다.';
    var lead;
    if (cat === 'strong') lead = '사주 안에 재성이 ' + jae + '개로 넉넉하다. 돈 냄새를 맡는 감각이 타고났고, 기회가 보이면 계산이 먼저 끝난다.';
    else if (cat === 'solid') lead = '사주 안에 재성이 ' + jae + '개로 단단하다. 큰 부자가 되기보다, 눈앞의 성과를 놓치지 않고 차곡차곡 쥐는 방식이 맞는다.';
    else if (cat === 'one') lead = '사주 안에 재성이 ' + jae + '개로 한 줄기다. 여러 곳에 손을 대기보다 한 우물을 깊게 파는 편이 돈이 모인다.';
    else lead = '사주 안에 재성이 드물다. 돈 자체를 쫓으면 오히려 멀어지는 구조라, 재주나 이름을 먼저 쌓는 편이 길다.';
    paras.push(lead + ' ' + sJae);
    var sSrc;
    if (sik > 0 && jae > 0) sSrc = '식상이 ' + sik + '개라 재주가 돈으로 이어지는 길이 열려 있다. 말, 글, 손재주처럼 밖으로 꺼내는 일이 곧 수입이 된다.';
    else if (sik === 0 && jae > 0) sSrc = '식상이 드물어 아이디어를 돈으로 바꾸기까지 손이 느리다. 머릿속에만 두지 말고 만든 것을 먼저 보여 줘라.';
    else if (jae === 0 && sik > 0) sSrc = '식상이 ' + sik + '개라 재주는 많은데, 그 재주를 값으로 바꿔 줄 통로를 스스로 만들어야 한다. 남이 안 해 준 것을 내가 시작하면 돈이 된다.';
    else sSrc = '식상과 재성이 모두 드물어 돈보다 배움이나 책임이 앞서는 사주다. 실력과 이름이 쌓이면 보상은 뒤따라온다.';
    paras.push(sSrc);
    var sLeak;
    if (big >= 2) sLeak = '비겁이 ' + big + '개로 많아 함께 나누거나 겁재에게 새는 돈이 생기기 쉽다. 동업, 대여, 보증은 종이에 적어 두는 습관이 필요하다.';
    else if (inc >= 2) sLeak = '인성이 ' + inc + '개로 많아 계획만 세우다 쓰지 못하는 일이 생긴다. 작은 금액부터 바로 움직이는 연습이 돈을 만든다.';
    else if (gwan >= 2) sLeak = '관성이 ' + gwan + '개로 많아 월급과 정해진 흐름처럼 안정적인 방식이 몸에 맞는다. 단타보다 모아서 목돈으로 묶어라.';
    else sLeak = '새는 돈을 막는 감각은 나쁘지 않다. 다만 기분이 좋을 때 지갑이 열리는 순간은 조심해라.';
    paras.push(sLeak);
    paras.push('돈을 모으는 방식: ' + W_HOLD[a.domGroup]);
    var yp = yearPillarOf(2027);
    paras.push(YEAR_MONEY[TG_GROUP[tenGod(a.dayStem, yp.stem)]]);
    return {
      kicker: '타고난 재물운', title: pickDet(seed, W_DETAIL_TITLE[cat]),
      score: luk ? luk.value : null, scoreLabel: luk ? ('재물 센스 ' + luk.value + '점 · ' + luk.grade) : '',
      paras: paras, lukLine: luk ? luk.line : '',
      chips: [['재성', '편재 ' + p + ' · 정재 ' + j], ['식상', String(sik)], ['비겁', String(big)], ['재물 센스', (luk ? luk.value : '-') + '점']]
    };
  }

  /* ---------- 애정운 ---------- */
  var LOVE_PALACE = {
    비겁: '배우자궁에 비견·겁재가 앉아 있다. 연인보다 친구처럼 편하게 지내는 사이가 잘 맞고, 주도권을 두고 다투면 서로 안 물러난다. 한 사람이 먼저 접는 연습이 관계를 오래 간다.',
    식상: '배우자궁에 식신·상관이 앉아 있다. 감정을 말과 표정으로 잘 표현하고, 집에서 소소한 즐거움을 중요하게 여긴다. 다만 기분이 올라오면 말이 먼저 나가니 한 박자 늦춰라.',
    재성: '배우자궁에 편재·정재가 앉아 있다. 알뜰하고 현실적으로 살림을 꾸려 가며, 돈 얘기를 편하게 꺼내는 사이가 좋다. 일이 바쁘면 연애가 뒤로 밀리니 안부를 챙겨라.',
    관성: '배우자궁에 편관·정관이 앉아 있다. 예의를 갖추고 집안 규칙을 잘 챙기며, 책임감 있는 사람에게 마음이 간다. 다만 참다가 한 번에 터지지 않게 그때그때 말해라.',
    인성: '배우자궁에 편인·정인이 앉아 있다. 서로 혼자만의 시간을 알아주는 편하고, 대화가 깊어야 마음이 열린다. 서운해도 말 안 하고 쌓아 두는 버릇만 고치면 오래 간다.'
  };
  var LOVE_TITLE = {
    비겁: '친구처럼 편한 사람에게 마음을 준다',
    식상: '표현이 통하는 사람에게 마음을 준다',
    재성: '살림을 함께 꾸리는 사람에게 마음을 준다',
    관성: '예의를 지키는 사람에게 마음을 준다',
    인성: '마음을 알아주는 사람에게 마음을 준다'
  };
  var LOVE_MEET = {
    비겁: '인연은 친구나 동료를 통해 가까워지는 곳에서 붙는다. 처음엔 편한 동료로 지내다 어느 순간 마음이 기울어진다.',
    식상: '인연은 내가 만든 것을 보여 주거나 말을 나누는 곳에서 붙는다. 좋아하는 일을 하다 만난 사람과 잘 통한다.',
    재성: '인연은 일이나 돈이 오가는 현실적인 곳에서 붙는다. 함께 목표를 맞춰 가는 사람과 오래 간다.',
    관성: '인연은 직장이나 모임처럼 규칙이 있는 곳에서 붙는다. 책임감 있는 모습에 마음이 먼저 간다.',
    인성: '인연은 배움이나 취미처럼 조용히 오래 머무는 곳에서 붙는다. 대화가 깊어질수록 마음이 열린다.'
  };
  var LOVE_2027 = {
    육합: '2027년 미(未)가 배우자궁과 육합을 이룬다. 약속이 깊어지거나 두 사람이 한 곳에 모이는 일이 생기기 좋은 해다.',
    반합: '2027년 미(未)가 배우자궁과 반합을 이뤄, 오래 끊겼던 인연이 다시 이어지기 좋다.',
    충: '2027년 미(未)가 배우자궁과 충을 이뤄, 다툼이나 큰 변화가 생기기 쉬우니 말을 아껴라.',
    원진: '2027년 미(未)가 배우자궁과 원진을 이뤄, 가까울수록 서운한 일이 생긴다. 그때그때 말로 풀어라.',
    파: '2027년 미(未)가 배우자궁과 파가 걸려, 약속이 중간에 흔들리기 쉬우니 시간을 여유 있게 잡아라.',
    형: '2027년 미(未)가 배우자궁과 형을 이뤄, 서로 고집이 부딪히니 한 번은 양보해라.',
    same: '2027년 미(未)가 배우자궁과 같은 글자로 겹친다. 나와 상대의 고집이 함께 세지니 한 번씩 양보하는 게 좋다.',
    none: '2027년 미(未)는 배우자궁과 크게 부딪히지 않아, 관계가 잔잔하게 이어진다. 꾸준한 안부가 약이 된다.'
  };

  function loveReading(res, a, stats, ic) {
    var dbTG = tenGod(a.dayStem, BRANCH_MAIN[a.dayBranch]);
    var dbGrp = TG_GROUP[dbTG];
    var dm = DM_BANK[a.dayStem];
    var paras = [];
    paras.push('일지 ' + BRANCH_KO[a.dayBranch] + '(' + BRANCH_HANJA[a.dayBranch] + ')' + (hasBatchim(BRANCH_KO[a.dayBranch]) ? '이' : '가') + ' 배우자궁이고, 그 안의 십성은 ' + ida(dbTG) + '. ' + LOVE_PALACE[dbGrp]);
    paras.push(dm.love);
    var good = ic.good.slice(0, 3).map(function (x) { return x.ko + '(' + ILGAN_BASIS[x.rel] + ')'; }).join(', ');
    paras.push('곁에 두면 편한 일간은 ' + good + '이다. 천간합으로 딱 붙는 인연이 가장 편하고, 나를 돕는 일간은 오래 가는 인연이 된다. ' + LOVE_MEET[a.domGroup]);
    var sh = a.shMap, extra = [];
    if (sh.dohwa) extra.push('도화가 있어 연애 기회는 많은데, 여러 사람을 동시에 챙기다 한 사람이 지칠 수 있다.');
    if (sh.hongyeom) extra.push('홍염이 있어 감정 표현이 세다. 설렐 때보다 식은 뒤의 태도가 관계를 가른다.');
    if (sh.wonjin) extra.push('원진이 걸려 있어 가까운 사람일수록 서운함이 크다. 말을 쌓아 두지 마라.');
    if (sh.gwimun) extra.push('귀문 때문에 상대 기색을 지나치게 읽는다. 안 해도 될 생각으로 혼자 상처받는다.');
    if (sh.baekho) extra.push('백호가 있어 화가 나면 말이 세게 나간다. 소리부터 낮추는 게 좋다.');
    if (!extra.length) extra.push('강하게 튀는 신살이 적어 관계가 잔잔하게 이어진다. 표현을 조금만 더 자주 하면 충분하다.');
    paras.push(extra.slice(0, 2).join(' ') + ' ' + RELATE_KEEP[a.strongBody ? 1 : 0]);
    var yp = yearPillarOf(2027);
    var rels = branchRelList(yp.branch, a.dayBranch);
    var rk = rels.length ? rels[0] : (yp.branch === a.dayBranch ? 'same' : 'none');
    paras.push(LOVE_2027[rk]);
    return {
      kicker: '타고난 애정운', title: LOVE_TITLE[dbGrp], score: null,
      paras: paras, meta: '배우자궁 ' + BRANCH_KO[a.dayBranch] + '(' + BRANCH_HANJA[a.dayBranch] + ') · ' + dbTG,
      chips: [['배우자궁', BRANCH_KO[a.dayBranch] + '(' + BRANCH_HANJA[a.dayBranch] + ')'], ['일지 십성', dbTG], ['2027 인연', rk === 'none' ? '잔잔함' : (rk === 'same' ? '겹침' : rk)]]
    };
  }

  /* ---------- 직장/사업운 ---------- */
  var CAREER_TITLE = {
    비겁: '내 이름을 걸고 하는 일',
    식상: '만들어서 보여 주는 일',
    재성: '성과가 숫자로 남는 일',
    관성: '기준을 세우고 맡는 일',
    인성: '배우고 파고드는 일'
  };
  var CAREER_SECOND = {
    비겁: '두 번째로 센 십성은 비겁이다. 같은 편과 뭉쳐 일할 때 힘이 나고, 동료와 역할을 나누면 속도가 붙는다.',
    식상: '두 번째로 센 십성은 식상이다. 내가 만든 것을 보여 주고 설명하는 일에서 재주가 드러난다.',
    재성: '두 번째로 센 십성은 재성이다. 성과가 숫자로 보이면 몰입이 빨라지고, 보상이 분명할수록 힘이 난다.',
    관성: '두 번째로 센 십성은 관성이다. 맡은 범위와 직책이 분명할수록 신뢰가 쌓이고 일이 매끄러워진다.',
    인성: '두 번째로 센 십성은 인성이다. 배우고 곱씹는 시간을 따로 두면 일의 질이 확 올라간다.'
  };
  var CAREER_MONEY = {
    비겁: '돈은 내 이름이 걸린 일에서 따른다. 동업보다 내가 정할 권한이 있을 때 재주가 돈이 된다.',
    식상: '돈은 재주를 팔아 번 돈이 오래 남는다. 기술이나 취향을 돈으로 바꾸는 일이 잘 맞는다.',
    재성: '돈은 성과가 바로 보상으로 이어지는 일에서 잘 모인다. 성과급, 수수료처럼 숫자가 분명한 일이 좋다.',
    관성: '돈은 월급처럼 정해진 흐름이 안정적이다. 단타보다 모아서 목돈으로 묶는 방식이 잘 맞는다.',
    인성: '돈은 증명이 쌓인 뒤에 따라온다. 자격이나 경력이 보이는 일에서 보상이 커진다.'
  };
  var YEAR_WORK = {
    관성: '2027년은 관성이 들어오는 해라 맡는 일이 늘고 책임이 커진다. 눈에 띄는 역할에서 신뢰를 얻기 좋다.',
    식상: '2027년은 식상이 들어오는 해라 내가 만든 것을 보여 주기 좋다. 이직이나 새 프로젝트를 꺼내기에도 알맞다.',
    재성: '2027년은 재성이 들어오는 해라 성과가 보상으로 이어지기 쉽다. 목표를 숫자로 잡아라.',
    인성: '2027년은 인성이 들어오는 해라 자격이나 공부가 일의 밑거름이 된다. 급한 이동보다 준비가 남는다.',
    비겁: '2027년은 비겁이 들어오는 해라 동료와 함께하거나 독립을 준비하기 좋다. 내 몫과 역할을 글로 남겨라.'
  };

  function careerReading(res, a, stats) {
    var g = a.groupCounts;
    var top = stats.topStat;
    var paras = [];
    paras.push(ENV[a.domGroup] + ' ' + TOP_STAT_LINE[top.key]);
    var own = g.식상 + g.재성 + g.비겁, org = g.관성 + g.인성;
    var modeLine;
    if (own > org) modeLine = '타고난 글자를 보면 조직에 묶이기보다 자기 이름으로 움직일 때 힘이 난다. 식상 ' + g.식상 + '개, 재성 ' + g.재성 + '개, 비겁 ' + g.비겁 + '개가 함께해 일을 벌이고 굴리는 데 강하다. 다만 혼자 다 짊어지려 하면 빨리 지치니, 돈과 일정은 종이에 남기는 습관이 필요하다.';
    else modeLine = '타고난 글자를 보면 역할과 규칙이 분명한 곳에서 실력이 난다. 관성 ' + g.관성 + '개, 인성 ' + g.인성 + '개가 함께해 조직 안에서 신뢰를 쌓고 맡은 범위를 넓혀 가는 방식이 잘 맞는다. 다만 윗사람 눈치를 보다 내 의견을 삼키지 마라.';
    paras.push(modeLine);
    if (a.second) paras.push(CAREER_SECOND[a.second]);
    paras.push('돈 버는 방식: ' + CAREER_MONEY[a.domGroup]);
    var yp = yearPillarOf(2027);
    paras.push(YEAR_WORK[TG_GROUP[tenGod(a.dayStem, yp.stem)]]);
    return {
      kicker: '타고난 직장 · 사업운', title: CAREER_TITLE[a.domGroup], score: null,
      paras: paras, meta: '가장 센 십성 ' + a.domGroup + (a.second ? ' · 그다음 ' + a.second : ''),
      chips: [['주 십성', a.domGroup], ['보조 십성', a.second || '-'], ['최고 스탯', top.label + ' ' + top.value], ['조직·독립', own > org ? '독립형' : '조직형']]
    };
  }

  /* =========================================================
     내보내기
     ========================================================= */
  var API = {
    STEM_KO: STEM_KO, STEM_HANJA: STEM_HANJA, STEM_ELEM: STEM_ELEM,
    BRANCH_KO: BRANCH_KO, BRANCH_HANJA: BRANCH_HANJA, BRANCH_ELEM: BRANCH_ELEM,
    ELEMS: ELEMS, ELEM_HAN: ELEM_HAN, ELEM_HEX: ELEM_HEX, ELEM_GEN: ELEM_GEN, ELEM_CONQ: ELEM_CONQ,
    SHINSAL_DEF: SHINSAL_DEF, SHINSAL_BY_ID: SHINSAL_BY_ID, DM_BANK: DM_BANK, GROUP_TEXT: GROUP_TEXT,
    STAT_DEF: STAT_DEF, TERM_NAME: TERM_NAME, MONTH_LINE: MONTH_LINE, MONTH_SEASON: MONTH_SEASON,
    termJD: termJD, solarMonth: solarMonth, jdOfUTC: jdOfUTC,
    calcSaju: calcSaju, analyze: analyze, computeFortune: computeFortune, computeStats: computeStats,
    tendencyText: tendencyText, ilganCompat: ilganCompat, ilganRelation: ilganRelation, ilganScore: ilganRelation, ILGAN_SCORE: ILGAN_SCORE, ILGAN_BASIS: ILGAN_BASIS, iljuCompat: iljuCompat, iljuBranch: iljuBranch, samhapWith: samhapWith, deepReading: deepReading,
    chartLine: chartLine, pillarLabel: pillarLabel, pillarHan: pillarHan, pillarMark: pillarMark,
    seoulNow: seoulNow, parseDateStr: parseDateStr, tenGod: tenGod, branchRel: branchRel,
    makeInvite: makeInvite, parseInvite: parseInvite, b64urlEnc: b64urlEnc, b64urlDec: b64urlDec,
    gradeFor: gradeFor, findForbidden: findForbidden, FORBIDDEN: FORBIDDEN,
    dayPillar: dayPillar, computeShinsal: computeShinsal,
    computeTodayTopics: computeTodayTopics, daeunReading: daeunReading, yearFlow: yearFlow, scorePillar: scorePillar,
    yearReading: yearReading, wealthReading: wealthReading, loveReading: loveReading, careerReading: careerReading,
    // 검증 케이스
    verify: function () {
      function run(y, m, d, hh, mm) {
        var r = calcSaju(y, m, d, hh, mm);
        var a = analyze(r);
        return {
          chart: r.pillars.map(function (pl) { return pillarLabel(pl.p); }).join(' '),
          chartHan: r.pillars.map(function (pl) { return pillarHan(pl.p); }).join(' '),
          shinsal: a.shinsal.map(function (s) { return s.id + 'x' + s.count; }),
          shinsalHits: a.shinsal.map(function (s) { return s.id + ': ' + s.hits.join(', '); }),
          monthTerm: r.monthTerm,
          stats: computeStats(r, a), group: a.domGroup, primary: a.primary, counts: r.counts
        };
      }
      return {
        c1: run(1987, 1, 10, 5, 40),
        c2: run(1987, 1, 6, 11, 35),
        boundary: {
          before: run(1987, 1, 6, 5, 0).chart,
          term: termJD(1987, 0)
        }
      };
    }
  };
  global.Nook9Saju = API;
})(typeof window !== 'undefined' ? window : globalThis);
