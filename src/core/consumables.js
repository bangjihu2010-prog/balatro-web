/**
 * ROYAL FLUSH — Tarots, Planets & Spectrals Execution + Rolling Utilities
 */
import { SUITS } from './constants.js';
import { getHandStats, HAND_DEFS } from './data/hands.js';
import { JOKER_DEFS } from './data/jokers.js';
import {
  getConsumableDef, PLANET_DEFS, PLANET_MAP, SPECTRAL_MAP, TAROT_DEFS, TAROT_MAP
} from './data/consumables.js';
import { chance, pick, pickWeighted, random, shuffle } from './rng.js';
import { cloneCard, nextUid, refreshDebuffs } from './cards.js';
import { addJoker, getEffectiveConsumableSlots, removeJoker, runJokerHook } from './jokers.js';

export function rollEdition(state, stream = 'edition', allowNegative = false) {
  let mult = 1;
  if (state.vouchers?.includes('glow_up')) mult = 4;
  else if (state.vouchers?.includes('hone')) mult = 2;

  const r = random(state, stream);
  let acc = 0;
  if (allowNegative) {
    acc += 0.004;
    if (r < acc) return 'negative';
  }
  acc += 0.005 * mult;
  if (r < acc) return 'polychrome';
  acc += 0.016 * mult;
  if (r < acc) return 'holo';
  acc += 0.025 * mult;
  if (r < acc) return 'foil';
  return null;
}

export function rollRandomJokerId(state, stream = 'joker_roll', forceRarity = null) {
  const owned = new Set((state.jokers || []).map(j => j.id));
  const filterPool = (rarity) => JOKER_DEFS.filter(j =>
    j.rarity === rarity &&
    !owned.has(j.id) &&
    (!j.requiresFlag || state.flags?.[j.requiresFlag])
  );

  if (forceRarity) {
    const p = filterPool(forceRarity);
    if (p.length > 0) return pick(state, stream, p).id;
    const allR = JOKER_DEFS.filter(j => j.rarity === forceRarity);
    return (pick(state, stream, allR) || JOKER_DEFS[0]).id;
  }

  const r = random(state, stream);
  const rarity = r < 0.70 ? 'common' : r < 0.95 ? 'uncommon' : 'rare';
  let pool = filterPool(rarity);
  if (pool.length === 0) pool = JOKER_DEFS.filter(j => j.rarity !== 'legendary' && !owned.has(j.id));
  if (pool.length === 0) pool = JOKER_DEFS.filter(j => j.rarity !== 'legendary');
  return pick(state, stream, pool).id;
}

export function rollRandomPlanetId(state, stream = 'planet_roll') {
  const pool = PLANET_DEFS.filter(p => !p.secret || (state.handLevels[p.handId]?.played || 0) > 0);
  return (pick(state, stream, pool) || PLANET_DEFS[PLANET_DEFS.length - 1]).id;
}

export function rollRandomTarotId(state, stream = 'tarot_roll') {
  return pick(state, stream, TAROT_DEFS).id;
}

export function addConsumable(state, kind, id, edition = null, events = []) {
  const maxSlots = getEffectiveConsumableSlots(state) + (edition === 'negative' ? 1 : 0);
  if (state.consumables.length >= maxSlots) return null;
  const item = { uid: nextUid(state, 'con'), kind, id, edition };
  state.consumables.push(item);
  events.push({ t: 'consumableAdded', uid: item.uid, kind, id, edition });
  return item;
}

export function levelUpHand(state, handId, delta = 1, events = []) {
  const hl = state.handLevels[handId];
  if (!hl) return;
  const from = hl.level;
  hl.level = Math.max(1, hl.level + delta);
  const stats = getHandStats(handId, hl.level);
  events.push({ t: 'handLevelUp', handId, from, to: hl.level, chips: stats.chips, mult: stats.mult });
}

