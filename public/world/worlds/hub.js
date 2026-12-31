// Nook v6 — 廣 · 중앙 광장
// 잔잔한 거울 물 위 돌 제단 · 반원형으로 우뚝 선 다섯 거대 석조 문 (木 火 土 金 水)
// 내 팔자에 보완해야 하는 오행의 문만 따뜻한 바닐라 골드(#fbecb1) 빛으로 은은하게 발광
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, smoothstep, fbm } from './util.js';

const WATER_Y = 0.0;
const MAP_R = 34;
const START = { x: 0, z: 10.9 };
const CAMP = { x: 4.7, z: 10.3 };
const ISL_R = 16.6, PLAZA_Y = 0.92;
const ALTAR = { x: 0, z: 1.4, r: 2.6 };
const GATE_R = 13.9, ARC_CZ = 0.7;
const GATE_EL = ['wood', 'fire', 'earth', 'metal', 'water'];
const GATE_HAN = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
const GATE_SUB = { wood: '봄 거목의 계곡', fire: '여름 밤 절벽 신전', earth: '황금 사암 유적', metal: '가을 구름 위 종루', water: '겨울 밤 바다' };
const GATE_T = [-30, -15, 0, 15, 30];   // 도 (가운데 土 기준 반원)
const ISLETS = [[-24, -3, 3.4, 2.6], [25, -5, 3.6, 2.4], [-11, -26, 4.2, 2.8], [12, -28, 4.4, 3.0], [2, -42, 7, 4.5], [-36, -14, 4, 2.2], [36, -12, 4.2, 2.4], [0, 26, 5.2, 2.4], [-22, 15, 3.4, 2.0], [22, 17, 3.6, 2.1]];

function gatePos(i) {
  const t = GATE_T[i] * Math.PI / 180;
  return { x: Math.sin(t) * GATE_R, z: ARC_CZ - Math.cos(t) * GATE_R, t: t };
}

function terrainBase(x, z) {
  const r = Math.hypot(x, z);
  let h = PLAZA_Y * (1 - smoothstep(ISL_R - 0.2, ISL_R + 2.2, r)) - 2.4 * smoothstep(ISL_R + 1.0, ISL_R + 4.4, r);
  const outer = smoothstep(ISL_R - 5.0, ISL_R - 0.6, r);
  h += outer * 0.42 * (fbm(x * 0.22 + 3.1, z * 0.22 + 7.7) - 0.32);
  for (let i = 0; i < ISLETS.length; i++) {
    const ix = ISLETS[i][0], iz = ISLETS[i][1], ir = ISLETS[i][2], ih = ISLETS[i][3];
    const d = Math.hypot(x - ix, z - iz);
    if (d < ir * 1.7) {
      const bump = ih * (1 - smoothstep(ir * 0.3, ir, d)) - 2.3 * smoothstep(ir, ir * 1.6, d);
      if (bump > h) h = bump;
    }
  }
  return h;
}
function isWaterAt(x, z) { return terrainBase(x, z) < WATER_Y - 0.06; }
function depthOK(x, z) { return terrainBase(x, z) < WATER_Y - 0.75; }
function surface(x, z) {
  const r = Math.hypot(x, z);
  return r < ISL_R - 2.2 ? 'stone' : 'snow';
}

function terrainColor(x, z, h, out, P, H) {
  const { fbm } = H;
  const r = Math.hypot(x, z);
  if (h < WATER_Y - 0.02) {
    const dd = clamp((WATER_Y - h) / 2.6, 0, 1);
    out.setRGB(lerp(P.bedShallow[0], P.bedDeep[0], dd), lerp(P.bedShallow[1], P.bedDeep[1], dd), lerp(P.bedShallow[2], P.bedDeep[2], dd), THREE.SRGBColorSpace);
    return;
  }
  const patch = fbm(x * 0.17 + 11.3, z * 0.17 + 4.7);
  const fine = fbm(x * 0.55 + 3.3, z * 0.55 + 8.1);
  // 묵직한 다크 포레스트 그린 (#111e14 ~ #1f2f24)
  const c1 = new THREE.Color().setRGB(P.base[0], P.base[1], P.base[2], THREE.SRGBColorSpace);
  const c2 = new THREE.Color().setRGB(P.crest[0], P.crest[1], P.crest[2], THREE.SRGBColorSpace);
  out.copy(c1).lerp(c2, clamp(patch * 1.15 + (fine - 0.5) * 0.3, 0, 1));
  // 광장 돌바닥 (안쪽 원)
  const stoneM = 1 - smoothstep(ISL_R - 5.6, ISL_R - 2.8, r);
  if (stoneM > 0) {
    const s1 = new THREE.Color().setRGB(P.stone[0], P.stone[1], P.stone[2], THREE.SRGBColorSpace);
    const s2 = new THREE.Color().setRGB(P.stoneShade[0], P.stoneShade[1], P.stoneShade[2], THREE.SRGBColorSpace);
    const t = clamp(0.5 + (patch - 0.5) * 0.8 + (fine - 0.5) * 0.4, 0, 1);
    s1.lerp(s2, t);
    out.lerp(s1, stoneM);
  }
  // 물가 젖은 띠
  const wet = smoothstep(0.42, 0.0, h - WATER_Y) * smoothstep(-0.02, 0.22, h);
  if (wet > 0) { c2.setRGB(P.wet[0], P.wet[1], P.wet[2], THREE.SRGBColorSpace); out.lerp(c2, wet * 0.6); }
  // 급경사 암석
  const e = 0.5;
  const gx = (terrainBase(x + e, z) - terrainBase(x - e, z)) / (2 * e);
  const gz = (terrainBase(x, z + e) - terrainBase(x, z - e)) / (2 * e);
  const rock = smoothstep(0.55, 1.05, Math.hypot(gx, gz));
  if (rock > 0) { c2.setRGB(P.rock[0], P.rock[1], P.rock[2], THREE.SRGBColorSpace); out.lerp(c2, rock * 0.78); }
  const rim = smoothstep(ISL_R + 0.2, ISL_R + 1.6, r);
  if (rim > 0) { c2.setRGB(P.rim[0], P.rim[1], P.rim[2], THREE.SRGBColorSpace); out.lerp(c2, rim * 0.45); }
}

