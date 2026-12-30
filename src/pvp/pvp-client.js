/**
 * ROYAL FLUSH — Independent Lazy-Loaded Firebase 1v1 PvP Client + Smart AI Sparring Engine
 *
 * Isolation guarantee:
 *   - Uses ONLY `localStorage['balatro_goat_pvp_session']`
 *   - NEVER reads, writes, or deletes singleplayer `balatro_goat_v9_save` or legacy `balatro_web_v8_save`.
 *   - Lazily imports Firebase v10.14.1 modular SDK only when opening PvP.
 *   - Supports both real-time online RTDB matches (via Cloud Functions + emulator `?pvpEmulator=1`)
 *     and a full-featured 1v1 AI Duel using the exact same rules, shop, jokers, raises, hexes & augments.
 */
import { FIREBASE_CONFIG, isFirebaseConfigured } from './firebase-config.js';
import {
  advanceBlindPointer, applyAction, constants, DATA, enterShop, newRun, previewHand, PVP, startBlind
} from '../core/index.js';
import { createDirectPvpEngine, synthesizePublicState } from './rtdb-engine.js';

const FIREBASE_SDK_VERSION = '10.14.1';
const SDK_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
const FUNCTIONS_REGION = 'asia-southeast1';
const PVP_SESSION_KEY = constants.PVP_SESSION_KEY; // 'balatro_goat_pvp_session'
const HEARTBEAT_MS = 15000;

let actionSeq = 0;

function isEmulatorMode() {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('pvpEmulator') === '1';
  } catch {
    return false;
  }
}

function useFunctionsTransport() {
  try {
    if (typeof location === 'undefined') return false;
    const params = new URLSearchParams(location.search);
    return params.get('pvpEmulator') === '1' || params.get('pvpFunctions') === '1';
  } catch {
    return false;
  }
}

function classifyFirebaseError(err) {
  const msg = String(err?.code || err?.message || err || '');
  const lower = msg.toLowerCase();
  if (lower.includes('permission_denied') || lower.includes('permission denied')) {
    return 'RTDB_RULES_REQUIRED';
  }
  if (lower.includes('operation-not-allowed') || lower.includes('admin-restricted-operation')) {
    return 'ANON_AUTH_DISABLED';
  }
  if (lower.includes('network-request-failed') || lower.includes('failed to fetch')) {
    return 'NETWORK_ERROR';
  }
  return msg || 'UNKNOWN_ERROR';
}

function createFirebaseDbAdapter(db, dbSdk) {
  return {
    async get(path) {
      const snap = await dbSdk.get(dbSdk.ref(db, path));
      return snap.val();
    },
    async set(path, val) {
      await dbSdk.set(dbSdk.ref(db, path), val);
    },
    async update(path, patch) {
      await dbSdk.update(dbSdk.ref(db, path), patch);
    },
    async transaction(path, updater) {
      const res = await dbSdk.runTransaction(dbSdk.ref(db, path), (cur) => updater(cur));
      return res.snapshot ? res.snapshot.val() : null;
    },
    serverTimestamp() {
      return dbSdk.serverTimestamp();
    }
  };
}

export { synthesizePublicState };

