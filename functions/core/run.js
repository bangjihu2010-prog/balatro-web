/**
 * ROYAL FLUSH — Core Run State Machine
 * Single source of truth for singleplayer and server-authoritative PvP runs.
 * Every action is pure: clones input state via structuredClone before mutating.
 */
import { BASE_DEFAULTS, SAVE_VERSION, SUIT_ORDER } from './constants.js';
import { HAND_DEFS, getHandStats } from './data/hands.js';
import { BOSS_MAP } from './data/bosses.js';
import { DECK_MAP } from './data/decks.js';
import { JOKER_MAP } from './data/jokers.js';
import { PLANET_BY_HAND } from './data/consumables.js';
import { createRng, generateSeedString, pick, shuffle } from './rng.js';
import { buildDeckForRun, refreshDebuffs, isBossActive, getActiveBossId, sortCardIds } from './cards.js';
import {
  getModifiers, removeJoker, rerollIdolTarget, runJokerHook
} from './jokers.js';
import { scorePlay } from './scoring.js';
import { buildBlindsForAnte, grantSkipTag, pickBossForAnte, computeBlindTarget } from './blinds.js';
import { calculateCashOut } from './economy.js';
import { addConsumable, executeConsumableEffect, rollRandomTarotId } from './consumables.js';
import { buyShopItem, enterShop, rerollShop, sellConsumableByUid, sellJokerByUid } from './shop.js';
import { openBoosterPack, pickFromPack, skipPack } from './packs.js';

function drawCards(state, count, events = [], forceFaceDown = false) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (state.deck.length === 0) break;
    const cid = state.deck.pop();
    const card = state.cards[cid];
    if (card) card.faceDown = forceFaceDown;
    state.hand.push(cid);
    drawn.push(cid);
  }
  if (drawn.length > 0) {
    state.hand = sortCardIds(state, state.hand, state.handSort || 'rank');
    events.push({ t: 'draw', cardIds: drawn });
  }
  return drawn;
}

function applyCeruleanBell(state, events = []) {
  if (getActiveBossId(state) !== 'cerulean_bell') {
    state.bossState.forcedCardId = null;
    return;
  }
  if (state.bossState.forcedCardId && state.hand.includes(state.bossState.forcedCardId)) return;
  if (state.hand.length === 0) {
    state.bossState.forcedCardId = null;
    return;
  }
  const chosen = pick(state, 'cerulean_bell', state.hand);
  state.bossState.forcedCardId = chosen;
  events.push({ t: 'bossTrigger', bossId: 'cerulean_bell', text: '강제 선택 카드 지정!', cardId: chosen });
}

