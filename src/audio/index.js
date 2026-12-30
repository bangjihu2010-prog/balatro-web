/**
 * ROYAL FLUSH — Unified Audio Facade (Lazy Gesture Unlock, Master Compressor, Spatial SFX & Music)
 */
import { createNoiseBuffer, createReverbImpulse, playSfx } from './sfx.js';
import { LoungeMusic } from './music.js';

let ctx = null;
let masterGain = null;
let sfxGain = null;
let musicGain = null;
let reverbNode = null;
let noiseBuf = null;
let volumes = { master: 0.72, music: 0.42, sfx: 0.85 };
let muted = false;
let initialized = false;
let wantedTrack = 'menu';

export const music = new LoungeMusic();

function applyGains() {
  if (!ctx || !masterGain) return;
  masterGain.gain.value = muted ? 0 : volumes.master;
  sfxGain.gain.value = volumes.sfx;
  musicGain.gain.value = volumes.music;
}

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain = ctx.createGain();

      reverbNode = ctx.createConvolver();
      reverbNode.buffer = createReverbImpulse(ctx, 0.75, 3.0);
      const revGain = ctx.createGain();
      revGain.gain.value = 0.35;

      noiseBuf = createNoiseBuffer(ctx, 1.2);

      sfxGain.connect(masterGain);
      musicGain.connect(masterGain);
      reverbNode.connect(revGain);
      revGain.connect(masterGain);
      masterGain.connect(comp);
      comp.connect(ctx.destination);

      applyGains();
      music.attach(ctx, musicGain, noiseBuf);
      music.play(wantedTrack);
    } catch {
      ctx = null;
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function initAudio() {
  if (initialized) return;
  initialized = true;
  const onGesture = () => {
    unlock();
    window.removeEventListener('pointerdown', onGesture);
    window.removeEventListener('keydown', onGesture);
  };
  window.addEventListener('pointerdown', onGesture, { once: true, passive: true });
  window.addEventListener('keydown', onGesture, { once: true, passive: true });
}

const HAPTIC_MAP = {
  card_select: 8,
  play: 14,
  raise: [16, 30, 22],
  xmult: 24,
  hex_hit: [20, 40, 20],
  showdown_win: [14, 30, 26],
  showdown_lose: 32,
  glass_break: [12, 20, 12]
};

export function haptic(pattern = 10) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {}
}

export function sfx(name, opts = {}) {
  if (HAPTIC_MAP[name]) haptic(HAPTIC_MAP[name]);
  if (muted || !ctx || ctx.state !== 'running') return;
  try {
    playSfx(ctx, sfxGain, reverbNode, noiseBuf, name, opts);
  } catch {}
}

export function playMusic(track = 'menu') {
  wantedTrack = track;
  music.play(track);
}

export function setMusicIntensity(v) {
  music.setIntensity(v);
}

export function setVolumes(v = {}) {
  if (typeof v.master === 'number') volumes.master = Math.max(0, Math.min(1, v.master));
  if (typeof v.music === 'number') volumes.music = Math.max(0, Math.min(1, v.music));
  if (typeof v.sfx === 'number') volumes.sfx = Math.max(0, Math.min(1, v.sfx));
  applyGains();
}

export function setMuted(m) {
  muted = Boolean(m);
  applyGains();
}

export function getAudioState() {
  return { muted, volumes: { ...volumes }, track: wantedTrack };
}
