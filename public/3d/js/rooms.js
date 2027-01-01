/* Nook 3D · 5개 오행 ASMR 충전실 (v5 — SKY5 그림체)
   사용자가 확정한 스카이풍 방 배경 드래프트 5장(assets/rooms/room_{id}.jpg)을
   넓어진 방(바닥 지름 43.2m)의 360° 둥근 파노라마 돔에 입히고,
   바닥은 그 그림 밑단 잔디를 잘라 만든 물감 텍스처로 잇는다.
   방마다: 부드러운 회전체 소품 1기 + 빛가루 + 파스텔 조명. 검은 밤하늘·각진 도형 없음.
   크기(반지름 21.6m·걷기 19.8m)·ASMR 사운드·걷기는 그대로. */
import * as THREE from 'three';
import { radialGlowTexture } from './env.js';

export const ROOM_INFO = {
  wood:  { id: 'wood',  el: '목', title: '목 · 숲바람',  sub: '숲바람과 나뭇잎', color: '#a8e6c2', hex: 0xa8e6c2, sky: '#d6ecdf', fog: '#cfe6d8', glow: '#fff0b8', floor: '#86b86e', floorCols: ['rgba(190,225,140,0.16)', 'rgba(90,150,96,0.16)', 'rgba(255,236,190,0.12)'], img: 'assets/rooms/room_wood.jpg',  motes: ['#fff2c0', '#c8efd0'], prop: 'lamp' },
  fire:  { id: 'fire',  el: '화', title: '화 · 모닥불',  sub: '장작 타는 소리',  color: '#ffc09a', hex: 0xffc09a, sky: '#f4cfb8', fog: '#eec9b4', glow: '#ffc27a', floor: '#98a06c', floorCols: ['rgba(255,210,150,0.16)', 'rgba(110,120,70,0.16)', 'rgba(255,236,190,0.12)'], img: 'assets/rooms/room_fire.jpg',  motes: ['#ffd79a', '#ff9a68'], prop: 'ember' },
  earth: { id: 'earth', el: '토', title: '토 · 대지 울림', sub: '낮고 깊은 울림',   color: '#f8dca8', hex: 0xf8dca8, sky: '#f3e3cd', fog: '#ead9c2', glow: '#ffe6ae', floor: '#b4bd7c', floorCols: ['rgba(255,240,180,0.18)', 'rgba(140,150,90,0.14)', 'rgba(255,250,225,0.12)'], img: 'assets/rooms/room_earth.jpg', motes: ['#fff0c0', '#f6d596'], prop: 'stones' },
  metal: { id: 'metal', el: '금', title: '금 · 싱잉볼',  sub: '종소리와 잔향',    color: '#f6f0e0', hex: 0xf6f0e0, sky: '#efe0ea', fog: '#e8dae6', glow: '#ffecc6', floor: '#c9c6d4', floorCols: ['rgba(255,245,235,0.16)', 'rgba(150,140,180,0.14)', 'rgba(255,236,200,0.12)'], img: 'assets/rooms/room_metal.jpg', motes: ['#fff6e0', '#ffe2a8'], prop: 'bell' },
  water: { id: 'water', el: '수', title: '수 · 빗소리',  sub: '빗방울과 호숫물',  color: '#b6e4fa', hex: 0xb6e4fa, sky: '#8eaedc', fog: '#8ca8d2', glow: '#cfeaff', floor: '#629a78', floorCols: ['rgba(190,230,255,0.14)', 'rgba(50,100,90,0.18)', 'rgba(230,245,255,0.10)'], img: 'assets/rooms/room_water.jpg', motes: ['#d8f0ff', '#9fd8ff'], prop: 'pond' },
};

export const ROOM_SCALE = 3.0;            // (호환용 이름 — 새 방은 실제 미터 단위로 직접 만든다)
export const ROOM_SCALE_Y = 1.7;
export const ROOM_FLOOR_RADIUS = 21.6;     // 바닥 반지름 (지름 43.2m)
export const ROOM_WALK_RADIUS = 19.8;

const EL_TOP = 15;     // 원화 윗변(v=0) 고도(°)
const EL_BOT = -4.2;   // 원화 아랫변(v=1) 고도(°) — 방 바닥 둘레와 만난다
const SPAN = EL_TOP - EL_BOT;

