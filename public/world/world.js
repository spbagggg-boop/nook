// Nook — 3D free-walk world (水 · 겨울 밤 호수)
// Arise × SKY visual overhaul: smooth snow basin, arch island with stepping stones,
// east lookout hill, west reeds, north pine clearing with lanterns.
// three.js primitives + procedural Canvas textures/shaders only. No external assets, no CDN.
import * as THREE from './vendor/three.module.js';
const NookSaju = window.NookSaju;   // public/saju-data.js — 2D·3D 공용 사주·포인트·물고기 저장

/* ------------------------------------------------------------------ */
/* room params                                                         */
/* ------------------------------------------------------------------ */
const qs = new URLSearchParams(location.search);
const DEBUG = qs.has('debug');   // verification handle (window.__nook) only with ?debug
const ELS = ['water', 'wood', 'fire', 'earth', 'metal'];
const EL = ELS.includes(qs.get('el')) ? qs.get('el') : 'water';
const HAN = { water: '水', wood: '木', fire: '火', earth: '土', metal: '金' };
const ROOM_KO = { water: '수', wood: '목', fire: '화', earth: '토', metal: '금' };
const ROOM_SUB = { water: '겨울 밤 호수', wood: '봄 숲', fire: '여름 밤', earth: '황금 들판', metal: '가을 갈대밭' };
const EL_ORDER = ['wood', 'fire', 'earth', 'metal', 'water'];
document.getElementById('han').textContent = HAN[EL];
document.getElementById('introHan').textContent = HAN[EL];
document.getElementById('introSub').textContent = ROOM_SUB[EL];
document.title = `Nook — ${HAN[EL]} · ${ROOM_SUB[EL]}`;
document.body.dataset.el = EL;
(function stampRoom() {
  const ld = document.querySelector('#loader span'); if (ld) ld.textContent = HAN[EL];
  const cvs = document.getElementById('stage'); if (cvs) cvs.setAttribute('aria-label', `${HAN[EL]} · ${ROOM_SUB[EL]}`);
  const b2d = document.getElementById('btn2d'); if (b2d) b2d.href = `../?classic=1&room=${EL}`;
  const gl2d = document.getElementById('gl2d'); if (gl2d) gl2d.href = `../?classic=1&room=${EL}`;
  const md = document.querySelector('meta[name="description"]'); if (md) md.content = `Nook — ${HAN[EL]} · ${ROOM_SUB[EL]}`;
})();

/* ------------------------------------------------------------------ */
/* 오행별 3D 테마 — 같은 지형·엔진 위에서 다섯 계절을 완전히 다른 빛으로      */
/* ------------------------------------------------------------------ */
const THEMES = {
  water: {
    bg: '#070d22', exposure: 1.12,
    fog: { color: 0x2f5aa8, density: 0.0036 },
    light: { hemiSky: 0xa9c2ff, hemiGround: 0x3d5290, hemiInt: 2.15, dirColor: 0xdbe6ff, dirInt: 2.35, dirPos: [-26, 62, -70], fillColor: 0x9db8ff, fillInt: 0.85, fillPos: [22, 34, 46], ambColor: 0x4a63a8, ambInt: 0.85 },
    sky: { zenith: [0.008, 0.020, 0.070], upper: [0.030, 0.070, 0.205], mid: [0.070, 0.155, 0.385], horizon: [0.215, 0.365, 0.66], below: [0.075, 0.14, 0.34], glow: [0.22, 0.40, 0.72], glowAmt: 0.38, star: 1.0, aurora: 0.80, aurA: [0.10, 0.92, 0.64], aurB: [0.24, 0.78, 1.0], aurC: [0.58, 0.40, 1.0] },
    orb: { tex: 'crescent', color: 0xffffff, opacity: 0.97, pos: [-30, 72, -210], scale: 52 },
    cloud: { shade: [36, 60, 120], shadeA: 0.55, lit: [214, 236, 255], litA: 0.96, tint: 0xffffff, op: 1.08,
      extra: [[1, -52, 12, -168, 66, 12, 0.46, 3.2], [2, 46, 13, -172, 60, 11, 0.40, 2.8]] },
    rays: { color: 0xcfe0ff, op: 1.0, pos: [33, 34, -118] },
    mist: { color: 0xcfe1ff, op: 0.95 },
    terrain: { bedDeep: [0.02, 0.07, 0.22], bedShallow: [0.08, 0.20, 0.44], base: [0.74, 0.84, 0.99], shade: [0.30, 0.44, 0.80], crest: [0.88, 0.93, 1.0], wet: [0.26, 0.40, 0.70], rock: [0.20, 0.27, 0.48], trail: [0.56, 0.70, 0.95], rim: [0.22, 0.34, 0.64] },
    water: { deep: [0.015, 0.050, 0.19], shallow: [0.050, 0.155, 0.40], skyA: [0.060, 0.13, 0.32], skyB: [0.17, 0.30, 0.60], flowA: [0.30, 0.66, 1.0], flowB: [0.36, 0.92, 0.74], flowBase: 0.03, flowAmt: 0.09, edge: [0.55, 0.72, 0.96], edgeAmt: 0.34, mistEdge: [0.35, 0.52, 0.84], moon: [0.56, 0.72, 1.0], moonAmt: 0.20, moonDir: [-30, -210], glint: [0.86, 0.93, 1.0], pool: [1.0, 0.62, 0.24], fresMix: 0.55 },
    rock: { body: [0.20, 0.27, 0.50], top: [0.84, 0.91, 1.0], topSn: [0.28, 0.64] },
    pine: { trunk: 0x18203c, tier: 0x16365a, cap: 0xd6e6ff, tip: 0xe6efff },
    reed: { stem: 0xa89272, head: 0x7e6a4c },
    arch: { base: [0.36, 0.45, 0.68], seam: [0.12, 0.17, 0.36], top: [0.93, 0.96, 1.0], cap: [0.32, 0.40, 0.64], glow: 0xbfd6ff },
    rim: 0x8fb6ff,
    flowers: null,
    particles: [
      { count: 380, boxW: 46, boxH: 16, sizeMin: 0.028, sizeMax: 0.070, opacity: 0.95, spMin: 0.30, spMax: 0.62, color: [0.80, 0.88, 1.0], mode: 'fall', twinkle: 0, wind: 0.12, name: 'snowFine' },
      { count: 44, boxW: 34, boxH: 12, sizeMin: 0.16, sizeMax: 0.46, opacity: 0.30, spMin: 0.06, spMax: 0.16, color: [0.80, 0.88, 1.0], mode: 'fall', twinkle: 0, wind: 0.06, name: 'snowBokeh' }
    ],
    fireBoost: 1.0, props: ['lotus', 'mistfall'], resonance: false
  },
  wood: {
    bg: '#08243f', exposure: 1.05,
    fog: { color: 0x63b8e0, density: 0.0024 },
    light: { hemiSky: 0xcdefff, hemiGround: 0x1f5a52, hemiInt: 1.95, dirColor: 0xfff3cf, dirInt: 2.55, dirPos: [20, 56, 26], fillColor: 0x8fd8ff, fillInt: 0.55, fillPos: [-26, 30, -36], ambColor: 0x2f6470, ambInt: 0.62 },
    sky: { zenith: [0.030, 0.105, 0.220], upper: [0.055, 0.235, 0.480], mid: [0.150, 0.470, 0.760], horizon: [0.580, 0.880, 0.970], below: [0.110, 0.330, 0.420], glow: [0.640, 0.930, 1.0], glowAmt: 0.58, star: 0.04, aurora: 0.0, aurA: [0.5, 0.95, 0.9], aurB: [0.7, 0.9, 1.0], aurC: [1.0, 0.9, 0.7] },
    orb: { tex: 'sun', color: 0xfff8dc, opacity: 0.95, pos: [36, 60, -205], scale: 86 },
    cloud: { shade: [34, 110, 172], shadeA: 0.55, lit: [236, 252, 255], litA: 0.99, tint: 0xffffff, op: 1.18,
      extra: [[0, -58, 15, -148, 72, 24, 0.98, 2.8], [1, 44, 12, -140, 80, 25, 1.0, 3.2], [2, -8, 19, -162, 56, 18, 0.86, 2.4], [0, 96, 16, -152, 64, 22, 0.94, 3.0], [1, -104, 16, -150, 62, 21, 0.92, 2.6]] },
    rays: { color: 0xe2f6ff, op: 1.42, pos: [26, 42, -122] },
    mist: { color: 0xdff6ff, op: 0.72 },
    terrain: { bedDeep: [0.02, 0.10, 0.16], bedShallow: [0.05, 0.30, 0.34], base: [0.145, 0.375, 0.315], shade: [0.050, 0.175, 0.215], crest: [0.36, 0.68, 0.44], wet: [0.24, 0.48, 0.36], rock: [0.21, 0.33, 0.34], trail: [0.58, 0.80, 0.62], rim: [0.06, 0.26, 0.32] },
    water: { deep: [0.012, 0.16, 0.24], shallow: [0.045, 0.46, 0.52], skyA: [0.08, 0.36, 0.56], skyB: [0.58, 0.90, 0.98], flowA: [0.80, 1.0, 0.92], flowB: [1.0, 0.96, 0.78], flowBase: 0.02, flowAmt: 0.07, edge: [0.93, 0.99, 1.0], edgeAmt: 0.55, mistEdge: [0.80, 0.96, 1.0], moon: [1.0, 0.95, 0.74], moonAmt: 0.28, moonDir: [36, -205], glint: [1.0, 1.0, 0.92], pool: [1.0, 0.86, 0.48], fresMix: 0.58 },
    rock: { body: [0.24, 0.36, 0.34], top: [0.56, 0.84, 0.52], topSn: [0.30, 0.66] },
    pine: { trunk: 0x4a3a26, tier: 0x1c6a4c, cap: 0xffc2da, tip: 0xffe0ec },
    reed: { stem: 0x4f9a58, head: 0xbfe884 },
    arch: { base: [0.30, 0.44, 0.40], seam: [0.10, 0.20, 0.18], top: [0.60, 0.86, 0.52], cap: [0.24, 0.38, 0.34], glow: 0xe8fbff },
    rim: 0xdff4ff,
    flowers: { count: 1900, seed: 4242, size: 0.18, palette: [[0.957, 0.973, 1.0], [1.0, 0.92, 0.42], [1.0, 0.98, 0.82], [1.0, 0.72, 0.84]] },
    particles: [
      { count: 240, boxW: 46, boxH: 16, sizeMin: 0.045, sizeMax: 0.115, opacity: 0.95, spMin: 0.24, spMax: 0.52, color: [1.0, 0.76, 0.86], mode: 'fall', twinkle: 0, wind: 0.36, blend: 'normal', name: 'petal' },
      { count: 130, boxW: 44, boxH: 14, sizeMin: 0.035, sizeMax: 0.085, opacity: 0.85, spMin: 0.22, spMax: 0.48, color: [0.78, 0.95, 0.66], mode: 'fall', twinkle: 0, wind: 0.30, blend: 'normal', name: 'leaf' },
      { count: 36, boxW: 36, boxH: 12, sizeMin: 0.18, sizeMax: 0.50, opacity: 0.24, spMin: 0.05, spMax: 0.14, color: [1.0, 0.92, 0.96], mode: 'fall', twinkle: 0, wind: 0.12, name: 'petalBokeh' }
    ],
    fireBoost: 1.0, props: ['flowers'], resonance: false
  },
  fire: {
    bg: '#140a22', exposure: 1.10,
    fog: { color: 0x7a2f58, density: 0.0026 },
    light: { hemiSky: 0xff9e6a, hemiGround: 0x3a1c36, hemiInt: 1.85, dirColor: 0xff9a55, dirInt: 2.15, dirPos: [-28, 26, 24], fillColor: 0x9a4a8a, fillInt: 0.6, fillPos: [26, 26, -30], ambColor: 0x4a2a5a, ambInt: 0.62 },
    sky: { zenith: [0.055, 0.045, 0.185], upper: [0.190, 0.095, 0.380], mid: [0.560, 0.170, 0.340], horizon: [1.0, 0.470, 0.260], below: [0.330, 0.115, 0.230], glow: [1.0, 0.580, 0.300], glowAmt: 0.68, star: 0.62, aurora: 0.0, aurA: [1.0, 0.6, 0.4], aurB: [0.9, 0.5, 0.7], aurC: [0.6, 0.4, 0.9] },
    orb: { tex: 'sun', color: 0xff7d44, opacity: 0.97, pos: [16, 10, -215], scale: 70 },
    cloud: { shade: [84, 28, 82], shadeA: 0.58, lit: [255, 150, 112], litA: 0.92, tint: 0xffd8c4, op: 1.05,
      extra: [[1, -60, 10, -160, 70, 14, 0.55, 3.0], [2, 52, 11, -164, 64, 13, 0.52, 2.7]] },
    rays: { color: 0xffa868, op: 0.95, pos: [16, 22, -130] },
    mist: { color: 0xffb08a, op: 0.72 },
    terrain: { bedDeep: [0.045, 0.020, 0.055], bedShallow: [0.24, 0.090, 0.110], base: [0.360, 0.190, 0.150], shade: [0.130, 0.065, 0.115], crest: [0.900, 0.480, 0.230], wet: [0.300, 0.130, 0.130], rock: [0.290, 0.130, 0.140], trail: [0.640, 0.380, 0.220], rim: [0.110, 0.055, 0.150] },
    water: { deep: [0.070, 0.028, 0.095], shallow: [0.310, 0.120, 0.150], skyA: [0.230, 0.095, 0.270], skyB: [1.0, 0.450, 0.270], flowA: [1.0, 0.55, 0.34], flowB: [0.95, 0.42, 0.62], flowBase: 0.03, flowAmt: 0.10, edge: [1.0, 0.66, 0.42], edgeAmt: 0.32, mistEdge: [0.95, 0.58, 0.42], moon: [1.0, 0.58, 0.30], moonAmt: 0.46, moonDir: [16, -215], glint: [1.0, 0.86, 0.62], pool: [1.0, 0.62, 0.28], fresMix: 0.58 },
    rock: { body: [0.32, 0.15, 0.17], top: [0.98, 0.60, 0.36], topSn: [0.34, 0.70] },
    pine: { trunk: 0x24152c, tier: 0x2e1c40, cap: 0xc4603e, tip: 0xf79a64 },
    reed: { stem: 0xb07a45, head: 0xe0a04e },
    arch: { base: [0.45, 0.22, 0.22], seam: [0.18, 0.07, 0.09], top: [0.98, 0.58, 0.36], cap: [0.34, 0.16, 0.18], glow: 0xffa868 },
    rim: 0xffc09a,
    flowers: { count: 1000, seed: 9191, size: 0.17, palette: [[1.0, 0.34, 0.28], [1.0, 0.56, 0.34], [1.0, 0.86, 0.55], [1.0, 0.72, 0.52]] },
    particles: [
      { count: 110, boxW: 44, boxH: 10, sizeMin: 0.07, sizeMax: 0.22, opacity: 0.95, spMin: 0.05, spMax: 0.22, color: [1.0, 0.86, 0.46], mode: 'rise', twinkle: 1, wind: 0.05, name: 'firefly' },
      { count: 90, boxW: 40, boxH: 11, sizeMin: 0.03, sizeMax: 0.07, opacity: 0.85, spMin: 0.15, spMax: 0.42, color: [1.0, 0.62, 0.3], mode: 'rise', twinkle: 0.6, wind: 0.04, name: 'spark' },
      { count: 30, boxW: 36, boxH: 10, sizeMin: 0.18, sizeMax: 0.5, opacity: 0.20, spMin: 0.04, spMax: 0.1, color: [1.0, 0.62, 0.36], mode: 'rise', twinkle: 1, wind: 0.02, name: 'fireBokeh' }
    ],
    fireBoost: 1.32, props: ['lanterns', 'flowers'], resonance: false
  },
  earth: {
    bg: '#1c1208', exposure: 1.06,
    fog: { color: 0xc98838, density: 0.0026 },
    light: { hemiSky: 0xffdfa4, hemiGround: 0x6a4a22, hemiInt: 2.0, dirColor: 0xffc066, dirInt: 2.4, dirPos: [22, 28, 30], fillColor: 0xff9a5a, fillInt: 0.55, fillPos: [-26, 28, -34], ambColor: 0x6a4a26, ambInt: 0.6 },
    sky: { zenith: [0.070, 0.115, 0.260], upper: [0.280, 0.220, 0.400], mid: [0.800, 0.450, 0.200], horizon: [1.0, 0.800, 0.380], below: [0.380, 0.220, 0.110], glow: [1.0, 0.760, 0.360], glowAmt: 0.66, star: 0.10, aurora: 0.0, aurA: [1, 0.9, 0.6], aurB: [1, 0.8, 0.5], aurC: [1, 0.7, 0.5] },
    orb: { tex: 'sun', color: 0xffd888, opacity: 0.97, pos: [30, 20, -205], scale: 78 },
    cloud: { shade: [128, 60, 34], shadeA: 0.56, lit: [255, 228, 176], litA: 0.95, tint: 0xfff0d8, op: 1.05,
      extra: [[0, -56, 13, -150, 68, 20, 0.9, 2.8], [1, 48, 12, -146, 72, 20, 0.94, 3.1]] },
    rays: { color: 0xffd888, op: 1.3, pos: [34, 30, -118] },
    mist: { color: 0xffdca8, op: 0.72 },
    terrain: { bedDeep: [0.07, 0.035, 0.02], bedShallow: [0.28, 0.14, 0.055], base: [0.600, 0.440, 0.170], shade: [0.220, 0.145, 0.085], crest: [1.0, 0.80, 0.36], wet: [0.42, 0.28, 0.13], rock: [0.42, 0.30, 0.19], trail: [0.86, 0.70, 0.40], rim: [0.210, 0.140, 0.100] },
    water: { deep: [0.120, 0.060, 0.030], shallow: [0.480, 0.280, 0.090], skyA: [0.420, 0.260, 0.130], skyB: [1.0, 0.800, 0.420], flowA: [1.0, 0.86, 0.52], flowB: [1.0, 0.66, 0.34], flowBase: 0.025, flowAmt: 0.09, edge: [1.0, 0.90, 0.64], edgeAmt: 0.4, mistEdge: [0.95, 0.82, 0.54], moon: [1.0, 0.82, 0.46], moonAmt: 0.42, moonDir: [30, -205], glint: [1.0, 0.95, 0.76], pool: [1.0, 0.72, 0.32], fresMix: 0.55 },
    rock: { body: [0.44, 0.32, 0.20], top: [0.98, 0.84, 0.52], topSn: [0.32, 0.68] },
    pine: { trunk: 0x3e2e1a, tier: 0x4a5024, cap: 0xd8bc5c, tip: 0xf4da8c },
    reed: { stem: 0xc99a44, head: 0xf2cc6a },
    arch: { base: [0.50, 0.38, 0.22], seam: [0.24, 0.16, 0.08], top: [0.98, 0.84, 0.54], cap: [0.42, 0.30, 0.18], glow: 0xffdc96 },
    rim: 0xffe0b0,
    flowers: { count: 1700, seed: 7373, size: 0.18, palette: [[1.0, 0.90, 0.48], [1.0, 0.76, 0.30], [1.0, 0.98, 0.86], [0.95, 0.80, 0.36]] },
    particles: [
      { count: 210, boxW: 46, boxH: 12, sizeMin: 0.035, sizeMax: 0.09, opacity: 0.9, spMin: 0.06, spMax: 0.18, color: [1.0, 0.90, 0.58], mode: 'drift', twinkle: 0.35, wind: 0.14, name: 'pollen' },
      { count: 40, boxW: 36, boxH: 12, sizeMin: 0.16, sizeMax: 0.45, opacity: 0.26, spMin: 0.03, spMax: 0.09, color: [1.0, 0.86, 0.55], mode: 'drift', twinkle: 0.5, wind: 0.08, name: 'pollenBokeh' },
      { count: 60, boxW: 44, boxH: 14, sizeMin: 0.05, sizeMax: 0.12, opacity: 0.8, spMin: 0.2, spMax: 0.45, color: [1.0, 0.72, 0.32], mode: 'fall', twinkle: 0, wind: 0.26, blend: 'normal', name: 'dryLeaf' }
    ],
    fireBoost: 1.0, props: ['flowers'], resonance: false
  },
  metal: {
    bg: '#0c1420', exposure: 1.06,
    fog: { color: 0x9fc0d8, density: 0.0024 },
    light: { hemiSky: 0xe6f2ff, hemiGround: 0x44606e, hemiInt: 2.0, dirColor: 0xeef4ff, dirInt: 2.45, dirPos: [12, 46, 30], fillColor: 0xbfd8f0, fillInt: 0.6, fillPos: [-28, 30, -34], ambColor: 0x506478, ambInt: 0.62 },
    sky: { zenith: [0.045, 0.090, 0.185], upper: [0.115, 0.260, 0.430], mid: [0.360, 0.580, 0.740], horizon: [0.930, 0.900, 0.800], below: [0.150, 0.230, 0.320], glow: [0.980, 0.940, 0.800], glowAmt: 0.52, star: 0.18, aurora: 0.0, aurA: [0.8, 0.9, 1], aurB: [1, 0.95, 0.85], aurC: [0.9, 0.9, 1] },
    orb: { tex: 'sun', color: 0xf2f5ff, opacity: 0.92, pos: [28, 40, -205], scale: 70 },
    cloud: { shade: [44, 70, 102], shadeA: 0.55, lit: [240, 247, 255], litA: 0.98, tint: 0xffffff, op: 1.08,
      extra: [[0, -54, 14, -152, 68, 20, 0.9, 2.8], [2, 50, 13, -150, 64, 18, 0.86, 3.0]] },
    rays: { color: 0xeaf2ff, op: 1.05, pos: [30, 42, -120] },
    mist: { color: 0xe2eefc, op: 0.72 },
    terrain: { bedDeep: [0.030, 0.070, 0.130], bedShallow: [0.120, 0.220, 0.320], base: [0.360, 0.440, 0.430], shade: [0.100, 0.165, 0.230], crest: [0.840, 0.880, 0.860], wet: [0.240, 0.310, 0.380], rock: [0.400, 0.440, 0.500], trail: [0.820, 0.800, 0.690], rim: [0.120, 0.185, 0.270] },
    water: { deep: [0.030, 0.070, 0.150], shallow: [0.110, 0.220, 0.330], skyA: [0.180, 0.320, 0.470], skyB: [0.850, 0.920, 0.970], flowA: [0.95, 0.97, 1.0], flowB: [1.0, 0.92, 0.74], flowBase: 0.02, flowAmt: 0.07, edge: [0.95, 0.98, 1.0], edgeAmt: 0.48, mistEdge: [0.90, 0.95, 1.0], moon: [0.98, 0.99, 1.0], moonAmt: 0.32, moonDir: [28, -205], glint: [1.0, 1.0, 1.0], pool: [1.0, 0.86, 0.50], fresMix: 0.62 },
    rock: { body: [0.42, 0.46, 0.52], top: [0.94, 0.96, 0.98], topSn: [0.32, 0.68] },
    pine: { trunk: 0x2c3640, tier: 0x27495a, cap: 0xcfe0e8, tip: 0xe8f0f4 },
    reed: { stem: 0xc8cec6, head: 0xf6f2e2 },
    arch: { base: [0.46, 0.50, 0.58], seam: [0.18, 0.22, 0.30], top: [0.93, 0.95, 0.98], cap: [0.40, 0.44, 0.52], glow: 0xf6f2e0 },
    rim: 0xeaf0ff,
    flowers: { count: 1000, seed: 5151, size: 0.17, palette: [[0.96, 0.98, 1.0], [0.92, 0.94, 0.86], [1.0, 1.0, 0.95], [1.0, 0.92, 0.72]] },
    particles: [
      { count: 220, boxW: 46, boxH: 16, sizeMin: 0.035, sizeMax: 0.09, opacity: 0.9, spMin: 0.22, spMax: 0.5, color: [0.94, 0.96, 1.0], mode: 'fall', twinkle: 0.3, wind: 0.28, name: 'silverSeed' },
      { count: 40, boxW: 36, boxH: 12, sizeMin: 0.16, sizeMax: 0.46, opacity: 0.26, spMin: 0.05, spMax: 0.14, color: [0.95, 0.96, 1.0], mode: 'fall', twinkle: 0.4, wind: 0.12, name: 'silverBokeh' },
      { count: 70, boxW: 44, boxH: 14, sizeMin: 0.05, sizeMax: 0.12, opacity: 0.8, spMin: 0.22, spMax: 0.46, color: [0.92, 0.92, 0.88], mode: 'fall', twinkle: 0, wind: 0.24, blend: 'normal', name: 'silverLeaf' }
    ],
    fireBoost: 1.0, props: ['flowers', 'resonance'], resonance: true
  }
};
const TH = THEMES[EL];
const _wv = (a) => new THREE.Vector3(a[0], a[1], a[2]);
(function stampThemeColor() { const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.content = TH.bg; })();

