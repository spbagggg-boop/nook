/* Nook 3D · 달빛 초원 — 코드로 생성하는 야간 호수 HDR 환경맵(PMREM) + 공용 텍스처 헬퍼
   외부 이미지/HDR 파일 요청 0. */
import * as THREE from 'three';

/** 해/달 방향 — 푸른 초원의 낮 해: 왼쪽 위 하늘에 걸려 초원과 호수에 빛기둥을 드리운다 (석문 뒤편) */
export const MOON_DIR = new THREE.Vector3(-0.40, 0.30, -1).normalize();

/**
 * 치트키 #2 — 실제 야간 호수 HDR 등방원통(equirectangular) 환경맵을 코드로 계산해
 * PMREMGenerator.fromEquirectangular 로 scene.environment 에 넣는다.
 * 값이 1.0을 크게 넘는(달 코어 30+) Float DataTexture 라 금속/벨벳/물/돌에 부드러운 코발트 달빛 셰인이 돈다.
 */
export function buildNightEnv(renderer) {
  const W = 512, H = 256;
  const data = new Float32Array(W * H * 4);
  const md = MOON_DIR;
  const azLen = Math.hypot(md.x, md.z) || 1;
  const mazX = md.x / azLen, mazZ = md.z / azLen;
  for (let j = 0; j < H; j++) {
    const v = (j + 0.5) / H;
    const lat = (v - 0.5) * Math.PI;       // -π/2(천저) .. +π/2(천정)
    const sy = Math.sin(lat), cl = Math.cos(lat);
    for (let i = 0; i < W; i++) {
      const u = (i + 0.5) / W;
      const lon = (u - 0.5) * Math.PI * 2;
      const sx = cl * Math.cos(lon), sz = cl * Math.sin(lon);
      let r, g, b;
      const dotMoon = sx * md.x + sy * md.y + sz * md.z;
      if (sy >= 0) {
        const k = Math.pow(Math.min(1, sy / 0.55), 0.75);
        r = THREE.MathUtils.lerp(0.085, 0.010, k);
        g = THREE.MathUtils.lerp(0.165, 0.024, k);
        b = THREE.MathUtils.lerp(0.345, 0.075, k);
        // 지평선 띠 (옅은 코발트·청록 안개)
        const hz = Math.exp(-sy * 16.0) * 0.17;
        r += hz * 0.34; g += hz * 0.66; b += hz * 1.0;
        // 달 광휘: 넓은 후광 → 좁은 코어 (HDR)
        const dm = Math.max(0, dotMoon);
        const halo = Math.pow(dm, 10) * 0.35 + Math.pow(dm, 90) * 1.6 + Math.pow(dm, 700) * 9.0 + Math.pow(dm, 4000) * 46.0;
        r += halo * 0.80; g += halo * 0.92; b += halo * 1.16;
        // 달 옆 따뜻한 금빛 테두리 (아이보리 #fbecb1)
        const warm = Math.pow(dm, 400) * 2.2;
        r += warm * 0.55; g += warm * 0.42; b += warm * 0.12;
      } else {
        // 아래 반구 = 거울 호수: 짙은 남청 + 달 반사 경로 + 미세 잔물살
        const k = Math.pow(Math.min(1, -sy / 0.8), 0.7);
        r = THREE.MathUtils.lerp(0.045, 0.008, k);
        g = THREE.MathUtils.lerp(0.105, 0.022, k);
        b = THREE.MathUtils.lerp(0.235, 0.062, k);
        const az = Math.abs(sx * mazX + sz * mazZ); // 달 방위와의 정렬도
        const streak = Math.pow(Math.max(0, az), 26) * (0.45 + 0.55 * Math.pow(1 - Math.min(1, -sy * 1.6), 2));
        const ripple = 0.72 + 0.28 * Math.sin(lon * 70 + lat * 120) * Math.sin(lat * 35);
        r += streak * ripple * 1.05; g += streak * ripple * 1.15; b += streak * ripple * 1.35;
        r += 0.02; g += 0.035; b += 0.06;
      }
      const o = (j * W + i) * 4;
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 1.0;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  rt.texture.name = 'night-lake-hdri-pmrem';
  return rt.texture;
}


/**
 * 푸른 초원(낮) 환경맵 — 파란 하늘·흰 구름띠·따뜻한 해 후광·초록 초원 반사.
 * world.scene.environment 전용(오행 방은 기존 야간 호수 env 유지). 외부 HDR 0.
 */
export function buildDayEnv(renderer, gain = 1.0) {
  const W = 512, H = 256;
  const data = new Float32Array(W * H * 4);
  const md = MOON_DIR;
  for (let j = 0; j < H; j++) {
    const v = (j + 0.5) / H;
    const lat = (v - 0.5) * Math.PI;
    const sy = Math.sin(lat), cl = Math.cos(lat);
    for (let i = 0; i < W; i++) {
      const u = (i + 0.5) / W;
      const lon = (u - 0.5) * Math.PI * 2;
      const sx = cl * Math.cos(lon), sz = cl * Math.sin(lon);
      let r, g, b;
      const dotSun = Math.max(0, sx * md.x + sy * md.y + sz * md.z);
      if (sy >= 0) {
        const k = Math.pow(Math.min(1, sy / 0.70), 0.72);
        // 지평선 옅은 하늘빛 → 천정 쪽 진한 푸른 하늘
        r = THREE.MathUtils.lerp(0.74, 0.17, k);
        g = THREE.MathUtils.lerp(0.87, 0.42, k);
        b = THREE.MathUtils.lerp(0.99, 0.86, k);
        // 흰 구름띠 (지평선 위 낮게)
        const band = Math.exp(-Math.pow((sy - 0.20) / 0.16, 2)) * (0.55 + 0.45 * Math.sin(lon * 9.0 + sy * 22.0));
        r = THREE.MathUtils.lerp(r, 0.98, Math.max(0, band) * 0.55);
        g = THREE.MathUtils.lerp(g, 0.99, Math.max(0, band) * 0.55);
        b = THREE.MathUtils.lerp(b, 1.0, Math.max(0, band) * 0.55);
        // 따뜻한 해 광휘 (HDR)
        const halo = Math.pow(dotSun, 8) * 0.55 + Math.pow(dotSun, 60) * 1.8 + Math.pow(dotSun, 500) * 9.0 + Math.pow(dotSun, 3000) * 40.0;
        r += halo * 1.02; g += halo * 0.97; b += halo * 0.82;
      } else {
        // 아래 = 초록 초원·호수 반사 (하늘 반사 + 초록 바닥)
        const k = Math.pow(Math.min(1, -sy / 0.8), 0.7);
        r = THREE.MathUtils.lerp(0.30, 0.15, k);
        g = THREE.MathUtils.lerp(0.52, 0.34, k);
        b = THREE.MathUtils.lerp(0.42, 0.24, k);
        r += 0.05; g += 0.06; b += 0.05 * (1 - k);
      }
      const o = (j * W + i) * 4;
      data[o] = r * gain; data[o + 1] = g * gain; data[o + 2] = b * gain; data[o + 3] = 1.0;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  rt.texture.name = 'day-blue-meadow-hdri-pmrem';
  return rt.texture;
}

/** 캔버스에 그린 픽셀을 DataTexture로 복사해 소유한다.
 *  (장시간 세션에서 브라우저가 연결되지 않은 2D 캔버스의 백업 저장소를 비워
 *   CanvasTexture가 투명해지는 문제를 막기 위해 — 모든 생성 텍스처는 이 경로로 만든다) */
export function canvasToDataTexture(canvas, { srgb = true, flipY = true, wrapS = THREE.ClampToEdgeWrapping, mipmaps = false, anisotropy = 1 } = {}) {
  const w = canvas.width, h = canvas.height;
  const g = canvas.getContext('2d');
  const src = g.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  if (flipY) {
    for (let y = 0; y < h; y++) {
      const s = (h - 1 - y) * w * 4, d = y * w * 4;
      out.set(src.subarray(s, s + w * 4), d);
    }
  } else {
    out.set(src);
  }
  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.flipY = false;
  tex.wrapS = wrapS;
  tex.magFilter = THREE.LinearFilter;
  if (mipmaps) { tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; }
  else { tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** 부드러운 원형 발광 스프라이트 텍스처 (가산 합성용) */
export function radialGlowTexture(size = 128, stops = [[0, 1], [0.25, 0.55], [0.55, 0.16], [1, 0]]) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [p, a] of stops) grd.addColorStop(p, `rgba(255,255,255,${a})`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return canvasToDataTexture(c, { srgb: true, flipY: true });
}

/** 부드러운 점 입자 텍스처 */
export function softDotTexture(size = 64) {
  return radialGlowTexture(size, [[0, 1], [0.3, 0.85], [0.62, 0.24], [1, 0]]);
}

/** 오행 룬 글리프 텍스처 — 원형 링 + 한 글자 (Pretendard, 세리프 없음) */
export function runeTexture(glyph, color = '#ffffff') {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  // 바깥 가는 링 + 작은 눈금 4개
  g.strokeStyle = color;
  g.globalAlpha = 0.5;
  g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 112, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 0.85;
  g.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r0 = i % 2 ? 96 : 90, r1 = 106;
    g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke();
  }
  // 글리프 — 또렷한 아이보리 코어 + 옅은 오행색 번짐 (밉맵 끔 → 멀리서도 글자가 산다)
  g.globalAlpha = 1;
  g.fillStyle = '#ffffff';
  g.shadowColor = color;
  g.shadowBlur = 12;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 136px "Pretendard Variable", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  g.shadowBlur = 10;
  g.fillText(glyph, 0, 8);      // 흰 글리프 한 번에 + 오행색 번짐 (여러 번 그리면 뭉개짐)
  g.shadowBlur = 0;
  return canvasToDataTexture(c, { srgb: true, flipY: true, anisotropy: 4 });
}

/** 세로 그라데이션 캔버스 텍스처 (미스트/빛기둥용) */
export function gradientTexture(stops) {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128);
  for (const [p, col] of stops) grd.addColorStop(p, col);
  g.fillStyle = grd; g.fillRect(0, 0, 8, 128);
  return canvasToDataTexture(c, { srgb: true, flipY: true });
}

/** 기준 구(球)형 공간을 감싸는 그라데이션 배경 셰이더 머티리얼 */
export function skyDomeMaterial({ top, mid, horizon, bottom = '#050a16', moonColor = '#fbecb1', halo = 0.5, moonDir = MOON_DIR }) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uMid: { value: new THREE.Color(mid) },
      uHorizon: { value: new THREE.Color(horizon) },
      uBottom: { value: new THREE.Color(bottom) },
      uMoonColor: { value: new THREE.Color(moonColor) },
      uMoonDir: { value: moonDir.clone() },
      uHalo: { value: halo },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 uTop, uMid, uHorizon, uBottom, uMoonColor, uMoonDir;
      uniform float uHalo, uTime;
      float hash(vec3 p){ p = fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col;
        if (h >= 0.0) {
          float k1 = smoothstep(0.0, 0.28, h);
          float k2 = smoothstep(0.22, 0.95, h);
          col = mix(uHorizon, uMid, k1);
          col = mix(col, uTop, k2);
        } else {
          col = mix(uHorizon, uBottom, smoothstep(0.0, -0.35, h));
        }
        // 달 주변 부드러운 후광
        float dm = max(dot(d, normalize(uMoonDir)), 0.0);
        col += uMoonColor * (pow(dm, 6.0) * 0.16 + pow(dm, 36.0) * 0.32) * uHalo * smoothstep(-0.05, 0.12, h);
        // 미세한 색 띠 완화용 디더
        col += (hash(vec3(gl_FragCoord.xy, uTime * 0.0)) - 0.5) * 0.006;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
