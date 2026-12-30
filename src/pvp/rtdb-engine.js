/**
 * ROYAL FLUSH — Spark-Plan Direct RTDB 1v1 PvP Engine
 *
 * Enables real human-vs-human 6-digit room code PvP using ONLY Firebase Auth +
 * Firebase Realtime Database (zero Blaze Cloud Functions required).
 *
 * Concurrency & ownership design:
 *   - `pvpRooms/$roomCode`: Host creates waiting room; Guest claims via atomic transaction.
 *   - `pvpMatches/$matchId/meta`: Created atomically once (host or guest); finished via transaction.
 *   - `pvpMatches/$matchId/players/$uid`: Owned strictly by `$uid` (no cross-player clobber).
 *   - `pvpMatches/$matchId/private/$uid`: Owned strictly by `$uid`, JSON-encoded for exact array fidelity.
 *   - `pvpMatches/$matchId/inbox/$targetUid/$eventId`: Append-only opponent hexes & attack augments.
 *   - `pvpMatches/$matchId/rounds/$roundKey/raises/$uid`: Write-once High-Roller Raise per round.
 *   - `pvpMatches/$matchId/rounds/$roundKey/submissions/$uid`: Write-once showdown score lock.
 *   - `pvpMatches/$matchId/showdowns/$roundKey`: Write-once canonical showdown record via transaction.
 *   - `pvpMatches/$matchId/presence/$uid`: Live heartbeat + onDisconnect presence.
 *
 * Pure adapter factory `createDirectPvpEngine(db, options)` enables 100% deterministic
 * two-player unit testing in Node.js as well as live execution in the browser.
 */
import {
  advanceBlindPointer, applyAction, DATA, enterShop, newRun, PVP, startBlind
} from '../core/index.js';
import { computeBlindTarget, pickBossForAnte } from '../core/blinds.js';
import { removeJoker } from '../core/jokers.js';
import { createRng, random } from '../core/rng.js';

export const DIRECT_DISCONNECT_TIMEOUT_MS = 90 * 1000;

export function roundKeyOf(ante, blindIndex) {
  return `${Number(ante) || 1}_${Number(blindIndex) || 0}`;
}

export function makeRoomCode(seedInt) {
  const n = Math.abs(Math.floor(seedInt)) % 900000;
  return String(100000 + n);
}

export function makeMatchId(now, seedInt) {
  return `dm_${now}_${Math.abs(Math.floor(seedInt)).toString(36).slice(0, 6)}`;
}

export function pickSharedBossForAnte(matchSeed, targetAnte) {
  const ante = Math.max(1, Number(targetAnte) || 1);
  const dummy = {
    rng: createRng(`${matchSeed}_SHARED_BOSS`),
    mode: 'pvp',
    usedBosses: []
  };
  let bossId = 'hook';
  for (let a = 1; a <= ante; a++) {
    bossId = pickBossForAnte(dummy, a);
  }
  return bossId;
}

export function syncSharedBoss(state, matchSeed) {
  if (!state || !Array.isArray(state.blinds) || !state.blinds[2]) return;
  const bossId = pickSharedBossForAnte(matchSeed, state.ante);
  const def = DATA.BOSS_MAP[bossId];
  state.blinds[2].bossId = bossId;
  state.blinds[2].name = def?.name || '보스 블라인드';
  state.blinds[2].target = computeBlindTarget(state, 'boss', bossId);
}

export function ensureDirectFlags(state) {
  PVP.ensurePvpFlags(state);
  if (!Array.isArray(state.flags.pvpProcessedInboxIds)) state.flags.pvpProcessedInboxIds = [];
  if (!Array.isArray(state.flags.pvpResolvedRounds)) state.flags.pvpResolvedRounds = [];
}

export function summarizeDirectPlayer(state, displayName, uid) {
  return {
    uid,
    displayName: displayName || '플레이어',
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
    selfBloodBet: Boolean(state.flags?.pvpSelfBloodBet),
    handSizePenalty: state.flags?.pvpHandSizePenaltyActive || 0,
    multDrain: state.flags?.pvpMultDrainActive || 0,
    hexSentThisShop: Boolean(state.flags?.pvpHexSentThisShop),
    freeJoker: Boolean(state.flags?.pvpFreeJoker),
    ready: state.phase === 'pvpWaiting',
    augmentPending: Boolean(state.pvp?.augmentPending)
  };
}