export function startBlind(state, events = []) {
  const blind = state.blinds[state.blindIndex];
  if (!state.flags) state.flags = {};

  // Reset per-round PvP flags & activate incoming opponent hexes/augments BEFORE computing mods/draw
  state.flags.pvpActiveHexes = [];
  state.flags.pvpPhantomTaxActive = false;
  state.flags.pvpHexSentThisShop = false;
  state.flags.pvpShopInflationActive = 0;
  state.flags.pvpHandSizePenaltyActive = state.flags.pvpHandSizePenaltyNext || 0;
  state.flags.pvpHandSizePenaltyNext = 0;
  state.flags.pvpMultDrainActive = state.flags.pvpMultDrainNext || 0;
  state.flags.pvpMultDrainNext = 0;
  const extraHands = state.mode === 'pvp' ? (state.flags.pvpExtraHandsNext || 0) : 0;
  state.flags.pvpExtraHandsNext = 0;

  if (state.mode === 'pvp' && Array.isArray(state.flags.pvpIncomingHexes) && state.flags.pvpIncomingHexes.length > 0) {
    state.flags.pvpActiveHexes = state.flags.pvpIncomingHexes.slice();
    state.flags.pvpIncomingHexes = [];
  }

  const mods = getModifiers(state);

  state.round += 1;
  state.roundScore = 0;
  state.roundHandsPlayed = 0;
  state.target = blind.target;
  state.handsLeft = mods.hands + extraHands;
  state.discardsLeft = mods.discards;
  state.played = [];
  state.discardPile = [];
  state.hand = [];
  state.bossState = {
    disabled: false,
    leafCleared: false,
    playedHands: [],
    lockedHand: null,
    forcedCardId: null
  };

  // Reset per-round joker disable flags (keep PvP amber shard disables active for this round!)
  const pvpDisabled = new Set(state.flags?.pvpDisabledJokers || []);
  for (const j of state.jokers) {
    j.faceDown = false;
    j.disabled = pvpDisabled.has(j.uid);
  }

  // Build fresh shuffled draw pile from all owned cards
  const allCardIds = Object.keys(state.cards);
  for (const c of Object.values(state.cards)) c.faceDown = false;
  state.deck = shuffle(state, `deck_r${state.round}`, allCardIds);

  // Reset playedThisRound counters
  for (const hl of Object.values(state.handLevels)) hl.playedThisRound = 0;

  // Reroll Idol target each round
  rerollIdolTarget(state);

  const fromPhase = state.phase;
  state.phase = 'playing';
  events.push({ t: 'phase', from: fromPhase, to: 'playing', blindType: blind.type, bossId: blind.bossId || null });

  // Apply boss round-start effects
  refreshDebuffs(state);
  const activeBoss = getActiveBossId(state);
  if (activeBoss === 'water') {
    state.discardsLeft = 0;
    events.push({ t: 'bossTrigger', bossId: 'water', text: '버리기 0회로 시작!' });
  } else if (activeBoss === 'needle') {
    state.handsLeft = 1;
    events.push({ t: 'bossTrigger', bossId: 'needle', text: '단 1회의 핸드만 가능!' });
  } else if (activeBoss === 'acorn' && state.jokers.length > 0) {
    state.jokers = shuffle(state, 'boss_acorn', state.jokers);
    for (const j of state.jokers) j.faceDown = true;
    events.push({ t: 'bossTrigger', bossId: 'acorn', text: '조커가 뒤집히고 섞였습니다!' });
  } else if (activeBoss === 'crimson' && state.jokers.length > 0) {
    const pickJ = pick(state, 'boss_crimson', state.jokers);
    if (pickJ) pickJ.disabled = true;
    events.push({ t: 'bossTrigger', bossId: 'crimson', text: `${JOKER_MAP[pickJ.id]?.name || '조커'} 비활성화!` });
  }

  // Emit PvP active hex & augment round-start triggers
  if (state.mode === 'pvp') {
    if (extraHands > 0) {
      events.push({ t: 'message', text: `❤️‍🩹 긴급 수혈 효과: 핸드 +${extraHands}회!`, tone: 'info' });
    }
    if (state.flags.pvpHandSizePenaltyActive > 0) {
      events.push({ t: 'bossTrigger', bossId: 'hand_shackle', text: `상대 증강 [족쇄 딜링]: 손패 -${state.flags.pvpHandSizePenaltyActive}장!` });
    }
    if (state.flags.pvpMultDrainActive > 0) {
      events.push({ t: 'bossTrigger', bossId: 'mult_drain', text: `상대 증강 [배수 착취]: 기본 배수 -${state.flags.pvpMultDrainActive}!` });
    }
    if (state.flags.pvpActiveHexes.includes('lead_weight')) {
      state.discardsLeft = Math.max(1, state.discardsLeft - 1);
      events.push({ t: 'bossTrigger', bossId: 'lead_weight', text: '상대 방해 [납 추]: 버리기 -1회!' });
    }
    if (state.flags.pvpActiveHexes.includes('phantom_tax')) {
      state.flags.pvpPhantomTaxActive = true;
      events.push({ t: 'bossTrigger', bossId: 'phantom_tax', text: '상대 방해 [유령 팁]: 첫 핸드 칩 -20%!' });
    }
    if (state.flags.pvpActiveHexes.includes('tax_audit')) {
      events.push({ t: 'bossTrigger', bossId: 'tax_audit', text: '상대 방해 [세무 조사]: 핸드마다 -$1!' });
    }
    if (state.flags.pvpActiveHexes.includes('frozen_hand')) {
      events.push({ t: 'bossTrigger', bossId: 'frozen_hand', text: '상대 방해 [동결 손패]: 손패 크기 -1장!' });
    }
    if (state.flags.pvpActiveHexes.includes('rust_joker')) {
      const candidates = (state.jokers || []).filter(j => !j.disabled);
      if (candidates.length > 0) {
        const victim = pick(state, 'pvp_rust_joker', candidates);
        if (victim) {
          victim.disabled = true;
          if (!Array.isArray(state.flags.pvpDisabledJokers)) state.flags.pvpDisabledJokers = [];
          if (!state.flags.pvpDisabledJokers.includes(victim.uid)) state.flags.pvpDisabledJokers.push(victim.uid);
          events.push({ t: 'bossTrigger', bossId: 'rust_joker', text: `상대 방해 [조커 녹슬기]: ${JOKER_MAP[victim.id]?.name || '조커'} 비활성화!` });
        }
      }
    }
  }

  // Draw opening hand (automatically sorted by state.handSort)
  drawCards(state, mods.handSize, events);
  // Consume one-round Juggle bonus after drawing opening hand
  if (state.flags.juggleBonus) state.flags.juggleBonus = 0;

  // Apply Flipped Draw hex: flip 2 opening cards face down
  if (state.mode === 'pvp' && state.flags.pvpActiveHexes?.includes('flipped_draw') && state.hand.length > 0) {
    const victims = shuffle(state, 'pvp_flipped_draw', state.hand).slice(0, Math.min(2, state.hand.length));
    for (const cid of victims) {
      if (state.cards[cid]) state.cards[cid].faceDown = true;
    }
    events.push({ t: 'bossTrigger', bossId: 'flipped_draw', text: '상대 방해 [암흑 딜링]: 카드 2장 뒤집힘!' });
  }

  applyCeruleanBell(state, events);
  if (blind.type === 'boss') {
    events.push({ t: 'message', text: `보스 등장: ${BOSS_MAP[blind.bossId]?.name || blind.name}`, tone: 'boss' });
  }
}

