/* Nook 3D · v6 — 360° 원화 파노라마 월드 「그림 속을 걷기」
   기준 원화: 밤 호수(짙은 남색 하늘 · 안에서 빛나는 연청 구름 · 검푸른 호수 · 겹겹 능선 · 둥근 바위 단상 · 빛나는 흰 꽃 · 떠오르는 빛 입자 · 작은 망토 여행자)
   · 배경: 360° 파노라마(assets/pano/meadow_360.jpg)를 감싼 구형 돔 — 카메라가 어느 방향을 봐도 그림이 이어진다(좌우 이음매 크로스페이드, 위쪽은 하늘 캡).
   · 지면: 실제 3D 높이장(초원·둑·호숫가·능선) — 파노라마 색으로 칠한 물감 셰이더(짙은 청록 풀, 밝은 초록 금지).
   · 단상: 올라설 수 있는 둥근 바위 단상(2단 계단) + 발광 룬 링 + 호박빛 중심광 + 둘레 판석.
   · 호수: 파노라마 하늘을 그대로 반사하는 3D 수면 셰이더(잔물결·빛길·반짝임).
   · 풀(Instanced 크로스쿼드)·빛나는 흰 꽃(Instanced + Points)·떠오르는 빛 입자·선돌(3D)·오행 문 5기(빛의 아치).
   외부 요청 0 (전부 로컬 파일/코드 생성). */
import * as THREE from 'three';
import { radialGlowTexture, runeTexture, canvasToDataTexture } from './env.js';

export const MEADOW_RADIUS = 14.6;     // 걸어 다닐 수 있는 반경
export const GATE_R = 10.6;            // 오행 문 반지름 (기본 시점 뒤쪽 반원)
export const GATE_TRIGGER = 1.25;
export const WATER_Y = -0.34;          // 호수 수면 높이
export const DAIS = { x: 0, z: -5.0, r: 2.15, h: 0.30 };   // 둥근 바위 단상 (걸어 올라설 수 있다)
export const SPAWN = { x: 0, z: -5.0 };                    // 여행자는 단상 위에서 시작
export const PANO = { vH: 0.50, elTop: 22.0, elBot: -5.0, span: 120.0, radius: 300 };   // span = 파노라마 한 장이 덮는 가로 각도(°). 360/120=3 → 정면·양옆 거울 복사 3장으로 360° 를 채우고, 뒤쪽 경계는 그림 좌우 끝을 크로스페이드
export const PANO_ASSET = 'assets/pano/meadow_360.jpg';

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

const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/* ───────────────────────── 호숫가 · 지형 높이 (지형 메시·소품·걷기 공용) ───────────────────────── */
/** 호숫가 z — 중앙(만)이 살짝 안으로 들어오고 좌우 둑이 호수 쪽으로 뻗는다 */
export function shoreZ(x) { return -13.4 + 3.3 * Math.exp(-(x * x) / 6.5); }

export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  // 완만한 초원 기복
  let h = 0.14 * Math.sin(x * 0.33 + 0.6) * Math.cos(z * 0.27 - 0.3) + 0.07 * Math.sin((x + z) * 0.21 + 1.3);
  // 호수 쪽으로 뻗은 좌우 두 둑 (파노라마 좌우 언덕과 대응)
  const bL = Math.exp(-(((x + 8.6) ** 2) / 16.0 + ((z + 11.4) ** 2) / 14.0));
  const bR = Math.exp(-(((x - 8.6) ** 2) / 16.0 + ((z + 11.4) ** 2) / 14.0));
  h += 1.15 * bL + 1.05 * bR;
  // 바깥 구릉 능선 (r 18..54) — 파노라마 지면 밴드를 자연스럽게 가린다
  const rim = smooth(18, 54, r);
  const az = Math.atan2(x, -z);
  h += rim * (2.9 + 1.3 * Math.sin(az * 3.0 + 0.4) + 0.8 * Math.sin(az * 7.0 + 1.8) + 1.4 * Math.max(0, Math.cos(az - Math.PI)));
  // 단상 둘레는 평평하게
  const dd = Math.hypot(x - DAIS.x, z - DAIS.z);
  h *= 1 - (1 - smooth(3.2, 5.6, dd)) * 0.85;
  // 호수 분지 — 호숫가보다 -Z 쪽으로 내려간다
  const into = shoreZ(x) - z;
  const lakeK = smooth(-0.8, 4.0, into);
  h = h * (1 - lakeK) - 2.4 * lakeK;
  return h;
}

/** 걷는 높이 = 지형 + 단상 2단 계단(바깥 고리 0.10 · 윗면 0.30) */
export function groundHeight(x, z) {
  let h = terrainHeight(x, z);
  const d = Math.hypot(x - DAIS.x, z - DAIS.z);
  if (d < 3.0) {
    const ringK = 1 - smooth(2.28, 2.95, d);
    const topK = 1 - smooth(1.92, 2.28, d);
    h = h * (1 - ringK) + 0.10 * ringK;
    h = h * (1 - topK) + DAIS.h * topK;
  }
  return h;
}

/* ───────────────────────── 공용 헬퍼 ───────────────────────── */
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function lathe(profile, seg = 32) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0008, r), y));
  return new THREE.LatheGeometry(pts, seg);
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

/** 물감 셰이딩 스톤 머티리얼 — 표준 조명 + 실루엣 달빛 림(프레넬) */
function paintedMat(params = {}) {
  const rimStr = params.rimStrength ?? 0.55;
  delete params.rimStrength;
  const m = new THREE.MeshStandardMaterial(params);
  m.userData.rimStr = { value: rimStr };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uRimStr = m.userData.rimStr;
    shader.fragmentShader = 'uniform float uRimStr;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{ float nkndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
         float nkrim = pow(1.0 - nkndv, 2.4);
         outgoingLight += vec3(0.52, 0.72, 1.0) * nkrim * uRimStr; }
       #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'nook-painted-std-v6';
  return m;
}

