/**
 * ROYAL FLUSH — Application Bootstrap & Screen Controller
 *
 * SAVE KEY INVARIANTS:
 *   Singleplayer v9 run:     localStorage['balatro_goat_v9_save']
 *   Singleplayer v9 options: localStorage['balatro_goat_v9_options']
 *   PvP session reconnect:   localStorage['balatro_goat_pvp_session']
 *   NEVER reads, writes, or deletes legacy `balatro_web_v8_save`.
 */
import { applyAction, constants, DATA, deserializeRun, getView, newRun, serializeRun } from './core/index.js';
import * as fx from './fx/index.js';
import * as audio from './audio/index.js';
import { loadArtManifest } from './render/cardArt.js';
import { createCardElement } from './render/cardView.js';
import { initCardSprings } from './render/spring.js';
import { captureMotion, flipChildren, playMotion, rectOf, setMotionSpeed, springFrom, waitMs } from './render/motion.js';
import { playEvents, showBanner, hideBanner } from './render/director.js';
import { renderTitle } from './ui/screens/title.js';
import { renderSetup } from './ui/screens/setup.js';
import { layoutHandFan, renderRunScene, syncSelectionUI } from './ui/runScene.js';
import {
  closeModal, openCollectionModal, openGameOverModal, openOptionsModal, openRunInfoModal
} from './ui/panels/modals.js';

const SAVE_KEY = constants.SAVE_KEY;       // 'balatro_goat_v9_save'
const OPTS_KEY = constants.OPTIONS_KEY;    // 'balatro_goat_v9_options'

export const ERROR_LABELS = {
  NO_SLOT: '슬롯이 가득 찼습니다',
  NOT_ENOUGH_MONEY: '자금이 부족합니다',
  AUGMENT_REQUIRED: '앤티 증강을 먼저 선택하세요',
  MUST_PLAY_FORCED_CARD: '고정 카드를 포함해야 합니다',
  ALREADY_RAISED: '이미 이번 라운드에 레이즈했습니다',
  MAX_RAISE_REACHED: '이미 최대 판돈(×2)입니다',
  HEX_ALREADY_SENT: '이번 상점에서 이미 전술 방해를 보냈습니다',
  NO_VALID_JOKER: '적용 가능한 조커가 없습니다',
  NO_LAST_CONSUMABLE: '복제할 직전 소모품이 없습니다',
  NO_HAND_CARDS: '손패 카드가 없습니다',
  NO_HANDS: '남은 핸드가 없습니다',
  NO_DISCARDS: '남은 버리기가 없습니다',
  ETERNAL_CANNOT_SELL: '영원 조커는 판매할 수 없습니다',
  BAD_PHASE: '지금은 사용할 수 없는 단계입니다'
};

export function formatActionError(code) {
  return ERROR_LABELS[code] || `실행 불가: ${code}`;
}

const defaultOptions = {
  master: 0.72,
  music: 0.42,
  sfx: 0.85,
  speed: 1,
  shake: true,
  crt: true,
  suits4: false
};

