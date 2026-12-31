// Nook v5 — 土 · 황금 사암 유적
// 직선 길 없음. 끝없이 굽이치는 황금 사구 능선 위 정상에 우뚝 선 거대한 원형 콜로네이드
// (반경 15m · 열주 20개 · 높이 18m + 부러진 오벨리스크) · 지평선에 걸린 거대한 낮은 태양 ·
// 황금 먼지 빛기둥 · 잔잔한 얕은 오아시스 웅덩이
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, smoothstep, fbm } from './util.js';

const WATER_Y = 1.12;
const MAP_R = 36;
const START = { x: 0, z: 24.5 };
const CAMP = { x: 5.2, z: 18.2 };
const COL = { x: 0, z: -10, top: 4.2, R: 15.0 };
const OASIS = { x: -13.5, z: 8.5, r: 4.15 };

function dune(x, z) {
  return 2.4 + 1.9 * Math.sin(x * 0.07 + z * 0.05 + 0.6) + 1.4 * Math.sin(x * 0.045 - z * 0.09 + 2.1)
    + 0.85 * Math.sin(x * 0.14 + z * 0.11) + 0.45 * (fbm(x * 0.18 + 2, z * 0.18 + 5) - 0.5);
}
function terrainBase(x, z) {
  let h = dune(x, z);
  const r = Math.hypot(x, z);
  // 먼 능선으로 갈수록 사구가 크게 물결침
  h += smoothstep(25, 58, r) * (3.4 + 2.6 * Math.sin(x * 0.05 + z * 0.065 + 1.3) + 1.6 * (fbm(x * 0.04, z * 0.04 + 7) - 0.5));
  // 콜로네이드 대지 (원형 사암 단상, 완만한 흙 경사로)
  const d = Math.hypot(x - COL.x, z - COL.z);
  if (d < 19.5) h = lerp(h, COL.top, smoothstep(19.5, 13.8, d) * 0.96);
  // 오아시스 분지
  const od = Math.hypot(x - OASIS.x, z - OASIS.z);
  if (od < 10.8) {
    h = lerp(h, 1.48, smoothstep(10.8, 6.0, od) * 0.92);
    h = lerp(h, 0.45, smoothstep(4.7, 3.2, od) * 0.96);
  }
  // 시작 능선 평탄지
  const sd = Math.hypot(x - START.x, z - START.z);
  h = lerp(h, dune(START.x, START.z), smoothstep(5.5, 2.6, sd) * 0.86);
  return h;
}
function isWaterAt(x, z) { return Math.hypot(x - OASIS.x, z - OASIS.z) < OASIS.r - 0.05; }
function depthOK(x, z) { return Math.hypot(x - OASIS.x, z - OASIS.z) < OASIS.r - 0.7; }
function surface(x, z) {
  const d = Math.hypot(x - COL.x, z - COL.z);
  return d < 17.6 ? 'stone' : 'snow';
}
function terrainColor(x, z, h, out, P, H) {
  const { fbm } = H;
  if (h < WATER_Y - 0.02) {
    const dd = clamp((WATER_Y - h) / 0.7, 0, 1);
    out.setRGB(lerp(P.bedShallow[0], P.bedDeep[0], dd), lerp(P.bedShallow[1], P.bedDeep[1], dd), lerp(P.bedShallow[2], P.bedDeep[2], dd), THREE.SRGBColorSpace);
    return;
  }
  const e = 0.55;
  const gx = (terrainBase(x + e, z) - terrainBase(x - e, z)) / (2 * e);
  const gz = (terrainBase(x, z + e) - terrainBase(x, z - e)) / (2 * e);
  const slope = Math.hypot(gx, gz);
  const patch = fbm(x * 0.15 + 11.3, z * 0.15 + 4.7);
  const fine = fbm(x * 0.55 + 3.3, z * 0.55 + 8.1);
  const c1 = new THREE.Color().setRGB(P.base[0], P.base[1], P.base[2], THREE.SRGBColorSpace);
  const c2 = new THREE.Color().setRGB(P.shade[0], P.shade[1], P.shade[2], THREE.SRGBColorSpace);
  out.copy(c1).lerp(c2, clamp((0.5 - patch) * 0.9 + (0.5 - fine) * 0.3, 0, 0.6));
  // 사구 등성이 밝게 빛나는 황금 빛 (능선 = 태양 쪽을 향한 면)
  const crest = clamp(smoothstep(0.04, 0.30, gx * -0.6 + gz * -0.8) * 0.8 + smoothstep(3.0, 5.6, h) * 0.35, 0, 1);
  if (crest > 0) { c2.setRGB(P.crest[0], P.crest[1], P.crest[2], THREE.SRGBColorSpace); out.lerp(c2, crest * 0.42); }
  // 콜로네이드 사암 단상
  const d = Math.hypot(x - COL.x, z - COL.z);
  const plat = smoothstep(18.4, 15.6, d);
  if (plat > 0) { c2.setRGB(P.trail[0], P.trail[1], P.trail[2], THREE.SRGBColorSpace); out.lerp(c2, plat * 0.55); }
  // 오아시스 젖은 흙
  const od = Math.hypot(x - OASIS.x, z - OASIS.z);
  const wet = smoothstep(5.4, 4.0, od);
  if (wet > 0) { c2.setRGB(P.wet[0], P.wet[1], P.wet[2], THREE.SRGBColorSpace); out.lerp(c2, wet * 0.7); }
  const rock = smoothstep(0.7, 1.2, slope);
  if (rock > 0) { c2.setRGB(P.rock[0], P.rock[1], P.rock[2], THREE.SRGBColorSpace); out.lerp(c2, rock * 0.7); }
  const rim = smoothstep(34.0, 50.0, Math.hypot(x, z));
  if (rim > 0) { c2.setRGB(P.rim[0], P.rim[1], P.rim[2], THREE.SRGBColorSpace); out.lerp(c2, rim * 0.4); }
}

