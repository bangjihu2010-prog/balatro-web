const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../functions/game-engine.js');

const c = (id, suit, rank, extra = {}) => ({ id, suit, rank, enh: null, edition: null, seal: null, ...extra });

function makeBaseState(overrides = {}) {
  const handLevels = {};
  const handPlays = {};
  for (const h of E.HAND_DEFS) { handLevels[h.id] = 1; handPlays[h.id] = 0; }
  return {
    phase: 'play',
    deckId: 'red',
    stake: 1,
    ante: 1,
    blindIndex: 0,
    round: 1,
    money: 10,
    score: 0,
    targetScore: 300,
    maxHands: 4,
    maxDiscards: 3,
    handSize: 8,
    maxJokers: 5,
    maxCons: 2,
    shopSlots: 2,
    handsLeft: 4,
    discardsLeft: 3,
    deck: E.createInitialDeck('red'),
    drawPile: [],
    discardPile: [],
    hand: [],
    selectedIds: [],
    jokers: [],
    consumables: [],
    vouchers: [],
    activeTags: [],
    handLevels,
    handPlays,
    boss: { id: 'wall', name: '거대 벽', desc: '' },
    lockedHandType: null,
    lastPlayedHandType: null,
    playedHandsThisRound: [],
    grosExtinct: false,
    idolTarget: { rank: 14, suit: 'S' },
    rerollCost: 5,
    stats: { bestHand: 0, totalHands: 0, totalDiscards: 0 },
    ...overrides
  };
}

test('evaluateHand recognizes all 12 poker hand types', () => {
  assert.equal(E.evaluateHand([c('1','S',14), c('2','H',9), c('3','D',7), c('4','C',4), c('5','S',2)]).id, 'high_card');
  assert.equal(E.evaluateHand([c('1','S',10), c('2','H',10), c('3','D',7)]).id, 'one_pair');
  assert.equal(E.evaluateHand([c('1','S',10), c('2','H',10), c('3','D',7), c('4','C',7)]).id, 'two_pair');
  assert.equal(E.evaluateHand([c('1','S',10), c('2','H',10), c('3','D',10)]).id, 'three_kind');
  assert.equal(E.evaluateHand([c('1','S',14), c('2','H',2), c('3','D',3), c('4','C',4), c('5','S',5)]).id, 'straight');
  assert.equal(E.evaluateHand([c('1','S',2), c('2','S',5), c('3','S',7), c('4','S',9), c('5','S',13)]).id, 'flush');
  assert.equal(E.evaluateHand([c('1','S',10), c('2','H',10), c('3','D',10), c('4','C',4), c('5','S',4)]).id, 'full_house');
  assert.equal(E.evaluateHand([c('1','S',9), c('2','H',9), c('3','D',9), c('4','C',9)]).id, 'four_kind');
  assert.equal(E.evaluateHand([c('1','H',5), c('2','H',6), c('3','H',7), c('4','H',8), c('5','H',9)]).id, 'str_flush');
  assert.equal(E.evaluateHand([c('1','S',14), c('2','H',14), c('3','D',14), c('4','C',14), c('5','S',14)]).id, 'five_kind');
  assert.equal(E.evaluateHand([c('1','H',10), c('2','H',10), c('3','H',10), c('4','H',4), c('5','H',4)]).id, 'flush_house');
  assert.equal(E.evaluateHand([c('1','S',13), c('2','S',13), c('3','S',13), c('4','S',13), c('5','S',13)]).id, 'flush_five');
});

test('calcTargetScore and formatScore match real Balatro scaling & stakes', () => {
  const s1 = makeBaseState({ stake: 1, boss: { id: 'club', suit: 'C' } });
  assert.equal(E.calcTargetScore(s1, 1, 0), 300);
  assert.equal(E.calcTargetScore(s1, 1, 1), 450);
  assert.equal(E.calcTargetScore(s1, 8, 2), 100000);
  assert.equal(E.calcTargetScore(s1, 9, 0), 110000);
  assert.equal(E.calcTargetScore(makeBaseState({ stake: 3 }), 1, 0), 375);
  assert.equal(E.calcTargetScore(makeBaseState({ stake: 6 }), 1, 0), 450);
  assert.equal(E.calcTargetScore(makeBaseState({ ante: 8, blindIndex: 2, boss: { id: 'violet_vessel' } }), 8, 2), 300000);
  assert.equal(E.calcTargetScore(makeBaseState({ ante: 8, blindIndex: 2, boss: { id: 'needle' } }), 8, 2), 50000);
  assert.equal(E.calcTargetScore(makeBaseState({ ante: 8, blindIndex: 2, boss: { id: 'wall' } }), 8, 2), 200000);
  assert.equal(E.formatScore(123456), '123,456');
  assert.equal(E.formatScore(1.25e15), '1.25e+15');
  assert.equal(E.formatScore(Infinity), '∞');
});

