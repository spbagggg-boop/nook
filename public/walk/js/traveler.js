/* Nook Walk 2.5D — 입체(3D) 여행자 캐릭터
 * 원화 속 여행자(아이보리 벙거지 모자 · 붉은 망토 · 짧은 다리 · 아담한 비율)를
 * 절차 지오메트리로 만든 진짜 3D 모델. 밤 호수 채색(부드러운 셀 셰이딩 · 달빛 림 · 옅은 먹선).
 * 얼굴은 승인 원화 비율(작고 둥근 점 눈 · 입 없음).
 */
import * as THREE from 'three';

/* ---------------------------------------------------------------- helpers */
function latheArc(profile, a0 = 0, a1 = Math.PI * 2, segs = 56) {
  const rows = profile.length, cols = segs + 1;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j < rows; j++) {
    const [r, y] = profile[j];
    for (let i = 0; i < cols; i++) {
      const a = a0 + (a1 - a0) * (i / segs);
      pos.push(r * Math.sin(a), y, r * Math.cos(a));
      uv.push(i / segs, j / (rows - 1));
    }
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < segs; i++) {
    const A = j * cols + i, B = A + 1, C = A + cols, D = C + 1;
    idx.push(A, C, B, B, C, D);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const FLUTTER = /* glsl */`
uniform float uTime; uniform float uWalk; uniform float uFlutter; uniform float uFlutterAmt;
vec3 flutter(vec3 p) {
  float hem = smoothstep(0.52, 0.16, p.y);
  float ang = atan(p.z, p.x);
  float w1 = sin(uTime * 2.1 + p.y * 9.0 + ang * 2.0);
  float w2 = sin(uTime * 3.4 + p.x * 15.0 + p.y * 6.0);
  float amp = (0.007 + 0.020 * uWalk) * uFlutter * uFlutterAmt * hem;
  float rad = length(p.xz) + 1e-4;
  vec2 dir = p.xz / rad;
  p.x += dir.x * (w1 * 0.65 + w2 * 0.35) * amp + w2 * amp * 0.25;
  p.z += dir.y * (w1 * 0.55 - w2 * 0.30) * amp;
  p.y += sin(uTime * 2.3 + ang * 3.0) * amp * 0.22;
  return p;
}
`;

const TOON_VERT = /* glsl */`
${FLUTTER}
varying vec3 vN; varying vec3 vV;
void main() {
  vec3 p = flutter(position);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const TOON_FRAG = /* glsl */`
precision highp float;
uniform vec3 uBase, uLightDir, uLightCol, uAmbTop, uAmbBot, uRimCol, uWarmCol, uEmissive;
uniform float uRimStr, uWarm, uGlow, uTime;
varying vec3 vN; varying vec3 vV;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV);
  float ndl = dot(n, uLightDir);
  float lit = smoothstep(-0.22, 0.62, ndl);
  float cel = smoothstep(0.30, 0.64, ndl) * 0.80 + smoothstep(0.00, 0.32, ndl) * 0.20;
  float shade = mix(lit, cel, 0.6);
  vec3 amb = mix(uAmbBot, uAmbTop, clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 col = uBase * (amb + uLightCol * shade);
  // warm bounce from the glowing dais below
  float up = clamp(-n.y * 0.5 + 0.5, 0.0, 1.0);
  col += uBase * uWarmCol * up * uWarm;
  // cool moonlight rim
  float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.2);
  col += uRimCol * fres * (0.22 + 0.78 * clamp(n.y * 0.5 + 0.58, 0.0, 1.0)) * uRimStr;
  col += uEmissive * uGlow * (0.82 + 0.18 * sin(uTime * 2.0));
  gl_FragColor = vec4(col, 1.0);
