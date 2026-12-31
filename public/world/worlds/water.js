// Nook v5 — 水 · 겨울 밤 바다
// 끝없이 트인 거울 같은 밤바다 · 하늘을 가르는 거대한 쌍둥이 빙하 수문(높이 33m) ·
// 완만한 눈 해안 단구 · 곡선 얼음다리 · 초승달·오로라·거대 림라이트 구름 · 연꽃 등불
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, smoothstep, fbm, polylineInfo, makeQuadPath } from './util.js';

const WATER_Y = 0.0;
const MAP_R = 36;
const START = { x: 0, z: 16.2 };
const PLAT = { x: -2.2, z: -16.0, r: 4.3, y: 0.82 };
const BR_HALF = 1.55;

function shoreZ(x) {
  return 11.2 + 2.4 * Math.sin(x * 0.13 + 0.4) + 1.2 * Math.sin(x * 0.31 - 1.0);
}
const BRIDGE = makeQuadPath({ x: 0.9, z: 11.6 }, { x: 6.4, z: -1.5 }, { x: PLAT.x, z: PLAT.z + 0.6 }, 48);
const BR_LEN = BRIDGE[BRIDGE.length - 1].s;

function bridgeY(t) { return 0.74 + 0.58 * Math.sin(Math.PI * clamp(t, 0, 1)); }

function terrainBase(x, z) {
  const sz = shoreZ(x);
  const d = z - sz;                       // + land (south side), − open sea
  const r = Math.hypot(x, z);
  if (d < 0) {
    const depth = smoothstep(0, 8, -d);
    return -0.30 - 3.4 * depth * (0.7 + 0.5 * fbm(x * 0.09 + 1, z * 0.09 + 2));
  }
  let h = 0.22 + 0.42 * smoothstep(0, 3.2, d) + 0.05 * smoothstep(5, 18, d) * d * 0.3;
  h += 0.20 * (fbm(x * 0.17 + 3.1, z * 0.17 + 7.7) - 0.5) * smoothstep(0.4, 3, d);
  // 서·동 눈 절벽 곶 (바다에 우뚝 선 설벽)
  const hl = Math.exp(-(((x + 28) ** 2) / 95 + ((z - 14) ** 2) / 48));
  const hr = Math.exp(-(((x - 28) ** 2) / 95 + ((z - 12) ** 2) / 42));
  h += hl * hl * 9.5 + hr * hr * 7.4;
  // 남쪽 설원 능선
  h += smoothstep(22, 36, z) * (1.7 + 1.3 * fbm(x * 0.06 + 5, z * 0.06 + 2)) * smoothstep(2, 10, d);
  h += smoothstep(33, 37, r) * 1.7;
  // 시작 눈 단구 평탄화
  const sp = Math.exp(-(((x - 0) ** 2) + ((z - 17.2) ** 2)) / 100);
  h = lerp(h, 0.60, sp * 0.88);
  return h;
}

function groundExtra(x, z, h) {
  const bi = polylineInfo(BRIDGE, x, z);
  if (bi.d < BR_HALF + 0.3) {
    const by = bridgeY(bi.s / BR_LEN);
    if (h < by) return by;
  }
  if (Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r) return Math.max(h, PLAT.y);
  return null;
}
function walkExtra(x, z) {
  if (polylineInfo(BRIDGE, x, z).d < BR_HALF) return true;
  if (Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r - 0.4) return true;
  return undefined;
}
function isWaterAt(x, z) {
  if (polylineInfo(BRIDGE, x, z).d < BR_HALF + 0.15) return false;
  if (Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r) return false;
  return terrainBase(x, z) < WATER_Y - 0.06;
}
function depthOK(x, z) { return terrainBase(x, z) < WATER_Y - 0.8; }
function surface(x, z) {
  if (polylineInfo(BRIDGE, x, z).d < BR_HALF || Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r) return 'stone';
  return 'snow';
}

