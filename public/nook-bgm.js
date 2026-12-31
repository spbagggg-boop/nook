/* Nook — original procedural BGM layer (WebAudio, no samples, no copyrighted audio)
 *  아주 잔잔한 힐링 배경음악: 펠트 피아노 · 하프 · 플루트/현악/에어리 패드 · 셀레스타 벨
 *  오행 5가지마다 조성·코드 진행·음색이 다르다.
 *    wood  : F Lydian · Fmaj9 → Dm9 → G6/9 · 하프 아르페지오 + 플루트 패드
 *    fire  : C/G Major7 · Cmaj7 → Am7 → Fmaj7 → G7 · 펠트 피아노 + 로우 스트링
 *    earth : D Major/Mixolydian · Dadd9 → Cadd9 → G → Asus · 어쿠스틱 공명 패드 + 느린 피아노
 *    metal : A Minor9/Dorian · Am9 → D6/9 → G6 → Em9 · 셀레스타/벨 + 얇은 에어리 패드
 *    water : Eb/C Minor pentatonic · Ebmaj7 → Cm7 → Abmaj7 · 유리 펠트 피아노 + 깊은 패드
 *  window.NookBGM.make(ctx, outNode, opts) → controller
 */
(function (global) {
  'use strict';

  var SONG = {
    wood: {
      chords: [
        { notes: [174.61, 220.00, 261.63, 329.63, 392.00] },  // Fmaj9
        { notes: [146.83, 174.61, 220.00, 261.63, 329.63] },  // Dm9
        { notes: [196.00, 246.94, 293.66, 440.00] }           // G6/9
      ],
      scale: [349.23, 392.00, 440.00, 493.88, 523.25, 587.33, 659.25], // F Lydian (F4..E5)
      chordDur: 7.6, gapMin: 0.55, gapMax: 1.05, rest: 0.22,
      inst: 'harp', pad: 'flute'
    },
    fire: {
      chords: [
        { notes: [130.81, 164.81, 196.00, 246.94] },  // Cmaj7
        { notes: [110.00, 130.81, 164.81, 196.00] },  // Am7
        { notes: [87.31, 110.00, 130.81, 164.81] },   // Fmaj7
        { notes: [98.00, 123.47, 146.83, 164.81] }    // G7
      ],
      scale: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25, 783.99], // C major
      chordDur: 8.2, gapMin: 0.70, gapMax: 1.25, rest: 0.28,
      inst: 'felt', pad: 'stringsLow'
    },
    earth: {
      chords: [
        { notes: [146.83, 185.00, 220.00, 329.63] },  // Dadd9
        { notes: [130.81, 164.81, 196.00, 293.66] },  // Cadd9
        { notes: [98.00, 123.47, 146.83, 220.00] },   // G
        { notes: [110.00, 146.83, 164.81, 246.94] }   // Asus
      ],
      scale: [293.66, 329.63, 369.99, 392.00, 440.00, 493.88, 523.25], // D Mixolydian
      chordDur: 8.2, gapMin: 0.95, gapMax: 1.50, rest: 0.28,
      inst: 'piano', pad: 'acoustic'
    },
    metal: {
      chords: [
        { notes: [110.00, 164.81, 196.00, 246.94, 261.63] },  // Am9
        { notes: [146.83, 220.00, 246.94, 329.63, 369.99] },  // D6/9
        { notes: [98.00, 123.47, 146.83, 164.81] },           // G6
        { notes: [82.41, 123.47, 146.83, 164.81, 196.00] }    // Em9
      ],
      scale: [440.00, 493.88, 523.25, 587.33, 659.25, 739.99, 783.99], // A Dorian
      chordDur: 8.6, gapMin: 0.90, gapMax: 1.70, rest: 0.32,
      inst: 'bell', pad: 'airy'
    },
    water: {
      chords: [
        { notes: [155.56, 196.00, 233.08, 293.66] },  // Ebmaj7
        { notes: [130.81, 196.00, 233.08, 311.13] },  // Cm7
        { notes: [103.83, 155.56, 196.00, 261.63] }   // Abmaj7
      ],
      scale: [523.25, 622.25, 698.46, 783.99, 932.33, 1046.50, 1244.51], // C minor pentatonic
      chordDur: 9.0, gapMin: 1.30, gapMax: 2.30, rest: 0.32,
      inst: 'glass', pad: 'deep'
    },
    hub: {
      chords: [
        { notes: [196.00, 246.94, 293.66, 369.99, 440.00] },  // G6/9
        { notes: [164.81, 196.00, 246.94, 329.63] },          // Em7
        { notes: [146.83, 196.00, 220.00, 293.66] },          // D add9
        { notes: [130.81, 164.81, 196.00, 246.94] }           // Cmaj7
      ],
      scale: [392.00, 440.00, 493.88, 587.33, 659.25, 739.99, 880.00], // G major
      chordDur: 8.8, gapMin: 1.05, gapMax: 1.95, rest: 0.32,
      inst: 'harp', pad: 'flute'
    }
  };

  var PAD_CFG = {
    flute:      { type: 'sine',     lp: 1500, peak: 0.050, attack: 1.8, rel: 2.2 },
    stringsLow: { type: 'triangle', lp: 620,  peak: 0.058, attack: 2.2, rel: 2.4 },
    acoustic:   { type: 'triangle', lp: 900,  peak: 0.050, attack: 2.0, rel: 2.2 },
    airy:       { type: 'sine',     lp: 2600, peak: 0.040, attack: 2.4, rel: 2.6 },
    deep:       { type: 'sine',     lp: 500,  peak: 0.062, attack: 2.6, rel: 3.0 }
  };

  function make(ctx, out, opts) {
    opts = opts || {};
    var el = SONG[opts.element] ? opts.element : 'water';
    var vol = opts.volume !== undefined ? opts.volume : 0.55;
    var bus = ctx.createGain(); bus.gain.value = 1;
    var gain = ctx.createGain(); gain.gain.value = 0;
    bus.connect(gain); gain.connect(out);
    if (opts.wetNode) {
      var ws = ctx.createGain(); ws.gain.value = opts.wet !== undefined ? opts.wet : 0.85;
      gain.connect(ws); ws.connect(opts.wetNode);
    }
    var state = { chordIdx: 0, nextChord: 0, nextNote: 0, running: false, timer: null, seed: 987654321 };
    var noiseBuffer = null;

    function rnd() { state.seed = (state.seed * 1664525 + 1013904223) >>> 0; return state.seed / 4294967296; }
    function getNoise() {
      if (noiseBuffer) return noiseBuffer;
      var len = Math.floor(ctx.sampleRate * 2);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuffer.getChannelData(0);
      var last = 0;
      for (var i = 0; i < len; i++) { var w = rnd() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 2.2; }
      return noiseBuffer;
    }

    function tone(f, t, o) {
      var g = ctx.createGain();
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp || 1800; lp.Q.value = 0.25;
      var atk = o.attack || 0.02, dec = o.decay || 2.2, peak = Math.max(0.0003, o.peak || 0.06);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t + atk + dec);
      (o.partials || [[1, 1]]).forEach(function (pp) {
        var osc = ctx.createOscillator(); osc.type = o.type || 'sine';
        osc.frequency.value = f * pp[0];
        var pg = ctx.createGain(); pg.gain.value = pp[1];
        osc.connect(pg); pg.connect(lp);
        osc.start(t); osc.stop(t + atk + dec + 0.15);
      });
      lp.connect(g); g.connect(bus);
    }

    var INST = {
      harp: function (f, t, pk) { tone(f, t, { type: 'triangle', attack: 0.008, decay: 1.9, peak: pk, partials: [[1, 1], [2.004, 0.32]], lp: 3200 }); },
      felt: function (f, t, pk) { tone(f, t, { type: 'sine', attack: 0.02, decay: 2.6, peak: pk, partials: [[1, 1], [2.002, 0.20], [3.01, 0.05]], lp: 1700 }); },
      piano: function (f, t, pk) { tone(f, t, { type: 'triangle', attack: 0.014, decay: 2.2, peak: pk, partials: [[1, 1], [2, 0.26]], lp: 2300 }); },
      bell: function (f, t, pk) { tone(f, t, { type: 'sine', attack: 0.006, decay: 2.4, peak: pk, partials: [[1, 1], [2.76, 0.42], [5.4, 0.16]], lp: 6000 }); },
      glass: function (f, t, pk) { tone(f, t, { type: 'sine', attack: 0.03, decay: 3.6, peak: pk, partials: [[1, 1], [2.001, 0.10], [4.01, 0.03]], lp: 3000 }); }
    };

    function padChord(freqs, t, dur, cfg) {
      freqs.forEach(function (f, i) {
        var g = ctx.createGain();
        var fp = ctx.createBiquadFilter(); fp.type = 'lowpass'; fp.frequency.value = cfg.lp; fp.Q.value = 0.3;
        var peak = cfg.peak * (i === 0 ? 1.15 : 0.78);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + cfg.attack);
        g.gain.setValueAtTime(peak, t + dur - cfg.rel);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        var o1 = ctx.createOscillator(); o1.type = cfg.type; o1.frequency.value = f; o1.detune.value = (i % 2 ? 4 : -4);
        var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.002;
        var g2 = ctx.createGain(); g2.gain.value = 0.16;
        o1.connect(fp); o2.connect(g2); g2.connect(fp); fp.connect(g); g.connect(bus);
        o1.start(t); o2.start(t); o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
      });
    }
    function noisePad(t, dur, cfg) {
      var src = ctx.createBufferSource(); src.buffer = getNoise(); src.loop = true;
      var f1 = ctx.createBiquadFilter();
      f1.type = cfg.type; f1.frequency.value = cfg.freq; f1.Q.value = 0.4;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(cfg.peak, t + cfg.attack);
      g.gain.setValueAtTime(cfg.peak, t + dur - cfg.rel);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      src.connect(f1); f1.connect(g); g.connect(bus);
      src.start(t); src.stop(t + dur + 0.1);
    }

    function playChord(t) {
      var s = SONG[el], ch = s.chords[state.chordIdx % s.chords.length];
      var cfg = PAD_CFG[s.pad];
      padChord(ch.notes, t, s.chordDur + 1.6, cfg);
      if (s.pad === 'deep') noisePad(t, s.chordDur + 1.6, { type: 'lowpass', freq: 380, peak: 0.022, attack: 2.8, rel: 3.0 });
      if (s.pad === 'airy') noisePad(t, s.chordDur + 1.6, { type: 'highpass', freq: 3000, peak: 0.024, attack: 2.8, rel: 3.0 });
      if (s.pad === 'acoustic') noisePad(t, s.chordDur + 1.6, { type: 'lowpass', freq: 1100, peak: 0.020, attack: 2.4, rel: 2.6 });
      if (s.pad === 'stringsLow') tone(ch.notes[0], t, { type: 'sine', attack: 1.6, decay: s.chordDur + 0.4, peak: 0.035, partials: [[1, 1], [2, 0.12]], lp: 420 });
    }
    function playMelody(t) {
      var s = SONG[el], ch = s.chords[state.chordIdx % s.chords.length];
      var f;
      if (rnd() < 0.6) {
        var idx = Math.floor(rnd() * Math.min(5, ch.notes.length));
        f = ch.notes[idx] * 2;
        if (rnd() < 0.45) f *= 2;
      } else {
        f = s.scale[Math.floor(rnd() * s.scale.length)];
      }
      if (f > 2000) f *= 0.5;
      var pk = 0.062 + rnd() * 0.04;
      INST[s.inst](f, t, pk);
      if (rnd() < 0.26) {
        var f2 = s.scale[Math.floor(rnd() * s.scale.length)];
        if (f2 > 1600) f2 *= 0.5;
        INST[s.inst](f2, t + 0.34, pk * 0.55);
      }
    }
    function tick() {
      if (!state.running) return;
      if (ctx.state !== 'running') return;
      var t = ctx.currentTime;
      var s = SONG[el];
      if (t >= state.nextChord) {
        playChord(t + 0.06);
        state.nextChord = t + s.chordDur;
        state.chordIdx++;
        if (state.nextNote < t + 0.4) state.nextNote = t + 0.9;
      }
      if (t >= state.nextNote) {
        playMelody(t + 0.05);
        state.nextNote = t + s.gapMin + rnd() * (s.gapMax - s.gapMin);
        if (rnd() < s.rest) state.nextNote += 0.9 + rnd() * 1.5;
      }
    }
    function start() {
      if (state.running) return;
      state.running = true; state.chordIdx = 0;
      state.nextChord = ctx.currentTime + 0.25; state.nextNote = ctx.currentTime + 0.7;
      state.timer = setInterval(tick, 140);
      try { gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.9); } catch (e) { gain.gain.value = vol; }
    }
    function stop() {
      state.running = false;
      if (state.timer) { clearInterval(state.timer); state.timer = null; }
      try { gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3); } catch (e) { gain.gain.value = 0; }
    }
    function setElement(k) {
      if (!SONG[k]) return;
      el = k; state.chordIdx = 0; state.nextChord = 0; state.nextNote = ctx.currentTime + 0.5;
    }
    function setVolume(v) {
      vol = Math.max(0, v);
      if (state.running) { try { gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.25); } catch (e) { gain.gain.value = vol; } }
    }
    return { start: start, stop: stop, setElement: setElement, setVolume: setVolume, isRunning: function () { return state.running; }, gain: gain, SONG: SONG };
  }

  global.NookBGM = { make: make, SONG: SONG };
})(typeof window !== 'undefined' ? window : this);
