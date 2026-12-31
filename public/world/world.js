// Nook v5 — 다섯 오행, 다섯 개의 전혀 다른 3D 월드 (worlds/*.js) 위에 도는 공용 엔진
// three.js primitives + procedural Canvas textures/shaders only. No external assets, no CDN.
import * as THREE from './vendor/three.module.js';
import { clamp, lerp, smoothstep, mulberry32, hash2, vnoise, fbm, pnoise } from './worlds/util.js';
import { createKit } from './worlds/kit.js';
import * as W_WATER from './worlds/water.js';
import * as W_WOOD from './worlds/wood.js';
import * as W_FIRE from './worlds/fire.js';
import * as W_EARTH from './worlds/earth.js';
import * as W_METAL from './worlds/metal.js';
import * as W_HUB from './worlds/hub.js';
const NookSaju = window.NookSaju;   // public/saju-data.js — 2D·3D 공용 사주·포인트·물고기 저장

/* ------------------------------------------------------------------ */
/* room params                                                         */
/* ------------------------------------------------------------------ */
const qs = new URLSearchParams(location.search);
const DEBUG = qs.has('debug');   // verification handle (window.__nook) only with ?debug
const ELS = ['hub', 'water', 'wood', 'fire', 'earth', 'metal'];
const EL = ELS.includes(qs.get('el')) ? qs.get('el') : 'hub';
const HAN = { hub: '廣', water: '水', wood: '木', fire: '火', earth: '土', metal: '金' };
const ROOM_KO = { hub: '광장', water: '수', wood: '목', fire: '화', earth: '토', metal: '금' };
const ROOM_SUB = { hub: '중앙 광장', water: '겨울 밤 바다', wood: '봄 거목의 계곡', fire: '여름 밤 절벽 신전', earth: '황금 사암 유적', metal: '가을 구름 위 종루' };
const EL_ORDER = ['hub', 'wood', 'fire', 'earth', 'metal', 'water'];
const WORLDS = { hub: W_HUB, water: W_WATER, wood: W_WOOD, fire: W_FIRE, earth: W_EARTH, metal: W_METAL };
const MOD = WORLDS[EL];
const MAP = MOD.map;
const CAM = MAP.cam;
document.getElementById('han').textContent = HAN[EL];
document.getElementById('introHan').textContent = HAN[EL];
document.getElementById('introSub').textContent = ROOM_SUB[EL];
document.title = `Nook — ${HAN[EL]} · ${ROOM_SUB[EL]}`;
document.body.dataset.el = EL;
(function stampRoom() {
  const ld = document.querySelector('#loader span'); if (ld) ld.textContent = HAN[EL];
  const cvs = document.getElementById('stage'); if (cvs) cvs.setAttribute('aria-label', `${HAN[EL]} · ${ROOM_SUB[EL]}`);
  const md = document.querySelector('meta[name="description"]'); if (md) md.content = `Nook — ${HAN[EL]} · ${ROOM_SUB[EL]}`;
})();

