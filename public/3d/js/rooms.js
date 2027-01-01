/* Nook 3D · v6 — 5개 오행 ASMR 충전실 (밤 호수 원화 파노라마 월드)
   방마다 오행별 360° 파노라마 원화(assets/rooms/room_{id}.jpg — 목=발광 숲, 화=노을·모닥불, 토=선돌 언덕, 금=구름 위 종탑, 수=달빛 호수·빗방울)를
   메인 광장과 똑같은 360° 돔 셰이더(좌우 이음매 크로스페이드 + 위쪽 하늘 캡 + 아래쪽 지면 색)로 감싼다.
   바닥은 같은 밤 호수 색의 물감 텍스처(원 반지름 21.6m), 둘레는 돔 아랫변(그림 밑단 평균색)으로 부드럽게 잇는다.
   방마다 부드러운 회전체 소품 1기 + 떠오르는 빛가루 + 밤 조명. 크기(반지름 21.6m·걷기 19.8m)·ASMR 사운드·걷기 유지. */
import * as THREE from 'three';
import { radialGlowTexture } from './env.js';
import { makeDomeMaterial } from './world.js';
import { PANO } from './world.js';

export const ROOM_INFO = {
  wood:  { id: 'wood',  el: '목', title: '목 · 숲바람',  sub: '숲바람과 나뭇잎', color: '#a8e6c2', hex: 0xa8e6c2,
    sky: '#265069', zen: '#0d2b36', edge: '#0c2320', glow: '#bfe8ff', floor: '#10342e',
    floorCols: ['rgba(46,104,90,0.20)', 'rgba(8,30,30,0.22)', 'rgba(120,200,190,0.12)'],
    img: 'assets/rooms/room_wood.jpg', motes: ['#cfefff', '#9fe0c8'], prop: 'lamp', sat: 1.10, gain: 1.05, lightK: 0.95, elBot: -6.5 },
  fire:  { id: 'fire',  el: '화', title: '화 · 모닥불',  sub: '장작 타는 소리',  color: '#ffc09a', hex: 0xffc09a,
    sky: '#955336', zen: '#293259', edge: '#483616', glow: '#ffb066', floor: '#2c3324',
    floorCols: ['rgba(150,110,60,0.20)', 'rgba(30,40,36,0.22)', 'rgba(255,180,110,0.12)'],
    img: 'assets/rooms/room_fire.jpg', motes: ['#ffd79a', '#ff9a68'], prop: 'ember', sat: 1.10, gain: 1.02, lightK: 1.0, elBot: -6.5 },
  earth: { id: 'earth', el: '토', title: '토 · 대지 울림', sub: '낮고 깊은 울림',   color: '#f8dca8', hex: 0xf8dca8,
    sky: '#0f2553', zen: '#000527', edge: '#282e15', glow: '#cfe0ff', floor: '#1c3a2e',
    floorCols: ['rgba(60,96,84,0.20)', 'rgba(16,26,24,0.22)', 'rgba(200,220,255,0.10)'],
    img: 'assets/rooms/room_earth.jpg', motes: ['#d8ecff', '#ffe2b0'], prop: 'stones', sat: 1.08, gain: 1.04, lightK: 0.9, elBot: -6.5 },
  metal: { id: 'metal', el: '금', title: '금 · 싱잉볼',  sub: '종소리와 잔향',    color: '#f6f0e0', hex: 0xf6f0e0,
    sky: '#a69d9e', zen: '#0b1b47', edge: '#b2946e', glow: '#ffe7b0', floor: '#8f7f68',
    floorCols: ['rgba(230,210,170,0.20)', 'rgba(120,100,80,0.18)', 'rgba(255,240,210,0.14)'],
    img: 'assets/rooms/room_metal.jpg', motes: ['#fff6e0', '#ffe2a8'], prop: 'bell', sat: 1.04, gain: 0.98, lightK: 0.9, elBot: -6.5 },
  water: { id: 'water', el: '수', title: '수 · 빗소리',  sub: '빗방울과 호숫물',  color: '#b6e4fa', hex: 0xb6e4fa,
    sky: '#0e244c', zen: '#00062a', edge: '#1c3626', glow: '#b6e4fa', floor: '#123a35',
    floorCols: ['rgba(40,96,96,0.20)', 'rgba(8,24,36,0.24)', 'rgba(170,220,255,0.12)'],
    img: 'assets/rooms/room_water.jpg', motes: ['#d8f0ff', '#9fd8ff'], prop: 'pond', sat: 1.10, gain: 1.05, lightK: 0.9, elBot: -6.5 },
};

