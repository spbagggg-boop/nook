/* Nook 3D · 얼굴 데칼 레이어
 * GLB 아틀라스의 얼굴 UV 섬은 128px 뿐이라 0.8m 클로즈업에서 뭉개지고, 점눈 2개뿐이라 입이 없어 무섭다.
 * → 얼굴 앞면을 따라 붙는 곡면 패치(하이트그리드, tools/make_face.py 생성)에
 *   고해상도 얼굴 그림(assets/nook_face.png, 1024², RGBA)을 얹는다. GLB 원본은 그대로.
 * - 패치 정점은 GLB 로컬(raw) 좌표 — model 아래에 붙여 같은 스케일·정렬·바람 흔들림을 공유한다.
 * - 반투명 캐릭터의 앞면 패스가 깊이를 쓴 뒤(renderOrder 2) 그 위에 그려지므로(renderOrder 3)
 *   앞머리(깊이 더 가까움)에 자동으로 가려지고, 얼굴 위에서만 또렷하게 보인다.
 */
import * as THREE from 'three';
import { FACE_DECAL } from './face_data.js';

const SWAY_GLSL = `
       float hf = smoothstep(-0.2, 0.5, transformed.y);
       float swA = 0.0042 + 0.0095 * uMove;
       transformed.x += sin(uTime * 1.35 + transformed.y * 4.2) * swA * hf;
       transformed.z += cos(uTime * 1.05 + transformed.y * 3.4) * swA * 0.62 * hf;`;

export function buildFaceDecal(uniforms) {
  const { bbox, grid: N, offset, heights } = FACE_DECAL;
  const [x0, y0, x1, y1] = bbox;
  const dx = (x1 - x0) / (N - 1), dy = (y1 - y0) / (N - 1);
  const H = (i, j) => heights[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))];
  // 노멀 전용으로 살짝 부드린 하이트 (UV 섬 경계의 z 단차가 음영 주름으로 보이지 않게) — 위치 z 는 실제 H 를 그대로 쓴다
  const HS = new Float32Array(N * N);
  for (let pass = 0; pass < 12; pass++) {
    const src = pass === 0 ? heights : HS;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(N - 1, j + 1);
        HS[j * N + i] = pass === 0
          ? (src[j * N + i0] + 2 * src[j * N + i] + src[j * N + i1]) * 0.25
          : (src[j0 * N + i] + 2 * src[j * N + i] + src[j1 * N + i]) * 0.25;
      }
    }
  }
  const HH = (i, j) => HS[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))];

  const pos = new Float32Array(N * N * 3);
  const nor = new Float32Array(N * N * 3);
  const uv = new Float32Array(N * N * 2);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 3;
      const x = x0 + i * dx, y = y0 + j * dy, z = H(i, j);
      const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1);
      const j0 = Math.max(0, j - 1), j1 = Math.min(N - 1, j + 1);
      const dzdx = (HH(i1, j) - HH(i0, j)) / ((i1 - i0) * dx);
      const dzdy = (HH(i, j1) - HH(i, j0)) / ((j1 - j0) * dy);
      const inv = 1 / Math.hypot(dzdx, dzdy, 1);
      const nx = -dzdx * inv, ny = -dzdy * inv, nz = inv;
      pos[k] = x + nx * offset;
      pos[k + 1] = y + ny * offset;
      pos[k + 2] = z + nz * offset;
      nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
      const q = (j * N + i) * 2;
      uv[q] = (x - x0) / (x1 - x0);
      uv[q + 1] = (y1 - y) / (y1 - y0);   // flipY=false → v=0 이 이미지 위
    }
  }
  const idx = new Uint32Array((N - 1) * (N - 1) * 6);
  let t = 0;
  for (let j = 0; j < N - 1; j++) {
    for (let i = 0; i < N - 1; i++) {
      const a = j * N + i, b = j * N + i + 1, c = (j + 1) * N + i + 1, d = (j + 1) * N + i;
      idx[t++] = a; idx[t++] = b; idx[t++] = c;
      idx[t++] = a; idx[t++] = c; idx[t++] = d;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  // 얼굴은 장면의 밤 조명에서도 또렷하고 따뜻하게 — 약한 자체 발광(emissiveMap=같은 그림)으로 그림자를 들어 올린다
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.5,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.FrontSide,
    emissive: new THREE.Color('#ffcf9e'),
    emissiveIntensity: 0.30,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });

  // 캐릭터와 같은 밤바람 흔들림(정점 셰이더) — 얼굴이 머리카락과 어긋나지 않게
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uMove = uniforms.uMove;
    shader.vertexShader = 'uniform float uTime;\nuniform float uMove;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>' + SWAY_GLSL
    );
  };
  mat.customProgramCacheKey = () => 'nook-face-decal-v5';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'nook-face-decal';
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;

  return {
    mesh, mat,
    info: {
      name: 'nook-face-decal', grid: N, verts: N * N, tris: (N - 1) * (N - 1) * 2,
      bbox: [x0, y0, x1, y1], offset,
      renderOrder: mesh.renderOrder, opacity: mat.opacity,
      texture: 'assets/nook_face.png',
    },
  };
}