export const pvpClient = {
  status: 'idle', // idle | connecting | ready | error
  transport: 'rtdb', // 'rtdb' (Spark free direct) | 'functions' (Blaze / emulator)
  connected: false,
  uid: null,
  serverTimeOffsetMs: 0,
  app: null,
  auth: null,
  db: null,
  functions: null,
  sdk: null,
  directEngine: null,
  heartbeatTimer: null,
  matchUnsubs: [],
  roomUnsub: null,

  loadSession() {
    try {
      const raw = localStorage.getItem(PVP_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  saveSession(data) {
    try {
      if (data) localStorage.setItem(PVP_SESSION_KEY, JSON.stringify(data));
      else localStorage.removeItem(PVP_SESSION_KEY);
    } catch {}
  },

  async connectOnline() {
    if (!isFirebaseConfigured(FIREBASE_CONFIG)) {
      this.status = 'error';
      return { ok: false, error: 'UNCONFIGURED' };
    }
    if (this.status === 'ready' && this.uid) {
      return { ok: true, status: this.status, transport: this.transport, uid: this.uid };
    }
    this.status = 'connecting';
    this.transport = useFunctionsTransport() ? 'functions' : 'rtdb';
    try {
      const imports = [
        import(`${SDK_BASE}/firebase-app.js`),
        import(`${SDK_BASE}/firebase-auth.js`),
        import(`${SDK_BASE}/firebase-database.js`)
      ];
      if (this.transport === 'functions') {
        imports.push(import(`${SDK_BASE}/firebase-functions.js`));
      }
      const [appSdk, authSdk, dbSdk, fnSdk = null] = await Promise.all(imports);
      this.sdk = { appSdk, authSdk, dbSdk, fnSdk };
      this.app = appSdk.getApps().length ? appSdk.getApps()[0] : appSdk.initializeApp(FIREBASE_CONFIG);
      this.auth = authSdk.getAuth(this.app);
      this.db = dbSdk.getDatabase(this.app);
      this.functions = fnSdk ? fnSdk.getFunctions(this.app, FUNCTIONS_REGION) : null;

      if (isEmulatorMode()) {
        try {
          authSdk.connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
          dbSdk.connectDatabaseEmulator(this.db, '127.0.0.1', 9000);
          if (this.functions && fnSdk) {
            fnSdk.connectFunctionsEmulator(this.functions, '127.0.0.1', 5001);
          }
        } catch {}
      }

      if (!this.auth.currentUser) {
        const cred = await authSdk.signInAnonymously(this.auth);
        this.uid = cred.user.uid;
      } else {
        this.uid = this.auth.currentUser.uid;
      }

      dbSdk.onValue(dbSdk.ref(this.db, '.info/connected'), (snap) => {
        this.connected = Boolean(snap.val());
      });
      dbSdk.onValue(dbSdk.ref(this.db, '.info/serverTimeOffset'), (snap) => {
        this.serverTimeOffsetMs = Number(snap.val()) || 0;
      });

      const dbAdapter = createFirebaseDbAdapter(this.db, dbSdk);
      this.directEngine = createDirectPvpEngine(dbAdapter, {
        nowFn: () => Date.now() + (this.serverTimeOffsetMs || 0)
      });

      this.status = 'ready';
      return { ok: true, status: 'ready', transport: this.transport, uid: this.uid };
    } catch (err) {
      this.status = 'error';
      return { ok: false, error: classifyFirebaseError(err) };
    }
  },

  async ensureReady() {
    if (this.status === 'ready' && this.uid) return { ok: true };
    return this.connectOnline();
  },

  async callFn(name, data) {
    if (!this.functions || !this.sdk?.fnSdk) {
      return { ok: false, error: 'FUNCTIONS_NOT_DEPLOYED' };
    }
    try {
      const fn = this.sdk.fnSdk.httpsCallable(this.functions, name);
      const res = await fn(data);
      return res.data;
    } catch (err) {
      const msg = String(err?.message || err);
      if (msg.includes('not-found') || msg.includes('404') || msg.includes('CORS') || msg.includes('internal') || msg.includes('Failed to fetch')) {
        return { ok: false, error: 'FUNCTIONS_NOT_DEPLOYED' };
      }
      return { ok: false, error: msg };
    }
  },

  async createRoom(payload) {
    const ready = await this.ensureReady();
    if (!ready.ok) return ready;
    if (this.transport === 'functions') return this.callFn('createRoom', payload);
    try {
      return await this.directEngine.createRoom(this.uid, payload);
    } catch (err) {
      return { ok: false, error: classifyFirebaseError(err) };
    }
  },

  async cancelRoom(roomCode) {
    if (this.transport !== 'rtdb' || !this.directEngine || !this.uid || !roomCode) return { ok: true };
    try {
      return await this.directEngine.cancelRoom(this.uid, roomCode);
    } catch {
      return { ok: false };
    }
  },

  async joinRoom(payload) {
    const ready = await this.ensureReady();
    if (!ready.ok) return ready;
    if (this.transport === 'functions') return this.callFn('joinRoom', payload);
    try {
      return await this.directEngine.joinRoom(this.uid, payload);
    } catch (err) {
      return { ok: false, error: classifyFirebaseError(err) };
    }
  },

  async enterStartedRoom(roomCode, matchId) {
    const ready = await this.ensureReady();
    if (!ready.ok) return ready;
    if (this.transport === 'functions') return this.callFn('resumeMatch', { matchId });
    try {
      return await this.directEngine.enterStartedRoomAsHost(this.uid, roomCode);
    } catch (err) {
      return { ok: false, error: classifyFirebaseError(err) };
    }
  },

  async resumeMatch(matchId) {
    const ready = await this.ensureReady();
    if (!ready.ok) return ready;
    if (this.transport === 'functions') return this.callFn('resumeMatch', { matchId });
    try {
      return await this.directEngine.resumeMatch(this.uid, matchId);
    } catch (err) {
      return { ok: false, error: classifyFirebaseError(err) };
    }
  },

  watchRoom(roomCode, cb) {
    this.unwatchRoom();
    if (!this.db || !this.sdk || !roomCode) return () => {};
    const { ref, onValue } = this.sdk.dbSdk;
    const base = this.transport === 'functions' ? 'rooms' : 'pvpRooms';
    this.roomUnsub = onValue(ref(this.db, `${base}/${roomCode}`), (snap) => {
      cb(snap.val());
    });
    return () => this.unwatchRoom();
  },

  unwatchRoom() {
    if (typeof this.roomUnsub === 'function') {
      try { this.roomUnsub(); } catch {}
    }
    this.roomUnsub = null;
  },

  subscribeMatch(matchId, { onPublic, onPrivate, onShowdown, onPresence } = {}) {
    this.unsubscribeMatch();
    if (!this.db || !this.sdk || !this.uid || !matchId) return () => {};
    const { ref, onValue } = this.sdk.dbSdk;
    const unsubs = [];

    if (onPublic) {
      unsubs.push(onValue(ref(this.db, `matches/${matchId}/public`), s => onPublic(s.val())));
    }
    if (onPrivate) {
      unsubs.push(onValue(ref(this.db, `matches/${matchId}/private/${this.uid}`), s => onPrivate(s.val())));
    }
    if (onShowdown) {
      unsubs.push(onValue(ref(this.db, `matches/${matchId}/showdown`), s => onShowdown(s.val())));
    }
    if (onPresence) {
      unsubs.push(onValue(ref(this.db, `matches/${matchId}/presence`), s => onPresence(s.val() || {})));
    }

    this.matchUnsubs = unsubs;
    this.startPresence(matchId, 'matches');
    return () => this.unsubscribeMatch();
  },

  subscribeDirectMatch(matchId, { onMeta, onPlayers, onRounds, onShowdowns, onInbox, onPresence } = {}) {
    this.unsubscribeMatch();
    if (!this.db || !this.sdk || !this.uid || !matchId) return () => {};
    const { ref, onValue } = this.sdk.dbSdk;
    const unsubs = [];

    if (onMeta) {
      unsubs.push(onValue(ref(this.db, `pvpMatches/${matchId}/meta`), s => onMeta(s.val())));
    }
    if (onPlayers) {
      unsubs.push(onValue(ref(this.db, `pvpMatches/${matchId}/players`), s => onPlayers(s.val() || {})));
    }
    if (onRounds) {
      unsubs.push(onValue(ref(this.db, `pvpMatches/${matchId}/rounds`), s => onRounds(s.val() || {})));
    }
    if (onShowdowns) {
      unsubs.push(onValue(ref(this.db, `pvpMatches/${matchId}/showdowns`), s => onShowdowns(s.val() || {})));
    }
    if (onInbox) {
      unsubs.push(onValue(ref(this.db, `pvpMatches/${matchId}/inbox/${this.uid}`), s => onInbox(s.val() || {})));
    }
    if (onPresence) {
      unsubs.push(onValue(ref(this.db, `pvpMatches/${matchId}/presence`), s => onPresence(s.val() || {})));
    }

    this.matchUnsubs = unsubs;
    this.startPresence(matchId, 'pvpMatches');
    return () => this.unsubscribeMatch();
  },

  unsubscribeMatch() {
    for (const u of this.matchUnsubs) {
      try { if (typeof u === 'function') u(); } catch {}
    }
    this.matchUnsubs = [];
    this.stopPresence();
  },

  async submitOnlineAction(matchId, action, ctx = {}) {
    if (this.transport === 'functions') {
      const actionId = `a_${Date.now()}_${++actionSeq}`;
      return this.callFn('submitAction', { matchId, actionId, action });
    }
    if (!this.directEngine || !this.uid) return { ok: false, error: 'UNAUTHENTICATED' };
    try {
      return await this.directEngine.submitAction(this.uid, matchId, ctx.currentState, ctx.meta, action);
    } catch (err) {
      return { ok: false, error: classifyFirebaseError(err) };
    }
  },

  async reconcileDirect(matchId, meta, currentState, { inboxObj, showdownsMap } = {}) {
    if (!this.directEngine || !this.uid || !meta || !currentState) {
      return { changed: false, state: currentState, events: [], appliedShowdown: null };
    }
    try {
      return await this.directEngine.reconcileState(this.uid, matchId, meta, currentState, { inboxObj, showdownsMap });
    } catch {
      return { changed: false, state: currentState, events: [], appliedShowdown: null };
    }
  },

  async tryResolveDirectShowdown(matchId, meta, roundKey, ante, blindIndex) {
    if (!this.directEngine || !meta) return { ok: false };
    try {
      return await this.directEngine.tryResolveRoundShowdown(matchId, meta, roundKey, ante, blindIndex);
    } catch {
      return { ok: false };
    }
  },

  async claimTimeout(matchId, disconnectedUid) {
    if (this.transport === 'functions') {
      return this.callFn('claimTimeout', { matchId, disconnectedUid });
    }
    if (!this.directEngine || !this.uid) return { ok: false, error: 'UNAUTHENTICATED' };
    try {
      return await this.directEngine.claimTimeout(this.uid, matchId, disconnectedUid);
    } catch (err) {
      return { ok: false, error: classifyFirebaseError(err) };
    }
  },

  startPresence(matchId, rootPath = 'pvpMatches') {
    if (!this.db || !this.uid || !this.sdk) return;
    const { ref, set, onDisconnect, serverTimestamp } = this.sdk.dbSdk;
    const pRef = ref(this.db, `${rootPath}/${matchId}/presence/${this.uid}`);
    set(pRef, { online: true, connectedAt: serverTimestamp(), lastSeen: serverTimestamp() }).catch(() => {});
    try { onDisconnect(pRef).set({ online: false, lastSeen: serverTimestamp() }); } catch {}
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (this.connected) {
        set(pRef, { online: true, lastSeen: serverTimestamp() }).catch(() => {});
      }
    }, HEARTBEAT_MS);
  },

  stopPresence() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }
};

