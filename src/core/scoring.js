/**
 * ROYAL FLUSH — Balatro-Exact Scoring Pipeline & Live Hand Preview
 * Emits an ordered timeline of visual/audio events so the Director animates every trigger authentically.
 */
import { getHandStats } from './data/hands.js';
import { JOKER_MAP } from './data/jokers.js';
import { PLANET_MAP } from './data/consumables.js';
import { chance, randInt } from './rng.js';
import {
  getActiveBossId, isFace, isStone, rankChips, suitMatches
} from './cards.js';
import { evaluateHand } from './hands.js';
import { resolveEffectiveJoker, runJokerHook } from './jokers.js';

function clampScoreNum(n) {
  if (!Number.isFinite(n) || Number.isNaN(n)) return 0;
  return Math.max(0, n);
}

/**
 * Pure, RNG-free preview for the live HUD when selecting cards.
 */
export function previewHand(state, cardIds) {
  if (!cardIds || cardIds.length === 0) {
    return { handId: null, name: '카드 선택 대기', level: 0, chips: 0, mult: 0, scoringIds: [], isRoyal: false, bossBlocked: null };
  }
  const evalRes = evaluateHand(state, cardIds);
  const hl = state.handLevels?.[evalRes.handId] || { level: 1, played: 0 };
  const stats = getHandStats(evalRes.handId, hl.level);
  let chips = stats.chips;
  let mult = stats.mult;

  const bossId = getActiveBossId(state);
  let bossBlocked = null;
  if (bossId === 'psychic' && cardIds.length !== 5) bossBlocked = '사이킥: 반드시 5장 플레이';
  else if (bossId === 'eye' && state.bossState?.playedHands?.includes(evalRes.handId)) bossBlocked = '눈: 이미 낸 족보';
  else if (bossId === 'mouth' && state.bossState?.lockedHand && state.bossState.lockedHand !== evalRes.handId) bossBlocked = '입: 허용되지 않은 족보';

  if (bossId === 'flint') {
    chips = Math.max(1, Math.floor(chips / 2));
    mult = Math.max(1, Math.floor(mult / 2));
  }
  if (state.mode === 'pvp' && (state.flags?.pvpMultDrainActive || 0) > 0) {
    mult = Math.max(1, mult - state.flags.pvpMultDrainActive);
  }

  return {
    handId: evalRes.handId,
    name: evalRes.isRoyal ? '로열 플러시' : stats.name,
    level: stats.level,
    chips,
    mult,
    scoringIds: evalRes.scoringIds,
    isRoyal: evalRes.isRoyal,
    bossBlocked
  };
}

/**
 * Executes the complete Balatro scoring sequence, mutating `state` and returning `{ score, chips, mult, handId, events }`.
 */
