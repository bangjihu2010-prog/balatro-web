/**
 * BALATRO-WEB — Juice, Particle & Choreography Director
 * Consumes pure events[] from BalatroEngine.resolvePlayedHand:
 * hitstop freeze-frames, decaying micro screen shake, pooled sparks/embers/glass/coins,
 * escalating floating badges, and flame intensity control.
 */
(function (global) {
  'use strict';

  class Director {
    constructor(particleCanvas, stageEl) {
      this.canvas = particleCanvas;
      this.ctx = particleCanvas ? particleCanvas.getContext('2d') : null;
      this.stage = stageEl;
      this.particles = [];
      this.shakeMag = 0;
      this.shakeDecay = 0;
      this.hitstop = 0;
      this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(window.innerWidth * dpr);
      this.canvas.height = Math.floor(window.innerHeight * dpr);
      if (this.ctx) {
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    shake(intensity = 6) {
      if (this.reducedMotion) return;
      this.shakeMag = Math.min(18, Math.max(this.shakeMag, intensity));
    }

    freeze(ms = 45) {
      if (this.reducedMotion) return;
      this.hitstop = Math.max(this.hitstop, ms / 1000);
    }

    impact(intensity = 1) {
      if (this.reducedMotion) return;
      const lvl = Math.max(0.5, Math.min(2, Number(intensity) || 1));
      this.shake(5.5 * lvl);
      this.freeze(Math.round(35 * lvl));
      const vig = document.getElementById('impact-vignette');
      if (vig) {
        vig.classList.add('is-tight');
        clearTimeout(this._vigTimer);
        this._vigTimer = setTimeout(() => vig.classList.remove('is-tight'), 190);
      }
      const ab = document.getElementById('aberration-fx');
      if (ab) {
        ab.classList.add('is-hit');
        clearTimeout(this._abTimer);
        this._abTimer = setTimeout(() => ab.classList.remove('is-hit'), 150);
      }
      const sb = document.querySelector('.score-box');
      if (sb) {
        sb.classList.remove('is-hit');
        void sb.offsetWidth;
        sb.classList.add('is-hit');
        clearTimeout(this._sbTimer);
        this._sbTimer = setTimeout(() => sb.classList.remove('is-hit'), 260);
      }
    }

    burst(x, y, color, count = 14, opts = {}) {
      if (this.reducedMotion || !this.ctx) return;
      const speedMin = opts.speedMin || 60;
      const speedMax = opts.speedMax || 260;
      const size = opts.size || 4;
      const shape = opts.shape || 'circle';
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        this.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (opts.lift || 60),
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          size: size * (0.6 + Math.random() * 0.8),
          color,
          shape,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          gravity: opts.gravity !== undefined ? opts.gravity : 420
        });
      }
    }

    ring(x, y, color, radius = 64) {
      if (this.reducedMotion || !this.ctx) return;
      this.particles.push({
        x, y, vx: 0, vy: 0,
        life: 0.36, maxLife: 0.36,
        size: 12, maxSize: radius,
        color, shape: 'ring', rot: 0, vrot: 0, gravity: 0
      });
    }

    popup(elOrRect, text, kind = 'chips', scaleBoost = 1) {
      const layer = document.getElementById('fx-popups');
      if (!layer) return;
      let cx = window.innerWidth / 2, cy = window.innerHeight * 0.45;
      if (elOrRect && typeof elOrRect.getBoundingClientRect === 'function') {
        const r = elOrRect.getBoundingClientRect();
        cx = r.left + r.width / 2;
        cy = r.top + r.height * 0.25;
      } else if (elOrRect && typeof elOrRect.x === 'number') {
        cx = elOrRect.x; cy = elOrRect.y;
      }
      const p = document.createElement('div');
      p.className = `fx-pop fx-${kind}`;
      p.textContent = text;
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      p.style.setProperty('--pop-scale', Math.min(1.85, scaleBoost).toFixed(2));
      layer.appendChild(p);
      setTimeout(() => p.remove(), 860);
    }

    showBanner(title, sub = '', tone = 'gold', duration = 1200) {
      const el = document.getElementById('fx-banner');
      if (!el) return;
      el.className = `fx-banner tone-${tone} is-on`;
      el.innerHTML = `<div class="fb-title">${title}</div>${sub ? `<div class="fb-sub">${sub}</div>` : ''}`;
      clearTimeout(this._bannerTimer);
      this._bannerTimer = setTimeout(() => {
        el.classList.remove('is-on');
      }, duration);
    }

    tick(dt) {
      // Hitstop pauses particle simulation briefly for meaty impact feel
      if (this.hitstop > 0) {
        this.hitstop -= dt;
        return false;
      }

      // Apply decaying micro screen shake
      if (this.stage) {
        if (this.shakeMag > 0.15) {
          const ox = (Math.random() - 0.5) * 2 * this.shakeMag;
          const oy = (Math.random() - 0.5) * 2 * this.shakeMag;
          this.stage.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0)`;
          this.shakeMag *= Math.pow(0.0012, dt);
        } else if (this.shakeMag !== 0) {
          this.shakeMag = 0;
          this.stage.style.transform = '';
        }
      }

      if (!this.ctx) return true;
      const ctx = this.ctx;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        const a = Math.max(0, pt.life / pt.maxLife);
        if (pt.shape === 'ring') {
          const r = pt.size + (pt.maxSize - pt.size) * (1 - a);
          ctx.save();
          ctx.globalAlpha = a * 0.85;
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = Math.max(1, 5 * a);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }

        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;

        ctx.save();
        ctx.globalAlpha = Math.min(1, a * 1.25);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        if (pt.shape === 'shard') {
          ctx.beginPath();
          ctx.moveTo(0, -pt.size * 1.2);
          ctx.lineTo(pt.size * 0.8, 0);
          ctx.lineTo(0, pt.size * 1.1);
          ctx.lineTo(-pt.size * 0.7, 0);
          ctx.closePath();
          ctx.fill();
        } else if (pt.shape === 'rect') {
          ctx.fillRect(-pt.size, -pt.size * 0.6, pt.size * 2, pt.size * 1.2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      return true;
    }

    sleep(ms) {
      return new Promise(r => setTimeout(r, ms));
    }

    async playEvents({ events, baseChips, baseMult, handName, targetScore, totalScore, callbacks }) {
      let curChips = baseChips;
      let curMult = baseMult;
      let step = 0;

      callbacks.onUpdateCounter(curChips, curMult, handName);
      await this.sleep(160);

      for (const ev of events) {
        const speedMul = Math.max(0.48, 1 - step * 0.03); // gentle turbo on long combos!
        const scaleBoost = 1 + Math.min(0.65, step * 0.045);

        if (ev.type === 'card_chips' || ev.type === 'enh_bonus' || ev.type === 'ed_foil') {
          curChips += ev.delta;
          const el = document.querySelector(`[data-card-id="${ev.cardId}"]`);
          const rect = el ? el.getBoundingClientRect() : null;
          global.AAAPhysics.impulse(ev.cardId, { vy: -120, vscale: 1.4, vrot: (Math.random() - 0.5) * 45 });
          global.AAAudio.chipHit(step);
          this.popup(el, `+${ev.delta}`, 'chips', scaleBoost);
          if (rect) this.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#38bdf8', 8);
          this.shake(2.5 + Math.min(4, step * 0.2));
          callbacks.onUpdateCounter(curChips, curMult, handName, 'chips');
          step++;
          await this.sleep(185 * speedMul);
        } else if (ev.type === 'enh_mult' || ev.type === 'lucky_mult' || ev.type === 'ed_holo') {
          curMult += ev.delta;
          const el = document.querySelector(`[data-card-id="${ev.cardId}"]`);
          const rect = el ? el.getBoundingClientRect() : null;
          global.AAAPhysics.impulse(ev.cardId, { vy: -160, vscale: 1.9, vrot: (Math.random() - 0.5) * 60 });
          global.AAAudio.multHit(step);
          this.popup(el, `+${ev.delta} 배수`, 'mult', scaleBoost * 1.08);
          if (rect) this.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#fb7185', 11);
          this.shake(4 + Math.min(5, step * 0.25));
          callbacks.onUpdateCounter(curChips, curMult, handName, 'mult');
          step++;
          await this.sleep(210 * speedMul);
        } else if (ev.type === 'enh_glass' || ev.type === 'ed_poly' || ev.type === 'held_steel' || ev.type === 'held_baron') {
          const factor = ev.factor || ev.xmult || 1.5;
          curMult *= factor;
          const el = document.querySelector(`[data-card-id="${ev.cardId}"]`);
          const rect = el ? el.getBoundingClientRect() : null;
          global.AAAPhysics.impulse(ev.cardId, { vy: -220, vscale: 2.6, vtiltX: 25 });
          global.AAAudio.xMultBoom(step);
          this.freeze(45);
          this.impact(1.1);
          this.shake(7.5 + Math.min(6, step * 0.3));
          callbacks.onFlash(0.22);
          this.popup(el, `×${factor}`, 'xmult', scaleBoost * 1.22);
          if (rect) {
            this.ring(rect.left + rect.width / 2, rect.top + rect.height / 2, '#f43f5e', 78);
            this.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#fbbf24', 16, { speedMax: 320 });
          }
          callbacks.onUpdateCounter(curChips, curMult, handName, 'xmult');
          step++;
          await this.sleep(270 * speedMul);
        } else if (ev.type === 'lucky_money' || ev.type === 'seal_gold') {
          const el = document.querySelector(`[data-card-id="${ev.cardId}"]`);
          global.AAAudio.coin(0);
          this.popup(el, `+$${ev.delta}`, 'gold', 1.15);
          if (el) {
            const r = el.getBoundingClientRect();
            this.burst(r.left + r.width / 2, r.top + r.height / 2, '#facc15', 10, { shape: 'circle' });
          }
          await this.sleep(170 * speedMul);
        } else if (ev.type === 'joker' || ev.type === 'joker_ed' || ev.type === 'observatory') {
          const el = ev.id ? document.querySelector(`[data-joker-id="${ev.id}"]`) : null;
          const rect = el ? el.getBoundingClientRect() : null;
          if (ev.chips) curChips += ev.chips;
          if (ev.mult) curMult += ev.mult;
          if (ev.xmult) curMult *= ev.xmult;

          if (el) {
            el.classList.remove('is-firing');
            void el.offsetWidth;
            el.classList.add('is-firing');
            setTimeout(() => el.classList.remove('is-firing'), 380);
          }

          if (ev.xmult) {
            global.AAAudio.xMultBoom(step);
            this.freeze(55);
            this.shake(8.5);
            callbacks.onFlash(0.26);
            this.popup(el, `×${Number(ev.xmult).toFixed(ev.xmult % 1 ? 1 : 0)}`, 'xmult', scaleBoost * 1.28);
            if (rect) {
              this.ring(rect.left + rect.width / 2, rect.top + rect.height / 2, '#fde047', 86);
              this.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#fb7185', 18);
            }
          } else if (ev.mult) {
            global.AAAudio.multHit(step);
            this.shake(4.5);
            this.popup(el, `+${ev.mult} 배수`, 'mult', scaleBoost * 1.08);
            if (rect) this.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#fb7185', 10);
          } else if (ev.chips) {
            global.AAAudio.chipHit(step);
            this.shake(3.2);
            this.popup(el, `+${ev.chips}`, 'chips', scaleBoost);
            if (rect) this.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#38bdf8', 10);
          } else if (ev.money) {
            global.AAAudio.coin(0);
            this.popup(el, `+$${ev.money}`, 'gold', 1.15);
          }
          callbacks.onUpdateCounter(curChips, curMult, handName, ev.xmult ? 'xmult' : ev.mult ? 'mult' : 'chips');
          step++;
          await this.sleep(240 * speedMul);
        } else if (ev.type === 'glass_shatter') {
          global.AAAudio.glassShatter();
          this.shake(9);
          for (const cid of ev.cardIds || []) {
            const el = document.querySelector(`[data-card-id="${cid}"]`);
            if (el) {
              const r = el.getBoundingClientRect();
              this.burst(r.left + r.width / 2, r.top + r.height / 2, '#bae6fd', 22, { shape: 'shard', speedMax: 340 });
              this.popup(el, '깨짐!', 'xmult', 1.2);
            }
          }
          await this.sleep(280);
        } else if (ev.type === 'tooth') {
          this.shake(4);
          this.popup(null, `-$${Math.abs(ev.delta)}`, 'xmult', 1.1);
          await this.sleep(160);
        }

        // Ramp overkill flame if live score beats target!
        const liveScore = Math.floor(curChips * curMult);
        if (targetScore > 0 && liveScore >= targetScore) {
          const ratio = liveScore / targetScore;
          callbacks.onFlame(Math.min(1.2, 0.55 + Math.log10(ratio + 1) * 0.45), ratio >= 3 ? 1.0 : (ratio - 1) * 0.5);
        }
      }

      // Final slam
      const overkill = targetScore > 0 ? totalScore / targetScore : 0;
      if (overkill >= 1) {
        global.AAAudio.flameRoar();
        this.impact(1.35);
        this.freeze(70);
        this.shake(overkill >= 3 ? 14 : 9);
        callbacks.onFlash(overkill >= 3 ? 0.42 : 0.25);
        callbacks.onFlame(1.15, overkill >= 3 ? 1.0 : 0.45);
        this.burst(window.innerWidth * 0.5, window.innerHeight * 0.42, overkill >= 3 ? '#38bdf8' : '#fbbf24', 36, { speedMax: 420, size: 5.5 });
      } else {
        global.AAAudio.chipHit(step + 2);
        this.shake(5);
      }

      callbacks.onUpdateCounter(curChips, curMult, handName, 'slam');
      await this.sleep(360);
    }
  }

  global.AAADirector = Director;
})(window);
