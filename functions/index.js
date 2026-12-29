/**
 * BALATRO-WEB 온라인 1v1 PvP 서버 권위 Cloud Functions (Stage 6, 7, 9)
 *
 * 중요:
 * - 실제 Firebase Cloud Functions 배포는 Blaze(종량제) 플랜 전환 후 사용자가 직접 승인/실행합니다.
 * - 모든 비즈니스 로직은 순수 핸들러(createHandlers(db, nowFn, randomSeedFn))로 분리되어 있어
 *   과금/배포 없이도 Node.js 인메모리 RTDB 목(mock)으로 100% 단위 테스트가 가능합니다.
 */
'use strict';

const engine = require('./game-engine');

const DISCONNECT_TIMEOUT_MS = 90 * 1000;
const MATCH_REGION = 'asia-southeast1';

function makeRoomCode(seedInt) {
  const n = Math.abs(Math.floor(seedInt)) % 900000;
  return String(100000 + n);
}

function makeMatchId(now, seedInt) {
  return `m_${now}_${Math.abs(Math.floor(seedInt)).toString(36).slice(0, 6)}`;
}

/**
 * Firebase RTDB 의존성을 주입받는 순수 핸들러 팩토리.
 * db 인터페이스: { get(path), set(path, val), update(path, patch), transaction(path, fn), serverTimestamp() }
 */