/* ── 방 하늘 돔: 확정 원화를 360° 미러 랩으로 펼친 파노라마 ── */
function buildRoomDome(tex) {
  const R = ROOM_FLOOR_RADIUS;
  const rows = [];
  for (let i = 0; i <= 22; i++) rows.push(EL_BOT + SPAN * (i / 22));
  for (let i = 1; i <= 6; i++) rows.push(EL_TOP + (86 - EL_TOP) * Math.pow(i / 6, 0.92));
  const COLS = 120, nr = rows.length;
  const pos = new Float32Array(nr * (COLS + 1) * 3), uv = new Float32Array(nr * (COLS + 1) * 2), cap = new Float32Array(nr * (COLS + 1));
  for (let r = 0; r < nr; r++) {
    const el = rows[r] * Math.PI / 180;
    const v = (EL_TOP - rows[r]) / SPAN;
    const cp = rows[r] > EL_TOP ? (rows[r] - EL_TOP) / (86 - EL_TOP) : 0;
    for (let c = 0; c <= COLS; c++) {
      const al = (c / COLS) * Math.PI * 2 - Math.PI;
      const k = r * (COLS + 1) + c;
      pos[k * 3] = R * Math.cos(el) * Math.sin(al);
      pos[k * 3 + 1] = R * Math.sin(el);
      pos[k * 3 + 2] = -R * Math.cos(el) * Math.cos(al);
      const ur = al / Math.PI + 1.5;
      const m = ((ur % 2) + 2) % 2;
      uv[k * 2] = m <= 1 ? m : 2 - m;
      uv[k * 2 + 1] = v;
      cap[k] = cp;
    }
  }
  const idx = [];
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < COLS; c++) {
    const a = r * (COLS + 1) + c, b = a + 1, d = a + COLS + 1, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aCap', new THREE.BufferAttribute(cap, 1));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false, fog: false,
    uniforms: { uMap: { value: tex } },
    vertexShader: `attribute float aCap; varying vec2 vUv; varying float vCap;
      void main(){ vUv = uv; vCap = aCap; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap; varying vec2 vUv; varying float vCap;
      void main(){
        vec2 t = vec2(clamp(vUv.x, 0.0, 1.0), clamp(vUv.y, 0.0, 1.0));
        vec3 c = texture2D(uMap, t).rgb;
        float cl = dot(c, vec3(0.299, 0.587, 0.114));
        c = clamp(mix(vec3(cl), c, 1.22) * 1.04, 0.0, 1.0);   // 더 쨍한 색 (맑은 채도)
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.12);
        vec3 topRow = texture2D(uMap, vec2(clamp(vUv.x, 0.0, 1.0), 0.004)).rgb;
        vec3 sky = mix(topRow, topRow * vec3(0.86, 0.92, 1.04), smoothstep(0.2, 1.0, clamp(vCap, 0.0, 1.0)));
        c = mix(c, sky, smoothstep(0.0, 0.30, vCap));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}

/* ── 방 바닥: 방 팔레트로 그린 부드러운 물감 텍스처 (큰 색면 + 작은 꽃점) ── */
function floorTextureFromImage(img, fallback, info) {
  try {
    const S = 512;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const base = info.floor || '#8fbf7a';
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    let s = 77; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const cols = info.floorCols || ['rgba(255,255,255,0.10)', 'rgba(40,70,50,0.10)', 'rgba(255,245,200,0.10)'];
    for (let i = 0; i < 46; i++) {
      const x = rnd() * S, y = rnd() * S, r = 36 + rnd() * 90;
      const col = cols[(rnd() * cols.length) | 0];
      for (const [ox, oy] of [[0, 0], [S, 0], [0, S], [S, S]]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x + ox, y + oy, r, 0, 6.283); g.fill();
      }
    }
    for (let i = 0; i < 70; i++) {
      const x = rnd() * S, y = rnd() * S, r = 0.9 + rnd() * 1.5;
      g.fillStyle = rnd() < 0.6 ? 'rgba(255,250,225,0.85)' : 'rgba(255,233,150,0.85)';
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  } catch (e) {
    const t = new THREE.DataTexture(new Uint8Array([140, 180, 122, 255]), 1, 1);
    t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    return t;
  }
}

function buildRoomFloor(info, img) {
  const geo = new THREE.CircleGeometry(ROOM_FLOOR_RADIUS + 0.3, 96).rotateX(-Math.PI / 2);
  const tex = floorTextureFromImage(img, null, info);
  tex.repeat.set(4, 4);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uEdge: { value: new THREE.Color(info.fog) } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform vec3 uTint; uniform vec3 uEdge;
      varying vec2 vUv; varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        vec3 c = texture2D(uMap, p * 0.028).rgb * uTint;
        { float cl = dot(c, vec3(0.299, 0.587, 0.114)); c = clamp(mix(vec3(cl), c, 1.18) * 1.03, 0.0, 1.0); }
        // 중앙은 살짝 밝은 빛 웅덩이 (부드러운 물감 광택)
        float r = length(p);
        c += vec3(0.06, 0.055, 0.04) * smoothstep(9.0, 1.5, r) * (0.75 + 0.25 * sin(uTime * 0.4 + p.x * 0.3));
        // 바닥 둘레는 그림 밑단 색으로 부드럽게
        c = mix(c, uEdge, smoothstep(18.0, 22.0, r) * 0.45);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 0;
  return { mesh: m, mat, tex };
}

/* ── 방 소품: 부드러운 회전체 1기 (그림에 방해되지 않게 가운데 살짝 뒤) ── */
function lathe(profile, seg = 28) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0008, r), y)), seg); }

function buildRoomProp(kind, info, glowTex) {
  const grp = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#ece6d6', roughness: 1, metalness: 0, envMapIntensity: 0.25 });
  const warm = new THREE.MeshStandardMaterial({ color: info.glow, roughness: 0.55, metalness: 0.15, emissive: new THREE.Color(info.glow), emissiveIntensity: 0.55 });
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
    const defs = [[0, 0, 1.0, 1.6], [-1.5, 0.4, 0.62, 1.05], [1.4, 0.5, 0.56, 0.95], [0.2, -1.3, 0.46, 0.7]];
    for (const [x, z, r, h] of defs) {
      const m = new THREE.Mesh(lathe([[0.001, 0], [r, 0], [r * 0.94, 0.16], [r * 0.8, h * 0.58], [r * 0.88, h * 0.9], [r * 0.42, h], [0.001, h + 0.06]], 18), stone);
      m.position.set(x, 0, z); m.rotation.z = x * 0.06; grp.add(m);
    }
    softGlow.position.y = 1.2; softGlow.scale.set(5.2, 5.2, 1); grp.add(softGlow);
  } else if (kind === 'bell') {
    grp.add(new THREE.Mesh(lathe([[0.001, 0], [0.9, 0], [0.86, 0.1], [0.5, 0.24], [0.001, 0.26]], 26), stone));
    // 두 기둥 + 둥근 아치
    for (const sx of [-0.9, 0.9]) grp.add(new THREE.Mesh(lathe([[0.001, 0.2], [0.2, 0.2], [0.18, 0.3], [0.13, 0.6], [0.12, 2.2], [0.16, 2.42], [0.001, 2.48]], 18), stone).translateX(sx));
    const bell = new THREE.Mesh(lathe([[0.001, 0.9], [0.16, 0.88], [0.34, 0.72], [0.44, 0.42], [0.52, 0.12], [0.56, 0.0], [0.44, 0.03], [0.36, 0.24], [0.26, 0.56], [0.1, 0.78], [0.001, 0.82]], 26), warm);
    bell.position.y = 1.55; grp.add(bell);
    softGlow.position.y = 2.0; softGlow.scale.set(5.0, 5.0, 1); grp.add(softGlow);
  } else {   // pond — 잔잔한 빛나는 물웅덩이 (둥근 회전체 테두리 + 수면 셰이더)
    grp.add(new THREE.Mesh(lathe([[0.001, 0], [1.55, 0], [1.65, 0.06], [1.5, 0.12], [1.2, 0.1], [0.001, 0.09]], 44), stone));
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.22, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime;
        void main(){ vec2 p = vW.xz;
          float r = length(p * vec2(1.0, 1.0));
          float rip = sin(r * 3.2 - uTime * 1.4) * 0.5 + 0.5;
          float k = (vUv.x - 0.5) * 2.0, l = (vUv.y - 0.5) * 2.0; float rr = sqrt(k*k + l*l);
          vec3 col = mix(vec3(0.60, 0.80, 0.94), vec3(0.86, 0.94, 1.0), rip * 0.6 + 0.2);
          col += vec3(0.25, 0.24, 0.2) * pow(rip, 4.0) * 0.5;
          gl_FragColor = vec4(col, smoothstep(1.0, 0.82, rr) * 0.95);
          #include <colorspace_fragment> }`,
    }));
    water.position.y = 0.10; grp.add(water);
    grp.userData.water = water;
    softGlow.position.y = 0.5; softGlow.scale.set(6.5, 6.5, 1); grp.add(softGlow);
  }
  return { grp, softGlow, water: grp.userData.water || null };
}

