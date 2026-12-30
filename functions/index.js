/**
 * ROYAL FLUSH — Server-Authoritative 1v1 PvP Cloud Functions (v2, region asia-southeast1)
 * Pure handler factory `createHandlers(db, options)` enables 100% unit testing without Blaze deployment.
 */
import {
  advanceBlindPointer, applyAction, DATA, enterShop, newRun, openBoosterPack, PVP, startBlind
} from './core/index.js';

export const DISCONNECT_TIMEOUT_MS = 90 * 1000;
export const MATCH_REGION = 'asia-southeast1';

function makeRoomCode(seedInt) {
  const n = Math.abs(Math.floor(seedInt)) % 900000;
  return String(100000 + n);
}

function makeMatchId(now, seedInt) {
  return `m_${now}_${Math.abs(Math.floor(seedInt)).toString(36).slice(0, 6)}`;
}

function summarizePublicPlayer(pState, uid, displayName, hp) {
  return {
    uid,
    displayName: displayName || '플레이어',
    hp,
    maxHp: PVP.PVP_MAX_HP,
    ante: pState.ante,
    blindIndex: pState.blindIndex,
    phase: pState.phase,
    money: pState.money,
    roundScore: pState.roundScore || 0,
    target: pState.target || 300,
    handsLeft: pState.handsLeft,
    discardsLeft: pState.discardsLeft,
    jokerCount: (pState.jokers || []).length,
    jokerIds: (pState.jokers || []).map(j => j.id),
    jokers: (pState.jokers || []).map(j => ({
      id: j.id,
      uid: j.uid,
      edition: j.edition || null,
      disabled: Boolean(j.disabled)
    })),
    rerollTax: pState.flags?.pvpRerollTax || 0,
    insuranceCharges: pState.flags?.pvpInsurance || 0,
    pickedAugments: pState.flags?.pvpPickedAugments || [],
    incomingHexes: pState.flags?.pvpIncomingHexes || [],
    activeHexes: pState.flags?.pvpActiveHexes || [],
    selfBounty: Boolean(pState.flags?.pvpSelfBounty),
    hexSentThisShop: Boolean(pState.flags?.pvpHexSentThisShop),
    freeJoker: Boolean(pState.flags?.pvpFreeJoker),
    ready: pState.phase === 'pvpWaiting',
    augmentPending: Boolean(pState.pvp?.augmentPending)
  };
}

