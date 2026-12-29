'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const engine = require('../functions/game-engine');
const { createHandlers, DISCONNECT_TIMEOUT_MS } = require('../functions/index');

function createMockDb(initial = {}) {
  const store = JSON.parse(JSON.stringify(initial));
  let ts = 1700000000000;

  function split(p) {
    return String(p || '').split('/').filter(Boolean);
  }
  function clone(v) {
    return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  }
  function getAt(p) {
    let cur = store;
    for (const k of split(p)) {
      if (cur == null || typeof cur !== 'object' || !(k in cur)) return null;
      cur = cur[k];
    }
    return clone(cur);
  }
  function setAt(p, val) {
    const keys = split(p);
    let cur = store;
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {};
      cur = cur[k];
    }
    const last = keys[keys.length - 1];
    if (val === null || val === undefined) delete cur[last];
    else cur[last] = clone(val);
  }
  function resolveTs(v) {
    if (v === '__TS__') return ts;
    if (Array.isArray(v)) return v.map(resolveTs);
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, val] of Object.entries(v)) out[k] = resolveTs(val);
      return out;
    }
    return v;
  }

  return {
    store,
    setNow(next) { ts = next; },
    async get(p) { return getAt(p); },
    async set(p, val) { setAt(p, resolveTs(val)); },
    async update(p, patch) {
      for (const [rel, val] of Object.entries(patch)) {
        const full = p ? `${p}/${rel}` : rel;
        setAt(full, resolveTs(val));
      }
    },
    async transaction(p, fn) {
      const cur = getAt(p);
      const next = fn(cur);
      setAt(p, resolveTs(next));
      return next;
    },
    serverTimestamp() { return '__TS__'; }
  };
}

test('Stage 5: discardCards tracks discardPile and refills hand', () => {
  const s = engine.initPvpPlayerState('red', 1, 101);
  const toDiscard = s.hand.slice(0, 2).map(c => c.id);
  const res = engine.discardCards(s, toDiscard, engine.createSeededRng(2));
  assert.equal(res.ok, true);
  assert.equal(res.discardedCount, 2);
  assert.equal(res.nextState.discardPile.length, 2);
  assert.equal(res.nextState.hand.length, s.hand.length);
  assert.equal(res.nextState.discardsLeft, s.discardsLeft - 1);
});

test('Stage 5: black_hole levels all 12 hands; voucher prerequisite enforced', () => {
  const s = engine.initPvpPlayerState('red', 1, 202);
  const bh = engine.applyTarotOrSpectral(s, 'spectral', 'black_hole', [], engine.createSeededRng(3));
  assert.equal(bh.ok, true);
  for (const h of engine.HAND_DEFS) {
    assert.equal(bh.nextState.handLevels[h.id], 2);
  }
  const failTree = engine.buyVoucher(s, 'money_tree');
  assert.equal(failTree.ok, false);
  assert.equal(failTree.error, 'PREREQ_MISSING');

  s.money = 30;
  const seed = engine.buyVoucher(s, 'seed_money');
  assert.equal(seed.ok, true);
  const tree = engine.buyVoucher(seed.nextState, 'money_tree');
  assert.equal(tree.ok, true);
  assert.ok(tree.nextState.vouchers.includes('money_tree'));
});

test('Stage 5: openBoosterPack & pickBoosterOption work across pack kinds', () => {
  const s = engine.initPvpPlayerState('red', 1, 303);
  const open = engine.openBoosterPack(s, 'mega_standard', engine.createSeededRng(4));
  assert.equal(open.ok, true);
  assert.equal(open.packState.picksLeft, 2);
  assert.ok(open.packState.options.length >= 4);

  const pick = engine.pickBoosterOption(open.nextState, open.packState, 0, [], engine.createSeededRng(5));
  assert.equal(pick.ok, true);
  assert.equal(pick.packState.picksLeft, 1);
  assert.equal(pick.nextState.deck.length, s.deck.length + 1);
});

