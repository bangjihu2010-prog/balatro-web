/**
 * ROYAL FLUSH — Independent Lazy-Loaded Firebase 1v1 PvP Client + Local AI Sparring Engine
 *
 * Isolation guarantee:
 *   - Uses ONLY `localStorage['balatro_goat_pvp_session']`
 *   - NEVER reads, writes, or deletes singleplayer `balatro_goat_v9_save` or legacy `balatro_web_v8_save`.
 *   - Lazily imports Firebase v10.14.1 modular SDK only when the user opens PvP online mode.
 *   - If Cloud Functions are not yet deployed (Spark plan), offers an immediate 1v1 AI Sparring Duel
 *     using the EXACT same server-authoritative `core` + `PVP.resolveShowdown` + 7-Augment rules!
 */
import { FIREBASE_CONFIG, isFirebaseConfigured } from './firebase-config.js';
import {
  advanceBlindPointer, applyAction, constants, enterShop, newRun, PVP, startBlind
} from '../core/index.js';

const FIREBASE_SDK_VERSION = '10.14.1';
const SDK_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
const FUNCTIONS_REGION = 'asia-southeast1';
const PVP_SESSION_KEY = constants.PVP_SESSION_KEY; // 'balatro_goat_pvp_session'
const HEARTBEAT_MS = 15000;

export const pvpClient = {
  status: 'idle', // idle | connecting | ready | not_deployed | error
  connected: false,
  uid: null,
  serverTimeOffsetMs: 0,
  app: null,
  auth: null,
  db: null,
  functions: null,
  sdk: null,
  heartbeatTimer: null,
  matchUnsub: null,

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
    if (this.status === 'ready' || this.status === 'not_deployed') {
      return { ok: true, status: this.status, uid: this.uid };
    }
    this.status = 'connecting';
    try {
      const [appSdk, authSdk, dbSdk, fnSdk] = await Promise.all([
        import(`${SDK_BASE}/firebase-app.js`),
        import(`${SDK_BASE}/firebase-auth.js`),
        import(`${SDK_BASE}/firebase-database.js`),
        import(`${SDK_BASE}/firebase-functions.js`)
      ]);
      this.sdk = { appSdk, authSdk, dbSdk, fnSdk };
      this.app = appSdk.getApps().length ? appSdk.getApps()[0] : appSdk.initializeApp(FIREBASE_CONFIG);
      this.auth = authSdk.getAuth(this.app);
      this.db = dbSdk.getDatabase(this.app);
      this.functions = fnSdk.getFunctions(this.app, FUNCTIONS_REGION);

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

      this.status = 'ready';
      return { ok: true, status: 'ready', uid: this.uid };
    } catch (err) {
      this.status = 'not_deployed';
      return { ok: false, error: String(err?.message || err) };
    }
  },

  async callFn(name, data) {
    if (!this.functions || !this.sdk) {
      return { ok: false, error: 'FUNCTIONS_NOT_DEPLOYED' };
    }
    try {
      const fn = this.sdk.fnSdk.httpsCallable(this.functions, name);
      const res = await fn(data);
      return res.data;
    } catch (err) {
      const msg = String(err?.message || err);
      if (msg.includes('not-found') || msg.includes('404') || msg.includes('CORS') || msg.includes('internal')) {
        this.status = 'not_deployed';
        return { ok: false, error: 'FUNCTIONS_NOT_DEPLOYED' };
      }
      return { ok: false, error: msg };
    }
  },

  startPresence(matchId) {
    if (!this.db || !this.uid || !this.sdk) return;
    const { ref, set, onDisconnect, serverTimestamp } = this.sdk.dbSdk;
    const pRef = ref(this.db, `matches/${matchId}/presence/${this.uid}`);
    set(pRef, { online: true, connectedAt: serverTimestamp(), lastSeen: serverTimestamp() });
    onDisconnect(pRef).set({ online: false, lastSeen: serverTimestamp() });
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (this.connected) set(pRef, { online: true, lastSeen: serverTimestamp() });
    }, HEARTBEAT_MS);
  },

  stopPresence() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }
};

/**
 * Local 1v1 AI Sparring Session — executes the exact same independent deck/HP/showdown/Ante 2-4-6 Augment rules.
 */
export function createSparringMatch({ playerDeck = 'red', playerName = '도전자', stakeId = 1 } = {}) {
  const seed = `SPAR_${Date.now()}`;
  const me = newRun({ deckId: playerDeck, stakeId, seed: `${seed}_ME`, mode: 'pvp', pvp: { hp: 100, augmentPending: false, augmentChoices: [] } });
  const bot = newRun({ deckId: 'blue', stakeId, seed: `${seed}_BOT`, mode: 'pvp', pvp: { hp: 100, augmentPending: false, augmentChoices: [] } });
  bot.blinds[2].bossId = me.blinds[2].bossId;
  bot.blinds[2].name = me.blinds[2].name;
  startBlind(me);
  startBlind(bot);

  return {
    mode: 'sparring',
    playerName,
    botName: '카지노 AI 딜러',
    me,
    bot,
    lastShowdown: null,
    finished: false,
    winner: null
  };
}

export function playBotTurn(session) {
  const b = session.bot;
  while (b.phase === 'playing' && b.handsLeft > 0) {
    const ids = b.hand.slice(0, Math.min(5, b.hand.length));
    const res = applyAction(b, { type: 'play', cardIds: ids });
    if (res.error) break;
    session.bot = res.state;
    if (session.bot.phase === 'pvpWaiting') break;
  }
  if (session.bot.phase === 'playing') {
    const res = applyAction(session.bot, { type: 'endRound' });
    if (!res.error) session.bot = res.state;
  }
}

export function resolveSparringShowdown(session) {
  playBotTurn(session);
  const sd = PVP.resolveShowdown(
    { uid: 'me', hp: session.me.pvp.hp, roundScore: session.me.roundScore, target: session.me.target },
    { uid: 'bot', hp: session.bot.pvp.hp, roundScore: session.bot.roundScore, target: session.bot.target },
    session.me.ante,
    session.me.blindIndex
  );
  session.me.pvp.hp = sd.hpAfter.me;
  session.bot.pvp.hp = sd.hpAfter.bot;
  session.lastShowdown = sd;

  if (sd.matchOver) {
    session.finished = true;
    session.winner = sd.matchWinnerUid;
    return sd;
  }

  const wasBoss = session.me.blindIndex === 2;
  for (const st of [session.me, session.bot]) {
    st.money += (st.cashOut?.total || 0);
    st.cashOut = null;
    advanceBlindPointer(st);
    if (wasBoss && PVP.AUGMENT_ANTES.includes(st.ante)) {
      st.pvp.augmentPending = true;
      st.pvp.augmentChoices = PVP.rollAugmentChoices(st.ante, st.flags.pvpPickedAugments, st);
    }
    startBlind(st);
  }
  session.bot.blinds[2].bossId = session.me.blinds[2].bossId;
  session.bot.blinds[2].name = session.me.blinds[2].name;

  // Bot picks a random augment if Ante 2/4/6
  if (session.bot.pvp.augmentPending && session.bot.pvp.augmentChoices.length > 0) {
    const pickAug = session.bot.pvp.augmentChoices[0];
    const augRes = PVP.applyAugment(session.bot, session.me, pickAug);
    if (augRes.ok) {
      session.bot = augRes.actor;
      session.me = augRes.opponent;
      session.bot.pvp.augmentPending = false;
      session.bot.pvp.augmentChoices = [];
    }
  }
  return sd;
}
