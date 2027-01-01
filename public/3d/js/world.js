/* Nook 3D · SKY5 그림체 초원 (v5) — '종이 그림'이 아니라 진짜 3D 공간:
   · 하늘: 그라데이션 하늘 돔 + 해 광휘 (그림은 색 기준만)
   · 산: 실제 지오메트리 빛줄기 봉우리 + 하늘로 뻗는 빛기둥(3D 빔)
   · 지형: 높이장 지형 메시 — 걷는 평지(반경 16m) + 굽이굽이 초록 언덕(실제 높이) + 먼 겹겹 능선, 물감 톤 셰이더
   · 호수: 반사·물결·반짝임이 흐르는 3D 수면 셰이더(호수 분지까지 지형이 파여 있다)
   · 구름: 여러 거리·높이에 뜬 3D 레이어 스프라이트(가까운 구름과 먼 구름이 시차를 만든다)
   · 소품: 은빛 종탑·등대·돌탑·선돌·돌문·벚꽃나무·초록 나무·바위 — 부피 있는 3D (회전체·곡선)
   · 풀·꽃: InstancedMesh 잔디 잎·들꽃 (걸으면 가까이서 스쳐 지나간다)
   · 공기: 빛줄기·파스텔 안개·빛가루·그림자
   외부 요청 0 (전부 코드 생성 텍스처). */
import * as THREE from 'three';
import { radialGlowTexture, softDotTexture, runeTexture, canvasToDataTexture } from './env.js';

export const MEADOW_RADIUS = 12.6;   // 걸어 다닐 수 있는 반경
export const GATE_R = 10.6;          // 오행 문 반지름 (기본 시점 뒤쪽 반원)
export const GATE_TRIGGER = 1.25;
export const WATER_Y = -0.35;

/* 오행 문 5기 — 기본 뒤모습 시점(+Z 쪽) 반원에 펼친다 */
export const GATES = [
  { id: 'wood',  el: '목', glyph: '목', name: '목 · 숲바람',  sub: '숲바람과 나뭇잎', color: '#a8e6c2', hex: 0xa8e6c2, angle: 38 },
  { id: 'fire',  el: '화', glyph: '화', name: '화 · 모닥불',  sub: '장작 타는 소리',  color: '#ffc09a', hex: 0xffc09a, angle: 64 },
  { id: 'earth', el: '토', glyph: '토', name: '토 · 대지 울림', sub: '낮고 깊은 울림',   color: '#f8dca8', hex: 0xf8dca8, angle: 90 },
  { id: 'metal', el: '금', glyph: '금', name: '금 · 싱잉볼',  sub: '종소리와 잔향',    color: '#f6f0e0', hex: 0xf6f0e0, angle: 116 },
  { id: 'water', el: '수', glyph: '수', name: '수 · 빗소리',  sub: '빗방울과 호숫물',  color: '#b6e4fa', hex: 0xb6e4fa, angle: 142 },
];
for (const g of GATES) {
  const a = (g.angle * Math.PI) / 180;
  g.x = +(GATE_R * Math.cos(a)).toFixed(3);
  g.z = +(GATE_R * Math.sin(a)).toFixed(3);
}

const DEG = Math.PI / 180;
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/* ───────────────────────── 지형 높이 (지형 메시·소품 배치 공용) ───────────────────────── */
const BUMPS = [
  // x, z, 반지름, 높이
  [22.0, -34.0, 8.5, 3.6],    // 은빛 종탑 언덕 (오른쪽)
  [-19.0, -26.0, 8.0, 3.2],   // 등대 언덕 (왼쪽)
  [-11.8, -13.8, 4.2, 1.5],   // 벚꽃나무 둔덕
  [5.5, -40.0, 11.0, 2.4],
  [-30.0, -12.0, 12.0, 2.8],
  [31.0, -8.0, 13.0, 2.4],
  [-34.0, -34.0, 13.0, 3.4],
  [37.0, -36.0, 14.0, 3.2],
  [-22.0, 16.0, 12.0, 2.5], [24.0, 14.0, 12.0, 2.3], [0.0, 30.0, 16.0, 3.1],
];
export function lakeDist(x, z) { return ((x - 14) / 14.5) ** 2 + ((z + 30) / 10.5) ** 2; }
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = 0;
  for (const [bx, bz, br, bh] of BUMPS) {
    const d = ((x - bx) ** 2 + (z - bz) ** 2) / (br * br);
    h += bh * Math.exp(-d * 1.15);
  }
  // 먼 겹겹 능선 (반지름 38m 밖) — 실제 높이를 가진 3D 능선
  const far = smooth(36, 64, r);
  const az = Math.atan2(x, -z);
  h += far * (6.0 + 3.2 * Math.sin(az * 3.0 + 0.7) + 2.0 * Math.sin(az * 7.0 + 2.1) + 1.1 * Math.sin(az * 13.0 + 0.3));
  // 호수 분지 (오른쪽 앞-중경)
  const ld = lakeDist(x, z);
  const basin = smooth(1.32, 0.62, ld);
  h = h * (1 - basin * 0.95) - 1.7 * basin;
  // 가운데 평지 (걸어 다니는 곳)
  const near = 1 - smooth(11.5, 15.5, r);
  h *= 1 - near;
  return h;
}

/* ───────────────────────── 공용 헬퍼 ───────────────────────── */
export function lathe(profile, seg = 32) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0008, r), y));
  return new THREE.LatheGeometry(pts, seg);
}
export function nonIndexed(g) {
  const out = g.index ? g.toNonIndexed() : g;
  if (!out.attributes.normal) out.computeVertexNormals();
  if (!out.attributes.uv) out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(out.attributes.position.count * 2), 2));
  return out;
}
export function roundedBoxGeo(w, h, d) { return new THREE.BoxGeometry(w, h, d); }   // (레거시 호환 — 사용 안 함)

function mergeAll(parts) {
  let vcount = 0;
  for (const g of parts) vcount += g.attributes.position.count;
  const pos = new Float32Array(vcount * 3), nor = new Float32Array(vcount * 3), uv = new Float32Array(vcount * 2);
  let o = 0;
  for (const g of parts) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array.subarray(0, n * 3), o * 3);
    nor.set(g.attributes.normal.array.subarray(0, n * 3), o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, n * 2), o * 2);
    o += n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/* ───────────────────────── 절차 텍스처 (물감 톤) ───────────────────────── */
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