test('Stage 5: skip tags and black_market free shop joker', () => {
  const s = engine.initPvpPlayerState('red', 1, 404);
  const cash = engine.applySkipTag(s, 'cash10');
  assert.equal(cash.ok, true);
  assert.equal(cash.nextState.money, s.money + 10);

  cash.nextState.blackMarketFreeJoker = true;
  cash.nextState.shopStock = [{ kind: 'joker', id: 'joker', cost: 6, sold: false }];
  const buy = engine.buyShopItem(cash.nextState, 0, engine.createSeededRng(6));
  assert.equal(buy.ok, true);
  assert.equal(buy.cost, 0);
  assert.equal(buy.usedBlackMarket, true);
  assert.equal(buy.nextState.blackMarketFreeJoker, false);
});

test('Stage 7: all 7 augments + deterministic Glass Hammer 25% + Insurance block & $10 refund', () => {
  assert.equal(engine.AUGMENT_DEFS.length, 7);

  // Glass Hammer HIT (rng returns 0.1 < 0.25)
  const actor = engine.initPvpPlayerState('red', 1, 1);
  const opp = engine.initPvpPlayerState('red', 1, 2);
  opp.jokers = [{ uid: 'j1', id: 'joker' }, { uid: 'j2', id: 'greedy_joker' }];
  const hit = engine.applyAugment(actor, opp, 'glass_hammer', () => 0.1);
  assert.equal(hit.ok, true);
  assert.equal(hit.blocked, false);
  assert.equal(hit.opponent.jokers.length, 1);

  // Glass Hammer MISS (rng returns 0.5 >= 0.25)
  const miss = engine.applyAugment(actor, opp, 'glass_hammer', () => 0.5);
  assert.equal(miss.ok, true);
  assert.equal(miss.opponent.jokers.length, 2);

  // Insurance blocks Glass Hammer, Amber Shard, Reroll Tax and refunds $10 each time
  for (const atkId of ['glass_hammer', 'amber_shard', 'reroll_tax']) {
    const a = engine.initPvpPlayerState('red', 1, 10);
    const o = engine.initPvpPlayerState('red', 1, 20);
    o.insuranceCharges = 1;
    o.jokers = [{ uid: 'j1', id: 'joker' }, { uid: 'j2', id: 'greedy_joker' }];
    const blocked = engine.applyAugment(a, o, atkId, () => 0.01);
    assert.equal(blocked.ok, true);
    assert.equal(blocked.blocked, true);
    assert.equal(blocked.opponent.insuranceCharges, 0);
    assert.equal(blocked.opponent.money, o.money + 10);
    assert.equal(blocked.opponent.jokers.length, 2);
    assert.equal(blocked.opponent.rerollTax, 0);
  }

  // Amber Shard disables 2 jokers
  const amb = engine.applyAugment(actor, opp, 'amber_shard', engine.createSeededRng(7));
  assert.equal(amb.opponent.disabledJokerUids.length, 2);

  // Reroll Tax adds +$3
  const tax = engine.applyAugment(actor, opp, 'reroll_tax', engine.createSeededRng(8));
  assert.equal(tax.opponent.rerollTax, 3);
  assert.equal(engine.getEffectiveRerollCost(tax.opponent), 8);

  // Golden Supply: Mega Standard + $6
  const gs = engine.applyAugment(actor, opp, 'golden_supply', engine.createSeededRng(9));
  assert.equal(gs.actor.money, actor.money + 6);
  assert.ok(gs.actor.pendingPacks.includes('mega_standard'));

  // Joker Lottery
  const jl = engine.applyAugment(actor, opp, 'joker_lottery', engine.createSeededRng(10));
  assert.equal(jl.actor.jokers.length, 1);

  // Black Market
  const bm = engine.applyAugment(actor, opp, 'black_market', engine.createSeededRng(11));
  assert.equal(bm.actor.blackMarketFreeJoker, true);

  // Duplicate augment rejected
  const dup = engine.applyAugment(bm.actor, opp, 'black_market', engine.createSeededRng(12));
  assert.equal(dup.ok, false);
  assert.equal(dup.error, 'DUPLICATE_AUGMENT');
});

