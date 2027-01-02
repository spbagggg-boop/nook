/* Nook 3D · 달빛 초원 — main: 렌더러·카메라·이동·전환(0.4s)·문/옷장/사운드 연결 + 검증용 window.__nook */
import * as THREE from 'three';
import { buildNightEnv, radialGlowTexture } from './env.js';
import { MeadowWorld, GATES, MEADOW_RADIUS, GATE_TRIGGER, groundHeight, terrainHeight, DAIS, SPAWN, WATER_Y } from './world.js';
import { RoomStage, ROOM_INFO, ROOM_WALK_RADIUS, ROOM_FLOOR_RADIUS, ROOM_SCALE } from './rooms.js';
import { Character, CHAR_FACE_Y, CHAR_BODY_Y, CHAR_HEIGHT, GESTURE_IDS } from './character.js';
import { HAIR_NAMES } from './hair.js';
import { Controls } from './controls.js';
import { NookAudio } from './audio.js';
import { Closet } from './closet.js';
import { PainterPost } from './post.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TRANSITION_DUR = 0.4;
const MAX_SPEED = 2.9;
const MEADOW_EXPOSURE = 1.0;

const el = {
  canvas: $('#stage'), loader: $('#loader'), ldFill: $('#ldFill'),
  topBar: $('#topBar'), brand: $('#brand'), btnMute: $('#btnMute'),
  roomBar: $('#roomBar'), btnBack: $('#btnBack'), roomTitle: $('#roomTitle'), roomSub: $('#roomSub'),
  gateLabels: $('#gateLabels'), hint: $('#hint'),
  joyZone: $('#joyZone'), joy: $('#joy'), joyKnob: $('#joyKnob'),
  btnCloset: $('#btnCloset'), btnClosetClose: $('#btnClosetClose'),
  closetSheet: $('#closetSheet'), closetGrid: $('#closetGrid'),
  fade: $('#fade'), toast: $('#toast'),
  charLabel: $('#charLabel'), dock: $('#dock'), btnHair: $('#btnHair'), btnMotion: $('#btnMotion'),
  hairTray: $('#hairTray'), motionTray: $('#motionTray'),
};

const S = {
  ready: false, mode: 'meadow', activeRoom: null,
  time: 0, frames: 0, fps: 0, calls: 0, triangles: 0,
  capture: false, transition: null, lastTransition: null,
  hintAuto: true, gateCooldown: 0.4,
};

let renderer, camera, sceneEnv, world, rooms, char, controls, audio, closet, post;
let charFx, blobShadow, groundRing;
let fadeVal = 0;
let capture = false;
let lastFrame = performance.now(), fpsT = performance.now(), fpsFrames = 0;
const cam = { yaw: 0.05, pitch: 0.09, dist: 8.2, distTarget: 8.2, targetY: 0.82, vyaw: 0, vpitch: 0 };
let meadowView = null;
const vel = { x: 0, z: 0, heading: 0 };
let toastTimer = null;
let lastGateEls = new Map();
let tr = null;
let lastJoyEnabled = null, lastOrbitEnabled = null;

const gateById = Object.fromEntries(GATES.map((g) => [g.id, g]));