function handleRoundWon(state, events = []) {
  const blind = state.blinds[state.blindIndex];
  blind.state = 'defeated';

  // Blue Seal: held cards with blue seal create planet of last played hand (retriggered by Red Seal / Mime)
  const lastHandId = state.stats.lastPlayedHandId;
  if (lastHandId && PLANET_BY_HAND[lastHandId]) {
    const planetId = PLANET_BY_HAND[lastHandId].id;
    let mimeCount = 0;
    for (const j of state.jokers) {
      if (!j.disabled && !j.debuffed && j.id === 'mime') mimeCount += 1;
    }
    for (const cid of state.hand) {
      const c = state.cards[cid];
      if (!c || c.debuffed || c.seal !== 'blue') continue;
      const reps = 1 + (c.seal === 'red' ? 1 : 0) + mimeCount;
      for (let r = 0; r < reps; r++) {
        const added = addConsumable(state, 'planet', planetId, null, events);
        if (!added) break;
      }
    }
  }

  // Run round-end joker hooks (Egg, Gros Michel, Cavendish, Perishable decay)
  runJokerHook(state, 'roundEnd', { won: true }, events);

  // Clear temporary PvP disabled jokers & active hexes/debuffs after round completes
  if (state.flags?.pvpDisabledJokers?.length) {
    state.flags.pvpDisabledJokers = [];
    for (const j of state.jokers) j.disabled = false;
  }
  if (state.flags) {
    state.flags.pvpActiveHexes = [];
    state.flags.pvpPhantomTaxActive = false;
    state.flags.pvpHandSizePenaltyActive = 0;
    state.flags.pvpMultDrainActive = 0;
  }

  // Clear boss debuffs & face-down state
  state.bossState.disabled = true;
  for (const j of state.jokers) { j.faceDown = false; j.disabled = false; }
  for (const c of Object.values(state.cards)) { c.debuffed = false; c.faceDown = false; }

  const cashOut = calculateCashOut(state);
  state.cashOut = cashOut;
  events.push({ t: 'blindDefeated', score: state.roundScore, target: state.target, blindType: blind.type });

  // Remove consumed investment tags on Boss win
  if (blind.type === 'boss') {
    state.tags = (state.tags || []).filter(t => t !== 'investment');
  }

  // In PvP mode, round finishes into pvpWaiting until server runs showdown
  if (state.mode === 'pvp') {
    state.phase = 'pvpWaiting';
    events.push({ t: 'phase', from: 'playing', to: 'pvpWaiting' });
    return;
  }

  // Ante 8 boss win -> Victory screen (with Endless option)
  if (state.ante === 8 && blind.type === 'boss' && !state.flags.endless) {
    state.phase = 'victory';
    events.push({ t: 'gameOver', victory: true });
    events.push({ t: 'phase', from: 'playing', to: 'victory' });
    return;
  }

  state.phase = 'roundWon';
  events.push({ t: 'phase', from: 'playing', to: 'roundWon' });
}

