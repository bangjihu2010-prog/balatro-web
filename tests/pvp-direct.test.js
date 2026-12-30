import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  applyInboxEventsToState,
  createDirectPvpEngine,
  DIRECT_DISCONNECT_TIMEOUT_MS,
  pickSharedBossForAnte
} from '../src/pvp/rtdb-engine.js';
import { addJoker } from '../src/core/jokers.js';
import * as PVP from '../src/core/pvp-rules.js';

/**
 * In-memory RTDB simulator that faithfully mimics Firebase RTDB quirks:
 *   - Strips empty arrays & undefined keys (just like real Firebase RTDB!)
 *   - Invokes transaction updater(null) speculatively before re-invoking with real value
 *     when `simulateNullSpeculation` is enabled.
 */
function createFirebaseLikeDb({ simulateNullSpeculation = true } = {}) {
  let root = {};
  const stripRtdb = (v) => {
    if (v === undefined || v === null) return null;
    if (Array.isArray(v)) {
      const cleaned = v.map(stripRtdb).filter(x => x !== null && x !== undefined);
      return cleaned.length === 0 ? null : cleaned;
    }
    if (typeof v === 'object') {
      const out = {};
      for (const [k, val] of Object.entries(v)) {
        const c = stripRtdb(val);
        if (c !== null && c !== undefined) out[k] = c;
      }
      return Object.keys(out).length === 0 ? null : out;
    }
    return v;
  };

  const partsOf = (p) => String(p).replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const treeGet = (parts) => {
    let cur = root;
    for (const k of parts) {
      if (cur == null || typeof cur !== 'object') return null;
      cur = cur[k];
    }
    return cur === undefined ? null : structuredClone(cur);
  };
  const treeSet = (parts, val) => {
    const cleaned = stripRtdb(val);
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
      cur = cur[k];
    }
    const last = parts[parts.length - 1];
    if (cleaned === null) delete cur[last];
    else cur[last] = structuredClone(cleaned);
  };

  return {
    async get(p) { return treeGet(partsOf(p)); },
    async set(p, val) { treeSet(partsOf(p), val); },
    async update(p, patch) {
      const parts = partsOf(p);
      const cur = treeGet(parts) || {};
      treeSet(parts, { ...cur, ...structuredClone(patch) });
    },
    async transaction(p, updater) {
      const parts = partsOf(p);
      if (simulateNullSpeculation) {
        // Speculative local miss pass (aborts if updater returns undefined!)
        const spec = updater(null);
        if (spec === undefined) return treeGet(parts);
      }
      const realCur = treeGet(parts);
      const next = updater(realCur);
      if (next === undefined) return realCur;
      treeSet(parts, next);
      return treeGet(parts);
    },
    serverTimestamp() { return Date.now(); }
  };
}

test('Direct RTDB: room create, cancel, self-join block, atomic join & shared boss sync', async () => {
  let now = 10000;
  let seq = 444555;
  const db = createFirebaseLikeDb({ simulateNullSpeculation: true });
  const eng = createDirectPvpEngine(db, { nowFn: () => now, seedFn: () => seq++ });

  // Create and cancel a room
  const c0 = await eng.createRoom('host_A', { displayName: '호스트', deckId: 'red' });
  assert.equal(c0.ok, true);
  assert.match(c0.roomCode, /^\d{6}$/);
  const cancelRes = await eng.cancelRoom('host_A', c0.roomCode);
  assert.equal(cancelRes.ok, true);
  const joinClosed = await eng.joinRoom('guest_B', { roomCode: c0.roomCode, displayName: '게스트' });
  assert.equal(joinClosed.ok, false);
  assert.equal(joinClosed.error, 'ROOM_NOT_WAITING');

  // Create live room
  const c1 = await eng.createRoom('host_A', { displayName: '방장', deckId: 'yellow' });
  assert.equal(c1.ok, true);

  // Self-join blocked
  const selfJoin = await eng.joinRoom('host_A', { roomCode: c1.roomCode });
  assert.equal(selfJoin.ok, false);
  assert.equal(selfJoin.error, 'CANNOT_JOIN_OWN_ROOM');

  // Guest joins atomically (with Firebase null-speculation enabled!)
  const j1 = await eng.joinRoom('guest_B', { roomCode: c1.roomCode, displayName: '도전자', deckId: 'blue' });
  assert.equal(j1.ok, true);
  assert.equal(j1.meta.hostUid, 'host_A');
  assert.equal(j1.meta.guestUid, 'guest_B');
  assert.equal(j1.privateState.deckId, 'blue');
  assert.equal(j1.privateState.phase, 'playing');

  // Third player cannot hijack already-started room
  const j2 = await eng.joinRoom('intruder_C', { roomCode: c1.roomCode, displayName: '침입자' });
  assert.equal(j2.ok, false);
  assert.equal(j2.error, 'ROOM_NOT_WAITING');

  // Host enters started room and gets identical Ante 1 Boss
  const h1 = await eng.enterStartedRoomAsHost('host_A', c1.roomCode);
  assert.equal(h1.ok, true);
  assert.equal(h1.matchId, j1.matchId);
  assert.equal(h1.privateState.deckId, 'yellow');
  assert.equal(h1.privateState.blinds[2].bossId, j1.privateState.blinds[2].bossId);
  assert.equal(h1.privateState.blinds[2].bossId, pickSharedBossForAnte(j1.meta.matchSeed, 1));
});