/* ------------------------------------------------------------------ */
/* 오행별 빛·하늘 팔레트 (지형·건축·배치는 worlds/<el>.js 가 각자 소유)   */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* 오행별 3D 테마 — 같은 지형·엔진 위에서 다섯 계절을 완전히 다른 빛으로      */
/* ------------------------------------------------------------------ */
const THEMES = {
  water: {
    bg: '#01040d', exposure: 1.14,
    fog: { color: 0x0a1c3c, density: 0.0016 },
    light: { hemiSky: 0x79bedf, hemiGround: 0x0a1220, hemiInt: 1.15, dirColor: 0xd6ecff, dirInt: 2.5, dirPos: [-26, 62, -70], fillColor: 0x34598a, fillInt: 0.40, fillPos: [22, 34, 46], ambColor: 0x14243c, ambInt: 0.45 },
    sky: { zenith: [0.0, 0.004, 0.012], upper: [0.010, 0.05, 0.16], mid: [0.031, 0.141, 0.353], horizon: [0.16, 0.30, 0.50], below: [0.149, 0.184, 0.314], glow: [0.47, 0.75, 0.87], glowAmt: 0.42, star: 1.0, aurora: 0.62, aurA: [0.10, 0.92, 0.64], aurB: [0.24, 0.78, 1.0], aurC: [0.58, 0.40, 1.0] },
    orb: { tex: 'crescent', color: 0xe6f1ff, opacity: 0.97, pos: [-30, 72, -210], scale: 46 },
    cloud: { shade: [42, 88, 142], shadeA: 0.70, lit: [150, 208, 236], litA: 1.0, tint: 0xffffff, op: 1.16, noHero: true,
      extra: [[0, -40, 66, -126, 124, 56, 1.0, 2.0], [1, 46, 62, -130, 128, 58, 1.0, 2.4], [2, 2, 86, -148, 96, 44, 0.9, 1.7], [1, -100, 52, -138, 104, 46, 0.94, 2.8], [0, 100, 50, -142, 100, 44, 0.94, 3.0], [2, -14, 38, -162, 112, 30, 0.6, 2.2], [0, 26, 34, -168, 96, 24, 0.5, 2.6]] },
    rays: { color: 0xcfe4ff, op: 1.0, pos: [33, 44, -118] },
    mist: { color: 0xbfd8ff, op: 0.65 },
    terrain: { bedDeep: [0.012, 0.02, 0.05], bedShallow: [0.05, 0.08, 0.15], base: [0.16, 0.22, 0.32], shade: [0.06, 0.10, 0.18], crest: [0.55, 0.68, 0.85], wet: [0.08, 0.13, 0.24], rock: [0.10, 0.14, 0.22], trail: [0.30, 0.40, 0.55], rim: [0.04, 0.07, 0.12] },
    water: { deep: [0.06, 0.075, 0.155], shallow: [0.149, 0.184, 0.314], skyA: [0.03, 0.08, 0.18], skyB: [0.30, 0.46, 0.66], flowA: [0.30, 0.60, 0.85], flowB: [0.47, 0.75, 0.87], flowBase: 0.015, flowAmt: 0.06, edge: [0.47, 0.75, 0.87], edgeAmt: 0.30, mistEdge: [0.30, 0.48, 0.66], moon: [0.80, 0.90, 1.0], moonAmt: 0.22, moonDir: [-30, -210], glint: [0.85, 0.93, 1.0], pool: [0.98, 0.86, 0.52], fresMix: 0.72 },
    rock: { body: [0.10, 0.14, 0.22], top: [0.55, 0.68, 0.86], topSn: [0.30, 0.65] },
    pine: { trunk: 0x0f1622, tier: 0x10263c, cap: 0x8fb0cc, tip: 0xb8d0e8 },
    reed: { stem: 0x5e6c86, head: 0x9fb2cc },
    arch: { base: [0.14, 0.20, 0.32], seam: [0.04, 0.06, 0.12], top: [0.30, 0.40, 0.56], cap: [0.10, 0.15, 0.24], glow: 0xbfd6ff },
    rim: 0x8fb6ff,
    flowers: null,
    particles: [
      { count: 380, boxW: 46, boxH: 16, sizeMin: 0.028, sizeMax: 0.070, opacity: 0.90, spMin: 0.30, spMax: 0.62, color: [0.80, 0.88, 1.0], mode: 'fall', twinkle: 0, wind: 0.12, name: 'snowFine' },
      { count: 30, boxW: 34, boxH: 12, sizeMin: 0.05, sizeMax: 0.15, opacity: 0.14, spMin: 0.06, spMax: 0.16, color: [0.80, 0.88, 1.0], mode: 'fall', twinkle: 0, wind: 0.06, name: 'snowBokeh' }
    ],
    mountain: { top: [0.030, 0.065, 0.14], bot: [0.016, 0.034, 0.075], amp: 30 }, fireBoost: 1.0, props: ['lotus', 'mistfall'], resonance: false,
    grade: { gamma: 1.55, mul: [0.55, 0.66, 0.95] }
  },
  wood: {
    bg: '#02090f', exposure: 1.08,
    fog: { color: 0x123a4a, density: 0.0018 },
    light: { hemiSky: 0x79bedf, hemiGround: 0x0c1a14, hemiInt: 1.15, dirColor: 0xe6f4d8, dirInt: 2.6, dirPos: [20, 56, 26], fillColor: 0x2f6a5a, fillInt: 0.35, fillPos: [-26, 30, -36], ambColor: 0x14302c, ambInt: 0.42 },
    sky: { zenith: [0.0, 0.005, 0.02], upper: [0.008, 0.05, 0.13], mid: [0.02, 0.10, 0.24], horizon: [0.30, 0.52, 0.60], below: [0.05, 0.12, 0.12], glow: [0.47, 0.75, 0.87], glowAmt: 0.45, star: 0.15, aurora: 0.0, aurA: [0.5, 0.95, 0.9], aurB: [0.7, 0.9, 1.0], aurC: [1.0, 0.9, 0.7] },
    orb: { tex: 'sun', color: 0xe8f0d0, opacity: 0.9, pos: [36, 58, -205], scale: 70 },
    cloud: { shade: [46, 100, 140], shadeA: 0.70, lit: [190, 228, 226], litA: 0.99, tint: 0xffffff, op: 1.15, noHero: true,
      extra: [[0, -44, 62, -128, 120, 52, 0.98, 2.2], [1, 46, 58, -132, 124, 54, 0.98, 2.6], [2, 2, 82, -150, 92, 40, 0.86, 1.8], [1, -98, 50, -140, 100, 42, 0.92, 3.0], [0, 100, 48, -144, 96, 40, 0.92, 3.2], [2, -10, 38, -164, 108, 28, 0.58, 2.2]] },
    rays: { color: 0xdff2e2, op: 0.5, pos: [26, 44, -120] },
    mist: { color: 0xbfe0e0, op: 0.6 },
    terrain: { bedDeep: [0.01, 0.035, 0.04], bedShallow: [0.03, 0.10, 0.10], base: [0.067, 0.118, 0.078], shade: [0.022, 0.05, 0.045], crest: [0.10, 0.19, 0.13], wet: [0.05, 0.11, 0.10], rock: [0.07, 0.10, 0.10], trail: [0.16, 0.24, 0.16], rim: [0.02, 0.06, 0.06] },
    water: { deep: [0.02, 0.07, 0.10], shallow: [0.03, 0.16, 0.19], skyA: [0.04, 0.14, 0.22], skyB: [0.30, 0.55, 0.62], flowA: [0.47, 0.75, 0.80], flowB: [0.85, 0.92, 0.75], flowBase: 0.015, flowAmt: 0.06, edge: [0.55, 0.75, 0.80], edgeAmt: 0.40, mistEdge: [0.45, 0.65, 0.70], moon: [0.9, 0.95, 0.8], moonAmt: 0.20, moonDir: [36, -205], glint: [0.9, 0.95, 0.9], pool: [0.98, 0.86, 0.52], fresMix: 0.60 },
    rock: { body: [0.07, 0.11, 0.10], top: [0.22, 0.36, 0.20], topSn: [0.30, 0.66] },
    pine: { trunk: 0x141c14, tier: 0x10281c, cap: 0x1c3a24, tip: 0x2c5232 },
    reed: { stem: 0x25421f, head: 0x6e8a52 },
    arch: { base: [0.09, 0.14, 0.12], seam: [0.03, 0.05, 0.05], top: [0.22, 0.34, 0.21], cap: [0.07, 0.11, 0.10], glow: 0xdcefc0 },
    rim: 0xdff4ff,
    flowers: { count: 1300, seed: 4242, size: 0.075, palette: [[0.957, 0.973, 1.0], [1.0, 0.92, 0.62], [1.0, 0.98, 0.86]] },
    particles: [
      { count: 160, boxW: 46, boxH: 16, sizeMin: 0.03, sizeMax: 0.08, opacity: 0.85, spMin: 0.24, spMax: 0.52, color: [1.0, 0.86, 0.90], mode: 'fall', twinkle: 0, wind: 0.36, blend: 'normal', name: 'petal' },
      { count: 110, boxW: 44, boxH: 14, sizeMin: 0.03, sizeMax: 0.07, opacity: 0.80, spMin: 0.22, spMax: 0.48, color: [0.78, 0.95, 0.66], mode: 'fall', twinkle: 0, wind: 0.30, blend: 'normal', name: 'leaf' },
      { count: 16, boxW: 36, boxH: 12, sizeMin: 0.05, sizeMax: 0.14, opacity: 0.14, spMin: 0.05, spMax: 0.14, color: [1.0, 0.92, 0.96], mode: 'fall', twinkle: 0, wind: 0.12, name: 'petalBokeh' }
    ],
    mountain: { top: [0.03, 0.07, 0.10], bot: [0.015, 0.04, 0.06], amp: 32 }, fireBoost: 1.0, props: ['flowers'], resonance: false,
    grade: { gamma: 1.75, mul: [0.42, 0.72, 0.62] }
  },
  fire: {
    bg: '#06030c', exposure: 1.12,
    fog: { color: 0x24101c, density: 0.0019 },
    light: { hemiSky: 0xffb988, hemiGround: 0x1a0c10, hemiInt: 1.2, dirColor: 0xffc68a, dirInt: 2.3, dirPos: [-28, 26, 24], fillColor: 0x7a3a5a, fillInt: 0.35, fillPos: [26, 26, -30], ambColor: 0x2a1622, ambInt: 0.40 },
    sky: { zenith: [0.012, 0.008, 0.045], upper: [0.05, 0.02, 0.11], mid: [0.20, 0.07, 0.16], horizon: [0.75, 0.32, 0.16], below: [0.149, 0.10, 0.12], glow: [0.98, 0.62, 0.32], glowAmt: 0.55, star: 0.8, aurora: 0.0, aurA: [1.0, 0.6, 0.4], aurB: [0.9, 0.5, 0.7], aurC: [0.6, 0.4, 0.9] },
    orb: { tex: 'sun', color: 0xff8a4a, opacity: 0.95, pos: [16, 6, -215], scale: 66 },
    cloud: { shade: [58, 26, 42], shadeA: 0.72, lit: [235, 140, 95], litA: 0.95, tint: 0xffd8c4, op: 1.12, noHero: true,
      extra: [[0, -46, 44, -128, 116, 40, 0.9, 2.4], [1, 48, 40, -132, 120, 38, 0.9, 2.8], [2, 2, 56, -150, 84, 28, 0.78, 1.8], [1, -98, 32, -140, 92, 26, 0.84, 3.0], [0, 96, 30, -144, 90, 26, 0.84, 3.2], [2, -8, 20, -160, 100, 14, 0.5, 2.2]] },
    rays: { color: 0xffa868, op: 0.95, pos: [16, 22, -130] },
    mist: { color: 0xffb08a, op: 0.6 },
    terrain: { bedDeep: [0.01, 0.008, 0.015], bedShallow: [0.04, 0.025, 0.03], base: [0.07, 0.05, 0.065], shade: [0.025, 0.018, 0.028], crest: [0.30, 0.13, 0.09], wet: [0.05, 0.04, 0.05], rock: [0.12, 0.07, 0.06], trail: [0.10, 0.08, 0.09], rim: [0.03, 0.02, 0.035] },
    water: { deep: [0.03, 0.025, 0.045], shallow: [0.16, 0.07, 0.07], skyA: [0.12, 0.05, 0.09], skyB: [0.55, 0.25, 0.16], flowA: [0.90, 0.50, 0.28], flowB: [0.70, 0.30, 0.40], flowBase: 0.02, flowAmt: 0.06, edge: [0.95, 0.60, 0.36], edgeAmt: 0.30, mistEdge: [0.85, 0.50, 0.34], moon: [1.0, 0.60, 0.30], moonAmt: 0.35, moonDir: [16, -215], glint: [1.0, 0.86, 0.62], pool: [1.0, 0.62, 0.28], fresMix: 0.60 },
    rock: { body: [0.10, 0.065, 0.06], top: [0.45, 0.22, 0.13], topSn: [0.34, 0.70] },
    pine: { trunk: 0x120c12, tier: 0x1c1418, cap: 0x3a2220, tip: 0x6a3a2a },
    reed: { stem: 0x5a3a22, head: 0x9a5a2a },
    arch: { base: [0.16, 0.09, 0.09], seam: [0.05, 0.025, 0.03], top: [0.45, 0.22, 0.13], cap: [0.10, 0.06, 0.06], glow: 0xffb066 },
    rim: 0xffc09a,
    flowers: null,
    particles: [
      { count: 90, boxW: 44, boxH: 10, sizeMin: 0.04, sizeMax: 0.13, opacity: 0.9, spMin: 0.05, spMax: 0.22, color: [1.0, 0.82, 0.46], mode: 'rise', twinkle: 1, wind: 0.05, name: 'firefly' },
      { count: 70, boxW: 40, boxH: 11, sizeMin: 0.02, sizeMax: 0.05, opacity: 0.8, spMin: 0.15, spMax: 0.42, color: [1.0, 0.58, 0.3], mode: 'rise', twinkle: 0.6, wind: 0.04, name: 'spark' },
      { count: 14, boxW: 36, boxH: 10, sizeMin: 0.05, sizeMax: 0.14, opacity: 0.12, spMin: 0.04, spMax: 0.1, color: [1.0, 0.62, 0.36], mode: 'rise', twinkle: 1, wind: 0.02, name: 'fireBokeh' }
    ],
    mountain: { top: [0.08, 0.035, 0.05], bot: [0.04, 0.018, 0.03], amp: 30 }, fireBoost: 1.32, props: ['lanterns'], resonance: false,
    grade: { gamma: 1.45, mul: [0.82, 0.55, 0.50] }
  },
  earth: {
    bg: '#070503', exposure: 1.12,
    fog: { color: 0x2a1c10, density: 0.0019 },
    light: { hemiSky: 0xffd9a0, hemiGround: 0x1a1208, hemiInt: 1.2, dirColor: 0xffc47a, dirInt: 2.4, dirPos: [22, 28, 30], fillColor: 0x8a5a2a, fillInt: 0.35, fillPos: [-26, 28, -34], ambColor: 0x2e2012, ambInt: 0.42 },
    sky: { zenith: [0.015, 0.02, 0.06], upper: [0.05, 0.05, 0.12], mid: [0.22, 0.12, 0.10], horizon: [0.85, 0.55, 0.24], below: [0.15, 0.09, 0.05], glow: [1.0, 0.72, 0.34], glowAmt: 0.55, star: 0.55, aurora: 0.0, aurA: [1, 0.9, 0.6], aurB: [1, 0.8, 0.5], aurC: [1, 0.7, 0.5] },
    orb: { tex: 'sun', color: 0xffe0a0, opacity: 0.97, pos: [-30, 26, -205], scale: 110 }, mountain: { top: [0.16, 0.09, 0.045], bot: [0.08, 0.04, 0.02], amp: 26 },
    cloud: { shade: [72, 40, 26], shadeA: 0.72, lit: [255, 205, 130], litA: 0.97, tint: 0xfff0d8, op: 1.12, noHero: true,
      extra: [[0, -44, 48, -128, 118, 44, 0.94, 2.6], [1, 48, 44, -132, 122, 42, 0.94, 3.0], [2, 2, 64, -150, 88, 30, 0.82, 1.8], [1, -100, 34, -140, 96, 28, 0.86, 3.0], [0, 98, 32, -144, 92, 28, 0.86, 3.2]] },
    rays: { color: 0xffd888, op: 1.2, pos: [-26, 30, -118] },
    mist: { color: 0xffdca8, op: 0.6 },
    terrain: { bedDeep: [0.04, 0.02, 0.01], bedShallow: [0.14, 0.08, 0.03], base: [0.20, 0.13, 0.06], shade: [0.06, 0.04, 0.025], crest: [0.42, 0.28, 0.11], wet: [0.14, 0.09, 0.04], rock: [0.14, 0.10, 0.06], trail: [0.30, 0.21, 0.10], rim: [0.06, 0.04, 0.03] },
    water: { deep: [0.05, 0.025, 0.012], shallow: [0.22, 0.12, 0.04], skyA: [0.14, 0.08, 0.04], skyB: [0.70, 0.45, 0.20], flowA: [0.95, 0.70, 0.40], flowB: [0.80, 0.50, 0.25], flowBase: 0.02, flowAmt: 0.07, edge: [0.95, 0.75, 0.45], edgeAmt: 0.35, mistEdge: [0.85, 0.66, 0.40], moon: [1.0, 0.75, 0.40], moonAmt: 0.40, moonDir: [30, -205], glint: [1.0, 0.92, 0.70], pool: [1.0, 0.75, 0.35], fresMix: 0.60 },
    rock: { body: [0.14, 0.10, 0.06], top: [0.42, 0.30, 0.14], topSn: [0.34, 0.70] },
    pine: { trunk: 0x1a120a, tier: 0x2a2410, cap: 0x4a3a18, tip: 0x7a6328 },
    reed: { stem: 0x6a4a20, head: 0x9a7030 },
    arch: { base: [0.20, 0.14, 0.075], seam: [0.06, 0.04, 0.02], top: [0.46, 0.32, 0.15], cap: [0.14, 0.10, 0.055], glow: 0xffd890 },
    rim: 0xffe0b0,
    flowers: null,
    particles: [
      { count: 140, boxW: 46, boxH: 12, sizeMin: 0.03, sizeMax: 0.07, opacity: 0.86, spMin: 0.06, spMax: 0.18, color: [1.0, 0.90, 0.58], mode: 'drift', twinkle: 0.35, wind: 0.14, name: 'pollen' },
      { count: 16, boxW: 36, boxH: 12, sizeMin: 0.05, sizeMax: 0.14, opacity: 0.14, spMin: 0.03, spMax: 0.09, color: [1.0, 0.86, 0.55], mode: 'drift', twinkle: 0.5, wind: 0.08, name: 'pollenBokeh' },
      { count: 40, boxW: 44, boxH: 14, sizeMin: 0.04, sizeMax: 0.09, opacity: 0.75, spMin: 0.2, spMax: 0.45, color: [1.0, 0.72, 0.32], mode: 'fall', twinkle: 0, wind: 0.26, blend: 'normal', name: 'dryLeaf' }
    ],
    fireBoost: 1.0, props: [], resonance: false,
    grade: { gamma: 1.6, mul: [0.82, 0.62, 0.40] }
  },
  metal: {
    bg: '#02060d', exposure: 1.12,
    fog: { color: 0x16263c, density: 0.0017 },
    light: { hemiSky: 0xa8c8e8, hemiGround: 0x1a222c, hemiInt: 1.15, dirColor: 0xfff2d8, dirInt: 2.5, dirPos: [12, 46, 30], fillColor: 0x4a6a8a, fillInt: 0.40, fillPos: [-28, 30, -34], ambColor: 0x1e2c3c, ambInt: 0.42 },
    sky: { zenith: [0.0, 0.004, 0.016], upper: [0.012, 0.05, 0.12], mid: [0.03, 0.11, 0.24], horizon: [0.72, 0.68, 0.56], below: [0.10, 0.13, 0.19], glow: [0.98, 0.90, 0.72], glowAmt: 0.45, star: 0.6, aurora: 0.0, aurA: [0.8, 0.9, 1], aurB: [1, 0.95, 0.85], aurC: [0.9, 0.9, 1] },
    orb: { tex: 'sun', color: 0xfff2d8, opacity: 0.92, pos: [28, 26, -205], scale: 80 },
    cloud: { shade: [52, 72, 100], shadeA: 0.70, lit: [225, 235, 245], litA: 0.99, tint: 0xffffff, op: 1.16, noHero: true,
      extra: [[0, -44, 2, -126, 120, 34, 0.96, 2.6], [1, 44, 0, -130, 124, 34, 0.96, 3.0], [2, 0, -4, -140, 110, 30, 0.9, 2.2], [0, -30, 44, -152, 110, 26, 0.7, 2.8], [1, 36, 40, -154, 106, 24, 0.68, 2.6], [2, -70, 30, -148, 96, 26, 0.8, 3.2], [0, 74, 28, -146, 94, 25, 0.8, 3.0]] },
    rays: { color: 0xeaf2ff, op: 1.0, pos: [30, 36, -120] },
    mist: { color: 0xe2eefc, op: 0.62 },
    terrain: { bedDeep: [0.02, 0.03, 0.06], bedShallow: [0.16, 0.20, 0.28], base: [0.30, 0.33, 0.40], shade: [0.10, 0.12, 0.17], crest: [0.62, 0.68, 0.78], wet: [0.15, 0.18, 0.24], rock: [0.12, 0.14, 0.18], trail: [0.42, 0.46, 0.54], rim: [0.08, 0.10, 0.14] },
    water: { deep: [0.02, 0.03, 0.07], shallow: [0.08, 0.12, 0.20], skyA: [0.08, 0.14, 0.24], skyB: [0.50, 0.60, 0.72], flowA: [0.80, 0.86, 0.95], flowB: [0.98, 0.90, 0.72], flowBase: 0.015, flowAmt: 0.05, edge: [0.80, 0.88, 0.96], edgeAmt: 0.30, mistEdge: [0.70, 0.78, 0.88], moon: [0.95, 0.95, 0.90], moonAmt: 0.22, moonDir: [28, -205], glint: [1.0, 1.0, 1.0], pool: [1.0, 0.86, 0.50], fresMix: 0.65 },
    rock: { body: [0.12, 0.14, 0.18], top: [0.50, 0.54, 0.62], topSn: [0.32, 0.68] },
    pine: { trunk: 0x10141a, tier: 0x1a2430, cap: 0x3a4656, tip: 0x6a7a8c },
    reed: { stem: 0x6a7078, head: 0xb8b29a },
    arch: { base: [0.14, 0.16, 0.22], seam: [0.04, 0.05, 0.08], top: [0.50, 0.54, 0.62], cap: [0.12, 0.14, 0.18], glow: 0xf6f2e0 },
    rim: 0xeaf0ff,
    flowers: null,
    particles: [
      { count: 120, boxW: 46, boxH: 16, sizeMin: 0.03, sizeMax: 0.075, opacity: 0.86, spMin: 0.22, spMax: 0.5, color: [0.94, 0.96, 1.0], mode: 'fall', twinkle: 0.3, wind: 0.28, name: 'silverSeed' },
      { count: 16, boxW: 36, boxH: 12, sizeMin: 0.05, sizeMax: 0.14, opacity: 0.14, spMin: 0.05, spMax: 0.14, color: [0.95, 0.96, 1.0], mode: 'fall', twinkle: 0.4, wind: 0.12, name: 'silverBokeh' },
      { count: 46, boxW: 44, boxH: 14, sizeMin: 0.04, sizeMax: 0.09, opacity: 0.75, spMin: 0.22, spMax: 0.46, color: [0.92, 0.92, 0.88], mode: 'fall', twinkle: 0, wind: 0.24, blend: 'normal', name: 'silverLeaf' }
    ],
    mountain: { top: [0.10, 0.14, 0.22], bot: [0.05, 0.07, 0.12], amp: 22 }, fireBoost: 1.0, props: ['resonance'], resonance: true,
    grade: { gamma: 1.9, mul: [0.55, 0.64, 0.84] }
  },
  hub: {
    bg: '#02060f', exposure: 1.16,
    fog: { color: 0x0c2148, density: 0.0019 },
    light: { hemiSky: 0x79bedf, hemiGround: 0x0b1310, hemiInt: 1.28, dirColor: 0xd2eaff, dirInt: 2.6, dirPos: [-26, 50, -66], fillColor: 0x2c4f82, fillInt: 0.42, fillPos: [24, 26, 46], ambColor: 0x16283f, ambInt: 0.5 },
    sky: { zenith: [0.0, 0.004, 0.010], upper: [0.012, 0.055, 0.165], mid: [0.031, 0.141, 0.353], horizon: [0.10, 0.24, 0.46], below: [0.149, 0.184, 0.314], glow: [0.47, 0.75, 0.87], glowAmt: 0.44, star: 1.0, aurora: 0.0, aurA: [0.4, 0.8, 1.0], aurB: [0.6, 0.85, 1.0], aurC: [0.8, 0.9, 1.0] },
    orb: { tex: 'crescent', color: 0xe6f1ff, opacity: 0.95, pos: [-42, 64, -205], scale: 36 },
    cloud: { shade: [46, 96, 152], shadeA: 0.72, lit: [165, 220, 245], litA: 1.0, tint: 0xffffff, op: 1.2, noHero: true,
      extra: [[0, -44, 70, -126, 126, 58, 1.0, 1.8], [1, 48, 66, -130, 132, 62, 1.0, 2.2], [2, 4, 90, -150, 100, 46, 0.9, 1.5], [1, -104, 56, -138, 108, 50, 0.95, 2.6], [0, 104, 54, -142, 104, 48, 0.95, 2.8], [2, -14, 42, -162, 116, 34, 0.66, 2.0], [0, 26, 36, -170, 100, 26, 0.54, 2.4], [1, -60, 34, -172, 92, 22, 0.46, 2.2], [2, 70, 32, -170, 88, 20, 0.42, 2.6]] },
    rays: { color: 0xcfeaff, op: 1.15, pos: [26, 46, -112] },
    mist: { color: 0xbfdcf2, op: 0.55 },
    terrain: { bedDeep: [0.018, 0.03, 0.07], bedShallow: [0.08, 0.105, 0.20], base: [0.067, 0.118, 0.078], shade: [0.030, 0.055, 0.045], crest: [0.122, 0.184, 0.141], wet: [0.05, 0.08, 0.07], rock: [0.085, 0.11, 0.16], trail: [0.14, 0.17, 0.24], rim: [0.03, 0.05, 0.065], stone: [0.155, 0.195, 0.275], stoneShade: [0.085, 0.11, 0.17] },
    water: { deep: [0.06, 0.075, 0.155], shallow: [0.149, 0.184, 0.314], skyA: [0.03, 0.085, 0.19], skyB: [0.30, 0.46, 0.66], flowA: [0.30, 0.55, 0.78], flowB: [0.47, 0.75, 0.87], flowBase: 0.02, flowAmt: 0.07, edge: [0.47, 0.75, 0.87], edgeAmt: 0.34, mistEdge: [0.30, 0.48, 0.66], moon: [0.78, 0.88, 1.0], moonAmt: 0.26, moonDir: [-42, -205], glint: [0.85, 0.93, 1.0], pool: [0.98, 0.86, 0.52], fresMix: 0.72 },
    rock: { body: [0.085, 0.11, 0.16], top: [0.20, 0.27, 0.37], topSn: [0.34, 0.70] },
    pine: { trunk: 0x0c1210, tier: 0x14261e, cap: 0x1c3226, tip: 0x2a4433 },
    reed: { stem: 0x2e3f34, head: 0x6d7f62 },
    arch: { base: [0.11, 0.15, 0.22], seam: [0.035, 0.055, 0.09], top: [0.24, 0.32, 0.44], cap: [0.085, 0.11, 0.16], glow: 0xfbecb1 },
    rim: 0x9fc6e8,
    flowers: { count: 1100, seed: 3131, size: 0.07, palette: [[0.95, 0.96, 1.0], [0.90, 0.94, 1.0], [1.0, 0.96, 0.82]] },
    particles: [
      { count: 80, boxW: 44, boxH: 12, sizeMin: 0.022, sizeMax: 0.055, opacity: 0.72, spMin: 0.10, spMax: 0.28, color: [1.0, 0.95, 0.78], mode: 'drift', twinkle: 0.9, wind: 0.10, name: 'lightMote' },
      { count: 14, boxW: 36, boxH: 10, sizeMin: 0.05, sizeMax: 0.16, opacity: 0.12, spMin: 0.03, spMax: 0.08, color: [0.80, 0.90, 1.0], mode: 'drift', twinkle: 0.4, wind: 0.06, name: 'mistBokeh' }
    ],
    mountain: { top: [0.030, 0.065, 0.14], bot: [0.015, 0.032, 0.075], amp: 26 },
    fireBoost: 1.0, props: ['flowers'], resonance: false,
    grade: { gamma: 1.0, mul: [1.0, 1.0, 1.0] }
  }
};

