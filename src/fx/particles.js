/**
 * ROYAL FLUSH — High-Performance 2D Canvas Particle Overlay
 * Supports chips, mult, xmult, money (spinning coins), sparkle, glass shards,
 * fire embers, victory confetti, and card dissolve bursts.
 */

const MAX_PARTICLES = 360;

export class ParticleSystem {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.pool = [];
    this.reducedMotion = false;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.max(2, Math.floor(this.w * dpr));
    this.canvas.height = Math.max(2, Math.floor(this.h * dpr));
    if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  burst(vpX, vpY, kind = 'sparkle', count = 16) {
    if (!this.ctx) return;
    const n = this.reducedMotion ? Math.max(2, Math.floor(count * 0.25)) : count;

    for (let i = 0; i < n; i++) {
      if (this.pool.length >= MAX_PARTICLES) this.pool.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = (kind === 'confetti' ? 180 + Math.random() * 280 :
        kind === 'money' ? 120 + Math.random() * 240 :
        kind === 'glass' ? 140 + Math.random() * 260 :
        kind === 'xmult' ? 90 + Math.random() * 280 :
        60 + Math.random() * 190);

      let vx = Math.cos(angle) * speed;
      let vy = Math.sin(angle) * speed;
      let grav = 0;
      let size = 4 + Math.random() * 5;
      let life = 0.45 + Math.random() * 0.45;
      let color = '#f2c14e';
      let shape = 'circle';

      if (kind === 'chips') {
        color = Math.random() > 0.3 ? '#1f8bff' : '#9dd2ff';
        vy -= 60; grav = 380; shape = 'chip'; size = 5 + Math.random() * 5;
      } else if (kind === 'mult') {
        color = Math.random() > 0.3 ? '#ff3b47' : '#ff9966';
        vy -= 50; grav = 220; shape = 'spark'; size = 4 + Math.random() * 6;
      } else if (kind === 'xmult') {
        color = Math.random() > 0.45 ? '#f2c14e' : '#ff3b47';
        shape = 'star'; size = 6 + Math.random() * 7; life = 0.55 + Math.random() * 0.35;
      } else if (kind === 'money') {
        color = Math.random() > 0.25 ? '#f2c14e' : '#fff0b3';
        vy -= 180; grav = 540; shape = 'coin'; size = 6 + Math.random() * 4; life = 0.8 + Math.random() * 0.5;
      } else if (kind === 'glass') {
        color = Math.random() > 0.3 ? '#bae6fd' : '#ffffff';
        vy -= 100; grav = 620; shape = 'shard'; size = 6 + Math.random() * 8; life = 0.65 + Math.random() * 0.45;
      } else if (kind === 'fire') {
        color = Math.random() > 0.5 ? '#ff7a29' : '#ffd166';
        vx *= 0.45; vy = -80 - Math.random() * 180; grav = -60; shape = 'circle'; life = 0.5 + Math.random() * 0.4;
      } else if (kind === 'confetti') {
        const pal = ['#f2c14e', '#ff3b47', '#1f8bff', '#34d399', '#c86bff', '#f3ead6'];
        color = pal[i % pal.length];
        vy -= 260; grav = 320; shape = 'rect'; size = 6 + Math.random() * 5; life = 1.4 + Math.random() * 0.9;
      } else if (kind === 'dissolve') {
        color = Math.random() > 0.4 ? '#c9a24a' : '#ff5544';
        vy = -60 - Math.random() * 140; grav = -30; shape = 'rect'; size = 4 + Math.random() * 4; life = 0.6 + Math.random() * 0.5;
      } else {
        color = '#f7e7b4'; shape = 'star'; size = 3 + Math.random() * 5;
      }

      this.pool.push({
        x: vpX + (Math.random() - 0.5) * (kind === 'dissolve' ? 60 : 12),
        y: vpY + (Math.random() - 0.5) * (kind === 'dissolve' ? 80 : 12),
        vx, vy, grav, size, color, shape,
        life, maxLife: life,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12
      });
    }
  }

  step(dt) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.pool.length === 0) return;

    for (let i = this.pool.length - 1; i >= 0; i--) {
      const p = this.pool[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.pool.splice(i, 1);
        continue;
      }
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.rot += p.vrot * dt;

      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle' || p.shape === 'spark') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'chip') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (p.shape === 'coin') {
        const sx = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.4)));
        ctx.scale(sx, 1);
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7a5a1e';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, p.size * 0.4);
        ctx.lineTo(-p.size * 0.5, p.size * 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'star') {
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * p.size * 1.2, Math.sin(a) * p.size * 1.2);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * p.size * 0.35, Math.sin(a + Math.PI / 4) * p.size * 0.35);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      }

      ctx.restore();
    }
  }
}
