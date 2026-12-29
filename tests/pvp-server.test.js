import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandlers, DISCONNECT_TIMEOUT_MS } from '../functions/index.js';
import { newRun, PVP } from '../functions/core/index.js';
import { addJoker } from '../functions/core/jokers.js';

function createMemoryDb() {
  const store = new Map();
  const clone = (v) => (v === undefined ? null : structuredClone(v));
  const normalize = (p) => String(p).replace(/^\/+|\/+$/g, '');

  const getPath = (p) => {
    const parts = normalize(p).split('/').filter(Boolean);
    let cur = Object.fromEntries(store.entries());
    // Flat map representation -> navigate tree helper
    return treeGet(parts);
  };

  let root = {};
  const treeGet = (parts) => {
    let cur = root;
    for (const k of parts) {
      if (cur == null || typeof cur !== 'object') return null;
      cur = cur[k];
    }
    return cur === undefined ? null : clone(cur);
  };
  const treeSet = (parts, val) => {
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
      cur = cur[k];
    }
    cur[parts[parts.length - 1]] = clone(val);
  };

  return {
    async get(p) { return treeGet(normalize(p).split('/').filter(Boolean)); },
    async set(p, val) { treeSet(normalize(p).split('/').filter(Boolean), val); },
    async update(p, patch) {
      const parts = normalize(p).split('/').filter(Boolean);
      const cur = treeGet(parts) || {};
      treeSet(parts, { ...cur, ...clone(patch) });
    },
    async transaction(p, fn) {
      const parts = normalize(p).split('/').filter(Boolean);
      const next = fn(treeGet(parts));
      treeSet(parts, next);
      return next;
    },
    serverTimestamp() { return Date.now(); }
  };
}

test('Room creation, join, independent states, and action idempotency', async () => {
  let now = 1000;
  let seq = 123456;
  const db = createMemoryDb();
  const h = createHandlers(db, { nowFn: () => now, seedFn: () => seq++ });

  const cRes = await h.createRoomHandler('host_1', { deckId: 'red', displayName: '호스트' });
  assert.equal(cRes.ok, true);
  assert.match(cRes.roomCode, /^\d{6}$/);

  const selfJoin = await h.joinRoomHandler('host_1', { roomCode: cRes.roomCode });
  assert.equal(selfJoin.ok, false);
  assert.equal(selfJoin.error, 'CANNOT_JOIN_OWN_ROOM');

  const jRes = await h.joinRoomHandler('guest_2', { roomCode: cRes.roomCode, deckId: 'blue', displayName: '게스트' });
  assert.equal(jRes.ok, true);
  assert.equal(jRes.publicState.players.host_1.hp, 100);
  assert.equal(jRes.publicState.players.guest_2.hp, 100);

  // Submit play action with idempotency actionId
  const cardId = (await db.get(`matches/${jRes.matchId}/private/host_1`)).hand[0];
  const act1 = await h.submitActionHandler('host_1', {
    matchId: jRes.matchId, actionId: 'act_001', action: { type: 'play', cardIds: [cardId] }
  });
  assert.equal(act1.ok, true);
  const actDup = await h.submitActionHandler('host_1', {
    matchId: jRes.matchId, actionId: 'act_001', action: { type: 'play', cardIds: [cardId] }
  });
  assert.equal(actDup.duplicate, true);
});