test('determinism & immutability with createSeededRng', () => {
  const s = makeBaseState({
    hand: [c('a','H',14,{enh:'lucky'}), c('b','H',14,{enh:'glass'}), c('c','S',2), c('d','D',3)],
    jokers: [{ uid: 'j1', id: 'bloodstone', edition: null, val: 0, disabled: false }]
  });
  const snapBefore = JSON.stringify(s);
  const r1 = E.resolvePlayedHand(s, ['a','b'], E.createSeededRng(42));
  const r2 = E.resolvePlayedHand(s, ['a','b'], E.createSeededRng(42));
  assert.deepEqual(r1.finalScore, r2.finalScore);
  assert.deepEqual(r1.events, r2.events);
  assert.deepEqual(r1.brokenGlass, r2.brokenGlass);
  assert.equal(JSON.stringify(s), snapBefore, 'caller state must remain immutable');

  const d1 = E.shuffleWithRng([1,2,3,4,5,6,7,8,9,10], E.createSeededRng(100));
  const d2 = E.shuffleWithRng([1,2,3,4,5,6,7,8,9,10], E.createSeededRng(100));
  const d3 = E.shuffleWithRng([1,2,3,4,5,6,7,8,9,10], E.createSeededRng(101));
  assert.deepEqual(d1, d2);
  assert.notDeepEqual(d1, d3);
});

test('Baron + Mime + Blueprint + Steel + Red Seal exact math', () => {
  const s = makeBaseState({
    hand: [
      c('p1','S',2),
      c('k1','H',13,{enh:'steel', seal:'red'})
    ],
    jokers: [
      { uid: 'j1', id: 'blueprint', edition: null, val: 0, disabled: false },
      { uid: 'j2', id: 'baron', edition: null, val: 0, disabled: false },
      { uid: 'j3', id: 'mime', edition: null, val: 0, disabled: false }
    ]
  });
  const res = E.resolvePlayedHand(s, ['p1'], E.createSeededRng(1));
  // High Card (5 x 1) + 2(2 chips) = 7 chips.
  // Held K steel + red seal + mime = 3 reps. Each rep: Steel (x1.5) * Baron*2 (x1.5^2) = x1.5^3 => total 1.5^9
  assert.equal(res.chips, 7);
  assert.equal(res.finalScore, Math.floor(7 * Math.pow(1.5, 9))); // 269
});

test('Triboulet + Sock & Buskin + Idol exact math', () => {
  const s = makeBaseState({
    idolTarget: { rank: 13, suit: 'H' },
    hand: [c('k1','H',13)],
    jokers: [
      { uid: 'j1', id: 'triboulet', edition: null, val: 0, disabled: false },
      { uid: 'j2', id: 'sock_and_buskin', edition: null, val: 0, disabled: false },
      { uid: 'j3', id: 'idol', edition: null, val: 0, disabled: false }
    ]
  });
  const res = E.resolvePlayedHand(s, ['k1'], E.createSeededRng(1));
  // High Card (5 x 1) + 2*(10 chips) = 25 chips. Mult: 1 * 2 (trib) * 2 (idol) * 2 (trib) * 2 (idol) = 16
  assert.equal(res.chips, 25);
  assert.equal(res.mult, 16);
  assert.equal(res.finalScore, 400);
});

test('Observatory voucher + Cavendish x3', () => {
  const s = makeBaseState({
    vouchers: ['observatory'],
    consumables: [{ uid: 'p1', kind: 'planet', id: 'high_card' }, { uid: 'p2', kind: 'planet', id: 'high_card', edition: 'neg' }],
    jokers: [{ uid: 'j1', id: 'cavendish', edition: null, val: 0, disabled: false }],
    hand: [c('a1','S',14)]
  });
  const res = E.resolvePlayedHand(s, ['a1'], E.createSeededRng(1));
  // Chips: 5 + 11 = 16. Mult: 1 * 3 * 1.5 * 1.5 = 6.75 => floor(16 * 6.75) = 108
  assert.equal(res.finalScore, 108);
});

