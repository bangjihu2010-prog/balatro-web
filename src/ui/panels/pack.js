/**
 * ROYAL FLUSH — Booster Pack Opening Panel (with Metallic Foil Tear & Card Flip Cascade)
 * Supports Standard, Buffoon, Celestial, Arcana & Spectral packs (with hand targeting).
 */
import { DATA } from '../../core/index.js';
import { createCardElement } from '../../render/cardView.js';
import { rectOf, springFrom } from '../../render/motion.js';
import { sfx } from '../../audio/index.js';
import * as fx from '../../fx/index.js';

export function renderPackPanel(container, app) {
  const { state, selectedIds } = app;
  const pack = state?.pack;
  if (!pack) return;

  const isTargetedCat = pack.cat === 'arcana' || pack.cat === 'spectral';
  const sig = `${pack.packId}:${pack.choices.map(c => c.uid).join(',')}`;
  const isFreshOpen = app._openedPackSig !== sig;
  if (isFreshOpen) app._openedPackSig = sig;

  container.innerHTML = `
    <div class="phase-surface wood-panel pack-surface" id="pack-surface">
      <div class="phase-header">
        <div>
          <h3 class="phase-title">${pack.name}</h3>
          <div class="phase-sub">
            남은 선택: <strong style="color:#f6cf65">${pack.picksLeft}회</strong>
            ${isTargetedCat ? ' · 아래 손패에서 대상 카드를 선택한 뒤 선택 버튼을 누르세요.' : ''}
          </div>
        </div>
        <button type="button" class="btn-casino btn-dark" id="btn-pack-skip">건너뛰기</button>
      </div>
      <div class="pack-choices" id="pack-choices"></div>
    </div>
  `;

  const surface = container.querySelector('#pack-surface');
  const host = container.querySelector('#pack-choices');

  pack.choices.forEach((choice, idx) => {
    const slot = document.createElement('div');
    slot.className = `pack-choice ${choice.picked ? 'picked' : ''}`;

    const kind = choice.kind === 'card' ? 'playing' : choice.kind;
    const model = choice.kind === 'card'
      ? { id: choice.uid, ...choice.cardData }
      : { id: choice.id, uid: choice.uid, edition: choice.edition || null };

    const cardEl = createCardElement(kind, model, state);
    slot.appendChild(cardEl);

    if (!choice.picked) {
      let need = [0, 0];
      if (choice.kind === 'tarot') need = DATA.TAROT_MAP[choice.id]?.need || [0, 0];
      else if (choice.kind === 'spectral') need = DATA.SPECTRAL_MAP[choice.id]?.need || [0, 0];

      const targetOk = need[1] === 0 || (selectedIds.length >= need[0] && selectedIds.length <= need[1]);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-casino btn-brass';
      btn.dataset.packPick = String(idx);
      btn.dataset.needMin = String(need[0]);
      btn.dataset.needMax = String(need[1]);
      btn.style.minHeight = '32px';
      btn.style.padding = '5px 12px';
      btn.style.fontSize = '12px';
      btn.textContent = need[1] > 0 && !targetOk ? `${need[0]}~${need[1]}장 선택` : '선택';
      btn.disabled = !targetOk;
      btn.addEventListener('click', () => {
        sfx('buy');
        const fromRect = rectOf(cardEl);
        app.motionHint = {
          flyFrom: fromRect,
          flyKind: choice.kind === 'card' ? 'deck' : choice.kind,
          flyGhost: choice.kind === 'card' ? cardEl.cloneNode(true) : null
        };
        app.dispatch({ type: 'packPick', index: idx, targets: need[1] > 0 ? app.selectedIds.slice() : [] });
      });
      slot.appendChild(btn);
    }

    host.appendChild(slot);

    if (isFreshOpen && !choice.picked) {
      springFrom(cardEl, { y: 40, scale: 0.6, rotateY: 94, opacity: 0 }, {
        delay: 140 + idx * 70,
        stiffness: 165,
        damping: 15
      });
    }
  });

  if (isFreshOpen && surface) {
    const tear = document.createElement('div');
    tear.className = `pack-tear-overlay pack-cat-${pack.cat || 'buffoon'}`;
    tear.innerHTML = `<div class="pack-tear-top"><span>${pack.name}</span></div><div class="pack-tear-bottom"></div>`;
    surface.appendChild(tear);
    sfx('pack_open');
    const dur = Math.max(160, 420 / Math.max(1, app.options?.speed || 1));
    tear.style.setProperty('--tear-dur', `${dur}ms`);
    setTimeout(() => {
      if (surface.isConnected) fx.burstElement(surface, 'confetti', 28);
    }, Math.round(dur * 0.35));
    setTimeout(() => tear.remove(), dur + 180);
  }

  container.querySelector('#btn-pack-skip').addEventListener('click', () => {
    sfx('button');
    app.dispatch({ type: 'packSkip' });
  });
}