/* 잔디·언덕 표면 타일 텍스처 (물감 얼룩 + 작은 꽃점) — 타일 이음이 보이지 않게 모서리에도 그린다 */
function grassTexture(size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#2f9a6a'; g.fillRect(0, 0, size, size);
  const rnd = rng(4242);
  const cols = ['rgba(96,186,126,', 'rgba(48,132,104,', 'rgba(150,210,120,', 'rgba(34,108,96,', 'rgba(196,230,132,', 'rgba(70,160,114,'];
  for (let i = 0; i < 90; i++) {
    const x = rnd() * size, y = rnd() * size, r = 40 + rnd() * 110;
    const col = cols[(rnd() * cols.length) | 0];
    for (const [ox, oy] of [[0, 0], [size, 0], [0, size], [size, size], [-size, 0], [0, -size]]) {
      const g2 = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g2.addColorStop(0, col + (0.10 + rnd() * 0.10).toFixed(3) + ')'); g2.addColorStop(1, col + '0)');
      g.fillStyle = g2; g.beginPath(); g.arc(x + ox, y + oy, r, 0, 6.283); g.fill();
      if (x + ox > size * 1.2 || x + ox < -size * 0.2) break;
    }
  }
  // 잔결 붓질
  for (let i = 0; i < 700; i++) {
    const x = rnd() * size, y = rnd() * size, l = 4 + rnd() * 6;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(112,178,106,0.16)' : 'rgba(176,216,130,0.16)';
    g.lineWidth = 1 + rnd();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 2, y - l); g.stroke();
  }
  // 작은 들꽃 점
  for (let i = 0; i < 120; i++) {
    const x = rnd() * size, y = rnd() * size, r = 0.9 + rnd() * 1.5;
    const k = rnd();
    g.fillStyle = k < 0.5 ? 'rgba(255,250,220,0.92)' : k < 0.85 ? 'rgba(255,230,132,0.92)' : 'rgba(230,244,255,0.86)';
    g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 4, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
}

/* 풀잎 한 포기 텍스처 (InstancedMesh 크로스 쿼드용) */
function bladeTexture() {
  const W = 128, H = 128;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const rnd = rng(77);
  for (let i = 0; i < 9; i++) {
    const x0 = W * (0.18 + 0.64 * (i / 8)) + (rnd() - 0.5) * 8;
    const lean = (rnd() - 0.5) * 46;
    const h = H * (0.55 + rnd() * 0.45);
    const w = 6 + rnd() * 5;
    const grd = g.createLinearGradient(0, H, 0, H - h);
    grd.addColorStop(0, 'rgba(36,116,98,0.95)');
    grd.addColorStop(0.55, 'rgba(78,168,116,0.95)');
    grd.addColorStop(1, 'rgba(196,236,152,0.95)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x0 - w, H);
    g.quadraticCurveTo(x0 - w * 0.5 + lean * 0.5, H - h * 0.55, x0 + lean, H - h);
    g.quadraticCurveTo(x0 + w * 0.5 + lean * 0.5, H - h * 0.5, x0 + w, H);
    g.closePath(); g.fill();
  }
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 2 });
}

/* 들꽃 텍스처 (꽃잎 5장 + 노란 중심) */
function flowerTexture(petal = '#fffaf0', center = '#ffe07a') {
  const S = 96;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  for (let i = 0; i < 5; i++) {
    g.save(); g.rotate((i / 5) * Math.PI * 2);
    const gr = g.createRadialGradient(0, -S * 0.16, 2, 0, -S * 0.2, S * 0.26);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, petal);
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(0, -S * 0.2, S * 0.15, S * 0.22, 0, 0, 6.283); g.fill();
    g.restore();
  }
  g.fillStyle = center; g.beginPath(); g.arc(0, 0, S * 0.1, 0, 6.283); g.fill();
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 2 });
}

/* 뭉게구름 텍스처 */
function cloudTexture(seed = 1, W = 512, H = 256) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rnd = rng(seed * 7919 + 13);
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
  for (const p of puffs) {   // 아래쪽 그늘진 밑단 (연청회색)
    const gr = g.createRadialGradient(p.x, p.y + p.r * 0.35, p.r * 0.1, p.x, p.y + p.r * 0.35, p.r * 0.95);
    gr.addColorStop(0, 'rgba(128, 170, 226, 0.66)'); gr.addColorStop(1, 'rgba(128, 170, 226, 0)');
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y + p.r * 0.35, p.r * 0.95, 0, 6.283); g.fill();
  }
  for (const p of puffs) {   // 흰 몸통 (살짝 크림빛)
    const gr = g.createRadialGradient(p.x - p.r * 0.18, p.y - p.r * 0.22, p.r * 0.08, p.x, p.y, p.r);
    gr.addColorStop(0, 'rgba(255, 255, 252, 1)');
    gr.addColorStop(0.66, 'rgba(252, 252, 255, 0.96)');
    gr.addColorStop(1, 'rgba(240, 246, 255, 0)');
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill();
  }
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 2 });
}

/* ───────────────────────── 하늘 돔 + 해 ───────────────────────── */
function skyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(-0.10, 0.30, -1).normalize() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime; uniform vec3 uSunDir;
      void main(){
        vec3 d = normalize(vDir);
        float el = clamp(d.y, -0.2, 1.0);
        vec3 zen = vec3(0.03, 0.20, 0.66);
        vec3 mid = vec3(0.07, 0.42, 0.92);
        vec3 hor = vec3(0.36, 0.78, 1.0);
        vec3 col = mix(hor, mid, smoothstep(-0.02, 0.10, el));
        col = mix(col, zen, smoothstep(0.08, 0.45, el));
        // 해 주변 따뜻한 광휘
        float sd = max(0.0, dot(d, normalize(uSunDir)));
        col += vec3(1.0, 0.93, 0.78) * pow(sd, 24.0) * 0.55;
        col += vec3(1.0, 0.96, 0.86) * pow(sd, 260.0) * 1.4;
        col += vec3(1.0, 0.97, 0.9) * smoothstep(0.9990, 0.9997, sd) * 1.6;
        // 아주 옅은 물감 번짐 띠 (하늘 결)
        float band = sin(d.x * 9.0 + d.y * 14.0 + uTime * 0.02) * 0.5 + 0.5;
        col += vec3(0.03, 0.025, 0.01) * band * smoothstep(0.05, 0.4, el);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 28), mat);
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

/* ───────────────────────── 산 — 빛줄기 봉우리 (실제 3D 메시) ───────────────────────── */
function buildPeak() {
  const R = 42, H = 25, SEG = 96, RINGS = 26;
  const cx = 0, cz = -84;
  const pos = [], uv = [], idx = [], hh = [];
  for (let i = 0; i <= RINGS; i++) {
    const u = i / RINGS;
    const rr = R * Math.pow(u, 0.9);
    for (let j = 0; j <= SEG; j++) {
      const ang = (j / SEG) * Math.PI * 2;
      const x = cx + Math.cos(ang) * rr, z = cz + Math.sin(ang) * rr * 0.86;
      const prof = Math.pow(Math.max(0, 1 - u), 1.55);
      let h = H * prof * (1 + 0.14 * Math.sin(ang * 5 + 0.6 + u * 3) + 0.07 * Math.sin(ang * 11 + u * 6));
      if (i === RINGS) h = -3;
      const y = -2 + h;
      pos.push(x, y, z); uv.push(j / SEG, u); hh.push(h / H);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aH', new THREE.Float32BufferAttribute(hh, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute float aH; varying vec3 vN; varying vec3 vW; varying float vH;
      void main(){ vH = aH; vN = normalize(normalMatrix * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vW; varying float vH; uniform float uTime;
      void main(){
        vec3 N = normalize(vN);
        float nl = dot(N, normalize(vec3(-0.3, 0.72, 0.62)));
        float lit = smoothstep(-0.15, 0.55, nl);
        vec3 low = vec3(0.16, 0.36, 0.68);
        vec3 mid = vec3(0.32, 0.56, 0.88);
        vec3 top = vec3(0.84, 0.93, 1.0);
        vec3 col = mix(low, mid, smoothstep(0.05, 0.42, vH));
        col = mix(col, top, smoothstep(0.42, 0.95, vH));
        col *= mix(vec3(0.72, 0.80, 0.94), vec3(1.08, 1.05, 0.99), lit);
        // 봉우리 언저리 따뜻한 빛 무리
        col += vec3(1.0, 0.9, 0.7) * smoothstep(0.72, 1.0, vH) * 0.25;
        // 아래는 안개 속으로 (겹겹 능선과 이어지게)
        float haze = smoothstep(0.26, 0.02, vH);
        col = mix(col, vec3(0.42, 0.74, 0.97), haze * 0.60);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0;
  mesh.frustumCulled = false;

  // 빛기둥: 봉우리에서 하늘로 뻗는 3D 빔 (원뿔대 + 광휘)
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){
        float core = smoothstep(0.5, 0.0, abs(vUv.x - 0.5));
        float vert = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float sh = 0.82 + 0.18 * sin(uTime * 1.3 + vUv.y * 9.0);
        float a = core * core * vert * sh * 0.85;
        vec3 col = mix(vec3(1.0, 0.92, 0.72), vec3(1.0, 0.98, 0.92), core);
        gl_FragColor = vec4(col * a * 1.3, a);
        #include <colorspace_fragment>
      }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 2.6, 74, 18, 1, true), beamMat);
  beam.position.set(0, 23 + 30, -84.5);
  // 기둥 위쪽 좁은 광선
  const beam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.7, 46, 12, 1, true), beamMat);
  beam2.position.set(0, 23 + 56, -84.5);
  return { mesh, beam, beam2, peak: new THREE.Vector3(0, 23 + 2.5, -84) };
}