function weakElement() {
  try {
    const NS = window.NookSaju;
    if (!NS) return null;
    const p = NS.getProfile();
    if (!p) return null;
    const res = NS.sajuFromProfile(p);
    return res ? res.primary : null;
  } catch (e) { return null; }
}
const EL_TO = { '목': 'wood', '화': 'fire', '토': 'earth', '금': 'metal', '수': 'water' };

export const map = {
  el: 'hub', waterY: WATER_Y, mapR: MAP_R, maxSlope: 1.25,
  start: START, facing: Math.PI, camp: CAMP,
  cam: { yaw: 0.0, pitch: 0.045, dist: 11.4, lift: 3.15, height: 2.15, fov: 60 },
  terrainBase, groundExtra: null, walkExtra: null, isWaterAt, depthOK, surface, terrainColor,
  sdGLSL: `float sdFn(vec2 p) { return 16.6 - length(p); }`,
  waterPlane: { w: 520, h: 520, x: 0, z: -70 },
  mistSpots: [[-12, 4, 32, 5], [13, 2, 30, 4.6], [0, -8, 36, 5.4], [22, -18, 28, 5], [-24, -14, 26, 4.8]],
  flowers: { count: 1000, size: 0.07, seed: 3131, ring: [ISL_R - 2.8, ISL_R + 2.2], palette: [[0.95, 0.96, 1.0], [0.90, 0.94, 1.0], [1.0, 0.96, 0.82], [0.92, 0.96, 0.90]] },
  portals: GATE_EL.map(function (el, i) {
    const gp = gatePos(i);
    return { el: el, x: gp.x, z: gp.z, r: 2.05, label: GATE_HAN[el] + ' · ' + GATE_SUB[el] };
  }),
};

function hanSprite(char, colorStr, big) {
  const c = document.createElement('canvas'); c.width = 192; c.height = 192;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = (big ? '500 142px ' : '300 128px ') + '"Noto Serif KR","Hahmlet","Nanum Myeongjo",Georgia,serif';
  g.shadowColor = colorStr; g.shadowBlur = big ? 34 : 12;
  g.fillStyle = colorStr;
  g.fillText(char, 96, 104);
  g.fillText(char, 96, 104);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  return sp;
}

