import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newRun, applyAction, previewHand, evaluateHand, getView,
  serializeRun, deserializeRun, calculateCashOut, DATA, PVP,
  openBoosterPack, startBlind, enterShop, validateConsumableUse
} from '../src/core/index.js';
import { addJoker } from '../src/core/jokers.js';
import { makeCard } from '../src/core/cards.js';
import { executeConsumableEffect, addConsumable } from '../src/core/consumables.js';

function freshPlayingState(opts = {}) {
  let s = newRun({ seed: opts.seed || 'TESTSEED', deckId: opts.deckId || 'red', stakeId: opts.stakeId || 1 });
  const res = applyAction(s, { type: 'selectBlind' });
  assert.equal(res.error, null);
  return res.state;
}

function setHand(state, specs) {
  const ids = specs.map(sp => makeCard(state, sp));
  state.hand = ids;
  return ids;
}

// ── 1. Content Catalog Integrity ─────────────────────────────────────────────
test('Catalog counts match design specification', () => {
  assert.equal(DATA.DECKS.length, 10);
  assert.equal(DATA.HANDS.length, 12);
  assert.equal(DATA.JOKERS.length, 84);
  assert.equal(DATA.BOSSES.length, 21);
  assert.equal(DATA.STAKES.length, 8);
  assert.equal(DATA.PACKS.length, 15);
  assert.equal(DATA.VOUCHERS.length, 20);
  assert.equal(DATA.TAGS.length, 12);
  assert.equal(DATA.TAROTS.length, 22);
  assert.equal(DATA.PLANETS.length, 12);
  assert.equal(DATA.SPECTRALS.length, 14);
  assert.equal(DATA.AUGMENTS.length, 14);
  assert.equal(DATA.HEXES.length, 8);

  // Unique IDs everywhere
  for (const list of [DATA.DECKS, DATA.HANDS, DATA.JOKERS, DATA.BOSSES, DATA.PACKS, DATA.VOUCHERS, DATA.TAGS, DATA.TAROTS, DATA.PLANETS, DATA.SPECTRALS]) {
    const ids = list.map(x => x.id);
    assert.equal(new Set(ids).size, ids.length, `Duplicate id detected in catalog`);
  }
});

