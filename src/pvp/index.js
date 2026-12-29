/**
 * ROYAL FLUSH — Unified Full-Table Online 1v1 PvP & Smart AI Duel UI
 *
 * Isolation guarantee:
 *   - Lazy-loaded via dynamic import only when user selects PvP.
 *   - Singleplayer state & `balatro_web_v8_save` / `balatro_goat_v9_save` are NEVER touched.
 *   - Both Online RTDB matches and AI Sparring duels render directly on the REAL Balatro
 *     casino table (`runScene.js`), sharing FLIP motion, magnetic drag, WebGL2 swirl,
 *     Shop, Booster Packs, High-Roller Raise, 4 Tactical Hexes & Ante 2/4/6 7 Augments.
 */
import { DATA, getView, PVP } from '../core/index.js';
import { buildTooltipData } from '../render/cardView.js';
import { hideBanner, playEvents, showBanner } from '../render/director.js';
import { formatActionError } from '../main.js';
import {
  applySparringAction, createSparringMatch, pvpClient, summarizeLocalPlayer
} from './pvp-client.js';
import { formatMoney, formatNumber } from '../ui/format.js';
import { escapeHtml, renderMarkup } from '../ui/markup.js';
import { hideTooltip, showTooltip } from '../ui/tooltip.js';
import { sfx } from '../audio/index.js';
import * as fx from '../fx/index.js';

let lobbyDeckId = 'red';
let lobbyDifficulty = 'dealer';
let lobbyNick = '도전자';
let lastNotice = '';
let waitingRoomCode = null;

function getRoot() {
  return document.getElementById('pvp-root');
}

export async function openPvpOverlay(app) {
  const root = getRoot();
  if (!root) return;
  lastNotice = '';
  waitingRoomCode = null;
  renderLobby(root, app);

  const conn = await pvpClient.connectOnline();
  if (!conn.ok) {
    lastNotice = 'Firebase 서버는 Spark 무료 플랜으로 Cloud Functions 배포 전입니다. 오른쪽 [AI 1대1 실전 듀얼]에서 동일한 상점·조커·레이즈·전술 방해·증강 7종 풀 규칙을 바로 플레이할 수 있습니다.';
  }
  if (!app.pvp && !waitingRoomCode && root.querySelector('#pvp-bd')) {
    renderLobby(root, app);
  }
}

function closeLobby() {
  pvpClient.unwatchRoom();
  waitingRoomCode = null;
  const root = getRoot();
  if (root) root.innerHTML = '';
}