/* ------------------------------------------------------------------ */
/* math helpers                                                        */
/* ------------------------------------------------------------------ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const shortAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261231);
function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7 + 17.13) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, z) {
  return vnoise(x, z) * 0.55 + vnoise(x * 2.03 + 5.2, z * 2.03 + 1.3) * 0.3 + vnoise(x * 4.1 + 9.7, z * 4.1 + 8.1) * 0.15;
}
// periodic value noise for tileable canvas textures
function pnoise(x, y, per) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = (n, p) => ((n % p) + p) % p;
  const h = (ix, iy) => hash2(w(ix, per) + 0.137, w(iy, per) + 0.713);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}

/* ------------------------------------------------------------------ */
/* map: wide winter-lake basin (radius ~36 m, server clamps ±40)       */
/* ------------------------------------------------------------------ */
const WATER_Y = -0.35;
const MAP_R = 36.0;
const LAKE = { cx: 0, cz: -9.5, rx: 19.0, rz: 14.5 };
const ISLE = { x: 3.6, z: -12.9 };          // arch island (ellipse normalised by 1.32 / 1.14)
const HILL = { x: 25.4, z: -6.0, h: 7.4 };  // east lookout hill
const CAMP = { x: 0.0, z: -27.4 };          // north pine clearing
const START = { x: 0.0, z: 9.4 };

// signed distance to lake ellipse (approx metres, >0 = land). Wobble makes the shore organic.
function lakeSD(x, z) {
  const nx = x / LAKE.rx, nz = (z - LAKE.cz) / LAKE.rz;
  const e = Math.hypot(nx, nz);
  const a = Math.atan2(nz, nx);
  const wob = 1.0 + 0.055 * Math.sin(a * 3 + 0.7) + 0.04 * Math.sin(a * 5 - 1.3) + 0.025 * Math.sin(a * 8 + 2.4);
  return (e - wob) * 17.0;
}
function shorePoint(theta, k) {
  const a = theta;
  const wob = (1.0 + 0.055 * Math.sin(a * 3 + 0.7) + 0.04 * Math.sin(a * 5 - 1.3) + 0.025 * Math.sin(a * 8 + 2.4)) * (k || 1.0);
  return { x: LAKE.rx * wob * Math.cos(a), z: LAKE.cz + LAKE.rz * wob * Math.sin(a) };
}
function islandId(x, z) {
  return Math.hypot((x - ISLE.x) / 1.32, (z - ISLE.z) / 1.14);
}
function hillId(x, z) {
  return Math.hypot(x - HILL.x, (z - HILL.z) / 1.25);
}
function campD2(x, z) {
  const dx = x - CAMP.x, dz = z - CAMP.z;
  return dx * dx + dz * dz;
}

function terrainBase(x, z) {
  const sd = lakeSD(x, z);
  const r = Math.hypot(x, z);
  let h;
  if (sd < 0) {
    // lake bed
    const depth = smoothstep(0, 5.5, -sd);
    h = -0.55 - 1.55 * depth * (0.78 + 0.42 * fbm(x * 0.15 + 1.0, z * 0.15 + 2.0));
  } else {
    // land: shore → gentle snowfield rising away from the lake
    const rise = smoothstep(0, 15, sd);
    h = -0.20 + 0.38 * smoothstep(0, 2.4, sd) + 1.55 * rise * rise * (0.55 + 0.6 * fbm(x * 0.06 + 3.1, z * 0.06 + 7.7));
    h += 0.22 * (fbm(x * 0.21 + 1.7, z * 0.21 + 4.2) - 0.5) * smoothstep(0.3, 2.4, sd);
  }
  // arch island mound
  const id = islandId(x, z);
  if (id < 7.0) {
    h += 3.95 * Math.exp(-Math.pow(id / 3.45, 2.4)) * (0.94 + 0.10 * fbm(x * 0.5 + 2.0, z * 0.5 + 5.0));
  }
  // east lookout hill
  const eh = hillId(x, z);
  if (eh < 22) {
    h += HILL.h * Math.exp(-Math.pow(eh / 7.6, 2.2)) * (0.96 + 0.07 * fbm(x * 0.3, z * 0.3 + 3.0));
  }
  // outer rim hills enclosing the basin (low rise + soft far hills, horizon stays open)
  const rim = smoothstep(31.0, 36.5, r);
  h += rim * rim * (3.6 + 1.6 * fbm(x * 0.06 + 5.0, z * 0.06 + 2.0));
  const outer = smoothstep(40, 70, r);
  h += outer * (1.6 + 1.6 * fbm(x * 0.045 + 1.0, z * 0.045 + 6.0));
  // flat start clearing (south shore)
  const sp = Math.exp(-((x - START.x) * (x - START.x) + (z - (START.z - 0.4)) * (z - (START.z - 0.4))) / 40.0);
  h = lerp(h, 0.08, sp * 0.82);
  // flat north camp clearing
  const cp = Math.exp(-campD2(x, z) / 17.0);
  h = lerp(h, 1.05, cp * 0.88);
  return h;
}

/* ---- stepping-stone paths across the lake --------------------------------
 *  path 1: south shore → arch island (existing)
 *  path 2: arch island north side → north shore (pine clearing / campfire side)
 *  Together with the lake-ring walking trail this makes one full loop.        */
const STONE_HALF = 0.86;
function makeStonePath(A, C, B, N) {
  const out = [];
  let acc = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    const x = u * u * A.x + 2 * u * t * C.x + t * t * B.x;
    const z = u * u * A.z + 2 * u * t * C.z + t * t * B.z;
    if (i > 0) acc += Math.hypot(x - out[i - 1].x, z - out[i - 1].z);
    out.push({ x, z, s: acc });
  }
  return out;
}
const STONE_PATH = makeStonePath({ x: 0.7, z: 5.8 }, { x: 1.35, z: -2.4 }, { x: 3.4, z: -9.6 }, 30);
const STONE_PATH2 = makeStonePath({ x: 3.3, z: -16.3 }, { x: 3.16, z: -20.5 }, { x: 0.7, z: -24.7 }, 26);
const STONE_PATHS = [STONE_PATH, STONE_PATH2];
function stoneInfo(x, z) {
  let best = 1e9, bs = 0;
  for (let pi = 0; pi < STONE_PATHS.length; pi++) {
    const path = STONE_PATHS[pi];
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      const abx = b.x - a.x, abz = b.z - a.z;
      const len2 = abx * abx + abz * abz;
      let t = ((x - a.x) * abx + (z - a.z) * abz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = a.x + abx * t, pz = a.z + abz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < best) { best = d; bs = a.s + (b.s - a.s) * t; }
    }
  }
  return { d: best, s: bs };
}
function stoneTopY(s) {
  return WATER_Y + 0.17 + 0.03 * Math.sin(s * 0.85);
}

/* ---- blockers (large rocks, pillars, campfire) -------------------- */
const blockers = [];
function isBlocked(x, z) {
  for (let i = 0; i < blockers.length; i++) {
    const b = blockers[i];
    const dx = x - b.x, dz = z - b.z;
    if (dx * dx + dz * dz < b.r * b.r) return true;
  }
  return false;
}

function groundH(x, z) {
  const h = terrainBase(x, z);
  const si = stoneInfo(x, z);
  if (si.d < STONE_HALF && h < stoneTopY(si.s) + 0.35) return Math.max(h, stoneTopY(si.s));
  return h;
}
function isWalkable(x, z) {
  if (Math.hypot(x, z) > MAP_R) return false;
  const si = stoneInfo(x, z);
  if (si.d < STONE_HALF - 0.04) return true;              // stepping-stone corridor
  const h = terrainBase(x, z);
  if (h < WATER_Y + 0.07) return false;                   // deep water
  const e = 0.55;
  const gx = (terrainBase(x + e, z) - terrainBase(x - e, z)) / (2 * e);
  const gz = (terrainBase(x, z + e) - terrainBase(x, z - e)) / (2 * e);
  if (Math.hypot(gx, gz) > 1.28) return false;            // too steep (small cushion around knolls)
  if (isBlocked(x, z)) return false;
  return true;
}
function surfaceAt(x, z) {
  const si = stoneInfo(x, z);
  if (si.d < STONE_HALF) return 'stone';
  if (islandId(x, z) < 3.05) return 'stone';
  const top = Math.max(HILL.h * Math.exp(-Math.pow(hillId(x, z) / 7.6, 2.2)), 0);
  if (top > 3.4) return 'stone';                          // lookout hilltop = icy rock
  return 'snow';
}
function isWaterAt(x, z) {
  return terrainBase(x, z) < WATER_Y - 0.05 && stoneInfo(x, z).d > STONE_HALF && islandId(x, z) > 3.4;
}
// nearest open-water point walking from (x,z) toward the lake centre
function waterPointNear(x, z, extra) {
  let px = x, pz = z;
  for (let i = 0; i < 60; i++) {
    if (isWaterAt(px, pz) && lakeSD(px, pz) < -1.6) break;
    const dx = LAKE.cx - px, dz = LAKE.cz - pz;
    const d = Math.hypot(dx, dz) || 1;
    px += dx / d * 0.6; pz += dz / d * 0.6;
  }
  if (extra) {
    const dx = LAKE.cx - px, dz = LAKE.cz - pz;
    const d = Math.hypot(dx, dz) || 1;
    px += dx / d * extra; pz += dz / d * extra;
  }
  return { x: px, z: pz };
}

/* ------------------------------------------------------------------ */
/* renderer / scene / camera                                           */
/* ------------------------------------------------------------------ */
const canvas = document.getElementById('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  // no WebGL2 (old browser / blocked GPU): show a readable notice with the 2D room link
  showGlNote('이 기기에서는 3D 호수를 열 수 없어.', true);
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = TH.exposure;

/* context loss (mobile GPU memory pressure / tab switch): pause cleanly, tell the user, recover */
let glLostTimer = 0;
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  showGlNote('화면을 다시 그리고 있어…', false);
  clearTimeout(glLostTimer);
  glLostTimer = setTimeout(() => {
    if (document.body.classList.contains('ctxlost')) showGlNote('화면이 잠시 멈췄어. 다시 불러와 줄래?', true);
  }, 7000);
}, false);
canvas.addEventListener('webglcontextrestored', () => {
  clearTimeout(glLostTimer);
  document.body.classList.remove('ctxlost');
  if (!document.body.classList.contains('glfail')) document.getElementById('glNote').hidden = true;
}, false);

const scene = new THREE.Scene();
const FOG_COLOR = new THREE.Color(TH.fog.color);
const FOG_DENSITY = TH.fog.density;
scene.fog = new THREE.FogExp2(FOG_COLOR.getHex(), FOG_DENSITY);
const FOG_LIN = FOG_COLOR.clone();
const FOG_HEX_CSS = '#' + FOG_COLOR.getHexString();
document.documentElement.style.setProperty('--room-fog', FOG_HEX_CSS);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 700);

/* lighting: per-element soft pastel hemisphere + key + fill (no pitch-black shadow sides) */
const LT = TH.light;
scene.add(new THREE.HemisphereLight(LT.hemiSky, LT.hemiGround, LT.hemiInt));
const moonLight = new THREE.DirectionalLight(LT.dirColor, LT.dirInt);
moonLight.position.set(LT.dirPos[0], LT.dirPos[1], LT.dirPos[2]);
scene.add(moonLight);
const fillLight = new THREE.DirectionalLight(LT.fillColor, LT.fillInt);
fillLight.position.set(LT.fillPos[0], LT.fillPos[1], LT.fillPos[2]);
scene.add(fillLight);
scene.add(new THREE.AmbientLight(LT.ambColor, LT.ambInt));

/* ------------------------------------------------------------------ */
/* canvas textures                                                     */
/* ------------------------------------------------------------------ */
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGlowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.55)') {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.25, mid);
  grd.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}
const glowTex = makeGlowTexture();

function makeSoftDotTexture() {
  const c = makeCanvas(64, 64);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return canvasTex(c);
}

/* soft crescents moon with layered halo */
function makeMoonTexture() {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  // outer atmosphere halo (2 layers)
  let grd = g.createRadialGradient(256, 256, 20, 256, 256, 256);
  grd.addColorStop(0, 'rgba(150,185,255,0.34)');
  grd.addColorStop(0.25, 'rgba(120,160,250,0.16)');
  grd.addColorStop(0.55, 'rgba(100,140,240,0.06)');
  grd.addColorStop(1, 'rgba(90,130,240,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  grd = g.createRadialGradient(256, 256, 30, 256, 256, 150);
  grd.addColorStop(0, 'rgba(215,230,255,0.42)');
  grd.addColorStop(0.4, 'rgba(170,200,255,0.16)');
  grd.addColorStop(1, 'rgba(140,175,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);

  // crescent from two arcs: outer circle at (256,256) r=74, inner cut circle at (286,236) r=68
  function crescentPath() {
    g.beginPath();
    const R = 74, cx = 256, cy = 256;
    const cx2 = 288, cy2 = 234, r2 = 68;
    const d = Math.hypot(cx2 - cx, cy2 - cy);
    const a = (R * R - r2 * r2 + d * d) / (2 * d);
    const hh = Math.sqrt(Math.max(0, R * R - a * a));
    const ux = (cx2 - cx) / d, uy = (cy2 - cy) / d;
    const px = cx + a * ux, py = cy + a * uy;
    const p1x = px - hh * uy, p1y = py + hh * ux;
    const p2x = px + hh * uy, p2y = py - hh * ux;
    const a1 = Math.atan2(p1y - cy, p1x - cx);
    const a2 = Math.atan2(p2y - cy, p2x - cx);
    const a3 = Math.atan2(p2y - cy2, p2x - cx2);
    const a4 = Math.atan2(p1y - cy2, p1x - cx2);
    g.arc(cx, cy, R, a1, a2, false);
    g.arc(cx2, cy2, r2, a3, a4, true);
    g.closePath();
  }
  g.save();
  g.shadowColor = 'rgba(190,215,255,0.95)';
  g.shadowBlur = 34;
  crescentPath();
  grd = g.createLinearGradient(190, 190, 300, 320);
  grd.addColorStop(0, '#ffffff');
  grd.addColorStop(0.55, '#eef4ff');
  grd.addColorStop(1, '#c8dcff');
  g.fillStyle = grd;
  g.fill();
  g.restore();
  // subtle craters clipped to the crescent
  g.save();
  crescentPath(); g.clip();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 9; i++) {
    const rr = mulberry32(90 + i);
    const x = 196 + rr() * 96, y = 196 + rr() * 116, rad = 5 + rr() * 11;
    const cg = g.createRadialGradient(x, y, 0, x, y, rad);
    cg.addColorStop(0, 'rgba(150,178,225,0.28)');
    cg.addColorStop(1, 'rgba(150,178,225,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill();
  }
  g.restore();
  const t = canvasTex(c);
  return t;
}

/* soft sun / moon disc with layered halo (non-water rooms) */
function makeSunTexture() {
  const S = 512, c = makeCanvas(S, S), g = c.getContext('2d');
  let grd = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.09, 'rgba(255,255,255,0.98)');
  grd.addColorStop(0.16, 'rgba(255,255,255,0.72)');
  grd.addColorStop(0.30, 'rgba(255,255,255,0.30)');
  grd.addColorStop(0.58, 'rgba(255,255,255,0.09)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  grd = g.createRadialGradient(256, 256, 0, 256, 256, 160);
  grd.addColorStop(0, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  return canvasTex(c);
}

/* watercolour puffy cloud sprite */
function makeCloudTexture(seed, shade, shadeA, lit, litA) {
  const W = 512, H = 256;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const rr = mulberry32(seed);
  const puffs = [];
  const n = 18 + Math.floor(rr() * 8);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const env = Math.sin(t * Math.PI);
    const px = W * 0.16 + t * W * 0.68 + (rr() - 0.5) * W * 0.06;
    const py = H * 0.64 - env * H * 0.30 * (0.35 + 0.65 * rr()) - H * 0.02;
    const pr = W * (0.050 + 0.070 * rr()) * (0.55 + 0.65 * env);
    puffs.push({ px, py, pr });
  }
  const sa = shade || [52, 74, 132], saa = shadeA === undefined ? 0.50 : shadeA;
  const la = lit || [236, 243, 255], laa = litA === undefined ? 0.90 : litA;
  const rgba = (a, k) => `rgba(${a[0]},${a[1]},${a[2]},${(k).toFixed(3)})`;
  // soft under-shade first
  for (const p of puffs) {
    const grd = g.createRadialGradient(p.px, p.py + p.pr * 0.42, p.pr * 0.1, p.px, p.py + p.pr * 0.42, p.pr * 1.05);
    grd.addColorStop(0, rgba(sa, saa));
    grd.addColorStop(0.55, rgba(sa, saa * 0.44));
    grd.addColorStop(1, rgba(sa, 0));
    g.fillStyle = grd; g.beginPath(); g.arc(p.px, p.py + p.pr * 0.42, p.pr * 1.05, 0, 6.283); g.fill();
  }
  // lit tops
  for (const p of puffs) {
    const lx = p.px - p.pr * 0.10, ly = p.py - p.pr * 0.14;
    const grd = g.createRadialGradient(lx, ly, p.pr * 0.04, lx, ly, p.pr * 0.96);
    grd.addColorStop(0, rgba(la, laa));
    grd.addColorStop(0.42, rgba(la, laa * 0.58));
    grd.addColorStop(1, rgba(la, 0));
    g.fillStyle = grd; g.beginPath(); g.arc(lx, ly, p.pr * 0.96, 0, 6.283); g.fill();
  }
  // crisp back-lit rim along the upper edge of each puff
  for (const p of puffs) {
    const rx = p.px + p.pr * 0.06, ry = p.py - p.pr * 0.10;
    const grd = g.createRadialGradient(rx, ry, p.pr * 0.64, rx, ry, p.pr * 1.02);
    grd.addColorStop(0, rgba(la, 0));
    grd.addColorStop(0.70, rgba(la, laa * 0.30));
    grd.addColorStop(0.90, rgba(la, laa * 0.80));
    grd.addColorStop(1, rgba(la, 0));
    g.fillStyle = grd; g.beginPath(); g.arc(rx, ry, p.pr * 1.02, 0, 6.283); g.fill();
  }
  return canvasTex(c);
}

/* soft light shaft texture (image data) */
function makeRayTexture() {
  const W = 96, H = 384;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const vf = (0.22 + 0.78 * Math.exp(-v * 3.6)) * Math.pow(1 - v, 0.85);
    for (let x = 0; x < W; x++) {
      const u = (x / (W - 1)) * 2 - 1;
      const hf = Math.exp(-u * u * 3.4) * (0.72 + 0.28 * Math.sin(u * 9.0 + 1.2));
      const a = clamp(vf * hf, 0, 1);
      const k = (y * W + x) * 4;
      img.data[k] = 255; img.data[k + 1] = 255; img.data[k + 2] = 255; img.data[k + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = canvasTex(c);
  return t;
}

/* tileable velvet snow grain (map + bump) */
function makeSnowTexture() {
  const S = 256;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = 0.58 * pnoise(x / 32, y / 32, 8) + 0.28 * pnoise(x / 16, y / 16, 16) + 0.14 * pnoise(x / 8, y / 8, 32);
      let val = 0.845 + 0.15 * n;
      const sp = hash2(x * 1.37 + 0.11, y * 1.91 + 0.23);
      if (sp > 0.9965) val = 1.0;
      const q = Math.round(clamp(val, 0, 1) * 255);
      const k = (y * S + x) * 4;
      img.data[k] = q; img.data[k + 1] = q; img.data[k + 2] = q; img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = canvasTex(c, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(20, 20);
  return t;
}

function makeShadowTexture() {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}

function makeRingTexture() {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(200,225,255,0)');
  grd.addColorStop(0.52, 'rgba(200,225,255,0)');
  grd.addColorStop(0.70, 'rgba(214,234,255,0.9)');
  grd.addColorStop(0.84, 'rgba(190,220,255,0.32)');
  grd.addColorStop(1, 'rgba(180,210,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}

const shadowTex = makeShadowTexture();
const ringTex = makeRingTexture();
const snowTex = makeSnowTexture();

/* ------------------------------------------------------------------ */
/* sky (gradient + stars + soft aurora + horizon glow)                 */
/* ------------------------------------------------------------------ */
const SK = TH.sky;
const skyUniforms = {
  uTime: { value: 0 },
  uZenith: { value: _wv(SK.zenith) }, uUpper: { value: _wv(SK.upper) }, uMid: { value: _wv(SK.mid) },
  uHorizon: { value: _wv(SK.horizon) }, uBelow: { value: _wv(SK.below) }, uGlow: { value: _wv(SK.glow) },
  uGlowAmt: { value: SK.glowAmt }, uStarAmt: { value: SK.star }, uAuroraAmt: { value: SK.aurora },
  uAurA: { value: _wv(SK.aurA) }, uAurB: { value: _wv(SK.aurB) }, uAurC: { value: _wv(SK.aurC) }
};
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  vertexShader: /* glsl */`
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    precision highp float;
    uniform float uTime;
    uniform vec3 uZenith, uUpper, uMid, uHorizon, uBelow, uGlow, uAurA, uAurB, uAurC;
    uniform float uGlowAmt, uStarAmt, uAuroraAmt;
    varying vec3 vDir;

    vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm2(vec2 p) {
      return vnoise(p) * 0.52 + vnoise(p * 2.07 + 5.2) * 0.28 + vnoise(p * 4.3 + 1.7) * 0.20;
    }

    void main() {
      vec3 d = normalize(vDir);
      float y = clamp(d.y, -1.0, 1.0);
      vec2 uv = vec2(atan(d.z, d.x), asin(y));
      vec2 dxz = normalize(d.xz + vec2(1e-5));

      // per-element sky gradient
      vec3 zenith = srgb(uZenith);
      vec3 upper  = srgb(uUpper);
      vec3 mid    = srgb(uMid);
      vec3 horizon= srgb(uHorizon);
      vec3 col = mix(horizon, mid, smoothstep(0.0, 0.17, y));
      col = mix(col, upper, smoothstep(0.13, 0.44, y));
      col = mix(col, zenith, smoothstep(0.40, 0.95, y));
      if (y < 0.0) col = mix(horizon, srgb(uBelow), smoothstep(0.0, -0.28, y));
      // soft horizon glow band
      col += srgb(uGlow) * exp(-pow(y / 0.085, 2.0)) * uGlowAmt;

      // fine stars (two scales, soft twinkle)
      {
        vec2 sg = uv * vec2(70.0, 46.0);
        vec2 cell = floor(sg);
        vec2 f = fract(sg) - 0.5;
        float rnd = hash21(cell);
        vec2 off = (vec2(rnd, hash21(cell + 17.3)) - 0.5) * 0.6;
        float star = smoothstep(0.13, 0.0, length(f - off)) * step(0.72, rnd);
        float tw = 0.55 + 0.45 * sin(uTime * (0.5 + rnd * 1.8) + rnd * 40.0);
        col += vec3(0.80, 0.88, 1.0) * star * tw * 0.85 * smoothstep(0.02, 0.14, y) * uStarAmt;
      }
      {
        vec2 sg2 = uv * vec2(23.0, 15.0);
        vec2 cell2 = floor(sg2);
        vec2 f2 = fract(sg2) - 0.5;
        float r2 = hash21(cell2 + 5.7);
        vec2 off2 = (vec2(r2, hash21(cell2 + 3.1)) - 0.5) * 0.55;
        float star2 = smoothstep(0.055, 0.0, length(f2 - off2)) * step(0.80, r2);
        float tw2 = 0.6 + 0.4 * sin(uTime * (0.8 + r2 * 1.5) + r2 * 30.0);
        col += vec3(0.86, 0.92, 1.0) * star2 * tw2 * 1.7 * smoothstep(0.03, 0.16, y) * uStarAmt;
      }

      // aurora — thin translucent emerald / cyan / lavender curtain ribbons, strongest to the north
      float north = 0.35 + 0.65 * smoothstep(0.55, -0.7, dxz.y);
      if (y > 0.02 && north > 0.25) {
        vec3 aurC = vec3(0.0);
        float q = dxz.x * 1.0 + dxz.y * 0.35;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float base = 0.095 + fi * 0.098
            + 0.038 * sin(dxz.x * 2.1 + dxz.y * 1.3 + fi * 2.3 + uTime * 0.022)
            + 0.018 * sin(dxz.x * 4.7 - dxz.y * 3.6 + fi * 1.1 - uTime * 0.035);
          float w = 0.013 + 0.005 * fi + 0.004 * sin(dxz.x * 2.8 + fi * 1.9 + uTime * 0.02);
          float band = exp(-pow((y - base) / w, 2.0));
          if (band > 0.01) {
            float s1 = vnoise(vec2(q * 1.7 + fi * 13.7 + sin(uTime * 0.04 + fi) * 0.5, uTime * 0.03 + fi * 0.7));
            float streak = 0.22 + 0.78 * smoothstep(0.18, 0.62, s1);
            float th1 = vnoise(vec2(q * 64.0 + fi * 17.3, uTime * 0.06 + fi * 3.0));
            float th2 = vnoise(vec2(q * 19.0 - fi * 5.1, uTime * 0.04 + 1.7));
            float threads = 0.42 + 0.58 * (0.55 * th1 + 0.45 * th2);
            float wave = 0.65 + 0.35 * sin(dxz.x * 2.2 + dxz.y * 1.6 + uTime * 0.09 + fi * 1.7);
            float m = band * streak * threads * wave;
            float hc = 0.5 + 0.5 * sin(q * 2.3 + fi * 2.7 + 0.6);
            vec3 cc = mix(srgb(uAurA), srgb(uAurB), smoothstep(0.15, 0.65, hc));
            cc = mix(cc, srgb(uAurC), smoothstep(0.60, 0.95, hc) * 0.85);
            aurC += cc * m * (0.85 + 0.15 * fi);
          }
        }
        col += aurC * uAuroraAmt * north;
      }

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 48, 30), skyMat);
sky.name = 'sky';
sky.frustumCulled = false;
sky.renderOrder = -10;
scene.add(sky);

/* ------------------------------------------------------------------ */
/* distant mountain ranges — 3 smooth ridged silhouettes, vertex-shaped */
/* ------------------------------------------------------------------ */
{
  const ridgeGLSL = /* glsl */`
    float ridged(float a) {
      float v = 0.0;
      v += 0.50 * (1.0 - abs(sin(a * 6.0 + 1.2)));
      v += 0.30 * (1.0 - abs(sin(a * 13.0 + 0.4)));
      v += 0.18 * (1.0 - abs(sin(a * 29.0 + 2.3)));
      v += 0.10 * (1.0 - abs(sin(a * 61.0 + 0.7)));
      return v / 1.08;
    }
  `;
  const layers = [
    { R: 300, phase: 0.35, base: 2.0, amp: 10.0, colTop: [0.065, 0.125, 0.29], colBot: [0.05, 0.10, 0.24], fogMix: 0.18 },
    { R: 312, phase: 1.9, base: 4.0, amp: 21.0, colTop: [0.085, 0.155, 0.34], colBot: [0.065, 0.125, 0.29], fogMix: 0.42 },
    { R: 324, phase: 3.6, base: 6.0, amp: 31.0, colTop: [0.11, 0.19, 0.40], colBot: [0.085, 0.155, 0.34], fogMix: 0.66 },
  ];
  for (const L of layers) {
    const geo = new THREE.CylinderGeometry(L.R, L.R, 1, 180, 1, true);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, fog: false,
      uniforms: {
        uFog: { value: FOG_LIN.clone() },
        uPhase: { value: L.phase }, uBase: { value: L.base }, uAmp: { value: L.amp },
        uColTop: { value: new THREE.Color().setRGB(L.colTop[0], L.colTop[1], L.colTop[2], THREE.SRGBColorSpace) },
        uColBot: { value: new THREE.Color().setRGB(L.colBot[0], L.colBot[1], L.colBot[2], THREE.SRGBColorSpace) },
        uFogMix: { value: L.fogMix }
      },
      vertexShader: /* glsl */`
        uniform float uPhase; uniform float uBase; uniform float uAmp;
        varying float vRidge; varying float vWy;
        ${ridgeGLSL}
        void main() {
          float a = uv.x * 6.2831853;
          float ridge = uBase + uAmp * ridged(a + uPhase);
          float wy = mix(-30.0, ridge, uv.y);
          vRidge = ridge; vWy = wy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, wy, position.z, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform vec3 uFog; uniform vec3 uColTop; uniform vec3 uColBot; uniform float uFogMix;
        varying float vRidge; varying float vWy;
        void main() {
          float d = vRidge - vWy;
          vec3 col = mix(uColTop, uColBot, smoothstep(0.0, 22.0, d));
          col = mix(col, uFog, uFogMix);
          float crest = smoothstep(4.2, 0.0, d);
          col = mix(col, col + vec3(0.05, 0.075, 0.13), crest * 0.75);
          col = mix(col, uFog, smoothstep(9.0, 0.0, vWy) * 0.30);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.name = 'mountains';
    ring.frustumCulled = false;
    ring.renderOrder = -8;
    scene.add(ring);
  }
}

/* crescent moon / sun disc sprite */
const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: TH.orb.tex === 'crescent' ? makeMoonTexture() : makeSunTexture(),
  color: TH.orb.color, transparent: true, depthWrite: false, fog: false,
  blending: THREE.AdditiveBlending, opacity: TH.orb.opacity
}));
moonSprite.name = 'moon';
moonSprite.position.set(TH.orb.pos[0], TH.orb.pos[1], TH.orb.pos[2]);
moonSprite.scale.set(TH.orb.scale, TH.orb.scale, 1);
moonSprite.renderOrder = -7;
scene.add(moonSprite);

/* ------------------------------------------------------------------ */
/* clouds (soft watercolour billboards)                                */
/* ------------------------------------------------------------------ */
const cloudTexA = makeCloudTexture(11, TH.cloud.shade, TH.cloud.shadeA, TH.cloud.lit, TH.cloud.litA);
const cloudTexB = makeCloudTexture(23, TH.cloud.shade, TH.cloud.shadeA, TH.cloud.lit, TH.cloud.litA);
const cloudTexC = makeCloudTexture(37, TH.cloud.shade, TH.cloud.shadeA, TH.cloud.lit, TH.cloud.litA);
const cloudList = [];
function addCloud(tex, x, y, z, w, h, opacity, drift) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: Math.min(1, opacity * TH.cloud.op), color: TH.cloud.tint }));
  sp.name = 'cloud';
  sp.position.set(x, y, z);
  sp.scale.set(w, h, 1);
  sp.renderOrder = -4;
  scene.add(sp);
  cloudList.push({ sp, x0: x, ph: rnd() * 6.28, amp: drift, drift: 0.008 + rnd() * 0.010 });
}
// hero cumulus under which the light shafts pour (upper right of the view)
addCloud(cloudTexA, 22, 35, -122, 46, 24, 0.96, 2.4);
addCloud(cloudTexB, -66, 30, -132, 50, 24, 0.88, 3.0);
addCloud(cloudTexC, -12, 46, -148, 32, 15, 0.66, 2.0);
// low drifting bank near the horizon (thin and faint so it never reads as hills)
addCloud(cloudTexB, 72, 16, -152, 54, 9, 0.40, 3.6);
addCloud(cloudTexA, -22, 14, -162, 58, 8, 0.34, 3.0);
addCloud(cloudTexC, 8, 12, -168, 44, 6, 0.26, 2.6);
// theme extras (e.g. wood's sea of white cumulus, earth's sunset bank)
for (const e of (TH.cloud.extra || [])) {
  const tex = e[0] === 0 ? cloudTexA : (e[0] === 1 ? cloudTexB : cloudTexC);
  addCloud(tex, e[1], e[2], e[3], e[4], e[5], e[6], e[7]);
}
function updateClouds(t) {
  for (const c of cloudList) {
    const x = c.x0 + t * c.drift + Math.sin(t * 0.018 + c.ph) * c.amp;
    c.sp.position.x = ((x + 220) % 440) - 220;
  }
}

