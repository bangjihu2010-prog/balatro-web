/**
 * ROYAL FLUSH — Joker Runtime, Modifiers, Blueprint/Brainstorm Copying & Lifecycle Hooks
 */
import { JOKER_MAP } from './data/jokers.js';
import { EDITIONS } from './data/enhancements.js';
import { BASE_DEFAULTS } from './constants.js';
import { chance, pick, random } from './rng.js';
import { cloneCard, isFace, isStone, nextUid } from './cards.js';

export function makeJoker(state, id, opts = {}) {
  const def = JOKER_MAP[id];
  if (!def) return null;
  const edition = opts.edition || null;
  const stickers = {
    eternal: Boolean(opts.stickers?.eternal && def.eternalOk !== false),
    perishable: Boolean(opts.stickers?.perishable),
    rental: Boolean(opts.stickers?.rental)
  };
  const extraCost = edition && EDITIONS[edition] ? EDITIONS[edition].extraCost : 0;
  const basePrice = stickers.rental ? 1 : (def.cost + extraCost);
  const sellValue = Math.max(1, Math.floor(basePrice / 2));

  const vars = {};
  if (id === 'constell' || id === 'hologram' || id === 'vampire' || id === 'lucky_cat' || id === 'canio' || id === 'yorick') {
    vars.xmult = 1;
  }
  if (id === 'green' || id === 'spare_trousers') vars.mult = 0;
  if (id === 'runner' || id === 'wee_joker') vars.chips = 0;
  if (id === 'yorick') vars.discarded = 0;

  return {
    uid: nextUid(state, 'j'),
    id,
    edition,
    stickers,
    perishRounds: stickers.perishable ? 5 : null,
    sellValue,
    vars,
    disabled: false,
    debuffed: false,
    faceDown: false
  };
}

export function getEffectiveJokerSlots(state) {
  let slots = BASE_DEFAULTS.jokerSlots;
  if (state.deckId === 'black') slots += 1;
  for (const j of state.jokers || []) {
    if (j.edition === 'negative') slots += 1;
  }
  return slots;
}

export function getEffectiveConsumableSlots(state) {
  let slots = BASE_DEFAULTS.consumableSlots;
  if (state.vouchers?.includes('crystal_ball')) slots += 1;
  for (const c of state.consumables || []) {
    if (c.edition === 'negative') slots += 1;
  }
  return slots;
}

export function addJoker(state, id, opts = {}, events = []) {
  const j = makeJoker(state, id, opts);
  if (!j) return null;
  const maxSlots = getEffectiveJokerSlots(state) + (j.edition === 'negative' ? 1 : 0);
  if (state.jokers.length >= maxSlots) return null;
  state.jokers.push(j);
  events.push({ t: 'jokerAdded', uid: j.uid, id: j.id, edition: j.edition });
  return j;
}

export function removeJoker(state, uid, reason = 'sold', events = []) {
  const idx = state.jokers.findIndex(j => j.uid === uid);
  if (idx === -1) return false;
  const j = state.jokers[idx];
  if (reason !== 'force' && j.stickers?.eternal) return false;
  state.jokers.splice(idx, 1);
  events.push({ t: 'jokerRemoved', uid: j.uid, id: j.id, reason });
  return true;
}

/**
 * Resolves Blueprint (copies right) & Brainstorm (copies leftmost) safely against cycles.
 * Returns the effective joker object (whose id & vars are used) or null if incompatible/missing.
 */
export function resolveEffectiveJoker(state, index) {
  const visited = new Set();
  let curIdx = index;
  while (curIdx >= 0 && curIdx < state.jokers.length) {
    if (visited.has(curIdx)) return null;
    visited.add(curIdx);
    const cur = state.jokers[curIdx];
    if (!cur || cur.disabled || cur.debuffed) return null;
    if (cur.id === 'blueprint') {
      curIdx = curIdx + 1;
      continue;
    }
    if (cur.id === 'brainstorm') {
      if (curIdx === 0) return null;
      curIdx = 0;
      continue;
    }
    const def = JOKER_MAP[cur.id];
    if (visited.size > 1 && !def?.bp) return null;
    return cur;
  }
  return null;
}

