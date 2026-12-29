/**
 * ROYAL FLUSH — Blind Select Panel (Small / Big / Boss + Skip Tag + Director's Cut Reroll)
 */
import { DATA } from '../../core/index.js';
import { createBlindChipSvg, createBossMedallionSvg } from '../../render/cardArt.js';
import { formatNumber } from '../format.js';
import { renderMarkup } from '../markup.js';
import { sfx } from '../../audio/index.js';

export function renderBlindSelectPanel(container, app) {
  const { state, view } = app;
  if (!state) return;

  const cardsHtml = state.blinds.map((b, idx) => {
    const isBoss = b.type === 'boss';
    const bossDef = isBoss ? DATA.BOSS_MAP[b.bossId] : null;
    const tagDef = b.tag ? DATA.TAG_MAP[b.tag] : null;
    const statusCls = `is-${b.state}`;
    const chipSvg = isBoss ? createBossMedallionSvg(bossDef) : createBlindChipSvg(b.type);
    const descHtml = isBoss
      ? renderMarkup(bossDef?.desc || '')
      : (tagDef ? `스킵 시: <strong style="color:${tagDef.color}">${tagDef.name}</strong>` : '기본 블라인드');

    let actions = '';
    if (b.state === 'current') {
      actions = `
        <button type="button" class="btn-casino btn-brass" data-action="selectBlind">도전하기</button>
        ${!isBoss ? `<button type="button" class="btn-casino btn-dark" data-action="skipBlind" style="font-size:12px;min-height:36px">스킵 (${tagDef?.glyph || '★'} ${tagDef?.name || '태그'})</button>` : ''}
        ${isBoss && view.canRerollBoss ? `<button type="button" class="btn-casino btn-royal" data-action="rerollBoss" style="font-size:12px;min-height:36px">보스 리롤 ($10)</button>` : ''}
      `;
    } else if (b.state === 'defeated') {
      actions = `<span class="blind-status-pill">격파 완료 ✓</span>`;
    } else if (b.state === 'skipped') {
      actions = `<span class="blind-status-pill">스킵됨</span>`;
    } else {
      actions = `<span class="blind-status-pill">대기 중</span>`;
    }

    return `
      <div class="blind-card ${statusCls}" style="${isBoss && bossDef ? `border-color:${bossDef.color}` : ''}">
        <div class="blind-card-chip">${chipSvg}</div>
        <div class="blind-card-name">${b.name}</div>
        <div class="blind-card-target">${formatNumber(b.target)}</div>
        <div class="blind-card-reward">보상 $${b.reward}</div>
        <div class="blind-card-desc">${descHtml}</div>
        <div class="blind-card-actions">${actions}</div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="phase-surface wood-panel">
      <div class="phase-header">
        <div>
          <h3 class="phase-title">블라인드 선택 · 앤티 ${state.ante}</h3>
          <div class="phase-sub">목표를 달성하거나 스몰·빅 블라인드를 스킵해 태그를 획득하세요.</div>
        </div>
      </div>
      <div class="blind-grid">${cardsHtml}</div>
    </div>
  `;

  container.querySelector('[data-action="selectBlind"]')?.addEventListener('click', () => {
    sfx('play');
    app.dispatch({ type: 'selectBlind' });
  });
  container.querySelector('[data-action="skipBlind"]')?.addEventListener('click', () => {
    sfx('tag');
    app.dispatch({ type: 'skipBlind' });
  });
  container.querySelector('[data-action="rerollBoss"]')?.addEventListener('click', () => {
    sfx('reroll');
    app.dispatch({ type: 'rerollBoss' });
  });
}
