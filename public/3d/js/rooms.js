/* Nook 3D · 5개 오행 ASMR 충전실 — 문으로 들어가면 0.4초 페이드로 바뀌는 전용 공간
   목(숲바람) · 화(모닥불) · 토(대지 울림) · 금(싱잉볼) · 수(빗소리) — 각자 조명·입자·소품·소리를 가진다. */
import * as THREE from 'three';
import * as BufferGeometryUtils from '../vendor/jsm/utils/BufferGeometryUtils.js';
import { radialGlowTexture, softDotTexture, skyDomeMaterial, gradientTexture } from './env.js';
import { roundedBoxGeo, nonIndexed } from './world.js';

export const ROOM_INFO = {
  wood: { id: 'wood', el: '목', title: '목 · 숲바람', sub: '숲바람과 나뭇잎', color: '#7ff0b0', hex: 0x7ff0b0 },
  fire: { id: 'fire', el: '화', title: '화 · 모닥불', sub: '장작 타는 소리', color: '#ff9a68', hex: 0xff9a68 },
  earth: { id: 'earth', el: '토', title: '토 · 대지 울림', sub: '낮고 깊은 울림', color: '#f0c878', hex: 0xf0c878 },
  metal: { id: 'metal', el: '금', title: '금 · 싱잉볼', sub: '종소리와 잔향', color: '#f2ecd6', hex: 0xf2ecd6 },
  water: { id: 'water', el: '수', title: '수 · 빗소리', sub: '빗방울과 호숫물', color: '#8ad2ff', hex: 0x8ad2ff },
};

const OUT_GLSL = `#include <tonemapping_fragment>\n#include <colorspace_fragment>`;
const flat = (geo) => geo.rotateX(-Math.PI / 2);
/* 4차 "5개 방을 크게": 방 무대 전체를 ROOM_SCALE 배(가로 3배·높이 1.7배)로 키운다 — 바닥 지름 14.4m → 43.2m
   캐릭터·카메라는 scene 직속(스케일 없음), 소품·바닥·조명·입자는 stage 그룹 안에서 함께 커진다. */
export const ROOM_SCALE = 3.0;
export const ROOM_SCALE_Y = 1.7;
export const ROOM_FLOOR_RADIUS = 7.2 * ROOM_SCALE;     // 21.6m (지름 43.2m)
export const ROOM_WALK_RADIUS = 19.8;                   // 걸어 다닐 수 있는 반경 (가장자리 페이드 전)