export function normalizePlayerSummary(raw, fallbackUid, fallbackName) {
  if (!raw || typeof raw !== 'object') {
    return {
      uid: fallbackUid,
      displayName: fallbackName || '플레이어',
      hp: PVP.PVP_MAX_HP,
      maxHp: PVP.PVP_MAX_HP,
      ante: 1,
      blindIndex: 0,
      phase: 'playing',
      money: 4,
      roundScore: 0,
      target: 300,
      handsLeft: 4,
      discardsLeft: 3,
      jokerCount: 0,
      jokerIds: [],
      jokers: [],
      rerollTax: 0,
      insuranceCharges: 0,
      pickedAugments: [],
      incomingHexes: [],
      activeHexes: [],
      selfBounty: false,
      hexSentThisShop: false,
      freeJoker: false,
      ready: false,
      augmentPending: false
    };
  }
  const jokers = Array.isArray(raw.jokers) ? raw.jokers : [];
  return {
    ...raw,
    uid: raw.uid || fallbackUid,
    displayName: raw.displayName || fallbackName || '플레이어',
    hp: typeof raw.hp === 'number' ? raw.hp : PVP.PVP_MAX_HP,
    maxHp: PVP.PVP_MAX_HP,
    jokerCount: typeof raw.jokerCount === 'number' ? raw.jokerCount : jokers.length,
    jokerIds: Array.isArray(raw.jokerIds) ? raw.jokerIds : jokers.map(j => j.id),
    jokers,
    pickedAugments: Array.isArray(raw.pickedAugments) ? raw.pickedAugments : [],
    incomingHexes: Array.isArray(raw.incomingHexes) ? raw.incomingHexes : [],
    activeHexes: Array.isArray(raw.activeHexes) ? raw.activeHexes : []
  };
}

export function deriveRoundStakes(raisesObj) {
  const raisedBy = raisesObj && typeof raisesObj === 'object'
    ? Object.keys(raisesObj).filter(k => Boolean(raisesObj[k])).sort()
    : [];
  const level = Math.min(2, raisedBy.length);
  return {
    level,
    mult: PVP.RAISE_MULTS[level],
    pot: level * PVP.RAISE_POT_BONUS,
    raisedBy
  };
}

export function encodePrivateState(state, serverTimestamp) {
  return {
    version: 1,
    stateJson: JSON.stringify(state),
    updatedAt: serverTimestamp
  };
}

export function decodePrivateState(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch { return null; }
  }
  if (typeof raw.stateJson === 'string') {
    try { return JSON.parse(raw.stateJson); } catch { return null; }
  }
  if (raw.cards && raw.blinds) return structuredClone(raw);
  return null;
}

export function synthesizePublicState({ meta, playersMap = {}, roundsMap = {}, myState = null }) {
  if (!meta) return null;
  const hostUid = meta.hostUid;
  const guestUid = meta.guestUid;
  const playerOrder = Array.isArray(meta.playerOrder) && meta.playerOrder.length === 2
    ? meta.playerOrder
    : [hostUid, guestUid];
  const ante = myState?.ante || meta.ante || 1;
  const blindIndex = typeof myState?.blindIndex === 'number' ? myState.blindIndex : (meta.blindIndex || 0);
  const rKey = roundKeyOf(ante, blindIndex);
  const roundStakes = deriveRoundStakes(roundsMap?.[rKey]?.raises);

  return {
    matchId: meta.matchId,
    roomCode: meta.roomCode,
    transport: 'rtdb',
    status: meta.status || 'playing',
    winnerUid: meta.winnerUid || null,
    endReason: meta.endReason || null,
    ante,
    blindIndex,
    matchSeed: meta.matchSeed,
    roundStakes,
    playerOrder,
    players: {
      [hostUid]: normalizePlayerSummary(playersMap?.[hostUid], hostUid, meta.hostName),
      [guestUid]: normalizePlayerSummary(playersMap?.[guestUid], guestUid, meta.guestName)
    },
    createdAt: meta.createdAt || 0,
    updatedAt: meta.finishedAt || meta.createdAt || 0
  };
}