function terrainColor(x, z, h, out, P, H) {
  const { fbm } = H;
  const d = z - shoreZ(x);
  if (h < WATER_Y - 0.02) {
    const dd = clamp((WATER_Y - h) / 3.0, 0, 1);
    out.setRGB(lerp(P.bedShallow[0], P.bedDeep[0], dd), lerp(P.bedShallow[1], P.bedDeep[1], dd), lerp(P.bedShallow[2], P.bedDeep[2], dd), THREE.SRGBColorSpace);
    return;
  }
  const patch = fbm(x * 0.15 + 11.3, z * 0.15 + 4.7);
  const fine = fbm(x * 0.55 + 3.3, z * 0.55 + 8.1);
  const e = 0.55;
  const gx = (terrainBase(x + e, z) - terrainBase(x - e, z)) / (2 * e);
  const gz = (terrainBase(x, z + e) - terrainBase(x, z - e)) / (2 * e);
  const slope = Math.hypot(gx, gz);
  const c1 = new THREE.Color().setRGB(P.base[0], P.base[1], P.base[2], THREE.SRGBColorSpace);
  const c2 = new THREE.Color().setRGB(P.shade[0], P.shade[1], P.shade[2], THREE.SRGBColorSpace);
  out.copy(c1).lerp(c2, clamp((0.5 - patch) * 0.95 + (0.5 - fine) * 0.30, 0, 0.66));
  const hl = Math.exp(-(((x + 28) ** 2) / 95 + ((z - 14) ** 2) / 48)) + Math.exp(-(((x - 28) ** 2) / 95 + ((z - 12) ** 2) / 42));
  const crest = clamp(hl * 1.25 + smoothstep(4.0, 1.6, Math.abs(d - 0.8)) * 0.3, 0, 1);
  if (crest > 0) { c2.setRGB(P.crest[0], P.crest[1], P.crest[2], THREE.SRGBColorSpace); out.lerp(c2, crest * 0.42); }
  const wet = smoothstep(0.9, 0.0, d) * smoothstep(-0.12, 0.16, d);
  if (wet > 0) { c2.setRGB(P.wet[0], P.wet[1], P.wet[2], THREE.SRGBColorSpace); out.lerp(c2, wet * 0.66); }
  const rock = smoothstep(0.58, 1.15, slope);
  if (rock > 0) { c2.setRGB(P.rock[0], P.rock[1], P.rock[2], THREE.SRGBColorSpace); out.lerp(c2, rock * 0.88); }
  const rim = smoothstep(33.0, 37.0, Math.hypot(x, z));
  if (rim > 0) { c2.setRGB(P.rim[0], P.rim[1], P.rim[2], THREE.SRGBColorSpace); out.lerp(c2, rim * 0.5); }
}

export const map = {
  el: 'water', waterY: WATER_Y, mapR: MAP_R, maxSlope: 1.15,
  start: START, facing: Math.PI, camp: { x: 4.6, z: 18.8 },
  cam: { yaw: 0.0, pitch: 0.02, dist: 8.8, lift: 3.6, height: 1.85, fov: 60 },
  terrainBase, groundExtra, walkExtra, isWaterAt, depthOK, surface, terrainColor,
  sdGLSL: `float sdFn(vec2 p) { return p.y - (11.2 + 2.4 * sin(p.x * 0.13 + 0.4) + 1.2 * sin(p.x * 0.31 - 1.0)); }`,
  waterPlane: { w: 520, h: 520, x: 0, z: -90 },
  mistSpots: [[-13, 3, 30, 5.5], [11, 1, 27, 5], [0, -7, 32, 5], [21, -16, 26, 5.4], [-23, -11, 24, 5]],
  flowers: null,
};