function handleRoundLost(state, events = []) {
  // Check Mr. Bones save (>= 25% of target)
  const bonesIdx = state.jokers.findIndex(j => j.id === 'mr_bones' && !j.disabled && !j.debuffed);
  if (bonesIdx !== -1 && state.roundScore >= state.target * 0.25) {
    const bones = state.jokers[bonesIdx];
    events.push({ t: 'jokerTrigger', uid: bones.uid, text: '미스터 본즈 구출!', color: 'special' });
    removeJoker(state, bones.uid, 'destroyed', events);
    handleRoundWon(state, events);
    return;
  }

  if (state.mode === 'pvp') {
    // PvP never ends run on blind miss — player simply waits for showdown (penalty applied by server)
    if (state.flags?.pvpDisabledJokers?.length) {
      state.flags.pvpDisabledJokers = [];
      for (const j of state.jokers) j.disabled = false;
    }
    if (state.flags) {
      state.flags.pvpActiveHexes = [];
      state.flags.pvpPhantomTaxActive = false;
      state.flags.pvpHandSizePenaltyActive = 0;
      state.flags.pvpMultDrainActive = 0;
    }
    state.cashOut = calculateCashOut({ ...state, handsLeft: 0 });
    state.phase = 'pvpWaiting';
    events.push({ t: 'phase', from: 'playing', to: 'pvpWaiting' });
    return;
  }

  events.push({ t: 'roundFailed', score: state.roundScore, target: state.target });
  state.phase = 'gameOver';
  events.push({ t: 'gameOver', victory: false });
  events.push({ t: 'phase', from: 'playing', to: 'gameOver' });
}

function advanceAfterCashOut(state, events = []) {
  const cash = state.cashOut;
  if (cash) {
    state.money += cash.total;
    events.push({ t: 'money', amount: cash.total, total: state.money, src: { kind: 'cashOut', id: 'round' } });
    state.cashOut = null;
  }

  // Advance blindIndex / ante flags cleanly when leaving shop later; enter shop now
  const from = state.phase;
  enterShop(state, events);
  events.push({ t: 'phase', from, to: 'shop' });
}

export function advanceBlindPointer(state, events = []) {
  const curBlind = state.blinds[state.blindIndex];
  if (curBlind && curBlind.type === 'boss') {
    state.ante += 1;
    buildBlindsForAnte(state);
  } else {
    state.blindIndex += 1;
    if (state.blinds[state.blindIndex]) {
      state.blinds[state.blindIndex].state = 'current';
    }
  }
  state.phase = 'blindSelect';
  events.push({ t: 'phase', from: 'shop', to: 'blindSelect' });
}

