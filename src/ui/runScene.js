/**
 * ROYAL FLUSH — Persistent Run Scene (Luxury Casino Table)
 * Houses Sidebar/Topbar HUD, Joker & Consumable racks, Play Area, #phase-panel,
 * Hand Fan with drag-reorder, Action Bar, Deck Pile & Keyboard Shortcuts.
 */
import { DATA, getConsumableDef, previewHand } from '../core/index.js';
import { buildTooltipData, createCardElement } from '../render/cardView.js';
import { createBlindChipSvg, createBossMedallionSvg } from '../render/cardArt.js';
import { enableRowDragReorder } from '../render/drag.js';
import { formatMoney, formatMult, formatNumber } from './format.js';
import { renderMarkup } from './markup.js';
import { hideTooltipNow, showTooltip } from './tooltip.js';
import { renderBlindSelectPanel } from './panels/blindSelect.js';
import { renderCashOutPanel } from './panels/cashOut.js';
import { renderShopPanel } from './panels/shop.js';
import { renderPackPanel } from './panels/pack.js';
import { sfx } from '../audio/index.js';
import * as fx from '../fx/index.js';

export function renderRunScene(container, app) {
  const { state, view, selectedIds } = app;
  if (!state || !view) return;
  document.querySelectorAll('.inline-action-strip').forEach(b => b.remove());

  const blind = view.blind || { type: 'small', name: '블라인드', target: state.target, reward: 0 };
  const isBoss = blind.type === 'boss';
  const bossDef = view.bossDef;
  const chipSvg = isBoss ? createBossMedallionSvg(bossDef) : createBlindChipSvg(blind.type);
  const ratio = state.target > 0 ? Math.min(100, (state.roundScore / state.target) * 100) : 0;

  // Live preview of currently selected hand
  const activeHandIds = state.phase === 'pack' && state.pack?.hand ? state.pack.hand : state.hand;
  const preview = state.phase === 'playing' ? previewHand(state, selectedIds) : null;
  const activeSort = state.handSort === 'suit' ? 'suit' : 'rank';

  const hideHandForPanel = ['blindSelect', 'roundWon', 'shop', 'pvpWaiting'].includes(state.phase);
  container.innerHTML = `
    <div class="run-scene ${hideHandForPanel ? 'phase-modal-open' : ''} ${app.pvp ? 'is-pvp' : ''}">
      <!-- Sidebar HUD (transforms to top bar on iPad portrait / phones) -->
      <aside class="sidebar wood-panel" aria-label="게임 HUD">
        <div class="blind-plaque is-${blind.type}">
          <div class="blind-head">
            <div class="blind-chip-slot">${chipSvg}</div>
            <div class="blind-title-wrap">
              <div class="blind-ante">ANTE ${state.ante}${state.round > 0 ? ` · R${state.round}` : ''} · S${state.stakeId}</div>
              <div class="blind-name">${blind.name}</div>
            </div>
          </div>
          <div class="blind-desc">${isBoss ? renderMarkup(bossDef?.desc || '') : `보상 $${blind.reward}`}</div>
          <div class="blind-goal-row">
            <span>목표 점수</span>
            <span class="blind-goal-val">${formatNumber(blind.target)}</span>
          </div>
        </div>

        <div class="score-box" id="hud-score-box">
          <div class="score-label">현재 라운드 점수</div>
          <div class="score-val" id="hud-score-val" data-v="${state.roundScore}">${formatNumber(state.roundScore)}</div>
          <div class="score-progress"><div class="score-progress-fill" id="hud-progress" style="width:${ratio.toFixed(1)}%"></div></div>
        </div>

        <div class="eq-box">
          <div class="eq-hand-row">
            <span class="eq-hand-name" id="hud-hand-name">${preview?.name || (state.phase === 'shop' ? '상점 정비 중' : '카드 선택 대기')}</span>
            ${preview?.level ? `<span class="eq-hand-lv" id="hud-hand-lv">Lv.${preview.level}</span>` : `<span class="eq-hand-lv" id="hud-hand-lv" style="opacity:.4">-</span>`}
          </div>
          <div class="eq-boss-warn" id="hud-boss-warn" ${preview?.bossBlocked ? '' : 'hidden'}>${preview?.bossBlocked || ''}</div>
          <div class="eq-pills">
            <div class="eq-pill eq-chips" id="hud-chips">${preview ? formatNumber(preview.chips) : '0'}</div>
            <div class="eq-x">×</div>
            <div class="eq-pill eq-mult" id="hud-mult">${preview ? formatMult(preview.mult) : '0'}</div>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-tile"><div class="stat-k">남은 핸드</div><div class="stat-v blue">${state.handsLeft}</div></div>
          <div class="stat-tile"><div class="stat-k">버리기</div><div class="stat-v red">${state.discardsLeft}</div></div>
          <div class="stat-tile"><div class="stat-k">자금</div><div class="stat-v gold">${formatMoney(state.money)}</div></div>
          <div class="stat-tile"><div class="stat-k">잔여 덱</div><div class="stat-v">${view.deckCount}/${view.totalDeckCount}</div></div>
        </div>

        <div class="sidebar-meta">
          <div class="meta-row"><span>덱</span><strong>${DATA.DECK_MAP[state.deckId]?.name || state.deckId}</strong></div>
          <div class="meta-row"><span>시드</span><strong style="font-family:var(--font-display);letter-spacing:.06em">${state.seed}</strong></div>
          <div class="meta-row"><span>속도</span>
            <button type="button" class="speed-chip" id="btn-cycle-speed">${app.options.speed}×</button>
          </div>
        </div>

        ${state.tags.length > 0 ? `
          <div class="tag-strip">
            ${state.tags.map(tid => {
              const td = DATA.TAG_MAP[tid];
              return td ? `<span class="tag-mini" style="background:${td.color}" title="${td.name}">${td.glyph}</span>` : '';
            }).join('')}
          </div>
        ` : ''}

        <div class="hud-btns">
          <button type="button" class="btn-casino btn-dark" id="btn-run-info">런 정보</button>
          <button type="button" class="btn-casino btn-dark" id="btn-run-opts">설정</button>
          <button type="button" class="btn-casino btn-royal span-2" id="btn-run-title">${app.pvp ? 'PvP 나가기' : '타이틀로'}</button>
        </div>
      </aside>

      <!-- Main Table Area -->
      <main class="table-area">
        ${app.pvp ? '<div id="pvp-hud-host" class="pvp-hud-host"></div>' : ''}
        <!-- Top Racks: Jokers + Consumables -->
        <div class="top-racks">
          <section class="rack velvet-inset" aria-label="조커 슬롯">
            <div class="rack-head">
              <span>조커<span class="rack-hint"> (드래그: 순서 · 클릭: 판매)</span></span>
              <span>${state.jokers.length} / ${view.jokerSlots}</span>
            </div>
            <div class="rack-cards" id="joker-rack">
              ${state.jokers.length === 0 ? `<span class="rack-empty">보유 조커 없음 — 상점에서 획득하세요</span>` : ''}
            </div>
          </section>

          <section class="rack velvet-inset" aria-label="소모품 슬롯">
            <div class="rack-head">
              <span>소모품<span class="rack-hint"> (클릭: 사용/판매)</span></span>
              <span>${state.consumables.length} / ${view.consumableSlots}</span>
            </div>
            <div class="rack-cards" id="cons-rack">
              ${state.consumables.length === 0 ? `<span class="rack-empty">타로 · 행성 · 스펙트럴</span>` : ''}
            </div>
          </section>
        </div>

        <!-- Center Velvet Stage (Play Zone OR sliding Phase Panel) -->
        <section class="center-stage velvet-inset">
          <div class="play-zone" id="play-zone">
            <div class="play-cards-row" id="play-cards-row"></div>
            <div class="play-hint" id="play-hint">
              ${state.phase === 'playing'
                ? '카드를 최대 <strong>5장</strong> 선택해 플레이하거나 버리세요<span class="kb-hint"> (단축키: 1-8, Enter, D, S)</span>'
                : ''}
            </div>
          </div>
          <div id="phase-panel"></div>
        </section>

        <!-- Bottom Hand Fan + Action Controls + Deck Pile -->
        <div class="hand-dock">
          <div class="hand-main">
            <div class="hand-row" id="hand-row"></div>
            <div class="action-bar">
              <button type="button" class="btn-casino btn-chips btn-play" id="btn-play"
                      ${state.phase !== 'playing' || selectedIds.length === 0 || app.busy ? 'disabled' : ''}>
                핸드 플레이 (${selectedIds.length})
              </button>
              <button type="button" class="btn-casino btn-dark btn-sort ${activeSort === 'rank' ? 'active' : ''}" id="btn-sort-rank" title="숫자 큰 순으로 자동 정렬 유지">숫자순</button>
              <button type="button" class="btn-casino btn-dark btn-sort ${activeSort === 'suit' ? 'active' : ''}" id="btn-sort-suit" title="문양별 큰 숫자 순으로 자동 정렬 유지">문양순</button>
              <button type="button" class="btn-casino btn-mult btn-discard" id="btn-discard"
                      ${state.phase !== 'playing' || selectedIds.length === 0 || state.discardsLeft <= 0 || app.busy ? 'disabled' : ''}>
                버리기 (${state.discardsLeft})
              </button>
              ${app.pvp && state.phase === 'playing' ? app.pvp.renderActionButtons() : ''}
            </div>
          </div>

          <div class="deck-pile" id="btn-deck-view" title="덱 전체 보기">
            <div class="deck-stack"><img src="./assets/cards/card_back.webp" alt="덱" /></div>
            <div class="deck-count">${view.deckCount} / ${view.totalDeckCount}</div>
          </div>
        </div>
      </main>
    </div>
  `;

  // Save live HUD refs for scoring director
  app.hudRefs = {
    scoreBoxEl: container.querySelector('#hud-score-box'),
    scoreValEl: container.querySelector('#hud-score-val'),
    progressEl: container.querySelector('#hud-progress'),
    handNameEl: container.querySelector('#hud-hand-name'),
    handLvEl: container.querySelector('#hud-hand-lv'),
    chipsEl: container.querySelector('#hud-chips'),
    multEl: container.querySelector('#hud-mult')
  };

  // Maintain flame proportional to score/target ratio
  fx.setFlame(app.hudRefs.scoreBoxEl, ratio >= 100 ? 0.95 : ratio / 135, { hue: ratio >= 100 ? 'gold' : 'mult' });

  // Populate Jokers with drag-reorder + safe explicit Sell strip (never sells on double-click!)
  const jRack = container.querySelector('#joker-rack');
  const sellJoker = (j) => {
    sfx('sell');
    app.selectedJokerUid = null;
    hideTooltipNow();
    app.motionHint = { ...(app.motionHint || {}), sold: [j.uid] };
    app.dispatch({ type: 'sellJoker', uid: j.uid });
  };
  state.jokers.forEach((j, ji) => {
    const el = createCardElement('joker', j, state);
    el.dataset.mk = `joker:${j.uid}`;
    if (window.innerWidth <= 560 && state.jokers.length >= 4 && ji > 0) {
      el.style.marginLeft = state.jokers.length >= 5 ? '-9px' : '-6px';
    }
    el.addEventListener('click', () => {
      if (el.dataset.wasDragged || app.busy) return;
      const ownerKey = `joker:${j.uid}`;
      const existing = document.querySelector(`.inline-action-strip[data-owner-key="${ownerKey}"]`);
      if (existing) {
        existing.remove();
        app.selectedJokerUid = null;
        hideTooltipNow();
        return;
      }
      sfx('card_select');
      app.selectedJokerUid = j.uid;
      showTooltip(buildTooltipData('joker', j, state), el);
      showCardActionStrip(el, [
        j.stickers?.eternal
          ? { label: '영원 (판매불가)', cls: 'btn-dark', disabled: true }
          : { label: `판매 +$${j.sellValue}`, cls: 'btn-mult', onClick: () => sellJoker(j) }
      ], ownerKey);
    });
    jRack.appendChild(el);
  });
  enableRowDragReorder(jRack, 'data-uid', (order) => app.dispatch({ type: 'reorderJokers', order }));

  // Populate Consumables with safe explicit Use / Sell action strip
  const cRack = container.querySelector('#cons-rack');
  state.consumables.forEach((con) => {
    const el = createCardElement(con.kind, con, state);
    el.dataset.mk = `cons:${con.uid}`;
    el.addEventListener('click', () => {
      if (app.busy) return;
      const ownerKey = `cons:${con.uid}`;
      const existing = document.querySelector(`.inline-action-strip[data-owner-key="${ownerKey}"]`);
      if (existing) {
        existing.remove();
        hideTooltipNow();
        return;
      }
      const def = getConsumableDef(con.kind, con.id);
      const need = def?.need || [0, 0];
      const sellVal = Math.max(1, Math.floor((def?.cost || 3) / 2));
      const sel = app.selectedIds;
      const phaseOk = ['playing', 'shop', 'blindSelect', 'pack'].includes(state.phase) && !(state.phase === 'shop' && need[1] > 0);
      const targetOk = need[1] === 0 || (sel.length >= need[0] && sel.length <= need[1]);
      const canUse = phaseOk && targetOk;

      sfx('card_select');
      showTooltip(buildTooltipData(con.kind, con, state), el);
      showCardActionStrip(el, [
        {
          label: canUse ? '사용' : (need[1] > 0 ? (state.phase === 'shop' ? '전투 중 사용' : `${need[0]}~${need[1]}장 선택`) : '사용 불가'),
          cls: 'btn-chips',
          disabled: !canUse,
          onClick: () => {
            sfx('level_up');
            hideTooltipNow();
            app.motionHint = { ...(app.motionHint || {}), used: [con.uid] };
            app.dispatch({ type: 'useConsumable', uid: con.uid, targets: need[1] > 0 ? app.selectedIds.slice() : [] });
          }
        },
        {
          label: `판매 +$${sellVal}`,
          cls: 'btn-mult',
          onClick: () => {
            sfx('sell');
            hideTooltipNow();
            app.motionHint = { ...(app.motionHint || {}), sold: [con.uid] };
            app.dispatch({ type: 'sellConsumable', uid: con.uid });
          }
        }
      ], ownerKey);
    });
    cRack.appendChild(el);
  });

  // Populate Hand Fan (dynamic width-fitted overlap & gentle rotation)
  const handRow = container.querySelector('#hand-row');
  activeHandIds.forEach((cid) => {
    const card = state.cards[cid];
    if (!card) return;
    const isSel = selectedIds.includes(cid);
    const isForced = state.phase === 'playing' && state.bossState?.forcedCardId === cid;
    const el = createCardElement('playing', card, state, { selected: isSel, forced: isForced, fanRot: 0 });
    el.dataset.mk = `hand:${cid}`;
    el.addEventListener('click', () => {
      if (el.dataset.wasDragged || app.busy) return;
      app.toggleSelectCard(cid);
    });
    handRow.appendChild(el);
  });
  layoutHandFan(handRow);
  enableRowDragReorder(handRow, 'data-card-id', (order) => app.dispatch({ type: 'reorderHand', order }));

  // PvP duel HUD (HP bars, opponent live board, augments) — only when a PvP session is active
  if (app.pvp) {
    const hudHost = container.querySelector('#pvp-hud-host');
    if (hudHost) app.pvp.renderHud(hudHost);
    app.pvp.bindActionButtons(container);
  }

  // Mount Phase Panel inside center-stage
  const phaseHost = container.querySelector('#phase-panel');
  if (state.phase === 'blindSelect') renderBlindSelectPanel(phaseHost, app);
  else if (state.phase === 'roundWon') renderCashOutPanel(phaseHost, app);
  else if (state.phase === 'shop') renderShopPanel(phaseHost, app);
  else if (state.phase === 'pack') renderPackPanel(phaseHost, app);
  else if (state.phase === 'pvpWaiting' && app.pvp) app.pvp.renderWaitingPanel(phaseHost);

  // Wire HUD & action buttons
  container.querySelector('#btn-play').addEventListener('click', () => app.playSelected());
  container.querySelector('#btn-discard').addEventListener('click', () => app.discardSelected());
  container.querySelector('#btn-sort-rank').addEventListener('click', () => { sfx('card_slide'); app.dispatch({ type: 'sortHand', by: 'rank' }); });
  container.querySelector('#btn-sort-suit').addEventListener('click', () => { sfx('card_slide'); app.dispatch({ type: 'sortHand', by: 'suit' }); });
  container.querySelector('#btn-deck-view').addEventListener('click', () => { sfx('button'); app.openRunInfo('deck'); });
  container.querySelector('#btn-run-info').addEventListener('click', () => { sfx('button'); app.openRunInfo('hands'); });
  container.querySelector('#btn-run-opts').addEventListener('click', () => { sfx('button'); app.openOptions(); });
  container.querySelector('#btn-run-title').addEventListener('click', () => {
    sfx('button');
    if (app.pvp) app.exitPvp();
    else app.go('title');
  });
  container.querySelector('#btn-cycle-speed')?.addEventListener('click', () => {
    const next = app.options.speed === 1 ? 2 : app.options.speed === 2 ? 4 : 1;
    sfx('tick', { pitch: 0.9 + next * 0.15 });
    app.updateOptions({ speed: next });
    app.render();
  });
}