export function build(ctx) {
  const { kit: K, blockers, rnd, helpers: H, glowSprite, light, scene, hooks } = ctx;
  const WEAK = weakElement();
  const GLOW_EL = WEAK ? EL_TO[WEAK] : null;

  /* ---------- 중앙 돌 제단 (잔잔한 거울 물 접시) ---------- */
  const AY = terrainBase(ALTAR.x, ALTAR.z);
  K.cyl(ALTAR.r + 0.55, ALTAR.r + 1.05, 0.34, 44, 0x2a3448, { x: ALTAR.x, y: AY + 0.15, z: ALTAR.z, c0: 0x121a28, c1: 0x3a4a66 });
  K.cyl(ALTAR.r, ALTAR.r, 0.38, 44, 0x33405a, { x: ALTAR.x, y: AY + 0.50, z: ALTAR.z, c0: 0x18222f, c1: 0x4a5c7a });
  K.cyl(ALTAR.r - 0.7, ALTAR.r - 0.7, 0.12, 40, 0x40506c, { x: ALTAR.x, y: AY + 0.74, z: ALTAR.z, c0: 0x223044, c1: 0x5d7192 });
  // 남쪽 계단 3단
  for (let s = 0; s < 3; s++) {
    K.box(3.2 - s * 0.5, 0.2, 1.0, 0x2f3b52, { x: ALTAR.x, y: AY + 0.08 + s * 0.24, z: ALTAR.z + ALTAR.r + 0.2 + s * 0.72, c0: 0x18222f, c1: 0x4a5c7a });
  }
  // 거울 물 접시
  const basin = new THREE.Mesh(new THREE.CircleGeometry(ALTAR.r - 0.86, 48), new THREE.MeshBasicMaterial({ color: 0x16284e }));
  basin.rotation.x = -Math.PI / 2; basin.position.set(ALTAR.x, AY + 0.805, ALTAR.z); basin.renderOrder = 1;
  scene.add(basin);
  const basin2 = new THREE.Mesh(new THREE.CircleGeometry(ALTAR.r - 1.5, 48), new THREE.MeshBasicMaterial({ color: 0x2c4a80, transparent: true, opacity: 0.55, depthWrite: false }));
  basin2.rotation.x = -Math.PI / 2; basin2.position.set(ALTAR.x, AY + 0.81, ALTAR.z); basin2.renderOrder = 2;
  scene.add(basin2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xbcd8ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(ALTAR.r - 1.02, ALTAR.r - 0.86, 56), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(ALTAR.x, AY + 0.82, ALTAR.z); ring.renderOrder = 3;
  scene.add(ring);
  const altarOrb = glowSprite(ALTAR.x, AY + 2.9, ALTAR.z, 2.4, 2.4, 0xfbecb1, 0.55);
  const altarCore = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), new THREE.MeshBasicMaterial({ color: 0xfff3cf }));
  altarCore.position.set(ALTAR.x, AY + 2.9, ALTAR.z); scene.add(altarCore);
  light(ALTAR.x, AY + 2.6, ALTAR.z, 0xfbecb1, 2.4, 11);
  blockers.push({ x: ALTAR.x, z: ALTAR.z, r: ALTAR.r - 0.15 });

  /* ---------- 다섯 거대 석조 문 (반원) ---------- */
  GATE_EL.forEach(function (el, i) {
    const gp = gatePos(i);
    const gy = terrainBase(gp.x, gp.z);
    const ry = gp.t + Math.PI;
    const isGlow = el === GLOW_EL;
    const c = Math.cos(ry), s = Math.sin(ry);
    function wx(lx, lz) { return gp.x + lx * c + lz * s; }
    function wz(lx, lz) { return gp.z - lx * s + lz * c; }

    // 계단 · 기단
    K.box(5.2, 0.22, 4.2, 0x2b364a, { x: gp.x, y: gy + 0.08, z: gp.z, ry: ry, c0: 0x121a28, c1: 0x3a4a66 });
    K.box(4.3, 0.5, 3.0, 0x35425a, { x: gp.x, y: gy + 0.38, z: gp.z, ry: ry, c0: 0x161f2e, c1: 0x46587a });
    // 두 기둥 (높이 ~9.6m)
    for (const sd of [-1, 1]) {
      const px = wx(sd * 1.24, 0), pz = wz(sd * 1.24, 0);
      K.box(1.12, 0.9, 1.9, 0x3a4862, { x: px, y: gy + 1.0, z: pz, ry: ry, c0: 0x18222f, c1: 0x4c5f80 });
      K.prism(0.92, 0.70, 9.4, 0x46567a, { x: px, y: gy + 6.1, z: pz, ry: ry, c0: 0x1a2536, c1: 0x5b7094 });
      K.box(1.16, 0.5, 1.8, 0x3f4e6a, { x: px, y: gy + 11.0, z: pz, ry: ry, c0: 0x1c2838, c1: 0x54688a });
      blockers.push({ x: px, z: pz, r: 0.66 });
      // 안쪽 면의 세로 빛줄기 슬릿
      K.slit(0.18, 8.0, isGlow ? 0xfbecb1 : 0x2a4a74, { x: wx(sd * 0.74, 0.45), y: gy + 5.9, z: wz(sd * 0.74, 0.45), ry: ry });
    }
    // 상인방 + 관석
    K.box(4.2, 1.6, 1.7, 0x3c4b68, { x: gp.x, y: gy + 12.05, z: gp.z, ry: ry, c0: 0x18222f, c1: 0x54688a });
    K.box(3.2, 0.7, 1.4, 0x47587a, { x: gp.x, y: gy + 13.2, z: gp.z, ry: ry, c0: 0x1f2c40, c1: 0x62799e });
    K.box(1.4, 0.55, 1.1, 0x3c4b68, { x: gp.x, y: gy + 13.83, z: gp.z, ry: ry, c0: 0x1c2838, c1: 0x54688a });

    // 문 안쪽 빛 (보완 오행 문만 바닐라 골드로 활짝)
    if (isGlow) {
      K.slit(1.35, 9.2, 0x7e6b34, { x: wx(0, 0.0), y: gy + 6.1, z: wz(0, 0.0), ry: ry });
      K.slit(0.75, 48, 0x84703a, { x: gp.x, y: gy + 24, z: gp.z, ry: ry });
      K.slit(1.6, 30, 0x2c2610, { x: gp.x, y: gy + 15, z: gp.z, ry: ry });
      glowSprite(wx(0, 0.4), gy + 6.2, wz(0, 0.4), 11, 16, 0xfbecb1, 0.56);
      glowSprite(gp.x, gy + 0.6, gp.z, 12, 3.2, 0xfbecb1, 0.36);
      light(wx(0, 0.8), gy + 3.6, wz(0, 0.8), 0xfbecb1, 6.5, 22);
    } else {
      K.slit(1.25, 8.4, 0x162a44, { x: wx(0, 0.0), y: gy + 5.9, z: wz(0, 0.0), ry: ry });
    }
    // 문 위 한자 표식
    const sp = hanSprite(GATE_HAN[el], isGlow ? 'rgba(251,236,177,.98)' : 'rgba(190,210,235,.62)', isGlow);
    sp.position.set(wx(0, 0.45), gy + 7.4, wz(0, 0.45));
    sp.scale.set(isGlow ? 2.6 : 2.0, isGlow ? 2.6 : 2.0, 1);
    sp.renderOrder = 4;
    scene.add(sp);
  });

  /* ---------- 광장 돌 난간 기둥 · 등불 ---------- */
  const lampAngles = [54, 78, 102, 126, 150, 174, -174, -150, -126, -102, -78, -54];  // 문이 서 있는 북쪽 호는 비워 둔다
  lampAngles.forEach(function (deg, k) {
    const a = deg * Math.PI / 180;
    const r = 9.8;
    const x = Math.sin(a) * r, z = 0.7 - Math.cos(a) * r;
    const y = terrainBase(x, z);
    K.cyl(0.34, 0.46, 1.5, 8, 0x35425a, { x: x, y: y + 0.75, z: z, c0: 0x18222f, c1: 0x4a5c7a });
    K.box(0.9, 0.22, 0.9, 0x3f4e6a, { x: x, y: y + 1.6, z: z, c0: 0x1c2838, c1: 0x54688a });
    glowSprite(x, y + 2.0, z, 1.7, 1.7, 0xfbecb1, 0.75);
    if (k % 3 === 0) light(x, y + 2.0, z, 0xfbecb1, 1.4, 7);
    blockers.push({ x: x, z: z, r: 0.42 });
  });

  /* ---------- 물가 바위 · 섬 소나무 (어두운 실루엣) ---------- */
  for (let a = 0; a < 360; a += 9) {
    if (a > 118 && a < 242) continue;      // 남쪽 시작 길은 비워 둔다
    const deg = a > 180 ? a - 360 : a;
    if (GATE_T.some(function (g) { return Math.abs(deg - g) < 7.5; })) continue;
    const rad = (deg + (rnd() - 0.5) * 5) * Math.PI / 180;
    const r = ISL_R - 0.5 + rnd() * 1.9;
    const x = Math.sin(rad) * r, z = -(Math.cos(rad)) * r;
    if (z < -2 && Math.abs(x) < 10 && rnd() < 0.5) continue;
    ctx.rock(x, z, 0.45 + rnd() * 0.7, { block: false, lift: 0.14 });
  }
  ISLETS.forEach(function (isl) {
    const [ix, iz, ir] = isl;
    for (let k = 0; k < 4; k++) {
      const a = rnd() * 6.283, rr = rnd() * ir * 0.45;
      const px = ix + Math.cos(a) * rr, pz = iz + Math.sin(a) * rr;
      if (terrainBase(px, pz) > 0.35) ctx.pine(px, pz, 1.0 + rnd() * 0.7);
    }
  });

  /* ---------- 동적 훅: 제단 빛 · 물결 반짝임 ---------- */
  hooks.update = function (dt, t) {
    altarOrb.position.y = AY + 2.9 + Math.sin(t * 0.9) * 0.14;
    altarCore.position.y = AY + 2.9 + Math.sin(t * 0.9) * 0.14;
    ring.scale.setScalar(1 + Math.sin(t * 1.25) * 0.025);
    ringMat.opacity = 0.22 + 0.14 * Math.sin(t * 1.7);
    basin2.material.opacity = 0.4 + 0.2 * Math.sin(t * 0.8);
    if (altarOrb.material) altarOrb.material.opacity = 0.48 + 0.12 * Math.sin(t * 1.6);
  };
  return null;
}