const TH = THEMES[EL];
const _wv = (a) => new THREE.Vector3(a[0], a[1], a[2]);
(function stampThemeColor() { const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.content = TH.bg; })();

const shortAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const rnd = mulberry32(20261231);

/* ------------------------------------------------------------------ */
/* world map adapter — 지형·경계·물은 전부 이 방의 월드 모듈이 소유        */
/* ------------------------------------------------------------------ */
const WATER_Y = MAP.waterY;
const MAP_R = MAP.mapR;
const START = MAP.start;
const CAMP = MAP.camp;
const terrainBase = MAP.terrainBase;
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
  let h = MAP.terrainBase(x, z);
  if (MAP.groundExtra) { const g = MAP.groundExtra(x, z, h); if (g !== null && g !== undefined) h = g; }
  return h;
}
function isWalkable(x, z) {
  if (Math.hypot(x, z) > MAP_R) return false;
  const ex = MAP.walkExtra ? MAP.walkExtra(x, z) : undefined;
  if (ex === true) return !isBlocked(x, z);
  if (ex === false) return false;
  const h = groundH(x, z);
  if (h < WATER_Y + 0.07 && !(ex === true)) return false;
  const e = 0.5;
  const gx = (terrainBase(x + e, z) - terrainBase(x - e, z)) / (2 * e);
  const gz = (terrainBase(x, z + e) - terrainBase(x, z - e)) / (2 * e);
  if (Math.hypot(gx, gz) > (MAP.maxSlope || 1.25)) return false;
  if (isBlocked(x, z)) return false;
  return true;
}
function surfaceAt(x, z) { return MAP.surface ? MAP.surface(x, z) : 'stone'; }
function isWaterAt(x, z) { return MAP.isWaterAt(x, z); }
// 가장 가까운 물 지점을 고리 모양으로 탐색 (모든 방 공용 — 바다·시내·샘·오아시스·연못)
function waterPointNear(x, z, extra) {
  let bx = x, bz = z, found = false;
  for (let r = 0.5; r <= 14; r += 0.5) {
    const n = Math.max(10, Math.round(r * 6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (isWaterAt(px, pz)) { bx = px; bz = pz; found = true; break; }
    }
    if (found) break;
  }
  if (extra && found) {
    let dx = bx - x, dz = bz - z; const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    for (let k = 0; k < 20; k++) {
      const nx = bx + dx * 0.4, nz = bz + dz * 0.4;
      if (!isWaterAt(nx, nz)) break;
      bx = nx; bz = nz;
    }
  }
  return { x: bx, z: bz };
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

const camera = new THREE.PerspectiveCamera(CAM.fov || 60, window.innerWidth / window.innerHeight, 0.1, 700);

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
  // v6 — 겹겹의 동그라미가 아니라, 노이즈로 빚은 매끄러운 적운 실루엣 (SKY · IMG_5345)
  const W = 512, H = 256;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const img = g.createImageData(W, H), d = img.data;
  const rr = mulberry32(seed);
  const ox = rr() * 40, oy = rr() * 40;
  const amp = 0.9 + rr() * 0.2;
  // tileable-ish value noise (several octaves)
  const h2 = (ix, iy) => {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 144665) + 1013904223;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const vn = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = h2(ix, iy), b = h2(ix + 1, iy), cc = h2(ix, iy + 1), dd = h2(ix + 1, iy + 1);
    return a + (b - a) * ux + (cc - a) * uy + (a - b - cc + dd) * ux * uy;
  };
  const fbm = (x, y) => {
    let v = 0, a = 0.5, f = 1;
    for (let o = 0; o < 5; o++) { v += a * vn(x * f + ox + o * 13.1, y * f + oy + o * 7.3); a *= 0.5; f *= 2.07; }
    return v / 0.96875;
  };
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const sa = shade || [52, 74, 132], la = lit || [236, 243, 255];
  const laa = litA === undefined ? 0.92 : litA;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const ex = (u - 0.5) * 2;
      const bulge = Math.pow(Math.max(0, 1 - ex * ex), 0.55);     // 가운데가 두껍고 가장자리로 잦아드는 반원 돔
      if (bulge <= 0.001) continue;
      const big = fbm(u * 3.4, v * 2.4 + 1.7);                    // 큰 덩어리
      const mid = fbm(u * 7.5 + 3.1, v * 5.4 + 4.2);              // 솟구친 뭉게
      const fine = fbm(u * 17.0 + 8.3, v * 12.0 + 2.9);           // 잔결
      const topY = 0.585 - 0.34 * bulge * (0.52 + 0.92 * (big - 0.42)) - 0.10 * bulge * (mid - 0.5) * 1.3;
      const botY = 0.80 - 0.05 * bulge + 0.03 * (big - 0.5);
      if (v < topY - 0.03 || v > botY + 0.02) continue;
      const dv = (v - topY) / Math.max(0.04, botY - topY);       // 0 = 꼭대기, 1 = 아래
      // 꼭대기 실루엣을 잔결로 흩어지게
      const edgeSoft = 0.085 + 0.05 * (1 - bulge);
      let a = sstep(0, edgeSoft, dv) * (1 - sstep(0.86, 1.02, dv));
      a *= Math.max(0, Math.min(1, 0.30 + 1.35 * (big - 0.30) + 0.55 * (fine - 0.5)));
      a *= sstep(0.0, 0.14, bulge);
      if (a <= 0.004) continue;
      // 빛: 꼭대기는 밝게(림), 아래는 그늘진 몸통
      const t = 1 - sstep(0.03, 0.78, dv);
      const rim = (1 - sstep(0.0, 0.075, dv)) * 0.55 * bulge;
      let r = sa[0] + (la[0] - sa[0]) * t;
      let gg = sa[1] + (la[1] - sa[1]) * t;
      let b = sa[2] + (la[2] - sa[2]) * t;
      const rk = rim * laa;
      r += (246 - r) * rk; gg += (250 - gg) * rk; b += (255 - b) * rk;
      // 내부 밝은 볼륨 (뭉게뭉게한 하이라이트)
      const vol = sstep(0.55, 0.95, mid) * (1 - sstep(0.25, 0.85, dv)) * 0.35;
      r += (la[0] - r) * vol; gg += (la[1] - gg) * vol; b += (la[2] - b) * vol;
      const al = Math.min(1, a * (0.82 + 0.18 * t) * laa * (0.86 + 0.14 * bulge));
      const i = (y * W + x) * 4;
      d[i] = Math.max(0, Math.min(255, r)); d[i + 1] = Math.max(0, Math.min(255, gg));
      d[i + 2] = Math.max(0, Math.min(255, b)); d[i + 3] = Math.round(al * 255);
    }
  }
  g.putImageData(img, 0, 0);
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
  const MNT = TH.mountain || { top: [0.065, 0.125, 0.29], bot: [0.05, 0.10, 0.24], amp: 31 };
  const layers = [
    { R: 300, phase: 0.35, base: 2.0, amp: MNT.amp * 0.34, colTop: MNT.top, colBot: MNT.bot, fogMix: 0.18 },
    { R: 312, phase: 1.9, base: 4.0, amp: MNT.amp * 0.68, colTop: MNT.top, colBot: MNT.bot, fogMix: 0.42 },
    { R: 324, phase: 3.6, base: 6.0, amp: MNT.amp, colTop: MNT.top, colBot: MNT.bot, fogMix: 0.66 },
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
if (!TH.cloud.noHero) {
  addCloud(cloudTexA, 22, 35, -122, 46, 24, 0.96, 2.4);
  addCloud(cloudTexB, -66, 30, -132, 50, 24, 0.88, 3.0);
  addCloud(cloudTexC, -12, 46, -148, 32, 15, 0.66, 2.0);
  // low drifting bank near the horizon (thin and faint so it never reads as hills)
  addCloud(cloudTexB, 72, 16, -152, 54, 9, 0.40, 3.6);
  addCloud(cloudTexA, -22, 14, -162, 58, 8, 0.34, 3.0);
  addCloud(cloudTexC, 8, 12, -168, 44, 6, 0.26, 2.6);
}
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
(MAP.mistSpots || []).forEach(([x, z, w, h], i) => {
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
/* terrain mesh — per-world height + colour                            */
/* ------------------------------------------------------------------ */
const _tc = new THREE.Color(), _tc2 = new THREE.Color();
const _H = { clamp, lerp, smoothstep, fbm, vnoise, hash2, mulberry32 };
function buildTerrain() {
  const SIZE = 140, SEG = 140;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainBase(x, z);
    pos.setY(i, h);
    MAP.terrainColor(x, z, h, _tc, TH.terrain, _H);
    colors[i * 3] = _tc.r; colors[i * 3 + 1] = _tc.g; colors[i * 3 + 2] = _tc.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: snowTex });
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
    ${MAP.sdGLSL}   // 이 방 전용 물 경계 (양수 = 육지, 음수 = 물속 깊이)

    void main() {
      vec2 p = vW.xz;
      float t = uTime;
      float sd = sdFn(p);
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
      float farM = smoothstep(9.0, 46.0, dist);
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
const water = new THREE.Mesh(new THREE.PlaneGeometry(MAP.waterPlane.w, MAP.waterPlane.h, 1, 1), waterMat);
water.name = 'water';
water.rotation.x = -Math.PI / 2;
water.position.set(MAP.waterPlane.x, WATER_Y, MAP.waterPlane.z);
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

// build instanced meshes for rocks
function finalizeRocks() {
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
/* ------------------------------------------------------------------ */
/* pines — merged, vertex-coloured, instanced (worlds call ctx.pine)   */
/* ------------------------------------------------------------------ */
const pineSpots = [];
function finalizePines() {
  if (!pineSpots.length) return;
  const pineGeo = makePineGeo();
  const pineMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const inst = new THREE.InstancedMesh(pineGeo, pineMat, pineSpots.length);
  inst.name = 'pine';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pp = new THREE.Vector3();
  pineSpots.forEach(([x, z, s], i) => {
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
/* 이 방만의 세계 건설 (worlds/<el>.js) — 랜드마크·식생·조명·동적 훅        */
/* ------------------------------------------------------------------ */
const WORLD_HOOKS = { update: null };
const propOrbs = [];
const lanternEls = [];
function addGlowSprite(x, y, z, w, h, color, op) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: op }));
  sp.position.set(x, y, z); sp.scale.set(w, h, 1); sp.renderOrder = 2; sp.name = 'glowfx';
  scene.add(sp); return sp;
}
function addPointLight(x, y, z, color, intensity, dist) {
  const L = new THREE.PointLight(color, intensity, dist, 1.8);
  L.position.set(x, y, z); scene.add(L); return L;
}
function addWaterLantern(x, z, opts = {}) {
  const g = new THREE.Group();
  const lotus = opts.warm === false;
  const paper = new THREE.Mesh(new THREE.SphereGeometry(lotus ? 0.19 : 0.14, 12, 10), new THREE.MeshLambertMaterial({
    color: opts.color || 0xffd9a0, emissive: opts.glow || 0xff9a3e, emissiveIntensity: 2.4, transparent: true, opacity: 0.95
  }));
  paper.scale.set(1, lotus ? 0.5 : 0.78, 1);
  if (lotus) {
    const petalMat = new THREE.MeshLambertMaterial({ color: 0xffd6e4, emissive: opts.glow || 0xff9cc0, emissiveIntensity: 0.7, transparent: true, opacity: 0.9 });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 5, 1, true), petalMat);
      pt.position.set(Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14);
      pt.rotation.z = Math.cos(a) * 0.8; pt.rotation.x = -Math.sin(a) * 0.8;
      g.add(pt);
    }
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: opts.glow || 0xffb055, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.85 }));
  glow.scale.set(lotus ? 2.2 : 2.6, lotus ? 2.2 : 2.6, 1);
  glow.position.y = 0.14;
  g.add(paper, glow);
  g.position.set(x, WATER_Y + 0.08, z);
  scene.add(g);
  propOrbs.push({ g, glow, paper, ph: rnd() * 6.28, x0: x, z0: z });
}
const kit = createKit();
const ctx = {
  scene, THREE, kit, TH, glowTex, cloudTexA,
  blockers, rnd,
  helpers: { clamp, lerp, smoothstep, fbm, vnoise, hash2, mulberry32 },
  groundH, isWaterAt,
  rock: (x, z, s, o) => addRockItem(x, z, s, o || {}),
  pine: (x, z, s) => pineSpots.push([x, z, s]),
  glowSprite: addGlowSprite,
  light: addPointLight,
  addWaterLantern,
  hooks: WORLD_HOOKS,
};
MOD.build(ctx);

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
}
/* ------------------------------------------------------------------ */
/* 광장 포털 — 다섯 문(중앙 광장) · 각 오행 월드의 광장 귀환 문          */
/* ------------------------------------------------------------------ */
const PORTALS = [];
(MAP.portals || []).forEach((p) => PORTALS.push(Object.assign({}, p)));
function findReturnSpot() {
  const facing = MAP.facing !== undefined ? MAP.facing : Math.PI;
  const fx = -Math.sin(facing), fz = -Math.cos(facing);   // 등 뒤 (바라보는 방향의 반대)
  const base = Math.atan2(fx, fz);
  // 카메라 시선(진행 방향)을 가리지 않도록 '옆~옆뒤'에만 세운다
  for (let d = 3.0; d <= 5.4; d += 0.6) {
    for (const da of [1.25, -1.25, 1.6, -1.6, 2.0, -2.0, 2.4, -2.4, 2.85, -2.85, 0.95, -0.95]) {
      const a = base + da;
      const x = START.x + Math.sin(a) * d, z = START.z + Math.cos(a) * d;
      if (Math.hypot(x, z) > MAP_R - 1.5) continue;
      if (isWalkable(x, z) && Math.hypot(x - START.x, z - START.z) > 2.7) return { x, z, ang: a };
    }
  }
  return null;
}
if (EL !== 'hub') {
  const rs = findReturnSpot();
  if (rs) {
    const ry = rs.ang + Math.PI;    // 문 입구가 시작점 쪽을 향한다
    const gy = groundH(rs.x, rs.z);
    for (const sd of [-1, 1]) {
      const px = rs.x + Math.cos(ry) * sd * 1.3, pz = rs.z - Math.sin(ry) * sd * 1.3;
      kit.box(0.55, 3.1, 0.75, 0x51698c, { x: px, y: gy + 1.55, z: pz, ry: ry, c0: 0x1a2638, c1: 0xb8cfe8 });
      blockers.push({ x: px, z: pz, r: 0.5 });
    }
    kit.box(3.6, 0.55, 0.95, 0x5a7396, { x: rs.x, y: gy + 3.3, z: rs.z, ry: ry, c0: 0x1e2a3c, c1: 0xb8cfe8 });
    kit.box(2.4, 0.28, 0.7, 0x4b6184, { x: rs.x, y: gy + 3.7, z: rs.z, ry: ry, c0: 0x1c2838, c1: 0xa8c0dc });
    kit.slit(1.75, 2.35, 0x6a5928, { x: rs.x, y: gy + 1.42, z: rs.z, ry: ry });
    addGlowSprite(rs.x, gy + 1.55, rs.z, 3.4, 4.4, 0xfbecb1, 0.42);
    addPointLight(rs.x, gy + 1.9, rs.z, 0xfbecb1, 2.2, 9);
    PORTALS.push({ el: 'hub', x: rs.x, z: rs.z, r: 1.65, label: '廣 · 중앙 광장', back: true });
  }
}