/**
 * Dynamically fits every card in #hand-row inside its visible container width
 * with natural left-to-right z-order and gentle fan angle so hit-boxes match visuals 1:1.
 */
export function layoutHandFan(handRow) {
  if (!handRow) return;
  const cards = [...handRow.querySelectorAll('.card-wrap[data-card-id]')];
  const count = cards.length;
  if (count === 0) return;

  const isNarrow = window.innerWidth <= 560;
  const pad = isNarrow ? 8 : 16;
  const avail = Math.max(200, (handRow.clientWidth || window.innerWidth) - pad);
  const cardW = cards[0].offsetWidth || (isNarrow ? 56 : 108);
  const maxRot = isNarrow ? 2.2 : 4.5;
  const gap = count > 1
    ? Math.min(6, Math.max(-Math.floor(cardW * 0.56), Math.floor((avail - cardW) / (count - 1) - cardW)))
    : 0;

  cards.forEach((el, i) => {
    const norm = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
    const fanRot = norm * Math.min(maxRot, count * 0.55);
    el.style.marginLeft = i === 0 ? '0px' : `${gap}px`;
    el.style.zIndex = String(i + 1);
    el.style.setProperty('--fan-rot', `${fanRot.toFixed(2)}deg`);
  });
}

/**
 * Lightweight selection updater — toggles `.selected`, manages `.just-deselected`,
 * refreshes live hand preview, action button states, and booster pack target buttons WITHOUT rebuilding DOM.
 */