async function waitFont() {
  // 룬(목·화·토·금·수) 텍스처를 그리기 전에 Pretendard Variable 한글 글리프가 실제로 준비될 때까지 기다린다
  const spec = '800 118px "Pretendard Variable"';
  try {
    for (let i = 0; i < 80; i++) {
      try { await document.fonts.load(spec, '목화토금수'); } catch (e) { /* noop */ }
      if (document.fonts.check(spec, '목화토금수')) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    await document.fonts.ready;
  } catch (e) { /* 폴트 폴백 */ }
}

async function boot() {
  // 0) 폰트( Pretendard ) 준비 — 룬 텍스처가 같은 글꼴로 그려지도록
  await waitFont();
  if (el.ldFill) el.ldFill.style.width = '12%';

  // 1) 렌더러
  renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.setClearColor(0x06122e, 1);
  post = new PainterPost(renderer);
  resize();
  camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.05, 420);

  // 2) 환경맵 — 야간 호수 HDR(PMREM): 광장·오행 방 모두 같은 밤빛 환경
  const envTex = buildNightEnv(renderer);
  if (el.ldFill) el.ldFill.style.width = '30%';

  // 3) 무대 — 밤 호수 원화 360° 파노라마 월드
  world = new MeadowWorld();
  world.scene.environment = envTex;
  world.scene.environmentIntensity = 0.55;
  world.setDpr(renderer.getPixelRatio());
  rooms = new RoomStage(envTex);
  rooms.setDpr(renderer.getPixelRatio());
  if (el.ldFill) el.ldFill.style.width = '48%';

  // 4) 실제 .glb 캐릭터
  char = new Character();
  const info = await char.load('assets/nook_doll_moves.glb', (p) => {
    if (el.ldFill) el.ldFill.style.width = (48 + p * 44).toFixed(0) + '%';
  });
  world.scene.add(char.root);
  char.root.position.set(SPAWN.x, groundHeight(SPAWN.x, SPAWN.z), SPAWN.z);
  // 기본 시점은 뒤모습 — 여행자가 원화의 호수와 빛나는 구름을 바라본다 (둥근 바위 단상 위)
  char.root.rotation.y = Math.PI;
  vel.heading = Math.PI;

  // 발밑 부드러운 그림자 + 은은한 달빛 고리 (초원에서만)
  charFx = new THREE.Group();
  const shadowTex = radialGlowTexture(128, [[0, 1], [0.4, 0.78], [0.78, 0.26], [1, 0]]);
  blobShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.92).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadowTex, color: 0x0b2436, transparent: true, opacity: 0.34, depthWrite: false })
  );
  blobShadow.position.y = 0.021;
  charFx.add(blobShadow);
  groundRing = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.60, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf2f9ff, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  groundRing.position.y = 0.028;
  charFx.add(groundRing);
  world.scene.add(charFx);

  // 5) 사운드 (절차적 WebAudio) — 첫 사용자 제스처(pointerdown·touchstart·keydown·click) 전에는 AudioContext를 만들지 않는다
  audio = new NookAudio();
  let audioUnlocked = false;
  const unlockAudio = () => {
    if (audioUnlocked) return;
    audioUnlocked = true;
    ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((ev) => window.removeEventListener(ev, unlockAudio, true));
    audio.resume();
  };
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((ev) => window.addEventListener(ev, unlockAudio, { capture: true, passive: true }));

  // 6) 옷장
  closet = new Closet({
    sheet: el.closetSheet, grid: el.closetGrid,
    onOpenChange: (open) => {
      document.body.classList.toggle('closet-open', open);
      if (open) { audio.ui('open'); controls.setJoy(0, 0); }
      else audio.ui('close');
      el.btnCloset.setAttribute('aria-label', open ? '옷장 닫기' : '옷장 열기');
    },
    onPick: (n, active, name) => {
      if (active) { audio.ui('tap'); showToast('10번 · 먹빛 비대칭 망토를 입고 있어요'); }
      else { audio.ui('deny'); showToast(`${n}번 옷은 준비 중 (0원 3D 변환 대기)`); }
    },
  });

  // 7) 입력
  controls = new Controls({
    canvas: el.canvas, joyZone: el.joyZone, joy: el.joy, knob: el.joyKnob,
    onGesture: () => { audio.resume(); },
    onOrbit: (dx, dy) => {
      if (S.transition && S.transition.active) return;
      cam.yaw -= dx * 0.0075;
      cam.pitch = clamp(cam.pitch + dy * 0.0046, -0.05, 1.02);
      cam.vyaw = -dx * 0.0075; cam.vpitch = dy * 0.0046;
    },
    onOrbitEnd: () => { /* 관성은 sim에서 감쇠 */ },
    onZoom: (factor) => {
      if (S.transition && S.transition.active) return;
      cam.distTarget = clamp(cam.distTarget * factor, 0.8, 12.5);
      cam.vyaw = 0; cam.vpitch = 0;
    },
  });

  // 8) 버튼·문 라벨·페이드
  buildGateLabels();
  buildHairTray();
  buildMotionTray();
  bindUi();
  window.addEventListener('resize', resize);

  audio.playScene('meadow');

  // 9) 첫 화면 준비 완료
  renderer.compile(world.scene, camera);
  sim(0.016, true);          // 카메라·라벨 첫 계산
  render();
  if (el.ldFill) el.ldFill.style.width = '100%';
  S.ready = true;
  window.__nook.ready = true;
  document.body.classList.remove('loading');
  document.body.classList.add('ready');
  setTimeout(() => el.loader.classList.add('hide'), 120);
  lastFrame = performance.now(); fpsT = performance.now();
  requestAnimationFrame(tick);
  return info;
}

