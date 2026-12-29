/**
 * ROYAL FLUSH — Event-Driven Scoring & Juice Director
 * Plays the core engine's ordered event timeline with rising-pitch sounds,
 * floating value popups, card juice pops, flame surges, screen shakes & coin showers.
 */
import * as fx from '../fx/index.js';
import { sfx } from '../audio/index.js';
import { formatMoney, formatMult, formatNumber } from '../ui/format.js';

let fastForward = false;
window.addEventListener('keydown', (e) => { if (e.code === 'Space') fastForward = true; });
window.addEventListener('keyup', (e) => { if (e.code === 'Space') fastForward = false; });

function wait(ms, speed = 1) {
  const factor = fastForward ? 4 : Math.max(1, speed);
  return new Promise(resolve => setTimeout(resolve, Math.max(20, ms / factor)));
}

export function spawnPopup(targetEl, text, kind = 'chips') {
  const host = document.getElementById('fx-popups');
  if (!host) return;
  const r = targetEl
    ? targetEl.getBoundingClientRect()
    : { left: window.innerWidth / 2, top: window.innerHeight * 0.42, width: 0, height: 0 };

  const rawX = r.left + r.width / 2 + (Math.random() - 0.5) * 16;
  const rawY = r.top + r.height * 0.35;
  const left = Math.max(58, Math.min(window.innerWidth - 58, rawX));
  const top = Math.max(44, Math.min(window.innerHeight - 44, rawY));

  const div = document.createElement('div');
  div.className = `score-popup ${kind}`;
  div.textContent = text;
  div.style.left = `${Math.round(left)}px`;
  div.style.top = `${Math.round(top)}px`;
  host.appendChild(div);
  setTimeout(() => div.remove(), 960);
}

let bannerTimer = null;
export function showBanner(text, tone = 'info', ms = 1400) {
  const b = document.getElementById('fx-banner');
  if (!b) return;
  clearTimeout(bannerTimer);
  b.textContent = text;
  b.className = `show tone-${tone}`;
  bannerTimer = setTimeout(() => { b.className = ''; }, ms);
}

export function hideBanner() {
  const b = document.getElementById('fx-banner');
  clearTimeout(bannerTimer);
  if (b) b.className = '';
}

function findCardEl(src) {
  if (!src) return null;
  if (src.kind === 'joker') return document.querySelector(`.rack-cards [data-uid="${src.id}"]`);
  if (src.kind === 'card') return document.querySelector(`.play-cards-row [data-card-id="${src.id}"]`) || document.querySelector(`[data-card-id="${src.id}"]`);
  if (src.kind === 'held') return document.querySelector(`.hand-row [data-card-id="${src.id}"]`);
  return null;
}

function pulseEl(el, cls = 'pop', ms = 180) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

/**
 * Animates a scoring/action event list emitted by `core.applyAction()`.
 */