/* ------------------------------------------------------------------ */
/* god rays pouring from the hero cloud down toward the lake           */
/* ------------------------------------------------------------------ */
const rayTex = makeRayTexture();
const rayGroup = new THREE.Group();
rayGroup.position.set(TH.rays.pos[0], TH.rays.pos[1], TH.rays.pos[2]);
const rays = [];
[[-16, 10, 85, -0.50, 0.06, 0.20], [-8, 13, 92, -0.42, 0.02, 0.24], [0, 15, 96, -0.36, -0.02, 0.26],
 [-5, 6, 78, -0.47, 0.10, 0.16], [8, 11, 88, -0.30, -0.08, 0.20], [16, 9, 82, -0.24, -0.14, 0.15],
 [24, 8, 76, -0.17, -0.20, 0.11]].forEach(([x, w, h, rz, ry, op], i) => {
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, -h / 2, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: rayTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, opacity: op * TH.rays.op, color: TH.rays.color, fog: false
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'ray';
  m.position.set(x, 0, 0);
  m.rotation.set(0, ry, rz);
  m.renderOrder = -3;
  rayGroup.add(m);
  rays.push({ m, base: op * TH.rays.op, ph: i * 1.7 });
});
scene.add(rayGroup);
function updateRays(t) {
  for (const r of rays) r.m.material.opacity = r.base * (0.80 + 0.20 * Math.sin(t * 0.32 + r.ph));
}

/* low mist banks hugging the lake surface */
const mistTex = (() => {
  const c = makeCanvas(256, 96);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 48, 4, 128, 48, 128);
  grd.addColorStop(0, 'rgba(220,235,255,0.55)');
  grd.addColorStop(0.5, 'rgba(190,215,255,0.22)');
  grd.addColorStop(1, 'rgba(170,200,255,0)');
  g.save(); g.translate(0, 48); g.scale(1, 0.38); g.translate(0, -48);
  g.fillStyle = grd; g.fillRect(0, 0, 256, 96);
  g.restore();
  return canvasTex(c);
})();
const mistList = [];
[[-14, -22.5, 26, 6.5], [10, -23.5, 24, 6], [26, -19, 20, 5.5], [-30, -15, 18, 5], [0, -17.5, 16, 4.5]].forEach(([x, z, w, h], i) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false, fog: false, opacity: 0.24 * TH.mist.op, color: TH.mist.color }));
  sp.position.set(x, WATER_Y + 0.75 + i * 0.05, z);
  sp.scale.set(w, h, 1);
  sp.renderOrder = -2;
  scene.add(sp);
  mistList.push({ sp, x0: x, ph: i * 1.9 });
});
function updateMist(t) {
  for (const m of mistList) {
    m.sp.position.x = m.x0 + Math.sin(t * 0.05 + m.ph) * 2.2;
    m.sp.material.opacity = Math.min(1, (0.20 + 0.07 * Math.sin(t * 0.11 + m.ph)) * TH.mist.op);
  }
}

/* ------------------------------------------------------------------ */
/* terrain mesh (smooth, 176², velvet snow vertex colours)             */
/* ------------------------------------------------------------------ */
const _tc = new THREE.Color(), _tc2 = new THREE.Color();
function terrainColor(x, z, h, out) {
  const sd = lakeSD(x, z);
  const r = Math.hypot(x, z);
  const P = TH.terrain;
  if (h < WATER_Y - 0.02) {
    const d = clamp((WATER_Y - h) / 1.7, 0, 1);
    out.setRGB(lerp(P.bedShallow[0], P.bedDeep[0], d), lerp(P.bedShallow[1], P.bedDeep[1], d), lerp(P.bedShallow[2], P.bedDeep[2], d), THREE.SRGBColorSpace);
    return;
  }
  const patch = fbm(x * 0.15 + 11.3, z * 0.15 + 4.7);
  const fine = fbm(x * 0.55 + 3.3, z * 0.55 + 8.1);
  const e = 0.55;
  const gx = (terrainBase(x + e, z) - terrainBase(x - e, z)) / (2 * e);
  const gz = (terrainBase(x, z + e) - terrainBase(x, z - e)) / (2 * e);
  const slope = Math.hypot(gx, gz);

  // element base ↔ shaded hollows
  _tc.setRGB(P.base[0], P.base[1], P.base[2], THREE.SRGBColorSpace);
  _tc2.setRGB(P.shade[0], P.shade[1], P.shade[2], THREE.SRGBColorSpace);
  out.copy(_tc).lerp(_tc2, clamp((0.5 - patch) * 0.95 + (0.5 - fine) * 0.30, 0, 0.66));
  // brighter lit crests (island & lookout hill tops)
  const crest = clamp(smoothstep(1.7, 0.4, islandId(x, z)) * 0.8 + smoothstep(3.2, 0.8, hillId(x, z)) * 0.55, 0, 1);
  if (crest > 0) { _tc2.setRGB(P.crest[0], P.crest[1], P.crest[2], THREE.SRGBColorSpace); out.lerp(_tc2, crest * 0.35); }
  // wet shore band
  const wet = smoothstep(0.65, 0.0, sd) * smoothstep(-0.12, 0.14, h);
  if (wet > 0) { _tc2.setRGB(P.wet[0], P.wet[1], P.wet[2], THREE.SRGBColorSpace); out.lerp(_tc2, wet * 0.62); }
  // exposed rock on steep slopes
  const rock = smoothstep(0.62, 1.18, slope);
  if (rock > 0) { _tc2.setRGB(P.rock[0], P.rock[1], P.rock[2], THREE.SRGBColorSpace); out.lerp(_tc2, rock * 0.86); }
  // compacted walking trail looping around the lake
  const trD = Math.abs(Math.hypot(x / 24.6, (z + 9.5) / 19.8) - 1.0) * 21.7;
  const trM = smoothstep(1.45, 0.35, trD) * smoothstep(0.8, 2.6, sd);
  if (trM > 0) { _tc2.setRGB(P.trail[0], P.trail[1], P.trail[2], THREE.SRGBColorSpace); out.lerp(_tc2, trM * 0.42); }
  // outer rim highlands
  const rim = smoothstep(34.0, 56.0, r);
  if (rim > 0) { _tc2.setRGB(P.rim[0], P.rim[1], P.rim[2], THREE.SRGBColorSpace); out.lerp(_tc2, rim * 0.55); }
}
function buildTerrain() {
  const SIZE = 140, SEG = 128;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainBase(x, z);
    pos.setY(i, h);
    terrainColor(x, z, h, _tc);
    colors[i * 3] = _tc.r; colors[i * 3 + 1] = _tc.g; colors[i * 3 + 2] = _tc.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true, map: snowTex
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'terrain';
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  scene.add(mesh);
}
buildTerrain();