/* ─────────────────────────────────────────────────────────────────────────── */
/* Full-Featured Local 1v1 AI Duel Engine (Exact Shared Rules)                 */
/* ─────────────────────────────────────────────────────────────────────────── */

export function summarizeLocalPlayer(state, displayName, uid) {
  return {
    uid,
    displayName,
    hp: state.pvp?.hp ?? PVP.PVP_MAX_HP,
    maxHp: PVP.PVP_MAX_HP,
    ante: state.ante,
    blindIndex: state.blindIndex,
    phase: state.phase,
    money: state.money,
    roundScore: state.roundScore || 0,
    target: state.target || 300,
    handsLeft: state.handsLeft,
    discardsLeft: state.discardsLeft,
    jokerCount: (state.jokers || []).length,
    jokerIds: (state.jokers || []).map(j => j.id),
    jokers: (state.jokers || []).map(j => ({
      id: j.id,
      uid: j.uid,
      edition: j.edition || null,
      disabled: Boolean(j.disabled)
    })),
    rerollTax: state.flags?.pvpRerollTax || 0,
    insuranceCharges: state.flags?.pvpInsurance || 0,
    pickedAugments: state.flags?.pvpPickedAugments || [],
    incomingHexes: state.flags?.pvpIncomingHexes || [],
    activeHexes: state.flags?.pvpActiveHexes || [],
    selfBounty: Boolean(state.flags?.pvpSelfBounty),
    hexSentThisShop: Boolean(state.flags?.pvpHexSentThisShop),
    freeJoker: Boolean(state.flags?.pvpFreeJoker),
    ready: state.phase === 'pvpWaiting',
    augmentPending: Boolean(state.pvp?.augmentPending)
  };
}