// ── 2. Poker Hand Evaluation Matrix (all 12 hands + modifiers) ───────────────
test('All 12 poker hands + Royal Flush evaluate accurately', () => {
  const cases = [
    { name: 'High Card', specs: [{ rank: 14, suit: 'S' }, { rank: 9, suit: 'H' }, { rank: 4, suit: 'D' }], handId: 'high_card', scoreLen: 1 },
    { name: 'Pair', specs: [{ rank: 13, suit: 'S' }, { rank: 13, suit: 'H' }, { rank: 2, suit: 'D' }], handId: 'pair', scoreLen: 2 },
    { name: 'Two Pair', specs: [{ rank: 8, suit: 'S' }, { rank: 8, suit: 'H' }, { rank: 5, suit: 'C' }, { rank: 5, suit: 'D' }, { rank: 14, suit: 'S' }], handId: 'two_pair', scoreLen: 4 },
    { name: 'Three of a Kind', specs: [{ rank: 7, suit: 'S' }, { rank: 7, suit: 'H' }, { rank: 7, suit: 'D' }, { rank: 2, suit: 'C' }], handId: 'three_kind', scoreLen: 3 },
    { name: 'Straight', specs: [{ rank: 5, suit: 'S' }, { rank: 6, suit: 'H' }, { rank: 7, suit: 'D' }, { rank: 8, suit: 'C' }, { rank: 9, suit: 'S' }], handId: 'straight', scoreLen: 5 },
    { name: 'Ace-Low Straight', specs: [{ rank: 14, suit: 'S' }, { rank: 2, suit: 'H' }, { rank: 3, suit: 'D' }, { rank: 4, suit: 'C' }, { rank: 5, suit: 'S' }], handId: 'straight', scoreLen: 5 },
    { name: 'Flush', specs: [{ rank: 2, suit: 'H' }, { rank: 5, suit: 'H' }, { rank: 9, suit: 'H' }, { rank: 11, suit: 'H' }, { rank: 13, suit: 'H' }], handId: 'flush', scoreLen: 5 },
    { name: 'Full House', specs: [{ rank: 10, suit: 'S' }, { rank: 10, suit: 'H' }, { rank: 10, suit: 'D' }, { rank: 4, suit: 'C' }, { rank: 4, suit: 'S' }], handId: 'full_house', scoreLen: 5 },
    { name: 'Four of a Kind', specs: [{ rank: 12, suit: 'S' }, { rank: 12, suit: 'H' }, { rank: 12, suit: 'D' }, { rank: 12, suit: 'C' }, { rank: 3, suit: 'S' }], handId: 'four_kind', scoreLen: 4 },
    { name: 'Straight Flush', specs: [{ rank: 4, suit: 'D' }, { rank: 5, suit: 'D' }, { rank: 6, suit: 'D' }, { rank: 7, suit: 'D' }, { rank: 8, suit: 'D' }], handId: 'straight_flush', scoreLen: 5, royal: false },
    { name: 'Royal Flush', specs: [{ rank: 10, suit: 'S' }, { rank: 11, suit: 'S' }, { rank: 12, suit: 'S' }, { rank: 13, suit: 'S' }, { rank: 14, suit: 'S' }], handId: 'straight_flush', scoreLen: 5, royal: true },
    { name: 'Five of a Kind', specs: [{ rank: 14, suit: 'S' }, { rank: 14, suit: 'H' }, { rank: 14, suit: 'D' }, { rank: 14, suit: 'C' }, { rank: 14, suit: 'S' }], handId: 'five_kind', scoreLen: 5 },
    { name: 'Flush House', specs: [{ rank: 13, suit: 'H' }, { rank: 13, suit: 'H' }, { rank: 13, suit: 'H' }, { rank: 2, suit: 'H' }, { rank: 2, suit: 'H' }], handId: 'flush_house', scoreLen: 5 },
    { name: 'Flush Five', specs: [{ rank: 14, suit: 'S' }, { rank: 14, suit: 'S' }, { rank: 14, suit: 'S' }, { rank: 14, suit: 'S' }, { rank: 14, suit: 'S' }], handId: 'flush_five', scoreLen: 5 }
  ];

  for (const tc of cases) {
    const s = freshPlayingState();
    const ids = setHand(s, tc.specs);
    const ev = evaluateHand(s, ids);
    assert.equal(ev.handId, tc.handId, `${tc.name} handId`);
    assert.equal(ev.scoringIds.length, tc.scoreLen, `${tc.name} scoringIds`);
    if (tc.royal !== undefined) assert.equal(ev.isRoyal, tc.royal, `${tc.name} royal flag`);
  }
});

test('Hand modifiers: Four Fingers, Shortcut, Smeared, Splash, Wild, Stone', () => {
  // Four Fingers 4-card Flush
  let s = freshPlayingState();
  addJoker(s, 'four_fingers');
  let ids = setHand(s, [{ rank: 2, suit: 'H' }, { rank: 5, suit: 'H' }, { rank: 9, suit: 'H' }, { rank: 13, suit: 'H' }]);
  assert.equal(evaluateHand(s, ids).handId, 'flush');

  // Shortcut gap straight
  s = freshPlayingState();
  addJoker(s, 'shortcut');
  ids = setHand(s, [{ rank: 2, suit: 'S' }, { rank: 4, suit: 'H' }, { rank: 6, suit: 'D' }, { rank: 7, suit: 'C' }, { rank: 9, suit: 'S' }]);
  assert.equal(evaluateHand(s, ids).handId, 'straight');

  // Smeared Joker H=D, S=C flush
  s = freshPlayingState();
  addJoker(s, 'smeared_joker');
  ids = setHand(s, [{ rank: 2, suit: 'H' }, { rank: 5, suit: 'D' }, { rank: 8, suit: 'H' }, { rank: 10, suit: 'D' }, { rank: 14, suit: 'H' }]);
  assert.equal(evaluateHand(s, ids).handId, 'flush');

  // Wild card completes Flush
  s = freshPlayingState();
  ids = setHand(s, [{ rank: 2, suit: 'S' }, { rank: 5, suit: 'S' }, { rank: 8, suit: 'S' }, { rank: 10, suit: 'S' }, { rank: 14, suit: 'H', enhancement: 'wild' }]);
  assert.equal(evaluateHand(s, ids).handId, 'flush');

  // Stone card always scores even in a Pair
  s = freshPlayingState();
  ids = setHand(s, [{ rank: 9, suit: 'S' }, { rank: 9, suit: 'H' }, { rank: 3, suit: 'D', enhancement: 'stone' }, { rank: 2, suit: 'C' }]);
  assert.equal(evaluateHand(s, ids).scoringIds.length, 3);

  // Splash makes all played cards score
  s = freshPlayingState();
  addJoker(s, 'splash');
  ids = setHand(s, [{ rank: 9, suit: 'S' }, { rank: 9, suit: 'H' }, { rank: 3, suit: 'D' }, { rank: 2, suit: 'C' }, { rank: 7, suit: 'S' }]);
  assert.equal(evaluateHand(s, ids).scoringIds.length, 5);
});