/* ───────────────────────── 오솔길 (지형 스플랫·풀 배치 공용) ───────────────────────── */
const PATHS = [
  [[0.0, -7.2], [0.0, -9.9]],                                                                  // 단상 → 중앙 물가(만)
  [[-2.1, -5.1], [-4.6, -6.5], [-7.2, -8.2], [-10.6, -8.4], [-13.0, -5.0], [-14.2, 0.0], [-12.0, 4.5], [-8.0, 7.2], [-3.5, 8.6]],
  [[2.1, -5.1], [4.6, -6.5], [7.2, -8.2], [10.6, -8.4], [13.0, -5.0], [14.2, 0.0], [12.0, 4.5], [8.0, 7.2], [3.5, 8.6]],
  [[-8.0, 7.2], [-4.2, 6.3], [0.0, 6.0], [4.2, 6.3], [8.0, 7.2]],                              // 뒤쪽 순환로
  [[-3.5, 8.6], [-3.5, 8.6]],
];
function pathDist(x, z) {
  let best = 1e9;
  for (const pts of PATHS) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const dx = x1 - x0, dz = z1 - z0;
      const len2 = dx * dx + dz * dz || 1e-6;
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / len2));
      const d = Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
      if (d < best) best = d;
    }
  }
  return best;
}