/* ───────────────────────── 지형 메시 ───────────────────────── */
function buildTerrain() {
  const SIZE = 150, SEG = 170;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const H = new Float32Array(p.count), T = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const h = terrainHeight(x, z);
    p.setY(i, h);
    H[i] = h;
    // 색 틴트: 물속=청록, 물가=모래, 초원=연둣빛, 높은 능선=푸른 안개
    const ld = lakeDist(x, z);
    const r = Math.hypot(x, z);
    let tr = 1.0, tg = 1.0, tb = 1.0;
    if (h < WATER_Y - 0.05) { tr = 0.55; tg = 0.80; tb = 0.95; }
    else if (h < WATER_Y + 0.35 && ld < 1.6) { tr = 1.10; tg = 1.03; tb = 0.84; }   // 모래 물가
    const hi = smooth(1.2, 3.6, h);
    tr = tr * (1 + 0.10 * hi); tg = tg * (1 - 0.02 * hi); tb = tb * (1 + 0.10 * hi);
    const far = smooth(34, 70, r);
    tr = tr + (0.86 - tr) * far * 0.75; tg = tg + (0.93 - tg) * far * 0.75; tb = tb + (0.99 - tb) * far * 0.75;
    T[i * 3] = tr; T[i * 3 + 1] = tg; T[i * 3 + 2] = tb;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(T, 3));
  geo.computeVertexNormals();
  return geo;
}

function terrainMaterial(tex) {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uWater: { value: WATER_Y } },
    vertexShader: `
      attribute vec3 color; varying vec2 vUvT; varying vec3 vW; varying vec3 vN; varying vec3 vTint;
      void main(){ vUvT = uv; vTint = color; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform float uWater;
      varying vec2 vUvT; varying vec3 vW; varying vec3 vN; varying vec3 vTint;
      void main(){
        vec2 p = vW.xz;
        vec3 t1 = texture2D(uMap, p * 0.030).rgb;
        vec3 t2 = texture2D(uMap, p * 0.011 + vec2(0.37, 0.11)).rgb;
        vec3 alb = mix(t1, t2, 0.50) * vTint;
        // 부드러운 물감 명암 (햇빛 왼쪽 위)
        vec3 N = normalize(vN);
        float nl = dot(N, normalize(vec3(-0.34, 0.74, 0.58)));
        float lit = smoothstep(-0.22, 0.52, nl);
        vec3 col = alb * mix(vec3(0.30, 0.56, 0.74), vec3(1.26, 1.26, 0.94), lit);
        // 빛을 머금은 듯한 안쪽 광채 (은은하게 스스로 빛나는 초록·청록)
        col += alb * vec3(0.06, 0.12, 0.08) * (0.45 + 0.55 * lit);
        // 아주 천천히 흔들리는 햇살 무늬
        float sw = sin(p.x * 0.16 + p.y * 0.11 + uTime * 0.25) * 0.5 + 0.5;
        col += vec3(0.03, 0.08, 0.05) * sw * lit;
        // 물속은 물빛으로 스며든다
        float under = smoothstep(uWater + 0.10, uWater - 0.35, vW.y);
        col = mix(col, vec3(0.25, 0.46, 0.62), under * 0.70);
        // 거리 안개 (파스텔 하늘빛)
        float d = length(vW.xz - cameraPosition.xz);
        float fog = smoothstep(42.0, 135.0, d);
        col = mix(col, vec3(0.30, 0.66, 0.95), fog * 0.34);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/* ───────────────────────── 호수 수면 (반사·물결·반짝임) ───────────────────────── */
function buildWater(glowTex) {
  const geo = new THREE.PlaneGeometry(60, 46, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float uTime;
      float hash21(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        float a=hash21(i), b=hash21(i+vec2(1.0,0.0)), c=hash21(i+vec2(0.0,1.0)), d=hash21(i+vec2(1.0,1.0));
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
      void main(){
        vec2 p = vW.xz; float t = uTime;
        float rip = sin(p.x * 1.35 + t * 0.7 + sin(p.y * 0.9 + t * 0.4) * 1.4) * 0.5 + 0.5;
        float rip2 = sin(p.y * 2.1 - t * 0.55 + p.x * 0.5) * 0.5 + 0.5;
        float nz = vnoise(p * 0.9 + vec2(t * 0.12, -t * 0.08));
        // 하늘 반사 (위쪽 하늘색 → 수평선 크림빛)
        vec3 skyRef = mix(vec3(0.30, 0.72, 0.98), vec3(0.82, 0.96, 1.0), 0.35 + 0.35 * rip);
        vec3 deep = vec3(0.03, 0.22, 0.56);
        float fres = 0.45 + 0.35 * rip + 0.12 * nz;
        vec3 col = mix(deep, skyRef, clamp(fres, 0.0, 1.0));
        // 햇빛 반짝임 (잔물결 하이라이트)
        float spark = pow(max(0.0, vnoise(p * 2.6 + vec2(t * 0.35, -t * 0.25)) * 1.45 - 0.35), 6.0);
        col += vec3(1.0, 0.97, 0.86) * spark * 1.2;
        col += vec3(0.06, 0.14, 0.10) * (0.4 + 0.6 * rip);
        // 잔잔한 물결 띠
        col += vec3(0.08, 0.10, 0.10) * pow(rip2, 3.0) * 0.5;
        // 먼 쪽은 하늘로 부드럽게
        float d = length(vW.xz - cameraPosition.xz);
        col = mix(col, vec3(0.50, 0.82, 0.99), smoothstep(52.0, 92.0, d) * 0.55);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(14, WATER_Y, -30);
  m.renderOrder = 1;
  return m;
}

/* ───────────────────────── 구름 — 여러 겹 3D 레이어 ───────────────────────── */
function buildClouds() {
  const grp = new THREE.Group(); grp.name = 'nook-clouds';
  const texs = [cloudTexture(1), cloudTexture(2), cloudTexture(3), cloudTexture(4), cloudTexture(5)];
  const rnd = rng(91);
  const clouds = [];
  const layers = [
    // [개수, 반지름 최소, 최대, 고도 최소, 최대, 폭 최소, 최대, 불투명도]
    { n: 7, r0: 120, r1: 145, y0: 22, y1: 42, w0: 62, w1: 104, op: 0.97 },    // 먼 큰 뭉게구름 (화면 위쪽)
    { n: 7, r0: 78, r1: 100, y0: 13, y1: 26, w0: 36, w1: 64, op: 0.95 },      // 중간 뭉게구름
    { n: 5, r0: 52, r1: 68, y0: 7, y1: 17, w0: 20, w1: 34, op: 0.88 },        // 가까운 구름 (시차 큼)
    { n: 4, r0: 85, r1: 110, y0: 4, y1: 8, w0: 55, w1: 85, op: 0.42 },        // 낮게 깔린 안개구름
  ];
  let k = 0;
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const az = (i / L.n) * Math.PI * 2 + rnd() * 0.5 + (L === layers[0] ? 0.25 : L === layers[1] ? 0.7 : 0.1);
      const R = L.r0 + rnd() * (L.r1 - L.r0);
      const y = L.y0 + rnd() * (L.y1 - L.y0);
      const w = L.w0 + rnd() * (L.w1 - L.w0), h = w * 0.46;
      const mat = new THREE.MeshBasicMaterial({ map: texs[k % texs.length], transparent: true, opacity: L.op, depthWrite: false, fog: false, color: 0xffffff, toneMapped: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      const x = Math.sin(az) * R, z = -Math.cos(az) * R;
      m.position.set(x, y, z);
      m.lookAt(0, y * 0.55, 0);
      m.renderOrder = -7;
      grp.add(m);
      clouds.push({ m, az, R, y, sp: 0.0016 + rnd() * 0.0024, ph: rnd() * 6.28, baseOp: L.op });
      k++;
    }
  }
  return { grp, clouds };
}

/* ───────────────────────── 빛줄기 (부드러운 3D 빛살) ───────────────────────── */
function buildLightShafts() {
  const grp = new THREE.Group(); grp.name = 'nook-light-shafts';
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){
        float x = abs(vUv.x - 0.5) * 2.0;
        float beam = smoothstep(1.0, 0.15, x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float sh = 0.72 + 0.28 * sin(uTime * 0.35 + vUv.y * 4.0);
        float a = beam * 0.16 * sh;
        vec3 col = vec3(1.0, 0.96, 0.84);
        gl_FragColor = vec4(col * a, a);
        #include <colorspace_fragment>
      }`,
  });
  const defs = [
    // x, y, z, w, h, rotZ, rotY
    [-6, 16, -34, 12, 42, 0.42, 0.15],
    [4, 18, -50, 14, 46, 0.36, -0.1],
    [15, 15, -30, 10, 36, 0.40, -0.3],
    [-18, 14, -22, 9, 32, 0.46, 0.35],
    [22, 16, -48, 12, 40, 0.34, -0.25],
    [-24, 15, -46, 13, 40, 0.38, 0.2],
  ];
  for (const [x, y, z, w, h, rz, ry] of defs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.set(0, ry, rz);
    m.renderOrder = 3;
    grp.add(m);
  }
  return { grp, mat };
}

