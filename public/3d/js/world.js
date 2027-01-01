/* Nook 3D · 달빛 초원 — 하늘·초승달·은하수 별·원경 산맥·거울 호수·풀밭(InstancedMesh)·반딧불·석등 3기·오행 석문 5개
   치트키 #1(밤 초원 & 5 오행 ASMR 문) + 치트키 #4(달빛 림)의 무대. 외부 텍스처/모델 요청 0. */
import * as THREE from 'three';
import * as BufferGeometryUtils from '../vendor/jsm/utils/BufferGeometryUtils.js';
import { MOON_DIR, radialGlowTexture, softDotTexture, runeTexture, skyDomeMaterial, canvasToDataTexture } from './env.js';

export const MEADOW_RADIUS = 15.4; // 이동 가능 반경(호수 경계 충돌)
export const GATE_R = 12.0;
export const GATE_TRIGGER = 1.25;  // 문 앞 이 거리 안에 들어가면 문으로 빨려듦

export const GATES = [
  { id: 'wood',  el: '목', glyph: '목', name: '목 · 숲바람',  sub: '숲바람과 나뭇잎',   color: '#7ff0b0', hex: 0x7ff0b0, angle: -130 },
  { id: 'fire',  el: '화', glyph: '화', name: '화 · 모닥불',  sub: '장작 타는 소리',    color: '#ff9a68', hex: 0xff9a68, angle: -110 },
  { id: 'earth', el: '토', glyph: '토', name: '토 · 대지 울림', sub: '낮고 깊은 울림',   color: '#f0c878', hex: 0xf0c878, angle: -90 },
  { id: 'metal', el: '금', glyph: '금', name: '금 · 싱잉볼',  sub: '종소리와 잔향',     color: '#f2ecd6', hex: 0xf2ecd6, angle: -70 },
  { id: 'water', el: '수', glyph: '수', name: '수 · 빗소리',  sub: '빗방울과 호숫물',   color: '#8ad2ff', hex: 0x8ad2ff, angle: -50 },
];
for (const g of GATES) {
  const a = (g.angle * Math.PI) / 180;
  g.x = +(GATE_R * Math.cos(a)).toFixed(3);
  g.z = +(GATE_R * Math.sin(a)).toFixed(3);
}

const OUT_GLSL = `#include <tonemapping_fragment>\n#include <colorspace_fragment>`;

/* ───────────────────────── 지오메트리 헬퍼 ───────────────────────── */
export function roundedBoxGeo(w, h, d, r = 0.05, seg = 2) {
  const rr = Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
  const a = w / 2 - rr, b = h / 2 - rr;
  const shape = new THREE.Shape();
  shape.moveTo(-a + rr, -b);
  shape.lineTo(a - rr, -b);
  shape.quadraticCurveTo(a, -b, a, -b + rr);
  shape.lineTo(a, b - rr);
  shape.quadraticCurveTo(a, b, a - rr, b);
  shape.lineTo(-a + rr, b);
  shape.quadraticCurveTo(-a, b, -a, b - rr);
  shape.lineTo(-a, -b + rr);
  shape.quadraticCurveTo(-a, -b, -a + rr, -b);
  const depth = Math.max(0.002, d - 2 * rr);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 3,
    bevelEnabled: true, bevelThickness: rr, bevelSize: rr, bevelSegments: seg,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

export function nonIndexed(g) {
  const out = g.index ? g.toNonIndexed() : g;
  // 속성 이름 통일 (position/normal/uv)
  if (!out.attributes.normal) out.computeVertexNormals();
  if (!out.attributes.uv) {
    const n = out.attributes.position.count;
    out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  return out;
}

/* ───────────────────────── 석문(石門) 템플릿 ───────────────────────── */
function buildGateStoneGeometry() {
  const parts = [];
  const add = (w, h, d, r, x, y, z) => {
    const g = nonIndexed(roundedBoxGeo(w, h, d, r, 2));
    g.translate(x, y, z);
    parts.push(g);
  };
  // 받침 계단
  add(3.34, 0.16, 1.10, 0.05, 0, 0.08, 0.06);
  add(2.72, 0.13, 0.58, 0.05, 0, 0.065, 0.90);
  // 좌우 기둥 (베벨 석재)
  for (const sx of [-1.05, 1.05]) {
    add(0.68, 0.34, 0.68, 0.06, sx, 0.16 + 0.17, 0);   // 주춧돌
    add(0.46, 1.48, 0.46, 0.06, sx, 0.50 + 0.74, 0);   // 기둥 몸
    add(0.54, 0.10, 0.54, 0.04, sx, 1.42, 0);          // 새김 띠
    add(0.54, 0.10, 0.54, 0.04, sx, 1.90, 0);
    add(0.66, 0.28, 0.66, 0.06, sx, 2.16, 0);          // 머리돌
    add(0.50, 0.12, 0.50, 0.04, sx, 2.36, 0);          // 아치 받침
  }
  // 둥근 아치 (반원 토러스)
  const arch = nonIndexed(new THREE.TorusGeometry(1.05, 0.185, 10, 36, Math.PI));
  arch.translate(0, 2.42, 0);
  parts.push(arch);
  // 키스톤
  add(0.42, 0.48, 0.46, 0.06, 0, 3.46, 0);
  // 메달리온 걸이 + 돌 링
  add(0.07, 0.34, 0.07, 0.02, 0, 3.18, 0.05);
  const ring = nonIndexed(new THREE.TorusGeometry(0.32, 0.058, 8, 28));
  ring.translate(0, 2.76, 0.06);
  parts.push(ring);
  // 아치 양옆 작은 장식 구슬
  for (const sx of [-1.05, 1.05]) {
    const knob = nonIndexed(new THREE.SphereGeometry(0.11, 12, 8));
    knob.translate(sx, 2.415, 0.28);
    parts.push(knob);
  }
  return BufferGeometryUtils.mergeGeometries(parts, false);
}

/* ───────────────────────── 해 + 후광 (푸른 초원의 낮 해) ───────────────────────── */
function buildMoon() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color('#fff6dc') } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform vec3 uColor;
      void main(){
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float halo = exp(-r*r*3.2)*0.30 + exp(-r*r*11.0)*0.42 + exp(-r*r*42.0)*0.55;
        float disc = smoothstep(0.150, 0.118, r);
        // 부드러운 빛살 (십자 광선)
        float rays = (exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 3.0) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 3.0)) * 0.35;
        vec3 col = uColor * (halo * 1.15 + disc * 1.7 + rays);
        float a = clamp(halo * 1.25 + disc + rays * 0.6, 0.0, 1.0);
        gl_FragColor = vec4(col, a);
        ${OUT_GLSL}
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), mat);
  m.position.copy(MOON_DIR).multiplyScalar(128);
  m.lookAt(0, 2, 0);
  m.renderOrder = -8;
  return m;
}