function renderLobby(root, app) {
  const isOnline = pvpClient.status === 'ready';
  const savedSession = pvpClient.loadSession();

  if (waitingRoomCode) {
    root.innerHTML = `
      <div class="pvp-backdrop" id="pvp-bd">
        <div class="pvp-card wood-panel" role="dialog" aria-label="PvP 대기방">
          <div class="pvp-header">
            <h2 class="pvp-title">⚔ 온라인 1대1 대기방</h2>
            <button type="button" class="btn-casino btn-dark" id="pvp-wait-cancel">취소</button>
          </div>
          <div class="pvp-box" style="align-items:center;text-align:center;padding:28px 18px">
            <div class="phase-sub">상대방에게 아래 6자리 방 코드를 공유하세요</div>
            <div class="pvp-wait-code">${escapeHtml(waitingRoomCode)}</div>
            <button type="button" class="btn-casino btn-brass" id="pvp-copy-code">코드 복사</button>
            <div class="pvp-status-pill" style="margin-top:8px">
              <span class="pvp-dot"></span>
              <span>상대방 입장 대기 중… (입장 즉시 대결 시작)</span>
            </div>
          </div>
        </div>
      </div>
    `;
    root.querySelector('#pvp-wait-cancel')?.addEventListener('click', () => {
      sfx('button');
      pvpClient.unwatchRoom();
      waitingRoomCode = null;
      renderLobby(root, app);
    });
    root.querySelector('#pvp-copy-code')?.addEventListener('click', async () => {
      sfx('tick');
      try { await navigator.clipboard.writeText(waitingRoomCode); } catch {}
      showBanner(`방 코드 [${waitingRoomCode}] 복사됨!`, 'win', 1000);
    });
    return;
  }

  root.innerHTML = `
    <div class="pvp-backdrop" id="pvp-bd">
      <div class="pvp-card wood-panel" role="dialog" aria-label="온라인 1대1 PvP 로비">
        <div class="pvp-header">
          <h2 class="pvp-title">⚔ 로열 플러시 · 1대1 PvP 아레나</h2>
          <button type="button" class="btn-casino btn-dark" id="pvp-close">닫기</button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
          <div class="pvp-status-pill">
            <span class="pvp-dot ${isOnline ? 'online' : ''}"></span>
            <span>${isOnline ? `Firebase 연결 완료 (UID: ${pvpClient.uid.slice(0, 8)}…)` : '오프라인 / AI 실전 듀얼 준비 완료'}</span>
          </div>
          <span style="font-size:12px;color:var(--brass-300)">싱글플레이 저장(v8·v9)과 100% 독립</span>
        </div>

        <div class="pvp-profile-row">
          <label class="pvp-field">
            <span>닉네임</span>
            <input id="pvp-nick" class="pvp-input" maxlength="20" placeholder="도전자" value="${escapeHtml(lobbyNick)}" />
          </label>
          <div class="pvp-field pvp-deck-field">
            <span>출전 덱 (${DATA.DECK_MAP[lobbyDeckId]?.name || lobbyDeckId})</span>
            <div class="pvp-deck-picker" id="pvp-deck-picker">
              ${DATA.DECKS.map(d => `
                <button type="button" class="pvp-deck-chip ${lobbyDeckId === d.id ? 'active' : ''}" data-deck="${d.id}" title="${escapeHtml(d.desc)}">
                  <span class="pvp-deck-swatch" style="background:${d.color || '#7c2d12'}"></span>
                  <span>${escapeHtml(d.name.replace(' 덱', ''))}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        ${lastNotice ? `<div class="pvp-notice">${escapeHtml(lastNotice)}</div>` : ''}

        <div class="pvp-grid-2">
          <div class="pvp-box">
            <div class="shop-section-label">온라인 6자리 방 코드 대전</div>
            <p style="margin:0;font-size:12.5px;color:rgba(243,234,214,0.78);line-height:1.4">
              서버 검증 쇼다운 · 실시간 HP/조커 정찰 · 90초 재접속 유예 · 기권승 판정
            </p>
            <button type="button" class="btn-casino btn-brass" id="pvp-create">새 방 만들기 (6자리 코드)</button>
            <div style="display:flex;gap:8px;align-items:center">
              <input id="pvp-code" class="pvp-input pvp-code-input" maxlength="6" placeholder="000000" />
              <button type="button" class="btn-casino btn-chips" id="pvp-join">입장</button>
            </div>
            ${savedSession?.matchId ? `<button type="button" class="btn-casino btn-dark" id="pvp-resume">이전 매치 재접속 (${escapeHtml(savedSession.roomCode || '')})</button>` : ''}
          </div>

          <div class="pvp-box pvp-box-featured">
            <div class="shop-section-label">1대1 실전 AI 듀얼 · 풀 덱빌딩</div>
            <div class="pvp-diff-row">
              <button type="button" class="tab-btn ${lobbyDifficulty === 'dealer' ? 'active' : ''}" data-diff="dealer">카지노 딜러</button>
              <button type="button" class="tab-btn ${lobbyDifficulty === 'highroller' ? 'active' : ''}" data-diff="highroller">하이롤러 PRO</button>
            </div>
            <div class="pvp-features-list">
              <span>🔥 <strong>하이 롤러 레이즈</strong> ($3 · 판돈 ×1.5 / ×2)</span>
              <span>👻 <strong>전술 방해 패 4종</strong> (상점 라운드당 1회)</span>
              <span>✦ <strong>앤티 2·4·6 증강 7종</strong> + 풀 상점/부스터 팩</span>
            </div>
            <button type="button" class="btn-casino btn-emerald" id="pvp-spar" style="font-size:16px;padding:12px">
              AI 1대1 실전 듀얼 시작 ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#pvp-nick')?.addEventListener('input', (e) => {
    lobbyNick = e.target.value;
  });
  root.querySelectorAll('[data-deck]').forEach(btn => {
    btn.addEventListener('click', () => {
      sfx('card_select');
      lobbyDeckId = btn.dataset.deck;
      renderLobby(root, app);
    });
  });
  root.querySelectorAll('[data-diff]').forEach(btn => {
    btn.addEventListener('click', () => {
      sfx('tick');
      lobbyDifficulty = btn.dataset.diff;
      renderLobby(root, app);
    });
  });
  root.querySelector('#pvp-close')?.addEventListener('click', () => { sfx('button'); closeLobby(); });

  root.querySelector('#pvp-create')?.addEventListener('click', async () => {
    sfx('button');
    const nick = (root.querySelector('#pvp-nick')?.value || '플레이어 1').trim() || '플레이어 1';
    lobbyNick = nick;
    const res = await pvpClient.callFn('createRoom', { displayName: nick, deckId: lobbyDeckId, stakeId: 1 });
    if (!res.ok) {
      lastNotice = res.error === 'FUNCTIONS_NOT_DEPLOYED'
        ? 'Cloud Functions가 아직 미배포 상태(Spark 무료 플랜)입니다. 오른쪽 [AI 1대1 실전 듀얼]을 이용하거나 Blaze 전환 후 배포해주세요.'
        : `방 생성 실패: ${res.error}`;
      return renderLobby(root, app);
    }
    waitingRoomCode = res.roomCode;
    pvpClient.saveSession({ roomCode: res.roomCode, matchId: null, role: 'host' });
    renderLobby(root, app);
    pvpClient.watchRoom(res.roomCode, async (room) => {
      if (room?.status === 'started' && room.matchId) {
        pvpClient.unwatchRoom();
        waitingRoomCode = null;
        const r = await pvpClient.callFn('resumeMatch', { matchId: room.matchId });
        if (r.ok) {
          pvpClient.saveSession({ roomCode: res.roomCode, matchId: room.matchId, role: 'host' });
          startPvpSession(app, {
            mode: 'online',
            matchId: room.matchId,
            roomCode: res.roomCode,
            publicState: r.publicState,
            privateState: r.privateState,
            lastShowdown: r.lastShowdown || null,
            presence: r.presence || {}
          });
        } else {
          lastNotice = `매치 입장 실패: ${r.error}`;
          renderLobby(root, app);
        }
      }
    });
  });

  root.querySelector('#pvp-join')?.addEventListener('click', async () => {
    sfx('button');
    const code = (root.querySelector('#pvp-code')?.value || '').trim();
    if (!/^\d{6}$/.test(code)) {
      lastNotice = '6자리 숫자 방 코드를 입력해주세요.';
      return renderLobby(root, app);
    }
    const nick = (root.querySelector('#pvp-nick')?.value || '플레이어 2').trim() || '플레이어 2';
    lobbyNick = nick;
    const res = await pvpClient.callFn('joinRoom', { roomCode: code, displayName: nick, deckId: lobbyDeckId });
    if (!res.ok) {
      lastNotice = res.error === 'FUNCTIONS_NOT_DEPLOYED'
        ? 'Cloud Functions가 미배포 상태입니다. AI 실전 듀얼로 즉시 체험하거나 Blaze 배포 후 온라인 매치를 실행해주세요.'
        : `방 입장 실패: ${res.error}`;
      return renderLobby(root, app);
    }
    pvpClient.saveSession({ roomCode: code, matchId: res.matchId, role: 'guest' });
    startPvpSession(app, {
      mode: 'online',
      matchId: res.matchId,
      roomCode: code,
      publicState: res.publicState,
      privateState: res.privateState
    });
  });

  root.querySelector('#pvp-resume')?.addEventListener('click', async () => {
    sfx('button');
    const res = await pvpClient.callFn('resumeMatch', { matchId: savedSession.matchId });
    if (!res.ok) {
      lastNotice = res.error === 'FUNCTIONS_NOT_DEPLOYED'
        ? '서버가 미배포 상태입니다.'
        : `재접속 실패: ${res.error}`;
      return renderLobby(root, app);
    }
    startPvpSession(app, {
      mode: 'online',
      matchId: res.matchId,
      roomCode: savedSession.roomCode || res.publicState?.roomCode,
      publicState: res.publicState,
      privateState: res.privateState,
      lastShowdown: res.lastShowdown || null,
      presence: res.presence || {}
    });
  });

  root.querySelector('#pvp-spar')?.addEventListener('click', () => {
    sfx('play');
    const nick = (root.querySelector('#pvp-nick')?.value || '도전자').trim() || '도전자';
    lobbyNick = nick;
    const session = createSparringMatch({
      playerDeck: lobbyDeckId,
      playerName: nick,
      difficulty: lobbyDifficulty
    });
    startPvpSession(app, { mode: 'sparring', session });
  });
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* Unified Full-Table PvP Controller (Online RTDB & AI Sparring)               */
/* ─────────────────────────────────────────────────────────────────────────── */