/* ───────────────────────── 풀잎·들꽃 (InstancedMesh) ───────────────────────── */
function buildGrassAndFlowers() {
  const rnd = rng(12345);
  // ── 풀잎: 크로스 쿼드 2장이 한 포기 ──
  const quad = new THREE.PlaneGeometry(0.42, 0.40, 1, 1);
  const q1 = quad.clone(); const q2 = quad.clone(); q2.rotateY(Math.PI / 2);
  const gGeo = mergeIndexed([q1, q2]);
  const gMat = new THREE.MeshLambertMaterial({ map: bladeTexture(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: true });
  const gu = { uTime: { value: 0 } };
  gMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = gu.uTime;
    shader.vertexShader = 'uniform float uTime;\nvarying float vTip;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
       vTip = uv.y;
       float ph = (instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9);
       transformed.x += sin(uTime * 1.5 + ph + uv.y * 1.4) * 0.07 * uv.y * uv.y;
       transformed.z += cos(uTime * 1.15 + ph * 1.3 + uv.y) * 0.04 * uv.y * uv.y;`);
    shader.fragmentShader = 'varying float vTip;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
       diffuseColor.rgb *= mix(0.82, 1.10, vTip);`);
  };
  gMat.customProgramCacheKey = () => 'nook-grass-v5';
  const GCOUNT = 5200;
  const grass = new THREE.InstancedMesh(gGeo, gMat, GCOUNT);
  const dummy = new THREE.Object3D(); const col = new THREE.Color();
  const cA = new THREE.Color('#5fae86'), cB = new THREE.Color('#7cc488'), cC = new THREE.Color('#b6e29a');
  let n = 0, guard = 0;
  const roads = pathPoints();
  while (n < GCOUNT && guard < GCOUNT * 8) {
    guard++;
    const r = 1.5 + Math.sqrt(rnd()) * 18.5;
    const a = rnd() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = terrainHeight(x, z);
    if (h < WATER_Y + 0.10) continue;                           // 물속엔 풀 없음
    if (nearPath(roads, x, z, 0.55)) continue;                  // 길 위엔 풀 없음
    let nearGate = false;
    for (const g of GATES) if (Math.hypot(x - g.x, z - g.z) < 1.9) { nearGate = true; break; }
    if (nearGate) continue;
    dummy.position.set(x, h, z);
    const s = 0.7 + Math.pow(rnd(), 1.2) * 0.75;
    dummy.scale.set(s * (0.8 + rnd() * 0.5), s * (0.8 + rnd() * 0.5), s);
    dummy.rotation.y = rnd() * Math.PI;
    dummy.updateMatrix();
    grass.setMatrixAt(n, dummy.matrix);
    const k = rnd();
    col.copy(cA).lerp(cB, Math.min(1, k * 1.5)).lerp(cC, Math.max(0, k - 0.65) * 1.8);
    col.multiplyScalar(0.88 + rnd() * 0.2);
    grass.setColorAt(n, col);
    n++;
  }
  grass.count = n;
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  grass.frustumCulled = false;

  // ── 들꽃: 꽃 텍스처 3종 (흰·노랑·분홍) ──
  const flowerGroup = new THREE.Group();
  const flowerTexs = [flowerTexture('#fffaf0', '#ffe07a'), flowerTexture('#fff0b8', '#ffb85a'), flowerTexture('#ffd9e2', '#ffe1a0')];
  const counts = [170, 130, 100];
  let placed = 0; let dummy2 = new THREE.Object3D();
  for (let t = 0; t < 3; t++) {
    const geo = new THREE.PlaneGeometry(0.115, 0.115);
    const mat = new THREE.MeshBasicMaterial({ map: flowerTexs[t], transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const inst = new THREE.InstancedMesh(geo, mat, counts[t]);
    let m = 0; let gd = 0;
    while (m < counts[t] && gd < counts[t] * 10) {
      gd++;
      const r = 1.6 + Math.sqrt(rnd()) * 15.0, a = rnd() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < WATER_Y + 0.15) continue;
      if (nearPath(roads, x, z, 0.4)) continue;
      dummy2.position.set(x, h + 0.15 + rnd() * 0.06, z);
      dummy2.rotation.set(-0.85 + rnd() * 0.2, rnd() * Math.PI, 0);
      const s = 0.75 + rnd() * 0.8;
      dummy2.scale.set(s, s, s);
      dummy2.updateMatrix();
      inst.setMatrixAt(m, dummy2.matrix);
      m++;
    }
    inst.count = m; placed += m;
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    flowerGroup.add(inst);
  }
  return { grass, grassUniforms: gu, grassCount: n, flowerGroup, flowerCount: placed };
}