test('Direct RTDB: simultaneous High-Roller Raises, Showdown, Pot payout & idempotent reconcile', async () => {
  let now = 20000;
  let seq = 101010;
  const db = createFirebaseLikeDb();
  const eng = createDirectPvpEngine(db, { nowFn: () => now, seedFn: () => seq++ });

  const c = await eng.createRoom('u_host', { displayName: 'P1', deckId: 'yellow' });
  const j = await eng.joinRoom('u_guest', { roomCode: c.roomCode, displayName: 'P2', deckId: 'yellow' });
  const h = await eng.enterStartedRoomAsHost('u_host', c.roomCode);

  let hostSt = h.privateState;
  let guestSt = j.privateState;
  const meta = h.meta;

  // Both players raise -> level 2, mult 2, pot $10
  const r1 = await eng.submitAction('u_host', h.matchId, hostSt, meta, { type: 'pvpRaise' });
  assert.equal(r1.ok, true);
  hostSt = r1.privateState;
  assert.equal(r1.publicState.roundStakes.level, 1);
  assert.equal(r1.publicState.roundStakes.mult, 1.5);

  const r2 = await eng.submitAction('u_guest', j.matchId, guestSt, meta, { type: 'pvpRaise' });
  assert.equal(r2.ok, true);
  guestSt = r2.privateState;
  assert.equal(r2.publicState.roundStakes.level, 2);
  assert.equal(r2.publicState.roundStakes.mult, 2);
  assert.equal(r2.publicState.roundStakes.pot, 10);

  // Host plays 5 cards and ends round -> waiting
  const hPlay = await eng.submitAction('u_host', h.matchId, hostSt, meta, {
    type: 'play',
    cardIds: hostSt.hand.slice(0, 5)
  });
  assert.equal(hPlay.ok, true);
  hostSt = hPlay.privateState;

  if (hostSt.phase === 'playing') {
    const hEnd = await eng.submitAction('u_host', h.matchId, hostSt, meta, { type: 'endRound' });
    assert.equal(hEnd.ok, true);
    hostSt = hEnd.privateState;
  }
  assert.equal(hostSt.phase, 'pvpWaiting');

  // Guest ends immediately with 0 score -> triggers showdown immediately!
  const gEnd = await eng.submitAction('u_guest', j.matchId, guestSt, meta, { type: 'endRound' });
  assert.equal(gEnd.ok, true);
  assert.ok(gEnd.showdown);
  assert.equal(gEnd.showdown.stakesMult, 2);
  assert.equal(gEnd.showdown.roundWinnerUid, 'u_host');
  assert.equal(gEnd.showdown.potAwarded, 10);
  assert.ok(gEnd.showdown.damage > 0);
  guestSt = gEnd.privateState;
  assert.equal(guestSt.phase, 'shop');
  assert.equal(guestSt.pvp.hp, 100 - gEnd.showdown.damage);

  // Host reconciles resolved showdown from RTDB -> receives +$10 pot + $3 win bonus & enters Shop
  const hostMoneyBefore = hostSt.money;
  const hostCashBefore = hostSt.cashOut?.total || 0;
  const showdownsMap = await db.get(`pvpMatches/${h.matchId}/showdowns`);
  const rec1 = await eng.reconcileState('u_host', h.matchId, meta, hostSt, { showdownsMap });
  assert.equal(rec1.changed, true);
  assert.ok(rec1.appliedShowdown);
  hostSt = rec1.state;
  assert.equal(hostSt.phase, 'shop');
  assert.equal(hostSt.money, hostMoneyBefore + hostCashBefore + 10 + 3);

  // Reconciling a second time is strictly idempotent
  const rec2 = await eng.reconcileState('u_host', h.matchId, meta, hostSt, { showdownsMap });
  assert.equal(rec2.changed, false);
  assert.equal(rec2.state.money, hostSt.money);
});