// ── 3. Golden Scoring Pipeline Tests ─────────────────────────────────────────
test('Golden scoring: Pair of Kings lvl 1 = (10+10+10) * 2 = 60', () => {
  const s = freshPlayingState();
  const ids = setHand(s, [{ rank: 13, suit: 'S' }, { rank: 13, suit: 'H' }, { rank: 2, suit: 'D' }]);
  const res = applyAction(s, { type: 'play', cardIds: ids });
  assert.equal(res.error, null);
  assert.equal(res.state.roundScore, 60);
});

test('Golden scoring: Blueprint + Brainstorm chain + The Duo + Red Seal', () => {
  const s = freshPlayingState();
  // Order: [The Duo, Blueprint, Brainstorm, Joker] -> Brainstorm copies leftmost (The Duo), Blueprint copies right (Brainstorm -> The Duo)
  addJoker(s, 'the_duo');    // x2
  addJoker(s, 'blueprint');  // copies right -> brainstorm -> the_duo -> x2
  addJoker(s, 'brainstorm'); // copies leftmost -> the_duo -> x2
  addJoker(s, 'joker');      // +4 mult
  const ids = setHand(s, [{ rank: 10, suit: 'S', seal: 'red' }, { rank: 10, suit: 'H' }]);
  // Base Pair: 10 chips, 2 mult
  // 10S scores twice: +10, +10 = +20 chips -> 30
  // 10H scores once: +10 -> 40 chips
  // Jokers: The Duo (2*2=4), Blueprint (4*2=8), Brainstorm (8*2=16), Joker (16+4=20)
  // Final = 40 * 20 = 800
  const res = applyAction(s, { type: 'play', cardIds: ids });
  assert.equal(res.state.roundScore, 800);
});

test('Golden scoring: Baron + Mime + Steel King held in hand', () => {
  const s = freshPlayingState();
  addJoker(s, 'baron');
  addJoker(s, 'mime');
  const played = setHand(s, [{ rank: 14, suit: 'S' }]).slice();
  const heldKing = makeCard(s, { rank: 13, suit: 'H', enhancement: 'steel' });
  s.hand.push(heldKing);
  // High Card lvl1: 5 chips + 11 (Ace) = 16 chips, mult = 1
  // Held King triggers twice (base + Mime):
  // each rep: steel x1.5, baron x1.5 -> (1.5^4) = 5.0625
  // 16 * 5.0625 = 81
  const res = applyAction(s, { type: 'play', cardIds: played });
  assert.equal(res.state.roundScore, 81);
});

test('Golden scoring: Hanging Chad + Photograph + Triboulet', () => {
  const s = freshPlayingState();
  addJoker(s, 'hanging_chad');
  addJoker(s, 'photograph');
  addJoker(s, 'triboulet');
  const ids = setHand(s, [{ rank: 13, suit: 'S' }]);
  // First scoring card retriggers 2x = 3 total triggers
  // High card: 5 + 3*10 = 35 chips
  // Mult: 1 * (2*2)^3 = 64
  // 35 * 64 = 2240
  const res = applyAction(s, { type: 'play', cardIds: ids });
  assert.equal(res.state.roundScore, 2240);
});