test('Boss blinds: eye, tooth, arm, plant, serpent, psychic, suit debuffs', () => {
  // Eye blocks repeated hand type
  const sEye = makeBaseState({
    blindIndex: 2,
    boss: { id: 'eye', name: '눈' },
    playedHandsThisRound: ['high_card'],
    hand: [c('a1','S',14)]
  });
  const rEye = E.resolvePlayedHand(sEye, ['a1']);
  assert.equal(rEye.blocked, true);
  assert.equal(rEye.blockReason, 'eye');
  assert.equal(rEye.finalScore, 0);

  // Tooth charges -$1 per played card
  const sTooth = makeBaseState({ blindIndex: 2, boss: { id: 'tooth' }, money: 10, hand: [c('a1','S',14), c('a2','H',14)] });
  assert.equal(E.resolvePlayedHand(sTooth, ['a1','a2']).moneyDelta, -2);

  // Arm decreases hand level down to min 1
  const sArm = makeBaseState({ blindIndex: 2, boss: { id: 'arm' }, hand: [c('a1','S',14)] });
  sArm.handLevels.high_card = 3;
  assert.equal(E.resolvePlayedHand(sArm, ['a1']).nextState.handLevels.high_card, 2);

  // Plant debuffs K, not 10
  const sPlant = makeBaseState({ blindIndex: 2, boss: { id: 'plant' } });
  assert.equal(E.isCardDebuffed(sPlant, c('k1','S',13)), true);
  assert.equal(E.isCardDebuffed(sPlant, c('t1','S',10)), false);

  // Suit boss debuffs matching suit & wild
  const sClub = makeBaseState({ blindIndex: 2, boss: { id: 'club', suit: 'C' } });
  assert.equal(E.isCardDebuffed(sClub, c('c1','C',5)), true);
  assert.equal(E.isCardDebuffed(sClub, c('w1','H',5,{enh:'wild'})), true);
  assert.equal(E.isCardDebuffed(sClub, c('h1','H',5)), false);

  // Serpent draws at most 3 cards
  const sSerp = makeBaseState({
    blindIndex: 2, boss: { id: 'serpent' }, handSize: 8, targetScore: 999999,
    hand: [c('h1','S',2), c('h2','S',3)],
    drawPile: [c('d1','S',4), c('d2','S',5), c('d3','S',6), c('d4','S',7), c('d5','S',8)]
  });
  const rSerp = E.resolvePlayedHand(sSerp, ['h1','h2']);
  assert.equal(rSerp.nextState.hand.length, 3);

  // Psychic requires exactly 5 cards
  const sPsy = makeBaseState({ blindIndex: 2, boss: { id: 'psychic' }, hand: [c('h1','S',2)] });
  assert.equal(E.resolvePlayedHand(sPsy, ['h1']).blockReason, 'psychic');
});

test('Shop stock, deterministic seed, and rerollTax (+$3 augment preview)', () => {
  const s = makeBaseState({ stake: 4, rerollCost: 6, shopSlots: 2 });
  const sh1 = E.rollShopStock(s, false, E.createSeededRng(777));
  const sh2 = E.rollShopStock(s, false, E.createSeededRng(777));
  assert.deepEqual(sh1.shop, sh2.shop);
  assert.equal(sh1.shop.cards.length, 2);
  assert.equal(sh1.shop.packs.length, 2);
  assert.equal(E.getRerollCost(s, 0), 6);
  assert.equal(E.getRerollCost(s, 3), 9);
});

test('Cashout: Red+ Small Blind $0, Money Tree interest cap, Blue seal + Mime', () => {
  const s = makeBaseState({
    stake: 2, blindIndex: 0, handsLeft: 2, money: 120, maxCons: 3,
    vouchers: ['seed_money', 'money_tree'],
    lastPlayedHandType: 'flush',
    jokers: [{ uid: 'm1', id: 'mime', edition: null, val: 0, disabled: false }],
    hand: [c('b1','S',14,{seal:'blue'})]
  });
  const co = E.resolveCashout(s, E.createSeededRng(1));
  assert.equal(co.base, 0);
  assert.equal(co.interest, 20);
  assert.equal(co.blueSpawned, 2);
  assert.equal(co.nextState.consumables.length, 2);
});
