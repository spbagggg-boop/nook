/* Nook 3D · 스키닝 GLB 캐릭터 (인형 캐릭터 nook_doll_moves.glb · NookRig 23본 · Greet/Idle/Walk)
 *   — 실제 뼈대 + Greet/Idle/Walk 클립을 THREE.AnimationMixer 로 재생하고,
 *     같은 3패스(뒷면/깊이/앞면) 셰이더를 SkinnedMesh 로 입힌다.
 *   — 인형 캐릭터는 자기 아틀라스(날개·얼굴·허니블론드 헤어 포함)를 GLB 안에 그대로 갖고 있어서 그것을 쓴다.
 *     이전 판초 캐릭터(nook_char_moves.glb)만 예전 경로(고정 아틀라스 + 2D 얼굴 데칼)를 탄다. */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { buildFaceDecal } from './face.js';
import { buildHair, HAIR_NAMES } from './hair.js';

export const CHAR_HEIGHT = 1.38;           // petite — 넓은 밤 초원이 아득해 보이도록 작게
export const CHAR_FACE_Y = 1.115;          // 얼굴 클로즈업 시 카메라 목표 높이(월드) — 0.8m에서 머리끝까지 담기게
export const CHAR_BODY_Y = 0.82;           // 기본 시선 목표(가슴께)

/** 임계 감쇠 스프링 — 뻣뻣한 스냅 없이 부드럽게 따라간다 */
class Spring {
  constructor(v, k = 140, c = 19) { this.v = v; this.vel = 0; this.target = v; this.k = k; this.c = c; }
  step(dt) {
    const a = (this.target - this.v) * this.k - this.vel * this.c;
    this.vel += a * dt;
    this.v += this.vel * dt;
    return this.v;
  }
  snap(v) { this.v = v; this.vel = 0; this.target = v; }
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const arch = (u, p = 1) => Math.pow(Math.sin(Math.PI * clamp01(u)), p);

/** 한 번짜리 제스처 7종 — u(0..1) → 목표 자세 */
function gesturePose(name, u) {
  const p = { bob: 0, tiltX: 0, tiltZ: 0, sy: 1, sx: 1, spin: 0, jump: 0 };
  const e = arch(u, 0.75);
  switch (name) {
    case 'wave': {                       // 반가워요 — 좌우로 두 번 살랑 + 통통
      p.tiltZ = Math.sin(u * Math.PI * 4) * 0.17 * e;
      p.jump = Math.abs(Math.sin(u * Math.PI * 3)) * 0.06 * e;
      p.bob = Math.sin(u * Math.PI * 4 + 0.6) * 0.015 * e;
      p.tiltX = -0.03 * e;
      break;
    }
    case 'bounce': {                     // 통통 세 번
      const b = Math.abs(Math.sin(u * Math.PI * 3));
      p.jump = b * 0.30 * (1 - 0.25 * u);
      p.sy = 1 - 0.07 * Math.pow(1 - b, 3) * e;
      p.sx = 1 + 0.05 * Math.pow(1 - b, 3) * e;
      p.tiltZ = Math.sin(u * Math.PI * 6) * 0.035 * e;
      break;
    }
    case 'bow': {                        // 정중히 고개 숙여 인사
      p.tiltX = 0.46 * arch(u, 1.5);
      p.jump = -0.01 * arch(u, 2);
      p.sy = 1 - 0.015 * arch(u, 2);
      break;
    }
    case 'spin': {                       // 한 바퀴 빙글
      p.spin = Math.PI * 2 * easeInOut(clamp01(u));
      p.jump = 0.09 * arch(u, 1.1);
      p.tiltZ = Math.sin(u * Math.PI * 2) * 0.05 * e;
      break;
    }
    case 'jump': {                       // 웅크렸다 폴짝
      if (u < 0.2) {
        const a = u / 0.2;
        p.sy = 1 - 0.10 * Math.sin(a * Math.PI * 0.5);
        p.sx = 1 + 0.06 * Math.sin(a * Math.PI * 0.5);
        p.tiltX = 0.08 * a;
      } else if (u < 0.74) {
        const a = (u - 0.2) / 0.54;
        p.jump = 0.62 * Math.sin(Math.PI * a);
        p.sy = 1 + 0.05 * Math.sin(Math.PI * a);
        p.sx = 1 - 0.03 * Math.sin(Math.PI * a);
        p.tiltX = 0.08 * (1 - a) - 0.06 * Math.sin(Math.PI * a);
        p.tiltZ = Math.sin(a * Math.PI * 2) * 0.03;
      } else {
        const a = (u - 0.74) / 0.26;
        const land = Math.sin(Math.PI * a);
        p.sy = 1 - 0.10 * land;
        p.sx = 1 + 0.07 * land;
        p.tiltX = 0.05 * land;
      }
      break;
    }
    case 'happy': {                      // 신나서 통통 + 좌우 흔들
      const b = Math.abs(Math.sin(u * Math.PI * 4));
      p.jump = b * 0.20 * e;
      p.tiltZ = Math.sin(u * Math.PI * 6) * 0.12 * e;
      p.tiltX = -0.04 * e;
      p.sy = 1 + 0.02 * b * e;
      break;
    }
    case 'sad': {                        // 시무룩 — 천천히 앞으로 숙고 가라앉음
      p.tiltX = 0.26 * arch(u, 1.4);
      p.tiltZ = -0.07 * arch(u, 1.2);
      p.jump = -0.02 * arch(u, 2);
      p.sy = 1 - 0.035 * arch(u, 1.6);
      p.sx = 1 + 0.015 * arch(u, 1.6);
      break;
    }
  }
  return p;
}

export const GESTURE_IDS = ['wave', 'bounce', 'bow', 'spin', 'jump', 'happy', 'sad'];
const GESTURE_DUR = { wave: 1.7, bounce: 1.35, bow: 1.7, spin: 1.25, jump: 1.55, happy: 1.65, sad: 2.2 };

/** TRELLIS GLB에는 NORMAL이 없고 UV 이음매마다 정점이 갈라져 있어, 위치를 용접(0.5mm)해 면적가중 부드러운 법선을 계산한다. */
function computeWeldedNormals(geo) {
  const pos = geo.attributes.position, idx = geo.index;
  const triCount = Math.floor((idx ? idx.count : pos.count) / 3);
  const keys = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    keys[i] = Math.round(pos.getX(i) * 2000) + ',' + Math.round(pos.getY(i) * 2000) + ',' + Math.round(pos.getZ(i) * 2000);
  }
  const acc = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
    ab.subVectors(b, a); ac.subVectors(c, a); n.crossVectors(ab, ac);
    for (const i of [i0, i1, i2]) {
      const k = keys[i]; let v = acc.get(k);
      if (!v) { v = [0, 0, 0]; acc.set(k, v); }
      v[0] += n.x; v[1] += n.y; v[2] += n.z;
    }
  }
  const nor = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = acc.get(keys[i]); const l = Math.hypot(v[0], v[1], v[2]) || 1;
    nor[i * 3] = v[0] / l; nor[i * 3 + 1] = v[1] / l; nor[i * 3 + 2] = v[2] / l;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
}

