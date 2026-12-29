/**
 * ROYAL FLUSH — Staggered Cash Out Receipt Panel
 * Reveals reward rows one-by-one with golden coin pips, rising SFX ticks & smooth total tally.
 * Clicking the card skips remaining animation; clicking the button always advances cleanly.
 */
import { formatMoney } from '../format.js';
import { sfx } from '../../audio/index.js';
import * as fx from '../../fx/index.js';
import { waitMs } from '../../render/motion.js';

export function renderCashOutPanel(container, app) {
  const cash = app.state?.cashOut || { rows: [], total: 0 };
  const token = Symbol('cashout');
  container._tallyToken = token;

  container.innerHTML = `
    <div class="cashout-card" id="cashout-card">
      <div class="phase-header">
        <h3 class="phase-title">라운드 정산</h3>
        <span class="phase-sub">블라인드 격파 보상</span>
      </div>
      <div class="cashout-rows">
        ${cash.rows.map((r, i) => {
          const isNeg = r.amount < 0;
          const pipCount = isNeg ? 0 : Math.min(10, Math.max(1, r.amount));
          const pips = isNeg
            ? `<span class="cashout-neg-tag">지출</span>`
            : `<span class="cashout-pips">${Array.from({ length: pipCount }, () => '<span class="coin-pip"></span>').join('')}</span>`;
          return `
            <div class="cashout-row pending" data-cash-idx="${i}">
              <span class="cashout-label-wrap">
                <span>${r.label}</span>
                ${pips}
              </span>
              <strong style="color:${isNeg ? '#ff6973' : '#f6cf65'}">${isNeg ? '' : '+'}${formatMoney(r.amount)}</strong>
            </div>
          `;
        }).join('')}
      </div>
      <div class="cashout-total">
        <span>총 정산 금액</span>
        <strong id="cashout-total-val">+$0</strong>
      </div>
      <button type="button" class="btn-casino btn-brass" id="btn-cashout" style="width:100%;font-size:18px;margin-top:6px">
        정산하고 상점 입장 →
      </button>
    </div>
  `;

  const cardEl = container.querySelector('#cashout-card');
  const totalEl = container.querySelector('#cashout-total-val');
  const btnEl = container.querySelector('#btn-cashout');
  const rowEls = [...container.querySelectorAll('.cashout-row')];
  let finished = false;

  const finishImmediately = () => {
    if (finished) return;
    finished = true;
    rowEls.forEach(el => {
      el.classList.remove('pending');
      el.classList.add('revealed');
    });
    if (totalEl) totalEl.textContent = `+${formatMoney(cash.total)}`;
    btnEl?.classList.add('ready-sheen');
  };

  cardEl?.addEventListener('click', (e) => {
    if (e.target === btnEl || btnEl?.contains(e.target)) return;
    if (!finished) {
      sfx('coin_shower');
      finishImmediately();
    }
  });

  btnEl?.addEventListener('click', () => {
    if (!finished) finishImmediately();
    sfx('coin_shower');
    app.dispatch({ type: 'cashOut' });
  });

  (async () => {
    let running = 0;
    for (let i = 0; i < rowEls.length; i++) {
      await waitMs(i === 0 ? 120 : 190);
      if (finished || container._tallyToken !== token || !container.isConnected) return;
      const r = cash.rows[i];
      const el = rowEls[i];
      el.classList.remove('pending');
      el.classList.add('revealed');
      running += r.amount;
      if (totalEl) {
        totalEl.textContent = `${running < 0 ? '' : '+'}${formatMoney(running)}`;
        totalEl.classList.remove('pop');
        void totalEl.offsetWidth;
        totalEl.classList.add('pop');
      }
      sfx(r.amount < 0 ? 'error' : 'money', { pitch: 0.92 + i * 0.08 });
      if (r.amount > 0) fx.burstElement(el, 'money', 8);
    }
    if (finished || container._tallyToken !== token || !container.isConnected) return;
    finished = true;
    if (totalEl) {
      totalEl.textContent = `+${formatMoney(cash.total)}`;
      totalEl.classList.remove('pop');
      void totalEl.offsetWidth;
      totalEl.classList.add('pop');
    }
    btnEl?.classList.add('ready-sheen');
    sfx('coin_shower');
  })();
}