/* ───────────────────────── UI 바인딩 ───────────────────────── */
function bindUi() {
  el.btnMute.addEventListener('click', () => {
    audio.resume();
    const m = audio.toggleMute();
    document.body.classList.toggle('muted', m);
    el.btnMute.setAttribute('aria-label', m ? '소리 켜기' : '소리 끄기');
    el.btnMute.title = m ? '소리 켜기' : '소리 끄기';
    if (!m) audio.ui('tap');
    showToast(m ? '소리 꺼짐' : '소리 켜짐');
  });
  el.btnCloset.addEventListener('click', () => {
    audio.resume();
    if (S.transition && S.transition.active) return;
    if (S.mode !== 'meadow') return;
    closet.setOpen(!closet.isOpen);
  });
  el.btnClosetClose.addEventListener('click', () => closet.setOpen(false));
  el.btnHair.addEventListener('click', () => {
    audio.resume(); audio.ui('tap');
    const open = el.hairTray.classList.contains('off');
    el.hairTray.classList.toggle('off', !open); el.motionTray.classList.add('off');
    el.btnHair.classList.toggle('on', open); el.btnMotion.classList.remove('on');
    el.btnHair.setAttribute('aria-pressed', open ? 'true' : 'false');
    el.btnMotion.setAttribute('aria-pressed', 'false');
  });
  el.btnMotion.addEventListener('click', () => {
    audio.resume(); audio.ui('tap');
    const open = el.motionTray.classList.contains('off');
    el.motionTray.classList.toggle('off', !open); el.hairTray.classList.add('off');
    el.btnMotion.classList.toggle('on', open); el.btnHair.classList.remove('on');
    el.btnMotion.setAttribute('aria-pressed', open ? 'true' : 'false');
    el.btnHair.setAttribute('aria-pressed', 'false');
  });
  el.btnBack.addEventListener('click', () => { audio.resume(); exitRoom(); });
  // 옷장 시트 바깥(위쪽 초원)을 누르면 닫기
  el.canvas.addEventListener('pointerdown', () => { if (closet.isOpen) closet.setOpen(false); });
  el.joyZone.addEventListener('pointerdown', () => { if (closet.isOpen) closet.setOpen(false); });
  el.hint.addEventListener('click', () => hideHint());
}

function buildGateLabels() {
  for (const g of GATES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gate-label hidden';
    b.dataset.id = g.id;
    b.style.setProperty('--el', g.color);
    b.setAttribute('aria-label', `${g.name} — ${g.sub}, 들어가기`);
    b.title = `${g.sub} · 들어가기`;
    b.innerHTML = `<i class="gl-dot"></i><span class="gl-name">${g.name}</span><span class="gl-arrow">›</span>`;
    b.addEventListener('click', () => {
      audio.resume();
      if (S.mode !== 'meadow' || (S.transition && S.transition.active) || closet.isOpen) return;
      enterRoom(g.id);
    });
    el.gateLabels.appendChild(b);
    lastGateEls.set(g.id, b);
  }
}

function buildHairTray() {
  el.hairTray.innerHTML = '';
  for (let i = 0; i < HAIR_NAMES.length; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'wh-btn' + (i === 0 ? ' on' : ''); b.dataset.h = String(i);
    b.setAttribute('role', 'option'); b.setAttribute('aria-label', HAIR_NAMES[i] + ' 머리');
    b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    b.title = HAIR_NAMES[i];
    b.innerHTML = `<img src="assets/hair/hair_${i}.png" alt="" draggable="false">`;
    b.addEventListener('click', () => {
      audio.resume(); audio.ui('tap');
      const r = char.setHair(i);
      el.hairTray.querySelectorAll('.wh-btn').forEach((x) => { const on = +x.dataset.h === i; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
      showToast(`머리 ${i + 1}번 · ${HAIR_NAMES[i]}`);
    });
    el.hairTray.appendChild(b);
  }
}

const MOTION_LABELS = [['wave', '인사'], ['bounce', '통통'], ['bow', '절'], ['spin', '빙글'], ['jump', '점프'], ['happy', '신남'], ['sad', '시무룩']];
function buildMotionTray() {
  el.motionTray.innerHTML = '';
  for (const [id, label] of MOTION_LABELS) {
    if (!GESTURE_IDS.includes(id)) continue;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mchip'; b.dataset.m = id; b.textContent = label;
    b.setAttribute('role', 'menuitem');
    b.addEventListener('click', () => {
      audio.resume(); audio.ui('tap');
      char.play(id);
      showToast(label);
    });
    el.motionTray.appendChild(b);
  }
}

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
}

function hideHint() {
  S.hintAuto = false;
  el.hint.classList.add('off');
}

function resize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const dpr = renderer.getPixelRatio();
  if (world) world.setDpr(dpr);
  if (rooms) rooms.setDpr(dpr);
  if (post) post.setSize(w, h, dpr);
}

/* ───────────────────────── 0.4초 페이드 전환 ───────────────────────── */
function startTransition(kind, id, swapFn) {
  if (S.transition && S.transition.active) return;
  const wall0 = performance.now();
  S.transition = { active: true, phase: 'out', t: 0, dur: TRANSITION_DUR, kind, id, swapFn, wall0, wallMid: 0 };
  el.fade.style.pointerEvents = 'auto';
  if (kind === 'enter') audio.ui('gate'); else audio.ui('tap');
}

