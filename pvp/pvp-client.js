/**
 * BALATRO-WEB 온라인 1v1 PvP 클라이언트 연결 및 상태 관리 레이어 (Stages 3, 5, 9)
 *
 * 특징:
 * - 기본값 window.GAME_MODE = 'single' (싱글플레이 저장 balatro_web_v8_save 100% 보호)
 * - Firebase Auth(익명 / 선택적 Google 로그인)
 * - Realtime Database 연결 상태(/.info/connected) & 서버 시간 오프셋(/.info/serverTimeOffset)
 * - onDisconnect() 프레즌스 추적 + 하트비트(15초) + 재접속 상태 복구(resumeMatch)
 * - actionId 생성 및 중복 전송 방지(pendingActions)
 * - Cloud Functions 미배포(Spark 무료 플랜) 시 크래시 없이 친절한 'functions_not_deployed' 응답 반환
 */
import { FIREBASE_CONFIG, isFirebaseConfigured } from "./firebase-config.js";

const FIREBASE_SDK_VERSION = "10.14.1";
const SDK_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
const FUNCTIONS_REGION = "asia-southeast1";
const PVP_SESSION_KEY = "balatro_pvp_session_v1";
const HEARTBEAT_MS = 15000;

let actionSeq = 0;

const state = {
  status: "idle", // 'idle' | 'unconfigured' | 'connecting' | 'ready' | 'offline' | 'error'
  connected: false,
  serverTimeOffsetMs: 0,
  user: null,
  lastError: null,
  functionsStatus: "unknown", // 'unknown' | 'available' | 'not_deployed'
  matchId: null,
  roomCode: null,
  publicMatch: null,
  privateMatch: null,
  presence: {},
  lastShowdown: null,
  pendingActions: [],
  app: null,
  auth: null,
  db: null,
  functions: null,
  sdk: null
};

const listeners = new Set();
const matchUnsubs = [];
let heartbeatTimer = null;

function notify() {
  const snap = getSnapshot();
  for (const fn of listeners) {
    try { fn(snap); } catch (_) {}
  }
}

function savePvpSession() {
  try {
    if (state.matchId) {
      localStorage.setItem(PVP_SESSION_KEY, JSON.stringify({
        matchId: state.matchId,
        roomCode: state.roomCode,
        updatedAt: getServerNow()
      }));
    } else {
      localStorage.removeItem(PVP_SESSION_KEY);
    }
  } catch (_) {}
}

