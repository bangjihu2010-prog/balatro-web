/**
 * BALATRO-WEB AAA v2 — Procedural Web Audio Synthesizer
 * Stereo-panned card flicks, escalating pentatonic/semitone trigger ladder,
 * ×Mult sub-bass drops, pack tear foley, shop register bell, boss timpani slam,
 * and dynamic Boss Blind ambient bed. Zero external audio assets.
 */
(function (global) {
  'use strict';

  const PENTATONIC_RATIOS = [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245, 2.52, 2.997, 3.364, 4, 4.49];

  class SynthAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
      this.muted = false;
      this.volume = 0.68;
      this.ambientNodes = null;
      this.ambientMode = 'off';
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 6;
        comp.attack.value = 0.004; comp.release.value = 0.14;
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        this.buildNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }

    buildNoiseBuffer() {
      const len = this.ctx.sampleRate * 1.4;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.96300 * b1 + w * 0.2965164;
        b2 = 0.57000 * b2 + w * 1.0526913;
        data[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16;
      }
      this.noiseBuf = buf;
    }

    outNode(pan = 0) {
      if (this.ctx && this.ctx.createStereoPanner && Math.abs(pan) > 0.02) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
        p.connect(this.master);
        return p;
      }
      return this.master;
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.master && this.ctx && !this.muted) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }

    cardSelect(up = true, pan = 0) {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      const dest = this.outNode(pan);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(up ? 1950 : 1250, t);
      f.frequency.exponentialRampToValueAtTime(up ? 3500 : 760, t + 0.055);
      f.Q.value = 2.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      src.connect(f); f.connect(g); g.connect(dest);
      src.start(t, Math.random() * 0.4, 0.08);

      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(up ? 440 : 280, t);
      osc.frequency.exponentialRampToValueAtTime(up ? 680 : 165, t + 0.045);
      og.gain.setValueAtTime(0.08, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(og); og.connect(dest);
      osc.start(t); osc.stop(t + 0.055);
    }

    cardSlide(pan = 0) {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1600 + Math.random() * 700, t);
      f.Q.value = 2.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      src.connect(f); f.connect(g); g.connect(this.outNode(pan));
      src.start(t, Math.random() * 0.5, 0.075);
    }

    cardDeal(index = 0) {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime + index * 0.03;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 1850;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.17, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(f); f.connect(g); g.connect(this.outNode((index - 3.5) * 0.14));
      src.start(t, Math.random() * 0.6, 0.055);
    }

    chipHit(step = 0, pan = 0) {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      const ratio = Math.pow(1.05946, Math.min(step, 22));
      const baseFreq = 520 * ratio;
      const dest = this.outNode(pan);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, t + 0.06);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g); g.connect(dest);
      osc.start(t); osc.stop(t + 0.12);

      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuf;
      const bf = ctx.createBiquadFilter();
      bf.type = 'bandpass'; bf.frequency.value = 2800 * Math.min(2.0, ratio); bf.Q.value = 4.2;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.24, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
      snap.connect(bf); bf.connect(sg); sg.connect(dest);
      snap.start(t, 0.1, 0.035);
    }

    multHit(step = 0, pan = 0) {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      const f = 330 * PENTATONIC_RATIOS[Math.min(step, PENTATONIC_RATIOS.length - 1)];
      const dest = this.outNode(pan);
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle'; over.type = 'sine';
      osc.frequency.setValueAtTime(f, t); over.frequency.setValueAtTime(f * 2.0, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g); over.connect(g); g.connect(dest);
      osc.start(t); over.start(t); osc.stop(t + 0.19); over.stop(t + 0.19);
    }

    xMultBoom(step = 0) {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      const climb = Math.min(1.85, Math.pow(1.05, step));

      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(150 * Math.min(1.3, climb), t);
      sub.frequency.exponentialRampToValueAtTime(36, t + 0.30);
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.48, t + 0.008);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      sub.connect(sg); sg.connect(this.master);
      sub.start(t); sub.stop(t + 0.38);

      [523.25, 659.25, 1046.5].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        o.type = i === 0 ? 'sawtooth' : 'triangle';
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(3400, t);
        lp.frequency.exponentialRampToValueAtTime(700, t + 0.25);
        o.frequency.setValueAtTime(freq * climb, t);
        og.gain.setValueAtTime(0.001, t);
        og.gain.linearRampToValueAtTime(i === 0 ? 0.12 : 0.085, t + 0.006);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        o.connect(lp); lp.connect(og); og.connect(this.master);
        o.start(t); o.stop(t + 0.30);
      });
    }

    packTear() {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(4800, t + 0.26);
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.38, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t, 0.02, 0.36);
      this.rareStab(0.18);
    }

    rareStab(delay = 0) {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime + delay;
      [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11 - i * 0.015, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.58);
      });
    }

    shopBell() {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      [1318.5, 1975.5].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t + i * 0.045);
        g.gain.setValueAtTime(0.001, t + i * 0.045);
        g.gain.linearRampToValueAtTime(0.18, t + i * 0.045 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.42);
        o.connect(g); g.connect(this.master);
        o.start(t + i * 0.045); o.stop(t + i * 0.045 + 0.45);
      });
    }

    glassShatter() {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        const dt = i * 0.018;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(2200 + Math.random() * 2400, t + dt);
        o.frequency.exponentialRampToValueAtTime(900 + Math.random() * 600, t + dt + 0.06);
        g.gain.setValueAtTime(0.05, t + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.075);
        o.connect(g); g.connect(this.master);
        o.start(t + dt); o.stop(t + dt + 0.08);
      }
    }

    coin(step = 0) {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime + step * 0.05;
      const f = 987.77 * Math.pow(1.06, Math.min(step, 10));
      [f, f * 1.335].forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t + idx * 0.045);
        g.gain.setValueAtTime(0.001, t + idx * 0.045);
        g.gain.linearRampToValueAtTime(0.16, t + idx * 0.045 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.22);
        o.connect(g); g.connect(this.master);
        o.start(t + idx * 0.045); o.stop(t + idx * 0.045 + 0.24);
      });
    }

    flameRoar() {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(240, t);
      lp.frequency.exponentialRampToValueAtTime(1600, t + 0.18);
      lp.frequency.exponentialRampToValueAtTime(280, t + 0.78);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.38, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.80);
      src.connect(lp); lp.connect(g); g.connect(this.master);
      src.start(t, 0, 0.84);
    }

    blindClear() {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      [261.63, 329.63, 392.0, 523.25, 659.25].forEach((n, i) => {
        const t = ctx.currentTime + i * 0.055;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(n, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.42);
      });
    }

    bossSlam() {
      const ctx = this.unlock();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      // Timpani kettle boom + tense low brass fifth
      [98, 146.83].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        o.type = i === 0 ? 'sawtooth' : 'triangle';
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(freq * 0.42, t + 0.56);
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(520, t); lp.frequency.exponentialRampToValueAtTime(85, t + 0.56);
        g.gain.setValueAtTime(i === 0 ? 0.36 : 0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
        o.connect(lp); lp.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.65);
      });
    }

    setAmbient(mode = 'calm') {
      if (this.ambientMode === mode) return;
      this.ambientMode = mode;
      const ctx = this.ctx;
      if (!ctx || this.muted) return;
      if (this.ambientNodes) {
        const old = this.ambientNodes;
        old.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
        setTimeout(() => { try { old.o1.stop(); old.o2.stop(); old.lfo.stop(); } catch (_) {} }, 650);
        this.ambientNodes = null;
      }
      if (mode === 'off') return;
      const t = ctx.currentTime;
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain(), lp = ctx.createBiquadFilter(), gain = ctx.createGain();
      const isBoss = mode === 'boss';
      o1.type = 'sine'; o2.type = 'triangle';
      o1.frequency.setValueAtTime(isBoss ? 55 : 65.41, t);
      o2.frequency.setValueAtTime(isBoss ? 77.78 : 98.0, t);
      lfo.type = 'sine'; lfo.frequency.value = isBoss ? 0.38 : 0.16; lfoGain.gain.value = 60;
      lfo.connect(lfoGain); lfoGain.connect(lp.frequency);
      lp.type = 'lowpass'; lp.frequency.value = isBoss ? 220 : 180;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(isBoss ? 0.048 : 0.032, t + 0.8);
      o1.connect(lp); o2.connect(lp); lp.connect(gain); gain.connect(this.master);
      o1.start(t); o2.start(t); lfo.start(t);
      this.ambientNodes = { o1, o2, lfo, gain };
    }
  }

  global.AAAudio = new SynthAudio();
})(window);
