/* Nook Walk 2.5D — 입체(3D) 여행자 캐릭터 v3 「우리가 만든 Nook 캐릭터」
 * 확정된 Nook 캐릭터(아이보리 단발·앞머리, 검붉은/올블랙 10번 비대칭 판초 · 호박빛 라인 · 별 문양,
 * 작은 둥근 점 눈 · 입 없음)를 리깅된 실물 GLB(nook_char_moves.glb, Idle/Walk 클립)로 불러와
 * 원화 배경 위 단상에 세운다. 밤 호수 톤: 푸른 달빛 + 아래 호박빛 바운스.
 */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';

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

export class Traveler {
  constructor() {
    this.scene = new THREE.Scene();
    this.pitch = 0.11;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.mixer = null; this.actions = {}; this.inner = null; this.model = null;
    this.footY = 0; this.time = 0;
    this.ready = this._load();
  }

  async _load() {
    const loader = new GLTFLoader();
    const gltf = await new Promise((res, rej) => loader.load('./assets/char/nook_char_moves.glb', res, undefined, rej));
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const s = 1.0 / size.y;                                  // 키 1.0 단위로 정규화
    const cx = (box.min.x + box.max.x) * 0.5, cz = (box.min.z + box.max.z) * 0.5;
    const wrap = new THREE.Group();
    wrap.add(model);
    wrap.scale.setScalar(s);
    this.footY = -box.min.y * s;
    wrap.position.set(-cx * s, this.footY, -cz * s);
    this.inner = wrap; this.model = model;
    this.root.add(wrap);

    model.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      o.frustumCulled = false;
      const m = o.material;
      if (m) {
        m.side = THREE.DoubleSide;
        m.metalness = 0; m.roughness = m.roughness ?? 0.85;
        if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4; }
        if ('emissive' in m) { m.emissive = new THREE.Color('#1a1208'); m.emissiveIntensity = 0.25; }
      }
    });

    // 밤 호수 조명: 위 푸른 달빛 + 아래 호박빛 단상 바운스 + 은은한 남색 앰비언트
    this.scene.add(new THREE.HemisphereLight(0xe6ecff, 0x5a4638, 2.3));
    const moon = new THREE.DirectionalLight(0xdbe7ff, 2.6); moon.position.set(-1.4, 2.6, 1.9); this.scene.add(moon);
    const fill = new THREE.DirectionalLight(0xfff0dc, 1.35); fill.position.set(0.3, 1.5, 3.0); this.scene.add(fill);
    const warm = new THREE.DirectionalLight(0xffa04a, 1.0); warm.position.set(0.2, -1.6, -1.2); this.scene.add(warm);
    const rim = new THREE.DirectionalLight(0x8fb4ff, 0.8); rim.position.set(0.6, 1.2, -2.2); this.scene.add(rim);

    // 애니메이션: Idle ↔ Walk 가중 블렌딩
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations || []) {
      const a = this.mixer.clipAction(clip);
      a.enabled = true; a.play(); a.setEffectiveWeight(0);
      this.actions[clip.name] = a;
    }
    if (this.actions.Idle) { this.actions.Idle.setEffectiveWeight(1); this.actions.Idle.time = 0.4; }
    if (this.actions.Walk) { this.actions.Walk.setEffectiveWeight(0); this.actions.Walk.timeScale = 1.15; }
    this.animNames = Object.keys(this.actions);
    this.mixer.update(0.001);

    // 발밑 그림자 · 호박빛 바닥 광 · 달빛 풀
    const shTex = radialTexture([2, 4, 14], 0.85, 1.6);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.46), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0.60, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.004, 0.02); this.root.add(sh); this.shadow = sh;
    const glTex = radialTexture([255, 176, 96], 0.7, 2.2);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.78), new THREE.MeshBasicMaterial({ map: glTex, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
    gl.rotation.x = -Math.PI / 2; gl.position.set(0, 0.006, 0.02); this.root.add(gl); this.glow = gl;
    const rimTex = radialTexture([150, 200, 255], 0.5, 2.4);
    const rp = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.66), new THREE.MeshBasicMaterial({ map: rimTex, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
    rp.rotation.x = -Math.PI / 2; rp.position.set(0, 0.008, 0.01); this.root.add(rp); this.rimPool = rp;

    this.root.rotation.y = Math.PI;
  }

  /* s: { time, walk (0..1), phase, yaw, onDais, zoom } */
  update(dt, s) {
    if (!this.inner) return;
    this.time += dt;
    this.root.rotation.y = s.yaw;
    const w = Math.max(0, Math.min(1, s.walk || 0));
    if (this.mixer) {
      const idle = this.actions.Idle, walk = this.actions.Walk;
      if (idle) idle.setEffectiveWeight(1 - w);
      if (walk) { walk.setEffectiveWeight(w); walk.timeScale = 1.0 + 0.35 * w; }
      this.mixer.update(dt);
    }
    // 걷기 통통 + 숨쉬기(미세) — 리깅 애니 위에 얹는 가벼운 바운스
    const ph = s.phase || 0;
    const bob = w > 0.02 ? Math.abs(Math.sin(ph)) * 0.012 * w : Math.sin(this.time * 1.55) * 0.004;
    this.inner.position.y = this.footY + bob;
    this.inner.rotation.x = 0.03 * w;
    this.inner.rotation.z = Math.sin(ph) * 0.02 * w;

    const on = s.onDais ?? 1;
    this.glow.material.opacity = 0.10 + 0.30 * on * (0.85 + 0.15 * Math.sin(this.time * 1.4));
    this.rimPool.material.opacity = 0.10 + 0.10 * (1 - on);
  }

  /* 화면 좌표(px)에 발을 딛게 배치 — orthographic 카메라는 항상 고정, 루트를 이동 */
  place(sx, sy, charPx, vw, vh) {
    const hh = vh / (2 * charPx);
    const aspect = vw / vh;
    this.cam.left = -hh * aspect; this.cam.right = hh * aspect;
    this.cam.top = hh; this.cam.bottom = -hh;
    this.cam.updateProjectionMatrix();
    const D = 10;
    this.cam.position.set(0, Math.sin(this.pitch) * D, Math.cos(this.pitch) * D);
    this.cam.lookAt(0, 0, 0);
    this.root.position.set((sx - vw / 2) / charPx, (vh / 2 - sy) / (Math.cos(this.pitch) * charPx), 0);
  }
}