/** 얼굴 데칼을 실제 스켈레톤에 묶는다 — 데칼 곡면의 각 정점이 가장 가까운 얼굴 앞면 메시 정점의
 *  JOINTS_0/WEIGHTS_0 을 그대로 물려받아 SkinnedMesh 로 바인딩한다(같은 뼈·같은 가중치 → 머리가 움직여도 얼굴 표면에 붙어 있다). */
function skinDecalToSkeleton(decalMesh, srcGeom, skeleton) {
  const dg = decalMesh.geometry;
  const pos = srcGeom.attributes.position, si = srcGeom.attributes.skinIndex, sw = srcGeom.attributes.skinWeight;
  if (!si || !sw) return null;
  dg.computeBoundingBox();
  const bb = dg.boundingBox;
  const cand = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (x >= bb.min.x - 0.05 && x <= bb.max.x + 0.05 && y >= bb.min.y - 0.05 && y <= bb.max.y + 0.05 && z > 0.0) cand.push(i);
  }
  if (!cand.length) return null;
  const dp = dg.attributes.position, n = dp.count;
  const wi = new Uint16Array(n * 4), ww = new Float32Array(n * 4), nearIdx = new Uint16Array(n);
  for (let k = 0; k < n; k++) {
    const x = dp.getX(k), y = dp.getY(k), z = dp.getZ(k);
    let best = -1, bd = 1e9;
    for (let c = 0; c < cand.length; c++) {
      const i = cand[c];
      const dx = pos.getX(i) - x, dy = pos.getY(i) - y, dz = pos.getZ(i) - z;
      const d = dx * dx + dy * dy + dz * dz * 0.25;
      if (d < bd) { bd = d; best = i; }
    }
    wi[k * 4] = si.getX(best); wi[k * 4 + 1] = si.getY(best); wi[k * 4 + 2] = si.getZ(best); wi[k * 4 + 3] = si.getW(best);
    ww[k * 4] = sw.getX(best); ww[k * 4 + 1] = sw.getY(best); ww[k * 4 + 2] = sw.getZ(best); ww[k * 4 + 3] = sw.getW(best);
    nearIdx[k] = best;
  }
  dg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(wi, 4));
  dg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(ww, 4));
  const sm = new THREE.SkinnedMesh(dg, decalMesh.material);
  sm.name = decalMesh.name;
  sm.renderOrder = decalMesh.renderOrder;
  sm.frustumCulled = false;
  sm.matrixAutoUpdate = false;
  sm.bind(skeleton, new THREE.Matrix4());
  return { mesh: sm, faceVerts: cand.length, verts: n, nearIdx };
}

/** GLB 머리카락 정점 마스크 — 아틀라스 텍스처 색(아이보리 크림)으로 머리 정점을 골라 aHair(0/1) 를 만든다 (스타일 1~7 은 GLB 머리를 discard). */
function computeHairMask(geo, atlasImg) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const cv = document.createElement('canvas'); cv.width = atlasImg.width; cv.height = atlasImg.height;
  const cx = cv.getContext('2d'); cx.drawImage(atlasImg, 0, 0);
  const dat = cx.getImageData(0, 0, cv.width, cv.height).data;
  const W = cv.width, H = cv.height;
  const arr = new Float32Array(pos.count);
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0.245) continue;
    const u = uv.getX(i), v = uv.getY(i);
    const px = Math.max(0, Math.min(W - 1, Math.round(u * (W - 1))));
    const py = Math.max(0, Math.min(H - 1, Math.round(v * (H - 1))));
    const o = (py * W + px) * 4;
    const r = dat[o], g = dat[o + 1], b = dat[o + 2];
    const lum = 0.3 * r + 0.6 * g + 0.1 * b;
    if (r > 120 && lum > 110 && (r - g) < 20 && (r - b) < 36) { arr[i] = 1; n++; }
  }
  geo.setAttribute('aHair', new THREE.BufferAttribute(arr, 1));
  return { hairVerts: n, verts: pos.count };
}

export class Character {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'nook-traveler';
    this.anim = new THREE.Group();      // 절차적 모션(발치 피벗)
    this.root.add(this.anim);