/* ───────────────────────── 지형 스플랫 맵 (R=길, G=꽃 빛 군락, B=밝은 풀) ───────────────────────── */
const SPLAT_HALF = 32;   // 월드 ±32m 를 512px 로
function buildSplat() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#000000'; g.fillRect(0, 0, S, S);
  const toPx = (v) => ((v + SPLAT_HALF) / (2 * SPLAT_HALF)) * S;
  const m2px = S / (2 * SPLAT_HALF);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const rnd = rng(2027);
  // ── R: 오솔길 (가운데가 밝고 가장자리로 부드럽게) ──
  for (const pts of PATHS) {
    if (pts.length < 2) continue;
    for (const [wm, a] of [[1.6, 0.22], [0.95, 0.36], [0.45, 0.55]]) {
      g.strokeStyle = `rgba(255,0,0,${a})`;
      g.lineWidth = wm * m2px;
      g.beginPath();
      pts.forEach(([x, z], i) => { const px = toPx(x), py = toPx(z); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
      g.stroke();
    }
  }
  // 단상 둘레 고리 길
  g.strokeStyle = 'rgba(255,0,0,0.34)'; g.lineWidth = 1.6 * m2px;
  g.beginPath(); g.arc(toPx(DAIS.x), toPx(DAIS.z), 3.35 * m2px, 0, 6.283); g.stroke();
  // ── B: 밝은 풀 (단상·길 둘레, 부드러운 색면) ──
  const blob = (ch, x, z, rM, a) => {
    const gr = g.createRadialGradient(toPx(x), toPx(z), 0, toPx(x), toPx(z), rM * m2px);
    const col = ch === 'b' ? '0,0,255' : '0,255,0';
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(toPx(x), toPx(z), rM * m2px, 0, 6.283); g.fill();
  };
  blob('b', DAIS.x, DAIS.z, 9.5, 0.55);
  blob('b', 0, -9, 7.0, 0.4);
  blob('b', 0, 4, 9.0, 0.3);
  for (const pts of PATHS) for (const [x, z] of pts) blob('b', x, z, 2.6, 0.26);
  // ── G: 빛나는 꽃 군락 (단상 둘레 + 초원 곳곳) ──
  for (let i = 0; i < 70; i++) {
    const ang = rnd() * Math.PI * 2, rr = 2.0 + Math.sqrt(rnd()) * 15.5;
    const x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
    if (terrainHeight(x, z) < WATER_Y + 0.15) continue;
    blob('g', x, z, 1.1 + rnd() * 2.4, 0.22 + rnd() * 0.3);
  }
  for (let i = 0; i < 26; i++) {                      // 단상 바로 둘레 띠
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.15;
    const rr = 2.6 + rnd() * 1.6;
    blob('g', DAIS.x + Math.cos(a) * rr, DAIS.z + Math.sin(a) * rr, 1.0 + rnd() * 0.9, 0.3);
  }
  return canvasToDataTexture(c, { srgb: false, flipY: false, wrapS: THREE.ClampToEdgeWrapping, mipmaps: false });
}

/* ───────────────────────── 360° 파노라마 돔 ───────────────────────── */
const PANO_UV_GLSL = /* glsl */`
  // 360° 거울 랩: 정면(al=0)은 파노라마 가운데, ±span/2 에서 그림 좌우 끝, 그 너머는 좌우를 접어(거울) 이음매 없이 360° 를 채운다
  vec2 nkPanoUv(vec3 d, float vH, float elTop, float elBot, float span) {
    float al = degrees(atan(d.x, -d.z));
    float s = 0.5 + al / span;
    float m = mod(s, 2.0); if (m < 0.0) m += 2.0;
    float u = m <= 1.0 ? m : 2.0 - m;
    float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
    float v = el >= 0.0 ? vH * (1.0 - el / elTop) : vH + (1.0 - vH) * (-el / (-elBot));
    return vec2(u, v);
  }
`;

export function makeDomeMaterial(tex, opt = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: {
      uPano: { value: tex },
      uVH: { value: opt.vH ?? PANO.vH },
      uElTop: { value: opt.elTop ?? PANO.elTop },
      uElBot: { value: opt.elBot ?? PANO.elBot },
      uSpan: { value: opt.span ?? PANO.span },
      uSat: { value: opt.sat ?? 1.05 },
      uGain: { value: opt.gain ?? 1.0 },
      uZenith: { value: new THREE.Color(opt.zenith ?? '#030c34') },
      uGround: { value: new THREE.Color(opt.ground ?? '#152f24') },
    },
    vertexShader: /* glsl */`
      varying vec3 vDirW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vDirW = w.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDirW;
      uniform sampler2D uPano;
      uniform float uVH, uElTop, uElBot, uSpan, uSat, uGain;
      uniform vec3 uZenith, uGround;
      ${PANO_UV_GLSL}
      const float NK_SEAM_W = 0.022;   // 좌우 끝 크로스페이드 폭 (약 8°)
      vec3 nkSample(vec2 uv) {
        float v = clamp(uv.y, 0.0, 1.0);
        vec3 c = texture2D(uPano, vec2(uv.x, v)).rgb;
        if (uv.x < NK_SEAM_W) {
          vec3 b = texture2D(uPano, vec2(uv.x - 1.0, v)).rgb;
          c = mix(b, c, uv.x / NK_SEAM_W);
        } else if (uv.x > 1.0 - NK_SEAM_W) {
          vec3 b = texture2D(uPano, vec2(uv.x + 1.0, v)).rgb;
          c = mix(c, b, (uv.x - (1.0 - NK_SEAM_W)) / NK_SEAM_W);
        }
        return c;
      }
      void main() {
        vec3 d = normalize(vDirW);
        vec3 c;
        float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
        if (el > uElTop) {
          // 위쪽 캡: 윗변을 가로로 부드럽게 늘려 하늘 천정 색으로
          vec2 uv = nkPanoUv(d, uVH, uElTop, uElBot, uSpan);
          vec3 t = vec3(0.0);
          for (int i = -2; i <= 2; i++) t += nkSample(vec2(uv.x + float(i) * 0.02, 0.003));
          t /= 5.0;
          float k = clamp((el - uElTop) / 56.0, 0.0, 1.0);
          c = mix(t, uZenith, pow(k, 0.72));
        } else if (el < uElBot) {
          vec2 uv = nkPanoUv(d, uVH, uElTop, uElBot, uSpan);
          vec3 t = nkSample(vec2(uv.x, 0.997));
          float k = clamp((uElBot - el) / 14.0, 0.0, 1.0);
          c = mix(t, uGround, k);
        } else {
          c = nkSample(nkPanoUv(d, uVH, uElTop, uElBot, uSpan));
        }
        // 맑고 쨍한 원화 색: 채도·밝기 아주 살짝 끌어올림
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, uSat) * uGain;
        gl_FragColor = vec4(max(c, 0.0), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function panoTexture(url, wrapT = THREE.ClampToEdgeWrapping) {
  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;                 // v=0 이 그림 위쪽(하늘) — 원통 파노라마 매핑
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = wrapT;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  return tex;
}

/* ───────────────────────── 지형 (높이장 + 물감 셰이더) ───────────────────────── */
function buildTerrain(splatTex) {
  const SIZE = 200, SEG = 200;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uSplat: { value: splatTex }, uTime: { value: 0 },
      uWaterY: { value: WATER_Y },
      uFog: { value: new THREE.Color('#0a1a40') }, uFogK: { value: 0.0155 },
      cDeep: { value: new THREE.Color('#0c322c') }, cMid: { value: new THREE.Color('#175243') },
      cLight: { value: new THREE.Color('#28705c') }, cHi: { value: new THREE.Color('#46947a') },
      cPathA: { value: new THREE.Color('#27365a') }, cPathB: { value: new THREE.Color('#3d4f7a') },
      cShore: { value: new THREE.Color('#3a7c8e') }, cGlow: { value: new THREE.Color('#9fe6d6') },
    },
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; varying vec3 vN;
      uniform sampler2D uSplat; uniform float uTime, uWaterY, uFogK;
      uniform vec3 uFog, cDeep, cMid, cLight, cHi, cPathA, cPathB, cShore, cGlow;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
      void main() {
        vec2 xz = vW.xz;
        vec3 sp = texture2D(uSplat, vec2((xz.x + ${SPLAT_HALF}.0) / ${SPLAT_HALF * 2}.0, (xz.y + ${SPLAT_HALF}.0) / ${SPLAT_HALF * 2}.0)).rgb;
        float n = fbm(xz * 0.20);
        float n2 = fbm(xz * 0.85 + 7.3);
        float n3 = vnoise(xz * 3.1);
        // ── 짙은 청록 풀: 큰 색면(물감 얼룩) + 잔결 ──
        vec3 grass = mix(cDeep, cMid, smoothstep(0.22, 0.70, n));
        grass = mix(grass, cLight, smoothstep(0.55, 0.92, n2) * 0.55);
        grass = mix(grass, cHi, smoothstep(0.80, 1.0, n2) * 0.30 * smoothstep(0.4, 0.8, n));
        grass *= 0.80 + 0.42 * sp.b + 0.10 * (n3 - 0.5);
        // 꽃 군락 아래 은은한 청록빛 (발광 흰 꽃밭)
        grass += cGlow * sp.g * 0.045 * (0.55 + 0.45 * n2);
        // ── 오솔길: 창백한 청회색 흙길 (가장자리 물감 번짐) ──
        float pe = smoothstep(0.30, 0.62, sp.r + (n2 - 0.5) * 0.30);
        vec3 pathCol = mix(cPathA, cPathB, clamp(n * 0.8 + n3 * 0.4, 0.0, 1.0)) * (0.82 + 0.34 * sp.b);
        vec3 col = mix(grass, pathCol, pe);
        // ── 경사면은 살짝 밝게 (달빛 받는 능선 결) ──
        float slope = 1.0 - clamp(vN.y, 0.0, 1.0);
        col = mix(col, cLight * 1.25, smoothstep(0.04, 0.42, slope) * 0.42);
        // ── 물가 둔치: 수면에 닿는 자리 옅은 청록 ──
        float shoreK = smoothstep(0.20, 0.0, vW.y - uWaterY);
        col = mix(col, cShore, shoreK * 0.50);
        // ── 먼 곳은 밤 호수 하늘 안개로 ──
        float dist = length(cameraPosition - vW);
        float fg = 1.0 - exp(-uFogK * uFogK * dist * dist);
        col = mix(col, uFog, fg);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'nook-terrain';
  mesh.frustumCulled = false;
  return { mesh, mat };
}

/* ───────────────────────── 호수 (파노라마 하늘 반사 수면 셰이더) ───────────────────────── */
function buildWater(panoTex) {
  const geo = new THREE.CircleGeometry(280, 96).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uPano: { value: panoTex }, uTime: { value: 0 },
      uFog: { value: new THREE.Color('#0a1a40') }, uFogK: { value: 0.0155 },
      uDeep: { value: new THREE.Color('#07122c') },
    },
    vertexShader: /* glsl */`
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      varying vec3 vW;
      uniform sampler2D uPano; uniform float uTime, uFogK; uniform vec3 uFog, uDeep;
      ${PANO_UV_GLSL}
      vec3 panoSample(vec3 d) {
        vec2 uv = nkPanoUv(d, ${PANO.vH.toFixed(3)}, ${PANO.elTop.toFixed(2)}, ${PANO.elBot.toFixed(2)}, ${PANO.span.toFixed(1)});
        float v = clamp(uv.y, 0.002, 0.999);
        vec3 c = texture2D(uPano, vec2(uv.x, v)).rgb;
        float w = 0.022;
        if (uv.x < w) c = mix(texture2D(uPano, vec2(uv.x - 1.0, v)).rgb, c, uv.x / w);
        else if (uv.x > 1.0 - w) c = mix(c, texture2D(uPano, vec2(uv.x + 1.0, v)).rgb, (uv.x - (1.0 - w)) / w);
        return c;
      }
      void main() {
        vec3 toCam = cameraPosition - vW;
        float dist = length(toCam);
        vec3 V = toCam / dist;
        vec2 p = vW.xz;
        float t = uTime;
        // 잔물결 노멀 (아주 완만한 물감 물결)
        float w1 = sin(p.x * 0.85 + t * 0.55 + sin(p.y * 0.62 + t * 0.3) * 1.25);
        float w2 = sin(p.y * 1.55 - t * 0.42 + p.x * 0.33);
        float w3 = sin((p.x + p.y) * 2.4 + t * 0.9);
        float calm = 1.0 - 0.75 * smoothstep(18.0, 70.0, dist);          // 먼 물은 잔물결을 잦아들게
        vec3 N = normalize(vec3((0.014 * w1 + 0.008 * w2 + 0.004 * w3) * calm, 1.0, (0.016 * w2 - 0.008 * w1 + 0.004 * w3) * calm));
        vec3 R = reflect(-V, N);
        R.y = max(R.y, 0.022);
        vec3 refl = panoSample(normalize(R));
        float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.8);
        float fk = mix(0.10, 0.46, fres);
        vec3 col = mix(uDeep * (0.86 + 0.22 * w2), refl * vec3(0.40, 0.48, 0.62), fk);
        // 중앙 빛길 — 단상 앞 호수 가운데로 반짝이는 길
        float lane = exp(-pow((p.x + sin(p.y * 0.22 + t * 0.18) * 1.3) / (2.2 + 0.05 * abs(p.y)), 2.0));
        float laneK = 1.0 - smoothstep(-15.0, -9.5, p.y);
        float tw = pow(max(0.0, sin(p.y * 2.9 - t * 1.35 + sin(p.x * 3.7 + t * 0.6) * 1.4)), 6.0);
        col += vec3(0.62, 0.84, 1.0) * lane * tw * laneK * 0.42;
        // 잔잔한 물빛 반짝임
        float spk = pow(max(0.0, sin(p.x * 6.7 + t * 0.8) * sin(p.y * 6.1 - t * 0.7)), 20.0);
        col += vec3(0.62, 0.82, 1.0) * spk * 0.20 * (0.25 + 0.75 * fres);
        // 먼 물은 밤하늘 안개로 (파노라마 호수 밴드와 이어짐)
        float fg = 1.0 - exp(-uFogK * uFogK * dist * dist);
        col = mix(col, uFog, fg);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WATER_Y;
  mesh.name = 'nook-water';
  mesh.frustumCulled = false;
  return { mesh, mat };
}

/* ───────────────────────── 바위 단상 (걸어 올라설 수 있다) ───────────────────────── */
function stoneTexture() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#22305c'; g.fillRect(0, 0, S, S);
  const rnd = rng(4141);
  const cols = ['rgba(72,96,156,', 'rgba(24,34,70,', 'rgba(48,68,120,', 'rgba(96,120,176,', 'rgba(16,24,54,'];
  for (let i = 0; i < 80; i++) {
    const x = rnd() * S, y = rnd() * S, r = 30 + rnd() * 90;
    const col = cols[(rnd() * cols.length) | 0];
    for (const [ox, oy] of [[0, 0], [S, 0], [0, S], [S, S]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, col + (0.10 + rnd() * 0.14).toFixed(2) + ')'); gr.addColorStop(1, col + '0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x + ox, y + oy, r, 0, 6.283); g.fill();
      if (x + ox > S * 1.15 || x + ox < -S * 0.15) break;
    }
  }
  // 작은 밝은 결 입자 (원화 단상의 옅은 반점)
  for (let i = 0; i < 220; i++) {
    const x = rnd() * S, y = rnd() * S;
    g.fillStyle = `rgba(176,200,240,${(0.10 + rnd() * 0.22).toFixed(2)})`;
    g.beginPath(); g.arc(x, y, 0.6 + rnd() * 1.4, 0, 6.283); g.fill();
  }
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 4, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
}

function runeRingTexture() {
  const S = 1024;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  g.strokeStyle = 'rgba(190,225,255,1)'; g.shadowColor = 'rgba(150,205,255,0.95)'; g.shadowBlur = 14;
  // 바깥 가는 원 두 겹
  g.lineWidth = 4; g.globalAlpha = 0.85;
  g.beginPath(); g.arc(0, 0, S * 0.365, 0, 6.283); g.stroke();
  g.lineWidth = 2.4; g.globalAlpha = 0.55;
  g.beginPath(); g.arc(0, 0, S * 0.335, 0, 6.283); g.stroke();
  // 안쪽 점선 호
  g.globalAlpha = 0.7; g.lineWidth = 3.4;
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2, a1 = a0 + 0.19;
    g.beginPath(); g.arc(0, 0, S * 0.285, a0, a1); g.stroke();
  }
  // 눈금 8개
  g.globalAlpha = 0.8; g.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    g.beginPath(); g.moveTo(Math.cos(a) * S * 0.335, Math.sin(a) * S * 0.335); g.lineTo(Math.cos(a) * S * 0.385, Math.sin(a) * S * 0.385); g.stroke();
  }
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 4 });
}