test('Golden scoring: Plasma Deck balances chips & mult', () => {
  const s = freshPlayingState({ deckId: 'plasma' });
  const ids = setHand(s, [{ rank: 13, suit: 'S' }, { rank: 13, suit: 'H' }]);
  // Chips = 10 + 10 + 10 = 30, Mult = 2 -> Plasma avg = 16 -> 16 * 16 = 256
  const res = applyAction(s, { type: 'play', cardIds: ids });
  assert.equal(res.state.roundScore, 256);
});

test('Golden scoring: Observatory voucher gives x1.5 per held matching planet', () => {
  const s = freshPlayingState();
  s.vouchers.push('observatory');
  addConsumable(s, 'planet', 'mercury'); // Pair
  addConsumable(s, 'planet', 'mercury'); // Pair
  const ids = setHand(s, [{ rank: 10, suit: 'S' }, { rank: 10, suit: 'H' }]);
  // Chips = 10 + 20 = 30, Mult = 2 * 1.5 * 1.5 = 4.5 -> 30 * 4.5 = 135
  const res = applyAction(s, { type: 'play', cardIds: ids });
  assert.equal(res.state.roundScore, 135);
});

test('Golden scoring: Perkeo duplicates consumable as Negative on nextRound', () => {
  let s = newRun({ seed: 'PERKEO1' });
  addJoker(s, 'perkeo');
  addConsumable(s, 'planet', 'jupiter');
  enterShop(s);
  const res = applyAction(s, { type: 'nextRound' });
  assert.equal(res.error, null);
  assert.equal(res.state.consumables.length, 2);
  assert.equal(res.state.consumables[1].edition, 'negative');
});

// ── 4. Boss Blinds & Economy ─────────────────────────────────────────────────
test('Boss Blinds: Ante 8 finisher restriction, Needle, Psychic, Tooth, Verdant Leaf, Luchador', () => {
  // Ante 8 always gets a finisher boss, Ante 1 never does
  const res1 = newRun({ seed: 'A1' });
  assert.equal(DATA.BOSS_MAP[res1.blinds[2].bossId].finisher, undefined);
  const res8 = newRun({ seed: 'FINISHER8' });
  res8.ante = 7;
  res8.blindIndex = 2;
  res8.blinds[2].type = 'boss';
  res8.phase = 'shop';
  const r8 = applyAction(res8, { type: 'nextRound' });
  assert.equal(r8.state.ante, 8);
  assert.equal(DATA.BOSS_MAP[r8.state.blinds[2].bossId].finisher, true);

  // Needle gives 1 hand
  let sn = freshPlayingState();
  sn.blindIndex = 2;
  sn.blinds[2] = { type: 'boss', bossId: 'needle', name: '바늘', target: 300, reward: 5, state: 'current' };
  startBlind(sn);
  assert.equal(sn.handsLeft, 1);

  // Psychic invalidates <5 cards
  let sp = freshPlayingState();
  sp.blindIndex = 2;
  sp.blinds[2] = { type: 'boss', bossId: 'psychic', name: '사이킥', target: 300, reward: 5, state: 'current' };
  startBlind(sp);
  const pRes = applyAction(sp, { type: 'play', cardIds: [sp.hand[0]] });
  assert.equal(pRes.state.roundScore, 0);

  // Tooth deducts $1 per played card
  let st = freshPlayingState();
  st.money = 10;
  st.blindIndex = 2;
  st.blinds[2] = { type: 'boss', bossId: 'tooth', name: '이빨', target: 1000, reward: 5, state: 'current' };
  startBlind(st);
  const tRes = applyAction(st, { type: 'play', cardIds: st.hand.slice(0, 3) });
  assert.equal(tRes.state.money, 7);

  // Verdant Leaf clears debuff on joker sell
  let sv = freshPlayingState();
  const j = addJoker(sv, 'joker');
  sv.blindIndex = 2;
  sv.blinds[2] = { type: 'boss', bossId: 'verdant_leaf', name: '신록의 잎', target: 1000, reward: 5, state: 'current' };
  startBlind(sv);
  assert.equal(sv.cards[sv.hand[0]].debuffed, true);
  const sv2 = applyAction(sv, { type: 'sellJoker', uid: j.uid }).state;
  assert.equal(sv2.cards[sv2.hand[0]].debuffed, false);

  // Luchador disables boss on sell
  let sl = freshPlayingState();
  const lu = addJoker(sl, 'luchador');
  sl.blindIndex = 2;
  sl.blinds[2] = { type: 'boss', bossId: 'plant', name: '식물', target: 1000, reward: 5, state: 'current' };
  startBlind(sl);
  const sl2 = applyAction(sl, { type: 'sellJoker', uid: lu.uid }).state;
  assert.equal(sl2.bossState.disabled, true);
});