function simTransition(dt) {
  const t = S.transition;
  if (!t || !t.active) { if (fadeVal !== 0) { fadeVal = 0; el.fade.style.opacity = '0'; } return; }
  t.t += dt;
  if (t.phase === 'out') {
    fadeVal = clamp(t.t / t.dur, 0, 1);
    if (t.t >= t.dur - 1e-6) {
      fadeVal = 1;
      t.wallMid = performance.now();
      t.outWallMs = t.wallMid - t.wall0;
      t.swapFn();
      t.phase = 'in';
      t.t = 0;
    }
  } else {
    fadeVal = 1 - clamp(t.t / t.dur, 0, 1);
    if (t.t >= t.dur - 1e-6) {
      fadeVal = 0;
      const wallEnd = performance.now();
      S.lastTransition = {
        kind: t.kind, id: t.id, duration: t.dur, phases: ['out', 'in'],
        outWallMs: Math.round(t.outWallMs), inWallMs: Math.round(wallEnd - t.wallMid), wallMs: Math.round(wallEnd - t.wall0),
        simOut: t.dur, simIn: t.dur, at: Date.now(),
      };
      S.transition = null;
      el.fade.style.pointerEvents = 'none';
    }
  }
  el.fade.style.opacity = fadeVal.toFixed(3);
}

function setRoomUi(id) {
  if (id) {
    const info = ROOM_INFO[id];
    el.roomTitle.textContent = info.title;
    el.roomSub.textContent = info.sub;
    el.roomBar.classList.remove('off');
    el.roomBar.setAttribute('aria-hidden', 'false');
    document.body.classList.add('room');
  } else {
    el.roomBar.classList.add('off');
    el.roomBar.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('room');
  }
}

function enterRoom(id) {
  if (S.mode !== 'meadow' || (S.transition && S.transition.active)) return;
  if (closet.isOpen) closet.setOpen(false);
  meadowView = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.distTarget, target: cam.distTarget };
  startTransition('enter', id, () => {
    if (char.root.parent) char.root.parent.remove(char.root);
    const room = rooms.rooms[id];
    room.scene.add(char.root);
    char.root.position.set(0, 0, 0);
    char.root.rotation.y = Math.PI;      // 방 안 소품 쪽을 바라보는 뒤모습 (광장과 같은 기본 시점)
    vel.heading = Math.PI;
    char.play(null);
    char.setWalk(0);
    vel.x = 0; vel.z = 0;
    S.mode = 'room';
    S.activeRoom = id;
    audio.playScene(id);
    setRoomUi(id);
    // 방 기본 시점 — 넓어진 방(반경 21.6m)이 한눈에 보이도록 조금 뒤에서
    cam.yaw = 0.17 + (id === 'water' ? -0.1 : 0); cam.pitch = 0.15; cam.dist = cam.distTarget = 7.4;
    cam.vyaw = 0; cam.vpitch = 0;
  });
}

function exitRoom() {
  if (S.mode !== 'room' || (S.transition && S.transition.active)) return;
  const id = S.activeRoom;
  startTransition('exit', id, () => {
    if (char.root.parent) char.root.parent.remove(char.root);
    world.scene.add(char.root);
    const g = gateById[id];
    // 문에서 안쪽으로 1.8m 물러난 자리로 — 바로 다시 빨려들지 않게
    const r = Math.hypot(g.x, g.z);
    const ix = -g.x / r, iz = -g.z / r;
    char.root.position.set(g.x + ix * 1.9, groundHeight(g.x + ix * 1.9, g.z + iz * 1.9), g.z + iz * 1.9);
    char.root.scale.setScalar(1);
    char.root.rotation.y = Math.atan2(ix, iz);
    vel.x = 0; vel.z = 0; vel.heading = char.root.rotation.y;
    char.play(null); char.setWalk(0);
    S.mode = 'meadow';
    S.activeRoom = null;
    audio.playScene('meadow');
    setRoomUi(null);
    if (meadowView) { cam.yaw = meadowView.yaw; cam.pitch = meadowView.pitch; cam.dist = cam.distTarget = meadowView.dist; }
    cam.vyaw = 0; cam.vpitch = 0;
    S.gateCooldown = 1.1;
  });
}