export function applyInboxEventsToState(stateInput, inboxObj) {
  if (!stateInput || !inboxObj || typeof inboxObj !== 'object') {
    return { changed: false, state: stateInput, events: [], replies: [] };
  }
  const items = Object.values(inboxObj)
    .filter(it => it && typeof it === 'object' && it.id)
    .sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0) || String(a.id).localeCompare(String(b.id)));

  const processed = new Set(stateInput.flags?.pvpProcessedInboxIds || []);
  const pending = items.filter(it => !processed.has(it.id));
  if (pending.length === 0) {
    return { changed: false, state: stateInput, events: [], replies: [] };
  }

  const state = structuredClone(stateInput);
  ensureDirectFlags(state);
  const events = [];
  const replies = [];

  for (const item of pending) {
    state.flags.pvpProcessedInboxIds.push(item.id);

    if (item.type === 'hex') {
      const def = PVP.HEX_MAP[item.hexId];
      if (def && item.hexId !== 'gold_bounty') {
        if (!state.flags.pvpIncomingHexes.includes(item.hexId)) {
          state.flags.pvpIncomingHexes.push(item.hexId);
        }
        events.push({
          t: 'message',
          text: `상대 전술 방해 [${def.name}] 수신! 다음 블라인드에 발동`,
          tone: 'boss'
        });
      }
    } else if (item.type === 'attackAugment') {
      const def = PVP.AUGMENT_MAP[item.augmentId];
      if (!def) continue;

      if (state.flags.pvpInsurance > 0) {
        state.flags.pvpInsurance -= 1;
        state.money = (state.money || 0) + 10;
        events.push({ t: 'insuranceBlocked', augmentId: item.augmentId, refund: 10 });
        events.push({ t: 'money', amount: 10, total: state.money, src: { kind: 'augment', id: 'insurance_cert' } });
        events.push({ t: 'message', text: `🛡️ 보험 증서 발동! [${def.name}] 차단 +$10`, tone: 'info' });
        if (item.fromUid) {
          replies.push({
            targetUid: item.fromUid,
            type: 'notice',
            tone: 'warn',
            text: `상대의 보험 증서가 [${def.name}] 공격을 차단했습니다!`
          });
        }
        continue;
      }

      if (item.augmentId === 'glass_hammer') {
        const candidates = (state.jokers || []).filter(j => {
          const jd = DATA.JOKER_MAP[j.id];
          return jd && jd.rarity === 'common' && !j.stickers?.eternal;
        });
        if (Number(item.roll) < 0.25 && candidates.length > 0) {
          const pickIdx = Math.min(candidates.length - 1, Math.floor((Number(item.pickRoll) || 0) * candidates.length));
          const victim = candidates[pickIdx];
          const vName = DATA.JOKER_MAP[victim.id]?.name || victim.id;
          removeJoker(state, victim.uid, 'destroyed', events);
          events.push({ t: 'glassHammerHit', destroyedUid: victim.uid, destroyedId: victim.id });
          events.push({ t: 'message', text: `🔨 상대 [유리 망치] 적중! ${vName} 파괴됨!`, tone: 'boss' });
          if (item.fromUid) {
            replies.push({
              targetUid: item.fromUid,
              type: 'notice',
              tone: 'info',
              text: `🔨 유리 망치 적중! 상대의 [${vName}] 조커를 파괴했습니다!`
            });
          }
        } else {
          events.push({ t: 'glassHammerMiss', noTargets: candidates.length === 0 });
          events.push({ t: 'message', text: '🔨 상대 [유리 망치] 빗나감!', tone: 'info' });
          if (item.fromUid) {
            replies.push({
              targetUid: item.fromUid,
              type: 'notice',
              tone: 'warn',
              text: '🔨 유리 망치가 빗나갔습니다.'
            });
          }
        }
      } else if (item.augmentId === 'amber_shard') {
        const active = (state.jokers || []).filter(j => !j.disabled && !state.flags.pvpDisabledJokers.includes(j.uid));
        const pickOrder = active.slice();
        // Deterministic Fisher-Yates using item.pickRoll seed
        let s = Math.floor(((Number(item.pickRoll) || 0.37) * 0x7fffffff)) >>> 0;
        for (let i = pickOrder.length - 1; i > 0; i--) {
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          const j = s % (i + 1);
          [pickOrder[i], pickOrder[j]] = [pickOrder[j], pickOrder[i]];
        }
        const chosen = pickOrder.slice(0, 2);
        for (const j of chosen) {
          state.flags.pvpDisabledJokers.push(j.uid);
          j.disabled = true;
        }
        events.push({ t: 'amberShardApplied', count: chosen.length, uids: chosen.map(j => j.uid) });
        events.push({ t: 'message', text: `🟠 상대 [호박색 파편]! 조커 ${chosen.length}장 다음 라운드 비활성화`, tone: 'boss' });
      } else if (item.augmentId === 'reroll_tax') {
        state.flags.pvpRerollTax += 3;
        if (state.shop) {
          state.shop.rerollCost = (state.shop.rerollCost || 0) + 3;
        }
        events.push({ t: 'rerollTaxApplied', amount: 3, totalTax: state.flags.pvpRerollTax });
        events.push({ t: 'message', text: '💸 상대 [리롤 세금]! 상점 리롤 비용 영구 +$3', tone: 'boss' });
      } else if (item.augmentId === 'hand_shackle') {
        state.flags.pvpHandSizePenaltyNext += 1;
        events.push({ t: 'handShackleApplied', amount: 1 });
        events.push({ t: 'message', text: '⛓️ 상대 [족쇄 딜링]! 다음 라운드 손패 크기 -1장', tone: 'boss' });
      } else if (item.augmentId === 'inflation_curse') {
        if (state.phase === 'shop' && state.shop) {
          state.flags.pvpShopInflationActive = (state.flags.pvpShopInflationActive || 0) + 2;
          PVP.applyShopInflationImmediate(state, 2);
        } else {
          state.flags.pvpShopInflationNext += 2;
        }
        events.push({ t: 'inflationCurseApplied', amount: 2 });
        events.push({ t: 'message', text: '📈 상대 [인플레이션]! 상점 가격 +$2 인상', tone: 'boss' });
      } else if (item.augmentId === 'mult_drain') {
        state.flags.pvpMultDrainNext += 2;
        events.push({ t: 'multDrainApplied', amount: 2 });
        events.push({ t: 'message', text: '🩸 상대 [배수 착취]! 다음 라운드 기본 배수 -2', tone: 'boss' });
      }
    } else if (item.type === 'notice' && item.text) {
      events.push({ t: 'message', text: item.text, tone: item.tone || 'info' });
    }
  }

  return { changed: true, state, events, replies };
}