export const map = {
  el: 'earth', waterY: WATER_Y, mapR: MAP_R, maxSlope: 1.15,
  start: START, facing: Math.PI, camp: CAMP,
  cam: { yaw: 0.0, pitch: 0.02, dist: 9.4, lift: 4.0, height: 2.0, fov: 62 },
  terrainBase, groundExtra: null, walkExtra: null, isWaterAt, depthOK, surface, terrainColor,
  sdGLSL: `float sdFn(vec2 p) { return length(p - vec2(-13.5, 8.5)) - 4.15; }`,
  waterPlane: { w: 11, h: 11, x: -13.5, z: 8.5 },
  mistSpots: [[-12, 7, 20, 4], [8, -4, 22, 4.2], [0, 10, 20, 3.8]],
  flowers: null,
};

export function build(ctx) {
  const { kit: K, blockers, rnd, helpers: H } = ctx;
  const { clamp, lerp } = H;
  const STONE = 0xc99a52, STONE_D = 0x8a6330, STONE_L = 0xf2d28a;

  /* ---------- 원형 사암 단상 + 계단 ---------- */
  K.cyl(17.6, 18.4, 1.4, 48, STONE, { x: COL.x, y: COL.top - 0.7, z: COL.z, c0: STONE_D, c1: STONE_L });
  K.cyl(19.8, 20.6, 1.0, 48, 0xb98a48, { x: COL.x, y: COL.top - 1.35, z: COL.z, c0: 0x7a5628, c1: 0xdcb26a });
  K.torus(17.5, 0.28, 0xe4bc70, { x: COL.x, y: COL.top + 0.02, z: COL.z, rx: Math.PI / 2 });

  /* ---------- 거대한 원형 콜로네이드 (열주 20 · 높이 18m, 반경 15m) ---------- */
  const N = 20, R = COL.R;
  const missing = new Set([5, 12, 13, 18]);          // 남쪽 입구(5) + 무너진 기둥들
  const brokenTop = new Set([4, 6, 11, 14, 19]);
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2 + Math.PI / 2;   // k=0 이 남쪽(+z) 입구 쪽
    // k=0 은 입구로 남기고 기둥은 k=1..N-1
    if (k === 0) continue;
    const px = COL.x + Math.cos(a) * R, pz = COL.z + Math.sin(a) * R;
    const by = COL.top;
    if (missing.has(k)) {
      K.box(3.0, 0.9, 3.0, STONE, { x: px, y: by + 0.45, z: pz, ry: a, c0: STONE_D, c1: STONE_L });
      K.cyl(1.05, 1.2, 2.4, 10, 0xb98a48, { x: px, y: by + 2.1, z: pz, ry: rnd() * 3, rz: 0.12, c0: STONE_D, c1: STONE_L });
      blockers.push({ x: px, z: pz, r: 1.5 });
      continue;
    }
    const hTop = brokenTop.has(k) ? 11.5 : 16.6;
    K.box(3.1, 0.95, 3.1, STONE, { x: px, y: by + 0.48, z: pz, ry: a, c0: STONE_D, c1: STONE_L });
    K.cyl(0.96, 1.18, hTop, 10, STONE, { x: px, y: by + 0.95 + hTop / 2, z: pz, c0: STONE_D, c1: STONE_L });
    if (!brokenTop.has(k)) K.box(2.6, 0.72, 2.6, 0xd8b06a, { x: px, y: by + 0.95 + hTop + 0.36, z: pz, ry: a, c0: STONE_D, c1: STONE_L });
    else K.cyl(0.9, 0.98, 0.5, 10, 0xd8b06a, { x: px, y: by + 0.95 + hTop + 0.2, z: pz, ry: 0.3, rz: 0.2, c0: STONE_D, c1: STONE_L });
    blockers.push({ x: px, z: pz, r: 1.45 });
  }
  // 머리보(엔타블러처) 링 — 일부만 남아 있고 5곳은 부서짐
  const openSpans = new Set([0, 4, 5, 6, 11, 12, 13, 18, 19]);
  for (let k = 0; k < N; k++) {
    if (openSpans.has(k) || openSpans.has((k + 1) % N)) continue;
    const am = ((k + 0.5) / N) * Math.PI * 2 + Math.PI / 2;
    const mx = COL.x + Math.cos(am) * R, mz = COL.z + Math.sin(am) * R;
    const chord = 2 * R * Math.sin(Math.PI / N) + 0.5;
    const ry = Math.atan2(-Math.sin(am), Math.cos(am));
    K.box(1.5, 1.35, chord, 0xd0a65c, { x: mx, y: COL.top + 0.95 + 16.6 + 0.72 + 0.7, z: mz, ry, c0: STONE_D, c1: STONE_L });
  }
  // 콜로네이드 안쪽 부러진 오벨리스크 (중심)
  K.prism(3.0, 2.0, 11.0, 0xd4a95e, { x: COL.x, y: COL.top + 5.5, z: COL.z, ry: 0.3, c0: STONE_D, c1: STONE_L });
  K.prism(2.0, 1.25, 3.6, 0xe4bc70, { x: COL.x + 1.0, y: COL.top + 12.2, z: COL.z - 0.4, ry: 0.5, rz: 0.42, c0: 0xc8964a, c1: 0xffe4a4 });
  // 쓰러진 오벨리스크 윗동
  K.prism(1.9, 1.2, 3.2, 0xd8b066, { x: COL.x + 4.2, y: COL.top + 0.75, z: COL.z + 2.6, ry: 0.8, rz: Math.PI / 2 - 0.15, c0: STONE_D, c1: STONE_L });
  blockers.push({ x: COL.x, z: COL.z, r: 2.2 });
  blockers.push({ x: COL.x + 4.2, z: COL.z + 2.6, r: 1.9 });
  // 오벨리스크 봉인 빛줄기 (황금)
  ctx.glowSprite(COL.x, COL.top + 8, COL.z, 7, 12, 0xffd884, 0.22);

  /* ---------- 돌탑(케언) 3기 + 부서진 벽 블록 ---------- */
  [[-8.6, 2.4], [9.2, 3.2], [-2.2, -2.4]].forEach(([cx, cz], ci) => {
    const by = ctx.groundH(cx, cz);
    let y = by;
    for (let k = 0; k < 4; k++) {
      const w = 1.5 - k * 0.28;
      K.box(w * 1.7, 0.42, w * 1.3, 0xcfa256, { x: cx + (rnd() - 0.5) * 0.2, y: y + 0.21, z: cz + (rnd() - 0.5) * 0.2, ry: rnd() * 1.2, c0: STONE_D, c1: STONE_L });
      y += 0.4;
    }
    blockers.push({ x: cx, z: cz, r: 1.1 });
  });
  // 부러진 사암 블록 · 벽 조각들
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, rr = 17.5 + rnd() * 15;
    const x = Math.cos(a) * rr, z = -6 + Math.sin(a) * rr;
    if (Math.hypot(x - START.x, z - START.z) < 4) continue;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 3.2) continue;
    if (Math.hypot(x - OASIS.x, z - OASIS.z) < 6) continue;
    if (Math.hypot(x - COL.x, z - COL.z) < 18.2) continue;
    const w = 0.7 + rnd() * 1.3;
    const by = ctx.groundH(x, z) - 0.1;
    K.box(w * 1.6, w * 0.7, w, 0xd0a65c, { x, y: by + w * 0.3, z, ry: rnd() * 3, rz: (rnd() - 0.5) * 0.3, c0: STONE_D, c1: STONE_L });
    if (w > 1.2) blockers.push({ x, z, r: w * 0.8 });
  }
  // 단상 가장자리 바위들
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = 18 + rnd() * 16;
    const x = Math.cos(a) * rr, z = -4 + Math.sin(a) * rr;
    if (Math.hypot(x - START.x, z - START.z) < 4.5) continue;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 3.4) continue;
    if (Math.hypot(x - OASIS.x, z - OASIS.z) < 6) continue;
    if (Math.hypot(x - COL.x, z - COL.z) < 18.6) continue;
    const sc = 0.5 + rnd() * 1.1;
    ctx.rock(x, z, sc, { block: sc > 0.95 });
  }

  /* ---------- 오아시스 테두리 바위 · 사암 수반 ---------- */
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.15;
    const rx = OASIS.x + Math.cos(a) * (4.5 + (i % 3) * 0.22), rz = OASIS.z + Math.sin(a) * (4.5 + (i % 3) * 0.22);
    const sc = 0.24 + (i % 4) * 0.1;
    ctx.rock(rx, rz, sc, { lift: 0.2 });
  }
  // 오아시스 옆 부러진 사암 기둥 2개
  [[-9.2, 4.6, 0.15], [-17.4, 12.2, 0.4]].forEach(([px, pz, tilt]) => {
    const by = ctx.groundH(px, pz);
    K.cyl(0.85, 1.05, 5.5, 10, STONE, { x: px, y: by + 2.6, z: pz, rz: tilt, c0: STONE_D, c1: STONE_L });
    K.box(2.6, 0.6, 2.6, STONE, { x: px, y: by + 0.3, z: pz, c0: STONE_D, c1: STONE_L });
    blockers.push({ x: px, z: pz, r: 1.2 });
  });

  /* ---------- 지평선 너머 거대한 사암 산맥 실루엣 ---------- */
  [[-52, -120, 60, 24, 0.2], [26, -140, 78, 32, 1.1], [-14, -108, 44, 18, 0.6], [84, -124, 52, 22, 0.0], [-96, -118, 50, 20, 0.9]].forEach(([fx, fz, fw, fh, ry]) => {
    K.prism(fw, fw * 0.34, fh, 0x8f5c2a, { x: fx, y: 4 + fh / 2, z: fz, ry, c0: 0x6a3f1e, c1: 0xd79a52 });
  });
  return null;
}