test('Showdown HP damage, tie, Ante 2/4/6 all 7 augments, and Insurance block/refund', () => {
  // Tie deals 0 damage
  const tie = PVP.resolveShowdown(
    { uid: 'a', hp: 100, roundScore: 500, target: 300 },
    { uid: 'b', hp: 100, roundScore: 500, target: 300 },
    1, 0
  );
  assert.equal(tie.damage, 0);
  assert.equal(tie.hpAfter.a, 100);
  assert.equal(tie.hpAfter.b, 100);

  // Loss with missed target incurs 25% penalty
  const loss = PVP.resolveShowdown(
    { uid: 'a', hp: 100, roundScore: 900, target: 300 },
    { uid: 'b', hp: 100, roundScore: 200, target: 300 },
    1, 0
  );
  assert.equal(loss.roundWinnerUid, 'a');
  assert.equal(loss.missedTarget, true);
  assert.ok(loss.damage > 0);
  assert.equal(loss.hpAfter.b, 100 - loss.damage);

  // Ante 2/4/6 roll 3 unique augments; other antes return []
  for (const ante of [2, 4, 6]) {
    assert.equal(PVP.rollAugmentChoices(ante).length, 3);
  }
  assert.equal(PVP.rollAugmentChoices(1).length, 0);
  assert.equal(PVP.rollAugmentChoices(3).length, 0);

  // Insurance Cert blocks attack augment + refunds $10
  let pA = newRun({ mode: 'pvp', seed: 'AUG_A' });
  let pB = newRun({ mode: 'pvp', seed: 'AUG_B' });
  addJoker(pB, 'joker');
  pB = PVP.applyAugment(pB, pA, 'insurance_cert').actor;
  const bMoneyBefore = pB.money;
  const blocked = PVP.applyAugment(pA, pB, 'reroll_tax');
  assert.equal(blocked.ok, true);
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.opponent.flags.pvpRerollTax, 0);
  assert.equal(blocked.opponent.money, bMoneyBefore + 10);

  // Unblocked reroll_tax, amber_shard, golden_supply, joker_lottery, black_market, glass_hammer
  const tax = PVP.applyAugment(pA, pA, 'reroll_tax');
  assert.equal(tax.opponent.flags.pvpRerollTax, 3);

  const amb = PVP.applyAugment(pA, blocked.opponent, 'amber_shard');
  assert.equal(amb.opponent.flags.pvpDisabledJokers.length, 1);

  const gold = PVP.applyAugment(pA, pB, 'golden_supply');
  assert.equal(gold.actor.money, pA.money + 6);

  const lotto = PVP.applyAugment(pA, pB, 'joker_lottery');
  assert.equal(lotto.actor.jokers.length, 1);

  const bm = PVP.applyAugment(pA, pB, 'black_market');
  assert.equal(bm.actor.flags.pvpFreeJoker, true);

  const gh = PVP.applyAugment(pA, pB, 'glass_hammer');
  assert.equal(gh.ok, true);
});

test('Reconnect resumeMatch and 90-second disconnect forfeit timeout', async () => {
  let now = 10000;
  const db = createMemoryDb();
  const h = createHandlers(db, { nowFn: () => now, seedFn: () => 654321 });

  const cRes = await h.createRoomHandler('p1', { displayName: 'P1' });
  const jRes = await h.joinRoomHandler('p2', { roomCode: cRes.roomCode, displayName: 'P2' });
  const matchId = jRes.matchId;

  // Resume returns full state
  const rRes = await h.resumeMatchHandler('p1', matchId);
  assert.equal(rRes.ok, true);
  assert.equal(rRes.matchId, matchId);

  // Mark p2 offline 30s ago -> timeout not yet reached
  await db.set(`matches/${matchId}/presence/p2`, { online: false, lastSeen: now });
  now += 30000;
  const tooEarly = await h.handleDisconnectTimeoutHandler(matchId, 'p2');
  assert.equal(tooEarly.ok, false);
  assert.equal(tooEarly.error, 'TIMEOUT_NOT_REACHED');

  // Advance past 90s -> forfeit awarded to p1
  now += DISCONNECT_TIMEOUT_MS;
  const forfeit = await h.handleDisconnectTimeoutHandler(matchId, 'p2');
  assert.equal(forfeit.ok, true);
  assert.equal(forfeit.winnerUid, 'p1');
  assert.equal(await db.get('users/p1/wins'), 1);
  assert.equal(await db.get('users/p2/losses'), 1);
});

