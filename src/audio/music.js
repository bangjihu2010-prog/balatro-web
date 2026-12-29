/**
 * ROYAL FLUSH — Generative Luxury Casino Lounge Music Engine
 * Warm Rhodes FM chords, upright bass, brushed drums & mood tracks (menu/run/shop/boss/pvp).
 */

const TRACKS = {
  menu: { bpm: 84, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 56, 59, 62]] },
  run:  { bpm: 92, chords: [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [52, 55, 59, 62]] },
  shop: { bpm: 96, chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]] },
  boss: { bpm: 102, chords: [[52, 55, 59, 62], [53, 56, 60, 63], [52, 55, 59, 62], [51, 55, 58, 62]] },
  pvp:  { bpm: 108, chords: [[57, 60, 64, 67], [55, 58, 62, 65], [53, 57, 60, 64], [52, 56, 59, 64]] }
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
    this.intensity = 0.3;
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

  _tick() {
    if (!this.playing || !this.ctx || !this.bus) return;
    const cfg = TRACKS[this.track] || TRACKS.menu;
    const beatMs = (60 / cfg.bpm) * 1000;
    const stepMs = beatMs / 2; // eighth notes

    if (!document.hidden && this.ctx.state === 'running') {
      const bar = Math.floor(this.stepIdx / 8) % cfg.chords.length;
      const pos = this.stepIdx % 8;
      const chord = cfg.chords[bar];
      const now = this.ctx.currentTime;

      // Rhodes chord pad on beat 1 (and syncopated hit at step 5 when intensity > 0.35)
      if (pos === 0 || (pos === 5 && this.intensity > 0.35)) {
        const dur = pos === 0 ? (beatMs * 3.1) / 1000 : 0.48;
        for (const midi of chord) {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sine';
          o.frequency.value = mtof(midi);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(pos === 0 ? 0.045 : 0.025, now + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          o.connect(g);
          g.connect(this.bus);
          o.start(now);
          o.stop(now + dur + 0.04);
        }
      }

      // Upright walking bass on beats 0, 4 (plus 2, 6 on higher intensity)
      if (pos === 0 || pos === 4 || (this.intensity > 0.5 && (pos === 2 || pos === 6))) {
        const root = chord[0] - 12 + (pos === 4 ? 7 : pos === 6 ? 5 : pos === 2 ? 3 : 0);
        const o = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(mtof(root), now);
        flt.type = 'lowpass';
        flt.frequency.value = 340 + this.intensity * 180;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        o.connect(flt);
        flt.connect(g);
        g.connect(this.bus);
        o.start(now);
        o.stop(now + 0.46);
      }

      // Soft brushed ride / snare
      if (this.noiseBuf && (pos % 2 === 0 || pos === 5)) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'highpass';
        flt.frequency.value = pos === 4 ? 1800 : 4800;
        const g = this.ctx.createGain();
        const gv = pos === 4 ? (0.022 + this.intensity * 0.02) : (0.012 + this.intensity * 0.012);
        g.gain.setValueAtTime(gv, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + (pos === 4 ? 0.14 : 0.06));
        src.connect(flt);
        flt.connect(g);
        g.connect(this.bus);
        src.start(now);
        src.stop(now + 0.16);
      }
    }

    this.stepIdx += 1;
    this.timer = setTimeout(() => this._tick(), stepMs);
  }
}
