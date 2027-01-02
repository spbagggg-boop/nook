/* Nook Walk 2.5D — 원화 그대로 움직이는 밤 호수 월드
 * 배경: 원화를 층으로 잘라 시차·바람·물결·별·빛 입자로 살린 2.5D 레이어
 * 캐릭터: 입체(3D) 여행자 (js/traveler.js)
 */
import * as THREE from 'three';
import { Traveler } from './traveler.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------ shaders */
const LAYER_VERT = /* glsl */`
uniform vec4 uRect; uniform vec2 uView; uniform float uCamX, uCamY, uWC, uZoom, uK, uPar;
varying vec2 vUv;
void main() {
  vUv = uv;
  float ax = uRect.x + uv.x * uRect.z + uPar;
  float ay = uRect.y + uv.y * uRect.w;
  float sx = (ax - uWC - (uCamX - uWC) * uK) * uZoom;
  float sy = (uCamY - ay) * uZoom;
  gl_Position = vec4(sx / (uView.x * 0.5), sy / (uView.y * 0.5), 0.0, 1.0);
}`;

const hashFn = /* glsl */`
float hash21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

const FRAG = {
  plain: /* glsl */`
    precision highp float; uniform sampler2D map; varying vec2 vUv;
    void main() { gl_FragColor = texture2D(map, vUv);
#include <colorspace_fragment>
}`,

  sky: /* glsl */`
    precision highp float; uniform sampler2D map; uniform float uTime; uniform vec2 uTex; varying vec2 vUv;
    ${hashFn}
    void main() {
      vec3 c = texture2D(map, vUv).rgb;
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float star = smoothstep(0.17, 0.34, lum) * (1.0 - smoothstep(0.34, 0.40, lum));   // HQ: only small stars (cloud pixels are bright, never twinkle)
      vec2 cell = floor(vUv * uTex / 2.5);
      float ph = hash21(cell);
      float tw = 0.80 + 0.30 * sin(uTime * (0.7 + ph * 1.8) + ph * 40.0);
      c *= mix(1.0, tw * 1.30, star);
      gl_FragColor = vec4(c, 1.0);

#include <colorspace_fragment>
    }`,

  cloud: /* glsl */`
    precision highp float; uniform sampler2D map; uniform float uTime, uPhase; varying vec2 vUv;
    void main() {
      vec4 t = texture2D(map, vUv);
      float breathe = 0.975 + 0.025 * sin(uTime * 0.32 + uPhase);
      float sheen = 0.99 + 0.035 * sin(uTime * 0.45 + vUv.x * 7.0 + uPhase);
      gl_FragColor = vec4(t.rgb * sheen, t.a * breathe);

#include <colorspace_fragment>
    }`,

  lake: /* glsl */`
    precision highp float; uniform sampler2D map; uniform float uTime, uZoom; uniform vec4 uRect; varying vec2 vUv;
    void main() {
      float artY = uRect.y + vUv.y * uRect.w;
      float artX = uRect.x + vUv.x * uRect.z;
      float rip = sin(artY * 0.40 + uTime * 1.15) * 0.62 + sin(artY * 0.17 - uTime * 0.75 + artX * 0.004) * 0.38;
      vec2 uv = vUv + vec2(rip * 1.15 / uRect.z, 0.0);
      vec3 c = texture2D(map, uv).rgb;
      float gl1 = pow(max(sin(artY * 1.30 + uTime * 1.7 + sin(artX * 0.055 + uTime * 0.5) * 1.7), 0.0), 10.0);
      float gl2 = pow(max(sin(artY * 0.58 - uTime * 1.05 + artX * 0.040), 0.0), 15.0);
      c += vec3(0.34, 0.50, 0.86) * (gl1 * 0.05 + gl2 * 0.04);
      // 가운데 빛길의 잔물결 반짝임
      float px = (artX - 1988.0) / 150.0;
      float py = (artY - 748.0) / 105.0;
      float path = exp(-px * px) * exp(-py * py * 0.55);
      float shimmer = 0.55 + 0.45 * sin(uTime * 1.5 + artY * 0.12 + sin(artX * 0.08 + uTime) * 1.2);
      c += vec3(0.32, 0.50, 0.84) * path * shimmer * 0.045;
      gl_FragColor = vec4(c, 1.0);

#include <colorspace_fragment>
    }`,

  meadow: /* glsl */`
    precision highp float; uniform sampler2D map; uniform float uTime; uniform vec4 uRect; varying vec2 vUv;
    ${hashFn}
    void main() {
      float artY = uRect.y + vUv.y * uRect.w;
      float artX = uRect.x + vUv.x * uRect.z;
      float dep = clamp((artY - 848.0) / 520.0, 0.0, 1.0);
      float sway = sin(artY * 0.052 + uTime * 1.1 + artX * 0.017) + 0.6 * sin(artX * 0.028 - artY * 0.021 + uTime * 0.85);
      vec2 uv = vUv + vec2(sway * 1.7 * dep / uRect.z, 0.0);
      vec4 t = texture2D(map, uv);
      float lum = dot(t.rgb, vec3(0.2126, 0.7152, 0.0722));
      float fl = smoothstep(0.40, 0.72, lum);
      vec2 cell = floor(vUv * vec2(uRect.z, uRect.w) / 7.0);
      float ph = hash21(cell);
      float tw = 0.80 + 0.30 * (0.5 + 0.5 * sin(uTime * (0.85 + ph * 1.5) + ph * 50.0));
      vec3 c = t.rgb * mix(1.0, tw, fl);
      c += vec3(0.30, 0.48, 0.46) * fl * 0.05 * (tw - 0.8);
      gl_FragColor = vec4(c, t.a);

#include <colorspace_fragment>
    }`,

  dais: /* glsl */`
    precision highp float; uniform sampler2D map; uniform float uTime; uniform vec4 uRect; varying vec2 vUv;
    void main() {
      vec4 t = texture2D(map, vUv);
      float lum = dot(t.rgb, vec3(0.2126, 0.7152, 0.0722));
      float rune = smoothstep(0.16, 0.52, lum);
      float pulse = 0.70 + 0.30 * sin(uTime * 1.45 + vUv.x * 3.0);
      vec3 c = t.rgb + t.rgb * rune * (pulse - 0.70) * 1.5;
      float artY = uRect.y + vUv.y * uRect.w;
      float artX = uRect.x + vUv.x * uRect.z;
      float dx = (artX - 1971.5) / 86.0, dy = (artY - 878.0) / 27.0;
      float halo = exp(-(dx * dx + dy * dy) * 1.25);
      c += vec3(0.95, 0.55, 0.27) * halo * (0.045 + 0.045 * sin(uTime * 1.2));
      gl_FragColor = vec4(c, t.a);

#include <colorspace_fragment>
    }`,
};

/* ------------------------------------------------------------ particles */
const P_VERT = /* glsl */`
attribute float aSize; attribute float aPhase; attribute float aSpeed; attribute float aBright; attribute float aK;
uniform float uTime, uZoom, uCamX, uCamY, uWC, uOrb; uniform vec2 uView;
varying float vA;
void main() {
  float span = 310.0;
  float cyc = fract(aPhase + uTime * aSpeed);
  float y = position.y + span * 0.45 - cyc * span;
  float x = position.x + sin(uTime * 0.45 + aPhase * 23.0) * 9.0;
  float fade = smoothstep(0.0, 0.10, cyc) * smoothstep(1.0, 0.78, cyc);
  float tw = 0.62 + 0.38 * sin(uTime * (1.4 + aPhase * 2.6) + aPhase * 40.0);
  vA = fade * tw * aBright;
  float sx = (x - uWC - (uCamX - uWC) * aK + uOrb * aK) * uZoom;
  float sy = (uCamY - y) * uZoom;
  gl_Position = vec4(sx / (uView.x * 0.5), sy / (uView.y * 0.5), 0.0, 1.0);
  gl_PointSize = max(1.6, aSize * uZoom * (0.85 + 0.55 * fade));
}`;
const P_FRAG = /* glsl */`
precision highp float; varying float vA; uniform vec3 uColor;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  float a = pow(max(1.0 - d, 0.0), 2.0);
  gl_FragColor = vec4(uColor * (1.0 + 0.6 * a), a * vA);