export function scorePlay(state, playedIds) {
  const events = [];
  const evalRes = evaluateHand(state, playedIds);
  const handId = evalRes.handId;
  const bossId = getActiveBossId(state);

  // Hand play counters
  const hl = state.handLevels[handId];
  const wasPlayedThisRound = (hl.playedThisRound || 0) > 0;

  // Boss: Arm lowers level before scoring
  if (bossId === 'arm' && hl.level > 1) {
    const from = hl.level;
    hl.level -= 1;
    const ns = getHandStats(handId, hl.level);
    events.push({ t: 'bossTrigger', bossId: 'arm', text: `${ns.name} Lv.${from} → Lv.${hl.level}` });
    events.push({ t: 'handLevelUp', handId, from, to: hl.level, chips: ns.chips, mult: ns.mult });
  }

  // Boss: Tooth loses $1 per card played
  if (bossId === 'tooth') {
    const loss = playedIds.length;
    state.money -= loss;
    events.push({ t: 'bossTrigger', bossId: 'tooth', text: `-$${loss}` });
    events.push({ t: 'money', amount: -loss, total: state.money, src: { kind: 'boss', id: 'tooth' } });
  }

  // PvP Hex: Tax Audit deducts $1 per hand played
  if (state.mode === 'pvp' && state.flags?.pvpActiveHexes?.includes('tax_audit') && (state.money || 0) > 0) {
    state.money = Math.max(0, state.money - 1);
    events.push({ t: 'bossTrigger', bossId: 'tax_audit', text: '세무 조사: -$1' });
    events.push({ t: 'money', amount: -1, total: state.money, src: { kind: 'pvp_hex', id: 'tax_audit' } });
  }

  // Pre-scoring joker hooks (DNA)
  runJokerHook(state, 'handPlayedPre', { cardIds: playedIds, handId }, events);

  // Scaling jokers that trigger on hand play (Green Joker, Runner, Spare Trousers)
  for (const j of state.jokers) {
    if (j.disabled || j.debuffed) continue;
    if (j.id === 'green') {
      j.vars.mult = (j.vars.mult || 0) + 1;
      events.push({ t: 'jokerTrigger', uid: j.uid, text: '+1 배수', color: 'mult' });
    } else if (j.id === 'runner' && evalRes.contains.straight) {
      j.vars.chips = (j.vars.chips || 0) + 15;
      events.push({ t: 'jokerTrigger', uid: j.uid, text: '+15 칩', color: 'chips' });
    } else if (j.id === 'spare_trousers' && evalRes.contains.two_pair) {
      j.vars.mult = (j.vars.mult || 0) + 2;
      events.push({ t: 'jokerTrigger', uid: j.uid, text: '+2 배수', color: 'mult' });
    }
  }

  // Base hand stats
  const baseStats = getHandStats(handId, hl.level);
  let chips = baseStats.chips;
  let mult = baseStats.mult;

  // Check boss invalidation (Psychic / Eye / Mouth)
  let invalidated = false;
  if (bossId === 'psychic' && playedIds.length !== 5) {
    invalidated = true;
    events.push({ t: 'bossTrigger', bossId: 'psychic', text: '5장을 내지 않아 무효!' });
  } else if (bossId === 'eye' && state.bossState.playedHands.includes(handId)) {
    invalidated = true;
    events.push({ t: 'bossTrigger', bossId: 'eye', text: '중복 족보 무효!' });
  } else if (bossId === 'mouth' && state.bossState.lockedHand && state.bossState.lockedHand !== handId) {
    invalidated = true;
    events.push({ t: 'bossTrigger', bossId: 'mouth', text: '지정된 족보만 인정!' });
  }

  // Record played hand tracking
  hl.played = (hl.played || 0) + 1;
  hl.playedThisRound = (hl.playedThisRound || 0) + 1;
  if (!state.bossState.playedHands.includes(handId)) state.bossState.playedHands.push(handId);
  if (bossId === 'mouth' && !state.bossState.lockedHand) state.bossState.lockedHand = handId;

  if (invalidated) {
    events.push({ t: 'handInfo', handId, name: evalRes.isRoyal ? '로열 플러시' : baseStats.name, level: baseStats.level, chips: 0, mult: 0 });
    events.push({ t: 'scoreTotal', chips: 0, mult: 0, score: 0, roundScore: state.roundScore, target: state.target });
    return { score: 0, chips: 0, mult: 0, handId, events };
  }

  if (bossId === 'flint') {
    chips = Math.max(1, Math.floor(chips / 2));
    mult = Math.max(1, Math.floor(mult / 2));
    events.push({ t: 'bossTrigger', bossId: 'flint', text: '기본 칩·배수 절반!' });
  }

  if (state.mode === 'pvp' && (state.flags?.pvpMultDrainActive || 0) > 0) {
    mult = Math.max(1, mult - state.flags.pvpMultDrainActive);
    events.push({ t: 'bossTrigger', bossId: 'mult_drain', text: `배수 착취: 기본 배수 -${state.flags.pvpMultDrainActive}` });
  }

  events.push({
    t: 'handInfo',
    handId,
    name: evalRes.isRoyal ? '로열 플러시' : baseStats.name,
    level: baseStats.level,
    chips,
    mult
  });

  if (state.flags?.pvpPhantomTaxActive) {
    state.flags.pvpPhantomTaxActive = false;
    const reduced = Math.max(1, Math.floor(chips * 0.8));
    const lost = chips - reduced;
    chips = reduced;
    events.push({ t: 'bossTrigger', bossId: 'phantom_tax', text: '유령 팁 발동: 첫 핸드 칩 -20%!' });
    events.push({ t: 'effect', src: { kind: 'hand', id: 'tax' }, chips: -lost, text: `-${lost} 칩`, color: 'debuff', totals: { chips, mult } });
  }

  const emitEffect = (src, delta) => {
    if (delta.chips) chips = clampScoreNum(chips + delta.chips);
    if (delta.mult) mult = clampScoreNum(mult + delta.mult);
    if (delta.xmult) mult = clampScoreNum(mult * delta.xmult);
    if (delta.money) state.money += delta.money;
    events.push({
      t: 'effect',
      src,
      ...delta,
      totals: { chips: Math.round(chips), mult: +mult.toFixed(2) }
    });
  };

  // Pre-scoring: Vampire strips enhancements from scoring cards, Midas Mask turns face cards Gold
  const hasMidas = state.jokers.some(j => !j.disabled && !j.debuffed && j.id === 'midas_mask');
  const vampires = state.jokers.filter(j => !j.disabled && !j.debuffed && j.id === 'vampire');

  // Determine first scoring face card for Photograph
  const firstFaceId = evalRes.scoringIds.find(cid => {
    const c = state.cards[cid];
    return c && !c.debuffed && isFace(state, c);
  });

  const isLastHand = state.handsLeft <= 1;
  const glassToBreak = [];

  // ── 1. Score each scoring card left → right ───────────────────────────────
  for (let sIdx = 0; sIdx < evalRes.scoringIds.length; sIdx++) {
    const cid = evalRes.scoringIds[sIdx];
    const card = state.cards[cid];
    if (!card) continue;

    if (card.debuffed) {
      events.push({ t: 'debuffed', cardId: cid });
      continue;
    }

    // Midas Mask transforms face cards before Vampire can absorb or after? In Balatro Midas triggers before scoring card effects.
    if (hasMidas && isFace(state, card) && card.enhancement !== 'gold') {
      const before = card.enhancement;
      card.enhancement = 'gold';
      events.push({ t: 'cardChanged', cardId: cid, field: 'enhancement', before, after: 'gold' });
    }
    if (vampires.length > 0 && card.enhancement) {
      const before = card.enhancement;
      card.enhancement = null;
      events.push({ t: 'cardChanged', cardId: cid, field: 'enhancement', before, after: null });
      for (const v of vampires) {
        v.vars.xmult = +((v.vars.xmult || 1) + 0.1).toFixed(2);
        events.push({ t: 'jokerTrigger', uid: v.uid, text: `×${v.vars.xmult}`, color: 'xmult' });
      }
    }

    // Calculate retrigger count for this card
    let triggers = 1;
    if (card.seal === 'red') triggers += 1;
    for (let jIdx = 0; jIdx < state.jokers.length; jIdx++) {
      const eff = resolveEffectiveJoker(state, jIdx);
      if (!eff) continue;
      if (eff.id === 'sock_and_buskin' && isFace(state, card)) triggers += 1;
      if (eff.id === 'hack' && !isStone(card) && [2, 3, 4, 5].includes(card.rank)) triggers += 1;
      if (eff.id === 'dusk' && isLastHand) triggers += 1;
      if (eff.id === 'hanging_chad' && sIdx === 0) triggers += 2;
    }

    for (let rep = 0; rep < triggers; rep++) {
      if (rep > 0) {
        events.push({ t: 'retrigger', src: { kind: 'card', id: cid }, text: '다시!' });
      }
      events.push({ t: 'cardScored', cardId: cid });

      // Base rank chips (+bonusChips)
      const rc = rankChips(card);
      if (rc > 0) {
        emitEffect({ kind: 'card', id: cid }, { chips: rc, text: `+${rc}`, color: 'chips' });
      }

      // Card enhancements
      if (card.enhancement === 'bonus') {
        emitEffect({ kind: 'card', id: cid }, { chips: 30, text: '+30', color: 'chips' });
      } else if (card.enhancement === 'mult') {
        emitEffect({ kind: 'card', id: cid }, { mult: 4, text: '+4', color: 'mult' });
      } else if (card.enhancement === 'glass') {
        emitEffect({ kind: 'card', id: cid }, { xmult: 2, text: '×2', color: 'xmult' });
      } else if (card.enhancement === 'lucky') {
        let luckyHit = false;
        if (chance(state, 'lucky_mult', 1, 5)) {
          luckyHit = true;
          emitEffect({ kind: 'card', id: cid }, { mult: 20, text: '+20', color: 'mult' });
        }
        if (chance(state, 'lucky_money', 1, 15)) {
          luckyHit = true;
          emitEffect({ kind: 'card', id: cid }, { money: 20, text: '+$20', color: 'money' });
        }
        if (luckyHit) {
          for (const j of state.jokers) {
            if (!j.disabled && !j.debuffed && j.id === 'lucky_cat') {
              j.vars.xmult = +((j.vars.xmult || 1) + 0.25).toFixed(2);
              events.push({ t: 'jokerTrigger', uid: j.uid, text: `×${j.vars.xmult}`, color: 'xmult' });
            }
          }
        }
      }

      // Card editions
      if (card.edition === 'foil') {
        emitEffect({ kind: 'edition', id: cid }, { chips: 50, text: '+50', color: 'chips' });
      } else if (card.edition === 'holo') {
        emitEffect({ kind: 'edition', id: cid }, { mult: 10, text: '+10', color: 'mult' });
      } else if (card.edition === 'polychrome') {
        emitEffect({ kind: 'edition', id: cid }, { xmult: 1.5, text: '×1.5', color: 'xmult' });
      }

      // Gold seal
      if (card.seal === 'gold') {
        emitEffect({ kind: 'seal', id: cid }, { money: 3, text: '+$3', color: 'money' });
      }

      // Jokers "on card scored"
      for (let jIdx = 0; jIdx < state.jokers.length; jIdx++) {
        const host = state.jokers[jIdx];
        if (!host || host.disabled || host.debuffed) continue;
        const eff = resolveEffectiveJoker(state, jIdx);
        if (!eff) continue;
        const src = { kind: 'joker', id: host.uid };

        switch (eff.id) {
          case 'greedy':
            if (suitMatches(state, card, 'D')) emitEffect(src, { mult: 3, text: '+3', color: 'mult' });
            break;
          case 'lusty':
            if (suitMatches(state, card, 'H')) emitEffect(src, { mult: 3, text: '+3', color: 'mult' });
            break;
          case 'wrathful':
            if (suitMatches(state, card, 'S')) emitEffect(src, { mult: 3, text: '+3', color: 'mult' });
            break;
          case 'gluttonous':
            if (suitMatches(state, card, 'C')) emitEffect(src, { mult: 3, text: '+3', color: 'mult' });
            break;
          case 'arrowhead':
            if (suitMatches(state, card, 'S')) emitEffect(src, { chips: 50, text: '+50', color: 'chips' });
            break;
          case 'onyx':
            if (suitMatches(state, card, 'C')) emitEffect(src, { mult: 7, text: '+7', color: 'mult' });
            break;
          case 'bloodstone':
            if (suitMatches(state, card, 'H') && chance(state, 'bloodstone', 1, 2)) {
              emitEffect(src, { xmult: 1.5, text: '×1.5', color: 'xmult' });
            }
            break;
          case 'rough_gem':
            if (suitMatches(state, card, 'D')) emitEffect(src, { money: 1, text: '+$1', color: 'money' });
            break;
          case 'scary_face':
            if (isFace(state, card)) emitEffect(src, { chips: 30, text: '+30', color: 'chips' });
            break;
          case 'smiley_face':
            if (isFace(state, card)) emitEffect(src, { mult: 5, text: '+5', color: 'mult' });
            break;
          case 'even_steven':
            if (!isStone(card) && [2, 4, 6, 8, 10].includes(card.rank)) emitEffect(src, { mult: 4, text: '+4', color: 'mult' });
            break;
          case 'odd_todd':
            if (!isStone(card) && [14, 9, 7, 5, 3].includes(card.rank)) emitEffect(src, { chips: 31, text: '+31', color: 'chips' });
            break;
          case 'scholar':
            if (!isStone(card) && card.rank === 14) {
              emitEffect(src, { chips: 20, mult: 4, text: '+20/+4', color: 'mult' });
            }
            break;
          case 'fibonacci':
            if (!isStone(card) && [14, 2, 3, 5, 8].includes(card.rank)) emitEffect(src, { mult: 8, text: '+8', color: 'mult' });
            break;
          case 'photograph':
            if (cid === firstFaceId) emitEffect(src, { xmult: 2, text: '×2', color: 'xmult' });
            break;
          case 'idol': {
            const tgt = state.jokerState?.idolTarget;
            if (tgt && !isStone(card) && card.rank === tgt.rank && suitMatches(state, card, tgt.suit)) {
              emitEffect(src, { xmult: 2, text: '×2', color: 'xmult' });
            }
            break;
          }
          case 'triboulet':
            if (!isStone(card) && (card.rank === 13 || card.rank === 12)) {
              emitEffect(src, { xmult: 2, text: '×2', color: 'xmult' });
            }
            break;
          case 'wee_joker':
            if (!isStone(card) && card.rank === 2 && host.uid === eff.uid) {
              eff.vars.chips = (eff.vars.chips || 0) + 8;
              events.push({ t: 'jokerTrigger', uid: host.uid, text: '+8 칩 업!', color: 'chips' });
            }
            break;
        }
      }
    }

    // Track Glass shatter check (once per scored glass card, after retriggers)
    if (card.enhancement === 'glass' && chance(state, 'glass_break', 1, 4)) {
      glassToBreak.push(cid);
    }
  }

  // ── 2. Held-in-hand card effects (Steel, Baron, Shoot the Moon + Mime / Red Seal) ──
  const heldIds = state.hand.filter(id => !playedIds.includes(id));
  for (const cid of heldIds) {
    const card = state.cards[cid];
    if (!card || card.debuffed) continue;

    let triggers = 1;
    if (card.seal === 'red') triggers += 1;
    for (let jIdx = 0; jIdx < state.jokers.length; jIdx++) {
      const eff = resolveEffectiveJoker(state, jIdx);
      if (eff?.id === 'mime') triggers += 1;
    }

    for (let rep = 0; rep < triggers; rep++) {
      let triggeredAny = false;
      if (card.enhancement === 'steel') {
        if (rep > 0 && !triggeredAny) events.push({ t: 'retrigger', src: { kind: 'held', id: cid }, text: '다시!' });
        triggeredAny = true;
        emitEffect({ kind: 'held', id: cid }, { xmult: 1.5, text: '×1.5', color: 'xmult' });
      }
      for (let jIdx = 0; jIdx < state.jokers.length; jIdx++) {
        const host = state.jokers[jIdx];
        if (!host || host.disabled || host.debuffed) continue;
        const eff = resolveEffectiveJoker(state, jIdx);
        if (!eff) continue;
        if (eff.id === 'baron' && !isStone(card) && card.rank === 13) {
          if (rep > 0 && !triggeredAny) events.push({ t: 'retrigger', src: { kind: 'held', id: cid }, text: '다시!' });
          triggeredAny = true;
          emitEffect({ kind: 'joker', id: host.uid }, { xmult: 1.5, text: '×1.5', color: 'xmult' });
        }
        if (eff.id === 'shoot_the_moon' && !isStone(card) && card.rank === 12) {
          if (rep > 0 && !triggeredAny) events.push({ t: 'retrigger', src: { kind: 'held', id: cid }, text: '다시!' });
          triggeredAny = true;
          emitEffect({ kind: 'joker', id: host.uid }, { mult: 13, text: '+13', color: 'mult' });
        }
      }
    }
  }

  // ── 3. Independent Joker effects left → right ─────────────────────────────
  const baseballCount = state.jokers.filter(j => !j.disabled && !j.debuffed && j.id === 'baseball_card').length;

  for (let jIdx = 0; jIdx < state.jokers.length; jIdx++) {
    const host = state.jokers[jIdx];
    if (!host || host.disabled || host.debuffed) continue;
    const src = { kind: 'joker', id: host.uid };

    // Host's Foil / Holo edition triggers before joker ability
    if (host.edition === 'foil') emitEffect(src, { chips: 50, text: '+50', color: 'chips' });
    if (host.edition === 'holo') emitEffect(src, { mult: 10, text: '+10', color: 'mult' });

    const eff = resolveEffectiveJoker(state, jIdx);
    if (eff) {
      switch (eff.id) {
        case 'joker':       emitEffect(src, { mult: 4, text: '+4', color: 'mult' }); break;
        case 'jolly':       if (evalRes.contains.pair) emitEffect(src, { mult: 8, text: '+8', color: 'mult' }); break;
        case 'zany':        if (evalRes.contains.three_kind) emitEffect(src, { mult: 12, text: '+12', color: 'mult' }); break;
        case 'mad':         if (evalRes.contains.two_pair) emitEffect(src, { mult: 10, text: '+10', color: 'mult' }); break;
        case 'crazy':       if (evalRes.contains.straight) emitEffect(src, { mult: 12, text: '+12', color: 'mult' }); break;
        case 'droll':       if (evalRes.contains.flush) emitEffect(src, { mult: 10, text: '+10', color: 'mult' }); break;
        case 'sly':         if (evalRes.contains.pair) emitEffect(src, { chips: 50, text: '+50', color: 'chips' }); break;
        case 'clever':      if (evalRes.contains.two_pair) emitEffect(src, { chips: 80, text: '+80', color: 'chips' }); break;
        case 'half':        if (playedIds.length <= 3) emitEffect(src, { mult: 20, text: '+20', color: 'mult' }); break;
        case 'banner':      if (state.discardsLeft > 0) emitEffect(src, { chips: state.discardsLeft * 30, text: `+${state.discardsLeft * 30}`, color: 'chips' }); break;
        case 'mystic':      if (state.discardsLeft === 0) emitEffect(src, { mult: 15, text: '+15', color: 'mult' }); break;
        case 'misprint': {
          const m = randInt(state, 'misprint', 0, 23);
          if (m > 0) emitEffect(src, { mult: m, text: `+${m}`, color: 'mult' });
          break;
        }
        case 'abstract': {
          const m = state.jokers.length * 3;
          if (m > 0) emitEffect(src, { mult: m, text: `+${m}`, color: 'mult' });
          break;
        }
        case 'green':       if ((eff.vars.mult || 0) > 0) emitEffect(src, { mult: eff.vars.mult, text: `+${eff.vars.mult}`, color: 'mult' }); break;
        case 'supernova':   if (hl.played > 0) emitEffect(src, { mult: hl.played, text: `+${hl.played}`, color: 'mult' }); break;
        case 'runner':      if ((eff.vars.chips || 0) > 0) emitEffect(src, { chips: eff.vars.chips, text: `+${eff.vars.chips}`, color: 'chips' }); break;
        case 'spare_trousers': if ((eff.vars.mult || 0) > 0) emitEffect(src, { mult: eff.vars.mult, text: `+${eff.vars.mult}`, color: 'mult' }); break;
        case 'gros_michel': emitEffect(src, { mult: 15, text: '+15', color: 'mult' }); break;
        case 'cavendish':   emitEffect(src, { xmult: 3, text: '×3', color: 'xmult' }); break;
        case 'swashbuckler': {
          const sum = state.jokers.filter(x => x.uid !== eff.uid).reduce((a, x) => a + (x.sellValue || 0), 0);
          if (sum > 0) emitEffect(src, { mult: sum, text: `+${sum}`, color: 'mult' });
          break;
        }
        case 'acrobat':     if (isLastHand) emitEffect(src, { xmult: 3, text: '×3', color: 'xmult' }); break;
        case 'steel_joker': {
          const steelCnt = Object.values(state.cards).filter(c => c.enhancement === 'steel').length;
          const xm = +(1 + steelCnt * 0.2).toFixed(2);
          if (xm > 1) emitEffect(src, { xmult: xm, text: `×${xm}`, color: 'xmult' });
          break;
        }
        case 'constell':
        case 'hologram':
        case 'vampire':
        case 'lucky_cat':
        case 'canio':
        case 'yorick': {
          const xm = eff.vars.xmult || 1;
          if (xm > 1) emitEffect(src, { xmult: xm, text: `×${xm}`, color: 'xmult' });
          break;
        }
        case 'card_sharp':  if (wasPlayedThisRound) emitEffect(src, { xmult: 3, text: '×3', color: 'xmult' }); break;
        case 'blackboard': {
          const allDark = heldIds.every(id => {
            const c = state.cards[id];
            return c && (suitMatches(state, c, 'S') || suitMatches(state, c, 'C'));
          });
          if (allDark) emitEffect(src, { xmult: 3, text: '×3', color: 'xmult' });
          break;
        }
        case 'throwback': {
          const xm = +(1 + (state.skippedBlinds || 0) * 0.25).toFixed(2);
          if (xm > 1) emitEffect(src, { xmult: xm, text: `×${xm}`, color: 'xmult' });
          break;
        }
        case 'bull': {
          const c = Math.max(0, state.money * 2);
          if (c > 0) emitEffect(src, { chips: c, text: `+${c}`, color: 'chips' });
          break;
        }
        case 'bootstraps': {
          const m = Math.max(0, Math.floor(state.money / 5) * 2);
          if (m > 0) emitEffect(src, { mult: m, text: `+${m}`, color: 'mult' });
          break;
        }
        case 'stuntman':    emitEffect(src, { chips: 250, text: '+250', color: 'chips' }); break;
        case 'wee_joker':   if ((eff.vars.chips || 0) > 0) emitEffect(src, { chips: eff.vars.chips, text: `+${eff.vars.chips}`, color: 'chips' }); break;
        case 'the_duo':     if (evalRes.contains.pair) emitEffect(src, { xmult: 2, text: '×2', color: 'xmult' }); break;
        case 'the_trio':    if (evalRes.contains.three_kind) emitEffect(src, { xmult: 3, text: '×3', color: 'xmult' }); break;
        case 'the_family':  if (evalRes.contains.four_kind) emitEffect(src, { xmult: 4, text: '×4', color: 'xmult' }); break;
        case 'the_order':   if (evalRes.contains.straight) emitEffect(src, { xmult: 3, text: '×3', color: 'xmult' }); break;
        case 'the_tribe':   if (evalRes.contains.flush) emitEffect(src, { xmult: 2, text: '×2', color: 'xmult' }); break;
      }
    }

    // Baseball Card triggers for every Uncommon joker
    const hostDef = JOKER_MAP[host.id];
    if (baseballCount > 0 && hostDef?.rarity === 'uncommon') {
      for (let b = 0; b < baseballCount; b++) {
        emitEffect(src, { xmult: 1.5, text: '×1.5', color: 'xmult' });
      }
    }

    // Host's Polychrome edition triggers after ability
    if (host.edition === 'polychrome') emitEffect(src, { xmult: 1.5, text: '×1.5', color: 'xmult' });
  }

  // ── 4. Observatory voucher (held Planets matching handId give ×1.5) ──────
  if (state.vouchers?.includes('observatory')) {
    for (const con of state.consumables || []) {
      if (con.kind === 'planet') {
        const pDef = PLANET_MAP[con.id];
        if (pDef?.handId === handId) {
          emitEffect({ kind: 'consumable', id: con.uid }, { xmult: 1.5, text: '천문대 ×1.5', color: 'xmult' });
        }
      }
    }
  }

  // ── 5. Plasma Deck balance ────────────────────────────────────────────────
  if (state.deckId === 'plasma') {
    const avg = (chips + mult) / 2;
    chips = avg;
    mult = avg;
    events.push({
      t: 'effect',
      src: { kind: 'deck', id: 'plasma' },
      text: '플라즈마 균형!',
      color: 'special',
      totals: { chips: Math.round(chips), mult: +mult.toFixed(2) }
    });
  }

  const handScore = Math.floor(clampScoreNum(chips * mult));
  state.roundScore = Math.floor(clampScoreNum(state.roundScore + handScore));
  if (handScore > (state.stats.bestHand || 0)) state.stats.bestHand = handScore;

  events.push({
    t: 'scoreTotal',
    chips: Math.round(chips),
    mult: +mult.toFixed(2),
    score: handScore,
    roundScore: state.roundScore,
    target: state.target
  });

  // ── 6. Post-scoring: Glass shatter ────────────────────────────────────────
  if (glassToBreak.length > 0) {
    const destroyedCards = [];
    for (const cid of glassToBreak) {
      const c = state.cards[cid];
      if (!c) continue;
      destroyedCards.push({ ...c });
      delete state.cards[cid];
      state.played = state.played.filter(x => x !== cid);
      state.hand = state.hand.filter(x => x !== cid);
      state.discardPile = state.discardPile.filter(x => x !== cid);
      events.push({ t: 'cardDestroyed', cardId: cid, reason: 'glass' });
    }
    if (destroyedCards.length > 0) {
      runJokerHook(state, 'cardsDestroyed', { cards: destroyedCards }, events);
    }
  }

  return { score: handScore, chips: Math.round(chips), mult: +mult.toFixed(2), handId, events };
}