function buildDais(stoneTex, glowTex) {
  const grp = new THREE.Group();
  grp.position.set(DAIS.x, 0, DAIS.z);
  const stoneMat = paintedMat({ map: stoneTex, color: '#4b5b8e', roughness: 1.0, metalness: 0.0, envMapIntensity: 0.30, emissive: new THREE.Color('#060c26'), emissiveIntensity: 0.30, rimStrength: 0.55 });
  // 본체: 둥근 바위 단상 (윗면 y=0.30)
  const body = new THREE.Mesh(lathe([
    [0.001, -0.55], [2.16, -0.55], [2.22, -0.30], [2.24, 0.12], [2.20, 0.23], [2.10, 0.285], [1.94, 0.30], [0.001, 0.30],
  ], 64), stoneMat);
  grp.add(body);
  // 둘레 판석 14장 (계단 고리 y≈0.10 위)
  const slabRnd = rng(909);
  const slabGeo = new THREE.CylinderGeometry(1, 1.04, 0.10, 7);
  const slabs = new THREE.InstancedMesh(slabGeo, stoneMat, 14);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + slabRnd() * 0.12;
    const rr = 2.52 + slabRnd() * 0.16;
    dm.position.set(Math.cos(a) * rr, 0.065, Math.sin(a) * rr);
    dm.rotation.set((slabRnd() - 0.5) * 0.08, slabRnd() * Math.PI, (slabRnd() - 0.5) * 0.08);
    dm.scale.set(0.36 + slabRnd() * 0.16, 1.0, 0.27 + slabRnd() * 0.12);
    dm.updateMatrix();
    slabs.setMatrixAt(i, dm.matrix);
  }
  slabs.instanceMatrix.needsUpdate = true;
  slabs.frustumCulled = false;
  grp.add(slabs);
  // 발광 룬 링 (단상 윗면에 살짝 띄운 가산 원판)
  const ringTex = runeRingTexture();
  const ring = new THREE.Mesh(new THREE.CircleGeometry(1.92, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  ring.position.y = DAIS.h + 0.012;
  ring.renderOrder = 2;
  grp.add(ring);
  // 중심 호박빛 (원화의 단상 가운데 은은한 따뜻한 빛)
  const ember = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb066, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  ember.position.set(0, DAIS.h + 0.10, 0); ember.scale.set(2.6, 1.5, 1);
  grp.add(ember);
  // 바깥 둘레 은은한 달빛 웅덩이
  const pool = new THREE.Mesh(new THREE.CircleGeometry(4.6, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: glowTex, color: 0x6fb4ff, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.position.y = 0.035; grp.add(pool);
  return { grp, ring, ember, pool, stoneMat };
}

/* ───────────────────────── 선돌 (3D 모놀리스) ───────────────────────── */
function monolithGeo(r, h, seed) {
  // 밑은 넓고 위로 갈수록 좁아지며 꼭대기가 둥근 선돌 (납작한 판석 느낌)
  const g = lathe([
    [0.001, 0.0], [r * 1.02, 0.0], [r * 1.08, 0.05 * h], [r * 1.0, 0.32 * h], [r * 0.90, 0.64 * h], [r * 0.78, 0.88 * h], [r * 0.50, 0.98 * h], [r * 0.20, h + 0.02], [0.001, h + 0.035],
  ], 12);
  g.scale(1.30, 1, 0.60);
  g.rotateY(seed * 2.1);
  return g;
}

/* ───────────────────────── 풀잎 텍스처 (짙은 청록 — 밝은 초록 금지) ───────────────────────── */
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
    grd.addColorStop(0, 'rgba(14,56,50,0.96)');
    grd.addColorStop(0.55, 'rgba(34,104,86,0.96)');
    grd.addColorStop(1, 'rgba(112,190,160,0.96)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x0 - w, H);
    g.quadraticCurveTo(x0 - w * 0.5 + lean * 0.5, H - h * 0.55, x0 + lean, H - h);
    g.quadraticCurveTo(x0 + w * 0.5 + lean * 0.5, H - h * 0.5, x0 + w, H);
    g.closePath(); g.fill();
  }
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 2 });
}