function mergeIndexed(parts) {
  let vc = 0, ic = 0;
  for (const g of parts) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  const idx = new Uint32Array(ic);
  let vo = 0, io = 0;
  for (const g of parts) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array.subarray(0, n * 3), vo * 3);
    nor.set(g.attributes.normal.array.subarray(0, n * 3), vo * 3);
    uv.set(g.attributes.uv.array.subarray(0, n * 2), vo * 2);
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; io += g.index.count; }
    else { for (let i = 0; i < n; i++) idx[io + i] = i + vo; io += n; }
    vo += n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

/* 오솔길: 발밑에서 오른쪽 호수 쪽으로 굽어 가는 길 — 지형 높이를 따라가는 리본 메시 */
function pathPoints() {
  return [[0.3, 10.5], [0.2, 6.5], [0.6, 2.5], [1.4, -2.5], [3.0, -7.0], [5.6, -11.5], [9.0, -16.0], [12.5, -20.0], [16.0, -24.0], [19.0, -27.5]];
}
function nearPath(pts, x, z, w) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const dx = x1 - x0, dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    const px = x0 + dx * t, pz = z0 + dz * t;
    if (Math.hypot(x - px, z - pz) < w) return true;
  }
  return false;
}
function buildPath() {
  const pts = pathPoints();
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const N = 90, HALF = 0.95;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const c = curve.getPoint(t), tan = curve.getTangent(t);
    const nx = -tan.z, nz = tan.x;
    const w = HALF * (0.72 + 0.55 * (1 - t));
    for (const s of [-1, 1]) {
      const x = c.x + nx * w * s, z = c.z + nz * w * s;
      pos.push(x, terrainHeight(x, z) + 0.035, z);
      uv.push(s < 0 ? 0 : 1, t * 18);
    }
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv;
      float hash21(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
      void main(){
        float e = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float n = hash21(floor(vUv * vec2(24.0, 160.0)));
        vec3 col = mix(vec3(0.93, 0.87, 0.74), vec3(0.97, 0.93, 0.82), n);
        gl_FragColor = vec4(col, e * 0.82);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 1;
  return m;
}

/* ───────────────────────── 소품: 은빛 종탑 · 등대 · 돌탑 · 선돌 · 돌문 · 나무 · 바위 ───────────────────────── */
function buildBellTower() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#e9e4d6', roughness: 0.95, metalness: 0.0, envMapIntensity: 0.3 });
  const roof = new THREE.MeshStandardMaterial({ color: '#9fb2c8', roughness: 0.85, metalness: 0.1, envMapIntensity: 0.4 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d9a44e', roughness: 0.45, metalness: 0.45, emissive: '#7a4a10', emissiveIntensity: 0.35 });
  // 계단식 기단
  g.add(new THREE.Mesh(lathe([[0.001, 0], [1.5, 0], [1.55, 0.14], [1.42, 0.30], [1.2, 0.38], [1.16, 0.62], [0.9, 0.72], [0.001, 0.74]], 36), stone));
  // 기둥 4개 (둥근 회전체)
  for (const [px, pz] of [[-0.82, 0.82], [0.82, 0.82], [-0.82, -0.82], [0.82, -0.82]]) {
    const col = new THREE.Mesh(lathe([[0.001, 0], [0.22, 0], [0.20, 0.10], [0.15, 0.3], [0.13, 1.2], [0.16, 1.5], [0.20, 1.62], [0.001, 1.68]], 18), stone);
    col.position.set(px, 0.70, pz); g.add(col);
  }
  // 지붕 돔 (둥근 회전체)
  const dome = new THREE.Mesh(lathe([[0.001, 2.95], [0.16, 2.86], [0.32, 2.70], [0.72, 2.56], [1.16, 2.46], [1.26, 2.38], [1.22, 2.30], [0.001, 2.28]], 36), roof);
  dome.position.y = 0.08; g.add(dome);
  // 꼭지
  const fin = new THREE.Mesh(lathe([[0.001, 0], [0.10, 0], [0.12, 0.06], [0.07, 0.16], [0.03, 0.3], [0.001, 0.34]], 16), gold);
  fin.position.y = 3.0; g.add(fin);
  // 매달린 은빛 종 (회전체)
  const bell = new THREE.Mesh(lathe([[0.001, 0.62], [0.10, 0.60], [0.22, 0.50], [0.28, 0.32], [0.33, 0.10], [0.36, 0.0], [0.29, 0.02], [0.24, 0.18], [0.18, 0.40], [0.08, 0.52], [0.001, 0.54]], 28), gold);
  bell.position.set(0, 1.30, 0); g.add(bell);
  const cap = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 18), gold); cap.position.set(0, 2.0, 0); cap.rotation.x = Math.PI / 2; g.add(cap);
  return g;
}

function buildLighthouse() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: '#f1ede2', roughness: 0.92, metalness: 0.0, envMapIntensity: 0.3 });
  const red = new THREE.MeshStandardMaterial({ color: '#e8a892', roughness: 0.92, metalness: 0.0, envMapIntensity: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: '#ffd98a', roughness: 0.5, metalness: 0.2, emissive: '#ffb347', emissiveIntensity: 0.9 });
  // 둥근 바위 섬
  g.add(new THREE.Mesh(lathe([[0.001, 0], [1.9, 0], [2.0, 0.18], [1.7, 0.5], [1.1, 0.68], [0.001, 0.72]], 32), new THREE.MeshStandardMaterial({ color: '#c9c2b3', roughness: 1 })));
  // 원뿔대 등대 탑 (회전체 — 부드러운 곡선)
  g.add(new THREE.Mesh(lathe([[0.001, 0.6], [0.82, 0.6], [0.78, 0.12 + 0.6], [0.62, 1.9], [0.5, 3.1], [0.46, 3.5], [0.56, 3.62], [0.56, 3.74], [0.001, 3.76]], 32), white));
  // 붉은 띠 두 줄
  g.add(new THREE.Mesh(lathe([[0.001, 1.5], [0.70, 1.5], [0.66, 1.95], [0.001, 1.95]], 32), red));
  g.add(new THREE.Mesh(lathe([[0.001, 2.75], [0.54, 2.75], [0.50, 3.08], [0.001, 3.08]], 32), red));
  // 등불 방 (유리처럼 밝은 회전체)
  g.add(new THREE.Mesh(lathe([[0.001, 3.74], [0.42, 3.74], [0.40, 4.20], [0.001, 4.20]], 24), gold));
  // 돔 지붕 + 꼭지
  g.add(new THREE.Mesh(lathe([[0.001, 4.72], [0.10, 4.64], [0.30, 4.52], [0.46, 4.32], [0.48, 4.22], [0.001, 4.20]], 24), red));
  g.add(new THREE.Mesh(lathe([[0.001, 0], [0.05, 0.0], [0.06, 0.08], [0.02, 0.2], [0.001, 0.3]], 12), gold));
  g.children[g.children.length - 1].position.y = 4.72;
  return g;
}

