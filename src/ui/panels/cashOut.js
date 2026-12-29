/**
 * ROYAL FLUSH — Cash Out Receipt Panel
 */
import { formatMoney } from '../format.js';
import { sfx } from '../../audio/index.js';

export function renderCashOutPanel(container, app) {
  const cash = app.state?.cashOut || { rows: [], total: 0 };

  container.innerHTML = `
    <div class="cashout-card">
      <div class="phase-header">
        <h3 class="phase-title">라운드 정산</h3>
        <span class="phase-sub">블라인드 격파 보상</span>
      </div>
      <div class="cashout-rows">
        ${cash.rows.map(r => `
          <div class="cashout-row">
            <span>${r.label}</span>
            <strong style="color:${r.amount < 0 ? '#ff6973' : '#f6cf65'}">${r.amount < 0 ? '' : '+'}${formatMoney(r.amount)}</strong>
          </div>
        `).join('')}
      </div>
      <div class="cashout-total">
        <span>총 정산 금액</span>
        <strong>+${formatMoney(cash.total)}</strong>
      </div>
      <button type="button" class="btn-casino btn-brass" id="btn-cashout" style="width:100%;font-size:18px;margin-top:6px">
        정산하고 상점 입장 →
      </button>
    </div>
  `;

  container.querySelector('#btn-cashout').addEventListener('click', () => {
    sfx('coin_shower');
    app.dispatch({ type: 'cashOut' });
  });
}
