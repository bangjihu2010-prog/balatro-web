/**
 * ROYAL FLUSH — Shop Generation, Pricing, Discounts, Rerolls & Purchases
 */
import { BASE_DEFAULTS } from './constants.js';
import { EDITIONS } from './data/enhancements.js';
import { JOKER_MAP } from './data/jokers.js';
import { PACK_DEFS, PACK_MAP } from './data/packs.js';
import { VOUCHER_DEFS, VOUCHER_MAP } from './data/vouchers.js';
import { getConsumableDef, SPECTRAL_DEFS } from './data/consumables.js';
import { pick, pickWeighted, random } from './rng.js';
import { nextUid } from './cards.js';
import { addJoker, getModifiers, removeJoker } from './jokers.js';
import {
  addConsumable, executeConsumableEffect, rollEdition,
  rollRandomJokerId, rollRandomPlanetId, rollRandomTarotId
} from './consumables.js';
import { openBoosterPack } from './packs.js';
import { rollShopHexes } from './pvp-rules.js';

export function applyPriceDiscount(state, rawPrice) {
  let mult = 1;
  if (state.vouchers?.includes('liquidation')) mult = 0.5;
  else if (state.vouchers?.includes('clearance')) mult = 0.75;
  const inflation = state.mode === 'pvp' ? (state.flags?.pvpShopInflationActive || 0) : 0;
  return Math.max(1, Math.floor(rawPrice * mult) + inflation);
}

export function getShopCardSlots(state) {
  let slots = BASE_DEFAULTS.shopCardSlots;
  if (state.vouchers?.includes('overstock')) slots += 1;
  if (state.vouchers?.includes('overstock_plus')) slots += 1;
  return slots;
}

export function getBaseRerollCost(state) {
  let cost = BASE_DEFAULTS.rerollBaseCost;
  if (state.vouchers?.includes('reroll_surplus')) cost -= 2;
  if (state.vouchers?.includes('reroll_glut')) cost -= 2;
  if (state.flags?.pvpRerollTax) cost += state.flags.pvpRerollTax;
  return Math.max(0, cost);
}

function rollStickersForShopJoker(state, jokerId) {
  const def = JOKER_MAP[jokerId];
  const stickers = { eternal: false, perishable: false, rental: false };
  if (state.stakeId >= 4 && def?.eternalOk !== false && random(state, 'sticker_et') < 0.30) {
    stickers.eternal = true;
  } else if (state.stakeId >= 7 && random(state, 'sticker_per') < 0.30) {
    stickers.perishable = true;
  }
  if (state.stakeId >= 8 && random(state, 'sticker_rent') < 0.30) {
    stickers.rental = true;
  }
  return stickers;
}

function generateShopCardItem(state, freeCoupon = false) {
  const weights = [
    { kind: 'joker', weight: 20 },
    { kind: 'tarot', weight: 4 },
    { kind: 'planet', weight: 4 }
  ];
  if (state.deckId === 'ghost') weights.push({ kind: 'spectral', weight: 2 });

  const kind = pickWeighted(state, 'shop_kind', weights).kind;

  if (kind === 'joker') {
    const id = rollRandomJokerId(state, 'shop_joker');
    const def = JOKER_MAP[id];
    const edition = rollEdition(state, 'shop_joker_ed', true);
    const stickers = rollStickersForShopJoker(state, id);
    const extra = edition && EDITIONS[edition] ? EDITIONS[edition].extraCost : 0;
    const rawPrice = stickers.rental ? 1 : (def.cost + extra);
    const price = freeCoupon ? 0 : applyPriceDiscount(state, rawPrice);
    return {
      uid: nextUid(state, 'si'),
      kind: 'joker',
      id,
      edition,
      stickers,
      price,
      sold: false
    };
  }

  if (kind === 'tarot') {
    const id = rollRandomTarotId(state, 'shop_tarot');
    const def = getConsumableDef('tarot', id);
    return {
      uid: nextUid(state, 'si'),
      kind: 'tarot',
      id,
      price: freeCoupon ? 0 : applyPriceDiscount(state, def.cost),
      sold: false
    };
  }

  if (kind === 'planet') {
    const id = rollRandomPlanetId(state, 'shop_planet');
    const def = getConsumableDef('planet', id);
    return {
      uid: nextUid(state, 'si'),
      kind: 'planet',
      id,
      price: freeCoupon ? 0 : applyPriceDiscount(state, def.cost),
      sold: false
    };
  }

  // Ghost deck spectral
  const pool = SPECTRAL_DEFS.filter(s => !s.rare);
  const chosen = pick(state, 'shop_spectral', pool);
  return {
    uid: nextUid(state, 'si'),
    kind: 'spectral',
    id: chosen.id,
    price: freeCoupon ? 0 : applyPriceDiscount(state, chosen.cost),
    sold: false
  };
}

