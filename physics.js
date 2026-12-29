/**
 * BALATRO-WEB AAA — Unified rAF Mass-Spring-Damper Physics & Fan Engine
 * Drives position, rotation, scale, 3D tiltX/tiltY, specular glare angle,
 * natural card fan arc, and magnetic drag-to-reorder for mouse & touch.
 */
(function (global) {
  'use strict';

  class SpringBody {
    constructor(el, id) {
      this.el = el;
      this.id = id;
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.tx = 0; this.ty = 0;
      this.rot = 0; this.vrot = 0; this.trot = 0;
      this.scale = 1; this.vscale = 0; this.tscale = 1;
      this.tiltX = 0; this.tiltY = 0; this.vtiltX = 0; this.vtiltY = 0; this.ttiltX = 0; this.ttiltY = 0;
      this.gx = 50; this.gy = 50; this.glare = 0;
      this.phase = Math.random() * Math.PI * 2;
      this.hovered = false;
      this.dragging = false;
      this.stiffness = 290;
      this.damping = 21;
    }

    impulse({ vx = 0, vy = 0, vrot = 0, vscale = 0, vtiltX = 0, vtiltY = 0 }) {
      this.vx += vx; this.vy += vy;
      this.vrot += vrot;
      this.vscale += vscale;
      this.vtiltX += vtiltX; this.vtiltY += vtiltY;
    }

    step(dt, time, idleStrength = 1) {
      const k = this.dragging ? 520 : this.stiffness;
      const d = this.dragging ? 32 : this.damping;

      const fx = (this.tx - this.x) * k - this.vx * d;
      const fy = (this.ty - this.y) * k - this.vy * d;
      this.vx += fx * dt; this.vy += fy * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;

      // Subtle living micro-breathe tilt so cards NEVER feel dead
      const idleRot = this.hovered || this.dragging ? 0 : Math.sin(time * 1.45 + this.phase) * 0.9 * idleStrength;
      const idleY = this.hovered || this.dragging ? 0 : Math.sin(time * 1.9 + this.phase) * 1.6 * idleStrength;
      const idleTx = this.hovered || this.dragging ? 0 : Math.cos(time * 1.3 + this.phase) * 2.1 * idleStrength;

      const fr = ((this.trot + idleRot) - this.rot) * 240 - this.vrot * 19;
      this.vrot += fr * dt; this.rot += this.vrot * dt;

      const fs = (this.tscale - this.scale) * 340 - this.vscale * 22;
      this.vscale += fs * dt; this.scale += this.vscale * dt;

      const ftx = ((this.ttiltX + idleTx) - this.tiltX) * 260 - this.vtiltX * 20;
      const fty = (this.ttiltY - this.tiltY) * 260 - this.vtiltY * 20;
      this.vtiltX += ftx * dt; this.vtiltY += fty * dt;
      this.tiltX += this.vtiltX * dt; this.tiltY += this.vtiltY * dt;

      if (!this.el) return;
      const s = this.el.style;
      s.setProperty('--px', `${this.x.toFixed(2)}px`);
      s.setProperty('--py', `${(this.y + idleY).toFixed(2)}px`);
      s.setProperty('--prot', `${this.rot.toFixed(2)}deg`);
      s.setProperty('--pscale', this.scale.toFixed(3));
      s.setProperty('--rx', `${this.tiltX.toFixed(2)}deg`);
      s.setProperty('--ry', `${this.tiltY.toFixed(2)}deg`);
      s.setProperty('--gx', `${this.gx.toFixed(1)}%`);
      s.setProperty('--gy', `${this.gy.toFixed(1)}%`);
      s.setProperty('--glare', this.glare.toFixed(2));
    }
  }

  class PhysicsSystem {
    constructor() {
      this.bodies = new Map();
      this.time = 0;
      this.pointerX = window.innerWidth / 2;
      this.pointerY = window.innerHeight / 2;
      this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.addEventListener('pointermove', (e) => {
        this.pointerX = e.clientX;
        this.pointerY = e.clientY;
      }, { passive: true });
    }

    bind(id, el) {
      let b = this.bodies.get(id);
      if (!b) {
        b = new SpringBody(el, id);
        this.bodies.set(id, b);
      } else {
        b.el = el;
      }
      if (!el.dataset.physBound) {
        el.dataset.physBound = '1';
        el.addEventListener('pointerenter', () => {
          b.hovered = true;
          b.tscale = 1.07;
          b.glare = 0.85;
          b.impulse({ vy: -60, vscale: 0.45 });
        });
        el.addEventListener('pointermove', (e) => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
          const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
          b.ttiltY = Math.max(-18, Math.min(18, nx * 16));
          b.ttiltX = Math.max(-18, Math.min(18, -ny * 16));
          b.gx = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
          b.gy = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
          b.glare = 0.9;
        });
        el.addEventListener('pointerleave', () => {
          b.hovered = false;
          if (!b.dragging) {
            b.tscale = 1;
            b.ttiltX = 0; b.ttiltY = 0;
            b.glare = 0;
          }
        });
      }
      return b;
    }

    prune(activeIds) {
      for (const [id] of this.bodies) {
        if (!activeIds.has(id)) this.bodies.delete(id);
      }
    }

    get(id) {
      return this.bodies.get(id) || null;
    }

    impulse(id, imp) {
      const b = this.bodies.get(id);
      if (b) b.impulse(imp);
    }

    // Apply natural fanning arc to hand cards
    layoutFan(ids, selectedSet, containerWidth) {
      const n = ids.length;
      if (!n) return;
      const isMobile = containerWidth <= 460;
      const maxSpread = Math.min(containerWidth - (isMobile ? 76 : 96), n * (isMobile ? 42 : 96));
      const step = n > 1 ? maxSpread / (n - 1) : 0;
      const startX = -((n - 1) * step) / 2;
      const mid = (n - 1) / 2;

      ids.forEach((id, i) => {
        const b = this.bodies.get(id);
        if (!b || b.dragging) return;
        const rel = n > 1 ? (i - mid) / Math.max(1, mid) : 0; // -1 .. 1
        const isSel = selectedSet.has(id);
        const arcDrop = rel * rel * (isMobile ? 12 : 20);
        const lift = isSel ? (isMobile ? -22 : -30) : (b.hovered ? -14 : 0);

        b.tx = startX + i * step;
        b.ty = arcDrop + lift;
        b.trot = isSel ? rel * 2.5 : rel * (isMobile ? 5.5 : 7.2);
        b.tscale = b.hovered ? 1.09 : (isSel ? 1.05 : 1.0);
        if (b.el) {
          b.el.style.zIndex = b.dragging ? 90 : b.hovered ? 60 : isSel ? 30 + i : 10 + i;
        }
      });
    }

    tick(dt) {
      this.time += dt;
      const idleStrength = this.reducedMotion ? 0 : 1;
      for (const b of this.bodies.values()) {
        b.step(dt, this.time, idleStrength);
      }
    }
  }

  global.AAAPhysics = new PhysicsSystem();
})(window);