/* 빛나는 흰 꽃 텍스처 (꽃잎 5장, 옅은 청백색 중심) */
function flowerTexture(petal = '#f4fcff', center = '#c8ecff') {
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
  g.fillStyle = center; g.beginPath(); g.arc(0, 0, S * 0.09, 0, 6.283); g.fill();
  return canvasToDataTexture(c, { srgb: true, flipY: true, mipmaps: true, anisotropy: 2 });
}

/* 떠오르는 빛 입자 + 빛나는 흰 꽃 점 (Points) */
function buildMotes(glowTex) {
  // ── 떠오르는 빛 입자: 단상 앞 호수·초원 위로 천천히 솟는다 ──
  const N = 240;
  const pos = new Float32Array(N * 3), sd = new Float32Array(N), col = new Float32Array(N * 3);
  const rnd = rng(9091);
  for (let i = 0; i < N; i++) {
    const near = i < 150;
    const cx = near ? DAIS.x : 0, cz = near ? DAIS.z - 2.0 : -4.0;
    const rr = Math.sqrt(rnd()) * (near ? 9.0 : 18.0), a = rnd() * Math.PI * 2;
    let x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr * 1.25;
    let baseY = terrainHeight(x, z); if (baseY < WATER_Y) baseY = WATER_Y;
    pos[i * 3] = x; pos[i * 3 + 1] = baseY + 0.25 + rnd() * 5.6; pos[i * 3 + 2] = z;
    sd[i] = rnd();
    const k = rnd();
    if (k < 0.62) { col[i * 3] = 0.78; col[i * 3 + 1] = 0.94; col[i * 3 + 2] = 1.0; }
    else if (k < 0.84) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.97; col[i * 3 + 2] = 0.90; }
    else { col[i * 3] = 1.0; col[i * 3 + 1] = 0.74; col[i * 3 + 2] = 0.42; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uSize: { value: 12.0 } },
    vertexShader: /* glsl */`
      attribute float aSeed; attribute vec3 aColor; uniform float uTime, uDpr, uSize;
      varying vec3 vCol; varying float vA;
      void main() {
        vec3 p = position; float s = aSeed; float sp = 0.35 + 0.75 * fract(s * 7.31);
        float rise = mod(uTime * 0.32 * sp + s * 5.0, 5.6);
        p.y += rise;
        p.x += sin(uTime * 0.30 + s * 6.3) * 0.55 + sin(uTime * 0.75 + s * 11.1) * 0.16;
        p.z += cos(uTime * 0.24 + s * 5.1) * 0.50;
        vA = (0.25 + 0.70 * pow(0.5 + 0.5 * sin(uTime * (0.6 + fract(s) * 1.1) + s * 17.0), 1.5)) * (1.0 - smoothstep(4.2, 5.6, rise));
        vCol = aColor;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.55 + 0.85 * fract(s * 3.7)) * uDpr * (4.6 / max(0.6, -mv.z));
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.10, d);
        gl_FragColor = vec4(mix(vCol, vec3(1.0), 0.30) * (0.9 + 0.4 * a), a * vA * 0.80);
        #include <colorspace_fragment>
      }`,
  });
  const motes = new THREE.Points(g, mat);
  motes.frustumCulled = false; motes.renderOrder = 5;

  // ── 빛나는 흰 꽃 점 (꽃밭의 작은 발광) ──
  const D = 1350;
  const dp = new Float32Array(D * 3), ds = new Float32Array(D), dc = new Float32Array(D * 3);
  const rnd2 = rng(7373);
  let n = 0, guard = 0;
  while (n < D && guard < D * 12) {
    guard++;
    // 군락: 반경 3~16m 사이, 60%는 단상 둘레
    let x, z;
    if (rnd2() < 0.55) {
      const a = rnd2() * Math.PI * 2, rr = 2.7 + Math.sqrt(rnd2()) * 6.5;
      x = DAIS.x + Math.cos(a) * rr; z = DAIS.z + Math.sin(a) * rr;
    } else {
      const a = rnd2() * Math.PI * 2, rr = 1.5 + Math.sqrt(rnd2()) * 16.5;
      x = Math.cos(a) * rr; z = Math.sin(a) * rr;
    }
    const h = terrainHeight(x, z);
    if (h < WATER_Y + 0.15) continue;
    if (Math.hypot(x - DAIS.x, z - DAIS.z) < 2.75) continue;
    if (pathDist(x, z) < 0.45) continue;
    dp[n * 3] = x; dp[n * 3 + 1] = h + 0.10 + rnd2() * 0.34; dp[n * 3 + 2] = z;
    ds[n] = rnd2();
    const k = rnd2();
    if (k < 0.72) { dc[n * 3] = 0.92; dc[n * 3 + 1] = 0.98; dc[n * 3 + 2] = 1.0; }
    else if (k < 0.9) { dc[n * 3] = 1.0; dc[n * 3 + 1] = 0.98; dc[n * 3 + 2] = 0.86; }
    else { dc[n * 3] = 0.70; dc[n * 3 + 1] = 0.92; dc[n * 3 + 2] = 1.0; }
    n++;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp.subarray(0, n * 3), 3));
  dg.setAttribute('aSeed', new THREE.BufferAttribute(ds.subarray(0, n), 1));
  dg.setAttribute('aColor', new THREE.BufferAttribute(dc.subarray(0, n * 3), 3));
  const dmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uSize: { value: 3.4 } },
    vertexShader: /* glsl */`
      attribute float aSeed; attribute vec3 aColor; uniform float uTime, uDpr, uSize;
      varying vec3 vCol; varying float vA;
      void main() {
        vec3 p = position; float s = aSeed;
        p.x += sin(uTime * 1.1 + s * 21.0) * 0.03; p.y += sin(uTime * 0.9 + s * 13.0) * 0.03;
        vA = 0.55 + 0.45 * sin(uTime * (1.0 + fract(s * 3.3) * 1.4) + s * 31.0);
        vCol = aColor;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.55 + 0.9 * fract(s * 5.3)) * uDpr * (3.6 / max(0.9, -mv.z));
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.10, d);
        gl_FragColor = vec4(mix(vCol, vec3(1.0), 0.4) * (0.95 + 0.3 * a), a * (0.40 + 0.60 * vA));
        #include <colorspace_fragment>
      }`,
  });
  const dots = new THREE.Points(dg, dmat);
  dots.frustumCulled = false; dots.renderOrder = 4;
  return { motes, dots, moteCount: N, dotCount: n };
}