test('Economy: Green deck cash-out, interest caps, held gold card + Mime', () => {
  const sg = freshPlayingState({ deckId: 'green' });
  sg.handsLeft = 3;
  sg.discardsLeft = 2;
  sg.money = 50;
  const coG = calculateCashOut(sg);
  assert.equal(coG.rows.some(r => r.kind === 'interest'), false);
  assert.equal(coG.total, 3 + 6 + 2); // small(3) + 3*2 + 2*1

  const ss = freshPlayingState({ deckId: 'yellow', stakeId: 2 }); // stake 2: small reward $0
  ss.money = 120;
  ss.vouchers.push('seed_money', 'money_tree');
  ss.handsLeft = 2;
  addJoker(ss, 'golden');
  addJoker(ss, 'mime');
  ss.hand = [makeCard(ss, { rank: 2, suit: 'S', enhancement: 'gold' })];
  const coS = calculateCashOut(ss);
  // small(0) + hands(2) + interest(20) + golden(4) + gold card w/ mime(2*3=6) = 32
  assert.equal(coS.total, 32);
});

// ── 5. Consumables & Booster Packs ───────────────────────────────────────────
test('All 15 Booster Packs open and support pick/skip cleanly', () => {
  for (const pack of DATA.PACKS) {
    const s = freshPlayingState();
    const err = openBoosterPack(s, pack.id);
    assert.equal(err, null, `Failed opening ${pack.id}`);
    assert.equal(s.phase, 'pack');
    assert.equal(s.pack.choices.length, pack.count);
    const skipRes = applyAction(s, { type: 'packSkip' });
    assert.equal(skipRes.error, null);
    assert.equal(skipRes.state.phase, 'playing');
  }
});

test('Tarots & Spectrals: Death, Hanged Man, Strength, Hermit, Soul, Black Hole', () => {
  let s = freshPlayingState();
  s.money = 15;
  const c1 = makeCard(s, { rank: 2, suit: 'C' });
  const c2 = makeCard(s, { rank: 14, suit: 'S', enhancement: 'glass', seal: 'red' });
  s.hand = [c1, c2];

  // Death: left becomes copy of right
  assert.equal(executeConsumableEffect(s, 'tarot', 'death', [c1, c2]), null);
  assert.equal(s.cards[c1].rank, 14);
  assert.equal(s.cards[c1].suit, 'S');
  assert.equal(s.cards[c1].enhancement, 'glass');

  // Strength: A -> 2
  assert.equal(executeConsumableEffect(s, 'tarot', 'strength', [c1]), null);
  assert.equal(s.cards[c1].rank, 2);

  // Hermit: +15 (capped at 20)
  assert.equal(executeConsumableEffect(s, 'tarot', 'hermit', []), null);
  assert.equal(s.money, 30);

  // Black Hole: all 12 hands +1
  assert.equal(executeConsumableEffect(s, 'spectral', 'black_hole', []), null);
  for (const h of DATA.HANDS) assert.equal(s.handLevels[h.id].level, 2);

  // Soul: grants a Legendary joker
  assert.equal(executeConsumableEffect(s, 'spectral', 'soul', []), null);
  assert.equal(DATA.JOKER_MAP[s.jokers[0].id].rarity, 'legendary');

  // Hanged Man destroys selected
  assert.equal(executeConsumableEffect(s, 'tarot', 'hanged_man', [c1]), null);
  assert.equal(s.cards[c1], undefined);
});

