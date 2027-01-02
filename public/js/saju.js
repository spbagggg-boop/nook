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
  // 한글 이름(오행까지 붙인 읽기) — 본문에서 한자 괄호 대신 쓴다: 병화 · 신금 · 축토 …
  var STEM_FULL = ['갑목', '을목', '병화', '정화', '무토', '기토', '경금', '신금', '임수', '계수'];
  var BRANCH_FULL = ['자수', '축토', '인목', '묘목', '진토', '사화', '오화', '미토', '신금', '유금', '술토', '해수'];
  // 지장간(藏干) — [천간 인덱스, 일수] 여기·중기·본기 (인원용사 30일 배분)
  var HIDDEN = [
    [[8, 10], [9, 20]],              // 자(子): 임10 · 계20
    [[9, 9], [7, 3], [5, 18]],       // 축(丑): 계9 · 신3 · 기18
    [[4, 7], [2, 7], [0, 16]],       // 인(寅): 무7 · 병7 · 갑16
    [[0, 10], [1, 20]],              // 묘(卯): 갑10 · 을20
    [[1, 9], [9, 3], [4, 18]],       // 진(辰): 을9 · 계3 · 무18
    [[4, 7], [6, 7], [2, 16]],       // 사(巳): 무7 · 경7 · 병16
    [[2, 10], [5, 9], [3, 11]],      // 오(午): 병10 · 기9 · 정11
    [[3, 9], [1, 3], [5, 18]],       // 미(未): 정9 · 을3 · 기18
    [[4, 7], [8, 7], [6, 16]],       // 신(申): 무7 · 임7 · 경16
    [[6, 10], [7, 20]],              // 유(酉): 경10 · 신20
    [[7, 9], [3, 3], [4, 18]],       // 술(戌): 신9 · 정3 · 무18
    [[4, 7], [0, 7], [8, 16]]        // 해(亥): 무7 · 갑7 · 임16
  ];
  var HIDDEN_LABEL = ['여기', '중기', '본기'];
  // 글자마다 싣는 세력 가중 — 천간 10, 지지 30(지장간 일수대로 나눔)
  var STEM_W = [1.0, 1.1, 1.1, 0.9];   // 년간 · 월간 · 일간 · 시간
  var BR_W = [1.0, 1.8, 1.3, 0.9];     // 년지 · 월지 · 일지 · 시지 (월지는 계절이라 1.8배)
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
     천문 계산 · 24절기 절입 시각 (VSOP87D 지구 황경 + IAU1980 장동 + 광행차 + ΔT)
     · VSOP87D L항 가운데 1e-7 rad 이상 항만 남겼다 (태양 황경 오차 0.05″ 이내)
     · 대한민국 한국천문연구원 24기 입기 시각(1920~2100) 대조: 오차 수십 초 이내
     · 시각은 모두 한국 표준시(KST, UTC+9) 기준이며 진태양시 보정은 하지 않는다
     ========================================================= */
