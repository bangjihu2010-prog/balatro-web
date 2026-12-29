/**
 * ROYAL FLUSH — Public Core Engine Barrel
 * Shared identically by browser singleplayer and Node.js Cloud Functions PvP.
 */
import * as constants from './constants.js';
import { generateSeedString } from './rng.js';
import { HAND_DEFS, HAND_MAP, getHandStats } from './data/hands.js';
import { JOKER_DEFS, JOKER_MAP, describeJoker } from './data/jokers.js';
import { TAROT_DEFS, TAROT_MAP, PLANET_DEFS, PLANET_MAP, SPECTRAL_DEFS, SPECTRAL_MAP, getConsumableDef } from './data/consumables.js';
import { BOSS_DEFS, BOSS_MAP } from './data/bosses.js';
import { DECK_DEFS, DECK_MAP } from './data/decks.js';
import { STAKE_DEFS, STAKE_MAP } from './data/stakes.js';
import { VOUCHER_DEFS, VOUCHER_MAP } from './data/vouchers.js';
import { TAG_DEFS, TAG_MAP } from './data/tags.js';
import { PACK_DEFS, PACK_MAP } from './data/packs.js';
import { ENHANCEMENTS, EDITIONS, SEALS, STICKERS } from './data/enhancements.js';
import { getEffectiveConsumableSlots, getEffectiveJokerSlots, getModifiers } from './jokers.js';
import { previewHand } from './scoring.js';
import { newRun, applyAction, startBlind, advanceBlindPointer } from './run.js';
import { serializeRun, deserializeRun } from './save.js';
import { calculateCashOut } from './economy.js';
import { evaluateHand } from './hands.js';
import { enterShop } from './shop.js';
import { openBoosterPack } from './packs.js';
import { validateConsumableUse } from './consumables.js';
import * as PVP from './pvp-rules.js';

export const DATA = {
  HANDS: HAND_DEFS,
  HAND_MAP,
  JOKERS: JOKER_DEFS,
  JOKER_MAP,
  TAROTS: TAROT_DEFS,
  TAROT_MAP,
  PLANETS: PLANET_DEFS,
  PLANET_MAP,
  SPECTRALS: SPECTRAL_DEFS,
  SPECTRAL_MAP,
  BOSSES: BOSS_DEFS,
  BOSS_MAP,
  DECKS: DECK_DEFS,
  DECK_MAP,
  STAKES: STAKE_DEFS,
  STAKE_MAP,
  VOUCHERS: VOUCHER_DEFS,
  VOUCHER_MAP,
  TAGS: TAG_DEFS,
  TAG_MAP,
  PACKS: PACK_DEFS,
  PACK_MAP,
  ENHANCEMENTS,
  EDITIONS,
  SEALS,
  STICKERS,
  AUGMENTS: PVP.AUGMENT_DEFS,
  AUGMENT_MAP: PVP.AUGMENT_MAP,
  HEXES: PVP.HEX_DEFS,
  HEX_MAP: PVP.HEX_MAP
};

export function getView(state) {
  if (!state) return null;
  const blind = state.blinds?.[state.blindIndex] || null;
  const bossDef = blind?.bossId ? BOSS_MAP[blind.bossId] : null;
  const mods = getModifiers(state);
  const jokerSlots = getEffectiveJokerSlots(state);
  const consumableSlots = getEffectiveConsumableSlots(state);
  const canRerollBoss = state.phase === 'blindSelect' &&
    state.money >= 10 &&
    (state.vouchers.includes('retcon') || (state.vouchers.includes('directors_cut') && !state.flags.bossRerolledThisAnte));

  return {
    phase: state.phase,
    ante: state.ante,
    round: state.round,
    blindIndex: state.blindIndex,
    blind,
    bossDef,
    target: state.target,
    roundScore: state.roundScore,
    money: state.money,
    handsLeft: state.handsLeft,
    discardsLeft: state.discardsLeft,
    handSize: mods.handSize,
    deckCount: state.deck.length,
    totalDeckCount: Object.keys(state.cards).length,
    jokerSlots,
    consumableSlots,
    jokers: state.jokers.map(j => ({
      ...j,
      def: JOKER_MAP[j.id],
      description: describeJoker(state, j)
    })),
    consumables: state.consumables.map(c => ({
      ...c,
      def: getConsumableDef(c.kind, c.id)
    })),
    handLevels: HAND_DEFS.map(h => {
      const lv = state.handLevels[h.id]?.level || 1;
      const stats = getHandStats(h.id, lv);
      return {
        ...h,
        level: lv,
        curChips: stats.chips,
        curMult: stats.mult,
        played: state.handLevels[h.id]?.played || 0
      };
    }),
    canRerollBoss,
    rerollCost: state.shop ? (state.shop.freeRerolls > 0 ? 0 : state.shop.rerollCost) : 0
  };
}

export {
  constants,
  generateSeedString,
  newRun,
  applyAction,
  startBlind,
  advanceBlindPointer,
  enterShop,
  openBoosterPack,
  previewHand,
  evaluateHand,
  calculateCashOut,
  serializeRun,
  deserializeRun,
  describeJoker,
  getHandStats,
  getConsumableDef,
  validateConsumableUse,
  PVP
};
