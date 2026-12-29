/**
 * ROYAL FLUSH — Independent Online 1v1 PvP Overlay UI
 * Lazy-loaded via dynamic import only when user selects PvP.
 * Singleplayer state & `balatro_web_v8_save` are NEVER touched.
 */
import { applyAction, DATA, previewHand, PVP } from '../core/index.js';
import { createCardElement } from '../render/cardView.js';
import { createSparringMatch, pvpClient, resolveSparringShowdown } from './pvp-client.js';
import { formatMult, formatNumber } from '../ui/format.js';
import { renderMarkup } from '../ui/markup.js';
import { sfx } from '../audio/index.js';

let sparSession = null;
let selectedIds = [];
let lastNotice = '';

export async function openPvpOverlay(app) {
  const root = document.getElementById('pvp-root');
  if (!root) return;
  lastNotice = '';
  renderLobby(root, app);

  const conn = await pvpClient.connectOnline();
  if (!conn.ok) {
    lastNotice = 'Firebase 인증은 초기화되었거나 오프라인 상태입니다. Cloud Functions(Blaze 플랜) 배포 전에는 아래 [AI 1대1 실전 스파링]으로 HP 쇼다운과 앤티 2·4·6 증강 7종을 즉시 체험할 수 있습니다.';
  }
  if (!sparSession) renderLobby(root, app);
}

function closePvpOverlay() {
  const root = document.getElementById('pvp-root');
  if (root) root.innerHTML = '';
  pvpClient.stopPresence();
}