/* ───────────────────────── 시뮬레이션 (결정적 스텝 가능) ───────────────────────── */
function sim(dt, first = false) {
  S.time += dt;
  const time = S.time;

  simTransition(dt);

  const busy = !!(S.transition && S.transition.active);
  const canMove = (S.mode === 'meadow' || S.mode === 'room') && !closet.isOpen && !busy;
  const joyOn = canMove;
  const orbitOn = !busy;
  if (joyOn !== lastJoyEnabled) { controls.setJoyEnabled(joyOn); lastJoyEnabled = joyOn; }
  if (orbitOn !== lastOrbitEnabled) { controls.setOrbitEnabled(orbitOn); lastOrbitEnabled = orbitOn; }

  // 카메라 궤도 관성
  if (!controls.orbitDragging) {
    const decay = Math.pow(0.0025, dt); // 빠르게 잦아듦
    cam.yaw += cam.vyaw; cam.pitch = clamp(cam.pitch + cam.vpitch, -0.05, 1.02);
    cam.vyaw *= decay; cam.vpitch *= decay;
    if (Math.abs(cam.vyaw) < 1e-5) cam.vyaw = 0;
    if (Math.abs(cam.vpitch) < 1e-5) cam.vpitch = 0;
  }
  cam.dist += (cam.distTarget - cam.dist) * (1 - Math.exp(-dt * 12));

  // ── 이동 ──
  let mv = { x: 0, y: 0, len: 0 };
  if (canMove) mv = controls.moveVector();
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  let dx = fx * mv.y + rx * mv.x, dz = fz * mv.y + rz * mv.x;
  const dl = Math.hypot(dx, dz);
  if (dl > 1) { dx /= dl; dz /= dl; }
  const tvx = dx * MAX_SPEED, tvz = dz * MAX_SPEED;
  const acc = 1 - Math.exp(-dt * 11);
  vel.x += (tvx - vel.x) * acc;
  vel.z += (tvz - vel.z) * acc;
  if (Math.abs(vel.x) < 0.003) vel.x = 0;
  if (Math.abs(vel.z) < 0.003) vel.z = 0;
  const speed = Math.hypot(vel.x, vel.z);

  if (S.mode === 'meadow' || S.mode === 'room') {
    const ox = char.root.position.x, oz = char.root.position.z;
    let nx = ox + vel.x * dt;
    let nz = oz + vel.z * dt;
    // 경계 충돌: 초원은 원형 경계 + 물속·선돌, 방 안은 넓어진 방의 둘레(ROOM_WALK_RADIUS)
    const bound = S.mode === 'room' ? ROOM_WALK_RADIUS : MEADOW_RADIUS;
    const rr = Math.hypot(nx, nz);
    if (rr > bound) {
      nx = (nx / rr) * bound; nz = (nz / rr) * bound;
      // 경계 바깥 방향 속도 제거
      const dot = (vel.x * nx + vel.z * nz) / bound;
      if (dot > 0) { vel.x -= (nx / bound) * dot; vel.z -= (nz / bound) * dot; }
    }
    if (S.mode === 'meadow' && world.blocked(nx, nz)) {
      // 호숫가 물·선돌에 막히면 축별로 미끄러진다
      if (!world.blocked(nx, oz)) { nz = oz; vel.z = 0; }
      else if (!world.blocked(ox, nz)) { nx = ox; vel.x = 0; }
      else { nx = ox; nz = oz; vel.x = 0; vel.z = 0; }
    }
    char.root.position.x = nx; char.root.position.z = nz;
    // 발밑 3D 지면 높이(단상 2단 계단 포함)를 따라 오르내린다
    if (S.mode === 'meadow') {
      const gy = groundHeight(nx, nz);
      char.root.position.y += (gy - char.root.position.y) * (1 - Math.exp(-dt * 20));
    } else if (char.root.position.y !== 0) char.root.position.y = 0;
    if (speed > 0.12) {
      const targetH = Math.atan2(vel.x, vel.z);
      let d = targetH - vel.heading;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      vel.heading += d * (1 - Math.exp(-dt * 11));
      char.root.rotation.y = vel.heading;
    }
  } else {
    vel.heading = char.root.rotation.y;
  }
  const walkAmt = (S.mode === 'meadow' || S.mode === 'room') ? clamp(speed / 2.1, 0, 1) : 0;
  char.setWalk(walkAmt);
  const stepsBefore = char.steps;
  char.update(dt, time);
  if (char.steps > stepsBefore && (S.mode === 'meadow' || S.mode === 'room')) audio.step(clamp(speed / MAX_SPEED, 0.3, 1));

  // ── 무대 업데이트 ──
  if (S.mode === 'meadow') {
    world.update(dt, time);
    // 발밑 그림자·고리 (3D 지면 높이·단상 위)
    charFx.position.set(char.root.position.x, groundHeight(char.root.position.x, char.root.position.z) + 0.004, char.root.position.z);
    const jumpH = Math.max(0, char.anim.position.y);
    const sq = 1 / (1 + jumpH * 1.2);
    blobShadow.scale.set(sq, 1, sq);
    blobShadow.material.opacity = 0.34 * (0.65 + 0.35 * sq);
    groundRing.rotation.y += dt * 0.25;
    groundRing.material.opacity = 0.16 + 0.08 * (0.5 + 0.5 * Math.sin(time * 1.4)) + 0.08 * walkAmt;
    const rs = 1 + 0.04 * Math.sin(time * 1.4);
    groundRing.scale.set(rs, 1, rs);
    // 문 앞에 들어가면 자동으로 빨려듦
    if (S.gateCooldown > 0) S.gateCooldown -= dt;
    if (!busy && !closet.isOpen && S.gateCooldown <= 0) {
      for (const g of world.gates) {
        if (Math.hypot(char.root.position.x - g.pos.x, char.root.position.z - g.pos.y) < GATE_TRIGGER) {
          enterRoom(g.def.id);
          break;
        }
      }
    }
  } else if (S.activeRoom) {
    rooms.update(S.activeRoom, time);
  }

  // ── 카메라 ──
  updateCamera();
  // 기본 플레이 거리(와이드)에서는 유령/정령 질감(넓은 달빛 림·옅은 베일·살짝 더 비침)이 읽히도록, 클로즈업에서는 0
  char.setGhost(smoothstep(1.9, 4.6, cam.dist));
  // ── 문 라벨·캐릭터 일주 라벨 투영 ──
  updateGateLabels();
  updateCharLabel();
  // ── 힌트 자동 숨김 ──
  if (S.hintAuto && S.time > 7.5) hideHint();
}

