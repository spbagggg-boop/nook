// Nook v5 — 木 · 봄 거목의 계곡
// 징검다리·돌아치 없음. 깊은 청록 안개 계곡 양옆 거대한 고목 줄기(높이 33~38m) ·
// 이끼 낀 거대 곡선 석교(아치교) · 하늘을 덮는 수관과 비스듬한 빛기둥 · 에메랄드 시내 · 꽃잎
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, smoothstep, fbm, polylineInfo, makeQuadPath } from './util.js';

const WATER_Y = 0.55;
const MAP_R = 36;
const START = { x: 6.2, z: 15.2 };
const CAMP = { x: 8.8, z: 10.8 };
const BR_HALF = 1.7;

function streamX(z) {
  return 1.8 * Math.sin(z * 0.11 + 0.3) + 0.9 * Math.sin(z * 0.27 - 0.8);
}
function streamW(x, z) { return Math.abs(x - streamX(z)); }

const BR_A = { x: -9.8, z: -5.3 }, BR_B = { x: 6.8, z: -7.7 };
const BRIDGE = makeQuadPath(BR_A, { x: -1.4, z: -7.4 }, BR_B, 44);
const BR_LEN = BRIDGE[BRIDGE.length - 1].s;
{
  const yL = terrainBase(BR_A.x, BR_A.z) + 0.15, yR = terrainBase(BR_B.x, BR_B.z) + 0.15;
  BRIDGE.forEach((p, i) => {
    const t = i / (BRIDGE.length - 1);
    p.y = lerp(yL, yR, t) + 4.25 * Math.pow(Math.sin(Math.PI * t), 1.08);
  });
}
function archY(t) {
  const n = BRIDGE.length - 1;
  const f = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
  return lerp(BRIDGE[i].y, BRIDGE[i + 1].y, k);
}

function terrainBase(x, z) {
  const w = streamW(x, z);
  let h = 1.05 + 0.24 * (fbm(x * 0.2 + 1.3, z * 0.2 + 4.1) - 0.5);
  // 계곡 양옆 급경사 벽
  const wall = smoothstep(6.5, 24, w);
  h += Math.pow(wall, 1.35) * 21 * (0.78 + 0.34 * fbm(x * 0.07 + 3.0, z * 0.07 + 1.0));
  // 계곡 북·남 끝 벽
  h += smoothstep(-26, -42, z) * 15 * (0.8 + 0.3 * fbm(x * 0.08 + 8, z * 0.08 + 9));
  h += smoothstep(24, 40, z) * 11 * (0.8 + 0.3 * fbm(x * 0.08 + 2, z * 0.08 + 3));
  // 시내 골짜기
  const carve = smoothstep(3.3, 1.7, w);
  h = lerp(h, -0.35, carve * 0.95);
  // 시작 · 모닥불 평탄지
  const sp = Math.exp(-(((x - START.x) ** 2) + ((z - 15.4) ** 2)) / 58); h = lerp(h, 1.18, sp * 0.9);
  const cp = Math.exp(-(((x - CAMP.x) ** 2) + ((z - CAMP.z) ** 2)) / 22); h = lerp(h, 1.10, cp * 0.85);
  return h;
}

function groundExtra(x, z, h) {
  const bi = polylineInfo(BRIDGE, x, z);
  if (bi.d < BR_HALF + 0.25) {
    const by = archY(bi.s / BR_LEN);
    if (h < by) return by;
  }
  return null;
}
function walkExtra(x, z) {
  if (polylineInfo(BRIDGE, x, z).d < BR_HALF) return true;
  return undefined;
}
function isWaterAt(x, z) {
  if (polylineInfo(BRIDGE, x, z).d < BR_HALF - 0.2) return false;
  return streamW(x, z) < 2.45 && terrainBase(x, z) < WATER_Y - 0.02;
}
function depthOK(x, z) { return streamW(x, z) < 1.9; }
function surface(x, z) {
  if (polylineInfo(BRIDGE, x, z).d < BR_HALF) return 'stone';
  return 'snow';
}

