/**
 * ROYAL FLUSH — Generative Luxury Casino Lounge Music Engine
 * Warm FM Rhodes chords, vibraphone jazz sparkle motifs, upright walking bass,
 * swing-timed brushed percussion & adaptive mood tracks (menu/run/shop/boss/pvp).
 */

const TRACKS = {
  menu: {
    bpm: 84,
    swing: 0.14,
    chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 56, 59, 62]],
    motif: [72, null, 76, 74, null, 71, 69, null]
  },
  run: {
    bpm: 92,
    swing: 0.16,
    chords: [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [52, 55, 59, 62]],
    motif: [69, null, 72, null, 76, 74, 72, null]
  },
  shop: {
    bpm: 96,
    swing: 0.18,
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]],
    motif: [76, 79, null, 74, 72, null, 71, 74]
  },
  boss: {
    bpm: 102,
    swing: 0.08,
    chords: [[52, 55, 59, 62], [53, 56, 60, 63], [52, 55, 59, 62], [51, 55, 58, 62]],
    motif: [64, null, 67, 66, null, 63, 62, null]
  },
  pvp: {
    bpm: 108,
    swing: 0.15,
    chords: [[57, 60, 64, 67], [55, 58, 62, 65], [53, 57, 60, 64], [52, 56, 59, 64]],
    motif: [76, null, 79, 77, null, 74, 76, 79]
  }
};

function mtof(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

export class LoungeMusic {
  constructor() {
    this.ctx = null;
    this.bus = null;
    this.noiseBuf = null;
    this.track = 'menu';
    this.intensity = 0.35;
    this.playing = false;
    this.timer = null;
    this.stepIdx = 0;
  }

  attach(ctx, bus, noiseBuf) {
    this.ctx = ctx;
    this.bus = bus;
    this.noiseBuf = noiseBuf;
  }

  play(trackName = 'menu') {
    this.track = TRACKS[trackName] ? trackName : 'menu';
    if (!this.ctx || !this.bus) return;
    if (this.playing) return;
    this.playing = true;
    this.stepIdx = 0;
    this._tick();
  }

  stop() {
    this.playing = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  setIntensity(val) {
    this.intensity = Math.max(0, Math.min(1, Number(val) || 0));
  }

  _playRhodesVoice(midi, now, dur, amp) {
    const o = this.ctx.createOscillator();
    const tine = this.ctx.createOscillator();
    const tineG = this.ctx.createGain();
    const g = this.ctx.createGain();
    const freq = mtof(midi);

    o.type = 'sine';
    o.frequency.value = freq;
    tine.type = 'triangle';
    tine.frequency.value = freq * 2;

    tineG.gain.setValueAtTime(amp * 0.24, now);
    tineG.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.28, dur * 0.45));

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.032);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    o.connect(g);
    tine.connect(tineG);
    tineG.connect(g);
    g.connect(this.bus);

    o.start(now);
    tine.start(now);
    o.stop(now + dur + 0.04);
    tine.stop(now + dur + 0.04);
  }

  _tick() {
    if (!this.playing || !this.ctx || !this.bus) return;
    const cfg = TRACKS[this.track] || TRACKS.menu;
    const beatMs = (60 / cfg.bpm) * 1000;
    const halfBeat = beatMs / 2;
    const isOffbeat = (this.stepIdx % 2) === 1;
    const swing = cfg.swing || 0.12;
    const nextMs = isOffbeat ? halfBeat * (1 - swing) : halfBeat * (1 + swing);

    if (!document.hidden && this.ctx.state === 'running') {
      const bar = Math.floor(this.stepIdx / 8) % cfg.chords.length;
      const pos = this.stepIdx % 8;
      const chord = cfg.chords[bar];
      const now = this.ctx.currentTime;

      // 1. Warm FM Rhodes chord pad (beat 1 + syncopated comping on step 5)
      if (pos === 0 || (pos === 5 && this.intensity > 0.3)) {
        const dur = pos === 0 ? (beatMs * 3.15) / 1000 : 0.44;
        const amp = pos === 0 ? 0.042 : 0.024;
        chord.forEach((midi, idx) => {
          this._playRhodesVoice(midi, now + idx * 0.012, dur, amp);
        });
      }

      // 2. Subtle casino lounge vibraphone melody phrase on alternate bars
      const motifNote = cfg.motif?.[pos];
      const playPhrase = (Math.floor(this.stepIdx / 8) % 2 === 1) || this.intensity > 0.55;
      if (motifNote && playPhrase) {
        const transposition = (bar === 2 ? -2 : bar === 3 ? -4 : 0);
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = mtof(motifNote + transposition);
        const amp = 0.018 + this.intensity * 0.016;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
        o.connect(g);
        g.connect(this.bus);
        o.start(now);
        o.stop(now + 0.56);
      }

      // 3. Upright walking bass on beats 0, 4 (plus 2, 6 on higher intensity or PvP/Boss)
      const activeBass = this.intensity > 0.45 || this.track === 'pvp' || this.track === 'boss';
      if (pos === 0 || pos === 4 || (activeBass && (pos === 2 || pos === 6))) {
        const stepOffset = pos === 4 ? 7 : pos === 6 ? 5 : pos === 2 ? 3 : 0;
        const root = chord[0] - 12 + stepOffset;
        const o = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(mtof(root), now);
        flt.type = 'lowpass';
        flt.frequency.value = 320 + this.intensity * 200;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        o.connect(flt);
        flt.connect(g);
        g.connect(this.bus);
        o.start(now);
        o.stop(now + 0.46);
      }

      // 4. Brushed jazz ride / snare texture
      if (this.noiseBuf && (pos % 2 === 0 || pos === 5)) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'highpass';
        flt.frequency.value = pos === 4 ? 1750 : 4900;
        const g = this.ctx.createGain();
        const gv = pos === 4 ? (0.02 + this.intensity * 0.022) : (0.011 + this.intensity * 0.012);
        g.gain.setValueAtTime(gv, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + (pos === 4 ? 0.14 : 0.055));
        src.connect(flt);
        flt.connect(g);
        g.connect(this.bus);
        src.start(now);
        src.stop(now + 0.16);
      }
    }

    this.stepIdx += 1;
    this.timer = setTimeout(() => this._tick(), nextMs);
  }
}