export function validateConsumableUse(state, kind, id, targets = []) {
  const def = getConsumableDef(kind, id);
  if (!def) return 'INVALID_CONSUMABLE';
  const [minT, maxT] = def.need || [0, 0];
  if (maxT > 0) {
    if (!Array.isArray(targets) || targets.length < minT || targets.length > maxT) {
      return 'INVALID_TARGETS';
    }
    const validHand = state.phase === 'pack' ? (state.pack?.hand || []) : state.hand;
    for (const cid of targets) {
      if (!validHand.includes(cid) || !state.cards[cid]) return 'INVALID_TARGETS';
    }
  }
  if (kind === 'tarot' && id === 'fool') {
    if (!state.lastConsumable || state.lastConsumable.id === 'fool') return 'NO_LAST_CONSUMABLE';
  }
  if (kind === 'tarot' && id === 'wheel_of_fortune') {
    if (!state.jokers.some(j => !j.edition)) return 'NO_VALID_JOKER';
  }
  if (kind === 'spectral' && id === 'ectoplasm') {
    if (!state.jokers.some(j => !j.edition)) return 'NO_VALID_JOKER';
  }
  if (kind === 'spectral' && (id === 'hex' || id === 'ankh')) {
    if (state.jokers.length === 0) return 'NO_VALID_JOKER';
  }
  if (kind === 'spectral' && (id === 'sigil' || id === 'immolate')) {
    const h = state.phase === 'pack' ? (state.pack?.hand || []) : state.hand;
    if (h.length === 0) return 'NO_HAND_CARDS';
  }
  return null;
}

/**
 * Executes a Tarot, Planet, or Spectral card effect directly.
 * Caller handles removing from consumables or pack choices.
 */