/* ------------------------------------------------------------------ */
/* lake water — glassy winter lake shader                              */
/* ------------------------------------------------------------------ */
const W = TH.water;
const waterUniforms = {
  uTime: { value: 0 },
  uCam: { value: new THREE.Vector3() },
  uFog: { value: FOG_LIN.clone() },
  uDeep: { value: _wv(W.deep) }, uShallow: { value: _wv(W.shallow) },
  uSkyA: { value: _wv(W.skyA) }, uSkyB: { value: _wv(W.skyB) },
  uFlowA: { value: _wv(W.flowA) }, uFlowB: { value: _wv(W.flowB) },
  uFlowBase: { value: W.flowBase }, uFlowAmt: { value: W.flowAmt },
  uEdge: { value: _wv(W.edge) }, uEdgeAmt: { value: W.edgeAmt }, uMistEdge: { value: _wv(W.mistEdge) },
  uMoon: { value: _wv(W.moon) }, uMoonAmt: { value: W.moonAmt }, uMoonDir: { value: new THREE.Vector2(W.moonDir[0], W.moonDir[1]) },
  uGlint: { value: _wv(W.glint) }, uPool: { value: _wv(W.pool) }, uFresMix: { value: W.fresMix },
  uLights: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }
};
const waterMat = new THREE.ShaderMaterial({
  uniforms: waterUniforms,
  fog: false,
  vertexShader: /* glsl */`
    varying vec3 vW;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */`
    precision highp float;
    uniform float uTime;
    uniform vec3 uCam;
    uniform vec3 uFog;
    uniform vec4 uLights[6];
    uniform vec3 uDeep, uShallow, uSkyA, uSkyB, uFlowA, uFlowB, uEdge, uMistEdge, uMoon, uGlint, uPool;
    uniform float uFlowBase, uFlowAmt, uEdgeAmt, uMoonAmt, uFresMix;
    uniform vec2 uMoonDir;
    varying vec3 vW;

    vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm2(vec2 p) {
      return vnoise(p) * 0.62 + vnoise(p * 2.07 + 5.2) * 0.38;
    }
    float lakeSD(vec2 p) {
      vec2 n = vec2(p.x / 19.0, (p.y + 9.5) / 14.5);
      float e = length(n);
      float a = atan(n.y, n.x);
      float wob = 1.0 + 0.055 * sin(a * 3.0 + 0.7) + 0.04 * sin(a * 5.0 - 1.3) + 0.025 * sin(a * 8.0 + 2.4);
      return (e - wob) * 17.0;
    }

    void main() {
      vec2 p = vW.xz;
      float t = uTime;
      float sd = lakeSD(p);
      float n1 = fbm2(p * 0.16 + vec2(t * 0.022, -t * 0.016));
      float n2 = fbm2(p * 0.55 + vec2(-t * 0.048, t * 0.036));
      float n3 = vnoise(p * 1.7 + vec2(t * 0.10, -t * 0.07));

      vec3 deep    = srgb(uDeep);
      vec3 shallow = srgb(uShallow);
      vec3 col = mix(deep, shallow, clamp(0.16 + 0.45 * n1 + 0.25 * n2, 0.0, 1.0));

      // glassy sky sheen at grazing angles
      vec3 toCam = uCam - vW;
      float dist = length(toCam);
      vec3 V = toCam / dist;
      float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.6);
      vec3 skyRef = mix(srgb(uSkyA), srgb(uSkyB), clamp(0.5 + 0.5 * n2, 0.0, 1.0));
      col = mix(col, skyRef, clamp(fres * uFresMix, 0.0, 0.55));

      // soft band of reflected sky glow in the far water
      float farM = smoothstep(-2.0, -19.0, p.y);
      if (farM > 0.01) {
        float fx = vnoise(vec2(p.x * 0.10 + t * 0.018, p.y * 0.22 + 3.0));
        vec3 aurCol = mix(srgb(uFlowA), srgb(uFlowB), smoothstep(0.35, 0.70, fx));
        col += aurCol * farM * (uFlowBase + uFlowAmt * smoothstep(0.42, 0.8, fx)) * (0.5 + 0.5 * n1);
      }

      // bright foam rim along the shoreline
      float edge = smoothstep(1.1, 0.0, abs(sd + 0.3));
      col = mix(col, srgb(uEdge), edge * uEdgeAmt);
      float mistB = smoothstep(1.8, 0.2, abs(sd + 1.3));
      col += srgb(uMistEdge) * mistB * 0.05;

      // sun/moon reflection column — aligned to the light's azimuth from the camera
      vec2 mdir = normalize(uMoonDir);
      vec2 mperp = vec2(-mdir.y, mdir.x);
      vec2 rel = p - uCam.xz;
      float along = dot(rel, mdir);
      float across = dot(rel, mperp);
      across += (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.28;
      float colW = 0.62 + max(along, 0.0) * 0.042;
      float colMask = exp(-across * across / (colW * colW)) * smoothstep(0.5, 6.5, along);
      col += srgb(uMoon) * colMask * uMoonAmt * (0.45 + 0.55 * n1);

      // twinkling glints — tiny dense sparkles + occasional soft star sparkles
      float gl = 0.0;
      {
        vec2 gp = p * 2.7;
        vec2 cell = floor(gp);
        float h = hash21(cell);
        vec2 off = vec2(hash21(cell + 3.7), hash21(cell + 9.1)) - 0.5;
        vec2 f = fract(gp) - 0.5 - off * 0.5;
        float tw = pow(max(0.0, sin(t * (1.1 + h * 2.8) + h * 47.0)), 10.0);
        gl += smoothstep(0.14, 0.01, length(f)) * tw * step(0.45, h) * 0.75;
      }
      {
        vec2 gp = p * 0.85;
        vec2 cell = floor(gp);
        float h = hash21(cell + 7.7);
        vec2 off = vec2(hash21(cell + 2.3), hash21(cell + 5.9)) - 0.5;
        vec2 f = fract(gp) - 0.5 - off * 0.5;
        float d = length(f);
        float tw = pow(max(0.0, sin(t * (0.7 + h * 2.2) + h * 19.0)), 14.0);
        float star = smoothstep(0.085, 0.0, d)
          + 0.5 * smoothstep(0.26, 0.0, abs(f.x)) * smoothstep(0.028, 0.0, abs(f.y))
          + 0.5 * smoothstep(0.26, 0.0, abs(f.y)) * smoothstep(0.028, 0.0, abs(f.x));
        gl += star * tw * step(0.60, h) * 1.7;
      }
      col += srgb(uGlint) * gl * (0.05 + colMask * 3.6);

      // warm lantern light pools bleeding onto the water
      for (int i = 0; i < 6; i++) {
        vec4 L = uLights[i];
        if (L.z > 0.001) {
          vec2 d = p - L.xy;
          vec2 dw = d + (vec2(n1, n2) - 0.5) * 0.22;
          dw.y *= 0.52;
          float refl = exp(-dot(dw, dw) * 1.55) * (0.72 + 0.28 * sin(t * 3.0 + L.x * 3.1 + L.y));
          col += srgb(uPool) * refl * L.z * 0.85;
        }
      }

      float fogF = 1.0 - exp(-dist * dist * 0.000038);
      col = mix(col, uFog, fogF);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(66, 56, 1, 1), waterMat);
water.name = 'water';
water.rotation.x = -Math.PI / 2;
water.position.set(LAKE.cx, WATER_Y, LAKE.cz);
scene.add(water);

/* ------------------------------------------------------------------ */
/* rocks — smooth noise-deformed boulders with snowy tops (instanced)  */
/* ------------------------------------------------------------------ */
function makeRockGeo(seed) {
  const g = new THREE.SphereGeometry(1, 24, 16);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const rr = mulberry32(seed);
  const o = [rr() * 10, rr() * 10, rr() * 10];
  const n3 = (x, y, z) =>
    (Math.sin(x * 1.7 + o[0]) * Math.cos(y * 1.9 + o[1]) +
     Math.sin(y * 2.3 + o[2]) * Math.sin(z * 1.6 + o[0]) +
     Math.sin(z * 2.1 + o[1]) * Math.cos(x * 1.3 + o[2])) / 3;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const na = n3(x * 1.5, y * 1.5, z * 1.5);
    const nb = n3(x * 3.3 + 4, y * 3.3, z * 3.3 + 2);
    const k = 1 + 0.15 * na + 0.055 * nb;
    x *= k; y *= k; z *= k;
    if (y < -0.3) y = -0.3 + (y + 0.3) * 0.3;
    p.setXYZ(i, x, y, z);
    // rock body with noise; lit top (snow / moss / lit cap) per theme
    const sn = smoothstep(TH.rock.topSn[0], TH.rock.topSn[1], y + 0.20 * na + 0.08 * nb);
    _tc.setRGB(TH.rock.body[0] + 0.05 * nb, TH.rock.body[1] + 0.05 * nb, TH.rock.body[2] + 0.06 * nb, THREE.SRGBColorSpace);
    _tc2.setRGB(TH.rock.top[0] - 0.03 * na, TH.rock.top[1] - 0.02 * na, TH.rock.top[2], THREE.SRGBColorSpace);
    _tc.lerp(_tc2, sn);
    col[i * 3] = _tc.r; col[i * 3 + 1] = _tc.g; col[i * 3 + 2] = _tc.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const rockGeos = [makeRockGeo(101), makeRockGeo(202), makeRockGeo(303)];
const rockItems = [[], [], []];
function addRockItem(x, z, s, opts = {}) {
  const y = opts.y !== undefined ? opts.y : terrainBase(x, z);
  const sx = s * (opts.sx || (0.85 + rnd() * 0.45));
  const sy = s * (opts.sy || (0.55 + rnd() * 0.28));
  const sz = s * (opts.sz || (0.82 + rnd() * 0.4));
  const tilt = opts.tilt !== undefined ? opts.tilt : 0.28;
  const v = opts.variant !== undefined ? opts.variant : Math.floor(rnd() * 3);
  rockItems[v].push({
    x, y: y + sy * (opts.lift !== undefined ? opts.lift : 0.30), z,
    rx: (rnd() - 0.5) * tilt, ry: rnd() * Math.PI * 2, rz: (rnd() - 0.5) * tilt,
    sx, sy, sz, block: !!opts.block
  });
  if (opts.block) blockers.push({ x, z, r: Math.max(sx, sz) * 0.72 });
}

// 1) boundary boulders around the basin edge
for (let a = 0; a < Math.PI * 2; a += 0.155) {
  const r = 32.6 + (rnd() - 0.5) * 2.0;
  const x = Math.sin(a) * r, z = Math.cos(a) * r;
  if (campD2(x, z) < 16) continue;
  addRockItem(x, z + 2.0, 1.15 + rnd() * 0.95, { block: true });
}
// 2) lake-shore boulders (skip the stepping-stone corridor & the hill skirt)
for (let i = 0; i < 26; i++) {
  const th = (i / 26) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
  const deg = ((th + Math.PI * 2) % (Math.PI * 2));
  if (deg > 1.25 && deg < 1.95) continue;      // south stepping-stone landing
  if (deg < 0.42 || deg > 6.05) continue;      // east hill skirt
  const p = shorePoint(th, 1.035 + rnd() * 0.03);
  if (stoneInfo(p.x, p.z).d < 2.2) continue;
  const s = 0.55 + rnd() * 0.75;
  addRockItem(p.x, p.z, s, { block: s > 0.95, lift: 0.12 });
  if (rnd() < 0.5) {
    const p2 = shorePoint(th + 0.06, 1.09 + rnd() * 0.04);
    addRockItem(p2.x, p2.z, 0.4 + rnd() * 0.5, { lift: 0.14 });
  }
}
// 3) island rocks around the arch
[[-1.4, -12.2, 0.55], [7.2, -13.8, 0.5], [5.6, -15.6, 0.45], [2.0, -16.0, 0.42], [6.4, -10.9, 0.4], [0.4, -13.8, 0.36], [4.4, -9.6, 0.38]]
  .forEach(([x, z, s]) => addRockItem(x, z, s, { block: false }));
// 4) scattered snow boulders on land
for (let i = 0; i < 54; i++) {
  const a = rnd() * Math.PI * 2;
  const r = 9 + rnd() * 22.5;
  const x = Math.sin(a) * r, z = Math.cos(a) * r;
  if (campD2(x, z) < 26) continue;
  if (Math.hypot(x - HILL.x, z - HILL.z) < 3.4) continue;
  if (Math.hypot(x - START.x, z - START.z) < 3.2) continue;
  if (Math.hypot(x - START.x, z - (START.z + 4.5)) < 5.5) continue;
  if (stoneInfo(x, z).d < 2.4) continue;
  const sd = lakeSD(x, z);
  if (sd < 0.6) continue;
  const trD = Math.abs(Math.hypot(x / 24.6, (z + 9.5) / 19.8) - 1.0) * 21.7;
  if (trD < 1.5) continue;
  const s = 0.5 + rnd() * 1.05;
  addRockItem(x, z, s, { block: s > 0.9 });
}
// 5) stepping stones across the lake — both paths (south→island, island→north shore)
function addStonePathStones(path, seedOff) {
  const total = path[path.length - 1].s;
  let next = 1.1;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    while (next <= b.s) {
      const tt = (next - a.s) / (b.s - a.s);
      const x = a.x + (b.x - a.x) * tt, z = a.z + (b.z - a.z) * tt;
      const dirx = (b.x - a.x), dirz = (b.z - a.z);
      const dl = Math.hypot(dirx, dirz) || 1;
      const lat = (((i + Math.round(next) + seedOff) % 2) ? 1 : -1) * (0.05 + rnd() * 0.13);
      const px = x + (-dirz / dl) * lat, pz = z + (dirx / dl) * lat;
      const rad = (seedOff ? 0.76 : 0.70) + rnd() * 0.22;
      const top = stoneTopY(next);
      addRockItem(px, pz, 1, {
        variant: (i + Math.round(next) + seedOff) % 3,
        sx: rad, sy: 0.34 + rnd() * 0.05, sz: rad * (0.86 + rnd() * 0.2),
        y: top - 0.34 * 0.94 - 0.04, lift: 0, tilt: 0.10
      });
      next += 1.24 + rnd() * 0.10;
    }
  }
}
addStonePathStones(STONE_PATH, 0);
addStonePathStones(STONE_PATH2, 1);
// 6) lookout hilltop standing stones (cairn ring left clear around the summit point) + a tiny snow lantern
[[23.7, -4.9, 0.28, 0.78], [27.3, -6.6, 0.26, 0.62], [25.4, -8.3, 0.22, 0.48]].forEach(([x, z, w, hh]) => {
  addRockItem(x, z, 1, { sx: w, sy: hh, sz: w * 1.05, lift: 0.45, tilt: 0.12, block: true });
});

// build instanced meshes for rocks
{
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pp = new THREE.Vector3();
  for (let v = 0; v < 3; v++) {
    const items = rockItems[v];
    if (!items.length) continue;
    const inst = new THREE.InstancedMesh(rockGeos[v], mat, items.length);
    inst.name = 'rock';
    items.forEach((it, i) => {
      e.set(it.rx, it.ry, it.rz);
      q.setFromEuler(e);
      sc.set(it.sx, it.sy, it.sz);
      pp.set(it.x, it.y, it.z);
      m4.compose(pp, q, sc);
      inst.setMatrixAt(i, m4);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    scene.add(inst);
  }
}

/* ------------------------------------------------------------------ */
/* pines — merged, vertex-coloured, instanced                          */
/* ------------------------------------------------------------------ */
function colorizeGeo(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
function mergeGeos(list) {
  let total = 0, totalIdx = 0;
  for (const g of list) { total += g.attributes.position.count; totalIdx += g.index.count; }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  const idx = new Uint32Array(totalIdx);
  let vo = 0, io = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    col.set(g.attributes.color.array, vo * 3);
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    vo += g.attributes.position.count; io += gi.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
function makePineGeo() {
  const parts = [];
  const add = (geo, hex, x, y, z) => { geo.translate(x, y, z); parts.push(colorizeGeo(geo, hex)); };
  add(new THREE.CylinderGeometry(0.085, 0.16, 1.0, 7), TH.pine.trunk, 0, 0.5, 0);
  // three soft tiered skirts + lit caps
  const tiers = [[1.32, 1.45, 1.28], [1.02, 1.32, 2.02], [0.70, 1.20, 2.78]];
  for (const [r, h, y] of tiers) {
    const cone = new THREE.ConeGeometry(r, h, 12, 2);
    cone.translate(0, y, 0);
    parts.push(colorizeGeo(cone, TH.pine.tier));
    const cap = new THREE.ConeGeometry(r * 0.64, h * 0.50, 12, 1);
    cap.translate(0, y + h * 0.36, 0);
    parts.push(colorizeGeo(cap, TH.pine.cap));
  }
  const tip = new THREE.ConeGeometry(0.30, 0.62, 10, 1); tip.translate(0, 3.58, 0);
  parts.push(colorizeGeo(tip, TH.pine.tip));
  return mergeGeos(parts);
}
{
  const pineGeo = makePineGeo();
  const pineMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const spots = [];
  // ring around north camp clearing — only the land-side (north) arc, on the flat clearing
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8 - 0.5) * Math.PI * 1.15;
    const rad = 4.9 + rnd() * 1.3;
    const x = CAMP.x + Math.sin(a) * rad, z = CAMP.z + Math.cos(a) * rad * 1.0;
    if (lakeSD(x, z) < 1.4 || Math.hypot(x, z) > 31.5) continue;
    spots.push([x, z, 0.80 + rnd() * 0.30]);
  }
  // west / north-west slopes and rim
  [[-20, -20, 1.05], [-26, -25, 1.2], [-30, -15, 1.1], [-31, -4, 1.2], [-29, 7, 1.0], [-17, -26, 1.0],
   [-9, -30, 1.1], [9, -30.5, 1.05], [17, -27, 1.15], [25, -23, 1.1], [31, -13, 1.25], [32, 1, 1.1],
   [-22, 13, 1.0], [20, 15, 1.0], [-8, 21, 1.05], [7, 23, 1.1], [-14, 16, 0.95], [13, 19, 1.0],
   [0, -34.5, 1.15], [-13, 6, 0.85], [15, -17, 0.85]].forEach(([x, z, s]) => {
    if (lakeSD(x, z) < 1.2 || isBlocked(x, z)) return;
    spots.push([x, z, s]);
  });
  const inst = new THREE.InstancedMesh(pineGeo, pineMat, spots.length);
  inst.name = 'pine';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pp = new THREE.Vector3();
  spots.forEach(([x, z, s], i) => {
    const y = terrainBase(x, z);
    e.set(0, rnd() * Math.PI * 2, 0);
    q.setFromEuler(e);
    sc.set(s, s * (0.92 + rnd() * 0.22), s);
    pp.set(x, y - 0.08, z);
    m4.compose(pp, q, sc);
    inst.setMatrixAt(i, m4);
    if (s > 0.9) blockers.push({ x, z, r: 0.45 });
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  scene.add(inst);
}

/* ------------------------------------------------------------------ */
/* reeds — west wetland & north-west shallows (instanced)              */
/* ------------------------------------------------------------------ */
{
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.022, 1.55, 5);
  stemGeo.translate(0, 0.775, 0);
  const headGeo = new THREE.SphereGeometry(0.045, 6, 8);
  headGeo.scale(1, 2.6, 1);
  headGeo.translate(0, 1.42, 0);
  const stemMat = new THREE.MeshLambertMaterial({ color: TH.reed.stem });
  const headMat = new THREE.MeshLambertMaterial({ color: TH.reed.head });
  const spots = [];
  const ranges = [[2.05, 3.55, 70], [-3.05, -1.95, 34]];
  for (const [a0, a1, n] of ranges) {
    for (let i = 0; i < n; i++) {
      const th = lerp(a0, a1, rnd());
      const k = 0.955 + rnd() * 0.045;
      const p = shorePoint(th, k);
      spots.push([p.x + (rnd() - 0.5) * 0.4, p.z + (rnd() - 0.5) * 0.4]);
    }
  }
  const stems = new THREE.InstancedMesh(stemGeo, stemMat, spots.length);
  const heads = new THREE.InstancedMesh(headGeo, headMat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  spots.forEach(([x, z], i) => {
    const h = 0.65 + rnd() * 0.75;
    p.set(x, WATER_Y - 0.12, z);
    e.set((rnd() - 0.5) * 0.26, rnd() * Math.PI, (rnd() - 0.5) * 0.26);
    q.setFromEuler(e);
    s.set(1, h, 1);
    m.compose(p, q, s);
    stems.setMatrixAt(i, m);
    heads.setMatrixAt(i, m);
  });
  stems.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  stems.frustumCulled = false; heads.frustumCulled = false;
  scene.add(stems, heads);
}

/* ------------------------------------------------------------------ */
/* weathered stone arch on the island (smooth, snow-blanketed)         */
/* ------------------------------------------------------------------ */
const ARCH = { x: ISLE.x, z: -12.65, y: terrainBase(ISLE.x, -12.65) };
{
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const n3 = (x, y, z, s) => (Math.sin(x * 2.1 + s) * Math.cos(y * 1.7 + s * 1.3) + Math.sin(y * 2.6 + s * 0.7) * Math.sin(z * 1.9 + s) + Math.sin(z * 2.3 + s * 1.7) * Math.cos(x * 1.5 + s * 0.9)) / 3;

  function paintWeathered(geo, opts) {
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = n3(x * 1.3, y * 1.3, z * 1.3, opts.seed || 1);
      const k = 1 + 0.075 * n + 0.03 * n3(x * 3.1, y * 3.1, z * 3.1, (opts.seed || 1) + 2);
      x *= k; y *= k; z *= k;
      p.setXYZ(i, x, y, z);
      // stone colour with subtle moss/blue variation; snow on upward-facing high parts; block seams
      const sn = opts.snow ? smoothstep(opts.snowLo !== undefined ? opts.snowLo : 0.35, (opts.snowHi !== undefined ? opts.snowHi : 0.72), y + 0.13 * n) : 0;
      let seam = 0;
      if (opts.seams) { for (let k = 0; k < opts.seams.length; k++) seam = Math.max(seam, smoothstep(0.055, 0.0, Math.abs(y - opts.seams[k]))); }
      _tc.setRGB(TH.arch.base[0] + 0.06 * n, TH.arch.base[1] + 0.06 * n, TH.arch.base[2] + 0.06 * n, THREE.SRGBColorSpace);
      _tc.lerp(_tc2.setRGB(TH.arch.seam[0], TH.arch.seam[1], TH.arch.seam[2], THREE.SRGBColorSpace), seam * 0.7);
      _tc2.setRGB(TH.arch.top[0] - 0.03 * n, TH.arch.top[1], TH.arch.top[2], THREE.SRGBColorSpace);
      _tc.lerp(_tc2, sn);
      col[i * 3] = _tc.r; col[i * 3 + 1] = _tc.g; col[i * 3 + 2] = _tc.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }

  const springY = 2.12;
  const px = 1.16;
  // pillars (lathe bulged columns)
  for (const side of [-1, 1]) {
    const prof = new THREE.SplineCurve([
      new THREE.Vector2(0.54, 0.0), new THREE.Vector2(0.50, 0.25), new THREE.Vector2(0.42, 0.8),
      new THREE.Vector2(0.40, 1.5), new THREE.Vector2(0.46, 2.0), new THREE.Vector2(0.44, springY + 0.02)
    ]).getPoints(16);
    const pg = new THREE.LatheGeometry(prof, 26);
    paintWeathered(pg, { seed: side > 0 ? 3.1 : 7.7, snow: true, snowLo: 1.98, snowHi: 2.12, seams: [0.52, 1.06, 1.58] });
    const pillar = new THREE.Mesh(pg, stoneMat);
    pillar.position.set(side * px, 0, 0);
    g.add(pillar);
    blockers.push({ x: ARCH.x + side * px * Math.cos(0.16), z: ARCH.z - side * px * Math.sin(0.16), r: 0.62 });
  }
  // arch ring (half torus) with snow on its crown
  {
    const tg = new THREE.TorusGeometry(1.24, 0.36, 16, 44, Math.PI);
    const p = tg.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = n3(x * 1.6, y * 1.6, z * 1.6, 5.2);
      const k = 1 + 0.06 * n + 0.025 * n3(x * 3.6, y * 3.6, z * 3.6, 9.1);
      x *= k; y *= k; z *= k;
      p.setXYZ(i, x, y, z);
      const ang = Math.atan2(y, x);                       // 0..PI along the arc
      let seam = smoothstep(0.78, 0.97, Math.abs(Math.sin(ang * 6.0)));
      const rr = Math.hypot(x, y);
      const ny = (rr > 0.001 ? (y / rr) : 0) * 0.9 + (y - Math.sign(y) * 1.24) * 0.35;
      const sn = smoothstep(0.46, 0.78, ny + 0.18 * n);
      _tc.setRGB(TH.arch.base[0] + 0.06 * n, TH.arch.base[1] + 0.06 * n, TH.arch.base[2] + 0.06 * n, THREE.SRGBColorSpace);
      _tc.lerp(_tc2.setRGB(TH.arch.seam[0], TH.arch.seam[1], TH.arch.seam[2], THREE.SRGBColorSpace), seam * 0.7);
      _tc2.setRGB(TH.arch.top[0] - 0.03 * n, TH.arch.top[1], TH.arch.top[2], THREE.SRGBColorSpace);
      _tc.lerp(_tc2, sn);
      col[i * 3] = _tc.r; col[i * 3 + 1] = _tc.g; col[i * 3 + 2] = _tc.b;
    }
    tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    tg.computeVertexNormals();
    const ring = new THREE.Mesh(tg, stoneMat);
    ring.position.set(0, springY, 0);
    g.add(ring);
    // smooth rounded stone collars closing the half-torus ends (seat them into the pillars)
    for (const side of [-1, 1]) {
      const capGeo = new THREE.SphereGeometry(0.43, 20, 14);
      capGeo.scale(1, 0.92, 1);
      const cp = capGeo.attributes.position;
      const cc = new Float32Array(cp.count * 3);
      for (let i = 0; i < cp.count; i++) {
        _tc.setRGB(TH.arch.cap[0], TH.arch.cap[1], TH.arch.cap[2], THREE.SRGBColorSpace);
        cc[i * 3] = _tc.r; cc[i * 3 + 1] = _tc.g; cc[i * 3 + 2] = _tc.b;
      }
      capGeo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      capGeo.computeVertexNormals();
      const capM = new THREE.Mesh(capGeo, stoneMat);
      capM.position.set(side * 1.24, springY - 0.02, 0);
      g.add(capM);
    }
  }
  g.position.set(ARCH.x, ARCH.y, ARCH.z);
  g.rotation.y = 0.16;
  scene.add(g);

  // faint pale glow inside the archway
  const archGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: TH.arch.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.22
  }));
  archGlow.position.set(ARCH.x, ARCH.y + 1.15, ARCH.z + 0.1);
  archGlow.scale.set(3.6, 3.6, 1);
  scene.add(archGlow);
}

/* ------------------------------------------------------------------ */
/* north camp clearing: ember fire ring + small warm ground lanterns   */
/* ------------------------------------------------------------------ */
const glowPools = [];   // additive warm pools on the snow
function addGlowPool(x, z, r, colorHex, opacity) {
  // draped decal: a subdivided quad whose vertices follow the snowy ground
  const seg = 10;
  const geo = new THREE.PlaneGeometry(r * 2, r * 2, seg, seg);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), ly = p.getY(i);
    p.setXYZ(i, x + lx, groundH(x + lx, z - ly) + 0.08, z - ly);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map: glowTex, color: colorHex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity, fog: false, side: THREE.DoubleSide
  }));
  m.renderOrder = 1;
  scene.add(m);
  glowPools.push({ m, op: opacity, ph: rnd() * 6.28 });
}
let campFireLight = null;
let campEmber = null;
{
  const gy = groundH(CAMP.x, CAMP.z - 0.2);
  // small stone ring
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const sx = CAMP.x + Math.sin(a) * 0.55, sz = CAMP.z - 0.2 + Math.cos(a) * 0.55;
    addRockItem(sx, sz, 0.26, { lift: 0.28, y: groundH(sx, sz), tilt: 0.2 });
  }
  blockers.push({ x: CAMP.x, z: CAMP.z - 0.2, r: 0.95 });
  // ember core
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshLambertMaterial({
    color: 0xffb066, emissive: 0xff7a2a, emissiveIntensity: 3.0
  }));
  ember.position.set(CAMP.x, gy + 0.2, CAMP.z - 0.2);
  ember.scale.y = 0.7;
  scene.add(ember);
  const fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a4a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.75 }));
  fireGlow.position.copy(ember.position);
  fireGlow.scale.set(2.6, 2.6, 1);
  scene.add(fireGlow);
  campFireLight = new THREE.PointLight(0xff9a4a, 2.4, 8.5, 2.0);
  campFireLight.position.set(CAMP.x, gy + 0.55, CAMP.z - 0.2);
  scene.add(campFireLight);
  addGlowPool(CAMP.x, CAMP.z - 0.2, 2.6, 0xff8f45, 0.28);
  campEmber = { ember, fireGlow };

  // small ground lanterns around the clearing
  const lanternSpots = [[-2.6, -0.9], [2.7, -1.4], [-2.2, 1.9], [2.3, 2.2], [0.4, 3.4], [-3.6, 0.5], [3.8, 0.4]];
  for (const [dx, dz] of lanternSpots) {
    const x = CAMP.x + dx, z = CAMP.z + dz;
    const y = groundH(x, z);
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshLambertMaterial({ vertexColors: false, color: 0x6b7ea6 }));
    base.scale.set(1, 0.7, 1);
    base.position.set(x, y + 0.08, z);
    scene.add(base);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshLambertMaterial({
      color: 0xffd9a0, emissive: 0xff9d3a, emissiveIntensity: 2.6
    }));
    orb.position.set(x, y + 0.25, z);
    scene.add(orb);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffab4d, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.62 }));
    gl.position.copy(orb.position);
    gl.scale.set(1.5, 1.5, 1);
    scene.add(gl);
    addGlowPool(x, z, 1.35, 0xff9d45, 0.20);
    blockers.push({ x, z, r: 0.34 });
  }
  // a small warm lantern at the lookout summit too
  const lx = 26.6, lz = -5.5, ly = groundH(lx, lz);
  const orb2 = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), new THREE.MeshLambertMaterial({ color: 0xffd9a0, emissive: 0xff9d3a, emissiveIntensity: 2.6 }));
  orb2.position.set(lx, ly + 0.28, lz);
  scene.add(orb2);
  const gl2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffab4d, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.62 }));
  gl2.position.copy(orb2.position); gl2.scale.set(1.7, 1.7, 1);
  scene.add(gl2);
  addGlowPool(lx, lz, 1.7, 0xff9d45, 0.20);
  blockers.push({ x: lx, z: lz, r: 0.3 });
  const base2 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshLambertMaterial({ color: 0x6b7ea6 }));
  base2.scale.set(1, 0.65, 1); base2.position.set(lx, ly + 0.09, lz);
  scene.add(base2);
}

