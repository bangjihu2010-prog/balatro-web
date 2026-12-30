/**
 * ROYAL FLUSH — Playing Card Model, Deck Builders & Predicates
 */
import { RANKS, RANK_CHIPS, SUITS, SUIT_COLOR_GROUP, SUIT_ORDER } from './constants.js';

export function nextUid(state, prefix = 'id') {
  state.nextUid = (state.nextUid || 1) + 1;
  return `${prefix}_${state.nextUid}`;
}

export function makeCard(state, opts = {}) {
  const id = opts.id || nextUid(state, 'c');
  const card = {
    id,
    rank: opts.rank ?? 14,
    suit: opts.suit ?? 'S',
    enhancement: opts.enhancement || null, // bonus|mult|wild|glass|steel|stone|gold|lucky
    edition: opts.edition || null,         // foil|holo|polychrome
    seal: opts.seal || null,               // gold|red|blue|purple
    bonusChips: opts.bonusChips || 0,
    faceDown: Boolean(opts.faceDown),
    debuffed: Boolean(opts.debuffed)
  };
  state.cards[id] = card;
  return id;
}

export function cloneCard(state, srcCardId) {
  const src = state.cards[srcCardId];
  if (!src) return null;
  return makeCard(state, {
    rank: src.rank,
    suit: src.suit,
    enhancement: src.enhancement,
    edition: src.edition,
    seal: src.seal,
    bonusChips: src.bonusChips
  });
}

export function buildDeckForRun(state, deckId) {
  const ids = [];
  let suits = SUITS;
  let ranks = RANKS;

  if (deckId === 'checkered') {
    // 26 Spades + 26 Hearts (two full sets of each)
    for (let copy = 0; copy < 2; copy++) {
      for (const suit of ['S', 'H']) {
        for (const rank of RANKS) {
          ids.push(makeCard(state, { rank, suit }));
        }
      }
    }
    return ids;
  }

  if (deckId === 'abandoned') {
    ranks = [2, 3, 4, 5, 6, 7, 8, 9, 10, 14];
  }

  for (const suit of suits) {
    for (const rank of ranks) {
      ids.push(makeCard(state, { rank, suit }));
    }
  }
  return ids;
}

export function hasActiveJoker(state, jokerId) {
  if (!state?.jokers) return false;
  return state.jokers.some(j => j.id === jokerId && !j.disabled && !j.debuffed);
}

export function isStone(card) {
  return card?.enhancement === 'stone';
}

export function isWild(card) {
  return card?.enhancement === 'wild' && !card.debuffed;
}

export function isFace(state, card) {
  if (!card || isStone(card)) return false;
  if (hasActiveJoker(state, 'pareidolia')) return true;
  return card.rank === 11 || card.rank === 12 || card.rank === 13;
}

export function rankChips(card) {
  if (!card) return 0;
  if (isStone(card)) return 50 + (card.bonusChips || 0);
  return (RANK_CHIPS[card.rank] || 0) + (card.bonusChips || 0);
}

export function suitMatches(state, card, targetSuit) {
  if (!card || isStone(card)) return false;
  if (isWild(card)) return true;
  if (card.suit === targetSuit) return true;
  if (hasActiveJoker(state, 'smeared_joker')) {
    return SUIT_COLOR_GROUP[card.suit] === SUIT_COLOR_GROUP[targetSuit];
  }
  return false;
}

export function isBossActive(state) {
  if (!state || state.phase !== 'playing') return false;
  const blind = state.blinds?.[state.blindIndex];
  if (!blind || blind.type !== 'boss') return false;
  if (state.bossState?.disabled) return false;
  if (hasActiveJoker(state, 'chicot')) return false;
  return true;
}

export function getActiveBossId(state) {
  if (!isBossActive(state)) return null;
  return state.blinds?.[state.blindIndex]?.bossId || null;
}

export function isCardDebuffedByBoss(state, card) {
  const bossId = getActiveBossId(state);
  if (!bossId || !card) return false;
  if (bossId === 'club' && suitMatches(state, card, 'C')) return true;
  if (bossId === 'goad' && suitMatches(state, card, 'S')) return true;
  if (bossId === 'head' && suitMatches(state, card, 'H')) return true;
  if (bossId === 'window' && suitMatches(state, card, 'D')) return true;
  if (bossId === 'plant' && isFace(state, card)) return true;
  if (bossId === 'verdant_leaf' && !state.bossState?.leafCleared) return true;
  return false;
}

export function refreshDebuffs(state) {
  for (const card of Object.values(state.cards || {})) {
    card.debuffed = isCardDebuffedByBoss(state, card);
  }
}

export function sortCardIds(state, ids, by = 'rank') {
  const mode = by === 'suit' ? 'suit' : 'rank';
  return (ids || []).slice().sort((aId, bId) => {
    const a = state.cards?.[aId];
    const b = state.cards?.[bId];
    if (!a || !b) return 0;
    const aStone = a.enhancement === 'stone';
    const bStone = b.enhancement === 'stone';
    if (aStone !== bStone) return aStone ? 1 : -1;
    if (mode === 'suit') {
      const sd = (SUIT_ORDER[a.suit] ?? 9) - (SUIT_ORDER[b.suit] ?? 9);
      if (sd !== 0) return sd;
      return (b.rank || 0) - (a.rank || 0);
    }
    const rd = (b.rank || 0) - (a.rank || 0);
    if (rd !== 0) return rd;
    return (SUIT_ORDER[a.suit] ?? 9) - (SUIT_ORDER[b.suit] ?? 9);
  });
}