const app = {
  screen: 'title', // title | setup | run
  _renderedScreen: null,
  _openedPackSig: null,
  state: null,
  view: null,
  selectedIds: [],
  selectedJokerUid: null,
  motionHint: null,
  busy: false,
  hudRefs: {},
  setup: { deckId: 'red', stakeId: 1, seed: '' },
  options: { ...defaultOptions },
  pvpModule: null,
  pvp: null,

  loadOptions() {
    try {
      const raw = localStorage.getItem(OPTS_KEY);
      if (raw) Object.assign(this.options, JSON.parse(raw));
    } catch {}
    this.applyOptions();
  },

  updateOptions(patch) {
    Object.assign(this.options, patch);
    try { localStorage.setItem(OPTS_KEY, JSON.stringify(this.options)); } catch {}
    this.applyOptions();
  },

  applyOptions() {
    audio.setVolumes({ master: this.options.master, music: this.options.music, sfx: this.options.sfx });
    fx.setShakeEnabled(Boolean(this.options.shake));
    fx.setCRT(Boolean(this.options.crt));
    setMotionSpeed(this.options.speed);
    document.body.classList.toggle('suits-4color', Boolean(this.options.suits4));
  },

  hasSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return Boolean(raw && deserializeRun(raw));
    } catch {
      return false;
    }
  },

  saveGame() {
    if (!this.state || this.state.mode !== 'single' || this.pvp) return;
    try {
      localStorage.setItem(SAVE_KEY, serializeRun(this.state));
    } catch {}
  },

  clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    this.state = null;
    this.view = null;
    this.selectedIds = [];
  },

  continueRun() {
    try {
      const s = deserializeRun(localStorage.getItem(SAVE_KEY));
      if (!s) return this.go('setup');
      this.pvp = null;
      this.state = s;
      this.view = getView(s);
      this.selectedIds = [];
      this._openedPackSig = null;
      this.syncForcedSelection();
      this.go('run');
    } catch {
      this.go('setup');
    }
  },

  startNewRun(opts) {
    this.pvp = null;
    this.state = newRun({ ...opts, mode: 'single' });
    this.view = getView(this.state);
    this.selectedIds = [];
    this._openedPackSig = null;
    this.saveGame();
    this.go('run');
  },

  exitPvp() {
    if (this.pvp) {
      try { this.pvp.destroy(); } catch {}
      this.pvp = null;
    }
    this.state = null;
    this.view = null;
    this.selectedIds = [];
    this.selectedJokerUid = null;
    this.motionHint = null;
    this._openedPackSig = null;
    this.go('title');
  },

  syncAtmosphere() {
    if (this.screen === 'title' || this.screen === 'setup') {
      fx.setBackground('menu');
      audio.playMusic('menu');
      return;
    }
    if (!this.state) return;
    if (this.pvp) {
      const blind = this.state.blinds?.[this.state.blindIndex];
      if (this.state.phase === 'shop' || this.state.phase === 'pack') {
        fx.setBackground('shop');
        audio.playMusic('shop');
        audio.setMusicIntensity(0.35);
      } else if (blind?.type === 'boss') {
        fx.setBackground({ a: '#8e1828', b: '#1e0b16' }, { speed: 1.3 });
        audio.playMusic('boss');
        audio.setMusicIntensity(0.82);
      } else {
        fx.setBackground('pvp');
        audio.playMusic('pvp');
        audio.setMusicIntensity(0.65);
      }
      return;
    }
    if (this.state.phase === 'shop' || this.state.phase === 'pack') {
      fx.setBackground('shop');
      audio.playMusic('shop');
      audio.setMusicIntensity(0.28);
    } else if (this.state.phase === 'gameOver') {
      fx.setBackground('gameover');
    } else if (this.state.phase === 'victory') {
      fx.setBackground('victory');
    } else {
      const blind = this.state.blinds?.[this.state.blindIndex];
      if (blind?.type === 'boss') {
        const bDef = DATA.BOSS_MAP[blind.bossId];
        fx.setBackground({ a: bDef?.color || '#8e1828', b: '#1e0b16' }, { speed: 1.25 });
        audio.playMusic('boss');
        audio.setMusicIntensity(0.75);
      } else if (blind?.type === 'big') {
        fx.setBackground('big');
        audio.playMusic('run');
        audio.setMusicIntensity(0.5);
      } else {
        fx.setBackground('small');
        audio.playMusic('run');
        audio.setMusicIntensity(0.35);
      }
    }
  },

  syncForcedSelection() {
    const forced = this.state?.phase === 'playing' ? this.state.bossState?.forcedCardId : null;
    if (forced && this.state.hand.includes(forced) && !this.selectedIds.includes(forced)) {
      this.selectedIds = [forced, ...this.selectedIds].slice(0, 5);
    }
  },

  toggleSelectCard(cid) {
    const idx = this.selectedIds.indexOf(cid);
    const forced = this.state?.phase === 'playing' ? this.state.bossState?.forcedCardId : null;
    if (idx !== -1) {
      if (cid === forced) {
        audio.sfx('error');
        showBanner('청람의 종: 고정 카드는 해제 불가!', 'boss', 900);
        return;
      }
      this.selectedIds.splice(idx, 1);
      audio.sfx('card_deselect');
      syncSelectionUI(this, { deselectedId: cid });
    } else {
      if (this.selectedIds.length >= 5) {
        audio.sfx('error');
        return;
      }
      this.selectedIds.push(cid);
      audio.sfx('card_select', { pitch: 0.92 + this.selectedIds.length * 0.08 });
      syncSelectionUI(this, { selectedId: cid });
    }
  },

  async playSelected() {
    if (this.busy || !this.state || this.state.phase !== 'playing' || this.selectedIds.length === 0) return;
    await this.dispatch({ type: 'play', cardIds: this.selectedIds.slice() });
  },

  async discardSelected() {
    if (this.busy || !this.state || this.state.phase !== 'playing' || this.selectedIds.length === 0) return;
    await this.dispatch({ type: 'discard', cardIds: this.selectedIds.slice() });
  },

  async animatePlayedCards(prevState, cardIds) {
    const handRow = document.getElementById('hand-row');
    const playRow = document.getElementById('play-cards-row');
    const hintEl = document.getElementById('play-hint');
    if (hintEl) hintEl.textContent = '';

    const origins = new Map();
    for (const cid of cardIds) {
      const handCard = handRow?.querySelector(`[data-card-id="${cid}"]`);
      if (handCard) origins.set(cid, rectOf(handCard));
    }

    if (handRow) {
      flipChildren(handRow, () => {
        for (const cid of cardIds) {
          handRow.querySelector(`[data-card-id="${cid}"]`)?.remove();
        }
      }, { stiffness: 250, damping: 22 });
    }

    const ordered = prevState.hand.filter(cid => cardIds.includes(cid));
    if (playRow) {
      playRow.innerHTML = '';
      ordered.forEach((cid, idx) => {
        const c = prevState.cards[cid];
        if (!c) return;
        const el = createCardElement('playing', c, prevState, { silentHover: true, noSway: true });
        el.dataset.mk = `play:${cid}`;
        playRow.appendChild(el);
        const orig = origins.get(cid);
        const dest = rectOf(el);
        if (orig && dest) {
          springFrom(el, {
            x: orig.cx - dest.cx,
            y: orig.cy - dest.cy,
            scale: Math.max(0.75, orig.w / Math.max(1, dest.w)),
            rotate: (idx - (ordered.length - 1) / 2) * 3
          }, { delay: idx * 38, stiffness: 205, damping: 18 });
        } else {
          el.classList.add('play-enter');
          el.style.animationDelay = `${idx * 45}ms`;
        }
      });
    }
    await waitMs(160 + ordered.length * 40);
  },

  async dispatch(action) {
    if (!this.state || this.busy) return { error: 'BUSY' };
    if (this.pvp) {
      return await this.pvp.dispatchAction(action);
    }

    const prevState = this.state;
    const res = applyAction(this.state, action);
    if (res.error) {
      audio.sfx('error');
      showBanner(formatActionError(res.error), 'boss', 1000);
      return res;
    }

    const hint = { ...(this.motionHint || {}) };
    this.motionHint = null;
    if (action.type === 'discard') {
      hint.discard = action.cardIds.slice();
    } else if (action.type === 'play') {
      hint.played = action.cardIds.slice();
      const hookDiscards = [];
      for (const ev of res.events || []) {
        if (ev.t === 'discard' && Array.isArray(ev.cardIds)) hookDiscards.push(...ev.cardIds);
      }
      if (hookDiscards.length) hint.discard = hookDiscards;
    } else if (action.type === 'sortHand' || action.type === 'reorderHand' || action.type === 'reorderJokers') {
      hint.deal = false;
    }

    this.busy = true;
    try {
      if (action.type === 'play') {
        await this.animatePlayedCards(prevState, action.cardIds);
      }
      await playEvents(res.events, { speed: this.options.speed, refs: this.hudRefs });

      if (res.state.phase !== 'pack') this._openedPackSig = null;
      if (res.state.phase !== prevState.phase && ['shop', 'blindSelect', 'roundWon'].includes(res.state.phase)) {
        hideBanner();
      }
      this.state = res.state;
      this.view = getView(this.state);
      this.selectedIds = [];
      this.selectedJokerUid = null;
      this.syncForcedSelection();
      this.saveGame();
      this.syncAtmosphere();
      this.busy = false;
      this.render(hint);

      if (this.state.phase === 'gameOver') {
        openGameOverModal(this, false);
      } else if (this.state.phase === 'victory') {
        openGameOverModal(this, true);
      }
      return res;
    } finally {
      this.busy = false;
    }
  },

  go(screenId) {
    closeModal();
    hideBanner();
    this.screen = screenId;
    this.syncAtmosphere();
    this.render({ deal: screenId === 'run' });
  },

  render(motionHints = null) {
    const root = document.getElementById('app');
    if (!root) return;
    const snap = (this.screen === 'run' && this._renderedScreen === 'run') ? captureMotion(root) : new Map();

    if (this.screen === 'title') renderTitle(root, this);
    else if (this.screen === 'setup') renderSetup(root, this);
    else if (this.screen === 'run') renderRunScene(root, this);

    this._renderedScreen = this.screen;
    if (this.screen === 'run') {
      playMotion(root, snap, motionHints || {});
    }
  },

  openRunInfo(tab = 'hands') { openRunInfoModal(this, tab); },
  openCollection() { openCollectionModal(); },
  openOptions() { openOptionsModal(this); },

  async openPvp(opts = {}) {
    try {
      if (!this.pvpModule) {
        this.pvpModule = await import('./pvp/index.js');
      }
      this.pvpModule.openPvpOverlay(this, opts);
    } catch (err) {
      console.error('PvP module load failed:', err);
      showBanner('PvP 모듈을 불러오지 못했습니다.', 'boss', 1500);
    }
  }
};

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    layoutHandFan(document.getElementById('hand-row'));
  }, 60);
});