/* ───────────────────────── 구름 (절차적 puff 텍스처 — 외부 요청 0) ───────────────────────── */
function cloudTexture(seed = 1, W = 512, H = 256) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  let s = seed * 7919 + 13;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  // 아래쪽 그늘진 밑단 → 위로 부푸는 흰 뭉게구름
  const puffs = [];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const u = (i + rnd() * 0.8) / n;
    const arch = Math.sin(u * Math.PI);
    const x = W * (0.10 + 0.80 * u) + (rnd() - 0.5) * 26;
    const r = H * (0.10 + 0.20 * arch) * (0.75 + rnd() * 0.6);
    const y = H * 0.66 - arch * H * 0.24 * (0.55 + rnd() * 0.75);
    puffs.push({ x, y, r });
  }
  // 밑단 그늘 (푸른 회색)
  for (const p of puffs) {
    const gr = g.createRadialGradient(p.x, p.y + p.r * 0.35, p.r * 0.1, p.x, p.y + p.r * 0.35, p.r * 0.95);
    gr.addColorStop(0, 'rgba(156, 186, 224, 0.55)');
    gr.addColorStop(1, 'rgba(156, 186, 224, 0)');
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y + p.r * 0.35, p.r * 0.95, 0, 6.283); g.fill();
  }
  // 흰 몸통
  for (const p of puffs) {
    const gr = g.createRadialGradient(p.x - p.r * 0.18, p.y - p.r * 0.22, p.r * 0.08, p.x, p.y, p.r);
    gr.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gr.addColorStop(0.62, 'rgba(252, 253, 255, 0.92)');
    gr.addColorStop(1, 'rgba(246, 250, 255, 0)');
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill();
  }
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 2 });
}