/* ------------------------------------------------------------------ */
/* campfire stoke gameplay: flames · embers · +5P · SSE share          */
/* ------------------------------------------------------------------ */
const CAMPFIRE = { x: CAMP.x, z: CAMP.z - 0.2, cooldown: 25 };
const FIRE_BASE = Math.min(0.62, 0.35 * TH.fireBoost);
const campfire = { level: FIRE_BASE, target: FIRE_BASE, boostUntil: 0, wallLast: 0 };
try { campfire.wallLast = parseFloat(localStorage.getItem('nook_fire_wall') || '0') || 0; } catch (_) {}
let flameGroup = null, flameOuter = null, flameMid = null, flameCore = null, flameGlow = null, emberPts = null, emberGeo = null;
const EMBER_N = 64;
const emberPos = new Float32Array(EMBER_N * 3), emberLife = new Float32Array(EMBER_N), emberVel = new Float32Array(EMBER_N * 3);
for (let i = 0; i < EMBER_N; i++) emberPos[i * 3 + 1] = -999;
let emberAcc = 0;
{
  const fy = groundH(CAMPFIRE.x, CAMPFIRE.z);
  flameGroup = new THREE.Group();
  flameGroup.position.set(CAMPFIRE.x, fy + 0.18, CAMPFIRE.z);
  const mkFlame = (r, h, col, op) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    m.position.y = h * 0.42; flameGroup.add(m); return m;
  };
  flameOuter = mkFlame(0.34, 0.95, 0xff7a2a, 0.50);
  flameMid = mkFlame(0.23, 0.68, 0xffc35a, 0.66);
  flameCore = mkFlame(0.12, 0.42, 0xfff2c8, 0.80);
  flameGroup.scale.setScalar(TH.fireBoost);
  scene.add(flameGroup);
  flameGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa64d, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.6 }));
  flameGlow.position.set(CAMPFIRE.x, fy + 0.5, CAMPFIRE.z); flameGlow.scale.set(2.8, 2.8, 1);
  scene.add(flameGlow);
  emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberPts = new THREE.Points(emberGeo, new THREE.PointsMaterial({ map: glowTex, color: 0xffb060, size: 0.24, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  emberPts.frustumCulled = false;
  scene.add(emberPts);
}
function fireCooldownRemain() {
  const nowSec = Date.now() / 1000;
  return Math.max(0, CAMPFIRE.cooldown - (nowSec - campfire.wallLast));
}
function nearFireSpot() {
  return Math.hypot(P.x - CAMPFIRE.x, P.z - CAMPFIRE.z) < 3.6;
}
function stokeCampfire() {
  if (!nearFireSpot()) { showPulse('모닥불 가까이 가야 장작을 넣을 수 있어'); return; }
  const remain = fireCooldownRemain();
  if (remain > 0) { showPulse('장작은 ' + Math.ceil(remain) + '초 뒤에 더 넣을 수 있어'); return; }
  campfire.wallLast = Date.now() / 1000;
  try { localStorage.setItem('nook_fire_wall', String(campfire.wallLast)); } catch (_) {}
  campfire.target = 1.0; campfire.boostUntil = elapsed + 22;
  NookSaju.addPoints(5);
  playCampfireSound();
  camShake = 0.18;
  showCatchToast('🔥 장작을 넣었어! 모닥불이 활활 · +5P', 'fire');
  updatePointsUI();
  updateContextUI();
  if (registered) postJSON(`/api/room/${EL}/campfire`, { sid });
}
function onCampfire(d) {
  if (d && d.from === sid) return;
  campfire.target = 1.0; campfire.boostUntil = elapsed + 22;
  playCampfireSound();
  showPulse('누군가 모닥불에 장작을 넣었어');
}
function updateCampfire(dt, t) {
  if (campfire.boostUntil && elapsed > campfire.boostUntil) { campfire.target = FIRE_BASE; campfire.boostUntil = 0; }
  campfire.level += (campfire.target - campfire.level) * (1 - Math.exp(-2.6 * dt));
  const lv = campfire.level;
  const fl = 0.86 + 0.10 * Math.sin(t * 8.7) + 0.05 * Math.sin(t * 15.3);
  if (flameGroup) {
    flameGroup.visible = true;
    flameOuter.scale.set(0.72 + 0.5 * lv, (0.42 + 1.15 * lv) * fl, 0.72 + 0.5 * lv);
    flameMid.scale.set(0.72 + 0.45 * lv, (0.42 + 1.00 * lv) * fl, 0.72 + 0.45 * lv);
    flameCore.scale.set(0.7 + 0.35 * lv, (0.42 + 0.8 * lv) * fl, 0.7 + 0.35 * lv);
    flameOuter.rotation.y = t * 1.4; flameMid.rotation.y = -t * 1.8; flameCore.rotation.y = t * 2.2;
    flameOuter.material.opacity = 0.32 + 0.28 * lv; flameMid.material.opacity = 0.42 + 0.3 * lv; flameCore.material.opacity = 0.5 + 0.32 * lv;
    flameGlow.scale.set((2.2 + 3.2 * lv) * TH.fireBoost, (2.2 + 3.2 * lv) * TH.fireBoost, 1);
    flameGlow.material.opacity = (0.38 + 0.42 * lv) * fl;
  }
  if (campFireLight) {
    campFireLight.intensity = (1.5 + 4.8 * lv) * fl;
    campFireLight.distance = 7.5 + 7.5 * lv;
  }
  if (campEmber) {
    campEmber.fireGlow.material.opacity = (0.5 + 0.34 * lv) * fl;
    campEmber.ember.material.emissiveIntensity = (2.2 + 2.4 * lv) * fl;
  }
  // embers rising
  emberAcc += dt * (5 + 40 * lv);
  while (emberAcc > 1) {
    emberAcc -= 1;
    for (let i = 0; i < EMBER_N; i++) if (emberLife[i] <= 0) {
      const a = Math.random() * 6.283, r = Math.random() * 0.22;
      emberPos[i * 3] = CAMPFIRE.x + Math.cos(a) * r;
      emberPos[i * 3 + 1] = groundH(CAMPFIRE.x, CAMPFIRE.z) + 0.25;
      emberPos[i * 3 + 2] = CAMPFIRE.z + Math.sin(a) * r;
      emberVel[i * 3] = (Math.random() - 0.5) * 0.4;
      emberVel[i * 3 + 1] = 0.7 + Math.random() * (0.7 + 1.3 * lv);
      emberVel[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
      emberLife[i] = 0.7 + Math.random() * 1.5;
      break;
    }
  }
  for (let i = 0; i < EMBER_N; i++) if (emberLife[i] > 0) {
    emberLife[i] -= dt;
    emberPos[i * 3] += (emberVel[i * 3] + Math.sin(t * 3 + i) * 0.15) * dt;
    emberPos[i * 3 + 1] += emberVel[i * 3 + 1] * dt;
    emberPos[i * 3 + 2] += (emberVel[i * 3 + 2] + Math.cos(t * 2.6 + i) * 0.15) * dt;
    if (emberLife[i] <= 0) emberPos[i * 3 + 1] = -999;
  }
  if (emberGeo) emberGeo.attributes.position.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* falling petals / fireflies / pollen / snow + soft bokeh (round shader points) */
const snowUniforms = { uScale: { value: 800 }, uTime: { value: 0 } };
const particleLayers = [];
function makeParticleLayer(o) {
  const count = o.count, boxW = o.boxW, boxH = o.boxH, sizeMin = o.sizeMin, sizeMax = o.sizeMax;
  const opacity = o.opacity, speedMin = o.spMin, speedMax = o.spMax;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const op = new Float32Array(count);
  const seed = new Float32Array(count);
  const spd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rnd() - 0.5) * boxW;
    pos[i * 3 + 1] = rnd() * boxH;
    pos[i * 3 + 2] = (rnd() - 0.5) * boxW;
    size[i] = sizeMin + rnd() * (sizeMax - sizeMin);
    op[i] = opacity * (0.55 + rnd() * 0.45);
    seed[i] = rnd() * Math.PI * 2;
    spd[i] = speedMin + rnd() * (speedMax - speedMin);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aOpacity', new THREE.BufferAttribute(op, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(spd, 1));
  const uniforms = {
    uScale: snowUniforms.uScale, uTime: snowUniforms.uTime,
    uColor: { value: new THREE.Vector3(o.color[0], o.color[1], o.color[2]) },
    uTwinkle: { value: o.twinkle || 0 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true, depthWrite: false,
    blending: o.blend === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSize; attribute float aOpacity; attribute float aSeed; attribute float aSpeed;
      uniform float uScale;
      varying float vOp; varying float vSeed;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = max(0.25, -mv.z);
        gl_PointSize = clamp(aSize * uScale / d, 1.0, 70.0);
        vOp = aOpacity * smoothstep(70.0, 22.0, d);
        vSeed = aSeed;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform vec3 uColor; uniform float uTwinkle; uniform float uTime;
      varying float vOp; varying float vSeed;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        float a = pow(max(0.0, 1.0 - d), 2.1);
        float tw = mix(1.0, 0.18 + 0.82 * pow(0.5 + 0.5 * sin(uTime * 2.2 + vSeed * 7.0), 2.0), uTwinkle);
        gl_FragColor = vec4(uColor, a * vOp * tw);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = o.name || 'pts';
  pts.frustumCulled = false;
  scene.add(pts);
  const L = { geo, pos, seed, spd, count, boxW, boxH, layer: pts, mode: o.mode || 'fall', wind: o.wind || 0.1, name: o.name };
  particleLayers.push(L);
  return L;
}
for (const spec of TH.particles) makeParticleLayer(spec);
const snowFine = particleLayers[0], snowBokeh = particleLayers[1];
function updateSnowLayer(L, dt, t, wind) {
  const cx = camera.position.x, cz = camera.position.z;
  const hw = L.boxW / 2;
  for (let i = 0; i < L.count; i++) {
    const k = i * 3;
    let x = L.pos[k], y = L.pos[k + 1], z = L.pos[k + 2];
    const s = L.spd[i];
    if (L.mode === 'rise') {
      y += s * dt;
      x += (Math.sin(t * 0.6 + L.seed[i] * 3.0) * 0.35 + wind) * dt;
      z += Math.cos(t * 0.5 + L.seed[i] * 1.7) * 0.28 * dt;
      if (y > L.boxH) y -= L.boxH;
    } else if (L.mode === 'drift') {
      y += (Math.sin(t * 0.7 + L.seed[i] * 4.0) * 0.10 - s * 0.10) * dt;
      x += (Math.sin(t * 0.4 + L.seed[i]) * 0.30 + wind) * dt;
      z += Math.cos(t * 0.31 + L.seed[i] * 1.3) * 0.20 * dt;
      if (y < 0) y += L.boxH; else if (y > L.boxH) y -= L.boxH;
    } else {
      y -= s * dt;
      x += (Math.sin(t * 0.5 + L.seed[i]) * 0.20 + wind) * dt;
      z += Math.cos(t * 0.37 + L.seed[i] * 1.3) * 0.14 * dt;
      if (y < 0) y += L.boxH;
    }
    if (x - cx > hw) x -= L.boxW; else if (x - cx < -hw) x += L.boxW;
    if (z - cz > hw) z -= L.boxW; else if (z - cz < -hw) z += L.boxW;
    L.pos[k] = x; L.pos[k + 1] = y; L.pos[k + 2] = z;
  }
  L.geo.attributes.position.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* theme props: flower speckles · glowing lotus · lake lanterns · mist-fall */
/* ------------------------------------------------------------------ */
const flowerDotTex = makeSoftDotTexture();
function buildFlowers() {
  const cfg = TH.flowers;
  if (!cfg) return null;
  const N = cfg.count;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const rr = mulberry32(cfg.seed || 777);
  let n = 0, guard = 0;
  while (n < N && guard < N * 40) {
    guard++;
    const a = rr() * Math.PI * 2, r = Math.sqrt(rr()) * 33.5;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const h = terrainBase(x, z);
    if (h < WATER_Y + 0.22) continue;
    if (lakeSD(x, z) < 0.9) continue;
    if (isBlocked(x, z)) continue;
    if (campD2(x, z) < 6) continue;
    if (Math.hypot(x - START.x, z - START.z) < 1.3) continue;
    if (stoneInfo(x, z).d < 1.2) continue;
    pos[n * 3] = x; pos[n * 3 + 1] = h + 0.07 + rr() * 0.06; pos[n * 3 + 2] = z;
    const c = cfg.palette[Math.floor(rr() * cfg.palette.length)];
    col[n * 3] = c[0]; col[n * 3 + 1] = c[1]; col[n * 3 + 2] = c[2];
    n++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, n * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, n * 3), 3));
  const mat = new THREE.PointsMaterial({ size: (cfg.size || 0.17) * 1.35, map: flowerDotTex, vertexColors: true, transparent: true, opacity: 0.96, depthWrite: false, sizeAttenuation: true, alphaTest: 0.02 });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'flowers'; pts.frustumCulled = false; pts.renderOrder = 1;
  scene.add(pts);
  return pts;
}
buildFlowers();

const lotusList = [];
function buildLotus() {
  const N = 12;
  for (let i = 0; i < N; i++) {
    let x = 0, z = 0, tries = 0;
    do {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.68;
      x = LAKE.cx + Math.cos(a) * LAKE.rx * r; z = LAKE.cz + Math.sin(a) * LAKE.rz * r;
      tries++;
    } while ((!isWaterAt(x, z) || lakeSD(x, z) > -1.6) && tries < 60);
    if (!isWaterAt(x, z)) continue;
    const g = new THREE.Group();
    const petalMat = new THREE.MeshLambertMaterial({ color: 0xff9ec4, emissive: 0xff6ea8, emissiveIntensity: 0.9, transparent: true, opacity: 0.95 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 5, 1, true), petalMat);
      pt.position.set(Math.cos(a) * 0.12, 0.09, Math.sin(a) * 0.12);
      pt.rotation.z = Math.cos(a) * 0.9; pt.rotation.x = -Math.sin(a) * 0.9;
      g.add(pt);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c8 }));
    core.position.y = 0.08; g.add(core);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc6dc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.72 }));
    gl.position.y = 0.12; gl.scale.set(1.5, 1.5, 1); g.add(gl);
    g.position.set(x, WATER_Y + 0.02, z);
    scene.add(g);
    lotusList.push({ g, gl, ph: rnd() * 6.28, x0: x, z0: z });
  }
}
const propOrbs = [];
function buildLakeLanterns() {
  const N = 10;
  for (let i = 0; i < N; i++) {
    let x = 0, z = 0, tries = 0;
    do {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.7;
      x = LAKE.cx + Math.cos(a) * LAKE.rx * r; z = LAKE.cz + Math.sin(a) * LAKE.rz * r;
      tries++;
    } while ((!isWaterAt(x, z) || lakeSD(x, z) > -1.5) && tries < 60);
    if (!isWaterAt(x, z)) continue;
    const g = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshLambertMaterial({ color: 0xffd9a0, emissive: 0xff9a3e, emissiveIntensity: 2.6, transparent: true, opacity: 0.95 }));
    paper.scale.set(1, 1.08, 1);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb055, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.85 }));
    glow.scale.set(2.4, 2.4, 1);
    g.add(paper, glow);
    g.position.set(x, WATER_Y + 0.16, z);
    scene.add(g);
    propOrbs.push({ g, glow, paper, ph: rnd() * 6.28, x0: x, z0: z });
  }
}
/* distant tiered mist-fall silhouettes (water) — soft glowing falls between far hills */
function makeMistfallTexture() {
  const W = 256, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
  // soft rounded hill silhouette
  const grd = g.createLinearGradient(0, H * 0.35, 0, H);
  grd.addColorStop(0, 'rgba(56,96,190,0.0)');
  grd.addColorStop(0.35, 'rgba(46,84,178,0.42)');
  grd.addColorStop(1, 'rgba(36,66,150,0.62)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, H * 0.62);
  g.quadraticCurveTo(W * 0.18, H * 0.36, W * 0.36, H * 0.52);
  g.quadraticCurveTo(W * 0.5, H * 0.30, W * 0.66, H * 0.48);
  g.quadraticCurveTo(W * 0.84, H * 0.30, W, H * 0.56);
  g.lineTo(W, H); g.closePath(); g.fill();
  // pale cascading mist streaks
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const x = W * (0.22 + i * 0.085) + Math.sin(i * 2.1) * 6;
    const w = 8 + (i % 3) * 5;
    const sg = g.createLinearGradient(0, H * 0.36, 0, H * 0.92);
    sg.addColorStop(0, 'rgba(190,225,255,0)');
    sg.addColorStop(0.25, 'rgba(190,225,255,0.34)');
    sg.addColorStop(0.8, 'rgba(160,205,255,0.16)');
    sg.addColorStop(1, 'rgba(150,195,255,0)');
    g.fillStyle = sg;
    g.beginPath(); g.ellipse(x, H * 0.64, w * 0.5, H * 0.30, 0, 0, 6.283); g.fill();
  }
  return canvasTex(c);
}
function buildMistfall() {
  const tex = makeMistfallTexture();
  const list = [[-46, 9, -112, 82, 30, 0.72], [16, 11, -124, 96, 36, 0.66], [-6, 6, -104, 56, 22, 0.56], [56, 8, -118, 66, 26, 0.52], [-76, 7, -110, 58, 22, 0.48]];
  for (const [x, y, z, w, h, op] of list) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: op, color: 0xbcd8ff }));
    sp.position.set(x, y, z); sp.scale.set(w, h, 1); sp.renderOrder = -5; sp.name = 'mistfall';
    scene.add(sp);
  }
}

/* golden resonance rings (metal · when the singing bowl rings) */
let resonanceEl = null, resonanceLast = 0;
function pulseResonance() {
  if (!TH.resonance) return;
  const now = performance.now();
  if (now - resonanceLast < 900) return;
  resonanceLast = now;
  if (!resonanceEl) resonanceEl = document.getElementById('resonance');
  if (!resonanceEl) return;
  resonanceEl.classList.remove('go');
  void resonanceEl.offsetWidth;
  resonanceEl.classList.add('go');
}
function updateProps(dt, t) {
  for (const l of lotusList) {
    l.g.position.y = WATER_Y + 0.02 + Math.sin(t * 1.2 + l.ph) * 0.025;
    l.gl.material.opacity = 0.55 + 0.25 * Math.sin(t * 1.7 + l.ph);
    l.g.rotation.y = t * 0.08 + l.ph;
  }
  for (const o of propOrbs) {
    o.g.position.y = WATER_Y + 0.16 + Math.sin(t * 1.25 + o.ph) * 0.03;
    o.g.position.x = o.x0 + Math.sin(t * 0.2 + o.ph) * 0.35;
    o.g.position.z = o.z0 + Math.cos(t * 0.17 + o.ph) * 0.22;
    o.glow.material.opacity = 0.72 + 0.16 * Math.sin(t * 2.1 + o.ph);
  }
}
if (TH.props.includes('lotus')) buildLotus();
if (TH.props.includes('lanterns')) buildLakeLanterns();
if (TH.props.includes('mistfall')) buildMistfall();

/* ------------------------------------------------------------------ */
/* materials: candlelight rim + cloth sway shader hooks                */
/* ------------------------------------------------------------------ */
function addRim(mat, colorHex = 0x8fb6ff, strength = 0.5) {
  const c = new THREE.Color(colorHex);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.uniforms.uRimColor = { value: c };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor; uniform float uRimStrength;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 rn = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 rv = normalize(vViewPosition);
          float rf = pow(1.0 - clamp(dot(rn, rv), 0.0, 1.0), 2.5);
          totalEmissiveRadiance += uRimColor * rf * uRimStrength;
        }`);
  };
  mat.customProgramCacheKey = () => 'rim';
  return mat;
}
function addSway(mat, uni) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.uniforms.uTime = uni.uTime;
    shader.uniforms.uSway = uni.uSway;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uSway;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float hemF = 1.0 - smoothstep(0.02, 0.90, position.y);
          float w1 = sin(uTime * 2.1 + position.x * 4.0 + position.z * 4.0 + position.y * 3.0);
          float w2 = cos(uTime * 1.6 + position.x * 3.0 + position.y * 3.5);
          transformed.x += uSway * hemF * w1 * 0.14;
          transformed.z += uSway * hemF * w2 * 0.09;
        }`);
  };
  mat.customProgramCacheKey = () => 'rim+sway';
  return mat;
}

