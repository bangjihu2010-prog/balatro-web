/**
 * ROYAL FLUSH — Stylized Canvas Score Flame Renderer
 * Attaches smoothly behind HUD score boxes (chips sapphire / mult ruby / gold inferno).
 * Zero extra WebGL contexts needed (ultra-safe on iOS Safari).
 */

export class FlameFX {
  constructor() {
    this.entries = new Map(); // el -> { canvas, ctx, curIntensity, targetIntensity, hue }
    this.time = 0;
  }

  set(el, intensity = 0, opts = {}) {
    if (!el) return;
    let entry = this.entries.get(el);
    if (!entry) {
      const canvas = document.createElement('canvas');
      canvas.className = 'fx-flame-canvas';
      canvas.width = 240;
      canvas.height = 96;
      canvas.setAttribute('aria-hidden', 'true');
      el.prepend(canvas);
      entry = {
        canvas,
        ctx: canvas.getContext('2d'),
        cur: 0,
        target: 0,
        hue: opts.hue || 'gold'
      };
      this.entries.set(el, entry);
    }
    entry.target = Math.max(0, Math.min(1, Number(intensity) || 0));
    if (opts.hue) entry.hue = opts.hue;
  }

  step(dt) {
    this.time += dt;
    for (const [el, e] of this.entries.entries()) {
      if (!el.isConnected) {
        this.entries.delete(el);
        continue;
      }
      e.cur += (e.target - e.cur) * Math.min(1, dt * 4.5);
      if (e.cur < 0.015) {
        if (e.canvas.style.opacity !== '0') e.canvas.style.opacity = '0';
        continue;
      }
      e.canvas.style.opacity = String(Math.min(0.62, e.cur * 0.72));
      this.drawFlame(e);
    }
  }

  drawFlame(e) {
    const ctx = e.ctx;
    const w = e.canvas.width;
    const h = e.canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    const t = this.time * (3.2 + e.cur * 3.8);
    const count = 14;
    const colors = e.hue === 'chips'
      ? ['rgba(31,139,255,0.65)', 'rgba(120,210,255,0.5)', 'rgba(255,255,255,0.35)']
      : e.hue === 'mult'
        ? ['rgba(255,59,71,0.68)', 'rgba(255,135,55,0.5)', 'rgba(255,235,160,0.35)']
        : ['rgba(220,70,40,0.6)', 'rgba(242,193,78,0.52)', 'rgba(255,248,210,0.38)'];

    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const sway = Math.sin(t + i * 1.7) * 8 + Math.cos(t * 0.7 - i * 2.1) * 5;
      const x = u * w + sway;
      const flameH = h * (0.35 + e.cur * 0.62) * (0.72 + 0.28 * Math.sin(t * 1.3 + i * 2.9));
      const rx = 18 + e.cur * 14;
      const g = ctx.createRadialGradient(x, h - 4, 2, x, h - flameH * 0.45, Math.max(rx, flameH));
      g.addColorStop(0, colors[2]);
      g.addColorStop(0.4, colors[1]);
      g.addColorStop(0.78, colors[0]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, h - flameH * 0.36, rx, flameH * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