function buildClouds() {
  const grp = new THREE.Group();
  grp.name = 'nook-clouds';
  const texs = [cloudTexture(1), cloudTexture(2), cloudTexture(3), cloudTexture(4)];
  let seed = 91;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const clouds = [];
  const N = 18;
  for (let i = 0; i < N; i++) {
    const az = (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
    const el = 0.10 + rnd() * 0.36;                     // 지평선 위 ~6°..26°
    const R = 102 + rnd() * 16;
    const w = 46 + rnd() * 44, h = w * 0.50;
    const mat = new THREE.MeshBasicMaterial({ map: texs[i % texs.length], transparent: true, opacity: 0.86 + rnd() * 0.12, depthWrite: false, fog: false, color: 0xffffff });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const x = Math.cos(el) * Math.cos(az) * R, y = Math.max(9, Math.sin(el) * R + 6), z = Math.cos(el) * Math.sin(az) * R;
    m.position.set(x, y, z);
    m.lookAt(0, y * 0.55, 0);
    m.renderOrder = -7;
    grp.add(m);
    clouds.push({ m, az, el, R, w, h, sp: 0.004 + rnd() * 0.006, ph: rnd() * 6.28 });
  }
  return { grp, clouds };
}

/* ───────────────────────── 별 ───────────────────────── */
function buildStars() {
  const N = 1100;
  const pos = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N), col = new Float32Array(N * 3);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < N; i++) {
    const az = rnd() * Math.PI * 2;
    const el = Math.asin(0.03 + rnd() * 0.97);
    const R = 140;
    pos[i * 3] = Math.cos(el) * Math.cos(az) * R;
    pos[i * 3 + 1] = Math.sin(el) * R;
    pos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * R;
    const big = rnd();
    size[i] = 1.2 + Math.pow(big, 4) * 3.4;
    phase[i] = rnd() * 100;
    const warm = rnd();
    if (warm < 0.22) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.9; col[i * 3 + 2] = 0.72; }
    else if (warm < 0.5) { col[i * 3] = 0.72; col[i * 3 + 1] = 0.85; col[i * 3 + 2] = 1.0; }
    else { col[i * 3] = 0.88; col[i * 3 + 1] = 0.93; col[i * 3 + 2] = 1.0; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
    vertexShader: `
      attribute float aSize; attribute float aPhase; attribute vec3 aColor;
      uniform float uTime; uniform float uDpr; varying vec3 vCol; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.62 + 0.38 * sin(uTime * (0.55 + fract(aPhase) * 1.2) + aPhase * 3.7);
        vA = tw; vCol = aColor;
        gl_PointSize = aSize * uDpr * (1.0 + 0.25 * tw);
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float d = length(c);
        float a = smoothstep(0.5, 0.04, d);
        gl_FragColor = vec4(vCol * (1.15 * a * vA + 0.25 * pow(a, 4.0)), a * vA);
        ${OUT_GLSL}
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -6;
  return pts;
}

/* ───────────────────────── 원경 산맥 링 3겹 (캔버스 실루엣 텍스처 — 픽셀 셰이더 부담 없음) ───────────────────────── */
function mountainTexture({ seed = 1, freq = 5, amp = 0.55, base = 0.22, colBase, colTop, colHaze, rimMix = 0.55, W = 2048, H = 256 }) {
  // 캔버스 없이 Uint8Array → DataTexture 로 직접 굽는다 (브라우저가 2D 캔버스를 비워도 안전)
  const data = new Uint8Array(W * H * 4);
  let s = (seed * 9301 + 49297) % 2147483647;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const octs = [];
  for (let k = 0; k < 5; k++) {
    const f = Math.max(1, Math.round(freq * Math.pow(2, k)));
    octs.push({ f, ph: rnd() * Math.PI * 2, a: Math.pow(0.56, k) });
  }
  const norm = octs.reduce((a, o) => a + o.a, 0);
  const hex2rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const B = hex2rgb(colBase), T = hex2rgb(colTop), HZ = hex2rgb(colHaze);
  for (let x = 0; x < W; x++) {
    const t = (x / W) * Math.PI * 2;
    let v = 0;
    for (const o of octs) v += o.a * Math.sin(o.f * t + o.ph);
    v = 0.5 + 0.5 * (v / norm); // 정규화로 항상 0..1 — 어느 방위든 능선이 지평선 위로 솟는다
    const h = Math.min(0.93, Math.max(0.07, base + amp * Math.pow(Math.max(0, v), 1.1)));
    const maxR = Math.max(1, Math.floor(h * H));
    for (let r = 0; r < H; r++) {
      const o2 = (r * W + x) * 4;
      if (r > maxR) { data[o2 + 3] = 0; continue; }
      const k = 1 - r / maxR;         // 0 = 능선 꼭대기, 1 = 아래(지평선) — DataTexture row 0 = 원통 아래
      const kk = Math.pow(k, 0.8);
      let rr = T[0] + (B[0] - T[0]) * kk;
      let gg = T[1] + (B[1] - T[1]) * kk;
      let bb = T[2] + (B[2] - T[2]) * kk;
      const rim = Math.max(0, 1 - k / 0.32);
      const m = Math.pow(rim, 1.5) * rimMix;
      rr += (HZ[0] - rr) * m; gg += (HZ[1] - gg) * m; bb += (HZ[2] - bb) * m;
      data[o2] = rr; data[o2 + 1] = gg; data[o2 + 2] = bb; data[o2 + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function buildMountainRing({ radius, height, yBase, ...opts }) {
  const geo = new THREE.CylinderGeometry(radius, radius, height, 96, 1, true);
  const mat = new THREE.MeshBasicMaterial({ map: mountainTexture(opts), side: THREE.BackSide, alphaTest: 0.45, fog: false, depthWrite: true });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = yBase + height / 2;
  m.renderOrder = -4;
  return m;
}

/* ───────────────────────── 초원 바닥 텍스처 (캔버스 이끼 얼룩) ───────────────────────── */
function groundTexture(size = 1024) {
  // 푸른 초원 바닥 — 밝은 청록·연둣빛 잔디 얼룩 + 작은 들꽃 점
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#3f8f5c'; g.fillRect(0, 0, size, size);
  let s = 1234; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < 460; i++) {
    const x = rnd() * size, y = rnd() * size, r = 16 + rnd() * 92;
    const t = rnd();
    const col = t < 0.34 ? `rgba(96, 176, 108, ${(0.15 + rnd() * 0.16).toFixed(3)})` : t < 0.68 ? `rgba(132, 198, 116, ${(0.10 + rnd() * 0.14).toFixed(3)})` : `rgba(42, 108, 76, ${(0.12 + rnd() * 0.16).toFixed(3)})`;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  for (let i = 0; i < 3200; i++) {
    const x = rnd() * size, y = rnd() * size;
    g.fillStyle = rnd() < 0.55 ? `rgba(124, 192, 112, ${(0.07 + rnd() * 0.10).toFixed(3)})` : `rgba(34, 92, 66, ${(0.08 + rnd() * 0.10).toFixed(3)})`;
    g.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  // 작은 들꽃 점 (바닥 텍스처에도 살짝)
  for (let i = 0; i < 420; i++) {
    const x = rnd() * size, y = rnd() * size, r = 1.2 + rnd() * 1.6;
    const k = rnd();
    g.fillStyle = k < 0.45 ? 'rgba(255, 240, 150, 0.85)' : k < 0.85 ? 'rgba(255, 255, 250, 0.85)' : 'rgba(255, 196, 208, 0.8)';
    g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 4 });
}

/* ───────────────────────── 거울 호수 ───────────────────────── */
function buildLake() {
  const geo = new THREE.CircleGeometry(118, 96, 0, Math.PI);
  const mat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uMoon: { value: new THREE.Vector2(MOON_DIR.x / -MOON_DIR.z, 0) }, // x/z 비율 (수면 달 경로)
    },
    vertexShader: `
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float uTime; uniform vec2 uMoon;
      float hash21(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x*p.y); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        float a=hash21(i), b=hash21(i+vec2(1.0,0.0)), c=hash21(i+vec2(0.0,1.0)), d=hash21(i+vec2(1.0,1.0));
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
      float ripple(vec2 p, float t){
        float a = sin(p.x*0.9 + t*0.55 + sin(p.y*0.65 + t*0.25)*1.6);
        float b = sin(p.y*1.5 - t*0.8 + sin(p.x*0.8 - t*0.3)*1.3);
        float c = sin((p.x*0.7 + p.y)*2.6 + t*1.25 + a*1.1);
        float d = vnoise(p*0.55 + vec2(t*0.12, -t*0.09));
        return a*0.34 + b*0.30 + c*0.16 + (d - 0.5)*0.7;
      }
      void main(){
        vec2 p = vW.xz;
        float z = -p.y;                       // 0 = 호숫가, 클수록 먼 호수
        float t = uTime;
        float rp = ripple(p, t);
        float farK = smoothstep(0.0, 70.0, z);
        // 푸른 초원의 호수 — 맑은 하늘빛 반사 (밤 호수가 아니라 낮의 푸른 물)
        vec3 col = mix(vec3(0.10, 0.34, 0.52), vec3(0.20, 0.50, 0.74), farK);
        // 하늘 반사 잔물살
        col += vec3(0.10, 0.17, 0.24) * (0.55 + 0.45 * rp) * (0.3 + 0.7 * farK);
        // 해 반사 경로
        float pathX = z * uMoon.x;
        float wob = sin(z * 0.42 + t * 0.35) * 0.6 + rp * 0.55;
        float dx = abs(p.x - pathX + wob);
        float w = 0.75 + z * 0.028;
        float path = exp(-(dx * dx) / (w * w));
        float g1 = pow(max(0.0, sin(p.x * 5.2 + t * 1.9 + rp * 3.0) * sin(z * 4.6 - t * 1.5 + rp * 2.4)), 10.0);
        float g2 = pow(max(0.0, vnoise(vec2(p.x * 3.4, z * 2.8 + t * 0.8)) * 1.35), 14.0);
        float glit = clamp(g1 * 0.8 + g2 * 1.6, 0.0, 1.0);
        vec3 sunCol = vec3(1.0, 0.96, 0.84);
        col += sunCol * path * (0.22 + 0.55 * glit);
        col += vec3(0.30, 0.52, 0.74) * path * 0.22 * farK;
        // 호숫가 얕은 물: 연한 청록
        float shore = exp(-z * 0.24);
        col += vec3(0.05, 0.12, 0.10) * shore * (0.6 + 0.4 * rp);
        // 아주 먼 곳은 하늘 지평선 색으로
        col = mix(col, vec3(0.62, 0.80, 0.94), smoothstep(62.0, 112.0, z) * 0.80);
        gl_FragColor = vec4(col, 1.0);
        ${OUT_GLSL}
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, -0.14, -15.6);
  return m;
}

