// Nook v5 — 金 · 가을 구름 위 대리석 종루
// 호수 아님. 하얀 구름 바다 위에 떠 있는 3단 계단식 백색 대리석 테라스/광장 ·
// 중심에 솟은 거대한 미니멀 종루 아치 프레임(높이 30m)과 공중에 매달린 거대한 청동 종 ·
// 광장 가장자리 은빛 갈대와 은청색 석조 난간 · 차갑고 맑은 빛줄기
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, smoothstep, fbm } from './util.js';

const WATER_Y = 12.55;
const MAP_R = 29.6;
const START = { x: 0, z: 17.4 };
const CAMP = { x: 4.0, z: 8.6 };
const POOL = { x: -5.6, z: 5.8, r: 2.4 };
const TOWER = { x: 0, z: -8.0 };

function ringY(r) {
  if (r < 12.4) return 13.0;
  if (r < 15.2) return lerp(13.0, 9.4, smoothstep(12.4, 15.2, r));
  if (r < 20.6) return 9.4;
  if (r < 23.4) return lerp(9.4, 5.8, smoothstep(20.6, 23.4, r));
  if (r < 28.6) return 5.8;
  if (r < 32.5) return lerp(5.8, -26, Math.pow(smoothstep(28.6, 32.5, r), 1.5));
  return -26;
}
function terrainBase(x, z) {
  const r = Math.hypot(x, z);
  let h = ringY(r);
  const pd = Math.hypot(x - POOL.x, z - POOL.z);
  if (pd < 3.1 && h > 12) h -= 0.78 * smoothstep(3.1, 2.1, pd);   // 광장 샘 웅덩이
  return h;
}
function walkExtra(x, z) {
  const r = Math.hypot(x, z);
  if (r < 28.2) return true;       // 테라스·경사로 전부 걸을 수 있음
  return false;                    // 가장자리 밖 = 구름 바다로 못 나감
}
function isWaterAt(x, z) { return Math.hypot(x - POOL.x, z - POOL.z) < POOL.r - 0.05 && ringY(Math.hypot(x, z)) > 12.5; }
function depthOK(x, z) { return Math.hypot(x - POOL.x, z - POOL.z) < POOL.r - 0.5; }
function surface(x, z) { return 'stone'; }
function terrainColor(x, z, h, out, P, H) {
  if (h < 0) {
    out.setRGB(0.10, 0.14, 0.22, THREE.SRGBColorSpace);
    return;
  }
  const r = Math.hypot(x, z);
  const e = 0.5;
  const gx = (terrainBase(x + e, z) - terrainBase(x - e, z)) / (2 * e);
  const gz = (terrainBase(x, z + e) - terrainBase(x, z - e)) / (2 * e);
  const slope = Math.hypot(gx, gz);
  const fine = fbm(x * 0.5 + 3.3, z * 0.5 + 8.1);
  const c1 = new THREE.Color().setRGB(P.base[0], P.base[1], P.base[2], THREE.SRGBColorSpace);
  const c2 = new THREE.Color().setRGB(P.shade[0], P.shade[1], P.shade[2], THREE.SRGBColorSpace);
  out.copy(c1).lerp(c2, clamp((0.5 - fine) * 0.5, 0, 0.3));
  // 대리석 원형 줄눈 무늬 (동심원 밴드 + 방사형)
  const ring = Math.abs((r % 3.0) - 1.5);
  const seam = smoothstep(0.09, 0.0, ring) * 0.55;
  if (seam > 0) { c2.setRGB(0.52, 0.60, 0.74, THREE.SRGBColorSpace); out.lerp(c2, seam * 0.55); }
  // 경사로(계단) 부분은 조금 더 어둡게
  if (slope > 0.35) out.lerp(c2, 0.35);
  // 웅덩이 주변 젖은 대리석
  const pd = Math.hypot(x - POOL.x, z - POOL.z);
  const wet = smoothstep(3.3, 2.5, pd);
  if (wet > 0) { c2.setRGB(P.wet[0], P.wet[1], P.wet[2], THREE.SRGBColorSpace); out.lerp(c2, wet * 0.7); }
  // 바깥 테두리 그늘
  if (r > 27.4) out.lerp(c2, smoothstep(27.4, 29.2, r) * 0.4);
}

