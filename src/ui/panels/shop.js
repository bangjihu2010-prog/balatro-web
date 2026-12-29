/**
 * ROYAL FLUSH — Luxury Casino Shop Panel
 * Card slots (Joker/Tarot/Planet/Spectral), Voucher slot, 2 Booster Packs, Reroll & Next Round.
 */
import { createCardElement } from '../../render/cardView.js';
import { formatMoney } from '../format.js';
import { sfx } from '../../audio/index.js';

export function renderShopPanel(container, app) {
  const { state, view } = app;
  const shop = state?.shop;
  if (!shop) return;

  const rerollCost = view.rerollCost;
  const freeJokerArmed = Boolean(state.flags?.pvpFreeJoker);

  container.innerHTML = `
    <div class="phase-surface wood-panel">
      <div class="phase-header">
        <div>
          <h3 class="phase-title">상점 · SHOP</h3>
          <div class="phase-sub">보유 자금 <strong style="color:#f6cf65">${formatMoney(state.money)}</strong>${freeJokerArmed ? ' · <strong style="color:#c89cff">블랙마켓 무료 조커 1회 대기!</strong>' : ''}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn-casino btn-emerald" id="btn-shop-reroll" ${state.money < rerollCost ? 'disabled' : ''}>
            리롤 (${rerollCost === 0 ? '무료' : formatMoney(rerollCost)})
          </button>
          <button type="button" class="btn-casino btn-brass" id="btn-shop-next">다음 라운드 →</button>
        </div>
      </div>

      <div class="shop-grid">
        <div class="shop-section">
          <div class="shop-section-label">진열 카드 (조커 · 타로 · 행성)</div>
          <div class="shop-items" id="shop-items"></div>
        </div>

        <div class="shop-section">
          <div class="shop-section-label">바우처 &amp; 부스터 팩</div>
          <div class="shop-items" id="shop-extras"></div>
        </div>
      </div>
    </div>
  `;

  const itemsHost = container.querySelector('#shop-items');
  const extrasHost = container.querySelector('#shop-extras');

  const mountSlot = (host, item) => {
    const slot = document.createElement('div');
    slot.className = `shop-slot ${item.sold ? 'sold' : ''}`;
    const cardEl = createCardElement(item.kind, {
      id: item.id,
      uid: item.uid,
      edition: item.edition || null,
      stickers: item.stickers || null
    }, state);
    slot.appendChild(cardEl);

    const effPrice = item.kind === 'joker' && freeJokerArmed ? 0 : item.price;
    const priceTag = document.createElement('div');
    priceTag.className = 'shop-price';
    priceTag.textContent = item.sold ? '판매됨' : (effPrice === 0 ? 'FREE' : formatMoney(effPrice));
    slot.appendChild(priceTag);

    if (!item.sold) {
      const btnRow = document.createElement('div');
      btnRow.className = 'shop-buy-btns';
      const canAfford = state.money >= effPrice;

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'btn-casino btn-brass';
      buyBtn.textContent = item.kind === 'pack' ? '열기' : '구매';
      buyBtn.disabled = !canAfford;
      buyBtn.addEventListener('click', () => {
        sfx(item.kind === 'pack' ? 'pack_open' : 'buy');
        app.dispatch({ type: 'buy', uid: item.uid });
      });
      btnRow.appendChild(buyBtn);

      if (item.kind === 'planet') {
        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'btn-casino btn-chips';
        useBtn.textContent = '즉시사용';
        useBtn.disabled = !canAfford;
        useBtn.addEventListener('click', () => {
          sfx('buy');
          app.dispatch({ type: 'buy', uid: item.uid, use: true });
        });
        btnRow.appendChild(useBtn);
      }

      slot.appendChild(btnRow);
    }

    host.appendChild(slot);
  };

  for (const it of shop.items) mountSlot(itemsHost, it);
  for (const v of shop.vouchers) mountSlot(extrasHost, v);
  for (const p of shop.packs) mountSlot(extrasHost, p);

  container.querySelector('#btn-shop-reroll').addEventListener('click', () => {
    sfx('reroll');
    app.dispatch({ type: 'reroll' });
  });
  container.querySelector('#btn-shop-next').addEventListener('click', () => {
    sfx('button');
    app.dispatch({ type: 'nextRound' });
  });
}