/* ───────────────────────── 풀밭 ───────────────────────── */
function bladeGeometry() {
  // 잎 하나: 밑 폭 0.12, 높이 1, 위로 갈수록 좁아지고 앞으로 휨
  const rows = [
    { y: 0.00, w: 0.060, z: 0.00 },
    { y: 0.42, w: 0.050, z: 0.05 },
    { y: 0.78, w: 0.030, z: 0.16 },
    { y: 1.00, w: 0.000, z: 0.30 },
  ];
  const pos = [], tArr = [];
  const pushTri = (a, b, c, ta, tb, tc) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    tArr.push(ta, tb, tc);
  };
  for (let i = 0; i < rows.length - 1; i++) {
    const r0 = rows[i], r1 = rows[i + 1];
    const a = [-r0.w, r0.y, r0.z], b = [r0.w, r0.y, r0.z];
    const c = [-r1.w, r1.y, r1.z], d = [r1.w, r1.y, r1.z];
    pushTri(a, b, d, r0.y, r0.y, r1.y);
    if (r1.w > 0) pushTri(a, d, c, r0.y, r1.y, r1.y);
    else pushTri(a, d, c, r0.y, r1.y, r1.y);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(tArr, 1));
  g.computeVertexNormals();
  return g;
}

function buildGrass(gatePositions) {
  const COUNT = 8500;
  const geo = bladeGeometry();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const uniforms = { uTime: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = 'uniform float uTime;\nattribute float aT;\nattribute float aPhase;\nvarying float vTip;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTip = aT;
        float swayK = pow(clamp(aT, 0.0, 1.0), 1.7);
        transformed.x += (sin(uTime * 1.45 + aPhase + aT * 1.6) * 0.11 + sin(uTime * 0.62 + aPhase * 1.7) * 0.055) * swayK;
        transformed.z += cos(uTime * 1.1 + aPhase * 1.3 + aT) * 0.06 * swayK;`);
    shader.fragmentShader = 'varying float vTip;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(0.62, 1.18, vTip);
        diffuseColor.rgb += vec3(0.025, 0.055, 0.02) * vTip;`);
  };
  mat.customProgramCacheKey = () => 'nook-grass-v1';

  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const phases = new Float32Array(COUNT);
  let seed = 1234567;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const cA = new THREE.Color('#2f7a52'), cB = new THREE.Color('#4b9c60'), cC = new THREE.Color('#79c274');
  let n = 0, guard = 0;
  while (n < COUNT && guard < COUNT * 8) {
    guard++;
    const r = Math.sqrt(rnd()) * 16.3;
    const a = rnd() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (r < 1.32) continue;                          // 가운데 달빛 단상은 비움
    let nearGate = false;
    for (const g of gatePositions) { if (Math.hypot(x - g.x, z - g.z) < 2.55) { nearGate = true; break; } }
    if (nearGate) continue;
    dummy.position.set(x, 0, z);
    const s = 0.23 + Math.pow(rnd(), 1.4) * 0.38;
    dummy.scale.set(s * (0.85 + rnd() * 0.4), s, s);
    dummy.rotation.set(0, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.16);
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
    const k = rnd();
    col.copy(cA).lerp(cB, Math.min(1, k * 1.6)).lerp(cC, Math.max(0, k - 0.7) * 1.6);
    // 먼 쪽(호수쪽) 풀은 달빛에 조금 밝게
    col.multiplyScalar(0.86 + 0.22 * rnd());
    mesh.setColorAt(n, col);
    phases[n] = rnd() * Math.PI * 2;
    n++;
  }
  mesh.count = n;
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  return { mesh, uniforms, count: n };
}

