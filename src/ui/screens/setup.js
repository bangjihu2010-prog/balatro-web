/**
 * ROYAL FLUSH — Run Setup Screen (10-Deck Carousel, 8-Stake Chips & Seed Input)
 */
import { DATA } from '../../core/index.js';
import { renderMarkup } from '../markup.js';
import { sfx } from '../../audio/index.js';

const DECK_SIGIL = {
  red: '♥', blue: '♠', yellow: '$', green: '♣', checkered: '◈',
  black: '♛', magic: '☾', ghost: '✧', abandoned: '∅', plasma: '◎'
};

export function renderSetup(container, app) {
  let deckIdx = Math.max(0, DATA.DECKS.findIndex(d => d.id === app.setup.deckId));
  let stakeId = app.setup.stakeId || 1;
  let seed = app.setup.seed || '';

  function paint() {
    const deck = DATA.DECKS[deckIdx];
    const stake = DATA.STAKE_MAP[stakeId] || DATA.STAKES[0];

    container.innerHTML = `
      <div class="setup-screen">
        <div class="setup-card wood-panel">
          <div class="setup-head">
            <h2 class="setup-title">런 설정</h2>
            <button type="button" class="btn-casino btn-dark" id="setup-back">← 타이틀</button>
          </div>

          <div class="deck-carousel velvet-inset">
            <button type="button" class="btn-casino btn-dark" id="deck-prev" aria-label="이전 덱">‹</button>
            <div class="deck-preview">
              <div class="deck-back-art" style="border-color:${deck.accent}">
                <img src="./assets/cards/card_back.webp" alt="" />
                <div class="deck-back-tint" style="background:${deck.color}"></div>
                <div class="deck-back-sigil">${DECK_SIGIL[deck.id] || '♠'}</div>
              </div>
              <div class="deck-meta">
                <div class="deck-name">${deck.name}</div>
                <div class="deck-desc">${renderMarkup(deck.desc)}</div>
                <div class="deck-dots">
                  ${DATA.DECKS.map((d, i) => `<button type="button" class="deck-dot ${i === deckIdx ? 'active' : ''}" data-didx="${i}" title="${d.name}"></button>`).join('')}
                </div>
              </div>
            </div>
            <button type="button" class="btn-casino btn-dark" id="deck-next" aria-label="다음 덱">›</button>
          </div>

          <div>
            <div class="shop-section-label" style="margin-bottom:8px">스테이크 (난이도 누적)</div>
            <div class="stake-row">
              ${DATA.STAKES.map(st => `
                <button type="button" class="stake-chip ${st.id === stakeId ? 'active' : ''}"
                        data-stake="${st.id}"
                        style="background:${st.color}; border-color:${st.rim}; color:${[4, 5, 6].includes(st.id) ? '#fff' : '#18100a'}"
                        title="${st.name}">
                  ${st.id}
                </button>
              `).join('')}
            </div>
            <div class="stake-info" style="margin-top:10px">
              <strong style="color:${stake.rim}">${stake.name}</strong>
              <span>${renderMarkup(stake.desc)}</span>
            </div>
          </div>

          <div class="setup-footer">
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--brass-300)">
              시드 (선택)
              <input id="setup-seed" class="seed-input" type="text" maxlength="16" placeholder="무작위" value="${seed}" />
            </label>
            <button type="button" class="btn-casino btn-brass" id="setup-start" style="font-size:18px;padding:12px 34px">플레이 시작 ▶</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#setup-back').addEventListener('click', () => {
      sfx('button');
      app.go('title');
    });
    container.querySelector('#deck-prev').addEventListener('click', () => {
      sfx('card_slide');
      deckIdx = (deckIdx - 1 + DATA.DECKS.length) % DATA.DECKS.length;
      paint();
    });
    container.querySelector('#deck-next').addEventListener('click', () => {
      sfx('card_slide');
      deckIdx = (deckIdx + 1) % DATA.DECKS.length;
      paint();
    });
    container.querySelectorAll('[data-didx]').forEach(btn => {
      btn.addEventListener('click', () => {
        sfx('card_select');
        deckIdx = Number(btn.dataset.didx);
        paint();
      });
    });
    container.querySelectorAll('[data-stake]').forEach(btn => {
      btn.addEventListener('click', () => {
        sfx('chip', { pitch: 0.9 + Number(btn.dataset.stake) * 0.1 });
        stakeId = Number(btn.dataset.stake);
        paint();
      });
    });
    container.querySelector('#setup-seed').addEventListener('input', (e) => {
      seed = e.target.value.toUpperCase();
    });
    container.querySelector('#setup-start').addEventListener('click', () => {
      sfx('play');
      app.setup = { deckId: DATA.DECKS[deckIdx].id, stakeId, seed };
      app.startNewRun(app.setup);
    });
  }

  paint();
}