function generateAnteVoucher(state) {
  const owned = new Set(state.vouchers || []);
  const eligible = VOUCHER_DEFS.filter(v => !owned.has(v.id) && (!v.req || owned.has(v.req)));
  if (eligible.length === 0) return null;
  const chosen = pick(state, 'voucher', eligible);
  return {
    uid: nextUid(state, 'sv'),
    kind: 'voucher',
    id: chosen.id,
    price: applyPriceDiscount(state, chosen.cost),
    sold: false
  };
}

export function enterShop(state, events = []) {
  // Activate pending PvP inflation_curse surcharge for this shop visit
  if (state.mode === 'pvp') {
    if (!state.flags) state.flags = {};
    state.flags.pvpShopInflationActive = state.flags.pvpShopInflationNext || 0;
    state.flags.pvpShopInflationNext = 0;
    if (state.flags.pvpShopInflationActive > 0) {
      events.push({ t: 'bossTrigger', bossId: 'inflation_curse', text: `상대 증강 [인플레이션]: 상점 가격 +$${state.flags.pvpShopInflationActive}!` });
    }
  }

  // Check deferred shop tags
  let freeCoupon = false;
  let d6FreeReroll = false;
  const remainingTags = [];
  for (const tag of state.tags || []) {
    if (tag === 'coupon') {
      freeCoupon = true;
      events.push({ t: 'tagTriggered', tagId: 'coupon', text: '상점 초기 상품 무료!' });
    } else if (tag === 'free_reroll') {
      d6FreeReroll = true;
      events.push({ t: 'tagTriggered', tagId: 'free_reroll', text: '리롤 $0 시작!' });
    } else {
      remainingTags.push(tag);
    }
  }
  state.tags = remainingTags;

  const slotCount = getShopCardSlots(state);
  const items = [];
  for (let i = 0; i < slotCount; i++) {
    items.push(generateShopCardItem(state, freeCoupon));
  }

  // Voucher persists across shops within the same Ante until bought or Ante advances
  if (!state.anteVoucher || state.anteVoucherAnte !== state.ante) {
    state.anteVoucher = generateAnteVoucher(state);
    state.anteVoucherAnte = state.ante;
  }
  const vouchers = state.anteVoucher && !state.anteVoucher.sold
    ? [{ ...state.anteVoucher, price: applyPriceDiscount(state, VOUCHER_MAP[state.anteVoucher.id].cost) }]
    : [];

  // 2 Booster Packs
  const packs = [];
  const usedPacks = new Set();
  for (let i = 0; i < BASE_DEFAULTS.shopPackSlots; i++) {
    let p = pickWeighted(state, 'shop_pack', PACK_DEFS, x => x.weight);
    for (let t = 0; t < 6 && usedPacks.has(p.id); t++) {
      p = pickWeighted(state, 'shop_pack', PACK_DEFS, x => x.weight);
    }
    usedPacks.add(p.id);
    packs.push({
      uid: nextUid(state, 'sp'),
      kind: 'pack',
      id: p.id,
      price: freeCoupon ? 0 : applyPriceDiscount(state, p.cost),
      sold: false
    });
  }

  const mods = getModifiers(state);
  state.shop = {
    items,
    vouchers,
    packs,
    hexes: state.mode === 'pvp' ? rollShopHexes(state, 3) : [],
    rerollCost: d6FreeReroll ? 0 : getBaseRerollCost(state),
    freeRerolls: mods.freeRerolls || 0
  };
  state.phase = 'shop';
  events.push({ t: 'shopRefresh' });
}

export function rerollShop(state, events = []) {
  if (state.phase !== 'shop' || !state.shop) return 'BAD_PHASE';
  const isFree = (state.shop.freeRerolls || 0) > 0;
  const cost = isFree ? 0 : state.shop.rerollCost;
  if (state.money < cost) return 'NOT_ENOUGH_MONEY';

  if (isFree) {
    state.shop.freeRerolls -= 1;
  } else {
    state.money -= cost;
    state.shop.rerollCost += 1;
    events.push({ t: 'money', amount: -cost, total: state.money, src: { kind: 'shop', id: 'reroll' } });
  }
  state.stats.rerolls = (state.stats.rerolls || 0) + 1;

  const slotCount = getShopCardSlots(state);
  const items = [];
  for (let i = 0; i < slotCount; i++) {
    items.push(generateShopCardItem(state, false));
  }
  state.shop.items = items;
  if (state.mode === 'pvp' && !state.flags?.pvpHexSentThisShop) {
    state.shop.hexes = rollShopHexes(state, 3);
  }
  events.push({ t: 'shopRefresh' });
  return null;
}

