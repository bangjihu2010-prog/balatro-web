/**
 * ROYAL FLUSH — Unified FX Controller (Swirl BG, Flames, Particles, Trauma Shake, Flash & CRT)
 */
import { SwirlBG } from './swirl.js';
import { FlameFX } from './flame.js';
import { ParticleSystem } from './particles.js';

let swirl = null;
let flames = null;
let particles = null;
let stageEl = null;
let flashEl = null;
let trauma = 0;
let shakeMul = 1;
let reducedMotion = false;
let rafId = null;
let lastTs = performance.now();

function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  if (!document.hidden) {
    swirl?.step(dt);
    flames?.step(dt);
    particles?.step(dt);

    if (stageEl) {
      if (trauma > 0.005 && !reducedMotion) {
        trauma = Math.max(0, trauma - dt * 2.1);
        const mag = trauma * trauma * 16 * shakeMul;
        const ox = (Math.random() - 0.5) * 2 * mag;
        const oy = (Math.random() - 0.5) * 2 * mag;
        const rot = (Math.random() - 0.5) * 0.85 * trauma * shakeMul;
        stageEl.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      } else if (stageEl.style.transform) {
        stageEl.style.transform = '';
      }
    }
  }
  rafId = requestAnimationFrame(loop);
}

export function initFX({ bgCanvas, fxCanvas, stageElement } = {}) {
  stageEl = stageElement || document.getElementById('stage');
  flashEl = document.getElementById('impact-flash');
  if (bgCanvas) swirl = new SwirlBG(bgCanvas);
  if (fxCanvas) particles = new ParticleSystem(fxCanvas);
  flames = new FlameFX();
  if (!rafId) {
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }
}

export function setBackground(paletteOrColors, opts = {}) {
  swirl?.setPalette(paletteOrColors, opts);
}

export function pulseBackground(strength = 0.5) {
  swirl?.pulse(strength);
}

export function burst(vpX, vpY, kind = 'sparkle', count = 16) {
  particles?.burst(vpX, vpY, kind, count);
}

export function burstElement(el, kind = 'sparkle', count = 16) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  particles?.burst(r.left + r.width / 2, r.top + r.height / 2, kind, count);
}

export function shake(intensity = 0.4) {
  if (reducedMotion) return;
  trauma = Math.min(1.0, Math.max(trauma, intensity));
}

export function setShakeEnabled(enabled) {
  shakeMul = enabled ? 1 : 0;
  if (!enabled && stageEl) stageEl.style.transform = '';
}

export function flash(color = 'rgba(247,231,180,0.32)', ms = 180) {
  if (!flashEl || reducedMotion) return;
  flashEl.style.background = color;
  flashEl.style.transition = 'none';
  flashEl.style.opacity = '1';
  void flashEl.offsetWidth;
  flashEl.style.transition = `opacity ${ms}ms ease-out`;
  flashEl.style.opacity = '0';
}

export function setFlame(el, intensity = 0, opts = {}) {
  flames?.set(el, intensity, opts);
}

export function setCRT(enabled) {
  if (swirl) swirl.crt = enabled ? 1.0 : 0.0;
  document.body.classList.toggle('crt-on', Boolean(enabled));
}

export function setReducedMotion(enabled) {
  reducedMotion = Boolean(enabled);
  if (swirl) swirl.reducedMotion = reducedMotion;
  if (particles) particles.reducedMotion = reducedMotion;
}