export function createHandlers(db, options = {}) {
  const nowFn = typeof options.nowFn === 'function' ? options.nowFn : () => Date.now();
  const seedFn = typeof options.seedFn === 'function'
    ? options.seedFn
    : () => Math.floor(nowFn() ^ Math.floor(Math.random() * 0x7fffffff));

  async function createRoomHandler(uid, payload = {}) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    const now = nowFn();
    const deckId = DATA.DECK_MAP[payload.deckId] ? payload.deckId : 'red';
    const stakeId = Math.max(1, Math.min(8, Number(payload.stakeId) || 1));
    const displayName = String(payload.displayName || '플레이어 1').slice(0, 24);
    const seedInt = Math.abs(seedFn()) || 1;

    let roomCode = makeRoomCode(seedInt);
    for (let i = 0; i < 8; i++) {
      const existing = await db.get(`rooms/${roomCode}`);
      if (!existing || existing.status === 'closed') break;
      roomCode = makeRoomCode(seedInt + i * 7919);
    }

    await db.set(`rooms/${roomCode}`, {
      roomCode,
      hostUid: uid,
      hostName: displayName,
      deckId,
      stakeId,
      status: 'waiting',
      matchId: null,
      createdAt: now
    });

    return { ok: true, roomCode, status: 'waiting' };
  }

  async function joinRoomHandler(uid, payload = {}) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    const roomCode = String(payload.roomCode || '').trim();
    if (!/^\d{6}$/.test(roomCode)) return { ok: false, error: 'INVALID_ROOM_CODE' };

    const room = await db.get(`rooms/${roomCode}`);
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.status !== 'waiting') return { ok: false, error: 'ROOM_NOT_WAITING' };
    if (room.hostUid === uid) return { ok: false, error: 'CANNOT_JOIN_OWN_ROOM' };

    const now = nowFn();
    const matchSeedInt = Math.abs(seedFn()) || 1;
    const matchSeed = `PVP_${matchSeedInt}`;
    const matchId = makeMatchId(now, matchSeedInt);
    const guestDeck = DATA.DECK_MAP[payload.deckId] ? payload.deckId : 'red';
    const guestName = String(payload.displayName || '플레이어 2').slice(0, 24);

    // Independent v9 PvP runs (per-player seeds for draws/shops, shared boss seed concept)
    const hostState = newRun({
      deckId: room.deckId, stakeId: room.stakeId, seed: `${matchSeed}_H`, mode: 'pvp',
      pvp: { matchId, matchSeed, hp: PVP.PVP_MAX_HP, augmentPending: false, augmentChoices: [] }
    });
    const guestState = newRun({
      deckId: guestDeck, stakeId: room.stakeId, seed: `${matchSeed}_G`, mode: 'pvp',
      pvp: { matchId, matchSeed, hp: PVP.PVP_MAX_HP, augmentPending: false, augmentChoices: [] }
    });

    // Share identical boss sequence across both players' Ante 1..8
    guestState.blinds[2].bossId = hostState.blinds[2].bossId;
    guestState.blinds[2].name = hostState.blinds[2].name;

    // Immediately start Small Blind for both players
    startBlind(hostState);
    startBlind(guestState);

    const playerOrder = [room.hostUid, uid];
    const pub = {
      matchId,
      roomCode,
      status: 'playing',
      ante: 1,
      blindIndex: 0,
      matchSeed,
      roundStakes: PVP.createRoundStakes(),
      playerOrder,
      players: {
        [room.hostUid]: summarizePublicPlayer(hostState, room.hostUid, room.hostName, PVP.PVP_MAX_HP),
        [uid]: summarizePublicPlayer(guestState, uid, guestName, PVP.PVP_MAX_HP)
      },
      createdAt: now,
      updatedAt: now
    };

    await db.set(`matches/${matchId}/public`, pub);
    await db.set(`matches/${matchId}/private/${room.hostUid}`, hostState);
    await db.set(`matches/${matchId}/private/${uid}`, guestState);
    await db.set(`matches/${matchId}/presence/${room.hostUid}`, { online: true, connectedAt: now, lastSeen: now });
    await db.set(`matches/${matchId}/presence/${uid}`, { online: true, connectedAt: now, lastSeen: now });
    await db.update(`rooms/${roomCode}`, { status: 'started', matchId });

    return { ok: true, matchId, publicState: pub, privateState: guestState };
  }

  async function resolveShowdownHandler(matchId) {
    const pub = await db.get(`matches/${matchId}/public`);
    if (!pub || pub.status !== 'playing') return { ok: false, error: 'MATCH_NOT_ACTIVE' };
    const [uidA, uidB] = pub.playerOrder;
    const privA = await db.get(`matches/${matchId}/private/${uidA}`);
    const privB = await db.get(`matches/${matchId}/private/${uidB}`);

    const stakes = pub.roundStakes || PVP.createRoundStakes();
    const sd = PVP.resolveShowdown(
      { uid: uidA, hp: privA.pvp.hp, roundScore: privA.roundScore, target: privA.target },
      { uid: uidB, hp: privB.pvp.hp, roundScore: privB.roundScore, target: privB.target },
      pub.ante,
      pub.blindIndex,
      {
        stakesMult: stakes.mult,
        bloodBetA: Boolean(privA.flags?.pvpSelfBloodBet),
        bloodBetB: Boolean(privB.flags?.pvpSelfBloodBet)
      }
    );

    privA.pvp.hp = sd.hpAfter[uidA];
    privB.pvp.hp = sd.hpAfter[uidB];

    // Award showdown win bonus, pot and self bounty to round winner
    let potAwarded = 0;
    let bountyAwarded = 0;
    if (sd.roundWinnerUid) {
      const winPriv = sd.roundWinnerUid === uidA ? privA : privB;
      if ((sd.winBonus || 0) > 0) {
        winPriv.money = (winPriv.money || 0) + sd.winBonus;
      }
      if (stakes.pot > 0) {
        winPriv.money = (winPriv.money || 0) + stakes.pot;
        potAwarded = stakes.pot;
      }
      if (winPriv.flags?.pvpSelfBounty) {
        winPriv.money = (winPriv.money || 0) + PVP.GOLD_BOUNTY_BONUS;
        bountyAwarded = PVP.GOLD_BOUNTY_BONUS;
      }
    }
    for (const st of [privA, privB]) {
      if (!st.flags) st.flags = {};
      st.flags.pvpSelfBounty = false;
      st.flags.pvpSelfBloodBet = false;
      st.flags.pvpHexSentThisShop = false;
    }

    const sdRecord = {
      ...sd,
      potAwarded,
      bountyAwarded,
      roundStakes: stakes,
      resolvedAt: nowFn()
    };
    await db.set(`matches/${matchId}/showdown`, sdRecord);

    if (sd.matchOver) {
      pub.status = 'finished';
      pub.winnerUid = sd.matchWinnerUid || null;
      pub.endReason = sd.endReason;
      pub.roundStakes = PVP.createRoundStakes();
      pub.players[uidA] = summarizePublicPlayer(privA, uidA, pub.players[uidA].displayName, privA.pvp.hp);
      pub.players[uidB] = summarizePublicPlayer(privB, uidB, pub.players[uidB].displayName, privB.pvp.hp);
      pub.updatedAt = nowFn();

      await db.set(`matches/${matchId}/public`, pub);
      await db.set(`matches/${matchId}/private/${uidA}`, privA);
      await db.set(`matches/${matchId}/private/${uidB}`, privB);

      if (sd.matchWinnerUid) {
        const loserUid = sd.matchWinnerUid === uidA ? uidB : uidA;
        await db.transaction(`users/${sd.matchWinnerUid}/wins`, cur => (Number(cur) || 0) + 1);
        await db.transaction(`users/${loserUid}/losses`, cur => (Number(cur) || 0) + 1);
      }
      return { ok: true, showdown: sdRecord, matchOver: true };
    }

    // Advance both players into Shop, then next Blind (with Opening + Ante 2..8 Augment drafts!)
    const prevAnte = pub.ante;
    const prevBlindIdx = pub.blindIndex;
    const wasBoss = prevBlindIdx === 2;
    const nextAnte = wasBoss ? prevAnte + 1 : prevAnte;
    const nextBlindIdx = wasBoss ? 0 : prevBlindIdx + 1;

    for (const st of [privA, privB]) {
      const cash = st.cashOut?.total || 0;
      st.money += cash;
      st.cashOut = null;
      advanceBlindPointer(st);
      if (PVP.shouldTriggerAugment(prevAnte, prevBlindIdx, nextAnte)) {
        st.pvp.augmentPending = true;
        st.pvp.augmentChoices = PVP.rollAugmentChoices(nextAnte, st.flags.pvpPickedAugments, st);
      }
      enterShop(st);
    }
    // Keep next boss identical
    privB.blinds[2].bossId = privA.blinds[2].bossId;
    privB.blinds[2].name = privA.blinds[2].name;

    pub.ante = nextAnte;
    pub.blindIndex = nextBlindIdx;
    pub.roundStakes = PVP.createRoundStakes();
    pub.players[uidA] = summarizePublicPlayer(privA, uidA, pub.players[uidA].displayName, privA.pvp.hp);
    pub.players[uidB] = summarizePublicPlayer(privB, uidB, pub.players[uidB].displayName, privB.pvp.hp);
    pub.updatedAt = nowFn();

    await db.set(`matches/${matchId}/public`, pub);
    await db.set(`matches/${matchId}/private/${uidA}`, privA);
    await db.set(`matches/${matchId}/private/${uidB}`, privB);

    return { ok: true, showdown: sdRecord, matchOver: false };
  }

  async function submitActionHandler(uid, payload = {}) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    const { matchId, actionId, action } = payload;
    if (!matchId || !action || !action.type) return { ok: false, error: 'INVALID_PAYLOAD' };

    if (actionId) {
      const seen = await db.get(`matches/${matchId}/actions/${uid}/${actionId}`);
      if (seen) return { ok: true, duplicate: true, ...seen };
    }

    let pub = await db.get(`matches/${matchId}/public`);
    if (!pub || pub.status !== 'playing') return { ok: false, error: 'MATCH_NOT_ACTIVE' };
    if (!pub.players?.[uid]) return { ok: false, error: 'NOT_IN_MATCH' };

    const oppUid = pub.playerOrder.find(id => id !== uid);
    let actorState = await db.get(`matches/${matchId}/private/${uid}`);
    let oppState = await db.get(`matches/${matchId}/private/${oppUid}`);
    let events = [];

    if (action.type === 'pickAugment') {
      if (!actorState.pvp?.augmentPending) return { ok: false, error: 'NO_AUGMENT_PENDING' };
      if (!actorState.pvp.augmentChoices.includes(action.augmentId)) return { ok: false, error: 'INVALID_AUGMENT_CHOICE' };
      const res = PVP.applyAugment(actorState, oppState, action.augmentId);
      if (!res.ok) return { ok: false, error: res.error };
      actorState = res.actor;
      oppState = res.opponent;
      actorState.pvp.augmentPending = false;
      actorState.pvp.augmentChoices = [];
      events = res.events;

      await db.set(`matches/${matchId}/private/${oppUid}`, oppState);
      pub.players[oppUid] = summarizePublicPlayer(oppState, oppUid, pub.players[oppUid].displayName, oppState.pvp.hp);
    } else if (action.type === 'pvpRaise') {
      const res = PVP.applyRaise(actorState, pub.roundStakes || PVP.createRoundStakes(), uid);
      if (!res.ok) return { ok: false, error: res.error };
      actorState = res.actor;
      pub.roundStakes = res.roundStakes;
      events = res.events;
    } else if (action.type === 'buyHex') {
      const res = PVP.applyBuyHex(actorState, oppState, action.hexId);
      if (!res.ok) return { ok: false, error: res.error };
      actorState = res.actor;
      oppState = res.opponent;
      events = res.events;

      await db.set(`matches/${matchId}/private/${oppUid}`, oppState);
      pub.players[oppUid] = summarizePublicPlayer(oppState, oppUid, pub.players[oppUid].displayName, oppState.pvp.hp);
    } else if (action.type === 'nextRound') {
      if (actorState.pvp?.augmentPending) return { ok: false, error: 'AUGMENT_REQUIRED' };
      if (actorState.phase === 'shop') {
        actorState.phase = 'blindSelect';
        startBlind(actorState, events);
      } else {
        return { ok: false, error: 'BAD_PHASE' };
      }
    } else {
      const res = applyAction(actorState, action);
      if (res.error) return { ok: false, error: res.error };
      actorState = res.state;
      events = res.events;
    }

    pub.players[uid] = summarizePublicPlayer(actorState, uid, pub.players[uid].displayName, actorState.pvp.hp);
    pub.updatedAt = nowFn();

    await db.set(`matches/${matchId}/private/${uid}`, actorState);
    await db.set(`matches/${matchId}/public`, pub);

    // Check if both players finished the exact same round -> auto-trigger showdown!
    let showdown = null;
    if (
      actorState.phase === 'pvpWaiting' &&
      oppState.phase === 'pvpWaiting' &&
      actorState.ante === oppState.ante &&
      actorState.blindIndex === oppState.blindIndex
    ) {
      const sdRes = await resolveShowdownHandler(matchId);
      if (sdRes.ok) {
        showdown = sdRes.showdown;
        actorState = await db.get(`matches/${matchId}/private/${uid}`);
        pub = await db.get(`matches/${matchId}/public`);
      }
    }

    const result = { ok: true, events, privateState: actorState, publicState: pub, showdown };
    if (actionId) {
      await db.set(`matches/${matchId}/actions/${uid}/${actionId}`, { ok: true, ts: nowFn() });
    }
    return result;
  }

  async function resumeMatchHandler(uid, matchId) {
    if (!uid || !matchId) return { ok: false, error: 'INVALID_REQUEST' };
    const pub = await db.get(`matches/${matchId}/public`);
    if (!pub || !pub.players?.[uid]) return { ok: false, error: 'MATCH_NOT_FOUND' };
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
      updatedAt: now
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

// Register Firebase Cloud Functions v2 callables only inside Functions runtime
if (process.env.FUNCTIONS_EMULATOR || process.env.K_SERVICE || process.env.FUNCTION_TARGET) {
  const [{ default: admin }, { onCall, HttpsError }] = await Promise.all([
    import('firebase-admin'),
    import('firebase-functions/v2/https')
  ]);
  if (!admin.apps.length) admin.initializeApp();
  const rawDb = admin.database();
  const dbAdapter = {
    async get(path) { return (await rawDb.ref(path).once('value')).val(); },
    async set(path, val) { await rawDb.ref(path).set(val); },
    async update(path, patch) { await rawDb.ref(path).update(patch); },
    async transaction(path, fn) { await rawDb.ref(path).transaction(fn); },
    serverTimestamp() { return admin.database.ServerValue.TIMESTAMP; }
  };
  const h = createHandlers(dbAdapter);
  const requireAuth = (req) => {
    if (!req.auth?.uid) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
    return req.auth.uid;
  };
  globalThis.__rf_exports = {
    createRoom: onCall({ region: MATCH_REGION }, (req) => h.createRoomHandler(requireAuth(req), req.data || {})),
    joinRoom: onCall({ region: MATCH_REGION }, (req) => h.joinRoomHandler(requireAuth(req), req.data || {})),
    submitAction: onCall({ region: MATCH_REGION }, (req) => h.submitActionHandler(requireAuth(req), req.data || {})),
    resumeMatch: onCall({ region: MATCH_REGION }, (req) => h.resumeMatchHandler(requireAuth(req), req.data?.matchId)),
    claimTimeout: onCall({ region: MATCH_REGION }, (req) => h.handleDisconnectTimeoutHandler(req.data?.matchId, req.data?.disconnectedUid))
  };
}

export const createRoom = globalThis.__rf_exports?.createRoom;
export const joinRoom = globalThis.__rf_exports?.joinRoom;
export const submitAction = globalThis.__rf_exports?.submitAction;
export const resumeMatch = globalThis.__rf_exports?.resumeMatch;
export const claimTimeout = globalThis.__rf_exports?.claimTimeout;