export function startPvpSession(app, config) {
  if (app.pvp) {
    try { app.pvp.destroy(); } catch {}
  }
  closeLobby();

  const isOnline = config.mode === 'online';
  let publicState = config.publicState || null;
  let lastShowdown = config.lastShowdown || null;
  let lastShownSdKey = null;
  let presenceMap = config.presence || {};
  let session = config.session || null;
  let disconnectTimer = null;
  let destroyed = false;
  let awaitingShowdownAck = false;

  const myUid = () => (isOnline ? pvpClient.uid : 'me');
  const getOppUid = () => {
    if (!isOnline) return 'bot';
    return (publicState?.playerOrder || []).find(id => id !== myUid()) || null;
  };
  const getMeSummary = () => {
    if (isOnline) return publicState?.players?.[myUid()] || null;
    return summarizeLocalPlayer(session.me, session.playerName, 'me');
  };
  const getOppSummary = () => {
    if (isOnline) {
      const oid = getOppUid();
      return oid ? (publicState?.players?.[oid] || null) : null;
    }
    return summarizeLocalPlayer(session.bot, session.botName, 'bot');
  };
  const getStakes = () => {
    if (isOnline) return publicState?.roundStakes || PVP.createRoundStakes();
    return session.roundStakes || PVP.createRoundStakes();
  };
  const getMatchFinished = () => {
    if (isOnline) return publicState?.status === 'finished';
    return Boolean(session?.finished);
  };
  const getWinnerUid = () => (isOnline ? publicState?.winnerUid : session?.winner);

  const sdKeyOf = (sd) => sd ? `${sd.ante}-${sd.blindIndex}-${sd.scoreA}-${sd.scoreB}-${sd.resolvedAt || ''}` : null;

  const getDisconnectSeconds = () => {
    if (!isOnline) return 0;
    const oid = getOppUid();
    const p = oid ? presenceMap[oid] : null;
    if (!p || p.online === true) return 0;
    const serverNow = Date.now() + (pvpClient.serverTimeOffsetMs || 0);
    return Math.max(0, Math.floor((serverNow - (Number(p.lastSeen) || serverNow)) / 1000));
  };

  const syncTable = (motionHints = null) => {
    if (destroyed) return;
    const curState = isOnline ? app.state : session.me;
    if (!curState) return;
    app.state = curState;
    app.view = getView(curState);
    app.syncForcedSelection();
    app.syncAtmosphere();
    app.render(motionHints);

    if (awaitingShowdownAck || getMatchFinished()) return;
    if (curState.pvp?.augmentPending && !getRoot()?.querySelector('#pvp-aug-bd')) {
      ctrl.openAugmentOverlay();
    }
  };

  const ctrl = {
    mode: config.mode,
    matchId: config.matchId || null,

    renderActionButtons() {
      const stakes = getStakes();
      const raisedByMe = Array.isArray(stakes.raisedBy) && stakes.raisedBy.includes(myUid());
      const maxed = (stakes.level || 0) >= 2;
      const canRaise = !raisedByMe && !maxed && (app.state?.money || 0) >= PVP.RAISE_COST && !app.busy;
      const raiseLabel = maxed
        ? `올인 ×${stakes.mult}`
        : raisedByMe
          ? `레이즈 ×${stakes.mult}`
          : `레이즈 $${PVP.RAISE_COST}`;
      return `
        <button type="button" class="btn-casino btn-brass btn-pvp-raise" id="btn-pvp-raise" ${canRaise ? '' : 'disabled'} title="판돈 배율 +0.5배 & 승리 상금 +$5">
          🔥 ${raiseLabel}
        </button>
        <button type="button" class="btn-casino btn-royal btn-pvp-end" id="btn-pvp-end-round" ${app.busy ? 'disabled' : ''} title="현재 점수로 라운드를 조기 마감하고 쇼다운">
          쇼다운 ▶
        </button>
      `;
    },

    bindActionButtons(container) {
      container.querySelector('#btn-pvp-raise')?.addEventListener('click', () => {
        sfx('coin_shower');
        app.dispatch({ type: 'pvpRaise' });
      });
      container.querySelector('#btn-pvp-end-round')?.addEventListener('click', () => {
        sfx('play');
        app.dispatch({ type: 'endRound' });
      });
    },

    renderHud(hostEl) {
      const me = getMeSummary();
      const opp = getOppSummary();
      const stakes = getStakes();
      const blind = app.state?.blinds?.[app.state?.blindIndex];
      const offSec = getDisconnectSeconds();
      const oppOnline = !isOnline || offSec === 0;

      const myHexPills = (me?.activeHexes || []).map(hid => {
        const h = PVP.HEX_MAP[hid];
        return h ? `<span class="pvp-mini-pill hex">${h.icon} ${h.name}</span>` : '';
      }).join('');
      const myBuffPills = [
        me?.selfBounty ? `<span class="pvp-mini-pill bounty">👑 현상금 +$10</span>` : '',
        (me?.insuranceCharges || 0) > 0 ? `<span class="pvp-mini-pill def">🛡️ 보험 ×${me.insuranceCharges}</span>` : '',
        me?.freeJoker ? `<span class="pvp-mini-pill buff">🕶️ 무료 조커</span>` : '',
        (me?.rerollTax || 0) > 0 ? `<span class="pvp-mini-pill hex">💸 리롤 +$${me.rerollTax}</span>` : ''
      ].join('');

      const oppStatus = opp?.phase === 'pvpWaiting'
        ? '쇼다운 대기 ✓'
        : opp?.phase === 'shop'
          ? '상점 정비 중'
          : `핸드 ${opp?.handsLeft ?? 0}`;

      hostEl.innerHTML = `
        <div class="pvp-duel-bar">
          <div class="pvp-side me">
            <div class="pvp-side-top">
              <strong>${escapeHtml(me?.displayName || '나')}</strong>
              <span class="pvp-hp-num">${me?.hp ?? 100}/100 HP</span>
            </div>
            <div class="pvp-hp-track"><div class="pvp-hp-fill" style="width:${Math.max(0, Math.min(100, me?.hp ?? 100))}%"></div></div>
            <div class="pvp-pills-row">
              <span class="pvp-mini-pill score">점수 ${formatNumber(me?.roundScore || 0)}</span>
              ${myBuffPills}${myHexPills}
            </div>
          </div>

          <div class="pvp-center-col">
            <div class="pvp-stakes-badge ${stakes.level > 0 ? 'hot' : ''}">
              <span>${stakes.level > 0 ? `🔥 판돈 ×${stakes.mult}` : '판돈 ×1'}</span>
              ${stakes.pot > 0 ? `<strong style="color:#fff4b8">+$${stakes.pot}</strong>` : ''}
            </div>
            <div class="pvp-center-meta">
              A${app.state?.ante || 1} · ${blind?.name || ''}
              ${isOnline ? (oppOnline ? ' · <span style="color:#86efac">● 상대 접속</span>' : ` · <span style="color:#fca5a5">오프라인 ${offSec}s/90s</span>`) : ''}
            </div>
            ${isOnline && offSec >= 90 && !getMatchFinished()
              ? `<button type="button" class="btn-casino btn-brass" id="pvp-claim-timeout" style="min-height:24px;padding:2px 8px;font-size:10px">기권승 청구</button>`
              : ''}
          </div>

          <div class="pvp-side opp">
            <div class="pvp-side-top">
              <span class="pvp-hp-num opp">${opp?.hp ?? 100}/100 HP</span>
              <strong>${escapeHtml(opp?.displayName || '상대')}</strong>
            </div>
            <div class="pvp-hp-track"><div class="pvp-hp-fill opp" style="width:${Math.max(0, Math.min(100, opp?.hp ?? 100))}%"></div></div>
            <div class="pvp-pills-row right">
              <span class="pvp-mini-pill opp">${oppStatus} · ${formatNumber(opp?.roundScore || 0)}</span>
              <span class="pvp-opp-jokers" id="pvp-opp-jokers"></span>
            </div>
          </div>
        </div>
      `;

      // Hoverable opponent joker scout badges
      const jHost = hostEl.querySelector('#pvp-opp-jokers');
      if (jHost) {
        const oppJokers = opp?.jokers || [];
        if (oppJokers.length === 0) {
          jHost.innerHTML = `<span class="pvp-mini-pill muted">조커 0</span>`;
        } else {
          oppJokers.forEach(j => {
            const def = DATA.JOKER_MAP[j.id];
            const chip = document.createElement('span');
            chip.className = `pvp-joker-chip ${j.disabled ? 'disabled' : ''} ${j.edition ? `ed-${j.edition}` : ''}`;
            chip.textContent = (def?.name || j.id).slice(0, 3);
            chip.addEventListener('pointerenter', () => {
              showTooltip(buildTooltipData('joker', j, null), chip);
            });
            chip.addEventListener('pointerleave', () => hideTooltip());
            jHost.appendChild(chip);
          });
        }
      }

      hostEl.querySelector('#pvp-claim-timeout')?.addEventListener('click', async () => {
        const oid = getOppUid();
        if (!oid) return;
        const res = await pvpClient.claimTimeout(ctrl.matchId, oid);
        if (!res.ok) showBanner(formatActionError(res.error), 'boss', 1100);
        else showBanner('상대 연결 끊김 기권승 처리 완료!', 'win', 1500);
      });
    },

    renderShopHexes(hostEl) {
      const me = app.state;
      const sent = Boolean(me?.flags?.pvpHexSentThisShop);
      const augBlocked = Boolean(me?.pvp?.augmentPending);
      const incoming = getMeSummary()?.incomingHexes || [];

      hostEl.innerHTML = `
        <div class="pvp-hex-bar">
          <div class="pvp-hex-head">
            <span class="shop-section-label">⚔ 전술 방해 &amp; 현상금 (상점당 1회)</span>
            <span style="font-size:11.5px;color:${incoming.length ? '#fca5a5' : 'var(--brass-300)'}">
              ${incoming.length
                ? `경고! 상대 방해 예정: ${incoming.map(id => PVP.HEX_MAP[id]?.name || id).join(', ')}`
                : (sent ? '이번 상점 전송 완료 ✓' : '다음 블라인드에 상대 견제 가능')}
            </span>
          </div>
          <div class="pvp-hex-grid">
            ${PVP.HEX_DEFS.map(h => {
              const canBuy = !sent && !augBlocked && (me?.money || 0) >= h.cost;
              return `
                <button type="button" class="pvp-hex-btn ${sent ? 'spent' : ''}" data-hex="${h.id}" ${canBuy ? '' : 'disabled'}>
                  <div class="pvp-hex-top">
                    <span class="pvp-hex-icon">${h.icon}</span>
                    <strong>${h.name}</strong>
                    <span class="pvp-hex-cost">${formatMoney(h.cost)}</span>
                  </div>
                  <div class="pvp-hex-desc">${renderMarkup(h.desc)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;

      hostEl.querySelectorAll('[data-hex]').forEach(btn => {
        btn.addEventListener('click', () => {
          sfx('tag');
          app.dispatch({ type: 'buyHex', hexId: btn.dataset.hex });
        });
      });
    },

    renderWaitingPanel(hostEl) {
      const me = getMeSummary();
      const opp = getOppSummary();
      const offSec = getDisconnectSeconds();
      hostEl.innerHTML = `
        <div class="cashout-card" style="text-align:center">
          <div class="phase-header" style="justify-content:center;flex-direction:column;gap:4px">
            <h3 class="phase-title">쇼다운 대기 중…</h3>
            <div class="phase-sub">내 최종 점수 확정! 상대의 라운드 종료를 기다립니다.</div>
          </div>
          <div class="pvp-wait-vs">
            <div>
              <div class="stat-k">${escapeHtml(me?.displayName || '나')}</div>
              <div class="stat-v gold" style="font-size:28px">${formatNumber(me?.roundScore || 0)}</div>
            </div>
            <div class="pvp-vs">VS</div>
            <div>
              <div class="stat-k">${escapeHtml(opp?.displayName || '상대')}</div>
              <div class="stat-v red" style="font-size:28px">${formatNumber(opp?.roundScore || 0)}</div>
            </div>
          </div>
          ${isOnline && offSec > 0
            ? `<div class="pvp-notice">상대가 오프라인 상태입니다 (${offSec}s / 90s 후 기권승 가능)</div>`
            : `<div class="pvp-status-pill" style="margin:0 auto"><span class="pvp-dot"></span><span>상대 플레이 진행 중…</span></div>`}
        </div>
      `;
    },

    openAugmentOverlay() {
      const root = getRoot();
      const st = app.state;
      if (!root || !st?.pvp?.augmentPending || getMatchFinished()) return;
      const choices = st.pvp.augmentChoices || [];

      root.innerHTML = `
        <div class="pvp-backdrop" id="pvp-aug-bd">
          <div class="pvp-card wood-panel" role="dialog" aria-label="증강 선택">
            <div class="pvp-header">
              <h2 class="pvp-title">✦ 앤티 ${st.ante} 증강 드래프트</h2>
              <span class="pvp-status-pill">3장 중 1장 선택</span>
            </div>
            <div class="pvp-augment-grid">
              ${choices.map(id => {
                const a = PVP.AUGMENT_MAP[id];
                if (!a) return '';
                const kindLabel = a.kind === 'attack' ? '공격' : a.kind === 'defense' ? '방어' : '경제';
                return `
                  <button type="button" class="pvp-augment-card" data-aug="${id}">
                    <div class="pvp-aug-icon">${a.icon}</div>
                    <div class="pvp-aug-name">${a.name}</div>
                    <span class="pvp-aug-kind ${a.kind}">${kindLabel}</span>
                    <div class="pvp-aug-desc">${renderMarkup(a.desc)}</div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll('[data-aug]').forEach(btn => {
        btn.addEventListener('click', () => {
          sfx('level_up');
          root.innerHTML = '';
          app.dispatch({ type: 'pickAugment', augmentId: btn.dataset.aug });
        });
      });
    },

    openShowdownOverlay(sd) {
      const root = getRoot();
      if (!root || !sd) return;
      const key = sdKeyOf(sd);
      if (key && key === lastShownSdKey && !sd.matchOver) return;
      lastShownSdKey = key;
      awaitingShowdownAck = true;
      hideBanner();

      const uid = myUid();
      const oid = getOppUid();
      const me = getMeSummary();
      const opp = getOppSummary();
      const amFirst = isOnline ? (publicState?.playerOrder?.[0] === uid) : true;
      const myScore = amFirst ? sd.scoreA : sd.scoreB;
      const oppScore = amFirst ? sd.scoreB : sd.scoreA;
      const myHpAfter = sd.hpAfter?.[uid] ?? me?.hp ?? 0;
      const oppHpAfter = sd.hpAfter?.[oid] ?? opp?.hp ?? 0;
      const wonRound = sd.roundWinnerUid === uid;
      const isTie = !sd.roundWinnerUid;
      const matchOver = Boolean(sd.matchOver);
      const wonMatch = sd.matchWinnerUid === uid;

      if (wonRound) {
        sfx('blind_defeated');
        fx.burst(window.innerWidth * 0.5, window.innerHeight * 0.4, 'confetti', 48);
      } else if (!isTie) {
        sfx('xmult');
        fx.shake(0.55);
      }

      const logsHtml = (!isOnline && session?.botLogs?.length)
        ? `<div class="pvp-notice" style="font-size:12px">${session.botLogs.map(l => escapeHtml(l)).join(' · ')}</div>`
        : '';

      const formulaTags = [
        `기본 ${sd.base ?? '-'}`,
        `격차 ×${Number(sd.ratioMult || 1).toFixed(2)}`,
        sd.stakesMult > 1 ? `🔥 판돈 ×${sd.stakesMult}` : '',
        sd.missedTarget ? '목표 미달 ×1.25' : ''
      ].filter(Boolean).map(t => `<span class="tt-tag">${t}</span>`).join('');

      root.innerHTML = `
        <div class="pvp-backdrop" id="pvp-sd-bd">
          <div class="pvp-card pvp-clash-card wood-panel" role="dialog" aria-label="쇼다운 결과">
            <div class="pvp-header" style="justify-content:center;flex-direction:column;gap:4px">
              <div class="phase-sub">ANTE ${sd.ante} · ${sd.blindType?.toUpperCase() || ''} SHOWDOWN</div>
              <h2 class="pvp-title" style="color:${matchOver ? (wonMatch ? '#7ef7bd' : '#ff6b74') : (wonRound ? '#7ef7bd' : isTie ? '#f6cf65' : '#ff6b74')}">
                ${matchOver
                  ? (wonMatch ? '🏆 VICTORY · 최종 승리!' : sd.endReason === 'double_ko' ? 'DOUBLE KO · 무승부' : '💀 DEFEAT · 패배')
                  : (wonRound ? '⚔ 라운드 승리!' : isTie ? '무승부 · 피해 없음' : '💥 피격!')}
              </h2>
            </div>

            <div class="pvp-clash-scores">
              <div class="pvp-clash-side">
                <div class="stat-k">${escapeHtml(me?.displayName || '나')}</div>
                <div class="pvp-clash-num me">${formatNumber(myScore)}</div>
                <div class="pvp-hp-track"><div class="pvp-hp-fill" style="width:${Math.max(0, Math.min(100, myHpAfter))}%"></div></div>
                <div class="stat-k">HP ${myHpAfter}/100</div>
              </div>
              <div class="pvp-vs" style="font-size:28px">VS</div>
              <div class="pvp-clash-side">
                <div class="stat-k">${escapeHtml(opp?.displayName || '상대')}</div>
                <div class="pvp-clash-num opp">${formatNumber(oppScore)}</div>
                <div class="pvp-hp-track"><div class="pvp-hp-fill opp" style="width:${Math.max(0, Math.min(100, oppHpAfter))}%"></div></div>
                <div class="stat-k">HP ${oppHpAfter}/100</div>
              </div>
            </div>

            ${sd.damage > 0 ? `
              <div class="pvp-formula-box">
                <div>피해량: <strong style="color:#ff8088;font-size:22px">${sd.damage} DMG</strong></div>
                <div class="pvp-pills-row" style="justify-content:center">${formulaTags}</div>
              </div>
            ` : ''}

            ${wonRound && ((sd.potAwarded || 0) > 0 || (sd.bountyAwarded || 0) > 0) ? `
              <div class="pvp-notice" style="text-align:center">
                ${sd.potAwarded > 0 ? `판돈 상금 <strong>+${formatMoney(sd.potAwarded)}</strong> ` : ''}
                ${sd.bountyAwarded > 0 ? `현상금 보너스 <strong>+${formatMoney(sd.bountyAwarded)}</strong>` : ''}
              </div>
            ` : ''}

            ${logsHtml}

            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
              ${matchOver ? `
                ${!isOnline ? `<button type="button" class="btn-casino btn-emerald" id="pvp-sd-rematch">재대결</button>` : ''}
                <button type="button" class="btn-casino btn-brass" id="pvp-sd-exit">타이틀로</button>
              ` : `
                <button type="button" class="btn-casino btn-brass" id="pvp-sd-next" style="font-size:17px;padding:12px 26px">
                  ${app.state?.pvp?.augmentPending ? '앤티 증강 선택하기 →' : '상점 정비로 이동 →'}
                </button>
              `}
            </div>
          </div>
        </div>
      `;

      root.querySelector('#pvp-sd-next')?.addEventListener('click', () => {
        sfx('coin_shower');
        hideBanner();
        awaitingShowdownAck = false;
        root.innerHTML = '';
        syncTable({ deal: false });
      });
      root.querySelector('#pvp-sd-rematch')?.addEventListener('click', () => {
        sfx('play');
        const nextSess = createSparringMatch({
          playerDeck: session?.me?.deckId || lobbyDeckId,
          playerName: session?.playerName || lobbyNick,
          difficulty: session?.difficulty || lobbyDifficulty
        });
        startPvpSession(app, { mode: 'sparring', session: nextSess });
      });
      root.querySelector('#pvp-sd-exit')?.addEventListener('click', () => {
        sfx('button');
        app.exitPvp();
      });
    },

    async dispatchAction(action) {
      if (app.busy) return { error: 'BUSY' };
      const prevState = app.state;
      const hint = { ...(app.motionHint || {}) };
      app.motionHint = null;
      if (action.type === 'discard') hint.discard = action.cardIds?.slice() || [];
      else if (action.type === 'play') hint.played = action.cardIds?.slice() || [];
      else if (action.type === 'sortHand' || action.type === 'reorderHand' || action.type === 'reorderJokers') hint.deal = false;

      app.busy = true;
      try {
        if (action.type === 'play' && prevState) {
          await app.animatePlayedCards(prevState, action.cardIds || []);
        }

        let res;
        if (isOnline) {
          res = await pvpClient.submitOnlineAction(ctrl.matchId, action);
        } else {
          res = applySparringAction(session, action);
        }

        if (!res.ok) {
          sfx('error');
          showBanner(formatActionError(res.error), 'boss', 1100);
          app.busy = false;
          if (action.type === 'play') app.render({ deal: false });
          return res;
        }

        if (isOnline && res.publicState) publicState = res.publicState;
        if (res.events?.length) {
          const hookDiscards = [];
          for (const ev of res.events) {
            if (ev.t === 'discard' && Array.isArray(ev.cardIds)) hookDiscards.push(...ev.cardIds);
          }
          if (hookDiscards.length) hint.discard = hookDiscards;
          await playEvents(res.events, { speed: app.options.speed, refs: app.hudRefs });
        }

        if (res.privateState) {
          app.state = res.privateState;
          if (app.state.phase !== 'pack') app._openedPackSig = null;
        } else if (!isOnline) {
          app.state = session.me;
        }

        app.view = getView(app.state);
        app.selectedIds = [];
        app.selectedJokerUid = null;
        app.syncForcedSelection();
        app.syncAtmosphere();
        app.busy = false;
        app.render(hint);

        if (res.showdown) {
          lastShowdown = res.showdown;
          ctrl.openShowdownOverlay(res.showdown);
        } else if (!awaitingShowdownAck && app.state?.pvp?.augmentPending && !getMatchFinished()) {
          ctrl.openAugmentOverlay();
        }
        return res;
      } finally {
        app.busy = false;
      }
    },

    destroy() {
      destroyed = true;
      clearInterval(disconnectTimer);
      disconnectTimer = null;
      if (isOnline) pvpClient.unsubscribeMatch();
      pvpClient.unwatchRoom();
      const root = getRoot();
      if (root) root.innerHTML = '';
    }
  };

  // Attach controller & boot onto the real full-table run scene
  app.pvp = ctrl;
  app.state = isOnline ? config.privateState : session.me;
  app.view = getView(app.state);
  app.selectedIds = [];
  app.selectedJokerUid = null;
  app._openedPackSig = null;
  app.go('run');

  // Wire real-time RTDB subscriptions for online matches
  if (isOnline && ctrl.matchId) {
    pvpClient.subscribeMatch(ctrl.matchId, {
      onPublic(pub) {
        if (destroyed || !pub) return;
        publicState = pub;
        const hudHost = document.getElementById('pvp-hud-host');
        if (hudHost && !app.busy) ctrl.renderHud(hudHost);
        if (app.state?.phase === 'playing' && !app.busy) {
          const raiseBtn = document.getElementById('btn-pvp-raise');
          if (raiseBtn) {
            const stakes = getStakes();
            const raisedByMe = Array.isArray(stakes.raisedBy) && stakes.raisedBy.includes(myUid());
            const maxed = (stakes.level || 0) >= 2;
            raiseBtn.disabled = raisedByMe || maxed || (app.state?.money || 0) < PVP.RAISE_COST;
            raiseBtn.textContent = `🔥 ${maxed ? `올인 ×${stakes.mult}` : raisedByMe ? `레이즈 ×${stakes.mult}` : `레이즈 $${PVP.RAISE_COST}`}`;
          }
        }
        if (pub.status === 'finished' && pub.endReason === 'disconnect_forfeit' && !awaitingShowdownAck) {
          showBanner(pub.winnerUid === myUid() ? '상대 기권승! 승리!' : '연결 시간 초과 패배', pub.winnerUid === myUid() ? 'win' : 'boss', 2200);
        }
      },
      onPrivate(priv) {
        if (destroyed || !priv || app.busy) return;
        // Sync when phase/round jumps or opponent attacks/hexes/insurance alter money/jokers/hexes
        const changed =
          priv.phase !== app.state?.phase ||
          priv.ante !== app.state?.ante ||
          priv.blindIndex !== app.state?.blindIndex ||
          priv.roundScore !== app.state?.roundScore ||
          priv.money !== app.state?.money ||
          (priv.jokers?.length || 0) !== (app.state?.jokers?.length || 0) ||
          (priv.flags?.pvpIncomingHexes?.length || 0) !== (app.state?.flags?.pvpIncomingHexes?.length || 0);
        if (changed) {
          app.state = priv;
          syncTable({ deal: false });
        }
      },
      onShowdown(sd) {
        if (destroyed || !sd) return;
        const key = sdKeyOf(sd);
        if (key !== lastShownSdKey && !app.busy) {
          lastShowdown = sd;
          ctrl.openShowdownOverlay(sd);
        }
      },
      onPresence(pres) {
        if (destroyed) return;
        presenceMap = pres || {};
        const hudHost = document.getElementById('pvp-hud-host');
        if (hudHost && !app.busy) ctrl.renderHud(hudHost);
      }
    });

    disconnectTimer = setInterval(() => {
      if (destroyed || app.busy) return;
      if (getDisconnectSeconds() > 0) {
        const hudHost = document.getElementById('pvp-hud-host');
        if (hudHost) ctrl.renderHud(hudHost);
      }
    }, 1000);
  }

  if (lastShowdown && getMatchFinished()) {
    ctrl.openShowdownOverlay(lastShowdown);
  } else if (app.state?.pvp?.augmentPending) {
    ctrl.openAugmentOverlay();
  }

  return ctrl;
}