export function build(ctx) {
  const { kit: K, blockers, rnd, helpers: H, TH } = ctx;
  const { clamp, lerp, smoothstep, fbm } = H;

  /* ---------- 곡선 얼음다리 ---------- */
  for (let i = 0; i < BRIDGE.length - 1; i++) {
    const a = BRIDGE[i], b = BRIDGE[i + 1];
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const len = Math.hypot(b.x - a.x, b.z - a.z) + 0.22;
    const ang = Math.atan2(b.x - a.x, b.z - a.z);
    const t = (a.s + b.s) / 2 / BR_LEN;
    const y = bridgeY(t);
    K.box(2.95, 0.44, len, 0xbcd4ef, { x: mx, y: y - 0.22, z: mz, ry: ang, c0: 0x8fb0da, c1: 0xeaf4ff });
    // 낮은 얼음 난간 블록
    if (i % 4 === 0) {
      const lx = Math.cos(ang), lz = -Math.sin(ang);
      for (const sd of [-1, 1]) K.box(0.36, 0.5, 1.0, 0xd9e8fb, { x: mx + lx * 1.33 * sd, y: y + 0.27, z: mz + lz * 1.33 * sd, ry: ang, c0: 0xa9c4e4, c1: 0xf4faff });
    }
    // 물속 얼음 기둥 (아치형 지지대)
    if (i % 7 === 3 && t > 0.08 && t < 0.92) {
      const hgt = y + 2.6;
      K.cyl(0.42, 0.78, hgt, 7, 0x8eaed4, { x: mx, y: y - 0.44 - hgt / 2, z: mz, ry: ang, c0: 0x4f6f9e, c1: 0xb7d2ef });
    }
  }
  // 다리 아래 은은한 한기 빛
  for (let i = 10; i < 40; i += 9) {
    const p = BRIDGE[i];
    ctx.glowSprite(p.x, bridgeY(p.s / BR_LEN) - 0.5, p.z, 2.2, 1.1, 0x9fc6ff, 0.28);
  }

  /* ---------- 끝단 원형 얼음 단상 ---------- */
  K.cyl(PLAT.r, PLAT.r + 0.4, 0.62, 36, 0xc4d9f2, { x: PLAT.x, y: PLAT.y - 0.31, z: PLAT.z, c0: 0x7295c4, c1: 0xeef6ff });
  K.cyl(PLAT.r - 0.9, PLAT.r - 0.9, 0.05, 32, 0xdbe9fb, { x: PLAT.x, y: PLAT.y + 0.03, z: PLAT.z, c0: 0xb9d1ee, c1: 0xf6fbff });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.15;
    if (Math.abs(shortest(a - Math.PI / 2)) < 0.42) continue;   // 다리 진입구
    const px = PLAT.x + Math.cos(a) * (PLAT.r - 0.45), pz = PLAT.z + Math.sin(a) * (PLAT.r - 0.45);
    K.prism(0.62, 0.44, 0.95 + (i % 3) * 0.22, 0xd3e4f8, { x: px, y: PLAT.y + 0.5, z: pz, ry: a, c0: 0x9cbbe0, c1: 0xf8fcff });
  }
  // 단상 끝 빙등 기둥 (따뜻한 등불)
  K.prism(1.05, 0.42, 3.0, 0xcfe0f5, { x: PLAT.x - 0.1, y: PLAT.y + 1.5, z: PLAT.z - 3.2, c0: 0x8aa9d2, c1: 0xf2f9ff });
  ctx.glowSprite(PLAT.x - 0.1, PLAT.y + 3.35, PLAT.z - 3.2, 2.6, 2.6, 0xffc47a, 0.75);
  ctx.light(PLAT.x - 0.1, PLAT.y + 3.3, PLAT.z - 3.2, 0xffb866, 6.5, 14);
  blockers.push({ x: PLAT.x - 0.1, z: PLAT.z - 3.2, r: 0.7 });

  /* ---------- 거대한 쌍둥이 빙하 수문 (높이 33m, z=-36) ---------- */
  const GZ = -36;
  const slabs = [
    { x: -8.9, m: -1 }, { x: 8.9, m: 1 },
  ];
  for (const s of slabs) {
    const m = s.m;
    K.prism(10.4, 8.6, 12.5, 0x9ab9e2, { x: s.x, y: 5.6, z: GZ, ry: 0.06 * m, c0: 0x3e5c92, c1: 0xa9c7ee });
    K.prism(8.8, 6.6, 11.5, 0xa9c6ea, { x: s.x - 0.7 * m, y: 17.4, z: GZ, ry: -0.04 * m, c0: 0x6a8fc4, c1: 0xd6e8fc });
    K.prism(6.8, 3.4, 10.5, 0xc2d9f4, { x: s.x + 0.5 * m, y: 28.2, z: GZ, ry: 0.10 * m, c0: 0x93b5e0, c1: 0xf4faff });
    // 능선 결정 파편
    K.prism(3.2, 0.5, 5.2, 0xdcebfb, { x: s.x - 2.4 * m, y: 9.5, z: GZ + 1.4, ry: 0.3 * m, rz: 0.10 * m, c0: 0x7a9ccb, c1: 0xffffff });
    K.prism(2.6, 0.4, 4.6, 0xd4e6f8, { x: s.x + 2.8 * m, y: 34.4, z: GZ, ry: 0.2 * m, rz: -0.12 * m, c0: 0x93b5e0, c1: 0xffffff });
    // 안쪽 면의 가느다란 세로 빛줄기 슬릿
    const inner = s.x - m * 3.6;
    for (let k = 0; k < 3; k++) {
      const hgt = [25, 19, 13][k], yy = [15.5, 17.5, 11.5][k];
      K.slit(0.34 - k * 0.05, hgt, k === 0 ? 0x6f9ad8 : 0x43689f, { x: inner + m * k * 0.55, y: yy, z: GZ + 4.4 });
    }
  }
  // 수문 사이 빛기둥 (하늘로 치솟는 좁은 빛)
  K.slit(5.4, 40, 0x1c3358, { x: 0, y: 20, z: GZ - 1.2 });
  K.slit(0.9, 36, 0x4f7cba, { x: 0, y: 19, z: GZ - 1.0 });
  ctx.glowSprite(0, 15, GZ + 0.5, 14, 32, 0x7fb0f0, 0.22);
  ctx.glowSprite(0, 4.5, GZ + 3.0, 20, 8, 0x9cc4f8, 0.20);

  /* ---------- 바다 위 바위섬(해식 기둥) ---------- */
  const stacks = [[-19, -23, 6.2, 9.5], [20, -27, 5.4, 8.0], [-14.5, -44, 7.5, 13], [17.5, -49, 7, 11], [-28, -13, 4.6, 6.5], [27, -9, 4.2, 5.5], [30, -34, 6.4, 9.5], [-33, -30, 5.4, 8.0]];
  for (const [sx, sz, w, hgt] of stacks) {
    K.prism(w, w * 0.42, hgt, 0x3a4f79, { x: sx, y: 0.2 + hgt / 2, z: sz, ry: rnd() * 1.5, c0: 0x18243f, c1: 0x6f87b2 });
    K.prism(w * 0.52, w * 0.12, 2.0, 0xdce9fa, { x: sx + (rnd() - 0.5) * 0.8, y: hgt + 0.85, z: sz, ry: rnd() * 1.5, c0: 0x7f9dc8, c1: 0xffffff });
  }

  /* ---------- 해안 눈바위 · 단구 바위 ---------- */
  for (let x = -34; x <= 34; x += 2.1) {
    const z = shoreZ(x) + 0.5 + rnd() * 1.7;
    if (Math.abs(x) < 3.4) continue;                 // 다리 입구
    if (Math.hypot(x - 4.6, z - 18.8) < 3.5) continue; // 모닥불 자리
    const sc = 0.5 + rnd() * 0.75;
    ctx.rock(x, z, sc, { block: sc > 0.9, lift: 0.12 });
  }
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = 8 + rnd() * 23;
    const x = Math.sin(a) * r, z = 15 + Math.cos(a) * r * 0.62;
    if (z < shoreZ(x) + 1.4) continue;
    if (Math.hypot(x - 0.0, z - 16.2) < 4.2) continue;
    if (Math.hypot(x - 4.6, z - 18.8) < 3.6) continue;
    const sc = 0.45 + rnd() * 0.95;
    ctx.rock(x, z, sc, { block: sc > 0.95 });
  }
  // 설벽 곶 능선 위 눈바위
  [[-24, 11, 1.0], [-30, 17, 1.25], [-22, 18, 0.8], [24, 9, 1.0], [29, 15, 1.15], [22, 16, 0.8]].forEach(([x, z, s]) => ctx.rock(x, z, s, { block: s > 1.0 }));

  /* ---------- 눈 소나무 군락 (서·동 해안) ---------- */
  [[-19, 20, 1.0], [-24.5, 23, 1.18], [-15.5, 23.5, 0.9], [20, 22, 1.05], [25.5, 19, 1.2], [17, 26, 0.92], [28.5, 25, 1.05], [-30, 27, 1.1], [-10.5, 27, 0.85], [11, 28.5, 0.95]]
    .forEach(([x, z, s]) => ctx.pine(x, z, s));

  /* ---------- 물 위 연꽃 등불 ---------- */
  const lanternSpots = [[-6.5, 5.5], [5.5, 6.5], [-10.5, 0.5], [12.5, 2.0], [-1.5, -3.5], [7.5, -8.5], [-8.5, -12.5], [3.0, -22.5], [-11.5, -22.0], [11.0, -16.0], [-3.5, -29.0], [8.0, -31.0], [-16.5, -8.0], [16.0, -6.0]];
  for (const [lx, lz] of lanternSpots) {
    if (!isWaterAt(lx, lz)) continue;
    ctx.addWaterLantern(lx + (rnd() - 0.5) * 1.4, lz + (rnd() - 0.5) * 1.4, { color: 0xffc2d6, glow: 0xffb0c8, warm: false });
  }

  /* ---------- 멀리 빙벽(미스트폴) ---------- */
  const far = [[-70, -150, 60, 26], [30, -170, 84, 34], [-20, -140, 46, 20], [100, -160, 60, 24], [-120, -150, 56, 22]];
  for (const [fx, fz, fw, fh] of far) {
    K.prism(fw, fw * 0.3, fh, 0x27437c, { x: fx, y: 3 + fh / 2, z: fz, ry: rnd() * 0.6, c0: 0x1c3164, c1: 0x6e9ae0 });
  }
  return null;
}
function shortest(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