function createHandlers(db, options = {}) {
  const nowFn = typeof options.nowFn === 'function' ? options.nowFn : () => Date.now();
  const seedFn = typeof options.seedFn === 'function'
    ? options.seedFn
    : () => Math.floor(nowFn() ^ (process.hrtime ? Number(process.hrtime.bigint() & 0xffffffffn) : 1234567));

  function sanitizePublicPlayer(pState, uid, displayName) {
    return {
      uid,
      displayName: displayName || '플레이어',
      hp: pState.hp,
      maxHp: pState.maxHp,
      ante: pState.ante,
      blindIndex: pState.blindIndex,
      money: pState.money,
      roundScore: pState.roundScore || 0,
      handsLeft: pState.handsLeft,
      discardsLeft: pState.discardsLeft,
      jokerCount: (pState.jokers || []).length,
      jokerIds: (pState.jokers || []).map(j => j.id),
      disabledJokerCount: (pState.disabledJokerUids || []).length,
      rerollTax: pState.rerollTax || 0,
      insuranceCharges: pState.insuranceCharges || 0,
      pickedAugments: pState.pickedAugments || [],
      ready: Boolean(pState.ready),
      augmentPending: Boolean(pState.augmentPending)
    };
  }

  function buildPrivatePayload(pState) {
    return {
      deckId: pState.deckId,
      stake: pState.stake,
      ante: pState.ante,
      blindIndex: pState.blindIndex,
      hp: pState.hp,
      maxHp: pState.maxHp,
      money: pState.money,
      handSize: pState.handSize,
      maxHands: pState.maxHands,
      maxDiscards: pState.maxDiscards,
      handsLeft: pState.handsLeft,
      discardsLeft: pState.discardsLeft,
      maxJokers: pState.maxJokers,
      maxCons: pState.maxCons,
      jokers: pState.jokers || [],
      consumables: pState.consumables || [],
      vouchers: pState.vouchers || [],
      activeTags: pState.activeTags || [],
      pendingPacks: pState.pendingPacks || [],
      pickedAugments: pState.pickedAugments || [],
      disabledJokerUids: pState.disabledJokerUids || [],
      rerollTax: pState.rerollTax || 0,
      blackMarketFreeJoker: Boolean(pState.blackMarketFreeJoker),
      insuranceCharges: pState.insuranceCharges || 0,
      handLevels: pState.handLevels || {},
      hand: pState.hand || [],
      deck: pState.deck || [],
      discardPile: pState.discardPile || [],
      shopStock: pState.shopStock || [],
      roundScore: pState.roundScore || 0,
      rerollsUsed: pState.rerollsUsed || 0,
      sortMode: pState.sortMode || 'rank',
      ready: Boolean(pState.ready),
      augmentPending: Boolean(pState.augmentPending),
      augmentChoices: pState.augmentChoices || [],
      lastPlayedHandType: pState.lastPlayedHandType || null,
      _uidSeq: pState._uidSeq || 1,
      _rngStep: pState._rngStep || 0
    };
  }

  function nextRng(pState, matchSeed, uid) {
    pState._rngStep = (pState._rngStep || 0) + 1;
    let hash = (matchSeed || 1) >>> 0;
    const tag = `${uid}:${pState._rngStep}:${pState.ante}`;
    for (let i = 0; i < tag.length; i++) {
      hash = ((hash << 5) - hash + tag.charCodeAt(i)) >>> 0;
    }
    return engine.createSeededRng(hash || 1);
  }

  async function createRoomHandler(uid, payload = {}) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    const now = nowFn();
    const deckId = engine.DECK_MAP[payload.deckId] ? payload.deckId : 'red';
    const stake = Math.max(1, Math.min(8, Number(payload.stake) || 1));
    const displayName = String(payload.displayName || '플레이어 1').slice(0, 24);
    const seed = Math.abs(seedFn()) || 1;
    let roomCode = makeRoomCode(seed);

    // Avoid collision
    const existing = await db.get(`rooms/${roomCode}`);
    if (existing && existing.status === 'waiting') {
      roomCode = makeRoomCode(seed + 7919);
    }

    const matchId = makeMatchId(now, seed);
    const p1State = engine.initPvpPlayerState(deckId, stake, seed);

    await db.set(`rooms/${roomCode}`, {
      roomCode,
      matchId,
      hostUid: uid,
      status: 'waiting',
      playerCount: 1,
      players: { [uid]: { uid, displayName, joinedAt: db.serverTimestamp() } },
      createdAt: db.serverTimestamp()
    });

    await db.set(`matches/${matchId}/public`, {
      matchId,
      roomCode,
      status: 'waiting',
      ante: 1,
      blindIndex: 0,
      seed,
      players: { [uid]: sanitizePublicPlayer(p1State, uid, displayName) },
      playerOrder: [uid],
      createdAt: db.serverTimestamp(),
      updatedAt: db.serverTimestamp()
    });

    await db.set(`matches/${matchId}/private/${uid}`, buildPrivatePayload(p1State));
    await db.set(`matches/${matchId}/presence/${uid}`, {
      online: true,
      connectedAt: db.serverTimestamp(),
      lastSeen: db.serverTimestamp()
    });

    return { ok: true, roomCode, matchId, status: 'waiting', seed };
  }

  async function joinRoomHandler(uid, payload = {}) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    const roomCode = String(payload.roomCode || '').trim();
    if (!/^\d{6}$/.test(roomCode)) return { ok: false, error: 'INVALID_ROOM_CODE' };
    const displayName = String(payload.displayName || '플레이어 2').slice(0, 24);
    const deckId = engine.DECK_MAP[payload.deckId] ? payload.deckId : 'red';

    const room = await db.get(`rooms/${roomCode}`);
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.players && room.players[uid]) {
      return { ok: true, roomCode, matchId: room.matchId, status: room.status, rejoined: true };
    }
    if (room.status !== 'waiting' || (room.playerCount || 0) >= 2) {
      return { ok: false, error: 'ROOM_FULL' };
    }

    const matchId = room.matchId;
    const pub = await db.get(`matches/${matchId}/public`);
    if (!pub) return { ok: false, error: 'MATCH_NOT_FOUND' };

    const p2State = engine.initPvpPlayerState(deckId, 1, (pub.seed || 1) + 997);
    const nextOrder = [...(pub.playerOrder || []), uid];

    await db.update(`rooms/${roomCode}`, {
      status: 'playing',
      playerCount: nextOrder.length,
      [`players/${uid}`]: { uid, displayName, joinedAt: db.serverTimestamp() }
    });

    await db.update(`matches/${matchId}/public`, {
      status: 'playing',
      playerOrder: nextOrder,
      [`players/${uid}`]: sanitizePublicPlayer(p2State, uid, displayName),
      updatedAt: db.serverTimestamp()
    });

    await db.set(`matches/${matchId}/private/${uid}`, buildPrivatePayload(p2State));
    await db.set(`matches/${matchId}/presence/${uid}`, {
      online: true,
      connectedAt: db.serverTimestamp(),
      lastSeen: db.serverTimestamp()
    });

    return { ok: true, roomCode, matchId, status: 'playing', seed: pub.seed };
  }

  async function resolveShowdownHandler(matchId) {
    const pub = await db.get(`matches/${matchId}/public`);
    if (!pub || !Array.isArray(pub.playerOrder) || pub.playerOrder.length < 2) {
      return { ok: false, error: 'PLAYERS_NOT_READY' };
    }
    const [uidA, uidB] = pub.playerOrder;
    const privA = await db.get(`matches/${matchId}/private/${uidA}`);
    const privB = await db.get(`matches/${matchId}/private/${uidB}`);
    if (!privA || !privB) return { ok: false, error: 'PLAYER_STATE_MISSING' };

    const showdown = engine.resolveShowdownRound(privA, privB, pub.ante || 1);
    privA.hp = showdown.nextHpA;
    privB.hp = showdown.nextHpB;
    privA.ready = false;
    privB.ready = false;
    privA.roundScore = 0;
    privB.roundScore = 0;
    privA.disabledJokerUids = [];
    privB.disabledJokerUids = [];

    const rngA = nextRng(privA, pub.seed, uidA);
    const rngB = nextRng(privB, pub.seed, uidB);

    if (showdown.matchWinner) {
      pub.status = 'finished';
      pub.winnerUid = showdown.matchWinner === 'A' ? uidA : (showdown.matchWinner === 'B' ? uidB : 'draw');
      // Update server-only win/loss stats
      if (showdown.matchWinner === 'A' || showdown.matchWinner === 'B') {
        const winUid = showdown.matchWinner === 'A' ? uidA : uidB;
        const loseUid = showdown.matchWinner === 'A' ? uidB : uidA;
        await db.transaction(`users/${winUid}/wins`, cur => (Number(cur) || 0) + 1);
        await db.transaction(`users/${loseUid}/losses`, cur => (Number(cur) || 0) + 1);
      }
    } else {
      privA.ante = showdown.nextAnte;
      privB.ante = showdown.nextAnte;
      privA.handsLeft = privA.maxHands || 4;
      privB.handsLeft = privB.maxHands || 4;
      privA.discardsLeft = privA.maxDiscards || 3;
      privB.discardsLeft = privB.maxDiscards || 3;
      privA.shopStock = engine.rollShopStock(privA, rngA);
      privB.shopStock = engine.rollShopStock(privB, rngB);

      if (showdown.triggerAugment) {
        privA.augmentPending = true;
        privB.augmentPending = true;
        privA.augmentChoices = engine.rollAugmentChoices(showdown.nextAnte, privA.pickedAugments, rngA);
        privB.augmentChoices = engine.rollAugmentChoices(showdown.nextAnte, privB.pickedAugments, rngB);
      }
    }

    const showdownRecord = Object.assign({}, showdown, {
      uidA,
      uidB,
      resolvedAt: db.serverTimestamp()
    });

    await db.set(`matches/${matchId}/showdown`, showdownRecord);
    await db.set(`matches/${matchId}/private/${uidA}`, buildPrivatePayload(privA));
    await db.set(`matches/${matchId}/private/${uidB}`, buildPrivatePayload(privB));
    await db.update(`matches/${matchId}/public`, {
      status: pub.status,
      ante: showdown.nextAnte,
      winnerUid: pub.winnerUid || null,
      [`players/${uidA}`]: sanitizePublicPlayer(privA, uidA, pub.players[uidA]?.displayName),
      [`players/${uidB}`]: sanitizePublicPlayer(privB, uidB, pub.players[uidB]?.displayName),
      updatedAt: db.serverTimestamp()
    });

    return { ok: true, showdown: showdownRecord };
  }

  /**
   * actionId 멱등성(idempotency) 보장 단일 액션 디스패처.
   * 동일 actionId로 재전송 시 저장된 이전 결과를 그대로 반환하여 중복 보상/파괴를 원천 차단합니다.
   */
  async function submitActionHandler(uid, payload = {}) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    const { matchId, actionId, type, data = {} } = payload;
    if (!matchId || !actionId || !type) {
      return { ok: false, error: 'MISSING_ACTION_FIELDS' };
    }

    const actionPath = `matches/${matchId}/actions/${uid}/${actionId}`;
    const existingAction = await db.get(actionPath);
    if (existingAction && existingAction.result) {
      return Object.assign({}, existingAction.result, { duplicate: true });
    }

    const pub = await db.get(`matches/${matchId}/public`);
    if (!pub) return { ok: false, error: 'MATCH_NOT_FOUND' };
    if (!pub.players || !pub.players[uid]) return { ok: false, error: 'NOT_MATCH_PLAYER' };
    if (pub.status !== 'playing') return { ok: false, error: 'MATCH_NOT_ACTIVE' };

    const opponentUid = (pub.playerOrder || []).find(id => id !== uid) || null;
    let priv = await db.get(`matches/${matchId}/private/${uid}`);
    if (!priv) return { ok: false, error: 'PLAYER_STATE_MISSING' };

    const rng = nextRng(priv, pub.seed, uid);
    let result = { ok: false, error: 'UNKNOWN_ACTION_TYPE' };
    let oppUpdated = null;

    if (type === 'submitHand') {
      const cardIds = Array.isArray(data.cardUids) ? data.cardUids : (Array.isArray(data.cardIds) ? data.cardIds : []);
      const res = engine.resolvePlayedHand(priv, cardIds, rng);
      priv = res.nextState;
      priv.roundScore = (priv.roundScore || 0) + (res.finalScore || 0);
      engine.drawUpToHandSize(priv, rng);
      result = {
        ok: true,
        type,
        finalScore: res.finalScore,
        roundScore: priv.roundScore,
        handsLeft: priv.handsLeft,
        events: res.events
      };
    } else if (type === 'discardHand') {
      const res = engine.discardCards(priv, data.cardUids || [], rng);
      priv = res.nextState;
      result = { ok: res.ok, error: res.error, discardedCount: res.discardedCount, events: res.events };
    } else if (type === 'shopAction') {
      if (data.op === 'buy') {
        const res = engine.buyShopItem(priv, Number(data.itemIndex), rng);
        priv = res.nextState;
        result = { ok: res.ok, error: res.error, cost: res.cost, usedBlackMarket: res.usedBlackMarket };
      } else if (data.op === 'reroll') {
        const cost = engine.getEffectiveRerollCost(priv);
        if ((priv.money || 0) < cost) {
          result = { ok: false, error: 'INSUFFICIENT_FUNDS', cost };
        } else {
          priv.money -= cost;
          priv.rerollsUsed = (priv.rerollsUsed || 0) + 1;
          priv.shopStock = engine.rollShopStock(priv, rng);
          result = { ok: true, cost, rerollsUsed: priv.rerollsUsed };
        }
      } else if (data.op === 'sellJoker') {
        const res = engine.sellJoker(priv, data.jokerUid);
        priv = res.nextState;
        result = { ok: res.ok, error: res.error, value: res.value };
      } else if (data.op === 'sellConsumable') {
        const res = engine.sellConsumable(priv, data.consUid);
        priv = res.nextState;
        result = { ok: res.ok, error: res.error, value: res.value };
      }
    } else if (type === 'buyVoucher') {
      const res = engine.buyVoucher(priv, data.voucherId);
      priv = res.nextState;
      result = { ok: res.ok, error: res.error, voucherId: res.voucherId, cost: res.cost };
    } else if (type === 'useConsumable') {
      const res = engine.applyTarotOrSpectral(priv, data.kind, data.id, data.targetUids || [], rng);
      priv = res.nextState;
      result = { ok: res.ok, error: res.error, events: res.events };
    } else if (type === 'openPack') {
      const res = engine.openBoosterPack(priv, data.packId, rng);
      priv = res.nextState;
      result = { ok: res.ok, error: res.error, packState: res.packState };
    } else if (type === 'pickAugment') {
      if (!priv.augmentPending) {
        result = { ok: false, error: 'NO_AUGMENT_PENDING' };
      } else if (!opponentUid) {
        result = { ok: false, error: 'NO_OPPONENT' };
      } else if (Array.isArray(priv.augmentChoices) && priv.augmentChoices.length > 0 && !priv.augmentChoices.includes(data.augmentId)) {
        result = { ok: false, error: 'AUGMENT_NOT_IN_CHOICES' };
      } else {
        const oppPriv = await db.get(`matches/${matchId}/private/${opponentUid}`);
        const res = engine.applyAugment(priv, oppPriv, data.augmentId, rng);
        priv = res.actor;
        priv.augmentPending = false;
        priv.augmentChoices = [];
        oppUpdated = res.opponent;
        result = { ok: res.ok, error: res.error, blocked: res.blocked, events: res.events };
      }
    } else if (type === 'readyShowdown') {
      priv.ready = true;
      result = { ok: true, ready: true };
    }

    await db.set(actionPath, {
      actionId,
      type,
      result,
      createdAt: db.serverTimestamp()
    });

    await db.set(`matches/${matchId}/private/${uid}`, buildPrivatePayload(priv));
    const pubPatch = {
      [`players/${uid}`]: sanitizePublicPlayer(priv, uid, pub.players[uid]?.displayName),
      updatedAt: db.serverTimestamp()
    };

    if (oppUpdated && opponentUid) {
      await db.set(`matches/${matchId}/private/${opponentUid}`, buildPrivatePayload(oppUpdated));
      pubPatch[`players/${opponentUid}`] = sanitizePublicPlayer(oppUpdated, opponentUid, pub.players[opponentUid]?.displayName);
    }
    await db.update(`matches/${matchId}/public`, pubPatch);

    // Check if both players are ready for showdown
    if (type === 'readyShowdown' && opponentUid) {
      const oppPriv = await db.get(`matches/${matchId}/private/${opponentUid}`);
      if (oppPriv && oppPriv.ready) {
        const sdRes = await resolveShowdownHandler(matchId);
        result.showdownTriggered = true;
        result.showdown = sdRes.showdown;
      }
    }

    return result;
  }

  async function resumeMatchHandler(uid, matchId) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    if (!matchId) return { ok: false, error: 'MISSING_MATCH_ID' };
    const pub = await db.get(`matches/${matchId}/public`);
    if (!pub) return { ok: false, error: 'MATCH_NOT_FOUND' };
    if (!pub.players || !pub.players[uid]) return { ok: false, error: 'NOT_MATCH_PLAYER' };
    const priv = await db.get(`matches/${matchId}/private/${uid}`);
    const showdown = await db.get(`matches/${matchId}/showdown`);
    const presence = await db.get(`matches/${matchId}/presence`);

    await db.set(`matches/${matchId}/presence/${uid}`, {
      online: true,
      connectedAt: db.serverTimestamp(),
      lastSeen: db.serverTimestamp()
    });

    return {
      ok: true,
      matchId,
      publicState: pub,
      privateState: priv,
      lastShowdown: showdown || null,
      presence: presence || {},
      serverNow: nowFn()
    };
  }

  async function handleDisconnectTimeoutHandler(matchId, disconnectedUid) {
    const pub = await db.get(`matches/${matchId}/public`);
    if (!pub || pub.status !== 'playing') return { ok: false, error: 'MATCH_NOT_ACTIVE' };
    const pres = await db.get(`matches/${matchId}/presence/${disconnectedUid}`);
    const now = nowFn();
    if (!pres || pres.online === true) return { ok: false, error: 'PLAYER_ONLINE' };
    const elapsed = now - (Number(pres.lastSeen) || 0);
    if (elapsed < DISCONNECT_TIMEOUT_MS) {
      return { ok: false, error: 'TIMEOUT_NOT_REACHED', remainingMs: DISCONNECT_TIMEOUT_MS - elapsed };
    }
    const winnerUid = (pub.playerOrder || []).find(id => id !== disconnectedUid) || null;
    await db.update(`matches/${matchId}/public`, {
      status: 'finished',
      winnerUid,
      endReason: 'disconnect_forfeit',
      updatedAt: db.serverTimestamp()
    });
    if (winnerUid) {
      await db.transaction(`users/${winnerUid}/wins`, cur => (Number(cur) || 0) + 1);
      await db.transaction(`users/${disconnectedUid}/losses`, cur => (Number(cur) || 0) + 1);
    }
    return { ok: true, forfeitedUid: disconnectedUid, winnerUid };
  }

  return {
    createRoomHandler,
    joinRoomHandler,
    submitActionHandler,
    resolveShowdownHandler,
    resumeMatchHandler,
    handleDisconnectTimeoutHandler
  };
}