test('Direct RTDB: Tactical Hexes via inbox, Ante 2 Attack Augment vs Insurance Cert & Reconnect', async () => {
  let now = 30000;
  let seq = 222333;
  const db = createFirebaseLikeDb();
  const eng = createDirectPvpEngine(db, { nowFn: () => now, seedFn: () => seq++ });

  const c = await eng.createRoom('u_a', { displayName: '알파', deckId: 'yellow' });
  const j = await eng.joinRoom('u_b', { roomCode: c.roomCode, displayName: '베타', deckId: 'yellow' });
  const h = await eng.enterStartedRoomAsHost('u_a', c.roomCode);

  let stA = h.privateState;
  let stB = j.privateState;
  const meta = h.meta;

  // Finish Ante 1 Blind 0 -> Shop (triggers Opening Augment Draft!)
  stA = (await eng.submitAction('u_a', h.matchId, stA, meta, { type: 'endRound' })).privateState;
  const gEnd0 = await eng.submitAction('u_b', j.matchId, stB, meta, { type: 'endRound' });
  stB = gEnd0.privateState;
  stA = (await eng.reconcileState('u_a', h.matchId, meta, stA, {
    showdownsMap: await db.get(`pvpMatches/${h.matchId}/showdowns`)
  })).state;
  assert.equal(stA.phase, 'shop');
  assert.equal(stB.phase, 'shop');
  assert.equal(stA.pvp.augmentPending, true);
  assert.equal(stB.pvp.augmentPending, true);

  // Pick Opening Augment for both players (skip any granted pack to return cleanly to shop)
  stA = (await eng.submitAction('u_a', h.matchId, stA, meta, { type: 'pickAugment', augmentId: stA.pvp.augmentChoices[0] })).privateState;
  if (stA.phase === 'pack') stA = (await eng.submitAction('u_a', h.matchId, stA, meta, { type: 'packSkip' })).privateState;
  stB = (await eng.submitAction('u_b', j.matchId, stB, meta, { type: 'pickAugment', augmentId: stB.pvp.augmentChoices[0] })).privateState;
  if (stB.phase === 'pack') stB = (await eng.submitAction('u_b', j.matchId, stB, meta, { type: 'packSkip' })).privateState;

  // Verify PvP shop offers exactly 3 random Tactical Hexes out of 8 and rejects unoffered hexes
  assert.equal(stA.shop.hexes.length, 3);
  const unofferedA = PVP.HEX_DEFS.map(x => x.id).find(id => !stA.shop.hexes.includes(id));
  stA.money = 25;
  const badHex = await eng.submitAction('u_a', h.matchId, stA, meta, { type: 'buyHex', hexId: unofferedA });
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error, 'HEX_NOT_OFFERED');

  // Ensure lead_weight is offered and Player A sends it to Player B
  stA.shop.hexes[0] = 'lead_weight';
  const hexRes = await eng.submitAction('u_a', h.matchId, stA, meta, { type: 'buyHex', hexId: 'lead_weight' });
  assert.equal(hexRes.ok, true);
  stA = hexRes.privateState;
  assert.equal(stA.flags.pvpHexSentThisShop, true);

  // Player B refreshes browser & calls resumeMatch -> automatically picks up inbox hex!
  const bResumed = await eng.resumeMatch('u_b', j.matchId);
  assert.equal(bResumed.ok, true);
  stB = bResumed.privateState;
  assert.ok(stB.flags.pvpIncomingHexes.includes('lead_weight'));

  // Player B starts next blind -> lead_weight activates and reduces discards by 1
  const bNext = await eng.submitAction('u_b', j.matchId, stB, meta, { type: 'nextRound' });
  assert.equal(bNext.ok, true);
  stB = bNext.privateState;
  assert.ok(stB.flags.pvpActiveHexes.includes('lead_weight'));
  assert.equal(stB.discardsLeft, 2); // 3 base - 1 lead_weight

  // Simulate Ante 2 Augment Draft: B arms Insurance Cert, A fires Reroll Tax -> blocked + $10 refund + notice to A!
  stA.phase = 'shop';
  stA.ante = 2;
  stA.flags.pvpPickedAugments = [];
  stA.pvp.augmentPending = true;
  stA.pvp.augmentChoices = ['reroll_tax', 'amber_shard', 'golden_supply'];

  stB.phase = 'shop';
  stB.ante = 2;
  stB.flags.pvpPickedAugments = [];
  stB.flags.pvpInsurance = 0;
  stB.flags.pvpRerollTax = 0;
  stB.pvp.augmentPending = true;
  stB.pvp.augmentChoices = ['insurance_cert', 'joker_lottery', 'black_market'];
  addJoker(stB, 'joker');
  const bMoneyBefore = stB.money;

  const bIns = await eng.submitAction('u_b', j.matchId, stB, meta, { type: 'pickAugment', augmentId: 'insurance_cert' });
  assert.equal(bIns.ok, true);
  stB = bIns.privateState;
  assert.equal(stB.flags.pvpInsurance, 1);

  const aAtk = await eng.submitAction('u_a', h.matchId, stA, meta, { type: 'pickAugment', augmentId: 'reroll_tax' });
  assert.equal(aAtk.ok, true);
  stA = aAtk.privateState;

  const bInbox = await db.get(`pvpMatches/${h.matchId}/inbox/u_b`);
  const bRec = await eng.reconcileState('u_b', j.matchId, meta, stB, { inboxObj: bInbox });
  assert.equal(bRec.changed, true);
  stB = bRec.state;
  assert.equal(stB.flags.pvpInsurance, 0);
  assert.equal(stB.flags.pvpRerollTax, 0); // Blocked!
  assert.equal(stB.money, bMoneyBefore + 10); // +$10 refund!

  // Attacker A receives blocked-notice reply in their inbox
  const aInbox = await db.get(`pvpMatches/${h.matchId}/inbox/u_a`);
  const aNotice = applyInboxEventsToState(stA, aInbox);
  assert.equal(aNotice.changed, true);
  assert.ok(aNotice.events.some(e => e.t === 'message' && e.text.includes('보험 증서')));
});