/* 공용: 부드러운 입자(모드별 움직임) — 포자·불티·먼지·금가루 */
function makeMotes({ count, seed = 1, rMin = 1, rMax = 4, hMin = 0.1, hMax = 3, ox = 0, oz = 0, color = '#ffffff', color2 = null, size = 12, mode = 0, speed = 0.25 }) {
  const pos = new Float32Array(count * 3), sd = new Float32Array(count), col = new Float32Array(count * 3);
  let s = (seed * 7919 + 13) % 2147483647;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const c1 = new THREE.Color(color), c2 = color2 ? new THREE.Color(color2) : c1.clone();
  for (let i = 0; i < count; i++) {
    const r = rMin + Math.sqrt(rnd()) * (rMax - rMin), a = rnd() * Math.PI * 2;
    pos[i * 3] = ox + Math.cos(a) * r;
    pos[i * 3 + 1] = hMin + rnd() * (hMax - hMin);
    pos[i * 3 + 2] = oz + Math.sin(a) * r;
    sd[i] = rnd();
    const c = c1.clone().lerp(c2, rnd());
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uSize: { value: size }, uDpr: { value: 1 }, uMode: { value: mode }, uSpeed: { value: speed }, uHeight: { value: hMax },
    },
    vertexShader: `
      attribute float aSeed; attribute vec3 aColor;
      uniform float uTime, uSize, uDpr, uMode, uSpeed, uHeight;
      varying vec3 vCol; varying float vA;
      void main(){
        vec3 p = position; float sd = aSeed; float t = uTime; float sp = 0.45 + 0.85 * fract(sd * 7.31);
        if (uMode < 0.5) {            // 숲 포자 — 아주 느리게 떠오름
          p.y = mod(p.y + t * uSpeed * sp, uHeight) + 0.06;
          p.x += sin(t * 0.37 + sd * 21.0) * 0.35 + sin(t * 0.9 + sd * 5.0) * 0.10;
          p.z += cos(t * 0.31 + sd * 13.0) * 0.35;
          vA = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(t * (0.7 + sd * 1.2) + sd * 17.0), 1.6);
        } else if (uMode < 1.5) {     // 모닥불 불티 — 빠르게 위로, 깜빡
          p.y = mod(p.y + t * uSpeed * sp, uHeight) + 0.04;
          p.x += sin(t * 1.7 + sd * 31.0) * 0.13 + sin(t * 0.5 + sd * 9.0) * 0.22;
          p.z += cos(t * 1.3 + sd * 17.0) * 0.13;
          vA = pow(0.5 + 0.5 * sin(t * (3.0 + sd * 4.0) + sd * 40.0), 1.2) * (1.0 - clamp(p.y / uHeight, 0.0, 1.0) * 0.45);
        } else if (uMode < 2.5) {     // 대지 먼지 — 느리게 떠다님
          p.x += sin(t * 0.22 + sd * 17.0) * 0.55;
          p.y += sin(t * 0.33 + sd * 9.0) * 0.22;
          p.z += cos(t * 0.19 + sd * 23.0) * 0.55;
          vA = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(t * (0.5 + sd) + sd * 12.0), 2.0);
        } else {                      // 금가루 — 반짝이며 천천히 낙하
          p.y = mod(p.y - t * uSpeed * sp + 100.0, uHeight) + 0.05;
          p.x += sin(t * 0.4 + sd * 19.0) * 0.22;
          p.z += cos(t * 0.33 + sd * 11.0) * 0.22;
          vA = pow(max(0.0, sin(t * (1.1 + sd * 2.2) + sd * 33.0)), 3.0);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vCol = aColor;
        gl_PointSize = uSize * (0.5 + 0.95 * fract(sd * 3.3)) * uDpr * (5.0 / max(1.0, -mv.z));
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float d = length(c);
        float halo = smoothstep(0.5, 0.04, d);
        float core = smoothstep(0.2, 0.0, d);
        float a = (halo * 0.55 + core * 0.9) * vA;
        gl_FragColor = vec4(vCol * (halo * 0.9 + core * 1.1) * vA, a);
        ${OUT_GLSL}
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return { pts, mat };
}

/* 공용: 받침 단상(石臺) — 윗면이 정확히 y=0 (캐릭터 발끝) */
function addPedestal(scene, { color = '#46546a', rough = 0.6, metal = 0.05, accent = 0xffffff, env = 0.9, size = 0.60 }) {   // stage(×3) 안 → 월드 반경 ~1.8m
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(size, size * 1.08, 0.10, 48),
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: env })
  );
  pedestal.position.y = -0.05;
  scene.add(pedestal);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(size + 0.025, size + 0.075, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ring.position.y = 0.004;
  scene.add(ring);
  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(size * 0.62, size * 0.645, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ring2.position.y = 0.003;
  scene.add(ring2);
  return { pedestal, ring, ring2 };
}

function makeBeam(gradTex, color, w, h, opacity = 0.12) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: gradTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  return m;
}

function newRoom(id, backdrop, fog, envTex) {
  const info = ROOM_INFO[id];
  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.environmentIntensity = 0.65;
  if (fog) scene.fog = new THREE.Fog(fog[0], fog[1] * 2.7, fog[2] * 2.8);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(70, 40, 20),
    skyDomeMaterial({ ...backdrop, moonDir: new THREE.Vector3(0.25, 0.25, -1).normalize(), halo: backdrop.halo ?? 0.5 })
  );
  dome.material.depthWrite = false;
  dome.renderOrder = -10;
  scene.add(dome);
  const stage = new THREE.Group();
  stage.name = `room-stage-${id}`;
  stage.scale.set(ROOM_SCALE, ROOM_SCALE_Y, ROOM_SCALE);
  scene.add(stage);
  const updaters = [];
  const extras = { scene, stage, dome, info, updaters, add(fn) { updaters.push(fn); }, floorRadius: ROOM_FLOOR_RADIUS, walkRadius: ROOM_WALK_RADIUS };
  return extras;
}

export class RoomStage {
  constructor(envTex) {
    this.envTex = envTex;
    this.glowTex = radialGlowTexture(128);
    this.dotTex = softDotTexture(64);
    this.gradTex = gradientTexture([[0, 'rgba(255,255,255,0)'], [0.55, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,1)']]);
    this.mats = [];
    this.rooms = {
      wood: this._wood(),
      fire: this._fire(),
      earth: this._earth(),
      metal: this._metal(),
      water: this._water(),
    };
  }

  setDpr(dpr) {
    for (const m of this.mats) m.uniforms.uDpr.value = dpr;
  }

  update(id, time) {
    const r = this.rooms[id];
    if (!r) return;
    for (const fn of r.updaters) fn(time);
  }

  /* ───────────────────────── 목 · 숲바람 ───────────────────────── */
  _wood() {
    const R = newRoom('wood', { top: '#03140f', mid: '#0a3024', horizon: '#1b5c42', bottom: '#020c09', moonColor: '#b8ffd8', halo: 0.7 },
      [0x0a261d, 7, 30], this.envTex);
    const { scene, stage } = R;
    // 이끼 바닥
    const floorMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `
        varying vec3 vW; uniform float uTime;
        float hash21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
        float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float v=0.0,a=0.5; for(int k=0;k<4;k++){ v+=a*vnoise(p); p=p*2.07+3.1; a*=0.5; } return v; }
        void main(){
          vec2 p = vW.xz / 3.0; float r = length(p);
          float n1 = fbm(p*0.5), n2 = fbm(p*1.9+4.0);
          vec3 col = mix(vec3(0.018,0.055,0.040), vec3(0.045,0.125,0.086), smoothstep(0.3,0.72,n1));
          col = mix(col, vec3(0.085,0.22,0.15), smoothstep(0.55,0.85,n2)*0.5);
          // 나뭇잎 사이로 드는 달빛 얼룩
          float dapple = smoothstep(0.55, 0.8, vnoise(p*0.75 + vec2(sin(uTime*0.12)*0.3, 0.0)));
          col += vec3(0.05,0.14,0.10) * dapple * 0.55;
          col *= mix(1.0, 0.35, smoothstep(2.2, 6.4, r));
          gl_FragColor = vec4(col, 1.0);
          ${OUT_GLSL}
        }`,
    });
    const woodFloor = new THREE.Mesh(flat(new THREE.CircleGeometry(7.2, 72)), floorMat);
    woodFloor.position.y = -0.02 / ROOM_SCALE_Y;
    stage.add(woodFloor);
    R.add((t) => { floorMat.uniforms.uTime.value = t; });
    addPedestal(stage, { color: '#3d5a4c', rough: 0.85, accent: 0x8effc2, env: 0.6 });

    // 줄기 14그루 (합친 지오메트리 1메시)
    const trunkParts = [];
    let s = 99; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2 + rnd() * 0.32;
      const r = 3.0 + rnd() * 2.6;
      const h = 6.4 + rnd() * 3.4;
      const rb = 0.15 + rnd() * 0.17;
      const g = nonIndexed(new THREE.CylinderGeometry(rb * 0.68, rb, h, 7));
      g.translate(0, h / 2 - 0.1, 0);
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rnd() - 0.5) * 0.09, rnd() * 6.28, (rnd() - 0.5) * 0.09));
      m.setPosition(Math.cos(a) * r, 0, Math.sin(a) * r);
      g.applyMatrix4(m);
      trunkParts.push(g);
    }
    stage.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(trunkParts, false), new THREE.MeshStandardMaterial({ color: '#1b2f28', roughness: 0.95, envMapIntensity: 0.4 })));
    // 어두운 수관 덩어리
    const canopyParts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const r = 2.6 + (i % 3) * 0.9;
      const g = nonIndexed(new THREE.IcosahedronGeometry(1.5 + (i % 2) * 0.5, 0));
      g.scale(1.25, 0.55, 1.25);
      g.translate(Math.cos(a) * r, 5.6 + (i % 3) * 0.7, Math.sin(a) * r);
      canopyParts.push(g);
    }
    stage.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(canopyParts, false), new THREE.MeshStandardMaterial({ color: '#113327', roughness: 0.95, flatShading: true, envMapIntensity: 0.35 })));

    // 빛나는 잎·새싹 (가산 스프라이트)
    const sprites = [];
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2, r = 1.6 + rnd() * 3.4;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: i % 3 ? 0x9effc8 : 0xe6ffb8, transparent: true, opacity: 0.5 + rnd() * 0.3,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      }));
      sp.position.set(Math.cos(a) * r, 0.5 + rnd() * 2.4, Math.sin(a) * r);
      const sc = 0.35 + rnd() * 0.45;
      sp.scale.set(sc * 2, sc * 2, 1);
      sp.userData = { base: sp.material.opacity, ph: rnd() * 6.28, sc };
      stage.add(sp); sprites.push(sp);
    }
    R.add((t) => { for (const sp of sprites) { const k = Math.sin(t * 1.3 + sp.userData.ph); sp.material.opacity = sp.userData.base * (0.72 + 0.28 * k); sp.scale.setScalar(sp.userData.sc * 2 * (0.94 + 0.08 * k)); } });

    // 숲 사이 빛기둥 4개
    const beams = [];
    for (let i = 0; i < 4; i++) {
      const a = -0.7 + i * 0.55 + rnd() * 0.2;
      const r = 1.4 + rnd() * 1.9;
      const b = makeBeam(this.gradTex, 0xa8ffd0, 0.7 + rnd() * 0.55, 5.4, 0.10 + rnd() * 0.04);
      b.position.set(Math.cos(a) * r, 2.6, Math.sin(a) * r);
      b.rotation.y = a; b.rotation.z = 0.22;
      stage.add(b); beams.push({ b, base: b.material.opacity, ph: rnd() * 6 });
    }
    R.add((t) => { for (const q of beams) q.b.material.opacity = q.base * (0.75 + 0.25 * Math.sin(t * 0.5 + q.ph)); });

    // 포자 입자
    const motes = makeMotes({ count: 170, seed: 3, rMin: 0.9, rMax: 4.9, hMin: 0.2, hMax: 4.6, color: '#d6ffe4', color2: '#8fe8a8', size: 12, mode: 0, speed: 0.22 });
    stage.add(motes.pts); this.mats.push(motes.mat);
    R.add((t) => { motes.mat.uniforms.uTime.value = t; });

    stage.add(new THREE.HemisphereLight(0x8fe6c0, 0x0a1c14, 0.68));
    const key = new THREE.DirectionalLight(0xd6ffe6, 1.4); key.position.set(2.6, 5.0, 4.2); stage.add(key);
    const rim = new THREE.DirectionalLight(0x4fe09a, 1.3); rim.position.set(-3.0, 3.0, -4.2); stage.add(rim);
    R.id = 'wood';
    return R;
  }

  /* ───────────────────────── 화 · 모닥불 ───────────────────────── */
  _fire() {
    const R = newRoom('fire', { top: '#140503', mid: '#3a130a', horizon: '#7d2e12', bottom: '#100403', moonColor: '#ffc178', halo: 0.95 },
      [0x2a0e08, 7, 30], this.envTex);
    const { scene, stage } = R;
    const FX = 1.18, FZ = 0.56;
    const floorMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uFire: { value: new THREE.Vector2(FX, FZ) } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `
        varying vec3 vW; uniform float uTime; uniform vec2 uFire;
        float hash21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
        float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 p = vW.xz / 3.0; float r = length(p - uFire);
          float n = vnoise(p*1.1);
          vec3 col = mix(vec3(0.055,0.028,0.018), vec3(0.14,0.066,0.036), smoothstep(0.3,0.8,n));
          float glow = exp(-r*r*0.28) * (0.82 + 0.18*sin(uTime*9.0 + r*6.0));
          col += vec3(0.85, 0.34, 0.10) * glow * 1.15;
          col += vec3(0.25, 0.08, 0.02) * exp(-r*r*0.06) * 0.5;
          col *= mix(1.0, 0.3, smoothstep(3.0, 6.8, length(p)));
          gl_FragColor = vec4(col, 1.0);
          ${OUT_GLSL}
        }`,
    });
    const floor = new THREE.Mesh(flat(new THREE.CircleGeometry(7.2, 72)), floorMat);
    floor.position.y = -0.02 / ROOM_SCALE_Y;
    stage.add(floor);
    R.add((t) => { floorMat.uniforms.uTime.value = t; });
    addPedestal(stage, { color: '#4d3a2f', rough: 0.85, accent: 0xffa05a, env: 0.6 });

    // 모닥불 돌 + 장작
    const stoneParts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const g = nonIndexed(new THREE.DodecahedronGeometry(0.135 + (i % 3) * 0.03, 0));
      g.scale(1.05, 0.86, 1.05);
      g.translate(FX + Math.cos(a) * 0.44, 0.05, FZ + Math.sin(a) * 0.44);
      stoneParts.push(g);
    }
    stage.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(stoneParts, false), new THREE.MeshStandardMaterial({ color: '#3c3632', roughness: 0.95, flatShading: true, envMapIntensity: 0.4 })));
    const logParts = [];
    for (let i = 0; i < 4; i++) {
      const g = nonIndexed(new THREE.CylinderGeometry(0.055, 0.065, 0.74, 7));
      g.rotateZ(Math.PI / 2);
      g.rotateY((i / 4) * Math.PI + 0.2);
      g.rotateX(0.14 * (i % 2 ? 1 : -1));
      g.translate(FX, 0.12 + (i % 2) * 0.05, FZ);
      logParts.push(g);
    }
    stage.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(logParts, false), new THREE.MeshStandardMaterial({ color: '#382217', roughness: 0.9, envMapIntensity: 0.4 })));

    // 절차적 불꽃 셰이더 (십자 평면 2장)
    const flameMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        varying vec2 vUv; uniform float uTime;
        float hash21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
        float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 uv = vUv; float t = uTime;
          float x = (uv.x - 0.5) * 2.0;
          float y = uv.y;
          float n = vnoise(vec2(x*2.2 + 3.0, y*2.6 - t*1.6)) + 0.5*vnoise(vec2(x*5.0, y*5.0 - t*2.7));
          float sway = sin(t*2.6 + y*5.0 + n*2.0) * 0.20 * y;
          float w = mix(0.80, 0.04, pow(y, 0.8)) * (0.78 + 0.34*n);
          float d = abs(x + sway) / max(w, 0.001);
          float body = smoothstep(1.0, 0.18, d);
          body *= smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.55, y + 0.16*n);
          float core = smoothstep(0.55, 0.0, d) * smoothstep(0.0, 0.35, y) * smoothstep(0.95, 0.35, y);
          vec3 col = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.72, 0.28), smoothstep(0.1, 0.75, body));
          col = mix(col, vec3(1.0, 0.95, 0.75), core*0.85);
          float a = clamp(body*0.85 + core*0.5, 0.0, 1.0);
          gl_FragColor = vec4(col * (1.0 + core*0.8), a);
          ${OUT_GLSL}
        }`,
    });
    const flameGeo = new THREE.PlaneGeometry(0.74, 1.20);
    const f1 = new THREE.Mesh(flameGeo, flameMat); f1.position.set(FX, 0.70, FZ); f1.renderOrder = 6;
    const f2 = new THREE.Mesh(flameGeo, flameMat); f2.position.set(FX, 0.70, FZ); f2.rotation.y = Math.PI / 2; f2.renderOrder = 6;
    stage.add(f1, f2);
    R.add((t) => { flameMat.uniforms.uTime.value = t; });

    // 불빛 후광 + 바닥 웅덩이 + 실제 포인트 라이트
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xff9a50, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.position.set(FX, 0.72, FZ); glow.scale.set(3.1, 3.1, 1);
    stage.add(glow);
    const pool = new THREE.Mesh(flat(new THREE.CircleGeometry(2.1, 40)), new THREE.MeshBasicMaterial({ map: this.glowTex, color: 0xff8c3c, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.position.set(FX, -0.007, FZ);
    stage.add(pool);
    const fireLight = new THREE.PointLight(0xff8a45, 26, 26, 2);
    fireLight.position.set(FX, 0.85, FZ);
    stage.add(fireLight);

    // 불티
    const motes = makeMotes({ count: 78, seed: 11, rMin: 0.12, rMax: 0.52, hMin: 0.2, hMax: 3.2, ox: FX, oz: FZ, color: '#ffb45a', color2: '#fff0b0', size: 11, mode: 1, speed: 1.0 });
    stage.add(motes.pts); this.mats.push(motes.mat);
    R.add((t) => {
      motes.mat.uniforms.uTime.value = t;
      const f = 0.82 + 0.13 * Math.sin(t * 11.3) + 0.07 * Math.sin(t * 23.7);
      fireLight.intensity = 26 * f;
      glow.material.opacity = 0.44 * f + 0.1;
      glow.scale.setScalar(2.8 + 0.5 * f);
      pool.material.opacity = 0.36 + 0.16 * f;
    });

    // 먼 바위 실루엣
    const rocks = [];
    for (let i = 0; i < 5; i++) {
      const a = 0.5 + i * 1.3, r = 4.8 + (i % 2) * 0.8;
      const g = nonIndexed(new THREE.DodecahedronGeometry(0.6 + (i % 3) * 0.25, 0));
      g.scale(1.3, 0.8, 1.1);
      g.translate(Math.cos(a) * r, 0.15, Math.sin(a) * r);
      rocks.push(g);
    }
    stage.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(rocks, false), new THREE.MeshStandardMaterial({ color: '#231712', roughness: 0.95, flatShading: true, envMapIntensity: 0.3 })));

    stage.add(new THREE.HemisphereLight(0xb46a3a, 0x120805, 0.42));
    const key = new THREE.DirectionalLight(0x9db8ff, 0.88); key.position.set(-3.2, 5.0, 4.4); stage.add(key);
    const rim = new THREE.DirectionalLight(0xff8a48, 1.08); rim.position.set(2.5, 3.0, -4.5); stage.add(rim);
    R.id = 'fire';
    return R;
  }

  /* ───────────────────────── 토 · 대지 울림 ───────────────────────── */
  _earth() {
    const R = newRoom('earth', { top: '#120e09', mid: '#32251a', horizon: '#6e502c', bottom: '#0e0a06', moonColor: '#f5d59a', halo: 0.6 },
      [0x2a2014, 7, 30], this.envTex);
    const { scene, stage } = R;
    const floorMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `
        varying vec3 vW; uniform float uTime;
        float hash21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
        float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float v=0.0,a=0.5; for(int k=0;k<4;k++){ v+=a*vnoise(p); p=p*2.0+5.3; a*=0.5; } return v; }
        void main(){
          vec2 p = vW.xz / 3.0; float r = length(p);
          float n = fbm(p*0.55);
          vec3 col = mix(vec3(0.085,0.062,0.040), vec3(0.19,0.135,0.082), smoothstep(0.3,0.75,n));
          col = mix(col, vec3(0.26,0.19,0.115), smoothstep(0.62,0.9,fbm(p*1.6+2.0))*0.5);
          // 대지의 느린 파동 고리 (바깥으로 퍼짐)
          float ring = 0.0;
          for (int i=0;i<3;i++){
            float fi = float(i);
            float ph = fract(uTime*0.16 + fi*0.333);
            float rad = ph * 5.6;
            ring += smoothstep(0.16, 0.0, abs(r - rad)) * (1.0 - ph) * 0.9;
          }
          col += vec3(0.55, 0.36, 0.14) * ring * 0.5;
          // 울림이 가운데서 번지는 옅은 온기
          col += vec3(0.24, 0.15, 0.06) * exp(-r*r*0.18) * (0.65 + 0.35*sin(uTime*1.1));
          col *= mix(1.0, 0.35, smoothstep(3.2, 6.8, r));
          gl_FragColor = vec4(col, 1.0);
          ${OUT_GLSL}
        }`,
    });
    const floor = new THREE.Mesh(flat(new THREE.CircleGeometry(7.2, 72)), floorMat);
    floor.position.y = -0.02 / ROOM_SCALE_Y;
    stage.add(floor);
    R.add((t) => { floorMat.uniforms.uTime.value = t; });
    addPedestal(stage, { color: '#66543f', rough: 0.82, accent: 0xf0c878, env: 0.6 });

    // 거석 7개 (기울어진 입석)
    const mono = [];
    const positions = [[-2.9, -1.6, 2.5, 0.95], [2.75, -2.0, 2.9, 1.05], [-1.5, -3.6, 2.1, 0.8], [1.3, -3.9, 2.6, 0.9], [-4.3, 0.6, 2.0, 0.85], [4.3, 0.2, 2.3, 0.95], [0.2, -4.6, 3.1, 1.1]];
    positions.forEach(([x, z, h, w], i) => {
      const g = nonIndexed(roundedBoxGeo(w, h, 0.42 + (i % 2) * 0.1, 0.07, 2));
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((i % 2 ? 0.04 : -0.05), -(Math.PI / 2) + Math.atan2(-x, -z) + (i % 3 - 1) * 0.12, (i % 2 ? -0.05 : 0.06)));
      g.translate(0, h / 2 - 0.08, 0);
      g.applyMatrix4(m);
      g.translate(x, 0, z);
      mono.push(g);
    });
    stage.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(mono, false), new THREE.MeshStandardMaterial({ color: '#6a5b48', roughness: 0.88, envMapIntensity: 0.6 })));

    // 거석의 금빛 홈 (얇은 발광 띠 2개)
    const grooveMat = new THREE.MeshBasicMaterial({ color: 0xf0c878, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (const [x, z, h] of [[-2.9, -1.6, 1.6], [2.75, -2.0, 1.7]]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.07, h), grooveMat);
      const yaw = Math.atan2(-x, -z);
      strip.position.set(x - Math.sin(yaw) * -0.24, 0.85, z - Math.cos(yaw) * -0.24);
      strip.rotation.y = yaw;
      stage.add(strip);
    }

    // 퍼져 나가는 충전 고리 3겹
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const rm = new THREE.Mesh(
        flat(new THREE.RingGeometry(1.0, 1.055, 72)),
        new THREE.MeshBasicMaterial({ color: 0xf0c878, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      rm.position.y = -0.007;
      stage.add(rm);
      rings.push(rm);
    }
    R.add((t) => {
      rings.forEach((rm, i) => {
        const ph = (t * 0.16 + i / 3) % 1;
        const sc = 1.15 + ph * 3.7;
        rm.scale.set(sc, sc, 1);
        rm.material.opacity = Math.sin(Math.PI * ph) * 0.42;
      });
    });

    // 대지 먼지
    const motes = makeMotes({ count: 150, seed: 23, rMin: 0.8, rMax: 4.8, hMin: 0.15, hMax: 3.4, color: '#f0cf95', color2: '#b08a52', size: 11, mode: 2, speed: 0.12 });
    stage.add(motes.pts); this.mats.push(motes.mat);
    R.add((t) => { motes.mat.uniforms.uTime.value = t; });

    stage.add(new THREE.HemisphereLight(0xd9b784, 0x1a120c, 0.6));
    const key = new THREE.DirectionalLight(0xffe2b8, 1.42); key.position.set(2.5, 5.0, 4.5); stage.add(key);
    const rim = new THREE.DirectionalLight(0xffae62, 1.08); rim.position.set(-3.0, 2.5, -4.2); stage.add(rim);
    R.id = 'earth';
    return R;
  }

  /* ───────────────────────── 금 · 싱잉볼 ───────────────────────── */
  _metal() {
    const R = newRoom('metal', { top: '#080e1d', mid: '#1d2c4b', horizon: '#586c96', bottom: '#060b16', moonColor: '#eef2ff', halo: 0.8 },
      [0x141f36, 9, 34], this.envTex);
    const { scene, stage } = R;
    scene.environmentIntensity = 1.0;

    // 광택 나는 돌 바닥 (환경맵 반사)
    const floor = new THREE.Mesh(
      flat(new THREE.CircleGeometry(7.2, 80)),
      new THREE.MeshStandardMaterial({ color: '#28344c', roughness: 0.28, metalness: 0.45, envMapIntensity: 1.35 })
    );
    floor.position.y = -0.02 / ROOM_SCALE_Y;
    stage.add(floor);
    for (const rr of [1.72, 2.95, 4.2]) {
      const inlay = new THREE.Mesh(
        flat(new THREE.RingGeometry(rr, rr + 0.035, 80)),
        new THREE.MeshBasicMaterial({ color: 0xdfe9ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      inlay.position.y = -0.007;
      stage.add(inlay);
    }
    addPedestal(stage, { color: '#3a465e', rough: 0.3, metal: 0.55, accent: 0xf2ecd6, env: 1.25 });

    // 매달린 싱잉볼 6개 (줄에 매달려 아주 살짝 흔들림)
    const bowlProfile = [
      new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.075, 0.008), new THREE.Vector2(0.16, 0.045),
      new THREE.Vector2(0.245, 0.115), new THREE.Vector2(0.295, 0.19), new THREE.Vector2(0.315, 0.25), new THREE.Vector2(0.325, 0.262),
    ];
    const bowlGeo = new THREE.LatheGeometry(bowlProfile, 30);
    const bronze = new THREE.MeshStandardMaterial({ color: '#d0a868', roughness: 0.24, metalness: 0.92, envMapIntensity: 1.7, emissive: 0x4a3418, emissiveIntensity: 0.55, side: THREE.DoubleSide });
    const silver = new THREE.MeshStandardMaterial({ color: '#d6dce8', roughness: 0.22, metalness: 0.95, envMapIntensity: 1.7, emissive: 0x2a3344, emissiveIntensity: 0.5, side: THREE.DoubleSide });
    const stringMat = new THREE.MeshBasicMaterial({ color: 0x8fa3c4 });
    const swings = [];
    const bowlSpecs = [[205, 2.55, 1.72], [252, 3.0, 2.18], [300, 2.4, 1.56], [342, 3.1, 2.3], [24, 2.7, 1.82], [150, 3.15, 2.08]];
    bowlSpecs.forEach(([deg, r, y], i) => {
      const a = (deg * Math.PI) / 180;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(a) * r, 4.5, Math.sin(a) * r);
      const strLen = 4.5 - y - 0.26;
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, strLen, 5), stringMat);
      str.position.y = -strLen / 2;
      pivot.add(str);
      const bowl = new THREE.Mesh(bowlGeo, i % 2 ? silver : bronze);
      bowl.position.y = -(4.5 - y);
      pivot.add(bowl);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: i % 2 ? 0xdfe9ff : 0xffe2ac, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      sp.position.y = bowl.position.y + 0.16; sp.scale.set(0.85, 0.85, 1);
      pivot.add(sp);
      stage.add(pivot);
      swings.push({ pivot, ph: i * 1.13, amp: 0.05 + (i % 3) * 0.012, sp });
    });
    R.add((t) => {
      for (const b of swings) {
        b.pivot.rotation.z = Math.sin(t * 0.85 + b.ph) * b.amp;
        b.pivot.rotation.x = Math.cos(t * 0.72 + b.ph * 1.3) * b.amp * 0.8;
        b.sp.material.opacity = 0.22 + 0.14 * (0.5 + 0.5 * Math.sin(t * 1.3 + b.ph));
      }
    });

    // 수정 기둥 6개 (뒤쪽)
    const cryParts = [];
    for (let i = 0; i < 6; i++) {
      const a = 0.45 + i * 0.95;
      const r = 4.4 + (i % 2) * 0.6;
      const h = 2.2 + (i % 3) * 0.8;
      const g = nonIndexed(new THREE.CylinderGeometry(0.16 + (i % 2) * 0.06, 0.27, h, 6));
      g.rotateZ((i % 2 ? 1 : -1) * 0.07);
      g.translate(Math.cos(a) * r, h / 2 - 0.08, Math.sin(a) * r);
      cryParts.push(g);
    }
    const crystalMat = new THREE.MeshStandardMaterial({ color: '#9db6dd', roughness: 0.12, metalness: 0.15, envMapIntensity: 1.7, transparent: true, opacity: 0.55 });
    const crystals = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(cryParts, false), crystalMat);
    stage.add(crystals);

    // 위에서 내려오는 은빛 빛기둥 4개
    const beams = [];
    for (let i = 0; i < 4; i++) {
      const a = -0.9 + i * 0.62;
      const r = 1.2 + (i % 2) * 1.1;
      const b = makeBeam(this.gradTex, 0xe6eeff, 0.55 + (i % 2) * 0.35, 5.6, 0.10);
      b.position.set(Math.cos(a) * r, 2.7, Math.sin(a) * r);
      b.rotation.z = Math.PI; // 위가 밝고 아래로 옅게
      b.rotation.y = a;
      stage.add(b); beams.push({ b, base: b.material.opacity, ph: i * 1.6 });
    }
    R.add((t) => { for (const q of beams) q.b.material.opacity = q.base * (0.7 + 0.3 * Math.sin(t * 0.6 + q.ph)); });

    // 금가루
    const motes = makeMotes({ count: 190, seed: 41, rMin: 0.6, rMax: 4.4, hMin: 0.2, hMax: 4.6, color: '#ffffff', color2: '#cfe0ff', size: 14, mode: 3, speed: 0.4 });
    stage.add(motes.pts); this.mats.push(motes.mat);
    R.add((t) => { motes.mat.uniforms.uTime.value = t; });

    stage.add(new THREE.HemisphereLight(0xc4d8ff, 0x0b1220, 0.6));
    const key = new THREE.DirectionalLight(0xf0f4ff, 1.5); key.position.set(2.0, 5.0, 4.5); stage.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 1.18); rim.position.set(-3.0, 3.5, -4.0); stage.add(rim);
    const under = new THREE.PointLight(0xcfe0ff, 9.0, 22, 2); under.position.set(0.2, 0.7, 1.0); stage.add(under);
    R.id = 'metal';
    return R;
  }

  /* ───────────────────────── 수 · 빗소리 ───────────────────────── */
  _water() {
    const R = newRoom('water', { top: '#020713', mid: '#0a1e42', horizon: '#1f4577', bottom: '#030916', moonColor: '#bfe2ff', halo: 0.9 },
      [0x081a34, 7, 30], this.envTex);
    const { scene, stage } = R;

    // 어두운 빗물 수면 + 동심원 잔물살
    const waterMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `
        varying vec3 vW; uniform float uTime;
        float hash21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
        float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 p = vW.xz / 3.0; float r = length(p); float t = uTime;
          float sh = vnoise(p*1.4 + vec2(t*0.25, -t*0.18)) - 0.5;
          vec3 col = mix(vec3(0.012,0.035,0.085), vec3(0.03,0.085,0.18), smoothstep(0.5, 6.5, r));
          col += vec3(0.05,0.11,0.22) * (0.5 + sh);
          // 빗방울 고리 여러 개 (셀마다 다른 위상)
          float rings = 0.0;
          for (int k=0;k<3;k++){
            float fk = float(k);
            vec2 cell = floor(p*0.8 + fk*3.7 + vec2(0.0, t*0.22*(1.0+fk*0.2)));
            vec2 c = (cell + 0.5) / 0.8;
            float sd = hash21(cell + fk*7.0);
            float ph = fract(t*(0.55+sd*0.4) + sd*3.0);
            float d = length(p - c);
            float rad = ph * 0.72;
            rings += smoothstep(0.055, 0.0, abs(d - rad)) * (1.0 - ph) * step(0.35, sd);
          }
          col += vec3(0.32, 0.55, 0.85) * rings * 0.55;
          // 아주 잔잔한 물결 띠
          float wave = sin(r*3.1 - t*1.5 + sin(atan(p.y,p.x)*3.0 + t*0.4)*1.2);
          col += vec3(0.04, 0.09, 0.16) * smoothstep(0.55, 1.0, wave) * 0.5;
          col *= mix(1.0, 0.3, smoothstep(3.6, 7.0, r));
          gl_FragColor = vec4(col, 1.0);
          ${OUT_GLSL}
        }`,
    });
    const water = new THREE.Mesh(flat(new THREE.CircleGeometry(7.2, 84)), waterMat);
    water.position.y = -0.03 / ROOM_SCALE_Y;
    stage.add(water);
    R.add((t) => { waterMat.uniforms.uTime.value = t; });

    // 발밑 바위 단상(수면 위로 살짝) + 디딤돌 6개
    const rockMat = new THREE.MeshStandardMaterial({ color: '#2e3e55', roughness: 0.42, metalness: 0.12, envMapIntensity: 1.1 });
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.12, 40), rockMat);
    ped.position.y = -0.06;
    stage.add(ped);
    const stepParts = [];
    for (let i = 0; i < 6; i++) {
      const a = 0.5 + i * 1.08, r = 1.35 + (i % 2) * 0.35;
      const g = nonIndexed(new THREE.CylinderGeometry(0.36 + (i % 2) * 0.08, 0.42, 0.12, 12));
      g.translate(Math.cos(a) * r, -0.035, Math.sin(a) * r);
      stepParts.push(g);
    }
    stage.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(stepParts, false), rockMat));
    const ring = new THREE.Mesh(flat(new THREE.RingGeometry(0.61, 0.655, 64)), new THREE.MeshBasicMaterial({ color: 0x8ad2ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.position.y = 0.004;
    stage.add(ring);
    R.add((t) => { ring.material.opacity = 0.34 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.2)); });

    // 갈대 22대
    const reedParts = [];
    let s = 777; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 30; i++) {
      const a = rnd() * Math.PI * 2, r = 3.5 + rnd() * 2.0;
      const h = 1.0 + rnd() * 1.5;
      const bend = (rnd() - 0.5) * 0.26;
      const g = nonIndexed(new THREE.CylinderGeometry(0.007, 0.015, h, 5));
      g.translate(0, h / 2, 0);
      if (i % 3 === 0) { // 부들 이삭
        const head = nonIndexed(new THREE.CylinderGeometry(0.032, 0.038, 0.2, 6));
        head.translate(0, h - 0.1, 0);
        reedParts.push(BufferGeometryUtils.mergeGeometries([g, head], false));
      } else {
        reedParts.push(g);
      }
      const last = reedParts[reedParts.length - 1];
      last.rotateZ(bend);
      last.translate(Math.cos(a) * r, -0.07, Math.sin(a) * r);
    }
    stage.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(reedParts, false), new THREE.MeshStandardMaterial({ color: '#1a3532', roughness: 0.85, envMapIntensity: 0.4 })));

    // 빗줄기 LineSegments 520방울
    const DROPS = 520;
    const pos = new Float32Array(DROPS * 2 * 3), sd = new Float32Array(DROPS * 2), end = new Float32Array(DROPS * 2);
    for (let i = 0; i < DROPS; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 6.0;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, q = rnd();
      for (let k = 0; k < 2; k++) {
        const o = (i * 2 + k) * 3;
        pos[o] = x; pos[o + 1] = 0; pos[o + 2] = z;
        sd[i * 2 + k] = q; end[i * 2 + k] = k;
      }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    rg.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#bfe2ff') } },
      vertexShader: `
        attribute float aSeed; attribute float aEnd; uniform float uTime; varying float vA;
        void main(){
          vec3 p = position;
          float sp = 8.0 + fract(aSeed*7.13)*4.0;
          float len = 0.16 + fract(aSeed*3.31)*0.17;
          float y0 = fract(aSeed*5.17 + 0.13) * 6.0;
          float y = mod(y0 - uTime*sp, 6.0);
          p.y = y - aEnd * len;
          p.x += (6.0 - y) * 0.05;      // 바람에 살짝 기운 빗줄기
          vA = 0.22 + 0.55 * fract(aSeed*11.3);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor; varying float vA;
        void main(){
          gl_FragColor = vec4(uColor * vA, vA * 0.5);
          ${OUT_GLSL}
        }`,
    });
    const rain = new THREE.LineSegments(rg, rainMat);
    rain.frustumCulled = false;
    stage.add(rain);
    R.add((t) => { rainMat.uniforms.uTime.value = t; });

    // 물안개 입자
    const motes = makeMotes({ count: 60, seed: 57, rMin: 0.8, rMax: 4.6, hMin: 0.15, hMax: 2.6, color: '#bfe2ff', color2: '#7aa8e8', size: 10, mode: 2, speed: 0.1 });
    stage.add(motes.pts); this.mats.push(motes.mat);
    R.add((t) => { motes.mat.uniforms.uTime.value = t; });

    stage.add(new THREE.HemisphereLight(0x7aa8e8, 0x06132a, 0.62));
    const key = new THREE.DirectionalLight(0xdceaff, 1.42); key.position.set(2.2, 5.0, 4.2); stage.add(key);
    const rim = new THREE.DirectionalLight(0x6bb4ff, 1.33); rim.position.set(-3.0, 3.2, -5.0); stage.add(rim);
    R.id = 'water';
    return R;
  }
}