/* ───────────────────────── 반딧불 ───────────────────────── */
function buildFireflies() {
  const N = 86;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N), col = new Float32Array(N * 3);
  let s = 4242;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < N; i++) {
    const r = 1.4 + rnd() * 12.5, a = rnd() * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.35 + rnd() * 1.7;
    pos[i * 3 + 2] = Math.sin(a) * r * 0.85 - 1.5;
    seed[i] = rnd() * 20;
    const warm = rnd();
    // 푸른 초원의 떠도는 꽃잎·빛가루 (흰빛·연호박·연분홍)
    if (warm < 0.62) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.99; col[i * 3 + 2] = 0.94; }
    else if (warm < 0.86) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.94; col[i * 3 + 2] = 0.74; }
    else { col[i * 3] = 1.0; col[i * 3 + 1] = 0.80; col[i * 3 + 2] = 0.86; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
    vertexShader: `
      attribute float aSeed; attribute vec3 aColor; uniform float uTime; uniform float uDpr; varying vec3 vCol; varying float vA;
      void main(){
        vec3 p = position;
        float sd = aSeed;
        p.x += sin(uTime * 0.33 + sd * 3.1) * 0.9 + sin(uTime * 0.9 + sd * 7.7) * 0.25;
        p.z += cos(uTime * 0.27 + sd * 2.3) * 0.8;
        p.y += sin(uTime * 0.55 + sd * 1.9) * 0.32;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float blink = pow(max(0.0, sin(uTime * (0.8 + fract(sd) * 0.9) + sd * 4.0)), 3.0);
        vA = 0.22 + 0.78 * blink; vCol = aColor;
        gl_PointSize = (7.0 + 7.0 * blink) * uDpr * (5.0 / max(1.0, -mv.z));
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float d = length(c);
        float core = smoothstep(0.22, 0.0, d);
        float halo = smoothstep(0.5, 0.02, d) * 0.45;
        float a = clamp(core + halo, 0.0, 1.0) * vA;
        gl_FragColor = vec4(vCol * (1.15 * core + halo * 0.8) * vA, a);
        ${OUT_GLSL}
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

/* ───────────────────────── 석등 ───────────────────────── */
function buildLanternTemplate() {
  const parts = [];
  const add = (geo, x, y, z, rotY = 0) => {
    const g = nonIndexed(geo);
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    parts.push(g);
  };
  add(roundedBoxGeo(0.56, 0.20, 0.56, 0.05, 2), 0, 0.10, 0);                 // 밑돌
  add(new THREE.CylinderGeometry(0.13, 0.17, 0.62, 8), 0, 0.51, 0);         // 기둥
  add(roundedBoxGeo(0.56, 0.12, 0.56, 0.04, 2), 0, 0.88, 0);                 // 받침
  for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) {
    add(roundedBoxGeo(0.075, 0.34, 0.075, 0.02, 1), dx, 1.11, dz);            // 창살 기둥 4개
  }
  add(roundedBoxGeo(0.50, 0.07, 0.50, 0.03, 2), 0, 1.31, 0);                  // 지붕 받침
  add(new THREE.ConeGeometry(0.46, 0.30, 4), 0, 1.50, 0, Math.PI / 4);       // 네모 지붕
  add(new THREE.SphereGeometry(0.07, 10, 8), 0, 1.70, 0);                     // 꼭지
  return BufferGeometryUtils.mergeGeometries(parts, false);
}

/* ───────────────────────── 초원 들꽃 (노란·흰·분홍 작은 꽃 — Points) ───────────────────────── */
function buildFlowers() {
  const N = 900;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  let s = 7771;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < N; i++) {
    const r = 1.5 + Math.sqrt(rnd()) * 14.8, a = rnd() * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.10 + rnd() * 0.16;
    pos[i * 3 + 2] = Math.sin(a) * r;
    const k = rnd();
    if (k < 0.42) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.92; col[i * 3 + 2] = 0.42; }        // 노란 꽃
    else if (k < 0.82) { col[i * 3] = 1.0; col[i * 3 + 1] = 1.0; col[i * 3 + 2] = 0.98; }   // 흰 꽃
    else { col[i * 3] = 1.0; col[i * 3 + 1] = 0.72; col[i * 3 + 2] = 0.80; }                 // 분홍 꽃
    size[i] = 0.045 + rnd() * 0.05;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uDpr: { value: 1 }, uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; uniform float uDpr; uniform float uTime; varying vec3 vCol; varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * 0.9 + p.z * 0.7) * 0.035;
        p.z += cos(uTime * 0.7 + p.x * 0.6) * 0.03;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vCol = aColor; vA = 0.92;
        gl_PointSize = aSize * uDpr * 780.0 / max(1.0, -mv.z);
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float d = length(c);
        float petal = smoothstep(0.50, 0.18, d);
        float core = smoothstep(0.16, 0.0, d);
        vec3 col = mix(vCol * 0.92, vec3(1.0, 0.78, 0.25), core * 0.75);
        gl_FragColor = vec4(col, petal * vA);
        ${OUT_GLSL}
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

/* ───────────────────────── MeadowWorld ───────────────────────── */
export class MeadowWorld {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xbfdcf5, 44, 185);
    this.time = 0;
    this.disposables = [];

    // ── 하늘 돔 + 달 + 별 + 산맥 + 호수 ──
    this.skyMat = skyDomeMaterial({
      top: '#2a6fd0', mid: '#5aa0e6', horizon: '#cfeafd', bottom: '#9cc8ee', moonColor: '#fff6dc', halo: 1.15,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), this.skyMat);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    this.scene.add(sky);

    this.moon = buildMoon();
    this.scene.add(this.moon);

    this.stars = buildStars();
    this.stars.visible = false;                 // 푸른 초원(낮) — 별 대신 해와 구름
    this.scene.add(this.stars);

    this.clouds = buildClouds();
    this.scene.add(this.clouds.grp);

    this.mountains = [
      // 먼 아득한 푸른 산 (안개 낀 하늘빛)
      buildMountainRing({ radius: 118, height: 24, yBase: -2, colBase: '#6f9fd0', colTop: '#9cc0e4', colHaze: '#e2eefb', freq: 4.6, seed: 3.1, amp: 0.46, base: 0.46, rimMix: 0.62 }),
      buildMountainRing({ radius: 90, height: 15, yBase: -2, colBase: '#5a8cc2', colTop: '#8ab4dc', colHaze: '#cfe4f6', freq: 6.0, seed: 11.7, amp: 0.48, base: 0.44, rimMix: 0.52 }),
      // 중경 초록 언덕 (호수 너머 완만한 푸른 초원 능선)
      buildMountainRing({ radius: 60, height: 8.5, yBase: -1.0, colBase: '#4f9a6a', colTop: '#78bf82', colHaze: '#bfe6b4', freq: 3.6, seed: 21.3, amp: 0.40, base: 0.34, rimMix: 0.55 }),
      buildMountainRing({ radius: 40, height: 5.2, yBase: -0.6, colBase: '#3f8b5f', colTop: '#66b378', colHaze: '#a8d99a', freq: 3.0, seed: 5.5, amp: 0.42, base: 0.24, rimMix: 0.45 }),
    ];
    for (const m of this.mountains) this.scene.add(m);

    this.lake = buildLake();
    this.scene.add(this.lake);

    // ── 먼 능선/호수 아래를 받치는 어두운 대지 ──
    const shore = new THREE.Mesh(
      new THREE.CircleGeometry(140, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#3a78a8' })
    );
    shore.position.y = -0.32;
    this.scene.add(shore);

    // ── 초원 바닥 (캔버스 이끼 텍스처 — 빠른 단일 샘플 셰이더) ──
    this.groundTex = groundTexture(1024);
    const groundMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: this.groundTex }, uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform float uTime; varying vec2 vUv; varying vec3 vW;
        void main(){
          vec3 col = texture2D(uMap, vUv).rgb;
          vec2 p = vW.xz; float r = length(p);
          // 해 쪽(-z, 왼쪽) 풀밭은 살짝 더 밝은 연둣빛
          float sunSide = smoothstep(4.0, -16.0, p.y);
          col += vec3(0.05, 0.06, 0.02) * sunSide * 0.5;
          col *= mix(1.0, 0.78, smoothstep(12.0, 17.2, r));
          gl_FragColor = vec4(col, 1.0);
          ${OUT_GLSL}
        }`,
    });
    this.groundMat = groundMat;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(17.2, 96).rotateX(-Math.PI / 2), groundMat);
    this.scene.add(ground);

    // 가운데 달빛 단상(원형 석판) — 은은한 안내
    const plinthMat = new THREE.MeshStandardMaterial({ color: '#8d99ab', roughness: 0.72, metalness: 0.05, envMapIntensity: 0.8 });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.24, 0.06, 48), plinthMat);
    plinth.position.y = 0.03;
    this.scene.add(plinth);
    const plinthRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.21, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f2f8ff', transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    plinthRing.position.y = 0.066;
    this.scene.add(plinthRing);
    // 단상 둘레 작은 석판 10장
    const flagGeo = new THREE.CylinderGeometry(0.26, 0.28, 0.045, 10);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.32;
      const f = new THREE.Mesh(flagGeo, plinthMat);
      f.position.set(Math.cos(a) * 1.82, 0.022, Math.sin(a) * 1.82);
      f.rotation.y = a;
      f.scale.set(1, 1, 0.82);
      this.scene.add(f);
    }

    // ── 풀밭 InstancedMesh ──
    this.grass = buildGrass(GATES);
    this.scene.add(this.grass.mesh);
    this.flowers = buildFlowers();
    this.scene.add(this.flowers);

    // ── 반딧불 ──
    this.fireflies = buildFireflies();
    this.scene.add(this.fireflies);

    // ── 공용 텍스처/재질 ──
    this.glowTex = radialGlowTexture(128);
    this.dotTex = softDotTexture(64);
    this.stoneMat = new THREE.MeshStandardMaterial({ color: '#9aa6b6', roughness: 0.84, metalness: 0.03, envMapIntensity: 0.8 });

    // ── 석등 3기 ──
    this.lanterns = [];
    this.lanternGeo = buildLanternTemplate();
    this.lanternCoreMat = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
    const lanternPos = [[-5.7, 3.6, 1.0], [6.3, 2.7, 0.9], [-2.9, -5.2, 1.0]];
    for (const [lx, lz] of lanternPos) {
      const grp = new THREE.Group();
      grp.position.set(lx, 0, lz);
      grp.rotation.y = Math.atan2(-lx, -lz) + 0.4;
      const body = new THREE.Mesh(this.lanternGeo, this.stoneMat);
      grp.add(body);
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.27, 0.27), this.lanternCoreMat);
      core.position.y = 1.11;
      grp.add(core);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: 0xffc36a, transparent: true, opacity: 0.42,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: true,
      }));
      glow.position.y = 1.12; glow.scale.set(1.9, 1.9, 1);
      grp.add(glow);
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(1.9, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: this.glowTex, color: 0xffbe66, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      pool.position.y = 0.075;
      grp.add(pool);
      this.scene.add(grp);
      this.lanterns.push({ grp, glow, pool, seed: Math.random() * 10, light: core });
    }

    // ── 오행 석문 5개 ──
    this.gateStoneGeo = buildGateStoneGeometry();
    this.gateStoneMat = this.stoneMat;
    this.gates = GATES.map((def, idx) => this._buildGate(def, idx));
    for (const g of this.gates) this.scene.add(g.group);

    // ── 기본 조명: 달빛 키 + 차가운 역광 + 하늘/땅 반구광 ──
    // ── 푸른 초원 낮 조명: 밝은 하늘 반구광 + 따뜻한 해 키(왼쪽 위 앞) + 하늘 역광 + 초원 바운스 필 ──
    this.hemi = new THREE.HemisphereLight(0xdcefff, 0x6aa25f, 1.02);
    this.scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xfff1d6, 2.35);  // 해 — 인물 얼굴·석문을 밝히는 키 (왼쪽 위 앞)
    key.position.set(-4.6, 8.6, 6.8);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xbfe0ff, 0.85);  // 하늘에서 오는 서늘한 역광
    rim.position.set(-3.0, 4.0, -8.0);
    this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffedc8, 0.42); // 앞쪽 옅은 따뜻한 필
    fill.position.set(6.5, 2.2, 4.0);
    this.scene.add(fill);
    const back = new THREE.DirectionalLight(0xe6f1ff, 0.78); // 360°로 돌았을 때 등 망토가 보이도록 뒤쪽 필
    back.position.set(2.4, 3.4, -7.5);
    this.scene.add(back);
    this.lights = { hemi: this.hemi, key, rim, fill, back };
  }

  _buildGate(def, idx) {
    const group = new THREE.Group();
    group.position.set(def.x, 0, def.z);
    group.rotation.y = Math.atan2(-def.x, -def.z); // 로컬 +Z(문 정면) → 초원 중앙

    const stone = new THREE.Mesh(this.gateStoneGeo, this.gateStoneMat);
    group.add(stone);

    const col = new THREE.Color(def.hex);
    const addMat = (opacity, colorMul = 1.0) => new THREE.MeshBasicMaterial({
      color: col.clone().multiplyScalar(colorMul), transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
    });

    // 메달리온 안쪽: 낮 하늘에서도 룬이 또렷하도록 짙은 남보라 원판(일반 블렌딩) + 빛나는 룬 링 + 글리프
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.275, 32), new THREE.MeshBasicMaterial({
      color: '#1b2c4e', transparent: true, opacity: 0.72, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    disc.position.set(0, 2.76, 0.075);
    group.add(disc);

    const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.026, 8, 32), addMat(0.9));
    ringGlow.position.set(0, 2.76, 0.13);
    group.add(ringGlow);

    const glyph = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.68),
      new THREE.MeshBasicMaterial({
        map: runeTexture(def.glyph, def.color), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      })
    );
    glyph.position.set(0, 2.76, 0.155);
    group.add(glyph);

    // 문 안쪽 옅은 오행 빛 안개 (아치를 통과하는 빛기둥 느낌)
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.9),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uColor: { value: col.clone() }, uTime: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          varying vec2 vUv; uniform vec3 uColor; uniform float uTime;
          void main(){
            float x = abs(vUv.x - 0.5) * 2.0;
            float beam = smoothstep(1.0, 0.1, x);
            float y = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
            float sh = 0.75 + 0.25 * sin(uTime * 0.9 + vUv.y * 4.0);
            float a = beam * y * 0.11 * sh;
            gl_FragColor = vec4(uColor * a, a);
            ${OUT_GLSL}
          }`,
      })
    );
    veil.position.set(0, 1.36, -0.02);
    group.add(veil);

    // 후광 스프라이트 (메달리온 뒤)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTex, color: col.clone(), transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    halo.position.set(0, 2.76, 0.05);
    halo.scale.set(2.5, 2.5, 1);
    group.add(halo);

    // 발밑 오행 빛 웅덩이 (문 앞)
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: this.glowTex, color: col.clone(), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    pool.position.set(0, 0.17, 0.55);
    group.add(pool);

    // 문 안을 떠도는 오행 입자 18개
    const N = 18;
    const pp = new Float32Array(N * 3), sd = new Float32Array(N);
    let s = (idx + 1) * 911;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < N; i++) {
      pp[i * 3] = (rnd() - 0.5) * 1.5;
      pp[i * 3 + 1] = rnd() * 2.4;
      pp[i * 3 + 2] = (rnd() - 0.5) * 0.55 + 0.1;
      sd[i] = rnd();
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const pmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: col.clone() }, uSize: { value: 16 } },
      vertexShader: `
        attribute float aSeed; uniform float uTime; uniform float uSize; varying float vA;
        void main(){
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.22 + 0.22 * fract(aSeed * 5.3)), 2.55) + 0.25;
          p.x += sin(uTime * 0.55 + aSeed * 21.0) * 0.18;
          p.z += cos(uTime * 0.45 + aSeed * 13.0) * 0.12;
          vA = 0.3 + 0.7 * abs(sin(uTime * 1.3 + aSeed * 11.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uSize * vA * (4.0 / max(1.0, -mv.z));
        }`,
      fragmentShader: `
        uniform vec3 uColor; varying float vA;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float d = length(c);
          float a = smoothstep(0.5, 0.02, d) * vA;
          gl_FragColor = vec4(uColor * a * 1.5, a);
          ${OUT_GLSL}
        }`,
    });
    const particles = new THREE.Points(pg, pmat);
    particles.frustumCulled = false;
    group.add(particles);

    return {
      def, group, halo, glyph, ringGlow, disc, pool, veil, particles,
      pos: new THREE.Vector2(def.x, def.z),
      anchor: new THREE.Vector3(def.x, 3.74, def.z),
      phase: idx * 1.7,
    };
  }

  setDpr(dpr) {
    this.stars.material.uniforms.uDpr.value = dpr;
    this.fireflies.material.uniforms.uDpr.value = dpr;
    this.flowers.material.uniforms.uDpr.value = dpr;
  }

  update(dt, time) {
    this.time = time;
    this.skyMat.uniforms.uTime.value = time;
    this.stars.material.uniforms.uTime.value = time;
    this.fireflies.material.uniforms.uTime.value = time;
    this.lake.material.uniforms.uTime.value = time;
    this.grass.uniforms.uTime.value = time;
    this.groundMat.uniforms.uTime.value = time;
    this.flowers.material.uniforms.uTime.value = time;
    // 구름 아주 느리게 흐름 (방위각 미세 이동)
    for (const c of this.clouds.clouds) {
      const a = c.az + time * c.sp * 0.12;
      c.m.position.set(Math.cos(c.el) * Math.cos(a) * c.R, Math.max(9, Math.sin(c.el) * c.R + 6 + Math.sin(time * 0.05 + c.ph) * 0.6), Math.cos(c.el) * Math.sin(a) * c.R);
      c.m.lookAt(0, c.m.position.y * 0.55, 0);
    }

    // 석등 촛불 일렁임
    for (const l of this.lanterns) {
      const f = 0.78 + 0.14 * Math.sin(time * 7.3 + l.seed) + 0.08 * Math.sin(time * 13.7 + l.seed * 2.1);
      l.glow.material.opacity = 0.30 * f + 0.06;
      l.glow.scale.setScalar(1.45 + 0.16 * f);
      l.pool.material.opacity = 0.16 + 0.07 * f;
    }
    // 석문 룬 숨쉬기 + 입자
    for (const g of this.gates) {
      const p = 0.5 + 0.5 * Math.sin(time * 1.1 + g.phase);
      g.halo.material.opacity = 0.34 + 0.16 * p;
      g.halo.scale.setScalar(2.35 + 0.28 * p);
      g.glyph.material.opacity = 0.86 + 0.14 * p;
      g.ringGlow.material.opacity = 0.65 + 0.35 * p;
      g.particles.material.uniforms.uTime.value = time;
      g.veil.material.uniforms.uTime.value = time;
      g.glyph.position.y = 2.76 + Math.sin(time * 0.9 + g.phase) * 0.018;
    }
  }
}