function updateCamera() {
  const faceK = 1 - smoothstep(1.0, 2.4, cam.dist); // 가까우면 얼굴 높이로
  const gy = char.root.position.y;
  cam.targetY = gy + CHAR_BODY_Y + (CHAR_FACE_Y - CHAR_BODY_Y) * faceK;
  const cx = char.root.position.x, cz = char.root.position.z;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const px = cx + Math.sin(cam.yaw) * cp * cam.dist;
  const pz = cz + Math.cos(cam.yaw) * cp * cam.dist;
  let py = cam.targetY + sp * cam.dist;
  py = Math.max(py, gy + 0.12);
  if (S.mode === 'meadow') py = Math.max(py, groundHeight(px, pz) + 0.32);   // 언덕·단상에 카메라가 묻히지 않게
  camera.position.set(px, py, pz);
  camera.lookAt(cx, cam.targetY, cz);
  camera.updateMatrixWorld();
}

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _vc = new THREE.Vector3();
function updateCharLabel() {
  const elc = el.charLabel;
  if (!elc) return;
  const show = S.ready && !(S.transition && S.transition.active) && !(S.mode === 'room') && !closet.isOpen && cam.dist > 2.4;
  if (!show) { elc.classList.remove('show'); return; }
  _vc.set(char.root.position.x, char.root.position.y + CHAR_HEIGHT + 0.22 + Math.max(0, char.anim.position.y), char.root.position.z);
  _v2.copy(_vc).applyMatrix4(camera.matrixWorldInverse);
  if (_v2.z > -0.2) { elc.classList.remove('show'); return; }
  _v.copy(_vc).project(camera);
  const w = window.innerWidth, h = window.innerHeight;
  const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
  elc.style.left = sx.toFixed(1) + 'px';
  elc.style.top = sy.toFixed(1) + 'px';
  elc.classList.add('show');
}
function updateGateLabels() {
  const show = S.mode === 'meadow' && !closet.isOpen && !(S.transition && S.transition.active) && cam.dist > 2.1 && S.ready;
  const w = window.innerWidth, h = window.innerHeight;
  for (const g of world.gates) {
    const b = lastGateEls.get(g.def.id);
    if (!b) continue;
    let vis = show;
    let sx = 0, sy = 0;
    if (vis) {
      _v2.copy(g.anchor).applyMatrix4(camera.matrixWorldInverse);
      if (_v2.z > -0.25) vis = false; // 카메라 등 뒤
    }
    if (vis) {
      _v.copy(g.anchor).project(camera);
      sx = (_v.x * 0.5 + 0.5) * w;
      sy = (-_v.y * 0.5 + 0.5) * h;
      if (_v.z > 1 || sx < 36 || sx > w - 36 || sy < 44 || sy > h - 96) vis = false;
    }
    g.screen = { x: Math.round(sx), y: Math.round(sy), visible: vis };
    if (vis) {
      b.style.left = sx.toFixed(1) + 'px';
      b.style.top = sy.toFixed(1) + 'px';
    }
    b.classList.toggle('hidden', !vis);
    b.tabIndex = vis ? 0 : -1;
  }
}

function render() {
  const inRoom = S.mode === 'room' && !!S.activeRoom;
  const scene = inRoom ? rooms.rooms[S.activeRoom].scene : world.scene;
  renderer.toneMappingExposure = inRoom ? 1.0 : MEADOW_EXPOSURE;
  if (post) {
    if (inRoom) post.setMood({ bloom: 0.46, thresh: 0.50, sat: 1.08, contrast: 0.24, warm: 0.68, vig: 0.84, sheen: 0.45, grain: 0.009 });
    else post.setMood({ bloom: 0.52, thresh: 0.50, sat: 1.10, contrast: 0.26, warm: 0.58, vig: 0.80, sheen: 0.55, grain: 0.010 });
    post.render(scene, camera, S.time);
  } else renderer.render(scene, camera);
  S.frames++;
  fpsFrames++;
  const info = renderer.info.render;
  S.calls = info.calls; S.triangles = info.triangles;
}