function buildStoneTower(h = 4.2, top = 1.0) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#cfc9bc', roughness: 1, metalness: 0, envMapIntensity: 0.25 });
  g.add(new THREE.Mesh(lathe([[0.001, 0], [top * 1.15, 0], [top * 1.05, 0.3], [top * 0.92, h * 0.5], [top * 0.80, h * 0.86], [top * 0.86, h * 0.94], [top * 0.80, h], [0.001, h + 0.04]], 22), mat));
  return g;
}

function buildStandingStones() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#d6cfc0', roughness: 1, metalness: 0, envMapIntensity: 0.25 });
  const defs = [[-2.4, 0, 0.9, 2.2, 0.2], [-1.2, 0.3, 0.75, 1.8, -0.15], [0.2, 0.1, 0.85, 2.0, 0.1], [1.5, 0.2, 0.7, 1.6, -0.2], [2.6, -0.1, 0.9, 2.3, 0.25]];
  for (const [x, z, r, h, rz] of defs) {
    const m = new THREE.Mesh(lathe([[0.001, 0], [r, 0], [r * 0.95, 0.18], [r * 0.82, h * 0.6], [r * 0.9, h * 0.9], [r * 0.45, h], [0.001, h + 0.05]], 18), mat);
    m.position.set(x, 0, z); m.rotation.z = rz; m.scale.set(1, 1, 0.72);
    g.add(m);
  }
  return g;
}

function buildStoneGate() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#d9d2c2', roughness: 1, metalness: 0, envMapIntensity: 0.25 });
  for (const sx of [-1.0, 1.0]) {
    const p = new THREE.Mesh(lathe([[0.001, 0], [0.42, 0], [0.40, 0.14], [0.30, 0.34], [0.27, 1.2], [0.31, 1.56], [0.001, 1.62]], 18), mat);
    p.position.set(sx, 0, 0); p.scale.set(1, 1, 0.8); g.add(p);
  }
  const pts = [];
  for (let i = 0; i <= 16; i++) { const th = Math.PI * (1 - i / 16); pts.push(new THREE.Vector3(Math.cos(th) * 1.0, 1.52 + Math.sin(th) * 0.72, 0)); }
  const arch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.24, 12, false), mat);
  arch.scale.set(1, 1, 0.8); g.add(arch);
  return g;
}

function buildBlossomTree() {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#8f7466', roughness: 1 });
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.10, 0.8, 0.05), new THREE.Vector3(-0.08, 1.5, -0.03), new THREE.Vector3(0.1, 2.2, 0.04)];
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.16, 12, false), trunkMat));
  // 가지 두 개
  for (const [sx, sy] of [[-1, 1.55], [1, 1.75]]) {
    const bp = [new THREE.Vector3(0, sy, 0), new THREE.Vector3(sx * 0.5, sy + 0.45, 0.1), new THREE.Vector3(sx * 0.9, sy + 0.75, 0.0)];
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bp), 12, 0.07, 8, false), trunkMat));
  }
  const cols = ['#f8cfdc', '#fbe0e8', '#f2bccd', '#fdeaf0'];
  const blobs = [[0.08, 2.65, 0.0, 0.95], [-0.68, 2.42, 0.12, 0.66], [0.72, 2.5, -0.05, 0.68], [0.04, 2.4, -0.5, 0.62], [-0.14, 2.38, 0.52, 0.6], [0.34, 3.02, 0.05, 0.52], [-0.36, 2.98, -0.06, 0.5], [0.9, 2.86, 0.1, 0.4], [-0.9, 2.78, -0.1, 0.4]];
  for (let i = 0; i < blobs.length; i++) {
    const [x, y, z, r] = blobs[i];
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 1, emissive: new THREE.Color('#f3b9cc'), emissiveIntensity: 0.22 }));
    m.position.set(x, y, z); m.scale.set(1, 0.82, 1);
    g.add(m);
  }
  return g;
}

function buildRoundTree(scale = 1, hue = 0) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#917668', roughness: 1 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 0.7, 0.02), new THREE.Vector3(-0.05, 1.3, -0.02)]), 12, 0.14, 10, false), trunkMat));
  const cols = hue ? ['#8fc27e', '#a4d08c', '#78b272'] : ['#7fbc86', '#96cb92', '#6aab7e'];
  const blobs = [[0.02, 1.75, 0, 0.78], [-0.5, 1.5, 0.1, 0.55], [0.52, 1.56, -0.06, 0.56], [0.03, 2.18, 0.04, 0.48]];
  for (let i = 0; i < blobs.length; i++) {
    const [x, y, z, r] = blobs[i];
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 1, emissive: new THREE.Color('#6aa06a'), emissiveIntensity: 0.12 }));
    m.position.set(x, y, z); m.scale.set(1, 0.85, 1);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function rockGeo(r, seed = 1) {
  const g = new THREE.SphereGeometry(r, 20, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = 1 + 0.12 * Math.sin(p.getX(i) * 8.0 / r + seed) * Math.cos(p.getZ(i) * 6.5 / r + seed * 2) + 0.05 * Math.sin(p.getY(i) * 11 / r);
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * 0.62 * f, p.getZ(i) * f);
  }
  g.computeVertexNormals();
  return g;
}

/* ───────────────────────── 오행 문 (둥근 회전체 기둥 + 곡선 아치) ───────────────────────── */
function buildGateStoneGeometry() {
  const parts = [];
  const prof = [[0.001, 0.00], [0.34, 0.00], [0.36, 0.05], [0.31, 0.13], [0.245, 0.24], [0.205, 0.46], [0.20, 1.05], [0.215, 1.55], [0.245, 1.92], [0.30, 2.06], [0.305, 2.15], [0.22, 2.24], [0.001, 2.27]];
  for (const sx of [-1.0, 1.0]) { const g = nonIndexed(lathe(prof, 28)); g.translate(sx, 0, 0); parts.push(g); }
  const pts = [];
  for (let i = 0; i <= 22; i++) { const th = Math.PI * (1 - i / 22); pts.push(new THREE.Vector3(Math.cos(th) * 1.0, 2.10 + Math.sin(th) * 1.0 + 0.02 * Math.cos(th * 2), 0)); }
  parts.push(nonIndexed(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 46, 0.205, 14, false)));
  const fin = nonIndexed(lathe([[0.001, 0], [0.10, 0.0], [0.135, 0.07], [0.11, 0.17], [0.05, 0.25], [0.001, 0.30]], 20)); fin.translate(0, 3.10, 0); parts.push(fin);
  const ring = nonIndexed(new THREE.TorusGeometry(0.335, 0.05, 12, 36)); ring.translate(0, 2.70, 0.04); parts.push(ring);
  return mergeAll(parts);
}

/* 빛구슬 램프 (회전체 기둥 + 유리 구) */
function buildLampGeometry() {
  return nonIndexed(lathe([[0.001, 0], [0.18, 0], [0.16, 0.06], [0.075, 0.16], [0.05, 0.42], [0.048, 0.78], [0.075, 0.92], [0.10, 0.96], [0.001, 0.98]], 24));
}