test('Direct RTDB: 90s disconnect grace period & forfeit + valid database.rules.json', async () => {
  let now = 100000;
  let seq = 909090;
  const db = createFirebaseLikeDb();
  const eng = createDirectPvpEngine(db, { nowFn: () => now, seedFn: () => seq++ });

  const c = await eng.createRoom('p1', { displayName: '호스트' });
  const j = await eng.joinRoom('p2', { roomCode: c.roomCode, displayName: '게스트' });
  await eng.enterStartedRoomAsHost('p1', c.roomCode);

  // Opponent disconnects at t=100000
  await db.set(`pvpMatches/${j.matchId}/presence/p2`, { online: false, lastSeen: now });

  // Too early at +60s
  now += 60000;
  const early = await eng.claimTimeout('p1', j.matchId, 'p2');
  assert.equal(early.ok, false);
  assert.equal(early.error, 'GRACE_PERIOD_ACTIVE');

  // Succeeds at +91s
  now += DIRECT_DISCONNECT_TIMEOUT_MS;
  const ok = await eng.claimTimeout('p1', j.matchId, 'p2');
  assert.equal(ok.ok, true);
  assert.equal(ok.winnerUid, 'p1');
  assert.equal(ok.endReason, 'disconnect_forfeit');

  const meta = await db.get(`pvpMatches/${j.matchId}/meta`);
  assert.equal(meta.status, 'finished');
  assert.equal(meta.winnerUid, 'p1');

  // Validate database.rules.json syntax and required Spark direct paths
  const rules = JSON.parse(fs.readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8'));
  assert.equal(rules.rules['.read'], false);
  assert.equal(rules.rules['.write'], false);
  assert.ok(rules.rules.pvpRooms?.['$roomCode']);
  assert.ok(rules.rules.pvpMatches?.['$matchId']?.meta);
  assert.ok(rules.rules.pvpMatches?.['$matchId']?.private?.['$uid']);
  assert.ok(rules.rules.pvpMatches?.['$matchId']?.inbox?.['$targetUid']?.['$eventId']);
  assert.ok(rules.rules.pvpMatches?.['$matchId']?.rounds?.['$roundKey']?.submissions?.['$uid']);
  assert.ok(rules.rules.pvpMatches?.['$matchId']?.showdowns?.['$roundKey']);
});