#include <colorspace_fragment>
}`;

/* ------------------------------------------------------------ app */
async function boot() {
  const loadFill = $('#ldFill');
  const meta = await (await fetch('./assets/layers.json')).json();
  const { W: WW, H: AH, x0: X0, wc: WC } = meta;
  const DAIS_CX = X0 + 349.5;

  const canvas = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));   // HQ: iPhone DPR3 full-res canvas (was capped at 2)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;

  const bgScene = new THREE.Scene();
  const bgCam = new THREE.Camera();
  const charScene = new THREE.Scene();

  const texLoader = new THREE.TextureLoader();
  const ORDER = ['sky', 'cloudL', 'cloudR', 'mtn_far', 'mtn_near', 'lake', 'meadow', 'banks', 'dais'];
  const total = ORDER.length + 1;
  let done = 0;
  const tick = () => { done++; loadFill.style.width = Math.round((done / total) * 100) + '%'; };

  const U = {
    uTime: { value: 0 },
    uView: { value: new THREE.Vector2(1, 1) },
    uCamX: { value: WC }, uCamY: { value: 690 }, uWC: { value: WC }, uZoom: { value: 1 },
  };

  const quad = (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    g.setIndex([0, 2, 1, 2, 3, 1]);
    return g;
  })();

  const layerObjs = [];
  for (let i = 0; i < ORDER.length; i++) {
    const name = ORDER[i];
    const L = meta.layers[name];
    const tex = await texLoader.loadAsync('./assets/' + L.file);
    tex.flipY = false;
    tex.colorSpace = L.name === 'sky' ? THREE.SRGBColorSpace : THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tick();

    const type = name === 'cloudL' || name === 'cloudR' ? 'cloud'
      : name === 'sky' ? 'sky' : name === 'lake' ? 'lake'
        : name === 'meadow' ? 'meadow' : name === 'dais' ? 'dais' : 'plain';
    const uni = {
      map: { value: tex },
      uTime: U.uTime, uView: U.uView, uCamX: U.uCamX, uCamY: U.uCamY, uWC: U.uWC, uZoom: U.uZoom,
      uRect: { value: new THREE.Vector4(L.rect[0], L.rect[1], L.rect[2], L.rect[3]) },
      uK: { value: L.k },
      uPar: { value: 0 },
      uTex: { value: new THREE.Vector2(L.rect[2], L.rect[3]) },
      uPhase: { value: i * 1.7 },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: LAYER_VERT, fragmentShader: FRAG[type], uniforms: uni,
      transparent: !L.opaque, depthTest: false, depthWrite: false,
    });
    const mesh = new THREE.Mesh(quad, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = i;
    bgScene.add(mesh);
    layerObjs.push({ name, L, uni, mat });
  }

  /* ── 빛 입자 ── */
  const motes = await (await fetch('./motes.json')).json().catch(() => null);
  const moteList = motes || [];
  const P = [];
  for (const m of moteList) {
    const size = clamp(m.r * 1.9, 3.0, 11.0);
    const bright = clamp((m.b - 80) / 150, 0.35, 1.0);
    // 원화 속 제자리 + 넓은 호숫가에도 고르게
    P.push({ x: X0 + m.x, y: m.y, size, bright });
    for (const off of [-1512, 1512]) P.push({ x: X0 + m.x + off + (Math.random() - 0.5) * 60, y: m.y + (Math.random() - 0.5) * 40, size: size * 0.9, bright: bright * 0.9 });
    if (Math.random() < 0.5) for (const off of [-2960, 2960]) P.push({ x: X0 + m.x + off, y: m.y + (Math.random() - 0.5) * 60, size: size * 0.8, bright: bright * 0.8 });
  }
  const NG = P.length;
  const pGeo = new THREE.BufferGeometry();
  const aPos = new Float32Array(NG * 3), aSize = new Float32Array(NG), aPhase = new Float32Array(NG), aSpeed = new Float32Array(NG), aBright = new Float32Array(NG), aK = new Float32Array(NG);
  for (let i = 0; i < NG; i++) {
    const p = P[i];
    aPos[i * 3] = p.x; aPos[i * 3 + 1] = p.y; aPos[i * 3 + 2] = 0;
    aSize[i] = p.size; aBright[i] = p.bright;
    aPhase[i] = Math.random(); aSpeed[i] = 0.030 + Math.random() * 0.045; aK[i] = 0.52;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  pGeo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  pGeo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
  pGeo.setAttribute('aBright', new THREE.BufferAttribute(aBright, 1));
  pGeo.setAttribute('aK', new THREE.BufferAttribute(aK, 1));
  const pMat = new THREE.ShaderMaterial({
    vertexShader: P_VERT, fragmentShader: P_FRAG,
    uniforms: {
      uTime: U.uTime, uView: U.uView, uCamX: U.uCamX, uCamY: U.uCamY, uWC: U.uWC, uZoom: U.uZoom,
      uOrb: { value: 0 },
      uColor: { value: new THREE.Vector3(0.72, 0.86, 1.0) },
    },
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  points.renderOrder = 40;
  bgScene.add(points);

  /* ── 캐릭터 (입체 3D) ── */
  const traveler = new Traveler();
  await traveler.ready;   // 리깅 GLB(Nook 캐릭터) 로드
  tick();

  /* ── 상태 ── */
  const st = {
    charX: WC, charY: 878, camX: WC, camY: 690,
    zoomBase: 1, zoomUser: 1, zoom: 1,
    yaw: Math.PI, targetYaw: Math.PI, manualYaw: false,
    orbit: 0, orbitTarget: 0, tilt: 0, panOrbit: 0,
    walk: 0, phase: 0, time: 0,
    vw: 1, vh: 1,
    joyX: 0, joyY: 0, keys: { x: 0, y: 0 },
  };

  function computeZoomBase() {
    if (st.vw >= st.vh) st.zoomBase = Math.min(st.vh / 615, st.vw / 1080);
    else st.zoomBase = Math.max(st.vw / 760, st.vh / 1340);
  }
  const minZoomUser = () => Math.max(0.62, (st.vh / AH) / st.zoomBase, (st.vw / WW) / st.zoomBase);
  function resize() {
    st.vw = window.innerWidth; st.vh = window.innerHeight;
    renderer.setSize(st.vw, st.vh, false);
    canvas.style.width = st.vw + 'px'; canvas.style.height = st.vh + 'px';
    U.uView.value.set(st.vw, st.vh);
    computeZoomBase();
    st.zoomUser = clamp(st.zoomUser, Math.max(0.62, (st.vh / AH) / st.zoomBase, (st.vw / WW) / st.zoomBase), 2.6);
  }
  window.addEventListener('resize', resize);
  resize();

  const yminAt = (x) => {
    const w = clamp((248 - Math.abs(x - DAIS_CX)) / 46, 0, 1);
    return 862 + (838 - 862) * w;
  };
  const YMAX = 1118;
  // 땅 일체화: 풀밭(meadow)·둑(banks)·단상(dais)은 하나의 땅덩어리다.
  // 카메라가 캐릭터를 1:1(k=1)로 따라가고, 지형 레이어 셋도 모두 같은 k(=1)로 움직인다.
  // (이전에는 단상 위에서 k=0.78, 풀밭에서 1.0으로 달라져 땅과 돌이 서로 다른 속도로 미끄러졌다.)
  const GROUND_K = 1.0;
  const kOf = () => GROUND_K;

  /* ── 입력: 조이스틱 ── */
  const joyZone = $('#joyZone'), joy = $('#joy'), knob = $('#joyKnob');
  let joyId = null;
  const setKnob = (dx, dy) => { knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; };
  const joyFromEvent = (e) => {
    const r = joy.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const max = r.width / 2 - 8;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    setKnob(dx, dy);
    st.joyX = clamp(dx / max, -1, 1);
    st.joyY = clamp(-dy / max, -1, 1);
  };
  joyZone.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    joyId = e.pointerId; joyZone.setPointerCapture?.(joyId);
    joy.classList.add('on'); joyZone.classList.add('active');
    joyFromEvent(e);
  });
  joyZone.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) { e.preventDefault(); joyFromEvent(e); } });
  const joyEnd = (e) => { if (e.pointerId === joyId) { joyId = null; joy.classList.remove('on'); joyZone.classList.remove('active'); setKnob(0, 0); st.joyX = 0; st.joyY = 0; } };
  joyZone.addEventListener('pointerup', joyEnd);
  joyZone.addEventListener('pointercancel', joyEnd);
  joyZone.addEventListener('lostpointercapture', joyEnd);

  /* ── 입력: 화면 드래그(월드·시점 회전) · 핀치(확대) ──
   * 끄는 방향으로 장면이 따라 움직이고(배경 레이어는 시차 k 만큼 다른 속도로 흐름),
   * 여행자는 그 회전에 맞춰 몸을 돌린다. pointerdown 은 화면 어디서든(조이스틱·버튼 제외),
   * move/up 은 window 에서 받아 캡처가 풀려도 끊기지 않게 한다. */
  const ORBIT_RATE = 0.0105;   // rad / px
  const ORBIT_K = 423;         // 1 rad 회전에 배경이 흐르는 art px (k=1 레이어 기준) — π 회전에 1330px
  const TURN_MAX = Math.PI * 1.04;
  const TILT_RATE = 1.35;      // art px / px — 위로 ~300px 밀면 하늘 끝(art top)까지 올려다본다
  const pts = new Map();
  let pinchStart = 0, zoomStart = 1, dragId = null, moved = 0;
  const dragStart = (e) => {
    if (e.target && e.target.closest && e.target.closest('#joyZone, .dock-btn')) return;
    if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) {
      dragId = e.pointerId; moved = 0;
      try { canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y); zoomStart = st.zoomUser; dragId = null;
    }
  };
  const dragMove = (e) => {
    if (!pts.has(e.pointerId)) return;
    const p = pts.get(e.pointerId);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2 && pinchStart > 0) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 10) st.zoomUser = clamp(zoomStart * (d / pinchStart), minZoomUser(), 2.6);
    } else if (pts.size === 1 && e.pointerId === dragId) {
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 3) {
        st.orbitTarget += dx * ORBIT_RATE;          // 좌우: 오른쪽으로 끌면 장면이 오른쪽으로 돌며 따라 온다
        st.tilt = clamp(st.tilt + dy * TILT_RATE, -420, 160);   // 상하: 위로 밀면 하늘로 시선, 아래로 당기면 아래로
        hideHint();
      }
    }
  };
  const ptrEnd = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinchStart = 0;
    if (e.pointerId === dragId) dragId = null;
  };
  window.addEventListener('pointerdown', dragStart, { passive: true });
  window.addEventListener('pointermove', dragMove, { passive: true });
  window.addEventListener('pointerup', ptrEnd, { passive: true });
  window.addEventListener('pointercancel', ptrEnd, { passive: true });
  window.addEventListener('blur', () => { pts.clear(); dragId = null; pinchStart = 0; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    st.zoomUser = clamp(st.zoomUser * Math.exp(-e.deltaY * 0.0012), minZoomUser(), 2.6);
    hideHint();
  }, { passive: false });

  /* 키보드 */
  const keysDown = new Set();
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) { keysDown.add(k); e.preventDefault(); }
    if (k === 'q') st.orbitTarget -= 0.14;
    if (k === 'e') st.orbitTarget += 0.14;
  });
  window.addEventListener('keyup', (e) => keysDown.delete(e.key.toLowerCase()));

  /* ── UI 칩 ── */
  const hint = $('#hint');
  let hintTimer = null;
  function hideHint() { hint.classList.add('dim'); if (!hintTimer) hintTimer = setTimeout(() => hint.classList.add('off'), 2600); }
  hint.addEventListener('click', () => { hint.classList.add('off'); });
  setTimeout(() => hint.classList.add('dim'), 9000);
  $('#btnCenter').addEventListener('click', () => {
    st.charX = WC; st.charY = 878; st.targetYaw = Math.PI; st.manualYaw = false; st.zoomUser = 1;
    st.orbitTarget = 0; st.tilt = 0;
  });
  $('#btnView').addEventListener('click', () => {
    st.zoomUser = 1; st.orbitTarget = 0; st.tilt = 0; st.targetYaw = Math.PI; st.manualYaw = false;
  });

  /* ── 메인 루프 ── */
  let last = performance.now();
  let first = true;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    st.time += dt;
    U.uTime.value = st.time;

    // 이동 입력
    let ix = st.joyX, iy = st.joyY;
    let kx = 0, ky = 0;
    if (keysDown.has('arrowleft') || keysDown.has('a')) kx -= 1;
    if (keysDown.has('arrowright') || keysDown.has('d')) kx += 1;
    if (keysDown.has('arrowup') || keysDown.has('w')) ky += 1;
    if (keysDown.has('arrowdown') || keysDown.has('s')) ky -= 1;
    ix += kx; iy += ky;
    let mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; mag = 1; }
    if (mag > 0.06) {
      const SPD = 108;
      st.charX = clamp(st.charX + ix * SPD * dt, WC - 1290, WC + 1290);
      const ymin = yminAt(st.charX);
      st.charY = clamp(st.charY - iy * SPD * 0.62 * dt, ymin, YMAX);
      st.manualYaw = false;
      st.targetYaw = Math.atan2(ix, -iy);
      // 걸으면 시점이 캐릭터 뒤로 천천히 돌아온다
      st.orbitTarget *= Math.max(0, 1 - dt * 2.4);
      st.tilt *= Math.max(0, 1 - dt * 2.4);
      if (Math.abs(st.orbitTarget) < 0.003) st.orbitTarget = 0;
      hideHint();
    }
    // 걷기 강도
    const targetWalk = mag > 0.06 ? clamp(mag * 1.05, 0, 1) : 0;
    st.walk = lerp(st.walk, targetWalk, Math.min(1, dt * 9));
    if (st.walk > 0.02) st.phase += dt * (5.2 + 3.6 * st.walk) * Math.max(0.45, st.walk);

    // 방향(360°) 부드럽게
    if (!st.manualYaw) {
      let d = st.targetYaw - st.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      st.yaw += d * Math.min(1, dt * 10);
    }

    // 줌 · 카메라
    st.zoom = st.zoomBase * st.zoomUser;
    const zoom = st.zoom;
    const halfW = st.vw * 0.5 / zoom, halfH = st.vh * 0.5 / zoom;
    const k = kOf(st.charX, st.charY);
    // 시점 회전 — 끌면 캐릭터는 단상 위에서 축이 되어 돌고, 배경 레이어가 시차 k 만큼 다른 속도로 흘러 '월드가 돈다'.
    // 카메라는 캐릭터를 따라가되(단상·캐릭터 고정), 배경만 궤도만큼(최대 ±1330 art px) 넓게 흐른다.
    st.orbitTarget = clamp(st.orbitTarget, -TURN_MAX, TURN_MAX);
    st.orbit = lerp(st.orbit, st.orbitTarget, Math.min(1, dt * 11));
    let camTx = WC + (st.charX - WC) / k;
    if (2 * halfW >= WW) camTx = WC; else camTx = clamp(camTx, halfW, WW - halfW);
    const avail = Math.max(0, Math.min(camTx - halfW, WW - halfW - camTx) * 0.95);
    st.panOrbit = clamp(st.orbit * ORBIT_K, -avail, avail);    // 오른쪽으로 끌면(orbit+) 배경이 오른쪽으로 따라 온다
    let camTy = st.charY - 0.30 * st.vh / zoom;
    if (2 * halfH >= AH) camTy = AH / 2; else camTy = clamp(camTy, halfH + 2, AH - halfH - 2);
    camTy = clamp(camTy + st.tilt, Math.min(halfH, AH - halfH), Math.max(halfH, AH - halfH));
    st.camX = lerp(st.camX, camTx, Math.min(1, dt * 12));
    st.camY = lerp(st.camY, camTy, Math.min(1, dt * 8.0));

    U.uCamX.value = st.camX; U.uCamY.value = st.camY; U.uZoom.value = zoom;

    // 구름은 아주 천천히 흐르며 스스로도 살짝 밀려 흐른다
    // 배경 레이어: 구름의 느린 흐름 + 드래그 궤도(시차). 둑·단상도 풀밭과 같은 k(=1)로 궤도를 함께 탄다.
    for (const lo of layerObjs) {
      let par = 0;
      if (lo.name === 'cloudL') par = lo.L.driftAmp * Math.sin(st.time * 0.05 + 0.4) + 8.0 * Math.sin(st.time * 0.11);
      else if (lo.name === 'cloudR') par = lo.L.driftAmp * Math.sin(st.time * 0.043 + 1.7) + 9.0 * Math.sin(st.time * 0.09 + 1.0);
      if (lo.name === 'cloudL' || lo.name === 'cloudR') par += clamp(st.panOrbit * 0.034, -42, 42);
      else par += st.panOrbit * lo.L.k;
      lo.uni.uPar.value = par;
    }
    pMat.uniforms.uOrb.value = st.panOrbit;

    // 캐릭터 화면 위치
    const sx = (st.charX - WC - (st.camX - WC) * k) * zoom + st.vw * 0.5;
    const sy = (st.charY - st.camY) * zoom + st.vh * 0.5;
    const depthScale = 1 + (st.charY - 878) * 0.00085;
    const charPx = 160 * depthScale * zoom;
    const onDais = clamp((905 - st.charY) / 30, 0, 1) * clamp((290 - Math.abs(st.charX - DAIS_CX)) / 40, 0, 1);

    traveler.update(dt, {
      time: st.time, walk: st.walk, phase: st.phase, yaw: st.yaw + st.orbit, onDais, zoom,
    });
    traveler.place(sx, sy, charPx, st.vw, st.vh);

    // 그리기: 배경 레이어 → (깊이 비우고) 입체 캐릭터
    renderer.setViewport(0, 0, st.vw, st.vh);
    renderer.setScissorTest(false);
    renderer.autoClear = true;
    renderer.setClearColor(0x050a1c, 1);
    renderer.clear(true, true, true);
    renderer.render(bgScene, bgCam);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(traveler.scene, traveler.cam);

    if (first) {
      first = false;
      loadFill.classList.add('done');
      $('#loader').classList.add('off');
      document.body.classList.remove('loading');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* 테스트·검증용 핸들 */
  window.__nook = {
    st, meta, kOf, yminAt, layerObjs, bgScene, traveler,
    step(dt) { st.time += dt; }, // (외부에서 상태 조작용)
    setView(x, y, zoomU, yaw) {
      if (x != null) st.charX = x; if (y != null) st.charY = y;
      if (zoomU != null) st.zoomUser = zoomU; if (yaw != null) { st.yaw = yaw; st.targetYaw = yaw; st.manualYaw = true; }
      st.camX = WC + (st.charX - WC) / kOf(st.charX, st.charY); st.camY = st.charY - 0.30 * st.vh / (st.zoomBase * st.zoomUser);
      st.orbit = st.orbitTarget = 0; st.tilt = 0;
    },
    orbitTo(v) { st.orbitTarget = v; st.orbit = v; },
  };
}

boot().catch((err) => {
  console.error(err);
  const l = document.getElementById('loader');
  if (l) { l.classList.remove('off'); const sub = l.querySelector('.ld-sub'); if (sub) sub.textContent = '불러오지 못했어요'; }
});