export function applyShowdownToState(uid, meta, stateInput, sd) {
  if (!stateInput || !sd) return { applied: false, state: stateInput };
  const rKey = sd.roundKey || roundKeyOf(sd.ante, sd.blindIndex);
  const resolved = stateInput.flags?.pvpResolvedRounds || [];
  if (resolved.includes(rKey)) {
    return { applied: false, state: stateInput };
  }

  const state = structuredClone(stateInput);
  ensureDirectFlags(state);
  state.flags.pvpResolvedRounds.push(rKey);

  if (!state.pvp) state.pvp = { hp: PVP.PVP_MAX_HP, augmentPending: false, augmentChoices: [] };
  if (typeof sd.hpAfter?.[uid] === 'number') {
    state.pvp.hp = sd.hpAfter[uid];
  }

  if (sd.roundWinnerUid === uid) {
    if ((sd.winBonus || 0) > 0) state.money = (state.money || 0) + sd.winBonus;
    if ((sd.potAwarded || 0) > 0) state.money = (state.money || 0) + sd.potAwarded;
    if ((sd.bountyAwarded || 0) > 0) state.money = (state.money || 0) + sd.bountyAwarded;
  }

  state.flags.pvpSelfBounty = false;
  state.flags.pvpSelfBloodBet = false;
  state.flags.pvpHexSentThisShop = false;

  if (!sd.matchOver) {
    const cash = state.cashOut?.total || 0;
    state.money = (state.money || 0) + cash;
    state.cashOut = null;
    const prevAnte = state.ante;
    const prevBlindIndex = state.blindIndex;
    const wasBoss = prevBlindIndex === 2;
    advanceBlindPointer(state);
    if (wasBoss && meta?.matchSeed) {
      syncSharedBoss(state, meta.matchSeed);
    }
    if (PVP.shouldTriggerAugment(prevAnte, prevBlindIndex, state.ante)) {
      state.pvp.augmentPending = true;
      state.pvp.augmentChoices = PVP.rollAugmentChoices(state.ante, state.flags.pvpPickedAugments, state);
    }
    enterShop(state);
  }

  return { applied: true, state };
}