export function createSparringMatch({
  playerDeck = 'red',
  playerName = '도전자',
  stakeId = 1,
  difficulty = 'dealer'
} = {}) {
  const seed = `SPAR_${Date.now()}`;
  const botDeck = difficulty === 'highroller' ? 'yellow' : 'blue';
  const me = newRun({
    deckId: DATA.DECK_MAP[playerDeck] ? playerDeck : 'red',
    stakeId,
    seed: `${seed}_ME`,
    mode: 'pvp',
    pvp: { hp: PVP.PVP_MAX_HP, augmentPending: false, augmentChoices: [] }
  });
  const bot = newRun({
    deckId: botDeck,
    stakeId,
    seed: `${seed}_BOT`,
    mode: 'pvp',
    pvp: { hp: PVP.PVP_MAX_HP, augmentPending: false, augmentChoices: [] }
  });
  bot.blinds[2].bossId = me.blinds[2].bossId;
  bot.blinds[2].name = me.blinds[2].name;
  startBlind(me);
  startBlind(bot);

  return {
    mode: 'sparring',
    difficulty: difficulty === 'highroller' ? 'highroller' : 'dealer',
    playerName: playerName || '도전자',
    botName: difficulty === 'highroller' ? '하이롤러 PRO' : '카지노 AI 딜러',
    me,
    bot,
    roundStakes: PVP.createRoundStakes(),
    lastShowdown: null,
    botLogs: [],
    finished: false,
    winner: null
  };
}