// ── 6. Save/Load, Determinism & Immutability ─────────────────────────────────
test('applyAction never mutates input and replay is deterministic', () => {
  const s0 = newRun({ seed: 'DET_TEST_99', deckId: 'checkered' });
  const snap0 = JSON.stringify(s0);

  const runOnce = () => {
    let s = newRun({ seed: 'DET_TEST_99', deckId: 'checkered' });
    s = applyAction(s, { type: 'selectBlind' }).state;
    s = applyAction(s, { type: 'sortHand', by: 'suit' }).state;
    s = applyAction(s, { type: 'discard', cardIds: s.hand.slice(0, 2) }).state;
    s = applyAction(s, { type: 'play', cardIds: s.hand.slice(0, 5) }).state;
    return serializeRun(s);
  };

  assert.equal(runOnce(), runOnce());
  applyAction(s0, { type: 'selectBlind' });
  assert.equal(JSON.stringify(s0), snap0, 'Input state was mutated!');

  const restored = deserializeRun(runOnce());
  assert.equal(restored.version, 9);
  assert.equal(deserializeRun('{"version":8}'), null);
  assert.equal(deserializeRun('not-json'), null);
});

// ── 7. 200-Seed Full Bot Simulation ──────────────────────────────────────────
test('200-seed bot simulation runs cleanly with zero NaN, crashes, or stuck states', () => {
  const decks = DATA.DECKS.map(d => d.id);
  for (let i = 0; i < 200; i++) {
    let s = newRun({
      seed: `BOT_${i}_${decks[i % decks.length]}`,
      deckId: decks[i % decks.length],
      stakeId: (i % 8) + 1
    });

    for (let step = 0; step < 80; step++) {
      assert.ok(Number.isFinite(s.money), 'money NaN');
      assert.ok(Number.isFinite(s.roundScore), 'roundScore NaN');
      if (s.phase === 'gameOver' || s.phase === 'victory') break;

      if (s.phase === 'blindSelect') {
        const res = (i % 7 === 0 && s.blinds[s.blindIndex].type === 'small' && step === 0)
          ? applyAction(s, { type: 'skipBlind' })
          : applyAction(s, { type: 'selectBlind' });
        assert.equal(res.error, null);
        s = res.state;
      } else if (s.phase === 'playing') {
        const pickIds = s.hand.slice(0, Math.min(5, s.hand.length));
        if (s.discardsLeft > 0 && step % 3 === 1 && s.hand.length >= 3) {
          const res = applyAction(s, { type: 'discard', cardIds: pickIds.slice(0, 2) });
          assert.equal(res.error, null);
          s = res.state;
        } else {
          const pv = previewHand(s, pickIds);
          assert.ok(Number.isFinite(pv.chips) && Number.isFinite(pv.mult));
          const res = applyAction(s, { type: 'play', cardIds: pickIds });
          assert.equal(res.error, null);
          s = res.state;
        }
      } else if (s.phase === 'roundWon') {
        const res = applyAction(s, { type: 'cashOut' });
        assert.equal(res.error, null);
        s = res.state;
      } else if (s.phase === 'shop') {
        const view = getView(s);
        assert.ok(view && Array.isArray(view.jokers));
        const affordable = s.shop.items.find(it => !it.sold && it.kind === 'joker' && s.money >= it.price && s.jokers.length < view.jokerSlots);
        if (affordable) {
          const res = applyAction(s, { type: 'buy', uid: affordable.uid });
          assert.equal(res.error, null);
          s = res.state;
        } else if (s.shop.packs[0] && !s.shop.packs[0].sold && s.money >= s.shop.packs[0].price && step % 2 === 0) {
          const res = applyAction(s, { type: 'buy', uid: s.shop.packs[0].uid });
          assert.equal(res.error, null);
          s = res.state;
        } else {
          const res = applyAction(s, { type: 'nextRound' });
          assert.equal(res.error, null);
          s = res.state;
        }
      } else if (s.phase === 'pack') {
        const res = applyAction(s, { type: 'packSkip' });
        assert.equal(res.error, null);
        s = res.state;
      } else {
        assert.fail(`Unexpected phase: ${s.phase}`);
      }
    }
  }
});

