/**
 * ROYAL FLUSH — Balatro-Accurate 12-Hand Poker Evaluator
 * Supports Four Fingers, Shortcut, Smeared Joker, Splash, Wild Cards, Stone Cards, A-low straights, and Royal Flush label.
 */
import { SUITS } from './constants.js';
import { hasActiveJoker, isStone, suitMatches } from './cards.js';

function findFlushSuit(state, nonStoneCards, needed) {
  if (nonStoneCards.length < needed) return null;
  let bestSuit = null;
  let bestCards = [];
  for (const suit of SUITS) {
    const matched = nonStoneCards.filter(c => suitMatches(state, c, suit));
    if (matched.length >= needed && matched.length > bestCards.length) {
      bestSuit = suit;
      bestCards = matched;
    }
  }
  return bestSuit ? { suit: bestSuit, cards: bestCards } : null;
}

function findStraight(nonStoneCards, needed, allowGap) {
  if (nonStoneCards.length < needed) return null;
  const maxStep = allowGap ? 2 : 1;

  // Map rank -> first card of that rank (plus Ace-low = 1)
  const byRank = new Map();
  for (const c of nonStoneCards) {
    if (!byRank.has(c.rank)) byRank.set(c.rank, c);
  }
  const hasAce = byRank.has(14);
  const rankList = [...byRank.keys()].sort((a, b) => b - a);
  if (hasAce) rankList.push(1);

  // Try starting from highest rank downwards to find a valid chain of length >= needed
  for (let start = 0; start < rankList.length; start++) {
    const chain = [rankList[start]];
    let prev = rankList[start];
    for (let j = start + 1; j < rankList.length; j++) {
      const r = rankList[j];
      const diff = prev - r;
      if (diff >= 1 && diff <= maxStep) {
        // Don't reuse Ace as both 14 and 1 in the same chain
        if (r === 1 && chain.includes(14)) continue;
        chain.push(r);
        prev = r;
        if (chain.length === 5) break;
      } else if (diff > maxStep) {
        break;
      }
    }
    if (chain.length >= needed) {
      const usedRanks = new Set(chain.map(r => (r === 1 ? 14 : r)));
      const cards = nonStoneCards.filter(c => usedRanks.has(c.rank));
      // Keep only one card per rank if > 5? In Balatro, duplicate ranks in 4-finger straight also score if part of straight? Usually 1 per rank unless Splash.
      const picked = [];
      const seen = new Set();
      for (const c of cards) {
        if (!seen.has(c.rank)) {
          seen.add(c.rank);
          picked.push(c);
        }
      }
      const isRoyal = chain.length >= 5 && chain[0] === 14 && chain[chain.length - 1] === 10;
      return { cards: picked, isRoyal };
    }
  }
  return null;
}

