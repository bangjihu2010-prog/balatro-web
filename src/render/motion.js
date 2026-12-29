/**
 * ROYAL FLUSH — Persistent Motion Layer (keyed FLIP + damped-spring physics)
 *
 * The run scene is rebuilt from state on every action. This layer makes that invisible:
 *   1. `captureMotion(root)` snapshots every keyed element (`data-mk="zone:id"`) BEFORE re-render.
 *   2. `playMotion(root, snap, hints)` runs AFTER re-render:
 *        - surviving keys glide from old → new slot on a real mass-spring-damper curve (FLIP)
 *        - new hand cards are dealt from the deck pile with a stagger + per-card tick
 *        - new jokers / consumables fly in from the shop / pack slot they were bought from
 *        - removed keys leave as ghosts (discard → slide off right, sold → rise + coins, used → bloom)
 *
 * Animations use the individual `translate` / `scale` / `rotate` properties so they compose
 * with the CSS `transform` that drives fan rotation, hover lift, idle sway and 3D tilt.
 */
import { sfx } from '../audio/index.js';
import * as fx from '../fx/index.js';

const supportsIndividual = typeof CSS !== 'undefined' && CSS.supports?.('translate', '1px 1px') && CSS.supports?.('rotate', '1deg');
let reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let speedFactor = 1;

export function setMotionSpeed(speed) { speedFactor = Math.max(1, Number(speed) || 1); }
export function setMotionReduced(v) { reducedMotion = Boolean(v); }
export function motionEnabled() { return supportsIndividual && !reducedMotion; }

/* ------------------------------------------------------------------ */
/* Spring curve: x'' = -k·x - c·x'  (x: 1 → 0). Sampled once, cached.  */
/* ------------------------------------------------------------------ */
const curveCache = new Map();

export function springCurve(stiffness = 210, damping = 19, mass = 1) {
  const key = `${stiffness}|${damping}|${mass}`;
  if (curveCache.has(key)) return curveCache.get(key);
  const dt = 1 / 240;
  let x = 1;
  let v = 0;
  let t = 0;
  const raw = [[0, 1]];
  while (t < 2.4) {
    const a = (-stiffness * x - damping * v) / mass;
    v += a * dt;
    x += v * dt;
    t += dt;
    raw.push([t, x]);
    if (Math.abs(x) < 0.0012 && Math.abs(v) < 0.015) break;
  }
  const duration = t;
  // Downsample to ~60 keyframes per second of motion
  const step = Math.max(1, Math.round(raw.length / Math.max(12, Math.ceil(duration * 60))));
  const samples = [];
  for (let i = 0; i < raw.length; i += step) samples.push({ offset: raw[i][0] / duration, p: raw[i][1] });
  samples[samples.length - 1] = { offset: 1, p: 0 };
  const curve = { duration: duration * 1000, samples };
  curveCache.set(key, curve);
  return curve;
}

/**
 * Animates `el` from an offset pose back to its natural layout pose on a spring.
 * from: { x, y, scale, rotate, rotateY, opacity }
 */
export function springFrom(el, from = {}, opts = {}) {
  if (!el || !motionEnabled()) return null;
  const curve = springCurve(opts.stiffness ?? 210, opts.damping ?? 19);
  const x = from.x || 0;
  const y = from.y || 0;
  const s = from.scale ?? 1;
  const r = from.rotate || 0;
  const ry = from.rotateY || 0;
  const frames = curve.samples.map(({ offset, p }) => {
    const f = {
      offset,
      translate: `${(x * p).toFixed(2)}px ${(y * p).toFixed(2)}px`,
      scale: `${(1 + (s - 1) * p).toFixed(4)}`
    };
    f.rotate = ry ? `y ${(ry * p).toFixed(2)}deg` : `${(r * p).toFixed(2)}deg`;
    return f;
  });
  const duration = (opts.duration ?? curve.duration) / speedFactor;
  const delay = (opts.delay || 0) / speedFactor;
  el.getAnimations?.().forEach(a => { if (a.id === 'mk-flip' || a.id === 'mk-fade') a.cancel(); });
  const anim = el.animate(frames, { duration, delay, easing: 'linear', fill: 'backwards', id: 'mk-flip' });
  anim.id = 'mk-flip';
  if (typeof from.opacity === 'number') {
    const fade = el.animate([{ opacity: from.opacity }, { opacity: 1 }], {
      duration: Math.min(260, duration * 0.45), delay, easing: 'ease-out', fill: 'backwards'
    });
    fade.id = 'mk-fade';
  }
  return anim;
}

/* ------------------------------------------------------------------ */
/* Snapshot / reconcile                                                */
/* ------------------------------------------------------------------ */
export function captureMotion(root) {
  const snap = new Map();
  if (!root || !motionEnabled()) return snap;
  root.querySelectorAll('[data-mk]').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    snap.set(el.dataset.mk, {
      el,
      cx: r.left + r.width / 2,
      cy: r.top + r.height / 2,
      w: el.offsetWidth || r.width,
      h: el.offsetHeight || r.height
    });
  });
  return snap;
}