export const ROOM_SCALE = 3.0;            // (호환용 이름 — 새 방은 실제 미터 단위)
export const ROOM_SCALE_Y = 1.7;
export const ROOM_FLOOR_RADIUS = 21.6;     // 바닥 반지름 (지름 43.2m)
export const ROOM_WALK_RADIUS = 19.8;

/* ── 방 바닥: 밤 호수 팔레트 물감 텍스처 ── */
function floorTexture(info) {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = info.floor || '#123a33'; g.fillRect(0, 0, S, S);
  let s = 77; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const cols = info.floorCols || ['rgba(255,255,255,0.10)', 'rgba(10,24,24,0.14)', 'rgba(190,225,255,0.10)'];
  for (let i = 0; i < 52; i++) {
    const x = rnd() * S, y = rnd() * S, r = 34 + rnd() * 90;
    const col = cols[(rnd() * cols.length) | 0];
    for (const [ox, oy] of [[0, 0], [S, 0], [0, S], [S, S]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x + ox, y + oy, r, 0, 6.283); g.fill();
    }
  }
  // 잔풀 붓질 (물감 풀결)
  for (let i = 0; i < 900; i++) {
    const x = rnd() * S, y = rnd() * S, l = 4 + rnd() * 9;
    g.strokeStyle = rnd() < 0.45 ? 'rgba(78,150,128,0.34)' : rnd() < 0.8 ? 'rgba(10,32,32,0.36)' : 'rgba(140,196,170,0.30)';
    g.lineWidth = 1 + rnd();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 2.4, y - l); g.stroke();
  }
  // 작은 판석·돌점
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S, y = rnd() * S, r = 2 + rnd() * 4;
    g.fillStyle = 'rgba(56,76,118,0.55)';
    g.beginPath(); g.ellipse(x, y, r, r * 0.62, rnd() * 3, 0, 6.283); g.fill();
  }
  // 발광 흰 꽃점
  for (let i = 0; i < 150; i++) {
    const x = rnd() * S, y = rnd() * S, r = 1.1 + rnd() * 1.5;
    g.fillStyle = rnd() < 0.78 ? 'rgba(240,250,255,0.95)' : 'rgba(255,226,170,0.92)';
    g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function buildRoomFloor(info) {
  const geo = new THREE.CircleGeometry(ROOM_FLOOR_RADIUS + 0.4, 96).rotateX(-Math.PI / 2);
  const tex = floorTexture(info);
  tex.repeat.set(5, 5);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex }, uTime: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) },
      uEdge: { value: new THREE.Color(info.edge) }, uGlow: { value: new THREE.Color(info.glow) },
    },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform vec3 uTint, uEdge, uGlow;
      varying vec2 vUv; varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        vec3 c = texture2D(uMap, p * 0.058).rgb * uTint;
        float r = length(p);
        // 아주 옅은 물결 잔멸 (평평하지 않게)
        float n = sin(p.x * 0.9 + sin(p.y * 0.7) * 1.6) * sin(p.y * 0.8 + sin(p.x * 0.6) * 1.4);
        c *= 0.94 + 0.10 * n;
        // 중앙은 살짝 밝은 빛 웅덩이 (물감 광택)
        c += uGlow * 0.055 * smoothstep(11.0, 1.2, r) * (0.78 + 0.22 * sin(uTime * 0.4 + p.x * 0.3));
        // 바닥 둘레는 돔 아랫변(그림 밑단 평균색)으로 부드럽게
        c = mix(c, uEdge, smoothstep(15.5, 21.8, r));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 0;
  return { mesh: m, mat, tex };
}