export function evaluateHand(state, cardIds) {
  const cards = (cardIds || []).map(id => state.cards[id]).filter(Boolean);
  const empty = {
    handId: 'high_card',
    isRoyal: false,
    scoringIds: [],
    contains: {
      high_card: false, pair: false, two_pair: false, three_kind: false,
      straight: false, flush: false, full_house: false, four_kind: false,
      straight_flush: false, five_kind: false, flush_house: false, flush_five: false
    }
  };
  if (cards.length === 0) return empty;

  const fourFingers = hasActiveJoker(state, 'four_fingers');
  const shortcut = hasActiveJoker(state, 'shortcut');
  const splash = hasActiveJoker(state, 'splash');
  const needed = fourFingers ? 4 : 5;

  const stones = cards.filter(isStone);
  const regular = cards.filter(c => !isStone(c));

  // If all played cards are Stone cards
  if (regular.length === 0) {
    return {
      handId: 'high_card',
      isRoyal: false,
      scoringIds: stones.map(c => c.id),
      contains: { ...empty.contains, high_card: true }
    };
  }

  // Group regular cards by rank
  const groupsMap = new Map();
  for (const c of regular) {
    if (!groupsMap.has(c.rank)) groupsMap.set(c.rank, []);
    groupsMap.get(c.rank).push(c);
  }
  const groups = [...groupsMap.values()].sort((a, b) => (b.length - a.length) || (b[0].rank - a[0].rank));
  const counts = groups.map(g => g.length);

  const flushRes = findFlushSuit(state, regular, needed);
  const straightRes = findStraight(regular, needed, shortcut);

  const hasFlush = Boolean(flushRes);
  const hasStraight = Boolean(straightRes);
  const hasFive = counts[0] >= 5;
  const hasFour = counts[0] >= 4;
  const hasThree = counts[0] >= 3;
  const hasFullHouse = counts[0] >= 3 && (counts[1] || 0) >= 2;
  const hasTwoPair = counts[0] >= 2 && (counts[1] || 0) >= 2;
  const hasPair = counts[0] >= 2;

  // Straight Flush check (with Four Fingers, Balatro allows a hand that has BOTH a 4-card flush and 4-card straight!)
  const hasStraightFlush = hasFlush && hasStraight;
  const hasFlushFive = hasFive && hasFlush;
  const hasFlushHouse = hasFullHouse && hasFlush;

  const contains = {
    high_card: true,
    pair: hasPair,
    two_pair: hasTwoPair,
    three_kind: hasThree,
    straight: hasStraight,
    flush: hasFlush,
    full_house: hasFullHouse,
    four_kind: hasFour,
    straight_flush: hasStraightFlush,
    five_kind: hasFive,
    flush_house: hasFlushHouse,
    flush_five: hasFlushFive
  };

  let handId = 'high_card';
  let scoringSet = new Set();
  let isRoyal = false;

  if (hasFlushFive) {
    handId = 'flush_five';
    regular.forEach(c => scoringSet.add(c.id));
  } else if (hasFlushHouse) {
    handId = 'flush_house';
    regular.forEach(c => scoringSet.add(c.id));
  } else if (hasFive) {
    handId = 'five_kind';
    groups[0].forEach(c => scoringSet.add(c.id));
  } else if (hasStraightFlush) {
    handId = 'straight_flush';
    isRoyal = Boolean(straightRes.isRoyal);
    flushRes.cards.forEach(c => scoringSet.add(c.id));
    straightRes.cards.forEach(c => scoringSet.add(c.id));
  } else if (hasFour) {
    handId = 'four_kind';
    groups[0].forEach(c => scoringSet.add(c.id));
  } else if (hasFullHouse) {
    handId = 'full_house';
    groups[0].forEach(c => scoringSet.add(c.id));
    groups[1].forEach(c => scoringSet.add(c.id));
  } else if (hasFlush) {
    handId = 'flush';
    flushRes.cards.forEach(c => scoringSet.add(c.id));
  } else if (hasStraight) {
    handId = 'straight';
    straightRes.cards.forEach(c => scoringSet.add(c.id));
  } else if (hasThree) {
    handId = 'three_kind';
    groups[0].forEach(c => scoringSet.add(c.id));
  } else if (hasTwoPair) {
    handId = 'two_pair';
    groups[0].forEach(c => scoringSet.add(c.id));
    groups[1].forEach(c => scoringSet.add(c.id));
  } else if (hasPair) {
    handId = 'pair';
    groups[0].forEach(c => scoringSet.add(c.id));
  } else {
    handId = 'high_card';
    // Highest rank regular card scores
    const highest = regular.slice().sort((a, b) => b.rank - a.rank)[0];
    if (highest) scoringSet.add(highest.id);
  }

  // Stone cards ALWAYS score; Splash makes ALL played cards score
  stones.forEach(c => scoringSet.add(c.id));
  if (splash) {
    cards.forEach(c => scoringSet.add(c.id));
  }

  // Preserve left-to-right played order
  const scoringIds = cards.filter(c => scoringSet.has(c.id)).map(c => c.id);

  return { handId, isRoyal, scoringIds, contains };
}