// Keyboard shortcuts (PC)
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'Escape') {
    if (document.getElementById('modal-root')?.innerHTML) closeModal();
    else if (app.screen === 'run') openOptionsModal(app);
    return;
  }
  if (app.screen !== 'run' || !app.state || app.state.phase !== 'playing' || app.busy) return;
  if (e.key >= '1' && e.key <= '8') {
    const idx = Number(e.key) - 1;
    const cid = app.state.hand[idx];
    if (cid) app.toggleSelectCard(cid);
  } else if (e.key === 'Enter') {
    app.playSelected();
  } else if (e.key === 'd' || e.key === 'D' || e.key === 'Backspace') {
    app.discardSelected();
  } else if (e.key === 's' || e.key === 'S') {
    app.dispatch({ type: 'sortHand', by: 'rank' });
  }
});

// Expose debug/screenshot hook
window.__app = app;

async function boot() {
  await loadArtManifest();
  fx.initFX({
    bgCanvas: document.getElementById('swirl-canvas'),
    fxCanvas: document.getElementById('particle-canvas'),
    stageElement: document.getElementById('stage')
  });
  audio.initAudio();
  initCardSprings();
  app.loadOptions();
  app.go('title');

  // Auto-open PvP Lobby when arriving via a friend's invite link (?pvpRoom=123456)
  try {
    const inviteCode = new URLSearchParams(window.location.search).get('pvpRoom');
    if (inviteCode && /^\d{6}$/.test(inviteCode)) {
      app.openPvp({ roomCode: inviteCode });
    }
  } catch {}
}

boot();