/* ── 방 소품: 부드러운 회전체 1기 (밤 호수 톤) ── */
function lathe(profile, seg = 28) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0008, r), y)), seg); }

function buildRoomProp(kind, info, glowTex) {
  const grp = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#4f5f8e', roughness: 1, metalness: 0, envMapIntensity: 0.32, emissive: new THREE.Color('#080f2c'), emissiveIntensity: 0.4 });
  const warm = new THREE.MeshStandardMaterial({ color: info.glow, roughness: 0.55, metalness: 0.15, emissive: new THREE.Color(info.glow), emissiveIntensity: 0.35 });
  const softGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: info.glow, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  if (kind === 'lamp') {
    grp.add(new THREE.Mesh(lathe([[0.001, 0], [0.5, 0], [0.46, 0.08], [0.16, 0.24], [0.09, 0.8], [0.085, 1.7], [0.16, 2.02], [0.22, 2.1], [0.001, 2.14]], 26), stone));
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), new THREE.MeshBasicMaterial({ color: info.glow, toneMapped: false }));
    orb.position.y = 2.24; grp.add(orb);
    softGlow.position.y = 2.24; softGlow.scale.set(4.2, 4.2, 1); grp.add(softGlow);
  } else if (kind === 'ember') {
    grp.add(new THREE.Mesh(lathe([[0.001, 0], [1.2, 0], [1.16, 0.1], [0.8, 0.22], [0.42, 0.3], [0.001, 0.32]], 28), stone));
    const flame = new THREE.Mesh(lathe([[0.001, 0], [0.34, 0.06], [0.4, 0.3], [0.3, 0.66], [0.14, 0.98], [0.03, 1.22], [0.001, 1.3]], 22), new THREE.MeshBasicMaterial({ color: info.glow, transparent: true, opacity: 0.92, toneMapped: false }));
    flame.position.y = 0.24; grp.add(flame);
    const core = new THREE.Mesh(lathe([[0.001, 0], [0.18, 0.05], [0.2, 0.28], [0.1, 0.56], [0.001, 0.72]], 18), new THREE.MeshBasicMaterial({ color: '#fff2d0', transparent: true, opacity: 0.95, toneMapped: false }));
    core.position.y = 0.3; grp.add(core);
    softGlow.position.y = 0.9; softGlow.scale.set(6.0, 6.0, 1); grp.add(softGlow);
  } else if (kind === 'stones') {
    const defs = [[0, 0, 1.0, 1.9], [-1.5, 0.4, 0.62, 1.25], [1.4, 0.5, 0.56, 1.1], [0.2, -1.3, 0.46, 0.8]];
    for (const [x, z, r, h] of defs) {
      const m = new THREE.Mesh(lathe([[0.001, 0], [r, 0], [r * 0.94, 0.16], [r * 0.8, h * 0.58], [r * 0.88, h * 0.9], [r * 0.42, h], [0.001, h + 0.06]], 18), stone);
      m.position.set(x, 0, z); m.rotation.z = x * 0.06; grp.add(m);
    }
    softGlow.position.y = 1.2; softGlow.scale.set(5.2, 5.2, 1); grp.add(softGlow);
  } else if (kind === 'bell') {
    grp.add(new THREE.Mesh(lathe([[0.001, 0], [0.9, 0], [0.86, 0.1], [0.5, 0.24], [0.001, 0.26]], 26), stone));
    for (const sx of [-0.9, 0.9]) grp.add(new THREE.Mesh(lathe([[0.001, 0.2], [0.2, 0.2], [0.18, 0.3], [0.13, 0.6], [0.12, 2.2], [0.16, 2.42], [0.001, 2.48]], 18), stone).translateX(sx));
    const bell = new THREE.Mesh(lathe([[0.001, 0.9], [0.16, 0.88], [0.34, 0.72], [0.44, 0.42], [0.52, 0.12], [0.56, 0.0], [0.44, 0.03], [0.36, 0.24], [0.26, 0.56], [0.1, 0.78], [0.001, 0.82]], 26), warm);
    bell.position.y = 1.55; grp.add(bell);
    softGlow.position.y = 2.0; softGlow.scale.set(3.4, 3.4, 1); grp.add(softGlow);
  } else {   // pond — 잔잔한 빛나는 물웅덩이
    grp.add(new THREE.Mesh(lathe([[0.001, 0], [1.55, 0], [1.65, 0.06], [1.5, 0.12], [1.2, 0.1], [0.001, 0.09]], 44), stone));
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.22, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime;
        void main(){ vec2 p = vW.xz;
          float r = length(p * vec2(1.0, 1.0));
          float rip = sin(r * 3.2 - uTime * 1.4) * 0.5 + 0.5;
          float k = (vUv.x - 0.5) * 2.0, l = (vUv.y - 0.5) * 2.0; float rr = sqrt(k*k + l*l);
          vec3 col = mix(vec3(0.16, 0.32, 0.52), vec3(0.55, 0.80, 0.98), rip * 0.6 + 0.25);
          col += vec3(0.42, 0.60, 0.78) * pow(rip, 4.0) * 0.5;
          gl_FragColor = vec4(col, smoothstep(1.0, 0.82, rr) * 0.95);
          #include <colorspace_fragment> }`,
    }));
    water.position.y = 0.10; grp.add(water);
    grp.userData.water = water;
    softGlow.position.y = 0.5; softGlow.scale.set(6.5, 6.5, 1); grp.add(softGlow);
  }
  return { grp, softGlow, water: grp.userData.water || null };
}