test('Full online flow: High-Roller Raise, post-showdown shop state, all 4 Tactical Hexes & Bounty', async () => {
  let now = 50000;
  let seq = 424242;
  const db = createMemoryDb();
  const h = createHandlers(db, { nowFn: () => now, seedFn: () => seq++ });

  const cRes = await h.createRoomHandler('p1', { displayName: '에이스', deckId: 'yellow' });
  const jRes = await h.joinRoomHandler('p2', { roomCode: cRes.roomCode, displayName: '킹', deckId: 'red' });
  const matchId = jRes.matchId;

  // Both players Raise -> level 2 (x2 damage, +$10 pot)
  const r1 = await h.submitActionHandler('p1', { matchId, action: { type: 'pvpRaise' } });
  assert.equal(r1.ok, true);
  assert.equal(r1.publicState.roundStakes.mult, 1.5);
  assert.equal(r1.publicState.roundStakes.pot, 5);

  const dupRaise = await h.submitActionHandler('p1', { matchId, action: { type: 'pvpRaise' } });
  assert.equal(dupRaise.ok, false);
  assert.equal(dupRaise.error, 'ALREADY_RAISED');

  const r2 = await h.submitActionHandler('p2', { matchId, action: { type: 'pvpRaise' } });
  assert.equal(r2.ok, true);
  assert.equal(r2.publicState.roundStakes.mult, 2);
  assert.equal(r2.publicState.roundStakes.pot, 10);

  // Give p1 a clear score lead and end round for both -> showdown returns fresh shop privateState & pot!
  const priv1 = await db.get(`matches/${matchId}/private/p1`);
  priv1.roundScore = 1200;
  await db.set(`matches/${matchId}/private/p1`, priv1);

  const priv2 = await db.get(`matches/${matchId}/private/p2`);
  priv2.roundScore = 250;
  await db.set(`matches/${matchId}/private/p2`, priv2);

  await h.submitActionHandler('p1', { matchId, action: { type: 'endRound' } });
  const end2 = await h.submitActionHandler('p2', { matchId, action: { type: 'endRound' } });
  assert.equal(end2.ok, true);
  assert.ok(end2.showdown);
  assert.equal(end2.showdown.stakesMult, 2);
  assert.equal(end2.showdown.potAwarded, 10);
  assert.equal(end2.privateState.phase, 'shop');
  assert.equal(end2.publicState.roundStakes.level, 0);
  assert.equal(end2.publicState.players.p1.hp, 100);
  assert.ok(end2.publicState.players.p2.hp < 100);

  // Test Tactical Hexes in shop: p1 buys gold_bounty, p2 sends phantom_tax
  const p1AfterSd = await db.get(`matches/${matchId}/private/p1`);
  p1AfterSd.money = 30;
  await db.set(`matches/${matchId}/private/p1`, p1AfterSd);
  const p2AfterSd = await db.get(`matches/${matchId}/private/p2`);
  p2AfterSd.money = 30;
  // Also pre-load flipped_draw + lead_weight incoming hexes onto p1 to verify all 3 opponent hex effects together
  p2AfterSd.flags.pvpIncomingHexes = [];
  await db.set(`matches/${matchId}/private/p2`, p2AfterSd);

  const bountyRes = await h.submitActionHandler('p1', { matchId, action: { type: 'buyHex', hexId: 'gold_bounty' } });
  assert.equal(bountyRes.ok, true);
  assert.equal(bountyRes.privateState.flags.pvpSelfBounty, true);

  const hexDup = await h.submitActionHandler('p1', { matchId, action: { type: 'buyHex', hexId: 'lead_weight' } });
  assert.equal(hexDup.ok, false);
  assert.equal(hexDup.error, 'HEX_ALREADY_SENT');

  const p2HexRes = await h.submitActionHandler('p2', { matchId, action: { type: 'buyHex', hexId: 'phantom_tax' } });
  assert.equal(p2HexRes.ok, true);

  // Stack flipped_draw and lead_weight onto p1 directly to test all 3 effects on nextRound
  const p1Pre = await db.get(`matches/${matchId}/private/p1`);
  p1Pre.flags.pvpIncomingHexes.push('lead_weight', 'flipped_draw');
  await db.set(`matches/${matchId}/private/p1`, p1Pre);

  const nr1 = await h.submitActionHandler('p1', { matchId, action: { type: 'nextRound' } });
  assert.equal(nr1.ok, true);
  assert.equal(nr1.privateState.phase, 'playing');
  // Yellow/Red base discards = 3 -> lead_weight lowers by 1
  assert.equal(nr1.privateState.discardsLeft, 2);
  // flipped_draw flips 2 cards face down
  const faceDownCount = nr1.privateState.hand.filter(cid => nr1.privateState.cards[cid].faceDown).length;
  assert.equal(faceDownCount, 2);
  // phantom_tax reduces first hand chips by 20%
  assert.equal(nr1.privateState.flags.pvpPhantomTaxActive, true);
  const firstPlay = await h.submitActionHandler('p1', {
    matchId, action: { type: 'play', cardIds: [nr1.privateState.hand[0]] }
  });
  assert.equal(firstPlay.ok, true);
  assert.equal(firstPlay.privateState.flags.pvpPhantomTaxActive, false);
  assert.ok(firstPlay.events.some(ev => ev.t === 'bossTrigger' && ev.bossId === 'phantom_tax'));

  // End round with p1 winning -> verify +$10 bounty payout
  const p1Score = await db.get(`matches/${matchId}/private/p1`);
  p1Score.roundScore = 1500;
  await db.set(`matches/${matchId}/private/p1`, p1Score);
  const nr2 = await h.submitActionHandler('p2', { matchId, action: { type: 'nextRound' } });
  assert.equal(nr2.ok, true);
  await h.submitActionHandler('p1', { matchId, action: { type: 'endRound' } });
  const sd2 = await h.submitActionHandler('p2', { matchId, action: { type: 'endRound' } });
  assert.equal(sd2.ok, true);
  assert.equal(sd2.showdown.bountyAwarded, 10);
});