test('Stage 6 & 9: createRoom, joinRoom, actionId idempotency, showdown, resume, disconnect timeout', async () => {
  const db = createMockDb();
  let now = 1700000000000;
  db.setNow(now);
  const h = createHandlers(db, { nowFn: () => now, seedFn: () => 555111 });

  const cRes = await h.createRoomHandler('uidA', { displayName: 'Alice' });
  assert.equal(cRes.ok, true);
  assert.match(cRes.roomCode, /^\d{6}$/);

  const jRes = await h.joinRoomHandler('uidB', { roomCode: cRes.roomCode, displayName: 'Bob' });
  assert.equal(jRes.ok, true);
  assert.equal(jRes.matchId, cRes.matchId);

  // Third player rejected
  const fullRes = await h.joinRoomHandler('uidC', { roomCode: cRes.roomCode });
  assert.equal(fullRes.ok, false);
  assert.equal(fullRes.error, 'ROOM_FULL');

  // Idempotent actionId test
  const privA = await db.get(`matches/${cRes.matchId}/private/uidA`);
  const handUids = privA.hand.slice(0, 2).map(c => c.id);
  const act1 = await h.submitActionHandler('uidA', {
    matchId: cRes.matchId, actionId: 'act_same_1', type: 'submitHand', data: { cardUids: handUids }
  });
  assert.equal(act1.ok, true);
  assert.ok(act1.finalScore > 0);
  const actDup = await h.submitActionHandler('uidA', {
    matchId: cRes.matchId, actionId: 'act_same_1', type: 'submitHand', data: { cardUids: handUids }
  });
  assert.equal(actDup.duplicate, true);
  assert.equal(actDup.roundScore, act1.roundScore);

  // Both ready triggers showdown → Ante 2 & Augment choices
  await h.submitActionHandler('uidA', { matchId: cRes.matchId, actionId: 'rA', type: 'readyShowdown' });
  const sdRes = await h.submitActionHandler('uidB', { matchId: cRes.matchId, actionId: 'rB', type: 'readyShowdown' });
  assert.equal(sdRes.showdownTriggered, true);
  assert.equal(sdRes.showdown.nextAnte, 2);
  assert.equal(sdRes.showdown.triggerAugment, true);
  assert.ok(sdRes.showdown.dmgB > 0);

  // Resume match hydration
  const resHydrate = await h.resumeMatchHandler('uidA', cRes.matchId);
  assert.equal(resHydrate.ok, true);
  assert.equal(resHydrate.privateState.augmentPending, true);
  assert.equal(resHydrate.privateState.augmentChoices.length, 3);

  // Pick augment on Ante 2
  const chosenAug = resHydrate.privateState.augmentChoices[0];
  const pickAug = await h.submitActionHandler('uidA', {
    matchId: cRes.matchId, actionId: 'augA', type: 'pickAugment', data: { augmentId: chosenAug }
  });
  assert.equal(pickAug.ok, true);

  // Disconnect timeout check
  await db.set(`matches/${cRes.matchId}/presence/uidB`, { online: false, lastSeen: now });
  const tooSoon = await h.handleDisconnectTimeoutHandler(cRes.matchId, 'uidB');
  assert.equal(tooSoon.ok, false);
  assert.equal(tooSoon.error, 'TIMEOUT_NOT_REACHED');

  now += DISCONNECT_TIMEOUT_MS + 1000;
  db.setNow(now);
  const forfeit = await h.handleDisconnectTimeoutHandler(cRes.matchId, 'uidB');
  assert.equal(forfeit.ok, true);
  assert.equal(forfeit.winnerUid, 'uidA');
  assert.equal(await db.get('users/uidA/wins'), 1);
  assert.equal(await db.get('users/uidB/losses'), 1);
});

test('Stage 8: database.rules.json strict security & anti-cascade validation', () => {
  const rulesPath = path.join(__dirname, '..', 'database.rules.json');
  const doc = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
  const r = doc.rules;

  assert.equal(r['.read'], false);
  assert.equal(r['.write'], false);
  assert.equal(r.users.$uid['.write'], undefined, 'users/$uid must NOT have parent .write cascade');
  assert.equal(r.users.$uid.wins['.write'], false);
  assert.equal(r.users.$uid.losses['.write'], false);
  assert.equal(r.rooms.$roomCode['.write'], false);
  assert.equal(r.matches.$matchId.public['.write'], false);
  assert.equal(r.matches.$matchId.private.$uid['.write'], false);
  assert.equal(r.matches.$matchId.actions.$uid.$actionId['.write'], false);
  assert.equal(r.matches.$matchId.showdown['.write'], false);
  assert.ok(r.matches.$matchId.presence.$uid['.write'].includes('auth.uid === $uid'));
});
