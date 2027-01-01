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
      label: BRANCH_KO[b0] + '(' + BRANCH_HANJA[b0] + ')·' + BRANCH_KO[b1] + '(' + BRANCH_HANJA[b1] + ')' };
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
      yb = weakest; ybWhy = '가장 적은 ' + weakest + '을 채우는 보완';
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

  /* =========================================================
     용신 중심 점수 엔진 — 용신·희신 유입(+), 기신·구신(−), 통근, 합·충·형·파·해, 공망, 조후
     ========================================================= */
  function elemTag(e) { return e + '(' + ELEM_HAN[e] + ')'; }
  function eTagEuro(e) { return elemTag(e) + (hasBatchim(e) ? '으로' : '로'); }
  function eTagYi(e) { return elemTag(e) + (hasBatchim(e) ? '이' : '가'); }
  function eTagEun(e) { return elemTag(e) + (hasBatchim(e) ? '은' : '는'); }
  function eTagEul(e) { return elemTag(e) + (hasBatchim(e) ? '을' : '를'); }
  function eTagWa(e) { return elemTag(e) + (hasBatchim(e) ? '과' : '와'); }
  var ROLE_PTS = { '용신': 2.0, '희신': 1.3, '한신': 0.0, '구신': -0.9, '기신': -1.7 };
  var POS_KO = ['년지', '월지', '일지', '시지'];
  var POS_BR_W = [0.6, 0.85, 1.0, 0.55];
  var POS_ST_W = [0.6, 0.9, 0.7, 0.5];
  function flowScore(res, a, stem, branch) {
    var roles = a.ys.roles;
    var se = STEM_ELEM[stem], be = BRANCH_ELEM[branch];
    var s = 58;
    s += ROLE_PTS[roles[se]] * 6.5;
    var bh = HIDDEN[branch], bAdd = 0, rootHit = false, domDays = -1, domHs = bh[bh.length - 1];
    bh.forEach(function (h) {
      var e = STEM_ELEM[h[0]];
      bAdd += ROLE_PTS[roles[e]] * (h[1] / 30);
      if (e === se) rootHit = true;
      if (h[1] > domDays) { domDays = h[1]; domHs = h; }
    });
    s += bAdd * 6.0;
    if (rootHit) s += (ROLE_PTS[roles[se]] >= 0 ? 2.5 : -1.8);
    // 원국 지지와의 관계
    var rels = [], i;
    for (i = 0; i < res.pillars.length; i++) {
      var nb = res.pillars[i].p.branch;
      var rs = branchRelFull(branch, nb);
      for (var r = 0; r < rs.length; r++) {
        var d = REL_DELTA[rs[r]] || 0;
        if (rs[r] === '반합' || rs[r] === '반방') {
          // 합이 되어 붙는 오행이 용신·희신이면 더 이롭고 기신이면 덜하다
          var he = rs[r] === '반합' ? SAMHAP_ELEM[SAMHAP.findIndex(function (sp) { return sp.b.indexOf(branch) >= 0 && sp.b.indexOf(nb) >= 0; })] : be;
          if (he && (roles[he] === '용신' || roles[he] === '희신')) d += 1.0;
          if (he && (roles[he] === '기신')) d -= 1.0;
        }
        s += d * POS_BR_W[i];
        rels.push({ type: rs[r], pos: i, ko: branchName(nb) + ' ' + rs[r], delta: d * POS_BR_W[i] });
      }
    }
    // 천간 합·충
    var stemRels = [];
    for (i = 0; i < res.pillars.length; i++) {
      var ns = res.pillars[i].p.stem;
      if (STEM_HAP[stem] === ns && i !== 2) { s += 2.2 * POS_ST_W[i]; stemRels.push({ type: '천간합', pos: i, ko: STEM_KO[ns] + '합' }); }
      if (STEM_CHUNG[stem] === ns && i !== 2) { s -= 2.6 * POS_ST_W[i]; stemRels.push({ type: '천간충', pos: i, ko: STEM_KO[ns] + '충' }); }
    }
    // 공망
    var gm = (branch === a.gongmang.b0 || branch === a.gongmang.b1);
    if (gm) s -= 4;
    // 조후 — 계절에 필요한 오행이 들어오면 숨통
    var jo = a.ys.joohu;
    if ((se === jo.need || be === jo.need) && roles[jo.need] !== '기신') s += 1.5;
    return {
      score: Math.max(30, Math.min(96, Math.round(s))), raw: s,
      stemRole: roles[se], branchRole: roles[be], domHidden: domHs, rooted: rootHit,
      gongmang: gm, rels: rels, stemRels: stemRels,
      stemElem: se, branchElem: be, natalBranches: res.pillars.map(function (pl) { return pl.p.branch; })
    };
  }

  var ROLE_PHRASE = {
    '용신': '용신이라 막힌 곳을 시원하게 틔워 준다',
    '희신': '희신이라 용신을 돕고 일이 매끄럽게 이어진다',
    '기신': '기신이라 애쓴 만큼 무겁게 돌아온다',
    '구신': '구신이라 은근히 발목을 잡는다',
    '한신': '한신이라 크게 돕지도 해치지도 않는다'
  };
  var TODAY_REL2 = {
    '육합': '{pos} {b}{bw} 육합을 이뤄 가까운 사람과 일이 부드럽게 풀린다.',
    '반합': '{pos} {b}{bw} 반합을 이뤄 미뤄 둔 일이 다시 이어진다.',
    '방합': '{pos} {b}{bw} 방합을 이뤄 무리와 힘을 합치는 일이 생긴다.',
    '반방': '{pos} {b}{bw} 같은 편끼리 뭉쳐 마음이 놓인다.',
    '삼합': '{pos} {b}{bw} 삼합을 이뤄 그 오행의 힘이 크게 살아난다.',
    '충': '{pos} {b}{bw} 부딪힌다. 일정이 틀어지거나 말이 날카로워지니 한 박자 늦춰라.',
    '형': '{pos} {b}{bw} 형이 이뤄져 고집이 부딪힌다. 답은 천천히 보내라.',
    '자형': '{pos} {b}{bw} 제 글자끼리 부딪혀 스스로를 몰아세우기 쉽다.',
    '파': '{pos} {b}{bw} 파가 걸려 잡아 둔 일이 흔들리기 쉽다.',
    '해': '{pos} {b}{bw} 해가 걸려 가까운 사이에 오해가 생기기 쉽다.',
    '원진': '{pos} {b}{bw} 원진이 걸려 서운한 말이 오가기 쉽다.',
    '겹침': '{pos} {b}{bw} 같은 글자가 겹쳐 그 일이 무겁게 다가온다.'
  };
  function fillTplSimple(t, map) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return map[k] !== undefined ? map[k] : m; }); }
  function todayWhySentences(res, a, tp, tf) {
    var out = [];
    var se = tf.stemElem, be = tf.branchElem;
    out.push('오늘 천간 ' + STEM_KO[tp.stem] + '(' + STEM_HANJA[tp.stem] + ')' + (hasBatchim(STEM_KO[tp.stem]) ? '은 ' : '는 ') + eTagEuro(se) + ' ' + ROLE_PHRASE[tf.stemRole] + '.');
    var dh = tf.domHidden;
    out.push('지지 ' + BRANCH_KO[tp.branch] + '(' + BRANCH_HANJA[tp.branch] + ')' + (hasBatchim(BRANCH_KO[tp.branch]) ? '은 ' : '는 ') + '속에 ' + STEM_KO[dh[0]] + '(' + STEM_HANJA[dh[0]] + ')' + eTagYi(STEM_ELEM[dh[0]]) + ' 들어 있어 ' + ROLE_PHRASE[tf.branchRole] + '.');
    if (tf.rooted && tf.stemRole !== '한신') out.push('천간과 지지가 같은 뿌리를 써서 그 힘이 하루 내내 이어진다.');
    return out;
  }
  function relSentences(tf, maxN) {
    var list = tf.rels.slice().sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); });
    var out = [];
    for (var i = 0; i < list.length && out.length < (maxN || 1); i++) {
      var r = list[i];
      if (Math.abs(r.delta) < 0.8) continue;
      var tpl = TODAY_REL2[r.type]; if (!tpl) continue;
      out.push(fillTplSimple(tpl, relMap(r.pos, tf.natalBranches[r.pos])));
    }
    return out;
  }
  // rels 의 pos에 해당하는 지지 글자를 찾기 위한 작은 다리 (tf에 원국 지지 목록을 담아 둔다)
  function res_branchOfPos(pos, tf) { return (tf.natalBranches && tf.natalBranches[pos] !== undefined) ? tf.natalBranches[pos] : null; }
  function gongmangSentence(tf, a) {
    if (!tf.gongmang) return '';
    return '오늘 지지가 공망(' + a.gongmang.ko + ')에 들어 실속이 옅으니 욕심을 반으로 줄여라.';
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
    var tk = STEM_KO[tp.stem] + BRANCH_KO[tp.branch] + '(' + STEM_HANJA[tp.stem] + BRANCH_HANJA[tp.branch] + ')';
    var mk = STEM_HANJA[dayStem] + '(' + STEM_KO[dayStem] + ')';
    var b1 = pickDet(seed + '|1', TODAY_1[grp]).replace(/\{tk\}/g, tk);
    var b2 = TODAY_2[grp];
    var b3 = TODAY_3[grp];
    var why = todayWhySentences(res, a, tp, tf);
    var relS = relSentences(tf, 1);
    var gmS = gongmangSentence(tf, a);
    var text = b1 + ' ' + why[0] + ' ' + why[1] + (why[2] ? ' ' + why[2] : '') + (relS[0] ? ' ' + relS[0] : '') + (gmS ? ' ' + gmS : '') + ' ' + b3;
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
    return '가장 높은 건 ' + nameOf[top.key] + '(' + top.value + '점), 가장 낮은 건 ' + nameOf[low.key] + '(' + low.value + '점)이다. ' +
      '부족한 ' + josa(a.primary, '을', '를') + ' 채우면 ' + josa(s1, '이', '가') + ' 더 안정된다.';
  }

  /* =========================================================
     사주 성향 읽기 (2~3문단)
     ========================================================= */
  function branchName(b) { return BRANCH_KO[b] + '(' + BRANCH_HANJA[b] + ')'; }
  function relMap(pos, b) { return { pos: POS_KO[pos], b: branchName(b), bw: hasBatchim(BRANCH_KO[b]) ? '과' : '와' }; }
  function safeBranchText(str) {
    return String(str || '').replace(/(^|[^갑을병정무기경신임계])축/g, '$1축(丑)');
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
    var p2 = '태어난 달은 ' + MONTH_LINE[mi] + '다. ' + season + '에 태어난 사주라 계절의 성격이 그대로 묻어난다. ' +
      '지장간까지 넣어 세력을 재면 일간을 돕는 비겁과 인성이 ' + st.supportPct + '%다. 강약은 ' + strengthWord(st) + ' 사주다(월지 득령 ' + Math.round(st.deukryeong * 100) + '%, 통근 득지 ' + Math.round(st.deukji * 100) + '%). ' +
      '가장 큰 비중을 차지한 십성은 ' + a.domGroup + '(' + a.groupPower[a.domGroup] + '%)이다. ' + GROUP_TEXT[a.domGroup].body;
    var order = ELEMS.slice().sort(function (x, y) { return res.counts[y] - res.counts[x]; });
    var p3 = '오행 세력은 ' + order.map(function (e) { return e + ' ' + pctOf(res, e) + '%'; }).join(', ') + ' 순이다. ' +
      '월지 ' + BRANCH_KO[a.monthBranch] + '(' + BRANCH_HANJA[a.monthBranch] + ')' + (hasBatchim(BRANCH_KO[a.monthBranch]) ? '에서 ' : '은 ') + a.gyeok.tg + '이 드러나 ' + a.gyeok.name + '의 실마리가 잡힌다. ' +
      '용신은 ' + elemTag(ys.yong) + ', 희신은 ' + elemTag(ys.hui) + ', 기신은 ' + elemTag(ys.gi) + '이다. ' +
      (st.label === '신강' ? '버티는 힘이 넘치니 ' + eTagEuro(ys.yong) + ' 덜어 내고 ' + eTagEuro(ys.hui) + ' 받아 내는 게 좋다.' :
        (st.label === '신약' ? '스스로 서는 힘이 약하니 ' + eTagEuro(ys.yong) + ' 살리고 ' + eTagEuro(ys.hui) + ' 힘을 보태라.' :
          '치우침이 적어 ' + eTagEul(ys.yong) + ' 고루 챙기면 한 해가 안정된다.')) +
      (a.rels.all.length ? ' 원국에서는 ' + relPhraseList(a, 3).join(', ') + ' 관계가 눈에 띈다.' : '') +
      (a.gongmang.natal.length ? ' ' + a.gongmang.natal.map(function (g) { return POS_KO[g.pos]; }).join('·') + '가 공망(' + a.gongmang.label + ')에 들어 그 글자는 겉보다 실속이 옅다.' : '') +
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

  var ROLE_NAME = { '용신': '용신', '희신': '희신', '기신': '기신', '구신': '구신', '한신': '한신' };
  var NEED_PHRASE = { '화': '한기를 데울 화(火)', '수': '더위를 식힐 수(水)', '금': '들뜬 것을 가라앉힐 금(金)', '목': '막힌 흙을 틔울 목(木)', '토': '흩어진 것을 모을 토(土)' };
  var ST_GROUP_TXT = { 비겁: '비견·겁재', 식상: '식신·상관', 재성: '편재·정재', 관성: '편관·정관', 인성: '편인·정인' };
  function joohuSentence(a) {
    var j = a.ys.joohu;
    var need = NEED_PHRASE[j.need];
    if (a.ys.override) return '계절의 한난을 먼저 보아 조후용신으로 ' + need + '을 잡았다.';
    if (j.met) return '계절로 보면 ' + need + '가 필요하지만 사주에 이미 ' + j.share + '%가 들어 있어 조후는 크게 급하지 않다.';
    return '계절로 보면 ' + need + '가 아쉽지만 조후보다 억부가 급해 용신은 ' + elemTag(a.ys.yong) + '이다.';
  }
  function strengthSummary(a) {
    var st = a.strength;
    if (st.label === '신강') return '일간을 돕는 비겁과 인성이 ' + st.supportPct + '%라 신강하다';
    if (st.label === '신약') return '일간을 돕는 비겁과 인성이 ' + st.supportPct + '%에 그쳐 신약하다';
    return '일간을 돕는 비겁과 인성이 ' + st.supportPct + '%로 치우침이 적어 중화다';
  }
  function yongsinSentence(a) {
    var ys = a.ys;
    return '용신은 ' + elemTag(ys.yong) + ', 희신은 ' + elemTag(ys.hui) + ', 기신은 ' + elemTag(ys.gi) + ', 구신은 ' + elemTag(ys.gu) + '이다. ' + ys.ybWhy + '으로 ' + eTagEul(ys.yong) + ' 세웠다.';
  }
  function hiddenSentence(res, a) {
    var parts = [];
    res.pillars.forEach(function (pl, i) {
      var hs = a.hidden[i].map(function (h) { return STEM_KO[h.stem] + h.days; }).join('·');
      parts.push(POS_KO[i] + ' ' + BRANCH_KO[pl.p.branch] + '(' + BRANCH_HANJA[pl.p.branch] + ') ' + hs);
    });
    return '지장간을 풀면 ' + parts.join(', ') + '이다. ' + (a.gyeok.exposed ? '월지 지장간의 ' + a.gyeok.label + ' ' + STEM_KO[a.gyeok.stem] + '(' + STEM_HANJA[a.gyeok.stem] + ')' + (hasBatchim(STEM_KO[a.gyeok.stem]) ? '이 ' : '가 ') + '천간에 드러나 ' + a.gyeok.name + '을 이루었다.' : '월지 지장간이 천간으로 드러나지 않아 ' + a.gyeok.name + '의 빛이 은근하다.');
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
      '지장간까지 넣어 세력을 재면 ' + strengthSummary(a) + '. 월지 득령 ' + Math.round(st.deukryeong * 100) + '%, 통근 득지 ' + Math.round(st.deukji * 100) + '%이고, 가장 큰 비중을 차지한 십성은 ' + a.domGroup + '(' + a.groupPower[a.domGroup] + '%)이다. ' + GROUP_TIRED[a.domGroup],
      yongsinSentence(a) + ' ' + joohuSentence(a),
      a.gyeok.name + '의 실마리가 잡힌다. ' + ENV[a.domGroup] + ' ' + SEASON_FIT[season]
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
      var hidden = a.hidden[i].map(function (h) { return STEM_KO[h.stem] + '(' + h.tg + ')'; }).join('·');
      var rooted = a.roots[i] && a.roots[i].rooted ? '천간이 지지에 뿌리를 두었다' : '천간이 지지에 뿌리를 두지 못했다';
      var head = pl.label + ' ' + STEM_KO[p.stem] + BRANCH_KO[p.branch] + '(' + tgS + '·' + tgB + ')';
      return head + '\n' + '지장간은 ' + hidden + '이고 ' + rooted + '. ' + body;
    }
    var pillarsParas = [
      hiddenSentence(res, a)
    ];
    var pArr = [
      pillarPara(0, YEAR_BODY[TG_GROUP[a.tgStems[0]]]),
      pillarPara(1, MONTH_BODY[TG_GROUP[a.tgStems[1]]]),
      pillarPara(2, DAY_BODY[TG_GROUP[a.tgBranches[2]]]),
      a.hasHour ? pillarPara(3, HOUR_BODY[TG_GROUP[a.tgStems[3]]])
        : '시주는 모름으로 남긴다. 후반 흐름은 아직 열려 있으니 지금 선택으로 만들어 가면 된다.'
    ];
    var pillarsParasAll = pillarsParas.concat(pArr);
    var workBody = st.label === '신강'
      ? '스스로를 믿고 밀고 나가는 힘이 세다. 다만 기신 ' + eTagYi(ys.gi) + ' 넘치면 고집과 피로가 함께 커지니, 용신 ' + eTagEuro(ys.yong) + ' 밖에 내놓고 덜어 내는 일을 늘 곁에 둬라.'
      : (st.label === '신약'
        ? '아이디어와 재주는 많은데 중간에 체력이 떨어진다. 용신 ' + elemTag(ys.yong) + ', 희신 ' + eTagYi(ys.hui) + ' 가까이 두고, 혼자 오래 버티기보다 손을 빌리는 편이 오래 간다.'
        : '치우침이 적어 어떤 환경에서도 제 몫을 해낸다. 용신 ' + eTagEul(ys.yong) + ' 한 해의 기준으로 삼으면 흔들림이 적다.');
    var workParas = [WORK_MONEY[a.domGroup][0], WORK_MONEY[a.domGroup][1], workBody];
    var loveParas = [dm.love, LOVE_CONFLICT[a.domGroup]];
    for (var si = 0; si < a.shinsal.length; si++) {
      var sl = SHINSAL_LOVE[a.shinsal[si].id];
      if (sl) { loveParas.push(sl); break; }
    }
    var loveYong = '잘 맞는 상대는 희신 ' + eTagWa(ys.hui) + ' 통하는 사람이다. ' + eTagEul(ys.hui) + ' 데리고 오는 일간(' +
      ic.good.filter(function (x) { return STEM_ELEM[x.stem] === ys.hui || STEM_ELEM[x.stem] === ys.yong; }).slice(0, 3).map(function (x) { return x.ko; }).join('·') + ')이 곁에 있으면 마음이 오래 편하다.';
    loveParas.push(loveYong);
    if (a.gongmang.natal.some(function (g) { return g.pos === 2; })) loveParas.push('다만 배우자궁 ' + BRANCH_KO[a.dayBranch] + '(' + BRANCH_HANJA[a.dayBranch] + ')' + (hasBatchim(BRANCH_KO[a.dayBranch]) ? '이 ' : '가 ') + '공망(' + a.gongmang.label + ')에 들어 있어, 가까워질수록 서운함을 말로 풀어야 한다.');
    var relateParas = [RELATE_COND[ys.yong], RELATE_KEEP[st.label === '신강' ? 1 : 0], '희신 ' + eTagYi(ys.hui) + ' 들어오는 사람, 곧 ' + ys.hui + ' 오행이 두둑한 상대와는 말이 잘 통한다.'];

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

  var TOPIC_TAIL = {
    '용신': {
      wealth: '오늘은 돈의 흐름이 유난히 잘 돌아간다.',
      work: '맡은 일이 술술 풀리기 좋다.',
      love: '마음이 먼저 가까워지는 날이다.',
      social: '사람들이 먼저 손을 내미는 날이다.'
    },
    '희신': {
      wealth: '새는 돈을 막고 들어오는 돈을 챙기기 좋다.',
      work: '곁의 도움을 받아 일이 매끄럽게 굴러간다.',
      love: '표현이 훨씬 잘 먹힌다.',
      social: '곁 사람이 든든하게 도와준다.'
    },
    '기신': {
      wealth: '지갑이 열리기 쉬우니 큰 지출은 하루 미뤄라.',
      work: '일이 무겁게 붙으니 새로 벌이기보다 맡은 일을 닫는 데 집중해라.',
      love: '서운한 말이 나가기 쉬우니 한 박자 늦춰 말해라.',
      social: '피곤한 약속은 줄이고 혼자 쉬는 시간을 남겨라.'
    },
    '구신': {
      wealth: '작은 지출이 새어 나가기 쉬우니 내역을 한 번 훑어라.',
      work: '일이 꼬이기 쉬우니 마감과 범위를 글로 남겨라.',
      love: '사소한 오해가 커지기 쉬우니 짧게라도 확인해라.',
      social: '말이 앞서면 오해를 사기 쉬우니 오늘은 듣는 데 집중해라.'
    },
    '한신': {
      wealth: '큰 변화 없이 하던 대로 하면 된다.',
      work: '무리 없이 하던 일을 이어 가기 좋다.',
      love: '잔잔하게 곁을 지키면 된다.',
      social: '편안한 사람들과 어울리면 된다.'
    }
  };
  function topicReason(a, tp, tf, kind) {
    var se = tf.stemElem, dh = tf.domHidden, hs = dh[0], he = STEM_ELEM[hs];
    var s1 = '오늘 천간 ' + STEM_KO[tp.stem] + '(' + STEM_HANJA[tp.stem] + ')' + (hasBatchim(STEM_KO[tp.stem]) ? '은 ' : '는 ') + eTagEuro(se) + ' 이 사주 ' + tf.stemRole + '이다. ' + TOPIC_TAIL[tf.stemRole][kind];
    var s2;
    if (tf.branchRole === tf.stemRole) s2 = '지지에 든 ' + STEM_KO[hs] + '(' + STEM_HANJA[hs] + ')' + (hasBatchim(STEM_KO[hs]) ? '도 ' : '도 ') + elemTag(he) + '로 같은 흐름을 이어 준다.';
    else s2 = '지지에 든 ' + STEM_KO[hs] + '(' + STEM_HANJA[hs] + ')' + (hasBatchim(STEM_KO[hs]) ? '은 ' : '는 ') + eTagEuro(he) + ' 이 사주 ' + tf.branchRole + '이라 반대 흐름도 함께 타고 있다.';
    return s1 + ' ' + s2;
  }
  function topicRelSentence(tf, preferDay) {
    var list = tf.rels.filter(function (r) { return Math.abs(r.delta) >= 0.8; });
    if (!list.length) return '';
    if (preferDay) {
      var day = list.filter(function (r) { return r.pos === 2; });
      if (day.length) list = day;
    }
    list = list.slice().sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); });
    var r = list[0], tpl = TODAY_REL2[r.type];
    if (!tpl) return '';
    return fillTplSimple(tpl, relMap(r.pos, tf.natalBranches[r.pos]));
  }
  function topicGongmang(tf, a) {
    return tf.gongmang ? '다만 오늘 지지가 공망(' + a.gongmang.label + ')에 들어 그만큼 실속은 옅다.' : '';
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
    var tk = STEM_KO[ts] + BRANCH_KO[tb] + '(' + STEM_HANJA[ts] + BRANCH_HANJA[tb] + ')';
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
    if (tf.stemRole === '용신' || tf.stemRole === '희신') wd += 2;
    if (tf.stemRole === '기신' || tf.stemRole === '구신') wd -= 2;
    if (hasBadDayRel) wd -= 3; else if (hasGoodDayRel) wd += 2;
    if (tf.gongmang) wd -= 2;
    var wealthScore = clampScore(base + wd);
    var wParas = [fillTpl(W_HEAD[grp], { tk: tk }), W_BRANCH[bgrp], topicReason(a, tp, tf, 'wealth')];
    var wRel = topicRelSentence(tf, false); if (wRel) wParas.push(wRel);
    var wGm = topicGongmang(tf, a); if (wGm) wParas.push(wGm);
    var wTitle = pickDet(seed + '|wt', W_TITLE[grp]);
    var wealth = {
      score: wealthScore, title: wTitle, tg: tg, grp: grp, bgrp: bgrp,
      paras: wParas, doIt: W_DO[grp], avoid: W_AVOID[grp],
      meta: '타고난 재성 편재 ' + a.tgCounts.편재 + ' · 정재 ' + a.tgCounts.정재 + ' (지장간까지 넣은 재성 세력 ' + a.groupPower.재성 + '%) · 용신 ' + elemTag(a.ys.yong)
    };

    /* --- 직장운 --- */
    var JGS = { 관성: 5, 식상: 4, 인성: 2, 재성: 2, 비겁: -1 };
    var JGB = { 관성: 4, 식상: 3, 인성: 2, 재성: 1, 비겁: -2 };
    var jd = JGS[grp] + JGB[bgrp];
    if (tf.stemRole === '용신' || tf.stemRole === '희신') jd += 2;
    if (tf.stemRole === '기신' || tf.stemRole === '구신') jd -= 2;
    if (tf.rels.some(function (r) { return r.pos === 1 && r.type === '충'; })) jd -= 2;
    if (hasBadDayRel) jd -= 2; else if (hasGoodDayRel) jd += 2;
    if (tf.gongmang) jd -= 2;
    var workScore = clampScore(base + jd);
    var jParas = [fillTpl(J_HEAD[grp], { tk: tk }), J_BRANCH[bgrp], topicReason(a, tp, tf, 'work')];
    var jRel = topicRelSentence(tf, false); if (jRel) jParas.push(jRel);
    var jGm = topicGongmang(tf, a); if (jGm) jParas.push(jGm);
    var work = {
      score: workScore, title: pickDet(seed + '|jt', J_TITLE[grp]), tg: tg, grp: grp, bgrp: bgrp,
      paras: jParas, doIt: J_DO[grp], avoid: J_AVOID[grp],
      meta: '타고난 관성 ' + a.groupCounts.관성 + ' · 식상 ' + a.groupCounts.식상 + ' · 인성 ' + a.groupCounts.인성 + ' (지장간까지 넣은 관성 세력 ' + a.groupPower.관성 + '%) · 강약 ' + a.strength.label
    };

    /* --- 연애운 --- */
    var ld = 0, lEx = [];
    var hapHit = (STEM_HAP[dayStem] === ts);
    var dohwaHit = (tb === DOHWA_T[SAM_GROUP[dayBranch]] || tb === DOHWA_T[SAM_GROUP[a.branches[0]]]);
    var hongHit = (tb === HONGYEOM[dayStem]);
    if (hapHit) { ld += 6; lEx.push(L_EXTRA.hap); }
    if (dohwaHit) { ld += 5; lEx.push(L_EXTRA.dohwa); }
    if (hongHit) { ld += 4; lEx.push(L_EXTRA.hongyeom); }
    if (tf.stemRole === '용신' || tf.stemRole === '희신') ld += 3; else if (tf.stemRole === '기신' || tf.stemRole === '구신') ld -= 3;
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
    else if (grp === '관성') loveTitle = '진지한 얘기가 오가는 날';
    else if (grp === '비겁') loveTitle = '어울리는 사이가 넓어지는 날';
    else if (grp === '재성') loveTitle = '현실적인 얘기가 설렘을 타는 날';
    else loveTitle = '마음을 읽고 돌아보는 날';
    var love = { score: loveScore, title: loveTitle, tg: tg, grp: grp, paras: lParas, rel: tf.rels.length ? tf.rels[0].type : '' };

    /* --- 대인관계 --- */
    var sd = 0, sEx = [];
    var SGS = { 비겁: 4, 식상: 4, 인성: 3, 관성: 0, 재성: -1 };
    var SGB = { 비겁: 3, 식상: 2, 인성: 2, 관성: 0, 재성: -1 };
    sd += SGS[grp] + SGB[bgrp];
    if (tf.stemRole === '용신' || tf.stemRole === '희신') sd += 2; else if (tf.stemRole === '기신' || tf.stemRole === '구신') sd -= 2;
    var guiin = (CHEONEUL[dayStem] || []).indexOf(tb) >= 0;
    if (guiin) { sd += 4; sEx.push('오늘 일진이 내 천을귀인 글자라, 막힌 일이 있으면 누군가 먼저 손을 내민다.'); }
    var hitCnt = { 육합: 0, 반합: 0, 방합: 0, 반방: 0, 충: 0, 원진: 0, 파: 0, 형: 0, 해: 0, 자형: 0, 겹침: 0 };
    for (var bi = 0; bi < a.branches.length; bi++) {
      var rl = branchRelFull(tb, a.branches[bi]);
      for (var ri = 0; ri < rl.length; ri++) hitCnt[rl[ri]] += 1;
    }
    if (hitCnt.육합 + hitCnt.반합 + hitCnt.방합 + hitCnt.반방 > 0) { sd += 2; sEx.push('오늘 일진이 내 사주 지지와 합을 이뤄, 누군가와 손이 잘 맞는다.'); }
    if (hitCnt.충 > 0) { sd -= 2 * hitCnt.충; sEx.push('오늘 일진이 내 지지와 부딪혀, 약속이나 말이 틀어지기 쉽다.'); }
    if (hitCnt.원진 > 0) { sd -= 2; sEx.push('원진이 걸려 가까운 사이일수록 서운한 말이 오간다.'); }
    if (hitCnt.해 > 0) { sd -= 1; sEx.push('해가 걸려 오해가 생기기 쉬우니 짧게라도 확인해라.'); }
    if (hitCnt.파 + hitCnt.형 + hitCnt.자형 > 0) { sd -= 1; sEx.push('크게 부딪히는 날은 아니지만, 말이 앞서면 오해를 살 수 있다.'); }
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
      '{tgJ} 이끄는 10년이다. 내 이름을 걸고 정해야 할 일이 늘고, 남에게 맞춰 주던 시간이 줄어든다. 같은 편과 뭉치면 몇 배로 세지지만, 몫을 나누는 순간에 서운함이 먼저 올라온다.',
      '{tgJ} 들어오는 10년이다. 내 고집이 또렷해지고 내 방식대로 밀어붙이는 일이 많아진다. 동료나 형제와 힘을 합치면 큰일을 해내지만, 자존심 싸움으로 시간을 흘려보내지 않게 조심해라.'
    ],
    식상: [
      '{tgJ} 이끄는 10년이다. 머릿속에만 담아 두면 답이 안 나오고, 말하고 쓰고 만들어서 밖으로 꺼내야 길이 열린다. 손이 바쁠수록 기분이 좋아지고, 내가 만든 것을 사람들이 알아보는 일이 생긴다.',
      '{tgJ} 들어오는 10년이다. 재주를 피우고 보여 주는 기회가 잇달아 온다. 다만 밖으로 많이 꺼낸 날일수록 속이 허해지니, 혼자 아무것도 안 하는 시간을 따로 두어야 오래 간다.'
    ],
    재성: [
      '{tgJ} 이끄는 10년이다. 현실 감각이 또렷해지고, 숫자로 확인되는 성과를 쥐는 일이 많아진다. 벌이는 것보다 모으고 굴리는 데 눈이 밝아지는 시기다.',
      '{tgJ} 들어오는 10년이다. 돈과 일, 사람 사이의 실제 조건이 앞에 놓인다. 기회가 보이면 계산이 먼저 끝나지만, 욕심이 앞서면 몸이 먼저 지친다.'
    ],
    관성: [
      '{tgJ} 이끄는 10년이다. 맡는 일이 커지고 이름이 따라붙는다. 기준과 책임이 분명해져 주변이 믿고 맡기지만, 그만큼 스스로에게 엄격해진다.',
      '{tgJ} 들어오는 10년이다. 해야 할 일과 지켜야 할 선이 또렷해진다. 조직이나 윗사람과의 일이 늘고, 그 안에서 신뢰를 쌓으면 오래 남는다.'
    ],
    인성: [
      '{tgJ} 이끄는 10년이다. 배우고 헤아리는 시간이 길어진다. 새로 벌이기보다 자격, 공부, 기록처럼 나를 쌓는 일에서 힘이 나고, 어려울 때 도와주는 사람도 생긴다.',
      '{tgJ} 들어오는 10년이다. 한번 이해한 것을 오래 기억하게 되고, 남 얘기를 잘 들어 주게 된다. 다만 생각이 길어지면 발이 먼저 멈추니 작게라도 움직여야 한다.'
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

  function addMonthsYM(y, m, months) {
    var t = y * 12 + (m - 1) + months;
    return { y: Math.floor(t / 12), m: (t % 12 + 12) % 12 + 1 };
  }
  function flowReasonText(res, a, stem, branch, f, maxRel) {
    var out = [];
    var se = STEM_ELEM[stem], be = BRANCH_ELEM[branch];
    out.push('천간 ' + STEM_KO[stem] + '(' + STEM_HANJA[stem] + ')' + (hasBatchim(STEM_KO[stem]) ? '은 ' : '는 ') + eTagEuro(se) + ' 이 사주 ' + f.stemRole + '이다.');
    var dh = f.domHidden;
    out.push('지지 ' + BRANCH_KO[branch] + '(' + BRANCH_HANJA[branch] + ')' + (hasBatchim(BRANCH_KO[branch]) ? '은 ' : '는 ') + '속에 ' + STEM_KO[dh[0]] + '(' + STEM_HANJA[dh[0]] + ')' + eTagYi(STEM_ELEM[dh[0]]) + ' 들어 있어 ' + f.branchRole + '이다.');
    var list = f.rels.filter(function (r) { return Math.abs(r.delta) >= 0.9; }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); });
    for (var i = 0; i < list.length && i < (maxRel || 1); i++) {
      var r = list[i], tpl = TODAY_REL2[r.type]; if (!tpl) continue;
      out.push(fillTplSimple(tpl, relMap(r.pos, f.natalBranches[r.pos])));
    }
    if (f.gongmang) out.push('지지가 공망(' + a.gongmang.label + ')에 들어 겉으로 드러난 일보다 실속이 옅다.');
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
      var text = fillTpl(pickDet(seed + '|ds', DAEUN_GROUP_TEXT[grp]), { tg: tg, tgJ: tgJ, ko: ko, age: startAge });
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
    비겁: ['내 고집이 세지는 해. 내 이름으로 할 일을 정하기 좋다.', '동료와 힘을 합치기 좋은 해. 몫을 나눌 때는 글로 남겨라.'],
    식상: ['재주를 밖으로 꺼내기 좋은 해. 만들고 보여 주면 반응이 온다.', '말과 손이 바쁜 해. 미뤄 둔 기획을 꺼내라.'],
    재성: ['돈과 성과가 눈에 보이는 해. 숫자로 목표를 잡아라.', '현실 감각이 밝아지는 해. 새는 돈을 막기 좋다.'],
    관성: ['맡는 일과 책임이 커지는 해. 기준을 세우면 신뢰가 쌓인다.', '일과 이름이 따라붙는 해. 마감과 범위를 확인해라.'],
    인성: ['배우고 다시 챙기는 해. 공부와 자격이 힘이 된다.', '생각이 깊어지는 해. 미룬 서류를 꺼내기 좋다.']
  };
  var YEAR_FLOW_REL = {
    육합: '원국 지지와 합을 이뤄 사람을 통해 풀린다.',
    반합: '원국 지지와 반합을 이뤄 미뤄 둔 일이 이어진다.',
    충: '원국 지지와 부딪혀 변화가 크니 서두르지 마라.',
    원진: '원국 지지와 어긋나 가까운 사이에 서운함이 쌓인다.',
    파: '원국 지지와 틀어져 일정이 흔들리기 쉽다.',
    형: '원국 지지와 고집이 부딪히니 한 번은 양보해라.',
    same: '원국 지지와 같은 글자가 겹쳐 그 일이 무거워진다.'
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
      line += ' ' + STEM_KO[yp.stem] + '(' + STEM_HANJA[yp.stem] + ')' + (hasBatchim(STEM_KO[yp.stem]) ? '은 ' : '는 ') + eTagEuro(STEM_ELEM[yp.stem]) + ' ' + f.stemRole + ', 지지 ' + BRANCH_KO[yp.branch] + '(' + BRANCH_HANJA[yp.branch] + ')' + (hasBatchim(BRANCH_KO[yp.branch]) ? '은 ' : '는 ') + f.branchRole + '이다.';
      if (rel && YEAR_FLOW_REL[rel]) line += ' ' + YEAR_FLOW_REL[rel];
      if (f.gongmang) line += ' 지지가 공망(' + a.gongmang.label + ')이라 실속이 옅다.';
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

  var YEAR_REL_EXTRA = {
    반방: '{pos} {pb}({ph}){pwa} 같은 편 글자가 둘 모여 힘이 보탠다. 그 일에 동료가 붙는다.',
    방합: '{pos} {pb}({ph}){pwa} 방합을 이뤄 한편으로 크게 쏠리니, 그 오행이 용신이면 크게 이롭고 기신이면 무겁다.',
    삼합: '{pos} {pb}({ph}){pwa} 삼합을 이뤄 그 오행이 해 안에 크게 살아난다.',
    해: '{pos} {pb}({ph})와 해가 걸린다. 가까운 사람과 오해가 생기기 쉬우니 짧게라도 확인해라.',
    자형: '{pos} {pb}({ph}){pwa} 제 글자끼리 부딪히니 스스로를 몰아세우지 마라.'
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
      var rels = branchRelFull(yb, pb);
      for (var rj = 0; rj < rels.length && relSents.length < 2; rj++) {
        if (used[rels[rj]]) continue;
        if (rels[rj] === '반방' && used.반합) continue;
        used[rels[rj]] = true;
        var tpl = YEAR_REL_LINE[rels[rj]] || YEAR_REL_EXTRA[rels[rj]];
        if (tpl) relSents.push(fillTpl(tpl, map));
      }
    }
    var relText = relSents.length ? (year + '년 ' + BRANCH_KO[yb] + '(' + BRANCH_HANJA[yb] + ')' + (hasBatchim(BRANCH_KO[yb]) ? '이' : '가') + ' 내 ' + relSents.join(' '))
      : year + '년 ' + BRANCH_KO[yb] + '(' + BRANCH_HANJA[yb] + ')' + (hasBatchim(BRANCH_KO[yb]) ? '은' : '는') + ' 내 사주 지지와 크게 부딪히지 않아 한 해가 잔잔하게 지나간다. 꾸준히 하던 일을 이어 가기 좋다.';
    paras.push('해의 지지는 미(未)로 토(土)다. ' + relText);
    paras.push(fillTpl(YEAR_BRANCH_LINE[bgrp], { btg: btg, bda: ida(btg) }));
    // 용신 중심 점수 근거
    var f = flowScore(res, a, ys, yb);
    var score = clampScore(scorePillar(ys, yb, res, a));
    var reason = year + '년 간지 ' + ytk + '를 이 사주 ' + a.strength.label + '·용신 ' + eTagEul(a.ys.yong) + ' 기준으로 보면, 천간 ' + STEM_KO[ys] + '(' + STEM_HANJA[ys] + ')' + (hasBatchim(STEM_KO[ys]) ? '은 ' : '는 ') + eTagEuro(STEM_ELEM[ys]) + ' ' + f.stemRole + ', 지지 ' + BRANCH_KO[yb] + '(' + BRANCH_HANJA[yb] + ')' + (hasBatchim(BRANCH_KO[yb]) ? '은 ' : '는 ') + eTagEuro(BRANCH_ELEM[yb]) + ' ' + f.branchRole + '이다.';
    if (f.rels.length) {
      var best = f.rels.filter(function (r) { return Math.abs(r.delta) >= 0.9; }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); })[0];
      if (best) reason += ' ' + fillTplSimple(TODAY_REL2[best.type], relMap(best.pos, f.natalBranches[best.pos]));
    }
    if (f.gongmang) reason += ' 지지가 공망(' + a.gongmang.label + ')에 들어 실속이 옅다.';
    reason += ' 그래서 올해 점수는 ' + score + '점이다.';
    paras.push(reason);
    // 용신·희신 보완
    var wk = a.ys.yong, tS = STEM_ELEM[ys], tB = BRANCH_ELEM[yb], hui = a.ys.hui, gi = a.ys.gi;
    var weakLine;
    if (tS === wk) weakLine = '올해 천간으로 용신 ' + eTagYi(wk) + ' 들어와, 막혀 있던 일이 훨씬 잘 풀린다.';
    else if (tB === wk) weakLine = '올해 지지로 용신 ' + eTagYi(wk) + ' 들어와, 평소 아쉬웠던 부분이 조금 채워진다.';
    else if (tS === hui || tB === hui) weakLine = '올해 희신 ' + eTagYi(hui) + ' 들어와 용신을 돕는다. 곁의 도움을 받아 일을 넓히기 좋다.';
    else if (tS === gi || tB === gi) weakLine = '올해 기신 ' + eTagYi(gi) + ' 들어와 무겁게 붙으니, 새로 벌이기보다 하던 일을 다는 데 힘을 써라. 용신 ' + eTagEul(wk) + ' 일상에서 따로 챙기면 훨씬 낫다.';
    else weakLine = '용신 ' + eTagYi(wk) + ' 올해 크게 들어오지는 않으니, 일상에서 따로 챙기는 게 좋다.';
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
    var jp = a.groupPower.재성, sp = a.groupPower.식상, bp = a.groupPower.비겁, gpw = a.groupPower.관성, ip = a.groupPower.인성;
    var p = a.tgCounts.편재, j = a.tgCounts.정재;
    var cat = jp >= 22 ? 'strong' : (jp >= 15 ? 'solid' : (jp >= 8 ? 'one' : 'none'));
    var luk = null;
    for (var i = 0; i < stats.stats.length; i++) if (stats.stats[i].key === 'LUK') luk = stats.stats[i];
    var seed = [res.pillars[2].p.stem, res.pillars[2].p.branch, 'wealth'].join('|');
    var paras = [];
    var sJae;
    if (p > 0 && j > 0) sJae = '겉글자로는 편재 ' + p + '개와 정재 ' + j + '개가 함께 있다. 크게 벌리는 방식과 꼼꼼하게 모으는 방식에 모두 손이 간다.';
    else if (p > 0) sJae = '겉글자로는 편재가 ' + p + '개 있다. 한곳에 묶이기보다 크게 벌리고 넓게 쓰는 방식이 몸에 맞는다.';
    else if (j > 0) sJae = '겉글자로는 정재가 ' + j + '개 있다. 들어오는 돈을 꼼꼼히 세고, 쓸 곳과 아낄 곳을 또렷하게 나눈다.';
    else sJae = '겉글자에는 편재도 정재도 없다. 다만 지장간까지 넣으면 재성 세력이 ' + jp + '%라, 숨은 통로로 돈이 드나든다.';
    var lead;
    if (cat === 'strong') lead = '지장간까지 넣은 재성 세력이 ' + jp + '%로 넉넉하다. 돈 냄새를 맡는 감각이 타고났고, 기회가 보이면 계산이 먼저 끝난다.';
    else if (cat === 'solid') lead = '지장간까지 넣은 재성 세력이 ' + jp + '%로 단단하다. 큰 부자가 되기보다, 눈앞의 성과를 놓치지 않고 차곡차곡 쥐는 방식이 맞는다.';
    else if (cat === 'one') lead = '지장간까지 넣은 재성 세력이 ' + jp + '%로 한 줄기다. 여러 곳에 손을 대기보다 한 우물을 깊게 파는 편이 돈이 모인다.';
    else lead = '지장간까지 넣은 재성 세력이 ' + jp + '%로 옅다. 돈 자체를 쫓으면 오히려 멀어지는 구조라, 재주나 이름을 먼저 쌓는 편이 길다.';
    paras.push(lead + ' ' + sJae);
    var sSrc;
    if (sp >= 12 && jp >= 8) sSrc = '식상 세력이 ' + sp + '%로 뒤를 도와 재주가 돈으로 이어지는 길이 열려 있다. 말, 글, 손재주처럼 밖으로 꺼내는 일이 곧 수입이 된다.';
    else if (sp < 8 && jp >= 8) sSrc = '식상 세력이 ' + sp + '%로 옅어 아이디어를 돈으로 바꾸기까지 손이 느리다. 머릿속에만 두지 말고 만든 것을 먼저 보여 줘라.';
    else if (jp < 8 && sp >= 12) sSrc = '식상 세력이 ' + sp + '%라 재주는 많은데, 그 재주를 값으로 바꿔 줄 통로를 스스로 만들어야 한다. 남이 안 해 준 것을 내가 시작하면 돈이 된다.';
    else sSrc = '식상 ' + sp + '%, 재성 ' + jp + '%로 둘 다 옅어 돈보다 배움이나 책임이 앞서는 사주다. 실력과 이름이 쌓이면 보상은 뒤따라온다.';
    paras.push(sSrc);
    var sLeak;
    if (bp >= 22) sLeak = '비겁 세력이 ' + bp + '%로 많아 함께 나누거나 겁재에게 새는 돈이 생기기 쉽다. 동업, 대여, 보증은 종이에 적어 두는 습관이 필요하다.';
    else if (ip >= 22) sLeak = '인성 세력이 ' + ip + '%로 많아 계획만 세우다 쓰지 못하는 일이 생긴다. 작은 금액부터 바로 움직이는 연습이 돈을 만든다.';
    else if (gpw >= 22) sLeak = '관성 세력이 ' + gpw + '%로 많아 월급과 정해진 흐름처럼 안정적인 방식이 몸에 맞는다. 단타보다 모아서 목돈으로 묶어라.';
    else sLeak = '새는 돈을 막는 감각은 나쁘지 않다. 다만 기분이 좋을 때 지갑이 열리는 순간은 조심해라.';
    paras.push(sLeak);
    var st = a.strength, ys = a.ys;
    paras.push('강약은 ' + st.label + '이고 용신은 ' + elemTag(ys.yong) + ', 기신은 ' + elemTag(ys.gi) + '이다. ' +
      (st.label === '신강' ? '스스로 버는 힘이 세니 ' + eTagEuro(ys.yong) + ' 밖에 내놓는 일에서 돈이 커지고, ' + elemTag(ys.gi) + '처럼 안으로 쌓아 두는 방식을 줄여야 돈이 멈추지 않는다.' :
        (st.label === '신약' ? '스스로 버는 힘이 약해 혼자 벌이기보다 ' + eTagWa(ys.yong) + ' ' + elemTag(ys.hui) + '의 도움을 받아 움직일 때 돈이 안정된다.' :
          '치우침이 적어 ' + eTagEul(ys.yong) + ' 한 해의 기준으로 삼으면 수입과 지출이 고르게 돌아간다.')));
    paras.push('돈을 모으는 방식: ' + W_HOLD[a.domGroup]);
    var yp = yearPillarOf(2027);
    var f27 = flowScore(res, a, yp.stem, yp.branch);
    var y27tg = tenGod(a.dayStem, yp.stem);
    paras.push(YEAR_MONEY[TG_GROUP[y27tg]] + ' 2027 정미년의 천간 정(丁)' + (hasBatchim('정') ? '은 ' : '은 ') + eTagEuro(STEM_ELEM[yp.stem]) + ' 이 사주 ' + f27.stemRole + ', 지지 미(未)' + (hasBatchim('미') ? '은 ' : '는 ') + eTagEuro(BRANCH_ELEM[yp.branch]) + ' ' + f27.branchRole + '이다.' +
      (f27.gongmang ? ' 지지가 공망(' + a.gongmang.label + ')에 들어 실속이 옅다.' : ''));
    return {
      kicker: '타고난 재물운', title: pickDet(seed, W_DETAIL_TITLE[cat]),
      score: luk ? luk.value : null, scoreLabel: luk ? ('재물 센스 ' + luk.value + '점 · ' + luk.grade) : '',
      paras: paras, lukLine: luk ? luk.line : '',
      chips: [['재성', '편재 ' + p + ' · 정재 ' + j], ['재성 세력', jp + '%'], ['용신', elemTag(ys.yong)], ['재물 센스', (luk ? luk.value : '-') + '점']]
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

  var LOVE_2027_EXTRA = {
    해: '2027년 미(未)가 배우자궁과 해를 이뤄, 가까울수록 오해가 생기기 쉽다. 짧게라도 확인하는 말이 약이 된다.',
    자형: '2027년 미(未)가 배우자궁과 같은 글자가 되어 스스로 마음을 몰아세우기 쉽다. 한 번 멈춰 서라.',
    반방: '2027년 미(未)가 배우자궁과 같은 편 글자로 묶여, 곁의 사람과 어울릴 일이 늘어난다.',
    방합: '2027년 미(未)가 배우자궁과 한 편으로 쏠려, 관계의 온도가 크게 오르내린다.',
    삼합: '2027년 미(未)가 배우자궁과 삼합을 이뤄, 인연이 깊어질 일이 생긴다.'
  };
  function safeBranchName(b) { return BRANCH_KO[b] + '(' + BRANCH_HANJA[b] + ')'; }
  function loveReading(res, a, stats, ic) {
    var dbTG = tenGod(a.dayStem, BRANCH_MAIN[a.dayBranch]);
    var dbGrp = TG_GROUP[dbTG];
    var dm = DM_BANK[a.dayStem];
    var st = a.strength, ys = a.ys;
    var paras = [];
    paras.push('일지 ' + safeBranchName(a.dayBranch) + (hasBatchim(BRANCH_KO[a.dayBranch]) ? '이 ' : '가 ') + '배우자궁이고, 그 안의 십성은 ' + ida(dbTG) + '. ' + LOVE_PALACE[dbGrp]);
    paras.push(dm.love);
    var good = ic.good.slice(0, 3).map(function (x) { return x.ko + '(' + ILGAN_BASIS[x.rel] + ')'; }).join(', ');
    paras.push('곁에 두면 편한 일간은 ' + good + '이다. 천간합으로 딱 붙는 인연이 가장 편하고, 나를 돕는 일간은 오래 가는 인연이 된다. ' + LOVE_MEET[a.domGroup]);
    paras.push('이 사주는 ' + st.label + '이고 용신은 ' + elemTag(ys.yong) + ', 희신은 ' + elemTag(ys.hui) + '이다. ' +
      (st.label === '신강' ? '내 힘이 세니 기신 ' + eTagEul(ys.gi) + ' 데려오는 상대보다 ' + eTagEul(ys.hui) + ' 보태 주는 상대가 관계를 오래 편하게 만든다.' :
        (st.label === '신약' ? '내 힘이 약해 나를 생조해 주는 ' + eTagYi(ys.yong) + ', 곧 ' + elemTag(ys.yong) + '의 인연이 든든하다.' :
          '치우침이 적어 ' + eTagWa(ys.yong) + ' 통하는 사람과 오래 편하다.')));
    var sh = a.shMap, extra = [];
    if (sh.dohwa) extra.push('도화가 있어 연애 기회는 많은데, 여러 사람을 동시에 챙기다 한 사람이 지칠 수 있다.');
    if (sh.hongyeom) extra.push('홍염이 있어 감정 표현이 세다. 설렐 때보다 식은 뒤의 태도가 관계를 가른다.');
    if (sh.wonjin) extra.push('원진이 걸려 있어 가까운 사람일수록 서운함이 크다. 말을 쌓아 두지 마라.');
    if (sh.gwimun) extra.push('귀문 때문에 상대 기색을 지나치게 읽는다. 안 해도 될 생각으로 혼자 상처받는다.');
    if (sh.baekho) extra.push('백호가 있어 화가 나면 말이 세게 나간다. 소리부터 낮추는 게 좋다.');
    if (!extra.length) extra.push('강하게 튀는 신살이 적어 관계가 잔잔하게 이어진다. 표현을 조금만 더 자주 하면 충분하다.');
    paras.push(extra.slice(0, 2).join(' ') + ' ' + RELATE_KEEP[st.label === '신강' ? 1 : 0]);
    if (a.gongmang.natal.some(function (g) { return g.pos === 2; })) paras.push('배우자궁 ' + safeBranchName(a.dayBranch) + (hasBatchim(BRANCH_KO[a.dayBranch]) ? '이 ' : '가 ') + '공망(' + a.gongmang.label + ')에 들어 있어, 가까운 사람일수록 서운함을 그때그때 말로 풀어야 한다.');
    var yp = yearPillarOf(2027);
    var rels = branchRelFull(yp.branch, a.dayBranch);
    var order = ['육합', '반합', '삼합', '방합', '반방', '충', '원진', '파', '형', '해', '자형'];
    var rk = 'none';
    for (var oi = 0; oi < order.length && rk === 'none'; oi++) if (rels.indexOf(order[oi]) >= 0) rk = order[oi];
    if (rk === 'none' && yp.branch === a.dayBranch) rk = 'same';
    var f27 = flowScore(res, a, yp.stem, yp.branch);
    var l2027 = LOVE_2027[rk] || LOVE_2027_EXTRA[rk] || LOVE_2027.none;
    paras.push(l2027 + ' 2027년 천간 정(丁)' + (hasBatchim('정') ? '은 ' : '은 ') + eTagEuro(STEM_ELEM[yp.stem]) + ' 이 사주 ' + f27.stemRole + '이라, ' +
      (f27.stemRole === '용신' || f27.stemRole === '희신' ? '마음을 표현하기에 좋은 해다.' : (f27.stemRole === '기신' ? '감정 기복을 다스리는 게 먼저다.' : '감정보다 현실 조건을 함께 보게 되는 해다.')));
    return {
      kicker: '타고난 애정운', title: LOVE_TITLE[dbGrp], score: null,
      paras: paras, meta: '배우자궁 ' + safeBranchName(a.dayBranch) + ' · ' + dbTG,
      chips: [['배우자궁', safeBranchName(a.dayBranch)], ['일지 십성', dbTG], ['2027 인연', rk === 'none' ? '잔잔함' : (rk === 'same' ? '겹침' : rk)]]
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
    var g = a.groupCounts, gpw = a.groupPower;
    var top = stats.topStat;
    var st = a.strength, ys = a.ys;
    var paras = [];
    paras.push(ENV[a.domGroup] + ' ' + TOP_STAT_LINE[top.key]);
    var own = gpw.식상 + gpw.재성 + gpw.비겁, org = gpw.관성 + gpw.인성;
    var modeLine;
    if (own > org) modeLine = '지장간까지 넣은 십성 세력을 보면 조직에 묶이기보다 자기 이름으로 움직일 때 힘이 난다. 식상 ' + gpw.식상 + '%, 재성 ' + gpw.재성 + '%, 비겁 ' + gpw.비겁 + '%가 함께해 일을 벌이고 굴리는 데 강하다. 다만 혼자 다 짊어지려 하면 빨리 지치니, 돈과 일정은 종이에 남기는 습관이 필요하다.';
    else modeLine = '지장간까지 넣은 십성 세력을 보면 역할과 규칙이 분명한 곳에서 실력이 난다. 관성 ' + gpw.관성 + '%, 인성 ' + gpw.인성 + '%가 함께해 조직 안에서 신뢰를 쌓고 맡은 범위를 넓혀 가는 방식이 잘 맞는다. 다만 윗사람 눈치를 보다 내 의견을 삼키지 마라.';
    paras.push(modeLine);
    if (a.second) paras.push(CAREER_SECOND[a.second]);
    paras.push('강약은 ' + st.label + '이고 용신은 ' + elemTag(ys.yong) + ', 기신은 ' + elemTag(ys.gi) + '이다. ' +
      (st.label === '신강' ? '추진하는 힘이 세니 ' + eTagEuro(ys.yong) + ' 밖으로 내놓고 평가받는 일에서 실력이 크게 드러난다.' :
        (st.label === '신약' ? '혼자 밀어붙이기보다 ' + eTagWa(ys.yong) + ' 손을 맞춰 주는 동료, 윗사람을 곁에 두면 오래 간다.' :
          '치우침이 적어 ' + eTagEul(ys.yong) + ' 일의 기준으로 삼으면 어느 곳에서도 제 몫을 한다.')));
    paras.push('돈 버는 방식: ' + CAREER_MONEY[a.domGroup]);
    var yp = yearPillarOf(2027);
    var f27 = flowScore(res, a, yp.stem, yp.branch);
    var y27tg = tenGod(a.dayStem, yp.stem), y27grp = TG_GROUP[y27tg];
    var f27rel = f27.rels.filter(function (r) { return Math.abs(r.delta) >= 0.9; }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); })[0];
    paras.push(YEAR_WORK[y27grp] + ' 2027 정미년은 천간 정(丁)이 ' + y27tg + '으로 이 사주 ' + f27.stemRole + '이고 지지 미(未)는 ' + f27.branchRole + '이다.' +
      (f27rel ? ' ' + fillTplSimple(TODAY_REL2[f27rel.type], relMap(f27rel.pos, f27.natalBranches[f27rel.pos])) : '') +
      (f27.gongmang ? ' 지지가 공망(' + a.gongmang.label + ')에 들어 실속이 옅다.' : ''));
    return {
      kicker: '타고난 직장 · 사업운', title: CAREER_TITLE[a.domGroup], score: null,
      paras: paras, meta: '가장 센 십성 ' + a.domGroup + ' ' + gpw[a.domGroup] + '%' + (a.second ? ' · 그다음 ' + a.second + ' ' + gpw[a.second] + '%' : ''),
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
    termJD: termJD, term24JD: term24JD, termByDeg: termByDeg, jdToKSTString: jdToKSTString, TERM24_NAME: TERM24_NAME, TERM24_DEG: TERM24_DEG, solarMonth: solarMonth, jdOfUTC: jdOfUTC,
    HIDDEN: HIDDEN, computeStrength: computeStrength, deriveYongsin: deriveYongsin, computeRelations: computeRelations, branchRelFull: branchRelFull, gongmangOf: gongmangOf, flowScore: flowScore, deltaTSeconds: deltaTSeconds,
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