/* ── 방 빛가루 ── */
function makeMotes(count, colors, size, speed) {
  const pos = new Float32Array(count * 3), sd = new Float32Array(count), col = new Float32Array(count * 3);
  let s = 7717; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const c1 = new THREE.Color(colors[0]), c2 = new THREE.Color(colors[1]);
  for (let i = 0; i < count; i++) {
    const r = 1.5 + Math.sqrt(rnd()) * 18, a = rnd() * Math.PI * 2;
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
    const imgLoader = new THREE.ImageLoader();
    for (const id of Object.keys(ROOM_INFO)) {
      const info = ROOM_INFO[id];
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(info.sky);
      scene.fog = new THREE.Fog(new THREE.Color(info.fog), 26, 70);
      const tex = texLoader.load(info.img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4;
      // 돔
      const dome = buildRoomDome(tex);
      scene.add(dome);
      // 바닥 (원화 밑단에서 만든 물감 텍스처) — 이미지가 아직 안 실렸으면 기본 캔버스로
      const stage = new THREE.Group();
      stage.name = 'nook-room-stage';
      scene.add(stage);
      const floorHolder = { mesh: null, mat: null };
      const makeFloor = (img) => {
        if (floorHolder.mesh) { stage.remove(floorHolder.mesh); floorHolder.mat.dispose(); }
        const f = buildRoomFloor(info, img);
        floorHolder.mesh = f.mesh; floorHolder.mat = f.mat;
        stage.add(f.mesh);
      };
      makeFloor(null);   // 임시
      imgLoader.load(info.img, (img) => makeFloor(img));
      // 소품
      const prop = buildRoomProp(info.prop, info, this.glowTex);
      prop.grp.position.set(0, 0, -5.6);
      prop.grp.scale.setScalar(1.0);
      stage.add(prop.grp);
      // 빛가루
      const motes = makeMotes(120, info.motes, 11, 0.16);
      stage.add(motes);
      // 조명 — 밝은 파스텔
      const hemi = new THREE.HemisphereLight(new THREE.Color(info.sky), new THREE.Color(info.fog).multiplyScalar(0.9), 0.95);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xfff1dc, 0.95);
      key.position.set(-5, 9, 6); scene.add(key);
      const fill = new THREE.DirectionalLight(new THREE.Color(info.glow), 0.35);
      fill.position.set(4, 3, -6); scene.add(fill);
      const centerLight = new THREE.PointLight(new THREE.Color(info.glow), 18, 26, 2);
      centerLight.position.set(0, 2.2, -4.2); scene.add(centerLight);

      this.rooms[id] = {
        scene, stage, dome, info, floorRadius: ROOM_FLOOR_RADIUS, walkRadius: ROOM_WALK_RADIUS,
        floor: floorHolder, prop, motes, lights: { hemi, key, fill, centerLight },
        get floorMesh() { return floorHolder.mesh; },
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
      r.lights.centerLight.intensity = 16 + 4 * Math.sin(time * 1.9 + 1.0);
    }
    // 소품 아주 느린 살랑임
    if (r.prop && r.prop.grp) r.prop.grp.rotation.y = Math.sin(time * 0.25) * 0.04;
  }
}