export function loadPvpSession() {
  try {
    const raw = localStorage.getItem(PVP_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function clearPvpSession() {
  state.matchId = null;
  state.roomCode = null;
  state.publicMatch = null;
  state.privateMatch = null;
  state.presence = {};
  state.lastShowdown = null;
  detachMatchListeners();
  stopHeartbeat();
  savePvpSession();
  notify();
}

export function getSnapshot() {
  const uid = state.user ? state.user.uid : null;
  let opponent = null;
  let opponentPresence = null;
  if (state.publicMatch && state.publicMatch.players && uid) {
    const oppUid = Object.keys(state.publicMatch.players).find((k) => k !== uid);
    if (oppUid) {
      opponent = state.publicMatch.players[oppUid];
      opponentPresence = state.presence ? state.presence[oppUid] || null : null;
    }
  }
  return {
    status: state.status,
    connected: state.connected,
    serverTimeOffsetMs: state.serverTimeOffsetMs,
    serverNow: getServerNow(),
    uid,
    isAnonymous: state.user ? Boolean(state.user.isAnonymous) : null,
    displayName: state.user ? (state.user.displayName || null) : null,
    mode: getGameMode(),
    configured: isFirebaseConfigured(FIREBASE_CONFIG),
    functionsStatus: state.functionsStatus,
    matchId: state.matchId,
    roomCode: state.roomCode,
    publicMatch: state.publicMatch,
    privateMatch: state.privateMatch,
    opponent,
    opponentPresence,
    lastShowdown: state.lastShowdown,
    pendingCount: state.pendingActions.length,
    lastError: state.lastError
  };
}

export function subscribe(fn) {
  if (typeof fn !== "function") return () => {};
  listeners.add(fn);
  try { fn(getSnapshot()); } catch (_) {}
  return () => listeners.delete(fn);
}

export function getGameMode() {
  return window.GAME_MODE === "pvp" ? "pvp" : "single";
}

export function setGameMode(mode) {
  window.GAME_MODE = mode === "pvp" ? "pvp" : "single";
  if (window.GAME_MODE === "single") {
    stopHeartbeat();
  }
  notify();
  return window.GAME_MODE;
}

export function getServerNow() {
  return Date.now() + state.serverTimeOffsetMs;
}

export function generateActionId() {
  actionSeq += 1;
  const rnd = Math.floor(Date.now() % 100000).toString(36);
  return `act_${getServerNow()}_${actionSeq}_${rnd}`;
}

export async function initFirebase() {
  if (state.status === "ready" || state.status === "connecting") return getSnapshot();

  if (!isFirebaseConfigured(FIREBASE_CONFIG)) {
    state.status = "unconfigured";
    state.connected = false;
    notify();
    return getSnapshot();
  }

  state.status = "connecting";
  state.lastError = null;
  notify();

  try {
    const [appMod, authMod, dbMod] = await Promise.all([
      import(`${SDK_BASE}/firebase-app.js`),
      import(`${SDK_BASE}/firebase-auth.js`),
      import(`${SDK_BASE}/firebase-database.js`)
    ]);

    const app = appMod.getApps().length
      ? appMod.getApp()
      : appMod.initializeApp(FIREBASE_CONFIG);
    const auth = authMod.getAuth(app);
    const db = dbMod.getDatabase(app);

    state.app = app;
    state.auth = auth;
    state.db = db;
    state.sdk = { appMod, authMod, dbMod, fnMod: null };

    authMod.onAuthStateChanged(auth, (user) => {
      state.user = user || null;
      notify();
    });

    dbMod.onValue(dbMod.ref(db, ".info/connected"), (snap) => {
      const wasConnected = state.connected;
      state.connected = snap.val() === true;
      if (state.status === "ready" || state.status === "offline") {
        state.status = state.connected ? "ready" : "offline";
      }
      if (state.connected && !wasConnected && state.matchId && state.user) {
        setupPresence(state.matchId, state.user.uid);
      }
      notify();
    });

    dbMod.onValue(dbMod.ref(db, ".info/serverTimeOffset"), (snap) => {
      const val = snap.val();
      state.serverTimeOffsetMs = typeof val === "number" && Number.isFinite(val) ? val : 0;
      notify();
    });

    state.status = state.connected ? "ready" : "offline";
    notify();
    return getSnapshot();
  } catch (err) {
    state.status = "error";
    state.lastError = String(err && err.message ? err.message : err);
    notify();
    return getSnapshot();
  }
}

async function ensureFunctionsModule() {
  if (!state.sdk || !state.app) return null;
  if (state.functions && state.sdk.fnMod) return { fnMod: state.sdk.fnMod, functions: state.functions };
  try {
    const fnMod = await import(`${SDK_BASE}/firebase-functions.js`);
    const functions = fnMod.getFunctions(state.app, FUNCTIONS_REGION);
    state.sdk.fnMod = fnMod;
    state.functions = functions;
    return { fnMod, functions };
  } catch (_) {
    return null;
  }
}

export async function callServerFunction(name, payload = {}) {
  const snap = await initFirebase();
  if (!snap.configured) {
    return { ok: false, error: "FIREBASE_UNCONFIGURED" };
  }
  if (!state.user) {
    await signInAnonymous();
  }
  const fns = await ensureFunctionsModule();
  if (!fns) {
    state.functionsStatus = "not_deployed";
    notify();
    return {
      ok: false,
      error: "FUNCTIONS_NOT_DEPLOYED",
      message: "Cloud Functions 서버가 아직 배포되지 않았습니다. (무료 Spark 플랜 유지 중)"
    };
  }
  try {
    const callable = fns.fnMod.httpsCallable(fns.functions, name);
    const res = await callable(payload);
    state.functionsStatus = "available";
    notify();
    return res && res.data ? res.data : { ok: true };
  } catch (err) {
    const code = String(err && err.code ? err.code : "");
    const msg = String(err && err.message ? err.message : err);
    const likelyNotDeployed =
      code.includes("not-found") ||
      code.includes("internal") ||
      code.includes("unavailable") ||
      msg.includes("CORS") ||
      msg.includes("Failed to fetch");
    if (likelyNotDeployed) {
      state.functionsStatus = "not_deployed";
    }
    notify();
    return {
      ok: false,
      error: likelyNotDeployed ? "FUNCTIONS_NOT_DEPLOYED" : (code || "FUNCTION_CALL_FAILED"),
      message: likelyNotDeployed
        ? "Cloud Functions 서버가 아직 배포되지 않았습니다. Blaze 플랜 승인 및 배포 후 실시간 1v1 매칭이 활성화됩니다."
        : msg
    };
  }
}

export async function signInAnonymous() {
  const snap = await initFirebase();
  if (snap.status === "unconfigured" || !state.auth || !state.sdk) return null;
  if (state.auth.currentUser) return state.auth.currentUser;
  const cred = await state.sdk.authMod.signInAnonymously(state.auth);
  return cred.user;
}

export async function signInWithGoogle() {
  const snap = await initFirebase();
  if (snap.status === "unconfigured" || !state.auth || !state.sdk) return null;
  const provider = new state.sdk.authMod.GoogleAuthProvider();
  const cred = await state.sdk.authMod.signInWithPopup(state.auth, provider);
  return cred.user;
}

export async function signOutPvp() {
  clearPvpSession();
  if (!state.auth || !state.sdk) return;
  await state.sdk.authMod.signOut(state.auth);
}

function detachMatchListeners() {
  while (matchUnsubs.length) {
    const fn = matchUnsubs.pop();
    try { fn(); } catch (_) {}
  }
}

function stopHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function setupPresence(matchId, uid) {
  if (!state.db || !state.sdk || !matchId || !uid) return;
  const { dbMod } = state.sdk;
  const presRef = dbMod.ref(state.db, `matches/${matchId}/presence/${uid}`);
  try {
    dbMod.onDisconnect(presRef).set({
      online: false,
      lastSeen: dbMod.serverTimestamp()
    });
    dbMod.set(presRef, {
      online: true,
      connectedAt: dbMod.serverTimestamp(),
      lastSeen: dbMod.serverTimestamp()
    });
  } catch (_) {}

  stopHeartbeat();
  heartbeatTimer = setInterval(() => {
    if (!state.connected || !state.matchId || !state.user || getGameMode() !== "pvp") return;
    try {
      dbMod.update(dbMod.ref(state.db, `matches/${state.matchId}/presence/${state.user.uid}`), {
        online: true,
        lastSeen: dbMod.serverTimestamp()
      });
    } catch (_) {}
  }, HEARTBEAT_MS);
}

export function attachMatchListeners(matchId) {
  detachMatchListeners();
  if (!state.db || !state.sdk || !state.user || !matchId) return;
  const { dbMod } = state.sdk;
  const uid = state.user.uid;

  matchUnsubs.push(dbMod.onValue(dbMod.ref(state.db, `matches/${matchId}/public`), (snap) => {
    state.publicMatch = snap.val() || null;
    notify();
  }));
  matchUnsubs.push(dbMod.onValue(dbMod.ref(state.db, `matches/${matchId}/private/${uid}`), (snap) => {
    state.privateMatch = snap.val() || null;
    notify();
  }));
  matchUnsubs.push(dbMod.onValue(dbMod.ref(state.db, `matches/${matchId}/presence`), (snap) => {
    state.presence = snap.val() || {};
    notify();
  }));
  matchUnsubs.push(dbMod.onValue(dbMod.ref(state.db, `matches/${matchId}/showdown`), (snap) => {
    state.lastShowdown = snap.val() || null;
    notify();
  }));

  setupPresence(matchId, uid);
}

export async function createRoom(options = {}) {
  const res = await callServerFunction("createRoom", {
    displayName: options.displayName || "플레이어 1",
    deckId: options.deckId || "red",
    stake: options.stake || 1
  });
  if (res && res.ok && res.matchId) {
    state.matchId = res.matchId;
    state.roomCode = res.roomCode;
    savePvpSession();
    setGameMode("pvp");
    attachMatchListeners(res.matchId);
  }
  return res;
}

export async function joinRoom(roomCode, options = {}) {
  const code = String(roomCode || "").trim();
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: "INVALID_ROOM_CODE", message: "6자리 숫자 방 코드를 입력해 주세요." };
  }
  const res = await callServerFunction("joinRoom", {
    roomCode: code,
    displayName: options.displayName || "플레이어 2",
    deckId: options.deckId || "red"
  });
  if (res && res.ok && res.matchId) {
    state.matchId = res.matchId;
    state.roomCode = res.roomCode;
    savePvpSession();
    setGameMode("pvp");
    attachMatchListeners(res.matchId);
  }
  return res;
}

export async function submitAction(type, data = {}) {
  if (!state.matchId) return { ok: false, error: "NO_ACTIVE_MATCH" };
  const actionKey = `${type}:${JSON.stringify(data)}`;
  if (state.pendingActions.includes(actionKey)) {
    return { ok: false, error: "ACTION_IN_FLIGHT" };
  }
  const actionId = generateActionId();
  state.pendingActions.push(actionKey);
  notify();
  try {
    return await callServerFunction("submitAction", {
      matchId: state.matchId,
      actionId,
      type,
      data
    });
  } finally {
    state.pendingActions = state.pendingActions.filter((k) => k !== actionKey);
    notify();
  }
}

export async function resumeMatch(matchId = null) {
  const target = matchId || (loadPvpSession() || {}).matchId;
  if (!target) return { ok: false, error: "NO_SAVED_MATCH" };
  const res = await callServerFunction("resumeMatch", { matchId: target });
  if (res && res.ok) {
    state.matchId = res.matchId;
    state.publicMatch = res.publicState || null;
    state.privateMatch = res.privateState || null;
    state.presence = res.presence || {};
    state.lastShowdown = res.lastShowdown || null;
    state.roomCode = res.publicState ? res.publicState.roomCode : null;
    savePvpSession();
    setGameMode("pvp");
    attachMatchListeners(target);
  }
  return res;
}

const pvpClient = {
  initFirebase,
  signInAnonymous,
  signInWithGoogle,
  signOutPvp,
  callServerFunction,
  createRoom,
  joinRoom,
  submitAction,
  resumeMatch,
  attachMatchListeners,
  loadPvpSession,
  clearPvpSession,
  generateActionId,
  getSnapshot,
  subscribe,
  getGameMode,
  setGameMode,
  getServerNow,
  isConfigured: () => isFirebaseConfigured(FIREBASE_CONFIG)
};

if (typeof window !== "undefined") {
  window.BalatroPvpClient = pvpClient;
  // 미설정 또는 미배포 상태에서도 예외 없이 안전 대기 (싱글플레이 무영향)
  initFirebase();
}