/* ---- 악기: 오행별 상징 악기를 가까이서 터치 → 펜타토닉 화음 ---- */
const INSTR_LABEL = {
  water: '얼음 종 울리기', wood: '나무 풍경 울리기', fire: '화로 북 울리기', earth: '돌 종 울리기', metal: '싱잉볼 울리기', hub: '제단 종 울리기'
};
const INSTR_POS = { x: 0, z: 0, ok: false };
let instrGlow = null, instrShown = false, instrPulseT = -99, instrLastT = -99, instrLastIdx = 2;
const INSTR_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.50, 1174.66];
(function buildInstrument() {
  if (EL === 'hub') {
    // 중앙 광장: 제단 앞 작은 종
    INSTR_POS.x = 2.9; INSTR_POS.z = 3.4; INSTR_POS.ok = true;
    kit.cyl(0.26, 0.36, 0.9, 8, 0x46587a, { x: INSTR_POS.x, y: groundH(INSTR_POS.x, INSTR_POS.z) + 0.45, z: INSTR_POS.z, c0: 0x18222f, c1: 0x54688a });
    kit.lathe([[0.0, 0.0], [0.16, 0.02], [0.20, 0.14], [0.18, 0.30], [0.06, 0.36], [0.0, 0.38]], 16, 0xc9b06a, { x: INSTR_POS.x, y: groundH(INSTR_POS.x, INSTR_POS.z) + 0.9, z: INSTR_POS.z });
    instrGlow = addGlowSprite(INSTR_POS.x, groundH(INSTR_POS.x, INSTR_POS.z) + 1.4, INSTR_POS.z, 1.5, 1.5, 0xfbecb1, 0.22);
    blockers.push({ x: INSTR_POS.x, z: INSTR_POS.z, r: 0.42 });
    return;
  }
  // 시작점 근처의 걸어갈 수 있는 자리
  const facing = MAP.facing !== undefined ? MAP.facing : Math.PI;
  let found = null;
  // 시선 정면을 막지 않게 옆쪽에만 (PORTALS · 모닥불과 겹치지 않게)
  for (let d = 2.9; d <= 4.5 && !found; d += 0.4) {
    for (const da of [1.05, -1.05, 1.45, -1.45, 1.85, -1.85, 2.2, -2.2, 0.85, -0.85]) {
      const a = facing + da;
      const x = START.x + Math.sin(a) * d, z = START.z + Math.cos(a) * d;
      if (!isWalkable(x, z)) continue;
      if (PORTALS.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 1.7)) continue;
      if (Math.hypot(CAMP.x - x, CAMP.z - z) < 2.6) continue;
      if (Math.hypot(x - START.x, z - START.z) < 2.1) continue;
      found = { x: x, z: z }; break;
    }
  }
  if (!found) return;
  INSTR_POS.x = found.x; INSTR_POS.z = found.z; INSTR_POS.ok = true;
  const gy = groundH(found.x, found.z);
  const bx = found.x, bz = found.z;
  if (EL === 'water') {
    kit.box(0.7, 0.3, 0.7, 0x7f9cc4, { x: bx, y: gy + 0.15, z: bz, c0: 0x2c4468, c1: 0xbfd8f2 });
    [[-0.16, 1.5], [0.0, 1.9], [0.16, 1.35]].forEach(([ox, hh]) => {
      kit.cyl(0.06, 0.075, hh, 8, 0xcfe2f6, { x: bx + ox, y: gy + 0.3 + hh / 2, z: bz, c0: 0x7ea4d0, c1: 0xf4faff });
    });
    instrGlow = addGlowSprite(bx, gy + 1.5, bz, 1.5, 1.8, 0xbfe0ff, 0.20);
  } else if (EL === 'wood') {
    kit.cyl(0.08, 0.11, 2.4, 7, 0x3f5a4a, { x: bx, y: gy + 1.2, z: bz, c0: 0x1e2f28, c1: 0x7fa088 });
    kit.box(1.2, 0.08, 0.08, 0x3f5a4a, { x: bx + 0.5, y: gy + 2.3, z: bz, c0: 0x1e2f28, c1: 0x7fa088 });
    [0.3, 0.55, 0.8].forEach((ox, i) => { kit.cyl(0.035, 0.035, 0.6 - i * 0.08, 6, 0xcfe0b4, { x: bx + ox, y: gy + 1.95 - i * 0.02, z: bz + 0.03, c0: 0x88a878, c1: 0xeef6dc }); });
    instrGlow = addGlowSprite(bx + 0.5, gy + 1.9, bz, 1.4, 1.4, 0xdcefc0, 0.18);
  } else if (EL === 'fire') {
    kit.cyl(0.42, 0.5, 0.7, 10, 0x3a2028, { x: bx, y: gy + 0.35, z: bz, c0: 0x180c10, c1: 0x6e3840 });
    kit.cyl(0.36, 0.36, 0.07, 12, 0xffe2b0, { x: bx, y: gy + 0.73, z: bz, c0: 0x8a6a3a, c1: 0xfff0d0 });
    kit.cyl(0.03, 0.03, 0.5, 6, 0x6a4a3a, { x: bx + 0.5, y: gy + 0.55, z: bz, rz: 0.5, c0: 0x2a1c14, c1: 0xa07a58 });
    instrGlow = addGlowSprite(bx, gy + 0.95, bz, 1.5, 1.2, 0xffb066, 0.22);
  } else if (EL === 'earth') {
    kit.prism(0.5, 0.36, 1.5, 0xb89a6a, { x: bx, y: gy + 0.75, z: bz, c0: 0x5a4424, c1: 0xe8c890 });
    kit.lathe([[0.0, 0.0], [0.14, 0.02], [0.18, 0.12], [0.16, 0.26], [0.05, 0.32], [0.0, 0.34]], 14, 0xd8b878, { x: bx, y: gy + 1.55, z: bz });
    instrGlow = addGlowSprite(bx, gy + 2.0, bz, 1.5, 1.5, 0xffc070, 0.20);
  } else if (EL === 'metal') {
    kit.cyl(0.42, 0.5, 0.4, 12, 0xc8cfdc, { x: bx, y: gy + 0.2, z: bz, c0: 0x5c6678, c1: 0xeef2f8 });
    kit.lathe([[0.0, 0.0], [0.30, 0.01], [0.36, 0.12], [0.34, 0.30], [0.30, 0.34], [0.0, 0.35]], 20, 0xe8d49a, { x: bx, y: gy + 0.4, z: bz, c0: 0x8a7844, c1: 0xfff2c8 });
    instrGlow = addGlowSprite(bx, gy + 0.9, bz, 1.6, 1.4, 0xf6e7b4, 0.22);
  }
  blockers.push({ x: bx, z: bz, r: 0.5 });
})();