export function buyShopItem(state, uid, { use = false, targets = [] } = {}, events = []) {
  if (state.phase !== 'shop' || !state.shop) return 'BAD_PHASE';

  const allLists = [state.shop.items, state.shop.vouchers, state.shop.packs];
  let item = null;
  for (const list of allLists) {
    const found = list.find(x => x.uid === uid && !x.sold);
    if (found) { item = found; break; }
  }
  if (!item) return 'ITEM_NOT_FOUND';

  // PvP Black Market augment: next joker purchase free
  let effectivePrice = item.price;
  let usedBlackMarket = false;
  if (item.kind === 'joker' && state.flags?.pvpFreeJoker) {
    effectivePrice = 0;
    usedBlackMarket = true;
  }

  if (state.money < effectivePrice) return 'NOT_ENOUGH_MONEY';

  if (item.kind === 'joker') {
    const added = addJoker(state, item.id, { edition: item.edition, stickers: item.stickers }, events);
    if (!added) return 'NO_SLOT';
    if (usedBlackMarket) {
      state.flags.pvpFreeJoker = false;
      events.push({ t: 'message', text: '블랙마켓 효과로 조커 무료 구매!', tone: 'info' });
    }
  } else if (item.kind === 'tarot' || item.kind === 'planet' || item.kind === 'spectral') {
    if (use) {
      const err = executeConsumableEffect(state, item.kind, item.id, targets, events);
      if (err) return err;
    } else {
      const added = addConsumable(state, item.kind, item.id, null, events);
      if (!added) return 'NO_SLOT';
    }
  } else if (item.kind === 'voucher') {
    if (!state.vouchers.includes(item.id)) {
      state.vouchers.push(item.id);
      if (state.anteVoucher && state.anteVoucher.id === item.id) state.anteVoucher.sold = true;
      // Overstock immediately adds a new slot in the current shop
      if (item.id === 'overstock' || item.id === 'overstock_plus') {
        state.shop.items.push(generateShopCardItem(state, false));
      }
      if (item.id === 'reroll_surplus' || item.id === 'reroll_glut') {
        state.shop.rerollCost = Math.max(0, state.shop.rerollCost - 2);
      }
      events.push({ t: 'message', text: `바우처 획득: ${VOUCHER_MAP[item.id]?.name}`, tone: 'info' });
    }
  } else if (item.kind === 'pack') {
    if (effectivePrice > 0) {
      state.money -= effectivePrice;
      events.push({ t: 'money', amount: -effectivePrice, total: state.money, src: { kind: 'shop', id: item.id } });
    }
    item.sold = true;
    state.stats.cardsPurchased = (state.stats.cardsPurchased || 0) + 1;
    return openBoosterPack(state, item.id, events);
  }

  if (effectivePrice > 0) {
    state.money -= effectivePrice;
    events.push({ t: 'money', amount: -effectivePrice, total: state.money, src: { kind: 'shop', id: item.id } });
  }
  item.sold = true;
  state.stats.cardsPurchased = (state.stats.cardsPurchased || 0) + 1;
  return null;
}

export function sellJokerByUid(state, uid, events = []) {
  const j = state.jokers.find(x => x.uid === uid);
  if (!j) return 'NOT_FOUND';
  if (j.stickers?.eternal) return 'ETERNAL_CANNOT_SELL';

  const val = j.sellValue || 1;
  const wasLuchador = j.id === 'luchador';
  removeJoker(state, uid, 'sold', events);

  state.money += val;
  events.push({ t: 'money', amount: val, total: state.money, src: { kind: 'joker', id: uid } });

  // Boss: Verdant Leaf clears debuffs once a joker is sold
  if (state.phase === 'playing' && state.blinds?.[state.blindIndex]?.bossId === 'verdant_leaf' && !state.bossState.leafCleared) {
    state.bossState.leafCleared = true;
    events.push({ t: 'bossTrigger', bossId: 'verdant_leaf', text: '조커 판매 — 모든 디버프 해제!' });
  }

  // Luchador disables active Boss Blind
  if (wasLuchador && state.phase === 'playing' && state.blinds?.[state.blindIndex]?.type === 'boss') {
    state.bossState.disabled = true;
    for (const jj of state.jokers) { jj.disabled = false; jj.faceDown = false; }
    events.push({ t: 'message', text: '루차도르! 보스 블라인드 능력 무효화!', tone: 'info' });
  }
  return null;
}

export function sellConsumableByUid(state, uid, events = []) {
  const idx = state.consumables.findIndex(c => c.uid === uid);
  if (idx === -1) return 'NOT_FOUND';
  const con = state.consumables[idx];
  const def = getConsumableDef(con.kind, con.id);
  const val = Math.max(1, Math.floor((def?.cost || 3) / 2));
  state.consumables.splice(idx, 1);
  state.money += val;
  events.push({ t: 'consumableUsed', uid, reason: 'sold' });
  events.push({ t: 'money', amount: val, total: state.money, src: { kind: 'consumable', id: uid } });
  return null;
}
