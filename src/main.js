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
import { playEvents, showBanner } from './render/director.js';
import { renderTitle } from './ui/screens/title.js';
import { renderSetup } from './ui/screens/setup.js';
import { renderRunScene } from './ui/runScene.js';
import {
  closeModal, openCollectionModal, openGameOverModal, openOptionsModal, openRunInfoModal
} from './ui/panels/modals.js';

const SAVE_KEY = constants.SAVE_KEY;       // 'balatro_goat_v9_save'
const OPTS_KEY = constants.OPTIONS_KEY;    // 'balatro_goat_v9_options'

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
  state: null,
  view: null,
  selectedIds: [],
  selectedJokerUid: null,
  busy: false,
  hudRefs: {},
  setup: { deckId: 'red', stakeId: 1, seed: '' },
  options: { ...defaultOptions },
  pvpModule: null,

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
    if (!this.state || this.state.mode !== 'single') return;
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
      this.state = s;
      this.view = getView(s);
      this.selectedIds = [];
      this.syncForcedSelection();
      this.go('run');
    } catch {
      this.go('setup');
    }
  },

  startNewRun(opts) {
    this.state = newRun({ ...opts, mode: 'single' });
    this.view = getView(this.state);
    this.selectedIds = [];
    this.saveGame();
    this.go('run');
  },

  syncAtmosphere() {
    if (this.screen === 'title' || this.screen === 'setup') {
      fx.setBackground('menu');
      audio.playMusic('menu');
      return;
    }
    if (!this.state) return;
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
    } else {
      if (this.selectedIds.length >= 5) {
        audio.sfx('error');
        return;
      }
      this.selectedIds.push(cid);
      audio.sfx('card_select', { pitch: 0.92 + this.selectedIds.length * 0.08 });
    }
    this.render();
  },

  async playSelected() {
    if (this.busy || !this.state || this.state.phase !== 'playing' || this.selectedIds.length === 0) return;
    await this.dispatch({ type: 'play', cardIds: this.selectedIds.slice() });
  },

  async discardSelected() {
    if (this.busy || !this.state || this.state.phase !== 'playing' || this.selectedIds.length === 0) return;
    await this.dispatch({ type: 'discard', cardIds: this.selectedIds.slice() });
  },

  async dispatch(action) {
    if (!this.state || this.busy) return { error: 'BUSY' };
    const prevState = this.state;
    const res = applyAction(this.state, action);
    if (res.error) {
      audio.sfx('error');
      showBanner(`실행 불가: ${res.error}`, 'boss', 900);
      return res;
    }

    this.busy = true;
    try {
      // Animate play cards moving into center play row before advancing DOM
      if (action.type === 'play') {
        const playRow = document.getElementById('play-cards-row');
        const hint = document.getElementById('play-hint');
        if (hint) hint.textContent = '';
        for (const cid of action.cardIds) {
          const handCard = document.querySelector(`#hand-row [data-card-id="${cid}"]`);
          if (handCard) handCard.classList.add('launched');
        }
        if (playRow) {
          playRow.innerHTML = '';
          const ordered = prevState.hand.filter(cid => action.cardIds.includes(cid));
          ordered.forEach((cid, idx) => {
            const c = prevState.cards[cid];
            if (!c) return;
            const el = createCardElement('playing', c, prevState, { silentHover: true, noSway: true });
            el.classList.add('play-enter');
            el.style.animationDelay = `${idx * 45}ms`;
            playRow.appendChild(el);
          });
        }
        await playEvents(res.events, { speed: this.options.speed, refs: this.hudRefs });
      } else {
        await playEvents(res.events, { speed: this.options.speed, refs: this.hudRefs });
      }

      this.state = res.state;
      this.view = getView(this.state);
      this.selectedIds = [];
      this.selectedJokerUid = null;
      this.syncForcedSelection();
      this.saveGame();
      this.syncAtmosphere();
      this.render();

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
    this.screen = screenId;
    this.syncAtmosphere();
    this.render();
  },

  render() {
    const root = document.getElementById('app');
    if (!root) return;
    if (this.screen === 'title') renderTitle(root, this);
    else if (this.screen === 'setup') renderSetup(root, this);
    else if (this.screen === 'run') renderRunScene(root, this);
  },

  openRunInfo(tab = 'hands') { openRunInfoModal(this, tab); },
  openCollection() { openCollectionModal(); },
  openOptions() { openOptionsModal(this); },

  async openPvp() {
    try {
      if (!this.pvpModule) {
        this.pvpModule = await import('./pvp/index.js');
      }
      this.pvpModule.openPvpOverlay(this);
    } catch (err) {
      console.error('PvP module load failed:', err);
      showBanner('PvP 모듈을 불러오지 못했습니다.', 'boss', 1500);
    }
  }
};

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
}

boot();