// Export pure handlers for Node.js unit testing without Firebase Admin runtime
module.exports = {
  DISCONNECT_TIMEOUT_MS,
  MATCH_REGION,
  createHandlers
};

// When running inside Firebase Cloud Functions runtime, register HTTPS callable functions
if (process.env.FUNCTIONS_EMULATOR || process.env.K_SERVICE || process.env.FUNCTION_TARGET) {
  const admin = require('firebase-admin');
  const { onCall, HttpsError } = require('firebase-functions/v2/https');
  if (!admin.apps.length) admin.initializeApp();
  const rawDb = admin.database();
  const dbAdapter = {
    async get(path) {
      const snap = await rawDb.ref(path).once('value');
      return snap.val();
    },
    async set(path, val) {
      await rawDb.ref(path).set(val);
    },
    async update(path, patch) {
      await rawDb.ref(path).update(patch);
    },
    async transaction(path, fn) {
      await rawDb.ref(path).transaction(fn);
    },
    serverTimestamp() {
      return admin.database.ServerValue.TIMESTAMP;
    }
  };
  const h = createHandlers(dbAdapter);

  const requireAuth = (req) => {
    if (!req.auth || !req.auth.uid) {
      throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
    }
    return req.auth.uid;
  };

  exports.createRoom = onCall({ region: MATCH_REGION }, (req) => h.createRoomHandler(requireAuth(req), req.data || {}));
  exports.joinRoom = onCall({ region: MATCH_REGION }, (req) => h.joinRoomHandler(requireAuth(req), req.data || {}));
  exports.submitAction = onCall({ region: MATCH_REGION }, (req) => h.submitActionHandler(requireAuth(req), req.data || {}));
  exports.resumeMatch = onCall({ region: MATCH_REGION }, (req) => h.resumeMatchHandler(requireAuth(req), req.data?.matchId));
}