export function rectOf(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: el.offsetWidth || r.width, h: el.offsetHeight || r.height };
}

function zoneOf(key) {
  const i = key.indexOf(':');
  return i === -1 ? key : key.slice(0, i);
}
function idOf(key) {
  const i = key.indexOf(':');
  return i === -1 ? key : key.slice(i + 1);
}

function ensureLayer() {
  let layer = document.getElementById('motion-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'motion-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  return layer;
}

/**
 * Re-parents a (detached) old element into the fixed motion layer at its old position and plays an exit.
 * mode: 'discard' | 'sold' | 'used' | 'dissolve' | { toX, toY } (absolute viewport centre target)
 */
export function exitGhost(prev, mode = 'dissolve', opts = {}) {
  if (!prev?.el || !motionEnabled()) return;
  const layer = ensureLayer();
  const el = prev.el;
  el.getAnimations?.().forEach(a => a.cancel());
  el.classList.remove('selected', 'launched', 'play-enter', 'juice-pop', 'dragging');
  el.classList.add('motion-ghost');
  el.style.cssText = `position:absolute;left:${prev.cx - prev.w / 2}px;top:${prev.cy - prev.h / 2}px;width:${prev.w}px;height:${prev.h}px;margin:0;pointer-events:none;translate:none;rotate:none;`;
  el.querySelector('.inline-sell-btn')?.remove();
  layer.appendChild(el);

  const delay = (opts.delay || 0) / speedFactor;
  let frames;
  let duration = 460;
  let easing = 'cubic-bezier(.55,.05,.75,.45)';
  if (mode === 'discard') {
    const dx = window.innerWidth + prev.w - prev.cx;
    const dy = -Math.min(160, window.innerHeight * 0.16) + (opts.index || 0) * 6;
    frames = [
      { translate: '0px 0px', rotate: '0deg', opacity: 1 },
      { translate: `${dx * 0.12}px ${dy * 0.5 - 24}px`, rotate: '6deg', opacity: 1, offset: 0.25 },
      { translate: `${dx}px ${dy}px`, rotate: '38deg', opacity: 0.9 }
    ];
    duration = 520;
  } else if (mode === 'sold') {
    frames = [
      { translate: '0px 0px', scale: '1', opacity: 1, filter: 'brightness(1)' },
      { translate: '0px -26px', scale: '1.12', opacity: 1, filter: 'brightness(1.6)', offset: 0.35 },
      { translate: '0px -70px', scale: '0.6', opacity: 0, filter: 'brightness(2)' }
    ];
    duration = 520;
    easing = 'cubic-bezier(.2,.7,.3,1)';
    fx.burst(prev.cx, prev.cy, 'money', 18);
  } else if (mode === 'used') {
    frames = [
      { scale: '1', opacity: 1, filter: 'brightness(1) saturate(1)' },
      { scale: '1.32', opacity: 0.95, filter: 'brightness(2.2) saturate(1.6)', offset: 0.4 },
      { scale: '1.7', opacity: 0, filter: 'brightness(3) saturate(2)' }
    ];
    duration = 560;
    easing = 'cubic-bezier(.2,.7,.3,1)';
    fx.burst(prev.cx, prev.cy, 'xmult', 16);
  } else if (mode && typeof mode === 'object') {
    const dx = mode.toX - prev.cx;
    const dy = mode.toY - prev.cy;
    frames = [
      { translate: '0px 0px', scale: '1', rotate: '0deg', opacity: 1 },
      { translate: `${dx * 0.45}px ${dy * 0.45 - 60}px`, scale: '0.9', rotate: '-8deg', opacity: 1, offset: 0.5 },
      { translate: `${dx}px ${dy}px`, scale: `${mode.scale ?? 0.45}`, rotate: '4deg', opacity: 0.15 }
    ];
    duration = 600;
    easing = 'cubic-bezier(.4,.05,.3,1)';
  } else {
    frames = [
      { scale: '1', opacity: 1, filter: 'blur(0px)' },
      { scale: '0.82', opacity: 0, filter: 'blur(3px)' }
    ];
    duration = 340;
  }
  const anim = el.animate(frames, { duration: duration / speedFactor, delay, easing, fill: 'both' });
  anim.onfinish = () => el.remove();
  anim.oncancel = () => el.remove();
  setTimeout(() => el.remove(), (duration + (opts.delay || 0)) / speedFactor + 400);
}

/**
 * Reconciles the freshly rendered DOM against a pre-render snapshot.
 * hints: { discard?: string[], played?: string[], sold?: string[], flyFrom?: rect, flyKind?: string,
 *          deal?: boolean, quietDeal?: boolean }
 */
export function playMotion(root, snap, hints = {}) {
  if (!root || !motionEnabled()) return;
  const deckEl = document.getElementById('btn-deck-view');
  let deckRect = rectOf(deckEl);
  if (!deckRect) deckRect = { cx: window.innerWidth - 40, cy: window.innerHeight - 60, w: 80, h: 112 };

  const discardSet = new Set(hints.discard || []);
  const soldSet = new Set(hints.sold || []);
  const usedSet = new Set(hints.used || []);
  let flyFromConsumed = false;
  let dealIdx = 0;
  let shopIdx = 0;
  const seen = new Set();

  root.querySelectorAll('[data-mk]').forEach((el) => {
    const key = el.dataset.mk;
    seen.add(key);
    const zone = zoneOf(key);
    const prev = snap.get(key);
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const w = el.offsetWidth || r.width;

    if (prev) {
      const dx = prev.cx - cx;
      const dy = prev.cy - cy;
      const ds = prev.w / Math.max(1, w);
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5 || Math.abs(ds - 1) > 0.03) {
        springFrom(el, { x: dx, y: dy, scale: ds }, { stiffness: 230, damping: 21 });
      }
      return;
    }

    if (zone === 'hand') {
      if (hints.deal === false) return;
      const delay = dealIdx * 62;
      springFrom(el, {
        x: deckRect.cx - cx,
        y: deckRect.cy - cy,
        scale: Math.max(0.45, deckRect.w / Math.max(1, w)) * 0.9,
        rotate: -14 + dealIdx * 2,
        opacity: 0
      }, { delay, stiffness: 170, damping: 17 });
      if (!hints.quietDeal) {
        const pitch = 0.92 + dealIdx * 0.05;
        setTimeout(() => sfx('card_deal', { pitch, x: cx / Math.max(1, window.innerWidth) }), delay / speedFactor);
      }
      dealIdx += 1;
    } else if ((zone === 'joker' || zone === 'cons') && hints.flyFrom && !flyFromConsumed) {
      flyFromConsumed = true;
      const f = hints.flyFrom;
      springFrom(el, { x: f.cx - cx, y: f.cy - cy, scale: f.w / Math.max(1, w), rotate: 10 }, { stiffness: 150, damping: 15 });
      setTimeout(() => {
        const rr = el.getBoundingClientRect();
        fx.burst(rr.left + rr.width / 2, rr.top + rr.height / 2, zone === 'joker' ? 'confetti' : 'xmult', 14);
      }, 380 / speedFactor);
    } else if (zone === 'joker' || zone === 'cons') {
      springFrom(el, { scale: 0.35, rotate: -8, opacity: 0 }, { stiffness: 190, damping: 14 });
    } else if (zone === 'shop') {
      springFrom(el, { y: -28, scale: 0.82, rotateY: 92, opacity: 0 }, { delay: shopIdx * 70, stiffness: 160, damping: 15 });
      shopIdx += 1;
    }
  });

  // Unconsumed fly origin (e.g. planet used straight from the shop, card added to deck)
  if (hints.flyFrom && !flyFromConsumed && hints.flyKind) {
    const f = hints.flyFrom;
    if (hints.flyKind === 'deck') {
      const ghost = hints.flyGhost;
      if (ghost) exitGhost({ ...f, el: ghost }, { toX: deckRect.cx, toY: deckRect.cy, scale: 0.4 });
    } else {
      fx.burst(f.cx, f.cy, 'xmult', 22);
    }
  }

  // Exit ghosts for removed keys
  let discardIdx = 0;
  for (const [key, prev] of snap) {
    if (seen.has(key)) continue;
    const zone = zoneOf(key);
    const id = idOf(key);
    if (zone === 'hand') {
      if (discardSet.has(id)) exitGhost(prev, 'discard', { delay: discardIdx * 45, index: discardIdx++ });
      else if (!(hints.played || []).includes(id)) exitGhost(prev, 'dissolve');
    } else if (zone === 'play') {
      exitGhost(prev, 'discard', { delay: discardIdx * 55, index: discardIdx++ });
    } else if (zone === 'joker') {
      exitGhost(prev, soldSet.has(id) ? 'sold' : 'dissolve');
    } else if (zone === 'cons') {
      exitGhost(prev, soldSet.has(id) ? 'sold' : (usedSet.has(id) || !soldSet.size ? 'used' : 'dissolve'));
    }
  }
}

/**
 * FLIP for an in-place DOM mutation inside one container (e.g. pulling played cards out of the hand).
 */
export function flipChildren(container, mutate, opts = {}) {
  if (!container) { mutate?.(); return; }
  const before = captureMotion(container);
  mutate?.();
  if (!motionEnabled()) return;
  container.querySelectorAll('[data-mk]').forEach((el) => {
    const prev = before.get(el.dataset.mk);
    if (!prev) return;
    const r = el.getBoundingClientRect();
    const dx = prev.cx - (r.left + r.width / 2);
    const dy = prev.cy - (r.top + r.height / 2);
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) springFrom(el, { x: dx, y: dy }, { stiffness: opts.stiffness ?? 240, damping: opts.damping ?? 22 });
  });
}

export function waitMs(ms) {
  return new Promise(resolve => setTimeout(resolve, Math.max(16, ms / speedFactor)));
}