/* ------------------------------------------------------------------ */
/* traveler: rounded hooded cloaked walker + hand lantern              */
/* ------------------------------------------------------------------ */
function makeTraveler(opts = {}) {
  const capeCol = new THREE.Color(opts.color !== undefined ? opts.color : 0x9a3340);
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  const uni = { uTime: { value: 0 }, uSway: { value: 0.10 } };
  const rimC = TH.rim;
  const mk = (c, rim = 0.42) => addRim(new THREE.MeshLambertMaterial({ color: c }), rimC, rim);
  const capeMat = addRim(new THREE.MeshLambertMaterial({ color: capeCol, side: THREE.DoubleSide }), rimC, 0.5);
  addSway(capeMat, uni);
  const skinMat = mk(0xf1d2b4, 0.5);
  const hairMat = mk(0xf6ead0, 0.55);
  const tunicMat = mk(0xe9dcc2, 0.4);
  const scarfMat = mk(0xe2b466, 0.35);
  const legMat = mk(0x5b423a, 0.25);
  const bootMat = mk(0x3a2820, 0.22);
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x241a1a });

  // --- slim legs (pivot at hip) + little boots
  const legGeo = new THREE.CapsuleGeometry(0.042, 0.33, 6, 10);
  const bootGeo = new THREE.CapsuleGeometry(0.054, 0.08, 4, 10);
  function mkLeg(side) {
    const pv = new THREE.Group();
    pv.position.set(side * 0.082, 0.56, 0);
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.y = -0.215;
    pv.add(leg);
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.465, 0.045);
    pv.add(boot);
    root.add(pv);
    return pv;
  }
  const legL = mkLeg(1), legR = mkLeg(-1);

  // --- small torso (cream tunic)
  {
    const g = new THREE.CapsuleGeometry(0.125, 0.20, 8, 16);
    const torso = new THREE.Mesh(g, tunicMat);
    torso.scale.set(1, 1, 0.86);
    torso.position.y = 0.79;
    root.add(torso);
  }

  // --- short cape (shoulders → mid-thigh, open at the front, sways with the wind)
  {
    const prof = new THREE.SplineCurve([
      new THREE.Vector2(0.155, 0.985),
      new THREE.Vector2(0.200, 0.905),
      new THREE.Vector2(0.250, 0.800),
      new THREE.Vector2(0.290, 0.680),
      new THREE.Vector2(0.318, 0.555),
      new THREE.Vector2(0.332, 0.455),
    ]).getPoints(22);
    const gap = 0.60;
    const geo = new THREE.LatheGeometry(prof, 30, gap, Math.PI * 2 - gap * 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ang = Math.atan2(x, z);
      const hem = 1.0 - smoothstep(0.46, 0.70, y);
      const k = 1 + hem * 0.05 * Math.sin(ang * 7.0 + 0.4) + 0.010 * Math.sin(ang * 3.0 + y * 9.0);
      p.setXYZ(i, x * k, y, z * k);
    }
    geo.computeVertexNormals();
    const cape = new THREE.Mesh(geo, capeMat);
    cape.renderOrder = 0;
    root.add(cape);
  }
  // warm scarf collar
  const scarfTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.20, 6, 10), scarfMat);
  scarfTail.position.set(0.10, 0.90, -0.20);
  scarfTail.rotation.x = -0.5;
  root.add(scarfTail);
  {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.042, 10, 26), scarfMat);
    collar.rotation.x = Math.PI / 2 + 0.06;
    collar.position.y = 0.995;
    root.add(collar);
  }

  // --- neck + round head + cream short hair + little face
  {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 10), skinMat);
    neck.position.y = 1.045; root.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.158, 20, 16), skinMat);
    head.position.y = 1.175; root.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.172, 20, 16), hairMat);
    hair.scale.set(1.0, 0.94, 1.02);
    hair.position.set(0, 1.20, -0.024);
    root.add(hair);
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12), hairMat);
    fringe.scale.set(1.0, 0.5, 0.56);
    fringe.position.set(0, 1.265, 0.085);
    root.add(fringe);
    for (const sd of [-1, 1]) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), hairMat);
      tuft.scale.set(0.66, 1.25, 0.8);
      tuft.position.set(sd * 0.138, 1.115, 0.02);
      root.add(tuft);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), darkMat);
      eye.position.set(sd * 0.055, 1.17, 0.146);
      root.add(eye);
    }
  }

  // --- arms (pivot at shoulder) with mitten hands; lantern hangs from the right hand
  function mkArm(side) {
    const pv = new THREE.Group();
    pv.position.set(side * 0.158, 0.925, 0);
    pv.rotation.z = side * 0.22;
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.17, 6, 10), tunicMat);
    sleeve.position.y = -0.118;
    pv.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), skinMat);
    hand.position.y = -0.238;
    pv.add(hand);
    root.add(pv);
    return pv;
  }
  const armL = mkArm(1), armR = mkArm(-1);

  // --- hand lantern (pivot at the hand so it swings)
  const lantern = new THREE.Group();
  lantern.position.set(0, -0.262, 0.045);
  {
    const bronze = new THREE.MeshLambertMaterial({ color: 0x5a4a30, emissive: 0x271c0c, emissiveIntensity: 0.8 });
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0075, 6, 14, Math.PI), bronze);
    handle.position.y = -0.005;
    lantern.add(handle);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.028, 12), bronze);
    cap.position.y = -0.032; lantern.add(cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.045, 0.024, 12), bronze);
    base.position.y = -0.205; lantern.add(base);
  }
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), new THREE.MeshLambertMaterial({
    color: 0xffd9a0, emissive: 0xff9a3c, emissiveIntensity: 2.3, transparent: true, opacity: 0.92
  }));
  glass.scale.set(1, 1.16, 1);
  glass.position.y = -0.122;
  lantern.add(glass);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
  core.position.y = -0.122;
  lantern.add(core);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb157, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.62 }));
  glow.position.y = -0.122;
  glow.scale.set(1.3, 1.3, 1);
  lantern.add(glow);
  const light = new THREE.PointLight(0xffd2a0, 1.8, 8.0, 2.0);
  light.position.y = -0.122;
  lantern.add(light);
  armR.add(lantern);

  // --- faint star-diamond mark on the back of the cape
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.062), new THREE.MeshBasicMaterial({
    color: 0xfff0c0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide
  }));
  mark.rotation.z = Math.PI / 4;
  mark.position.set(0, 0.74, -0.243);
  root.add(mark);
  const markGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe49c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.55 }));
  markGlow.position.set(0, 0.74, -0.235);
  markGlow.scale.set(0.42, 0.42, 1);
  root.add(markGlow);

  // --- soft grounding shadow blob
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.95), new THREE.MeshBasicMaterial({
    map: shadowTex, color: 0x030611, transparent: true, opacity: 0.46, depthWrite: false, fog: false
  }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  group.add(blob);

  let orb = null, orbGlow = null;
  if (opts.orb) {
    orb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe6b0 }));
    orb.position.y = 1.80; root.add(orb);
    orbGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.85 }));
    orbGlow.position.y = 1.80; orbGlow.scale.set(1.15, 1.15, 1); root.add(orbGlow);
  }

  return {
    group, root, lantern, light, glow, glass, scarfTail, orb, orbGlow,
    legL, legR, armL, armR, mark, markGlow,
    cloakUni: uni,
    walkPhase: rnd() * 6.28, seed: rnd() * 6.28,
    status: '', statusSprite: null, statusCanvas: null
  };
}
function disposeTraveler(tr) {
  tr.group.traverse(o => {
    if (o.isMesh || o.isSprite) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map && o.material.map.isCanvasTexture && o.material.map !== glowTex && o.material.map !== shadowTex) o.material.map.dispose();
        o.material.dispose();
      }
    }
  });
}
function animateTraveler(tr, dt, t, movingF, breathing) {
  const ph = tr.walkPhase;
  tr.root.position.y = Math.abs(Math.sin(ph)) * 0.045 * movingF;
  tr.root.rotation.z = Math.sin(ph) * 0.045 * movingF;
  tr.root.rotation.x = 0.07 * movingF;
  tr.cloakUni.uTime.value = t;
  tr.cloakUni.uSway.value = 0.08 + 0.26 * movingF + (breathing ? 0.05 * Math.sin(t * 1.1) : 0);
  const br = breathing ? Math.sin(t * 1.1) : Math.sin(t * 1.25 + tr.seed) * 0.28;
  tr.root.scale.set(1 + 0.008 * br, 1 + 0.016 * br, 1 + 0.008 * br);
  tr.scarfTail.rotation.x = -0.5 + Math.sin(t * 2.3 + tr.seed) * 0.10 + 0.25 * movingF;
  tr.scarfTail.rotation.z = Math.sin(t * 1.9 + tr.seed * 1.3) * 0.12 + 0.14 * movingF;
  // alternating legs + arm swing
  tr.legL.rotation.x = -Math.sin(ph) * 0.66 * movingF;
  tr.legR.rotation.x = Math.sin(ph) * 0.66 * movingF;
  tr.armL.rotation.x = Math.sin(ph) * 0.55 * movingF;
  tr.armR.rotation.x = -Math.sin(ph) * 0.42 * movingF;
  tr.lantern.rotation.z = 0.03 + Math.sin(t * 2.0 + tr.seed + Math.sin(ph) * 0.7) * (0.10 + 0.16 * movingF);
  tr.lantern.rotation.x = -0.06 * movingF + Math.sin(ph * 2.0) * 0.05 * movingF;
  const fl = 0.88 + 0.09 * Math.sin(t * 7.3 + tr.seed) + 0.03 * Math.sin(t * 13.1 + tr.seed * 2.0);
  tr.light.intensity = (breathing ? 2.4 : 1.8) * fl;
  tr.glow.material.opacity = (0.60 + (breathing ? 0.12 : 0.0)) * fl;
  tr.glass.material.emissiveIntensity = 2.2 * fl;
  if (tr.mark) { tr.mark.material.opacity = 0.62 + 0.28 * Math.sin(t * 1.7 + tr.seed); tr.markGlow.material.opacity = 0.40 + 0.22 * Math.sin(t * 1.7 + tr.seed); }
  if (tr.orb) {
    const oy = 1.80 + Math.sin(t * 1.5 + tr.seed) * 0.05;
    tr.orb.position.y = oy; tr.orbGlow.position.y = oy;
    tr.orbGlow.material.opacity = breathing ? 1.0 : 0.78 + Math.sin(t * 2.4 + tr.seed) * 0.1;
  }
}
function setStatus(tr, text) {
  text = String(text || '').slice(0, 16).trim();
  if (text === tr.status) return;
  tr.status = text;
  if (!text) { if (tr.statusSprite) tr.statusSprite.visible = false; return; }
  if (!tr.statusSprite) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(2.6, 0.65, 1); sp.position.set(0, 2.02, 0);
    tr.root.add(sp);
    tr.statusSprite = sp; tr.statusCanvas = cv;
  }
  const ctx = tr.statusCanvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = '500 34px -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(4, 8, 24, 0.9)'; ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(243, 237, 222, 0.96)';
  ctx.fillText(text, 128, 34);
  tr.statusSprite.material.map.needsUpdate = true;
  tr.statusSprite.visible = true;
}

/* ------------------------------------------------------------------ */
/* sound engine — pure WebAudio synthesis (SKY × Arise palette)        */
/* ------------------------------------------------------------------ */
const BGM_VOL = 0.22;
let soundMuted = false;
try { soundMuted = localStorage.getItem('nook_muted') === '1'; } catch (_) {}
if (/[?&]sound=on/.test(location.search)) {
  soundMuted = false;
  try { localStorage.setItem('nook_muted', '0'); } catch (_) {}
}
const audio = {
  ctx: null, out: null, wetIn: null, delayIn: null, noiseBuf: null,
  on: !soundMuted, nextChime: 0, lastStep: 0, breathNodes: null,
  windGain: null, lapGain: null, ambNodes: [], ambNext: { a: 0, b: 0, c: 0 }, bgm: null
};
const PENTA_HI = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51];
const PENTA_MID = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];

function makeImpulse(ctx, seconds, decay) {
  const rate = ctx.sampleRate, len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const w = Math.random() * 2 - 1;
      lp = lp * 0.86 + w * 0.14;
      d[i] = lp * Math.pow(1 - t, decay) * (1 - Math.exp(-i / (rate * 0.012)));
    }
  }
  return buf;
}
function makeNoiseBuffer(ctx) {
  const len = Math.floor(ctx.sampleRate * 4);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      // cheap pink-ish noise
      b0 = 0.99765 * b0 + w * 0.0990460;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
    }
  }
  return buf;
}

function makeWhiteBuffer(ctx) {
  const len = Math.floor(ctx.sampleRate * 3);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
  }
  return buf;
}
function voiceSend(node, wetAmt = 0.5, delayAmt = 0.25) {
  const ctx = audio.ctx;
  node.connect(audio.out);
  if (wetAmt > 0 && audio.wetIn) {
    const g = ctx.createGain(); g.gain.value = wetAmt;
    node.connect(g); g.connect(audio.wetIn);
  }
  if (delayAmt > 0 && audio.delayIn) {
    const g = ctx.createGain(); g.gain.value = delayAmt;
    node.connect(g); g.connect(audio.delayIn);
  }
}
function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  const ctx = new AC();
  audio.ctx = ctx;
  const out = ctx.createGain(); out.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3.2; comp.attack.value = 0.01; comp.release.value = 0.35;
  out.connect(comp); comp.connect(ctx.destination);
  audio.out = out;

  // convolution reverb (procedural impulse) + stereo feedback delay
  const conv = ctx.createConvolver();
  conv.buffer = makeImpulse(ctx, 3.6, 2.4);
  const wetGain = ctx.createGain(); wetGain.gain.value = 0.85;
  wetGain.connect(conv); conv.connect(out);
  audio.wetIn = wetGain;
  const delayIn = ctx.createGain(); delayIn.gain.value = 0.6;
  const delay = ctx.createDelay(2.0); delay.delayTime.value = 0.44;
  const fb = ctx.createGain(); fb.gain.value = 0.36;
  const fbLp = ctx.createBiquadFilter(); fbLp.type = 'lowpass'; fbLp.frequency.value = 1700;
  delayIn.connect(delay); delay.connect(fbLp); fbLp.connect(fb); fb.connect(delay);
  const delayOut = ctx.createGain(); delayOut.gain.value = 0.5;
  fbLp.connect(delayOut); delayOut.connect(out); delayOut.connect(wetGain);
  audio.delayIn = delayIn;

  audio.noiseBuf = makeNoiseBuffer(ctx);

  // element ambience bed (wood · fire · earth · metal · water are clearly different)
  buildAmbient();
  // original procedural BGM layer (felt piano / harp / pads — very quiet, per element key & progression)
  if (window.NookBGM && !audio.bgm) {
    audio.bgm = window.NookBGM.make(ctx, out, { element: EL, volume: BGM_VOL, wetNode: audio.wetIn, wet: 0.9 });
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* element ambience — 5 distinct beds + scheduled voices               */
/* ------------------------------------------------------------------ */
function buildAmbient() {
  const ctx = audio.ctx, out = audio.out, wet = audio.wetIn;
  const A = [];
  audio.ambNodes = A;
  audio.ambNext = { a: 0, b: 0, c: 0 };
  const white = audio.whiteBuf || (audio.whiteBuf = makeWhiteBuffer(ctx));
  const track = (n) => { A.push(n); return n; };
  function loopNoise(rate, buf) { const s = ctx.createBufferSource(); s.buffer = buf || audio.noiseBuf; s.loop = true; s.playbackRate.value = rate || 1; s.start(); track(s); return s; }
  function gn(v) { const g = ctx.createGain(); g.gain.value = v; track(g); return g; }
  function bq(type, freq, q) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q != null) f.Q.value = q; track(f); return f; }
  function lfo(freq, depth, param) {
    const o = ctx.createOscillator(); o.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = depth;
    o.connect(g); g.connect(param); o.start(); track(o); track(g);
  }
  function wetSend(g, w) { const s = ctx.createGain(); s.gain.value = w; g.connect(s); s.connect(wet); track(s); }
  audio.windGain = null; audio.lapGain = null;

  if (EL === 'wood') {
    // 木 · 봄 숲 — 나뭇잎 사각거림(중고역) + 맑은 시냇물 + 새 지저귐(예약). 저역 거의 없음
    const r1 = loopNoise(1.0, white); const b1 = bq('bandpass', 2200, 0.55); const g1 = gn(0.105);
    r1.connect(b1); b1.connect(g1); g1.connect(out); lfo(0.13, 0.04, g1.gain); wetSend(g1, 0.25);
    const r2 = loopNoise(1.2, white); const b2 = bq('bandpass', 5200, 0.8); const g2 = gn(0.085);
    r2.connect(b2); b2.connect(g2); g2.connect(out); lfo(0.27, 0.024, g2.gain);
    const st = loopNoise(1.4, white); const sb = bq('bandpass', 3000, 1.3); const sg = gn(0.062);
    st.connect(sb); sb.connect(sg); sg.connect(out); lfo(0.46, 0.016, sg.gain); wetSend(sg, 0.3);
    const lw = loopNoise(0.8); const lf = bq('lowpass', 240, 0.4); const lg = gn(0.018);
    lw.connect(lf); lf.connect(lg); lg.connect(out); lfo(0.06, 0.02, lg.gain);
  } else if (EL === 'fire') {
    // 火 · 여름 밤 — 장작 모닥불(저중역 크래클) + 귀뚜라미(예약) + 따뜻한 저역 패드
    const cr = loopNoise(1.1); const cb = bq('bandpass', 900, 0.55); const cg = gn(0.110);
    cr.connect(cb); cb.connect(cg); cg.connect(out); lfo(0.37, 0.035, cg.gain);
    const hi = loopNoise(1.2, white); const hb = bq('bandpass', 3200, 0.8); const hg = gn(0.026);
    hi.connect(hb); hb.connect(hg); hg.connect(out);
    const ro = loopNoise(0.7); const rf = bq('lowpass', 190, 0.5); const rg = gn(0.165);
    ro.connect(rf); rf.connect(rg); rg.connect(out); lfo(0.22, 0.05, rg.gain);
    const p1 = ctx.createOscillator(); p1.type = 'triangle'; p1.frequency.value = 98; p1.start(); track(p1);
    const p2 = ctx.createOscillator(); p2.type = 'triangle'; p2.frequency.value = 147; p2.detune.value = 4; p2.start(); track(p2);
    const pl = bq('lowpass', 330, 0.5); const pg = gn(0.060);
    p1.connect(pl); p2.connect(pl); pl.connect(pg); pg.connect(out);
  } else if (EL === 'earth') {
    // 土 · 환절기 들판 — 넓은 중역 들바람 + 풀밭 스침 + 낮은 흙/도자기 공명 벨(예약)
    const w1 = loopNoise(0.85); const b1 = bq('bandpass', 520, 0.38); const g1 = gn(0.26);
    w1.connect(b1); b1.connect(g1); g1.connect(out); lfo(0.055, 0.06, g1.gain); wetSend(g1, 0.3);
    const w2 = loopNoise(0.7); const lf = bq('lowpass', 150, 0.5); const g2 = gn(0.030);
    w2.connect(lf); lf.connect(g2); g2.connect(out);
    const gr = loopNoise(1.2, white); const hb = bq('highpass', 3600, 0.6); const g3 = gn(0.020);
    gr.connect(hb); hb.connect(g3); g3.connect(out); lfo(0.14, 0.01, g3.gain);
  } else if (EL === 'metal') {
    // 金 · 가을 갈대밭 — 메인: 맑고 길게 울리는 싱잉볼(기본음 + 비조화 배음 + 느린 맥놀이/비브라토), 뒤쪽: 낮춘 갈대 바람
    const bowl = 392.0;
    const parts = [[1, 0.055, 0], [1.004, 0.032, 0], [2.71, 0.020, 6], [5.12, 0.009, -5], [8.3, 0.003, 0]];
    parts.forEach((pp, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = bowl * pp[0]; o.detune.value = pp[2]; o.start(); track(o);
      const g = gn(pp[1]); o.connect(g); g.connect(out); wetSend(g, 0.55);
      lfo(0.17 + i * 0.03, pp[1] * 0.22, g.gain);   // 느린 숨쉬듯한 여운
      lfo(0.13 + i * 0.02, 1.5, o.frequency);       // 느린 비브라토
    });
    const m1 = loopNoise(1.1, white); const b1 = bq('bandpass', 3900, 1.1); const g1 = gn(0.040);
    m1.connect(b1); b1.connect(g1); g1.connect(out); lfo(0.07, 1300, b1.frequency); lfo(0.11, 0.012, g1.gain); wetSend(g1, 0.25);
    const m2 = loopNoise(1.3, white); const b2 = bq('bandpass', 6400, 0.9); const g2 = gn(0.016);
    m2.connect(b2); b2.connect(g2); g2.connect(out);
    const lw = loopNoise(0.7); const lf = bq('lowpass', 110, 0.5); const lg = gn(0.015);
    lw.connect(lf); lf.connect(lg); lg.connect(out);
  } else {
    // 水 · 겨울 밤 호수 — 잠 잘 오는 부드러운 빗소리 백색소음
    //   저역 빗줄기(~180–550Hz) + 중역 빗방울 베드(~800–2400Hz, 로우패스 롤오프, 5kHz+ 고역 컷) + 물방울 톡톡(예약) + 은은한 유리 하프(예약)
    const lowRain = loopNoise(0.8); const lrb = bq('bandpass', 330, 0.5); const lrg = gn(0.165);
    lowRain.connect(lrb); lrb.connect(lrg); lrg.connect(out); lfo(0.07, 0.035, lrg.gain); wetSend(lrg, 0.2);
    audio.windGain = lrg;
    const midRain = loopNoise(1.05, white); const mrb = bq('bandpass', 1500, 0.45); const mrl = bq('lowpass', 2400, 0.5); const mrg = gn(0.100);
    midRain.connect(mrb); mrb.connect(mrl); mrl.connect(mrg); mrg.connect(out); lfo(0.11, 0.024, mrg.gain); wetSend(mrg, 0.3);
    audio.lapGain = mrg;
    const sub = loopNoise(0.7); const sl = bq('lowpass', 90, 0.5); const sg2 = gn(0.050);
    sub.connect(sl); sl.connect(sg2); sg2.connect(out);
  }
}

function playBirdCall() {
  if (!audio.on || !audio.ctx) return;
  const ctx = audio.ctx, now = ctx.currentTime;
  const n = 2 + Math.floor(Math.random() * 4);
  const base = 2300 + Math.random() * 1300;
  for (let i = 0; i < n; i++) {
    const t0 = now + i * (0.09 + Math.random() * 0.07);
    const o = ctx.createOscillator(); o.type = Math.random() < 0.5 ? 'sine' : 'triangle';
    const f0 = base * (0.9 + Math.random() * 0.25);
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(f0 * (1.18 + Math.random() * 0.3), t0 + 0.055);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.92, t0 + 0.12);
    const g = ctx.createGain(); const amp = 0.04 + Math.random() * 0.045;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(amp, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
    o.connect(g); voiceSend(g, 0.55, 0.2);
    o.start(t0); o.stop(t0 + 0.16);
  }
}
function playCricketTrill() {
  if (!audio.on || !audio.ctx) return;
  const ctx = audio.ctx, now = ctx.currentTime;
  const n = 3 + Math.floor(Math.random() * 3);
  const f = 3900 + Math.random() * 800;
  for (let i = 0; i < n; i++) {
    const t0 = now + i * 0.075;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = ctx.createGain(); const a = 0.018 + Math.random() * 0.02;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(a, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
    o.connect(g); voiceSend(g, 0.45, 0.15);
    o.start(t0); o.stop(t0 + 0.05);
  }
}
function playFireCrackleBurst() {
  if (!audio.on || !audio.ctx) return;
  const n = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) noiseBurst(0.03 + Math.random() * 0.03, 'bandpass', 1600 + Math.random() * 2400, 1.4, 0.05 + Math.random() * 0.08, 0.2, i * 0.03);
}
function playGlassHarpNote() {
  if (!audio.on || !audio.ctx) return;
  const f = PENTA_HI[Math.floor(Math.random() * PENTA_HI.length)];
  softBell(f, 0, 0.020, 3.8, 'sine');
  if (Math.random() < 0.4) softBell(PENTA_HI[Math.min(PENTA_HI.length - 1, PENTA_HI.indexOf(f) + 2)] || f * 1.5, 0.42, 0.014, 4.2, 'sine');
}
function playCeladonBell() {
  if (!audio.on || !audio.ctx) return;
  softBell(196.0, 0, 0.055, 5.2, 'sine');
  softBell(293.66, 0.06, 0.038, 4.4, 'sine');
  softBell(392.0, 0.16, 0.022, 3.2, 'triangle');
  pulseResonance();
}
function playWindChime() {
  if (!audio.on || !audio.ctx) return;
  pulseResonance();
  const bases = [440.0, 523.25, 587.33, 659.25];
  const base = bases[Math.floor(Math.random() * bases.length)];
  const parts = [[1, 0.050], [1.004, 0.030], [2.71, 0.020], [5.12, 0.008]];
  parts.forEach(([m, g], i) => softBell(base * m, i * 0.05 + Math.random() * 0.02, g, 4.6 / (1 + i * 0.3), 'sine'));
}
function playRainDrop() {
  if (!audio.on || !audio.ctx) return;
  const ctx = audio.ctx, now = ctx.currentTime + Math.random() * 0.05;
  const f = 650 + Math.random() * 900;
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.07);
  const g = ctx.createGain(); const a = 0.016 + Math.random() * 0.020;
  g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(a, now + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  o.connect(g); voiceSend(g, 0.5, 0.2); o.start(now); o.stop(now + 0.18);
  if (Math.random() < 0.35) noiseBurst(0.05, 'bandpass', 1700, 1.5, 0.014, 0.3);
}
function ambientTick(t) {
  if (!audio.on || !audio.ctx) return;
  const nx = audio.ambNext;
  if (EL === 'wood') {
    if (t >= nx.a) { nx.a = t + 1.5 + Math.random() * 2.8; playBirdCall(); }
  } else if (EL === 'fire') {
    if (t >= nx.a) { nx.a = t + 0.16 + Math.random() * 0.38; playFireCrackleBurst(); }
    if (t >= nx.b) { nx.b = t + 1.3 + Math.random() * 2.4; playCricketTrill(); }
  } else if (EL === 'earth') {
    if (t >= nx.a) { nx.a = t + 7.5 + Math.random() * 8.5; playCeladonBell(); }
  } else if (EL === 'metal') {
    if (t >= nx.a) { nx.a = t + 4.2 + Math.random() * 4.8; playWindChime(); }
    if (t >= nx.b) { nx.b = t + 16 + Math.random() * 12; playCeladonBell(); }
  } else {
    if (t >= nx.a) { nx.a = t + 0.22 + Math.random() * 0.75; playRainDrop(); }
    if (t >= nx.b) { nx.b = t + 15 + Math.random() * 11; playGlassHarpNote(); }
  }
}

function softBell(freq, whenOffset, gainVal, dur, type = 'sine') {
  if (!audio.ctx || !audio.out) return;
  const ctx = audio.ctx;
  const now = ctx.currentTime + (whenOffset || 0);
  const g = ctx.createGain(); g.gain.value = 0;
  const o1 = ctx.createOscillator(); o1.type = type; o1.frequency.value = freq;
  const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.004;
  const g2 = ctx.createGain(); g2.gain.value = 0.10;
  o1.connect(g); o2.connect(g2); g2.connect(g);
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(gainVal, now + 0.018);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o1.start(now); o2.start(now); o1.stop(now + dur + 0.05); o2.stop(now + dur + 0.05);
  voiceSend(g, 0.75, 0.4);
}

function noiseBurst(dur, filterType, freq, q, gainVal, wet = 0.15, whenOffset = 0) {
  if (!audio.ctx) return;
  const ctx = audio.ctx;
  const now = ctx.currentTime + (whenOffset || 0);
  const src = ctx.createBufferSource();
  src.buffer = audio.noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.015, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(f); f.connect(g);
  voiceSend(g, wet, 0.08);
  src.start(now, Math.random() * 2.0, dur + 0.05);
}

function playFootstep(surface) {
  if (!audio.on || !audio.ctx) return;
  const ctx = audio.ctx, now = ctx.currentTime;
  if (now - audio.lastStep < 0.15) return;
  audio.lastStep = now;
  if (surface === 'stone') {
    const o = ctx.createOscillator(); o.type = 'sine';
    const f0 = 175 + Math.random() * 40;
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.52, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.115 + Math.random() * 0.025, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    o.connect(g); voiceSend(g, 0.30, 0.06);
    o.start(now); o.stop(now + 0.2);
    noiseBurst(0.035, 'bandpass', 650 + Math.random() * 320, 1.2, 0.05, 0.2);
  } else {
    const dur = 0.085 + Math.random() * 0.05;
    const src = ctx.createBufferSource(); src.buffer = audio.noiseBuf;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 1200; bp.Q.value = 0.65;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.11 + Math.random() * 0.035, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(hp); hp.connect(bp); bp.connect(g);
    voiceSend(g, 0.10, 0.0);
    src.start(now, Math.random() * 2.0, dur + 0.05);
  }
}

