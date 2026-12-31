// Nook v5 — 火 · 여름 밤 절벽 신전
// 호수·징검다리 없음. 검은 현무암 절벽 단상 위 거대한 흑요석 열주 10개(높이 26m) ·
// 중심의 거대한 석조 화로/제단(높이 16m 불꽃·연기·불티) · 아래로 펼쳐진 깊은 밤 협곡 · 붉은 노을 지평선 · 반딧불
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, smoothstep, fbm } from './util.js';

const WATER_Y = 6.55;
const MAP_R = 36;
const START = { x: 0, z: 17.4 };
const CAMP = { x: 3.9, z: 12.0 };
const POOL = { x: -6.4, z: 7.8, r: 2.35 };
const TOP = 7.0;

function pr(x, z) {
  const ax = Math.abs(x) / 19, az = Math.abs(z + 2) / 26;
  return Math.pow(ax * ax * ax + az * az * az, 1 / 3);
}
function terrainBase(x, z) {
  const p = pr(x, z);
  const r = Math.hypot(x, z);
  if (p < 1.0) {
    let h = TOP + 0.34 * (fbm(x * 0.16 + 2, z * 0.16 + 5) - 0.5);
    const td = Math.hypot(x * 0.9, z + 12.5);
    h = lerp(h, 7.42, smoothstep(16, 9.5, td) * 0.92);          // 신전 대지 평탄
    const sd = Math.hypot(x - START.x, z - 17.6);
    h = lerp(h, 7.05, smoothstep(6.5, 3.0, sd) * 0.85);          // 시작 단상
    const pd = Math.hypot(x - POOL.x, z - POOL.z);
    h = lerp(h, 6.05, smoothstep(3.1, 2.0, pd) * 0.95);          // 신성한 샘 웅덩이
    return h;
  }
  const canyon = -9.5 + 3.0 * (fbm(x * 0.045 + 1.2, z * 0.045 + 3.4) - 0.5) + 2.0 * Math.sin(x * 0.06 + z * 0.05);
  const t = smoothstep(1.0, 1.16, p);
  let h = lerp(TOP + 0.3, canyon + 1.4 * fbm(x * 0.3, z * 0.3), Math.pow(t, 0.7));
  // 먼 협곡 절벽 (지평선 능선)
  h += smoothstep(40, 68, r) * (9 + 7 * fbm(x * 0.03 + 4, z * 0.03 + 1));
  return h;
}
function isWaterAt(x, z) { return Math.hypot(x - POOL.x, z - POOL.z) < POOL.r - 0.05; }
function depthOK(x, z) { return Math.hypot(x - POOL.x, z - POOL.z) < POOL.r - 0.55; }
function surface(x, z) {
  const d = Math.hypot(x * 0.9 + 0, z + 12.5);
  return (d < 15 || Math.hypot(x - POOL.x, z - POOL.z) < 4) ? 'stone' : 'stone';
}
function terrainColor(x, z, h, out, P, H) {
  const { fbm } = H;
  const e = 0.55;
  const gx = (terrainBase(x + e, z) - terrainBase(x - e, z)) / (2 * e);
  const gz = (terrainBase(x, z + e) - terrainBase(x, z - e)) / (2 * e);
  const slope = Math.hypot(gx, gz);
  const patch = fbm(x * 0.15 + 11.3, z * 0.15 + 4.7);
  const fine = fbm(x * 0.55 + 3.3, z * 0.55 + 8.1);
  const c1 = new THREE.Color().setRGB(P.base[0], P.base[1], P.base[2], THREE.SRGBColorSpace);
  const c2 = new THREE.Color().setRGB(P.shade[0], P.shade[1], P.shade[2], THREE.SRGBColorSpace);
  out.copy(c1).lerp(c2, clamp((0.5 - patch) * 0.9 + (0.5 - fine) * 0.3, 0, 0.6));
  // 신전 대지: 매끄러운 현무암 바닥
  const td = Math.hypot(x * 0.9, z + 12.5);
  const tile = smoothstep(15, 9, td);
  if (tile > 0) { c2.setRGB(P.trail[0], P.trail[1], P.trail[2], THREE.SRGBColorSpace); out.lerp(c2, tile * 0.4); }
  // 절벽 벽면: 붉은 현무암 + 노을 반사
  const cliff = smoothstep(1.6, 0.5, pr(x, z)) * 0 + smoothstep(0.55, 1.1, slope);
  if (cliff > 0) { c2.setRGB(P.rock[0], P.rock[1], P.rock[2], THREE.SRGBColorSpace); out.lerp(c2, clamp(cliff, 0, 0.9));
    c2.setRGB(P.crest[0], P.crest[1], P.crest[2], THREE.SRGBColorSpace); out.lerp(c2, clamp(slope - 0.9, 0, 0.5) * 0.35); }
  // 웅덩이 근처 젖은 검은 돌
  const pd = Math.hypot(x - POOL.x, z - POOL.z);
  const wet = smoothstep(3.3, 2.5, pd);
  if (wet > 0) { c2.setRGB(P.wet[0], P.wet[1], P.wet[2], THREE.SRGBColorSpace); out.lerp(c2, wet * 0.7); }
  if (h < TOP - 2) { c2.setRGB(P.rim[0], P.rim[1], P.rim[2], THREE.SRGBColorSpace); out.lerp(c2, smoothstep(TOP - 2, -4, h) * 0.5); }
}

