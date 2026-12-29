/**
 * ROYAL FLUSH — Title Screen
 * Animated embossed brass logo, fanned vintage luxury cards, Continue/New/PvP/Collection/Options.
 */
import { sfx } from '../../audio/index.js';

export function renderTitle(container, app) {
  const hasSave = Boolean(app.hasSave());

  container.innerHTML = `
    <div class="title-screen">
      <div class="title-hero">
        <div class="title-kicker">GRAND CASINO EDITION</div>
        <h1 class="title-logo">ROYAL FLUSH</h1>
        <div class="title-subtitle">로열 플러시 · 덱빌딩 포커 로그라이크</div>
      </div>

      <div class="title-fan" aria-hidden="true">
        <div class="title-fan-card"><img src="./assets/cards/10S.webp" alt="" decoding="async" /></div>
        <div class="title-fan-card"><img src="./assets/cards/JS.webp" alt="" decoding="async" /></div>
        <div class="title-fan-card"><img src="./assets/jokers/triboulet.webp" alt="" decoding="async" /></div>
        <div class="title-fan-card"><img src="./assets/cards/QS.webp" alt="" decoding="async" /></div>
        <div class="title-fan-card"><img src="./assets/cards/AS.webp" alt="" decoding="async" /></div>
      </div>

      <div class="title-actions">
        <div class="title-main-row">
          ${hasSave ? `<button type="button" class="btn-casino btn-emerald" id="btn-continue">이어하기</button>` : ''}
          <button type="button" class="btn-casino btn-brass" id="btn-new-game">새 게임 시작</button>
        </div>
        <button type="button" class="btn-casino btn-royal title-pvp-btn" id="btn-open-pvp">⚔ 온라인 1대1 PvP 대전</button>
        <div class="title-sub-row">
          <button type="button" class="btn-casino btn-dark" id="btn-collection">컬렉션</button>
          <button type="button" class="btn-casino btn-dark" id="btn-options">설정</button>
        </div>
      </div>

      <div class="title-footer">10 덱 · 12 족보 · 84 조커 · 21 보스 · 8 스테이크 · 15 팩 · 독립 Firebase PvP</div>
    </div>
  `;

  container.querySelector('#btn-continue')?.addEventListener('click', () => {
    sfx('button');
    app.continueRun();
  });
  container.querySelector('#btn-new-game').addEventListener('click', () => {
    sfx('button');
    app.go('setup');
  });
  container.querySelector('#btn-open-pvp').addEventListener('click', () => {
    sfx('button');
    app.openPvp();
  });
  container.querySelector('#btn-collection').addEventListener('click', () => {
    sfx('button');
    app.openCollection();
  });
  container.querySelector('#btn-options').addEventListener('click', () => {
    sfx('button');
    app.openOptions();
  });
}
