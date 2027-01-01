/* Nook 3D · 아이보리 헤어 8종 (SKY5 헤어 줄과 같은 순서)
   0 단발(GLB 실제 머리) · 1 긴 생머리 · 2 하이 번 · 3 웨이브 · 4 로우 포니테일 · 5 양갈래 번 · 6 숏컷 · 7 반묶음 리본
   1~7 은 부드러운 회전체·캡슐·곡선 튜브로 만든 3D 헤어 (머리 중심 원점, R=0.145 기준 단위 → character 가 GLB 머리에 맞춰 스케일). */
import * as THREE from 'three';

export const HAIR_NAMES = ['단발', '긴 생머리', '하이 번', '웨이브', '로우 포니테일', '양갈래 번', '숏컷', '반묶음 리본'];
const R = 0.145;

function makeMats() {
  // 밤 호수 원화 조명에서도 GLB 실제 머리(언릿 아이보리 채색)와 같은 아이보리로 읽히도록 자체 발광을 조금 섮는다
  const ivory = new THREE.MeshStandardMaterial({ color: '#f0e8d4', roughness: 0.88, metalness: 0.0, envMapIntensity: 0.25, emissive: new THREE.Color('#8a7e66'), emissiveIntensity: 0.62 });
  const ivoryShade = new THREE.MeshStandardMaterial({ color: '#dccfb4', roughness: 0.92, metalness: 0.0, envMapIntensity: 0.2, emissive: new THREE.Color('#6e6452'), emissiveIntensity: 0.55 });
  const ivoryDS = ivory.clone(); ivoryDS.side = THREE.DoubleSide;
  const ribbon = new THREE.MeshStandardMaterial({ color: '#b23a48', roughness: 0.8, metalness: 0.0, envMapIntensity: 0.2 });
  const gold = new THREE.MeshStandardMaterial({ color: '#e6bd78', roughness: 0.5, metalness: 0.35, emissive: new THREE.Color('#5a3a12'), emissiveIntensity: 0.3 });
  return { ivory, ivoryShade, ivoryDS, ribbon, gold };
}

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/** styleIdx 1..7 용 3D 헤어 그룹 (머리 중심 원점, R=0.145 단위) */
export function buildHair(styleIdx) {
  const M = makeMats();
  const g = new THREE.Group();
  g.name = 'nook-hair-' + styleIdx;
  g.scale.set(0.985, 1.035, 1.02);
  const hmesh = (geo, mat) => new THREE.Mesh(geo, mat || M.ivory);
  const cap = (scale, tilt, thetaLen) => { const geo = new THREE.SphereGeometry(R * scale, 40, 24, 0, Math.PI * 2, 0, thetaLen); geo.rotateX(tilt); return hmesh(geo, M.ivory); };
  const shell = (scale, thetaStart, thetaLen, faceGap) => hmesh(new THREE.SphereGeometry(R * scale, 40, 16, Math.PI / 2 + faceGap / 2, Math.PI * 2 - faceGap, thetaStart, thetaLen), M.ivory);
  const lock = (x, yTop, z, len, r, rz = 0, rx = 0, mat) => { const m = hmesh(new THREE.CapsuleGeometry(r, len, 6, 12), mat || M.ivory); m.position.set(x, yTop - len / 2, z); m.rotation.z = rz; m.rotation.x = rx; return m; };
  const curveTube = (pts, r, mat, segs = 24, rad = 8) => hmesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), segs, r, rad, false), mat || M.ivory);
  const wavyLock = (x0, yTop, z0, len, amp, r) => {
    const pts = [];
    for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push(new THREE.Vector3(x0 + Math.sin(u * 5.2 + x0 * 26) * amp * u + Math.sign(x0) * u * 0.025, yTop - len * u, z0 + Math.cos(u * 4.4 + x0 * 18) * amp * 0.5 * u)); }
    return hmesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 8, false), M.ivory);
  };
  const backPanel = (len, w = 0.112, z = -0.064, y = -0.22) => { const m = hmesh(new THREE.CapsuleGeometry(w, len, 8, 18), M.ivory); m.position.set(0, y, z); m.scale.set(1.08, 1, 0.46); return m; };
  // 앞머리: 앞면을 따라 아래 끝선이 둥글게 흐르는 절차 지오메트리 (가운데 살짝 갈라짐)
  function makeFringe(scale, peakTheta, centerTheta, phiHalf) {
    const seg = 40, rows = 6, r = R * scale, thetaTop = Math.PI * 0.05;
    const pos = [], idx = [];
    for (let i = 0; i <= rows; i++) {
      const u = i / rows;
      for (let j = 0; j <= seg; j++) {
        const phi = Math.PI / 2 + ((j / seg) * 2 - 1) * phiHalf;
        const d = Math.abs(phi - Math.PI / 2);
        let thEnd = centerTheta + (peakTheta - centerTheta) * Math.exp(-Math.pow((d - 0.40) / 0.22, 2));
        const w = smooth(phiHalf, phiHalf - 0.42, d);
        thEnd = lerp(Math.PI * 0.26, thEnd, w);
        const th = thetaTop + (thEnd - thetaTop) * u;
        pos.push(-Math.cos(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.sin(phi) * Math.sin(th) * r);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    return hmesh(geo, M.ivoryDS);
  }
  const baseCap = () => cap(1.042, -0.47, Math.PI * 0.5);
  // GLB 머리(얼굴 개구부)에 맞춘 앞머리: 살짝 낮게 내려와 이마를 부드럽게 덮는다
  const baseFringe = (sc, peak, center, phiHalf) => makeFringe(sc || 1.05, peak || 0.42 * Math.PI, center || 0.335 * Math.PI, phiHalf || 1.45);

  if (styleIdx === 1) {          // 긴 생머리
    g.add(baseCap()); g.add(baseFringe());
    g.add(shell(1.068, Math.PI * 0.41, Math.PI * 0.3, 1.42));
    g.add(backPanel(0.34, 0.118, -0.062, -0.235));
    g.add(curveTube([[-0.075, -0.36, -0.066], [-0.085, -0.46, -0.058], [-0.06, -0.55, -0.04]], 0.036, M.ivory));
    g.add(curveTube([[0.075, -0.36, -0.066], [0.085, -0.46, -0.058], [0.06, -0.55, -0.04]], 0.036, M.ivoryShade));
    g.add(curveTube([[0.0, -0.38, -0.07], [0.006, -0.5, -0.06], [0.0, -0.585, -0.045]], 0.04, M.ivory));
    g.add(lock(-0.108, -0.06, -0.03, 0.32, 0.048, -0.05, 0.03));
    g.add(lock(0.108, -0.06, -0.03, 0.32, 0.048, 0.05, 0.03));
    g.add(lock(-0.126, 0.01, 0.05, 0.27, 0.03, -0.035, 0.02));
    g.add(lock(0.126, 0.01, 0.05, 0.27, 0.03, 0.035, 0.02));
  } else if (styleIdx === 2) {   // 하이 번
    g.add(baseCap()); g.add(baseFringe(1.05, 0.41 * Math.PI, 0.33 * Math.PI));
    g.add(shell(1.05, Math.PI * 0.42, Math.PI * 0.18, 1.6));
    const bun = hmesh(new THREE.SphereGeometry(0.052, 22, 16), M.ivory); bun.position.set(0, 0.158, -0.028); bun.scale.set(1, 0.95, 0.92); g.add(bun);
    const coilA = hmesh(new THREE.TorusGeometry(0.044, 0.028, 10, 22), M.ivory); coilA.position.set(0, 0.158, -0.028); coilA.rotation.x = Math.PI / 2 - 0.1; g.add(coilA);
    const coilB = hmesh(new THREE.TorusGeometry(0.043, 0.024, 10, 22), M.ivoryShade); coilB.position.set(0, 0.158, -0.028); coilB.rotation.y = Math.PI / 2; coilB.rotation.z = 0.15; g.add(coilB);
    const wrap = hmesh(new THREE.TorusGeometry(0.05, 0.016, 8, 20), M.ivoryShade); wrap.position.set(0, 0.108, -0.026); wrap.rotation.x = Math.PI / 2 - 0.22; g.add(wrap);
    const pin = hmesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.2, 8), M.gold); pin.position.set(0.025, 0.17, -0.032); pin.rotation.z = Math.PI / 2 - 0.34; pin.rotation.y = 0.2; g.add(pin);
    const bead = hmesh(new THREE.SphereGeometry(0.016, 12, 10), M.gold); bead.position.set(0.116, 0.196, -0.022); g.add(bead);
  } else if (styleIdx === 3) {   // 웨이브
    g.add(baseCap()); g.add(baseFringe());
    g.add(shell(1.068, Math.PI * 0.41, Math.PI * 0.32, 1.42));
    g.add(backPanel(0.24, 0.1, -0.06, -0.18));
    g.add(wavyLock(-0.122, 0.0, -0.03, 0.4, 0.042, 0.044));
    g.add(wavyLock(-0.065, 0.01, -0.078, 0.42, 0.046, 0.046));
    g.add(wavyLock(0.0, 0.01, -0.092, 0.44, 0.044, 0.048));
    g.add(wavyLock(0.065, 0.01, -0.078, 0.42, 0.046, 0.046));
    g.add(wavyLock(0.122, 0.0, -0.03, 0.4, 0.042, 0.044));
    g.add(wavyLock(-0.128, 0.0, 0.04, 0.27, 0.02, 0.03));
    g.add(wavyLock(0.128, 0.0, 0.04, 0.27, 0.02, 0.03));
  } else if (styleIdx === 4) {   // 로우 포니테일
    g.add(baseCap()); g.add(baseFringe(1.05, 0.41 * Math.PI, 0.33 * Math.PI));
    g.add(shell(1.058, Math.PI * 0.42, Math.PI * 0.3, 1.48));
    const tie = hmesh(new THREE.TorusGeometry(0.044, 0.015, 8, 20), M.gold); tie.position.set(0, -0.05, -0.126); tie.rotation.x = 1.05; g.add(tie);
    g.add(curveTube([[0.0, -0.055, -0.13], [0.012, -0.17, -0.215], [0.004, -0.31, -0.245], [0.012, -0.45, -0.232]], 0.04, M.ivory));
    g.add(curveTube([[-0.03, -0.055, -0.125], [-0.047, -0.15, -0.196], [-0.042, -0.29, -0.226], [-0.03, -0.41, -0.214]], 0.032, M.ivory));
    g.add(curveTube([[0.03, -0.055, -0.125], [0.05, -0.14, -0.19], [0.045, -0.27, -0.222], [0.032, -0.385, -0.212]], 0.03, M.ivoryShade));
    g.add(curveTube([[0.008, -0.34, -0.245], [0.02, -0.42, -0.236], [0.036, -0.49, -0.222]], 0.02, M.ivoryShade));
  } else if (styleIdx === 5) {   // 양갈래 번
    g.add(baseCap()); g.add(baseFringe(1.05, 0.41 * Math.PI, 0.33 * Math.PI));
    g.add(shell(1.05, Math.PI * 0.42, Math.PI * 0.18, 1.6));
    for (const s of [-1, 1]) {
      const bun = hmesh(new THREE.SphereGeometry(0.056, 22, 18), M.ivory); bun.position.set(s * 0.118, -0.012, -0.072); g.add(bun);
      const coil = hmesh(new THREE.TorusGeometry(0.04, 0.02, 8, 20), M.ivoryShade); coil.position.set(s * 0.118, -0.012, -0.072); coil.rotation.y = Math.PI / 2; g.add(coil);
      const band = hmesh(new THREE.TorusGeometry(0.03, 0.011, 8, 18), M.ribbon); band.position.set(s * 0.1, 0.014, -0.05); band.rotation.z = s * 0.9; band.rotation.x = 0.25; g.add(band);
    }
  } else if (styleIdx === 6) {   // 숏컷
    g.add(cap(1.05, -0.45, Math.PI * 0.48));
    g.add(baseFringe(1.048, 0.39 * Math.PI, 0.31 * Math.PI));
    g.add(shell(1.056, Math.PI * 0.42, Math.PI * 0.17, 1.66));
    const tuft = hmesh(new THREE.SphereGeometry(0.042, 14, 10), M.ivoryShade); tuft.position.set(-0.04, 0.06, 0.115); tuft.scale.set(1.2, 0.5, 0.45); tuft.rotation.z = 0.4; g.add(tuft);
  } else {                       // 7 반묶음 리본
    g.add(baseCap()); g.add(baseFringe());
    g.add(shell(1.068, Math.PI * 0.41, Math.PI * 0.3, 1.42));
    g.add(backPanel(0.28, 0.112, -0.062, -0.21));
    g.add(curveTube([[-0.06, -0.33, -0.062], [-0.07, -0.42, -0.052], [-0.05, -0.49, -0.036]], 0.032, M.ivory));
    g.add(curveTube([[0.06, -0.33, -0.062], [0.07, -0.42, -0.052], [0.05, -0.49, -0.036]], 0.032, M.ivoryShade));
    const knot = hmesh(new THREE.SphereGeometry(0.048, 18, 14), M.ivory); knot.position.set(0, 0.128, -0.055); g.add(knot);
    for (const s of [-1, 1]) {
      const loop = hmesh(new THREE.SphereGeometry(0.048, 16, 12), M.ribbon); loop.position.set(s * 0.07, 0.134, -0.07); loop.scale.set(1.3, 0.8, 0.44); loop.rotation.z = s * 0.32; g.add(loop);
      const tailR = hmesh(new THREE.CapsuleGeometry(0.014, 0.085, 4, 8), M.ribbon); tailR.position.set(s * 0.036, 0.068, -0.078); tailR.rotation.z = s * 0.38; tailR.rotation.x = 0.16; g.add(tailR);
    }
    const bk = hmesh(new THREE.SphereGeometry(0.022, 12, 10), M.gold); bk.position.set(0, 0.128, -0.018); g.add(bk);
    g.add(lock(-0.124, 0.01, 0.05, 0.24, 0.028, -0.03, 0.02));
    g.add(lock(0.124, 0.01, 0.05, 0.24, 0.028, 0.03, 0.02));
  }
  return { group: g, R };
}