function playLanternChime() {
  if (!audio.on || !audio.ctx) return;
  const base = Math.floor(Math.random() * 3);
  const notes = [PENTA_HI[base], PENTA_HI[base + 1], PENTA_HI[base + 3]];
  softBell(notes[0], 0.0, 0.085, 2.8, 'sine');
  softBell(notes[1], 0.13, 0.065, 2.4, 'triangle');
  softBell(notes[2], 0.28, 0.055, 3.4, 'sine');
}
function playRippleSound() {
  if (!audio.on || !audio.ctx) return;
  const ctx = audio.ctx, now = ctx.currentTime;
  // water drop with a gentle downward glide
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(960 + Math.random() * 120, now);
  o.frequency.exponentialRampToValueAtTime(470, now + 0.14);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(0.075, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
  o.connect(g); voiceSend(g, 0.7, 0.25);
  o.start(now); o.stop(now + 0.4);
  // wide shimmering swell
  noiseBurst(1.8, 'bandpass', 2100 + Math.random() * 500, 2.6, 0.030, 0.55);
}

function playCastSound() {
  if (!audio.on || !audio.ctx) return;
  const ctx = audio.ctx, now = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(760, now);
  o.frequency.exponentialRampToValueAtTime(240, now + 0.16);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.10, now + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
  o.connect(g); voiceSend(g, 0.6, 0.25); o.start(now); o.stop(now + 0.3);
  noiseBurst(0.22, 'bandpass', 1500, 1.1, 0.06, 0.35);
  const o2 = ctx.createOscillator(); o2.type = 'sine';
  o2.frequency.setValueAtTime(520, now + 0.09); o2.frequency.exponentialRampToValueAtTime(880, now + 0.16);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.0001, now + 0.09); g2.gain.exponentialRampToValueAtTime(0.03, now + 0.10); g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  o2.connect(g2); voiceSend(g2, 0.7, 0.3); o2.start(now + 0.09); o2.stop(now + 0.22);
}
function playBiteBell() {
  if (!audio.on || !audio.ctx) return;
  softBell(1567.98, 0, 0.10, 1.1, 'sine');
  softBell(2093.0, 0.05, 0.07, 0.9, 'sine');
  softBell(1318.51, 0.11, 0.055, 1.4, 'triangle');
  noiseBurst(0.14, 'bandpass', 2200, 1.0, 0.05, 0.4);
}
function playCatchChime() {
  if (!audio.on || !audio.ctx) return;
  const seq = [587.33, 659.25, 739.99, 880.0, 1174.66];
  seq.forEach((f, i) => { softBell(f, i * 0.085, 0.085 - i * 0.008, 1.8 + i * 0.25, i % 2 ? 'triangle' : 'sine'); });
  softBell(1760, 0.46, 0.04, 2.2, 'sine');
}
function playCampfireSound() {
  if (!audio.on || !audio.ctx) return;
  noiseBurst(0.9, 'lowpass', 300, 0.7, 0.10, 0.25);
  for (let i = 0; i < 12; i++) {
    const t0 = 0.02 + i * 0.06 + Math.random() * 0.05;
    noiseBurst(0.03 + Math.random() * 0.03, 'bandpass', 1800 + Math.random() * 2400, 1.4, 0.06 + Math.random() * 0.08, 0.25, t0);
  }
}
function playBreath(on) {
  if (!audio.on || !audio.ctx) return;
  const ctx = audio.ctx, now = ctx.currentTime;
  if (on) {
    const src = ctx.createBufferSource(); src.buffer = audio.noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.85;
    bp.frequency.setValueAtTime(420, now); bp.frequency.linearRampToValueAtTime(1150, now + 1.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.042, now + 1.2); g.gain.linearRampToValueAtTime(0.018, now + 2.2);
    src.connect(bp); bp.connect(g); voiceSend(g, 0.55, 0.2);
    src.start(now);
    // warm open drone (D3 · A3 · E4)
    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0, now); droneGain.gain.linearRampToValueAtTime(0.05, now + 1.5);
    const oscs = [146.83, 220.0, 329.63].map((f, i) => {
      const o = ctx.createOscillator(); o.type = i === 2 ? 'sine' : 'triangle'; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = i === 2 ? 0.32 : 0.55;
      o.connect(og); og.connect(droneGain); o.start(now); return o;
    });
    droneGain.connect(audio.out);
    const sw = ctx.createGain(); sw.gain.value = 0.7; droneGain.connect(sw); sw.connect(audio.wetIn);
    audio.breathNodes = { src, g, droneGain, oscs, sw };
  } else if (audio.breathNodes) {
    const { src, g, droneGain, oscs } = audio.breathNodes;
    try {
      droneGain.gain.cancelScheduledValues(now); droneGain.gain.setTargetAtTime(0, now, 0.7);
      g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.45);
      oscs.forEach(o => o.stop(now + 4.0));
      src.stop(now + 2.6);
    } catch (_) {}
    audio.breathNodes = null;
  }
}
function playDistantBell(freq) {
  if (!audio.on || !audio.ctx) return;
  softBell(freq || 1174.66, 0, 0.040, 3.6, 'sine');
  softBell((freq || 1174.66) * 0.75, 0.18, 0.028, 3.2, 'sine');
}
function chimeTick(t) {
  if (!audio.on || !audio.ctx) return;
  const ctx = audio.ctx;
  if (ctx.currentTime < audio.nextChime) return;
  audio.nextChime = ctx.currentTime + 11.0 + Math.random() * 10.0;
  // sparse glassy pentatonic notes, occasionally a soft pair
  const i = Math.floor(Math.random() * PENTA_MID.length);
  softBell(PENTA_MID[i], 0, 0.026, 3.8, 'sine');
  if (Math.random() < 0.45) {
    const j = Math.min(PENTA_MID.length - 1, i + 2 + Math.floor(Math.random() * 2));
    softBell(PENTA_MID[j], 0.38 + Math.random() * 0.3, 0.018, 4.2, 'triangle');
  }
}

/* ------------------------------------------------------------------ */
/* local player + camera                                               */
/* ------------------------------------------------------------------ */
const me = makeTraveler({ orb: false, color: 0xa0353f });
me.group.name = 'traveler';
scene.add(me.group);
const P = { x: START.x, z: START.z, y: groundH(START.x, START.z), dir: Math.PI, speed: 0, breath: false, lastStep: -1 };
me.root.rotation.y = P.dir;
me.group.position.set(P.x, P.y, P.z);

/* ------------------------------------------------------------------ */
/* fishing: rod / bobber / line / bite timing (水 호숫가 · 징검다리)    */
/* ------------------------------------------------------------------ */
const rodGroup = new THREE.Group();
{
  rodGroup.position.set(0.50, 0.70, 0.12);
  rodGroup.rotation.set(1.12, 0, -0.22);
  const rodMat = new THREE.MeshLambertMaterial({ color: 0x8a6a3e, emissive: 0x2a1c0c, emissiveIntensity: 0.4 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 1.55, 6), rodMat);
  rod.position.y = 0.775;
  rodGroup.add(rod);
  rodGroup.visible = false;
  me.root.add(rodGroup);
}
const bobber = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), new THREE.MeshLambertMaterial({ color: 0xff5544, emissive: 0xff3a22, emissiveIntensity: 1.6 }));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshLambertMaterial({ color: 0xfff4dc, emissive: 0xfff0d0, emissiveIntensity: 1.0 }));
  cap.position.y = 0.07;
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a5a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.65 }));
  gl.scale.set(0.9, 0.9, 1);
  bobber.add(body, cap, gl);
  bobber.visible = false;
  scene.add(bobber);
}
const fishLineGeo = new THREE.BufferGeometry();
fishLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
const fishLine = new THREE.Line(fishLineGeo, new THREE.LineBasicMaterial({ color: 0xfff2d8, transparent: true, opacity: 0.75, depthWrite: false }));
fishLine.frustumCulled = false; fishLine.visible = false; scene.add(fishLine);
const fishing = { state: 'idle', castAt: 0, biteAt: 0, biteUntil: 0, vanishAt: 0, bob: { x: 0, z: 0 }, from: new THREE.Vector3() };
const splashes = [];
function spawnSplash(x, z, n, power) {
  for (let i = 0; i < n; i++) {
    const mat = new THREE.SpriteMaterial({ map: glowTex, color: 0xdff1ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.9 });
    const sp = new THREE.Sprite(mat);
    const sz = (0.10 + Math.random() * 0.14) * (power || 1);
    sp.scale.set(sz, sz, 1);
    sp.position.set(x + (Math.random() - 0.5) * 0.3, WATER_Y + 0.08, z + (Math.random() - 0.5) * 0.3);
    scene.add(sp);
    splashes.push({ sp, vx: (Math.random() - 0.5) * 1.1 * power, vy: (0.9 + Math.random() * 1.5) * power, vz: (Math.random() - 0.5) * 1.1 * power, life: 0.55 + Math.random() * 0.3, age: 0, base: sz });
  }
}
function updateSplashes(dt) {
  for (let i = splashes.length - 1; i >= 0; i--) {
    const s = splashes[i]; s.age += dt;
    if (s.age >= s.life) { scene.remove(s.sp); s.sp.material.dispose(); splashes.splice(i, 1); continue; }
    s.sp.position.x += s.vx * dt; s.sp.position.y += s.vy * dt; s.sp.position.z += s.vz * dt;
    s.vy -= 4.6 * dt;
    const k = 1 - s.age / s.life;
    s.sp.material.opacity = 0.9 * k; s.sp.scale.set(s.base * (0.6 + k), s.base * (0.6 + k), 1);
  }
}
function spawnRippleAt(x, z) {
  for (let k = 0; k < 2; k++) {
    const mat = new THREE.MeshBasicMaterial({ map: ringTex, color: 0xcfe6ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(rippleGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, WATER_Y + 0.03, z);
    m.userData = { age: -k * 0.28, life: 2.0 };
    m.visible = false; m.renderOrder = 2; scene.add(m); ripples.push(m);
  }
}
const _tipV = new THREE.Vector3();
function rodTipWorld() {
  rodGroup.updateWorldMatrix(true, false);
  _tipV.set(0, 1.55, 0).applyMatrix4(rodGroup.matrixWorld);
  return _tipV.clone();
}
function waterReach(x, z) {
  let px = x, pz = z;
  for (let i = 0; i < 60; i++) {
    if (isWaterAt(px, pz) && lakeSD(px, pz) < -0.8) return Math.hypot(px - x, pz - z);
    const dx = LAKE.cx - px, dz = LAKE.cz - pz, dd = Math.hypot(dx, dz) || 1;
    px += dx / dd * 0.32; pz += dz / dd * 0.32;
  }
  return 99;
}
function canFishHere() {
  return stoneInfo(P.x, P.z).d < STONE_HALF || waterReach(P.x, P.z) < 3.1;
}
function fishCastTarget() {
  const w = waterPointNear(P.x, P.z, 2.3);
  const a = Math.random() * 6.283, r = Math.random() * 0.5;
  let tx = w.x + Math.cos(a) * r, tz = w.z + Math.sin(a) * r;
  if (!isWaterAt(tx, tz) || lakeSD(tx, tz) > -0.7) { tx = w.x; tz = w.z; }
  return { x: tx, z: tz };
}
function setFishBtnMode(mode) {
  const btn = document.getElementById('btnFish'), txt = document.getElementById('btnFishTxt');
  if (!btn) return;
  btn.classList.toggle('bite', mode === 'bite');
  if (txt) txt.textContent = mode === 'bite' ? '지금 당겨!' : (mode === 'wait' ? '회수하기' : '낚시');
}
function startFishing() {
  if (fishing.state !== 'idle') return;
  if (!canFishHere()) { showPulse('물가 가까이 가야 낚싯대를 던질 수 있어'); return; }
  const tgt = fishCastTarget();
  fishing.bob.x = tgt.x; fishing.bob.z = tgt.z;
  fishing.castAt = elapsed; fishing.biteAt = 0; fishing.biteUntil = 0;
  fishing.from.copy(rodTipWorld());
  fishing.state = 'casting';
  rodGroup.visible = true; bobber.visible = true; fishLine.visible = true;
  bobber.position.set(tgt.x, WATER_Y + 0.04, tgt.z);
  setFishBtnMode('wait');
  updateFishBtnVisibility();
  showPulse('찌를 호수에 던졌어…');
}
function cancelFishing(silent) {
  if (fishing.state === 'idle') return;
  fishing.state = 'idle';
  rodGroup.visible = false; bobber.visible = false; fishLine.visible = false;
  const ba = document.getElementById('biteAlert'); if (ba) ba.hidden = true;
  document.body.classList.remove('bite');
  setFishBtnMode('idle');
  updateFishBtnVisibility();
  if (!silent) showPulse('낚싯대를 거뒀어');
}
function pullFishing() {
  if (fishing.state === 'bite') {
    const fish = NookSaju.rollFish();
    NookSaju.addFish(fish.id);
    NookSaju.addPoints(fish.points);
    const bag = NookSaju.getBag();
    const species = NookSaju.bagSpecies(bag);
    const cnt = bag[fish.id] || 1;
    spawnSplash(fishing.bob.x, fishing.bob.z, 12, 1.3);
    spawnRippleAt(fishing.bob.x, fishing.bob.z);
    playCatchChime();
    fishing.state = 'result'; fishing.vanishAt = elapsed + 0.85;
    const ba = document.getElementById('biteAlert'); if (ba) ba.hidden = true;
    document.body.classList.remove('bite');
    setFishBtnMode('idle');
    showCatchToast(fish.emoji + ' ' + fish.name + ' +' + fish.points + 'P · ' + fish.rarity + ' · 도감 ' + species + '/' + NookSaju.FISH.length + (cnt > 1 ? ' (x' + cnt + ')' : ''), 'fish');
    updatePointsUI();
  } else if (fishing.state === 'waiting' || fishing.state === 'casting') {
    showPulse('아직 입질이 없어… 찌를 지켜봐');
  }
}
function updateFishing(dt, t) {
  if (fishing.state === 'idle') return;
  const tip = rodTipWorld();
  const bx = fishing.bob.x, bz = fishing.bob.z;
  if (fishing.state === 'casting') {
    const k = Math.min(1, (elapsed - fishing.castAt) / 0.55);
    const e = 1 - Math.pow(1 - k, 2);
    const x = lerp(fishing.from.x, bx, e), z = lerp(fishing.from.z, bz, e);
    const y = lerp(fishing.from.y, WATER_Y + 0.04, e) + Math.sin(Math.PI * k) * 0.85;
    bobber.position.set(x, y, z);
    if (k >= 1) {
      spawnRippleAt(bx, bz);
      spawnSplash(bx, bz, 5, 0.6);
      playCastSound();
      fishing.state = 'waiting';
      fishing.biteAt = elapsed + 2.5 + Math.random() * 2.5;
      showPulse('입질을 기다리는 중…');
    }
  } else if (fishing.state === 'waiting') {
    bobber.position.set(bx, WATER_Y + 0.04 + Math.sin(t * 3.1) * 0.012, bz);
    if (elapsed >= fishing.biteAt) {
      fishing.state = 'bite';
      fishing.biteUntil = elapsed + 1.7;
      spawnSplash(bx, bz, 10, 1.25);
      spawnRippleAt(bx, bz);
      playBiteBell();
      camShake = 0.55;
      try { if (navigator.vibrate) navigator.vibrate([90, 50, 130]); } catch (_) {}
      const ba = document.getElementById('biteAlert'); if (ba) ba.hidden = false;
      document.body.classList.add('bite');
      setFishBtnMode('bite');
      if (calm) setCalm(false);
    }
  } else if (fishing.state === 'bite') {
    const dip = Math.min(1, (elapsed - (fishing.biteUntil - 1.7)) / 0.2);
    bobber.position.set(bx + Math.sin(t * 40) * 0.02, WATER_Y + 0.04 - 0.11 * dip + Math.sin(t * 36) * 0.02, bz);
    if (elapsed > fishing.biteUntil) {
      const ba = document.getElementById('biteAlert'); if (ba) ba.hidden = true;
      document.body.classList.remove('bite');
      cancelFishing(true);
      showCatchToast('놓쳤어… 다음엔 타이밍 맞춰 당겨!', 'miss');
    }
  } else if (fishing.state === 'result') {
    bobber.position.set(bx, WATER_Y + 0.04 + Math.sin(t * 6) * 0.02, bz);
    if (elapsed >= fishing.vanishAt) cancelFishing(true);
  }
  if (fishing.state !== 'idle') {
    bobber.rotation.y = t * 1.5;
    const arr = fishLineGeo.attributes.position.array;
    arr[0] = tip.x; arr[1] = tip.y; arr[2] = tip.z;
    arr[3] = bobber.position.x; arr[4] = bobber.position.y; arr[5] = bobber.position.z;
    fishLineGeo.attributes.position.needsUpdate = true;
  }
}

let camYaw = 0.0;
let camPitch = 0.17;
let camDist = 7.0;
let camLift = 2.5;
let calm = false;
let camShake = 0;
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();

// keep the traveller visible: raise the camera so the sight-line from the camera to the
// traveller's chest clears the terrain between them (island lip, hill shoulders, boulders)
function camClearY(tx, ty, tz, cx, cz) {
  let need = Math.max(terrainBase(cx, cz), WATER_Y) + 0.95;
  const N = 9;
  for (let i = 2; i <= N; i++) {
    const t = i / N;
    const x = tx + (cx - tx) * t, z = tz + (cz - tz) * t;
    const gh = Math.max(groundH(x, z), WATER_Y);
    const req = ty + (gh + 0.85 - ty) / t;
    if (req > need) need = req;
  }
  return Math.min(need, ty + 10.0);
}
function updateCamera(dt, snap) {
  if (calm) camYaw += dt * 0.065;
  const tx = P.x, ty = P.y + camLift, tz = P.z;
  const ch = Math.cos(camPitch) * camDist, sv = Math.sin(camPitch) * camDist;
  let cx = tx + Math.sin(camYaw) * ch, cy = ty + sv, cz = tz + Math.cos(camYaw) * ch;
  const minY = camClearY(tx, ty, tz, cx, cz);
  if (cy < minY) cy = minY;
  const k = snap ? 1 : 1 - Math.exp(-6.5 * dt);
  camPos.x = lerp(camPos.x, cx, k); camPos.y = lerp(camPos.y, cy, k); camPos.z = lerp(camPos.z, cz, k);
  const kt = snap ? 1 : 1 - Math.exp(-10 * dt);
  camTarget.x = lerp(camTarget.x, tx, kt); camTarget.y = lerp(camTarget.y, ty, kt); camTarget.z = lerp(camTarget.z, tz, kt);
  camera.position.copy(camPos);
  if (camShake > 0.001) {
    camera.position.x += (Math.random() - 0.5) * camShake * 0.5;
    camera.position.y += (Math.random() - 0.5) * camShake * 0.45;
    camera.position.z += (Math.random() - 0.5) * camShake * 0.3;
  }
  camera.lookAt(camTarget);
}

/* ------------------------------------------------------------------ */
/* input: keyboard + joystick + drag-look                              */
/* ------------------------------------------------------------------ */
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

const joyEl = document.getElementById('joy');
const knobEl = document.getElementById('joyKnob');
const joy = { active: false, id: null, x: 0, y: 0 };
const JOY_R = 38;
function joyMove(e) {
  if (!joy.active || e.pointerId !== joy.id) return;
  const r = joyEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
  joy.x = dx / JOY_R; joy.y = dy / JOY_R;
  knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
}
function joyEnd(e) {
  if (e.pointerId !== joy.id) return;
  joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
  knobEl.style.transform = 'translate(0px, 0px)';
}
joyEl.addEventListener('pointerdown', (e) => {
  joy.active = true; joy.id = e.pointerId;
  try { joyEl.setPointerCapture(e.pointerId); } catch (_) {}
  joyMove(e);
  e.preventDefault();
});
joyEl.addEventListener('pointermove', joyMove);
joyEl.addEventListener('pointerup', joyEnd);
joyEl.addEventListener('pointercancel', joyEnd);

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (calm) { setCalm(false); return; }
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  camYaw -= dx * 0.0052;
  camPitch = clamp(camPitch + dy * 0.0032, 0.04, 0.72);
});
canvas.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) drag = null; });
canvas.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) drag = null; });

function setCalm(v) {
  calm = v;
  document.body.classList.toggle('calm', v);
  document.getElementById('calmHint').hidden = !v;
}
document.getElementById('btnCalm').addEventListener('click', () => setCalm(true));

/* ------------------------------------------------------------------ */
/* network: SSE presence + move                                        */
/* ------------------------------------------------------------------ */
const ss = {
  get(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, String(v)); } catch (_) {} }
};
let sid = ss.get('osh_sid');
if (!sid || !/^[A-Za-z0-9_-]{8,64}$/.test(sid)) {
  sid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('s' + Date.now() + Math.random().toString(36).slice(2, 10));
  ss.set('osh_sid', sid);
}
const countEl = document.getElementById('count');
function postJSON(path, body) {
  return fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), keepalive: true
  }).catch(() => {});
}

const players = new Map();
let registered = false;
function createRemote(o) {
  const tr = makeTraveler({ orb: true, color: 0x7a3f5a });
  tr.x = Number.isFinite(o.x) ? o.x : 0;
  tr.z = Number.isFinite(o.z) ? o.z : 4;
  tr.dir = Number.isFinite(o.dir) ? o.dir : 0;
  tr.tx = tr.x; tr.tz = tr.z; tr.tdir = tr.dir;
  tr.y = groundH(tr.x, tr.z);
  tr.hasPos = true; tr.breath = false; tr.nearCool = 0;
  tr.group.position.set(tr.x, tr.y, tr.z);
  tr.root.rotation.y = tr.dir;
  scene.add(tr.group);
  return tr;
}
function onState(d) {
  registered = true;
  if (typeof d.count === 'number') countEl.textContent = String(d.count);
  const seen = new Set();
  (d.occupants || []).forEach((o) => {
    seen.add(o.id);
    if (o.id === sid) {
      const prev = P.breath;
      P.breath = !!o.breath;
      if (P.breath !== prev) playBreath(P.breath);
      document.getElementById('btnBreath').setAttribute('aria-pressed', o.breath ? 'true' : 'false');
      return;
    }
    let rp = players.get(o.id);
    if (!rp) { rp = createRemote(o); players.set(o.id, rp); }
    rp.tx = o.x; rp.tz = o.z; rp.tdir = o.dir;
    rp.breath = !!o.breath;
    setStatus(rp, o.status);
  });
  for (const [id, rp] of players) {
    if (!seen.has(id)) { scene.remove(rp.group); disposeTraveler(rp); players.delete(id); }
  }
}
function onMove(d) {
  if (d.id === sid) return;
  let rp = players.get(d.id);
  if (!rp) { rp = createRemote(d); players.set(d.id, rp); }
  rp.tx = d.x; rp.tz = d.z; rp.tdir = d.dir;
}
function onLantern(d) {
  spawnFloatingLantern(d.x || 0, d.z || 0);
  if (d.from === sid) { showPulse('등불 하나를 띄웠어'); playLanternChime(); }
  else playDistantBell(1174.66);
}
function onRipple(d) {
  spawnRippleNav(d.x || 0, d.z || 0);
  if (d.from === sid) { showPulse('물결을 보냈어'); playRippleSound(); }
  else playDistantBell(987.77);
}

let es = null;
function connect() {
  es = new EventSource(`/api/room/${EL}/events?sid=${encodeURIComponent(sid)}`);
  es.addEventListener('state', (e) => { try { onState(JSON.parse(e.data)); } catch (_) {} });
  es.addEventListener('move', (e) => { try { onMove(JSON.parse(e.data)); } catch (_) {} });
  es.addEventListener('lantern', (e) => { try { onLantern(JSON.parse(e.data)); } catch (_) {} });
  es.addEventListener('ripple', (e) => { try { onRipple(JSON.parse(e.data)); } catch (_) {} });
  es.addEventListener('campfire', (e) => { try { onCampfire(JSON.parse(e.data)); } catch (_) {} });
  es.onopen = () => { document.body.dataset.net = 'on'; };
  es.onerror = () => { registered = false; document.body.dataset.net = 'reconnecting'; };
}
connect();