export function newRun({ deckId = 'red', stakeId = 1, seed = null, mode = 'single', pvp = null } = {}) {
  const resolvedDeck = DECK_MAP[deckId] ? deckId : 'red';
  const resolvedStake = Math.max(1, Math.min(8, Number(stakeId) || 1));
  const resolvedSeed = seed && String(seed).trim() ? String(seed).trim().toUpperCase() : generateSeedString();

  const handLevels = {};
  for (const h of HAND_DEFS) {
    handLevels[h.id] = { level: 1, played: 0, playedThisRound: 0 };
  }

  const state = {
    version: SAVE_VERSION,
    mode: mode === 'pvp' ? 'pvp' : 'single',
    seed: resolvedSeed,
    rng: createRng(resolvedSeed),
    deckId: resolvedDeck,
    stakeId: resolvedStake,
    phase: 'blindSelect',
    ante: 1,
    round: 0,
    blindIndex: 0,
    blinds: [],
    money: BASE_DEFAULTS.money + (resolvedDeck === 'yellow' ? 10 : 0) + (mode === 'pvp' ? 4 : 0),
    handsLeft: BASE_DEFAULTS.hands,
    discardsLeft: BASE_DEFAULTS.discards,
    handSort: 'rank',
    roundScore: 0,
    roundHandsPlayed: 0,
    target: 300,
    nextUid: 1,
    cards: {},
    deck: [],
    hand: [],
    played: [],
    discardPile: [],
    jokers: [],
    consumables: [],
    handLevels,
    vouchers: [],
    tags: [],
    usedBosses: [],
    anteVoucher: null,
    anteVoucherAnte: 0,
    skippedBlinds: 0,
    shop: null,
    pack: null,
    cashOut: null,
    lastConsumable: null,
    bossState: { disabled: false, leafCleared: false, playedHands: [], lockedHand: null, forcedCardId: null },
    jokerState: { idolTarget: null },
    flags: {
      endless: false,
      grosMichelExtinct: false,
      ectoplasmUsed: 0,
      juggleBonus: 0,
      bossRerolledThisAnte: false,
      pvpPickedAugments: [],
      pvpDisabledJokers: [],
      pvpRerollTax: 0,
      pvpInsurance: 0,
      pvpFreeJoker: false,
      pvpPendingPacks: [],
      pvpIncomingHexes: [],
      pvpActiveHexes: [],
      pvpPhantomTaxActive: false,
      pvpHexSentThisShop: false,
      pvpSelfBounty: false,
      pvpSelfBloodBet: false,
      pvpInterestCapBonus: 0,
      pvpExtraHandsNext: 0,
      pvpHandSizePenaltyNext: 0,
      pvpHandSizePenaltyActive: 0,
      pvpMultDrainNext: 0,
      pvpMultDrainActive: 0,
      pvpShopInflationNext: 0,
      pvpShopInflationActive: 0
    },
    stats: {
      handsPlayed: 0,
      cardsPlayed: 0,
      cardsDiscarded: 0,
      cardsPurchased: 0,
      rerolls: 0,
      tarotsUsed: 0,
      planetsUsed: 0,
      bestHand: 0,
      lastPlayedHandId: null
    },
    pvp: pvp || null
  };

  // Build deck cards
  state.deck = buildDeckForRun(state, resolvedDeck);

  // Starting deck perks
  if (resolvedDeck === 'magic') {
    state.vouchers.push('crystal_ball');
    addConsumable(state, 'tarot', 'fool');
    addConsumable(state, 'tarot', 'fool');
  } else if (resolvedDeck === 'ghost') {
    addConsumable(state, 'spectral', 'hex');
  }

  rerollIdolTarget(state);
  buildBlindsForAnte(state);
  return state;
}