export function getModifiers(state) {
  let handSize = BASE_DEFAULTS.handSize;
  let hands = BASE_DEFAULTS.hands;
  let discards = BASE_DEFAULTS.discards;
  let freeRerolls = 0;
  let fourFingers = false;
  let shortcut = false;
  let smeared = false;
  let splash = false;
  let pareidolia = false;
  let chicot = false;

  // Deck modifiers
  if (state.deckId === 'red') discards += 1;
  if (state.deckId === 'blue') hands += 1;
  if (state.deckId === 'black') hands -= 1;

  // Stake modifiers
  if (state.stakeId >= 5) discards -= 1;

  // Voucher modifiers
  const v = new Set(state.vouchers || []);
  if (v.has('grabber')) hands += 1;
  if (v.has('nacho_tong')) hands += 1;
  if (v.has('wasteful')) discards += 1;
  if (v.has('recyclomancy')) discards += 1;
  if (v.has('paint_brush')) handSize += 1;
  if (v.has('palette')) handSize += 1;

  // Tag & spectral temp/perm mods
  handSize -= (state.flags?.ectoplasmUsed || 0);
  handSize += (state.flags?.juggleBonus || 0);
  if (state.mode === 'pvp') {
    const pvpPenalty = (state.flags?.pvpHandSizePenaltyActive || 0) + (state.flags?.pvpActiveHexes?.includes('frozen_hand') ? 1 : 0);
    if (pvpPenalty > 0) handSize = Math.max(4, handSize - pvpPenalty);
  }

  // Passive Jokers
  for (const j of state.jokers || []) {
    if (j.disabled || j.debuffed) continue;
    if (j.id === 'juggler') handSize += 1;
    if (j.id === 'drunkard') discards += 1;
    if (j.id === 'stuntman') handSize -= 2;
    if (j.id === 'chaos') freeRerolls += 1;
    if (j.id === 'four_fingers') fourFingers = true;
    if (j.id === 'shortcut') shortcut = true;
    if (j.id === 'smeared_joker') smeared = true;
    if (j.id === 'splash') splash = true;
    if (j.id === 'pareidolia') pareidolia = true;
    if (j.id === 'chicot') chicot = true;
  }

  return {
    handSize: Math.max(1, handSize),
    hands: Math.max(1, hands),
    discards: Math.max(0, discards),
    freeRerolls,
    fourFingers,
    shortcut,
    smeared,
    splash,
    pareidolia,
    chicot
  };
}

export function rerollIdolTarget(state) {
  const pool = Object.values(state.cards || {}).filter(c => !isStone(c));
  if (pool.length === 0) return;
  const chosen = pick(state, 'idol', pool);
  state.jokerState.idolTarget = { rank: chosen.rank, suit: chosen.suit };
}

/**
 * Dispatch non-scoring lifecycle hooks to all active jokers.
 */