const lastSent = { x: NaN, z: NaN, dir: NaN };
let lastPost = 0;
function sendMove(nowMs) {
  if (!registered) return;
  if (nowMs - lastPost < 300) return;
  if (Math.abs(P.x - lastSent.x) < 0.01 && Math.abs(P.z - lastSent.z) < 0.01 && Math.abs(P.dir - lastSent.dir) < 0.01) return;
  lastPost = nowMs;
  lastSent.x = P.x; lastSent.z = P.z; lastSent.dir = P.dir;
  postJSON(`/api/room/${EL}/move`, { sid, x: +P.x.toFixed(2), z: +P.z.toFixed(2), dir: +P.dir.toFixed(3) });
}
window.addEventListener('pagehide', () => { postJSON(`/api/room/${EL}/leave`, { sid }); });

function updatePlayer(dt, t, nowMs) {
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  ix += joy.x; iz += -joy.y;
  if (window.NookSajuUI && window.NookSajuUI.isOpen()) { ix = 0; iz = 0; keys.clear(); }
  const mag = Math.hypot(ix, iz);
  if (mag > 1) { ix /= mag; iz /= mag; }
  const f = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) };
  const rgt = { x: Math.cos(camYaw), z: -Math.sin(camYaw) };
  let vx = f.x * iz + rgt.x * ix;
  let vz = f.z * iz + rgt.z * ix;
  const vlen = Math.hypot(vx, vz);
  const SPEED = 3.0;
  let movingF = 0;
  if (vlen > 0.06) {
    if (fishing.state === 'casting' || fishing.state === 'waiting' || fishing.state === 'bite') cancelFishing(true);
    vx /= vlen; vz /= vlen;
    P.speed = lerp(P.speed, SPEED * Math.min(1, vlen), 1 - Math.exp(-6 * dt));
    const nx = P.x + vx * P.speed * dt;
    const nz = P.z + vz * P.speed * dt;
    if (isWalkable(nx, nz)) { P.x = nx; P.z = nz; }
    else if (isWalkable(nx, P.z)) { P.x = nx; P.speed *= 0.6; }
    else if (isWalkable(P.x, nz)) { P.z = nz; P.speed *= 0.6; }
    else P.speed *= 0.3;
    P.dir = Math.atan2(vx, vz);
    movingF = clamp(P.speed / SPEED, 0, 1);
  } else {
    P.speed = lerp(P.speed, 0, 1 - Math.exp(-8 * dt));
    movingF = clamp(P.speed / SPEED, 0, 1);
  }
  const gy = groundH(P.x, P.z);
  P.y = lerp(P.y, gy, 1 - Math.exp(-14 * dt));
  me.group.position.set(P.x, P.y, P.z);
  me.root.rotation.y += shortAngle(P.dir - me.root.rotation.y) * Math.min(1, 12 * dt);
  me.walkPhase += dt * (4.4 + 3.4 * movingF) * (movingF > 0.03 ? 1 : 0.4);
  // footsteps on each down-beat of the walk cycle
  const stepIdx = Math.floor(me.walkPhase / Math.PI);
  if (stepIdx !== P.lastStep) {
    P.lastStep = stepIdx;
    if (movingF > 0.30) playFootstep(surfaceAt(P.x, P.z));
  }
  animateTraveler(me, dt, t, movingF, P.breath);
  sendMove(nowMs);
}

function updateRemotes(dt, t) {
  for (const rp of players.values()) {
    const k = 1 - Math.exp(-11 * dt);
    rp.x = lerp(rp.x, rp.tx, k); rp.z = lerp(rp.z, rp.tz, k);
    rp.dir += shortAngle(rp.tdir - rp.dir) * Math.min(1, 14 * dt);
    const gy = groundH(rp.x, rp.z);
    rp.y = lerp(rp.y || gy, gy, 1 - Math.exp(-12 * dt));
    rp.group.position.set(rp.x, rp.y, rp.z);
    rp.root.rotation.y = rp.dir;
    const remain = Math.hypot(rp.tx - rp.x, rp.tz - rp.z);
    const mf = clamp(remain * 14, 0, 1);
    rp.walkPhase += dt * (4.4 + 3.4 * mf) * (mf > 0.04 ? 1 : 0.4);
    animateTraveler(rp, dt, t, mf, rp.breath);
    // soft distant resonance once when someone wanders close
    const dist = Math.hypot(rp.x - P.x, rp.z - P.z);
    if (dist < 8.5 && t > rp.nearCool && audio.on) {
      rp.nearCool = t + 9.0;
      playDistantBell(1318.51);
    }
  }
}

/* ------------------------------------------------------------------ */
/* floating lanterns + ripples (event fx on the lake)                  */
/* ------------------------------------------------------------------ */
const floaters = [];
function spawnFloatingLantern(x, z) {
  const w = waterPointNear(x, z, 1.2);
  const lx = w.x + (rnd() - 0.5) * 2.2;
  const lz = w.z + (rnd() - 0.5) * 2.2;
  const px = isWaterAt(lx, lz) ? lx : w.x;
  const pz = isWaterAt(lx, lz) ? lz : w.z;
  const g = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshLambertMaterial({
    color: 0xffd9a0, emissive: 0xff9a3e, emissiveIntensity: 2.4, transparent: true, opacity: 0.95
  }));
  paper.scale.set(1, 1.08, 1);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffab4d, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.85 }));
  glow.scale.set(2.9, 2.9, 1);
  g.add(paper, core, glow);
  g.position.set(px, WATER_Y + 0.2, pz);
  scene.add(g);
  floaters.push({ g, glow, paper, x0: px, z0: pz, ph: rnd() * 6.28, age: 0, life: 50 });
  if (floaters.length > 14) {
    const old = floaters.shift();
    scene.remove(old.g);
  }
}
function updateLanterns(dt, t) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.age += dt;
    if (f.age > f.life) { scene.remove(f.g); floaters.splice(i, 1); continue; }
    const fade = clamp(Math.min(1, f.age / 1.5) * Math.min(1, (f.life - f.age) / 6), 0, 1);
    f.g.position.y = WATER_Y + 0.18 + Math.sin(t * 1.3 + f.ph) * 0.03;
    f.g.position.x = f.x0 + Math.sin(t * 0.22 + f.ph) * 0.4;
    f.g.position.z = f.z0 + Math.cos(t * 0.17 + f.ph * 1.3) * 0.25;
    f.g.scale.setScalar(0.92 + 0.08 * Math.sin(t * 2.2 + f.ph));
    f.glow.material.opacity = 0.85 * fade;
    f.paper.material.opacity = 0.95 * fade;
    f.paper.material.emissiveIntensity = 2.4 * (0.9 + 0.1 * Math.sin(t * 6.0 + f.ph));
  }
}

const ripples = [];
const rippleGeo = new THREE.PlaneGeometry(1, 1);
// ripple placed on open water in front of whoever made it
function spawnRippleNav(x, z) {
  const w = waterPointNear(x, z, 1.2);
  for (let k = 0; k < 2; k++) {
    const mat = new THREE.MeshBasicMaterial({
      map: ringTex, color: 0xb9dcff, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    const m = new THREE.Mesh(rippleGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(w.x, WATER_Y + 0.03, w.z);
    m.userData = { age: -k * 0.32, life: 2.1 };
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    ripples.push(m);
  }
}
function updateRipples(dt) {
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.userData.age += dt;
    const a = r.userData.age;
    if (a < 0) continue;
    r.visible = true;
    const p = a / r.userData.life;
    if (p >= 1) { scene.remove(r); r.material.dispose(); ripples.splice(i, 1); continue; }
    const s = 1.2 + p * 11.5;
    r.scale.set(s, s, 1);
    r.material.opacity = 0.80 * (1 - p) * (1 - p);
  }
}

/* water reflection uniform feed */
const _v3 = new THREE.Vector3();
function updateWaterLights() {
  const L = waterUniforms.uLights.value;
  for (let i = 0; i < 6; i++) L[i].set(0, 0, 0, 0);
  let li = 0;
  for (const f of floaters) {
    if (li >= 3) break;
    const fade = clamp(Math.min(1, f.age / 1.5) * Math.min(1, (f.life - f.age) / 6), 0, 1);
    L[li++].set(f.g.position.x, f.g.position.z, 1.35 * fade, 0);
  }
  for (const o of propOrbs) {
    if (li >= 4) break;
    L[li++].set(o.g.position.x, o.g.position.z, 0.95, 0);
  }
  L[4].set(me.group.position.x, me.group.position.z, 1.0, 0);
  let ri = 5;
  for (const rp of players.values()) {
    if (ri > 5) break;
    L[ri++].set(rp.group.position.x, rp.group.position.z, 0.9, 0);
  }
}

/* ------------------------------------------------------------------ */
/* HUD buttons / pulse / calm / sound                                  */
/* ------------------------------------------------------------------ */
let pulseTimer = 0;
function showPulse(txt) {
  const el = document.getElementById('pulse');
  el.textContent = txt; el.classList.add('show');
  clearTimeout(pulseTimer);
  pulseTimer = setTimeout(() => el.classList.remove('show'), 1800);
}
let toastTimer = 0;
function showCatchToast(html, kind) {
  const el = document.getElementById('catchToast');
  if (!el) return;
  el.innerHTML = html;
  el.className = 'show ' + (kind || '');
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 320);
  }, 2500);
}
function updatePointsUI() {
  const v = document.getElementById('ptsVal');
  if (v) v.textContent = String(NookSaju.getPoints());
  if (window.NookSajuUI && window.NookSajuUI.refreshPoints) window.NookSajuUI.refreshPoints();
}
let ctxLast = 0, ctxFishShown = false, ctxFireShown = false;
function updateFishBtnVisibility() {
  const btn = document.getElementById('btnFish'); if (!btn) return;
  const show = fishing.state !== 'idle' || canFishHere();
  if (show !== ctxFishShown) { btn.hidden = !show; ctxFishShown = show; }
}
function updateFireBtnVisibility() {
  const btn = document.getElementById('btnFire'); if (!btn) return;
  const show = nearFireSpot();
  if (show !== ctxFireShown) { btn.hidden = !show; ctxFireShown = show; }
}
function updateContextUI() {
  updateFishBtnVisibility();
  updateFireBtnVisibility();
  const ft = document.getElementById('btnFireTxt');
  if (ft) {
    const remain = fireCooldownRemain();
    ft.textContent = remain > 0 ? ('장작까지 ' + Math.ceil(remain) + '초') : (campfire.level > 0.55 ? '장작 넣기' : '불 지피기');
  }
  const fb = document.getElementById('btnFire');
  if (fb) fb.classList.toggle('bite', nearFireSpot() && fireCooldownRemain() <= 0 && campfire.level < 0.6);
}
/* WebGL notice: soft "redrawing" state on context loss, or a hard fail with ways out */
function showGlNote(text, hard) {
  const note = document.getElementById('glNote');
  const txt = document.getElementById('glNoteTxt');
  if (!note || !txt) return;
  txt.textContent = text;
  note.hidden = false;
  note.classList.toggle('hard', !!hard);
  document.body.classList.toggle('glfail', !!hard);
  if (!hard) document.body.classList.add('ctxlost');
}
/* ---- 오행 전환 시트 (다른 오행 방으로 바로 이동) ---- */
const elSheetEl = document.getElementById('elSheet');
const elScrimEl = document.getElementById('elScrim');
const elListEl = document.getElementById('elList');
const btnElEl = document.getElementById('btnEl');
function openElSheet() {
  if (!elSheetEl || !elScrimEl) return;
  elScrimEl.hidden = false; elSheetEl.hidden = false;
  requestAnimationFrame(() => { elScrimEl.classList.add('on'); elSheetEl.classList.add('on'); });
}
function closeElSheet() {
  if (!elSheetEl) return;
  elScrimEl.classList.remove('on'); elSheetEl.classList.remove('on');
  setTimeout(() => { elScrimEl.hidden = true; elSheetEl.hidden = true; }, 260);
}
(function buildElList() {
  if (!elListEl) return;
  const soundSuffix = soundMuted ? '' : '&sound=on';
  let h = '';
  for (const key of EL_ORDER) {
    h += '<a class="el-item' + (key === EL ? ' now' : '') + '" href="?el=' + key + soundSuffix + '"' + (key === EL ? ' aria-current="page"' : '') + '>' +
      '<span class="el-han">' + HAN[key] + '</span>' +
      '<span class="el-name"><b>' + ROOM_KO[key] + '</b> · ' + ROOM_SUB[key] + '</span>' +
      (key === EL ? '<span class="el-now">지금</span>' : '') + '</a>';
  }
  elListEl.innerHTML = h;
  if (btnElEl) btnElEl.addEventListener('click', () => { if (calm) setCalm(false); openElSheet(); });
  if (elScrimEl) elScrimEl.addEventListener('click', closeElSheet);
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && elSheetEl && !elSheetEl.hidden) closeElSheet(); });
})();

const btnSajuEl = document.getElementById('btnSaju');
if (btnSajuEl) btnSajuEl.addEventListener('click', () => {
  if (!window.NookSajuUI) return;
  if (calm) setCalm(false);
  window.NookSajuUI.open({ tab: 'tendency', onOhaeng: openElSheet });
});
const btnFishEl = document.getElementById('btnFish');
if (btnFishEl) btnFishEl.addEventListener('click', () => {
  if (fishing.state === 'idle') startFishing();
  else if (fishing.state === 'bite') pullFishing();
  else if (fishing.state === 'waiting' || fishing.state === 'casting') showPulse('아직 입질이 없어… 찌를 지켜봐');
});
const btnFireEl = document.getElementById('btnFire');
if (btnFireEl) btnFireEl.addEventListener('click', () => stokeCampfire());
window.addEventListener('nook:points', updatePointsUI);
window.addEventListener('storage', (e) => { if (e.key === 'nook_points') updatePointsUI(); });
updatePointsUI();
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    if (fishing.state === 'idle' && canFishHere()) startFishing();
    else if (fishing.state === 'bite') pullFishing();
  }
});

document.getElementById('btnLantern').addEventListener('click', () => {
  if (!registered) { showPulse('연결 중…'); return; }
  postJSON(`/api/room/${EL}/lantern`, { sid });
});
document.getElementById('btnRipple').addEventListener('click', () => {
  if (!registered) { showPulse('연결 중…'); return; }
  postJSON(`/api/room/${EL}/ripple`, { sid });
});
document.getElementById('btnBreath').addEventListener('click', () => {
  if (!registered) { showPulse('연결 중…'); return; }
  const next = !P.breath;
  P.breath = next;
  document.getElementById('btnBreath').setAttribute('aria-pressed', next ? 'true' : 'false');
  postJSON(`/api/room/${EL}/breath`, { sid, on: next });
  playBreath(next);
  showPulse(next ? '숨을 고르는 중…' : '숨 고르기 끝');
});

function updateSoundBtn() {
  const b = document.getElementById('btnSound');
  if (!b) return;
  b.setAttribute('aria-pressed', audio.on ? 'true' : 'false');
  b.setAttribute('aria-label', audio.on ? '소리 켜짐 — 누르면 음소거' : '음소거됨 — 누르면 소리 켜기');
}
function unlockAudio() {
  if (soundMuted) { audio.on = false; updateSoundBtn(); return; }
  if (!audio.ctx) initAudio();
  if (!audio.ctx) return;
  try { audio.ctx.resume(); } catch (_) {}
  audio.on = true;
  const t = audio.ctx.currentTime;
  audio.out.gain.cancelScheduledValues(t);
  audio.out.gain.setTargetAtTime(0.85, t, 0.5);
  audio.nextChime = t + 2.2;
  if (audio.bgm && !audio.bgm.isRunning()) audio.bgm.start();
  updateSoundBtn();
}
function toggleSound() {   // 우상단 스피커 버튼 = 음소거 토글 (🔊 기본 ON ↔ 🔇)
  if (!soundMuted) {
    soundMuted = true; audio.on = false;
    try { localStorage.setItem('nook_muted', '1'); } catch (_) {}
    if (audio.ctx) { const t = audio.ctx.currentTime; audio.out.gain.cancelScheduledValues(t); audio.out.gain.setTargetAtTime(0.0, t, 0.12); }
    if (audio.breathNodes) playBreath(false);
    showPulse('소리 꺼짐 (음소거)');
  } else {
    soundMuted = false;
    try { localStorage.setItem('nook_muted', '0'); } catch (_) {}
    unlockAudio();
    showPulse('소리 켜짐');
  }
  updateSoundBtn();
}
document.getElementById('btnSound').addEventListener('click', toggleSound);

// 기본 ON — 로드 즉시 AudioContext 생성·resume 시도(데스크톱에선 바로 재생),
// iOS 등 자동재생이 막힌 환경에서는 첫 pointerdown/touchstart/click/keydown 1회에 unlock (스피커 음소거 버튼은 제외)
(function initAudioAuto() {
  if (!soundMuted) unlockAudio();
  updateSoundBtn();
  const evs = ['pointerdown', 'touchstart', 'click', 'keydown'];
  function cleanup() { evs.forEach((n) => window.removeEventListener(n, arm, true)); }
  function arm(e) {
    const t = e && e.target;
    if (t && t.closest && t.closest('#btnSound')) return;   // 음소거 버튼 제외
    cleanup();
    if (!soundMuted) unlockAudio();
  }
  evs.forEach((n) => window.addEventListener(n, arm, true));
})();
document.addEventListener('visibilitychange', () => {
  if (!audio.ctx) return;
  if (document.hidden) audio.ctx.suspend();
  else if (audio.on) audio.ctx.resume();
});

/* ------------------------------------------------------------------ */
/* resize + main loop                                                  */
/* ------------------------------------------------------------------ */
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  snowUniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

const clock = new THREE.Clock();
let elapsed = 0, started = false, readyShown = false;
let fpsFrames = 0, fpsT = performance.now(), fpsValue = 0;

updateCamera(0, true);
sky.position.copy(camera.position);
renderer.render(scene, camera);

function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;
  updatePlayer(dt, elapsed, nowMs || performance.now());
  updateCamera(dt, false);
  sky.position.copy(camera.position);
  skyUniforms.uTime.value = elapsed;
  waterUniforms.uTime.value = elapsed;
  waterUniforms.uCam.value.copy(camera.position);
  updateWaterLights();
  updateClouds(elapsed);
  updateRays(elapsed);
  updateMist(elapsed);
  for (const L of particleLayers) updateSnowLayer(L, dt, elapsed, L.wind);
  snowUniforms.uTime.value = elapsed;
  updateProps(dt, elapsed);
  updateRemotes(dt, elapsed);
  updateLanterns(dt, elapsed);
  updateRipples(dt);
  updateCampfire(dt, elapsed);
  updateFishing(dt, elapsed);
  updateSplashes(dt);
  ambientTick(elapsed);
  if (elapsed - ctxLast > 0.15) { ctxLast = elapsed; updateContextUI(); }
  if (camShake > 0.002) camShake *= Math.exp(-6.5 * dt); else camShake = 0;
  for (const gp of glowPools) gp.m.material.opacity = gp.op * (0.9 + 0.1 * Math.sin(elapsed * 2.6 + gp.ph));
  chimeTick(elapsed);
  renderer.render(scene, camera);
  fpsFrames++;
  const nowR = performance.now();
  if (nowR - fpsT >= 1000) { fpsValue = Math.round(fpsFrames * 1000 / (nowR - fpsT)); fpsFrames = 0; fpsT = nowR; }
  if (!readyShown) {
    readyShown = true;
    document.body.classList.add('ready');
    setTimeout(() => { if (!started) { started = true; document.body.classList.add('started'); } }, 1100);
  }
}
requestAnimationFrame(frame);

// expose a tiny debug handle for verification scripts (read-mostly)
if (DEBUG) window.__nook = {
  get pos() { return { x: +P.x.toFixed(2), z: +P.z.toFixed(2), y: +P.y.toFixed(2), dir: +P.dir.toFixed(2) }; },
  get remotes() { return Array.from(players.values()).map(p => ({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), tx: p.tx, tz: p.tz, status: p.status, breath: !!p.breath })); },
  get sid() { return sid; },
  get count() { return document.getElementById('count').textContent; },
  get registered() { return registered; },
  get floaters() { return floaters.length; },
  get floatersInfo() { return floaters.map(f => ({ x: +f.g.position.x.toFixed(2), y: +f.g.position.y.toFixed(2), z: +f.g.position.z.toFixed(2), op: +f.glow.material.opacity.toFixed(2), sc: +f.g.scale.x.toFixed(2) })); },
  get ripples() { return ripples.length; },
  get fps() { return fpsValue; },
  get cam() { return { yaw: +camYaw.toFixed(2), pitch: +camPitch.toFixed(2), dist: camDist, y: +camera.position.y.toFixed(2) }; },
  get points() { return NookSaju.getPoints(); },
  get bag() { return NookSaju.getBag(); },
  get fishing() { return { state: fishing.state, biteUntil: +fishing.biteUntil.toFixed(2), bob: { x: +fishing.bob.x.toFixed(2), z: +fishing.bob.z.toFixed(2) } }; },
  get nearWater() { return canFishHere(); },
  get nearFire() { return nearFireSpot(); },
  get campfire() { return { level: +campfire.level.toFixed(2), target: campfire.target, cd: +fireCooldownRemain().toFixed(1) }; },
  get sajuOpen() { return !!(window.NookSajuUI && window.NookSajuUI.isOpen()); },
  get el() { return EL; },
  get theme() { return { el: EL, han: HAN[EL], sub: ROOM_SUB[EL], fog: TH.fog.color, exposure: TH.exposure, particles: particleLayers.length, flowers: !!TH.flowers, props: TH.props.slice() }; },
  openEl() { openElSheet(); },
  closeEl() { closeElSheet(); },
  setJoy(x, y) { joy.x = x; joy.y = y; },
  setPos(x, z) {
    P.x = x; P.z = z; P.y = groundH(x, z);
    me.group.position.set(P.x, P.y, P.z);
    updateCamera(0, true);
  },
  setView(o = {}) {
    if (o.yaw !== undefined) camYaw = o.yaw;
    if (o.pitch !== undefined) camPitch = o.pitch;
    if (o.dist !== undefined) camDist = o.dist;
    if (o.ty !== undefined) camLift = o.ty;
    updateCamera(0, true);
  },
  walkable(x, z) { return isWalkable(x, z); },
  ground(x, z) { return +groundH(x, z).toFixed(2); },
  surface(x, z) { return surfaceAt(x, z); },
  lakeSD(x, z) { return +lakeSD(x, z).toFixed(2); },
  islandId(x, z) { return +islandId(x, z).toFixed(2); },
  audio() { return { on: audio.on, muted: soundMuted, state: audio.ctx ? audio.ctx.state : 'none', initialized: !!audio.ctx, bgm: !!audio.bgm }; },
  bgmVolume(v) { if (audio.bgm) audio.bgm.setVolume(v); return v; },
  audioIsolate() {   // verification only: cut the ambience beds and hold scheduled voices
    if (!audio.ctx) return false;
    try {
      for (const n of audio.ambNodes) { try { if (n.stop) n.stop(); } catch (_) {} try { n.disconnect(); } catch (_) {} }
      audio.ambNodes = [];
    } catch (_) {}
    audio.nextChime = audio.ctx.currentTime + 3600;
    audio.ambNext = { a: 1e9, b: 1e9, c: 1e9 };
    return true;
  },
  vis(name, on) { let n = 0; scene.traverse(o => { if (o.name === name) { o.visible = !!on; n++; } }); return n; },
  get scene() { return scene; },
  playTest(kind) {
    if (!audio.on) return false;
    if (kind === 'lantern') playLanternChime();
    else if (kind === 'ripple') playRippleSound();
    else if (kind === 'breath') playBreath(true);
    else if (kind === 'bell') playDistantBell(1174.66);
    else if (kind === 'stepSnow') playFootstep('snow');
    else if (kind === 'stepStone') playFootstep('stone');
    else if (kind === 'cast') playCastSound();
    else if (kind === 'bite') playBiteBell();
    else if (kind === 'catch') playCatchChime();
    else if (kind === 'campfire') playCampfireSound();
    else if (kind === 'bird') playBirdCall();
    else if (kind === 'cricket') playCricketTrill();
    else if (kind === 'celadon') playCeladonBell();
    else if (kind === 'chime') playWindChime();
    else if (kind === 'raindrop') playRainDrop();
    return true;
  },
};
