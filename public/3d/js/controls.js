/* Nook 3D · 입력 — 왼손 가상 조이스틱, 360° 드래그 궤도, 휠/핀치 줌(얼굴 0.8m까지), 키보드(WASD/방향키) */

export class Controls {
  constructor({ canvas, joyZone, joy, knob, onOrbit, onOrbitEnd, onZoom, onGesture }) {
    this.canvas = canvas;
    this.joyZone = joyZone;
    this.joy = joy;
    this.knob = knob;
    this.onOrbit = onOrbit || (() => {});
    this.onOrbitEnd = onOrbitEnd || (() => {});
    this.onZoom = onZoom || (() => {});
    this.onGesture = onGesture || (() => {});
    this.joyEnabled = true;
    this.orbitEnabled = true;
    this.joyState = { x: 0, y: 0, active: false };
    this.joyPointer = null;
    this.joyRect = null;
    this.pointers = new Map();
    this.dragId = null;
    this.pinchPrev = 0;
    this.keysDown = new Set();
    this.orbitDragging = false;
    this._bind();
  }

  _bind() {
    const { joyZone, joy, knob, canvas } = this;
    // ── 조이스틱 ──
    const joyStart = (e) => {
      if (!this.joyEnabled) return;
      e.preventDefault();
      this.onGesture();
      this.joyRect = joy.getBoundingClientRect();
      if (this.joyRect.width < 4) return;
      this.joyPointer = e.pointerId;
      this.joyState.active = true;
      try { joyZone.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      joy.classList.add('on');
      this._joyMove(e);
    };
    const joyMove = (e) => {
      if (this.joyPointer !== e.pointerId) return;
      e.preventDefault();
      this._joyMove(e);
    };
    const joyEnd = (e) => {
      if (this.joyPointer !== e.pointerId) return;
      this.joyPointer = null;
      this.joyState.active = false;
      this.joyState.x = 0; this.joyState.y = 0;
      joy.classList.remove('on');
      knob.style.transform = 'translate(-50%, -50%)';
    };
    joyZone.addEventListener('pointerdown', joyStart);
    joyZone.addEventListener('pointermove', joyMove);
    joyZone.addEventListener('pointerup', joyEnd);
    joyZone.addEventListener('pointercancel', joyEnd);
    joyZone.addEventListener('lostpointercapture', joyEnd);

    // ── 캔버스: 궤도 회전 · 핀치 줌 ──
    // v7.1: canvas 위에서만 받지 않고 window에서 받는다 — 가장자리·비네트·빈 라벨 영역에서
    //       시작한 손가락도 핀치 두 손가락으로 추적하고, 버튼·조이스틱·트레이 위에서 시작한
    //       포인터는 가로채지 않는다(옛 joyZone 판·UI 버튼과 핀치가 서로 뺏기지 않게).
    const dist = () => {
      const a = [...this.pointers.values()];
      return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
    };
    const isUiTarget = (t) => !!(t && t.closest && t.closest('button, #joy, .tray, #closetSheet, #roomBar, #topBar'));
    const down = (e) => {
      if (!this.orbitEnabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (isUiTarget(e.target)) return;
      this.onGesture();
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      if (this.pointers.size === 1) {
        this.dragId = e.pointerId;
        this.orbitDragging = true;
        canvas.classList.add('dragging');
      } else if (this.pointers.size === 2) {
        this.dragId = null;
        this.pinchPrev = dist();
      }
    };
    const move = (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (this.pointers.size >= 2) {
        const d = dist();
        if (d > 4 && this.pinchPrev > 4) {
          const factor = this.pinchPrev / d;
          this.onZoom(Math.max(0.7, Math.min(1.4, factor)));
        }
        this.pinchPrev = d;
      } else if (this.dragId === e.pointerId) {
        this.onOrbit(dx, dy);
      }
    };
    const up = (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      if (this.dragId === e.pointerId) {
        this.dragId = null;
        this.orbitDragging = false;
        canvas.classList.remove('dragging');
        this.onOrbitEnd();
      }
      if (this.pointers.size < 2) this.pinchPrev = 0;
      if (this.pointers.size === 1) {
        // 핀치 끝나고 한 손 남으면 다시 드래그로
        const [id, p] = [...this.pointers.entries()][0];
        this.dragId = id;
        this.orbitDragging = true;
      }
    };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);

    // ── iOS Safari 핀치: 페이지(visual viewport) 확대를 막고, 포인터 이벤트 핀치가 들어오지 않는
    //    경우에는 gesturechange(누적 scale)를 증분으로 바꿔 같은 줌을 적용한다 ──
    let gScale = 1;
    document.addEventListener('gesturestart', (e) => { gScale = 1; e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturechange', (e) => {
      e.preventDefault();
      if (!this.orbitEnabled) return;
      const s = e.scale || 1;
      if (this.pointers.size >= 2) { gScale = s; return; } // 포인터 핀치가 이미 처리 중 → 이중 적용 금지
      if (gScale > 0 && s > 0) this.onZoom(Math.max(0.7, Math.min(1.4, gScale / s)));
      gScale = s;
      this.onGesture();
    }, { passive: false });
    document.addEventListener('gestureend', (e) => { gScale = 1; e.preventDefault(); }, { passive: false });
    // 두 손가락 터치 이동은 브라우저 스크롤·페이지 확대로 넘기지 않는다(한 손가락은 그대로 통과)
    window.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
    // iOS 더블탭 확대 방지
    document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

    // ── 휠 줌 ──
    canvas.addEventListener('wheel', (e) => {
      if (!this.orbitEnabled) return;
      e.preventDefault();
      this.onGesture();
      this.onZoom(Math.exp(Math.max(-400, Math.min(400, e.deltaY)) * 0.0012));
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // ── 키보드 (데스크톱 보조) ──
    window.addEventListener('keydown', (e) => {
      const tg = e.target;
      if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        this.keysDown.add(e.code);
        if (e.code.startsWith('Arrow')) e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keysDown.delete(e.code));
    window.addEventListener('blur', () => { this.keysDown.clear(); this.reset(); });
  }

  _joyMove(e) {
    const r = this.joyRect;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const R = r.width * 0.34;
    let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    // 아주 작은 손떨림은 죽임
    if (len < 0.08) { dx = 0; dy = 0; }
    this.joyState.x = dx;
    this.joyState.y = -dy; // 화면 위 = +전진
    this.joyState.active = true;
    this.knob.style.transform = `translate(calc(-50% + ${dx * R}px), calc(-50% + ${dy * R}px))`;
  }

  /** 조이스틱 + 키보드 합성 이동 벡터 (x=오른쪽, y=앞쪽, 길이 ≤1) */
  moveVector() {
    let x = this.joyEnabled ? this.joyState.x : 0;
    let y = this.joyEnabled ? this.joyState.y : 0;
    if (this.keysDown.size) {
      let kx = 0, ky = 0;
      if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) kx += 1;
      if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) kx -= 1;
      if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) ky += 1;
      if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) ky -= 1;
      const kl = Math.hypot(kx, ky);
      if (kl > 1) { kx /= kl; ky /= kl; }
      if (kl > 0) { x = kx; y = ky; }
    }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y, len: Math.min(1, l) };
  }

  /** 테스트/영상용: 조이스틱을 코드로 기울임 (x=오른쪽 -, +1, y=앞 +1) */
  setJoy(x, y) {
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    this.joyState.x = x; this.joyState.y = y; this.joyState.active = Math.abs(x) + Math.abs(y) > 0.01;
    const w = this.joy.getBoundingClientRect().width || 116;
    const R = w * 0.34;
    this.knob.style.transform = `translate(calc(-50% + ${x * R}px), calc(-50% + ${-y * R}px))`;
    this.joy.classList.toggle('on', this.joyState.active);
  }

  setJoyEnabled(b) { this.joyEnabled = !!b; if (!b) this.setJoy(0, 0); }
  setOrbitEnabled(b) { this.orbitEnabled = !!b; if (!b) { this.pointers.clear(); this.dragId = null; this.orbitDragging = false; } }

  reset() {
    this.setJoy(0, 0);
    this.joyPointer = null;
    this.joyState.active = false;
    this.pointers.clear();
    this.dragId = null;
    this.orbitDragging = false;
    this.pinchPrev = 0;
    this.joy.classList.remove('on');
    this.knob.style.transform = 'translate(-50%, -50%)';
  }
}