kit.finalize(scene);
finalizeRocks();
finalizePines();

/* ---------- 정적 지오메트리 색조 보정 (IMG_5345 극단 명암 팔레트) ---------- */
(function applyStaticGrade() {
  const G = TH.grade; if (!G) return;
  const mesh = scene.getObjectByName('static'); if (!mesh) return;
  const col = mesh.geometry.attributes.color; if (!col) return;
  const a = col.array, g = G.gamma || 1, mr = G.mul[0], mg = G.mul[1], mb = G.mul[2];
  for (let i = 0; i < a.length; i += 3) {
    a[i] = Math.pow(a[i], g) * mr; a[i + 1] = Math.pow(a[i + 1], g) * mg; a[i + 2] = Math.pow(a[i + 2], g) * mb;
  }
  col.needsUpdate = true;
})();

/* ---------- 포털 이름표 (문 가까이 가면 짧은 이름만 뜬다) ---------- */
function makePortalLabel(text) {
  const c = makeCanvas(512, 96); const g = c.getContext('2d');
  g.font = '400 38px "Noto Serif KR","Hahmlet","Nanum Myeongjo",Georgia,serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(2,6,18,.95)'; g.shadowBlur = 16;
  g.fillStyle = 'rgba(242,238,227,.96)';
  g.fillText(text, 256, 50);
  const tex = canvasTex(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
  sp.scale.set(4.8, 0.9, 1); sp.renderOrder = 5; sp.visible = false;
  scene.add(sp);
  return sp;
}
PORTALS.forEach((p) => {
  p.ly = p.back ? 4.35 : 13.6;
  p.sprite = makePortalLabel(p.label);
  p.sprite.scale.set(p.back ? 2.9 : 4.4, p.back ? 0.54 : 0.82, 1);
  p.sprite.position.set(p.x, (p.back ? groundH(p.x, p.z) : terrainBase(p.x, p.z)) + p.ly, p.z);
});
let portalFade = false, portalCooldown = 0;
function updatePortals(dt) {
  if (portalFade) return;
  if (portalCooldown > 0) portalCooldown -= dt;
  for (const p of PORTALS) {
    const d = Math.hypot(P.x - p.x, P.z - p.z);
    const vis = Math.max(0, Math.min(1, ((p.back ? 5.2 : 10.5) - d) / (p.back ? 1.6 : 3.6)));
    p.sprite.material.opacity = vis * 0.95;
    p.sprite.visible = vis > 0.02;
    if (d < p.r && portalCooldown <= 0) { enterPortal(p); return; }
  }
}
function enterPortal(p) {
  portalFade = true;
  if (fishing.state !== 'idle') cancelFishing(true);
  const fade = document.getElementById('fade');
  if (fade) fade.classList.add('on');
  try { if (navigator.vibrate) navigator.vibrate(24); } catch (_) {}
  const url = `?el=${p.el}` + (soundMuted ? '' : '&sound=on');
  setTimeout(() => { location.href = url; }, 640);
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
/* theme props: wildflower speckles (per world) · water lanterns       */
/* ------------------------------------------------------------------ */
const flowerDotTex = makeSoftDotTexture();
function buildFlowers() {
  const cfg = MAP.flowers;
  if (!cfg) return null;
  const N = cfg.count;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const rr = mulberry32(cfg.seed || 777);
  let n = 0, guard = 0;
  while (n < N && guard < N * 40) {
    guard++;
    const a = rr() * Math.PI * 2, r = Math.sqrt(rr()) * 33.5;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (cfg.ring && (r < cfg.ring[0] || r > cfg.ring[1])) continue;
    const h = groundH(x, z);
    if (h < WATER_Y + 0.25) continue;
    if (isWaterAt(x, z) || isBlocked(x, z)) continue;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 2.6) continue;
    if (Math.hypot(x - START.x, z - START.z) < 1.4) continue;
    const gx = terrainBase(x + 0.5, z) - terrainBase(x - 0.5, z), gz = terrainBase(x, z + 0.5) - terrainBase(x, z - 0.5);
    if (Math.hypot(gx, gz) > 1.1) continue;
    pos[n * 3] = x; pos[n * 3 + 1] = h + 0.07 + rr() * 0.06; pos[n * 3 + 2] = z;
    const c = cfg.palette[Math.floor(rr() * cfg.palette.length)];
    col[n * 3] = c[0]; col[n * 3 + 1] = c[1]; col[n * 3 + 2] = c[2];
    n++;
  }
  if (!n) return null;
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

function updateProps(dt, t) {
  for (const o of propOrbs) {
    o.g.position.y = WATER_Y + 0.1 + Math.sin(t * 1.25 + o.ph) * 0.03;
    o.g.position.x = o.x0 + Math.sin(t * 0.2 + o.ph) * 0.35;
    o.g.position.z = o.z0 + Math.cos(t * 0.17 + o.ph) * 0.22;
    o.g.rotation.y = t * 0.1 + o.ph;
    o.glow.material.opacity = 0.72 + 0.16 * Math.sin(t * 2.1 + o.ph);
  }
}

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
/* traveler: 늘씬한 미니멀 실루엣 — 성별(여: 롱 망토 + 단발/묶음 / 남: 미디 케이프 + 짧은 머리)
   × 일간 오행 자동 색 · 머리 위에 일주(을묘 · 기미 …) 이름표 상시 표시                    */
/* ------------------------------------------------------------------ */
const ELEM_LOOK = {
  '목': { cloak: 0x2c4a3a, trim: 0xcfe0b0, lantern: 0xfff1c4, glow: 0xf6e9b0, hair: 0x18241d, leg: 0x1f2a26 },
  '화': { cloak: 0x5a1d2a, trim: 0xffb066, lantern: 0xffc078, glow: 0xff9a4a, hair: 0x241614, leg: 0x2a1c1c },
  '토': { cloak: 0x4d3a26, trim: 0xe8c58a, lantern: 0xffc070, glow: 0xffb055, hair: 0x211a12, leg: 0x2a221a },
  '금': { cloak: 0x9aa6b8, trim: 0xf2eee3, lantern: 0xf6f8ff, glow: 0xe8f0ff, hair: 0x262b36, leg: 0x2c3342 },
  '수': { cloak: 0x222b52, trim: 0xcfd9ea, lantern: 0xdfe8ff, glow: 0xa9c4ff, hair: 0x121a2e, leg: 0x1c2238 }
};
function lookForElement(el) { return ELEM_LOOK[el] || ELEM_LOOK['수']; }

function makeTraveler(opts = {}) {
  const el = opts.element && ELEM_LOOK[opts.element] ? opts.element : '수';
  const L = lookForElement(el);
  const female = (opts.gender || 'f') === 'f';
  const cloakCol = new THREE.Color(opts.color !== undefined ? opts.color : L.cloak);
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  const uni = { uTime: { value: 0 }, uSway: { value: 0.10 } };
  const rimC = TH.rim;
  const mk = (c, rim = 0.42) => addRim(new THREE.MeshLambertMaterial({ color: c }), rimC, rim);
  const cloakMat = addRim(new THREE.MeshLambertMaterial({ color: cloakCol, side: THREE.DoubleSide }), rimC, 0.55);
  addSway(cloakMat, uni);
  const skinMat = mk(0xf0d6bc, 0.5);
  const hairMat = mk(L.hair, 0.65);
  const tunicMat = mk(0xcac4b4, 0.42);
  const trimMat = mk(L.trim, 0.5);
  const legMat = mk(L.leg, 0.25);
  const bootMat = mk(0x15181f, 0.22);
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x15151c });

  // --- long slim legs (hip pivot y=0.90 · 길이 0.86)
  const legGeo = new THREE.CapsuleGeometry(0.034, 0.66, 6, 10);
  const bootGeo = new THREE.CapsuleGeometry(0.045, 0.085, 4, 10);
  function mkLeg(side) {
    const pv = new THREE.Group();
    pv.position.set(side * 0.070, 0.90, 0);
    const leg = new THREE.Mesh(legGeo, legMat); leg.position.y = -0.39; pv.add(leg);
    const boot = new THREE.Mesh(bootGeo, bootMat); boot.rotation.x = Math.PI / 2; boot.position.set(0, -0.79, 0.05); pv.add(boot);
    root.add(pv); return pv;
  }
  const legL = mkLeg(1), legR = mkLeg(-1);

  // --- slim torso
  {
    const g = new THREE.CapsuleGeometry(0.088, 0.25, 8, 14);
    const torso = new THREE.Mesh(g, tunicMat);
    torso.scale.set(1, 1, 0.78); torso.position.y = 1.11; root.add(torso);
  }
  // --- cloak (여: 발목까지 롱 망토 / 남: 허벅지 미디 케이프 · 앞 트임)
  const hemY = female ? 0.27 : 0.70;
  {
    const topY = 1.365, rTop = 0.115, rHem = female ? 0.295 : 0.245;
    const prof = new THREE.SplineCurve([
      new THREE.Vector2(rTop, topY),
      new THREE.Vector2(female ? 0.138 : 0.15, topY - 0.10),
      new THREE.Vector2(female ? 0.175 : 0.19, topY - 0.28),
      new THREE.Vector2(female ? 0.225 : 0.222, topY - 0.54),
      new THREE.Vector2(rHem, hemY + 0.10),
      new THREE.Vector2(rHem + 0.012, hemY)
    ]).getPoints(22);
    const gap = female ? 0.50 : 0.46;
    const geo = new THREE.LatheGeometry(prof, 32, gap, Math.PI * 2 - gap * 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ang = Math.atan2(x, z);
      const hem = 1 - smoothstep(hemY, hemY + 0.55, y);
      const k = 1 + hem * 0.055 * Math.sin(ang * 8.0 + 0.4) + 0.010 * Math.sin(ang * 3.0 + y * 9.0);
      p.setXYZ(i, x * k, y, z * k);
    }
    geo.computeVertexNormals();
    const cape = new THREE.Mesh(geo, cloakMat);
    root.add(cape);
    // 어깨 망토 고정 띠 (트림 컬러)
    const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.02, 8, 26, Math.PI * 1.5), trimMat);
    clasp.rotation.x = Math.PI / 2; clasp.rotation.z = Math.PI * 0.25; clasp.position.y = 1.35; root.add(clasp);
  }
  // 허리 띠 (여)
  if (female) {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.013, 6, 24), trimMat);
    belt.rotation.x = Math.PI / 2; belt.position.y = 1.00; root.add(belt);
  }
  // 목도리 끝자락 (바람에 흔들)
  const scarfTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.030, female ? 0.26 : 0.18, 6, 10), trimMat);
  scarfTail.position.set(0.085, 1.26, -0.135);
  scarfTail.rotation.x = -0.5;
  root.add(scarfTail);

  // --- neck + head + hair
  {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.09, 10), skinMat);
    neck.position.y = 1.415; root.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 16), skinMat);
    head.position.y = 1.535; root.add(head);
    if (female) {
      // 단발 + 낮게 묶은 머리 (뒤)
      const bob = new THREE.Mesh(new THREE.SphereGeometry(0.126, 20, 16), hairMat);
      bob.scale.set(1.02, 1.06, 1.02); bob.position.set(0, 1.535, -0.035); root.add(bob);
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 12), hairMat);
      fringe.scale.set(1.0, 0.46, 0.52); fringe.position.set(0, 1.605, 0.058); root.add(fringe);
      for (const sd of [-1, 1]) {
        const tuft = new THREE.Mesh(new THREE.CapsuleGeometry(0.030, 0.12, 6, 10), hairMat);
        tuft.position.set(sd * 0.108, 1.49, 0.006); tuft.rotation.z = sd * 0.08; root.add(tuft);
      }
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), hairMat);
      bun.position.set(0, 1.435, -0.135); root.add(bun);
    } else {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.119, 20, 16), hairMat);
      cap.scale.set(1.0, 0.92, 1.02); cap.position.set(0, 1.548, -0.012); root.add(cap);
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 12), hairMat);
      fringe.scale.set(1.0, 0.42, 0.5); fringe.position.set(0, 1.605, 0.062); root.add(fringe);
    }
    for (const sd of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 8, 8), darkMat);
      eye.position.set(sd * 0.040, 1.535, 0.102); root.add(eye);
    }
  }

  // --- slim arms (pivot at shoulder)
  function mkArm(side) {
    const pv = new THREE.Group();
    pv.position.set(side * 0.118, 1.285, 0);
    pv.rotation.z = side * 0.16;
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.030, 0.27, 6, 10), cloakMat);
    sleeve.position.y = -0.165; pv.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat);
    hand.position.y = -0.335; pv.add(hand);
    root.add(pv); return pv;
  }
  const armL = mkArm(1), armR = mkArm(-1);

  // --- hand lantern (오른손)
  const lantern = new THREE.Group();
  lantern.position.set(0, -0.355, 0.04);
  {
    const bronze = new THREE.MeshLambertMaterial({ color: 0x4a4438, emissive: 0x1c1a12, emissiveIntensity: 0.8 });
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0065, 6, 14, Math.PI), bronze);
    handle.position.y = -0.005; lantern.add(handle);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.024, 12), bronze);
    cap.position.y = -0.028; lantern.add(cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.040, 0.022, 12), bronze);
    base.position.y = -0.175; lantern.add(base);
  }
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), new THREE.MeshLambertMaterial({
    color: L.lantern, emissive: L.glow, emissiveIntensity: 2.2, transparent: true, opacity: 0.92
  }));
  glass.scale.set(1, 1.16, 1); glass.position.y = -0.105; lantern.add(glass);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff6dc }));
  core.position.y = -0.105; lantern.add(core);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: L.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.62 }));
  glow.position.y = -0.105; glow.scale.set(1.2, 1.2, 1); lantern.add(glow);
  const light = new THREE.PointLight(L.glow, 1.7, 7.5, 2.0);
  light.position.y = -0.105; lantern.add(light);
  armR.add(lantern);

  // --- faint star-diamond mark on the back of the cape
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({
    color: 0xfff0c0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide
  }));
  mark.rotation.z = Math.PI / 4;
  mark.position.set(0, 1.05, -(female ? 0.205 : 0.198));
  root.add(mark);
  const markGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe49c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.55 }));
  markGlow.position.set(0, 1.05, -(female ? 0.20 : 0.19));
  markGlow.scale.set(0.38, 0.38, 1);
  root.add(markGlow);

  // --- poses props: 찻잔 (tea) · 스케치판 (draw)
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.020, 0.05, 10), mk(0xe9e2d2, 0.4));
  cup.position.set(0, -0.36, 0.05); cup.visible = false; armL.add(cup);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), new THREE.MeshBasicMaterial({
    color: 0xdfe6ee, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, fog: false
  }));
  board.position.set(0, 0.78, 0.46); board.rotation.x = -0.25; board.visible = false; root.add(board);

  // --- soft grounding shadow blob
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.78), new THREE.MeshBasicMaterial({
    map: shadowTex, color: 0x02040c, transparent: true, opacity: 0.5, depthWrite: false, fog: false
  }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.025;
  group.add(blob);

  let orb = null, orbGlow = null;
  if (opts.orb) {
    orb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe6b0 }));
    orb.position.y = 2.05; root.add(orb);
    orbGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.8 }));
    orbGlow.position.y = 2.05; orbGlow.scale.set(1.0, 1.0, 1); root.add(orbGlow);
  }

  const tr = {
    group, root, lantern, light, glow, glass, scarfTail, orb, orbGlow,
    legL, legR, armL, armR, mark, markGlow, cup, board, blob,
    cloakUni: uni, element: el, gender: female ? 'f' : 'm',
    walkPhase: rnd() * 6.28, seed: rnd() * 6.28,
    status: '', statusSprite: null, statusCanvas: null,
    name: '', nameSprite: null, nameCanvas: null,
    chatSprite: null, chatCanvas: null, chatUntil: 0, chatText: '',
    pose: '', poseLift: 0, poseRotX: 0
  };
  if (opts.name) setName(tr, opts.name);
  return tr;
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
/* 머리 위에 작고 얇은 아이보리 텍스트로 일주(을묘 · 기미 …) 상시 표시 */
function setName(tr, text) {
  text = String(text || '').slice(0, 4);
  if (text === tr.name) return;
  tr.name = text;
  if (!text) { if (tr.nameSprite) tr.nameSprite.visible = false; return; }
  if (!tr.nameSprite) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(1.34, 0.335, 1); sp.position.set(0, 1.98, 0);
    sp.renderOrder = 6;
    tr.root.add(sp);
    tr.nameSprite = sp; tr.nameCanvas = cv;
  }
  const ctx = tr.nameCanvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = '300 44px "Hahmlet","Noto Serif KR","Nanum Myeongjo",Georgia,serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(2, 6, 18, 0.95)'; ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(242, 238, 227, 0.95)';
  // 자간을 살짝 넓혀 얇게
  let x = 128 - (text.length * 26) / 2;
  for (const ch of text) { ctx.fillText(ch, x, 34); x += 26; }
  tr.nameSprite.material.map.needsUpdate = true;
  tr.nameSprite.visible = true;
}
/* 머리 위 한 줄 말풍선 (반투명 · 6초 뒤 사라짐) */
function setChat(tr, text, dur) {
  text = String(text || '').slice(0, 40).trim();
  if (!text) return;
  if (!tr.chatSprite) {
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 144;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sp.position.set(0, 2.70, 0); sp.renderOrder = 7;
    sp.scale.set(3.6, 0.81, 1);   // 640×144 캔버스 비율 그대로
    tr.root.add(sp);
    tr.chatSprite = sp; tr.chatCanvas = cv;
  }
  const cv = tr.chatCanvas, ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 640, 144);
  ctx.font = '400 34px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  const w = Math.min(600, Math.max(150, ctx.measureText(text).width + 76));
  const x0 = 320 - w / 2;
  ctx.fillStyle = 'rgba(6, 13, 28, 0.56)';
  ctx.strokeStyle = 'rgba(242, 238, 227, 0.28)';
  ctx.lineWidth = 2;
  const r = 36;
  ctx.beginPath();
  ctx.moveTo(x0 + r, 14); ctx.lineTo(x0 + w - r, 14); ctx.arcTo(x0 + w, 14, x0 + w, 14 + r, r);
  ctx.lineTo(x0 + w, 96 - r); ctx.arcTo(x0 + w, 96, x0 + w - r, 96, r);
  ctx.lineTo(x0 + w - r, 96); ctx.lineTo(320 + 12, 118); ctx.lineTo(320 - 12, 96);
  ctx.lineTo(x0 + r, 96); ctx.arcTo(x0, 96, x0, 96 - r, r);
  ctx.lineTo(x0, 14 + r); ctx.arcTo(x0, 14, x0 + r, 14, r);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(242, 238, 227, 0.97)';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let shown = text;
  while (ctx.measureText(shown).width > 560 && shown.length > 2) shown = shown.slice(0, -2);
  ctx.fillText(shown, 320, 56);
  tr.chatSprite.material.map.needsUpdate = true;
  tr.chatSprite.visible = true;
  tr.chatText = text;
  tr.chatUntil = elapsed + (dur || 6.0);
}
function animateTraveler(tr, dt, t, movingF, breathing) {
  const ph = tr.walkPhase;
  const pose = movingF > 0.25 ? '' : (tr.pose || '');
  // 포즈 보간 (앉기 · 눕기 · 차 · 그리기)
  const wantLift = pose === 'sit' || pose === 'stargaze' ? -0.56 : (pose === 'lie' ? 0.16 : 0);
  const wantRotX = pose === 'lie' ? (-Math.PI / 2 + 0.05) : (pose === 'stargaze' ? -0.22 : 0);
  tr.poseLift += (wantLift - tr.poseLift) * Math.min(1, dt * 8);
  tr.poseRotX += (wantRotX - tr.poseRotX) * Math.min(1, dt * 6);
  tr.root.position.y = Math.abs(Math.sin(ph)) * 0.045 * movingF + tr.poseLift;
  tr.root.rotation.x = 0.07 * movingF + tr.poseRotX;
  tr.root.rotation.z = Math.sin(ph) * 0.045 * movingF;
  tr.cloakUni.uTime.value = t;
  tr.cloakUni.uSway.value = 0.08 + 0.26 * movingF + (breathing ? 0.05 * Math.sin(t * 1.1) : 0);
  const br = breathing ? Math.sin(t * 1.1) : Math.sin(t * 1.25 + tr.seed) * 0.28;
  tr.root.scale.set(1 + 0.008 * br, 1 + 0.016 * br, 1 + 0.008 * br);
  tr.scarfTail.rotation.x = -0.5 + Math.sin(t * 2.3 + tr.seed) * 0.10 + 0.25 * movingF;
  tr.scarfTail.rotation.z = Math.sin(t * 1.9 + tr.seed * 1.3) * 0.12 + 0.14 * movingF;
  // legs / arms
  const sitting = pose === 'sit' || pose === 'stargaze' || pose === 'tea' || pose === 'draw';
  if (pose === 'lie') {
    tr.legL.rotation.x = 0; tr.legR.rotation.x = 0.05;
    tr.armL.rotation.x = 0; tr.armR.rotation.x = 0.1;
  } else if (sitting) {
    tr.legL.rotation.x = -1.42; tr.legR.rotation.x = -1.34;
    tr.armL.rotation.x = pose === 'tea' ? -1.35 : (pose === 'draw' ? -1.15 : Math.sin(ph) * 0.2 * movingF);
    tr.armR.rotation.x = -0.18;
  } else {
    tr.legL.rotation.x = -Math.sin(ph) * 0.72 * movingF;
    tr.legR.rotation.x = Math.sin(ph) * 0.72 * movingF;
    tr.armL.rotation.x = Math.sin(ph) * 0.55 * movingF;
    tr.armR.rotation.x = -Math.sin(ph) * 0.42 * movingF;
  }
  tr.cup.visible = pose === 'tea';
  tr.board.visible = pose === 'draw';
  tr.lantern.rotation.z = 0.03 + Math.sin(t * 2.0 + tr.seed + Math.sin(ph) * 0.7) * (0.10 + 0.16 * movingF);
  tr.lantern.rotation.x = -0.06 * movingF + Math.sin(ph * 2.0) * 0.05 * movingF;
  const fl = 0.88 + 0.09 * Math.sin(t * 7.3 + tr.seed) + 0.03 * Math.sin(t * 13.1 + tr.seed * 2.0);
  tr.light.intensity = (breathing ? 2.3 : 1.7) * fl;
  tr.glow.material.opacity = (0.58 + (breathing ? 0.12 : 0.0)) * fl;
  tr.glass.material.emissiveIntensity = 2.1 * fl;
  if (tr.mark) { tr.mark.material.opacity = 0.62 + 0.28 * Math.sin(t * 1.7 + tr.seed); tr.markGlow.material.opacity = 0.40 + 0.22 * Math.sin(t * 1.7 + tr.seed); }
  if (tr.orb) {
    const oy = 2.05 + Math.sin(t * 1.5 + tr.seed) * 0.05;
    tr.orb.position.y = oy; tr.orbGlow.position.y = oy;
    tr.orbGlow.material.opacity = breathing ? 1.0 : 0.76 + Math.sin(t * 2.4 + tr.seed) * 0.1;
  }
  // chat bubble fade (마지막 0.8초)
  if (tr.chatSprite && tr.chatSprite.visible) {
    const left = tr.chatUntil - elapsed;
    if (left <= 0) { tr.chatSprite.visible = false; }
    else {
      const k = Math.min(1, left / 0.8);
      tr.chatSprite.material.opacity = k;
      tr.chatSprite.position.y = 2.70 + (1 - k) * 0.12;
    }
  }
  if (tr.nameSprite) tr.nameSprite.material.opacity = (pose === 'lie' ? 0.55 : 0.95);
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
    sp.scale.set(2.4, 0.6, 1); sp.position.set(0, 2.26, 0);
    tr.root.add(sp);
    tr.statusSprite = sp; tr.statusCanvas = cv;
  }
  const ctx = tr.statusCanvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = '500 32px -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(4, 8, 24, 0.9)'; ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(243, 237, 222, 0.96)';
  ctx.fillText(text, 128, 34);
  tr.statusSprite.material.map.needsUpdate = true;
  tr.statusSprite.visible = true;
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

  if (EL === 'hub') {
    // 廣 · 중앙 광장 — 잔잔한 바람 + 물결 스침 + 아주 먼 종 울림(예약)
    const w1 = loopNoise(0.8); const b1 = bq('bandpass', 460, 0.42); const g1 = gn(0.16);
    w1.connect(b1); b1.connect(g1); g1.connect(out); lfo(0.06, 0.05, g1.gain); wetSend(g1, 0.3);
    const lp = loopNoise(0.9); const lb = bq('bandpass', 720, 0.7); const lg2 = gn(0.06);
    lp.connect(lb); lb.connect(lg2); lg2.connect(out); lfo(0.11, 0.028, lg2.gain); wetSend(lg2, 0.35);
    const sub = loopNoise(0.7); const sl = bq('lowpass', 110, 0.5); const sg0 = gn(0.03);
    sub.connect(sl); sl.connect(sg0); sg0.connect(out);
    const hi = loopNoise(1.1, white); const hb = bq('bandpass', 5200, 1.1); const hg = gn(0.012);
    hi.connect(hb); hb.connect(hg); hg.connect(out); lfo(0.09, 0.005, hg.gain);
  } else if (EL === 'wood') {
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
  if (EL === 'hub') {
    if (t >= nx.a) { nx.a = t + 6.5 + Math.random() * 7.5; playCeladonBell(); }
    if (t >= nx.b) { nx.b = t + 18 + Math.random() * 14; playGlassHarpNote(); }
  } else if (EL === 'wood') {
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
const MY_PROFILE = (function () { try { return NookSaju.getProfile(); } catch (e) { return null; } })();
const MY_RES = MY_PROFILE ? NookSaju.sajuFromProfile(MY_PROFILE) : null;
const MY_DAYSTEM = MY_RES ? MY_RES.pillars[2].p.stem : 0;
const MY_DAYBRANCH = MY_RES ? MY_RES.pillars[2].p.branch : 0;
const MY_EL = NookSaju.STEM_ELEM[MY_DAYSTEM];
const MY_ILJU = NookSaju.STEM_KO[MY_DAYSTEM] + NookSaju.BRANCH_KO[MY_DAYBRANCH];
const MY_GENDER = (MY_PROFILE && MY_PROFILE.g === 'm') ? 'm' : 'f';
const me = makeTraveler({ orb: false, element: MY_EL, gender: MY_GENDER, name: MY_ILJU });
me.group.name = 'traveler';
scene.add(me.group);
const P = { x: START.x, z: START.z, y: groundH(START.x, START.z), dir: MAP.facing !== undefined ? MAP.facing : Math.PI, speed: 0, breath: false, lastStep: -1, pose: '', ds: MY_DAYSTEM, db: MY_DAYBRANCH, g: MY_GENDER };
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
  for (let r = 0.4; r <= 4.4; r += 0.35) {
    const n = Math.max(10, Math.round(r * 7));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (isWaterAt(px, pz) && MAP.depthOK(px, pz)) return r;
    }
  }
  return 99;
}
function canFishHere() {
  return waterReach(P.x, P.z) < 3.2;
}
function fishCastTarget() {
  const w = waterPointNear(P.x, P.z, 1.4);
  const a = Math.random() * 6.283, r = Math.random() * 0.4;
  let tx = w.x + Math.cos(a) * r, tz = w.z + Math.sin(a) * r;
  if (!isWaterAt(tx, tz) || !MAP.depthOK(tx, tz)) { tx = w.x; tz = w.z; }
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
  showPulse('찌를 물에 던졌어…');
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

let camYaw = CAM.yaw;
let camPitch = CAM.pitch;
let camDist = CAM.dist;
let camLift = CAM.lift;
let starLift = 0;
let camHeight = CAM.height;
let calm = false;
let camShake = 0;
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();

// keep the traveller visible: raise the camera so the sight-line from the camera to the
// traveller's upper body clears the terrain between them
function camClearY(tx, ty, tz, cx, cz) {
  let need = groundH(cx, cz) + 0.95;
  const N = 9;
  for (let i = 2; i <= N; i++) {
    const t = i / N;
    const x = tx + (cx - tx) * t, z = tz + (cz - tz) * t;
    const gh = groundH(x, z);
    const req = ty + (gh + 0.85 - ty) / t;
    if (req > need) need = req;
  }
  return Math.min(need, ty + 8.0);
}
function updateCamera(dt, snap) {
  if (calm) camYaw += dt * 0.05;
  // 낮고 넓게, 시선은 머리 위로 — 캐릭터는 화면 아래 작게, 하늘·거대 건축이 70%를 채운다
  starLift += ((P.pose === 'stargaze' ? 5.2 : 0) - starLift) * (1 - Math.exp(-2.2 * dt));
  const tx = P.x, ty = P.y + camLift + starLift, tz = P.z;
  const ch = Math.cos(camPitch) * camDist;
  let cx = tx + Math.sin(camYaw) * ch, cz = tz + Math.cos(camYaw) * ch;
  let cy = P.y + camHeight + Math.sin(camPitch) * camDist;
  const minGround = groundH(cx, cz) + 0.8;
  if (cy < minGround) cy = minGround;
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
  const tg = e.target;
  if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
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
  camPitch = clamp(camPitch + dy * 0.0032, -0.14, 0.60);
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
  let el = '수', ilju = '';
  if (typeof o.ds === 'number' && o.ds >= 0 && o.ds <= 9) {
    el = NookSaju.STEM_ELEM[o.ds];
    ilju = NookSaju.STEM_KO[o.ds] + ((typeof o.db === 'number' && o.db >= 0 && o.db <= 11) ? NookSaju.BRANCH_KO[o.db] : '');
  }
  const g = o.g === 'm' ? 'm' : 'f';
  const tr = makeTraveler({ orb: false, element: el, gender: g, name: ilju || '···' });
  tr.sid = o.id; tr.ds = o.ds; tr.db = o.db; tr.g = o.g || '';
  tr.x = Number.isFinite(o.x) ? o.x : 0;
  tr.z = Number.isFinite(o.z) ? o.z : 4;
  tr.dir = Number.isFinite(o.dir) ? o.dir : 0;
  tr.tx = tr.x; tr.tz = tr.z; tr.tdir = tr.dir;
  tr.y = groundH(tr.x, tr.z);
  tr.hasPos = true; tr.breath = false; tr.nearCool = 0;
  tr.pose = o.pose || '';
  tr.group.position.set(tr.x, tr.y, tr.z);
  tr.root.rotation.y = tr.dir;
  scene.add(tr.group);
  return tr;
}
function onState(d) {
  const first = !registered;
  registered = true;
  if (first) {
    // 공개 표식(일주·성별)만 서버로 — 생년월일 원본은 보내지 않는다
    postJSON(`/api/room/${EL}/profile`, { sid, ds: MY_DAYSTEM, db: MY_DAYBRANCH, g: MY_GENDER });
  }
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
    const changed = rp && (rp.ds !== o.ds || rp.g !== (o.g || '') || rp.db !== o.db);
    if (rp && changed) { scene.remove(rp.group); disposeTraveler(rp); players.delete(o.id); rp = null; }
    if (!rp) { rp = createRemote(o); players.set(o.id, rp); }
    rp.tx = o.x; rp.tz = o.z; rp.tdir = o.dir;
    rp.breath = !!o.breath;
    rp.pose = o.pose || '';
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
  es.addEventListener('chat', (e) => { try { onChatEvent(JSON.parse(e.data)); } catch (_) {} });
  es.addEventListener('lantern_touch', (e) => { try { onTouchEvent(JSON.parse(e.data)); } catch (_) {} });
  es.addEventListener('instr', (e) => { try { onInstrEvent(JSON.parse(e.data)); } catch (_) {} });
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
    if (P.pose) setPose('');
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
/* v6 소셜 — 한 줄 말풍선 대화 · 등불 맞대기(구름 점수) · 악기 합주 · 포즈   */
/* ------------------------------------------------------------------ */
const CHAT_FORBIDDEN = ['기운', '쉬어 가', '비어 있는', '공기', '축', 'http', 'www.', '.com', '.net', '.kr', '카톡', '오픈채팅', '대출', '광고', '판매', '구매', '링크', '@'];
const CHAT_AD_RE = /\d[\d\-\s]{5,}\d/;
function chatAllowed(t) {
  if (!t || t.length > 40) return false;
  const low = t.toLowerCase();
  for (let i = 0; i < CHAT_FORBIDDEN.length; i++) if (low.indexOf(CHAT_FORBIDDEN[i]) >= 0) return false;
  if (CHAT_AD_RE.test(t)) return false;
  return true;
}
function onChatEvent(d) {
  if (d.from === sid) { setChat(me, d.text, 6.0); return; }
  const rp = players.get(d.from);
  if (rp) setChat(rp, d.text, 6.0);
}
function showChatBar() {
  const bar = document.getElementById('chatBar'); if (!bar) return;
  if (calm) setCalm(false);
  bar.hidden = false;
  const inp = document.getElementById('chatInput');
  if (inp) { inp.value = ''; setTimeout(() => { try { inp.focus(); } catch (_) {} }, 30); }
}
function hideChatBar() { const bar = document.getElementById('chatBar'); if (bar) bar.hidden = true; try { document.activeElement && document.activeElement.blur(); } catch (_) {} }
function sendChat() {
  const inp = document.getElementById('chatInput'); if (!inp) return;
  const t = String(inp.value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!t) return;
  if (!chatAllowed(t)) { showPulse('그 말은 보낼 수 없습니다. 다른 말로 해 볼까요?'); return; }
  if (!registered) { showPulse('연결 중…'); return; }
  fetch(`/api/room/${EL}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid, text: t }) })
    .then((r) => r.json())
    .then((d) => { if (d && d.ok) { inp.value = ''; hideChatBar(); } else { showPulse(d && d.error === 'slow down' ? '조금 천천히 보내 주세요' : '그 말은 보낼 수 없습니다'); } })
    .catch(() => { showPulse('연결이 잠시 끊겼어요'); });
}

/* ---- 등불 맞대기: 머리 위 반투명 빛 구름에 점수 숫자만 ---- */
const puffs = [];
let cloudFxEl = null;
function spawnPuff(sidOrNull, score) {
  if (!cloudFxEl) cloudFxEl = document.getElementById('cloudFx');
  if (!cloudFxEl) return;
  const el = document.createElement('div');
  el.className = 'cloud-puff';
  const num = document.createElement('span'); num.className = 'cp-num'; num.textContent = String(score);
  el.appendChild(num);
  cloudFxEl.appendChild(el);
  // 애니메이션 재시작
  void el.offsetWidth;
  el.classList.add('show');
  puffs.push({ el: el, sid: sidOrNull, until: elapsed + 5.0 });
}
const _proj = new THREE.Vector3();
function headScreenPos(worldPos, out) {
  _proj.set(worldPos.x, worldPos.y + 2.18, worldPos.z).project(camera);
  out.x = (_proj.x * 0.5 + 0.5) * window.innerWidth;
  out.y = (-_proj.y * 0.5 + 0.5) * window.innerHeight;
  out.ok = _proj.z < 1 && out.x > -80 && out.x < window.innerWidth + 80 && out.y > -60 && out.y < window.innerHeight + 60;
  return out;
}
function updatePuffs() {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const pf = puffs[i];
    if (elapsed > pf.until) { if (pf.el.parentNode) pf.el.parentNode.removeChild(pf.el); puffs.splice(i, 1); continue; }
    let pos = null;
    if (pf.sid === null) pos = me.group.position;
    else { const rp = players.get(pf.sid); if (rp) pos = rp.group.position; }
    if (!pos) { pf.el.style.opacity = '0'; continue; }
    const sp = headScreenPos(pos, pf.scr || (pf.scr = {}));
    if (!sp.ok) { pf.el.style.opacity = '0'; continue; }
    pf.el.style.left = sp.x.toFixed(1) + 'px';
    pf.el.style.top = sp.y.toFixed(1) + 'px';
  }
}
/* 등불 맞대기 빛 줄기 */
const beams = [];
const _b1 = new THREE.Vector3(), _b2 = new THREE.Vector3();
function spawnBeam(a, b) {
  a.lantern.getWorldPosition(_b1); b.lantern.getWorldPosition(_b2);
  const geo = new THREE.BufferGeometry().setFromPoints([_b1.clone(), _b2.clone()]);
  const mat = new THREE.LineBasicMaterial({ color: 0xfbecb1, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const line = new THREE.Line(geo, mat); line.frustumCulled = false; line.renderOrder = 6;
  scene.add(line);
  const mid = _b1.clone().add(_b2).multiplyScalar(0.5);
  const gl = addGlowSprite(mid.x, mid.y, mid.z, 1.6, 1.6, 0xfbecb1, 0.85);
  beams.push({ line: line, gl: gl, age: 0, life: 1.9 });
}
function updateBeams(dt) {
  for (let i = beams.length - 1; i >= 0; i--) {
    const b = beams[i]; b.age += dt;
    const k = 1 - b.age / b.life;
    if (k <= 0) { scene.remove(b.line); b.line.geometry.dispose(); b.line.material.dispose(); scene.remove(b.gl); beams.splice(i, 1); continue; }
    b.line.material.opacity = 0.95 * k;
    b.gl.material.opacity = 0.9 * k;
    b.gl.scale.setScalar(1.6 + (1 - k) * 2.6);
  }
}
let nearRemote = null, touchShown = false, touchCool = 0;
function doTouch() {
  const rp = nearRemote; if (!rp || !rp.sid || elapsed < touchCool) return;
  if (!(rp.ds >= 0 && rp.db >= 0)) { showPulse('아직 상대의 일주를 읽는 중이에요'); return; }
  const r2 = NookSaju.dayPairScore(MY_DAYSTEM, MY_DAYBRANCH, rp.ds, rp.db);
  touchCool = elapsed + 1.2;
  postJSON(`/api/room/${EL}/touch`, { sid, to: rp.sid, score: r2.score, tag: r2.tag, line: r2.line });
}
function playTouchChime() {
  if (!audio.on || !audio.ctx) return;
  softBell(880.0, 0, 0.07, 3.2, 'sine');
  softBell(1318.51, 0.12, 0.05, 3.6, 'sine');
  softBell(659.25, 0.24, 0.035, 3.2, 'triangle');
}
function onTouchEvent(d) {
  const aIsMe = d.from === sid, bIsMe = d.to === sid;
  const aTr = aIsMe ? me : players.get(d.from);
  const bTr = bIsMe ? me : players.get(d.to);
  if (aTr) spawnPuff(aIsMe ? null : d.from, d.score);
  if (bTr) spawnPuff(bIsMe ? null : d.to, d.score);
  if (aTr && bTr) spawnBeam(aTr, bTr);
  if (aIsMe || bIsMe) { showPulse('등불을 맞댔어 · 궁합 ' + d.score + '점' + (d.tag ? ' · ' + d.tag : '')); playTouchChime(); }
  else if (audio.on && audio.ctx) softBell(1174.66, 0, 0.02, 2.6, 'sine');
}

/* ---- 포즈 (서기 · 앉기 · 눕기 · 차 마시기 · 그리기 · 별 보기) ---- */
let camPitchBeforeStar = null;
function setPose(p) {
  if (p === P.pose) return;
  if (p === 'stargaze') { camPitchBeforeStar = camPitch; camPitch = -0.14; }
  else if (P.pose === 'stargaze' && camPitchBeforeStar !== null) { camPitch = camPitchBeforeStar; camPitchBeforeStar = null; }
  P.pose = p; me.pose = p;
  const row = document.getElementById('poseRow');
  if (row) {
    row.querySelectorAll('.pose-btn').forEach((b) => b.classList.toggle('on', (b.dataset.pose || '') === p));
    if (p) row.hidden = true;
  }
  if (registered) postJSON(`/api/room/${EL}/pose`, { sid, pose: p });
  const msg = { '': '일어섰습니다', sit: '조용히 앉았습니다', lie: '별을 보며 누웠습니다', tea: '차를 한 모금', draw: '그림을 그리는 중', stargaze: '나란히 별을 보는 중' };
  if (p) showPulse(msg[p] || '');
}

function instrSound(note, vol) {
  if (!audio.on || !audio.ctx) return;
  const f = INSTR_SCALE[Math.max(0, Math.min(6, note | 0))];
  if (EL === 'metal' || EL === 'hub') { softBell(f, 0, 0.10 * vol, 5.0, 'sine'); softBell(f * 2.71, 0.02, 0.028 * vol, 2.4, 'sine'); pulseResonance(); }
  else if (EL === 'water') { softBell(f, 0, 0.07 * vol, 3.8, 'sine'); softBell(f * 2.004, 0.03, 0.02 * vol, 2.2, 'triangle'); }
  else if (EL === 'wood') { softBell(f, 0, 0.065 * vol, 2.4, 'triangle'); noiseBurst(0.08, 'bandpass', f * 2.2, 2.0, 0.03 * vol, 0.4); }
  else if (EL === 'fire') { softBell(f * 0.5, 0, 0.10 * vol, 3.0, 'sine'); noiseBurst(0.16, 'lowpass', 260, 0.8, 0.06 * vol, 0.3); }
  else { softBell(f * 0.75, 0, 0.085 * vol, 4.2, 'sine'); softBell(f * 1.5, 0.02, 0.03 * vol, 2.8, 'triangle'); }
}
function doInstrument() {
  if (!INSTR_POS.ok) return;
  let idx;
  if (elapsed - instrLastT < 2.8) idx = (instrLastIdx + 2 + Math.floor(Math.random() * 3)) % 7;   // 화음(3도·4도·5도)
  else idx = [0, 2, 4, 3, 5][Math.floor(Math.random() * 5)];
  instrLastT = elapsed; instrLastIdx = idx; instrPulseT = elapsed;
  instrSound(idx, 1.0);
  if (registered) postJSON(`/api/room/${EL}/instr`, { sid, note: idx });
}
function onInstrEvent(d) {
  if (d.from === sid) return;
  instrSound(d.note, 0.42);
  showPulse('누군가 악기를 울렸습니다');
}

function updateSocial(dt, t) {
  // 가장 가까운 상대 → 등불 맞대기 버튼
  let best = null, bd = 3.5;
  for (const rp of players.values()) {
    const d = Math.hypot(rp.x - P.x, rp.z - P.z);
    if (d < bd) { bd = d; best = rp; }
  }
  nearRemote = best;
  const btnTouch = document.getElementById('btnTouch');
  if (btnTouch) {
    const show = !!best;
    if (show !== touchShown) { btnTouch.hidden = !show; touchShown = show; }
    if (show) { const txt = document.getElementById('btnTouchTxt'); if (txt) txt.textContent = '등불 맞대기'; }
  }
  // 악기 근접
  const btnInstr = document.getElementById('btnInstr');
  if (btnInstr && INSTR_POS.ok) {
    const d = Math.hypot(P.x - INSTR_POS.x, P.z - INSTR_POS.z);
    const show = d < 3.0;
    if (show !== instrShown) { btnInstr.hidden = !show; instrShown = show; }
    if (instrGlow) {
      const k = Math.exp(-Math.pow(t - instrPulseT, 2) * 2.2);
      instrGlow.material.opacity = 0.16 + 0.5 * k;
      instrGlow.scale.setScalar(1.5 * (1 + 0.45 * k));
    }
  }
  updatePuffs();
  updateBeams(dt);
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
(function bindSocialUI() {
  const btnChat = document.getElementById('btnChat');
  if (btnChat) btnChat.addEventListener('click', () => { const bar = document.getElementById('chatBar'); if (bar && !bar.hidden) hideChatBar(); else showChatBar(); });
  const chatSend = document.getElementById('chatSend');
  if (chatSend) chatSend.addEventListener('click', sendChat);
  const chatClose = document.getElementById('chatClose');
  if (chatClose) chatClose.addEventListener('click', hideChatBar);
  const chatInput = document.getElementById('chatInput');
  if (chatInput) chatInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); sendChat(); } });
  if (chatInput) chatInput.addEventListener('keyup', (e) => e.stopPropagation());
  const btnPose = document.getElementById('btnPose');
  const poseRow = document.getElementById('poseRow');
  if (btnPose && poseRow) btnPose.addEventListener('click', () => { poseRow.hidden = !poseRow.hidden; });
  if (poseRow) poseRow.querySelectorAll('.pose-btn').forEach((b) => b.addEventListener('click', () => setPose(b.dataset.pose || '')));
  const btnInstr = document.getElementById('btnInstr');
  if (btnInstr) btnInstr.addEventListener('click', doInstrument);
  const btnInstrTxt = document.getElementById('btnInstrTxt');
  if (btnInstrTxt) btnInstrTxt.textContent = INSTR_LABEL[EL] || '울리기';
  const btnTouch = document.getElementById('btnTouch');
  if (btnTouch) btnTouch.addEventListener('click', doTouch);
})();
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
  updatePortals(dt);
  updateSocial(dt, elapsed);
  if (WORLD_HOOKS.update) WORLD_HOOKS.update(dt, elapsed);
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
  get portals() { return PORTALS.map(p => ({ el: p.el, x: +p.x.toFixed(2), z: +p.z.toFixed(2), r: p.r, back: !!p.back })); },
  get pose() { return P.pose; },
  get ilju() { return MY_ILJU; },
  get gender() { return MY_GENDER; },
  get nearRemote() { return nearRemote ? nearRemote.sid : null; },
  get instr() { return { x: +INSTR_POS.x.toFixed(2), z: +INSTR_POS.z.toFixed(2), ok: INSTR_POS.ok }; },
  chat(text) { const tr = text; setChat(me, tr, 6.0); },
  touch() { doTouch(); },
  setPose(p) { setPose(p); },
  playInstr() { doInstrument(); },
  get el() { return EL; },
  get theme() { return { el: EL, han: HAN[EL], sub: ROOM_SUB[EL], fog: TH.fog.color, exposure: TH.exposure, particles: particleLayers.length, flowers: !!TH.flowers, props: (TH.props || []).slice() }; },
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
    if (o.h !== undefined) camHeight = o.h;
    updateCamera(0, true);
  },
  walkable(x, z) { return isWalkable(x, z); },
  ground(x, z) { return +groundH(x, z).toFixed(2); },
  surface(x, z) { return surfaceAt(x, z); },
  mapAt(x, z) { return { h: +groundH(x, z).toFixed(2), water: isWaterAt(x, z), walk: isWalkable(x, z), surf: surfaceAt(x, z) }; },
  get camp() { return { x: CAMPFIRE.x, z: CAMPFIRE.z }; },
  findFish() {
    let best = null;
    for (let r = 2; r <= 30 && !best; r += 1) {
      for (let a = 0; a < 48; a++) {
        const th = (a / 48) * Math.PI * 2;
        const x = Math.cos(th) * r, z = Math.sin(th) * r;
        if (isWalkable(x, z) && waterReach(x, z) < 2.7) { best = { x: +x.toFixed(2), z: +z.toFixed(2), reach: +waterReach(x, z).toFixed(2) }; break; }
      }
    }
    return best;
  },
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