test('Shop Buy & Use works for non-targeted Tarot and Spectral cards', () => {
  const s = newRun({ seed: 'BUYUSE1' });
  s.money = 30;
  enterShop(s);

  // Inject hermit (non-targeted tarot) and black_hole (non-targeted spectral)
  s.shop.items = [
    { uid: 'test_hermit', kind: 'tarot', id: 'hermit', price: 3, sold: false },
    { uid: 'test_temperance', kind: 'tarot', id: 'temperance', price: 3, sold: false },
    { uid: 'test_bh', kind: 'spectral', id: 'black_hole', price: 4, sold: false }
  ];
  addJoker(s, 'joker');
  assert.equal(validateConsumableUse(s, 'tarot', 'hermit', []), null);
  assert.equal(validateConsumableUse(s, 'tarot', 'temperance', []), null);
  assert.equal(validateConsumableUse(s, 'spectral', 'black_hole', []), null);
  assert.equal(validateConsumableUse(s, 'tarot', 'wheel_of_fortune', []), null);
  assert.equal(validateConsumableUse(s, 'tarot', 'justice', []), 'INVALID_TARGETS');

  const moneyBeforeHermit = s.money;
  const hRes = applyAction(s, { type: 'buy', uid: 'test_hermit', use: true });
  assert.equal(hRes.error, null);
  assert.equal(hRes.state.consumables.length, 0);
  // $30 + min(20, 30) - $3 = $47
  assert.equal(hRes.state.money, moneyBeforeHermit + 20 - 3);

  const lvBefore = hRes.state.handLevels.pair.level;
  const bhRes = applyAction(hRes.state, { type: 'buy', uid: 'test_bh', use: true });
  assert.equal(bhRes.error, null);
  assert.equal(bhRes.state.handLevels.pair.level, lvBefore + 1);
  assert.equal(bhRes.state.consumables.length, 0);
});

test('Auto-sort persists across draws/plays/discards and suit sort places highest ranks on the left', () => {
  let s = newRun({ seed: 'AUTOSORT99', deckId: 'red' });
  const r0 = applyAction(s, { type: 'selectBlind' });
  assert.equal(r0.error, null);
  s = r0.state;

  // Default rank sort puts larger ranks on the left
  assert.equal(s.handSort, 'rank');
  for (let i = 1; i < s.hand.length; i++) {
    assert.ok(s.cards[s.hand[i - 1]].rank >= s.cards[s.hand[i]].rank);
  }

  // Switch to suit sort -> persists across discard and play, with larger ranks on the left within each suit
  const sSuit = applyAction(s, { type: 'sortHand', by: 'suit' });
  assert.equal(sSuit.error, null);
  s = sSuit.state;
  assert.equal(s.handSort, 'suit');

  const verifySuitDesc = (st) => {
    const suitOrder = { S: 0, H: 1, C: 2, D: 3 };
    for (let i = 1; i < st.hand.length; i++) {
      const prev = st.cards[st.hand[i - 1]];
      const cur = st.cards[st.hand[i]];
      const prevS = suitOrder[prev.suit];
      const curS = suitOrder[cur.suit];
      assert.ok(prevS <= curS, `Expected suit order ${prev.suit} <= ${cur.suit}`);
      if (prevS === curS) {
        assert.ok(prev.rank >= cur.rank, `Expected descending rank within suit: ${prev.rank} >= ${cur.rank}`);
      }
    }
  };
  verifySuitDesc(s);

  // Discard 3 cards -> newly drawn cards auto-sort in suit order (high-to-low)!
  const afterDisc = applyAction(s, { type: 'discard', cardIds: s.hand.slice(0, 3) });
  assert.equal(afterDisc.error, null);
  s = afterDisc.state;
  assert.equal(s.handSort, 'suit');
  verifySuitDesc(s);

  // Play 2 cards -> newly drawn cards STILL stay in suit order (high-to-low)!
  const afterPlay = applyAction(s, { type: 'play', cardIds: s.hand.slice(0, 2) });
  assert.equal(afterPlay.error, null);
  s = afterPlay.state;
  assert.equal(s.handSort, 'suit');
  if (s.phase === 'playing') verifySuitDesc(s);
});