/* ───────────────────────── 빛가루 (보케) ───────────────────────── */
function buildBokeh() {
  const N = 110;
  const pos = new Float32Array(N * 3), sd = new Float32Array(N), col = new Float32Array(N * 3);
  const rnd = rng(9091);
  for (let i = 0; i < N; i++) {
    const r = 1.2 + Math.sqrt(rnd()) * 15.0, a = rnd() * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.3 + rnd() * 3.2;
    pos[i * 3 + 2] = Math.sin(a) * r;
    sd[i] = rnd();
    const k = rnd();
    if (k < 0.6) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.98; col[i * 3 + 2] = 0.86; }
    else if (k < 0.85) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.92; col[i * 3 + 2] = 0.68; }
    else { col[i * 3] = 1.0; col[i * 3 + 1] = 0.82; col[i * 3 + 2] = 0.88; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
    vertexShader: `
      attribute float aSeed; attribute vec3 aColor; uniform float uTime; uniform float uDpr; varying vec3 vCol; varying float vA;
      void main(){
        vec3 p = position; float s = aSeed;
        p.x += sin(uTime * 0.22 + s * 6.3) * 0.8 + sin(uTime * 0.6 + s * 11.1) * 0.2;
        p.z += cos(uTime * 0.18 + s * 5.1) * 0.7;
        p.y += sin(uTime * 0.42 + s * 3.9) * 0.34;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.5 + 0.5 * sin(uTime * (0.5 + fract(s) * 0.8) + s * 8.0);
        vA = 0.20 + 0.5 * tw; vCol = aColor;
        gl_PointSize = (9.0 + 15.0 * fract(s * 3.7)) * uDpr * (5.4 / max(1.0, -mv.z));
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.12, d);
        gl_FragColor = vec4(vCol, a * vA * 0.68);
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false; pts.renderOrder = 4;
  return pts;
}

/* ───────────────────────── MeadowWorld ───────────────────────── */
export class MeadowWorld {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7fc4f2');
    this.scene.fog = new THREE.Fog(0x9fd6f7, 46, 150);
    this.time = 0;
    this.look = {
      backdrop: 'sky-gradient-dome', panorama: false, paperBillboard: false,
      terrain: '3d-heightfield', lake: '3d-water-shader', clouds: '3d-multi-layer', mountain: '3d-peak-lightbeam',
      props: ['bell-tower', 'lighthouse', 'stone-towers', 'standing-stones', 'stone-gate', 'blossom-tree', 'round-trees', 'rocks', 'lamps'],
      grass: 'instanced-blades', flowers: 'instanced-flowers', lightShafts: true, bokeh: true, post: 'painterly',
    };

    // 1) 하늘 돔 + 해
    this.sky = skyDome();
    this.skyMat = this.sky.material;
    this.scene.add(this.sky);

    // 2) 빛줄기 봉우리 (3D) + 빛기둥
    this.peak = buildPeak();
    this.scene.add(this.peak.mesh);
    this.scene.add(this.peak.beam);
    this.scene.add(this.peak.beam2);
    this.peakGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialGlowTexture(128), color: 0xfff2d0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.peakGlow.position.copy(this.peak.peak); this.peakGlow.scale.set(26, 26, 1);
    this.scene.add(this.peakGlow);

    // 3) 지형 (높이장) + 물감 셰이더
    this.grassTex = grassTexture(512);
    this.terrainMat = terrainMaterial(this.grassTex);
    this.terrain = new THREE.Mesh(buildTerrain(), this.terrainMat);
    this.terrain.frustumCulled = false;
    this.scene.add(this.terrain);

    // 4) 호수 (3D 수면)
    this.glowTex = radialGlowTexture(128);
    this.dotTex = softDotTexture(64);
    this.water = buildWater(this.glowTex);
    this.scene.add(this.water);

    // 5) 구름 레이어
    this.clouds = buildClouds();
    this.scene.add(this.clouds.grp);

    // 6) 빛줄기
    this.shafts = buildLightShafts();
    this.scene.add(this.shafts.grp);

    // 7) 오솔길
    this.path = buildPath();
    this.scene.add(this.path);

    // 8) 풀·꽃
    const gf = buildGrassAndFlowers();
    this.grassMesh = gf.grass; this.grassUniforms = gf.grassUniforms; this.grassCount = gf.grassCount;
    this.flowers = gf.flowerGroup; this.flowerCount = gf.flowerCount;
    this.scene.add(this.grassMesh);
    this.scene.add(this.flowers);

    // 9) 소품 (3D) — 지형 높이에 맞춰 배치
    const put = (obj, x, z, rotY = 0, scale = 1, dy = 0) => {
      obj.position.set(x, terrainHeight(x, z) + dy, z);
      obj.rotation.y = rotY; obj.scale.multiplyScalar(scale);
      this.scene.add(obj); return obj;
    };
    this.bellTower = put(buildBellTower(), 22.0, -34.0, -0.5, 1.15, -0.05);
    this.lighthouse = put(buildLighthouse(), -19.0, -26.0, 0.3, 1.1, -0.05);
    this.lighthouseLight = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffc878, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.lighthouseLight.position.set(0, 4.0, 0); this.lighthouseLight.scale.set(5.5, 5.5, 1);
    this.lighthouse.add(this.lighthouseLight);
    put(buildStoneTower(4.4, 0.95), 4.5, -42.0, 0.5, 1.0);
    put(buildStoneTower(3.4, 0.8), -4.5, -44.0, -0.3, 1.0);
    put(buildStoneTower(3.0, 0.75), 33.0, -46.0, 0.2, 1.0);
    this.standingStones = put(buildStandingStones(), -24.0, -33.0, 0.5, 1.15);
    this.stoneGate = null;
    this.blossom = put(buildBlossomTree(), -11.8, -13.8, 0.2, 1.05);
    put(buildRoundTree(1.25, 0), -28.0, -11.0, 0.4);
    put(buildRoundTree(1.0, 1), 30.0, -14.0, 1.2);
    put(buildRoundTree(0.85, 0), 2.0, -40.0, 2.1);
    put(buildRoundTree(1.1, 1), -8.0, -28.0, 0.8);
    put(buildRoundTree(0.9, 0), 37.0, -28.0, 2.6);
    put(buildRoundTree(1.0, 1), -34.0, -22.0, 1.0);
    this.stoneMat = new THREE.MeshStandardMaterial({ color: '#e6e2d6', roughness: 0.95, metalness: 0.0, envMapIntensity: 0.3, emissive: new THREE.Color('#5a6a86'), emissiveIntensity: 0.16 });
    const rockRnd = rng(555);
    for (const [rx, rz, rr] of [[-9.4, 0.6, 0.55], [8.6, 3.9, 0.48], [-3.8, -9.8, 0.40], [6.4, -6.4, 0.34], [3.2, 6.8, 0.5], [-6.2, 7.4, 0.42], [10.5, -2.2, 0.6], [-11.6, -5.2, 0.36], [12.4, 6.4, 0.5]]) {
      const m = new THREE.Mesh(rockGeo(rr, rockRnd() * 6), this.stoneMat);
      m.position.set(rx, terrainHeight(rx, rz) + rr * 0.32, rz); m.rotation.y = rx * 0.7;
      this.scene.add(m);
    }

    // 10) 빛구슬 램프 3기
    this.lanterns = [];
    this.lampGeo = buildLampGeometry();
    this.lampCoreMat = new THREE.MeshBasicMaterial({ color: '#fff0c4', toneMapped: false });
    for (const [lx, lz] of [[-5.2, 3.1], [5.8, 2.6], [-2.4, -5.0]]) {
      const grp = new THREE.Group();
      grp.position.set(lx, terrainHeight(lx, lz), lz);
      grp.add(new THREE.Mesh(this.lampGeo, this.stoneMat));
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), this.lampCoreMat);
      orb.position.y = 1.02; grp.add(orb);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffd99a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      glow.position.y = 1.03; glow.scale.set(1.7, 1.7, 1); grp.add(glow);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.glowTex, color: 0xffcf8a, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.position.y = 0.06; grp.add(pool);
      this.scene.add(grp);
      this.lanterns.push({ grp, glow, pool, seed: lx * 1.7 + lz, light: orb });
    }

    // 11) 오행 문 5기
    this.gateStoneGeo = buildGateStoneGeometry();
    this.gates = GATES.map((def, idx) => this._buildGate(def, idx));
    for (const g of this.gates) this.scene.add(g.group);

    // 12) 빛가루
    this.bokeh = buildBokeh();
    this.scene.add(this.bokeh);

    // 13) 조명 — 원화처럼 밝고 은은한 파스텔 낮
    this.hemi = new THREE.HemisphereLight(0xe4f2ff, 0x8fc27a, 0.85);
    this.scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xfff2d8, 1.25);
    key.position.set(-4.2, 9.0, 6.6);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xcfe6ff, 0.4);
    rim.position.set(-3.0, 4.0, -8.0);
    this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffe9c6, 0.24);
    fill.position.set(6.5, 2.2, 4.0);
    this.scene.add(fill);
    const back = new THREE.DirectionalLight(0xeaf2ff, 0.34);
    back.position.set(2.4, 3.4, -7.5);
    this.scene.add(back);
    this.lights = { hemi: this.hemi, key, rim, fill, back };
  }

  _buildGate(def, idx) {
    const group = new THREE.Group();
    group.position.set(def.x, terrainHeight(def.x, def.z), def.z);
    group.rotation.y = Math.atan2(-def.x, -def.z);
    group.add(new THREE.Mesh(this.gateStoneGeo, this.stoneMat));
    const col = new THREE.Color(def.hex);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.29, 40), new THREE.MeshBasicMaterial({ color: '#4a5d8c', transparent: true, opacity: 0.86, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    disc.position.set(0, 2.70, 0.045); group.add(disc);
    const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.02, 10, 36), new THREE.MeshBasicMaterial({ color: col.clone(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    ringGlow.position.set(0, 2.70, 0.10); group.add(ringGlow);
    const glyph = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), new THREE.MeshBasicMaterial({ map: runeTexture(def.glyph, def.color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    glyph.position.set(0, 2.70, 0.125); group.add(glyph);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: col.clone(), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.set(0, 2.70, 0.03); halo.scale.set(2.1, 2.1, 1); group.add(halo);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.5, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.glowTex, color: col.clone(), transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.position.set(0, 0.05, 0.3); group.add(pool);
    const N = 14;
    const pp = new Float32Array(N * 3), sd = new Float32Array(N);
    const rnd = rng((idx + 1) * 911);
    for (let i = 0; i < N; i++) { pp[i * 3] = (rnd() - 0.5) * 1.3; pp[i * 3 + 1] = rnd() * 2.4; pp[i * 3 + 2] = (rnd() - 0.5) * 0.5 + 0.08; sd[i] = rnd(); }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const pmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: col.clone() }, uSize: { value: 15 } },
      vertexShader: `attribute float aSeed; uniform float uTime; uniform float uSize; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y + uTime * (0.18 + 0.2 * fract(aSeed * 5.3)), 2.5) + 0.2;
          p.x += sin(uTime * 0.5 + aSeed * 21.0) * 0.16; p.z += cos(uTime * 0.42 + aSeed * 13.0) * 0.1;
          vA = 0.3 + 0.7 * abs(sin(uTime * 1.2 + aSeed * 11.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * vA * (4.0 / max(1.0, -mv.z)); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.04, d) * vA;
          gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.25) * (0.9 + 0.4 * a), a);
          #include <colorspace_fragment> }`,
    });
    const particles = new THREE.Points(pg, pmat);
    particles.frustumCulled = false; group.add(particles);
    return { def, group, halo, glyph, ringGlow, disc, pool, particles, pos: new THREE.Vector2(def.x, def.z), anchor: new THREE.Vector3(def.x, terrainHeight(def.x, def.z) + 3.86, def.z), phase: idx * 1.7 };
  }

  setDpr(dpr) { this.bokeh.material.uniforms.uDpr.value = dpr; }

  update(dt, time) {
    this.time = time;
    this.skyMat.uniforms.uTime.value = time;
    this.bokeh.material.uniforms.uTime.value = time;
    this.water.material.uniforms.uTime.value = time;
    this.terrainMat.uniforms.uTime.value = time;
    this.peak.mesh.material.uniforms.uTime.value = time;
    this.shafts.mat.uniforms.uTime.value = time;
    this.grassUniforms.uTime.value = time;
    this.peak.beam.material.uniforms.uTime.value = time;
    // 구름 아주 느리게 흐름
    for (const c of this.clouds.clouds) {
      const a = c.az + time * c.sp * 0.12;
      c.m.position.set(Math.sin(a) * c.R, c.y + Math.sin(time * 0.05 + c.ph) * 0.5, -Math.cos(a) * c.R);
      c.m.lookAt(0, c.y * 0.55, 0);
    }
    // 봉우리 빛기둥 일렁임
    const pf = 0.86 + 0.14 * Math.sin(time * 1.5);
    this.peakGlow.material.opacity = 0.65 * pf + 0.2;
    this.peakGlow.scale.setScalar(22 + 4 * pf);
    // 등대 불빛
    const lf = 0.8 + 0.2 * Math.sin(time * 2.3);
    this.lighthouseLight.material.opacity = 0.55 * lf + 0.25;
    for (const l of this.lanterns) {
      const f = 0.80 + 0.12 * Math.sin(time * 3.1 + l.seed) + 0.08 * Math.sin(time * 7.7 + l.seed * 2.1);
      l.glow.material.opacity = 0.36 * f + 0.10;
      l.glow.scale.setScalar(1.45 + 0.16 * f);
      l.pool.material.opacity = 0.14 + 0.07 * f;
    }
    for (const g of this.gates) {
      const p = 0.5 + 0.5 * Math.sin(time * 1.05 + g.phase);
      g.halo.material.opacity = 0.30 + 0.16 * p;
      g.halo.scale.setScalar(2.0 + 0.26 * p);
      g.glyph.material.opacity = 0.84 + 0.16 * p;
      g.ringGlow.material.opacity = 0.62 + 0.34 * p;
      g.particles.material.uniforms.uTime.value = time;
      g.glyph.position.y = 2.70 + Math.sin(time * 0.9 + g.phase) * 0.016;
      g.glyph.rotation.z = Math.sin(time * 0.6 + g.phase) * 0.03;
    }
    if (this.blossom) this.blossom.rotation.z = Math.sin(time * 0.6) * 0.012;
    if (this.standingStones) this.standingStones.rotation.z = 0;
  }
}