function findBestPlayCandidate(state) {
  const hand = state.hand || [];
  if (hand.length === 0) return { cardIds: [], score: 0, handId: 'high_card', scoringIds: [] };

  let best = null;
  const consider = (ids) => {
    if (ids.length === 0 || ids.length > 5) return;
    const pv = previewHand(state, ids);
    const est = pv.bossBlocked ? 0 : (pv.chips * pv.mult + ids.length * 4);
    if (!best || est > best.score) {
      best = { cardIds: ids, score: est, handId: pv.handId, scoringIds: pv.scoringIds || [] };
    }
  };

  // All 5-card subsets C(n,5) — fast even for n=10 (max 252)
  const n = hand.length;
  if (n >= 5) {
    for (let a = 0; a < n - 4; a++) {
      for (let b = a + 1; b < n - 3; b++) {
        for (let c = b + 1; c < n - 2; c++) {
          for (let d = c + 1; d < n - 1; d++) {
            for (let e = d + 1; e < n; e++) {
              consider([hand[a], hand[b], hand[c], hand[d], hand[e]]);
            }
          }
        }
      }
    }
  } else {
    consider(hand.slice(0, Math.min(5, n)));
  }

  // Fallback check on 1-4 cards if best is blocked by boss or forced card missing
  const forced = state.bossState?.forcedCardId;
  if (forced && hand.includes(forced) && (!best || !best.cardIds.includes(forced))) {
    const rest = hand.filter(id => id !== forced).slice(0, 4);
    consider([forced, ...rest]);
    best = {
      cardIds: [forced, ...rest],
      score: 1,
      handId: 'high_card',
      scoringIds: [forced]
    };
  }

  // Trim pure junk if hand is smaller than 5
  if (best && !best.cardIds.length) {
    best = { cardIds: [hand[0]], score: 1, handId: 'high_card', scoringIds: [hand[0]] };
  }
  return best;
}