test('Local AI Sparring runs full deck-building loop (Raise -> Showdown -> Shop -> Hex -> Next Blind)', async () => {
  const { createSparringMatch, applySparringAction } = await import('../src/pvp/pvp-client.js');
  const session = createSparringMatch({ playerDeck: 'yellow', playerName: '도전자', difficulty: 'highroller' });
  assert.equal(session.me.phase, 'playing');

  // Raise stakes
  const rRes = applySparringAction(session, { type: 'pvpRaise' });
  assert.equal(rRes.ok, true);
  assert.equal(session.roundStakes.mult, 1.5);

  // Play one card then lock score
  const pRes = applySparringAction(session, { type: 'play', cardIds: [session.me.hand[0]] });
  assert.equal(pRes.ok, true);
  const endRes = applySparringAction(session, { type: 'endRound' });
  assert.equal(endRes.ok, true);
  assert.ok(endRes.showdown);
  assert.equal(session.me.phase, 'shop');

  // Buy Tactical Hex targeting bot and depart shop -> bot should receive active hex on its new blind!
  session.me.money = 30;
  const hRes = applySparringAction(session, { type: 'buyHex', hexId: 'lead_weight' });
  assert.equal(hRes.ok, true);
  assert.ok(session.bot.flags.pvpIncomingHexes.includes('lead_weight'));

  const nRes = applySparringAction(session, { type: 'nextRound' });
  assert.equal(nRes.ok, true);
  assert.equal(session.me.phase, 'playing');
  assert.equal(session.bot.phase, 'playing');
  assert.ok(session.bot.flags.pvpActiveHexes.includes('lead_weight'));
});

