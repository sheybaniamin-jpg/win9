// ============================================================
// AUDIO ENGINE — fully procedural WebAudio synthesis + spatialization
// No audio files: gunshots, impacts, footsteps, reloads, explosions,
// ambience, radio chatter stingers. Occlusion via raycast query callback.
// ============================================================
import * as THREE from 'three';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.8;
    this.listenerPos = new THREE.Vector3();
    this.listenerFwd = new THREE.Vector3(0, 0, -1);
    this.occlusionTest = null; // fn(fromVec3, toVec3) -> true if blocked
    this._noiseBuffer = null;
    this._ambientStarted = false;
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;

    // Master compressor keeps gunfire from clipping the mix
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 8;
    comp.attack.value = 0.002; comp.release.value = 0.18;
    this.master.connect(comp); comp.connect(this.ctx.destination);

    // Pre-bake 2s of white noise for reuse
    const len = this.ctx.sampleRate * 2;
    this._noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this._noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  resume() { this.ctx?.resume(); if (this.ctx && !this._ambientStarted) this.startAmbience(); }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }

  updateListener(camera) {
    camera.getWorldPosition(this.listenerPos);
    camera.getWorldDirection(this.listenerFwd);
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const p = this.listenerPos, f = this.listenerFwd;
    if (l.positionX) {
      const t = this.ctx.currentTime;
      l.positionX.setTargetAtTime(p.x, t, 0.02);
      l.positionY.setTargetAtTime(p.y, t, 0.02);
      l.positionZ.setTargetAtTime(p.z, t, 0.02);
      l.forwardX.setTargetAtTime(f.x, t, 0.02);
      l.forwardY.setTargetAtTime(f.y, t, 0.02);
      l.forwardZ.setTargetAtTime(f.z, t, 0.02);
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }

  _noiseSource(rate = 1) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.playbackRate.value = rate;
    return src;
  }

  _panner(pos) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 6; p.maxDistance = 220; p.rolloffFactor = 1.1;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
    return p;
  }

  // Occlusion: lowpass + attenuation when geometry blocks line to listener
  _occlusionGain(pos) {
    if (!this.occlusionTest || !this.listenerPos) return { gain: 1, lp: 20000 };
    const blocked = this.occlusionTest(pos, this.listenerPos);
    return blocked ? { gain: 0.35, lp: 850 } : { gain: 1, lp: 20000 };
  }

  _route(node, pos, baseGain = 1) {
    const out = this.ctx.createGain();
    const occ = this._occlusionGain(pos);
    out.gain.value = baseGain * occ.gain;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = occ.lp;
    node.connect(lp); lp.connect(out);
    if (pos) { const p = this._panner(pos); out.connect(p); p.connect(this.master); }
    else out.connect(this.master);
    return out;
  }

  // ---------- Gunshots ----------
  playShot({ pos, suppressed = false, kind = 'rifle', gain = 1 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const spread = kind === 'pistol' ? 0.02 : kind === 'smg' ? 0.018 : 0.03;

    if (suppressed) {
      // quiet pneumatic "pew": filtered noise + soft click
      const n = this._noiseSource(1.4);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22 * gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      n.connect(f); f.connect(g);
      this._route(g, pos, 1);
      n.start(t); n.stop(t + 0.1);
    } else {
      // Layer 1: crack (bright noise burst)
      const n1 = this._noiseSource(1 + Math.random() * spread);
      const f1 = this.ctx.createBiquadFilter();
      f1.type = 'highpass'; f1.frequency.value = 900;
      const g1 = this.ctx.createGain();
      g1.gain.setValueAtTime(0.9 * gain, t);
      g1.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      n1.connect(f1); f1.connect(g1);
      this._route(g1, pos, 1);
      n1.start(t); n1.stop(t + 0.15);

      // Layer 2: body thump (low sine drop)
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.75 * gain, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g2);
      this._route(g2, pos, 1);
      o.start(t); o.stop(t + 0.2);

      // Layer 3: mechanical action (tiny metallic tick)
      const n2 = this._noiseSource(2.2);
      const f2 = this.ctx.createBiquadFilter();
      f2.type = 'bandpass'; f2.frequency.value = 3400; f2.Q.value = 6;
      const g3 = this.ctx.createGain();
      g3.gain.setValueAtTime(0.18 * gain, t + 0.012);
      g3.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      n2.connect(f2); f2.connect(g3);
      this._route(g3, pos, 1);
      n2.start(t); n2.stop(t + 0.08);
    }
  }

  playImpact({ pos, material = 'concrete', gain = 1 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = this._noiseSource(1.6 + Math.random());
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    const freqs = { concrete: 2400, metal: 4200, wood: 1400, flesh: 700, sand: 900, dirt: 800, glass: 5200 };
    f.frequency.value = freqs[material] || 1800;
    f.Q.value = material === 'metal' ? 8 : 2.5;
    const g = this.ctx.createGain();
    const amp = (material === 'flesh' ? 0.35 : 0.5) * gain;
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (material === 'metal' ? 0.16 : 0.08));
    n.connect(f); f.connect(g);
    this._route(g, pos, 1);
    n.start(t); n.stop(t + 0.2);

    if (material === 'metal') {
      // ricochet whine
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(1800 + Math.random() * 900, t);
      o.frequency.exponentialRampToValueAtTime(400, t + 0.22);
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.12 * gain, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g2);
      this._route(g2, pos, 1);
      o.start(t); o.stop(t + 0.28);
    }
  }

  playExplosion(pos, gain = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // sub boom
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.7);
    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(1.1 * gain, t);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    o.connect(g1);
    this._route(g1, pos, 1);
    o.start(t); o.stop(t + 1.2);
    // blast noise
    const n = this._noiseSource(0.7);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(180, t + 0.9);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.95 * gain, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    n.connect(f); f.connect(g2);
    this._route(g2, pos, 1);
    n.start(t); n.stop(t + 1.5);
  }

  playStep({ pos, surface = 'dirt', run = false, gain = 1 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = this._noiseSource(0.8 + Math.random() * 0.4);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = surface === 'metal' ? 2600 : surface === 'wood' ? 1500 : 900;
    const g = this.ctx.createGain();
    const amp = (run ? 0.22 : 0.12) * gain;
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(f); f.connect(g);
    this._route(g, pos, 1);
    n.start(t); n.stop(t + 0.12);
    if (surface === 'metal') {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = 320 + Math.random() * 120;
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.05 * gain, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(g2); this._route(g2, pos, 1);
      o.start(t); o.stop(t + 0.14);
    }
  }

  // Reload / weapon handling clicks. `seq`: array of {t, freq, gain, dur}
  playWeaponMech(seq, pos = null) {
    if (!this.ctx) return;
    const base = this.ctx.currentTime;
    for (const s of seq) {
      const t = base + (s.t || 0);
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = s.freq || 900;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime((s.gain ?? 0.12), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (s.dur || 0.05));
      o.connect(g);
      if (pos) this._route(g, pos, 1); else { g.connect(this.master); }
      o.start(t); o.stop(t + (s.dur || 0.05) + 0.02);
    }
  }

  playMagOut(pos) { this.playWeaponMech([{ t: 0, freq: 620, gain: 0.16, dur: 0.05 }, { t: 0.08, freq: 380, gain: 0.1, dur: 0.07 }], pos); }
  playMagIn(pos) { this.playWeaponMech([{ t: 0, freq: 480, gain: 0.18, dur: 0.06 }, { t: 0.1, freq: 1100, gain: 0.14, dur: 0.04 }], pos); }
  playBolt(pos) { this.playWeaponMech([{ t: 0, freq: 1500, gain: 0.13, dur: 0.035 }, { t: 0.09, freq: 700, gain: 0.16, dur: 0.05 }], pos); }
  playDryFire(pos) { this.playWeaponMech([{ t: 0, freq: 1700, gain: 0.1, dur: 0.03 }], pos); }
  playSwap(pos) { this.playWeaponMech([{ t: 0, freq: 800, gain: 0.1, dur: 0.05 }, { t: 0.12, freq: 1200, gain: 0.1, dur: 0.04 }], pos); }
  playPinPull(pos) { this.playWeaponMech([{ t: 0, freq: 2100, gain: 0.12, dur: 0.04 }, { t: 0.12, freq: 1500, gain: 0.1, dur: 0.04 }], pos); }
  playRadio() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = i ? 1320 : 880;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.07, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.09);
      o.connect(g); g.connect(this.master);
      o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.1);
    }
  }
  playHitmarker() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle'; o.frequency.value = 1250;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.1);
  }
  playHeadshot() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [1250, 1870].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.1);
      o.connect(g); g.connect(this.master);
      o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.12);
    });
  }

  // ---------- Ambience & music ----------
  startAmbience() {
    if (!this.ctx || this._ambientStarted) return;
    this._ambientStarted = true;
    const t = this.ctx.currentTime;

    // Wind bed: filtered noise with slow LFO on cutoff
    const wind = this._noiseSource(0.5);
    const wf = this.ctx.createBiquadFilter();
    wf.type = 'lowpass'; wf.frequency.value = 420; wf.Q.value = 0.6;
    const wg = this.ctx.createGain(); wg.gain.value = 0.055;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 190;
    lfo.connect(lfoGain); lfoGain.connect(wf.frequency);
    wind.connect(wf); wf.connect(wg); wg.connect(this.master);
    wind.start(t); lfo.start(t);

    // Distant rumble: very low sine drift
    const rum = this.ctx.createOscillator();
    rum.type = 'sine'; rum.frequency.value = 42;
    const rg = this.ctx.createGain(); rg.gain.value = 0.022;
    const rlfo = this.ctx.createOscillator(); rlfo.frequency.value = 0.045;
    const rgain = this.ctx.createGain(); rgain.gain.value = 0.012;
    rlfo.connect(rgain); rgain.connect(rg.gain);
    rum.connect(rg); rg.connect(this.master);
    rum.start(t); rlfo.start(t);

    // Tension drone pad (two detuned saws, very quiet) — adaptive soundtrack bed
    [55, 55.6, 82.5].forEach((f) => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 160;
      const g = this.ctx.createGain(); g.gain.value = 0.011;
      o.connect(lp); lp.connect(g); g.connect(this.master);
      o.start(t);
    });
    this._musicGain = null;
  }

  // Adaptive intensity: 0..1 raises pad brightness + adds pulse
  setMusicIntensity(x) {
    if (!this.ctx) return;
    if (!this._musicGain) {
      this._musicGain = this.ctx.createGain();
      this._musicGain.gain.value = 0;
      this._musicGain.connect(this.master);
      // pulse loop: rhythmic thump
      this._pulseOsc = this.ctx.createOscillator();
      this._pulseOsc.type = 'sine'; this._pulseOsc.frequency.value = 60;
      const pg = this.ctx.createGain(); pg.gain.value = 0;
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 2.2;
      const lg = this.ctx.createGain(); lg.gain.value = 0.5;
      lfo.connect(lg); lg.connect(pg.gain);
      this._pulseOsc.connect(pg); pg.connect(this._musicGain);
      this._pulseOsc.start(); lfo.start();
    }
    this._musicGain.gain.setTargetAtTime(x * 0.14, this.ctx.currentTime, 0.6);
  }
}