export function playBotTurn(session) {
  const isPro = session.difficulty === 'highroller';
  if (session.bot.phase !== 'playing') return;

  // Strategic discards while hand is weak
  let safety = 0;
  while (session.bot.phase === 'playing' && session.bot.discardsLeft > 0 && safety++ < 4) {
    const cand = findBestPlayCandidate(session.bot);
    const weakHand = cand.handId === 'high_card' || (isPro && cand.handId === 'pair' && session.bot.target >= 450);
    if (!weakHand) break;
    const keep = new Set(cand.scoringIds);
    const toDrop = session.bot.hand
      .filter(cid => !keep.has(cid))
      .sort((a, b) => (session.bot.cards[a]?.rank || 0) - (session.bot.cards[b]?.rank || 0))
      .slice(0, 4);
    if (toDrop.length === 0) break;
    const dRes = applyAction(session.bot, { type: 'discard', cardIds: toDrop });
    if (dRes.error) break;
    session.bot = dRes.state;
  }

  // Play best poker hands
  let playedHands = 0;
  while (session.bot.phase === 'playing' && session.bot.handsLeft > 0 && playedHands++ < 12) {
    const cand = findBestPlayCandidate(session.bot);
    if (!cand.cardIds.length) break;
    const res = applyAction(session.bot, { type: 'play', cardIds: cand.cardIds });
    if (res.error) {
      const fb = applyAction(session.bot, { type: 'play', cardIds: session.bot.hand.slice(0, Math.min(5, session.bot.hand.length)) });
      if (fb.error) break;
      session.bot = fb.state;
    } else {
      session.bot = res.state;
    }
    if (session.bot.phase === 'pvpWaiting') break;

    // Bot High-Roller Raise heuristic when confident or on Boss blind
    const canRaise = session.roundStakes && !session.roundStakes.raisedBy.includes('bot') && session.roundStakes.level < 2;
    const confident = session.bot.roundScore >= session.bot.target * (isPro ? 1.15 : 1.5);
    const bossBluff = isPro && session.bot.blindIndex === 2 && session.bot.money >= 8;
    if (canRaise && (confident || bossBluff) && session.bot.money >= PVP.RAISE_COST) {
      const rRes = PVP.applyRaise(session.bot, session.roundStakes, 'bot');
      if (rRes.ok) {
        session.bot = rRes.actor;
        session.roundStakes = rRes.roundStakes;
        session.botLogs.push(`상대가 하이 롤러 레이즈! 판돈 ×${session.roundStakes.mult}`);
      }
    }

    // Stop early if already far ahead (dealer stops earlier than highroller)
    if (session.bot.roundScore >= session.bot.target * (isPro ? 2.1 : 1.25)) break;
  }

  if (session.bot.phase === 'playing') {
    const res = applyAction(session.bot, { type: 'endRound' });
    if (!res.error) session.bot = res.state;
  }
}