export function createDirectPvpEngine(db, options = {}) {
  const nowFn = typeof options.nowFn === 'function' ? options.nowFn : () => Date.now();
  const seedFn = typeof options.seedFn === 'function'
    ? options.seedFn
    : () => Math.floor(nowFn() ^ Math.floor(Math.random() * 0x7fffffff));
  let evSeq = 0;

  function nextEventId(prefix, uid) {
    return `${prefix}_${nowFn()}_${++evSeq}_${String(uid || '').slice(0, 6)}`;
  }

  function getOppUid(meta, uid) {
    return meta.hostUid === uid ? meta.guestUid : meta.hostUid;
  }

  function getMyName(meta, uid) {
    return meta.hostUid === uid ? meta.hostName : meta.guestName;
  }

  async function persistSelf(matchId, uid, meta, state) {
    const summary = summarizeDirectPlayer(state, getMyName(meta, uid), uid);
    await Promise.all([
      db.set(`pvpMatches/${matchId}/private/${uid}`, encodePrivateState(state, db.serverTimestamp())),
      db.set(`pvpMatches/${matchId}/players/${uid}`, summary)
    ]);
    return summary;
  }

  async function sendInboxReplies(matchId, myUid, replies = []) {
    for (const r of replies) {
      if (!r?.targetUid) continue;
      const id = nextEventId('not', myUid);
      await db.set(`pvpMatches/${matchId}/inbox/${r.targetUid}/${id}`, {
        id,
        type: 'notice',
        fromUid: myUid,
        tone: r.tone || 'info',
        text: r.text,
        createdAt: nowFn()
      });
    }
  }

  async function createRoom(uid, payload = {}) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    const now = nowFn();
    const deckId = DATA.DECK_MAP[payload.deckId] ? payload.deckId : 'red';
    const stakeId = Math.max(1, Math.min(8, Number(payload.stakeId) || 1));
    const displayName = String(payload.displayName || '플레이어 1').trim().slice(0, 24) || '플레이어 1';
    const seedInt = Math.abs(seedFn()) || 1;

    let roomCode = null;
    for (let i = 0; i < 12; i++) {
      const cand = makeRoomCode(seedInt + i * 7919);
      const existing = await db.get(`pvpRooms/${cand}`);
      if (!existing) {
        roomCode = cand;
        break;
      }
    }
    if (!roomCode) return { ok: false, error: 'ROOM_CODE_EXHAUSTED' };

    await db.set(`pvpRooms/${roomCode}`, {
      roomCode,
      hostUid: uid,
      hostName: displayName,
      hostDeckId: deckId,
      stakeId,
      status: 'waiting',
      matchId: null,
      matchSeed: null,
      guestUid: null,
      guestName: null,
      guestDeckId: null,
      createdAt: now
    });

    return { ok: true, roomCode, status: 'waiting' };
  }

  async function cancelRoom(uid, roomCode) {
    if (!uid || !roomCode) return { ok: false, error: 'INVALID_ARGS' };
    const room = await db.get(`pvpRooms/${roomCode}`);
    if (!room) return { ok: true };
    if (room.hostUid !== uid || room.status !== 'waiting') {
      return { ok: false, error: 'CANNOT_CANCEL_ROOM' };
    }
    await db.update(`pvpRooms/${roomCode}`, { status: 'closed', closedAt: nowFn() });
    return { ok: true };
  }

  async function ensureMatchMeta(room) {
    const matchId = room.matchId;
    const existing = await db.get(`pvpMatches/${matchId}/meta`);
    if (existing) return existing;

    const now = nowFn();
    const initialMeta = {
      matchId,
      roomCode: room.roomCode,
      hostUid: room.hostUid,
      hostName: room.hostName || '플레이어 1',
      hostDeckId: room.hostDeckId || 'red',
      guestUid: room.guestUid,
      guestName: room.guestName || '플레이어 2',
      guestDeckId: room.guestDeckId || 'red',
      stakeId: room.stakeId || 1,
      matchSeed: room.matchSeed,
      playerOrder: [room.hostUid, room.guestUid],
      status: 'playing',
      winnerUid: null,
      endReason: null,
      createdAt: room.startedAt || now
    };
    const meta = await db.transaction(`pvpMatches/${matchId}/meta`, cur => (cur ? undefined : initialMeta));
    return meta || (await db.get(`pvpMatches/${matchId}/meta`)) || initialMeta;
  }

  async function initOrResumeFromRoom(uid, room) {
    const meta = await ensureMatchMeta(room);
    const matchId = meta.matchId;
    const isHost = meta.hostUid === uid;

    const existingPrivRaw = await db.get(`pvpMatches/${matchId}/private/${uid}`);
    let myState = decodePrivateState(existingPrivRaw);

    if (!myState) {
      const deckId = isHost ? meta.hostDeckId : meta.guestDeckId;
      myState = newRun({
        deckId: DATA.DECK_MAP[deckId] ? deckId : 'red',
        stakeId: meta.stakeId || 1,
        seed: `${meta.matchSeed}_${isHost ? 'H' : 'G'}`,
        mode: 'pvp',
        pvp: {
          matchId,
          matchSeed: meta.matchSeed,
          hp: PVP.PVP_MAX_HP,
          augmentPending: false,
          augmentChoices: []
        }
      });
      ensureDirectFlags(myState);
      syncSharedBoss(myState, meta.matchSeed);
      startBlind(myState);
      await persistSelf(matchId, uid, meta, myState);
    }

    const now = nowFn();
    await db.set(`pvpMatches/${matchId}/presence/${uid}`, {
      online: true,
      connectedAt: now,
      lastSeen: now
    });

    const [playersMap, roundsMap, showdownsMap, presenceMap, inboxObj] = await Promise.all([
      db.get(`pvpMatches/${matchId}/players`),
      db.get(`pvpMatches/${matchId}/rounds`),
      db.get(`pvpMatches/${matchId}/showdowns`),
      db.get(`pvpMatches/${matchId}/presence`),
      db.get(`pvpMatches/${matchId}/inbox/${uid}`)
    ]);

    const reconciled = await reconcileState(uid, matchId, meta, myState, {
      inboxObj,
      showdownsMap
    });
    myState = reconciled.state;

    const effectivePlayers = {
      ...(playersMap || {}),
      [uid]: summarizeDirectPlayer(myState, getMyName(meta, uid), uid)
    };
    const publicState = synthesizePublicState({
      meta,
      playersMap: effectivePlayers,
      roundsMap: roundsMap || {},
      myState
    });

    return {
      ok: true,
      matchId,
      roomCode: meta.roomCode,
      meta,
      publicState,
      privateState: myState,
      lastShowdown: getLatestShowdown(showdownsMap),
      presence: presenceMap || {}
    };
  }

  async function joinRoom(uid, payload = {}) {
    if (!uid) return { ok: false, error: 'UNAUTHENTICATED' };
    const roomCode = String(payload.roomCode || '').trim();
    if (!/^\d{6}$/.test(roomCode)) return { ok: false, error: 'INVALID_ROOM_CODE' };

    const pre = await db.get(`pvpRooms/${roomCode}`);
    if (!pre) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (pre.hostUid === uid) return { ok: false, error: 'CANNOT_JOIN_OWN_ROOM' };
    if (pre.status !== 'waiting') return { ok: false, error: 'ROOM_NOT_WAITING' };

    const now = nowFn();
    const matchSeedInt = Math.abs(seedFn()) || 1;
    const matchSeed = `PVP_${matchSeedInt}`;
    const matchId = makeMatchId(now, matchSeedInt);
    const guestDeckId = DATA.DECK_MAP[payload.deckId] ? payload.deckId : 'red';
    const guestName = String(payload.displayName || '플레이어 2').trim().slice(0, 24) || '플레이어 2';

    let claimed = false;
    const optimisticRoom = {
      ...pre,
      status: 'started',
      guestUid: uid,
      guestName,
      guestDeckId,
      matchId,
      matchSeed,
      startedAt: now
    };
    const updatedRoom = await db.transaction(`pvpRooms/${roomCode}`, (cur) => {
      // Firebase RTDB runTransaction invokes updater(null) speculatively when uncached;
      // returning optimisticRoom lets the server respond with the real value and re-run.
      if (cur === null) {
        claimed = true;
        return optimisticRoom;
      }
      if (cur.status !== 'waiting' || cur.hostUid === uid) {
        claimed = false;
        return undefined;
      }
      claimed = true;
      return {
        ...cur,
        status: 'started',
        guestUid: uid,
        guestName,
        guestDeckId,
        matchId,
        matchSeed,
        startedAt: now
      };
    });

    if (!claimed || !updatedRoom || updatedRoom.guestUid !== uid) {
      return { ok: false, error: 'ROOM_NOT_WAITING' };
    }

    return initOrResumeFromRoom(uid, updatedRoom);
  }

  async function enterStartedRoomAsHost(uid, roomCode) {
    if (!uid || !roomCode) return { ok: false, error: 'INVALID_ARGS' };
    const room = await db.get(`pvpRooms/${roomCode}`);
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.hostUid !== uid) return { ok: false, error: 'NOT_HOST' };
    if (room.status !== 'started' || !room.matchId) return { ok: false, error: 'ROOM_NOT_STARTED' };
    return initOrResumeFromRoom(uid, room);
  }

  function getLatestShowdown(showdownsMap) {
    if (!showdownsMap || typeof showdownsMap !== 'object') return null;
    const list = Object.values(showdownsMap).filter(Boolean);
    if (list.length === 0) return null;
    list.sort((a, b) => (Number(a.resolvedAt) || 0) - (Number(b.resolvedAt) || 0) || (a.ante - b.ante) || (a.blindIndex - b.blindIndex));
    return list[list.length - 1];
  }

  async function reconcileState(uid, matchId, meta, stateInput, { inboxObj = null, showdownsMap = null } = {}) {
    let state = stateInput;
    let dirty = false;
    const allEvents = [];

    // 1. Apply any pending opponent inbox events (hexes / attack augments / notices)
    const inboxRes = applyInboxEventsToState(state, inboxObj);
    if (inboxRes.changed) {
      state = inboxRes.state;
      dirty = true;
      allEvents.push(...inboxRes.events);
      if (inboxRes.replies.length) {
        await sendInboxReplies(matchId, uid, inboxRes.replies);
      }
    }

    // 2. Apply any resolved showdowns not yet processed locally (ordered chronologically)
    let newlyAppliedShowdown = null;
    if (showdownsMap && typeof showdownsMap === 'object') {
      const list = Object.values(showdownsMap)
        .filter(Boolean)
        .sort((a, b) => (a.ante - b.ante) || (a.blindIndex - b.blindIndex));
      for (const sd of list) {
        const sdRes = applyShowdownToState(uid, meta, state, sd);
        if (sdRes.applied) {
          state = sdRes.state;
          dirty = true;
          newlyAppliedShowdown = sd;
        }
      }
    }

    if (dirty) {
      await persistSelf(matchId, uid, meta, state);
    }

    return { changed: dirty, state, events: allEvents, appliedShowdown: newlyAppliedShowdown };
  }

  async function resumeMatch(uid, matchId) {
    if (!uid || !matchId) return { ok: false, error: 'INVALID_ARGS' };
    const [meta, privRaw, playersMap, roundsMap, showdownsMapRaw, presenceMap, inboxObj] = await Promise.all([
      db.get(`pvpMatches/${matchId}/meta`),
      db.get(`pvpMatches/${matchId}/private/${uid}`),
      db.get(`pvpMatches/${matchId}/players`),
      db.get(`pvpMatches/${matchId}/rounds`),
      db.get(`pvpMatches/${matchId}/showdowns`),
      db.get(`pvpMatches/${matchId}/presence`),
      db.get(`pvpMatches/${matchId}/inbox/${uid}`)
    ]);

    if (!meta) return { ok: false, error: 'MATCH_NOT_FOUND' };
    if (meta.hostUid !== uid && meta.guestUid !== uid) return { ok: false, error: 'NOT_A_PARTICIPANT' };

    let myState = decodePrivateState(privRaw);
    if (!myState) return { ok: false, error: 'STATE_NOT_FOUND' };

    let showdownsMap = showdownsMapRaw || {};
    // If both players already submitted for current round while disconnected, try resolving now
    const curKey = roundKeyOf(myState.ante, myState.blindIndex);
    if (myState.phase === 'pvpWaiting' && !showdownsMap?.[curKey]) {
      const sdAttempt = await tryResolveRoundShowdown(matchId, meta, curKey, myState.ante, myState.blindIndex);
      if (sdAttempt.ok && sdAttempt.showdown) {
        showdownsMap = { ...showdownsMap, [curKey]: sdAttempt.showdown };
      }
    }

    const reconciled = await reconcileState(uid, matchId, meta, myState, { inboxObj, showdownsMap });
    myState = reconciled.state;

    const latestMeta = (await db.get(`pvpMatches/${matchId}/meta`)) || meta;
    const effectivePlayers = {
      ...(playersMap || {}),
      [uid]: summarizeDirectPlayer(myState, getMyName(latestMeta, uid), uid)
    };
    const publicState = synthesizePublicState({
      meta: latestMeta,
      playersMap: effectivePlayers,
      roundsMap: roundsMap || {},
      myState
    });

    return {
      ok: true,
      matchId,
      roomCode: latestMeta.roomCode,
      meta: latestMeta,
      publicState,
      privateState: myState,
      lastShowdown: getLatestShowdown(showdownsMap),
      presence: presenceMap || {},
      events: reconciled.events
    };
  }

  async function tryResolveRoundShowdown(matchId, meta, roundKey, ante, blindIndex) {
    const existing = await db.get(`pvpMatches/${matchId}/showdowns/${roundKey}`);
    if (existing) return { ok: true, showdown: existing, alreadyResolved: true };

    const roundData = await db.get(`pvpMatches/${matchId}/rounds/${roundKey}`);
    const subs = roundData?.submissions;
    const [uidA, uidB] = meta.playerOrder || [meta.hostUid, meta.guestUid];
    const subA = subs?.[uidA];
    const subB = subs?.[uidB];
    if (!subA || !subB) return { ok: false, waiting: true };

    const stakes = deriveRoundStakes(roundData?.raises);
    const sd = PVP.resolveShowdown(
      { uid: uidA, hp: subA.hpBefore, roundScore: subA.roundScore, target: subA.target },
      { uid: uidB, hp: subB.hpBefore, roundScore: subB.roundScore, target: subB.target },
      ante,
      blindIndex,
      {
        stakesMult: stakes.mult,
        bloodBetA: Boolean(subA.selfBloodBet),
        bloodBetB: Boolean(subB.selfBloodBet)
      }
    );

    let potAwarded = 0;
    let bountyAwarded = 0;
    if (sd.roundWinnerUid) {
      const winSub = sd.roundWinnerUid === uidA ? subA : subB;
      if (stakes.pot > 0) potAwarded = stakes.pot;
      if (winSub.selfBounty) bountyAwarded = PVP.GOLD_BOUNTY_BONUS;
    }

    const sdRecord = {
      ...sd,
      roundKey,
      potAwarded,
      bountyAwarded,
      roundStakes: stakes,
      resolvedAt: nowFn()
    };

    const committed = await db.transaction(`pvpMatches/${matchId}/showdowns/${roundKey}`, cur => (cur ? undefined : sdRecord));
    const finalSd = committed || (await db.get(`pvpMatches/${matchId}/showdowns/${roundKey}`)) || sdRecord;

    if (finalSd.matchOver) {
      const optimisticFinished = {
        ...meta,
        status: 'finished',
        winnerUid: finalSd.matchWinnerUid || null,
        endReason: finalSd.endReason || 'ko',
        finishedAt: nowFn()
      };
      await db.transaction(`pvpMatches/${matchId}/meta`, (cur) => {
        if (cur === null) return optimisticFinished;
        if (cur.status === 'finished') return undefined;
        return {
          ...cur,
          status: 'finished',
          winnerUid: finalSd.matchWinnerUid || null,
          endReason: finalSd.endReason || 'ko',
          finishedAt: nowFn()
        };
      });
    }

    return { ok: true, showdown: finalSd };
  }

  async function submitAction(uid, matchId, currentState, meta, action) {
    if (!uid || !matchId || !currentState || !meta) return { ok: false, error: 'INVALID_ARGS' };
    if (meta.status === 'finished') return { ok: false, error: 'MATCH_FINISHED' };
    const oppUid = getOppUid(meta, uid);

    let nextState = currentState;
    let events = [];
    const rKey = roundKeyOf(currentState.ante, currentState.blindIndex);

    if (action.type === 'pvpRaise') {
      const raisesObj = await db.get(`pvpMatches/${matchId}/rounds/${rKey}/raises`);
      const stakes = deriveRoundStakes(raisesObj);
      const res = PVP.applyRaise(currentState, stakes, uid);
      if (!res.ok) return { ok: false, error: res.error };
      nextState = res.actor;
      events = res.events;
      await db.set(`pvpMatches/${matchId}/rounds/${rKey}/raises/${uid}`, {
        uid,
        raisedAt: nowFn()
      });
    } else if (action.type === 'buyHex') {
      const dummyOpp = { flags: {} };
      const res = PVP.applyBuyHex(currentState, dummyOpp, action.hexId);
      if (!res.ok) return { ok: false, error: res.error };
      nextState = res.actor;
      events = res.events;
      if (PVP.HEX_MAP[action.hexId]?.target === 'opponent') {
        const id = nextEventId('hex', uid);
        await db.set(`pvpMatches/${matchId}/inbox/${oppUid}/${id}`, {
          id,
          type: 'hex',
          hexId: action.hexId,
          fromUid: uid,
          roundKey: rKey,
          createdAt: nowFn()
        });
      }
    } else if (action.type === 'pickAugment') {
      if (!currentState.pvp?.augmentPending) return { ok: false, error: 'NO_AUGMENT_PENDING' };
      if (!currentState.pvp.augmentChoices?.includes(action.augmentId)) {
        return { ok: false, error: 'INVALID_AUGMENT_CHOICE' };
      }
      const def = PVP.AUGMENT_MAP[action.augmentId];
      if (!def) return { ok: false, error: 'INVALID_AUGMENT' };

      if (def.kind === 'attack') {
        const cloned = structuredClone(currentState);
        ensureDirectFlags(cloned);
        if (cloned.flags.pvpPickedAugments.includes(action.augmentId)) {
          return { ok: false, error: 'DUPLICATE_AUGMENT' };
        }
        cloned.flags.pvpPickedAugments.push(action.augmentId);
        cloned.pvp.augmentPending = false;
        cloned.pvp.augmentChoices = [];
        const roll = random(cloned, 'pvp_glass_hammer');
        const pickRoll = random(cloned, 'pvp_glass_hammer_pick');
        nextState = cloned;
        events = [
          { t: 'augmentPicked', augmentId: action.augmentId, name: def.name, kind: def.kind },
          { t: 'message', text: `⚔ 공격 증강 [${def.name}] 상대에게 발동!`, tone: 'info' }
        ];
        const id = nextEventId('aug', uid);
        await db.set(`pvpMatches/${matchId}/inbox/${oppUid}/${id}`, {
          id,
          type: 'attackAugment',
          augmentId: action.augmentId,
          fromUid: uid,
          ante: cloned.ante,
          roll,
          pickRoll,
          createdAt: nowFn()
        });
      } else {
        const dummyOpp = { flags: {}, jokers: [] };
        const res = PVP.applyAugment(currentState, dummyOpp, action.augmentId);
        if (!res.ok) return { ok: false, error: res.error };
        nextState = res.actor;
        nextState.pvp.augmentPending = false;
        nextState.pvp.augmentChoices = [];
        events = res.events;
      }
    } else if (action.type === 'nextRound') {
      if (currentState.pvp?.augmentPending) return { ok: false, error: 'AUGMENT_REQUIRED' };
      if (currentState.phase !== 'shop') return { ok: false, error: 'BAD_PHASE' };
      const cloned = structuredClone(currentState);
      cloned.phase = 'blindSelect';
      startBlind(cloned, events);
      nextState = cloned;
    } else {
      const res = applyAction(currentState, action);
      if (res.error) return { ok: false, error: res.error };
      nextState = res.state;
      events = res.events;
    }

    ensureDirectFlags(nextState);
    await persistSelf(matchId, uid, meta, nextState);

    let showdown = null;
    if (nextState.phase === 'pvpWaiting') {
      const subKey = roundKeyOf(nextState.ante, nextState.blindIndex);
      await db.set(`pvpMatches/${matchId}/rounds/${subKey}/submissions/${uid}`, {
        uid,
        roundScore: nextState.roundScore || 0,
        target: nextState.target || 300,
        hpBefore: nextState.pvp?.hp ?? PVP.PVP_MAX_HP,
        selfBounty: Boolean(nextState.flags?.pvpSelfBounty),
        selfBloodBet: Boolean(nextState.flags?.pvpSelfBloodBet),
        submittedAt: nowFn()
      });

      const sdAttempt = await tryResolveRoundShowdown(matchId, meta, subKey, nextState.ante, nextState.blindIndex);
      if (sdAttempt.ok && sdAttempt.showdown) {
        showdown = sdAttempt.showdown;
        const applied = applyShowdownToState(uid, meta, nextState, showdown);
        if (applied.applied) {
          nextState = applied.state;
          await persistSelf(matchId, uid, meta, nextState);
        }
      }
    }

    const [latestMeta, playersMap, roundsMap] = await Promise.all([
      db.get(`pvpMatches/${matchId}/meta`),
      db.get(`pvpMatches/${matchId}/players`),
      db.get(`pvpMatches/${matchId}/rounds`)
    ]);
    const publicState = synthesizePublicState({
      meta: latestMeta || meta,
      playersMap: playersMap || {},
      roundsMap: roundsMap || {},
      myState: nextState
    });

    return {
      ok: true,
      events,
      showdown,
      meta: latestMeta || meta,
      publicState,
      privateState: nextState
    };
  }

  async function claimTimeout(uid, matchId, disconnectedUid) {
    if (!uid || !matchId || !disconnectedUid) return { ok: false, error: 'INVALID_ARGS' };
    const meta = await db.get(`pvpMatches/${matchId}/meta`);
    if (!meta || meta.status !== 'playing') return { ok: false, error: 'MATCH_NOT_ACTIVE' };
    if (meta.hostUid !== uid && meta.guestUid !== uid) return { ok: false, error: 'NOT_A_PARTICIPANT' };
    if (meta.hostUid !== disconnectedUid && meta.guestUid !== disconnectedUid) {
      return { ok: false, error: 'INVALID_TARGET' };
    }
    if (disconnectedUid === uid) return { ok: false, error: 'CANNOT_CLAIM_SELF' };

    const pres = await db.get(`pvpMatches/${matchId}/presence/${disconnectedUid}`);
    if (!pres || pres.online === true) return { ok: false, error: 'OPPONENT_ONLINE' };
    const elapsed = nowFn() - (Number(pres.lastSeen) || 0);
    if (elapsed < DIRECT_DISCONNECT_TIMEOUT_MS) {
      return {
        ok: false,
        error: 'GRACE_PERIOD_ACTIVE',
        remainingMs: DIRECT_DISCONNECT_TIMEOUT_MS - elapsed
      };
    }

    const optimisticForfeit = {
      ...meta,
      status: 'finished',
      winnerUid: uid,
      endReason: 'disconnect_forfeit',
      finishedAt: nowFn()
    };
    await db.transaction(`pvpMatches/${matchId}/meta`, (cur) => {
      if (cur === null) return optimisticForfeit;
      if (cur.status !== 'playing') return undefined;
      return {
        ...cur,
        status: 'finished',
        winnerUid: uid,
        endReason: 'disconnect_forfeit',
        finishedAt: nowFn()
      };
    });

    return { ok: true, winnerUid: uid, endReason: 'disconnect_forfeit' };
  }

  return {
    createRoom,
    cancelRoom,
    joinRoom,
    enterStartedRoomAsHost,
    resumeMatch,
    submitAction,
    reconcileState,
    tryResolveRoundShowdown,
    claimTimeout
  };
}