export function syncSelectionUI(app, { deselectedId = null, selectedId = null } = {}) {
  const { state, selectedIds } = app;
  if (!state) return;

  document.querySelectorAll('.inline-action-strip').forEach(b => b.remove());
  const selSet = new Set(selectedIds);
  document.querySelectorAll('#hand-row .card-wrap[data-card-id]').forEach((el) => {
    const cid = el.dataset.cardId;
    const isSel = selSet.has(cid);
    el.classList.toggle('selected', isSel);
    if (cid === deselectedId) el.classList.add('just-deselected');
    else if (cid === selectedId || isSel) el.classList.remove('just-deselected');
  });

  if (state.phase === 'playing') {
    const pv = previewHand(state, selectedIds);
    const nameEl = document.getElementById('hud-hand-name');
    const lvEl = document.getElementById('hud-hand-lv');
    const chipsEl = document.getElementById('hud-chips');
    const multEl = document.getElementById('hud-mult');
    const warnEl = document.getElementById('hud-boss-warn');

    const prevChips = chipsEl?.textContent;
    const prevMult = multEl?.textContent;
    const nextChips = pv ? formatNumber(pv.chips) : '0';
    const nextMult = pv ? formatMult(pv.mult) : '0';

    if (nameEl) nameEl.textContent = pv?.name || '카드 선택 대기';
    if (lvEl) {
      lvEl.textContent = pv?.level ? `Lv.${pv.level}` : '-';
      lvEl.style.opacity = pv?.level ? '1' : '.4';
    }
    if (chipsEl) {
      chipsEl.textContent = nextChips;
      if (nextChips !== prevChips) { chipsEl.classList.remove('pop'); void chipsEl.offsetWidth; chipsEl.classList.add('pop'); }
    }
    if (multEl) {
      multEl.textContent = nextMult;
      if (nextMult !== prevMult) { multEl.classList.remove('pop'); void multEl.offsetWidth; multEl.classList.add('pop'); }
    }
    if (warnEl) {
      if (pv?.bossBlocked) {
        warnEl.textContent = pv.bossBlocked;
        warnEl.hidden = false;
      } else {
        warnEl.textContent = '';
        warnEl.hidden = true;
      }
    }
  }

  const playBtn = document.getElementById('btn-play');
  if (playBtn) {
    playBtn.textContent = `핸드 플레이 (${selectedIds.length})`;
    playBtn.disabled = state.phase !== 'playing' || selectedIds.length === 0 || app.busy;
  }
  const discBtn = document.getElementById('btn-discard');
  if (discBtn) {
    discBtn.disabled = state.phase !== 'playing' || selectedIds.length === 0 || state.discardsLeft <= 0 || app.busy;
  }

  if (state.phase === 'pack') {
    document.querySelectorAll('[data-pack-pick]').forEach((btn) => {
      const min = Number(btn.dataset.needMin) || 0;
      const max = Number(btn.dataset.needMax) || 0;
      const ok = max === 0 || (selectedIds.length >= min && selectedIds.length <= max);
      btn.disabled = !ok || app.busy;
      btn.textContent = max > 0 && !ok ? `${min}~${max}장 선택` : '선택';
    });
  }
}

function showCardActionStrip(cardEl, actions = [], ownerKey = '') {
  document.querySelectorAll('.inline-action-strip').forEach(b => b.remove());
  const strip = document.createElement('div');
  strip.className = 'inline-action-strip';
  if (ownerKey) strip.dataset.ownerKey = ownerKey;
  actions.forEach((act) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn-casino ${act.cls || 'btn-brass'}`;
    btn.textContent = act.label;
    btn.disabled = Boolean(act.disabled);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      strip.remove();
      if (act.onClick) act.onClick();
    });
    strip.appendChild(btn);
  });

  // Mount to body (fixed top-layer portal) so .rack-cards overflow never clips Sell/Use buttons
  document.body.appendChild(strip);
  const r = cardEl.getBoundingClientRect();
  const s = strip.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left = r.left + r.width / 2 - s.width / 2;
  let top = r.bottom + 8;
  if (top + s.height > vh - 8) {
    top = Math.max(8, r.top - s.height - 8);
  }
  left = Math.max(8, Math.min(vw - s.width - 8, left));
  strip.style.left = `${Math.round(left)}px`;
  strip.style.top = `${Math.round(top)}px`;
}
