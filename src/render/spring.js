/**
 * ROYAL FLUSH — Unified Mass-Spring-Damper Card Physics & Idle Breathing Loop
 * Single rAF loop drives subtle organic idle sway (`--idle-y`, `--idle-rot`) and
 * critically damped 3D hover tilt (`--tilt-x`, `--tilt-y`) with zero layout reads.
 */

const entries = new Set();
let rafId = null;
let lastTs = 0;
let time = 0;
let reducedMotion = false;
let seq = 1;

export function setSpringReducedMotion(enabled) {
  reducedMotion = Boolean(enabled);
}

export function registerCardSpring(el, opts = {}) {
  if (!el) return null;
  const seed = opts.phase ?? ((seq++ * 2.39996) % (Math.PI * 2)); // golden-angle phase spread
  const body = {
    el,
    phase: seed,
    ampY: opts.ampY ?? 2.4,
    ampRot: opts.ampRot ?? 0.9,
    speed: opts.speed ?? (1.15 + (seed % 0.45)),
    tiltX: 0, vtiltX: 0, targetTiltX: 0,
    tiltY: 0, vtiltY: 0, targetTiltY: 0,
    activeTilt: false
  };
  el.__spring = body;
  entries.add(body);
  return body;
}

export function setCardTiltTarget(el, tx, ty) {
  const b = el?.__spring;
  if (!b) return;
  b.targetTiltX = tx;
  b.targetTiltY = ty;
  b.activeTilt = true;
}

export function clearCardTiltTarget(el) {
  const b = el?.__spring;
  if (!b) return;
  b.targetTiltX = 0;
  b.targetTiltY = 0;
  b.activeTilt = true;
}

function tick(now) {
  if (!lastTs) lastTs = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  if (!document.hidden) {
    time += dt;
    const k = 220;
    const d = 22;

    for (const b of entries) {
      const el = b.el;
      if (!el.isConnected) {
        entries.delete(b);
        continue;
      }

      if (!reducedMotion && !el.classList.contains('dragging') && !el.classList.contains('launched')) {
        const iy = Math.sin(time * b.speed + b.phase) * b.ampY;
        const ir = Math.sin(time * (b.speed * 0.68) + b.phase * 1.3) * b.ampRot;
        el.style.setProperty('--idle-y', `${iy.toFixed(2)}px`);
        el.style.setProperty('--idle-rot', `${ir.toFixed(2)}deg`);
      }

      if (b.activeTilt) {
        const ax = (b.targetTiltX - b.tiltX) * k - b.vtiltX * d;
        const ay = (b.targetTiltY - b.tiltY) * k - b.vtiltY * d;
        b.vtiltX += ax * dt;
        b.vtiltY += ay * dt;
        b.tiltX += b.vtiltX * dt;
        b.tiltY += b.vtiltY * dt;

        el.style.setProperty('--tilt-x', `${b.tiltX.toFixed(2)}deg`);
        el.style.setProperty('--tilt-y', `${b.tiltY.toFixed(2)}deg`);

        if (
          Math.abs(b.targetTiltX - b.tiltX) < 0.04 &&
          Math.abs(b.targetTiltY - b.tiltY) < 0.04 &&
          Math.abs(b.vtiltX) < 0.08 &&
          Math.abs(b.vtiltY) < 0.08
        ) {
          b.tiltX = b.targetTiltX;
          b.tiltY = b.targetTiltY;
          b.vtiltX = 0;
          b.vtiltY = 0;
          b.activeTilt = false;
          el.style.setProperty('--tilt-x', `${b.tiltX.toFixed(2)}deg`);
          el.style.setProperty('--tilt-y', `${b.tiltY.toFixed(2)}deg`);
        }
      }
    }
  }

  rafId = requestAnimationFrame(tick);
}

export function initCardSprings() {
  if (rafId) return;
  lastTs = performance.now();
  rafId = requestAnimationFrame(tick);
}