function tick(now) {
  requestAnimationFrame(tick);
  if (capture) { lastFrame = now; return; }
  const dt = Math.min(0.25, Math.max(0.0001, (now - lastFrame) / 1000));
  lastFrame = now;
  if (S.ready) {
    sim(dt);
    render();
  }
  if (now - fpsT >= 500) {
    S.fps = (fpsFrames * 1000) / (now - fpsT);
    fpsFrames = 0; fpsT = now;
  }
}

/* ───────────────────────── 검증·영상용 API ───────────────────────── */
function getState() {
  const cs = char.state();
  const gs = world.gates.map((g) => ({
    id: g.def.id, el: g.def.el, name: g.def.name, x: g.def.x, z: g.def.z, trigger: GATE_TRIGGER,
    screenX: g.screen ? g.screen.x : -1, screenY: g.screen ? g.screen.y : -1,
    visible: !!(g.screen && g.screen.visible),
    labelHidden: lastGateEls.get(g.def.id)?.classList.contains('hidden') ?? true,
  }));
  const room = S.activeRoom ? ROOM_INFO[S.activeRoom] : null;
  return {
    ready: S.ready,
    mode: S.mode,
    activeRoom: S.activeRoom,
    time: +S.time.toFixed(2),
    transition: S.transition ? { active: S.transition.active, phase: S.transition.phase, t: +S.transition.t.toFixed(3), duration: S.transition.dur, kind: S.transition.kind, id: S.transition.id } : { active: false, duration: TRANSITION_DUR },
    fadeOpacity: +fadeVal.toFixed(3),
    lastTransition: S.lastTransition,
    model: char.info,
    render: {
      frames: S.frames, fps: +S.fps.toFixed(1), calls: S.calls, triangles: S.triangles,
      width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1, pixelRatio: renderer ? renderer.getPixelRatio() : 1,
    },
    cam: {
      yaw: +cam.yaw.toFixed(3), pitch: +cam.pitch.toFixed(3), dist: +cam.dist.toFixed(3), distTarget: +cam.distTarget.toFixed(3),
      targetY: +cam.targetY.toFixed(3), x: +camera.position.x.toFixed(3), y: +camera.position.y.toFixed(3), z: +camera.position.z.toFixed(3),
    },
    char: {
      x: +char.root.position.x.toFixed(3), z: +char.root.position.z.toFixed(3), y: +char.root.position.y.toFixed(3),
      heading: +char.root.rotation.y.toFixed(3), speed: +Math.hypot(vel.x, vel.z).toFixed(3), ...cs,
    },
    audio: audio.getState(),
    closet: closet.state(),
    ui: { hairTray: el.hairTray ? !el.hairTray.classList.contains('off') : false, motionTray: el.motionTray ? !el.motionTray.classList.contains('off') : false, hairCount: HAIR_NAMES.length, hairNames: HAIR_NAMES, label: el.charLabel ? el.charLabel.textContent : null, labelShown: el.charLabel ? el.charLabel.classList.contains('show') : false },
    gates: gs,
    env: {
      hdri: (world.scene.environment && world.scene.environment.name) || 'day-blue-meadow-hdri-pmrem', pmrem: true, hasEnvironment: !!(world.scene.environment),
      environmentIntensity: world.scene.environmentIntensity, equirect: 'Float32 512x256 → PMREM', roomHdri: (rooms && rooms.rooms && rooms.rooms.water && rooms.rooms.water.scene.environment && rooms.rooms.water.scene.environment.name) || 'night-lake-hdri-pmrem',
    },
    meadow: {
      radius: MEADOW_RADIUS, look: world.look,
      backdrop: world.look.backdrop, panorama: world.look.panorama, panoAsset: world.look.panoAsset, paperBillboard: world.look.paperBillboard,
      terrain: world.look.terrain, lake: world.look.lake, dais: world.look.dais, grass: world.look.grass, flowers: world.look.flowers, particles: world.look.particles, gates: world.look.gates,
      props: world.look.props, grassCount: world.grassCount, flowerCount: world.flowerCount,
      flowerDotCount: world.flowerDotCount, moteCount: world.moteCount,
      stoneCount: world.stones.length, gateCount: world.gates.length,
      waterY: world.water.mesh.position.y, daisH: DAIS.h, daisRadius: DAIS.r, daisCenter: [DAIS.x, DAIS.z],
      charGroundY: +char.root.position.y.toFixed(3),
      exposure: MEADOW_EXPOSURE,
      post: post ? { enabled: post.enabled, type: post.type === THREE.HalfFloatType ? 'half-float' : 'uint8' } : null,
    },
    room,
    roomBounds: { floorRadius: ROOM_FLOOR_RADIUS, walkRadius: ROOM_WALK_RADIUS, scale: ROOM_SCALE },
    translucent: char.translucent ? { ...char.translucent } : null,
    hint: !el.hint.classList.contains('off'),
    muted: audio.muted,
  };
}

