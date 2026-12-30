/**
 * ROYAL FLUSH — 15 Booster Packs Generation & Opening/Picking Flow
 */
import { RANKS, SUITS } from './constants.js';
import { PACK_MAP } from './data/packs.js';
import { SPECTRAL_DEFS } from './data/consumables.js';
import { chance, pick, random, shuffle } from './rng.js';
import { makeCard, nextUid, sortCardIds } from './cards.js';
import { addJoker, getModifiers, runJokerHook } from './jokers.js';
import {
  executeConsumableEffect, rollEdition, rollRandomJokerId, rollRandomPlanetId, rollRandomTarotId
} from './consumables.js';

const ENH_LIST = ['bonus', 'mult', 'wild', 'glass', 'steel', 'stone', 'gold', 'lucky'];
const SEAL_LIST = ['gold', 'red', 'blue', 'purple'];

export function openBoosterPack(state, packId, events = []) {
  const def = PACK_MAP[packId];
  if (!def) return 'INVALID_PACK';

  const choices = [];
  const usedIds = new Set();

  for (let i = 0; i < def.count; i++) {
    if (def.cat === 'arcana') {
      // 0.6% Soul Easter Egg in Arcana pack
      if (random(state, 'pack_soul') < 0.006 && !usedIds.has('soul')) {
        usedIds.add('soul');
        choices.push({ uid: nextUid(state, 'pk'), kind: 'spectral', id: 'soul' });
        continue;
      }
      let tid = rollRandomTarotId(state, 'pack_arcana');
      for (let t = 0; t < 8 && usedIds.has(tid); t++) tid = rollRandomTarotId(state, 'pack_arcana');
      usedIds.add(tid);
      choices.push({ uid: nextUid(state, 'pk'), kind: 'tarot', id: tid });
    } else if (def.cat === 'celestial') {
      // 0.6% Black Hole Easter Egg in Celestial pack
      if (random(state, 'pack_bh') < 0.006 && !usedIds.has('black_hole')) {
        usedIds.add('black_hole');
        choices.push({ uid: nextUid(state, 'pk'), kind: 'spectral', id: 'black_hole' });
        continue;
      }
      let pid = rollRandomPlanetId(state, 'pack_celestial');
      for (let t = 0; t < 8 && usedIds.has(pid); t++) pid = rollRandomPlanetId(state, 'pack_celestial');
      usedIds.add(pid);
      choices.push({ uid: nextUid(state, 'pk'), kind: 'planet', id: pid });
    } else if (def.cat === 'standard') {
      const rank = pick(state, 'pack_std', RANKS);
      const suit = pick(state, 'pack_std', SUITS);
      const enhancement = random(state, 'pack_std_enh') < 0.42 ? pick(state, 'pack_std_enh', ENH_LIST) : null;
      const edition = random(state, 'pack_std_ed') < 0.14 ? pick(state, 'pack_std_ed', ['foil', 'holo', 'polychrome']) : null;
      const seal = random(state, 'pack_std_seal') < 0.22 ? pick(state, 'pack_std_seal', SEAL_LIST) : null;
      choices.push({
        uid: nextUid(state, 'pk'),
        kind: 'card',
        cardData: { rank, suit, enhancement, edition, seal }
      });
    } else if (def.cat === 'buffoon') {
      let jid = rollRandomJokerId(state, 'pack_buffoon');
      for (let t = 0; t < 8 && usedIds.has(jid); t++) jid = rollRandomJokerId(state, 'pack_buffoon');
      usedIds.add(jid);
      const edition = rollEdition(state, 'pack_buffoon_ed', true);
      choices.push({ uid: nextUid(state, 'pk'), kind: 'joker', id: jid, edition });
    } else if (def.cat === 'spectral') {
      if (random(state, 'pack_sp_rare') < 0.015 && !usedIds.has('soul')) {
        usedIds.add('soul');
        choices.push({ uid: nextUid(state, 'pk'), kind: 'spectral', id: 'soul' });
        continue;
      }
      if (random(state, 'pack_sp_rare') < 0.015 && !usedIds.has('black_hole')) {
        usedIds.add('black_hole');
        choices.push({ uid: nextUid(state, 'pk'), kind: 'spectral', id: 'black_hole' });
        continue;
      }
      const pool = SPECTRAL_DEFS.filter(s => !s.rare && !usedIds.has(s.id));
      const chosen = pick(state, 'pack_spectral', pool.length ? pool : SPECTRAL_DEFS);
      usedIds.add(chosen.id);
      choices.push({ uid: nextUid(state, 'pk'), kind: 'spectral', id: chosen.id });
    }
  }

  // Arcana & Spectral packs deal a temporary hand from your full deck so you can target cards
  let packHand = [];
  if (def.cat === 'arcana' || def.cat === 'spectral') {
    const allIds = Object.keys(state.cards);
    const shuffled = shuffle(state, 'pack_hand', allIds);
    const handSize = getModifiers(state).handSize;
    packHand = sortCardIds(state, shuffled.slice(0, Math.min(handSize, shuffled.length)), state.handSort || 'rank');
  }

  const returnPhase = state.phase;
  state.pack = {
    packId,
    name: def.name,
    cat: def.cat,
    picksLeft: def.pick,
    choices,
    hand: packHand,
    returnPhase
  };
  state.phase = 'pack';
  events.push({ t: 'phase', from: returnPhase, to: 'pack', packId });
  if (packHand.length > 0) {
    events.push({ t: 'draw', cardIds: packHand });
  }
  return null;
}

export function pickFromPack(state, index, targets = [], events = []) {
  if (state.phase !== 'pack' || !state.pack) return 'BAD_PHASE';
  const choice = state.pack.choices[index];
  if (!choice || choice.picked) return 'INVALID_CHOICE';

  if (choice.kind === 'tarot' || choice.kind === 'planet' || choice.kind === 'spectral') {
    const err = executeConsumableEffect(state, choice.kind, choice.id, targets, events);
    if (err) return err;
  } else if (choice.kind === 'card') {
    const cid = makeCard(state, choice.cardData);
    events.push({ t: 'cardCreated', cardId: cid, to: 'deck' });
    runJokerHook(state, 'cardsAdded', { cardIds: [cid] }, events);
  } else if (choice.kind === 'joker') {
    const added = addJoker(state, choice.id, { edition: choice.edition }, events);
    if (!added) return 'NO_SLOT';
  }

  choice.picked = true;
  state.pack.picksLeft -= 1;

  if (state.pack.picksLeft <= 0) {
    const ret = state.pack.returnPhase || 'shop';
    state.pack = null;
    state.phase = ret;
    events.push({ t: 'phase', from: 'pack', to: ret });
  } else if (Array.isArray(state.pack.hand) && state.pack.hand.length > 0) {
    state.pack.hand = sortCardIds(state, state.pack.hand.filter(id => Boolean(state.cards[id])), state.handSort || 'rank');
  }
  return null;
}

export function skipPack(state, events = []) {
  if (state.phase !== 'pack' || !state.pack) return 'BAD_PHASE';
  const ret = state.pack.returnPhase || 'shop';
  state.pack = null;
  state.phase = ret;
  events.push({ t: 'phase', from: 'pack', to: ret });
  return null;
}