export function runBotShop(session) {
  const isPro = session.difficulty === 'highroller';
  let b = session.bot;

    // 1. Pick Augment strategically (all 14 augments)
  if (b.pvp?.augmentPending && b.pvp.augmentChoices?.length > 0) {
    const pref = isPro
      ? ['vip_interest', 'joker_lottery', 'foil_foundry', 'insurance_cert', 'golden_supply', 'tarot_vault', 'medic_kit', 'mult_drain', 'amber_shard', 'hand_shackle', 'black_market', 'inflation_curse', 'reroll_tax', 'glass_hammer']
      : ['golden_supply', 'vip_interest', 'joker_lottery', 'medic_kit', 'tarot_vault', 'foil_foundry', 'amber_shard', 'insurance_cert', 'black_market', 'hand_shackle', 'mult_drain', 'inflation_curse', 'reroll_tax', 'glass_hammer'];
    const chosen = pref.find(id => b.pvp.augmentChoices.includes(id)) || b.pvp.augmentChoices[0];
    const augRes = PVP.applyAugment(b, session.me, chosen);
    if (augRes.ok) {
      session.bot = augRes.actor;
      session.me = augRes.opponent;
      session.bot.pvp.augmentPending = false;
      session.bot.pvp.augmentChoices = [];
      b = session.bot;
      session.botLogs.push(`상대 증강 선택: ${PVP.AUGMENT_MAP[chosen]?.name || chosen}`);
    }
  }

  // 2. Shop purchases: Jokers first, then Planets (buy & use), then Vouchers
  if (b.phase === 'shop' && b.shop) {
    for (const item of b.shop.items || []) {
      if (item.sold) continue;
      if (item.kind === 'joker' && b.jokers.length < 5) {
        const res = applyAction(b, { type: 'buy', uid: item.uid });
        if (!res.error) { b = res.state; session.bot = b; }
      } else if (item.kind === 'planet') {
        const res = applyAction(b, { type: 'buy', uid: item.uid, use: true });
        if (!res.error) { b = res.state; session.bot = b; }
      }
    }
    if (b.phase === 'shop' && isPro && b.money >= 14) {
      for (const v of b.shop.vouchers || []) {
        if (!v.sold && b.money >= v.price + 4) {
          const res = applyAction(b, { type: 'buy', uid: v.uid });
          if (!res.error) { b = res.state; session.bot = b; break; }
        }
      }
    }

    // 3. Tactical Hex (8 varieties)
    if (b.phase === 'shop' && b.ante >= 2 && !b.flags?.pvpHexSentThisShop) {
      const hexPool = Array.isArray(b.shop?.hexes) && b.shop.hexes.length > 0
        ? b.shop.hexes
        : PVP.HEX_DEFS.map(h => h.id);
      const wantHex = isPro ? b.money >= 7 : (b.money >= 9 && b.blindIndex >= 1);
      if (wantHex) {
        const hexId = hexPool[(b.ante + b.blindIndex + b.jokers.length) % hexPool.length];
        const hRes = PVP.applyBuyHex(b, session.me, hexId);
        if (hRes.ok) {
          session.bot = hRes.actor;
          session.me = hRes.opponent;
          b = session.bot;
          session.botLogs.push(`상대가 전술 방해 [${PVP.HEX_MAP[hexId]?.name || hexId}] 발동!`);
        }
      }
    }
  }

  // 4. Close any open pack safely (leave bot in shop until player departs so player Hexes apply on the very next blind)
  if (b.phase === 'pack') {
    const sk = applyAction(b, { type: 'packSkip' });
    if (!sk.error) { b = sk.state; session.bot = b; }
  }
}