export const map = {
  el: 'metal', waterY: WATER_Y, mapR: MAP_R, maxSlope: 2.0,
  start: START, facing: Math.PI, camp: CAMP,
  cam: { yaw: 0.0, pitch: 0.03, dist: 9.0, lift: 3.9, height: 2.0, fov: 58 },
  terrainBase, groundExtra: null, walkExtra, isWaterAt, depthOK, surface, terrainColor,
  sdGLSL: `float sdFn(vec2 p) { return length(p - vec2(-5.6, 5.8)) - 2.4; }`,
  waterPlane: { w: 7.2, h: 7.2, x: -5.6, z: 5.8 },
  mistSpots: [[0, 26, 40, 7], [-26, 10, 30, 6], [26, 8, 30, 6], [0, -26, 36, 7]],
  flowers: null,
};

export function build(ctx) {
  const { kit: K, blockers, rnd, helpers: H, scene, THREE: T } = ctx;
  const MAR = 0xe6ebf2, MAR_D = 0xa9b6c8, MAR_L = 0xffffff;

  /* ---------- 12각 정원형 대리석 광장 바닥 패턴 (얇은 인레이) ---------- */
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.13;
    K.box(0.16, 0.03, 11.6, 0xb9c6d8, { x: Math.sin(a) * 6.2, y: 13.02, z: Math.cos(a) * 6.2, ry: a });
  }
  K.torus(6.1, 0.05, 0xc4d0e0, { x: 0, y: 13.03, z: 0, rx: Math.PI / 2 }, 'lam', Math.PI * 2, 6, 64);
  K.torus(11.8, 0.06, 0xc4d0e0, { x: 0, y: 13.03, z: 0, rx: Math.PI / 2 }, 'lam', Math.PI * 2, 6, 72);

  /* ---------- 광장 가장자리 은청색 석조 난간 (남·동·서 출입구) ---------- */
  const GAP = [Math.PI / 2, 0, Math.PI];   // +z 남쪽 입구, 동, 서
  const postN = 40;
  let prev = null;
  for (let i = 0; i <= postN; i++) {
    const a = (i / postN) * Math.PI * 2;
    let isGap = false;
    for (const g of GAP) { let d = a - g; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; if (Math.abs(d) < 0.17) isGap = true; }
    const px = Math.cos(a) * 12.05, pz = Math.sin(a) * 12.05;
    if (isGap) { prev = null; continue; }
    K.box(0.28, 1.05, 0.28, 0xbcc9da, { x: px, y: 13.52, z: pz, ry: -a, c0: 0x8194ae, c1: 0xeef4fb });
    K.sphere(0.17, 0xd8e2ee, { x: px, y: 14.12, z: pz, c0: 0x9fb0c6, c1: 0xffffff }, 'lam', 8, 6);
    if (prev) {
      const mx = (px + prev.x) / 2, mz = (pz + prev.z) / 2;
      const len = Math.hypot(px - prev.x, pz - prev.z) + 0.05;
      const ry = Math.atan2(px - prev.x, pz - prev.z);
      K.box(0.14, 0.12, len, 0xc8d4e4, { x: mx, y: 13.98, z: mz, ry, c0: 0x8fa1ba, c1: 0xf2f7fd });
      K.box(0.08, 0.07, len, 0xc8d4e4, { x: mx, y: 13.5, z: mz, ry, c0: 0x8fa1ba, c1: 0xf2f7fd });
    }
    prev = { x: px, z: pz };
  }
  // 남쪽 대계단 (광장 13.0 → 1단 9.4)
  for (let s = 0; s < 6; s++) {
    const y = 13.0 - (s + 0.5) * 0.6;
    const zz = 12.5 + (s + 0.5) * 0.47;
    K.box(5.6, 0.62, 0.5, MAR, { x: 0, y, z: zz, c0: MAR_D, c1: MAR_L });
  }
  for (const sd of [-1, 1]) {
    K.box(0.5, 0.95, 3.0, 0xd6deea, { x: sd * 3.05, y: 11.4, z: 13.9, rx: -0.65, c0: 0x8fa1ba, c1: 0xf2f7fd });
    // 동·서 계단 난간
    K.box(3.0, 0.95, 0.5, 0xd6deea, { x: sd * 13.9, y: 11.4, z: 0.0, rz: sd * 0.65, ry: Math.PI / 2, c0: 0x8fa1ba, c1: 0xf2f7fd });
  }

  /* ---------- 거대한 종루 아치 프레임 (높이 30m · 광장 13 → 43m) ---------- */
  const TX = TOWER.x, TZ = TOWER.z;
  for (const sd of [-1, 1]) {
    const x = sd * 5.4;
    K.box(4.4, 1.0, 4.0, 0xd8dee8, { x, y: 13.5, z: TZ, c0: MAR_D, c1: MAR_L });
    K.prism(3.8, 3.2, 6.0, MAR, { x, y: 17.0, z: TZ, c0: MAR_D, c1: MAR_L });
    K.prism(3.2, 2.6, 6.0, MAR, { x, y: 23.0, z: TZ, c0: MAR_D, c1: MAR_L });
    K.prism(2.6, 2.1, 6.0, MAR, { x, y: 29.0, z: TZ, c0: MAR_D, c1: MAR_L });
    K.prism(2.1, 1.7, 4.6, MAR, { x, y: 34.3, z: TZ, c0: MAR_D, c1: MAR_L });
    // 안쪽 면 차갑고 맑은 빛줄기 슬릿
    K.slit(0.36, 20, 0x2f4a76, { x: sd * 3.6, y: 27, z: TZ + 0.2, ry: Math.PI / 2 });
    K.slit(0.11, 19, 0x7fa8d8, { x: sd * 3.56, y: 27, z: TZ + 0.22, ry: Math.PI / 2 });
    blockers.push({ x, z: TZ, r: 3.0 });
  }
  // 상단 아치 + 가로보
  K.box(16.0, 2.0, 2.2, MAR, { x: 0, y: 40.2, z: TZ, c0: MAR_D, c1: MAR_L });
  K.box(17.4, 0.6, 2.8, 0xeef2f8, { x: 0, y: 41.4, z: TZ, c0: 0xa9b6c8, c1: 0xffffff });
  K.torus(4.4, 0.5, MAR, { x: 0, y: 35.8, z: TZ, c0: MAR_D, c1: MAR_L }, 'lam', Math.PI, 10, 40);
  K.torus(4.4, 0.14, 0x3a5f96, { x: 0, y: 35.8, z: TZ - 0.52, c0: 0x24406e, c1: 0x9fc8f4 }, 'glow', Math.PI, 6, 36);
  // 빛기둥: 프레임 안쪽을 가로지르는 가느다란 차가운 빛
  K.slit(1.4, 22, 0x16283f, { x: 0, y: 26, z: TZ - 0.2 });
  K.slit(0.42, 21, 0x3a5c8e, { x: 0, y: 26, z: TZ - 0.18 });
  ctx.glowSprite(0, 27, TZ, 11, 24, 0x8fb6e8, 0.2);

  /* ---------- 공중에 매달린 거대한 청동 종 + 황금 고리 (동적 스윙) ---------- */
  const bellPivot = new T.Group();
  bellPivot.position.set(0, 39.5, TZ);
  scene.add(bellPivot);
  const goldMat = (c0, c1) => new T.MeshLambertMaterial({ vertexColors: true });
  function part(geo, cA, cB, tf) {
    const m = new T.Mesh(geo, goldMat());
    if (tf.x !== undefined) m.position.set(tf.x, tf.y, tf.z);
    if (tf.rx) m.rotation.x = tf.rx; if (tf.ry) m.rotation.y = tf.ry; if (tf.rz) m.rotation.z = tf.rz;
    if (tf.s) m.scale.setScalar(tf.s);
    // vertex colours: 수직 그라디언트
    geo.computeBoundingBox();
    const bb = geo.boundingBox, span = Math.max(0.001, bb.max.y - bb.min.y);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    const c1 = new T.Color(cA), c2 = new T.Color(cB);
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) - bb.min.y) / span;
      col[i * 3] = c1.r + (c2.r - c1.r) * t; col[i * 3 + 1] = c1.g + (c2.g - c1.g) * t; col[i * 3 + 2] = c1.b + (c2.b - c1.b) * t;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    m.frustumCulled = false;
    bellPivot.add(m);
    return m;
  }
  part(new T.TorusGeometry(1.5, 0.18, 12, 30), 0x8a6420, 0xffe08a, { y: -1.2, rx: 0 });
  part(new T.CylinderGeometry(0.09, 0.09, 1.4, 8), 0x8a6420, 0xffe08a, { y: -2.8 });
  part(new T.TorusGeometry(1.05, 0.15, 10, 26), 0x8a6420, 0xffe08a, { y: -3.6, rx: Math.PI / 2 });
  // 종 몸체 (위에서 아래로 퍼지는 라테 프로파일)
  const bellPts = [[0.3, 0], [0.8, -0.35], [1.1, -1.4], [1.6, -3.1], [2.2, -5.0], [2.8, -6.6], [3.0, -7.2], [2.8, -7.4]];
  const prof = bellPts.map((p) => new T.Vector2(p[0], p[1]));
  part(new T.LatheGeometry(prof, 28), 0x6a4a1a, 0xffe6a0, { y: -3.6 });
  // 종 띠 (장식)
  part(new T.TorusGeometry(2.32, 0.13, 8, 28), 0xffd77a, 0xfff2c8, { y: -3.6 - 5.1, rx: Math.PI / 2 });
  part(new T.TorusGeometry(1.18, 0.09, 8, 24), 0xffd77a, 0xfff2c8, { y: -3.6 - 1.5, rx: Math.PI / 2 });
  // 추 (clapper)
  part(new T.SphereGeometry(0.55, 14, 10), 0xffd77a, 0xfff4d0, { y: -3.6 - 8.0 });
  part(new T.CylinderGeometry(0.08, 0.08, 2.8, 6), 0x7a5a22, 0xe6c070, { y: -3.6 - 6.8 });
  // 종 뒤 빛무리
  ctx.glowSprite(0, 26, TZ, 13, 17, 0xffe2a0, 0.26);
  ctx.light(0, 27, TZ + 2.5, 0xcfe2ff, 22, 30);

  /* ---------- 광장 샘 웅덩이 대리석 테두리 ---------- */
  K.torus(2.66, 0.22, 0xd8e0ec, { x: POOL.x, y: 13.02, z: POOL.z, rx: Math.PI / 2, c0: MAR_D, c1: MAR_L }, 'lam', Math.PI * 2, 8, 36);
  K.cyl(2.5, 2.6, 0.5, 28, 0xb8c6d8, { x: POOL.x, y: 12.78, z: POOL.z, c0: 0x7f92ac, c1: 0xdce6f2 });

  /* ---------- 은빛 갈대 (2단 테라스 가장자리) ---------- */
  for (let i = 0; i < 130; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = 27.2 + rnd() * 1.25;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const hgt = 1.1 + rnd() * 1.5;
    K.box(0.045, hgt, 0.045, 0xc4d0de, { x, y: 5.8 + hgt / 2, z, rx: (rnd() - 0.5) * 0.2, rz: (rnd() - 0.5) * 0.2, c0: 0x8a9cb4, c1: 0xf2f7fd });
    K.cone(0.075, 0.42, 6, 0xe6edf6, { x, y: 5.8 + hgt + 0.15, z, c0: 0xb9c8da, c1: 0xffffff });
  }
  // 은청색 석조 난간 (2단 가장자리 링)
  K.torus(28.75, 0.42, 0xaab8cc, { x: 0, y: 5.58, z: 0, rx: Math.PI / 2, c0: 0x6d7f98, c1: 0xdde7f2 }, 'lam', Math.PI * 2, 8, 84);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.2;
    const x = Math.cos(a) * 21.4, z = Math.sin(a) * 21.4;
    K.box(0.42, 0.9, 0.42, 0xb4c2d4, { x, y: 9.85, z, ry: -a, c0: 0x7b8da6, c1: 0xe6eef8 });
    K.sphere(0.24, 0xdce6f0, { x, y: 10.45, z, c0: 0xa4b5ca, c1: 0xffffff }, 'lam', 8, 6);
  }

  /* ---------- 부서진 대리석 블록 · 벤치 ---------- */
  [[-9.4, 9.8, 0.4], [10.2, 10.2, 1.2], [-10.6, -2.8, 2.1], [11.4, -3.4, 0.7], [3.2, 18.6, 0.9], [-15.6, 11.2, 0.2], [16.4, 4.8, 1.5]].forEach(([bx, bz, ry]) => {
    const by = ctx.groundH(bx, bz);
    K.box(2.4, 0.55, 0.9, MAR, { x: bx, y: by + 0.5, z: bz, ry, c0: MAR_D, c1: MAR_L });
    K.box(0.5, 0.6, 0.7, 0xd0dae8, { x: bx - Math.sin(ry) * 0.9, y: by + 0.3, z: bz - Math.cos(ry) * 0.9, ry, c0: MAR_D, c1: MAR_L });
    K.box(0.5, 0.6, 0.7, 0xd0dae8, { x: bx + Math.sin(ry) * 0.9, y: by + 0.3, z: bz + Math.cos(ry) * 0.9, ry, c0: MAR_D, c1: MAR_L });
    if (Math.hypot(bx, bz) < 28) blockers.push({ x: bx, z: bz, r: 1.15 });
  });
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, rr = 16 + rnd() * 11.5;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 3.4) continue;
    if (Math.hypot(x - POOL.x, z - POOL.z) < 4.2) continue;
    if (Math.hypot(x, z + 2) < 4) continue;
    const sc = 0.45 + rnd() * 0.7;
    ctx.rock(x, z, sc, { block: sc > 0.8, lift: 0.1 });
  }

  /* ---------- 동적 훅: 종 흔들림 ---------- */
  ctx.hooks.update = (dt, t) => {
    bellPivot.rotation.z = Math.sin(t * 0.85) * 0.032;
    bellPivot.rotation.x = Math.sin(t * 0.61 + 0.8) * 0.016;
  };
  return null;
}