function renderLobby(root, app) {
  const isOnline = pvpClient.status === 'ready';
  const savedSession = pvpClient.loadSession();

  root.innerHTML = `
    <div class="pvp-backdrop" id="pvp-bd">
      <div class="pvp-card wood-panel" role="dialog" aria-label="온라인 1대1 PvP 로비">
        <div class="pvp-header">
          <h2 class="pvp-title">⚔ 온라인 1대1 PvP 아레나</h2>
          <button type="button" class="btn-casino btn-dark" id="pvp-close">닫기</button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
          <div class="pvp-status-pill">
            <span class="pvp-dot ${isOnline ? 'online' : ''}"></span>
            <span>${isOnline ? `Firebase 익명 인증 완료 (UID: ${pvpClient.uid.slice(0, 8)}...)` : 'Firebase 연결 확인 / 스파링 준비 완료'}</span>
          </div>
          <span style="font-size:12px;color:var(--brass-300)">싱글플레이 저장(v8·v9)과 100% 독립 작동</span>
        </div>

        <div class="pvp-notice">
          ${lastNotice || '6자리 방 코드 대전, 서버 검증 쇼다운·HP 승패, 앤티 2·4·6 증강 7종, 90초 재접속 유예를 지원합니다. Cloud Functions(Blaze) 미배포 상태에서도 아래 AI 스파링으로 모든 PvP 규칙을 바로 플레이할 수 있습니다.'}
        </div>

        <div class="pvp-grid-2">
          <div class="pvp-box">
            <div class="shop-section-label">온라인 6자리 방 코드 대전</div>
            <input id="pvp-nick" class="pvp-input" maxlength="20" placeholder="닉네임" value="도전자" />
            <button type="button" class="btn-casino btn-brass" id="pvp-create">새 방 만들기 (6자리 코드)</button>
            <div style="display:flex;gap:8px;align-items:center">
              <input id="pvp-code" class="pvp-input pvp-code-input" maxlength="6" placeholder="000000" />
              <button type="button" class="btn-casino btn-chips" id="pvp-join">입장</button>
            </div>
            ${savedSession?.matchId ? `<button type="button" class="btn-casino btn-dark" id="pvp-resume">이전 매치 재접속 (${savedSession.roomCode || ''})</button>` : ''}
          </div>

          <div class="pvp-box">
            <div class="shop-section-label">즉시 체험 · 1대1 실전 AI 스파링</div>
            <p style="margin:0;font-size:13px;line-height:1.48;color:var(--ivory)">
              동일한 PvP 엔진(독립 덱 · HP 100 쇼다운 · 앤티 2/4/6 증강 7종)으로 카지노 AI 딜러와 1대1 승부를 겨룹니다.
            </p>
            <button type="button" class="btn-casino btn-emerald" id="pvp-spar" style="font-size:16px;padding:12px">
              AI 1대1 스파링 시작 ▶
            </button>
            <div style="font-size:11.5px;color:var(--brass-300)">증강 7종: 유리 망치 · 호박색 파편 · 리롤 세금 · 황금 보급품 · 조커 복권 · 블랙마켓 · 보험 증서</div>
          </div>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#pvp-close').addEventListener('click', () => { sfx('button'); closePvpOverlay(); });
  root.querySelector('#pvp-create').addEventListener('click', async () => {
    sfx('button');
    const nick = root.querySelector('#pvp-nick').value.trim() || '플레이어 1';
    const res = await pvpClient.callFn('createRoom', { displayName: nick, deckId: 'red', stakeId: 1 });
    lastNotice = res.ok
      ? `방 생성 완료! 상대에게 방 코드 [${res.roomCode}] 를 공유하세요.`
      : '현재 Cloud Functions 서버가 아직 배포되지 않았습니다 (Spark 무료 플랜). 오른쪽 [AI 1대1 스파링]으로 모든 PvP 규칙을 바로 플레이할 수 있습니다.';
    renderLobby(root, app);
  });
  root.querySelector('#pvp-join').addEventListener('click', async () => {
    sfx('button');
    const code = root.querySelector('#pvp-code').value.trim();
    if (!/^\d{6}$/.test(code)) {
      lastNotice = '6자리 숫자 방 코드를 입력해주세요.';
      return renderLobby(root, app);
    }
    const nick = root.querySelector('#pvp-nick').value.trim() || '플레이어 2';
    const res = await pvpClient.callFn('joinRoom', { roomCode: code, displayName: nick });
    lastNotice = res.ok
      ? `매치(${res.matchId}) 입장 완료!`
      : 'Cloud Functions 서버가 미배포 상태이거나 해당 방이 없습니다. AI 스파링 모드로 즉시 PvP를 체험해보세요.';
    renderLobby(root, app);
  });
  root.querySelector('#pvp-resume')?.addEventListener('click', async () => {
    sfx('button');
    const res = await pvpClient.callFn('resumeMatch', { matchId: savedSession.matchId });
    lastNotice = res.ok ? '재접속 복구 완료!' : '서버가 미배포 상태입니다.';
    renderLobby(root, app);
  });
  root.querySelector('#pvp-spar').addEventListener('click', () => {
    sfx('play');
    const nick = root.querySelector('#pvp-nick').value.trim() || '도전자';
    sparSession = createSparringMatch({ playerName: nick });
    selectedIds = [];
    renderSparringArena(root, app);
  });
}

function renderSparringArena(root, app) {
  const s = sparSession;
  if (!s) return renderLobby(root, app);
  const me = s.me;
  const bot = s.bot;
  const sd = s.lastShowdown;

  // Augment pick overlay when Ante 2 / 4 / 6 starts
  if (me.pvp.augmentPending && !s.finished) {
    root.innerHTML = `
      <div class="pvp-backdrop">
        <div class="pvp-card wood-panel" role="dialog" aria-label="증강 선택">
          <div class="pvp-header">
            <h2 class="pvp-title">✦ 앤티 ${me.ante} 증강 선택 (1/3)</h2>
            <button type="button" class="btn-casino btn-dark" id="pvp-leave">나가기</button>
          </div>
          <div class="pvp-augment-grid">
            ${me.pvp.augmentChoices.map(id => {
              const a = PVP.AUGMENT_MAP[id];
              return `
                <button type="button" class="pvp-augment-card" data-aug="${id}">
                  <div class="pvp-aug-icon">${a.icon}</div>
                  <div class="pvp-aug-name">${a.name}</div>
                  <span class="pvp-aug-kind ${a.kind}">${a.kind === 'attack' ? '공격' : a.kind === 'defense' ? '방어' : '경제'}</span>
                  <div class="pvp-aug-desc">${renderMarkup(a.desc)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
    root.querySelector('#pvp-leave').addEventListener('click', () => { sparSession = null; closePvpOverlay(); });
    root.querySelectorAll('[data-aug]').forEach(btn => {
      btn.addEventListener('click', () => {
        sfx('level_up');
        const res = PVP.applyAugment(s.me, s.bot, btn.dataset.aug);
        if (res.ok) {
          s.me = res.actor;
          s.bot = res.opponent;
          s.me.pvp.augmentPending = false;
          s.me.pvp.augmentChoices = [];
        }
        renderSparringArena(root, app);
      });
    });
    return;
  }

  root.innerHTML = `
    <div class="pvp-backdrop">
      <div class="pvp-card wood-panel" role="dialog" aria-label="PvP 1대1 아레나">
        <div class="pvp-header">
          <h2 class="pvp-title">⚔ 1대1 쇼다운 · ANTE ${me.ante} (${me.blinds[me.blindIndex]?.name || ''})</h2>
          <button type="button" class="btn-casino btn-dark" id="pvp-leave">로비로</button>
        </div>

        <div class="pvp-hud-bar">
          <div class="pvp-fighter">
            <strong>${s.playerName} · HP ${me.pvp.hp}/100</strong>
            <div class="pvp-hp-track"><div class="pvp-hp-fill" style="width:${me.pvp.hp}%"></div></div>
            <span style="font-size:12px;color:#8eeeff">점수: ${formatNumber(me.roundScore)} · 핸드 ${me.handsLeft}</span>
          </div>
          <div class="pvp-vs">VS</div>
          <div class="pvp-fighter right">
            <strong>${s.botName} · HP ${bot.pvp.hp}/100</strong>
            <div class="pvp-hp-track"><div class="pvp-hp-fill opp" style="width:${bot.pvp.hp}%"></div></div>
            <span style="font-size:12px;color:#ff9ba2">목표: ${formatNumber(me.target)}</span>
          </div>
        </div>

        ${sd ? `
          <div class="pvp-notice" style="text-align:center">
            직전 쇼다운 (A${sd.ante}): 나 <strong>${formatNumber(sd.scoreA)}</strong> vs 상대 <strong>${formatNumber(sd.scoreB)}</strong> ·
            ${sd.damage === 0 ? '무승부 (피해 없음)' : `${sd.roundWinnerUid === 'me' ? '승리!' : '피격!'} (${sd.damage} 피해${sd.missedTarget ? ', 목표 미달 ×1.25' : ''})`}
          </div>
        ` : ''}

        ${s.finished ? `
          <div class="pvp-box" style="text-align:center;padding:24px">
            <h3 style="margin:0;font-size:28px;color:${s.winner === 'me' ? '#7ef7bd' : '#ff6b74'}">${s.winner === 'me' ? 'VICTORY · 1대1 승리!' : 'DEFEAT · 패배'}</h3>
            <div style="display:flex;gap:10px;justify-content:center;margin-top:8px">
              <button type="button" class="btn-casino btn-brass" id="pvp-rematch">재대결</button>
              <button type="button" class="btn-casino btn-dark" id="pvp-exit">닫기</button>
            </div>
          </div>
        ` : (() => {
          const pv = selectedIds.length > 0 ? previewHand(me, selectedIds) : null;
          return `
          <div style="text-align:center;min-height:26px">
            ${pv
              ? `<span class="pvp-status-pill" style="font-size:13px">예상 족보: <strong>${pv.name}</strong> · <span class="mk-chips">${formatNumber(pv.chips)}</span> × <span class="mk-mult">${formatMult(pv.mult)}</span></span>`
              : `<span class="phase-sub">최대 5장을 선택해 플레이하거나 버리세요</span>`}
          </div>
          <div class="pvp-hand-strip" id="pvp-hand"></div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
            <button type="button" class="btn-casino btn-chips" id="pvp-play" ${selectedIds.length === 0 ? 'disabled' : ''}>핸드 플레이 (${selectedIds.length})</button>
            <button type="button" class="btn-casino btn-dark" id="pvp-sort-rank" style="min-width:74px;padding:8px 12px;font-size:13px">숫자순</button>
            <button type="button" class="btn-casino btn-dark" id="pvp-sort-suit" style="min-width:74px;padding:8px 12px;font-size:13px">문양순</button>
            <button type="button" class="btn-casino btn-mult" id="pvp-discard" ${selectedIds.length === 0 || me.discardsLeft <= 0 ? 'disabled' : ''}>버리기 (${me.discardsLeft})</button>
            <button type="button" class="btn-casino btn-brass" id="pvp-showdown">라운드 종료 &amp; 쇼다운 ▶</button>
          </div>
        `;
        })()}
      </div>
    </div>
  `;

  root.querySelector('#pvp-leave').addEventListener('click', () => {
    sfx('button');
    sparSession = null;
    renderLobby(root, app);
  });

  if (s.finished) {
    root.querySelector('#pvp-rematch').addEventListener('click', () => {
      sfx('play');
      sparSession = createSparringMatch({ playerName: s.playerName });
      selectedIds = [];
      renderSparringArena(root, app);
    });
    root.querySelector('#pvp-exit').addEventListener('click', () => { sparSession = null; closePvpOverlay(); });
    return;
  }

  const handHost = root.querySelector('#pvp-hand');
  me.hand.forEach(cid => {
    const c = me.cards[cid];
    if (!c) return;
    const el = createCardElement('playing', c, me, { selected: selectedIds.includes(cid) });
    el.addEventListener('click', () => {
      const idx = selectedIds.indexOf(cid);
      if (idx !== -1) { selectedIds.splice(idx, 1); sfx('card_deselect'); }
      else if (selectedIds.length < 5) { selectedIds.push(cid); sfx('card_select'); }
      renderSparringArena(root, app);
    });
    handHost.appendChild(el);
  });

  root.querySelector('#pvp-sort-rank')?.addEventListener('click', () => {
    const res = applyAction(s.me, { type: 'sortHand', by: 'rank' });
    if (!res.error) { s.me = res.state; sfx('card_slide'); }
    renderSparringArena(root, app);
  });

  root.querySelector('#pvp-sort-suit')?.addEventListener('click', () => {
    const res = applyAction(s.me, { type: 'sortHand', by: 'suit' });
    if (!res.error) { s.me = res.state; sfx('card_slide'); }
    renderSparringArena(root, app);
  });

  root.querySelector('#pvp-play').addEventListener('click', () => {
    const res = applyAction(s.me, { type: 'play', cardIds: selectedIds.slice() });
    if (!res.error) {
      sfx('score_total');
      s.me = res.state;
      selectedIds = [];
      if (s.me.phase === 'pvpWaiting') {
        resolveSparringShowdown(s);
        sfx('blind_defeated');
      }
    }
    renderSparringArena(root, app);
  });

  root.querySelector('#pvp-discard').addEventListener('click', () => {
    const res = applyAction(s.me, { type: 'discard', cardIds: selectedIds.slice() });
    if (!res.error) {
      sfx('discard');
      s.me = res.state;
      selectedIds = [];
    }
    renderSparringArena(root, app);
  });

  root.querySelector('#pvp-showdown').addEventListener('click', () => {
    if (s.me.phase === 'playing') {
      const res = applyAction(s.me, { type: 'endRound' });
      if (!res.error) s.me = res.state;
    }
    resolveSparringShowdown(s);
    selectedIds = [];
    sfx('xmult');
    renderSparringArena(root, app);
  });
}
