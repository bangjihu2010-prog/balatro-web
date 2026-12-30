/**
 * ROYAL FLUSH — Synthesized Tactile Web Audio SFX Library
 * Layered noise transients, clay casino chip clacks, FM money bells,
 * glass shatters, sub-bass ×Mult drops, brass fanfare & stereo stage panning.
 */

const PENTATONIC = [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245, 2.52, 2.997, 3.364];

export function createNoiseBuffer(ctx, seconds = 1.0) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function createReverbImpulse(ctx, duration = 0.85, decay = 3.2) {
  const len = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

export function playSfx(ctx, bus, reverb, noiseBuf, name, opts = {}) {
  const now = ctx.currentTime;
  const pitch = Math.max(0.4, Math.min(3.0, opts.pitch ?? 1));
  const vol = Math.max(0, Math.min(1.5, opts.volume ?? 1));
  const panVal = Math.max(-0.85, Math.min(0.85, ((opts.x ?? 0.5) - 0.5) * 1.4));

  const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
  if (panner) {
    panner.pan.value = panVal;
    panner.connect(bus);
    if (reverb) {
      const send = ctx.createGain();
      send.gain.value = opts.reverb ?? 0.16;
      panner.connect(send);
      send.connect(reverb);
    }
  }
  const dest = panner || bus;

  const tone = (freq, dur, type = 'sine', gainVal = 0.25, delay = 0, freqEnd = null) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now + delay);
    if (freqEnd !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + delay + dur);
    g.gain.setValueAtTime(0.0001, now + delay);
    g.gain.linearRampToValueAtTime(gainVal * vol, now + delay + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    o.connect(g);
    g.connect(dest);
    o.start(now + delay);
    o.stop(now + delay + dur + 0.02);
  };

  const noiseBurst = (dur, filterType, freq, q = 1, gainVal = 0.2, delay = 0) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, now + delay);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now + delay);
    g.gain.linearRampToValueAtTime(gainVal * vol, now + delay + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(now + delay);
    src.stop(now + delay + dur + 0.02);
  };

  const jitter = 0.96 + Math.random() * 0.08;

  switch (name) {
    case 'card_hover':
      noiseBurst(0.032, 'bandpass', 2400 * jitter, 2.2, 0.06);
      break;
    case 'card_select':
      noiseBurst(0.055, 'bandpass', 1800 * pitch, 1.8, 0.16);
      tone(320 * pitch * jitter, 0.07, 'triangle', 0.14, 0, 520 * pitch);
      break;
    case 'card_deselect':
      noiseBurst(0.045, 'bandpass', 1300 * jitter, 1.6, 0.12);
      tone(290 * jitter, 0.06, 'triangle', 0.1, 0, 180);
      break;
    case 'card_deal':
    case 'card_slide':
      noiseBurst(0.08, 'highpass', 1900 * jitter, 0.9, 0.11);
      tone(190 * jitter, 0.04, 'sine', 0.05, 0, 110);
      break;
    case 'card_flip':
      noiseBurst(0.06, 'bandpass', 2200 * jitter, 1.4, 0.14);
      tone(440 * jitter, 0.06, 'triangle', 0.08, 0.01, 660 * jitter);
      break;
    case 'play':
      noiseBurst(0.11, 'bandpass', 900, 1.0, 0.22);
      tone(160, 0.14, 'triangle', 0.24, 0, 72);
      tone(520, 0.08, 'sine', 0.1, 0.03, 760);
      break;
    case 'discard':
      noiseBurst(0.14, 'lowpass', 1400, 0.8, 0.22);
      tone(210, 0.12, 'sine', 0.14, 0, 88);
      break;
    case 'sort':
      for (let i = 0; i < 4; i++) {
        noiseBurst(0.032, 'bandpass', 2000 + i * 340, 2.0, 0.11, i * 0.022);
        tone(420 + i * 95, 0.035, 'triangle', 0.06, i * 0.022, 540 + i * 95);
      }
      break;
    case 'chip': {
      const p = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.floor((pitch - 1) * 4))] || pitch;
      tone(980 * p * jitter, 0.07, 'sine', 0.21, 0, 1380 * p);
      tone(2240 * p, 0.035, 'triangle', 0.1, 0, 1520 * p);
      tone(490 * p, 0.05, 'sine', 0.08, 0.005);
      noiseBurst(0.028, 'highpass', 3600, 1.6, 0.1);
      break;
    }
    case 'mult': {
      const p = Math.min(2.4, pitch);
      tone(220 * p, 0.13, 'sawtooth', 0.13, 0, 440 * p);
      tone(440 * p, 0.1, 'triangle', 0.19, 0.008, 660 * p);
      tone(880 * p, 0.08, 'sine', 0.07, 0.02);
      break;
    }
    case 'xmult':
      tone(92, 0.32, 'sine', 0.38, 0, 44);
      tone(280 * pitch, 0.24, 'sawtooth', 0.15, 0, 560 * pitch);
      tone(560 * pitch, 0.28, 'triangle', 0.21, 0.02, 880 * pitch);
      tone(1120 * pitch, 0.22, 'sine', 0.09, 0.04, 1480 * pitch);
      noiseBurst(0.15, 'bandpass', 1600, 1.2, 0.18, 0.01);
      break;
    case 'raise':
      noiseBurst(0.09, 'bandpass', 2600, 1.5, 0.22);
      tone(180, 0.18, 'triangle', 0.24, 0, 110);
      [523.25, 659.25, 783.99].forEach((f, i) => tone(f * pitch, 0.22, 'triangle', 0.15, 0.03 + i * 0.045));
      break;
    case 'hex_send':
      noiseBurst(0.22, 'bandpass', 1400, 1.8, 0.2);
      tone(580, 0.22, 'sawtooth', 0.11, 0, 210);
      tone(880, 0.18, 'sine', 0.1, 0.04, 420);
      break;
    case 'hex_hit':
      tone(120, 0.3, 'sawtooth', 0.16, 0, 68);
      noiseBurst(0.18, 'highpass', 2800, 1.3, 0.22, 0.02);
      tone(311, 0.22, 'triangle', 0.15, 0.04, 233);
      break;
    case 'augment_pick':
      [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
        tone(f, 0.34, 'triangle', 0.14, i * 0.055);
        tone(f * 2, 0.2, 'sine', 0.05, i * 0.055 + 0.015);
      });
      break;
    case 'showdown_win':
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, 0.42, 'triangle', 0.18, i * 0.07);
        tone(f * 1.5, 0.28, 'sine', 0.08, i * 0.07 + 0.02);
      });
      for (let i = 0; i < 4; i++) tone(1350 + i * 210, 0.16, 'sine', 0.09, 0.24 + i * 0.05);
      break;
    case 'showdown_lose':
      tone(98, 0.36, 'sine', 0.34, 0, 52);
      [293.66, 261.63, 220].forEach((f, i) => tone(f, 0.28, 'sawtooth', 0.1, i * 0.1, f * 0.92));
      break;
    case 'money':
      tone(1320 * jitter, 0.16, 'sine', 0.18, 0);
      tone(1980 * jitter, 0.22, 'sine', 0.14, 0.045);
      break;
    case 'coin_shower':
      for (let i = 0; i < 6; i++) {
        tone(1100 + i * 190 + Math.random() * 140, 0.18, 'sine', 0.11, i * 0.055);
      }
      break;
    case 'joker_trigger':
      tone(520 * pitch, 0.11, 'triangle', 0.18, 0, 780 * pitch);
      tone(780 * pitch, 0.08, 'sine', 0.12, 0.02);
      break;
    case 'retrigger':
      tone(660, 0.07, 'triangle', 0.18, 0, 990);
      tone(880, 0.1, 'triangle', 0.18, 0.06, 1320);
      break;
    case 'glass_break':
      noiseBurst(0.28, 'highpass', 3200, 1.0, 0.28);
      for (let i = 0; i < 7; i++) {
        tone(2200 + Math.random() * 3400, 0.14 + Math.random() * 0.12, 'sine', 0.09, Math.random() * 0.06);
      }
      break;
    case 'level_up':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, i * 0.065));
      break;
    case 'buy':
      tone(880, 0.12, 'sine', 0.16, 0);
      tone(1318.5, 0.2, 'sine', 0.18, 0.05);
      break;
    case 'sell':
      tone(1046.5, 0.12, 'sine', 0.16, 0);
      tone(1568, 0.22, 'sine', 0.14, 0.05);
      break;
    case 'reroll':
      noiseBurst(0.18, 'bandpass', 1500, 1.2, 0.16);
      tone(340, 0.08, 'triangle', 0.12, 0.02, 520);
      tone(460, 0.1, 'triangle', 0.12, 0.09, 680);
      break;
    case 'pack_open':
      noiseBurst(0.26, 'bandpass', 2400, 0.9, 0.24);
      tone(300, 0.2, 'triangle', 0.18, 0.06, 760);
      tone(600, 0.3, 'sine', 0.15, 0.12, 1180);
      break;
    case 'tag':
      tone(620, 0.12, 'triangle', 0.16, 0, 930);
      tone(930, 0.2, 'sine', 0.14, 0.05);
      break;
    case 'boss_reveal':
      tone(74, 0.55, 'sine', 0.38, 0, 48);
      tone(147, 0.45, 'sawtooth', 0.12, 0, 110);
      noiseBurst(0.32, 'lowpass', 600, 1.5, 0.22);
      break;
    case 'score_total': {
      const k = Math.max(1, Math.min(2.2, pitch));
      tone(110, 0.34, 'sine', 0.34, 0, 56);
      tone(220 * k, 0.25, 'triangle', 0.2, 0, 440 * k);
      tone(440 * k, 0.32, 'sine', 0.16, 0.04, 660 * k);
      break;
    }
    case 'blind_defeated':
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone(f, 0.35, 'triangle', 0.16, i * 0.08);
      });
      break;
    case 'victory':
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, 0.65, 'triangle', 0.18, i * 0.1);
        tone(f * 1.5, 0.45, 'sine', 0.08, i * 0.1 + 0.02);
      });
      break;
    case 'round_fail':
    case 'game_over':
      [330, 293.66, 261.63, 196].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.09, i * 0.16, f * 0.94));
      break;
    case 'button':
      tone(540 * jitter, 0.055, 'triangle', 0.11, 0, 420);
      break;
    case 'error':
      tone(180, 0.14, 'sawtooth', 0.12, 0, 130);
      tone(150, 0.16, 'sawtooth', 0.1, 0.08, 110);
      break;
    case 'tick':
    default:
      tone(740 * pitch * jitter, 0.03, 'sine', 0.08);
      break;
  }
}