export const map = {
  el: 'fire', waterY: WATER_Y, mapR: MAP_R, maxSlope: 1.3,
  start: START, facing: Math.PI, camp: CAMP,
  cam: { yaw: 0.0, pitch: 0.03, dist: 8.8, lift: 4.3, height: 2.15, fov: 58 },
  terrainBase, groundExtra: null, walkExtra: null, isWaterAt, depthOK, surface, terrainColor,
  sdGLSL: `float sdFn(vec2 p) { return length(p - vec2(-6.4, 7.8)) - 2.35; }`,
  waterPlane: { w: 8, h: 8, x: -6.4, z: 7.8 },
  mistSpots: [[-10, 2, 26, 5], [10, -6, 24, 5], [0, 10, 24, 4.6], [16, -18, 22, 5]],
  flowers: null,
};

export function build(ctx) {
  const { kit: K, blockers, rnd, helpers: H, scene, THREE: T } = ctx;
  const { clamp, lerp, smoothstep } = H;
  const OBS = 0x2a1a26;

  /* ---------- 10개 흑요석 열주 (높이 26m) ---------- */
  const colZ = [-6.4, -9.2, -12.0, -14.8, -17.6];
  for (const sd of [-1, 1]) {
    colZ.forEach((cz, i) => {
      const cx = sd * 5.4;
      const d = Math.hypot(cx * 0.9, cz + 12.5);
      const by = cz >= -14 ? 7.4 : 7.3;
      if (i === 4) {          // 마지막 열은 무너진 기둥 밑동
        K.box(3.4, 1.1, 3.4, 0x241820, { x: cx, y: by + 0.55, z: cz, c0: 0x0d0a10, c1: 0x3a2430 });
        K.cyl(1.25, 1.4, 2.2, 12, 0x2a1c26, { x: cx, y: by + 2.2, z: cz, ry: 0.2 * sd, c0: 0x0d0a10, c1: 0x442a34 });
        blockers.push({ x: cx, z: cz, r: 1.7 });
        return;
      }
      // 밑돌 · 기둥 · 머리돌
      K.box(3.5, 1.1, 3.5, 0x2a1c26, { x: cx, y: by + 0.55, z: cz, c0: 0x0d0a10, c1: 0x3a2430 });
      K.cyl(1.12, 1.42, 21.2, 12, 0x3a2430, { x: cx, y: by + 1.1 + 10.6, z: cz, c0: 0x120c16, c1: 0x5a2b32 });
      K.box(3.7, 0.95, 3.7, 0x321e2a, { x: cx, y: by + 1.1 + 21.2 + 0.47, z: cz, c0: 0x1c1018, c1: 0x6a3438 });
      // 상단 불씨 고리
      K.torus(1.5, 0.11, 0x8a3614, { x: cx, y: by + 1.1 + 21.2 - 0.5, z: cz, rx: Math.PI / 2 }, 'glow');
      // 안쪽 면의 세로 불빛 슬릿
      K.slit(0.24, 15, 0x8a3016, { x: cx - sd * 1.5, y: by + 11.5, z: cz, ry: Math.PI / 2 });
      blockers.push({ x: cx, z: cz, r: 1.75 });
    });
  }
  /* 머리보(엔타블러처) — 앞 3열은 온전, 뒤는 부러진 채 */
  for (const cz of colZ.slice(0, 3)) {
    K.box(14.6, 1.35, 1.8, 0x30202c, { x: 0, y: 31.0, z: cz, c0: 0x160e14, c1: 0x5a2c30 });
  }
  for (const sd of [-1, 1]) {
    K.box(1.7, 1.0, 14.4, 0x2c1c28, { x: sd * 5.4, y: 31.75, z: -12.0, c0: 0x140d12, c1: 0x4e262c });
    // 부러진 들보 조각 (뒤쪽)
    K.box(1.7, 1.1, 3.4, 0x2c1c28, { x: sd * 5.4, y: 30.9, z: -15.6, rx: 0.28, c0: 0x140d12, c1: 0x4a2428 });
  }

  /* ---------- 중심 제단 · 거대 석조 화로 (높이 16m 불길) ---------- */
  const AZ = -13.2, AY = 7.4;
  K.box(11.5, 1.0, 11.5, 0x2c1c28, { x: 0, y: AY + 0.5, z: AZ, c0: 0x120c12, c1: 0x3d222c });
  K.box(8.6, 1.0, 8.6, 0x34202c, { x: 0, y: AY + 1.5, z: AZ, c0: 0x160e14, c1: 0x4a262e });
  K.box(6.0, 1.2, 6.0, 0x3c2430, { x: 0, y: AY + 2.6, z: AZ, c0: 0x1a1016, c1: 0x5c2e32 });
  // 화로 몸체 (위로 벌어지는 대야)
  K.lathe([[1.5, 0], [2.2, 0.25], [2.75, 1.1], [2.8, 2.0], [2.6, 2.5]], 20, 0x422630, { x: 0, y: AY + 3.2, z: AZ, c0: 0x1e1218, c1: 0x6a3034 });
  K.torus(2.82, 0.16, 0xff7a2e, { x: 0, y: AY + 5.75, z: AZ, rx: Math.PI / 2 }, 'glow');
  K.torus(2.4, 0.10, 0xffb04a, { x: 0, y: AY + 4.2, z: AZ, rx: Math.PI / 2 }, 'glow');
  // 제단 계단의 불빛 줄
  K.slit(6.2, 0.12, 0x7a2a14, { x: 0, y: AY + 1.02, z: AZ + 5.8 });
  blockers.push({ x: 0, z: AZ, r: 6.6 });

  /* ---------- 거대 불꽃 (동적) ---------- */
  const FY = AY + 5.7;
  const flameGroup = new T.Group();
  flameGroup.position.set(0, FY, AZ);
  const mkFlame = (r, h, col, op) => {
    const m = new T.Mesh(new T.ConeGeometry(r, h, 10, 1, true), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
    m.position.y = h * 0.42; flameGroup.add(m); return m;
  };
  const fOuter = mkFlame(2.7, 12.0, 0xd94a14, 0.22);
  const fMid = mkFlame(1.8, 9.0, 0xf08a26, 0.34);
  const fCore = mkFlame(0.95, 5.6, 0xffdf9c, 0.62);
  const fGlowIn = new T.Sprite(new T.SpriteMaterial({ map: ctx.glowTex, color: 0xff9a3c, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.55 }));
  fGlowIn.position.set(0, FY + 4.2, AZ); fGlowIn.scale.set(13, 18, 1);
  scene.add(fGlowIn);
  scene.add(flameGroup);
  const fGlow = new T.Sprite(new T.SpriteMaterial({ map: ctx.glowTex, color: 0xff8838, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.6 }));
  fGlow.position.set(0, FY + 4.5, AZ); fGlow.scale.set(24, 30, 1);
  scene.add(fGlow);
  ctx.light(0, FY + 5, AZ, 0xff7a30, 95, 60);
  const fLight2 = ctx.light(0, FY + 14, AZ + 2, 0xff9a44, 40, 40);

  /* ---------- 연기 기둥 (어두운 구름 텍스처 스프라이트) ---------- */
  const smokes = [];
  for (let i = 0; i < 9; i++) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: ctx.cloudTexA, color: 0x6a444e, transparent: true, depthWrite: false, fog: false, opacity: 0.0 }));
    sp.position.set(0, FY + 8, AZ);
    scene.add(sp);
    smokes.push({ sp, ph: i / 9, drift: (rnd() - 0.5) * 1.4 });
  }

  /* ---------- 길 양옆 작은 화로 6개 ---------- */
  const braziers = [];
  [[-3.9, 5.2], [3.9, 5.2], [-3.9, 0.4], [3.9, 0.4], [-3.9, -3.4], [3.9, -3.4]].forEach(([bx, bz], i) => {
    const by = ctx.groundH(bx, bz);
    K.cyl(0.72, 0.56, 0.26, 10, 0x33202a, { x: bx, y: by + 0.9, z: bz, c0: 0x130d13, c1: 0x4a2832 });
    K.cyl(0.36, 0.5, 0.8, 8, 0x2a1a24, { x: bx, y: by + 0.4, z: bz, c0: 0x100b10, c1: 0x3a2028 });
    K.sphere(0.42, 0xff8a3a, { x: bx, y: by + 1.08, z: bz, sy: 0.5, c0: 0xff5a1a, c1: 0xffd27a }, 'glow', 10, 6);
    const f = new T.Mesh(new T.ConeGeometry(0.3, 0.95, 8, 1, true), new T.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
    f.position.set(bx, by + 1.62, bz); f.userData.base = 1; scene.add(f); braziers.push({ f, ph: i * 1.3 });
    ctx.glowSprite(bx, by + 1.2, bz, 2.6, 2.6, 0xff9040, 0.6);
    blockers.push({ x: bx, z: bz, r: 0.65 });
  });

  /* ---------- 신성한 샘 웅덩이 테두리 ---------- */
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const rx = POOL.x + Math.cos(a) * 2.72, rz = POOL.z + Math.sin(a) * 2.72;
    const sc = 0.2 + (i % 3) * 0.09;
    K.sphere(sc, 0x3a2630, { x: rx, y: ctx.groundH(rx, rz) + 0.18, z: rz, sy: 0.62, c0: 0x160e14, c1: 0x5a3238 }, 'lam', 8, 6);
  }
  // 물가 불씨 반짝임
  ctx.glowSprite(POOL.x, WATER_Y + 0.25, POOL.z, 4.6, 2.2, 0xff7a3a, 0.22);

  /* ---------- 단상 가장자리 바위 · 부서진 기둥 마디 ---------- */
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const x = Math.cos(a) * (16 + rnd() * 13), z = -2 + Math.sin(a) * (16 + rnd() * 16);
    if (pr(x, z) > 0.93) continue;
    if (Math.hypot(x - START.x, z - START.z) < 4) continue;
    if (Math.hypot(x - POOL.x, z - POOL.z) < 4.2) continue;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 3.2) continue;
    const sc = 0.5 + rnd() * 1.0;
    ctx.rock(x, z, sc, { block: sc > 0.9 });
  }
  // 쓰러진 흑요석 기둥 마디 5개
  [[9.5, 10.5, 0.9], [-10.8, -0.5, 0.4], [11.2, -2.2, 1.7], [-9.6, -17.5, 0.2], [8.6, -20.5, 1.1]].forEach(([bx, bz, ry]) => {
    const by = ctx.groundH(bx, bz);
    K.cyl(1.05, 1.15, 2.6, 10, 0x32202c, { x: bx, y: by + 0.95, z: bz, rz: Math.PI / 2, ry, c0: 0x120c14, c1: 0x4c2a32 });
    blockers.push({ x: bx, z: bz, r: 1.5 });
  });

  /* ---------- 협곡 바닥의 검은 첨탑 실루엣 ---------- */
  [[-27, -18, 6, 15], [26, -22, 7, 18], [-30, 6, 5, 12], [31, 4, 6, 14], [-18, -36, 8, 20], [18, -38, 7, 17], [0, -44, 9, 22], [-34, -34, 7, 16], [34, -32, 8, 19]].forEach(([sx, sz, w, hgt]) => {
    K.prism(w, w * 0.3, hgt, 0x241622, { x: sx, y: -9 + hgt / 2, z: sz, ry: rnd() * 1.4, c0: 0x0e0a12, c1: 0x4a2428 });
  });

  /* ---------- 동적 훅: 불길 · 연기 · 화로 ---------- */
  ctx.hooks.update = (dt, t) => {
    const fl = 0.86 + 0.10 * Math.sin(t * 8.3) + 0.05 * Math.sin(t * 15.7);
    fOuter.scale.set(0.94 + 0.08 * Math.sin(t * 6.1), (0.92 + 0.12 * Math.sin(t * 7.3)) * fl, 0.94 + 0.08 * Math.cos(t * 5.3));
    fMid.scale.set(0.92 + 0.09 * Math.sin(t * 7.7 + 1), (0.9 + 0.14 * Math.sin(t * 8.9 + 0.6)) * fl, 0.92);
    fCore.scale.set(0.9 + 0.1 * Math.sin(t * 9.1 + 2), (0.88 + 0.16 * Math.sin(t * 10.3)) * fl, 0.9);
    fOuter.rotation.y = t * 0.9; fMid.rotation.y = -t * 1.3; fCore.rotation.y = t * 1.7;
    fOuter.material.opacity = 0.16 + 0.10 * fl; fMid.material.opacity = 0.26 + 0.12 * fl; fCore.material.opacity = 0.5 + 0.16 * fl;
    fGlowIn.material.opacity = 0.42 + 0.16 * fl;
    fGlow.material.opacity = 0.46 + 0.14 * fl;
    fGlow.scale.set(24 + 2 * fl, 30 + 3 * fl, 1);
    if (fLight2) fLight2.intensity = 28 + 16 * fl;
    for (const b of braziers) {
      const bf = 0.8 + 0.2 * Math.sin(t * 9 + b.ph);
      b.f.scale.set(1, bf, 1); b.f.rotation.y = t * 2 + b.ph;
    }
    for (const s of smokes) {
      const p = (t * 0.06 + s.ph) % 1;
      s.sp.position.y = FY + 7 + p * 26;
      s.sp.position.x = Math.sin(p * 5.2 + s.ph * 9) * (2.2 + p * 5) + s.drift * p * 4;
      s.sp.position.z = AZ + Math.cos(p * 3.4 + s.ph * 5) * (1.4 + p * 3);
      const size = 9 + p * 20;
      s.sp.scale.set(size * 1.25, size * 0.8, 1);
      s.sp.material.opacity = 0.34 * Math.sin(Math.PI * Math.min(1, p * 1.15));
    }
  };
  ctx.hooks.beforeFinal = null;
  return null;
}