#include <colorspace_fragment>
}`;

const INK_VERT = /* glsl */`
${FLUTTER}
uniform float uInkWidth;
void main() {
  vec3 p = flutter(position);
  vec3 n = normalize(normal);
  vec4 mv = modelViewMatrix * vec4(p + n * uInkWidth, 1.0);
  gl_Position = projectionMatrix * mv;
}`;
const INK_FRAG = /* glsl */`
precision highp float;
uniform vec3 uInk;
void main() { gl_FragColor = vec4(uInk, 1.0);
#include <colorspace_fragment>
}`;

function radialTexture(inner, outer, power) {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, a = Math.pow(1 - t, power);
    grd.addColorStop(t, `rgba(${inner[0]},${inner[1]},${inner[2]},${(a * outer).toFixed(3)})`);
  }
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------------------------------------------------------------- traveler */
export class Traveler {
  constructor() {
    this.scene = new THREE.Scene();
    this.pitch = 0.11;                       // 살짝 내려다보는 각
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);

    this.U = {
      uTime: { value: 0 }, uWalk: { value: 0 }, uFlutter: { value: 0.4 },
      uLightDir: { value: new THREE.Vector3(-0.36, 0.82, 0.45).normalize() },
      uLightCol: { value: new THREE.Vector3(0.46, 0.57, 0.86) },
      uAmbTop: { value: new THREE.Vector3(0.12, 0.18, 0.34) },
      uAmbBot: { value: new THREE.Vector3(0.04, 0.045, 0.095) },
      uRimCol: { value: new THREE.Vector3(0.55, 0.76, 1.0) },
      uWarmCol: { value: new THREE.Vector3(0.60, 0.33, 0.14) },
      uInk: { value: new THREE.Vector3(0.012, 0.018, 0.045) },
    };

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.body = new THREE.Group();
    this.root.add(this.body);

    const COL = {
      ivory: '#cfc1a2', ivoryHat: '#d2c4a5', hair: '#d9cdb0', ivoryDark: '#a89a7f',
      skin: '#e3bd99', cloak: '#8e2f21', cloakIn: '#521a12', skirt: '#96382a',
      trim: '#c8b58f', belt: '#b39c76', boot: '#33241b', eye: '#261b17', amber: '#ffb64f',
    };
    this.colors = COL;

    this._buildHat(COL);
    this._buildHead(COL);
    this._buildCloak(COL);
    this._buildLegs(COL);
    this._buildGround();

    // 초기 위치: 단상 위, 뒤모습
    this.root.rotation.y = Math.PI;
  }

  /* material factory */
  toon(color, opt = {}) {
    const m = new THREE.ShaderMaterial({
      vertexShader: TOON_VERT, fragmentShader: TOON_FRAG, side: opt.side ?? THREE.FrontSide,
      uniforms: {
        uBase: { value: new THREE.Color(color) },
        uLightDir: this.U.uLightDir, uLightCol: this.U.uLightCol,
        uAmbTop: this.U.uAmbTop, uAmbBot: this.U.uAmbBot,
        uRimCol: this.U.uRimCol, uRimStr: { value: opt.rim ?? 0.55 },
        uWarmCol: this.U.uWarmCol, uWarm: { value: opt.warm ?? 0.30 },
        uTime: this.U.uTime, uWalk: this.U.uWalk, uFlutter: this.U.uFlutter,
        uFlutterAmt: { value: opt.flutter ?? 0.0 },
        uEmissive: { value: new THREE.Color(opt.emissive ?? '#000000') },
        uGlow: { value: opt.glow ?? 0.0 },
      },
    });
    return m;
  }

  ink(width = 0.0075, flutter = 0) {
    return new THREE.ShaderMaterial({
      vertexShader: INK_VERT, fragmentShader: INK_FRAG, side: THREE.BackSide,
      uniforms: {
        uInkWidth: { value: width }, uInk: this.U.uInk,
        uTime: this.U.uTime, uWalk: this.U.uWalk, uFlutter: this.U.uFlutter,
        uFlutterAmt: { value: flutter },
      },
    });
  }

  addPart(parent, geo, mat, inkW = 0.0075, flutter = 0) {
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    if (inkW > 0) {
      const om = new THREE.Mesh(geo, this.ink(inkW, flutter));
      om.renderOrder = -1;
      parent.add(om);
    }
    return mesh;
  }

  /* ── 벙거지 모자 ─────────────────────────────────────────────── */
  _buildHat(COL) {
    this.hat = new THREE.Group();
    this.hat.position.set(0, 0.726, -0.006);
    this.hat.rotation.x = -0.10;
    this.body.add(this.hat);

    const crownGeo = latheArc([
      [0.0005, 0.278], [0.030, 0.276], [0.062, 0.268], [0.090, 0.248], [0.112, 0.216],
      [0.128, 0.176], [0.137, 0.132], [0.139, 0.098], [0.136, 0.078],
    ], 0, Math.PI * 2, 44);
    // 모자 crown 은 머리 기준 좌표(로컬 y 0.078..0.278 → 월드 0.80..1.0)
    this.addPart(this.hat, crownGeo, this.toon(COL.ivoryHat, { rim: 0.42, flutter: 0.12 }), 0.0085, 0.12);

    const brimGeo = latheArc([
      [0.136, 0.080], [0.158, 0.074], [0.182, 0.066], [0.203, 0.056], [0.212, 0.044], [0.206, 0.036],
    ], 0, Math.PI * 2, 60);
    // 살랑이는 챙 물결
    {
      const p = brimGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const r = Math.hypot(x, z), a = Math.atan2(x, z), t = Math.max(0, (r - 0.136) / 0.076);
        const k = 1 + 0.045 * t * Math.sin(a * 3 + 0.6) + 0.018 * t * Math.sin(a * 5 - 1.1);
        p.setXYZ(i, x * k, y + 0.013 * t * Math.sin(a * 2.4 + 0.3) - 0.010 * t * t, z * k);
      }
      brimGeo.computeVertexNormals();
    }
    this.addPart(this.hat, brimGeo, this.toon(COL.ivoryHat, { side: THREE.DoubleSide, rim: 0.40 }), 0.0065);
  }

  /* ── 머리 · 얼굴 · 단발 ──────────────────────────────────────── */
  _buildHead(COL) {
    this.head = new THREE.Group();
    this.head.position.set(0, 0.722, 0);
    this.body.add(this.head);

    const face = new THREE.SphereGeometry(0.094, 32, 24);
    face.scale(1, 1.0, 0.955);
    this.addPart(this.head, face, this.toon(COL.skin, { rim: 0.30, warm: 0.30 }), 0.0055);

    // 단발(아이보리) — 뒤·옆 머리 + 앞머리
    const bob = new THREE.CylinderGeometry(0.101, 0.114, 0.112, 44, 1, true, 1.38, Math.PI * 2 - 2.76);
    bob.translate(0, -0.012, 0.004);
    bob.scale(1.02, 1, 0.985);
    this.addPart(this.head, bob, this.toon(COL.hair, { side: THREE.DoubleSide, rim: 0.5, flutter: 0.25 }), 0.0065, 0.25);

    const cap = new THREE.SphereGeometry(0.105, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.40);
    cap.scale(1.02, 1.0, 0.985);
    this.addPart(this.head, cap, this.toon(COL.hair, { side: THREE.DoubleSide, rim: 0.40 }), 0.0065);

    // 옆머리(귀밑으로 살짝) — 좌우 작은 둥근 판
    for (const s of [-1, 1]) {
      const side = new THREE.SphereGeometry(0.040, 16, 12);
      side.scale(0.55, 1.5, 0.95);
      side.translate(s * 0.089, -0.068, 0.018);
      this.addPart(this.head, side, this.toon(COL.hair, { rim: 0.45, flutter: 0.3 }), 0.0058, 0.3);
    }

    // 얼굴: 작고 둥근 점 눈 (입 없음)
    const eyeGeo = new THREE.SphereGeometry(0.0135, 14, 10);
    eyeGeo.scale(1, 1.25, 0.45);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, new THREE.MeshBasicMaterial({ color: COL.eye }));
      eye.position.set(s * 0.037, -0.006, 0.0875);
      this.head.add(eye);
    }
    // 볼의 은은한 따뜻함(아주 옅게)
    const blushMat = new THREE.MeshBasicMaterial({ color: '#e59a80', transparent: true, opacity: 0.09, depthWrite: false });
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CircleGeometry(0.021, 18), blushMat);
      b.position.set(s * 0.054, -0.033, 0.0785);
      b.rotation.y = s * 0.62; b.rotation.x = 0.08;
      this.head.add(b);
    }
  }

  /* ── 망토 · 소매 · 손 · 속옷(튜닉) ──────────────────────────── */
  _buildCloak(COL) {
    // 안쪽 몸통(망토 앞 여밈 틈으로 보임)
    const core = latheArc([[0.070, 0.640], [0.086, 0.585], [0.092, 0.500], [0.100, 0.440], [0.100, 0.400]], 0, Math.PI * 2, 28);
    this.addPart(this.body, core, this.toon(COL.cloakIn, { rim: 0.15, warm: 0.35 }), 0.004);

    // 망토 (앞 트인 A라인 케이프)
    const GAP = 0.30;
    const cloakGeo = latheArc([
      [0.080, 0.640], [0.104, 0.625], [0.146, 0.596], [0.176, 0.556], [0.200, 0.512],
      [0.226, 0.462], [0.252, 0.410], [0.276, 0.356], [0.297, 0.300], [0.310, 0.262],
      [0.314, 0.246], [0.300, 0.238],
    ], GAP, Math.PI * 2 - GAP, 64);
    this.cloakMesh = this.addPart(this.body, cloakGeo, this.toon(COL.cloak, { side: THREE.DoubleSide, rim: 0.62, flutter: 1.0, warm: 0.28 }), 0.0080, 1.0);

    // 후드 깃(목 둘레 두툼한 롤)
    const hood = new THREE.TorusGeometry(0.108, 0.040, 12, 36);
    hood.rotateX(Math.PI / 2 + 0.16);
    hood.scale(1.06, 1.0, 0.94);
    hood.translate(0, 0.612, -0.014);
    this.addPart(this.body, hood, this.toon('#8e2f20', { rim: 0.55, flutter: 0.15 }), 0.007, 0.15);

    // 망토 앞 여밈(가슴 호박 단추)
    const clasp = new THREE.SphereGeometry(0.022, 16, 12);
    clasp.scale(1, 1.15, 0.7);
    clasp.translate(0, 0.548, 0.106);
    this.addPart(this.body, clasp, this.toon(COL.amber, { emissive: '#ff9d3c', glow: 0.85, rim: 0.3 }), 0.004);

    // 등 뒤 호박빛 (원화 뒤모습의 망토 가운데 따뜻한 빛)
    const backGlow = new THREE.SphereGeometry(0.024, 16, 12);
    backGlow.scale(1.0, 1.25, 0.5);
    backGlow.translate(0, 0.508, -0.205);
    this.addPart(this.body, backGlow, this.toon(COL.amber, { emissive: '#ff9a3a', glow: 0.8, rim: 0.2 }), 0.003);

    // 허리끈 + 버클
    const belt = new THREE.TorusGeometry(0.118, 0.012, 8, 32);
    belt.rotateX(Math.PI / 2);
    belt.translate(0, 0.470, 0);
    this.addPart(this.body, belt, this.toon(COL.belt, { rim: 0.3 }), 0);

    // 소매(양팔) + 손 — 걷기 스윙용 그룹
    this.arms = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.166, 0.578, 0.004);
      arm.rotation.z = s * 0.40;
      this.body.add(arm);
      const sleeveGeo = new THREE.CylinderGeometry(0.044, 0.080, 0.290, 22, 1, true);
      sleeveGeo.translate(0, -0.145, 0);
      this.addPart(arm, sleeveGeo, this.toon(COL.cloak, { side: THREE.DoubleSide, rim: 0.55, flutter: 0.9, warm: 0.25 }), 0.0075, 0.9);
      // 소매 끝 어두운 안쪽
      const cuff = new THREE.CircleGeometry(0.078, 22);
      cuff.rotateX(Math.PI / 2);
      cuff.translate(0, -0.286, 0);
      const cm = new THREE.Mesh(cuff, new THREE.MeshBasicMaterial({ color: '#3c1610' }));
      arm.add(cm);
      const hand = new THREE.SphereGeometry(0.033, 16, 12);
      hand.translate(0, -0.282, 0.004);
      this.addPart(arm, hand, this.toon(COL.skin, { rim: 0.35 }), 0.0055);
      this.arms.push(arm);
    }

    // 튜닉 스커트(무릎까지)
    const skirtGeo = latheArc([
      [0.098, 0.505], [0.104, 0.470], [0.116, 0.420], [0.134, 0.352], [0.156, 0.276],
      [0.174, 0.205], [0.183, 0.168], [0.185, 0.150],
    ], 0, Math.PI * 2, 44);
    this.addPart(this.body, skirtGeo, this.toon(COL.skirt, { side: THREE.DoubleSide, rim: 0.45, flutter: 0.75, warm: 0.3 }), 0.0075, 0.75);

    // 밑단 크림 트림
    const trimGeo = latheArc([[0.180, 0.170], [0.186, 0.157], [0.188, 0.144], [0.183, 0.138]], 0, Math.PI * 2, 44);
    this.addPart(this.body, trimGeo, this.toon(COL.trim, { side: THREE.DoubleSide, rim: 0.35, flutter: 0.75 }), 0.006, 0.75);
  }

  /* ── 다리 · 부츠 ─────────────────────────────────────────────── */
  _buildLegs(COL) {
    this.legs = [];
    for (const s of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(s * 0.052, 0.200, 0);
      this.body.add(leg);

      const shaft = new THREE.CylinderGeometry(0.034, 0.043, 0.140, 18);
      shaft.translate(0, -0.072, 0);
      this.addPart(leg, shaft, this.toon(COL.boot, { rim: 0.35, warm: 0.25 }), 0.0065);

      const foot = new THREE.SphereGeometry(0.046, 18, 12);
      foot.scale(0.92, 0.62, 1.42);
      foot.translate(0, -0.152, 0.030);
      this.addPart(leg, foot, this.toon(COL.boot, { rim: 0.3, warm: 0.3 }), 0.0065);
      this.legs.push(leg);
    }
  }

  /* ── 발밑 그림자 · 빛 반사(은은한 바닥 광) ─────────────────── */
  _buildGround() {
    const shTex = radialTexture([2, 4, 14], 0.85, 1.6);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.56),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0.62, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.004, 0.03);
    this.root.add(sh);
    this.shadow = sh;

    const glTex = radialTexture([255, 176, 96], 0.7, 2.2);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.86),
      new THREE.MeshBasicMaterial({ map: glTex, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
    gl.rotation.x = -Math.PI / 2;
    gl.position.set(0, 0.006, 0.02);
    this.root.add(gl);
    this.glow = gl;

    const rimTex = radialTexture([150, 200, 255], 0.5, 2.4);
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.72),
      new THREE.MeshBasicMaterial({ map: rimTex, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(0, 0.008, 0.01);
    this.root.add(rim);
    this.rimPool = rim;
  }

  /* ── 매 프레임 갱신 ──────────────────────────────────────────── */
  update(dt, s) {
    // s: { time, walk (0..1), phase, yaw, onDais (0..1), zoom }
    this.U.uTime.value = s.time;
    this.U.uWalk.value = s.walk;
    this.U.uFlutter.value = 0.42 + 0.58 * s.walk;
    this.root.rotation.y = s.yaw;

    const ph = s.phase, w = s.walk;
    const swing = Math.sin(ph) * 0.62 * w;
    if (this.legs.length === 2) {
      this.legs[0].rotation.x = swing;
      this.legs[1].rotation.x = -swing;
    }
    if (this.arms.length === 2) {
      this.arms[0].rotation.x = -swing * 0.55 + Math.sin(s.time * 1.3) * 0.025 * (1 - w);
      this.arms[1].rotation.x = swing * 0.55 + Math.sin(s.time * 1.3 + 1.4) * 0.025 * (1 - w);
    }
    // 걷기 통통 + 숨쉬기
    const bob = Math.abs(Math.sin(ph)) * 0.020 * w + Math.sin(s.time * 1.55) * 0.0045 * (1 - w);
    this.body.position.y = bob;
    this.body.rotation.x = 0.05 * w;
    this.body.rotation.z = Math.sin(ph) * 0.028 * w;
    this.head.rotation.x = -0.03 * w + Math.sin(s.time * 1.1) * 0.01;
    this.head.rotation.z = Math.sin(s.time * 0.8 + 0.5) * 0.02 * (1 - w);

    // 바닥 빛: 단상 위에서는 호박빛이 살짝 돌고, 풀밭에서는 달빛만
    const on = s.onDais;
    this.glow.material.opacity = 0.10 + 0.30 * on * (0.85 + 0.15 * Math.sin(s.time * 1.4));
    this.rimPool.material.opacity = 0.10 + 0.10 * (1 - on);
    this.shadow.material.opacity = 0.58;
    for (const m of [this.cloakMesh]) { /* flutter uniforms shared */ }
  }

  /* 화면 좌표(px)에 발을 딛게 배치 — orthographic 카메라는 항상 고정, 루트를 이동 */
  place(sx, sy, charPx, vw, vh) {
    const hh = vh / (2 * charPx);
    const aspect = vw / vh;
    this.cam.left = -hh * aspect; this.cam.right = hh * aspect;
    this.cam.top = hh; this.cam.bottom = -hh;
    this.cam.updateProjectionMatrix();
    const D = 8;
    this.cam.position.set(0, Math.sin(this.pitch) * D, Math.cos(this.pitch) * D);
    this.cam.lookAt(0, 0, 0);
    this.root.position.set((sx - vw / 2) / charPx, (vh / 2 - sy) / (Math.cos(this.pitch) * charPx), 0);
  }
}