export function runJokerHook(state, hook, ctx = {}, events = []) {
  for (let i = 0; i < state.jokers.length; i++) {
    const host = state.jokers[i];
    if (!host || host.disabled || host.debuffed) continue;
    const eff = resolveEffectiveJoker(state, i);
    if (!eff) continue;

    if (hook === 'discard') {
      const cardIds = ctx.cardIds || [];
      if (eff.id === 'green' && host.uid === eff.uid) {
        eff.vars.mult = Math.max(0, (eff.vars.mult || 0) - 1);
        events.push({ t: 'jokerTrigger', uid: host.uid, text: '-1 배수', color: 'mult' });
      }
      if (eff.id === 'yorick' && host.uid === eff.uid) {
        const prev = Math.floor((eff.vars.discarded || 0) / 23);
        eff.vars.discarded = (eff.vars.discarded || 0) + cardIds.length;
        const next = Math.floor(eff.vars.discarded / 23);
        if (next > prev) {
          eff.vars.xmult = +(1 + next).toFixed(2);
          events.push({ t: 'jokerTrigger', uid: host.uid, text: `×${eff.vars.xmult} 업!`, color: 'xmult' });
        }
      }
    }

    if (hook === 'consumableUsed') {
      if (eff.id === 'constell' && ctx.kind === 'planet' && host.uid === eff.uid) {
        eff.vars.xmult = +((eff.vars.xmult || 1) + 0.1).toFixed(2);
        events.push({ t: 'jokerTrigger', uid: host.uid, text: `×${eff.vars.xmult}`, color: 'xmult' });
      }
    }

    if (hook === 'cardsAdded') {
      if (eff.id === 'hologram' && host.uid === eff.uid) {
        const count = (ctx.cardIds || []).length;
        if (count > 0) {
          eff.vars.xmult = +((eff.vars.xmult || 1) + 0.25 * count).toFixed(2);
          events.push({ t: 'jokerTrigger', uid: host.uid, text: `×${eff.vars.xmult}`, color: 'xmult' });
        }
      }
    }

    if (hook === 'cardsDestroyed') {
      if (eff.id === 'canio' && host.uid === eff.uid) {
        const faces = (ctx.cards || []).filter(c => isFace(state, c)).length;
        if (faces > 0) {
          eff.vars.xmult = +((eff.vars.xmult || 1) + faces).toFixed(2);
          events.push({ t: 'jokerTrigger', uid: host.uid, text: `×${eff.vars.xmult}`, color: 'xmult' });
        }
      }
    }

    if (hook === 'handPlayedPre') {
      // DNA: First hand of round is 1 card -> permanent copy added to hand & deck
      if (eff.id === 'dna' && state.roundHandsPlayed === 0 && (ctx.cardIds?.length === 1)) {
        const copyId = cloneCard(state, ctx.cardIds[0]);
        if (copyId) {
          state.hand.push(copyId);
          events.push({ t: 'jokerTrigger', uid: host.uid, text: 'DNA 복제!', color: 'special' });
          events.push({ t: 'cardCreated', cardId: copyId, to: 'hand' });
          runJokerHook(state, 'cardsAdded', { cardIds: [copyId] }, events);
        }
      }
    }

    if (hook === 'shopExit') {
      // Perkeo: duplicate random consumable as Negative
      if (eff.id === 'perkeo' && state.consumables.length > 0) {
        const target = pick(state, 'perkeo', state.consumables);
        if (target) {
          const copy = {
            uid: nextUid(state, 'con'),
            kind: target.kind,
            id: target.id,
            edition: 'negative'
          };
          state.consumables.push(copy);
          events.push({ t: 'jokerTrigger', uid: host.uid, text: '페르케오 복제!', color: 'special' });
          events.push({ t: 'consumableAdded', uid: copy.uid, kind: copy.kind, id: copy.id, edition: 'negative' });
        }
      }
    }
  }

  if (hook === 'roundEnd') {
    // Handle Egg sell value growth, Perishable decay, Gros Michel / Cavendish extinction
    const toRemove = [];
    for (const j of state.jokers) {
      if (j.disabled || j.debuffed) continue;
      if (j.id === 'egg') {
        j.sellValue = (j.sellValue || 1) + 3;
        events.push({ t: 'jokerTrigger', uid: j.uid, text: '판매가 +$3', color: 'money' });
      }
      if (j.id === 'gros_michel') {
        if (chance(state, 'gros_michel', 1, 6)) {
          state.flags.grosMichelExtinct = true;
          toRemove.push({ uid: j.uid, reason: 'extinct', text: '소멸!' });
        } else {
          events.push({ t: 'jokerTrigger', uid: j.uid, text: '안전!', color: 'info' });
        }
      } else if (j.id === 'cavendish') {
        if (chance(state, 'cavendish', 1, 1000)) {
          toRemove.push({ uid: j.uid, reason: 'extinct', text: '소멸!' });
        }
      }
      if (j.stickers?.perishable && typeof j.perishRounds === 'number') {
        j.perishRounds -= 1;
        if (j.perishRounds <= 0) {
          j.debuffed = true;
          events.push({ t: 'jokerTrigger', uid: j.uid, text: '소멸됨', color: 'mult' });
        }
      }
    }
    for (const r of toRemove) {
      removeJoker(state, r.uid, r.reason, events);
    }
  }
}