/* ───────────────────────── 선돌 배치 ───────────────────────── */
const STONES = [
  // x, z, 반지름, 높이, 회전(rad), 기울기
  [-7.9, -11.0, 0.40, 2.00, 0.3, 0.05],
  [-10.4, -12.3, 0.50, 2.50, 1.1, -0.04],
  [-6.2, -12.9, 0.36, 1.55, 2.2, 0.07],
  [8.1, -11.1, 0.42, 2.05, 0.8, -0.05],
  [10.6, -12.2, 0.47, 2.40, 2.6, 0.04],
  [6.0, -13.0, 0.35, 1.50, 1.7, -0.06],
  [-4.4, -9.8, 0.30, 1.15, 0.5, 0.04],
  [4.5, -9.7, 0.31, 1.20, 1.9, -0.05],
  [-15.6, -7.0, 0.46, 2.10, 0.9, 0.03],
  [15.8, -6.8, 0.44, 2.00, 2.3, -0.04],
  [-11.6, 3.4, 0.34, 1.35, 1.4, 0.05],
  [11.8, 3.0, 0.36, 1.40, 2.9, -0.03],
];

/* ───────────────────────── MeadowWorld ───────────────────────── */
export class MeadowWorld {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#071230');
    this.scene.fog = new THREE.FogExp2(0x0a1a40, 0.0155);
    this.time = 0;
    this.look = {
      backdrop: 'pano-360-dome', panorama: true, panoAsset: PANO_ASSET, paperBillboard: false,
      terrain: '3d-heightfield', lake: 'pano-reflect-water-shader', dais: 'walkable-stone-dais',
      grass: 'instanced-blades-night-teal', flowers: 'glowing-white-flowers', particles: 'rising-motes',
      gates: 'stone-arch-portals', props: ['dais', 'slab-ring', 'standing-stones', 'gate-arches'], post: 'painterly-night',
    };