export function executeConsumableEffect(state, kind, id, targets = [], events = []) {
  const err = validateConsumableUse(state, kind, id, targets);
  if (err) return err;

  const activeHand = state.phase === 'pack' ? state.pack.hand : state.hand;

  // ── PLANET ────────────────────────────────────────────────────────────────
  if (kind === 'planet') {
    const def = PLANET_MAP[id];
    levelUpHand(state, def.handId, 1, events);
    state.stats.planetsUsed = (state.stats.planetsUsed || 0) + 1;
    state.lastConsumable = { kind: 'planet', id };
    runJokerHook(state, 'consumableUsed', { kind: 'planet', id }, events);
    return null;
  }

  // ── TAROT ─────────────────────────────────────────────────────────────────
  if (kind === 'tarot') {
    const applyEnh = (enh) => {
      for (const cid of targets) {
        const c = state.cards[cid];
        const before = c.enhancement;
        c.enhancement = enh;
        events.push({ t: 'cardChanged', cardId: cid, field: 'enhancement', before, after: enh });
      }
    };
    const applySuit = (suit) => {
      for (const cid of targets) {
        const c = state.cards[cid];
        const before = c.suit;
        c.suit = suit;
        events.push({ t: 'cardChanged', cardId: cid, field: 'suit', before, after: suit });
      }
    };

    switch (id) {
      case 'fool': {
        const prev = state.lastConsumable;
        addConsumable(state, prev.kind, prev.id, null, events);
        break;
      }
      case 'magician':   applyEnh('lucky'); break;
      case 'empress':    applyEnh('mult'); break;
      case 'hierophant': applyEnh('bonus'); break;
      case 'lovers':     applyEnh('wild'); break;
      case 'chariot':    applyEnh('steel'); break;
      case 'justice':    applyEnh('glass'); break;
      case 'devil':      applyEnh('gold'); break;
      case 'tower':      applyEnh('stone'); break;
      case 'star':       applySuit('D'); break;
      case 'moon':       applySuit('C'); break;
      case 'sun':        applySuit('H'); break;
      case 'world':      applySuit('S'); break;
      case 'high_priestess': {
        for (let i = 0; i < 2; i++) {
          const pid = rollRandomPlanetId(state, 'high_priestess');
          if (!addConsumable(state, 'planet', pid, null, events)) break;
        }
        break;
      }
      case 'emperor': {
        for (let i = 0; i < 2; i++) {
          const tid = rollRandomTarotId(state, 'emperor');
          if (!addConsumable(state, 'tarot', tid, null, events)) break;
        }
        break;
      }
      case 'hermit': {
        const gain = Math.min(20, Math.max(0, state.money));
        state.money += gain;
        events.push({ t: 'money', amount: gain, total: state.money, src: { kind: 'consumable', id } });
        break;
      }
      case 'temperance': {
        const totalSell = state.jokers.reduce((a, j) => a + (j.sellValue || 0), 0);
        const gain = Math.min(50, totalSell);
        state.money += gain;
        events.push({ t: 'money', amount: gain, total: state.money, src: { kind: 'consumable', id } });
        break;
      }
      case 'strength': {
        for (const cid of targets) {
          const c = state.cards[cid];
          const before = c.rank;
          c.rank = c.rank === 14 ? 2 : c.rank + 1;
          events.push({ t: 'cardChanged', cardId: cid, field: 'rank', before, after: c.rank });
        }
        break;
      }
      case 'hanged_man': {
        const destroyed = [];
        for (const cid of targets) {
          const c = state.cards[cid];
          if (!c) continue;
          destroyed.push({ ...c });
          delete state.cards[cid];
          state.hand = state.hand.filter(x => x !== cid);
          state.deck = state.deck.filter(x => x !== cid);
          state.discardPile = state.discardPile.filter(x => x !== cid);
          if (state.pack?.hand) state.pack.hand = state.pack.hand.filter(x => x !== cid);
          events.push({ t: 'cardDestroyed', cardId: cid, reason: 'hanged_man' });
        }
        runJokerHook(state, 'cardsDestroyed', { cards: destroyed }, events);
        break;
      }
      case 'death': {
        // Left card becomes exact copy of right card (preserving left/right order in activeHand)
        const idx0 = activeHand.indexOf(targets[0]);
        const idx1 = activeHand.indexOf(targets[1]);
        const leftId = idx0 <= idx1 ? targets[0] : targets[1];
        const rightId = idx0 <= idx1 ? targets[1] : targets[0];
        const left = state.cards[leftId];
        const right = state.cards[rightId];
        const before = { ...left };
        Object.assign(left, {
          rank: right.rank,
          suit: right.suit,
          enhancement: right.enhancement,
          edition: right.edition,
          seal: right.seal,
          bonusChips: right.bonusChips
        });
        events.push({ t: 'cardChanged', cardId: leftId, field: 'all', before, after: { ...left } });
        break;
      }
      case 'wheel_of_fortune': {
        if (chance(state, 'wheel', 1, 4)) {
          const eligible = state.jokers.filter(j => !j.edition);
          const target = pick(state, 'wheel_target', eligible);
          const ed = pickWeighted(state, 'wheel_ed', [
            { id: 'foil', weight: 50 },
            { id: 'holo', weight: 35 },
            { id: 'polychrome', weight: 15 }
          ]).id;
          target.edition = ed;
          events.push({ t: 'jokerChanged', uid: target.uid, edition: ed });
          events.push({ t: 'jokerTrigger', uid: target.uid, text: `${ed.toUpperCase()}!`, color: 'special' });
        } else {
          events.push({ t: 'message', text: '꽝! (운명의 수레바퀴 실패)', tone: 'warn' });
        }
        break;
      }
      case 'judgement': {
        const jid = rollRandomJokerId(state, 'judgement');
        const added = addJoker(state, jid, { edition: rollEdition(state, 'judgement_ed', true) }, events);
        if (!added) events.push({ t: 'message', text: '조커 슬롯이 가득 찼습니다.', tone: 'warn' });
        break;
      }
    }

    state.stats.tarotsUsed = (state.stats.tarotsUsed || 0) + 1;
    if (id !== 'fool') state.lastConsumable = { kind: 'tarot', id };
    refreshDebuffs(state);
    runJokerHook(state, 'consumableUsed', { kind: 'tarot', id }, events);
    return null;
  }

  // ── SPECTRAL ──────────────────────────────────────────────────────────────
  if (kind === 'spectral') {
    const applySeal = (seal) => {
      const c = state.cards[targets[0]];
      const before = c.seal;
      c.seal = seal;
      events.push({ t: 'cardChanged', cardId: targets[0], field: 'seal', before, after: seal });
    };

    switch (id) {
      case 'aura': {
        const c = state.cards[targets[0]];
        const before = c.edition;
        const ed = pickWeighted(state, 'aura', [
          { id: 'foil', weight: 50 },
          { id: 'holo', weight: 35 },
          { id: 'polychrome', weight: 15 }
        ]).id;
        c.edition = ed;
        events.push({ t: 'cardChanged', cardId: targets[0], field: 'edition', before, after: ed });
        break;
      }
      case 'dejavu':   applySeal('red'); break;
      case 'talisman': applySeal('gold'); break;
      case 'trance':   applySeal('blue'); break;
      case 'medium':   applySeal('purple'); break;
      case 'cryptid': {
        const added = [];
        for (let i = 0; i < 2; i++) {
          const copyId = cloneCard(state, targets[0]);
          if (copyId) {
            activeHand.push(copyId);
            added.push(copyId);
            events.push({ t: 'cardCreated', cardId: copyId, to: 'hand' });
          }
        }
        runJokerHook(state, 'cardsAdded', { cardIds: added }, events);
        break;
      }
      case 'sigil': {
        const suit = pick(state, 'sigil', SUITS);
        for (const cid of activeHand) {
          const c = state.cards[cid];
          if (!c) continue;
          const before = c.suit;
          c.suit = suit;
          events.push({ t: 'cardChanged', cardId: cid, field: 'suit', before, after: suit });
        }
        break;
      }
      case 'wraith': {
        const jid = rollRandomJokerId(state, 'wraith', 'rare');
        addJoker(state, jid, {}, events);
        const delta = -state.money;
        state.money = 0;
        events.push({ t: 'money', amount: delta, total: 0, src: { kind: 'consumable', id } });
        break;
      }
      case 'ectoplasm': {
        const eligible = state.jokers.filter(j => !j.edition);
        const target = pick(state, 'ectoplasm', eligible);
        target.edition = 'negative';
        state.flags.ectoplasmUsed = (state.flags.ectoplasmUsed || 0) + 1;
        events.push({ t: 'jokerChanged', uid: target.uid, edition: 'negative' });
        events.push({ t: 'jokerTrigger', uid: target.uid, text: '네거티브!', color: 'special' });
        break;
      }
      case 'immolate': {
        const shuffled = shuffle(state, 'immolate', activeHand);
        const victims = shuffled.slice(0, Math.min(5, shuffled.length));
        const destroyed = [];
        for (const cid of victims) {
          const c = state.cards[cid];
          if (!c) continue;
          destroyed.push({ ...c });
          delete state.cards[cid];
          state.hand = state.hand.filter(x => x !== cid);
          state.deck = state.deck.filter(x => x !== cid);
          state.discardPile = state.discardPile.filter(x => x !== cid);
          if (state.pack?.hand) state.pack.hand = state.pack.hand.filter(x => x !== cid);
          events.push({ t: 'cardDestroyed', cardId: cid, reason: 'immolate' });
        }
        state.money += 20;
        events.push({ t: 'money', amount: 20, total: state.money, src: { kind: 'consumable', id } });
        runJokerHook(state, 'cardsDestroyed', { cards: destroyed }, events);
        break;
      }
      case 'hex': {
        const target = pick(state, 'hex', state.jokers);
        target.edition = 'polychrome';
        events.push({ t: 'jokerChanged', uid: target.uid, edition: 'polychrome' });
        const others = state.jokers.filter(j => j.uid !== target.uid).map(j => j.uid);
        for (const uid of others) removeJoker(state, uid, 'destroyed', events);
        break;
      }
      case 'ankh': {
        const target = pick(state, 'ankh', state.jokers);
        const others = state.jokers.filter(j => j.uid !== target.uid).map(j => j.uid);
        for (const uid of others) removeJoker(state, uid, 'destroyed', events);
        const copyEd = target.edition === 'negative' ? null : target.edition;
        const copy = addJoker(state, target.id, { edition: copyEd, stickers: target.stickers }, events);
        if (copy && target.vars) copy.vars = structuredClone(target.vars);
        break;
      }
      case 'soul': {
        const jid = rollRandomJokerId(state, 'soul', 'legendary');
        addJoker(state, jid, {}, events);
        events.push({ t: 'message', text: '전설의 영혼이 강림했습니다!', tone: 'info' });
        break;
      }
      case 'black_hole': {
        for (const h of HAND_DEFS) {
          levelUpHand(state, h.id, 1, events);
        }
        events.push({ t: 'message', text: '블랙홀! 모든 12개 족보 +1 레벨!', tone: 'info' });
        break;
      }
    }

    refreshDebuffs(state);
    runJokerHook(state, 'consumableUsed', { kind: 'spectral', id }, events);
    return null;
  }

  return 'INVALID_CONSUMABLE';
}