/* ── 방 빛가루 (떠오르는 빛 입자) ── */
function makeMotes(count, colors, size, speed) {
  const pos = new Float32Array(count * 3), sd = new Float32Array(count), col = new Float32Array(count * 3);
  let s = 7717; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const c1 = new THREE.Color(colors[0]), c2 = new THREE.Color(colors[1]);
  for (let i = 0; i < count; i++) {
    const r = 1.2 + Math.sqrt(rnd()) * 18, a = rnd() * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0.3 + rnd() * 5.0; pos[i * 3 + 2] = Math.sin(a) * r;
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
    uniforms: { uTime: { value: 0 }, uSize: { value: size }, uDpr: { value: 1 }, uSpeed: { value: speed }, uHeight: { value: 5.4 } },
    vertexShader: `
      attribute float aSeed; attribute vec3 aColor; uniform float uTime, uSize, uDpr, uSpeed, uHeight;
      varying vec3 vCol; varying float vA;
      void main(){
        vec3 p = position; float sd = aSeed; float sp = 0.45 + 0.85 * fract(sd * 7.31);
        p.y = mod(p.y + uTime * uSpeed * sp, uHeight) + 0.1;
        p.x += sin(uTime * 0.37 + sd * 21.0) * 0.55 + sin(uTime * 0.9 + sd * 5.0) * 0.15;
        p.z += cos(uTime * 0.31 + sd * 13.0) * 0.55;
        vA = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * (0.7 + sd * 1.2) + sd * 17.0), 1.6);
        vCol = aColor;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * vA * uDpr * (5.2 / max(1.0, -mv.z));
      }`,
    fragmentShader: `varying vec3 vCol; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(mix(vCol, vec3(1.0), 0.25) * (0.85 + 0.45 * a), a * vA * 0.72);
        #include <colorspace_fragment> }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

export class RoomStage {
  constructor(envTex) {
    this.rooms = {};
    this.glowTex = radialGlowTexture(128);
    const texLoader = new THREE.TextureLoader();
    for (const id of Object.keys(ROOM_INFO)) {
      const info = ROOM_INFO[id];
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(info.sky);
      scene.fog = new THREE.Fog(new THREE.Color(info.sky), 34, 110);
      // 360° 파노라마 돔 (메인 광장과 같은 셰이더 · 방마다 아랫변은 -6.5°까지)
      const tex = texLoader.load(info.img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;                 // v=0 이 그림 위쪽(하늘)
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 8;
      tex.generateMipmaps = true;
      const domeMat = makeDomeMaterial(tex, { vH: PANO.vH, elTop: PANO.elTop, elBot: info.elBot, zenith: info.zen, ground: info.edge, sat: info.sat, gain: info.gain });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(PANO.radius, 96, 64), domeMat);
      dome.renderOrder = -10; dome.frustumCulled = false;
      scene.add(dome);

      const stage = new THREE.Group();
      stage.name = 'nook-room-stage';
      scene.add(stage);
      // 바닥 (밤 호수 팔레트 물감 텍스처) — 둘레는 그림 밑단 평균색으로
      const floor = buildRoomFloor(info);
      stage.add(floor.mesh);
      // 소품
      const prop = buildRoomProp(info.prop, info, this.glowTex);
      prop.grp.position.set(0, 0, -5.6);
      prop.grp.scale.setScalar(1.0);
      stage.add(prop.grp);
      // 빛가루
      const motes = makeMotes(130, info.motes, 11, 0.16);
      stage.add(motes);
      // 조명 — 밤 호수 (푸른 달빛 + 소품 글로우)
      const k = info.lightK || 1.0;
      const hemi = new THREE.HemisphereLight(new THREE.Color(info.sky), new THREE.Color(info.edge), 0.72 * k);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xa8ccff, 1.05 * k);
      key.position.set(-5, 9, -6); scene.add(key);
      const fill = new THREE.DirectionalLight(new THREE.Color(info.glow), 0.42 * k);
      fill.position.set(4, 3, 6); scene.add(fill);
      const centerLight = new THREE.PointLight(new THREE.Color(info.glow), 9 * k, 24, 2);
      centerLight.position.set(0, 1.5, -3.2); scene.add(centerLight);

      this.rooms[id] = {
        scene, stage, dome, domeMat, info, floorRadius: ROOM_FLOOR_RADIUS, walkRadius: ROOM_WALK_RADIUS,
        floor, prop, motes, lights: { hemi, key, fill, centerLight },
        get floorMesh() { return floor.mesh; },
        motesMat: motes.material,
      };
    }
  }

  setDpr(dpr) {
    for (const id in this.rooms) this.rooms[id].motesMat.uniforms.uDpr.value = dpr;
  }

  update(id, time) {
    const r = this.rooms[id];
    if (!r) return;
    r.motesMat.uniforms.uTime.value = time;
    if (r.floor && r.floor.mat) r.floor.mat.uniforms.uTime.value = time;
    if (r.prop && r.prop.water) r.prop.water.material.uniforms.uTime.value = time;
    if (r.prop && r.prop.softGlow) {
      const f = 0.82 + 0.18 * Math.sin(time * 1.7);
      r.prop.softGlow.material.opacity = 0.36 * f + 0.16;
      r.prop.softGlow.scale.setScalar((id === 'fire' ? 5.4 : 4.4) + 0.5 * f);
    }
    if (r.lights && r.lights.centerLight) {
      r.lights.centerLight.intensity = (8.5 + 2.2 * Math.sin(time * 1.9 + 1.0)) * (r.info.lightK || 1);
    }
    if (r.prop && r.prop.grp) r.prop.grp.rotation.y = Math.sin(time * 0.25) * 0.04;
  }
}