    // 1) 360° 파노라마 돔
    this.panoTex = panoTexture(PANO_ASSET);
    this.domeMat = makeDomeMaterial(this.panoTex, { zenith: '#030c34', ground: '#152f24', sat: 1.04, gain: 1.0 });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(PANO.radius, 96, 64), this.domeMat);
    this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    this.scene.add(this.dome);

    // 2) 지형 + 스플랫
    this.splatTex = buildSplat();
    const t = buildTerrain(this.splatTex);
    this.terrain = t.mesh; this.terrainMat = t.mat;
    this.scene.add(this.terrain);

    // 3) 호수 (파노라마 반사)
    this.water = buildWater(this.panoTex);
    this.scene.add(this.water.mesh);

    // 4) 공용 글로우 텍스처
    this.glowTex = radialGlowTexture(128);

    // 5) 바위 단상
    this.stoneTex = stoneTexture();
    this.dais = buildDais(this.stoneTex, this.glowTex);
    this.scene.add(this.dais.grp);

    // 6) 선돌 (3D) — 지형 높이에 맞춰
    this.stoneMat = paintedMat({ map: this.stoneTex, color: '#5b6b9e', roughness: 1.0, metalness: 0.0, envMapIntensity: 0.32, emissive: new THREE.Color('#060c26'), emissiveIntensity: 0.30, rimStrength: 0.80 });
    this.stones = [];
    this.obstacles = [];
    for (let i = 0; i < STONES.length; i++) {
      const [x, z, r, h, rot, tilt] = STONES[i];
      const m = new THREE.Mesh(monolithGeo(r, h, i * 0.37), this.stoneMat);
      m.position.set(x, terrainHeight(x, z) - 0.05, z);
      m.rotation.set(tilt, rot, (i % 2 ? 1 : -1) * 0.045);
      this.scene.add(m);
      this.stones.push(m);
      this.obstacles.push({ x, z, r: r * 1.05 + 0.32 });
    }

    // 7) 풀 (Instanced 크로스쿼드)
    const gf = this._buildGrass();
    this.grassMesh = gf.grass; this.grassUniforms = gf.u; this.grassCount = gf.count;
    this.scene.add(this.grassMesh);

    // 8) 빛나는 흰 꽃 (Instanced 꽃머리 + Points 꽃점)
    const ff = this._buildFlowers();
    this.flowerGroup = ff.group; this.flowerCount = ff.count;
    this.scene.add(this.flowerGroup);

    // 9) 빛 입자 + 꽃점
    const mo = buildMotes(this.glowTex);
    this.motes = mo.motes; this.flowerDots = mo.dots;
    this.moteCount = mo.moteCount; this.flowerDotCount = mo.dotCount;
    this.scene.add(this.motes); this.scene.add(this.flowerDots);

    // 10) 오행 문 5기 (빛의 아치)
    this.gates = GATES.map((def, idx) => this._buildGate(def, idx));
    for (const g of this.gates) this.scene.add(g.group);

    // 11) 조명 — 밤 호수: 푸른 달빛(앞쪽 구름·호수에서) + 단상의 호박빛
    this.hemi = new THREE.HemisphereLight(0x6b9fe0, 0x0c2430, 0.55);
    this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0xa8ccff, 1.05);
    this.moon.position.set(-4.0, 8.0, -9.0);
    this.scene.add(this.moon);
    this.fill = new THREE.DirectionalLight(0x7fa8e8, 0.26);
    this.fill.position.set(6.0, 4.0, 7.0);
    this.scene.add(this.fill);
    this.back = new THREE.DirectionalLight(0x5f8ad8, 0.22);
    this.back.position.set(2.0, 6.0, 9.0);
    this.scene.add(this.back);
    this.daisLight = new THREE.PointLight(0xffb066, 1.6, 6.0, 2.0);
    this.daisLight.position.set(DAIS.x, DAIS.h + 0.30, DAIS.z);
    this.scene.add(this.daisLight);
    this.lights = { hemi: this.hemi, moon: this.moon, fill: this.fill, back: this.back, dais: this.daisLight };
  }

  _buildGrass() {
    const rnd = rng(12345);
    const quad = new THREE.PlaneGeometry(0.42, 0.40, 1, 1);
    const q1 = quad.clone(); const q2 = quad.clone(); q2.rotateY(Math.PI / 2);
    const gGeo = mergeIndexed([q1, q2]);
    const gMat = new THREE.MeshLambertMaterial({ map: bladeTexture(), transparent: true, alphaTest: 0.32, side: THREE.DoubleSide, depthWrite: true, color: '#bfdccf' });
    const gu = { uTime: { value: 0 } };
    gMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = gu.uTime;
      shader.vertexShader = 'uniform float uTime;\nvarying float vTip;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
         vTip = uv.y;
         float ph = (instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9);
         transformed.x += sin(uTime * 1.5 + ph + uv.y * 1.4) * 0.065 * uv.y * uv.y;
         transformed.z += cos(uTime * 1.15 + ph * 1.3 + uv.y) * 0.038 * uv.y * uv.y;`);
      shader.fragmentShader = 'varying float vTip;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
         diffuseColor.rgb *= mix(0.78, 1.15, vTip);`);
    };
    gMat.customProgramCacheKey = () => 'nook-grass-v6';
    const GCOUNT = 6400;
    const grass = new THREE.InstancedMesh(gGeo, gMat, GCOUNT);
    const dummy = new THREE.Object3D(); const col = new THREE.Color();
    const cA = new THREE.Color('#0f3a34'), cB = new THREE.Color('#1c5447'), cC = new THREE.Color('#3b7d66'), cS = new THREE.Color('#8fc7b4');
    let n = 0, guard = 0;
    while (n < GCOUNT && guard < GCOUNT * 10) {
      guard++;
      const r = 2.9 + Math.sqrt(rnd()) * 22.0;
      const a = rnd() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < WATER_Y + 0.10) continue;
      if (Math.hypot(x - DAIS.x, z - DAIS.z) < 2.95) continue;
      if (pathDist(x, z) < 0.55) continue;
      let nearGate = false;
      for (const g of GATES) if (Math.hypot(x - g.x, z - g.z) < 1.9) { nearGate = true; break; }
      if (nearGate) continue;
      let nearStone = false;
      for (const s of this.obstacles) if (Math.hypot(x - s.x, z - s.z) < s.r + 0.15) { nearStone = true; break; }
      if (nearStone) continue;
      dummy.position.set(x, h, z);
      const s = 0.7 + Math.pow(rnd(), 1.2) * 0.7;
      dummy.scale.set(s * (0.8 + rnd() * 0.5), s * (0.8 + rnd() * 0.5), s);
      dummy.rotation.y = rnd() * Math.PI;
      dummy.updateMatrix();
      grass.setMatrixAt(n, dummy.matrix);
      const k = rnd();
      col.copy(cA).lerp(cB, Math.min(1, k * 1.5)).lerp(cC, Math.max(0, k - 0.68) * 1.8);
      if (k > 0.92) col.lerp(cS, 0.55);           // 드물게 은청빛 잎끝
      col.multiplyScalar(1.22 + rnd() * 0.32);
      grass.setColorAt(n, col);
      n++;
    }
    grass.count = n;
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    grass.frustumCulled = false;
    return { grass, u: gu, count: n };
  }

  _buildFlowers() {
    const group = new THREE.Group();
    const rnd = rng(4141);
    const texs = [flowerTexture('#f4fcff', '#c8ecff'), flowerTexture('#fff3d8', '#ffc27a')];
    const counts = [300, 190];
    let placed = 0;
    const dm = new THREE.Object3D();
    for (let t = 0; t < 2; t++) {
      const geo = new THREE.PlaneGeometry(0.095, 0.095);
      const mat = new THREE.MeshBasicMaterial({ map: texs[t], transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, opacity: 0.92 });
      const inst = new THREE.InstancedMesh(geo, mat, counts[t]);
      let m = 0, gd = 0;
      while (m < counts[t] && gd < counts[t] * 14) {
        gd++;
        let x, z;
        if (rnd() < 0.6) {
          const a = rnd() * Math.PI * 2, rr = 2.8 + Math.sqrt(rnd()) * 7.0;
          x = DAIS.x + Math.cos(a) * rr; z = DAIS.z + Math.sin(a) * rr;
        } else {
          const a = rnd() * Math.PI * 2, rr = 1.8 + Math.sqrt(rnd()) * 16.5;
          x = Math.cos(a) * rr; z = Math.sin(a) * rr;
        }
        const h = terrainHeight(x, z);
        if (h < WATER_Y + 0.15) continue;
        if (Math.hypot(x - DAIS.x, z - DAIS.z) < 2.85) continue;
        if (pathDist(x, z) < 0.5) continue;
        dm.position.set(x, h + 0.15 + rnd() * 0.07, z);
        dm.rotation.set(-0.9 + rnd() * 0.25, rnd() * Math.PI, 0);
        const s = 0.7 + rnd() * 0.75;
        dm.scale.set(s, s, s);
        dm.updateMatrix();
        inst.setMatrixAt(m, dm.matrix);
        m++;
      }
      inst.count = m; placed += m;
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      group.add(inst);
    }
    return { group, count: placed };
  }

  _buildGate(def, idx) {
    const group = new THREE.Group();
    const gy = terrainHeight(def.x, def.z);
    group.position.set(def.x, gy, def.z);
    group.rotation.y = Math.atan2(-def.x, -def.z);
    const col = new THREE.Color(def.hex);
    const gateStone = paintedMat({ map: this.stoneTex, color: '#b8c6ea', roughness: 1.0, metalness: 0.0, envMapIntensity: 0.45, emissive: new THREE.Color('#0a1538'), emissiveIntensity: 0.5, rimStrength: 0.7 });
    // 두 기둥 (둥근 모놀리스) + 윗돌 아치
    const pillarGeo = lathe([[0.001, 0], [0.36, 0], [0.38, 0.12], [0.30, 0.5], [0.25, 1.9], [0.29, 2.35], [0.32, 2.5], [0.001, 2.52]], 16);
    for (const sx of [-0.66, 0.66]) {
      const p = new THREE.Mesh(pillarGeo, gateStone);
      p.position.set(sx, 0, 0); group.add(p);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.20, 12, 30, Math.PI), gateStone);
    arch.position.set(0, 2.48, 0); group.add(arch);
    // 빛의 문 (타원형 가산 포털)
    const portalMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: col.clone() }, uOpacity: { value: 1.0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform float uTime, uOpacity; uniform vec3 uColor;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p * vec2(1.0, 1.0));
          float body = pow(max(0.0, 1.0 - r), 1.6);
          float swirl = 0.82 + 0.18 * sin(p.y * 5.0 - uTime * 1.6 + p.x * 2.0);
          float rim = smoothstep(0.78, 0.98, 1.0 - r) * smoothstep(0.4, 0.0, 1.0 - r - 0.0);
          vec3 c = mix(uColor, vec3(1.0), 0.42 * body) * (body * 1.15 + 0.20 * rim);
          gl_FragColor = vec4(c, clamp(body * 0.72 + rim * 0.3, 0.0, 1.0) * uOpacity * swirl);
          #include <colorspace_fragment>
        }`,
    });
    const portal = new THREE.Mesh(new THREE.CircleGeometry(0.62, 44), portalMat);
    portal.scale.set(1.0, 1.85, 1.0);
    portal.position.set(0, 1.38, 0);
    group.add(portal);
    // 룬 글리프 (아치 위)
    const glyph = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), new THREE.MeshBasicMaterial({ map: runeTexture(def.glyph, def.color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    glyph.position.set(0, 3.30, 0.06);
    group.add(glyph);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: col.clone(), transparent: true, opacity: 0.40, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.set(0, 3.30, 0.03); halo.scale.set(2.0, 2.0, 1);
    group.add(halo);
    // 문 앞 빛 웅덩이
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.6, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: this.glowTex, color: col.clone(), transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.position.set(0, 0.05, 0.5); group.add(pool);
    // 문 안에서 떠오르는 빛 입자
    const N = 14;
    const pp = new Float32Array(N * 3), sd = new Float32Array(N);
    const rnd = rng((idx + 1) * 911);
    for (let i = 0; i < N; i++) { pp[i * 3] = (rnd() - 0.5) * 1.1; pp[i * 3 + 1] = rnd() * 2.3; pp[i * 3 + 2] = (rnd() - 0.5) * 0.24 + 0.05; sd[i] = rnd(); }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const pmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: col.clone() }, uSize: { value: 14 } },
      vertexShader: `attribute float aSeed; uniform float uTime; uniform float uSize; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y + uTime * (0.18 + 0.2 * fract(aSeed * 5.3)), 2.3) + 0.25;
          p.x += sin(uTime * 0.5 + aSeed * 21.0) * 0.14; p.z += cos(uTime * 0.42 + aSeed * 13.0) * 0.08;
          vA = 0.3 + 0.7 * abs(sin(uTime * 1.2 + aSeed * 11.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * vA * (4.0 / max(1.0, -mv.z)); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.04, d) * vA;
          gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.25) * (0.9 + 0.4 * a), a);
          #include <colorspace_fragment> }`,
    });
    const particles = new THREE.Points(pg, pmat);
    particles.frustumCulled = false; group.add(particles);
    return {
      def, group, halo, glyph, portal, portalMat, pool, particles,
      pos: new THREE.Vector2(def.x, def.z),
      anchor: new THREE.Vector3(def.x, gy + 4.05, def.z), phase: idx * 1.7,
    };
  }

  /** 걸음을 막는 곳 (물속·선돌) — 초원 경계 원은 main 이 따로 처리 */
  blocked(x, z) {
    if (groundHeight(x, z) < WATER_Y + 0.075) return true;
    for (const s of this.obstacles) { const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz < s.r * s.r) return true; }
    return false;
  }

  setDpr(dpr) {
    this.motes.material.uniforms.uDpr.value = dpr;
    this.flowerDots.material.uniforms.uDpr.value = dpr;
  }

  update(dt, time) {
    this.time = time;
    this.terrainMat.uniforms.uTime.value = time;
    this.water.mat.uniforms.uTime.value = time;
    this.grassUniforms.uTime.value = time;
    this.motes.material.uniforms.uTime.value = time;
    this.flowerDots.material.uniforms.uTime.value = time;
    // 단상 룬 링·호박빛 아주 느린 숨결
    const p = 0.5 + 0.5 * Math.sin(time * 1.05);
    this.dais.ring.material.opacity = 0.46 + 0.22 * p;
    this.dais.ember.material.opacity = 0.30 + 0.16 * p;
    this.daisLight.intensity = 1.4 + 0.4 * p;
    for (const g of this.gates) {
      const gk = 0.5 + 0.5 * Math.sin(time * 1.05 + g.phase);
      g.halo.material.opacity = 0.28 + 0.16 * gk;
      g.halo.scale.setScalar(1.9 + 0.26 * gk);
      g.portalMat.uniforms.uTime.value = time;
      g.portalMat.uniforms.uOpacity.value = 0.82 + 0.18 * gk;
      g.ringGlow = g.ringGlow || null;
      g.glyph.material.opacity = 0.84 + 0.16 * gk;
      g.particles.material.uniforms.uTime.value = time;
      g.glyph.position.y = 3.30 + Math.sin(time * 0.9 + g.phase) * 0.016;
      g.glyph.rotation.z = Math.sin(time * 0.6 + g.phase) * 0.03;
    }
  }
}