export function applyAction(inputState, action) {
  if (!inputState || !action || typeof action.type !== 'string') {
    return { state: inputState, events: [], error: 'INVALID_ACTION' };
  }

  const state = structuredClone(inputState);
  const events = [];

  const fail = (code) => ({ state: inputState, events: [], error: code });

  switch (action.type) {
    case 'selectBlind': {
      if (state.phase !== 'blindSelect') return fail('BAD_PHASE');
      startBlind(state, events);
      break;
    }

    case 'skipBlind': {
      if (state.phase !== 'blindSelect') return fail('BAD_PHASE');
      const blind = state.blinds[state.blindIndex];
      if (!blind || blind.type === 'boss') return fail('CANNOT_SKIP_BOSS');
      blind.state = 'skipped';
      state.skippedBlinds += 1;
      if (blind.tag) grantSkipTag(state, blind.tag, events);
      state.blindIndex += 1;
      if (state.blinds[state.blindIndex]) state.blinds[state.blindIndex].state = 'current';
      events.push({ t: 'message', text: `${blind.name} 스킵!`, tone: 'info' });
      break;
    }

    case 'rerollBoss': {
      if (state.phase !== 'blindSelect') return fail('BAD_PHASE');
      const hasRetcon = state.vouchers.includes('retcon');
      const hasCut = state.vouchers.includes('directors_cut');
      if (!hasRetcon && !hasCut) return fail('NO_VOUCHER');
      if (!hasRetcon && state.flags.bossRerolledThisAnte) return fail('ALREADY_REROLLED');
      if (state.money < 10) return fail('NOT_ENOUGH_MONEY');

      state.money -= 10;
      state.flags.bossRerolledThisAnte = true;
      events.push({ t: 'money', amount: -10, total: state.money, src: { kind: 'voucher', id: 'directors_cut' } });

      const bossBlind = state.blinds[2];
      const newBossId = pickBossForAnte(state, state.ante, [bossBlind.bossId]);
      bossBlind.bossId = newBossId;
      bossBlind.name = BOSS_MAP[newBossId]?.name || '보스 블라인드';
      bossBlind.target = computeBlindTarget(state, 'boss', newBossId);
      events.push({ t: 'message', text: `보스 변경: ${bossBlind.name}`, tone: 'boss' });
      break;
    }

    case 'play': {
      if (state.phase !== 'playing') return fail('BAD_PHASE');
      if (state.handsLeft <= 0) return fail('NO_HANDS');
      const ids = Array.isArray(action.cardIds) ? [...new Set(action.cardIds)] : [];
      if (ids.length < 1 || ids.length > BASE_DEFAULTS.maxSelect) return fail('INVALID_CARD_COUNT');
      for (const cid of ids) {
        if (!state.hand.includes(cid) || !state.cards[cid]) return fail('CARD_NOT_IN_HAND');
      }
      if (getActiveBossId(state) === 'cerulean_bell' && state.bossState.forcedCardId && state.hand.includes(state.bossState.forcedCardId)) {
        if (!ids.includes(state.bossState.forcedCardId)) return fail('MUST_PLAY_FORCED_CARD');
      }

      // Remove played cards from hand -> played (ordered by hand order)
      const orderedIds = state.hand.filter(cid => ids.includes(cid));
      state.hand = state.hand.filter(cid => !ids.includes(cid));
      state.played = orderedIds.slice();
      events.push({ t: 'moveToPlay', cardIds: orderedIds });

      // Score play
      const scoreRes = scorePlay(state, orderedIds);
      events.push(...scoreRes.events);

      state.stats.handsPlayed += 1;
      state.stats.cardsPlayed += orderedIds.length;
      state.stats.lastPlayedHandId = scoreRes.handId;
      state.handsLeft -= 1;
      state.roundHandsPlayed += 1;

      // Move surviving played cards to discardPile
      for (const cid of state.played) {
        if (state.cards[cid]) state.discardPile.push(cid);
      }
      state.played = [];

      // Check victory before drawing more
      if (state.roundScore >= state.target && state.mode !== 'pvp') {
        handleRoundWon(state, events);
        break;
      }

      // Boss: Hook discards 2 random held cards after playing
      if (getActiveBossId(state) === 'hook' && state.hand.length > 0) {
        const shuffledHand = shuffle(state, 'boss_hook', state.hand);
        const victims = shuffledHand.slice(0, Math.min(2, shuffledHand.length));
        state.hand = state.hand.filter(x => !victims.includes(x));
        state.discardPile.push(...victims);
        events.push({ t: 'bossTrigger', bossId: 'hook', text: `갈고리: ${victims.length}장 버림!` });
        events.push({ t: 'discard', cardIds: victims });
      }

      // Boss: Crimson Heart rotates disabled joker every hand
      if (getActiveBossId(state) === 'crimson' && state.jokers.length > 0) {
        const pvpDisabled = new Set(state.flags?.pvpDisabledJokers || []);
        for (const j of state.jokers) j.disabled = pvpDisabled.has(j.uid);
        const nextJ = pick(state, 'boss_crimson', state.jokers);
        if (nextJ) {
          nextJ.disabled = true;
          events.push({ t: 'bossTrigger', bossId: 'crimson', text: `${JOKER_MAP[nextJ.id]?.name || '조커'} 비활성화!` });
        }
      }

      // Check defeat (or PvP round end) when no hands remain
      if (state.handsLeft <= 0) {
        if (state.roundScore >= state.target) handleRoundWon(state, events);
        else handleRoundLost(state, events);
        break;
      }

      // Draw replacements
      const mods = getModifiers(state);
      const drawCount = getActiveBossId(state) === 'serpent'
        ? 3
        : Math.max(0, mods.handSize - state.hand.length);
      drawCards(state, drawCount, events);
      applyCeruleanBell(state, events);
      break;
    }

    case 'discard': {
      if (state.phase !== 'playing') return fail('BAD_PHASE');
      if (state.discardsLeft <= 0) return fail('NO_DISCARDS');
      const ids = Array.isArray(action.cardIds) ? [...new Set(action.cardIds)] : [];
      if (ids.length < 1 || ids.length > BASE_DEFAULTS.maxSelect) return fail('INVALID_CARD_COUNT');
      for (const cid of ids) {
        if (!state.hand.includes(cid) || !state.cards[cid]) return fail('CARD_NOT_IN_HAND');
      }

      const orderedIds = state.hand.filter(cid => ids.includes(cid));
      state.hand = state.hand.filter(cid => !ids.includes(cid));
      state.discardPile.push(...orderedIds);
      state.discardsLeft -= 1;
      state.stats.cardsDiscarded += orderedIds.length;
      events.push({ t: 'discard', cardIds: orderedIds });

      // Purple seals generate a Tarot card when discarded
      for (const cid of orderedIds) {
        const c = state.cards[cid];
        if (c && !c.debuffed && c.seal === 'purple') {
          const tid = rollRandomTarotId(state, 'purple_seal');
          addConsumable(state, 'tarot', tid, null, events);
        }
      }

      // Run joker discard hooks (Green Joker, Yorick)
      runJokerHook(state, 'discard', { cardIds: orderedIds }, events);

      // Draw replacements
      const mods = getModifiers(state);
      const drawCount = getActiveBossId(state) === 'serpent'
        ? 3
        : Math.max(0, mods.handSize - state.hand.length);
      drawCards(state, drawCount, events);
      applyCeruleanBell(state, events);
      break;
    }

    case 'endRound': {
      if (state.mode !== 'pvp' || state.phase !== 'playing') return fail('BAD_PHASE');
      if (state.roundScore >= state.target) handleRoundWon(state, events);
      else handleRoundLost(state, events);
      break;
    }

    case 'sortHand': {
      const by = action.by === 'suit' ? 'suit' : 'rank';
      state.handSort = by;
      if (state.phase === 'pack' && state.pack?.hand) {
        state.pack.hand = sortCardIds(state, state.pack.hand, by);
      } else {
        state.hand = sortCardIds(state, state.hand, by);
      }
      break;
    }

    case 'reorderHand': {
      const order = action.order;
      const targetArr = state.phase === 'pack' && state.pack?.hand ? state.pack.hand : state.hand;
      if (!Array.isArray(order) || order.length !== targetArr.length) return fail('INVALID_ORDER');
      const set = new Set(targetArr);
      if (!order.every(id => set.has(id))) return fail('INVALID_ORDER');
      if (state.phase === 'pack' && state.pack?.hand) state.pack.hand = order.slice();
      else state.hand = order.slice();
      break;
    }

    case 'reorderJokers': {
      const order = action.order;
      if (!Array.isArray(order) || order.length !== state.jokers.length) return fail('INVALID_ORDER');
      const byUid = Object.fromEntries(state.jokers.map(j => [j.uid, j]));
      if (!order.every(uid => Boolean(byUid[uid]))) return fail('INVALID_ORDER');
      state.jokers = order.map(uid => byUid[uid]);
      break;
    }

    case 'useConsumable': {
      if (!['playing', 'shop', 'blindSelect', 'pack'].includes(state.phase)) return fail('BAD_PHASE');
      const idx = state.consumables.findIndex(c => c.uid === action.uid);
      if (idx === -1) return fail('NOT_FOUND');
      const con = state.consumables[idx];
      const err = executeConsumableEffect(state, con.kind, con.id, action.targets || [], events);
      if (err) return fail(err);
      state.consumables.splice(idx, 1);
      if (state.phase === 'pack' && state.pack?.hand) {
        state.pack.hand = sortCardIds(state, state.pack.hand.filter(id => Boolean(state.cards[id])), state.handSort || 'rank');
      } else if (state.hand.length > 0) {
        state.hand = sortCardIds(state, state.hand.filter(id => Boolean(state.cards[id])), state.handSort || 'rank');
      }
      events.push({ t: 'consumableUsed', uid: con.uid, kind: con.kind, id: con.id });
      break;
    }

    case 'sellJoker': {
      if (state.phase === 'gameOver') return fail('BAD_PHASE');
      const err = sellJokerByUid(state, action.uid, events);
      if (err) return fail(err);
      refreshDebuffs(state);
      break;
    }

    case 'sellConsumable': {
      if (state.phase === 'gameOver') return fail('BAD_PHASE');
      const err = sellConsumableByUid(state, action.uid, events);
      if (err) return fail(err);
      break;
    }

    case 'cashOut': {
      if (state.phase !== 'roundWon') return fail('BAD_PHASE');
      advanceAfterCashOut(state, events);
      break;
    }

    case 'endlessContinue': {
      if (state.phase !== 'victory') return fail('BAD_PHASE');
      state.flags.endless = true;
      advanceAfterCashOut(state, events);
      break;
    }

    case 'buy': {
      const err = buyShopItem(state, action.uid, { use: Boolean(action.use), targets: action.targets || [] }, events);
      if (err) return fail(err);
      break;
    }

    case 'reroll': {
      const err = rerollShop(state, events);
      if (err) return fail(err);
      break;
    }

    case 'packPick': {
      const err = pickFromPack(state, action.index, action.targets || [], events);
      if (err) return fail(err);
      break;
    }

    case 'packSkip': {
      const err = skipPack(state, events);
      if (err) return fail(err);
      break;
    }

    case 'nextRound': {
      if (state.phase !== 'shop') return fail('BAD_PHASE');
      runJokerHook(state, 'shopExit', {}, events);
      advanceBlindPointer(state, events);
      break;
    }

    default:
      return fail('UNKNOWN_ACTION');
  }

  return { state, events, error: null };
}