var VSOP_L = [[1.753470457,0,0,0.03341656456,4.669256804,6283.07585,0.00034894275,4.626102418,12566.1517,3.417571e-05,2.828865796,3.523118349,3.497056e-05,2.74411801,5753.384885,3.135896e-05,3.627670418,77713.77147,2.676218e-05,4.418083514,7860.419392,2.342687e-05,6.135162376,3930.209696,1.273166e-05,2.037096558,529.6909651,1.324292e-05,0.7424635635,11506.76977,9.01855e-06,2.045054435,26.2983198,1.199167e-05,1.109629443,1577.343542,8.57223e-06,3.50849157,398.1490034,7.79786e-06,1.178826521,5223.69392,9.9025e-06,5.232681296,5884.926847,7.53141e-06,2.533390538,5507.553239,5.05264e-06,4.582925631,18849.22755,4.92379e-06,4.205066399,775.5226113,3.56655e-06,2.919541169,0.0673103028,2.84125e-06,1.898690342,796.2980068,2.4281e-06,0.3448114091,5486.777843,3.17087e-06,5.849019522,11790.62909,2.71039e-06,0.3148860765,10977.0788,2.0616e-06,4.806466061,2544.31442,2.05385e-06,1.869478137,5573.142801,2.02261e-06,2.457677955,6069.776755,1.26184e-06,1.083026302,20.77539549,1.55516e-06,0.8330607381,213.2990954,1.15132e-06,0.6454491168,0.9803210682,1.02851e-06,0.6359984673,4694.002955,1.01724e-06,4.266798214,7.113547001,9.9206e-07,6.209929403,2146.165416,1.32212e-06,3.411182756,2942.463423,9.7607e-07,0.6810127227,155.4203994,8.5128e-07,1.29870743,6275.962303,7.4651e-07,1.755089162,5088.62884,1.01895e-06,0.9756922182,15720.83878,8.4711e-07,3.67080093,71430.69562,7.3547e-07,4.679265655,801.8209311,7.3874e-07,3.503194432,3154.687085,7.8756e-07,3.036983131,12036.46073,7.9637e-07,1.807913307,17260.15465,8.5803e-07,5.983226313,161000.6857,5.6963e-07,2.78430398,6286.598968,6.1148e-07,1.81839811,7084.896781,6.9627e-07,0.8329759697,9437.762935,5.6116e-07,4.386948808,14143.49524,6.2449e-07,3.977638806,8827.39027,5.1145e-07,0.283068645,5856.477659,5.5577e-07,3.470060091,6279.552732,4.1036e-07,5.368173514,8429.241266,5.1605e-07,1.33282747,1748.016413,5.1992e-07,0.1891494583,12139.55351,4.9e-07,0.4873506503,1194.44701,3.92e-07,6.16832995,10447.38784,3.5566e-07,1.775973147,6812.766815,3.677e-07,6.041338593,10213.28555,3.6596e-07,2.569552386,1059.38193,3.3291e-07,0.5930949946,17789.84562,3.5954e-07,1.708761119,2352.866154,4.0938e-07,2.398508817,19651.04848,3.0047e-07,2.739751239,1349.86741,3.0412e-07,0.4429446414,83996.84732,2.3663e-07,0.4847356776,8031.092263,2.3574e-07,2.0652772,3340.612427,2.1089e-07,4.148254641,951.7184063,2.4738e-07,0.2148476214,3.590428652,2.5352e-07,3.164709534,4690.479836,2.282e-07,5.22197888,4705.732308,2.1419e-07,1.425637355,16730.46369,2.1891e-07,5.555943026,553.5694028,1.7481e-07,4.560529004,135.06508,1.9925e-07,5.222084713,12168.0027,1.986e-07,5.774701677,6309.37417,2.03e-07,0.3713379295,283.8593189,1.4421e-07,4.193153325,242.728604,1.6225e-07,5.988377226,11769.85369,1.5077e-07,4.195671811,6256.77753,1.9124e-07,3.822199969,23581.25818,1.8888e-07,5.38626881,149854.4001,1.4346e-07,3.723550844,38.02767264,1.7898e-07,2.214907356,13367.97263,1.2054e-07,2.622295883,955.5997416,1.1287e-07,0.1773932809,4164.31199,1.3971e-07,4.4013814,6681.224853,1.3621e-07,1.889344714,7632.94326,1.2503e-07,1.130524122,5.522924307,1.0498e-07,5.359095187,1592.596014,1.0327e-07,6.199825661,6438.496249,1.2003e-07,1.003514567,632.7837393,1.0827e-07,0.3273452022,103.0927742,1.0005e-07,6.029149633,5746.271338,1.0523e-07,0.9387180551,11926.25441],[6283.319667,0,0,0.00206058863,2.678234556,6283.07585,4.30343e-05,2.635126504,12566.1517,4.25264e-06,1.590469807,3.523118349,1.08977e-06,2.96618002,1577.343542,9.3478e-07,2.592128354,18849.22755,1.19261e-06,5.795574878,26.2983198,7.2122e-07,1.138461582,529.6909651,6.7768e-07,1.874723048,398.1490034,6.7327e-07,4.409182352,5507.553239,5.9027e-07,2.887970385,5223.69392,5.5976e-07,2.174716803,155.4203994,4.5407e-07,0.3980307981,796.2980068,3.6369e-07,0.4662473984,775.5226113,2.8958e-07,2.647073839,7.113547001,1.9097e-07,1.846283326,5486.777843,2.0844e-07,5.341382751,0.9803210682,1.8508e-07,4.968551246,213.2990954,1.6233e-07,0.03216483047,2544.31442,1.7293e-07,2.991168649,6275.962303,1.5832e-07,1.430492853,2146.165416,1.4615e-07,1.205323663,10977.0788,1.1877e-07,3.258048156,5088.62884,1.1514e-07,2.075024182,4694.002955,1.2461e-07,2.834322855,1748.016413,1.1808e-07,5.273797905,1194.44701,1.0641e-07,0.766141992,553.5694028],[0.0005291887,0,0,8.719837e-05,1.072096652,6283.07585,3.09125e-06,0.8672881883,12566.1517,2.7339e-07,0.05297871691,3.523118349,1.6334e-07,5.18826691,26.2983198,1.5752e-07,3.684578894,155.4203994],[2.89226e-06,5.843841987,6283.07585,3.4955e-07,0,0,1.6819e-07,5.487669123,12566.1517],[1.14084e-06,3.141592654,0]];
var VSOP_R = [[1.000139888,0,0,0.01670699626,3.098463508,6283.07585,0.00013956023,3.055246096,12566.1517],[0.00103018608,1.107489696,6283.07585]];
var NUT_T = [[0,0,0,0,1,-171996,-174.2],[-2,0,0,2,2,-13187,-1.6],[0,0,0,2,2,-2274,-0.2],[0,0,0,0,2,2062,0.2],[0,1,0,0,0,1426,-3.4],[0,0,1,0,0,712,0.1],[-2,1,0,2,2,-517,1.2],[0,0,0,2,1,-386,-0.4],[0,0,1,2,2,-301,0],[-2,-1,0,2,2,217,-0.5],[-2,0,1,0,0,-158,0],[-2,0,0,2,1,129,0.1],[0,0,-1,2,2,123,0],[2,0,0,0,0,63,0],[0,0,1,0,1,63,0.1],[2,0,-1,2,2,-59,0],[0,0,-1,0,1,-58,-0.1],[0,0,1,2,1,-51,0],[-2,0,2,0,0,48,0],[0,0,-2,2,1,46,0],[2,0,0,2,2,-38,0],[0,0,2,2,2,-31,0],[0,0,2,0,0,29,0],[-2,0,1,2,2,29,0],[0,0,0,2,0,26,0],[-2,0,0,2,0,-22,0],[0,0,-1,2,1,21,0],[0,2,0,0,0,17,-0.1],[2,0,-1,0,1,16,0],[-2,2,0,2,2,-16,0.1],[0,1,0,0,1,-15,0],[-2,0,1,0,1,-13,0],[0,-1,0,0,1,-12,0],[0,0,2,-2,0,11,0],[2,0,-1,2,1,-10,0],[2,0,1,2,2,-8,0],[0,1,0,2,2,7,0],[-2,1,1,0,0,-7,0],[0,-1,0,2,2,-7,0],[2,0,0,2,1,-7,0],[2,0,1,0,0,6,0],[-2,0,2,2,2,6,0],[-2,0,1,2,1,6,0],[2,0,-2,0,1,-6,0],[2,0,0,0,1,-6,0]];
  var DELTA_T = [[1920, 21.2], [1925, 23.0], [1930, 24.0], [1935, 23.9], [1940, 24.3], [1945, 26.8], [1950, 29.1], [1955, 31.1], [1960, 33.1], [1965, 35.7],
    [1970, 40.2], [1975, 45.5], [1980, 50.5], [1985, 54.3], [1990, 56.9], [1995, 61.6], [2000, 63.8], [2005, 64.7], [2010, 66.1], [2015, 67.6],
    [2017, 68.6], [2020, 69.4], [2023, 69.2], [2030, 69.2], [2040, 70.0], [2050, 71.5], [2060, 73.5], [2070, 76.0], [2080, 79.0], [2100, 85.0]];
  function deltaTSeconds(year) {
    if (year <= DELTA_T[0][0]) return DELTA_T[0][1];
    for (var i = 0; i < DELTA_T.length - 1; i++) {
      if (year <= DELTA_T[i + 1][0]) {
        var a = DELTA_T[i], b = DELTA_T[i + 1];
        return a[1] + (b[1] - a[1]) * (year - a[0]) / (b[0] - a[0]);
      }
    }
    return DELTA_T[DELTA_T.length - 1][1];
  }
  function deltaTDays(year) { return deltaTSeconds(year) / 86400.0; }
  var DEG_RAD = Math.PI / 180;
  function vsopSum(series, tau) {
    var sum = 0;
    for (var i = series.length - 1; i >= 0; i--) {
      var row = series[i], a = 0;
      for (var j = row.length - 3; j >= 0; j -= 3) a += row[j] * Math.cos(row[j + 1] + row[j + 2] * tau);
      sum = sum * tau + a;
    }
    return sum;
  }
  function horner(t, c0, c1, c2, c3) { return c0 + t * (c1 + t * (c2 + t * c3)); }
  // IAU1980 장동(章動) 황경 보정(도) — Meeus Table 22.A 상위 45항
  function nutationLonDeg(T) {
    var D = horner(T, 297.85036, 445267.11148, -0.0019142, 1 / 189474) * DEG_RAD;
    var M = horner(T, 357.52772, 35999.05034, -0.0001603, -1 / 300000) * DEG_RAD;
    var Mp = horner(T, 134.96298, 477198.867398, 0.0086972, 1 / 56250) * DEG_RAD;
    var F = horner(T, 93.27191, 483202.017538, -0.0036825, 1 / 327270) * DEG_RAD;
    var Om = horner(T, 125.04452, -1934.136261, 0.0020708, 1 / 450000) * DEG_RAD;
    var sum = 0;
    for (var i = NUT_T.length - 1; i >= 0; i--) {
      var r = NUT_T[i];
      sum += Math.sin(r[0] * D + r[1] * M + r[2] * Mp + r[3] * F + r[4] * Om) * (r[5] + r[6] * T);
    }
    return sum * 0.0001 / 3600;
  }
  // 태양의 겉보기 지심 황경(도, 그 시각의 황도·춘분점 기준)
  function sunAppLong(jde) {
    var T = (jde - 2451545.0) / 36525.0;
    var tau = (jde - 2451545.0) / 365250.0;
    var L = vsopSum(VSOP_L, tau);
    var R = vsopSum(VSOP_R, tau);
    var lon = (((L / DEG_RAD + 180) % 360) + 360) % 360;
    lon -= 0.09033 / 3600;                       // 황도 좌표계 FK5 보정
    lon += nutationLonDeg(T);                    // 장동
    lon += (-20.4898 / 3600) / R;                // 연주 광행차
    return ((lon % 360) + 360) % 360;
  }
  // 그레고리력 → JD (입력은 UTC 기준 연·월·일·시·분)
  function jdOfUTC(y, m, d, h, mi) {
    var yy = y, mm = m;
    if (mm <= 2) { yy -= 1; mm += 12; }
    var A = Math.floor(yy / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + d + B - 1524.5 + ((h || 0) + (mi || 0) / 60) / 24;
  }
  // 12절(節): 달을 여는 절기. 소한부터 대설 순 (황경 도)
  var TERM_DEG = [285, 315, 345, 15, 45, 75, 105, 135, 165, 195, 225, 255];
  var TERM_NAME = ['소한', '입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설'];
  var TERM_BRANCH = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]; // 소한→축, 입춘→인 … 대설→자
  // 24기 전체 (입춘부터 순서대로, 황경 15° 간격)
  var TERM24_DEG = [315, 330, 345, 0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270, 285, 300];
  var TERM24_NAME = ['입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지', '소한', '대한'];
  var termCache = {};
  // 황경 deg에 태양이 닿는 순간 (UTC 기준 JD) — 뉴턴 반복으로 1e-8도까지 수렴
  function termByDeg(year, deg) {
    var key = year + ':' + deg;
    if (termCache[key] !== undefined) return termCache[key];
    var jd = jdOfUTC(year, 1, 1, 0, 0) + (((deg - 280) % 360 + 360) % 360) / 0.9856;
    for (var i = 0; i < 20; i++) {
      var lon = sunAppLong(jd + deltaTDays(year));
      var diff = ((deg - lon + 540) % 360) - 180;
      jd += diff / 0.98564736;
      if (Math.abs(diff) < 1e-8) break;
    }
    termCache[key] = jd;
    return jd;
  }
  function termJD(year, k) { return termByDeg(year, TERM_DEG[k]); }
  function term24JD(year, idx) { return termByDeg(year, TERM24_DEG[idx]); }
  // 절입 시각을 한국 표준시 문자열 'YYYY-MM-DD HH:MM:SS' 로 (검증·표시용)
  function jdToKSTString(jd) {
    var ms = (jd - 2440587.5) * 86400000 + 9 * 3600000;
    var d = new Date(Math.round(ms / 1000) * 1000);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()) + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds());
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
    // 겉으로 드러난 여덟 글자 세기 (표면 개수 — 참고용)
    var surface = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    pillars.forEach(function (x) { surface[STEM_ELEM[x.p.stem]] += 1; surface[BRANCH_ELEM[x.p.branch]] += 1; });
    // 지장간 일수 가중 세력 (천간 10 · 지지 30, 월지 1.8배 · 일지 1.3배)
    var counts = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    pillars.forEach(function (x, i) {
      counts[STEM_ELEM[x.p.stem]] += 10 * STEM_W[i];
      HIDDEN[x.p.branch].forEach(function (hd) { counts[STEM_ELEM[hd[0]]] += hd[1] * BR_W[i]; });
    });
    var total = 0; ELEMS.forEach(function (e) { counts[e] = Math.round(counts[e] * 10) / 10; total += counts[e]; });
    var minC = Math.min.apply(null, ELEMS.map(function (e) { return counts[e]; }));
    var maxC = Math.max.apply(null, ELEMS.map(function (e) { return counts[e]; }));
    var weak = ELEMS.filter(function (e) { return counts[e] === minC; });
    var strong = ELEMS.filter(function (e) { return counts[e] === maxC; });
    return { y: y, m: m, d: d, hour: hour, minute: mm, pillars: pillars, counts: counts, surface: surface, total: total, weak: weak, strong: strong, primary: weak[0], monthTerm: mp.term };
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
      desc: '꾸미지 않아도 먼저 눈에 띄는 사람입니다. 이성뿐 아니라 사람들이 자꾸 모여드는 힘이 있어, 가만히 있어도 시선이 따라붙습니다.',
      basis: '{hit}에서 도화가 잡혔습니다. 삼합의 한가운데 글자 곁에서 꽃이 피는 구조라, 사람을 끄는 힘이 얼굴과 분위기로 먼저 드러납니다.',
      strong: '연애든 일이든 먼저 눈에 띄어 기회가 따라붙습니다. 사람을 상대로 하는 일에서 유리합니다.',
      caution: '호의를 호감으로 착각하지 마십시오. 선을 넘는 부탁은 처음에 잘라 내는 편이 좋습니다.' },
    { id: 'yeokma', name: '역마살', hanja: '驛馬煞', prefix: '먼 길', hue: 200, vfx: 'wind',
      tagline: '가만히 있지 못하는 발',
      desc: '한곳에 묶여 있으면 답답해합니다. 여행, 출장, 이사처럼 장소가 바뀔 때 오히려 일이 잘 풀립니다.',
      basis: '{hit}에서 역마가 잡혔습니다. 삼합을 이끄는 글자와 짝을 이뤄, 가만히 있기보다 옮겨 다닐 때 재주가 살아나는 구조입니다.',
      strong: '새 환경에 던져져도 금방 적응합니다. 영업, 이동이 잦은 일, 해외 일에서 강합니다.',
      caution: '자주 옮기다 보면 하나를 끝내지 못합니다. 잘 맞는 한 곳을 정해 뿌리를 내리십시오.' },
    { id: 'hwagae', name: '화개살', hanja: '華蓋煞', prefix: '깊은 밤', hue: 262, vfx: 'nebula',
      tagline: '혼자만의 방이 필요한 사람',
      desc: '사람들 속에 있어도 머릿속 한켠은 늘 혼자입니다. 예술, 공부, 종교처럼 눈에 보이지 않는 것에 깊이 빠집니다.',
      basis: '{hit}에서 화개가 잡혔습니다. 삼합의 끝에서 안으로 모으는 글자라, 밖의 소란과 안의 고요가 한 사람 안에 함께 있습니다.',
      strong: '몰입력이 남다릅니다. 한 분야를 깊이 파는 일, 글·그림·연구에서 실력이 쌓입니다.',
      caution: '혼자 있는 시간이 길어지면 사람이 멀어집니다. 일주일에 한 번은 먼저 연락하십시오.' },
    { id: 'baekho', name: '백호살', hanja: '白虎煞', prefix: '은빛 번개', hue: 208, vfx: 'lightning',
      tagline: '조용하다가 터지면 단호한 사람',
      desc: '평소에는 조용하다가 화가 나면 주변을 놀랄 만큼 단호해집니다. 그 힘을 다스릴 줄 알면 진짜 실력이 됩니다.',
      basis: '일주 {day}가 백호입니다. 날이 선 강한 글자가 일주에 앉아, 평소의 부드러움 밑에 단단한 고집이 깔려 있습니다.',
      strong: '단호하게 정해야 할 순간에 망설이지 않습니다. 위기일수록 오히려 또렷해집니다.',
      caution: '화날 때의 한마디가 오래 남습니다. 답을 미루고 하루 뒤에 말하는 습관을 들이십시오.' },
    { id: 'hongyeom', name: '홍염살', hanja: '紅艶煞', prefix: '붉은 열기', hue: 10, vfx: 'flame',
      tagline: '표정에 온도가 남는 사람',
      desc: '표정, 말투, 웃음소리에 사람을 끄는 열기가 있습니다. 감정의 기복도 함께 커서 좋았다가 갑자기 식습니다.',
      basis: '{hit}에서 홍염이 잡혔습니다. 일간 {dk}의 감정 온도가 한껏 올라가는 글자라, 표정과 말투에 붉은 열이 먼저 드러납니다.',
      strong: '사람이 따르고 표현이 살아 있어 연애도 일도 지루할 틈이 없습니다.',
      caution: '감정의 온도가 오르내림이 큽니다. 설렐 때 한 약속은 식은 뒤에도 지키십시오.' },
    { id: 'gwimun', name: '귀문관살', hanja: '鬼門關煞', prefix: '보랏빛 문', hue: 286, vfx: 'rift',
      tagline: '눈치가 유난히 빠른 사람',
      desc: '사람의 표정이나 분위기 변화를 남보다 먼저 알아챕니다. 예민함이 재능이지만, 밤만 되면 생각이 꼬리를 물어 잠이 얕습니다.',
      basis: '{hit}에서 귀문이 열렸습니다. 일지 {day}와 원진으로 얽힌 글자라, 눈에 보이지 않는 기색의 변화를 유난히 잘 잡아냅니다.',
      strong: '남들이 보지 못하는 디테일을 잡습니다. 상대의 마음을 읽는 일, 기획이나 케어에서 강합니다.',
      caution: '밤에 혼자 생각을 키우면 꼬입니다. 예민한 날은 일기를 쓰거나 일찍 잠드는 편이 낫습니다.' },
    { id: 'cheoneul', name: '천을귀인', hanja: '天乙貴人', prefix: '황금 등불', hue: 45, vfx: 'halo',
      tagline: '막힐 때 도와주는 사람이 있다',
      desc: '막다른 순간마다 도와주는 사람이 한 사람씩 나타납니다. 큰 고비를 남의 손을 빌려 넘기고, 자신도 남을 잘 돕습니다.',
      basis: '{hit}에서 천을귀인이 잡혔습니다. 일간 {dk}가 막혔을 때 힘을 보태는 가장 좋은 글자가 들어온 구조라, 어려울 때 기댈 곳이 있습니다.',
      strong: '어려울 때 도와주는 사람이 생깁니다. 윗사람이나 선배와 엮이는 일이 잘 풀립니다.',
      caution: '도움을 당연하게 여기면 인연이 끊깁니다. 고맙다는 말을 아끼지 마십시오.' },
    { id: 'jangseong', name: '장성살', hanja: '將星煞', prefix: '금빛 왕관', hue: 35, vfx: 'crown',
      tagline: '무리 앞에 서게 되는 사람',
      desc: '책임이 맡겨지면 자연스럽게 무리 앞에 섭니다. 그 역할이 외로울 때가 있어 곁 사람의 이야기를 가볍게 넘기면 안 됩니다.',
      basis: '{hit}에서 장성이 잡혔습니다. 삼합의 중심을 다스리는 글자가 들어와, 책임이 맡겨지면 자연스레 앞에 서게 됩니다.',
      strong: '책임을 맡으면 주변이 믿고 따릅니다. 팀을 꾸리거나 이끄는 일에서 강합니다.',
      caution: '혼자 다 짊어지려다 지칩니다. 일을 나누어 맡기는 연습이 필요합니다.' },
    { id: 'gwaegang', name: '괴강살', hanja: '魁罡煞', prefix: '푸른 서리', hue: 192, vfx: 'frost',
      tagline: '한 번 그은 선은 넘지 않는 사람',
      desc: '한 번 정한 선은 쉽게 넘지 않습니다. 옳고 그름이 또렷하고 미는 힘이 세지만, 차갑게 비칠 때가 있습니다.',
      basis: '일주 {day}가 괴강입니다. 강한 글자가 일주에 겹쳐 앉아, 옳고 그름이 또렷하고 미는 힘이 남다릅니다.',
      strong: '밀어붙여야 할 때 뒤로 물러서지 않습니다. 추진하는 일, 협상에서 강합니다.',
      caution: '뒤끝이 없어 보여서 오히려 상대가 상처받습니다. 말이 칼처럼 나갈 때 한 박자 멈추십시오.' },
    { id: 'munchang', name: '문창귀인', hanja: '文昌貴人', prefix: '먹빛 서재', hue: 168, vfx: 'ink',
      tagline: '글로 풀면 답이 나오는 사람',
      desc: '머릿속을 글로 옮기면 생각이 가지런해집니다. 글, 말, 배움, 자격증에서 재주가 좋고 글 쓰는 일이 잘 맞습니다.',
      basis: '{hit}에서 문창이 잡혔습니다. 일간 {dk}의 글재주를 살려 주는 글자가 들어와, 생각이 글로 잘 옮겨집니다.',
      strong: '글과 말로 설득하는 데 강합니다. 문서, 발표, 교육, 콘텐츠 일이 잘 맞습니다.',
      caution: '머리로만 다듬다 끝내지 마십시오. 글로 쓰면 바로 보여 주십시오.' },
    { id: 'wonjin', name: '원진살', hanja: '怨嗔煞', prefix: '보랏빛 회랑', hue: 300, vfx: 'dusk',
      tagline: '가까울수록 서운해지는 사이',
      desc: '미워하면서도 곁을 맴돕니다. 가까운 사이라 작은 말이 오래 남으니, 서운하면 쌓지 말고 그때그때 꺼내야 합니다.',
      basis: '{hit}에서 원진이 걸렸습니다. 년지와 미워하면서도 끌리는 짝이라, 가까운 사이일수록 감정의 골이 깊습니다.',
      strong: '상대의 아픈 곳을 누구보다 잘 압니다. 깊게 들어가는 상담이나 케어에 강합니다.',
      caution: '서운함을 쌓아 두면 한 번에 터집니다. 그때그때 짧게 말하는 편이 좋습니다.' }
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
        list.push({ id: d.id, count: uniq.length, hits: uniq.map(function (x) { return POS[x.pos] + ' ' + BRANCH_FULL[x.branch]; }) });
      }
    });
    // 강도 순: count 내림차순, 정의 순서 유지
    list.sort(function (a, b) { return b.count - a.count; });
    return list;
  }

  /* =========================================================
     정통 명리 분석 — 합·충·형·파·해·원진 · 공망 · 통근·투간 · 신강약 · 용신
     ========================================================= */
  var HAE = { 0: 7, 7: 0, 1: 6, 6: 1, 2: 5, 5: 2, 3: 4, 4: 3, 8: 11, 11: 8, 9: 10, 10: 9 };
  var STEM_CHUNG = { 0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3 };
  var BANGHAP = [{ name: '목국', b: [2, 3, 4] }, { name: '화국', b: [5, 6, 7] }, { name: '금국', b: [8, 9, 10] }, { name: '수국', b: [11, 0, 1] }];
  var SELF_HYEONG = [4, 6, 9, 11];   // 진·오·유·해는 제 글자끼리 형
  var SAMHAP_ELEM = ['수', '목', '화', '금'];   // SAMHAP 배열 순서와 같다
  var REL_DELTA = { '육합': 4.2, '반합': 2.4, '방합': 3.0, '반방': 1.2, '삼합': 6.0, '충': -6.0, '형': -3.4, '자형': -2.0, '파': -2.6, '해': -1.6, '원진': -3.0, '겹침': -0.7 };
  function elemThatGenerates(e) { for (var i = 0; i < ELEMS.length; i++) if (ELEM_GEN[ELEMS[i]] === e) return ELEMS[i]; return e; }
  function elemThatControls(e) { for (var i = 0; i < ELEMS.length; i++) if (ELEM_CONQ[ELEMS[i]] === e) return ELEMS[i]; return e; }
  function isHyeongPair(a, b) {
    for (var i = 0; i < HYEONG_SETS.length; i++) if (HYEONG_SETS[i].indexOf(a) >= 0 && HYEONG_SETS[i].indexOf(b) >= 0) return true;
    return false;
  }
  function branchRelFull(a, b) {
    var out = [];
    if (a === b) { if (SELF_HYEONG.indexOf(a) >= 0) out.push('자형'); return out; }
    if (YUKHAP[a] === b) out.push('육합');
    if (samhapWith(a, b)) out.push('반합');
    for (var i = 0; i < BANGHAP.length; i++) if (BANGHAP[i].b.indexOf(a) >= 0 && BANGHAP[i].b.indexOf(b) >= 0) { out.push('반방'); break; }
    if (CHUNG[a] === b) out.push('충');
    if (isHyeongPair(a, b)) out.push('형');
    if (PA[a] === b) out.push('파');
    if (HAE[a] === b) out.push('해');
    if (WONJIN[a] === b) out.push('원진');
    return out;
  }
  function computeRelations(stems, branches) {
    var rel = { stemHap: [], stemChung: [], yukhap: [], samhap: [], banhap: [], banghap: [], banbang: [], chung: [], hyeong: [], jahyeong: [], pa: [], hae: [], wonjin: [], same: [], all: [] };
    var i, j;
    for (i = 0; i < stems.length; i++) for (j = i + 1; j < stems.length; j++) {
      if (STEM_HAP[stems[i]] === stems[j]) { var h = { type: '천간합', ko: STEM_KO[stems[i]] + STEM_KO[stems[j]] + '합', pos: [i, j] }; rel.stemHap.push(h); rel.all.push(h); }
      if (STEM_CHUNG[stems[i]] === stems[j]) { var c = { type: '천간충', ko: STEM_KO[stems[i]] + STEM_KO[stems[j]] + '충', pos: [i, j] }; rel.stemChung.push(c); rel.all.push(c); }
    }
    function idxOf(b) { var o = []; for (var k = 0; k < branches.length; k++) if (branches[k] === b) o.push(k); return o; }
    var fullS = {}, fullB = {};
    SAMHAP.forEach(function (sp, si) { if (idxOf(sp.b[0]).length && idxOf(sp.b[1]).length && idxOf(sp.b[2]).length) fullS[si] = true; });
    BANGHAP.forEach(function (bp, bi) { if (idxOf(bp.b[0]).length && idxOf(bp.b[1]).length && idxOf(bp.b[2]).length) fullB[bi] = true; });
    SAMHAP.forEach(function (sp, si) {
      if (fullS[si]) { var h = { type: '삼합', ko: sp.b.map(function (b) { return BRANCH_KO[b]; }).join('') + ' ' + sp.name, elem: SAMHAP_ELEM[si], pos: [] }; rel.samhap.push(h); rel.all.push(h); }
    });
    BANGHAP.forEach(function (bp, bi) {
      if (fullB[bi]) { var h = { type: '방합', ko: bp.b.map(function (b) { return BRANCH_KO[b]; }).join('') + ' ' + bp.name, elem: bp.b.map(function (b) { return BRANCH_ELEM[b]; })[0], pos: [] }; rel.banghap.push(h); rel.all.push(h); }
    });
    for (i = 0; i < branches.length; i++) for (j = i + 1; j < branches.length; j++) {
      var a = branches[i], b = branches[j];
      if (a === b) {
        var sm = { type: '겹침', ko: BRANCH_KO[a] + '겹침', pos: [i, j] }; rel.same.push(sm); rel.all.push(sm);
        if (SELF_HYEONG.indexOf(a) >= 0) { var jh = { type: '자형', ko: BRANCH_KO[a] + '자형', pos: [i, j] }; rel.jahyeong.push(jh); rel.all.push(jh); }
        continue;
      }
      var ko2 = BRANCH_KO[a] + BRANCH_KO[b];
      if (YUKHAP[a] === b) { var y = { type: '육합', ko: ko2 + '육합', pos: [i, j] }; rel.yukhap.push(y); rel.all.push(y); }
      if (CHUNG[a] === b) { var ch = { type: '충', ko: ko2 + '충', pos: [i, j] }; rel.chung.push(ch); rel.all.push(ch); }
      if (isHyeongPair(a, b)) { var hy = { type: '형', ko: ko2 + '형', pos: [i, j] }; rel.hyeong.push(hy); rel.all.push(hy); }
      if (PA[a] === b) { var pa = { type: '파', ko: ko2 + '파', pos: [i, j] }; rel.pa.push(pa); rel.all.push(pa); }
      if (HAE[a] === b) { var ha = { type: '해', ko: ko2 + '해', pos: [i, j] }; rel.hae.push(ha); rel.all.push(ha); }
      if (WONJIN[a] === b) { var wj = { type: '원진', ko: ko2 + '원진', pos: [i, j] }; rel.wonjin.push(wj); rel.all.push(wj); }
      for (var si2 = 0; si2 < SAMHAP.length; si2++) {
        if (!fullS[si2] && SAMHAP[si2].b.indexOf(a) >= 0 && SAMHAP[si2].b.indexOf(b) >= 0) { var bh = { type: '반합', ko: ko2 + '반합', elem: SAMHAP_ELEM[si2], pos: [i, j] }; rel.banhap.push(bh); rel.all.push(bh); }
      }
      for (var bi2 = 0; bi2 < BANGHAP.length; bi2++) {
        if (!fullB[bi2] && BANGHAP[bi2].b.indexOf(a) >= 0 && BANGHAP[bi2].b.indexOf(b) >= 0) { var bb = { type: '반방', ko: ko2 + '반방', pos: [i, j] }; rel.banbang.push(bb); rel.all.push(bb); }
      }
    }
    return rel;
  }
  // 일주 기준 공망(空亡) — 旬首에서 빠진 두 지지
  function gongmangOf(dayPillar) {
    var xun = ((dayPillar.branch - dayPillar.stem) % 12 + 12) % 12;
    var b0 = (xun + 10) % 12, b1 = (xun + 11) % 12;
    return { b0: b0, b1: b1, br: [b0, b1], ko: BRANCH_KO[b0] + '·' + BRANCH_KO[b1], hanja: BRANCH_HANJA[b0] + BRANCH_HANJA[b1],
      label: BRANCH_KO[b0] + '·' + BRANCH_KO[b1] };
  }
  // 천간 통근(通根) — 천간 오행이 어느 지지 지장간에 뿌리를 두었는가
  function computeRoots(stems, branches) {
    var out = [];
    for (var i = 0; i < stems.length; i++) {
      var se = STEM_ELEM[stems[i]], where = [];
      for (var j = 0; j < branches.length; j++) {
        var hs = HIDDEN[branches[j]], hit = false;
        for (var k = 0; k < hs.length; k++) if (STEM_ELEM[hs[k][0]] === se) hit = true;
        if (hit) where.push(j);
      }
      out.push({ pos: i, stem: stems[i], elem: se, rooted: where.length > 0, where: where });
    }
    return out;
  }
  // 월지 지장간의 천간 투출(透出) → 격국 실마리
  function computeGyeok(stems, branches, dayStem) {
    var mb = branches[1], hs = HIDDEN[mb];
    var found = null, fallback = null;
    for (var k = hs.length - 1; k >= 0; k--) {
      var hsStem = hs[k][0], tg = tenGod(dayStem, hsStem);
      if (!fallback) fallback = { stem: hsStem, label: HIDDEN_LABEL[k], tg: tg };
      var inStem = -1;
      for (var i = 0; i < stems.length; i++) { if (i === 2) continue; if (stems[i] === hsStem) { inStem = i; break; } }
      if (inStem >= 0 && !found) { found = { stem: hsStem, label: HIDDEN_LABEL[k], tg: tg, pos: inStem }; break; }
    }
    var g = found || fallback;
    return { name: g.tg + '격', tg: g.tg, stem: g.stem, label: g.label, exposed: !!found, pos: found ? found.pos : -1 };
  }
  // 신강 · 중화 · 신약 — 득령(월지 계절) + 득지(통근) + 득세(세력) 가중 판정
  function computeStrength(res) {
    var p = res.counts, total = res.total;
    var dayStem = res.pillars[2].p.stem, self = STEM_ELEM[dayStem], resE = elemThatGenerates(self);
    var support = p[self] + p[resE], supportPct = support / total * 100;
    var mb = res.pillars[1].p.branch, hs = HIDDEN[mb], dw = 0, goodDays = 0, selfDays = 0;
    hs.forEach(function (h) { dw += h[1]; var e = STEM_ELEM[h[0]]; if (e === self || e === resE) goodDays += h[1]; if (e === self) selfDays += h[1]; });
    var deukryeong = goodDays / dw;
    var brW = [1.0, 1.2, 1.5, 0.7];   // 년지 · 월지 · 일지 · 시지
    var rootScore = 0, rootMax = 0;
    for (var i = 0; i < res.pillars.length; i++) {
      var b = res.pillars[i].p.branch, ratio = 0, dsum = 0;
      HIDDEN[b].forEach(function (h) { dsum += h[1]; if (STEM_ELEM[h[0]] === self) ratio += (h[1] / 30) * ((h[0] % 2 === dayStem % 2) ? 1 : 0.75); });
      var wt = brW[i];
      rootScore += ratio * wt; rootMax += wt;
    }
    var deukji = rootMax ? rootScore / rootMax : 0;
    var raw = 50 + 110 * (supportPct / 100 - 0.40) + 20 * (deukryeong - 0.4) + 12 * (deukji - 0.35);
    var score = Math.round(Math.max(0, Math.min(100, raw)));
    var label = score >= 62 ? '신강' : (score <= 38 ? '신약' : '중화');
    return {
      score: score, label: label, strong: label === '신강', weak: label === '신약', neutral: label === '중화',
      supportPct: Math.round(supportPct * 10) / 10, deukryeong: Math.round(deukryeong * 100) / 100, deukji: Math.round(deukji * 100) / 100,
      self: self, resource: resE, output: ELEM_GEN[self], wealth: ELEM_CONQ[self], officer: elemThatControls(self)
    };
  }
  // 용신 · 희신 · 기신 · 구신 · 한신 (억부 + 조후)
  var JOHU_NEED = ['화', '화', '화', '금', '수', '수', '수', '수', '수', '화', '목', '화'];   // 자 축 인 묘 진 사 오 미 신 유 술 해 — 궁통보감 조후 1차
  var JOHU_SEV = [1.0, 1.0, 0.45, 0.35, 0.45, 0.8, 1.0, 0.9, 0.6, 0.5, 0.45, 0.8];
  function deriveYongsin(res, st) {
    var p = res.counts, total = res.total;
    var pct = {}; ELEMS.forEach(function (e) { pct[e] = p[e] / total * 100; });
    var maxP = Math.max.apply(null, ELEMS.map(function (e) { return p[e]; }));
    var avg = total / 5;
    var self = st.self, resE = st.resource, outE = st.output, weaE = st.wealth, offE = st.officer;
    var mb = res.pillars[1].p.branch;
    var need = JOHU_NEED[mb], sev = JOHU_SEV[mb];
    var needShare = pct[need] / 100;
    var urgency = sev * Math.max(0, 1 - needShare / 0.26);
    // 1) 억부용신 후보
    var yb, ybWhy;
    if (st.label === '신강') {
      var scOut = 3 + 2 * (1 - p[outE] / maxP);
      var scOff = 2 + (p[outE] < avg ? 1.3 : 0) - (p[offE] > 1.25 * avg ? 1.2 : 0);
      var scWea = 1.6 + (p[weaE] < avg ? 0.8 : 0) - (p[weaE] > 1.25 * avg ? 1.0 : 0);
      var best = 'out';
      if (scOff > scOut && scOff >= scWea) best = 'off'; else if (scWea > scOut && scWea > scOff) best = 'wea';
      yb = best === 'out' ? outE : (best === 'off' ? offE : weaE);
      ybWhy = best === 'out' ? '넘치는 나를 덜어 내는 식상' : (best === 'off' ? '강한 나를 눌러 주는 관성' : '내가 다스리는 재성');
    } else if (st.label === '신약') {
      if (p[resE] > 2.2 * p[self] && p[resE] > 1.1 * avg) { yb = self; ybWhy = '생조가 앞서 내 편을 직접 세우는 비겁'; }
      else { yb = resE; ybWhy = '힘을 다시 불어넣는 인성'; }
    } else {
      var weakest = ELEMS[0]; ELEMS.forEach(function (e) { if (p[e] < p[weakest]) weakest = e; });
      yb = weakest; ybWhy = '가장 적은 ' + josa(weakest, '을', '를') + ' 채우는 보완';
    }
    // 2) 조후가 급하면 조후용신 우선
    var joohuOverride = false;
    if (urgency >= 1.1 && need !== yb) {
      // 조후용신이 억부 기신과 겹쳐도 계절 한난이 더 급하면 조후를 용신으로
      yb = need; joohuOverride = true; ybWhy = '계절의 한난을 먼저 다스리는 조후용신';
    } else if (urgency >= 0.45 && need !== yb && (st.label === '중화')) {
      yb = need; joohuOverride = true; ybWhy = '계절의 한난을 고루는 조후용신';
    }
    var yong = yb;
    // 3) 희신 — 용신을 생하는 오행 (상생 순서)
    var hui = ELEM_GEN[yong];
    // 4) 기신 — 균형을 가장 해치는 오행
    var gi;
    if (st.label === '신강') gi = (p[resE] >= 0.55 * p[self] && resE !== yong && resE !== hui) ? resE : self;
    else if (st.label === '신약') gi = (p[offE] >= p[weaE]) ? offE : weaE;
    else gi = ELEMS.slice().sort(function (a, b) { return p[b] - p[a]; })[0];
    if (gi === yong) gi = ELEMS.slice().sort(function (a, b) { return p[b] - p[a]; }).filter(function (e) { return e !== yong; })[0];
    if (gi === hui) hui = ELEM_GEN[yong] === gi ? ELEM_CONQ[yong] : hui;
    // 5) 구신 — 기신을 생하는 오행
    var gu = elemThatGenerates(gi);
    if (gu === yong || gu === hui || gu === gi) {
      var rest = ELEMS.filter(function (e) { return e !== yong && e !== hui && e !== gi; });
      rest.sort(function (a, b) { return p[b] - p[a]; });
      gu = rest[0] || gu;
    }
    // 6) 한신 — 남는 오행
    var han = ELEMS.filter(function (e) { return e !== yong && e !== hui && e !== gi && e !== gu; })[0] || '토';
    var roles = {};
    roles[yong] = '용신'; roles[hui] = '희신'; roles[gi] = '기신'; roles[gu] = '구신'; roles[han] = '한신';
    return {
      yong: yong, hui: hui, gi: gi, gu: gu, han: han, roles: roles, ybWhy: ybWhy, override: joohuOverride,
      joohu: { need: need, sev: sev, urgency: Math.round(urgency * 100) / 100, share: Math.round(pct[need] * 10) / 10, monthBranch: mb, met: needShare >= 0.16 }
    };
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
    // 표면 여덟 글자 십성 개수 (참고용)
    var tgCounts = { '비견': 0, '겁재': 0, '식신': 0, '상관': 0, '편재': 0, '정재': 0, '편관': 0, '정관': 0, '편인': 0, '정인': 0 };
    for (var i = 0; i < pls.length; i++) {
      if (i !== 2) tgCounts[tenGod(dayP.stem, pls[i].p.stem)] += 1;
      tgCounts[tenGod(dayP.stem, BRANCH_MAIN[pls[i].p.branch])] += 1;
    }
    var groupCounts = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
    Object.keys(tgCounts).forEach(function (k) { groupCounts[TG_GROUP[k]] += tgCounts[k]; });
    // 지장간까지 넣은 십성 세력(가중)
    var tgPower = { '비견': 0, '겁재': 0, '식신': 0, '상관': 0, '편재': 0, '정재': 0, '편관': 0, '정관': 0, '편인': 0, '정인': 0 };
    var gpRaw = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
    pls.forEach(function (pl, i) {
      var ts = i === 2 ? '비견' : tenGod(dayP.stem, pl.p.stem);
      tgPower[ts] += 10 * STEM_W[i]; gpRaw[TG_GROUP[ts]] += 10 * STEM_W[i];
      HIDDEN[pl.p.branch].forEach(function (h) {
        var tg = tenGod(dayP.stem, h[0]), w = h[1] * BR_W[i];
        tgPower[tg] += w; gpRaw[TG_GROUP[tg]] += w;
      });
    });
    var groupPower = {};
    GROUPS.forEach(function (g) { groupPower[g] = Math.round(gpRaw[g] / res.total * 1000) / 10; });
    var domGroup = GROUPS[0];
    GROUPS.forEach(function (g) { if (groupPower[g] > groupPower[domGroup]) domGroup = g; });
    var second = null, best2 = -1;
    GROUPS.forEach(function (g) { if (g !== domGroup && groupPower[g] > best2) { best2 = groupPower[g]; second = g; } });
    var domTG = [];
    Object.keys(tgPower).forEach(function (k) { if (TG_GROUP[k] === domGroup && tgPower[k] > 0) domTG.push(k); });
    var support = gpRaw.비겁 + gpRaw.인성;
    var groupTotal = res.total;
    var counts = res.counts;
    var strength = computeStrength(res);
    var ys = deriveYongsin(res, strength);
    var rels = computeRelations(stems, branches);
    var gongmang = gongmangOf(dayP);
    gongmang.natal = [];
    pls.forEach(function (pl, i) { if (pl.p.branch === gongmang.b0 || pl.p.branch === gongmang.b1) gongmang.natal.push({ pos: i, branch: pl.p.branch }); });
    var roots = computeRoots(stems, branches);
    var gyeok = computeGyeok(stems, branches, dayP.stem);
    var hidden = pls.map(function (pl, i) {
      return HIDDEN[pl.p.branch].map(function (h, k) {
        return { stem: h[0], days: h[1], elem: STEM_ELEM[h[0]], tg: tenGod(dayP.stem, h[0]), label: HIDDEN_LABEL[k] };
      });
    });
    var primary = ys.yong;
    var shinsal = computeShinsal(stems, branches, dayP.stem, dayP.branch);
    var shMap = {};
    shinsal.forEach(function (s) { shMap[s.id] = s.count; });
    return {
      res: res, pls: pls, stems: stems, branches: branches,
      tgStems: tgStems, tgBranches: tgBranches, tgCounts: tgCounts, tgPower: tgPower,
      groupCounts: groupCounts, groupPower: groupPower, gpRaw: gpRaw,
      domGroup: domGroup, domTG: domTG, second: second, groupTotal: groupTotal,
      dayStem: dayP.stem, dayBranch: dayP.branch, dayIdx: dayP.idx,
      dayElem: STEM_ELEM[dayP.stem], dayBranchElem: BRANCH_ELEM[dayP.branch],
      dayKo: STEM_KO[dayP.stem] + BRANCH_KO[dayP.branch], dayHan: STEM_HANJA[dayP.stem] + BRANCH_HANJA[dayP.branch],
      monthStem: monthP.stem, monthBranch: monthP.branch, monthElem: BRANCH_ELEM[monthP.branch],
      monthHan: STEM_HANJA[monthP.stem] + BRANCH_HANJA[monthP.branch],
      hasHour: pls.length === 4, hourP: pls.length === 4 ? pls[3].p : null,
      counts: counts, weak: res.weak, strong: res.strong, primary: primary,
      support: Math.round(support), strongBody: strength.label === '신강',
      strength: strength, ys: ys, roles: ys.roles, rels: rels, gongmang: gongmang, roots: roots, gyeok: gyeok, hidden: hidden,
      shinsal: shinsal, shMap: shMap,
      dayMaster: DM_BANK[dayP.stem]
    };
  }

  /* =========================================================
     일간 성향 뱅크
     ========================================================= */
  var DM_BANK = [
    { ko: '갑', hanja: '甲', elem: '목', tag: '개척', image: '큰 나무',
      line: '앞장서서 길을 내는 사람입니다. 한번 마음을 정하면 남의 눈치를 보지 않고 밀고 나가지만, 고개를 숙여야 할 순간을 놓치면 고집으로 비칩니다.',
      love: '좋아하는 사람이 생기면 돌아가지 않고 곧장 다가갑니다. 서운해도 말로 잘 하지 않아 곁의 사람이 눈치로 알아차려야 합니다.' },
    { ko: '을', hanja: '乙', elem: '목', tag: '유연', image: '덩굴',
      line: '막히면 돌아가서라도 목적지까지 이르는 사람입니다. 부드러워 보여도 한번 정한 목표는 끝까지 붙들고, 남의 눈치를 많이 보느라 속이 먼저 지칩니다.',
      love: '상대의 기분을 먼저 살피느라 정작 자기 마음은 늦게 꺼냅니다. 편하게 기댈 사람 한 사람이 곁에 있어도 훨씬 밝아집니다.' },
    { ko: '병', hanja: '丙', elem: '화', tag: '활력', image: '한낮의 해',
      line: '숨기는 것이 없고 표현이 큽니다. 처음 만난 사람과도 금방 마음을 열어 분위기를 한 번에 띄우지만, 감정의 온도가 높아 식는 것도 빠릅니다.',
      love: '좋아하면 티를 확실히 냅니다. 그 직진이 설레지만, 상대의 속도에 맞춰 주는 연습이 필요합니다.' },
    { ko: '정', hanja: '丁', elem: '화', tag: '섬세', image: '촛불',
      line: '작은 변화를 먼저 알아채는 사람입니다. 한 사람에게 마음을 오래 쓰고, 생각이 많아 밤늦게까지 혼자 앓습니다.',
      love: '한 사람에게 깊게 빠집니다. 표현은 잔잔하지만 속에는 생각보다 훨씬 큰 마음이 담겨 있습니다.' },
    { ko: '무', hanja: '戊', elem: '토', tag: '묵직', image: '큰 산',
      line: '쉽게 흔들리지 않고 속을 잘 드러내지 않습니다. 주변에 어려운 일이 생기면 가장 먼저 찾는 사람이 되고, 맡은 일은 끝까지 짊어집니다.',
      love: '마음은 넓은데 표현이 느긋합니다. 곁에 있는 사람에게는 먼저 한마디 더 건네는 편이 좋습니다.' },
    { ko: '기', hanja: '己', elem: '토', tag: '살뜰', image: '논밭',
      line: '현실을 살뜰히 챙기는 사람입니다. 가족이나 팀의 살림을 하나하나 돌보고, 걱정이 많아 남의 일까지 끌어안은 채 혼자 무거워집니다.',
      love: '챙겨 주는 방식으로 마음을 보입니다. 그 정성이 당연해지지 않도록 가끔은 말로도 표현하면 좋습니다.' },
    { ko: '경', hanja: '庚', elem: '금', tag: '단호', image: '원석과 칼',
      line: '옳고 그름을 가리는 눈이 맑고 흐리지 않습니다. 마음을 정하면 빠르게 밀어붙이고 뒤끝이 없어 신뢰를 받지만, 말이 칼처럼 날카로워질 때가 있습니다.',
      love: '마음을 정하면 시원하게 표현합니다. 말끝만 조금 눅여 주면 충분합니다.' },
    { ko: '신', hanja: '辛', elem: '금', tag: '미감', image: '보석',
      line: '고운 것과 아닌 것을 바로 알아보는 눈이 있습니다. 세밀하고 미감이 좋아 작은 부분에서 사람을 감탄시키지만, 예민함 때문에 스스로 지치기 쉽습니다.',
      love: '좋아하는 티가 은근히 납니다. 서운하면 말하지 않고 혼자 삭입니다.' },
    { ko: '임', hanja: '壬', elem: '수', tag: '스케일', image: '큰 강',
      line: '생각이 크고 시야가 넓습니다. 막히면 돌아가서라도 바다까지 이르며, 한곳에 오래 머무는 것을 답답해합니다.',
      love: '자유로운 공간이 중요합니다. 곁에 있는 사람을 자주 살피면 그것으로 충분합니다.' },
    { ko: '계', hanja: '癸', elem: '수', tag: '감수성', image: '이슬비',
      line: '작은 변화도 먼저 느낍니다. 조용히 남을 돕고 한번 마음을 열면 깊게 이어 가지만, 생각이 꼬리에 꼬리를 물어 밤잠이 얕아집니다.',
      love: '남몰래 깊게 좋아합니다. 한 번은 눈에 보이게 꺼내야 상대가 압니다.' }
  ];

  var GROUP_TEXT = {
    비겁: {
      title: '내 주관',
      body: '내 생각을 굽히지 않습니다. 같은 편과 뭉치면 몇 배로 세지지만, 몫을 나누는 순간에 서운함이 먼저 올라옵니다.'
    },
    식상: {
      title: '표현과 산출',
      body: '머릿속에만 담아 두면 답이 나오지 않습니다. 말하고 쓰고 만들어서 밖으로 꺼내야 속이 시원해지고, 손이 바쁠수록 기분이 좋아집니다.'
    },
    재성: {
      title: '현실과 성과',
      body: '숫자와 시간, 사람의 사정을 현실적으로 계산하는 감각이 좋습니다. 눈앞의 성과를 손에 쥐는 데 빠르고, 그만큼 스스로를 몰아붙입니다.'
    },
    관성: {
      title: '책임과 명예',
      body: '해야 할 일과 지켜야 할 선이 분명합니다. 맡은 일은 끝까지 해내 신뢰를 받고, 남이 어려울 때 기준을 세워 줍니다. 자기에게만 유난히 엄격합니다.'
    },
    인성: {
      title: '배움과 회복',
      body: '읽고 헤아리는 힘이 좋고, 한번 이해하면 오래 기억합니다. 남의 이야기를 잘 들어 주지만, 생각이 길어지면 발이 먼저 멈춥니다.'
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
      '{tk} 일진이 들어옵니다. 편인과 정인, 곧 배움과 회복을 맡는 인성의 날입니다. 새로 벌이기보다 미뤄 둔 일을 다시 꺼내 살필 때 답이 보이고, 누가 건넨 한마디가 오래 마음에 남습니다.',
      '{tk} 일진입니다. 오늘은 인성이 주인이 되어 생각을 깊게 만들고 몸을 쉬게 합니다. 급하게 밀어붙이기보다 읽고 고쳐 쓰는 시간이 하루를 알차게 만듭니다.'
    ],
    '비겁': [
      '{tk} 일진이 들어옵니다. 비견과 겁재, 곧 나와 같은 편을 뜻하는 비겁의 날입니다. 내 주관이 평소보다 또렷해져 남의 말에 쉽게 휘둘리지 않고, 같은 편과 손을 맞추면 힘이 배로 커집니다.',
      '{tk} 일진입니다. 오늘은 비겁이 힘을 실어 내 방식대로 밀고 나가고 싶어집니다. 다만 몫을 나누는 순간에 작은 자존심 다툼이 일기 쉬우니 말을 한 번 더 골라야 합니다.'
    ],
    '식상': [
      '{tk} 일진이 오늘의 문을 엽니다. 식신과 상관, 곧 재주를 밖으로 꺼내는 식상의 날입니다. 머릿속에 담아 둔 생각을 말이나 글로 꺼내야 속이 시원해지고 일이 풀립니다.',
      '{tk} 일진입니다. 오늘은 식상이 손끝과 입을 바쁘게 만듭니다. 작게라도 하나 만들어 보여 주면 하루가 깔끔하게 마무리됩니다.'
    ],
    '재성': [
      '{tk} 일진이 들어옵니다. 편재와 정재, 곧 돈과 현실 감각을 맡는 재성의 날입니다. 눈에 보이는 숫자가 또렷해져 아낄 곳과 쓸 곳이 금방 구분됩니다.',
      '{tk} 일진입니다. 오늘은 재성이 현실을 챙기는 눈을 밝혀 줍니다. 손에 들어오는 성과를 하나 챙기기에 알맞은 날입니다.'
    ],
    '관성': [
      '{tk} 일진이 오늘의 기준을 세웁니다. 편관과 정관, 곧 책임과 규율을 맡는 관성의 날입니다. 해야 할 일이 분명해지고, 누가 맡긴 부탁이 평소보다 무겁게 다가옵니다.',
      '{tk} 일진입니다. 오늘은 관성이 하루를 반듯하게 다잡아 줍니다. 맡은 일은 잘 풀리지만 자기에게만 잣대가 날카로워지기 쉬우니 스스로를 조금 눅여 주셔야 합니다.'
    ]
  };
  var TODAY_2 = {
    '인성': '미뤄 둔 서류나 답장 하나를 오전에 마치면 오후가 가볍습니다.',
    '비겁': '혼자 밀면 빠르지만 몫을 나눌 때 말이 상할 수 있으니, 선을 미리 말해 두면 탈이 없습니다.',
    '식상': '기획서나 글, 말, 영상처럼 밖으로 꺼내는 일이 잘 풀립니다. 완벽하게 다듬느라 오래 고민하지 말고 초안부터 내보내십시오. 다듬는 일은 반응을 본 뒤에 해도 늦지 않습니다.',
    '재성': '구독료와 자동이체처럼 새는 돈을 훑어보기 좋습니다. 새로 버는 것보다 새는 곳을 막는 편이 낫습니다.',
    '관성': '위에서 내려오는 일정과 마감부터 매만지십시오. 책임의 범위를 글로 남겨 두면 남의 일까지 떠안지 않습니다.'
  };
  var TODAY_3 = {
    '인성': '사람 사이에서는 말보다 분위기를 먼저 읽게 됩니다. 오래 끊긴 연락 한 통이 오늘의 안부가 됩니다.',
    '비겁': '겉으로는 괜찮아 보여도 속은 팽팽해지기 쉽습니다. 가까운 사람일수록 한 박자 멈추고 말하십시오.',
    '식상': '서운한 마음은 말로 꺼내야 가라앉습니다. 고맙다는 말도 서운하다는 말도 짧게 한 번에 전하십시오.',
    '재성': '일이 먼저 눈에 들어와 곁에 있는 사람이 서운해할 수 있습니다. 짧은 전화 한 통이면 금세 풀립니다.',
    '관성': '사람 사이에서 참는 역할을 맡기 쉽습니다. 오늘 다 맞춰 주면 내일 지치니, 안 되는 것은 안 된다고 말하십시오.'
  };
  var TODAY_MATCH = [
    '부족한 {wk}이 오늘 일진 덕에 채워집니다. 막혀 있던 부분이 조금씩 풀립니다.',
    '오늘은 부족한 {wk}이 보태집니다. 평소 버거웠던 일을 밀어붙여도 되는 날입니다.',
    '뜻밖에 {wk} 일진이 도움을 줍니다. 미뤄 둔 일이 술술 풀릴 수 있습니다.'
  ];
  var TODAY_MISS = [
    '다만 부족한 {wk}은 오늘 억지로 채우지 않아도 됩니다.',
    '부족한 {wk}은 오늘 무리해서 보충하지 않는 편이 낫습니다.',
    '그래도 부족한 {wk}은 오늘 조금 묵혀 두어도 괜찮습니다.'
  ];
  var TODAY_REL = {
    '육합': '오늘 일진이 내 일지와 육합으로 이어집니다. 사람을 통한 일이 부드럽게 풀립니다.',
    '충': '오늘 일진이 내 일지와 부딪힙니다. 서두르면 일이 꼬이니 한 박자 늦추는 편이 좋습니다.',
    '원진': '오늘 일진이 내 일지와 어긋납니다. 가까운 사람이 한 말이 오래 남을 수 있습니다.',
    '파': '오늘 일진이 내 일지와 틀어집니다. 잡아 둔 일정이 흔들릴 수 있으니 여유를 남겨 두는 편이 좋습니다.',
    '형': '오늘 일진이 내 일지와 부딪힙니다. 마음이 급해지니 답은 천천히 보내는 편이 낫습니다.',
    '반합': '오늘 일진이 내 일지와 반합을 이룹니다. 미뤄 둔 이야기가 사람을 통해 다시 돌아옵니다.'
  };

  /* =========================================================
     용신 중심 점수 엔진 — 용신·희신 유입(+), 기신·구신(−), 통근, 합·충·형·파·해, 공망, 조후
     ========================================================= */
  function elemTag(e) { return e; }   // 본문 괄호 정리: 한자는 붙이지 않고 오행 이름만 쓴다
  function eTagEuro(e) { return elemTag(e) + (hasBatchim(e) ? '으로' : '로'); }
  function eTagYi(e) { return elemTag(e) + (hasBatchim(e) ? '이' : '가'); }
  function eTagEun(e) { return elemTag(e) + (hasBatchim(e) ? '은' : '는'); }
  function eTagEul(e) { return elemTag(e) + (hasBatchim(e) ? '을' : '를'); }
  function eTagWa(e) { return elemTag(e) + (hasBatchim(e) ? '과' : '와'); }
  var ROLE_PTS = { '용신': 2.0, '희신': 1.3, '한신': 0.0, '구신': -0.9, '기신': -1.7 };
  var POS_KO = ['년지', '월지', '일지', '시지'];
  var POS_BR_W = [0.6, 0.85, 1.0, 0.55];
  var POS_ST_W = [0.6, 0.9, 0.7, 0.5];
  // 정통 명리 보정 상수: 조후(궁통보감), 천간합 화, 지장간 상생, 생지 가중, 충 길흉
  var STEM_HAP_ELEM = ['토', '금', '수', '목', '화'];   // 갑기→토 · 을경→금 · 병신→수 · 정임→목 · 무계→화
  var YUKHAP_ELEM = { 0: '토', 1: '토', 2: '목', 11: '목', 3: '화', 10: '화', 4: '금', 9: '금', 5: '수', 8: '수', 6: '토', 7: '토' };   // 자축→토 · 인해→목 · 묘술→화 · 진유→금 · 사신→수 · 오미→토
  var SAENGJI_B = [2, 5, 8, 11];                       // 인 · 사 · 신 · 해 (생지)
  var JOOHU_SEASON_TBL = (function () {
    var t = [];
    for (var b = 0; b < 12; b++) t.push(null);
    [11, 0, 1].forEach(function (b) { t[b] = { elem: '화', main: 2, sub: 3 }; });   // 해 · 자 · 축월 → 병(丙) · 정(丁)
    [5, 6, 7].forEach(function (b) { t[b] = { elem: '수', main: 8, sub: 9 }; });    // 사 · 오 · 미월 → 임(壬) · 계(癸)
    return t;
  })();
  var JOOHU_MAIN_PTS = 9.5, JOOHU_SUB_PTS = 3.2, JOOHU_EXCESS = 0.30;
  var SAENGJI_W = 1.16, SYNERGY_DAY_PTS = 0.50, JOOHU_BR_CAP = 4.0, JANGSAENG_PTS = 1.8;
  var JANGSAENG_B = { '수': 8, '목': 11, '화': 2, '금': 5 };   // 수→신 · 목→해 · 화→인 · 금→사 (장생지)
  var STEMHAP_POS_W = [0.6, 1.0, 0.85, 0.5];   // 년간 · 월간 · 일간 · 시간
  var STEMHAP_PTS = { '용신': 6.0, '희신': 5.4, '한신': 1.0, '구신': -1.4, '기신': -3.4 };
  var HIT_SCALE = {
    '충': { good: 1.3, mid: 0.6, bad: 0.3 },
    '형': { good: 1.15, mid: 0.8, bad: 0.4 },
    '자형': { good: 1.15, mid: 0.8, bad: 0.4 },
    '파': { good: 1.15, mid: 0.8, bad: 0.4 },
    '해': { good: 1.15, mid: 0.8, bad: 0.4 },
    '원진': { good: 1.15, mid: 0.8, bad: 0.4 }
  };
  var GEN_FLOW_NAME = { '식상>재성': '식상생재', '재성>관성': '재생관', '관성>인성': '관인상생', '인성>비겁': '인성생신', '비겁>식상': '비겁생식상' };
  function joohuRoad(res) {
    var t = JOOHU_SEASON_TBL[res.pillars[1].p.branch];
    if (!t) return null;
    var share = (res.counts[t.elem] || 0) / res.total;
    return { elem: t.elem, main: t.main, sub: t.sub, monthBranch: res.pillars[1].p.branch, share: Math.round(share * 1000) / 10, excess: share >= JOOHU_EXCESS };
  }
  function branchRoleClass(nb, roles) {
    var rMain = roles[STEM_ELEM[BRANCH_MAIN[nb]]], rOwn = roles[BRANCH_ELEM[nb]];
    if (rMain === '용신' || rMain === '희신' || rOwn === '용신' || rOwn === '희신') return 'good';
    if ((rMain === '기신' || rMain === '구신') && (rOwn === '기신' || rOwn === '구신')) return 'bad';
    return 'mid';
  }
  function isYeokmaForNatal(branch, res) {
    var kb = res.pillars[0].p.branch, db = res.pillars[2].p.branch;
    return YEOKMA_T[SAM_GROUP[kb]] === branch || YEOKMA_T[SAM_GROUP[db]] === branch;
  }
  function elemGroupOf(a, e) {
    var st = a.strength;
    if (e === st.self) return '비겁'; if (e === st.output) return '식상'; if (e === st.wealth) return '재성'; if (e === st.officer) return '관성'; return '인성';
  }
  function flowScore(res, a, stem, branch) {
    var roles = a.ys.roles;
    var se = STEM_ELEM[stem], be = BRANCH_ELEM[branch];
    var s = 57;
    var parts = [];
    function add(k, v) { if (v) { s += v; parts.push([k, Math.round(v * 10) / 10]); } }
    // 1) 천간: 억부 역할
    var roleS = ROLE_PTS[roles[se]];
    var stemPts = roleS * 6.5;
    add('stemRole', stemPts);
    // 2) 조후: 한겨울 병 · 정 / 한여름 임 · 계 (원국에 이미 넘칠 만큼 많을 때만 예외)
    var jr = joohuRoad(res);
    var jKind = '';
    if (jr && !jr.excess) { if (stem === jr.main) jKind = 'main'; else if (stem === jr.sub) jKind = 'sub'; }
    var joStemPts = 0;
    if (jKind === 'main') joStemPts = stemPts < 0 ? (-stemPts + JOOHU_MAIN_PTS) : (roleS === 0 ? JOOHU_MAIN_PTS : 0);
    else if (jKind === 'sub') joStemPts = stemPts < 0 ? (-stemPts * 0.55 + JOOHU_SUB_PTS) : (roleS === 0 ? JOOHU_SUB_PTS : 0);
    add('joohuStem', joStemPts);
    // 3) 지지: 지장간 세력 (생지는 1.16배 가중)
    var bh = HIDDEN[branch], bAdd = 0, rootHit = false, domDays = -1, domHs = bh[bh.length - 1];
    var byE = {}, joDaysMain = 0, joDaysSub = 0;
    bh.forEach(function (h) {
      var e = STEM_ELEM[h[0]];
      byE[e] = (byE[e] || 0) + h[1];
      var rp = ROLE_PTS[roles[e]];
      if (jr && !jr.excess) {
        if (h[0] === jr.main) { joDaysMain += h[1]; if (rp < 0) rp = 0; }
        else if (h[0] === jr.sub) { joDaysSub += h[1]; if (rp < -0.4) rp = -0.4; }
      }
      bAdd += rp * (h[1] / 30);
      if (e === se) rootHit = true;
      if (h[1] > domDays) { domDays = h[1]; domHs = h; }
    });
    var isSaeng = SAENGJI_B.indexOf(branch) >= 0;
    if (isSaeng) bAdd *= SAENGJI_W;
    add('branchHidden', bAdd * 6.0);
    var rootBase = jKind === 'main' ? 0 : (jKind === 'sub' ? Math.max(roleS, 0) : roleS);
    if (rootHit) add('root', rootBase >= 0 ? 2.5 : -1.8);
    // 4) 지장간 상생: 용신 · 희신이 한 글자에 함께 든 글자 (식상생재 · 관인상생 등)
    var syn = { give: '', take: '', days: 0 };
    ELEMS.forEach(function (e1) {
      var e2 = ELEM_GEN[e1];
      if (byE[e1] && byE[e2] && (roles[e2] === '용신' || roles[e2] === '희신') && roles[e1] !== '기신') {
        var dd = Math.min(byE[e1], byE[e2]);
        if (dd > syn.days) syn = { give: e1, take: e2, days: dd };
      }
    });
    var synPts = syn.days * SYNERGY_DAY_PTS;
    add('synergy', synPts);
    var jsPts = ((branch === JANGSAENG_B[a.ys.yong] || branch === JANGSAENG_B[a.ys.hui]) && roles[be] !== '기신') ? JANGSAENG_PTS : 0;
    add('jangsaeng', jsPts);
    var joBrOpen = jr && !jr.excess && (joDaysMain || joDaysSub) && roles[be] !== '용신' && roles[be] !== '희신';
    var joBrPts = joBrOpen ? Math.min(JOOHU_BR_CAP, joDaysMain * 0.16 + joDaysSub * 0.07) : 0;
    add('joohuBranch', joBrPts);
    // 5) 원국 지지와의 관계: 충 · 형 · 파 · 해 · 원진은 무엇을 치는지에 따라 길흉을 가른다
    var rels = [], i, clashOpens = false, clashMove = false;
    var yeokma = isYeokmaForNatal(branch, res);
    for (i = 0; i < res.pillars.length; i++) {
      var nb = res.pillars[i].p.branch;
      var rs = branchRelFull(branch, nb);
      var cls = branchRoleClass(nb, roles);
      for (var r = 0; r < rs.length; r++) {
        var tp = rs[r], d = REL_DELTA[tp] || 0;
        if (tp === '반합' || tp === '반방' || tp === '육합') {
          var he = tp === '육합' ? YUKHAP_ELEM[nb] : (tp === '반합' ? SAMHAP_ELEM[SAMHAP.findIndex(function (sp) { return sp.b.indexOf(branch) >= 0 && sp.b.indexOf(nb) >= 0; })] : be);
          if (he && (roles[he] === '용신' || roles[he] === '희신')) d += (tp === '육합' ? 1.2 : 1.0);
          if (he && roles[he] === '기신') d -= (tp === '육합' ? 1.2 : 1.0);
          if (he && tp === '육합' && roles[he] === '구신') d -= 0.6;
        }
        var hitTxt = cls;
        if (HIT_SCALE[tp]) {
          d = d * HIT_SCALE[tp][cls];
          var cleanHit = cls === 'bad' && ROLE_PTS[roles[be]] > 0;
          if (tp === '충' && cleanHit) d += 1.0;
          if (cls === 'bad') clashOpens = true;
          if (tp === '충' && cls !== 'good') clashMove = true;
          if (cls === 'bad' && !cleanHit) hitTxt = 'mid';
        }
        var dv = d * POS_BR_W[i];
        add('rel:' + tp, dv);
        rels.push({ type: tp, pos: i, ko: BRANCH_KO[nb] + ' ' + tp, delta: dv, hit: cls, hitTxt: hitTxt });
      }
    }
    // 6) 천간합: 합화 오행이 용신 · 희신이면 가산 (월간 · 일간 합에 큰 무게)
    var stemRels = [], stemHapPts = 0;
    for (i = 0; i < res.pillars.length; i++) {
      var ns = res.pillars[i].p.stem;
      if (STEM_HAP[stem] === ns) {
        var heE = STEM_HAP_ELEM[stem % 5], hr = roles[heE];
        var hv = STEMHAP_PTS[hr] * STEMHAP_POS_W[i];
        stemHapPts += hv;
        add('stemHap', hv);
        stemRels.push({ type: '천간합', pos: i, ko: STEM_KO[ns] + '합', withStem: ns, elem: heE, role: hr, delta: hv });
      }
      if (STEM_CHUNG[stem] === ns && i !== 2) {
        add('stemChung', -2.6 * POS_ST_W[i]);
        stemRels.push({ type: '천간충', pos: i, ko: STEM_KO[ns] + '충', delta: -2.6 * POS_ST_W[i] });
      }
    }
    // 7) 공망
    var gm = (branch === a.gongmang.b0 || branch === a.gongmang.b1);
    add('gongmang', gm ? -4 : 0);
    // 8) 그 밖의 계절(봄 · 가을 · 환절기)은 계절에 필요한 오행이 들어오면 숨통
    if (!jr) {
      var jo = a.ys.joohu;
      if ((se === jo.need || be === jo.need) && roles[jo.need] !== '기신') add('joohuTiny', 1.5);
    }
    var roleSign = roleS > 0 ? 1 : (roleS < 0 ? -1 : 0);
    var stemTone, stemTail;
    if (jKind === 'main') { stemTone = 1; stemTail = roleSign >= 0 ? roles[se] : '희신'; }
    else if (jKind === 'sub') { stemTone = roleSign >= 0 ? 1 : (roleS <= -1.2 ? -1 : 0); stemTail = roleSign >= 0 ? roles[se] : (roleS <= -1.2 ? '구신' : '한신'); }
    else { stemTone = roleSign; stemTail = roles[se]; }
    var boost = joStemPts + joBrPts + synPts + jsPts + Math.max(0, stemHapPts);
    return {
      score: Math.max(30, Math.min(96, Math.round(s))), raw: Math.round(s * 100) / 100, parts: parts,
      stemRole: roles[se], branchRole: roles[be], stemTone: stemTone, stemTail: stemTail, domHidden: domHs, rooted: rootHit,
      gongmang: gm, rels: rels, stemRels: stemRels,
      stemElem: se, branchElem: be, natalBranches: res.pillars.map(function (pl) { return pl.p.branch; }),
      joohu: jr ? { elem: jr.elem, main: jr.main, sub: jr.sub, monthBranch: jr.monthBranch, share: jr.share, excess: jr.excess, stem: jKind, mainDays: joDaysMain, subDays: joDaysSub, stPts: Math.round(joStemPts * 10) / 10, brPts: Math.round(joBrPts * 10) / 10, pts: Math.round((joStemPts + joBrPts) * 10) / 10 } : null,
      synergy: syn.days ? { give: syn.give, take: syn.take, days: syn.days, name: GEN_FLOW_NAME[(elemGroupOf(a, syn.give) + '>' + elemGroupOf(a, syn.take))] || '', pts: Math.round(synPts * 10) / 10 } : null,
      clashMove: clashMove, clashOpens: clashOpens, yeokma: yeokma, saengji: isSaeng, jangsaeng: jsPts, boost: Math.round(boost * 10) / 10
    };
  }

  var ROLE_MEAN = {
    '용신': '용신은 사주에서 가장 필요한 글자로, 막힌 곳을 틔워 주는 역할을 합니다.',
    '희신': '희신은 용신을 곁에서 돕는 글자로, 일이 매끄럽게 이어지도록 힘을 보탭니다.',
    '기신': '기신은 사주의 균형을 무겁게 누르는 글자로, 애쓴 만큼 피로가 함께 따르기 쉽습니다.',
    '구신': '구신은 은근히 발목을 잡는 글자로, 작은 일이 꼬이지 않게 한 번 더 살펴야 합니다.',
    '한신': '한신은 크게 돕지도 해치지도 않는 글자로, 평소의 흐름을 그대로 이어 갑니다.'
  };
  var ROLE_PHRASE = {
    '용신': '이 사주에 꼭 필요한 글자라 막힌 곳을 시원하게 틔워 줍니다',
    '희신': '용신을 곁에서 도와 일이 매끄럽게 이어지게 합니다',
    '기신': '사주의 균형을 무겁게 눌러 애쓴 만큼 피로가 따릅니다',
    '구신': '은근히 발목을 잡아 작은 일이 꼬이기 쉽습니다',
    '한신': '크게 돕지도 해치지도 않아 평소 흐름을 유지합니다'
  };
  var TODAY_REL2 = {
    '육합': '{pos} {b}{bw} 짝을 이루는 육합을 이룹니다. 가까운 사람과 일이 부드럽게 풀리고 약속이 잘 지켜집니다.',
    '반합': '{pos} {b}{bw} 두 글자가 만나 힘을 보태는 반합을 이룹니다. 미뤄 둔 일이 사람을 통해 다시 이어집니다.',
    '방합': '{pos} {b}{bw} 한 계절의 글자가 모여 힘을 키우는 방합을 이룹니다. 무리와 힘을 합치는 일이 생깁니다.',
    '반방': '{pos} {b}{bw} 같은 편의 글자가 둘 모여 마음이 놓입니다. 가까운 사람과 뜻을 함께하게 됩니다.',
    '삼합': '{pos} {b}{bw} 세 글자가 모여 하나의 강한 힘을 이루는 삼합을 이뤄 그 오행의 기세가 크게 살아납니다.',
    '충': '{pos} {b}{bw} 정반대의 두 글자가 부딪히는 충을 이룹니다. 일정이 틀어지거나 말이 날카로워지기 쉬우니 한 박자 늦추시길 권합니다.',
    '형': '{pos} {b}{bw} 서로 견제하며 부딪히는 형이 이뤄져 고집이 맞섭니다. 답은 천천히 보내는 편이 좋습니다.',
    '자형': '{pos} {b}{bw} 같은 글자끼리 부딪히는 자형이 되어 스스로를 몰아세우기 쉽습니다. 한 번 숨을 고르시길 권합니다.',
    '파': '{pos} {b}{bw} 이어져 있던 글자가 어긋나는 파가 걸려 잡아 둔 일이 흔들리기 쉽습니다.',
    '해': '{pos} {b}{bw} 가까운 사이에 오해가 생기는 해가 걸려 서운한 말이 오가기 쉬우니 짧게라도 확인하십시오.',
    '원진': '{pos} {b}{bw} 미워하면서도 끌리는 원진이 걸려 서운한 말이 오가기 쉽습니다. 마음에 담아 두지 마십시오.',
    '겹침': '{pos} {b}{bw} 같은 글자가 겹쳐 그 일이 무겁게 다가옵니다.'
  };
  function fillTplSimple(t, map) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return map[k] !== undefined ? map[k] : m; }); }

  var HIT_REL_TXT = {
    '충': {
      good: '{pos} {b}{bw} 충이 이뤄지지만, 잘 쓰던 뿌리를 건드리는 충이라 큰일과 무리한 지출은 한 박자 늦추시길 권합니다.',
      bad: '{pos} {b}{bw} 충이 오래 눌려 있던 것을 걷어 냅니다. 바꾸고 옮기는 일이 오히려 술술 풀립니다.',
      mid: '{pos} {b}{bw} 충으로 환경이 바뀌고 발이 넓어집니다. 옮기거나 새로 시작하는 일이 생깁니다.'
    },
    '형': {
      good: '{pos} {b}{bw} 형이 이뤄져 고집이 부딪힙니다. 답은 천천히 보내는 편이 좋습니다.',
      bad: '{pos} {b}{bw} 형이 걸리지만 오래 눌려 있던 것이 풀립니다. 굳어 있던 일을 매듭짓기에 좋습니다.',
      mid: '{pos} {b}{bw} 형이 이뤄져 고집이 부딪힙니다. 답은 천천히 보내는 편이 좋습니다.'
    },
    '원진': {
      good: '{pos} {b}{bw} 원진이 걸려 서운한 말이 오가기 쉽습니다.',
      bad: '{pos} {b}{bw} 원진이 걸려도 그 상대는 오래 무겁게 눌러 온 사람이라, 오히려 서운함이 덜어집니다.',
      mid: '{pos} {b}{bw} 원진이 걸려 서운한 말이 오가기 쉽습니다.'
    }
  };
  var STEM_POS_KO = ['년간', '월간', '일간', '시간'];
  function joohuSeasonPhrase(res, a, stem) {
    var jr = joohuRoad(res);
    if (!jr) return '';
    var winter = jr.elem === '화';
    var mKo = BRANCH_KO[jr.monthBranch] + '월';
    var sKo = STEM_KO[stem];
    var lead = winter ? ('한겨울 ' + mKo + '에 태어난 사주라 ') : ('한여름 ' + mKo + '에 태어난 사주라 ');
    if (stem === jr.main) return lead + sKo + (winter ? '화는 얼어붙은 땅을 데우는 조후의 햇살입니다.' : '수는 타오르는 땅을 식히는 조후의 단비입니다.');
    if (stem === jr.sub) return lead + sKo + (winter ? '화는 언 땅에 불씨를 보태는 조후의 불빛입니다.' : '수는 열기를 이슬처럼 덜어 주는 조후의 글자입니다.');
    return '';
  }
  function joohuRoleNote(f) {
    if (!f.joohu || !f.joohu.stem) return '';
    var neg = ROLE_PTS[f.stemRole] < 0;
    var w = f.joohu.elem === '화';
    if (f.joohu.stem === 'main') return neg ? ('본래 역할은 ' + f.stemRole + '이지만, 계절이 먼저 반기는 글자라 계절의 차가움과 더위를 고르는 조후의 무게를 크게 봅니다.') : (w ? '계절이 기다리던 햇살이라 조후로도 힘이 실립니다.' : '계절이 기다리던 단비라 조후로도 힘이 실립니다.');
    return neg ? ('본래 역할은 ' + f.stemRole + '이지만, ' + (w ? '조후로 불씨를 보태니' : '조후로 열기를 덜어 주니') + ' 감점을 덜어 냅니다.') : (w ? '조후로 불씨를 보태 주니 더 반갑습니다.' : '조후로 열기를 덜어 주니 한층 시원합니다.');
  }
  function roleDesc(role) { return roleShort(role) + '인 ' + role; }
  function stemHapSentence(stem, sr) {
    var withFull = STEM_FULL[sr.withStem];
    var hy = Math.min(stem, sr.withStem), hi = Math.max(stem, sr.withStem);
    var hapName = STEM_KO[hy] + STEM_KO[hi] + '합';
    var out = STEM_POS_KO[sr.pos] + ' ' + withFull + (hasBatchim(withFull) ? '과 ' : '와 ') + hapName + '을 이뤄 ' + eTagEuro(sr.elem) + ' 합합니다. 천간합은 서로 끌리는 두 천간이 묶여 새로운 힘으로 바뀌는 관계입니다.';
    if (sr.role === '용신' || sr.role === '희신') out += ' 합해 낳은 ' + eTagYi(sr.elem) + ' 이 사주 ' + sr.role + '이라, 둘이 묶이면서 오히려 길이 열립니다.';
    else if (sr.role === '기신') out += ' 다만 합해 낳은 ' + eTagYi(sr.elem) + ' 기신이라, 묶인 만큼 답답함이 따릅니다.';
    else if (sr.role === '구신') out += ' 합해 낳은 ' + eTagYi(sr.elem) + ' 구신이라, 이득보다 잔걱정이 앞섭니다.';
    else out += ' 합한 오행이 한신이라 크게 돋보이지도, 해롭지도 않습니다.';
    return out;
  }
  function synergySentence(branch, f) {
    var sy = f.synergy; if (!sy) return '';
    var hs = HIDDEN[branch];
    function stemsOf(e) {
      var out = [];
      for (var i = 0; i < hs.length; i++) if (STEM_ELEM[hs[i][0]] === e) out.push(STEM_FULL[hs[i][0]]);
      return out.join('·');
    }
    var g = stemsOf(sy.give), t = stemsOf(sy.take);
    var bKo = BRANCH_FULL[branch];
    return '지지 ' + bKo + ' 속에는 ' + g + (hasBatchim(g) ? '과 ' : '와 ') + t + (hasBatchim(t) ? '이 ' : '가 ') + '함께 들어 있어 ' + eTagYi(sy.give) + ' ' + eTagEul(sy.take) + ' 낳는 ' + (sy.name ? (sy.name + (hasBatchim(sy.name) ? '이 ' : '가 ')) : '상생이 ') + '한꺼번에 열립니다. 지장간 속에서 두 오행이 서로 도와주는 흐름입니다.';
  }
  function joohuBranchSentence(branch, f) {
    if (!f.joohu || !f.joohu.brPts || f.joohu.brPts < 0.5) return '';
    var w = f.joohu.elem === '화';
    var mKo = BRANCH_KO[f.joohu.monthBranch] + '월';
    var bKo = BRANCH_FULL[branch];
    var what;
    if (w) what = (f.joohu.mainDays && f.joohu.subDays) ? '병화·정화' : (f.joohu.mainDays ? '병화' : '정화');
    else what = (f.joohu.mainDays && f.joohu.subDays) ? '임수·계수' : (f.joohu.mainDays ? '임수' : '계수');
    var lead = w ? ('한겨울 ' + mKo + '의 얼어붙은 땅을 데워 주니 ') : ('한여름 ' + mKo + '의 타오르는 땅을 식혀 주니 ');
    var tail = (f.branchRole === '용신' || f.branchRole === '희신') ? '계절의 차가움과 더위를 고르는 조후까지 더해져 더없이 반갑습니다.' : ('본래의 몫은 ' + f.branchRole + '이지만, 계절의 차가움과 더위를 고르는 조후로는 반갑게 봐야 합니다.');
    return '지지 ' + bKo + '에 든 ' + what + '가 ' + lead + tail;
  }
  function branchLine(branch, f) {
    var jb = joohuBranchSentence(branch, f);
    if (jb) return jb;
    var dh = f.domHidden;
    var bf = BRANCH_FULL[branch], sf = STEM_FULL[dh[0]];
    return '지지 ' + bf + (hasBatchim(bf) ? '은 ' : '는 ') + '속 글자 ' + sf + (hasBatchim(sf) ? '이 ' : '가 ') + elemTag(STEM_ELEM[dh[0]]) + '의 힘으로 들어와, 이 사주에서 ' + roleDesc(f.branchRole) + '의 몫을 합니다.';
  }
  function relTextFor(r, f) {
    var t = null;
    var hk = r.hitTxt || r.hit;
    if (HIT_REL_TXT[r.type] && hk) t = HIT_REL_TXT[r.type][hk];
    if (!t) t = TODAY_REL2[r.type];
    if (!t) return '';
    var nb = (f && f.natalBranches && f.natalBranches[r.pos] !== undefined) ? f.natalBranches[r.pos] : null;
    var txt = nb === null ? '' : fillTplSimple(t, relMap(r.pos, nb));
    if (r.type === '충' && hk !== 'good' && f && f.yeokma) txt += ' 원래 사주에 없던 역마가 함께 움직여 더 멀리 가게 됩니다.';
    return txt;
  }
  function flowBoostNote(f, tail) {
    if (!f || !f.boost || f.boost < 12) return '';
    var arr = [];
    if (f.joohu && f.joohu.stem === 'main') arr.push(f.joohu.elem === '화' ? '한겨울 조후의 햇살' : '한여름 조후의 단비');
    var hp = f.stemRels.filter(function (r) { return r.type === '천간합' && (r.role === '용신' || r.role === '희신'); })[0];
    if (hp) arr.push('천간합으로 열린 ' + elemTag(hp.elem));
    if (f.synergy) arr.push(f.synergy.name || '지장간 상생');
    if (f.jangsaeng) arr.push('장생의 생발');
    if (!arr.length) return '';
    var last = arr[arr.length - 1];
    return arr.join(', ') + (hasBatchim(last) ? '이' : '가') + ' 한꺼번에 들어와 ' + tail;
  }
  function todayWhySentences(res, a, tp, tf) {
    var out = [];
    var se = tf.stemElem;
    var sKo = STEM_FULL[tp.stem];
    out.push('오늘의 천간 ' + sKo + (hasBatchim(sKo) ? '은 ' : '는 ') + elemTag(se) + '의 힘을 가진 글자로, 내 사주에서는 ' + tf.stemRole + '에 놓입니다. ' + ROLE_MEAN[tf.stemRole]);
    if (tf.joohu && tf.joohu.stem) {
      var jp = joohuSeasonPhrase(res, a, tp.stem);
      if (jp) out.push(jp + ' ' + joohuRoleNote(tf));
    }
    for (var hi = 0; hi < tf.stemRels.length; hi++) {
      var hs1 = tf.stemRels[hi];
      if (hs1.type === '천간합' && (hs1.role === '용신' || hs1.role === '희신' || hs1.role === '기신')) out.push(stemHapSentence(tp.stem, hs1));
    }
    out.push(branchLine(tp.branch, tf));
    if (tf.synergy) out.push(synergySentence(tp.branch, tf));
    if (tf.rooted && tf.stemRole !== '한신') out.push('천간과 지지가 같은 뿌리를 쓰므로 그 힘이 하루 내내 안정적으로 이어집니다.');
    return out;
  }
  function relSentences(tf, maxN) {
    var list = tf.rels.slice().sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); });
    var out = [];
    for (var i = 0; i < list.length && out.length < (maxN || 1); i++) {
      var r = list[i];
      if (Math.abs(r.delta) < 0.8) continue;
      if (!TODAY_REL2[r.type]) continue;
      out.push(relTextFor(r, tf));
    }
    return out;
  }
  // rels 의 pos에 해당하는 지지 글자를 찾기 위한 작은 다리 (tf에 원국 지지 목록을 담아 둔다)
  function res_branchOfPos(pos, tf) { return (tf.natalBranches && tf.natalBranches[pos] !== undefined) ? tf.natalBranches[pos] : null; }
  function gongmangSentence(tf, a) {
    if (!tf.gongmang) return '';
    return '오늘 지지가 공망인 ' + a.gongmang.label + '에 들어 실속이 옅습니다. 욕심을 조금 줄이고 확인을 한 번 더 거치시길 권합니다.';
  }

  function computeFortune(res, a, now) {
    now = now || seoulNow();
    var tp = dayPillar(now.y, now.m, now.d);
    var tf = flowScore(res, a, tp.stem, tp.branch);
    tf.natalBranches = res.pillars.map(function (pl) { return pl.p.branch; });
    var dayStem = res.pillars[2].p.stem, myStemE = STEM_ELEM[dayStem];
    var tStemE = STEM_ELEM[tp.stem], tBranchE = BRANCH_ELEM[tp.branch];
    var tg = tenGod(dayStem, tp.stem), grp = TG_GROUP[tg];
    var btg = tenGod(dayStem, BRANCH_MAIN[tp.branch]), bgrp = TG_GROUP[btg];
    var score = Math.max(52, Math.min(96, tf.score));
    var seed = [now.key, dayStem, res.pillars[2].p.branch, tp.stem, tp.branch].join('|');
    var tk = STEM_KO[tp.stem] + BRANCH_KO[tp.branch];
    var mk = STEM_HANJA[dayStem] + '(' + STEM_KO[dayStem] + ')';
    var b1 = pickDet(seed + '|1', TODAY_1[grp]).replace(/\{tk\}/g, tk);
    var b2 = TODAY_2[grp];
    var b3 = TODAY_3[grp];
    var why = todayWhySentences(res, a, tp, tf);
    var relS = relSentences(tf, 1);
    var gmS = gongmangSentence(tf, a);
    var text = b1 + ' ' + why.join(' ') + (relS[0] ? ' ' + relS[0] : '') + (gmS ? ' ' + gmS : '') + ' ' + b3;
    var dayRel = branchRelFull(tp.branch, res.pillars[2].p.branch);
    var relKey = dayRel.length ? dayRel[0] : (tp.branch === res.pillars[2].p.branch ? '겹침' : null);
    var relLine = relS[0] || '';
    return {
      score: score, rel: elemRelation(tStemE, myStemE), text: text, sentences: text.split(/(?<=[.!])\s+/).length,
      todayStem: tStemE, todayBranch: tBranchE, myStem: myStemE, match: (tf.stemRole === '용신' || tf.stemRole === '희신') ? 'yong' : '',
      tenGod: tg, tenGodBranch: btg, treeGroup: bgrp,
      todayKo: STEM_KO[tp.stem] + BRANCH_KO[tp.branch], todayHan: STEM_HANJA[tp.stem] + BRANCH_HANJA[tp.branch],
      relKey: relKey, relLine: relLine, dateKey: now.key, tenGodGroup: grp,
      flow: { stemRole: tf.stemRole, branchRole: tf.branchRole, rooted: tf.rooted, gongmang: tf.gongmang, rels: tf.rels, stemRels: tf.stemRels },
      strength: a.strength.label, yong: a.ys.yong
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
    CHA: ['분위기로 사람을 끌어당깁니다.', '웃는 얼굴 하나로 좌중의 분위기를 바꿉니다.', '꾸미지 않아도 먼저 눈에 들어옵니다.'],
    INT: ['말의 속뜻을 먼저 읽습니다.', '겉으로 지나가는 일도 한 겹 더 들여다봅니다.', '조용히 오래 지켜보는 눈이 있습니다.'],
    AGI: ['새로운 곳에 가면 적응이 빠릅니다.', '발이 먼저 움직이고, 가는 곳마다 길이 생깁니다.', '변화가 와도 겁이 적습니다.'],
    ATK: ['여럿 앞에서 목소리에 힘이 실립니다.', '앞에 서면 사람들이 눈치를 살핍니다.', '한번 마음을 먹으면 밀어붙입니다.'],
    LUK: ['계산이 빠르고 손안이 알뜰합니다.', '기회가 오면 놓치지 않고 쥡니다.', '큰돈보다 새는 돈을 잘 막습니다.'],
    DEF: ['크게 흔들려도 다시 일어섭니다.', '참는 힘이 세고 쉽게 무너지지 않습니다.', '어려운 시기를 조용히 견뎌 냅니다.']
  };

  function computeStats(res, a) {
    var c = res.counts, total = res.total;
    var pct = {}; ELEMS.forEach(function (e) { pct[e] = c[e] / total; });
    var gp = {}; GROUPS.forEach(function (g) { gp[g] = a.groupPower[g] / 100; });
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
    return '가장 높은 것은 ' + nameOf[top.key] + ' ' + top.value + '점, 가장 낮은 것은 ' + nameOf[low.key] + ' ' + low.value + '점입니다. ' +
      '부족한 ' + josa(a.primary, '을', '를') + ' 채우면 ' + josa(s1, '이', '가') + ' 한층 안정됩니다.';
  }

  /* =========================================================
     사주 성향 읽기 (2~3문단)
     ========================================================= */
  function branchName(b) { return BRANCH_FULL[b]; }
  function relMap(pos, b) { return { pos: POS_KO[pos], b: branchName(b), bw: hasBatchim(branchName(b)) ? '과' : '와' }; }
  function safeBranchText(str) {
    return String(str || '');
  }
  function relPhraseList(a, n) {
    var pref = ['충', '형', '삼합', '육합', '파', '원진', '반합', '천간합', '천간충', '해', '자형', '방합', '반방', '겹침'];
    var arr = a.rels.all.slice();
    arr.sort(function (x, y) { return pref.indexOf(x.type) - pref.indexOf(y.type); });
    var out = [];
    for (var i = 0; i < arr.length && out.length < n; i++) {
      var k = safeBranchText(arr[i].ko);
      if (out.indexOf(k) < 0) out.push(k);
    }
    return out;
  }
  function pctOf(res, e) { return Math.round(res.counts[e] / res.total * 100); }
  function strengthWord(st) { return st.label === '신강' ? '신강' : (st.label === '신약' ? '신약' : '중화'); }

  function tendencyText(res, a) {
    var dm = DM_BANK[a.dayStem];
    var mi = MONTH_BRANCH_INDEX[a.monthBranch];
    var season = MONTH_SEASON[mi];
    var st = a.strength, ys = a.ys;
    var p1 = dm.line;
    var p2 = '태어난 달은 ' + MONTH_LINE[mi] + '입니다. ' + season + '에 태어난 사주라 계절의 성격이 그대로 묻어납니다. ' +
      '일간을 돕는 비겁과 인성의 힘을 견주면 ' + strengthWord(st) + ' 사주로, ' + GROUP_TEXT[a.domGroup].title + '이 가장 큰 몫을 차지합니다. ' + GROUP_TEXT[a.domGroup].body;
    var order = ELEMS.slice().sort(function (x, y) { return res.counts[y] - res.counts[x]; });
    var monthBf = BRANCH_FULL[a.monthBranch];
    var p3 = '오행의 무게는 ' + order.join(', ') + ' 차례로 놓입니다. ' +
      '월지 ' + monthBf + '에서 ' + a.gyeok.tg + '이 드러나 ' + a.gyeok.name + '의 실마리가 잡힙니다. ' +
      '용신은 ' + elemTag(ys.yong) + ', 희신은 ' + elemTag(ys.hui) + ', 기신은 ' + elemTag(ys.gi) + '입니다. ' +
      (st.label === '신강' ? '버티는 힘이 넘치니 ' + eTagEuro(ys.yong) + ' 덜어 내고 ' + eTagEuro(ys.hui) + ' 받아 내는 편이 좋습니다.' :
        (st.label === '신약' ? '스스로 서는 힘이 약하니 ' + eTagEuro(ys.yong) + ' 살리고 ' + eTagEuro(ys.hui) + ' 힘을 보태는 편이 좋습니다.' :
          '치우침이 적으니 ' + eTagEul(ys.yong) + ' 고루 챙기면 한 해가 안정됩니다.')) +
      (a.rels.all.length ? ' 원국에서는 ' + relPhraseList(a, 3).join(', ') + '의 관계가 눈에 띕니다.' : '') +
      (a.gongmang.natal.length ? ' ' + a.gongmang.natal.map(function (g) { return POS_KO[g.pos]; }).join('·') + '가 공망인 ' + a.gongmang.label + '에 들어 그 글자는 겉보다 실속이 옅습니다.' : '') +
      ' ' + dm.love;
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
    hap: '{o}은 {m}와 천간합으로 딱 붙는 인연입니다. 처음 만나도 오래 알던 사람처럼 말이 통하고, 한 사람이 흔들리면 다른 사람이 조용히 붙잡아 줍니다. 함께 있으면 돈도 같이 모입니다. 다만 너무 가까워져 서로 노력을 멈추면 금세 시들해집니다.',
    gensMe: '{o}은 {m}에게 힘을 보태 주는 사람입니다. 내가 지쳐 있을 때 먼저 연락이 오고, 일이 막힐 때 한 걸음 앞을 내다보는 한마디를 건넵니다. 손윗사람이나 선배가 이 유형이면 오래 가는 인연이 됩니다.',
    meGens: '{o}은 내가 아껴 주고 키워 주는 사람입니다. 곁에 두면 상대의 재주가 밖으로 드러나고, 같이 무언가를 만들 때 손이 잘 맞습니다. 다만 내가 주기만 하는 관계가 오래 이어지면 어느 날 갑자기 지칩니다.',
    same: '{o}은 {m}와 같은 뿌리입니다. 설명을 하지 않아도 통해서 편하지만, 둘 다 고집이 세어 한 번 부딪히면 양보를 잘 하지 않습니다. 한 사람이 먼저 접으면 관계가 오래 갑니다.',
    meConq: '{o}은 내가 이끌어야 편한 사람입니다. 자극이 되어 성장에 힘이 되지만, 주도권을 두고 팽팽해지기 쉽습니다. 한 발 물러서는 연습을 하면 의외로 오래 갑니다.',
    conqMe: '{o}은 나를 누르는 사람입니다. 배울 점이 많지만 오래 곁에 두면 맞추느라 지칩니다. 적당히 거리를 두고 가끔 보는 사이가 오히려 오래 갑니다.'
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
    var me = a.dayStem, meKo = STEM_FULL[me];
    var list = [];
    for (var i = 0; i < 10; i++) {
      if (i === me) continue;
      var rel = ilganRelation(me, i);
      list.push({ stem: i, ko: STEM_FULL[i], hanja: STEM_HANJA[i], rel: rel, score: ILGAN_SCORE[rel] + (i % 3), img: DM_BANK[i].image });
    }
    list.sort(function (x, y) { return y.score - x.score; });
    var good = list.slice(0, 5), bad = list.slice(-4).reverse();
    function reason(x) {
      var oKo = STEM_FULL[x.stem];
      var oEun = oKo + (hasBatchim(STEM_FULL[x.stem]) ? '은' : '는');
      var meWa = meKo + (hasBatchim(STEM_FULL[me]) ? '과' : '와');
      var meReul = meKo + (hasBatchim(STEM_FULL[me]) ? '을' : '를');
      return ILGAN_TEXT[x.rel].replace('{o}은', oEun).replace('{o}', oKo).replace('{m}와', meWa).replace('{m}를', meReul).replace('{m}', meKo).replace('{img}', x.img);
    }
    good.forEach(function (x) { x.reason = reason(x); });
    bad.forEach(function (x) { x.reason = reason(x); });
    var lines = [
      reason(good[0]),
      reason(good[1]),
      reason(bad[0]),
      '한마디로, ' + good.map(function (x) { return x.ko; }).join('·') + ' 일간에게서는 힘을 얻고, ' + bad.slice(0, 2).map(function (x) { return x.ko; }).join('·') + ' 일간에게서는 배울 점이 있어도 오래 부대끼면 지칩니다.'
    ];
    return { me: me, meKo: meKo, good: good, bad: bad, lines: lines };
  }

  /* =========================================================
     일주 종합 궁합 — 천간 10글자 + 지지 12글자(60갑자)
     · 천간: 천간합과 합화 오행 · 천간충 · 상생(생아·아생) · 상극(극아·아극) · 비화
     · 지지: 육합 · 삼합/반합 · 방합 · 충 · 형(삼형·상형·자형) · 파 · 해 · 원진
     ========================================================= */
  var CP_STEM_SCORE = { hap: 24, chung: -18, saengMe: 13, saengYou: 9, same: 3, conqYou: -4, conqMe: -7 };
  var CP_STEM_LABEL = { hap: '천간합', chung: '천간충', saengMe: '상생 생아', saengYou: '상생 아생', same: '비화', conqYou: '상극 아극', conqMe: '상극 극아' };
  var CP_STEM_HAP_NAME = ['갑기', '을경', '병신', '정임', '무계'];
  var CP_STEM_CHUNG_NAME = { '0-6': '갑경', '1-7': '을신', '2-8': '병임', '3-9': '정계' };
  var CP_BR_SCORE = { '육합': 16, '반합': 11, '방합': 6, '충': -16, '형': -8, '자형': -5, '원진': -9, '파': -7, '해': -5, same: 0 };
  var CP_BR_LABEL = { '육합': '육합', '반합': '반합', '방합': '방합', '충': '충', '형': '형', '자형': '자형', '원진': '원진', '파': '파', '해': '해', same: '같은 지지' };
  var CP_PAIR = {
    '육합': { '0-1': '자축', '2-11': '인해', '3-10': '묘술', '4-9': '진유', '5-8': '사신', '6-7': '오미' },
    '충': { '0-6': '자오', '1-7': '축미', '2-8': '인신', '3-9': '묘유', '4-10': '진술', '5-11': '사해' },
    '원진': { '0-7': '자미', '1-6': '축오', '2-9': '인유', '3-8': '묘신', '4-11': '진해', '5-10': '사술' },
    '해': { '0-7': '자미', '1-6': '축오', '2-5': '인사', '3-4': '묘진', '8-11': '신해', '9-10': '유술' },
    '파': { '0-9': '자유', '1-4': '진축', '2-11': '인해', '3-6': '오묘', '5-8': '사신', '7-10': '미술' }
  };
  var CP_SAMHAP_KO = SAMHAP.map(function (sp) { return sp.b.map(function (b) { return BRANCH_KO[b]; }).join(''); });
  var CP_BANGHAP_KO = BANGHAP.map(function (bp) { return bp.b.map(function (b) { return BRANCH_KO[b]; }).join(''); });

  var CP_STEM_TEXT = {
    hap: '{t}이 {m}와 천간합을 이뤄 {elem}로 합합니다. 타고난 글자가 서로를 끌어당겨, 처음 만난 순간부터 오래 알던 사람처럼 말이 통합니다. 한 사람이 흔들릴 때 다른 사람이 조용히 손을 내밀어 줍니다. 다만 둘만의 세계에 오래 머물면 바깥 일이 소홀해지니 각자의 약속도 함께 챙기십시오.',
    chung: '{t}이 {m}와 천간충으로 정면에서 부딪힙니다. 생각의 방향과 말의 속도가 정반대라, 처음에는 낯선 자극이 끌림으로 느껴지지만 가까워질수록 고집이 세게 맞섭니다. 답하기 전에 한 박자 늦추고, 맞는 말이라도 한 번 다듬어 전하십시오.',
    saengMe: '{t}이 {m}를 살려 줍니다. 상대의 재주와 여유가 내게 힘이 되어, 지쳐 있을 때 먼저 기댈 곳을 내어 줍니다. 나에게 {tgMe}로 들어오는 만큼 고마운 마음이 앞서지만, 받기만 하면 서운함이 쌓이니 먼저 챙기는 말도 건네십시오.',
    saengYou: '내 {m}가 {t}를 살려 줍니다. 내가 먼저 길을 열고 상대가 그 위를 키워 가는 모양이라, 함께 무언가를 만들 때 손이 잘 맞습니다. 다만 내가 베푸는 편에 서기 쉬우니, 상대에게도 고마움을 말할 기회를 남겨 두십시오.',
    same: '{t}이 {m}와 같은 {elem}의 글자입니다. 설명하지 않아도 마음이 통해 편하고 취향도 닮았습니다. 다만 같은 약점을 함께 안고 있어 한 번 틀어지면 둘 다 물러서지 않으니, 먼저 양보할 사람을 정해 두십시오.',
    conqMe: '{t}이 {m}를 극합니다. 나에게는 {tgMe}로 들어와 긴장과 자극을 주고, 상대에게는 내 {m}가 {tgYou}로 보여 챙기고 싶은 마음이 앞섭니다. 주도권을 두고 팽팽해지기 쉬우니 큰일은 상대에게 맡기고 살림은 내가 쥐는 식으로 나누어 보십시오.',
    conqYou: '내 {m}가 {t}를 극합니다. 나에게 상대는 {tgMe}로 보이고 상대에게 내 {m}는 {tgYou}로 들어와, 내가 이끌고 상대가 따르는 모양이 되기 쉽습니다. 답답해하지 않도록 상대의 의견을 끝까지 듣고 최종 답은 함께 정하십시오.'
  };
  var CP_BR_TEXT = {
    '육합': '{mb}와 {yb}가 육합을 이뤄 {elem}로 합합니다. 성격이 다른 두 사람이 한데 묶여, 곁에 있으면 마음이 놓이고 서로의 빈 곳을 채워 줍니다. 다만 너무 가까워지면 서로에게 기대기만 하게 되니 각자의 시간도 남겨 두십시오.',
    '반합': '{mb}와 {yb}가 {samko} 삼합 가운데 두 글자를 이뤄 {elem}국으로 반합합니다. 끌림과 함께 움직이는 힘이 생겨, 둘이 계획을 세우면 일이 빨리 굴러갑니다. 한 사람이 불을 지피면 다른 사람이 꾸준히 밀고 나가는 모양이 잘 맞습니다.',
    '방합': '{mb}와 {yb}가 {bangko} 방합에 함께 듭니다. 같은 방향을 바라보는 사이라 목표가 같을 때 큰 힘이 됩니다. 한 사람이 앞서면 다른 사람이 속도를 맞추어, 둘이 함께라면 혼자보다 멀리 갑니다.',
    '충': '{mb}와 {yb}가 충으로 정면에서 부딪힙니다. 생활 리듬과 고집이 정반대라 크고 작은 마찰이 잦습니다. 다만 서로가 모르는 세계를 열어 주는 자극이 되기도 하니, 규칙을 먼저 정해 두면 오히려 남다른 사이가 됩니다.',
    '형': '{mb}와 {yb}가 {grp} 형을 이룹니다. 서로의 방식을 굽히지 않아 사소한 일로 틀어지기 쉽습니다. 한 번은 상대의 말을 끝까지 듣는 규칙을 두십시오.',
    '자형': '두 일지가 같은 {mb}로 자형을 이룹니다. 닮은 만큼 같은 곳에서 함께 막히기 쉽습니다. 둘 다 머뭇거릴 때는 제삼자의 조언을 빌리십시오.',
    '파': '{mb}와 {yb}가 파를 이뤄 계획이 중간에 틀어지기 쉽습니다. 약속과 일정은 글로 남기고, 서로의 기대를 미리 맞춰 두십시오.',
    '해': '{mb}와 {yb}가 해를 이뤄 마음이 은근히 상하기 쉽습니다. 서운한 일을 쌓지 말고 그때그때 짧게 말하십시오.',
    '원진': '{mb}와 {yb}가 원진입니다. 가까울수록 서운함이 커지고 미워하면서도 곁을 맴도는 사이입니다. 서운함은 쌓기 전에 그때그때 꺼내십시오.',
    'same': '두 일지가 같은 {mb}입니다. 생활 습관이 닮아 편하지만 같은 약점도 함께 드러납니다. 한 사람이 먼저 양보하는 규칙을 두십시오.',
    'none': '두 일지 사이에 큰 합이나 충이 없습니다. 무난한 거리에서 서로의 속도를 맞추어 가는 사이입니다.'
  };
  var CP_SYN = {
    hap: {
      combine: '천간합과 지지의 합이 겹쳐, 타고난 글자가 두 겹으로 서로를 향합니다. 끌림이 처음부터 분명하고 곁에 있을수록 마음이 놓이는 조합입니다.',
      clash: '천간에서는 단단히 합하는데 지지는 부딪혀, 마음은 가는데 생활 방식이 달라 엇박자가 납니다. 좋아하는 마음과 현실의 규칙을 따로 맞춰 가야 합니다.',
      friction: '천간합이 두 사람을 단단히 묶어 주지만 지지에 작은 마찰이 있어, 가까울수록 사소한 서운함이 쌓이기 쉽습니다. 마음이 편할수록 말을 아끼지 마십시오.',
      none: '천간합이 중심을 잡아 주어 처음 만난 순간부터 편안합니다. 지지는 크게 부딪히지 않으니 무난하게 오래 가는 조합입니다.'
    },
    gen: {
      combine: '한 사람이 살려 주고 다른 사람이 키우는 흐름에 지지의 합까지 더해져, 함께하면 서로의 장점이 커집니다. 무리 없이 가까워지고 오래 곁에 두고 싶은 사이입니다.',
      clash: '서로를 살려 주는 마음은 있는데 지지가 부딪혀, 챙기려는 방식이 어긋나기 쉽습니다. 고마운 마음을 말로 자주 확인하십시오.',
      friction: '천천히 살려 주는 흐름이 있어 오래 볼수록 정이 깊어지지만, 지지의 마찰이 작은 오해를 만듭니다. 서운함은 쌓지 말고 짧게 말하십시오.',
      none: '서로를 살려 주는 천간 관계에 지지도 무난해, 함께 있으면 편안하고 오래 가는 조합입니다.'
    },
    chung: {
      combine: '천간은 정면으로 부딪히는데 지지는 서로를 끌어당겨, 밀고 당기는 힘이 강한 조합입니다. 다투다가도 금방 붙고, 붙었다가도 금방 틀어집니다.',
      clash: '천간과 지지가 모두 부딪히는 드문 조합이라 끌림과 갈등이 함께 큽니다. 서로 다른 사람이라는 것을 인정하고 규칙을 글로 정해 두어야 오래 갑니다.',
      friction: '천간충에 지지의 마찰까지 겹쳐, 말 한마디에 마음이 쉽게 상합니다. 감정이 오를 때는 답을 미루고 하루 뒤에 말하십시오.',
      none: '천간이 부딪혀 생각이 자주 갈리지만 지지는 잔잔해, 논쟁이 길어지지 않는 것이 다행입니다. 답을 내릴 때는 시간을 두고 만나십시오.'
    },
    conq: {
      combine: '한 사람이 이끄는 긴장이 있지만 지지의 합이 그 힘을 부드럽게 눅여 줍니다. 서로 밀고 당기는 가운데 끌림이 살아 있는 조합입니다.',
      clash: '천간의 극에 지지의 부딪힘이 겹쳐 주도권 다툼이 잦습니다. 누가 옳은지를 가리기보다 맡는 일의 범위를 나누어 정하십시오.',
      friction: '천간에서 한 사람이 누르는 구도에 지지의 마찰이 더해져, 참다가 한 번에 터지기 쉽습니다. 불만은 작을 때 꺼내십시오.',
      none: '천간에서 한 사람이 이끄는 구도지만 지지는 잔잔해, 역할을 나누면 무난하게 굴러갑니다.'
    }
  };
  var CP_TALK = {
    hap: '말이 잘 통해 설명을 줄여도 서로 알아듣습니다.',
    saengMe: '상대의 이야기가 내 생각을 넓혀 줍니다.',
    saengYou: '내가 꺼낸 생각을 상대가 잘 키워 줍니다.',
    same: '취향과 리듬이 닮아 함께 있어 편합니다.',
    conqMe: '상대의 날카로운 지적이 내가 못 본 곳을 짚어 줍니다.',
    conqYou: '내가 방향을 잡아 주면 상대가 편하게 따라옵니다.',
    chung: '서로 다른 시선 덕분에 한 사람만 봤다면 놓쳤을 답이 나옵니다.',
    combine: '지지에 합이 있어 함께 계획을 세우면 말이 빨리 맞고 일이 잘 굴러갑니다.',
    none: '무리 없이 편하게 어울리는 사이입니다.'
  };
  var CP_CLASH = {
    '충': '말의 속도와 고집이 정반대라 작은 일이 크게 번지기 쉽습니다.',
    '형': '서로의 방식을 굽히지 않아 사소한 일로 틀어집니다.',
    '자형': '닮은 약점이 함께 드러나 둘 다 같은 곳에서 막힙니다.',
    '원진': '가까울수록 서운함이 커져 말이 날카로워집니다.',
    '파': '약속이 중간에 틀어지면 서로 탓으로 번지기 쉽습니다.',
    '해': '은근한 서운함이 쌓여 나중에 한꺼번에 터집니다.',
    chung: '말의 속도와 고집이 정반대라 작은 일이 크게 번지기 쉽습니다.',
    conqMe: '상대가 기준을 세우려 하고 내가 맞서면 주도권 다툼이 됩니다.',
    conqYou: '내가 앞서 나가면 상대가 지친 기색을 보이기 쉽습니다.',
    none: '크게 부딪히는 곳은 적지만, 무관심이 쌓이면 멀어집니다.'
  };
  var CP_TUNE = {
    chung: '화가 오르면 답을 미루고 하루 뒤에 말하십시오. 일정과 약속은 글로 남기십시오.',
    hyeong: '서로의 방식을 고집할 때는 한 번 양보하는 규칙을 지키십시오. 정해 둔 것은 감정과 따로 다루십시오.',
    wonjin: '서운함은 그때그때 짧게 말하고 밤에 혼자 곱씹지 마십시오.',
    conq: '역할을 나누십시오. 큰일은 상대에게 맡기고 작은 습관은 내가 정하는 식이 좋습니다.',
    none: '한 달에 한 번은 서로의 기대를 솔직하게 나누고, 각자의 시간도 남겨 두십시오.'
  };
  var CP_ELEM_ACT = {
    목: '산책과 독서, 식물 키우기처럼 자라나는 일이 잘 맞습니다.',
    화: '요리와 여행, 공연 보기처럼 온도를 올리는 일이 잘 맞습니다.',
    토: '집 꾸미기와 살림 계획, 천천히 쌓는 저축이 잘 맞습니다.',
    금: '가계부와 일정표를 가지런히 하기, 깔끔한 약속이 잘 맞습니다.',
    수: '물가 산책과 대화, 조용한 독서가 잘 맞습니다.'
  };
  var CP_CARE = {
    '충': '말다툼이 붙을 때는 잠시 밖을 거닐며 열을 식히십시오.',
    '형': '서로의 방식을 고집할 때는 한 번 양보하는 규칙을 지키십시오.',
    '자형': '둘 다 머뭇거릴 때는 제삼자의 조언을 빌리십시오.',
    '원진': '서운함을 밤새 곱씹지 말고 그날 안에 짧게 말하십시오.',
    '파': '큰 약속은 글로 남기고, 일정이 바뀌면 바로 알리십시오.',
    '해': '농담과 충고의 선을 지키십시오. 상대가 예민한 날은 한 발 물러서십시오.',
    chung: '맞는 말이라도 한 번 다듬어 전하고, 답은 하루 뒤로 미루십시오.',
    conqMe: '주도권을 두고 다투기보다 맡는 일을 나누어 정하십시오.',
    conqYou: '상대의 의견을 끝까지 들은 뒤에 내 생각을 말하십시오.',
    none: '안일하게 넘어가지 않도록 한 달에 한 번은 서로의 마음을 물어보십시오.'
  };
  var CP_HABIT = '고맙다는 말과 미안하다는 말을 아끼지 말고, 한 주에 한 번은 둘만의 저녁 시간을 정해 두십시오.';

  function cpPairKey(a, b) { return a < b ? (a + '-' + b) : (b + '-' + a); }
  function cpFill(tpl, map) {
    var t = String(tpl);
    ['t', 'm', 'mb', 'yb', 'tgMe', 'tgYou', 'elem', 'grp', 'samko', 'bangko'].forEach(function (k) {
      var w = map[k];
      if (w === undefined || w === null || w === '') return;
      t = t.replace(new RegExp('\\{' + k + '\\}이', 'g'), josa(w, '이', '가'))
        .replace(new RegExp('\\{' + k + '\\}가', 'g'), josa(w, '이', '가'))
        .replace(new RegExp('\\{' + k + '\\}를', 'g'), josa(w, '을', '를'))
        .replace(new RegExp('\\{' + k + '\\}와', 'g'), josa(w, '과', '와'))
        .replace(new RegExp('\\{' + k + '\\}과', 'g'), josa(w, '과', '와'))
        .replace(new RegExp('\\{' + k + '\\}은', 'g'), josa(w, '은', '는'))
        .replace(new RegExp('\\{' + k + '\\}는', 'g'), josa(w, '은', '는'))
        .replace(new RegExp('\\{' + k + '\\}을', 'g'), josa(w, '을', '를'))
        .replace(new RegExp('\\{' + k + '\\}로', 'g'), josa(w, '으로', '로'));
    });
    Object.keys(map).forEach(function (k) { if (map[k] !== undefined && map[k] !== null) t = t.split('{' + k + '}').join(map[k]); });
    return t;
  }
  function cpStemRel(me, th) {
    var meKo = STEM_KO[me], thKo = STEM_KO[th];
    var eMe = STEM_ELEM[me], eTh = STEM_ELEM[th];
    var key, short, elem = '';
    if (STEM_HAP[me] === th) {
      key = 'hap';
      var ci = Math.min(me, th) % 5;
      short = CP_STEM_HAP_NAME[ci] + '합';
      elem = STEM_HAP_ELEM[ci];
    } else if (STEM_CHUNG[me] === th) {
      key = 'chung';
      short = CP_STEM_CHUNG_NAME[cpPairKey(me, th)] + '충';
    } else if (eMe === eTh) {
      key = 'same'; short = '비화'; elem = eMe;
    } else if (ELEM_GEN[eTh] === eMe) {
      key = 'saengMe'; short = eTh + '생' + eMe;
    } else if (ELEM_GEN[eMe] === eTh) {
      key = 'saengYou'; short = eMe + '생' + eTh;
    } else if (ELEM_CONQ[eTh] === eMe) {
      key = 'conqMe'; short = thKo + meKo + '극';
    } else {
      key = 'conqYou'; short = meKo + thKo + '극';
    }
    var tgMe = tenGod(me, th), tgYou = tenGod(th, me);
    var hl;
    if (key === 'hap') hl = '천간 ' + short + ' · ' + elem + (hasBatchim(elem) ? '으로' : '로') + ' 합';
    else if (key === 'chung') hl = '천간 ' + short;
    else if (key === 'same') hl = '천간 비화';
    else if (key === 'saengMe') hl = '천간 ' + short + ' · 생아';
    else if (key === 'saengYou') hl = '천간 ' + short + ' · 아생';
    else if (key === 'conqMe') hl = '천간 ' + short + ' · 극아';
    else hl = '천간 ' + short + ' · 아극';
    var text = cpFill(CP_STEM_TEXT[key], { t: STEM_FULL[th], m: STEM_FULL[me], elem: elem, tgMe: tgMe, tgYou: tgYou });
    return { key: key, label: CP_STEM_LABEL[key], short: short, elem: elem, score: CP_STEM_SCORE[key], tgMe: tgMe, tgYou: tgYou, headline: hl, text: text };
  }
  function cpHyeongGroup(a, b) {
    if (a === b) return SELF_HYEONG.indexOf(a) >= 0 ? 'self' : '';
    if ([2, 5, 8].indexOf(a) >= 0 && [2, 5, 8].indexOf(b) >= 0) return '인사신';
    if ([1, 10, 7].indexOf(a) >= 0 && [1, 10, 7].indexOf(b) >= 0) return '축술미';
    if ((a === 0 && b === 3) || (a === 3 && b === 0)) return '자묘';
    return '';
  }
  function cpBranchRels(a, b) {
    var out = [], i, pk = cpPairKey(a, b);
    function push(key, name, elem, group) {
      var hl, chip;
      if (key === '형') { hl = name + ' 형 · ' + group; chip = name + ' ' + group + ' 형'; }
      else if (key === '자형') { hl = name + ' 자형'; chip = name + ' 자형'; }
      else if (key === '반합' || key === '방합') { hl = name + ' ' + key + ' ' + elem + '국'; chip = name + ' ' + key + ' ' + elem + '국'; }
      else if (key === '육합') { hl = name + ' 육합 ' + elem; chip = name + ' 육합 ' + elem; }
      else { hl = name + ' ' + CP_BR_LABEL[key]; chip = name + ' ' + CP_BR_LABEL[key]; }
      out.push({ key: key, label: CP_BR_LABEL[key], name: name, elem: elem || '', group: group || '', score: CP_BR_SCORE[key], hl: hl, chip: chip });
    }
    if (a === b) {
      if (SELF_HYEONG.indexOf(a) >= 0) push('자형', BRANCH_KO[a] + BRANCH_KO[a], '', '');
      else out.push({ key: 'same', label: CP_BR_LABEL.same, name: '', elem: '', group: '', score: 0, hl: '같은 지지', chip: '같은 지지' });
      return out;
    }
    if (YUKHAP[a] === b) push('육합', CP_PAIR['육합'][pk], YUKHAP_ELEM[a], '');
    for (i = 0; i < SAMHAP.length; i++) if (SAMHAP[i].b.indexOf(a) >= 0 && SAMHAP[i].b.indexOf(b) >= 0) {
      var sn = SAMHAP[i].b.filter(function (x) { return x === a || x === b; }).map(function (x) { return BRANCH_KO[x]; }).join('');
      push('반합', sn, SAMHAP_ELEM[i], CP_SAMHAP_KO[i]);
    }
    for (i = 0; i < BANGHAP.length; i++) if (BANGHAP[i].b.indexOf(a) >= 0 && BANGHAP[i].b.indexOf(b) >= 0) {
      var bn = BANGHAP[i].b.filter(function (x) { return x === a || x === b; }).map(function (x) { return BRANCH_KO[x]; }).join('');
      push('방합', bn, BRANCH_ELEM[BANGHAP[i].b[0]], CP_BANGHAP_KO[i]);
    }
    if (CHUNG[a] === b) push('충', CP_PAIR['충'][pk], '', '');
    var hg = cpHyeongGroup(a, b);
    if (hg && hg !== 'self') {
      var hn = [a, b].sort(function (x, y) { return x - y; }).map(function (x) { return BRANCH_KO[x]; }).join('');
      push('형', hn, '', hg);
    }
    if (WONJIN[a] === b) push('원진', CP_PAIR['원진'][pk], '', '');
    if (PA[a] === b) push('파', CP_PAIR['파'][pk], '', '');
    if (HAE[a] === b) push('해', CP_PAIR['해'][pk], '', '');
    return out;
  }
  function cpTier(total, stemKey, has) {
    if (stemKey === 'hap' && (has['육합'] || has['반합'] || has['방합'])) return { tier: 'top', label: '천지합' };
    if (stemKey === 'chung' && has['충']) return { tier: 'low', label: '천지충' };
    if (total >= 84) return { tier: 'top', label: '매우 잘 맞는 조합' };
    if (total >= 72) return { tier: 'good', label: '잘 맞는 조합' };
    if (total >= 58) return { tier: 'mid', label: '무난한 조합' };
    if (total >= 46) return { tier: 'caution', label: '노력이 필요한 조합' };
    return { tier: 'low', label: '부딪힘이 큰 조합' };
  }
  function iljuCompatFull(meS, meB, thS, thB) {
    meS = ((meS % 10) + 10) % 10; thS = ((thS % 10) + 10) % 10;
    meB = ((meB % 12) + 12) % 12; thB = ((thB % 12) + 12) % 12;
    var stem = cpStemRel(meS, thS);
    var rels = cpBranchRels(meB, thB);
    var has = {}, delta = 0;
    rels.forEach(function (r) { has[r.key] = true; delta += r.score; });
    var total = clamp(Math.round(50 + stem.score + delta), 20, 99);
    var tt = cpTier(total, stem.key, has);
    var fmap = { mb: BRANCH_FULL[meB], yb: BRANCH_FULL[thB] };
    rels.forEach(function (r) {
      r.text = cpFill(CP_BR_TEXT[r.key] || '', { mb: fmap.mb, yb: fmap.yb, elem: r.elem, grp: r.group, samko: r.group, bangko: r.group });
    });
    var texts = rels.length ? rels.map(function (r) { return r.text; }) : [cpFill(CP_BR_TEXT.none, fmap)];
    var branchHeadline = rels.length ? '지지 ' + rels.map(function (r) { return r.hl; }).join(' · ') : '지지 합충 없음';
    var branchChip = rels.length ? rels.map(function (r) { return r.chip; }).join(' · ') : '합충 없음';

    var sg = { hap: 'hap', saengMe: 'gen', saengYou: 'gen', same: 'gen', chung: 'chung', conqMe: 'conq', conqYou: 'conq' }[stem.key];
    var bg;
    if (has['충'] || has['형'] || has['자형']) bg = 'clash';
    else if (has['육합'] || has['반합'] || has['방합']) bg = 'combine';
    else if (has['원진'] || has['파'] || has['해']) bg = 'friction';
    else bg = 'none';

    var thF = STEM_FULL[thS], meF = STEM_FULL[meS];
    var stemPhrase = cpFill({
      hap: '천간에서는 {t}이 {m}와 합해 {elem}로 묶이고',
      chung: '천간에서는 {t}이 {m}와 정면으로 부딪히고',
      saengMe: '천간에서는 {t}이 {m}를 살려 주고',
      saengYou: '천간에서는 {m}가 {t}를 살려 주고',
      same: '천간에서는 두 사람이 같은 {elem} 글자로 닮고',
      conqMe: '천간에서는 {t}이 {m}를 극하고',
      conqYou: '천간에서는 {m}가 {t}를 극하고'
    }[stem.key], { t: thF, m: meF, elem: stem.elem });
    var firstC = rels.filter(function (r) { return r.key === '육합' || r.key === '반합' || r.key === '방합'; })[0];
    var firstX = rels.filter(function (r) { return r.key === '충' || r.key === '형' || r.key === '자형'; })[0];
    var firstF = rels.filter(function (r) { return r.key === '원진' || r.key === '파' || r.key === '해'; })[0];
    var branchPhrase;
    if (bg === 'combine') branchPhrase = '지지에서는 ' + firstC.name + ' ' + josa(firstC.label, '이', '가') + ' 이뤄져 끌림이 있습니다';
    else if (bg === 'clash') branchPhrase = '지지에서는 ' + firstX.name + ' ' + josa(firstX.label, '이', '가') + ' 걸려 부딪힙니다';
    else if (bg === 'friction') branchPhrase = '지지에서는 ' + firstF.name + ' ' + josa(firstF.label, '이', '가') + ' 숨어 마음이 상하기 쉽습니다';
    else branchPhrase = '지지에서는 큰 합충 없이 잔잔합니다';
    var p1 = stemPhrase + ', ' + branchPhrase + '. 두 글자를 합친 점수는 ' + total + '점으로 ' + tt.label + '입니다.';
    var p2 = CP_SYN[sg][bg];

    var talk = [], tips = [];
    var posTalk;
    if (stem.key === 'hap' || stem.key === 'saengMe' || stem.key === 'saengYou' || stem.key === 'same') posTalk = CP_TALK[stem.key];
    else if (firstC) posTalk = CP_TALK.combine;
    else if (stem.key === 'conqMe' || stem.key === 'conqYou' || stem.key === 'chung') posTalk = CP_TALK[stem.key];
    else posTalk = CP_TALK.none;
    talk.push({ k: '통하는 곳', v: posTalk });

    var negBr = rels.filter(function (r) { return CP_BR_SCORE[r.key] < 0; }).sort(function (x, y) { return x.score - y.score; })[0];
    var clashV;
    if (negBr) clashV = CP_CLASH[negBr.key];
    else if (stem.key === 'chung' || stem.key === 'conqMe' || stem.key === 'conqYou') clashV = CP_CLASH[stem.key];
    else clashV = CP_CLASH.none;
    talk.push({ k: '부딪히는 곳', v: clashV });

    var tuneKey;
    if (has['충'] || stem.key === 'chung') tuneKey = 'chung';
    else if (has['형'] || has['자형']) tuneKey = 'hyeong';
    else if (has['원진'] || has['해'] || has['파']) tuneKey = 'wonjin';
    else if (stem.key === 'conqMe' || stem.key === 'conqYou') tuneKey = 'conq';
    else tuneKey = 'none';
    talk.push({ k: '조율법', v: CP_TUNE[tuneKey] });

    var actElem = stem.key === 'hap' ? stem.elem : (firstC && firstC.elem ? firstC.elem : STEM_ELEM[thS]);
    tips.push({ k: '같이 하면', v: CP_ELEM_ACT[actElem] });
    var careKey = negBr ? negBr.key : (stem.key === 'chung' || stem.key === 'conqMe' || stem.key === 'conqYou' ? stem.key : 'none');
    tips.push({ k: '조심할 때', v: CP_CARE[careKey] });
    tips.push({ k: '오래 가는 습관', v: CP_HABIT });

    var basis = stem.label + (rels.length ? ' · ' + rels.map(function (r) { return r.label; }).join(' · ') : '');
    return {
      meStem: meS, meBranch: meB, thStem: thS, thBranch: thB,
      meKo: STEM_KO[meS] + BRANCH_KO[meB], meHanja: STEM_HANJA[meS] + BRANCH_HANJA[meB],
      thKo: STEM_KO[thS] + BRANCH_KO[thB], thHanja: STEM_HANJA[thS] + BRANCH_HANJA[thB],
      meFull: STEM_FULL[meS] + ' · ' + BRANCH_FULL[meB], thFull: STEM_FULL[thS] + ' · ' + BRANCH_FULL[thB],
      stem: stem,
      branch: { rels: rels, delta: delta, headline: branchHeadline, chip: branchChip, texts: texts, has: has },
      total: total, tier: tt.tier, tierLabel: tt.label, basis: basis,
      summary: [p1, p2], talk: talk, tips: tips
    };
  }
  function iljuCompatRank(meS, meB) {
    var all = [];
    for (var i = 0; i < 60; i++) {
      var s = i % 10, b = i % 12;
      if (s === meS && b === meB) continue;
      var r = iljuCompatFull(meS, meB, s, b);
      all.push({ idx: i, stem: s, branch: b, ko: STEM_KO[s] + BRANCH_KO[b], hanja: STEM_HANJA[s] + BRANCH_HANJA[b], score: r.total, tier: r.tier, tierLabel: r.tierLabel, basis: r.basis, stemKey: r.stem.key });
    }
    all.sort(function (x, y) { return y.score - x.score || x.idx - y.idx; });
    return { all: all, best: all[0], worst: all[all.length - 1], top: all.slice(0, 8), bottom: all.slice(-6).reverse(), count: all.length };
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
      .replace(/축토|축월/g, '░')
      .replace(/자·축|축·인/g, '░')
      .replace(/[자축인묘진사오미신유술해]{1,3}(육합|반합|방합|반방|삼합|충|형|자형|파|해|원진|겹침)/g, '░')
      .replace(/축 (?=육합|반합|방합|반방|삼합|충|형|자형|파|해|원진|겹침)/g, '░')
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
  var ST_GROUP_TXT = { 비겁: '비견·겁재', 식상: '식신·상관', 재성: '편재·정재', 관성: '편관·정관', 인성: '편인·정인' };
  var STAT_WEAPON = {
    CHA: '분위기로 사람을 끌어당기는 힘이 가장 셉니다.',
    INT: '남들이 그냥 넘기는 일을 한 번 더 들여다보는 눈이 가장 밝습니다.',
    AGI: '새로운 곳에 발을 들여도 금방 적응하는 속도가 가장 빠릅니다.',
    ATK: '여럿 앞에 서도 목소리에 힘이 실리는 존재감이 가장 큽니다.',
    LUK: '돈과 숫자를 현실적으로 계산하는 감각이 가장 좋습니다.',
    DEF: '크게 흔들려도 다시 일어서는 버티는 힘이 가장 좋습니다.'
  };
  var DOM_STRENGTH = {
    비겁: '혼자 정해도 흔들리지 않고, 같은 편과 뭉치면 몇 배로 세집니다.',
    식상: '머릿속 생각을 말과 글로 바로 꺼내서 사람을 설득합니다.',
    재성: '기회가 보이면 계산이 먼저 끝나 있고, 쥐어야 할 것은 놓치지 않습니다.',
    관성: '해야 할 일과 지켜야 할 선을 또렷하게 세워 주변이 믿습니다.',
    인성: '읽고 헤아려서 남들이 놓친 맥락을 붙잡습니다.'
  };
  var GROUP_TIRED = {
    비겁: '다만 그 힘이 지나치면 남의 말이 귀에 들어오지 않으니, 하루에 한 번은 고개를 끄덕여 주십시오.',
    식상: '다만 밖으로 많이 꺼낸 날일수록 속이 허해져 혼자 조용히 아무것도 안 하는 시간이 필요합니다.',
    재성: '다만 눈앞의 성과를 쫓다 보면 스스로를 몰아세워 일정이 비는 날 오히려 불안해합니다.',
    관성: '다만 자기에게 들이대는 잣대가 너무 날카로워 남의 일까지 떠안고 나서야 지친 것을 압니다.',
    인성: '다만 생각이 길어지면 발이 먼저 멈춰 준비만 하다 기회를 놓치기 쉽습니다.'
  };
  var ENV = {
    비겁: '주도권을 쥘 수 있는 작은 팀이나 내 이름이 걸린 일에서 실력이 제대로 나옵니다.',
    식상: '만들어 바로 보여 줄 수 있는 일이 잘 맞습니다. 글, 영상, 수업, 소개하는 일에서 재주가 크게 드러납니다.',
    재성: '성과가 숫자로 보이고 보상으로 이어지는 일에서 실력이 돈이 됩니다.',
    관성: '역할과 권한이 분명한 조직, 규칙을 직접 세울 수 있는 직책에서 가장 단단해집니다.',
    인성: '조용히 깊이 파고들 수 있는 연구, 기획, 기록 환경에서 집중력이 오래 갑니다.'
  };
  var SEASON_FIT = {
    겨울: '겨울 태생답게 차분하고 규칙적인 환경에서 실력이 고르게 쌓입니다.',
    봄: '봄 태생답게 사람과 아이디어가 오가는 곳에서 새 일이 빠르게 붙습니다.',
    여름: '여름 태생답게 밖으로 드러나고 경쟁이 있는 환경에서 의욕이 살아납니다.',
    가을: '가을 태생답게 목표가 또렷하고 마무리가 중요한 일에서 성과가 깔끔하게 남습니다.'
  };
  var TOP_STAT_LINE = {
    CHA: '사람을 상대하는 일, 첫인상이 중요한 일에서 강합니다. 상담, 영업, 무대처럼 얼굴을 드러내는 일이 잘 맞습니다.',
    INT: '남들이 대충 넘기는 부분을 짚어냅니다. 기획, 분석, 상담처럼 한 번 더 파고드는 일이 잘 맞습니다.',
    AGI: '새 일을 벌이고 옮겨 다니는 데 거침이 없습니다. 이직, 외주, 여행처럼 변화가 많은 환경에서 앞서 나갑니다.',
    ATK: '앞에 세워 두면 믿음이 갑니다. 리더, 발표, 협상처럼 대표로 나서는 일이 어울립니다.',
    LUK: '돈이 오가는 계산이 빠릅니다. 장사, 협상, 살림처럼 숫자를 챙기는 일에서 실력이 드러납니다.',
    DEF: '버티는 힘이 남다릅니다. 오래 걸리는 프로젝트나 힘든 시기를 견디는 일에서 끝내 이깁니다.'
  };
  var LOW_TIP = {
    CHA: '표정을 조금만 풀어도 반응이 달라집니다. 첫인사에서 한마디 더 붙이는 습관을 들이십시오.',
    INT: '바로 단정하지 말고 하루 묵혔다가 답하십시오. 메모를 쓰면 놓치는 일을 줄일 수 있습니다.',
    AGI: '새 일은 작게라도 일단 시작하고, 일정에 마감을 적어 두면 움직임이 붙습니다.',
    ATK: '큰 무대보다 작은 모임에서 말을 먼저 꺼내 보십시오. 발표 전에 소리 내어 한 번 읽으면 훨씬 낫습니다.',
    LUK: '용돈 장부와 자동이체 정리를 한 달에 한 번만 해도 새는 돈이 눈에 보입니다.',
    DEF: '힘들 때 혼자 버티지 말고 사람을 부르십시오. 잠과 밥을 먼저 챙기면 회복이 빨라집니다.'
  };
  var ELEM_TIPS = {
    목: ['아침에 창문을 열고 10분 산책해 보십시오. 나무가 많은 길이면 더 좋습니다.', '책상에 초록 잎 화분 하나를 두고, 주말마다 흙을 직접 만져 주십시오.'],
    화: ['점심때 밖에 나가 햇빛을 10분쯤 쬐어 보십시오.', '따뜻한 차 한 잔을 곁에 두고, 붉은색이나 주황색 소품 하나를 들이십시오.'],
    토: ['세 끼 제때 먹고 밤 12시 전에 누워 보십시오.', '베이지색이나 노란색 소품을 들이고, 화분 흙을 직접 만져 보십시오.'],
    금: ['흰색, 회색, 은색 소품을 곁에 두고 옷장을 한 번 정돈해 보십시오.', '숨을 길게 내쉬는 호흡을 5분씩, 잠들기 전에 해 보십시오.'],
    수: ['물 한 잔을 자주 마시고, 일주일에 한두 번 물가를 걸어 보십시오.', '밤에 일기 세 줄을 쓰고, 어두운 파랑이나 검정 소품도 곁에 두십시오.']
  };
  var YEAR_BODY = {
    비겁: '어릴 때부터 내 고집이 또렷해서 친구들 사이에서도 앞에 서는 편이었습니다.',
    식상: '어릴 때부터 말과 만들기로 재주를 보였습니다. 가만히 있는 것을 견디지 못했습니다.',
    재성: '어릴 때부터 현실감각이 빨라 용돈과 집안일을 먼저 챙겼습니다.',
    관성: '어릴 때부터 어른의 말을 잘 듣고 규칙을 지켜 주변의 기대를 받았습니다.',
    인성: '어릴 때부터 책과 혼자 노는 시간을 좋아했습니다. 생각이 깊은 아이였습니다.'
  };
  var MONTH_BODY = {
    비겁: '직장에서도 같은 편과 뭉칠 때 힘이 나고, 여럿이 함께 성과를 내는 일이 잘 맞습니다.',
    식상: '직장에서도 내가 만든 것으로 평가받는 일이 잘 맞습니다. 보고서, 발표, 기획처럼 보여 주는 일에서 앞섭니다.',
    재성: '직장에서도 성과와 숫자로 평가받는 일이 잘 맞습니다. 영업이나 관리처럼 성과가 돈으로 이어지는 곳에서 강합니다.',
    관성: '직장에서도 책임과 직급으로 인정받습니다. 조직 안에서 기준을 세우고 관리하는 일이 잘 맞습니다.',
    인성: '직장에서도 배우고 가르치는 일이 잘 맞습니다. 연구, 교육, 기획처럼 파고드는 일에서 오래 갑니다.'
  };
  var DAY_BODY = {
    비겁: '배우자나 가까운 사람과는 친구처럼 편하게 지내지만, 주도권을 두고 다투면 서로 물러서지 않습니다.',
    식상: '배우자에게 편하게 기대고, 집에서 밥상 이야기처럼 소소한 즐거움을 중요하게 여깁니다.',
    재성: '배우자에게 알뜰하고 가정을 현실적으로 꾸려 갑니다. 돈 이야기를 편하게 꺼내는 사이가 좋습니다.',
    관성: '배우자에게 예의를 갖추고 집안 규칙을 잘 챙깁니다. 다만 고개를 숙이는 데 시간이 걸립니다.',
    인성: '배우자에게도 혼자만의 시간이 필요하다는 것을 알아줍니다. 집에서 조용히 책을 읽는 시간을 좋아합니다.'
  };
  var HOUR_BODY = {
    비겁: '나이가 들어서도 자기 일을 놓지 않고 계속 일합니다.',
    식상: '나이가 들어서도 취미나 재주를 사람들 앞에 보여 주는 일이 이어집니다.',
    재성: '나이가 들어서도 살림을 챙기고 돈을 굴리는 감각이 더 또렷해집니다.',
    관성: '나이가 들어서도 책임을 맡고 사람을 이끄는 역할이 남습니다.',
    인성: '나이가 들어서도 배우고 가르치는 일로 오래 활동합니다.'
  };
  var WORK_MONEY = {
    비겁: ['일은 남이 시키는 것보다 내가 규칙을 정하는 일이 잘 맞습니다. 혼자 움직일 때 속도가 나고, 내가 정할 권한이 없으면 금세 지칩니다.',
      '돈은 같이 벌기보다 내 손으로 챙길 때 남습니다. 동업이나 공동 지출은 처음에 분담을 확실히 정해 두어야 뒤에 다투지 않습니다.'],
    식상: ['일은 머리보다 손이 먼저 움직입니다. 기획하고 만들어서 보여 주는 일이면 지치지 않고 오래 합니다.',
      '돈은 재주를 팔아 번 돈이 오래 남습니다. 글, 영상, 수업, 수리처럼 기술이나 취향을 돈으로 바꾸는 일이 잘 맞습니다.'],
    재성: ['일은 목표가 숫자로 보이면 몰입이 빠릅니다. 성과급, 수수료처럼 성과가 바로 돈이 되는 일에서 강합니다.',
      '돈은 버는 것보다 새는 것을 먼저 막아야 모입니다. 구독료, 자동이체, 카드 할부를 달마다 한 번씩 훑어보십시오.'],
    관성: ['일은 맡은 범위를 또렷하게 받아야 성과가 납니다. 책임과 권한이 분명한 직책에서 신뢰가 쌓입니다.',
      '돈은 월급처럼 정해진 흐름이 안정적입니다. 단타보다 모아서 목돈으로 묶는 방식이 잘 맞습니다.'],
    인성: ['일은 준비가 끝났을 때 실력이 나옵니다. 자격증이나 공부처럼 증명이 쌓이는 일에서 강합니다.',
      '돈은 급하게 쫓으면 모이지 않습니다. 남보다 조금 늦어도 꼼꼼하게 계획한 것이 오래 남습니다.']
  };
  var BODYLINE = {
    1: '앞에 나서면 사람들이 따라옵니다. 일을 맡게 되면 끝까지 해냅니다.',
    0: '아이디어는 많은데 마무리 단계에서 체력이 떨어집니다. 마감 전에 잠과 밥을 먼저 챙겨야 합니다.'
  };
  var LOVE_CONFLICT = {
    비겁: '다툴 때 지지 않으려고 해서 이겨도 손해입니다. 가까운 사람일수록 한 발 먼저 물러서는 편이 낫습니다.',
    식상: '기분이 올라오면 말이 먼저 나갑니다. 말끝을 조금만 다듬어도 다툼이 절반으로 줄어듭니다.',
    재성: '일이 바쁘면 연애가 뒤로 밀립니다. 바쁘다고 말한 뒤에 안부를 한 줄 꼭 붙이십시오.',
    관성: '참다가 한 번에 터집니다. 서운할 때 그때그때 말하는 연습이 필요합니다.',
    인성: '서운해도 말하지 않고 속으로 쌓습니다. 상대는 눈치를 채지 못해 나만 더 서운해집니다.'
  };
  var SHINSAL_LOVE = {
    dohwa: '도화가 있어 연애 기회는 많은데, 여러 사람을 동시에 챙기다 한 사람이 지칠 수 있습니다.',
    hongyeom: '홍염이 있어 감정 표현이 셉니다. 설렐 때보다 식은 뒤의 태도가 관계를 가릅니다.',
    wonjin: '원진이 걸려 있어 가까운 사람일수록 서운함이 큽니다. 말을 쌓아 두지 마십시오.',
    gwimun: '귀문이 있어 상대의 기색을 지나치게 읽습니다. 하지 않아도 될 생각으로 혼자 상처받습니다.',
    baekho: '백호가 있어 화가 나면 말이 세게 나갑니다. 소리부터 낮추는 편이 좋습니다.',
    gwaegang: '괴강이 있어 한 번 정하면 상대가 무어라 해도 꺾이지 않습니다. 양보할 한 가지는 미리 정해 두십시오.',
    yeokma: '역마가 있어 한곳에 오래 머물지 못하니, 떨어져 사는 연애나 서로 자주 움직이는 관계가 오히려 잘 맞습니다.',
    hwagae: '화개가 있어 혼자 있는 시간이 길어지면 연락이 뜸해집니다. 먼저 안부를 보내는 습관이 필요합니다.',
    cheoneul: '천을귀인 덕에 힘들 때마다 도와주는 사람이 있습니다. 그 사람들을 소홀히 하지 마십시오.',
    jangseong: '장성이 있어 관계에서도 앞에 서려 하니, 상대가 조용히 지칠 수 있습니다.',
    munchang: '문창이 있어 좋았을 때는 글로 마음을 잘 표현하지만, 화가 나면 말 대신 문자만 남깁니다.'
  };
  var RELATE_COND = {
    목: '나를 존중하면서도 내 선택을 관리하려 하지 않는 사람입니다. 각자 할 일이 뚜렷한 관계가 오래 갑니다.',
    화: '감정을 숨기지 않고 바로 말해 주는 사람입니다. 내가 뜨거울 때 한 박자 차분하게 맞춰 주는 사람이 좋습니다.',
    토: '약속을 지키고 흔들리지 않는 사람입니다. 신뢰가 한 번 쌓이면 좀처럼 바뀌지 않습니다.',
    금: '말과 행동이 앞뒤가 같은 사람입니다. 어물쩍 넘어가거나 변명을 늘어놓으면 바로 마음이 닫힙니다.',
    수: '대화가 통하고 생각이 넓은 사람입니다. 같이 읽고 상상할 거리가 있는 관계가 오래 갑니다.'
  };
  var RELATE_KEEP = {
    1: '곁에 사람을 오래 두려면 내가 먼저 약한 모습을 보여 주어야 합니다. 끝까지 센 모습만 보이면 사람이 떠납니다.',
    0: '곁에 사람을 오래 두려면 서로 혼자만의 시간을 허락해야 합니다. 붙어 있으려 할수록 먼저 지칩니다.'
  };
  var TODAY_DO = {
    인성: '미뤄 둔 서류 하나, 답장 하나부터 마치십시오. 오전에 책상 위만 10분 치워도 머리가 맑아집니다.',
    비겁: '혼자 정해야 할 일은 오전에 마치고, 돈이나 역할을 나누는 이야기는 숫자를 적어서 꺼내십시오.',
    식상: '머릿속 아이디어를 세 줄로 적어서 하나 보내십시오. 오늘은 말보다 짧은 글이 잘 통합니다.',
    재성: '구독료, 자동이체, 카드 내역을 한 번 훑어보십시오. 쓰지 않는 구독 두어 개를 덜어 내면 기분이 좋아집니다.',
    관성: '오늘 할 일 세 가지를 적으십시오. 윗사람이 준 일은 마감과 범위를 글로 확인해 두십시오.'
  };
  var TODAY_AVOID = {
    인성: '생각만 하다 하루를 보내지 마십시오. 밤늦게 혼자 곱씹지 말고 일찍 주무십시오.',
    비겁: '지난 일로 자존심 싸움을 하지 마십시오. 오늘 내가 맞다는 것을 이기려 해도 남는 것이 없습니다.',
    식상: '감정이 실린 문자를 그대로 보내지 마십시오. 초안을 쓰고 10분 뒤에 다시 읽어 보십시오.',
    재성: '충동구매와 큰 지출은 하루 미뤄 두십시오. 오늘은 새로 쓰기보다 새는 곳을 막는 날입니다.',
    관성: '남이 시킨 일까지 다 떠안지 마십시오. 내 일이 아니라는 말을 부드럽게 전하십시오.'
  };
  var TODAY_WORD = {
    인성: '오늘은 안 하던 일을 다시 꺼내 보는 날입니다.',
    비겁: '내 방식대로 밀되, 한 번은 남의 말을 끝까지 들으십시오.',
    식상: '말보다 한 줄 글이 오늘의 무기입니다.',
    재성: '새는 돈부터 막으십시오. 오늘은 그것이 돈을 버는 일입니다.',
    관성: '기준을 세우되, 자기에게만은 한 칸 느슨하게 두십시오.'
  };

  var ROLE_NAME = { '용신': '용신', '희신': '희신', '기신': '기신', '구신': '구신', '한신': '한신' };
  var NEED_PHRASE = { '화': '한기를 데울 화', '수': '더위를 식힐 수', '금': '들뜬 것을 가라앉힐 금', '목': '막힌 흙을 틔울 목', '토': '흩어진 것을 모을 토' };
  function joohuSentence(a) {
    var j = a.ys.joohu;
    var need = NEED_PHRASE[j.need];
    if (a.ys.override) return '계절의 한난을 먼저 보아 조후용신으로 ' + need + '을 잡았습니다.';
    if (j.met) return '계절로 보면 ' + need + '가 필요하지만 사주에 이미 그 힘이 넉넉히 들어 있어 조후는 크게 급하지 않습니다.';
    return '계절로 보면 ' + need + '가 아쉽지만 조후보다 강한 곳을 덜고 약한 곳을 채우는 억부가 급해 용신은 ' + elemTag(a.ys.yong) + '으로 잡았습니다.';
  }
  function strengthSummary(a) {
    var st = a.strength;
    if (st.label === '신강') return '일간을 돕는 비겁과 인성의 힘이 넉넉해 신강한 사주입니다';
    if (st.label === '신약') return '일간을 돕는 비겁과 인성의 힘이 모자라 신약한 사주입니다';
    return '일간을 돕는 비겁과 인성의 힘이 고르게 갖춰져 중화인 사주입니다';
  }
  function yongsinSentence(a) {
    var ys = a.ys;
    return '용신은 ' + elemTag(ys.yong) + ', 희신은 ' + elemTag(ys.hui) + ', 기신은 ' + elemTag(ys.gi) + ', 구신은 ' + elemTag(ys.gu) + '입니다. ' + ys.ybWhy + '으로 ' + eTagEul(ys.yong) + ' 세웠습니다.';
  }
  function hiddenSentence(res, a) {
    var parts = [];
    res.pillars.forEach(function (pl, i) {
      var hs = a.hidden[i].map(function (h) { return STEM_FULL[h.stem] + ' ' + h.days; }).join('·');
      parts.push(POS_KO[i] + ' ' + BRANCH_FULL[pl.p.branch] + ' ' + hs);
    });
    var gStem = STEM_FULL[a.gyeok.stem];
    return '지지 속에 숨은 천간인 지장간을 풀면 ' + parts.join(', ') + '입니다. ' + (a.gyeok.exposed ? '월지 지장간의 ' + a.gyeok.label + ' ' + gStem + (hasBatchim(gStem) ? '이 ' : '가 ') + '천간에 드러나 ' + a.gyeok.name + '을 이루었습니다.' : '월지 지장간이 천간으로 드러나지 않아 ' + a.gyeok.name + '의 빛이 은근합니다.');
  }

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
    var st = a.strength, ys = a.ys;
    var tag3 = st.label === '신강' ? (yang ? '직진형' : '뚝심형') : (st.label === '신약' ? (yang ? '확산형' : '차분형') : '균형형');
    var tags = [dm.tag, GROUP_TAG[a.domGroup], tag3];
    var chips = [['강약', st.label + ' ' + st.score + '점'], ['용신', elemTag(ys.yong)], ['희신', elemTag(ys.hui)], ['기신', elemTag(ys.gi)]];
    var persona = [
      dm.line,
      strengthSummary(a) + '. 가장 무게가 실린 십성은 ' + a.domGroup + '이며, ' + GROUP_TEXT[a.domGroup].body + ' ' + GROUP_TIRED[a.domGroup],
      yongsinSentence(a) + ' ' + joohuSentence(a),
      a.gyeok.name + '의 실마리가 잡힙니다. ' + ENV[a.domGroup] + ' ' + SEASON_FIT[season]
    ];

    var shin = a.shinsal.map(function (it) {
      var d = SHINSAL_BY_ID[it.id];
      var where = it.hits.join(', ');
      var basis = d.basis.replace('{hit}', where).replace('{day}', a.dayKo)
        .replace('{dk}', STEM_FULL[a.dayStem]);
      return { id: it.id, name: d.name, hanja: d.hanja, tagline: d.tagline, where: where, basis: basis, desc: d.desc, strong: d.strong, caution: d.caution };
    });

    function pillarPara(i, body) {
      var pl = res.pillars[i], p = pl.p;
      var tgS = i === 2 ? '일간' : a.tgStems[i];
      var tgB = a.tgBranches[i];
      var hidden = a.hidden[i].map(function (h) { return STEM_FULL[h.stem] + ' ' + h.tg; }).join(', ');
      var rooted = a.roots[i] && a.roots[i].rooted ? '천간이 지지에 뿌리를 두어 힘이 단단합니다' : '천간이 지지에 뿌리를 두지 못해 힘이 조금 가볍습니다';
      var head = pl.label + ' ' + STEM_KO[p.stem] + BRANCH_KO[p.branch] + ' · ' + tgS + '·' + tgB;
      return head + '\n' + '숨은 글자는 ' + hidden + '이고, ' + rooted + '. ' + body;
    }
    var pillarsParas = [
      hiddenSentence(res, a)
    ];
    var pArr = [
      pillarPara(0, YEAR_BODY[TG_GROUP[a.tgStems[0]]]),
      pillarPara(1, MONTH_BODY[TG_GROUP[a.tgStems[1]]]),
      pillarPara(2, DAY_BODY[TG_GROUP[a.tgBranches[2]]]),
      a.hasHour ? pillarPara(3, HOUR_BODY[TG_GROUP[a.tgStems[3]]])
        : '시주는 모름으로 남겨 둡니다. 후반의 흐름은 아직 열려 있으니 지금의 선택으로 만들어 가면 됩니다.'
    ];
    var pillarsParasAll = pillarsParas.concat(pArr);
    var workBody = st.label === '신강'
      ? '스스로를 믿고 밀고 나가는 힘이 셉니다. 다만 기신 ' + eTagYi(ys.gi) + ' 넘치면 고집과 피로가 함께 커지니, 용신 ' + eTagEuro(ys.yong) + ' 밖에 내놓고 덜어 내는 일을 늘 곁에 두십시오.'
      : (st.label === '신약'
        ? '아이디어와 재주는 많은데 중간에 체력이 떨어집니다. 용신 ' + elemTag(ys.yong) + '과 희신 ' + eTagYi(ys.hui) + ' 가까이 두고, 혼자 오래 버티기보다 손을 빌리는 편이 오래 갑니다.'
        : '치우침이 적어 어떤 환경에서도 제 몫을 해냅니다. 용신 ' + eTagEul(ys.yong) + ' 한 해의 기준으로 삼으면 흔들림이 적습니다.');
    var workParas = [WORK_MONEY[a.domGroup][0], WORK_MONEY[a.domGroup][1], workBody];
    var loveParas = [dm.love, LOVE_CONFLICT[a.domGroup]];
    for (var si = 0; si < a.shinsal.length; si++) {
      var sl = SHINSAL_LOVE[a.shinsal[si].id];
      if (sl) { loveParas.push(sl); break; }
    }
    var loveYong = '잘 맞는 상대는 희신 ' + eTagWa(ys.hui) + ' 통하는 사람입니다. ' + eTagEul(ys.hui) + ' 데리고 오는 ' +
      ic.good.filter(function (x) { return STEM_ELEM[x.stem] === ys.hui || STEM_ELEM[x.stem] === ys.yong; }).slice(0, 3).map(function (x) { return x.ko; }).join('·') + ' 일간이 곁에 있으면 마음이 오래 편합니다.';
    loveParas.push(loveYong);
    var dayBf = BRANCH_FULL[a.dayBranch];
    if (a.gongmang.natal.some(function (g) { return g.pos === 2; })) loveParas.push('다만 배우자궁 ' + dayBf + (hasBatchim(dayBf) ? '이 ' : '가 ') + '공망인 ' + a.gongmang.label + '에 들어 있어, 가까워질수록 서운함을 말로 풀어야 합니다.');
    var relateParas = [RELATE_COND[ys.yong], RELATE_KEEP[st.label === '신강' ? 1 : 0], '희신 ' + eTagYi(ys.hui) + ' 들어오는 사람, 곧 ' + ys.hui + ' 오행이 넉넉한 상대와는 말이 잘 통합니다.'];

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
      doIt: TODAY_DO[grp], avoid: TODAY_AVOID[grp], word: TODAY_WORD[grp], relKey: f.relKey || null, relLine: f.relLine || '',
      role: f.flow ? f.flow.stemRole : '', gongmang: !!(f.flow && f.flow.gongmang)
    };
    return {
      persona: { kicker: stats.title, title: dm.image, tags: tags, paras: persona, chips: chips },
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
          { head: '타고난 네 글자', paras: pillarsParasAll },
          { head: '일·돈 버는 방식', paras: workParas },
          { head: '연애할 때, 부딪힐 때', paras: loveParas },
          { head: '오래 보는 사이', paras: relateParas }
        ]
      },
      ilgan: ilgan,
      today: today
    };
  }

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
    관성: ['새는 돈을 막는 날', '숫자를 맞춰 보는 날'],
    인성: ['쓰기보다 아껴 둘 날', '미뤄 둔 계산을 꺼내는 날'],
    비겁: ['지갑이 열리기 쉬운 날', '지출을 한 번 더 보는 날']
  };
  var W_HEAD = {
    재성: '오늘은 {tk} 일진이 들어와 돈과 성과를 맡는 재성의 힘이 밝아집니다. 어제는 지나쳤던 숫자가 눈에 들어오고, 어디에 얼마를 써야 할지가 또렷하게 갈립니다.',
    식상: '오늘은 {tk} 일진이 재주를 밖으로 꺼내는 식상에 힘을 싣습니다. 머릿속에만 두었던 재주를 꺼내 보이면 그것이 그대로 값으로 이어집니다.',
    관성: '오늘은 {tk} 일진이 규율과 책임을 맡는 관성의 기준을 세웁니다. 새로 벌이기보다 새는 돈을 막고, 내야 할 것과 받아야 할 것을 가려내기에 알맞습니다.',
    인성: '오늘은 {tk} 일진이 배움과 회복을 맡는 인성에 무게를 싣습니다. 급하게 쓰기보다 장부와 약관을 천천히 읽을수록 답이 깔끔하게 나옵니다.',
    비겁: '오늘은 {tk} 일진이 나와 같은 편을 뜻하는 비겁의 기세를 올립니다. 함께 쓰는 돈이나 나눠 낼 몫에서 말이 어긋나기 쉬우니 지갑을 조금 단단히 쥐시길 권합니다.'
  };
  var W_BRANCH = {
    재성: '지지에도 재성이 함께해 오후로 갈수록 계산이 빨라집니다.',
    식상: '지지에 식상이 함께해 누군가에게 보여 주거나 말로 꺼내는 일이 돈으로 이어집니다.',
    관성: '지지에 관성이 함께해 정해진 기한과 금액을 지키는 태도가 신뢰를 만듭니다.',
    인성: '지지에 인성이 함께해 서류와 약관을 꼼꼼히 읽는 데서 이득이 나옵니다.',
    비겁: '지지에 비겁이 함께해 누군가와 나눠 쓰거나 함께 벌자는 말에 흔들리기 쉽습니다.'
  };
  var W_REL = {
    육합: '일지와 육합을 이뤄, 집안 살림이나 가까운 사람과 얽힌 돈이 부드럽게 풀립니다.',
    반합: '일지와 반합을 이뤄, 미뤄 둔 거래나 정산이 사람을 통해 다시 돌아옵니다.',
    충: '일지와 충을 이뤄, 예상하지 못한 지출이나 일정 변경이 생기기 쉽습니다. 여유분을 남겨 두십시오.',
    원진: '일지와 원진이 걸려, 가까운 사람과 돈 이야기를 꺼내다 서운한 말이 오갈 수 있습니다.',
    파: '일지와 파가 걸려, 잡아 둔 일정이나 견적이 중간에 틀어지기 쉽습니다.',
    형: '일지와 형이 이뤄, 서로의 계산이 부딪히니 숫자를 글로 남겨 두는 편이 좋습니다.'
  };
  var W_DO = {
    재성: '구독료와 자동이체, 카드 내역을 한 번 훑어보십시오. 쓰지 않는 내역 두어 개만 덜어 내도 마음이 한층 가볍습니다.',
    식상: '재주를 파는 일을 하나 걸어 보십시오. 글, 사진, 수업, 손재주처럼 남에게 보여 줄 수 있는 것을 꺼내면 반응이 돌아옵니다.',
    관성: '청구서와 납부 날짜를 확인하고, 새는 돈의 구멍을 하나만 막으십시오.',
    인성: '약관과 영수증을 다시 읽어 보십시오. 미뤄 둔 정산 하나를 오전에 마치면 마음이 가볍습니다.',
    비겁: '같이 쓰는 돈은 오늘 숫자를 적어서 말하십시오. 누가 얼마를 냈는지 종이에 남겨 두면 뒤에 다툼이 없습니다.'
  };
  var W_AVOID = {
    재성: '충동구매와 큰 지출은 하루만 미뤄 두십시오. 오늘 산 물건은 내일 보면 절반이 필요 없어 보입니다.',
    식상: '완벽하게 다듬느라 내보내지 못하는 일을 조심하십시오. 초안부터 내보내는 편이 낫습니다.',
    관성: '남의 부탁을 대신 떠안아 대신 내주는 일을 삼가십시오. 오늘은 내 몫의 계산부터 마치십시오.',
    인성: '생각만 하다 하루를 넘기지 마십시오. 계산은 초안으로 마치고 선택은 내일로 미뤄도 좋습니다.',
    비겁: '친구나 동료를 대신해 돈을 내주지 마십시오. 오늘은 내 지갑부터 챙기십시오.'
  };

  var J_TITLE = {
    관성: ['맡은 일이 커지는 날', '기준을 세우는 날'],
    식상: ['만든 것을 보여 주는 날', '말과 손이 앞서는 날'],
    인성: ['미룬 서류를 꺼내는 날', '배운 것을 꺼내 쓰는 날'],
    비겁: ['내 방식이 통하는 날', '앞에 서게 되는 날'],
    재성: ['성과가 숫자로 보이는 날', '일이 손에 잡히는 날']
  };
  var J_HEAD = {
    관성: '오늘은 {tk} 일진이 일의 기준과 책임을 맡는 관성의 기틀을 세웁니다. 해야 할 일이 분명해지고, 누가 맡긴 일도 범위가 눈에 들어옵니다.',
    식상: '오늘은 {tk} 일진이 만들고 표현하는 식상에 힘을 싣습니다. 기획서와 보고, 발표처럼 밖으로 꺼내는 일이 잘 풀립니다.',
    인성: '오늘은 {tk} 일진이 배움과 회복을 맡는 인성에 무게를 싣습니다. 밀어붙이기보다 읽고 고쳐 쓰는 일에서 답이 나옵니다.',
    비겁: '오늘은 {tk} 일진이 내 주관과 같은 편을 뜻하는 비겁을 세웁니다. 남의 말에 쉽게 휘둘리지 않고 내 방식대로 밀고 싶어지며, 동료와 손을 맞추면 힘이 몇 배로 커집니다.',
    재성: '오늘은 {tk} 일진이 성과와 숫자를 맡는 재성을 앞에 둡니다. 눈에 보이는 성과를 챙기기에 좋아, 오늘 매듭지은 일은 평가로 남습니다.'
  };
  var J_BRANCH = {
    관성: '지지에 관성이 함께해 윗사람이나 일정의 압박이 더 커지지만, 그만큼 책임도 분명해집니다.',
    식상: '지지에 식상이 함께해 오후로 갈수록 말이 잘 통하고 손이 빨리 움직입니다.',
    인성: '지지에 인성이 함께해 누가 준 조언이나 자료에서 힌트를 얻습니다.',
    비겁: '지지에 비겁이 함께해 동료와 뭉치거나 역할을 나누는 일이 생깁니다.',
    재성: '지지에 재성이 함께해 오늘 애쓴 일이 성과나 보상으로 이어지기 쉽습니다.'
  };
  var J_REL = {
    육합: '일지와 육합을 이뤄, 같이 일하는 사람이나 거래처와 손이 잘 맞습니다.',
    반합: '일지와 반합을 이뤄, 다른 사람을 통해 막힌 업무가 풀립니다.',
    충: '일지와 충을 이뤄, 일정이 갑자기 바뀌거나 지시가 틀어지기 쉽습니다. 마감을 일찍 잡으십시오.',
    원진: '일지와 원진이 걸려, 가까운 동료의 말이 유난히 신경 쓰일 수 있습니다.',
    파: '일지와 파가 걸려, 약속한 일정이 어긋나기 쉬우니 확인 문자를 한 번 더 남기십시오.',
    형: '일지와 형이 이뤄, 윗사람이나 동료와 고집이 부딪히기 쉽습니다.'
  };
  var J_DO = {
    관성: '오늘 할 일 세 가지만 적어 보십시오. 윗사람이 맡긴 일은 마감과 범위를 글로 확인해 두십시오.',
    식상: '머릿속 아이디어를 세 줄로 적어 하나 보내십시오. 오늘은 말보다 짧은 글이 잘 통합니다.',
    인성: '미뤄 둔 서류 하나, 답장 하나부터 마치십시오. 책상 위만 10분 치워도 머리가 맑아집니다.',
    비겁: '혼자 정해야 할 일은 오전에 마치고, 역할을 나누는 이야기는 숫자를 적어서 꺼내십시오.',
    재성: '오늘 매듭지을 일을 하나만 정해 끝까지 마치십시오. 성과를 숫자로 남겨 두면 보고가 쉬워집니다.'
  };
  var J_AVOID = {
    관성: '남이 시킨 일까지 다 떠안지 마십시오. 안 되는 것은 안 된다고 부드럽게 말하십시오.',
    식상: '감정이 실린 답장을 그대로 보내지 마십시오. 초안을 쓰고 10분 뒤에 다시 읽어 보십시오.',
    인성: '생각만 하다 하루를 넘기지 마십시오. 밤늦게 혼자 곱씹지 말고 일찍 주무십시오.',
    비겁: '지난 일로 자존심 싸움을 벌이지 마십시오. 오늘 내가 맞다는 것을 이기려 해도 남는 것이 없습니다.',
    재성: '충동적으로 새 일을 벌이지 마십시오. 오늘은 벌여 둔 일을 닫는 것이 먼저입니다.'
  };

  var L_HEAD = {
    식상: '오늘은 {tk} 일진이 표현과 감정을 맡는 식상에 힘을 싣습니다. 마음에 둔 말이 있다면 오늘 꺼내야 훨씬 잘 먹힙니다.',
    관성: '오늘은 {tk} 일진이 진지함과 책임을 맡는 관성을 불러냅니다. 가벼운 농담보다 한 번 더 진심을 보여 주는 편이 통합니다.',
    인성: '오늘은 {tk} 일진이 마음을 읽는 눈을 밝히는 인성에 힘을 싣습니다. 상대의 빈말이 아닌 진심을 헤아리게 됩니다.',
    비겁: '오늘은 {tk} 일진이 내 생각을 세우는 비겁을 올립니다. 내 마음이 앞서고 상대의 기분은 뒤로 밀리기 쉬우니 조심하십시오.',
    재성: '오늘은 {tk} 일진이 현실 감각을 깨우는 재성을 등장시킵니다. 설렘만큼이나 약속과 시간 같은 실제 조건이 눈에 들어옵니다.'
  };
  var L_TAIL = {
    식상: '짧게라도 먼저 안부를 보내십시오. 오늘 먼저 건넨 말이 관계의 온도를 올립니다.',
    관성: '약속한 시간과 말을 정확히 지키십시오. 오늘의 성실함이 신뢰를 한 칸 쌓습니다.',
    인성: '상대의 말을 끊지 말고 끝까지 들어 주십시오. 오늘은 들은 만큼 마음이 가까워집니다.',
    비겁: '한 박자 멈추고 상대의 이야기를 먼저 들으십시오. 오늘의 고집은 관계를 멀게 만듭니다.',
    재성: '비용이나 일정처럼 눈에 보이는 조건을 맞춰 두면 다툼이 줄어듭니다.'
  };
  var L_REL = {
    육합: '오늘 일진이 내 일지와 육합을 이뤄 곁에 있는 사람과 마음이 나란히 맞춰집니다. 고백이나 화해를 하기에도 좋은 날입니다.',
    반합: '오늘 일진이 내 일지와 반합을 이뤄 오래 끊겼던 연락이 사람을 통해 다시 이어집니다.',
    충: '오늘 일진이 내 일지와 부딪힙니다. 서운한 말이 튀어나오기 쉬우니 답장은 한 박자 늦게 보내십시오.',
    원진: '오늘 일진이 내 일지와 어긋납니다. 가까운 사람의 한마디가 오래 남을 수 있으니 마음에 담아 두지 마십시오.',
    파: '오늘 일진이 내 일지와 틀어집니다. 잡아 둔 약속이 흔들릴 수 있으니 시간을 여유 있게 잡으십시오.',
    형: '오늘 일진이 내 일지와 부딪힙니다. 서로 고집이 세져 같은 말을 반복하게 되니 한 번은 양보하십시오.'
  };
  var L_EXTRA = {
    hap: '천간합이 들어와 누구와도 말이 부드럽게 통합니다. 첫인상이 오래 남는 날입니다.',
    dohwa: '도화 글자가 들어와 가만히 있어도 눈길이 먼저 꽂힙니다. 새 인연이 붙기 쉬운 날입니다.',
    hongyeom: '홍염이 함께해 표정과 목소리에 온도가 오릅니다. 설렘이 얼굴에 그대로 드러납니다.'
  };

  var S_HEAD = {
    비겁: '오늘은 {tk} 일진이 사람과 사람을 잇는 비겁을 통해 동료나 친구가 먼저 다가오게 합니다. 같이 뭉치면 힘이 커집니다.',
    식상: '오늘은 {tk} 일진이 말과 표현을 맡는 식상을 살려 모임이나 대화에서 내 한마디가 분위기를 바꿉니다.',
    인성: '오늘은 {tk} 일진이 귀와 눈을 열어 주는 인성을 살립니다. 윗사람이나 선배가 건네는 한마디가 큰 도움이 됩니다.',
    관성: '오늘은 {tk} 일진이 예의와 선을 또렷하게 만드는 관성을 세웁니다. 어른 앞에서는 조심스럽지만 맡은 역할은 믿음을 줍니다.',
    재성: '오늘은 {tk} 일진이 현실적인 이야기를 꺼내게 하는 재성을 불러냅니다. 사람과 만나 밥값이나 일정 같은 실제 이야기가 오갑니다.'
  };
  var S_TAIL = {
    비겁: '여럿이 어울리는 모임에서 한 번은 남의 말을 끝까지 들으십시오. 오늘의 고집이 벽이 됩니다.',
    식상: '고맙다는 말도 서운하다는 말도 짧게 한 번에 전하십시오.',
    인성: '소식이 끊긴 사람에게 안부를 보내기 좋습니다. 다만 생각이 길어지면 연락을 미루게 되니 지금 문자를 보내십시오.',
    관성: '참는 역할을 맡기 쉬운 날입니다. 다 맞춰 주다 지치니 안 되는 것은 안 된다고 말하십시오.',
    재성: '일 이야기로 사람이 서운해할 수 있습니다. 짧은 안부 한 통이면 금세 풀립니다.'
  };

  var TOPIC_TAIL = {
    '용신': {
      wealth: '오늘은 돈의 흐름이 유난히 잘 돌아갑니다.',
      work: '맡은 일이 술술 풀리기 좋습니다.',
      love: '마음이 먼저 가까워지는 날입니다.',
      social: '사람들이 먼저 손을 내미는 날입니다.'
    },
    '희신': {
      wealth: '새는 돈을 막고 들어오는 돈을 챙기기 좋습니다.',
      work: '곁의 도움을 받아 일이 매끄럽게 굴러갑니다.',
      love: '표현이 훨씬 잘 먹힙니다.',
      social: '곁의 사람이 든든하게 도와줍니다.'
    },
    '기신': {
      wealth: '지갑이 열리기 쉬우니 큰 지출은 하루 미뤄 두십시오.',
      work: '일이 무겁게 붙으니 새로 벌이기보다 맡은 일을 닫는 데 집중하십시오.',
      love: '서운한 말이 나가기 쉬우니 한 박자 늦춰 말하십시오.',
      social: '피곤한 약속은 줄이고 혼자 쉬는 시간을 남기십시오.'
    },
    '구신': {
      wealth: '작은 지출이 새어 나가기 쉬우니 내역을 한 번 훑어보십시오.',
      work: '일이 꼬이기 쉬우니 마감과 범위를 글로 남기십시오.',
      love: '사소한 오해가 커지기 쉬우니 짧게라도 확인하십시오.',
      social: '말이 앞서면 오해를 사기 쉬우니 오늘은 듣는 데 집중하십시오.'
    },
    '한신': {
      wealth: '큰 변화 없이 하던 대로 하면 됩니다.',
      work: '무리 없이 하던 일을 이어 가기 좋습니다.',
      love: '잔잔하게 곁을 지키면 됩니다.',
      social: '편안한 사람들과 어울리면 됩니다.'
    }
  };
  function topicReason(a, tp, tf, kind) {
    var se = tf.stemElem, dh = tf.domHidden, hs = dh[0], he = STEM_ELEM[hs];
    var sKo = STEM_FULL[tp.stem];
    var head = '오늘 천간 ' + sKo + (hasBatchim(sKo) ? '은 ' : '는 ') + elemTag(se) + '의 힘을 지녔습니다. ';
    var mKo = tf.joohu ? (BRANCH_KO[tf.joohu.monthBranch] + '월') : '';
    var s1;
    if (tf.joohu && tf.joohu.stem === 'main' && ROLE_PTS[tf.stemRole] < 0) {
      s1 = head + '본래 이 사주에 ' + tf.stemRole + '으로 놓이지만, ' + (tf.joohu.elem === '화' ? ('한겨울 ' + mKo + '의 조후를 데우는 햇살') : '한여름의 조후를 식히는 단비') + '로 크게 쓰입니다. ' + ROLE_MEAN[tf.stemRole];
    } else if (tf.joohu && tf.joohu.stem === 'sub' && ROLE_PTS[tf.stemRole] < 0) {
      s1 = head + '본래 이 사주에 ' + tf.stemRole + '으로 놓이지만, 조후로 ' + (tf.joohu.elem === '화' ? '불씨를 보태는 글자' : '열기를 덜어 주는 글자') + '라 오늘은 부드럽게 봅니다. ' + ROLE_MEAN[tf.stemRole];
    } else {
      s1 = head + '이 사주에서는 ' + tf.stemRole + '에 놓입니다. ' + ROLE_MEAN[tf.stemRole];
    }
    var s2;
    var hsf = STEM_FULL[hs];
    if (tf.branchRole === tf.stemRole) s2 = '지지에 든 ' + hsf + '도 ' + elemTag(he) + '로 같은 역할을 거들어, 오늘의 기세가 한층 안정됩니다.';
    else s2 = '지지에 든 ' + hsf + (hasBatchim(hsf) ? '은 ' : '는 ') + elemTag(he) + '로 이 사주 ' + tf.branchRole + '에 해당해, 치우치지 않게 균형을 잡아 줍니다.';
    return s1 + ' ' + s2 + ' ' + TOPIC_TAIL[tf.stemTail][kind];
  }
  function topicRelSentence(tf, preferDay) {
    var list = tf.rels.filter(function (r) { return Math.abs(r.delta) >= 0.8; });
    if (!list.length) return '';
    if (preferDay) {
      var day = list.filter(function (r) { return r.pos === 2; });
      if (day.length) list = day;
    }
    list = list.slice().sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); });
    var r = list[0];
    if (!TODAY_REL2[r.type]) return '';
    return relTextFor(r, tf);
  }
  function topicGongmang(tf, a) {
    return tf.gongmang ? '다만 오늘 지지가 공망인 ' + a.gongmang.label + '에 들어, 겉으로 드러난 일보다 실속은 옅습니다.' : '';
  }

  function computeTodayTopics(res, a, fortune, now) {
    now = now || seoulNow();
    var f = fortune || computeFortune(res, a, now);
    var tp = dayPillar(now.y, now.m, now.d);
    var tf = flowScore(res, a, tp.stem, tp.branch);
    var dayStem = a.dayStem, dayBranch = a.dayBranch;
    var ts = tp.stem, tb = tp.branch;
    var tg = tenGod(dayStem, ts), grp = TG_GROUP[tg];
    var btg = tenGod(dayStem, BRANCH_MAIN[tb]), bgrp = TG_GROUP[btg];
    var tk = STEM_KO[ts] + BRANCH_KO[tb];
    var seed = [now.key, dayStem, dayBranch, ts, tb].join('|');
    var base = tf.score;
    var roles = a.ys.roles;
    var dayRelTypes = branchRelFull(tb, dayBranch);
    var hasBadDayRel = dayRelTypes.indexOf('충') >= 0 || dayRelTypes.indexOf('원진') >= 0 || dayRelTypes.indexOf('파') >= 0;
    var hasGoodDayRel = dayRelTypes.indexOf('육합') >= 0 || dayRelTypes.indexOf('반합') >= 0;

    /* --- 재물운 --- */
    var WGS = { 재성: 5, 식상: 3, 관성: 0, 인성: -1, 비겁: -4 };
    var WGB = { 재성: 4, 식상: 2, 관성: 0, 인성: 0, 비겁: -3 };
    var wd = WGS[grp] + WGB[bgrp];
    if (tf.stemTone > 0) wd += 2;
    if (tf.stemTone < 0) wd -= 2;
    if (hasBadDayRel) wd -= 3; else if (hasGoodDayRel) wd += 2;
    if (tf.gongmang) wd -= 2;
    var wealthScore = clampScore(base + wd);
    var wParas = [fillTpl(W_HEAD[grp], { tk: tk }), topicReason(a, tp, tf, 'wealth')];
    var wRel = topicRelSentence(tf, false); if (wRel) wParas.push(wRel);
    var wGm = topicGongmang(tf, a); if (wGm) wParas.push(wGm);
    var wTitle = pickDet(seed + '|wt', W_TITLE[grp]);
    var wealth = {
      score: wealthScore, title: wTitle, tg: tg, grp: grp, bgrp: bgrp,
      paras: wParas, doIt: W_DO[grp], avoid: W_AVOID[grp],
      meta: '타고난 재성 편재 ' + a.tgCounts.편재 + ' · 정재 ' + a.tgCounts.정재 + ' · 용신 ' + elemTag(a.ys.yong)
    };

    /* --- 직장운 --- */
    var JGS = { 관성: 5, 식상: 4, 인성: 2, 재성: 2, 비겁: -1 };
    var JGB = { 관성: 4, 식상: 3, 인성: 2, 재성: 1, 비겁: -2 };
    var jd = JGS[grp] + JGB[bgrp];
    if (tf.stemTone > 0) jd += 2;
    if (tf.stemTone < 0) jd -= 2;
    if (tf.rels.some(function (r) { return r.pos === 1 && r.type === '충'; })) jd -= 2;
    if (hasBadDayRel) jd -= 2; else if (hasGoodDayRel) jd += 2;
    if (tf.gongmang) jd -= 2;
    var workScore = clampScore(base + jd);
    var jParas = [fillTpl(J_HEAD[grp], { tk: tk }), topicReason(a, tp, tf, 'work')];
    var jRel = topicRelSentence(tf, false); if (jRel) jParas.push(jRel);
    var jGm = topicGongmang(tf, a); if (jGm) jParas.push(jGm);
    var work = {
      score: workScore, title: pickDet(seed + '|jt', J_TITLE[grp]), tg: tg, grp: grp, bgrp: bgrp,
      paras: jParas, doIt: J_DO[grp], avoid: J_AVOID[grp],
      meta: '타고난 관성 ' + a.groupCounts.관성 + ' · 식상 ' + a.groupCounts.식상 + ' · 인성 ' + a.groupCounts.인성 + ' · 강약 ' + a.strength.label
    };

    /* --- 연애운 --- */
    var ld = 0, lEx = [];
    var hapHit = (STEM_HAP[dayStem] === ts);
    var dohwaHit = (tb === DOHWA_T[SAM_GROUP[dayBranch]] || tb === DOHWA_T[SAM_GROUP[a.branches[0]]]);
    var hongHit = (tb === HONGYEOM[dayStem]);
    if (hapHit) { ld += 6; lEx.push(L_EXTRA.hap); }
    if (dohwaHit) { ld += 5; lEx.push(L_EXTRA.dohwa); }
    if (hongHit) { ld += 4; lEx.push(L_EXTRA.hongyeom); }
    if (tf.stemTone > 0) ld += 3; else if (tf.stemTone < 0) ld -= 3;
    if (grp === '식상') ld += 2; else if (grp === '관성') ld += 1; else if (grp === '비겁') ld += 1;
    if (bgrp === '식상') ld += 1;
    if (tf.gongmang) ld -= 2;
    var loveScore = clampScore(base + ld);
    var lParas = [fillTpl(L_HEAD[grp], { tk: tk }), topicReason(a, tp, tf, 'love')];
    for (var le = 0; le < lEx.length; le++) lParas.push(lEx[le]);
    var lRel = topicRelSentence(tf, true); if (lRel) lParas.push(lRel);
    var lGm = topicGongmang(tf, a); if (lGm) lParas.push(lGm);
    lParas.push(L_TAIL[grp]);
    var loveTitle;
    if (hapHit) loveTitle = '마음이 먼저 통하는 날';
    else if (dohwaHit || hongHit) loveTitle = '눈길이 먼저 꽂히는 날';
    else if (hasGoodDayRel) loveTitle = '마음이 나란히 맞춰지는 날';
    else if (hasBadDayRel) loveTitle = '한 박자 늦춰 말할 날';
    else if (grp === '식상') loveTitle = '표현이 통하는 날';
    else if (grp === '관성') loveTitle = '진지한 이야기가 오가는 날';
    else if (grp === '비겁') loveTitle = '어울리는 사이가 넓어지는 날';
    else if (grp === '재성') loveTitle = '현실적인 이야기가 설렘을 타는 날';
    else loveTitle = '마음을 읽고 돌아보는 날';
    var love = { score: loveScore, title: loveTitle, tg: tg, grp: grp, paras: lParas, rel: tf.rels.length ? tf.rels[0].type : '' };

    /* --- 대인관계 --- */
    var sd = 0, sEx = [];
    var SGS = { 비겁: 4, 식상: 4, 인성: 3, 관성: 0, 재성: -1 };
    var SGB = { 비겁: 3, 식상: 2, 인성: 2, 관성: 0, 재성: -1 };
    sd += SGS[grp] + SGB[bgrp];
    if (tf.stemTone > 0) sd += 2; else if (tf.stemTone < 0) sd -= 2;
    var guiin = (CHEONEUL[dayStem] || []).indexOf(tb) >= 0;
    if (guiin) { sd += 4; sEx.push('오늘 일진이 내 천을귀인 글자라, 막힌 일이 있으면 누군가 먼저 손을 내밉니다.'); }
    var hitCnt = { 육합: 0, 반합: 0, 방합: 0, 반방: 0, 충: 0, 원진: 0, 파: 0, 형: 0, 해: 0, 자형: 0, 겹침: 0 };
    for (var bi = 0; bi < a.branches.length; bi++) {
      var rl = branchRelFull(tb, a.branches[bi]);
      for (var ri = 0; ri < rl.length; ri++) hitCnt[rl[ri]] += 1;
    }
    if (hitCnt.육합 + hitCnt.반합 + hitCnt.방합 + hitCnt.반방 > 0) { sd += 2; sEx.push('오늘 일진이 내 사주 지지와 합을 이뤄, 누군가와 손이 잘 맞습니다.'); }
    if (hitCnt.충 > 0) { sd -= 2 * hitCnt.충; sEx.push('오늘 일진이 내 지지와 부딪혀, 약속이나 말이 틀어지기 쉽습니다.'); }
    if (hitCnt.원진 > 0) { sd -= 2; sEx.push('원진이 걸려 가까운 사이일수록 서운한 말이 오갑니다.'); }
    if (hitCnt.해 > 0) { sd -= 1; sEx.push('해가 걸려 오해가 생기기 쉬우니 짧게라도 확인하십시오.'); }
    if (hitCnt.파 + hitCnt.형 + hitCnt.자형 > 0) { sd -= 1; sEx.push('크게 부딪히는 날은 아니지만, 말이 앞서면 오해를 살 수 있습니다.'); }
    if (tf.gongmang) sd -= 2;
    var socialScore = clampScore(base + sd);
    var sParas = [fillTpl(S_HEAD[grp], { tk: tk }), topicReason(a, tp, tf, 'social')];
    for (var se2 = 0; se2 < sEx.length; se2++) sParas.push(sEx[se2]);
    var sGm = topicGongmang(tf, a); if (sGm) sParas.push(sGm);
    sParas.push(S_TAIL[grp]);
    var social = { score: socialScore, paras: sParas, guiin: guiin };

    return { tick: now.key, todayKo: f.todayKo, todayHan: f.todayHan, tg: tg, grp: grp, btg: btg, bgrp: bgrp, rel: tf.rels.length ? tf.rels[0].type : '',
      wealth: wealth, work: work, love: love, social: social };
  }

  /* ---------- 10년 인생 그래프 · 대운 ---------- */
  var DAEUN_N = 8;
  var GROUP_WORD = { 비겁: '주관', 식상: '표현', 재성: '재물', 관성: '일과 책임', 인성: '배움' };
  var DAEUN_GROUP_TEXT = {
    비겁: [
      '{tgJ} 이끄는 10년입니다. 내 이름을 걸고 정해야 할 일이 늘고, 남에게 맞춰 주던 시간이 줄어듭니다. 같은 편과 뭉치면 힘이 몇 배로 커지지만, 몫을 나누는 순간에 서운함이 먼저 올라옵니다.',
      '{tgJ} 들어오는 10년입니다. 내 고집이 또렷해지고 내 방식대로 밀어붙이는 일이 많아집니다. 동료나 형제와 힘을 합치면 큰일을 해내지만, 자존심 싸움으로 시간을 흘려보내지 않도록 조심하십시오.'
    ],
    식상: [
      '{tgJ} 이끄는 10년입니다. 머릿속에만 담아 두면 답이 나오지 않고, 말하고 쓰고 만들어서 밖으로 꺼내야 길이 열립니다. 손이 바쁠수록 기분이 좋아지고, 내가 만든 것을 사람들이 알아보는 일이 생깁니다.',
      '{tgJ} 들어오는 10년입니다. 재주를 피우고 보여 주는 기회가 잇달아 옵니다. 다만 밖으로 많이 꺼낸 날일수록 속이 허해지니, 혼자 아무것도 안 하는 시간을 따로 두어야 오래 갑니다.'
    ],
    재성: [
      '{tgJ} 이끄는 10년입니다. 현실 감각이 또렷해지고, 숫자로 확인되는 성과를 쥐는 일이 많아집니다. 벌이는 것보다 모으고 굴리는 데 눈이 밝아지는 시기입니다.',
      '{tgJ} 들어오는 10년입니다. 돈과 일, 사람 사이의 실제 조건이 앞에 놓입니다. 기회가 보이면 계산이 먼저 끝나지만, 욕심이 앞서면 몸이 먼저 지칩니다.'
    ],
    관성: [
      '{tgJ} 이끄는 10년입니다. 맡는 일이 커지고 이름이 따라붙습니다. 기준과 책임이 분명해져 주변이 믿고 맡기지만, 그만큼 스스로에게 엄격해집니다.',
      '{tgJ} 들어오는 10년입니다. 해야 할 일과 지켜야 할 선이 또렷해집니다. 조직이나 윗사람과의 일이 늘고, 그 안에서 신뢰를 쌓으면 오래 남습니다.'
    ],
    인성: [
      '{tgJ} 이끄는 10년입니다. 배우고 헤아리는 시간이 길어집니다. 새로 벌이기보다 자격, 공부, 기록처럼 나를 쌓는 일에서 힘이 나고, 어려울 때 도와주는 사람도 생깁니다.',
      '{tgJ} 들어오는 10년입니다. 한번 이해한 것을 오래 기억하게 되고, 남의 이야기를 잘 들어 주게 됩니다. 다만 생각이 길어지면 발이 먼저 멈추니 작게라도 움직여야 합니다.'
    ]
  };
  var DAEUN_REL_LINE = {
    육합: '일지와 육합을 이뤄, 가까운 사람이나 짝을 통해 일이 부드럽게 풀립니다.',
    반합: '일지와 반합을 이뤄, 멀리 있던 인연이나 미뤄 둔 일이 다시 이어집니다.',
    충: '일지와 충을 이뤄, 사는 곳이나 가까운 관계에 큰 변화가 생기기 쉽습니다.',
    원진: '일지와 원진이 걸려, 가까운 사람과 서운한 일이 생기면 그때그때 말로 푸십시오.',
    파: '일지와 파가 걸려, 잡아 둔 계획이 중간에 틀어지기 쉬우니 길을 둘로 나눠 두십시오.',
    형: '일지와 형을 이뤄, 서로 고집이 부딪히니 한 번은 접는 연습이 필요합니다.'
  };
  var REL_PTS = { 'gen-me': 6, 'me-conq': 3, 'gen-out': 4, 'same': 0, 'conq-me': -5 };
  var GRP_PTS_STRONG = { 비겁: -3, 식상: 6, 재성: 7, 관성: 2, 인성: -2 };
  var GRP_PTS_WEAK = { 비겁: 5, 식상: 2, 재성: -2, 관성: 1, 인성: 7 };
  var BR_PTS = { 육합: 6, 반합: 3, 충: -9, 원진: -5, 파: -4, 형: -3 };

  function addMonthsYM(y, m, months) {
    var t = y * 12 + (m - 1) + months;
    return { y: Math.floor(t / 12), m: (t % 12 + 12) % 12 + 1 };
  }
  function roleShort(role) {
    if (role === '용신') return '가장 필요한 글자';
    if (role === '희신') return '용신을 돕는 글자';
    if (role === '기신') return '기세를 무겁게 누르는 글자';
    if (role === '구신') return '은근히 발목을 잡는 글자';
    return '돕지도 해치지도 않는 글자';
  }
  function flowReasonText(res, a, stem, branch, f, maxRel) {
    var out = [];
    var se = STEM_ELEM[stem], be = BRANCH_ELEM[branch];
    var sKo = STEM_FULL[stem];
    out.push('천간 ' + sKo + (hasBatchim(sKo) ? '은 ' : '는 ') + elemTag(se) + '의 힘을 가진 글자로, 이 사주에서는 ' + roleDesc(f.stemRole) + '에 해당합니다.');
    if (f.joohu && f.joohu.stem) {
      var jp = joohuSeasonPhrase(res, a, stem);
      if (jp) out.push(jp + ' ' + joohuRoleNote(f));
    }
    for (var h = 0; h < f.stemRels.length; h++) {
      if (f.stemRels[h].type === '천간합') out.push(stemHapSentence(stem, f.stemRels[h]));
    }
    out.push(branchLine(branch, f));
    if (f.synergy) out.push(synergySentence(branch, f));
    var list = f.rels.filter(function (r) { return Math.abs(r.delta) >= 0.9; }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); });
    for (var i = 0; i < list.length && i < (maxRel || 1); i++) {
      var t = relTextFor(list[i], f);
      if (t) out.push(t);
    }
    if (f.gongmang) out.push('지지가 공망인 ' + a.gongmang.label + '에 들어 겉으로 드러난 일보다 실속이 옅습니다.');
    var pk = flowBoostNote(f, '이 10년이 인생 곡선에서 크게 솟는 구간이 됩니다.');
    if (pk) out.push(pk);
    return out.join(' ');
  }
  function scorePillar(stem, branch, res, a) {
    var f = flowScore(res, a, stem, branch);
    return clamp(Math.round(50 + (f.score - 58) * 1.25), 30, 96);
  }
  function daeunReading(res, a, profile, gender, curYear) {
    gender = gender === 'male' ? 'male' : 'female';
    curYear = curYear || 2027;
    var birthY = profile ? +String(profile.date).slice(0, 4) : res.y;
    var hour = (profile && profile.hour !== null && profile.hour !== undefined && profile.hour !== '') ? +profile.hour : 12;
    var birthMin = res.minute || 0;
    var birthJD = jdOfUTC(birthY, res.m, res.d, hour, birthMin) - 9 / 24;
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
      var ym = addMonthsYM(birthY, res.m, totalMonths + (n - 1) * 120);
      var ymEnd = addMonthsYM(birthY, res.m, totalMonths + (n - 1) * 120 + 119);
      var startYear = ym.y;
      var ko = STEM_KO[stem] + BRANCH_KO[branch], hanja = STEM_HANJA[stem] + BRANCH_HANJA[branch];
      var tg = tenGod(a.dayStem, stem), grp = TG_GROUP[tg];
      var f = flowScore(res, a, stem, branch);
      var score = clamp(Math.round(50 + (f.score - 58) * 1.25), 30, 96);
      var rel = f.rels.length ? f.rels[0].type : '';
      var seed = [profile ? profile.date : res.y, gender, n, ko].join('|');
      var tgJ = tg + (hasBatchim(tg) ? '이' : '가');
      var dTpl = f.boost >= 12 ? DAEUN_GROUP_TEXT[grp][0] : pickDet(seed + '|ds', DAEUN_GROUP_TEXT[grp]);
      var text = fillTpl(dTpl, { tg: tg, tgJ: tgJ, ko: ko, age: startAge });
      text += ' ' + flowReasonText(res, a, stem, branch, f, 1);
      list.push({ n: n, stem: stem, branch: branch, ko: ko, hanja: hanja, tg: tg, grp: grp,
        startAge: startAge, endAge: startAge + 9, startYear: startYear, endYear: startYear + 9,
        startMonth: ym.m, endYM: ymEnd.y + '년 ' + ymEnd.m + '월', startYM: ym.y + '년 ' + ym.m + '월',
        score: score, rel: rel, text: text, headline: tg + ' · ' + GROUP_WORD[grp] });
    }
    var curIdx = 0;
    for (var q = 0; q < list.length; q++) if (curYear >= list[q].startYear && curYear <= list[q].endYear) curIdx = q;
    return { dir: dir, dirKo: dir === 'forward' ? '순행' : '역행', startYears: startYears, startMonths: startMonths,
      birthY: birthY, gender: gender, hourKnown: !!(profile && profile.hour !== null && profile.hour !== undefined && profile.hour !== ''),
      list: list, curIdx: curIdx };
  }

  var YEAR_FLOW_HEAD = {
    비겁: ['내 고집이 세지는 해입니다. 내 이름으로 할 일을 정하기 좋습니다.', '동료와 힘을 합치기 좋은 해입니다. 몫을 나눌 때는 글로 남기십시오.'],
    식상: ['재주를 밖으로 꺼내기 좋은 해입니다. 만들고 보여 주면 반응이 돌아옵니다.', '말과 손이 바쁜 해입니다. 미뤄 둔 기획을 꺼내십시오.'],
    재성: ['돈과 성과가 눈에 보이는 해입니다. 숫자로 목표를 잡으십시오.', '현실 감각이 밝아지는 해입니다. 새는 돈을 막기 좋습니다.'],
    관성: ['맡는 일과 책임이 커지는 해입니다. 기준을 세우면 신뢰가 쌓입니다.', '일과 이름이 따라붙는 해입니다. 마감과 범위를 확인하십시오.'],
    인성: ['배우고 다시 챙기는 해입니다. 공부와 자격이 힘이 됩니다.', '생각이 깊어지는 해입니다. 미룬 서류를 꺼내기 좋습니다.']
  };
  var YEAR_FLOW_REL = {
    육합: '원국 지지와 합을 이뤄 사람을 통해 풀립니다.',
    반합: '원국 지지와 반합을 이뤄 미뤄 둔 일이 이어집니다.',
    충: '원국 지지와 부딪혀 변화가 크니 서두르지 마십시오.',
    원진: '원국 지지와 어긋나 가까운 사이에 서운함이 쌓입니다.',
    파: '원국 지지와 틀어져 일정이 흔들리기 쉽습니다.',
    형: '원국 지지와 고집이 부딪히니 한 번은 양보하십시오.',
    same: '원국 지지와 같은 글자가 겹쳐 그 일이 무거워집니다.'
  };
  function yearFlow(res, a, decade, curYear) {
    var out = [];
    for (var k = 0; k < 10; k++) {
      var year = decade.startYear + k;
      var yp = yearPillarOf(year);
      var f = flowScore(res, a, yp.stem, yp.branch);
      var ys0 = clamp(Math.round(50 + (f.score - 58) * 1.25), 30, 96);
      var score = clamp(Math.round(ys0 * 0.72 + decade.score * 0.28), 30, 97);
      var tg = tenGod(a.dayStem, yp.stem), grp = TG_GROUP[tg];
      var rel = f.rels.length ? f.rels[0].type : '';
      var seed = [year, a.dayKo, decade.ko].join('|');
      var line = pickDet(seed + '|y', YEAR_FLOW_HEAD[grp]);
      var ysf = STEM_FULL[yp.stem], ybf = BRANCH_FULL[yp.branch];
      line += ' 천간 ' + ysf + (hasBatchim(ysf) ? '은 ' : '는 ') + elemTag(STEM_ELEM[yp.stem]) + '의 힘으로 이 사주 ' + roleDesc(f.stemRole) + '에 해당하고, 지지 ' + ybf + (hasBatchim(ybf) ? '은 ' : '는 ') + '이 사주 ' + roleDesc(f.branchRole) + '에 해당합니다.';
      var topRel = f.rels.filter(function (r) { return Math.abs(r.delta) >= 0.9; }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); })[0];
      if (topRel) line += ' ' + relTextFor(topRel, f);
      else if (rel && YEAR_FLOW_REL[rel]) line += ' ' + YEAR_FLOW_REL[rel];
      if (f.gongmang) line += ' 지지가 공망인 ' + a.gongmang.label + '에 들어 실속이 옅습니다.';
      if (f.joohu && f.joohu.stem) {
        var jp = joohuSeasonPhrase(res, a, yp.stem);
        if (jp) line += ' ' + jp + ' ' + joohuRoleNote(f);
      }
      for (var hi = 0; hi < f.stemRels.length; hi++) {
        var hs1 = f.stemRels[hi];
        if (hs1.type === '천간합') line += ' ' + stemHapSentence(yp.stem, hs1);
      }
      if (f.synergy) line += ' ' + synergySentence(yp.branch, f);
      var pk = flowBoostNote(f, '올해가 한 해 흐름에서 크게 솟는 해가 됩니다.');
      if (pk) line += ' ' + pk;
      out.push({ year: year, stem: yp.stem, branch: yp.branch, ko: STEM_KO[yp.stem] + BRANCH_KO[yp.branch],
        hanja: STEM_HANJA[yp.stem] + BRANCH_HANJA[yp.branch], tg: tg, grp: grp, rel: rel, score: score, line: line, cur: year === curYear,
        role: f.stemRole, gongmang: f.gongmang });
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
      '2027년은 정미의 해입니다. 연간에 {ytg}이 들어와 나를 세우는 힘이 강해집니다. 남에게 맞춰 주던 것을 멈추고, 내 이름을 걸고 할 일을 골라 밀고 나가기 좋습니다.',
      '2027년은 정미의 해입니다. {ytg}이 들어와 내 생각과 고집이 또렷해집니다. 같은 편과 뭉치면 힘이 세지니, 나와 잘 맞는 사람을 곁에 두고 오래 가는 일을 만드십시오.'
    ],
    식상: [
      '2027년은 정미의 해입니다. 연간에 {ytg}이 들어와 밖으로 꺼내는 기회가 많아집니다. 글, 말, 사진, 사업 아이디어처럼 내 손에서 나온 것이 사람들 눈에 띄는 한 해입니다.',
      '2027년은 정미의 해입니다. {ytg}이 들어와 말과 재주가 바쁘게 움직입니다. 완벽하게 다듬느라 숨겨 두기보다 거친 것이라도 먼저 꺼내 보여 줄 때 길이 열립니다.'
    ],
    재성: [
      '2027년은 정미의 해입니다. 연간에 {ytg}이 들어와 현실 감각과 성과에 눈이 밝아집니다. 손에 쥐고 싶은 것이 생기고, 숫자로 확인되는 일이 올라옵니다.',
      '2027년은 정미의 해입니다. {ytg}이 들어와 돈과 일의 실제 조건이 또렷해집니다. 기회가 보이면 계산이 먼저 끝나니, 욕심보다 순서를 정해 차근차근 밟으십시오.'
    ],
    관성: [
      '2027년은 정미의 해입니다. 연간에 {ytg}이 들어와 책임과 이름이 따라붙습니다. 맡는 일이 늘고 주변에서 나를 먼저 찾는 한 해라 부담도 함께 커집니다.',
      '2027년은 정미의 해입니다. {ytg}이 들어와 해야 할 일과 지켜야 할 선이 분명해집니다. 윗사람이나 조직과의 일이 늘지만, 맡은 범위를 지키면 신뢰가 오래 남습니다.'
    ],
    인성: [
      '2027년은 정미의 해입니다. 연간에 {ytg}이 들어와 배우고 다시 헤아리는 시간이 길어집니다. 새로 벌이기보다 공부, 자격, 서류처럼 나를 쌓는 일이 잘 맞습니다.',
      '2027년은 정미의 해입니다. {ytg}이 들어와 생각이 깊어지고 한번 이해한 것을 오래 기억합니다. 어려울 때 도와주는 사람이 나타나지만, 생각만 길어지면 발이 멈추니 작게라도 움직이십시오.'
    ]
  };
  var YEAR_BRANCH_LINE = {
    비겁: '연지의 십성은 {btg}입니다. 가까운 동료나 형제 같은 사람과 어울릴 일이 늘고, 내 몫과 역할을 분명히 해 둘수록 편합니다.',
    식상: '연지의 십성은 {btg}입니다. 연간의 힘을 받아 말과 재주가 밖으로 잘 뻗습니다. 만든 것을 기록으로 남겨 두면 다음 해에 자산이 됩니다.',
    재성: '연지의 십성은 {btg}입니다. 연간의 뜻이 현실로 내려와 성과와 보상으로 이어지기 좋습니다. 숫자를 적어 두면 흐름이 눈에 보입니다.',
    관성: '연지의 십성은 {btg}입니다. 연간의 책임이 실제 일과 직책으로 이어집니다. 맡은 일의 범위를 글로 남겨 두면 억울할 일이 줄어듭니다.',
    인성: '연지의 십성은 {btg}입니다. 연간의 배움이 생활 속으로 스며들어, 공부하거나 기록하는 습관이 몸에 붙습니다.'
  };
  var YEAR_REL_LINE = {
    육합: '{pos} {pb}{pwa} 짝을 이루는 육합을 이룹니다. 사람을 통해 일이 부드럽게 풀리고, 약속이 잘 지켜지는 한 해입니다.',
    반합: '{pos} {pb}{pwa} 두 글자가 힘을 보태는 반합을 이룹니다. 멀리 있던 인연이나 미뤄 둔 거래가 다시 이어집니다.',
    충: '{pos} {pb}{pwa} 정반대의 두 글자가 부딪히는 충을 이룹니다. 그 부분에 기대 둔 계획이 흔들릴 수 있으니 길을 두 갈래로 준비하십시오.',
    원진: '{pos} {pb}{pwa} 미워하면서도 끌리는 원진이 걸립니다. 가까운 사람 사이에 서운함이 쌓이기 쉬워 그때그때 말로 푸십시오.',
    파: '{pos} {pb}{pwa} 이어져 있던 글자가 어긋나는 파가 걸립니다. 약속이나 일정이 중간에 틀어지기 쉬우니 여유를 남겨 두십시오.',
    형: '{pos} {pb}{pwa} 서로 견제하며 부딪히는 형이 이뤄집니다. 고집이 부딪히니 한 번은 접는 연습이 필요합니다.'
  };
  var YEAR_SAME_LINE = '{pos} {pb}{pwa} 같은 글자로 겹칩니다. 그 해의 일이 두 배로 무거워지니 하나를 내려놓고 골라서 하십시오.';
  var YEAR_DO = {
    비겁: '내 이름으로 할 일 하나를 정해 끝까지 하십시오. 동업이나 공동 지출은 처음에 몫을 글로 남겨 두십시오.',
    식상: '만든 것을 하나라도 밖에 내보이십시오. 글, 사진, 짧은 영상처럼 손끝에서 나온 것을 꾸준히 올리십시오.',
    재성: '목표 하나를 숫자로 적으십시오. 줄이고 싶은 지출 한 가지를 정해 매달 확인하십시오.',
    관성: '맡은 일의 범위와 마감을 글로 남기십시오. 책임지는 일 하나를 끝까지 해내면 신뢰가 오래 남습니다.',
    인성: '자격증이나 공부처럼 증명이 남는 일을 하나 시작하십시오. 매일 20분이라도 꾸준히 하면 쌓입니다.'
  };
  var YEAR_AVOID = {
    비겁: '남을 따라 나선 큰 지출은 한 달만 미뤄 두십시오. 오늘의 기분으로 돈을 움직이면 뒤에 후회합니다.',
    식상: '완벽해질 때까지 감춰 두지 마십시오. 거친 초안이라도 먼저 내놓아야 반응이 옵니다.',
    재성: '눈앞의 이익만 쫓다 큰 계획을 놓치지 마십시오. 빌린 돈으로 새로 벌이지 마십시오.',
    관성: '남의 일까지 다 떠안지 마십시오. 안 되는 부탁은 처음에 부드럽게 끊으십시오.',
    인성: '준비만 하다 한 해를 보내지 마십시오. 배운 것은 이번 달 안에 한 번 써먹으십시오.'
  };

  var YEAR_REL_EXTRA = {
    반방: '{pos} {pb}{pwa} 같은 편의 글자가 둘 모여 힘을 보탭니다. 그 일에 동료가 붙습니다.',
    방합: '{pos} {pb}{pwa} 한 계절의 글자가 모여 힘을 키우는 방합을 이뤄 한편으로 크게 쏠리니, 그 오행이 용신이면 크게 이롭고 기신이면 무겁습니다.',
    삼합: '{pos} {pb}{pwa} 세 글자가 모여 강한 힘을 이루는 삼합을 이뤄 그 오행이 한 해 안에 크게 살아납니다.',
    해: '{pos} {pb}{pwa} 가까운 사이에 오해가 생기는 해가 걸립니다. 사소한 말이 오해로 커지기 쉬우니 짧게라도 확인하십시오.',
    자형: '{pos} {pb}{pwa} 같은 글자끼리 부딪히는 자형이니 스스로를 몰아세우지 마십시오.'
  };
  function yearReading(res, a, deep, year) {
    year = year || 2027;
    var yp = yearPillarOf(year);
    var ys = yp.stem, yb = yp.branch;
    var ytg = tenGod(a.dayStem, ys), ygrp = TG_GROUP[ytg];
    var btg = tenGod(a.dayStem, BRANCH_MAIN[yb]), bgrp = TG_GROUP[btg];
    var yKo = STEM_KO[ys] + BRANCH_KO[yb], yHan = STEM_HANJA[ys] + BRANCH_HANJA[yb];
    var ytk = yKo;
    var seed = [year, a.dayKo, a.dayStem].join('|');
    var paras = [];
    paras.push(fillTpl(pickDet(seed + '|yh', YEAR_HEAD[ygrp]), { ytg: ytg }));
    // 지지 관계 (일지 → 월지 → 년지 → 시지 순으로 최대 두 개)
    var order = [2, 1, 0, 3].filter(function (i) { return i < res.pillars.length; });
    var relSents = [], used = {};
    for (var oi = 0; oi < order.length && relSents.length < 2; oi++) {
      var pi = order[oi], pb = res.pillars[pi].p.branch;
      var pbf = BRANCH_FULL[pb];
      var map = { pos: POS_KO[pi], pb: pbf, pwa: hasBatchim(pbf) ? '과' : '와' };
      if (pb === yb) { if (!used.same) { relSents.push(fillTpl(YEAR_SAME_LINE, map)); used.same = true; } continue; }
      var rels = branchRelFull(yb, pb);
      for (var rj = 0; rj < rels.length && relSents.length < 2; rj++) {
        if (used[rels[rj]]) continue;
        if (rels[rj] === '반방' && used.반합) continue;
        used[rels[rj]] = true;
        var tpl = YEAR_REL_LINE[rels[rj]] || YEAR_REL_EXTRA[rels[rj]];
        if (tpl) relSents.push(fillTpl(tpl, map));
      }
    }
    var ybf = BRANCH_FULL[yb];
    var relText = relSents.length ? (year + '년 ' + ybf + (hasBatchim(ybf) ? '이' : '가') + ' 내 사주와 맺는 관계를 보면 이렇습니다. ' + relSents.join(' '))
      : year + '년 ' + ybf + (hasBatchim(ybf) ? '은' : '는') + ' 내 사주 지지와 크게 부딪히지 않아 한 해가 잔잔하게 지나갑니다. 꾸준히 하던 일을 이어 가기 좋습니다.';
    paras.push(year + '년의 지지 ' + ybf + (hasBatchim(ybf) ? '은 ' : '는 ') + elemTag(BRANCH_ELEM[yb]) + '의 힘을 가진 글자입니다. ' + relText);
    paras.push(fillTpl(YEAR_BRANCH_LINE[bgrp], { btg: btg, bda: ida(btg) }));
    // 용신 중심 점수 근거
    var f = flowScore(res, a, ys, yb);
    var score = clampScore(scorePillar(ys, yb, res, a));
    var ysf2 = STEM_FULL[ys];
    var reason = year + '년 간지 ' + ytk + '를 이 사주 ' + a.strength.label + '·용신 ' + elemTag(a.ys.yong) + ' 기준으로 보면, 천간 ' + ysf2 + (hasBatchim(ysf2) ? '은 ' : '는 ') + elemTag(STEM_ELEM[ys]) + '의 힘으로 ' + roleDesc(f.stemRole) + '에 해당하고, 지지 ' + ybf + (hasBatchim(ybf) ? '은 ' : '는 ') + eTagEuro(BRANCH_ELEM[yb]) + ' ' + roleDesc(f.branchRole) + '에 해당합니다.';
    if (f.rels.length) {
      var best = f.rels.filter(function (r) { return Math.abs(r.delta) >= 0.9; }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); })[0];
      if (best) reason += ' ' + relTextFor(best, f);
    }
    if (f.gongmang) reason += ' 지지가 공망인 ' + a.gongmang.label + '에 들어 실속이 옅습니다.';
    reason += ' 그래서 올해 점수는 ' + score + '점입니다.';
    paras.push(reason);
    // 용신·희신 보완
    var wk = a.ys.yong, tS = STEM_ELEM[ys], tB = BRANCH_ELEM[yb], hui = a.ys.hui, gi = a.ys.gi;
    var weakLine;
    if (tS === wk) weakLine = '올해 천간으로 용신 ' + eTagYi(wk) + ' 들어와 막혀 있던 일이 훨씬 잘 풀립니다.';
    else if (tB === wk) weakLine = '올해 지지로 용신 ' + eTagYi(wk) + ' 들어와 평소 아쉬웠던 부분이 조금 채워집니다.';
    else if (tS === hui || tB === hui) weakLine = '올해 희신 ' + eTagYi(hui) + ' 들어와 용신을 돕습니다. 곁의 도움을 받아 일을 넓히기 좋습니다.';
    else if (tS === gi || tB === gi) weakLine = '올해 기신 ' + eTagYi(gi) + ' 들어와 무겁게 붙으니, 새로 벌이기보다 하던 일을 닫는 데 힘을 쓰십시오. 용신 ' + eTagEul(wk) + ' 일상에서 따로 챙기면 훨씬 낫습니다.';
    else weakLine = '용신 ' + eTagYi(wk) + ' 올해 크게 들어오지 않으니, 일상에서 따로 챙기는 편이 좋습니다.';
    paras.push(weakLine + ' ' + ELEM_TIPS[wk][0]);
    return {
      year: year, ko: yKo, hanja: yHan, kicker: year + ' ' + yKo + '년 · ' + ytg, title: YEAR_TITLE[ygrp],
      score: score, paras: paras, doIt: YEAR_DO[ygrp], avoid: YEAR_AVOID[ygrp],
      chips: [['간지', ytk], ['올해 십성', ytg + ' · ' + btg], ['용신', elemTag(a.ys.yong)], ['운세 점수', score + '점']]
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
    비겁: '내 이름으로 버는 돈이 오래 남습니다. 공동 지출은 처음에 몫을 적어야 뒤에 다투지 않습니다.',
    식상: '재주를 팔아 번 돈이 오래 남습니다. 하나의 기술이나 취향을 꾸준히 내보이십시오.',
    재성: '들어오는 돈을 세고 새는 곳을 막는 데 강합니다. 통장을 몇 갈래로 나눠 두면 더 불어납니다.',
    관성: '정해진 월급처럼 흐름이 안정적입니다. 모아서 목돈으로 묶는 방식이 잘 맞습니다.',
    인성: '꼼꼼하게 계획한 돈이 오래 남습니다. 급하게 쫓으면 흩어지니 천천히 굴리십시오.'
  };
  var YEAR_MONEY = {
    재성: '2027년은 재성이 들어오는 해라 벌이의 기회가 눈에 보입니다. 다만 욕심이 앞서면 새는 돈도 함께 커집니다.',
    식상: '2027년은 식상이 들어오는 해라 재주와 아이디어가 돈으로 이어지기 좋습니다. 만든 것을 밖으로 꺼내 보이십시오.',
    비겁: '2027년은 비겁이 들어오는 해라 함께 나누는 돈이 늘기 쉽습니다. 공동 지출과 큰돈을 빌려주는 일은 조심하십시오.',
    관성: '2027년은 관성이 들어오는 해라 고정 수입과 안정된 흐름이 힘을 줍니다. 무리한 확장은 미뤄 두십시오.',
    인성: '2027년은 인성이 들어오는 해라 공부와 준비가 자산이 됩니다. 급한 지출보다 미래에 남는 곳에 쓰십시오.'
  };

  function wealthReading(res, a, stats) {
    var jae = a.groupCounts.재성, sik = a.groupCounts.식상, big = a.groupCounts.비겁, gwan = a.groupCounts.관성, inc = a.groupCounts.인성;
    var jp = a.groupPower.재성, sp = a.groupPower.식상, bp = a.groupPower.비겁, gpw = a.groupPower.관성, ip = a.groupPower.인성;
    var p = a.tgCounts.편재, j = a.tgCounts.정재;
    var cat = jp >= 22 ? 'strong' : (jp >= 15 ? 'solid' : (jp >= 8 ? 'one' : 'none'));
    var luk = null;
    for (var i = 0; i < stats.stats.length; i++) if (stats.stats[i].key === 'LUK') luk = stats.stats[i];
    var seed = [res.pillars[2].p.stem, res.pillars[2].p.branch, 'wealth'].join('|');
    var paras = [];
    var sJae;
    if (p > 0 && j > 0) sJae = '겉으로 드러난 글자에 편재 ' + p + '개와 정재 ' + j + '개가 함께 있습니다. 크게 벌리는 방식과 꼼꼼하게 모으는 방식에 모두 손이 갑니다.';
    else if (p > 0) sJae = '겉으로 드러난 글자에 편재 ' + p + '개가 있습니다. 한곳에 묶이기보다 크게 벌리고 넓게 쓰는 방식이 몸에 맞습니다.';
    else if (j > 0) sJae = '겉으로 드러난 글자에 정재 ' + j + '개가 있습니다. 들어오는 돈을 꼼꼼히 세고, 쓸 곳과 아낄 곳을 또렷하게 나눕니다.';
    else sJae = '여덟 글자에 편재와 정재가 직접 보이지 않고 지지 속에 조용히 깃들어 있습니다.';
    var lead;
    if (cat === 'strong') lead = '돈과 성과를 맡는 재성이 타고나게 넉넉합니다. 돈 냄새를 맡는 감각이 타고났고, 기회가 보이면 계산이 먼저 끝납니다.';
    else if (cat === 'solid') lead = '타고난 재성이 단단합니다. 큰 부자가 되기보다 눈앞의 성과를 놓치지 않고 차곡차곡 쥐는 방식이 맞습니다.';
    else if (cat === 'one') lead = '겉으로는 돈욕심이 크게 드러나지 않아도, 속으로 조용히 알짜를 챙기는 숨은 재성입니다. 이것저것 벌이기보다 한 우물을 깊게 파야 돈이 모입니다.';
    else lead = '타고난 재성이 옅습니다. 돈 자체를 쫓으면 오히려 멀어지는 구조라, 재주나 이름을 먼저 쌓는 편이 길합니다.';
    paras.push(lead + ' ' + sJae);
    var sSrc;
    if (sp >= 12 && jp >= 8) sSrc = '재주를 꺼내는 식상이 뒤를 도와주어 재주가 돈으로 이어지는 길이 열려 있습니다. 말, 글, 손재주처럼 밖으로 꺼내는 일이 곧 수입이 됩니다.';
    else if (sp < 8 && jp >= 8) sSrc = '식상이 옅어 아이디어를 돈으로 바꾸기까지 손이 느립니다. 머릿속에만 두지 말고 만든 것을 먼저 보여 주십시오.';
    else if (jp < 8 && sp >= 12) sSrc = '재주는 많은데 그것을 값으로 바꿔 줄 통로를 스스로 만들어야 합니다. 남이 해 주지 않는 일을 내가 시작하면 돈이 됩니다.';
    else sSrc = '식상과 재성이 모두 옅어 돈보다 배움이나 책임이 앞서는 사주입니다. 실력과 이름이 쌓이면 보상은 뒤따라옵니다.';
    paras.push(sSrc);
    var sLeak;
    if (bp >= 22) sLeak = '비겁이 많아 함께 나누거나 새어 나가는 돈이 생기기 쉽습니다. 동업, 대여, 보증은 종이에 적어 두는 습관이 필요합니다.';
    else if (ip >= 22) sLeak = '인성이 많아 계획만 세우다 쓰지 못하는 일이 생깁니다. 작은 금액부터 바로 움직이는 연습이 돈을 만듭니다.';
    else if (gpw >= 22) sLeak = '관성이 많아 월급처럼 정해진 흐름이 몸에 맞습니다. 단타보다 모아서 목돈으로 묶으십시오.';
    else sLeak = '새는 돈을 막는 감각은 나쁘지 않습니다. 다만 기분이 좋을 때 지갑이 열리는 순간을 조심하십시오.';
    paras.push(sLeak);
    var st = a.strength, ys = a.ys;
    paras.push('강약은 ' + st.label + '이고 용신은 ' + elemTag(ys.yong) + ', 기신은 ' + elemTag(ys.gi) + '입니다. ' +
      (st.label === '신강' ? '스스로 버는 힘이 세니 ' + eTagEuro(ys.yong) + ' 밖에 내놓는 일에서 돈이 커지고, ' + elemTag(ys.gi) + '처럼 안으로 쌓아 두는 방식을 줄여야 돈이 멈추지 않습니다.' :
        (st.label === '신약' ? '스스로 버는 힘이 약해 혼자 벌이기보다 ' + eTagWa(ys.yong) + ' ' + elemTag(ys.hui) + '의 도움을 받아 움직일 때 돈이 안정됩니다.' :
          '치우침이 적어 ' + eTagEul(ys.yong) + ' 한 해의 기준으로 삼으면 수입과 지출이 고르게 돌아갑니다.')));
    paras.push('돈을 모으는 방식: ' + W_HOLD[a.domGroup]);
    var yp = yearPillarOf(2027);
    var f27 = flowScore(res, a, yp.stem, yp.branch);
    var y27tg = tenGod(a.dayStem, yp.stem);
    paras.push(YEAR_MONEY[TG_GROUP[y27tg]] + ' 2027 정미년의 천간 정화는 ' + elemTag(STEM_ELEM[yp.stem]) + '의 힘으로 이 사주 ' + f27.stemRole + ', 지지 미토는 ' + eTagEuro(BRANCH_ELEM[yp.branch]) + ' ' + f27.branchRole + '에 해당합니다.' +
      (f27.gongmang ? ' 지지가 공망인 ' + a.gongmang.label + '에 들어 실속이 옅습니다.' : ''));
    return {
      kicker: '타고난 재물운', title: pickDet(seed, W_DETAIL_TITLE[cat]),
      score: luk ? luk.value : null, scoreLabel: luk ? ('재물 센스 ' + luk.value + '점 · ' + luk.grade) : '',
      paras: paras, lukLine: luk ? luk.line : '',
      chips: [['재성', '편재 ' + p + ' · 정재 ' + j], ['강약', st.label], ['용신', elemTag(ys.yong)], ['재물 센스', (luk ? luk.value : '-') + '점']]
    };
  }

  /* ---------- 애정운 ---------- */
  var LOVE_PALACE = {
    비겁: '배우자궁에 비견·겁재가 놓여 있습니다. 연인보다 친구처럼 편하게 지내는 사이가 잘 맞고, 주도권을 두고 다투면 서로 물러서지 않습니다. 한 사람이 먼저 접는 연습이 관계를 오래 갑니다.',
    식상: '배우자궁에 식신·상관이 놓여 있습니다. 감정을 말과 표정으로 잘 표현하고, 집에서 소소한 즐거움을 중요하게 여깁니다. 다만 기분이 올라오면 말이 먼저 나가니 한 박자 늦추십시오.',
    재성: '배우자궁에 편재·정재가 놓여 있습니다. 알뜰하고 현실적으로 살림을 꾸려 가며, 돈 이야기를 편하게 꺼내는 사이가 좋습니다. 일이 바쁘면 연애가 뒤로 밀리니 안부를 챙기십시오.',
    관성: '배우자궁에 편관·정관이 놓여 있습니다. 예의를 갖추고 집안 규칙을 잘 챙기며, 책임감 있는 사람에게 마음이 갑니다. 다만 참다가 한 번에 터지지 않도록 그때그때 말하십시오.',
    인성: '배우자궁에 편인·정인이 놓여 있습니다. 서로 혼자만의 시간을 알아주는 편하고, 대화가 깊어야 마음이 열립니다. 서운해도 말하지 않고 쌓아 두는 버릇만 고치면 오래 갑니다.'
  };
  var LOVE_TITLE = {
    비겁: '친구처럼 편한 사람에게 마음을 준다',
    식상: '표현이 통하는 사람에게 마음을 준다',
    재성: '살림을 함께 꾸리는 사람에게 마음을 준다',
    관성: '예의를 지키는 사람에게 마음을 준다',
    인성: '마음을 알아주는 사람에게 마음을 준다'
  };
  var LOVE_MEET = {
    비겁: '인연은 친구나 동료를 통해 가까워지는 곳에서 붙습니다. 처음에는 편한 동료로 지내다 어느 순간 마음이 기울어집니다.',
    식상: '인연은 내가 만든 것을 보여 주거나 이야기를 나누는 곳에서 붙습니다. 좋아하는 일을 하다 만난 사람과 잘 통합니다.',
    재성: '인연은 일이나 돈이 오가는 현실적인 곳에서 붙습니다. 함께 목표를 맞춰 가는 사람과 오래 갑니다.',
    관성: '인연은 직장이나 모임처럼 규칙이 있는 곳에서 붙습니다. 책임감 있는 모습에 마음이 먼저 갑니다.',
    인성: '인연은 배움이나 취미처럼 조용히 오래 머무는 곳에서 붙습니다. 대화가 깊어질수록 마음이 열립니다.'
  };
  var LOVE_2027 = {
    육합: '2027년 미토가 배우자궁과 육합을 이룹니다. 약속이 깊어지거나 두 사람이 한곳에 모이는 일이 생기기 좋은 해입니다.',
    반합: '2027년 미토가 배우자궁과 반합을 이뤄, 오래 끊겼던 인연이 다시 이어지기 좋습니다.',
    충: '2027년 미토가 배우자궁과 충을 이뤄, 다툼이나 큰 변화가 생기기 쉬우니 말을 아끼십시오.',
    원진: '2027년 미토가 배우자궁과 원진을 이뤄, 가까울수록 서운한 일이 생깁니다. 그때그때 말로 푸십시오.',
    파: '2027년 미토가 배우자궁과 파가 걸려, 약속이 중간에 흔들리기 쉬우니 시간을 여유 있게 잡으십시오.',
    형: '2027년 미토가 배우자궁과 형을 이뤄, 서로 고집이 부딪히니 한 번은 양보하십시오.',
    same: '2027년 미토가 배우자궁과 같은 글자로 겹칩니다. 나와 상대의 고집이 함께 세지니 한 번씩 양보하는 편이 좋습니다.',
    none: '2027년 미토는 배우자궁과 크게 부딪히지 않아, 관계가 잔잔하게 이어집니다. 꾸준한 안부가 약이 됩니다.'
  };

  var LOVE_2027_EXTRA = {
    해: '2027년 미토가 배우자궁과 해를 이뤄, 가까울수록 오해가 생기기 쉽습니다. 짧게라도 확인하는 말이 약이 됩니다.',
    자형: '2027년 미토가 배우자궁과 같은 글자가 되어 스스로 마음을 몰아세우기 쉽습니다. 한 번 멈춰 서십시오.',
    반방: '2027년 미토가 배우자궁과 같은 편 글자로 묶여, 곁의 사람과 어울릴 일이 늘어납니다.',
    방합: '2027년 미토가 배우자궁과 한 편으로 쏠려, 관계의 온도가 크게 오르내립니다.',
    삼합: '2027년 미토가 배우자궁과 삼합을 이뤄, 인연이 깊어질 일이 생깁니다.'
  };
  function safeBranchName(b) { return BRANCH_FULL[b]; }
  function loveReading(res, a, stats, ic) {
    var dbTG = tenGod(a.dayStem, BRANCH_MAIN[a.dayBranch]);
    var dbGrp = TG_GROUP[dbTG];
    var dm = DM_BANK[a.dayStem];
    var st = a.strength, ys = a.ys;
    var paras = [];
    var dbF = safeBranchName(a.dayBranch);
    paras.push('일지 ' + dbF + (hasBatchim(dbF) ? '이 ' : '가 ') + '배우자궁이고, 그 안의 십성은 ' + dbTG + '입니다. ' + LOVE_PALACE[dbGrp]);
    paras.push(dm.love);
    var good = ic.good.slice(0, 3).map(function (x) { return x.ko; }).join(', ');
    paras.push('곁에 두면 편한 일간은 ' + good + '입니다. 천간합으로 딱 붙는 인연이 가장 편하고, 나를 돕는 일간은 오래 가는 인연이 됩니다. ' + LOVE_MEET[a.domGroup]);
    paras.push('이 사주는 ' + st.label + '이고 용신은 ' + elemTag(ys.yong) + ', 희신은 ' + elemTag(ys.hui) + '입니다. ' +
      (st.label === '신강' ? '내 힘이 세니 기신 ' + eTagEul(ys.gi) + ' 데려오는 상대보다 ' + eTagEul(ys.hui) + ' 보태 주는 상대가 관계를 오래 편하게 만듭니다.' :
        (st.label === '신약' ? '내 힘이 약해 나를 도와주는 용신 ' + eTagYi(ys.yong) + ', 곧 ' + ys.yong + ' 오행의 인연이 든든합니다.' :
          '치우침이 적어 ' + eTagWa(ys.yong) + ' 통하는 사람과 오래 편합니다.')));
    var sh = a.shMap, extra = [];
    if (sh.dohwa) extra.push('도화가 있어 연애 기회는 많은데, 여러 사람을 동시에 챙기다 한 사람이 지칠 수 있습니다.');
    if (sh.hongyeom) extra.push('홍염이 있어 감정 표현이 셉니다. 설렐 때보다 식은 뒤의 태도가 관계를 가릅니다.');
    if (sh.wonjin) extra.push('원진이 걸려 있어 가까운 사람일수록 서운함이 큽니다. 말을 쌓아 두지 마십시오.');
    if (sh.gwimun) extra.push('귀문이 있어 상대의 기색을 지나치게 읽습니다. 하지 않아도 될 생각으로 혼자 상처받습니다.');
    if (sh.baekho) extra.push('백호가 있어 화가 나면 말이 세게 나갑니다. 소리부터 낮추는 편이 좋습니다.');
    if (!extra.length) extra.push('강하게 튀는 신살이 적어 관계가 잔잔하게 이어집니다. 표현을 조금만 더 자주 하면 충분합니다.');
    paras.push(extra.slice(0, 2).join(' ') + ' ' + RELATE_KEEP[st.label === '신강' ? 1 : 0]);
    if (a.gongmang.natal.some(function (g) { return g.pos === 2; })) paras.push('배우자궁 ' + dbF + (hasBatchim(dbF) ? '이 ' : '가 ') + '공망인 ' + a.gongmang.label + '에 들어 있어, 가까운 사람일수록 서운함을 그때그때 말로 풀어야 합니다.');
    var yp = yearPillarOf(2027);
    var rels = branchRelFull(yp.branch, a.dayBranch);
    var order = ['육합', '반합', '삼합', '방합', '반방', '충', '원진', '파', '형', '해', '자형'];
    var rk = 'none';
    for (var oi = 0; oi < order.length && rk === 'none'; oi++) if (rels.indexOf(order[oi]) >= 0) rk = order[oi];
    if (rk === 'none' && yp.branch === a.dayBranch) rk = 'same';
    var f27 = flowScore(res, a, yp.stem, yp.branch);
    var l2027 = LOVE_2027[rk] || LOVE_2027_EXTRA[rk] || LOVE_2027.none;
    paras.push(l2027 + ' 2027년 천간 정화는 ' + elemTag(STEM_ELEM[yp.stem]) + '의 힘으로 이 사주 ' + f27.stemRole + '이라, ' +
      (f27.stemRole === '용신' || f27.stemRole === '희신' ? '마음을 표현하기에 좋은 해입니다.' : (f27.stemRole === '기신' ? '감정의 기복을 다스리는 것이 먼저입니다.' : '감정보다 현실 조건을 함께 보게 되는 해입니다.')));
    return {
      kicker: '타고난 애정운', title: LOVE_TITLE[dbGrp], score: null,
      paras: paras, meta: '배우자궁 ' + dbF + ' · ' + dbTG,
      chips: [['배우자궁', dbF], ['일지 십성', dbTG], ['2027 인연', rk === 'none' ? '잔잔함' : (rk === 'same' ? '겹침' : rk)]]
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
    비겁: '두 번째로 힘 있는 십성은 비겁입니다. 같은 편과 뭉쳐 일할 때 힘이 나고, 동료와 역할을 나누면 속도가 붙습니다.',
    식상: '두 번째로 힘 있는 십성은 식상입니다. 내가 만든 것을 보여 주고 설명하는 일에서 재주가 드러납니다.',
    재성: '두 번째로 힘 있는 십성은 재성입니다. 성과가 숫자로 보이면 몰입이 빨라지고, 보상이 분명할수록 힘이 납니다.',
    관성: '두 번째로 힘 있는 십성은 관성입니다. 맡은 범위와 직책이 분명할수록 신뢰가 쌓이고 일이 매끄러워집니다.',
    인성: '두 번째로 힘 있는 십성은 인성입니다. 배우고 곱씹는 시간을 따로 두면 일의 질이 확 올라갑니다.'
  };
  var CAREER_MONEY = {
    비겁: '돈은 내 이름이 걸린 일에서 따릅니다. 동업보다 내가 정할 권한이 있을 때 재주가 돈이 됩니다.',
    식상: '돈은 재주를 팔아 번 돈이 오래 남습니다. 기술이나 취향을 돈으로 바꾸는 일이 잘 맞습니다.',
    재성: '돈은 성과가 바로 보상으로 이어지는 일에서 잘 모입니다. 성과급, 수수료처럼 숫자가 분명한 일이 좋습니다.',
    관성: '돈은 월급처럼 정해진 흐름이 안정적입니다. 단타보다 모아서 목돈으로 묶는 방식이 잘 맞습니다.',
    인성: '돈은 증명이 쌓인 뒤에 따라옵니다. 자격이나 경력이 보이는 일에서 보상이 커집니다.'
  };
  var YEAR_WORK = {
    관성: '2027년은 관성이 들어오는 해라 맡는 일이 늘고 책임이 커집니다. 눈에 띄는 역할에서 신뢰를 얻기 좋습니다.',
    식상: '2027년은 식상이 들어오는 해라 내가 만든 것을 보여 주기 좋습니다. 이직이나 새 프로젝트를 꺼내기에도 알맞습니다.',
    재성: '2027년은 재성이 들어오는 해라 성과가 보상으로 이어지기 쉽습니다. 목표를 숫자로 잡으십시오.',
    인성: '2027년은 인성이 들어오는 해라 자격이나 공부가 일의 밑거름이 됩니다. 급한 이동보다 준비가 남습니다.',
    비겁: '2027년은 비겁이 들어오는 해라 동료와 함께하거나 독립을 준비하기 좋습니다. 내 몫과 역할을 글로 남기십시오.'
  };

  function careerReading(res, a, stats) {
    var g = a.groupCounts, gpw = a.groupPower;
    var top = stats.topStat;
    var st = a.strength, ys = a.ys;
    var paras = [];
    paras.push(ENV[a.domGroup] + ' ' + TOP_STAT_LINE[top.key]);
    var own = gpw.식상 + gpw.재성 + gpw.비겁, org = gpw.관성 + gpw.인성;
    var modeLine;
    if (own > org) modeLine = '일을 굴리는 힘과 조직에 붙는 힘을 견주어 보면, 이 사주는 조직에 묶이기보다 자기 이름으로 움직일 때 힘이 납니다. 식상과 재성, 비겁이 어우러져 일을 벌이고 굴리는 데 강합니다. 다만 혼자 다 짊어지려 하면 빨리 지치니, 돈과 일정은 종이에 남기는 습관이 필요합니다.';
    else modeLine = '일을 굴리는 힘과 조직에 붙는 힘을 견주어 보면, 이 사주는 역할과 규칙이 분명한 곳에서 실력이 납니다. 관성과 인성이 어우러져 조직 안에서 신뢰를 쌓고 맡은 범위를 넓혀 가는 방식이 잘 맞습니다. 다만 윗사람의 눈치를 보다 내 의견을 삼키지 마십시오.';
    paras.push(modeLine);
    if (a.second) paras.push(CAREER_SECOND[a.second]);
    paras.push('강약은 ' + st.label + '이고 용신은 ' + elemTag(ys.yong) + ', 기신은 ' + elemTag(ys.gi) + '입니다. ' +
      (st.label === '신강' ? '추진하는 힘이 세니 ' + eTagEuro(ys.yong) + ' 밖으로 내놓고 평가받는 일에서 실력이 크게 드러납니다.' :
        (st.label === '신약' ? '혼자 밀어붙이기보다 ' + eTagWa(ys.yong) + ' 손을 맞춰 주는 동료, 윗사람을 곁에 두면 오래 갑니다.' :
          '치우침이 적어 ' + eTagEul(ys.yong) + ' 일의 기준으로 삼으면 어느 곳에서도 제 몫을 합니다.')));
    paras.push('돈 버는 방식: ' + CAREER_MONEY[a.domGroup]);
    var yp = yearPillarOf(2027);
    var f27 = flowScore(res, a, yp.stem, yp.branch);
    var y27tg = tenGod(a.dayStem, yp.stem), y27grp = TG_GROUP[y27tg];
    var f27rel = f27.rels.filter(function (r) { return Math.abs(r.delta) >= 0.9; }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); })[0];
    paras.push(YEAR_WORK[y27grp] + ' 2027 정미년은 천간 정화가 ' + y27tg + '으로 이 사주 ' + f27.stemRole + '이고 지지 미토는 ' + f27.branchRole + '에 해당합니다.' +
      (f27rel ? ' ' + fillTplSimple(TODAY_REL2[f27rel.type], relMap(f27rel.pos, f27.natalBranches[f27rel.pos])) : '') +
      (f27.gongmang ? ' 지지가 공망인 ' + a.gongmang.label + '에 들어 실속이 옅습니다.' : ''));
    return {
      kicker: '타고난 직장 · 사업운', title: CAREER_TITLE[a.domGroup], score: null,
      paras: paras, meta: '가장 센 십성 ' + a.domGroup + (a.second ? ' · 그다음 ' + a.second : ''),
      chips: [['주 십성', a.domGroup], ['보조 십성', a.second || '-'], ['최고 스탯', top.label + ' ' + top.value], ['조직·독립', own > org ? '독립형' : '조직형']]
    };
  }

  /* =========================================================
     프리미엄 운세 7종 — 2027 절입 월건 흐름 · 귀인 · 돈 · 이동 · 인연 · 건강 · 개운
     모두 원국 계산값(신강약·용신·희신·기신·조후·지장간·합충형파해·공망·신살)에서 나온다
     ========================================================= */
  var ZODIAC_KO = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  var DIR_BY_ELEM = { '목': '동방', '화': '남방', '토': '중앙', '금': '서방', '수': '북방' };
  var COLORS_BY_ELEM = { '목': '초록·청록', '화': '붉은색·주황', '토': '노랑·베이지', '금': '흰색·회색·은색', '수': '검정·파랑' };
  var NUM_BY_ELEM = { '목': '3·8', '화': '2·7', '토': '5·10', '금': '4·9', '수': '1·6' };
  var TASTE_BY_ELEM = { '목': '신맛 나는 푸른 채소', '화': '붉은 곡물과 쓴맛 나는 차', '토': '노란 곡물과 단맛 나는 뿌리채소', '금': '흰 살코기와 매콤한 향신료', '수': '검은콩과 짠맛 나는 해조류' };
  var BODY_BY_ELEM = { '목': '간과 눈, 근육', '화': '심장과 혈액', '토': '위장과 소화기', '금': '폐와 호흡기, 피부', '수': '신장과 방광, 뼈' };
  var BODY_CARE = {
    '목': '눈을 오래 쓰면 먼저 지치니 한 시간마다 창밖을 보고, 밤늦게 화를 내는 일을 줄이십시오.',
    '화': '가슴이 두근거리고 잠들기 어려운 밤이 오면 카페인을 줄이고 따뜻한 물로 목을 적시십시오.',
    '토': '먹는 시간이 들쭉날쭉하면 소화가 먼저 무너지니 세 끼 시간을 맞추고 늦은 야식을 끊으십시오.',
    '금': '환절기마다 목과 코가 먼저 붓기 쉬우니 실내 습도를 챙기고 찬 바람을 오래 쐬지 마십시오.',
    '수': '허리와 무릎이 시리면 물을 미지근하게 마시고, 밤에 오래 앉아 있는 시간을 줄이십시오.'
  };
  var TAEGEUK = { 0: [0, 6], 1: [0, 6], 2: [3, 9], 3: [3, 9], 4: [4, 10, 1, 7], 5: [4, 10, 1, 7], 6: [2, 11], 7: [2, 11], 8: [5, 8], 9: [5, 8] };
  var CHUNDEOK_TBL = [
    { kind: 'branch', v: 5 }, { kind: 'stem', v: 6 }, { kind: 'stem', v: 3 }, { kind: 'branch', v: 8 }, { kind: 'stem', v: 8 }, { kind: 'stem', v: 7 },
    { kind: 'branch', v: 11 }, { kind: 'stem', v: 0 }, { kind: 'stem', v: 9 }, { kind: 'branch', v: 2 }, { kind: 'stem', v: 2 }, { kind: 'stem', v: 1 }
  ];
  var WOLDEOK_BY_GROUP = { 2: 2, 8: 8, 11: 0, 5: 6 };
  var MONTH_DO = {
    비겁: '내 이름으로 할 일을 하나 정해 밀어붙이십시오. 동료와 몫을 나눌 일은 조건을 글로 남기십시오.',
    식상: '만들어 둔 것을 밖으로 꺼내 보이십시오. 글, 사진, 말로 표현할 기회를 잡으십시오.',
    재성: '목표를 숫자로 적고 들어오고 나가는 돈의 내역을 확인하십시오. 작은 수입원도 챙기십시오.',
    관성: '맡은 일의 범위와 마감을 확인하십시오. 윗사람이나 거래처와 기준을 정중하게 맞추십시오.',
    인성: '공부, 자격, 서류처럼 나를 쌓는 일에 시간을 내십시오. 도움을 청할 사람을 찾아보십시오.'
  };
  var MONTH_AVOID = {
    비겁: '기분대로 큰 지출을 하지 마십시오. 남과 돈을 섞는 일은 뒤에 서운함이 남습니다.',
    식상: '말이 앞서 화를 만들지 마십시오. 완벽하게 다듬느라 꺼내지도 못하는 것도 피하십시오.',
    재성: '욕심이 앞서 무리한 지출을 하지 마십시오. 빌린 돈으로 새로 벌이지 마십시오.',
    관성: '남의 일까지 떠안지 마십시오. 안 되는 부탁은 처음에 부드럽게 끊으십시오.',
    인성: '생각만 길어지면 발이 멈춥니다. 준비만 하다 때를 놓치지 마십시오.'
  };
  var MONEY_REASON = {
    재성: '재성이 들어와 들어오는 돈을 직접 챙기기 좋고',
    식상: '식상이 들어와 만들어 둔 것이 돈으로 이어지고',
    관성: '관성이 잡아 주어 안정적인 수입이 붙고',
    인성: '인성이 힘을 보태 문서와 공부가 돈이 되고',
    비겁: '동료와 몫을 나누면 수입이 커지고'
  };
  var MOVE_REASON = {
    관성: '관성이 들어와 이직·승진·계약처럼 이름을 거는 일이 열리고',
    인성: '인성이 들어와 시험·자격·계약서처럼 문서가 힘을 쓰고',
    식상: '식상이 들어와 창업·발표·새 프로젝트를 꺼내기 좋고',
    재성: '재성이 들어와 이사·거래처럼 현실 조건이 움직이고',
    비겁: '비겁이 들어와 동업·팀 이동처럼 사람과 함께 움직이고'
  };
  var LOVE_REASON = {
    식상: '식상이 들어와 표현이 한층 잘 먹히고',
    관성: '관성이 들어와 진지한 만남과 약속이 늘고',
    재성: '재성이 들어와 현실 조건까지 맞춰 보기 좋고',
    비겁: '비겁이 들어와 어울리는 사람이 넓어지고',
    인성: '인성이 들어와 마음을 천천히 들여다보게 되고'
  };

  function jdKST(jd) {
    var ms = (jd - 2440587.5) * 86400000 + 9 * 3600000;
    var d = new Date(Math.round(ms / 1000) * 1000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }
  function mdLabel(jd) { var t = jdKST(jd); return t.m + '월 ' + t.d + '일'; }
  function branchKoList(arr, joiner) { return arr.map(function (b) { return BRANCH_FULL[b]; }).join(joiner || '·'); }
  function monthLabelOf(br) { return br === 1 ? '축월' : (BRANCH_KO[br] + '월'); }

  function guinInfo(res, a) {
    var ds = a.dayStem, mb = a.monthBranch;
    return {
      cheon: CHEONEUL[ds] || [], tae: TAEGEUK[ds] || [],
      wolStem: WOLDEOK_BY_GROUP[SAM_GROUP[mb]], chun: CHUNDEOK_TBL[mb]
    };
  }
  function guinHits(info, stem, branch) {
    var out = [];
    if (info.cheon.indexOf(branch) >= 0) out.push('천을귀인');
    if (info.tae.indexOf(branch) >= 0) out.push('태극귀인');
    if (stem === info.wolStem) out.push('월덕귀인');
    if (info.chun.kind === 'stem' && stem === info.chun.v) out.push('천덕귀인');
    if (info.chun.kind === 'branch' && branch === info.chun.v) out.push('천덕귀인');
    return out;
  }

  function monthFlow(res, a, year) {
    year = year || 2027;
    var yp = yearPillarOf(year);
    var cuts = [];
    for (var yy = year; yy <= year + 1; yy++) for (var k = 0; k < 12; k++) cuts.push({ jd: termJD(yy, k), br: TERM_BRANCH[k] });
    cuts.sort(function (p, q) { return p.jd - q.jd; });
    var start = -1;
    for (var i = 0; i < cuts.length; i++) if (cuts[i].br === 2) { start = i; break; }
    var yF = flowScore(res, a, yp.stem, yp.branch);
    var ySc = clamp(Math.round(50 + (yF.score - 58) * 1.25), 30, 96);
    var info = guinInfo(res, a);
    var now = seoulNow();
    var nowJD = jdOfUTC(now.y, now.m, now.d, now.h || 12, now.min || 0) - 9 / 24;
    var WGS = { 재성: 5, 식상: 3, 관성: 0, 인성: -1, 비겁: -4 };
    var WGB = { 재성: 4, 식상: 2, 관성: 0, 인성: 0, 비겁: -3 };
    var MGS = { 관성: 3, 인성: 4, 식상: 2, 재성: 1, 비겁: -1 };
    var list = [], curIdx = 0;
    for (var m = 0; m < 12; m++) {
      var c0 = cuts[start + m], c1 = cuts[start + m + 1];
      if (!c0 || !c1) break;
      var br = c0.br;
      var st = (yp.stem * 2 + 2 + ((br - 2 + 12) % 12)) % 10;
      var f = flowScore(res, a, st, br);
      var base = clamp(Math.round(50 + (f.score - 58) * 1.25), 30, 96);
      var score = clamp(Math.round(base * 0.78 + ySc * 0.22), 30, 97);
      var tg = tenGod(a.dayStem, st), grp = TG_GROUP[tg];
      var btg = tenGod(a.dayStem, BRANCH_MAIN[br]), bgrp = TG_GROUP[btg];
      var ko = STEM_KO[st] + BRANCH_KO[br], hanja = STEM_HANJA[st] + BRANCH_HANJA[br];
      var label = monthLabelOf(br);
      var period = mdLabel(c0.jd) + '~' + mdLabel(c1.jd);
      var msf = STEM_FULL[st], mbf = BRANCH_FULL[br];
      var roleTxt = '천간 ' + msf + (hasBatchim(msf) ? '은 ' : '는 ') + elemTag(STEM_ELEM[st]) + '의 힘으로 이 사주 ' + roleDesc(f.stemRole) + '에 해당하고, 지지 ' + mbf + (hasBatchim(mbf) ? '은 ' : '는 ') + '이 사주 ' + roleDesc(f.branchRole) + '에 해당합니다.';
      var line = roleTxt;
      var topRel = f.rels.filter(function (r) { return Math.abs(r.delta) >= 0.9; }).sort(function (p, q) { return Math.abs(q.delta) - Math.abs(p.delta); })[0];
      if (topRel) line += ' ' + relTextFor(topRel, f);
      if (f.joohu && f.joohu.stem === 'main') { var jp = joohuSeasonPhrase(res, a, st); if (jp) line += ' ' + jp + ' ' + joohuRoleNote(f); }
      var h0 = f.stemRels.filter(function (r) { return r.type === '천간합'; })[0];
      if (h0) line += ' ' + stemHapSentence(st, h0);
      if (f.synergy) line += ' ' + synergySentence(br, f);
      if (f.gongmang) line += ' 지지가 공망인 ' + a.gongmang.label + '에 들어 실속이 옅습니다.';
      var iljiRel = branchRelFull(br, a.dayBranch);
      var mwd = WGS[grp] + WGB[bgrp];
      if (f.stemTone > 0) mwd += 2; else if (f.stemTone < 0) mwd -= 2;
      if (iljiRel.indexOf('충') >= 0 || iljiRel.indexOf('원진') >= 0) mwd -= 3; else if (iljiRel.indexOf('육합') >= 0 || iljiRel.indexOf('반합') >= 0) mwd += 2;
      if (f.gongmang) mwd -= 2;
      var money = clampScore(f.score + mwd);
      var yeokma = isYeokmaForNatal(br, res);
      var mvb = MGS[grp] + MGS[bgrp] + (yeokma ? 4 : 0) + (iljiRel.indexOf('충') >= 0 ? 2 : 0);
      if (branchRelFull(br, a.monthBranch).indexOf('충') >= 0) mvb += 1;
      var move = clampScore(f.score + mvb);
      var dohwaHit = (br === DOHWA_T[SAM_GROUP[a.branches[2]]] || br === DOHWA_T[SAM_GROUP[a.branches[0]]]);
      var hongHit = (br === HONGYEOM[a.dayStem]);
      var lvb = 0;
      if (dohwaHit) lvb += 5;
      if (hongHit) lvb += 4;
      if (iljiRel.indexOf('육합') >= 0 || iljiRel.indexOf('반합') >= 0) lvb += 4;
      if (iljiRel.indexOf('충') >= 0) lvb -= 4;
      if (iljiRel.indexOf('원진') >= 0) lvb -= 3;
      if (iljiRel.indexOf('파') >= 0 || iljiRel.indexOf('형') >= 0) lvb -= 2;
      if (grp === '식상') lvb += 2; else if (grp === '관성' || grp === '비겁') lvb += 1;
      if (STEM_HAP[st] === a.dayStem) lvb += 3;
      var love = clampScore(f.score + lvb);
      if (nowJD >= c0.jd && nowJD < c1.jd) curIdx = m;
      list.push({
        no: m + 1, idx: m, stem: st, branch: br, ko: ko, hanja: hanja, label: label, period: period,
        from: mdLabel(c0.jd), to: mdLabel(c1.jd), fromJD: c0.jd, toJD: c1.jd,
        tg: tg, grp: grp, btg: btg, bgrp: bgrp, score: score, line: line,
        doIt: MONTH_DO[grp], avoid: MONTH_AVOID[grp],
        money: money, move: move, love: love, guin: guinHits(info, st, br),
        yeokma: yeokma, dohwa: dohwaHit, hong: hongHit, iljiRel: iljiRel, gongmang: f.gongmang,
        cur: false
      });
    }
    for (var q = 0; q < list.length; q++) list[q].cur = q === curIdx;
    var best = 0, worst = 0;
    list.forEach(function (x, i) { if (x.score > list[best].score) best = i; if (x.score < list[worst].score) worst = i; });
    return { year: year, ko: STEM_KO[yp.stem] + BRANCH_KO[yp.branch], hanja: STEM_HANJA[yp.stem] + BRANCH_HANJA[yp.branch], list: list, curIdx: curIdx, bestIdx: best, worstIdx: worst, yearScore: ySc };
  }

  function topBy(list, key, n, rev) {
    var s = list.slice().sort(function (x, y) { return rev ? (x[key] - y[key]) : (y[key] - x[key]); });
    return s.slice(0, n);
  }
  function monthTag(x, key) { return x.label + ' ' + x.ko + ' ' + x[key] + '점'; }

  /* 1) 27년 귀인운 */
  function guinReading(res, a, year) {
    year = year || 2027;
    var yp = yearPillarOf(year);
    var yKo = STEM_KO[yp.stem] + BRANCH_KO[yp.branch], yHan = STEM_HANJA[yp.stem] + BRANCH_HANJA[yp.branch];
    var info = guinInfo(res, a);
    var mf = monthFlow(res, a, year);
    var dsKo = STEM_FULL[a.dayStem];
    var mbKo = BRANCH_KO[a.monthBranch] + '월';
    var chunTxt = info.chun.kind === 'stem' ? STEM_FULL[info.chun.v] : BRANCH_FULL[info.chun.v];
    var wolTxt = STEM_FULL[info.wolStem];
    var chips = [
      ['천을귀인', branchKoList(info.cheon)],
      ['태극귀인', branchKoList(info.tae)],
      ['천덕귀인', chunTxt],
      ['월덕귀인', wolTxt]
    ];
    var paras = [];
    paras.push('일간 ' + dsKo + '를 기준으로 보면 천을귀인은 ' + branchKoList(info.cheon) + '이고, 태극귀인은 ' + branchKoList(info.tae) + '입니다. 천을귀인은 막혔을 때 사람의 손을 빌려 길을 트는 가장 좋은 귀인이며, 태극귀인은 일의 처음과 끝이 뒤집히며 풀리도록 돕는 귀인입니다. 태어난 달 ' + mbKo + '을 기준으로 월덕귀인은 ' + wolTxt + ', 천덕귀인은 ' + chunTxt + '입니다.' + (chunTxt === wolTxt ? ' 둘이 같은 글자라 한 글자만 들어와도 천덕과 월덕이 함께 작동합니다.' : ''));
    var yHits = guinHits(info, yp.stem, yp.branch);
    if (yHits.length) {
      paras.push(year + '년 ' + yKo + '년은 해의 간지에서 ' + yHits.join('·') + '이 들어옵니다. 한 해의 큰 흐름이 막힐 때 누군가 먼저 손을 내미는 해라, 혼자 붙들고 있던 일을 밖으로 꺼내 도움을 청하기 좋습니다.');
    } else {
      paras.push(year + '년 ' + yKo + '년은 해의 간지에 귀인이 크게 겹치지는 않습니다. 대신 해 안의 월건으로 들어오는 달에 귀인이 몰려 있어, 그 달을 골라 움직이는 편이 낫습니다.');
    }
    var hitMonths = mf.list.filter(function (x) { return x.guin && x.guin.length; });
    if (hitMonths.length) {
      var listTxt = hitMonths.map(function (x) { return x.label + ' ' + x.ko + ' ' + x.guin.join('·'); }).join(', ');
      paras.push('귀인이 들어오는 달은 ' + listTxt + '입니다. 이 달에는 부탁할 일, 면접, 계약처럼 사람의 손을 빌려야 하는 일을 먼저 잡으십시오.');
      var kinds = {};
      hitMonths.forEach(function (x) { x.guin.forEach(function (g) { kinds[g] = true; }); });
      if (kinds['천을귀인']) paras.push('천을귀인이 든 달에는 막힌 일이 있어도 윗사람이나 선배가 먼저 길을 내밉니다. 부끄러워하지 말고 찾아가십시오.');
      if (kinds['태극귀인']) paras.push('태극귀인이 든 달에는 일의 처음과 끝이 뒤집히며 풀립니다. 중간에 막혀도 끝까지 마무리하면 얻는 것이 달라집니다.');
      if (kinds['월덕귀인'] || kinds['천덕귀인']) paras.push('천덕·월덕이 든 달에는 큰 흉이 덜어지니, 무리한 승부보다 사람을 챙기고 덕을 쌓는 편이 이롭습니다.');
    } else {
      paras.push(year + '년 월건에는 귀인이 따로 크게 걸리지 않습니다. 귀인은 기다리기보다 내가 먼저 베푸는 태도로 만들면 좋습니다.');
    }
    var badB = CHUNG[yp.branch], wonB = WONJIN[yp.branch];
    paras.push(year + '년 ' + BRANCH_KO[yp.branch] + '년과 부딪히는 띠는 ' + ZODIAC_KO[badB] + ' 띠, 원진이 걸리는 띠는 ' + ZODIAC_KO[wonB] + ' 띠입니다. 이 띠의 사람과 큰돈이나 약속을 섞을 때는 말로만 하지 말고 글로 남기십시오. 반대로 ' + info.cheon.map(function (b) { return ZODIAC_KO[b] + ' 띠'; }).join('와 ') + ' 사람은 내 천을귀인을 타고나 막힐 때 도움을 주는 인연입니다.');
    paras.push('방위는 용신 ' + elemTag(a.ys.yong) + '의 ' + DIR_BY_ELEM[a.ys.yong] + ', 희신 ' + elemTag(a.ys.hui) + '의 ' + josa(DIR_BY_ELEM[a.ys.hui], '이', '가') + ' 나를 돕습니다. 기신 ' + elemTag(a.ys.gi) + '의 ' + DIR_BY_ELEM[a.ys.gi] + '은 새 일을 벌일 때 피하는 편이 좋습니다.');
    paras.push('실천 팁: ' + ELEM_TIPS[a.ys.yong][0] + ' 귀인이 든 달에 받은 도움은 그 달 안에 꼭 갚으십시오. 그 한 번이 다음 귀인을 부릅니다.');
    return {
      kicker: '프리미엄 운세 · 27년 귀인운', title: '2027년, 귀인이 들어오는 달',
      chips: chips, paras: paras,
      doIt: '귀인이 든 달에 면접·계약·부탁처럼 사람의 손을 빌려야 하는 일을 몰아서 잡으십시오.',
      avoid: '귀인이 없다고 조급해하지 마십시오. 준비 없이 사람만 찾아다니면 신뢰를 잃습니다.'
    };
  }

  /* 2) 27년 월별 그래프 */
  function monthGraphReading(res, a, year) {
    year = year || 2027;
    var mf = monthFlow(res, a, year);
    var best = mf.list[mf.bestIdx], worst = mf.list[mf.worstIdx];
    return {
      kicker: '프리미엄 운세 · 27년 월별 그래프', title: '2027년 열두 달의 곡선',
      chips: [['올해', mf.ko], ['월건', '인월~축월 · 절입 기준'], ['가장 높은 달', best.label + ' ' + best.score + '점'], ['가장 낮은 달', worst.label + ' ' + worst.score + '점']],
      paras: ['2027년을 입춘부터 다음 입춘까지, 절입으로 나뉜 달의 간지인 열두 월건으로 나눠 점수를 그렸습니다. 점을 누르면 그 달의 간지와 까닭, 할 일과 피할 일이 펼쳐집니다. 봄부터 겨울까지 기세가 오르내리는 모습을 살펴, 중요한 일정을 놓기에 알맞은 달을 골라 보십시오.'],
      flow: mf
    };
  }

  /* 3) 27년 돈·투자 타이밍 */
  function moneyTimingReading(res, a, year) {
    year = year || 2027;
    var mf = monthFlow(res, a, year);
    var peaks = topBy(mf.list, 'money', 3, false), lows = topBy(mf.list, 'money', 2, true);
    var p0 = peaks[0], p1 = peaks[1], l1 = lows[1], l0 = lows[0];
    var paras = [];
    var cntTxt = (a.tgCounts.편재 + a.tgCounts.정재 === 0) ? '타고난 여덟 글자에 편재와 정재가 직접 보이지 않고 지지 속에 깃들어 있습니다.' : ('타고난 여덟 글자에 편재 ' + a.tgCounts.편재 + '개, 정재 ' + a.tgCounts.정재 + '개가 있습니다.');
    paras.push(cntTxt + ' 재성은 돈과 성과를 맡는 글자로, 이 사주에서는 ' + (a.groupPower.재성 >= 15 ? '힘이 넉넉한 편이라 들어오는 돈을 모으는 데 강합니다.' : '힘이 옅은 편이라 새는 돈을 막는 습관이 먼저입니다.'));
    paras.push('2027년 돈이 가장 잘 들어오는 달은 ' + peaks.map(function (x) { return monthTag(x, 'money'); }).join(', ') + ' 순입니다. ' + p0.label + ' ' + p0.ko + '에는 ' + MONEY_REASON[p0.grp] + ', 들어오는 돈을 그대로 묶거나 새 수입원이 열리기에 좋습니다.');
    if (p1) paras.push(p1.label + ' ' + p1.ko + '에도 ' + MONEY_REASON[p1.grp] + ', 큰 지출보다 모으는 데 힘을 실으면 남는 것이 있습니다.');
    paras.push('조심할 달은 ' + lows.map(function (x) { return monthTag(x, 'money'); }).join(', ') + '입니다. ' + l0.label + ' ' + l0.ko + '에는 ' + (l0.grp === '비겁' ? '겁재의 성향이 강해 지출이 새기 쉬우니 큰돈을 쓰거나 빌려주지 마십시오.' : '재물의 흐름이 무겁게 꺾이니 큰 계약은 한 달 미뤄 두십시오.') + (l1 ? ' ' + l1.label + ' ' + l1.ko + '도 씀씀이가 커지기 쉬우니 지갑을 닫는 연습이 필요합니다.' : ''));
    paras.push('큰돈을 쓰기보다 묶기 좋은 때는 ' + p0.label + ' 전후입니다. 새는 돈을 막으려면 수입이 들어오는 날 바로 쓸 돈과 모을 돈을 나누고, ' + l0.label + '에는 공동 지출이나 보증을 조건 글로 남기십시오.');
    return {
      kicker: '프리미엄 운세 · 27년 돈·투자 타이밍', title: '돈이 들어오는 달, 새는 달',
      chips: [['가장 좋은 달', p0.label + ' ' + p0.ko], ['채우는 달', peaks.map(function (x) { return x.label; }).join('·')], ['조심할 달', lows.map(function (x) { return x.label; }).join('·')], ['타고난 재성', '편재 ' + a.tgCounts.편재 + ' · 정재 ' + a.tgCounts.정재]],
      paras: paras,
      doIt: '돈이 들어오는 달에 모은 돈을 늘리고, 조심할 달에는 큰 지출과 공동 지출을 미뤄 두십시오.',
      avoid: '기분대로 큰돈을 쓰거나 남의 돈을 보증하는 일은 조심할 달에 하지 마십시오.'
    };
  }

  /* 4) 27년 이사·이동·문서운 */
  function moveDocReading(res, a, year) {
    year = year || 2027;
    var mf = monthFlow(res, a, year);
    var peaks = topBy(mf.list, 'move', 3, false), lows = topBy(mf.list, 'move', 2, true);
    var p0 = peaks[0], l0 = lows[1];
    var hasYeok = a.shinsal.some(function (s) { return s.id === 'yeokma'; });
    var paras = [];
    paras.push('타고난 사주에서 옮겨 다니며 재주를 살리는 신살인 역마는 ' + (hasYeok ? '이미 들어 있어 옮기고 넓히는 일이 잘 맞습니다.' : '아직 없습니다. 움직임은 해와 달의 간지가 역마를 건드릴 때 들어옵니다.') + ' 인성은 ' + a.groupCounts.인성 + '개로, 문서와 계약, 공부의 바탕이 ' + (a.groupPower.인성 >= 20 ? '넉넉합니다.' : '옅은 편이니 서류를 꼼꼼히 챙겨야 합니다.'));
    paras.push('2027년 이동과 문서에 유리한 달은 ' + peaks.map(function (x) { return monthTag(x, 'move'); }).join(', ') + ' 순입니다. ' + p0.label + ' ' + p0.ko + '에는 ' + MOVE_REASON[p0.grp] + (p0.yeokma ? ' 역마까지 함께 움직이니 이사나 거처를 옮기는 때로 삼으십시오.' : ' 이직·계약·시험 중 하나를 골라 밀어붙이십시오.'));
    if (peaks[1]) paras.push(peaks[1].label + ' ' + peaks[1].ko + '에도 ' + MOVE_REASON[peaks[1].grp] + ', 서류를 넣거나 면접을 보기 좋습니다.');
    paras.push('피하면 좋은 달은 ' + lows.map(function (x) { return monthTag(x, 'move'); }).join(', ') + '입니다. ' + l0.label + ' ' + l0.ko + '에는 ' + (l0.iljiRel.indexOf('충') >= 0 ? '일지와 부딪히니 이사 날짜를 옮기거나 계약 조건을 다시 확인하십시오.' : '움직임이 무겁게 붙으니 큰일은 한 달 미루고 준비에 시간을 쓰십시오.'));
    paras.push('실천 팁: 계약서는 서명 전날 다시 읽고, 이사를 한다면 ' + p0.label + '을 기준으로 날짜를 잡으십시오.');
    return {
      kicker: '프리미엄 운세 · 27년 이사·이동·문서운', title: '옮기고 계약하기 좋은 달',
      chips: [['유리한 달', peaks.map(function (x) { return x.label; }).join('·')], ['피할 달', lows.map(function (x) { return x.label; }).join('·')], ['역마', hasYeok ? '원국에 있음' : '운에서 들어옴'], ['문서의 바탕', '인성 ' + a.groupCounts.인성 + '개']],
      paras: paras,
      doIt: '유리한 달에 이사 날짜를 잡고, 계약·시험·면접 서류를 몰아서 내십시오.',
      avoid: '피할 달에는 이사와 계약을 미루고, 구두 약속만 믿고 움직이지 마십시오.'
    };
  }

  /* 5) 27년 인연·부부 흐름 */
  function coupleFlowReading(res, a, year) {
    year = year || 2027;
    var mf = monthFlow(res, a, year);
    var peaks = topBy(mf.list, 'love', 3, false), lows = topBy(mf.list, 'love', 2, true);
    var p0 = peaks[0], l0 = lows[0];
    var hasDohwa = a.shinsal.some(function (s) { return s.id === 'dohwa'; });
    var hasHong = a.shinsal.some(function (s) { return s.id === 'hongyeom'; });
    var paras = [];
    var dayBfC = BRANCH_FULL[a.dayBranch], stemBfC = STEM_FULL[a.dayStem];
    paras.push('배우자궁인 일지 ' + dayBfC + (hasBatchim(dayBfC) ? '은 ' : '는 ') + a.dayBranchElem + '의 글자이고, 일간 ' + stemBfC + (hasBatchim(stemBfC) ? '과' : '와') + ' 견주어 ' + josa(a.tgBranches[2], '이', '가') + ' 놓여 있습니다. 원국에 도화는 ' + (hasDohwa ? '있어 먼저 눈에 띄는 힘이 있고' : '없어 먼저 다가가기보다 시간을 두고 가까워지는 편이고') + ', 홍염은 ' + (hasHong ? '있어 표정과 말투에 사람을 끄는 열기가 있습니다.' : '없어 감정을 겉으로 크게 드러내지 않습니다.'));
    paras.push('2027년 마음이 소통하기 좋은 달은 ' + peaks.map(function (x) { return x.label + ' ' + x.ko + ' ' + x.love + '점'; }).join(', ') + ' 순입니다. ' + p0.label + '에는 ' + LOVE_REASON[p0.grp] + (p0.dohwa || p0.hong ? ' 도화와 홍염이 함께 비치니 새 인연이 생기거나 오래된 사이가 다시 달아오르기 좋습니다.' : ' 마음에 둔 말이 있다면 꺼내 보기 좋습니다.'));
    if (peaks[1]) paras.push(peaks[1].label + ' ' + peaks[1].ko + '에도 ' + LOVE_REASON[peaks[1].grp] + ', 약속이나 고백을 잡기 좋습니다.');
    paras.push('갈등을 조심할 달은 ' + lows.map(function (x) { return x.label + ' ' + x.ko + ' ' + x.love + '점'; }).join(', ') + '입니다. ' + l0.label + '에는 ' + (l0.iljiRel.indexOf('충') >= 0 ? '일지와 부딪히니 말이 날카로워지기 쉽습니다. 한 박자 늦춰 말하십시오.' : (l0.iljiRel.indexOf('원진') >= 0 ? '원진이 걸려 서운한 말이 오가기 쉬우니 쌓아 두지 말고 그때그때 짧게 푸십시오.' : '감정이 가라앉기 쉬우니 서운함을 혼자 삭이지 말고 말로 꺼내십시오.')));
    paras.push('실천 팁: 좋은 달에는 먼저 안부를 보내고, 조심할 달에는 상대의 말을 끝까지 들은 뒤 대답하십시오.');
    return {
      kicker: '프리미엄 운세 · 27년 인연·부부 흐름', title: '마음이 통하는 달, 말을 조심할 달',
      chips: [['마음이 통하는 달', peaks.map(function (x) { return x.label; }).join('·')], ['말 조심할 달', lows.map(function (x) { return x.label; }).join('·')], ['도화', hasDohwa ? '있음' : '없음'], ['홍염', hasHong ? '있음' : '없음']],
      paras: paras,
      doIt: '좋은 달에 고백·약속·여행을 잡고, 조심할 달에는 서운한 말을 쌓아 두지 마십시오.',
      avoid: '조심할 달에 감정이 오르는 대로 말을 내뱉지 말고, 상대의 말을 끊지 마십시오.'
    };
  }

  /* 6) 타고난 건강·컨디션 리듬 */
  function healthRhythmReading(res, a, year) {
    year = year || 2027;
    var total = res.total || 1;
    var pct = {};
    ELEMS.forEach(function (e) { pct[e] = Math.round(res.counts[e] / total * 1000) / 10; });
    var sorted = ELEMS.slice().sort(function (x, y) { return res.counts[y] - res.counts[x]; });
    var maxE = sorted[0], minE = sorted[sorted.length - 1];
    var mf = monthFlow(res, a, year);
    var seasons = [{ ko: '봄', r: [0, 1, 2] }, { ko: '여름', r: [3, 4, 5] }, { ko: '가을', r: [6, 7, 8] }, { ko: '겨울', r: [9, 10, 11] }];
    var sAvg = seasons.map(function (s) { var arr = s.r.map(function (i) { return mf.list[i] ? mf.list[i].score : 0; }); return { ko: s.ko, avg: Math.round(arr.reduce(function (x, y) { return x + y; }, 0) / arr.length) }; });
    var sBest = sAvg.slice().sort(function (x, y) { return y.avg - x.avg; })[0], sLow = sAvg.slice().sort(function (x, y) { return x.avg - y.avg; })[0];
    var jo = a.ys.joohu;
    var mi = MONTH_BRANCH_INDEX[a.monthBranch];
    var season = MONTH_SEASON[mi];
    var paras = [];
    paras.push('타고난 오행을 견주면 ' + elemTag(maxE) + '가 가장 많고 ' + elemTag(minE) + '가 가장 적습니다. ' + elemTag(maxE) + '가 넘치면 ' + josa(BODY_BY_ELEM[maxE], '이', '가') + ' 먼저 피로를 느낍니다. ' + BODY_CARE[maxE] + ' 반대로 ' + elemTag(minE) + '가 적으면 ' + josa(BODY_BY_ELEM[minE], '을', '를') + ' 따로 챙겨야 합니다. ' + BODY_CARE[minE]);
    var jline = jo.need === '화' ? '몸이 차고 습해지기 쉬워 따뜻하게 데우는 것이 먼저입니다.' : (jo.need === '수' ? '몸에 열이 쌓이기 쉬워 시원하게 식히는 것이 먼저입니다.' : '계절의 한난이 크지 않아 균형을 지키는 것이 먼저입니다.');
    paras.push('태어난 달은 ' + MONTH_LINE[mi] + '라 ' + season + ' 사주입니다. ' + jline + (jo.excess ? ' 다만 ' + jo.need + '가 이미 많아 더 채우면 오히려 무겁습니다.' : (jo.met ? ' 사주에 ' + jo.need + '의 힘이 넉넉히 들어 있어 조후는 크게 급하지 않습니다.' : ' 사주에 ' + jo.need + '의 힘이 적어 조후를 신경 써야 합니다.')));
    paras.push('2027년 계절별 평균 점수는 봄 ' + sAvg[0].avg + '점, 여름 ' + sAvg[1].avg + '점, 가을 ' + sAvg[2].avg + '점, 겨울 ' + sAvg[3].avg + '점입니다. ' + sBest.ko + '에 가장 가볍고 ' + sLow.ko + '에 가장 무겁습니다. ' + sBest.ko + '에는 바깥 활동을 늘리고, ' + sLow.ko + '에는 잠과 휴식을 먼저 챙기십시오.');
    var yong = a.ys.yong;
    var stressTip = yong === '금' ? '숨을 길게 내쉬는 호흡을 5분 해 보십시오.' : (yong === '수' ? '일기를 세 줄 쓴 뒤 미지근한 물 한 잔을 마셔 보십시오.' : (yong === '목' ? '10분 산책하며 어깨와 목을 풀어 보십시오.' : (yong === '화' ? '햇빛을 10분 쬐고 따뜻한 차를 마셔 보십시오.' : '세 끼 시간을 맞추고 밤 12시 전에 눕는 습관을 들이십시오.')));
    paras.push('잠들기 전에 휴대폰을 덮어 두고, 스트레스가 오르면 ' + stressTip);
    return {
      kicker: '프리미엄 운세 · 타고난 건강·컨디션 리듬', title: '오행으로 보는 몸의 균형',
      chips: [['많은 오행', maxE], ['적은 오행', minE], ['조후', jo.need + (jo.met ? ' · 넉넉함' : ' · 아쉬움')], ['2027 가벼운 계절', sBest.ko]],
      paras: paras,
      doIt: '가장 적은 ' + josa(minE, '을', '를') + ' 채우는 습관을 하루 하나 정해 꾸준히 하고, ' + sLow.ko + '에는 잠과 휴식을 먼저 챙기십시오.',
      avoid: '가장 많은 ' + josa(maxE, '을', '를') + ' 더 밀어붙이는 생활을 오래 하지 마십시오. 밤샘과 늦은 야식을 끊으십시오.'
    };
  }

  /* 7) 나만의 개운법 */
  function luckBoostReading(res, a, year) {
    var yong = a.ys.yong, hui = a.ys.hui, gi = a.ys.gi;
    var cards = [
      { k: '행운 색', v: COLORS_BY_ELEM[yong] + ' · ' + COLORS_BY_ELEM[hui], note: '용신 ' + elemTag(yong) + '과 희신 ' + elemTag(hui) + '의 색을 작은 소품부터 곁에 두면 좋습니다.' },
      { k: '행운 방위', v: DIR_BY_ELEM[yong] + ' · ' + DIR_BY_ELEM[hui], note: '책상이나 침대 머리를 ' + DIR_BY_ELEM[yong] + '으로 두면 마음이 덜 흔들립니다.' },
      { k: '행운 숫자', v: NUM_BY_ELEM[yong] + ' · ' + NUM_BY_ELEM[hui], note: '비밀번호, 목표 날짜, 택배 받을 날처럼 무심코 고르는 숫자에 써 보십시오.' },
      { k: '행운 음식', v: TASTE_BY_ELEM[yong] + ' · ' + TASTE_BY_ELEM[hui], note: '매일 한 끼는 이 음식을 곁들이면 몸의 기울기가 가벼워집니다.' },
      { k: '일상 습관', v: ELEM_TIPS[yong][0], note: ELEM_TIPS[yong][1] },
      { k: '피할 조합', v: COLORS_BY_ELEM[gi] + ' · ' + DIR_BY_ELEM[gi], note: '기신 ' + elemTag(gi) + '의 색과 방위를 한꺼번에 겹쳐 쓰지 마십시오. 이 둘을 줄이는 것만으로도 몸이 가볍습니다.' }
    ];
    var paras = [
      '용신은 ' + elemTag(yong) + ', 희신은 ' + elemTag(hui) + ', 기신은 ' + elemTag(gi) + '입니다. 개운은 거창한 의식이 아니라 좋은 오행을 하루에 몇 번 더 만나게 하는 일입니다.',
      '아침에 ' + DIR_BY_ELEM[yong] + ' 창으로 빛을 받고 ' + josa(TASTE_BY_ELEM[yong], '을', '를') + ' 한 입 먹어 보십시오. ' + COLORS_BY_ELEM[yong] + ' 소품을 눈에 먼저 들어오는 곳에 두십시오.'
    ];
    return {
      kicker: '프리미엄 운세 · 나만의 개운법', title: '용신으로 고른 여섯 가지',
      chips: [['용신', elemTag(yong)], ['희신', elemTag(hui)], ['기신', elemTag(gi)], ['행운 색', COLORS_BY_ELEM[yong]]],
      paras: paras, cards: cards,
      doIt: '행운 색과 방위를 작은 소품부터 하루에 한 번씩 만나게 하십시오.',
      avoid: '피할 조합의 색과 방위를 한꺼번에 겹쳐 쓰지 마십시오.'
    };
  }

  function premiumReading(id, res, a, profile, gender, year) {
    year = year || 2027;
    if (id === 'guin') return guinReading(res, a, year);
    if (id === 'mograph') return monthGraphReading(res, a, year);
    if (id === 'money') return moneyTimingReading(res, a, year);
    if (id === 'move') return moveDocReading(res, a, year);
    if (id === 'couple') return coupleFlowReading(res, a, year);
    if (id === 'health') return healthRhythmReading(res, a, year);
    if (id === 'luck') return luckBoostReading(res, a, year);
    return null;
  }

  /* =========================================================
     사주 보완할 점 — 넘치고 옅은 기운, 마음가짐, 주의할 행동, 균형 팁
     ========================================================= */
  var SUPP_MIND_STRONG = {
    신강: '내 힘을 믿는 만큼 남의 몫도 남겨 두십시오. 밀어붙이기 전에 한 번 묻는 습관이 사람을 오래 곁에 둡니다.',
    신약: '혼자 버티려 하지 말고 기댈 곳을 먼저 찾으십시오. 손을 빌리는 것이 약함이 아니라 오래 가는 방법입니다.',
    중화: '지금의 균형을 그대로 살리십시오. 새로 무언가를 더하기보다 하던 리듬을 지키는 편이 안정적입니다.'
  };
  var SUPP_MIND_EXCESS = {
    목: '생각이 앞서면 몸이 먼저 지칩니다. 계획을 세 줄로 줄이고 하나부터 움직이십시오.',
    화: '감정의 온도가 먼저 오릅니다. 답하기 전에 한 박자 늦추고, 열이 식은 뒤에 정하십시오.',
    토: '챙길 것이 많아지면 마음이 무거워집니다. 내 일과 남의 일을 종이 위에서 나누어 두십시오.',
    금: '옳고 그름이 날카로워지기 쉽습니다. 맞는 말이라도 한 번 다듬어 전하십시오.',
    수: '생각이 꼬리에 꼬리를 물기 쉽습니다. 밤에는 생각을 멈추고 몸을 먼저 눕히십시오.'
  };
  var SUPP_MIND_YONG = {
    목: '새로 시작하는 마음과 자라는 것을 기다리는 여유를 가지십시오. 하루에 하나 새 일을 시작해 보십시오.',
    화: '표정과 말에 온도를 조금 올려 보십시오. 감사를 소리 내어 한 번 더 전하면 마음이 밝아집니다.',
    토: '약속한 시간을 지키고 제때 먹고 자는 것으로 마음의 바탕을 다지십시오.',
    금: '해야 할 일과 하지 않을 일을 또렷하게 나누십시오. 읽고 다듬는 시간이 마음을 가라앉힙니다.',
    수: '혼자 조용히 돌아보는 시간을 두십시오. 읽기, 기록하기, 물가 산책이 마음을 채웁니다.'
  };
  var SUPP_CAUT_GI = {
    목: '새 일을 한꺼번에 여러 개 벌리지 말고, 일정은 한 손에 들 만큼만 잡으십시오.',
    화: '화가 오를 때의 말과 문자를 그대로 내보내지 마십시오. 하루 뒤에 다시 보십시오.',
    토: '걱정을 핑계로 남의 일까지 떠안지 마십시오. 내 몫의 범위를 분명히 하십시오.',
    금: '맞는 말이라도 끝까지 밀어붙이면 사람이 다칩니다. 말끝을 눅이십시오.',
    수: '생각이 길어지면 발이 멈춥니다. 밤새 곱씹지 말고 일찍 주무십시오.'
  };
  function supplementReading(res, a, stats, ic) {
    var st = a.strength, ys = a.ys;
    var order = ELEMS.slice().sort(function (x, y) { return res.counts[y] - res.counts[x]; });
    var maxE = order[0], minE = order[order.length - 1];
    var paras = [];
    var p1 = '타고난 사주에서 가장 힘이 큰 오행은 ' + elemTag(maxE) + '이고, 가장 옅은 오행은 ' + elemTag(minE) + '입니다. ';
    if (st.label === '신강') p1 += '일간을 돕는 비겁과 인성의 힘이 넉넉해 스스로를 세우는 힘은 강하지만, 넘치는 만큼 고집과 피로가 함께 커지기 쉽습니다.';
    else if (st.label === '신약') p1 += '일간을 돕는 비겁과 인성의 힘이 모자라 생각과 재주는 많은데 몸이 먼저 지치기 쉽습니다.';
    else p1 += '일간을 돕는 힘과 덜어 내는 힘이 고르게 갖춰져 중화를 이룹니다.';
    paras.push(p1);
    var p2 = '용신은 ' + elemTag(ys.yong) + ', 희신은 ' + elemTag(ys.hui) + ', 기신은 ' + elemTag(ys.gi) + '입니다. ' + joohuSentence(a) +
      (a.rels.all.length ? ' 원국에서는 ' + relPhraseList(a, 3).join(', ') + '의 관계가 눈에 띄니, 그 부분에서 오는 마찰을 미리 살피는 것이 좋습니다.' : ' 원국에 크게 부딪히는 합충이 적어 비교적 잔잔한 흐름을 타고 있습니다.') +
      (a.gongmang.natal.length ? ' ' + a.gongmang.natal.map(function (g) { return POS_KO[g.pos]; }).join('·') + '가 공망인 ' + a.gongmang.label + '에 들어, 그 글자에 기댄 계획은 실속이 옅을 수 있습니다.' : '');
    paras.push(p2);

    var minds = [
      SUPP_MIND_STRONG[st.label === '신강' ? '신강' : (st.label === '신약' ? '신약' : '중화')],
      SUPP_MIND_EXCESS[maxE],
      SUPP_MIND_YONG[ys.yong]
    ];
    var cautions = [SUPP_CAUT_GI[ys.gi]];
    if (a.rels.chung.length) cautions.push('서로 부딪히는 충이 있는 곳에서는 일정 변경과 말다툼을 조심하십시오. 약속은 글로 남기고 한 박자 늦추십시오.');
    else if (a.rels.hyeong.length || a.rels.jahyeong.length) cautions.push('서로 견제하는 형이 걸린 곳에서는 고집이 부딪히기 쉬우니, 한 번은 상대의 말을 끝까지 들으십시오.');
    else if (a.rels.wonjin.length) cautions.push('서운함이 쌓이는 원진이 있어 가까운 사람일수록 말을 아껴야 합니다. 서운함은 그때그때 짧게 푸십시오.');
    else if (a.gongmang.natal.length) cautions.push('공망에 든 글자와 얽힌 일은 겉으로 잘 보여도 실속이 옅습니다. 큰돈과 약속은 한 번 더 확인하십시오.');
    else cautions.push('원국에 크게 부딪히는 관계가 적으니, 안일하게 흐르지 않도록 매달 점검할 일 하나를 정하십시오.');
    if (a.shinsal.length && SHINSAL_BY_ID[a.shinsal[0].id]) cautions.push(SHINSAL_BY_ID[a.shinsal[0].id].caution);
    else cautions.push('충동구매와 밤샘을 멀리하고, 기분이 치솟는 순간의 말을 한 번 더 살펴보십시오.');
    if (cautions.length > 3) cautions = cautions.slice(0, 3);

    var tips = [
      ELEM_TIPS[ys.yong][0],
      ELEM_TIPS[ys.yong][1],
      '넘치는 ' + eTagEul(maxE) + ' 덜어 내려면 ' + BODY_CARE[maxE]
    ];
    return {
      kicker: '사주 살펴보기 · 보완할 점', title: '마음가짐과 주의할 행동',
      paras: paras, minds: minds, cautions: cautions, tips: tips
    };
  }

  /* =========================================================
     내보내기
     ========================================================= */
  var API = {
    STEM_KO: STEM_KO, STEM_HANJA: STEM_HANJA, STEM_ELEM: STEM_ELEM, STEM_FULL: STEM_FULL,
    BRANCH_KO: BRANCH_KO, BRANCH_HANJA: BRANCH_HANJA, BRANCH_ELEM: BRANCH_ELEM, BRANCH_FULL: BRANCH_FULL,
    ELEMS: ELEMS, ELEM_HAN: ELEM_HAN, ELEM_HEX: ELEM_HEX, ELEM_GEN: ELEM_GEN, ELEM_CONQ: ELEM_CONQ,
    SHINSAL_DEF: SHINSAL_DEF, SHINSAL_BY_ID: SHINSAL_BY_ID, DM_BANK: DM_BANK, GROUP_TEXT: GROUP_TEXT,
    STAT_DEF: STAT_DEF, TERM_NAME: TERM_NAME, MONTH_LINE: MONTH_LINE, MONTH_SEASON: MONTH_SEASON,
    termJD: termJD, term24JD: term24JD, termByDeg: termByDeg, jdToKSTString: jdToKSTString, TERM24_NAME: TERM24_NAME, TERM24_DEG: TERM24_DEG, solarMonth: solarMonth, jdOfUTC: jdOfUTC,
    HIDDEN: HIDDEN, computeStrength: computeStrength, deriveYongsin: deriveYongsin, computeRelations: computeRelations, branchRelFull: branchRelFull, gongmangOf: gongmangOf, flowScore: flowScore, deltaTSeconds: deltaTSeconds,
    calcSaju: calcSaju, analyze: analyze, computeFortune: computeFortune, computeStats: computeStats,
    tendencyText: tendencyText, ilganCompat: ilganCompat, ilganRelation: ilganRelation, ilganScore: ilganRelation, ILGAN_SCORE: ILGAN_SCORE, ILGAN_BASIS: ILGAN_BASIS, iljuCompat: iljuCompat, iljuBranch: iljuBranch, iljuCompatFull: iljuCompatFull, iljuCompatRank: iljuCompatRank, cpStemRel: cpStemRel, cpBranchRels: cpBranchRels, samhapWith: samhapWith, deepReading: deepReading,
    chartLine: chartLine, pillarLabel: pillarLabel, pillarHan: pillarHan, pillarMark: pillarMark,
    seoulNow: seoulNow, parseDateStr: parseDateStr, tenGod: tenGod, branchRel: branchRel,
    makeInvite: makeInvite, parseInvite: parseInvite, b64urlEnc: b64urlEnc, b64urlDec: b64urlDec,
    gradeFor: gradeFor, findForbidden: findForbidden, FORBIDDEN: FORBIDDEN,
    dayPillar: dayPillar, computeShinsal: computeShinsal,
    computeTodayTopics: computeTodayTopics, daeunReading: daeunReading, yearFlow: yearFlow, scorePillar: scorePillar,
    yearReading: yearReading, wealthReading: wealthReading, loveReading: loveReading, careerReading: careerReading,
    premiumReading: premiumReading, supplementReading: supplementReading, monthFlow: monthFlow, guinReading: guinReading, moneyTimingReading: moneyTimingReading, moveDocReading: moveDocReading, coupleFlowReading: coupleFlowReading, healthRhythmReading: healthRhythmReading, luckBoostReading: luckBoostReading,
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
          stats: computeStats(r, a), group: a.domGroup, primary: a.primary, counts: r.counts, surface: r.surface,
          strength: a.strength.label, strengthScore: a.strength.score,
          yong: a.ys.yong, hui: a.ys.hui, gi: a.ys.gi, gu: a.ys.gu, han: a.ys.han,
          gongmang: a.gongmang.ko, gyeok: a.gyeok.name, rels: a.rels.all.map(function (x) { return x.ko; })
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
