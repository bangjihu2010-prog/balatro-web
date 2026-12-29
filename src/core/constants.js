/**
 * ROYAL FLUSH — Core Constants & Enums
 * Pure, DOM-free module shared between browser singleplayer and Cloud Functions PvP.
 */

export const SAVE_VERSION = 9;
export const LEGACY_SAVE_KEY_DO_NOT_TOUCH = 'balatro_web_v8_save';
export const SAVE_KEY = 'balatro_goat_v9_save';
export const PROFILE_KEY = 'balatro_goat_v9_profile';
export const OPTIONS_KEY = 'balatro_goat_v9_options';
export const PVP_SESSION_KEY = 'balatro_goat_pvp_session';

export const SUITS = ['S', 'H', 'C', 'D'];
export const SUIT_ORDER = { S: 0, H: 1, C: 2, D: 3 };
export const SUIT_SYMBOL = { S: '♠', H: '♥', C: '♣', D: '♦' };
export const SUIT_NAME_KO = { S: '스페이드', H: '하트', C: '클럽', D: '다이아몬드' };
export const SUIT_COLOR_GROUP = { S: 'dark', C: 'dark', H: 'light', D: 'light' };

export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
export const RANK_LABEL = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A'
};

export const RANK_CHIPS = {
  2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10,
  11: 10, 12: 10, 13: 10, 14: 11
};

export const RARITIES = {
  common:    { id: 'common',    name: '일반', color: '#3d8bfd', weight: 70 },
  uncommon:  { id: 'uncommon',  name: '고급', color: '#2fbf71', weight: 25 },
  rare:      { id: 'rare',      name: '희귀', color: '#ff4d5e', weight: 5  },
  legendary: { id: 'legendary', name: '전설', color: '#c86bff', weight: 0  }
};

export const BASE_DEFAULTS = {
  hands: 4,
  discards: 3,
  handSize: 8,
  jokerSlots: 5,
  consumableSlots: 2,
  money: 4,
  shopCardSlots: 2,
  shopPackSlots: 2,
  shopVoucherSlots: 1,
  rerollBaseCost: 5,
  interestCap: 5,
  maxSelect: 5
};

export const ANTE_BASE_TARGETS = {
  normal: [0, 300, 800, 2000, 5000, 11000, 20000, 35000, 50000],
  green:  [0, 300, 900, 2600, 8000, 20000, 36000, 60000, 100000],
  purple: [0, 300, 1000, 3200, 9000, 25000, 60000, 110000, 200000]
};

export const BLIND_MULTIPLIERS = {
  small: 1.0,
  big: 1.5,
  boss: 2.0
};

export const BLIND_REWARDS = {
  small: 3,
  big: 4,
  boss: 5
};