    this.uniforms = {
      uTime: { value: 0 },
      uRimColor: { value: new THREE.Color('#8fc4ff') },   // 달빛·빛나는 구름의 청은빛 (실루엣 위쪽)
      uAmberColor: { value: new THREE.Color('#ffb166') }, // 단상의 호박빛 (실루엣 아래쪽)
      uRimStrength: { value: 0.82 },
      uMove: { value: 0 },
      uHairAlt: { value: 0 },     // 1이면 GLB 머리 정점을 버리고 절차 헤어(1~7)를 보여준다
    };
    this.hairIdx = 0;
    this.hairGroup = null;
    // 스켈레톤·클립 상태 (nook_char_moves.glb: Idle · Walk · Greet)
    this.mixer = null;
    this.clips = {};
    this.idleAction = null;
    this.walkAction = null;
    this.greetAction = null;
    this.clip = null;
    this.skeleton = null;
    this.skinned = false;
    this.boneRest = {};          // { name: { q: Quaternion, p: Vector3 } } — 정지 자세 비교용
    this.boneRefs = {};          // { name: Bone }
    this.animWeight = 0;         // Walk 클립 가중치 0..1 (이동 속도 연동)
    this.greetActive = false;    // Greet 1회 재생 중
    this.greetWeight = 0;        // Greet 가중치 0..1 (끝나면 0 → Idle 복귀)
    this.greetT = 0;
    this.greetDur = 0;
    this.greetCount = 0;
    this.actionTime = 0;         // Walk 클립 재생 시간(0..duration)
    this.actionTimeScale = 1;    // 0.8~1.6배
    this.idleTime = 0;
    this.holdWalkT = null;       // 검증용: 숫자면 Walk 클립을 그 시각에 고정해 캡처(평소 null)
    // 반투명 수치 — 몸통은 살짝 비치고(0.86), 실루엣 테두리는 프레넬로 1.0까지 또렷해지며 달빛·호박빛으로 빛난다
    this.translucent = {
      // 4차 "클레이·유령 질감 제거" — 물감으로 그린 듯 반듯한 색면: 몸통은 거의 불투명(0.97),
      // 실루엣에만 아주 옅은 달빛·호박빛 림. (검증 API 호환 위해 키는 유지)
      bodyAlpha: 0.97, backAlpha: 0.30,
      rimBoost: 0.52, softBoost: 0.07,
      backRimBoost: 0.16, backSoftBoost: 0.012,
      rimColor: '#ffe4b4', amberColor: '#ffcf98', amberMix: 0.9,
      fresPow: 2.4, alphaPow: 2.9, edgeGain: 0.62,
      ghostRim: 0.25, ghostAlphaDrop: 0.02, ghostFresDrop: 0.0, ghostEdge: 0.08, ghostVeil: 0.045, ghostVeilAmber: 0.5,
      frontDepthWrite: false, backDepthWrite: false,
      frontDepthFunc: 'equal', frontTransparent: true, backTransparent: true,
      renderOrderBack: 1, renderOrderDepth: 2, renderOrderFront: 3, renderOrderDecal: 4,
      passes: 3,
    };
    // 셰이더 유니폼(재컴파일 없이 런하면 조절 가능) — 앞/뒷면 패스 별도
    const T = this.translucent;
    this.matU = {
      front: { uBodyAlpha: { value: T.bodyAlpha }, uRimBoost: { value: T.rimBoost }, uSoftBoost: { value: T.softBoost } },
      back: { uBodyAlpha: { value: T.backAlpha }, uRimBoost: { value: T.backRimBoost }, uSoftBoost: { value: T.backSoftBoost } },
    };
    this.sharedU = {
      uFresPow: { value: T.fresPow }, uAlphaPow: { value: T.alphaPow },
      uEdgeGain: { value: T.edgeGain }, uAmberMix: { value: T.amberMix },
      uGhost: { value: 0 }, uGhostRim: { value: T.ghostRim }, uGhostAlphaDrop: { value: T.ghostAlphaDrop },
      uGhostFresDrop: { value: T.ghostFresDrop }, uGhostEdge: { value: T.ghostEdge },
      uGhostVeil: { value: T.ghostVeil }, uGhostVeilAmber: { value: T.ghostVeilAmber },
    };
    this.sp = {
      bob: new Spring(0, 150, 19),
      tiltX: new Spring(0, 120, 17),
      tiltZ: new Spring(0, 110, 16),
      sy: new Spring(1, 170, 21),
      sx: new Spring(1, 170, 21),
    };
    this.walkSpring = new Spring(0, 70, 13);
    this.walk = 0;
    this._lastStepIdx = 0;
    this.steps = 0;
    this.gesture = null;
    this.gestureT = 0;
    this.spinAngle = 0;
    this.time = 0;
    this.info = null;
    this.material = null;
  }

  /** GLB 로드 → 바운딩박스 정렬(발끝 y=0, 정면 +Z 확인) → 프레넬 셰이더 */
  async load(url, onProgress) {
    const loader = new GLTFLoader();
    const gltf = await new Promise((res, rej) => loader.load(url, res, (e) => {
      if (onProgress && e.total) onProgress(e.loaded / e.total);
    }, rej));
    const model = gltf.scene;
    // 예전 판초 캐릭터(nook_char_moves.glb)만 고정 아틀라스 덮어쓰기 + 2D 얼굴 데칼을 쓴다.
    // 인형 캐릭터(nook_doll_moves.glb)는 GLB에 든 자기 아틀라스(atlas_patched)를 그대로 쓰고, 얼굴은 텍스처에 이미 있다.
    const legacy = /nook_char_moves\.glb(\?|$)/.test(url);
    let meshes = 0, triangles = 0, vertices = 0, computedNormals = false, weldedRecomputed = false;
    const targets = [];
    model.traverse((o) => { if (o.isMesh) targets.push(o); });
    let embeddedMap = null;
    for (const o of targets) { if (!embeddedMap && o.material && o.material.map) embeddedMap = o.material.map; }
    const T = this.translucent;
    // 아틀라스: 이전 캐릭터는 얼굴 UV 섬만 아이보리로 재도장한 PNG로 덮어쓰고, 인형은 GLB 자체 텍스처를 쓴다
    const texLoader = new THREE.TextureLoader();
    const atlasTex = legacy ? await texLoader.loadAsync('assets/nook_outfit10_atlas_fixed.png') : embeddedMap;
    if (atlasTex) {
      atlasTex.flipY = false;
      atlasTex.colorSpace = THREE.SRGBColorSpace;
      atlasTex.anisotropy = 8;
      atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
      atlasTex.magFilter = THREE.LinearFilter;
    }
    this.atlasTex = atlasTex;
    for (const o of targets) {
      meshes++;
      const g = o.geometry;
      vertices += g.attributes.position ? g.attributes.position.count : 0;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
      // 이전 정적 GLB와 같은 매끄러운 물감 음영을 유지하려고 용접 부드러운 법선을 다시 계산한다
      // (Blender가 내보낸 NORMAL은 UV 이음매에서 하드 엣지가 생겨 있다). 리그·가중치는 그대로 둔다.
      computeWeldedNormals(g); computedNormals = true; weldedRecomputed = true;
      if (o.isSkinnedMesh) { this.skinned = true; this.skeleton = o.skeleton; }
      if (!g.attributes.aHair) this.hairInfo = computeHairMask(g, atlasTex.image);
      const map = atlasTex;
      // ── 앞면 패스: 반투명(0.86) + 실루엣 Fresnel 달빛/호박빛 ──
      const matFront = new THREE.MeshStandardMaterial({
        map, color: new THREE.Color('#ffffff'),
        roughness: 1.0, metalness: 0.0, envMapIntensity: 0.20,
        emissive: new THREE.Color('#1c0e12'), emissiveIntensity: 0.10,   // 아주 옅은 따뜻한 속빛 (푸른 회색 클레이 느낌 제거)
        transparent: true, opacity: 1.0, depthWrite: false, depthFunc: THREE.EqualDepth, side: THREE.FrontSide,
      });
      matFront.onBeforeCompile = (shader) => this._injectShader(shader, { u: this.matU.front });
      matFront.customProgramCacheKey = () => 'nook-trellis-painted-v6-front';
      o.material = matFront;
      o.frustumCulled = false;
      o.renderOrder = T.renderOrderFront;
      this.material = matFront;

      // ── 깊이 프리패스(색 없음): 앞면 중 가장 가까운 면의 깊이만 먼저 기록 ──
      //    → 반투명 앞면이 내부 면(머리카락 안쪽 고리 등)과 겹쳐 반짝이거나 순서로 깨지는 것을 막는다(한 겹으로 깔끔)
      const matDepth = new THREE.MeshBasicMaterial({
        colorWrite: false, depthWrite: true, depthTest: true, side: THREE.FrontSide,
        transparent: true, opacity: 1.0,
      });
      matDepth.onBeforeCompile = (shader) => { this._injectSway(shader); this._injectHairDiscard(shader); };
      matDepth.customProgramCacheKey = () => 'nook-trellis-depth-v4-skinned';
      const depthMesh = o.isSkinnedMesh ? new THREE.SkinnedMesh(g, matDepth) : new THREE.Mesh(g, matDepth);
      if (o.isSkinnedMesh) depthMesh.bind(o.skeleton, o.bindMatrix);
      depthMesh.name = 'nook-depth-prepass';
      depthMesh.frustumCulled = false;
      depthMesh.renderOrder = T.renderOrderDepth;
      o.add(depthMesh);

      // ── 뒷면 패스: 같은 지오메트리의 안쪽 면을 먼저(renderOrder 1) 은은하게 그려 유령/정령 같은 겹침 ──
      const matBack = new THREE.MeshStandardMaterial({
        map, color: new THREE.Color('#ffffff'),
        roughness: 0.9, metalness: 0.0, envMapIntensity: 0.25,
        emissive: new THREE.Color('#000000'), emissiveIntensity: 0.0,
        transparent: true, opacity: 1.0, depthWrite: T.backDepthWrite, side: THREE.BackSide,
      });
      matBack.onBeforeCompile = (shader) => this._injectShader(shader, { u: this.matU.back });
      matBack.customProgramCacheKey = () => 'nook-trellis-painted-v6-back';
      const backMesh = o.isSkinnedMesh ? new THREE.SkinnedMesh(g, matBack) : new THREE.Mesh(g, matBack);
      if (o.isSkinnedMesh) backMesh.bind(o.skeleton, o.bindMatrix);
      backMesh.name = 'nook-back-shell';
      backMesh.frustumCulled = false;
      backMesh.renderOrder = T.renderOrderBack;
      o.add(backMesh);
      if (o.isSkinnedMesh) this.mainSkinned = o;
    }

    // 정렬: GLB 원본은 y ∈ [-0.496, 0.500], 정면은 +Z(4면 프로브로 확인)
    const rawBox = new THREE.Box3().setFromObject(model);
    const size = rawBox.getSize(new THREE.Vector3());
    const scale = CHAR_HEIGHT / size.y;
    const feetOffset = -rawBox.min.y * scale;
    model.scale.setScalar(scale);
    model.position.set(0, feetOffset, 0);
    // 중심 x/z 미세 보정
    const ctr = rawBox.getCenter(new THREE.Vector3());
    model.position.x -= ctr.x * scale;
    model.position.z -= ctr.z * scale;
    this.model = model;
    this.anim.add(model);

    // ── 얼굴 데칼 레이어(이전 판초 캐릭터 전용): 1024px 얼굴 그림(assets/nook_face.png)을 얼굴 앞면 곡면 패치에 얹는다 ──
    //    인형 캐릭터는 얼굴(큰 갈색 눈·진한 속눈썹·주근깨·발그레 볼)이 GLB 아틀라스에 들어 있어 데칼을 얹지 않는다.
    let faceTex = null, decal = null, decalSkin = null;
    if (legacy) {
      faceTex = await texLoader.loadAsync('assets/nook_face.png');
      faceTex.flipY = false;                       // glTF UV 관례 (v=0 = 이미지 위)
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceTex.anisotropy = 8;
      faceTex.generateMipmaps = true;
      faceTex.minFilter = THREE.LinearMipmapLinearFilter;
      faceTex.magFilter = THREE.LinearFilter;
      decal = buildFaceDecal(this.uniforms);
      decal.mat.map = faceTex;
      decal.mat.needsUpdate = true;
      model.updateMatrixWorld(true);
      if (this.skinned && this.mainSkinned) {
        // 얼굴 정점의 스킨 가중치를 그대로 물려받은 SkinnedMesh → Head/Neck 뼈가 움직여도 얼굴 표면에 정확히 붙는다
        decalSkin = skinDecalToSkeleton(decal.mesh, this.mainSkinned.geometry, this.skeleton);
        if (decalSkin) { decal.mesh = decalSkin.mesh; decal.skinned = true; this.decalNear = decalSkin.nearIdx; }
        else model.add(decal.mesh);
      } else model.add(decal.mesh);
      if (decalSkin) model.add(decal.mesh);
    }
    this.decal = decal;

    // ── 리그: 스켈레톤·본 이름·정지 자세 기록 + Walk 클립 AnimationMixer ──
    let boneNames = [], clipNames = [], clipInfo = null;
    if (this.skinned && this.skeleton) {
      boneNames = this.skeleton.bones.map((b) => b.name);
      for (const b of this.skeleton.bones) {
        this.boneRest[b.name] = { q: b.quaternion.clone(), p: b.position.clone() };
        this.boneRefs[b.name] = b;
      }
      clipNames = (gltf.animations || []).map((c) => c.name);
      const findClip = (n) => (gltf.animations || []).find((c) => c.name === n) || null;
      const idleClip = findClip('Idle') || findClip('Walk');      // 정지 = Idle 루프
      const walkClip = findClip('Walk') || findClip('Walk.001');  // 이동 = Walk 루프 (Walk.001 중복은 무시)
      const greetClip = findClip('Greet');                        // 인사 = Greet 1회
      this.clips = { idle: idleClip, walk: walkClip, greet: greetClip };
      this.mixer = new THREE.AnimationMixer(model);
      if (idleClip) {
        this.idleAction = this.mixer.clipAction(idleClip);
        this.idleAction.setLoop(THREE.LoopRepeat, Infinity);
        this.idleAction.timeScale = 1;
        this.idleAction.play();
      }
      if (walkClip) {
        this.clip = walkClip;
        this.walkAction = this.mixer.clipAction(walkClip);
        this.walkAction.setLoop(THREE.LoopRepeat, Infinity);
        this.walkAction.clampWhenFinished = false;
        this.walkAction.setEffectiveWeight(0);     // 정지 = 0 (Idle 이 몸을 맡는다)
        this.walkAction.timeScale = 1;
        this.walkAction.play();
      }
      if (greetClip) {
        this.greetAction = this.mixer.clipAction(greetClip);
        this.greetAction.setLoop(THREE.LoopOnce, 1);
        this.greetAction.clampWhenFinished = true;
        this.greetAction.enabled = true;
        this.greetDur = greetClip.duration;
        this.mixer.addEventListener('finished', (e) => { if (e.action === this.greetAction) this.greetActive = false; });
      }
      clipInfo = {
        walk: walkClip ? { name: walkClip.name, duration: +walkClip.duration.toFixed(3), tracks: walkClip.tracks.length, keys: walkClip.tracks.reduce((mx, t) => Math.max(mx, t.times.length), 0), loop: 'repeat' } : null,
        idle: idleClip ? { name: idleClip.name, duration: +idleClip.duration.toFixed(3), keys: idleClip.tracks.reduce((mx, t) => Math.max(mx, t.times.length), 0), loop: 'repeat' } : null,
        greet: greetClip ? { name: greetClip.name, duration: +greetClip.duration.toFixed(3), keys: greetClip.tracks.reduce((mx, t) => Math.max(mx, t.times.length), 0), loop: 'once→idle' } : null,
        source: 'THREE.AnimationMixer', ignored: clipNames.filter((n) => n === 'Walk.001'),
      };
    }

    // ── 절차 헤어 그룹 (스타일 1~7 때 GLB 머리를 discard 하고 이 머리를 보여준다) — Head 뼈에 붙여 머리를 따라간다 ──
    this.hairGroup = new THREE.Group();
    this.hairGroup.name = 'nook-hair-alt';
    this.hairGroup.position.set(0, 0.362, 0);
    model.add(this.hairGroup);
    model.updateMatrixWorld(true);
    const headBone = this.boneRefs['Head'];
    if (headBone) headBone.attach(this.hairGroup);
    this.hairGroupParent = this.hairGroup.parent ? this.hairGroup.parent.name : null;
    this.setHair(0);

    // 정면 방향(+Z)이 맞는지: 얼굴 정면 텍스처(눈 점)가 +Z 반구 정점에 있는지 간단 확인
    // (프로브 결과: +Z 카메라에서 눈·얼굴이 보이고 -Z 카메라에서 뒷머리·등 별장식이 보임 → yaw 보정 0)
    const box = new THREE.Box3().setFromObject(this.root);
    this.info = {
      file: url.split('/').pop(),
      meshes, triangles: Math.round(triangles), vertices, computedNormals,
      rawSize: [+size.x.toFixed(4), +size.y.toFixed(4), +size.z.toFixed(4)],
      rawMinY: +rawBox.min.y.toFixed(4),
      scale: +scale.toFixed(4),
      height: +(size.y * scale).toFixed(4),
      feetOffset: +feetOffset.toFixed(4),
      frontYawFix: 0,
      front: '+Z (눈·얼굴이 +Z에서 보임, 등 별장식은 -Z)',
      box: { min: box.min.toArray().map((v) => +v.toFixed(3)), max: box.max.toArray().map((v) => +v.toFixed(3)) },
      atlas: legacy ? 'assets/nook_outfit10_atlas_fixed.png' : 'embedded GLB baseColor texture (atlas_patched)',
      translucent: { ...this.translucent, passes: 3 },
      faceDecal: decal ? {
        ...decal.info, textureSize: faceTex.image ? [faceTex.image.width, faceTex.image.height] : null,
        skinned: !!decalSkin, skinBound: !!decalSkin, faceVerts: decalSkin ? decalSkin.faceVerts : 0,
      } : { name: null, texture: null, skinned: false, skinBound: false, faceVerts: 0, note: 'none — 얼굴은 GLB 아틀라스에 포함' },
      rig: {
        skinned: this.skinned, skeleton: this.skinned ? 'NookRig' : null, bones: boneNames.length, boneNames,
        clips: clipNames, clip: clipInfo, normals: weldedRecomputed ? 'welded-recomputed' : 'source',
        passes: 'front+back+depth = 3 SkinnedMesh (same skeleton)',
        decal: decalSkin ? `SkinnedMesh · ${decalSkin.faceVerts} face verts weight-copied` : (legacy ? 'plain mesh' : 'none (doll face in GLB atlas)'),
        hairAlt: `attached to ${this.hairGroupParent || 'model'}`,
      },
      hairMask: { ...(this.hairInfo || {}), styles: HAIR_NAMES, alt: 'procedural-3d-hair (1..7)' },
    };
    return this.info;
  }

  /** 머리 8종 교체 — 0 = GLB 실제 헤어(단발), 1~7 = 절차 3D 헤어 */
  setHair(i) {
    i = ((Math.round(i) % 8) + 8) % 8;
    this.hairIdx = i;
    while (this.hairGroup.children.length) {
      const c = this.hairGroup.children.pop();
      c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    }
    if (i === 0) {
      this.uniforms.uHairAlt.value = 0;
    } else {
      this.uniforms.uHairAlt.value = 1;
      const h = buildHair(i);
      h.group.scale.set(0.93 * 0.985, 0.93 * 1.035, 0.93 * 1.02);
      this.hairGroup.add(h.group);
    }
    return { hairIdx: i, name: HAIR_NAMES[i] };
  }

  /** 모든 패스 공용: 밤바람 정점 흔들림 (앞면·깊이 프리패스·뒷면·데칼이 똑같이 움직여야 어긋나지 않는다).
   *  걷기는 실제 스켈레톤(AnimationMixer)이 움직인다 — 여기서는 <begin_vertex> 뒤에 바람 흔들림만 넣고
   *  three 의 <skinning_vertex> 가 같은 뼈로 스킨한다(앞·뒤·깊이 패스 모두 같은 SkinnedMesh 스켈레톤). */
  _injectSway(shader) {
    shader.uniforms.uTime = this.uniforms.uTime;
    shader.uniforms.uMove = this.uniforms.uMove;
    shader.uniforms.uHairAlt = this.uniforms.uHairAlt;
    shader.vertexShader = ('uniform float uTime;\nuniform float uMove;\nattribute float aHair;\nvarying float vLocalY;\nvarying float vHair;\n' + shader.vertexShader)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n       vHair = aHair;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
       vLocalY = position.y;   // 실루엣 아래쪽(망토 끝·다리)에 호박빛 림을 주기 위한 로컬 높이
       // 치트키 #4 — 옷자락·머리카락이 밤바람에 아주 살짝 흔들림 (위쪽일수록 크게)
       float hf = smoothstep(-0.2, 0.5, transformed.y);
       float swA = 0.0042 + 0.0095 * uMove;
       transformed.x += sin(uTime * 1.35 + transformed.y * 4.2) * swA * hf;
       transformed.z += cos(uTime * 1.05 + transformed.y * 3.4) * swA * 0.62 * hf;`);
  }

  _injectHairDiscard(shader) {
    shader.uniforms.uHairAlt = this.uniforms.uHairAlt;
    shader.fragmentShader = 'uniform float uHairAlt;\nvarying float vHair;\n' + shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\n       if (uHairAlt > 0.5 && vHair > 0.5) discard;');
  }

  _injectShader(shader, cfg = {}) {
    const u = cfg.u || this.matU.front;
    shader.uniforms.uRimColor = this.uniforms.uRimColor;
    shader.uniforms.uAmberColor = this.uniforms.uAmberColor;
    shader.uniforms.uBodyAlpha = u.uBodyAlpha;
    shader.uniforms.uRimBoost = u.uRimBoost;
    shader.uniforms.uSoftBoost = u.uSoftBoost;
    for (const k in this.sharedU) shader.uniforms[k] = this.sharedU[k];
    this._injectSway(shader);
    this._injectHairDiscard(shader);
    shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform vec3 uAmberColor;\nuniform float uTime;\nvarying float vLocalY;\n' +
      'uniform float uBodyAlpha;\nuniform float uRimBoost;\nuniform float uSoftBoost;\n' +
      'uniform float uFresPow;\nuniform float uAlphaPow;\nuniform float uEdgeGain;\nuniform float uAmberMix;\n' +
      'uniform float uGhost;\nuniform float uGhostRim;\nuniform float uGhostAlphaDrop;\nuniform float uGhostFresDrop;\n' +
      'uniform float uGhostEdge;\nuniform float uGhostVeil;\nuniform float uGhostVeilAmber;\n'
      + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{
         // ── 4차: 클레이/유령 셰이딩 제거 — 물감으로 그린 셀·키아트풍 셰이딩 ──
         vec3 vn = normalize(normal);
         vec3 vv = normalize(vViewPosition);
         float ndv = clamp(dot(vn, vv), 0.0, 1.0);
         // 밤 호수 원화의 빛 — 머리 위에서 내려오는 푸른 달빛(살짝 카메라 쪽), 부드러운 두 단 명암
         vec3 Ldir = normalize(vec3(-0.22, 0.74, 0.30));
         float nl = dot(vn, Ldir);
         float lit = smoothstep(-0.40, 0.42, nl);
         float hi = smoothstep(0.22, 0.90, nl);
         vec3 base = diffuseColor.rgb;
         // 살짝 물감 채도 (맵이 회색빛으로 죽지 않게)
         float bl = dot(base, vec3(0.299, 0.587, 0.114));
         base = mix(vec3(bl), base, mix(1.26, 1.05, smoothstep(0.55, 0.9, bl)));
         // 검붉은 망토 (SKY5 원화 색): 어두운 푸른빛 옷감을 버건디로 물들인다
         {
           float bl2 = max(base.b, 0.004) / max(base.r, 0.003);
           float navy = smoothstep(1.18, 1.65, bl2) * smoothstep(0.42, 0.10, bl);
           vec3 burg = vec3(0.58, 0.11, 0.09) * (0.42 + 1.5 * bl);
           base = mix(base, burg, navy * 0.95);
         }
         vec3 shadowTint = vec3(0.42, 0.46, 0.70);      // 깊은 남빛 그림자
         vec3 warmTint = vec3(1.04, 1.08, 1.14);        // 달빛·구름이 비추는 푸른 옅은 면
         vec3 col = base * mix(shadowTint, vec3(1.0), lit);
         col = mix(col, base * warmTint, hi * 0.45 * lit);
         // 아주 옅은 붓결 입자 (손그림 종이 느낌)
         float grain = fract(sin(dot(floor(gl_FragCoord.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453);
         col *= 0.985 + 0.03 * grain;
         // 옅은 외곽선 — 실루엣 가장자리에 부드러운 따뜻한 먹선
         float lineK = smoothstep(0.22, 0.03, ndv);
         col = mix(col, vec3(0.07, 0.08, 0.19), lineK * 0.60);
         // 아주 은은한 달빛(위)·호박빛(아래) 림
         float fres = pow(1.0 - ndv, max(1.15, uFresPow - uGhostFresDrop * uGhost));
         float soft = pow(1.0 - ndv, 1.2);
         float amberN = smoothstep(0.16, -0.70, vn.y);
         float amberH = smoothstep(0.18, -0.04, vLocalY);
         float amberW = max(amberN, amberH * 0.85) * uAmberMix;
         vec3 rimCol = mix(uRimColor, uAmberColor, amberW);
         float flick = 0.90 + 0.10 * sin(uTime * 1.6 + vn.y * 3.0 + vn.x * 2.0);
         float rimK = uRimBoost * (1.0 + uGhostRim * uGhost);
         float softK = uSoftBoost * (1.0 + 2.5 * uGhost);
         col += rimCol * (fres * rimK + soft * softK) * flick;
         col += mix(uRimColor, uAmberColor, amberW * uGhostVeilAmber) * (uGhostVeil * uGhost) * (0.4 + 0.6 * soft);
         outgoingLight = col;
       }
       #include <opaque_fragment>
       // 실루엣(프레넬)으로 갈수록 불투명·발광 테두리, 안쪽은 몸통 알파(0.97)로 거의 불투명
       float nookFres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), uAlphaPow);
       float bodyA = max(0.55, uBodyAlpha - uGhostAlphaDrop * uGhost);
       gl_FragColor.a = clamp(mix(bodyA, 1.0, clamp(nookFres * uEdgeGain * (1.0 + uGhostEdge * uGhost), 0.0, 1.0)), 0.0, 1.0);`
    );
  }

  /** 카메라 거리 → 유령 질감 강도(0=근접 클로즈업, 1=기본/와이드). main 이 매 프레임 cam.dist 로 호출 */
  setGhost(k) { this.sharedU.uGhost.value = Math.max(0, Math.min(1, k)); return this.sharedU.uGhost.value; }

  /** 런타임 반투명/프레넬 미세 조율 (검증·튜닝용) */
  setTranslucent(p = {}) {
    const T = this.translucent;
    const map = { bodyAlpha: 'front', rimBoost: 'front', softBoost: 'front', backAlpha: 'back', backRimBoost: 'back', backSoftBoost: 'back' };
    for (const k in map) {
      if (p[k] != null) { T[k] = +p[k]; this.matU[map[k]][{ bodyAlpha: 'uBodyAlpha', rimBoost: 'uRimBoost', softBoost: 'uSoftBoost', backAlpha: 'uBodyAlpha', backRimBoost: 'uRimBoost', backSoftBoost: 'uSoftBoost' }[k]].value = +p[k]; }
    }
    if (p.fresPow != null) { T.fresPow = +p.fresPow; this.sharedU.uFresPow.value = +p.fresPow; }
    if (p.alphaPow != null) { T.alphaPow = +p.alphaPow; this.sharedU.uAlphaPow.value = +p.alphaPow; }
    if (p.edgeGain != null) { T.edgeGain = +p.edgeGain; this.sharedU.uEdgeGain.value = +p.edgeGain; }
    if (p.amberMix != null) { T.amberMix = +p.amberMix; this.sharedU.uAmberMix.value = +p.amberMix; }
    if (p.rimColor) { T.rimColor = p.rimColor; this.uniforms.uRimColor.value.set(p.rimColor); }
    if (p.amberColor) { T.amberColor = p.amberColor; this.uniforms.uAmberColor.value.set(p.amberColor); }
    const gm = { ghostRim: 'uGhostRim', ghostAlphaDrop: 'uGhostAlphaDrop', ghostFresDrop: 'uGhostFresDrop', ghostEdge: 'uGhostEdge', ghostVeil: 'uGhostVeil', ghostVeilAmber: 'uGhostVeilAmber' };
    for (const k in gm) if (p[k] != null) { T[k] = +p[k]; this.sharedU[gm[k]].value = +p[k]; }
    return { ...T };
  }

  /** 인사 — Greet 클립 1회 재생(끝나면 Idle 로 복귀) */
  greet() {
    if (!this.greetAction) return false;
    this.greetAction.reset();
    this.greetAction.setEffectiveWeight(0);
    this.greetAction.play();
    this.greetActive = true; this.greetT = 0; this.greetCount++;
    this.gesture = null; this.gestureT = 0;
    return true;
  }

  /** 제스처 재생 (idle은 play(null)) — 'wave'(인사 칩)는 실제 Greet 클립, 나머지 6종은 절차 모션 */
  play(id) {
    if (!id || id === 'idle') { this.gesture = null; this.gestureT = 0; if (this.greetActive) this.greetActive = false; return; }
    if (id === 'wave' && this.greetAction) { this.greet(); return; }
    if (!GESTURE_DUR[id]) return;
    this.gesture = id;
    this.gestureT = 0;
  }

  /** 걷기 양(0..1) — main에서 속도로 계산해 넘긴다 */
  setWalk(v) { this.walkSpring.target = clamp01(v); }

  update(dt, time) {
    this.time = time;
    this.uniforms.uTime.value = time;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      for (const k in this.sp) this.sp[k].step(h);
      this.walkSpring.step(h);
    }
    this.walk = clamp01(this.walkSpring.v);
    this.uniforms.uMove.value = this.walk;

    // 제스처 타임라인
    let g = null, gu = 0;
    if (this.gesture) {
      this.gestureT += dt;
      const dur = GESTURE_DUR[this.gesture];
      if (this.gestureT >= dur) { this.gesture = null; this.gestureT = 0; }
      else { gu = this.gestureT / dur; g = gesturePose(this.gesture, gu); }
    }

    // ── 걷기 = 실제 스켈레톤 Walk 클립 (THREE.AnimationMixer · loop repeat) ──
    //  정지: Idle 루프(가중치 1) · 이동: Walk(가중치 animWeight, timeScale 0.8~1.6배 속도 연동) · 인사: Greet 1회 → Idle 복귀
    if (this.mixer && this.holdWalkT != null) {
      // 검증용 고정 프레임 — Walk 클립의 그 시각 자세를 그대로 보여준다
      this.animWeight = 1; this.greetWeight = 0; this.greetActive = false; this.actionTimeScale = 1;
      if (this.idleAction) this.idleAction.setEffectiveWeight(0);
      if (this.walkAction) { this.walkAction.setEffectiveWeight(1); this.walkAction.timeScale = 0; this.walkAction.time = this.holdWalkT; }
      if (this.greetAction) this.greetAction.setEffectiveWeight(0);
      this.mixer.update(0);
      this.actionTime = this.holdWalkT;
    } else if (this.mixer) {
      const w = this.walk;
      this.animWeight += (w - this.animWeight) * (1 - Math.exp(-dt * 9));
      if (w <= 0 && this.animWeight < 0.002) this.animWeight = 0;
      if (this.greetActive) {
        this.greetT += dt;
        if (this.walk > 0.35) this.greetActive = false;         // 걷기 시작하면 인사 접기
        else if (this.greetT > this.greetDur + 0.05) this.greetActive = false; // 안전핀
      }
      const gwT = this.greetActive ? 1 : 0;
      this.greetWeight += (gwT - this.greetWeight) * (1 - Math.exp(-dt * (gwT ? 20 : 9)));
      if (!gwT && this.greetWeight < 0.002) {
        this.greetWeight = 0;
        if (this.greetAction && this.greetAction.isRunning()) this.greetAction.stop();
      }
      const base = 1 - this.greetWeight;                       // Idle + Walk 몫
      this.actionTimeScale = 0.8 + 0.8 * w;
      if (this.idleAction) { this.idleAction.setEffectiveWeight((1 - this.animWeight) * base); this.idleAction.timeScale = 1; }
      if (this.walkAction) { this.walkAction.setEffectiveWeight(this.animWeight * base); this.walkAction.timeScale = this.actionTimeScale; }
      if (this.greetAction) this.greetAction.setEffectiveWeight(this.greetWeight);
      this.mixer.update(dt);
      this.actionTime = this.walkAction ? this.walkAction.time : 0;
      this.idleTime = this.idleAction ? this.idleAction.time : 0;
      // 발소리: Walk 클립의 반주기(0.52s · 좌우 한 걸음씩)마다
      if (this.animWeight * base > 0.25) {
        const idx = Math.floor(this.actionTime / 0.52);
        if (idx !== this._lastStepIdx) { this._lastStepIdx = idx; this.steps++; }
      }
    }

    // 목표 자세 — 호흡·걷기는 클립(Idle/Walk)이 맡고, 여기는 제스처 6종의 절차 모션만 더한다
    let tBob = 0, tTiltX = 0, tTiltZ = 0, tSy = 1, tSx = 1;
    let jump = 0;
    let spinTarget = 0;
    if (g) {
      tBob += g.bob;
      tTiltX += g.tiltX;
      tTiltZ += g.tiltZ;
      tSy *= g.sy;
      tSx *= g.sx;
      jump = g.jump;
      spinTarget = g.spin;
    }

    if (this.gesture === 'spin') {
      // 빙글은 스프링 지연 없이 타임라인 그대로, 끝나면 2π→0으로 이어짐
      this.spinAngle = spinTarget;
      if (gu >= 1) this.spinAngle = 0;
    } else {
      // 다른 제스처에서 빙글 중이었다면 부드럽게 0으로
      this.spinAngle = spinTarget;
    }

    this.sp.bob.target = tBob;
    this.sp.tiltX.target = tTiltX;
    this.sp.tiltZ.target = tTiltZ;
    this.sp.sy.target = tSy;
    this.sp.sx.target = tSx;

    this.anim.position.y = this.sp.bob.v + jump;
    this.anim.rotation.x = this.sp.tiltX.v;
    this.anim.rotation.z = this.sp.tiltZ.v;
    this.anim.rotation.y = this.spinAngle;
    this.anim.scale.set(this.sp.sx.v, this.sp.sy.v, this.sp.sx.v);
  }

  /** 얼굴 데칼 정렬 실측 — 데칼 표본 정점과 그 밑의 얼굴 메시 정점을 둘 다 스킨된 월드 좌표로 계산해 거리(mm)를 잰다.
   *  정지 자세와 걷기 중 모두 같은 거리면 데칼이 얼굴에 붙어 있다는 증거. */
  decalProbe(samples = 64) {
    const dm = this.decal && this.decal.mesh, src = this.mainSkinned;
    if (!dm || !dm.isSkinnedMesh || !src || !this.decalNear) return null;
    const n = dm.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / samples));
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    let sum = 0, mx = 0, cnt = 0, cxs = 0, cys = 0, czs = 0;
    for (let k = 0; k < n; k += step) {
      dm.getVertexPosition(k, a).applyMatrix4(dm.matrixWorld);
      src.getVertexPosition(this.decalNear[k], b).applyMatrix4(src.matrixWorld);
      const d = a.distanceTo(b) * 1000;
      sum += d; mx = Math.max(mx, d); cnt++;
      cxs += a.x; cys += a.y; czs += a.z;
    }
    return { samples: cnt, meanMm: +(sum / cnt).toFixed(2), maxMm: +mx.toFixed(2), center: [+(cxs / cnt).toFixed(3), +(cys / cnt).toFixed(3), +(czs / cnt).toFixed(3)] };
  }

  /** 발끝이 엉덩이보다 캐릭터 정면(+Z·회전 반영)으로 얼마나 나와 있는지(m) — 좌우 반대 위상 검증용 */
  _footFwd() {
    const hips = this._bone('Hips'), fl = this._bone('Foot.L'), fr = this._bone('Foot.R');
    if (!hips || !fl || !fr) return null;
    const rp = this.root.position;
    const h = new THREE.Vector3(); hips.getWorldPosition(h);
    const l = new THREE.Vector3(); fl.getWorldPosition(l);
    const r = new THREE.Vector3(); fr.getWorldPosition(r);
    const yaw = this.root.rotation.y;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    return {
      L: +(((l.x - h.x) * fx + (l.z - h.z) * fz)).toFixed(4),
      R: +(((r.x - h.x) * fx + (r.z - h.z) * fz)).toFixed(4),
      dropL: +(l.y - rp.y).toFixed(4), dropR: +(r.y - rp.y).toFixed(4),
    };
  }

  _bone(name) { return this.boneRefs[name] || this.boneRefs[name.replace(/\./g, '')] || null; }

  _boneDeg(name) {
    const b = this._bone(name), r = this.boneRest[name] || this.boneRest[name.replace(/\./g, '')];
    if (!b || !r) return 0;
    const q = b.quaternion, rq = r.q;
    const dot = Math.abs(q.x * rq.x + q.y * rq.y + q.z * rq.z + q.w * rq.w);
    return +(2 * Math.acos(Math.min(1, dot)) * 180 / Math.PI).toFixed(1);
  }

  state() {
    const deg = {};
    for (const n of ['UpperLeg.L', 'UpperLeg.R', 'LowerLeg.L', 'LowerLeg.R', 'Foot.L', 'Foot.R', 'UpperArm.L', 'UpperArm.R', 'LowerArm.R', 'Hand.R', 'Cape.L', 'Cape.R', 'WingUpper.L', 'WingLower.L', 'WingUpper.R', 'WingLower.R', 'Head', 'Spine', 'Chest']) deg[n] = this._boneDeg(n);
    const fp = (n) => {
      const b = this._bone(n);
      if (!b) return null;
      b.getWorldPosition(_btmp);
      return [+_btmp.x.toFixed(3), +_btmp.y.toFixed(3), +_btmp.z.toFixed(3)];
    };
    const rig = this.mixer ? {
      skinned: this.skinned, bones: this.skeleton ? this.skeleton.bones.length : 0,
      clip: this.clip ? this.clip.name : null, duration: this.clip ? +this.clip.duration.toFixed(3) : null,
      time: +this.actionTime.toFixed(3), weight: +this.animWeight.toFixed(3), timeScale: +this.actionTimeScale.toFixed(3),
      idleTime: +this.idleTime.toFixed(3),
      greetActive: this.greetActive, greetWeight: +this.greetWeight.toFixed(3), greetT: +this.greetT.toFixed(3), greetDur: +this.greetDur.toFixed(3), greetCount: this.greetCount,
      deg, footL: fp('Foot.L'), footR: fp('Foot.R'), handL: fp('Hand.L'), handR: fp('Hand.R'),
      footFwd: this._footFwd(),
      decalSkinned: !!(this.decal && this.decal.skinned), hairParent: this.hairGroupParent,
    } : null;
    return {
      anim: this.gesture || 'idle',
      animT: +this.gestureT.toFixed(3),
      walk: +this.walk.toFixed(3),
      bob: +this.sp.bob.v.toFixed(4),
      tiltX: +this.sp.tiltX.v.toFixed(4),
      tiltZ: +this.sp.tiltZ.v.toFixed(4),
      spin: +this.spinAngle.toFixed(3),
      animY: +this.anim.position.y.toFixed(3),
      scaleY: +this.sp.sy.v.toFixed(3),
      steps: this.steps,
      // 실제 뼈 회전각(정지 자세 대비, 도) — 이전 절차 legSwing 자리를 대신한다
      legDegL: deg['UpperLeg.L'], legDegR: deg['UpperLeg.R'], armDegL: deg['UpperArm.L'], armDegR: deg['UpperArm.R'],
      rig,
      hairIdx: this.hairIdx,
      hair: HAIR_NAMES[this.hairIdx],
    };
  }
}

const _btmp = new THREE.Vector3();
