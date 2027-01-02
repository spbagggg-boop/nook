/* Nook 3D · WebAudio 절차적 사운드 — 외부 오디오 파일 0
   달빛 호수 앰비언스 + 5개 오행 ASMR 충전실(숲바람·모닥불·대지 울림·싱잉볼·빗소리) + UI 탭 차임 + 발소리 */

const SCENE_LABEL = { meadow: '푸른 초원', wood: '목 · 숲바람', fire: '화 · 모닥불', earth: '토 · 대지 울림', metal: '금 · 싱잉볼', water: '수 · 빗소리' };

export class NookAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.scene = null;
    this.amb = null;
    this.bufs = {};
    this.started = false;
    this.unlocked = false;   // 첫 사용자 제스처를 받기 전에는 false — AudioContext를 만들지 않는다
    this.want = null;        // 마지막으로 요청된 장면 (제스처 전이면 첫 제스처 때 시작)
    this.chimeCount = 0;
    this.stepCount = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { /* noop */ } }
      return true;
    }
    // 자동재생 차단 경고 방지: 사용자 제스처(resume) 전에는 AudioContext를 새로 만들지 않는다
    if (!this.unlocked) return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { this.ctx = new AC(); } catch (e) { return false; }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);
    this.started = true;
    return true;
  }

  /* 첫 사용자 제스처(pointerdown·touchstart·keydown·click) 핸들러에서만 부른다.
     제스처 전에 쌓여 있던 장면(want)은 여기서 처음 시작된다. */
  resume() {
    this.unlocked = true;
    if (!this.ensure()) return;
    if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { /* noop */ } }
    if (this.want && (!this.amb || this.scene !== this.want)) this.playScene(this.want);
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(this.master.gain.value, t);
      this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.85, t + 0.12);
    }
    return this.muted;
  }

  toggleMute() { return this.setMuted(!this.muted); }

  /* ── 노이즈 버퍼 (화이트/핑크/브라운) ── */
  noise(kind) {
    if (this.bufs[kind]) return this.bufs[kind];
    const ctx = this.ctx, sr = ctx.sampleRate, len = Math.floor(sr * 3.2);
    const buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w;
        else if (kind === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else {
          last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5;
        }
      }
    }
    this.bufs[kind] = buf;
    return buf;
  }

  /* ── 빌더 도구 ── */
  _bus() {
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.connect(this.master);
    return g;
  }
  _loop(bus, kind, gainVal, filterType, freq, q) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noise(kind); src.loop = true;
    let node = src; const nodes = [src];
    if (filterType) {
      const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; if (q != null) f.Q.value = q;
      node.connect(f); node = f; nodes.push(f);
    }
    const g = ctx.createGain(); g.gain.value = gainVal; node.connect(g); g.connect(bus); nodes.push(g);
    src.start();
    return { nodes, g, f: nodes[1] || null };
  }
  _lfo(bus, freq, depth, param, base) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = depth;
    o.connect(g); g.connect(param);
    if (base != null) param.value = base;
    o.start();
    return [o, g];
  }
  _osc(bus, type, freq, gainVal) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gainVal;
    o.connect(g); g.connect(bus); o.start();
    return { o, g };
  }
  _finish(bus, nodes, timers) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(bus.gain.value, t);
    bus.gain.linearRampToValueAtTime(0.9, t + 0.35); // 페이드 인
    const self = this;
    return {
      bus, nodes, timers,
      stop() {
        timers.forEach((t) => { try { if (typeof t === 'function') t(); else clearInterval(t); } catch (e) { /* noop */ } });
        const tt = ctx.currentTime;
        try {
          bus.gain.cancelScheduledValues(tt);
          bus.gain.setValueAtTime(bus.gain.value, tt);
          bus.gain.linearRampToValueAtTime(0.0001, tt + 0.25);
        } catch (e) { /* noop */ }
        setTimeout(() => {
          nodes.forEach((n) => { try { n.stop && n.stop(); } catch (e) { /* noop */ } try { n.disconnect && n.disconnect(); } catch (e) { /* noop */ } });
          try { bus.disconnect(); } catch (e) { /* noop */ }
        }, 320);
      },
    };
  }

  /* ───────────────────────── 장면 전환 ───────────────────────── */
  playScene(name) {
    this.want = name;
    this.scene = name;
    // 아직 사용자 제스처가 없으면 기억만 해 둔다 — resume()이 첫 제스처에서 시작한다
    if (!this.unlocked || !this.ensure()) return;
    if (this.amb && this.amb.scene === name) return;
    if (this.amb) { this.amb.stop(); this.amb = null; }
    this.scene = name;
    const bus = this._bus();
    const ctx = this.ctx;
    const nodes = [], timers = [];
    const B = {
      bus,
      loop: (kind, gain, ft, fq, q) => { const r = this._loop(bus, kind, gain, ft, fq, q); nodes.push(...r.nodes); return r; },
      lfo: (f, d, p, base) => { nodes.push(...this._lfo(bus, f, d, p, base)); },
      osc: (type, freq, gain) => { const r = this._osc(bus, type, freq, gain); nodes.push(r.o, r.g); return r; },
      every: (ms, fn) => { timers.push(setInterval(fn, ms)); },
      after: (ms, fn) => { const id = setTimeout(fn, ms); timers.push(() => clearTimeout(id)); },
    };
    const fn = this['_amb_' + name];
    if (fn) {
      try { fn.call(this, B); } catch (e) { /* 오디오 빌드 실패는 화면을 막지 않는다 */ }
    }
    this.amb = this._finish(bus, nodes, timers);
    this.amb.scene = name;
  }

  _amb_meadow(B) {
    const ctx = this.ctx;
    // 밤바람
    const wind = B.loop('pink', 0.30, 'lowpass', 430, 0.5);
    B.lfo(0.075, 110, wind.f.frequency, 430);
    B.lfo(0.06, 0.10, wind.g.gain, 0.28);
    // 호숫물 잔잔함
    const lap = B.loop('pink', 0.11, 'bandpass', 620, 0.6);
    B.lfo(0.14, 0.055, lap.g.gain, 0.11);
    B.lfo(0.21, 140, lap.f.frequency, 620);
    // 아주 먼 물결의 속삭임
    const shim = B.loop('white', 0.022, 'bandpass', 3200, 0.7);
    B.lfo(0.19, 0.012, shim.g.gain, 0.022);
    // 은은한 밤의 패드 (두 개의 아주 낮은 사인)
    B.osc('sine', 98.0, 0.012); B.osc('sine', 147.0, 0.008); B.osc('sine', 196.0, 0.004);
    // 귀뚜라미
    B.every(1900, () => {
      if (Math.random() > 0.72) return;
      const t0 = ctx.currentTime, f = 4100 + Math.random() * 500;
      for (let k = 0; k < 3; k++) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const s = t0 + k * 0.085;
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.011, s + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, s + 0.05);
        o.connect(g); g.connect(B.bus); o.start(s); o.stop(s + 0.07);
      }
    });
  }

  _amb_wood(B) {
    const ctx = this.ctx;
    const wind = B.loop('pink', 0.34, 'lowpass', 520, 0.5);
    B.lfo(0.09, 150, wind.f.frequency, 520);
    B.lfo(0.07, 0.12, wind.g.gain, 0.32);
    const leaves = B.loop('white', 0.07, 'bandpass', 2700, 0.55);
    B.lfo(0.23, 0.04, leaves.g.gain, 0.07);
    B.lfo(0.17, 500, leaves.f.frequency, 2700);
    B.osc('sine', 116, 0.012); B.osc('sine', 174, 0.006);
    B.every(5200, () => {
      if (Math.random() > 0.55) return;
      const t0 = ctx.currentTime, base = 1300 + Math.random() * 1000;
      for (let k = 0; k < 3; k++) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        const s = t0 + k * 0.13;
        o.frequency.setValueAtTime(base * (k === 1 ? 1.18 : 1.0), s);
        o.frequency.exponentialRampToValueAtTime(base * (k === 1 ? 1.04 : 0.92), s + 0.11);
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.018, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0004, s + 0.16);
        o.connect(g); g.connect(B.bus); o.start(s); o.stop(s + 0.18);
      }
    });
  }

  _amb_fire(B) {
    const ctx = this.ctx;
    const rum = B.loop('brown', 0.46, 'lowpass', 165, 0.5);
    B.lfo(0.19, 0.12, rum.g.gain, 0.44);
    const hiss = B.loop('white', 0.024, 'bandpass', 1900, 0.4);
    B.lfo(0.7, 0.010, hiss.g.gain, 0.024);
    B.every(52, () => {
      if (Math.random() > 0.5) return;
      const t0 = ctx.currentTime, dur = 0.016 + Math.random() * 0.06;
      const src = ctx.createBufferSource(); src.buffer = this.noise('white');
      src.playbackRate.value = 0.65 + Math.random() * 0.8;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 750 + Math.random() * 3300; bp.Q.value = 1.1 + Math.random() * 1.2;
      const g = ctx.createGain();
      const amp = 0.10 + Math.random() * 0.18;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      src.connect(bp); bp.connect(g); g.connect(B.bus);
      src.start(t0, Math.random() * 2, dur + 0.03);
      if (Math.random() < 0.10) {
        const o = ctx.createOscillator(), og = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(82 + Math.random() * 48, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.09);
        og.gain.setValueAtTime(0.08, t0); og.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.12);
        o.connect(og); og.connect(B.bus); o.start(t0); o.stop(t0 + 0.14);
      }
    });
  }

  _amb_earth(B) {
    const ctx = this.ctx;
    const low = B.loop('brown', 0.55, 'lowpass', 92, 0.5);
    B.lfo(0.05, 0.18, low.g.gain, 0.52);
    const air = B.loop('pink', 0.06, 'lowpass', 390, 0.4);
    B.lfo(0.09, 0.025, air.g.gain, 0.06);
    const grain = B.loop('white', 0.012, 'bandpass', 230, 0.9);
    // 깊은 대지의 울림 — 5.2초마다 낮은 사인이 천천히 부풀었다 사그라듦
    const pulse = () => {
      const t0 = ctx.currentTime;
      for (const [f, amp] of [[54, 0.17], [81, 0.05], [40.5, 0.09]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(amp, t0 + 0.75);
        g.gain.exponentialRampToValueAtTime(0.0006, t0 + 3.0);
        o.connect(g); g.connect(B.bus); o.start(t0); o.stop(t0 + 3.1);
      }
    };
    B.every(5200, pulse);
    B.after(700, pulse);
  }

  _amb_metal(B) {
    const ctx = this.ctx;
    // 싱잉볼 지속음: 배음 3개 × 미세 디튠 쌍으로 느린 맥놀이
    const pairs = [[220, 0.050, 0.13], [606.3, 0.020, 0.21], [1188, 0.008, 0.33], [66, 0.014, 0.08]];
    for (const [f, amp, beat] of pairs) {
      const a = B.osc('sine', f, amp);
      const b = B.osc('sine', f + beat, amp * 0.8);
      // 느린 숨쉬기
      B.lfo(0.07 + beat * 0.2, amp * 0.28, a.g.gain, amp);
      B.lfo(0.09 + beat * 0.15, amp * 0.22, b.g.gain, amp * 0.8);
    }
    const air = B.loop('white', 0.012, 'highpass', 4200, 0.5);
    B.lfo(0.11, 0.006, air.g.gain, 0.012);
    // 맑은 종소리 — 4.3초마다 가끔
    B.every(4300, () => {
      if (Math.random() > 0.8) return;
      const t0 = ctx.currentTime, f = 392 * Math.pow(2, Math.floor(Math.random() * 5) / 12);
      for (const [mul, amp, dec] of [[1, 0.040, 3.2], [2.02, 0.016, 2.2], [2.76, 0.020, 1.8], [4.07, 0.007, 1.1]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * mul;
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0003, t0 + dec);
        o.connect(g); g.connect(B.bus); o.start(t0); o.stop(t0 + dec + 0.05);
      }
    });
  }

  _amb_water(B) {
    const ctx = this.ctx;
    // 빗줄기: 하이패스 화이트 + 젖은 잎을 맞는 미드 레이어
    const rain1 = B.loop('white', 0.140, 'highpass', 1350, 0.4);
    B.lfo(7.1, 0.022, rain1.g.gain, 0.140);
    const rain2 = B.loop('pink', 0.090, 'bandpass', 3100, 0.5);
    B.lfo(0.31, 0.025, rain2.g.gain, 0.090);
    // 물결
    const wave = B.loop('pink', 0.20, 'lowpass', 540, 0.5);
    B.lfo(0.13, 0.13, wave.g.gain, 0.20);
    B.lfo(0.31, 0.04, wave.g.gain, 0.20);
    B.lfo(0.1, 120, wave.f.frequency, 540);
    B.osc('sine', 65, 0.014); B.osc('sine', 97.5, 0.007);
    // 이따금 물방울 '또롱'
    B.every(850, () => {
      if (Math.random() > 0.42) return;
      const t0 = ctx.currentTime, f = 700 + Math.random() * 700;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * 0.55, t0 + 0.07);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.022, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.11);
      o.connect(g); g.connect(B.bus); o.start(t0); o.stop(t0 + 0.13);
    });
  }

  /* ───────────────────────── UI 차임 · 발소리 ───────────────────────── */
  _touch() { if (!this.ensure()) return false; if (this.muted) return false; return true; }

  ui(kind = 'tap') {
    if (!this._touch()) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    this.chimeCount++;
    const notes = {
      tap: [[1046, 0.035, 0.09], [1568, 0.018, 0.07]],
      open: [[784, 0.035, 0.14], [1175, 0.030, 0.16]],
      close: [[1175, 0.028, 0.10], [784, 0.030, 0.13]],
      gate: [[523.3, 0.045, 0.45], [659.3, 0.040, 0.50], [784.0, 0.045, 0.62], [1046.5, 0.022, 0.55]],
      deny: [[233, 0.045, 0.12], [185, 0.035, 0.14]],
      enter: [[392, 0.040, 0.55], [588, 0.035, 0.65], [784, 0.030, 0.75]],
    }[kind] || [[1046, 0.03, 0.09]];
    notes.forEach(([f, amp, dec], i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const s = t0 + i * (kind === 'gate' || kind === 'enter' ? 0.075 : 0.045);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(amp, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0004, s + dec);
      o.connect(g); g.connect(this.master); o.start(s); o.stop(s + dec + 0.05);
    });
  }

  step(strength = 0.5) {
    if (!this._touch()) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    this.stepCount++;
    const src = ctx.createBufferSource(); src.buffer = this.noise('brown');
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 280 + Math.random() * 90; f.Q.value = 0.7;
    const g = ctx.createGain();
    const amp = 0.035 + 0.035 * strength;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.11);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0, Math.random() * 2, 0.14);
  }

  getState() {
    return {
      started: this.started,
      unlocked: this.unlocked,
      want: this.want,
      ctxState: this.ctx ? this.ctx.state : 'none',
      playing: !!this.amb,
      muted: this.muted,
      scene: this.scene,
      label: SCENE_LABEL[this.scene] || '',
      chimes: this.chimeCount,
      steps: this.stepCount,
    };
  }
}