window.__nook = {
  ready: false,
  state: getState,
  setCapture(b) {
    capture = !!b; S.capture = capture;
    if (!capture) { lastFrame = performance.now(); fpsT = performance.now(); fpsFrames = 0; }
    return capture;
  },
  advance(dt = 1 / 60, doRender = true) {
    sim(dt);
    if (doRender) render();
    return getState();
  },
  getView() { return { yaw: cam.yaw, pitch: cam.pitch, dist: cam.distTarget }; },
  setView(v = {}) {
    if (v.yaw != null) cam.yaw = v.yaw;
    if (v.pitch != null) cam.pitch = clamp(v.pitch, -0.05, 1.02);
    if (v.dist != null) cam.dist = cam.distTarget = clamp(v.dist, 0.8, 12.5);
    if (v.distTarget != null) cam.distTarget = clamp(v.distTarget, 0.8, 12.5);
    cam.vyaw = 0; cam.vpitch = 0;
    updateCamera();
    updateGateLabels();
    return getState().cam;
  },
  setChar(o = {}) {
    if (o.x != null) char.root.position.x = o.x;
    if (o.z != null) char.root.position.z = o.z;
    if (S.mode === 'meadow') char.root.position.y = groundHeight(char.root.position.x, char.root.position.z);
    if (o.heading != null) { char.root.rotation.y = o.heading; vel.heading = o.heading; }
    vel.x = 0; vel.z = 0;
    updateCamera(); updateGateLabels();
    return getState().char;
  },
  play(id) { char.play(id); return id; },
  greet() { return char.greet(); },
  holdWalk(t) { char.holdWalkT = (t == null ? null : +t); return char.holdWalkT; },
  decalProbe(n) { return char.decalProbe(n); },
  setHair(i) { const r = char.setHair(i); el.hairTray && el.hairTray.querySelectorAll('.wh-btn').forEach((x) => { const on = +x.dataset.h === r.hairIdx; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); }); return r; },
  toggleTray(which, open) { const t = which === 'hair' ? el.hairTray : el.motionTray; if (!t) return null; t.classList.toggle('off', open === false ? true : open === true ? false : !t.classList.contains('off')); return { hair: !el.hairTray.classList.contains('off'), motion: !el.motionTray.classList.contains('off') }; },
  gestures: GESTURE_IDS,
  enterGate(id) { if (S.mode === 'meadow') enterRoom(id); },
  exitRoom() { exitRoom(); },
  openCloset(b = true) { closet.setOpen(!!b); return closet.state(); },
  setMuted(b) { const m = audio.setMuted(!!b); document.body.classList.toggle('muted', m); return m; },
  setTranslucent(p) { return char.setTranslucent(p); },
  setDecalVisible(b) { if (char.decal) char.decal.mesh.visible = !!b; return !!(char.decal && char.decal.mesh.visible); },
  setFaceMat(o = {}) {
    const m = char.decal && char.decal.mat; if (!m) return null;
    if (o.opacity != null) m.opacity = +o.opacity;
    if (o.color && m.color) m.color.set(o.color);
    return { opacity: m.opacity, color: m.color ? '#' + m.color.getHexString() : null, toneMapped: m.toneMapped };
  },
  setPassVisible(o = {}) {
    if (char.model) char.model.traverse((m) => {
      if (m.name === 'nook-back-shell' && o.back != null) m.visible = !!o.back;
      if (m.name === 'nook-depth-prepass' && o.depth != null) m.visible = !!o.depth;
    });
    if (char.decal && o.decal != null) char.decal.mesh.visible = !!o.decal;
    return true;
  },
  setJoy(x, y) { controls.setJoy(x, y); return { x, y }; },
  debugRoom(id) { const r = rooms && rooms.rooms && rooms.rooms[id]; if (!r) return null; return { scale: [+r.stage.scale.x.toFixed(2), +r.stage.scale.y.toFixed(2), +r.stage.scale.z.toFixed(2)], floorRadius: r.floorRadius, walkRadius: r.walkRadius, props: r.stage.children.length }; },
  hideHint() { hideHint(); },
  hideLoader() { el.loader.classList.add('hide'); },
  constants: { CHAR_HEIGHT, CHAR_FACE_Y, CHAR_BODY_Y, TRANSITION_DUR, MEADOW_RADIUS, GATE_TRIGGER, MAX_SPEED, DAIS, SPAWN, WATER_Y },
};

boot().catch((err) => {
  console.error('NOOK_BOOT_ERROR', err);
  window.__nook.error = String(err && err.stack || err);
  if (el.loader) el.loader.classList.remove('hide');
});