function terrainColor(x, z, h, out, P, H) {
  const { fbm } = H;
  const w = streamW(x, z);
  if (h < WATER_Y - 0.02) {
    const dd = clamp((WATER_Y - h) / 1.0, 0, 1);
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
  out.copy(c1).lerp(c2, clamp((0.5 - patch) * 0.95 + (0.5 - fine) * 0.34, 0, 0.72));
  // 시내변 이끼 습지 밴드
  const wet = smoothstep(3.5, 2.3, w);
  if (wet > 0) { c2.setRGB(P.wet[0], P.wet[1], P.wet[2], THREE.SRGBColorSpace); out.lerp(c2, wet * 0.62); }
  // 양옆 벽면 이끼/바위
  const rock = smoothstep(0.7, 1.25, slope);
  if (rock > 0) { c2.setRGB(P.rock[0], P.rock[1], P.rock[2], THREE.SRGBColorSpace); out.lerp(c2, rock * 0.8); }
  // 계곡 중앙 초록빛 밝은 이끼 능선
  const crest = smoothstep(4.6, 2.6, w) * (1 - wet);
  if (crest > 0) { c2.setRGB(P.crest[0], P.crest[1], P.crest[2], THREE.SRGBColorSpace); out.lerp(c2, crest * 0.3); }
  const high = smoothstep(7, 20, h);
  if (high > 0) { c2.setRGB(P.rim[0], P.rim[1], P.rim[2], THREE.SRGBColorSpace); out.lerp(c2, high * 0.45); }
}

export const map = {
  el: 'wood', waterY: WATER_Y, mapR: MAP_R, maxSlope: 1.2,
  start: START, facing: Math.PI, camp: CAMP,
  cam: { yaw: 0.0, pitch: 0.02, dist: 9.0, lift: 3.9, height: 1.95, fov: 58 },
  terrainBase, groundExtra, walkExtra, isWaterAt, depthOK, surface, terrainColor,
  sdGLSL: `float sdFn(vec2 p) { float cx = 1.8 * sin(p.y * 0.11 + 0.3) + 0.9 * sin(p.y * 0.27 - 0.8); return abs(p.x - cx) - 2.35; }`,
  waterPlane: { w: 16, h: 82, x: 0, z: -8 },
  mistSpots: [[-6, -2, 26, 5], [7, -12, 24, 5], [0, -20, 26, 5.5], [-8, 8, 22, 4.5], [10, 4, 20, 4.2]],
  flowers: { count: 1500, size: 0.18, seed: 4242, palette: [[0.96, 0.97, 1.0], [1.0, 0.90, 0.45], [1.0, 0.98, 0.82], [1.0, 0.72, 0.84]] },
};

export function build(ctx) {
  const { kit: K, blockers, rnd, helpers: H } = ctx;
  const { clamp, lerp, smoothstep } = H;

  /* ---------- 거대 곡선 석교 (아치교) ---------- */
  // 아치 석조 골조 2겹 — 다리 상판 곡선과 같은 원호로 맞춤
  const spanAng = Math.atan2(-(BR_B.z - BR_A.z), BR_B.x - BR_A.x);
  const midZ = (BR_A.z + BR_B.z) / 2, midX = (BR_A.x + BR_B.x) / 2;
  const latX = Math.sin(spanAng), latZ = Math.cos(spanAng);
  const halfSpan = Math.hypot(BR_B.x - BR_A.x, BR_B.z - BR_A.z) / 2;
  const crownY = archY(0.5), endY = archY(0.02);
  const rise = crownY - endY;
  const archR = (halfSpan * halfSpan + rise * rise) / (2 * rise);
  const archArc = 2 * Math.asin(Math.min(1, halfSpan / archR));
  const archCy = crownY - archR;
  for (const sd of [-1.25, 1.25]) {
    K.torus(archR, 0.5, 0x5f7d62, { x: midX + latX * sd, y: archCy, z: midZ + latZ * sd, ry: spanAng, rz: (Math.PI - archArc) / 2, c0: 0x33473c, c1: 0x9dbb8a }, 'lam', archArc, 8, 44);
  }
  // 교각 2개 (시내 바닥 → 아치)
  for (const t of [0.22, 0.78]) {
    const idx = Math.round(t * (BRIDGE.length - 1));
    const p = BRIDGE[idx];
    const top = p.y - 0.3;
    const bot = -0.6;
    K.cyl(1.05, 1.55, top - bot, 9, 0x54705a, { x: p.x, y: (top + bot) / 2, z: p.z, c0: 0x2c4238, c1: 0x86a37c });
    K.sphere(1.5, 0x6b8a68, { x: p.x, y: top - 4.6, z: p.z, sy: 0.5, s: 1, c0: 0x3a5244, c1: 0x9ab98c }, 'lam', 10, 7);
  }
  // 다리 상판 — 아치를 따라 흐르는 연속 석조 리본 (계단처럼 끊기지 않게)
  {
    const n = BRIDGE.length, hw = 2.05, th = 1.05;
    const pos = [], idx = [];
    const L = [], Rr = [];
    for (let i = 0; i < n; i++) {
      const p = BRIDGE[i], pa = BRIDGE[Math.max(0, i - 1)], pb = BRIDGE[Math.min(n - 1, i + 1)];
      let dx = pb.x - pa.x, dz = pb.z - pa.z; const l = Math.hypot(dx, dz) || 1;
      const lx = -dz / l, lz = dx / l;
      L.push({ x: p.x + lx * hw, y: p.y, z: p.z + lz * hw });
      Rr.push({ x: p.x - lx * hw, y: p.y, z: p.z - lz * hw });
    }
    // 각 단면: topL, topR, botR, botL (4 verts) → 4면(상판·좌·우·바닥은 생략)
    for (let i = 0; i < n; i++) {
      const a = L[i], b = Rr[i];
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, b.x, b.y - th, b.z, a.x, a.y - th, a.z);
    }
    for (let i = 0; i < n - 1; i++) {
      const o = i * 4, t = (i + 1) * 4;
      // top (위를 향하도록)
      idx.push(o + 0, t + 1, o + 1, o + 0, t + 0, t + 1);
      // left side (verts 0,3)
      idx.push(o + 3, o + 0, t + 0, o + 3, t + 0, t + 3);
      // right side (verts 1,2)
      idx.push(o + 1, o + 2, t + 2, o + 1, t + 2, t + 1);
      // underside (아래를 향하도록)
      idx.push(o + 2, t + 3, o + 3, o + 2, t + 2, t + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    K.add(geo, 0x7c9a7a, { c0: 0x3a5446, c1: 0xa6c290 }, 'lam');
  }
  // 난간 — 성긴 석주만 (멀리서 사다리처럼 보이지 않게)
  for (let i = 3; i < BRIDGE.length - 1; i += 6) {
    const p = BRIDGE[i];
    const pa = BRIDGE[i - 1], pb = BRIDGE[i + 1];
    const dx = pb.x - pa.x, dz = pb.z - pa.z;
    const ang = Math.atan2(dx, dz);
    const lx = Math.cos(ang), lz = -Math.sin(ang);
    for (const sd of [-1, 1]) {
      K.box(0.46, 0.95, 0.54, 0x86a380, { x: p.x + lx * 1.85 * sd, y: p.y + 0.44, z: p.z + lz * 1.85 * sd, ry: ang, c0: 0x48654f, c1: 0xb6cf9e });
      K.box(0.6, 0.18, 0.7, 0x8fae86, { x: p.x + lx * 1.85 * sd, y: p.y + 0.96, z: p.z + lz * 1.85 * sd, ry: ang, c0: 0x506f56, c1: 0xc0d8a6 });
    }
  }
  // 다리 이끼 덩어리
  for (let i = 4; i < BRIDGE.length - 2; i += 7) {
    const p = BRIDGE[i];
    K.sphere(1.15, 0x3f7a4c, { x: p.x + (rnd() - 0.5) * 1.2, y: p.y - 0.75, z: p.z + (rnd() - 0.5) * 0.8, sy: 0.55, c0: 0x2a5638, c1: 0x69a868 }, 'lam', 10, 7);
  }

  /* ---------- 하늘을 덮는 거대 고목들 (높이 33~38m) ---------- */
  const trunks = [
    [-11.8, -21.5, 2.7, 36], [12.0, -19.5, 3.0, 38], [-13.6, -5.2, 2.5, 34], [13.6, -4.2, 2.8, 37],
    [-11.0, 7.2, 2.3, 33], [13.2, 8.6, 2.5, 35], [-16.8, -12.8, 2.9, 36], [16.4, -12.4, 2.7, 35],
    [9.8, -31.5, 2.5, 36], [-7.4, -32.5, 2.6, 37], [-19.8, 3.6, 2.6, 34], [19.4, 2.2, 2.4, 33],
  ];
  for (const [tx, tz, tr, th] of trunks) {
    const base = ctx.groundH(tx, tz) - 0.4;
    // 줄기 (아래가 굵고 위로 갈수록 가늘어짐)
    K.cyl(tr * 0.68, tr * 1.22, th, 10, 0x4a5a44, { x: tx, y: base + th / 2, z: tz, ry: rnd() * 6, c0: 0x242e28, c1: 0x55684a });
    // 뿌리 버트레스 5개
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + tx * 0.3;
      K.cone(tr * 0.62, 5.6, 7, 0x3b4a38, {
        x: tx + Math.cos(a) * tr * 0.95, y: base + 2.3, z: tz + Math.sin(a) * tr * 0.95,
        rz: Math.cos(a) * 0.42, rx: Math.sin(a) * 0.42, c0: 0x1f2a24, c1: 0x4d6044,
      });
    }
    // 덩굴/이끼 밴드
    for (let k = 1; k <= 3; k++) {
      K.torus(tr * (1.22 - k * 0.14), 0.32, 0x3f6b46, { x: tx, y: base + th * (0.16 + k * 0.2), z: tz, rx: Math.PI / 2, c0: 0x27442f, c1: 0x63995d }, 'lam', Math.PI * 2, 8, 18);
    }
    // 거대 수관 (납작한 녹색 돔 3겹)
    const ty = base + th;
    K.sphere(tr * 4.4, 0x2b7a5c, { x: tx, y: ty + 1.5, z: tz, sx: 1.28, sy: 0.42, sz: 1.28, c0: 0x14453a, c1: 0x49a07a }, 'lam', 14, 9);
    K.sphere(tr * 3.3, 0x3c9770, { x: tx + tr * 1.7, y: ty + 3.4, z: tz - tr * 0.8, sx: 1.1, sy: 0.36, sz: 1.1, c0: 0x1c5a48, c1: 0x66bd92 }, 'lam', 12, 8);
    K.sphere(tr * 3.1, 0x347f62, { x: tx - tr * 1.8, y: ty + 3.0, z: tz + tr * 0.9, sx: 1.05, sy: 0.34, sz: 1.05, c0: 0x184a3e, c1: 0x55a985 }, 'lam', 12, 8);
    blockers.push({ x: tx, z: tz, r: tr * 1.25 });
  }
  // 계곡 안쪽 오래된 그루터기·뿌리 기둥
  [[-6.8, -18.5, 1.5, 5.2], [6.6, -25.5, 1.7, 6.4], [7.4, 2.5, 1.3, 4.2], [-8.6, 12.5, 1.4, 4.8]].forEach(([sx, sz, sr, sh]) => {
    const by = ctx.groundH(sx, sz) - 0.2;
    K.cyl(sr * 0.86, sr * 1.15, sh, 9, 0x4c5a44, { x: sx, y: by + sh / 2, z: sz, ry: rnd() * 3, c0: 0x26302a, c1: 0x6a7f56 });
    K.sphere(sr * 1.08, 0x4a7f56, { x: sx, y: by + sh, z: sz, sy: 0.35, c0: 0x2f5a42, c1: 0x7bb57a }, 'lam', 10, 6);
    blockers.push({ x: sx, z: sz, r: sr * 1.2 });
  });

  /* ---------- 시내 위로 비스듬히 꽂히는 빛기둥 (수관 틈) ---------- */
  for (const k of [0, 1, 3]) {
    const lx = [-7, 5, 9][k === 3 ? 2 : k], lz = [-10, -4, -16][k === 3 ? 2 : k];
    K.slit(1.3, 30, 0x0f2a26, { x: lx, y: 19, z: lz, ry: 0.3, rz: -0.24 });
  }
  ctx.glowSprite(4, 15, -12, 12, 24, 0xcff6d8, 0.16);

  /* ---------- 이끼 바위 · 버섯 · 풀숲 ---------- */
  for (let i = 0; i < 34; i++) {
    const z = -26 + rnd() * 46;
    const side = rnd() < 0.5 ? -1 : 1;
    const w = 3.0 + rnd() * 6.5;
    const x = streamX(z) + side * w;
    if (Math.hypot(x - START.x, z - START.z) < 3) continue;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 3) continue;
    if (polylineInfo(BRIDGE, x, z).d < 2.6) continue;
    const sc = 0.45 + rnd() * 0.8;
    ctx.rock(x, z, sc, { block: sc > 0.85, lift: 0.14 });
  }
  // 시내 가장자리 작은 돌들
  for (let i = 0; i < 18; i++) {
    const z = -24 + rnd() * 40;
    const side = rnd() < 0.5 ? -1 : 1;
    const x = streamX(z) + side * (2.5 + rnd() * 0.5);
    ctx.rock(x, z, 0.22 + rnd() * 0.26, { lift: 0.2 });
  }
  // 발광 버섯 군락 (작은 점등)
  for (let i = 0; i < 16; i++) {
    const z = -22 + rnd() * 34, side = rnd() < 0.5 ? -1 : 1;
    const x = streamX(z) + side * (4.0 + rnd() * 7.5);
    const y = ctx.groundH(x, z);
    if (y < WATER_Y + 0.5) continue;
    for (let k = 0; k < 3; k++) {
      const mx = x + (rnd() - 0.5) * 0.8, mz = z + (rnd() - 0.5) * 0.8;
      K.cyl(0.05, 0.07, 0.34, 6, 0xd8f0c8, { x: mx, y: y + 0.17, z: mz });
      K.cone(0.26, 0.2, 8, 0x9fe8c0, { x: mx, y: y + 0.42, z: mz, c0: 0x62c79a, c1: 0xe6fff0 });
      ctx.glowSprite(mx, y + 0.46, mz, 0.85, 0.85, 0x9fffd6, 0.5);
    }
  }
  return null;
}