export function resolveSparringShowdown(session) {
  session.botLogs = [];
  playBotTurn(session);

  const stakes = session.roundStakes || PVP.createRoundStakes();
  const sd = PVP.resolveShowdown(
    { uid: 'me', hp: session.me.pvp.hp, roundScore: session.me.roundScore, target: session.me.target },
    { uid: 'bot', hp: session.bot.pvp.hp, roundScore: session.bot.roundScore, target: session.bot.target },
    session.me.ante,
    session.me.blindIndex,
    {
      stakesMult: stakes.mult,
      bloodBetA: Boolean(session.me.flags?.pvpSelfBloodBet),
      bloodBetB: Boolean(session.bot.flags?.pvpSelfBloodBet)
    }
  );
  session.me.pvp.hp = sd.hpAfter.me;
  session.bot.pvp.hp = sd.hpAfter.bot;

  let potAwarded = 0;
  let bountyAwarded = 0;
  if (sd.roundWinnerUid) {
    const winSt = sd.roundWinnerUid === 'me' ? session.me : session.bot;
    if ((sd.winBonus || 0) > 0) {
      winSt.money = (winSt.money || 0) + sd.winBonus;
    }
    if (stakes.pot > 0) {
      winSt.money = (winSt.money || 0) + stakes.pot;
      potAwarded = stakes.pot;
    }
    if (winSt.flags?.pvpSelfBounty) {
      winSt.money = (winSt.money || 0) + PVP.GOLD_BOUNTY_BONUS;
      bountyAwarded = PVP.GOLD_BOUNTY_BONUS;
    }
  }
  for (const st of [session.me, session.bot]) {
    if (!st.flags) st.flags = {};
    st.flags.pvpSelfBounty = false;
    st.flags.pvpSelfBloodBet = false;
    st.flags.pvpHexSentThisShop = false;
  }

  const sdRecord = { ...sd, potAwarded, bountyAwarded, roundStakes: stakes };
  session.lastShowdown = sdRecord;
  session.roundStakes = PVP.createRoundStakes();

  if (sd.matchOver) {
    session.finished = true;
    session.winner = sd.matchWinnerUid;
    return sdRecord;
  }

  // Advance both players into SHOP (with frequent Opening + Ante 2..8 Augment drafts)
  const prevAnte = session.me.ante;
  const prevBlindIndex = session.me.blindIndex;
  for (const st of [session.me, session.bot]) {
    st.money += (st.cashOut?.total || 0);
    st.cashOut = null;
    advanceBlindPointer(st);
    if (PVP.shouldTriggerAugment(prevAnte, prevBlindIndex, st.ante)) {
      st.pvp.augmentPending = true;
      st.pvp.augmentChoices = PVP.rollAugmentChoices(st.ante, st.flags.pvpPickedAugments, st);
    }
    enterShop(st);
  }
  session.bot.blinds[2].bossId = session.me.blinds[2].bossId;
  session.bot.blinds[2].name = session.me.blinds[2].name;

  // Bot shops immediately so opponent jokers/hexes are visible while player shops
  runBotShop(session);
  return sdRecord;
}

export function applySparringAction(session, action) {
  if (!session || session.finished) return { ok: false, error: 'MATCH_FINISHED' };
  let events = [];
  let showdown = null;

  if (action.type === 'pvpRaise') {
    const res = PVP.applyRaise(session.me, session.roundStakes, 'me');
    if (!res.ok) return { ok: false, error: res.error };
    session.me = res.actor;
    session.roundStakes = res.roundStakes;
    events = res.events;
  } else if (action.type === 'buyHex') {
    const res = PVP.applyBuyHex(session.me, session.bot, action.hexId);
    if (!res.ok) return { ok: false, error: res.error };
    session.me = res.actor;
    session.bot = res.opponent;
    events = res.events;
  } else if (action.type === 'pickAugment') {
    if (!session.me.pvp?.augmentPending) return { ok: false, error: 'NO_AUGMENT_PENDING' };
    if (!session.me.pvp.augmentChoices.includes(action.augmentId)) return { ok: false, error: 'INVALID_AUGMENT_CHOICE' };
    const res = PVP.applyAugment(session.me, session.bot, action.augmentId);
    if (!res.ok) return { ok: false, error: res.error };
    session.me = res.actor;
    session.bot = res.opponent;
    session.me.pvp.augmentPending = false;
    session.me.pvp.augmentChoices = [];
    events = res.events;
  } else if (action.type === 'nextRound') {
    if (session.me.pvp?.augmentPending) return { ok: false, error: 'AUGMENT_REQUIRED' };
    if (session.me.phase !== 'shop') return { ok: false, error: 'BAD_PHASE' };
    session.me.phase = 'blindSelect';
    startBlind(session.me, events);
    if (session.bot.phase === 'shop' || session.bot.phase === 'blindSelect') {
      session.bot.phase = 'blindSelect';
      startBlind(session.bot);
    }
  } else {
    const res = applyAction(session.me, action);
    if (res.error) return { ok: false, error: res.error };
    session.me = res.state;
    events = res.events;
  }

  if (session.me.phase === 'pvpWaiting') {
    showdown = resolveSparringShowdown(session);
  }

  return { ok: true, events, showdown, privateState: session.me };
}