export async function playEvents(events, { speed = 1, refs = {} } = {}) {
  if (!events || events.length === 0) return;
  let pitchStep = 0;

  for (const ev of events) {
    if (ev.t === 'handInfo') {
      if (refs.handNameEl) refs.handNameEl.textContent = ev.name || '';
      if (refs.handLvEl) refs.handLvEl.textContent = `Lv.${ev.level || 1}`;
      if (refs.chipsEl) refs.chipsEl.textContent = formatNumber(ev.chips);
      if (refs.multEl) refs.multEl.textContent = formatMult(ev.mult);
      sfx('play');
      await wait(160, speed);
    } else if (ev.t === 'cardScored') {
      const el = findCardEl({ kind: 'card', id: ev.cardId });
      if (el) pulseEl(el, 'juice-pop', 320);
      await wait(90, speed);
    } else if (ev.t === 'effect') {
      pitchStep += 1;
      const pitch = 1 + Math.min(1.6, pitchStep * 0.085);
      const el = findCardEl(ev.src);
      const stageX = el ? (el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2) / Math.max(1, window.innerWidth) : 0.5;
      if (el) {
        pulseEl(el, 'juice-pop', 300);
        const kind = ev.color === 'xmult' ? 'xmult' : ev.color === 'money' ? 'money' : ev.color === 'mult' ? 'mult' : 'chips';
        spawnPopup(el, ev.text || '', kind);
        fx.burstElement(el, kind === 'xmult' ? 'xmult' : kind, kind === 'xmult' ? 22 : 10);
      }

      if (ev.totals) {
        if (refs.chipsEl && ev.chips) {
          refs.chipsEl.textContent = formatNumber(ev.totals.chips);
          pulseEl(refs.chipsEl, 'pop', 160);
        }
        if (refs.multEl && (ev.mult || ev.xmult)) {
          refs.multEl.textContent = formatMult(ev.totals.mult);
          pulseEl(refs.multEl, 'pop', 180);
        }
      }

      if (ev.xmult) {
        sfx('xmult', { pitch: Math.min(1.8, pitch * 0.9), x: stageX });
        fx.shake(0.28);
        fx.pulseBackground(0.32);
      } else if (ev.money) {
        sfx('money', { pitch, x: stageX });
      } else if (ev.mult) {
        sfx('mult', { pitch, x: stageX });
      } else if (ev.chips) {
        sfx('chip', { pitch, x: stageX });
      }
      await wait(ev.xmult ? 290 : 195, speed);
    } else if (ev.t === 'retrigger') {
      const el = findCardEl(ev.src);
      if (el) spawnPopup(el, ev.text || '다시!', 'special');
      sfx('retrigger');
      await wait(160, speed);
    } else if (ev.t === 'jokerTrigger') {
      const el = findCardEl({ kind: 'joker', id: ev.uid });
      if (el) {
        pulseEl(el, 'juice-pop', 280);
        if (ev.text) spawnPopup(el, ev.text, ev.color || 'special');
      }
      sfx('joker_trigger', { pitch: 1 + pitchStep * 0.05 });
      await wait(170, speed);
    } else if (ev.t === 'debuffed') {
      const el = findCardEl({ kind: 'card', id: ev.cardId });
      if (el) spawnPopup(el, '디버프!', 'debuff');
      sfx('error');
      await wait(180, speed);
    } else if (ev.t === 'bossTrigger') {
      showBanner(ev.text || '보스 능력 발동!', 'boss', 1100);
      sfx('boss_reveal');
      fx.shake(0.45);
      await wait(280, speed);
    } else if (ev.t === 'cardChanged') {
      const el = findCardEl({ kind: 'card', id: ev.cardId });
      if (el) {
        pulseEl(el, 'juice-pop', 320);
        fx.burstElement(el, 'special', 12);
      }
      sfx('card_flip');
      await wait(120, speed);
    } else if (ev.t === 'jokerChanged') {
      const el = findCardEl({ kind: 'joker', id: ev.uid });
      if (el) {
        pulseEl(el, 'juice-pop', 360);
        fx.burstElement(el, 'xmult', 16);
      }
      sfx('level_up');
      await wait(160, speed);
    } else if (ev.t === 'scoreTotal') {
      const ratio = ev.target > 0 ? ev.roundScore / ev.target : 0;
      const intensity = ev.score > 0 ? Math.min(1, Math.log10(ev.score + 10) / 5.5) : 0;
      if (refs.scoreValEl) animateScoreCounter(refs.scoreValEl, ev.roundScore, speed);
      if (refs.progressEl) refs.progressEl.style.width = `${Math.min(100, ratio * 100).toFixed(1)}%`;
      if (refs.scoreBoxEl) {
        fx.setFlame(refs.scoreBoxEl, Math.min(1, Math.max(ratio * 0.9, intensity)), { hue: ratio >= 1 ? 'gold' : 'mult' });
      }
      if (ev.score > 0) {
        const pz = document.getElementById('play-zone');
        spawnPopup(pz, `+${formatNumber(ev.score)}`, ratio >= 1 ? 'xmult' : 'money');
        sfx('score_total', { pitch: 1 + intensity * 0.8 });
        fx.shake(Math.min(0.85, 0.16 + intensity * 0.65));
        fx.pulseBackground(0.4 + intensity * 0.6);
        if (ratio >= 1) {
          fx.flash('rgba(247, 231, 180, 0.28)', 220);
        }
        if (refs.scoreBoxEl) {
          fx.burstElement(refs.scoreBoxEl, ratio >= 1 ? 'xmult' : 'fire', Math.round(14 + intensity * 26));
        }
      }
      await wait(380, speed);
    } else if (ev.t === 'cardDestroyed') {
      const el = findCardEl({ kind: 'card', id: ev.cardId });
      if (ev.reason === 'glass') {
        sfx('glass_break');
        if (el) fx.burstElement(el, 'glass', 28);
        fx.shake(0.32);
      } else {
        sfx('discard');
        if (el) fx.burstElement(el, 'dissolve', 22);
      }
      await wait(240, speed);
    } else if (ev.t === 'blindDefeated') {
      showBanner('블라인드 격파!', 'win', 1500);
      sfx('blind_defeated');
      sfx('coin_shower');
      fx.burst(window.innerWidth * 0.5, window.innerHeight * 0.35, 'confetti', 64);
      fx.burst(window.innerWidth * 0.5, window.innerHeight * 0.35, 'money', 28);
      await wait(520, speed);
    } else if (ev.t === 'handLevelUp') {
      showBanner(`Lv.${ev.to} 레벨 업!`, 'win', 1000);
      sfx('level_up');
      await wait(220, speed);
    } else if (ev.t === 'discard') {
      sfx('discard');
      await wait(120, speed);
    } else if (ev.t === 'draw') {
      sfx('card_deal', { pitch: 1 + Math.random() * 0.15 });
    } else if (ev.t === 'money' && ev.amount > 0 && ev.src?.kind !== 'card') {
      sfx('money');
    } else if (ev.t === 'tagGained' || ev.t === 'tagTriggered') {
      sfx('tag');
      if (ev.text) showBanner(ev.text, 'info', 950);
    } else if (ev.t === 'message' && ev.text) {
      showBanner(ev.text, ev.tone === 'boss' ? 'boss' : 'info', 1100);
    } else if (ev.t === 'gameOver') {
      if (ev.victory) {
        sfx('victory');
        fx.burst(window.innerWidth * 0.5, window.innerHeight * 0.3, 'confetti', 90);
      } else {
        sfx('game_over');
      }
    }
  }
}

function animateScoreCounter(el, targetVal, speed = 1) {
  const startVal = Number(el.dataset.v) || 0;
  const endVal = Number(targetVal) || 0;
  el.dataset.v = String(endVal);
  if (startVal === endVal) {
    el.textContent = formatNumber(endVal);
    return;
  }
  const token = Symbol();
  el._scoreToken = token;
  const dur = Math.max(80, 280 / (fastForward ? 4 : Math.max(1, speed)));
  const t0 = performance.now();
  const step = (now) => {
    if (el._scoreToken !== token || !el.isConnected) return;
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    const val = Math.round(startVal + (endVal - startVal) * eased);
    el.textContent = formatNumber(val);
    if (p < 1) requestAnimationFrame(step);
    else {
      el.textContent = formatNumber(endVal);
      pulseEl(el, 'pop', 180);
    }
  };
  requestAnimationFrame(step);
}
