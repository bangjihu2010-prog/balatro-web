/**
 * ROYAL FLUSH — Pure 1v1 PvP Rules, 14 Augments, 8 Tactical Hexes & Showdown Resolution
 * Shared identically by Cloud Functions (`functions/core/pvp-rules.js`), Spark Direct RTDB,
 * and AI Sparring mode.
 */
import { JOKER_MAP } from './data/jokers.js';
import { pick, random, shuffle } from './rng.js';
import { addJoker, removeJoker } from './jokers.js';
import { rollRandomJokerId } from './consumables.js';
import { openBoosterPack } from './packs.js';

export const AUGMENT_ANTES = [1, 2, 3, 4, 5, 6, 7, 8];
export const PVP_MAX_HP = 100;
export const RAISE_COST = 3;
export const RAISE_POT_BONUS = 5;
export const RAISE_MULTS = [1, 1.5, 2];
export const SHOWDOWN_WIN_BONUS = 3;
export const GOLD_BOUNTY_BONUS = 12;
export const BLOOD_BET_WIN_DMG = 6;
export const BLOOD_BET_LOSE_DMG = 4;

export function createRoundStakes() {
  return { level: 0, mult: 1, pot: 0, raisedBy: [] };
}

/**
 * Triggers an Augment Draft frequently so real 1v1 matches enjoy 3–5 drafts:
 *   - Opening Draft right after Ante 1 Small Blind (R1 -> R2 shop)
 *   - Every Boss Blind clear (entering Ante 2, 3, 4, 5, 6, 7, 8)
 */
export function shouldTriggerAugment(prevAnte, prevBlindIndex, nextAnte) {
  if (Number(prevAnte) === 1 && Number(prevBlindIndex) === 0) return true;
  if (Number(prevBlindIndex) === 2 && Number(nextAnte) >= 2 && Number(nextAnte) <= 8) return true;
  return false;
}

export const HEX_DEFS = [
  {
    id: 'phantom_tax',
    name: '유령 팁',
    cost: 4,
    icon: '👻',
    target: 'opponent',
    color: '#818cf8',
    desc: '상대 다음 라운드 첫 핸드 {C:chips}칩 -20%{/}'
  },
  {
    id: 'flipped_draw',
    name: '암흑 딜링',
    cost: 4,
    icon: '🌑',
    target: 'opponent',
    color: '#64748b',
    desc: '상대 다음 라운드 첫 손패 {C:attention}2장 뒤집힘{/}'
  },
  {
    id: 'lead_weight',
    name: '납 추',
    cost: 5,
    icon: '⚓',
    target: 'opponent',
    color: '#f97316',
    desc: '상대 다음 라운드 {C:mult}버리기 -1회{/} (최소 1)'
  },
  {
    id: 'tax_audit',
    name: '세무 조사',
    cost: 4,
    icon: '🧾',
    target: 'opponent',
    color: '#fb7185',
    desc: '상대 다음 라운드 핸드마다 {C:money}-$1{/} 차감'
  },
  {
    id: 'rust_joker',
    name: '조커 녹슬기',
    cost: 5,
    icon: '🧲',
    target: 'opponent',
    color: '#ea580c',
    desc: '상대 다음 라운드 무작위 조커 {C:attention}1장 비활성화{/}'
  },
  {
    id: 'frozen_hand',
    name: '동결 손패',
    cost: 5,
    icon: '❄️',
    target: 'opponent',
    color: '#38bdf8',
    desc: '상대 다음 라운드 {C:chips}손패 크기 -1장{/}'
  },
  {
    id: 'gold_bounty',
    name: '현상금 지명',
    cost: 4,
    icon: '👑',
    target: 'self',
    color: '#f2c14e',
    desc: '다음 쇼다운 승리 시 추가 상금 {C:money}+$12{/}'
  },
  {
    id: 'blood_bet',
    name: '혈투 서약',
    cost: 3,
    icon: '🩸',
    target: 'self',
    color: '#ef4444',
    desc: '승리 시 추가 피해 {C:mult}+6 DMG{/} (패배 시 내 피해 +4)'
  }
];

export const HEX_MAP = Object.fromEntries(HEX_DEFS.map(h => [h.id, h]));

export const AUGMENT_DEFS = [
  // ── Attack (6) — All blocked & refunded +$10 by Insurance Cert ──
  {
    id: 'glass_hammer',
    name: '유리 망치',
    kind: 'attack',
    icon: '🔨',
    color: '#ef4444',
    desc: '{C:attention}25% 확률{/}로 상대의 무작위 일반 조커 1장 파괴'
  },
  {
    id: 'amber_shard',
    name: '호박색 파편',
    kind: 'attack',
    icon: '🟠',
    color: '#f59e0b',
    desc: '다음 라운드 동안 상대 조커 최대 {C:attention}2장{/} 비활성화'
  },
  {
    id: 'reroll_tax',
    name: '리롤 세금',
    kind: 'attack',
    icon: '💸',
    color: '#fb7185',
    desc: '상대의 상점 리롤 비용 영구 {C:money}+$3{/} 증가'
  },
  {
    id: 'hand_shackle',
    name: '족쇄 딜링',
    kind: 'attack',
    icon: '⛓️',
    color: '#94a3b8',
    desc: '다음 라운드 동안 상대의 {C:attention}손패 크기 -1장{/}'
  },
  {
    id: 'inflation_curse',
    name: '인플레이션',
    kind: 'attack',
    icon: '📈',
    color: '#f97316',
    desc: '상대의 상점 상품 가격 {C:money}+$2{/} 인상 (이번 상점)'
  },
  {
    id: 'mult_drain',
    name: '배수 착취',
    kind: 'attack',
    icon: '🩸',
    color: '#e11d48',
    desc: '다음 라운드 상대 모든 족보 기본 {C:mult}배수 -2{/} (최소 1)'
  },

  // ── Economy (6) ──
  {
    id: 'golden_supply',
    name: '황금 보급품',
    kind: 'economy',
    icon: '📦',
    color: '#f2c14e',
    desc: '메가 스탠다드 팩 1개 + {C:money}+$8{/} 즉시 지급'
  },
  {
    id: 'joker_lottery',
    name: '조커 복권',
    kind: 'economy',
    icon: '🎟️',
    color: '#34d399',
    desc: '무작위 조커 1장 즉시 획득 (만석 시 {C:money}+$8{/})'
  },
  {
    id: 'black_market',
    name: '블랙마켓',
    kind: 'economy',
    icon: '🕶️',
    color: '#a78bfa',
    desc: '다음 상점 조커 구매 {C:attention}1회 무료{/}'
  },
  {
    id: 'vip_interest',
    name: 'VIP 복리 계좌',
    kind: 'economy',
    icon: '🏦',
    color: '#eab308',
    desc: '즉시 {C:money}+$8{/} 지급 + 이자 상한 영구 {C:money}+$5{/}'
  },
  {
    id: 'foil_foundry',
    name: '호일 주조소',
    kind: 'economy',
    icon: '✨',
    color: '#c084fc',
    desc: '보유 조커 1장에 랜덤 에디션 부여 (없으면 {C:money}+$10{/})'
  },
  {
    id: 'tarot_vault',
    name: '타로 비밀금고',
    kind: 'economy',
    icon: '🔮',
    color: '#a855f7',
    desc: '메가 아르카나 팩 1개 + {C:money}+$5{/} 즉시 지급'
  },

  // ── Defense (2) ──
  {
    id: 'insurance_cert',
    name: '보험 증서',
    kind: 'defense',
    icon: '🛡️',
    color: '#38bdf8',
    desc: '상대의 공격 증강 {C:attention}1회 차단{/} + {C:money}+$10{/} 환급'
  },
  {
    id: 'medic_kit',
    name: '긴급 수혈',
    kind: 'defense',
    icon: '❤️‍🩹',
    color: '#22c55e',
    desc: '체력(HP) {C:attention}+18 회복{/} + 다음 라운드 핸드 {C:chips}+1회{/}'
  }
];

export const AUGMENT_MAP = Object.fromEntries(AUGMENT_DEFS.map(a => [a.id, a]));

export const SHOP_HEX_COUNT = 3;

export function rollShopHexes(state, count = SHOP_HEX_COUNT) {
  const n = Math.min(HEX_DEFS.length, Math.max(1, Number(count) || SHOP_HEX_COUNT));
  const stateLike = state?.rng
    ? state
    : { rng: { seed: `HEX_${Date.now()}`, baseHash: 1337, streams: {} } };
  const shuffled = shuffle(stateLike, 'pvp_shop_hex', HEX_DEFS);
  return shuffled.slice(0, n).map(h => h.id);
}

export function rollAugmentChoices(ante, alreadyPickedIds = [], rngContainer = null) {
  if (!AUGMENT_ANTES.includes(Number(ante))) return [];
  const used = new Set(Array.isArray(alreadyPickedIds) ? alreadyPickedIds : []);
  const pool = AUGMENT_DEFS.filter(a => !used.has(a.id));
  const stateLike = rngContainer?.rng
    ? rngContainer
    : { rng: rngContainer || { seed: `AUG_${ante}`, baseHash: ante * 2654435761 >>> 0, streams: {} } };
  const shuffled = shuffle(stateLike, `pvp_augment_${ante}`, pool);
  return shuffled.slice(0, Math.min(3, shuffled.length)).map(a => a.id);
}

export function ensurePvpFlags(state) {
  if (!state.flags) state.flags = {};
  if (!Array.isArray(state.flags.pvpPickedAugments)) state.flags.pvpPickedAugments = [];
  if (!Array.isArray(state.flags.pvpDisabledJokers)) state.flags.pvpDisabledJokers = [];
  if (typeof state.flags.pvpRerollTax !== 'number') state.flags.pvpRerollTax = 0;
  if (typeof state.flags.pvpInsurance !== 'number') state.flags.pvpInsurance = 0;
  if (typeof state.flags.pvpFreeJoker !== 'boolean') state.flags.pvpFreeJoker = false;
  if (!Array.isArray(state.flags.pvpPendingPacks)) state.flags.pvpPendingPacks = [];
  if (!Array.isArray(state.flags.pvpIncomingHexes)) state.flags.pvpIncomingHexes = [];
  if (!Array.isArray(state.flags.pvpActiveHexes)) state.flags.pvpActiveHexes = [];
  if (typeof state.flags.pvpPhantomTaxActive !== 'boolean') state.flags.pvpPhantomTaxActive = false;
  if (typeof state.flags.pvpHexSentThisShop !== 'boolean') state.flags.pvpHexSentThisShop = false;
  if (typeof state.flags.pvpSelfBounty !== 'boolean') state.flags.pvpSelfBounty = false;
  if (typeof state.flags.pvpSelfBloodBet !== 'boolean') state.flags.pvpSelfBloodBet = false;
  if (typeof state.flags.pvpInterestCapBonus !== 'number') state.flags.pvpInterestCapBonus = 0;
  if (typeof state.flags.pvpExtraHandsNext !== 'number') state.flags.pvpExtraHandsNext = 0;
  if (typeof state.flags.pvpHandSizePenaltyNext !== 'number') state.flags.pvpHandSizePenaltyNext = 0;
  if (typeof state.flags.pvpHandSizePenaltyActive !== 'number') state.flags.pvpHandSizePenaltyActive = 0;
  if (typeof state.flags.pvpMultDrainNext !== 'number') state.flags.pvpMultDrainNext = 0;
  if (typeof state.flags.pvpMultDrainActive !== 'number') state.flags.pvpMultDrainActive = 0;
  if (typeof state.flags.pvpShopInflationNext !== 'number') state.flags.pvpShopInflationNext = 0;
  if (typeof state.flags.pvpShopInflationActive !== 'number') state.flags.pvpShopInflationActive = 0;
}

/**
 * High-Roller Raise: spend $3 during playing phase to escalate showdown damage mult and pot bonus.
 */
export function applyRaise(actorInput, roundStakesInput, actorUid) {
  const actor = structuredClone(actorInput);
  const stakes = structuredClone(roundStakesInput || createRoundStakes());
  if (!Array.isArray(stakes.raisedBy)) stakes.raisedBy = [];
  if (actor.phase !== 'playing') {
    return { ok: false, error: 'BAD_PHASE', actor, roundStakes: stakes, events: [] };
  }
  if (stakes.raisedBy.includes(actorUid)) {
    return { ok: false, error: 'ALREADY_RAISED', actor, roundStakes: stakes, events: [] };
  }
  if ((stakes.level || 0) >= 2) {
    return { ok: false, error: 'MAX_RAISE_REACHED', actor, roundStakes: stakes, events: [] };
  }
  if ((actor.money || 0) < RAISE_COST) {
    return { ok: false, error: 'NOT_ENOUGH_MONEY', actor, roundStakes: stakes, events: [] };
  }

  actor.money -= RAISE_COST;
  stakes.level = Math.min(2, (stakes.level || 0) + 1);
  stakes.mult = RAISE_MULTS[stakes.level];
  stakes.pot = (stakes.pot || 0) + RAISE_POT_BONUS;
  stakes.raisedBy.push(actorUid);

  const events = [
    { t: 'money', amount: -RAISE_COST, total: actor.money, src: { kind: 'pvp', id: 'raise' } },
    { t: 'message', text: `하이 롤러 레이즈! 판돈 ×${stakes.mult} (+$${stakes.pot})`, tone: 'info' }
  ];
  return { ok: true, actor, roundStakes: stakes, events };
}

/**
 * Tactical Hexes (1 per shop visit): sabotage opponent's next blind or arm self bounty/blood bet.
 */
export function applyBuyHex(actorInput, opponentInput, hexId) {
  const actor = structuredClone(actorInput);
  const opponent = structuredClone(opponentInput);
  ensurePvpFlags(actor);
  ensurePvpFlags(opponent);

  if (actor.phase !== 'shop') {
    return { ok: false, error: 'BAD_PHASE', actor, opponent, events: [] };
  }
  if (actor.pvp?.augmentPending) {
    return { ok: false, error: 'AUGMENT_REQUIRED', actor, opponent, events: [] };
  }
  if (actor.flags.pvpHexSentThisShop) {
    return { ok: false, error: 'HEX_ALREADY_SENT', actor, opponent, events: [] };
  }
  const def = HEX_MAP[hexId];
  if (!def) {
    return { ok: false, error: 'INVALID_HEX', actor, opponent, events: [] };
  }
  if (Array.isArray(actor.shop?.hexes) && actor.shop.hexes.length > 0 && !actor.shop.hexes.includes(hexId)) {
    return { ok: false, error: 'HEX_NOT_OFFERED', actor, opponent, events: [] };
  }
  if ((actor.money || 0) < def.cost) {
    return { ok: false, error: 'NOT_ENOUGH_MONEY', actor, opponent, events: [] };
  }

  actor.money -= def.cost;
  actor.flags.pvpHexSentThisShop = true;

  if (hexId === 'gold_bounty') {
    actor.flags.pvpSelfBounty = true;
  } else if (hexId === 'blood_bet') {
    actor.flags.pvpSelfBloodBet = true;
  } else if (!opponent.flags.pvpIncomingHexes.includes(hexId)) {
    opponent.flags.pvpIncomingHexes.push(hexId);
  }

  const msg = hexId === 'gold_bounty'
    ? `현상금 지명 발동! 다음 승리 시 +$${GOLD_BOUNTY_BONUS}!`
    : hexId === 'blood_bet'
      ? `혈투 서약 발동! 다음 쇼다운 승리 시 +${BLOOD_BET_WIN_DMG} DMG!`
      : `전술 방해 [${def.name}] 전송 완료!`;

  const events = [
    { t: 'money', amount: -def.cost, total: actor.money, src: { kind: 'pvp_hex', id: hexId } },
    { t: 'message', text: msg, tone: 'info' }
  ];
  return { ok: true, actor, opponent, hexId, events };
}

export function applyShopInflationImmediate(targetState, amount = 2) {
  if (!targetState?.shop) return;
  for (const item of targetState.shop.items || []) {
    if (!item.sold) item.price = (item.price || 1) + amount;
  }
  for (const pack of targetState.shop.packs || []) {
    if (!pack.sold) pack.price = (pack.price || 1) + amount;
  }
  for (const v of targetState.shop.vouchers || []) {
    if (!v.sold) v.price = (v.price || 1) + amount;
  }
}

/**
 * Purely clones actor and opponent states and applies an augment.
 */
export function applyAugment(actorInput, opponentInput, augmentId) {
  const actor = structuredClone(actorInput);
  const opponent = structuredClone(opponentInput);
  ensurePvpFlags(actor);
  ensurePvpFlags(opponent);

  const def = AUGMENT_MAP[augmentId];
  if (!def) {
    return { ok: false, error: 'INVALID_AUGMENT', actor, opponent, events: [] };
  }
  if (actor.flags.pvpPickedAugments.includes(augmentId)) {
    return { ok: false, error: 'DUPLICATE_AUGMENT', actor, opponent, events: [] };
  }
  actor.flags.pvpPickedAugments.push(augmentId);

  const events = [{ t: 'augmentPicked', augmentId, name: def.name, kind: def.kind }];

  // Insurance certificate blocks attack augments + refunds $10 to defender
  if (def.kind === 'attack' && opponent.flags.pvpInsurance > 0) {
    opponent.flags.pvpInsurance -= 1;
    opponent.money = (opponent.money || 0) + 10;
    events.push({ t: 'insuranceBlocked', augmentId, refund: 10 });
    return { ok: true, blocked: true, augmentId, actor, opponent, events };
  }

  if (augmentId === 'glass_hammer') {
    const roll = random(actor, 'pvp_glass_hammer');
    const candidates = (opponent.jokers || []).filter(j => {
      const jd = JOKER_MAP[j.id];
      return jd && jd.rarity === 'common' && !j.stickers?.eternal;
    });
    if (roll < 0.25 && candidates.length > 0) {
      const victim = pick(actor, 'pvp_glass_hammer_pick', candidates);
      removeJoker(opponent, victim.uid, 'destroyed', events);
      events.push({ t: 'glassHammerHit', destroyedUid: victim.uid, destroyedId: victim.id });
    } else {
      events.push({ t: 'glassHammerMiss', noTargets: candidates.length === 0 });
    }
  } else if (augmentId === 'amber_shard') {
    const active = (opponent.jokers || []).filter(j => !j.disabled && !opponent.flags.pvpDisabledJokers.includes(j.uid));
    const chosen = shuffle(actor, 'pvp_amber', active).slice(0, 2);
    for (const j of chosen) {
      opponent.flags.pvpDisabledJokers.push(j.uid);
      j.disabled = true;
    }
    events.push({ t: 'amberShardApplied', count: chosen.length, uids: chosen.map(j => j.uid) });
  } else if (augmentId === 'reroll_tax') {
    opponent.flags.pvpRerollTax += 3;
    if (opponent.shop) {
      opponent.shop.rerollCost = (opponent.shop.rerollCost || 0) + 3;
    }
    events.push({ t: 'rerollTaxApplied', amount: 3, totalTax: opponent.flags.pvpRerollTax });
  } else if (augmentId === 'hand_shackle') {
    opponent.flags.pvpHandSizePenaltyNext += 1;
    events.push({ t: 'handShackleApplied', amount: 1 });
  } else if (augmentId === 'inflation_curse') {
    if (opponent.phase === 'shop' && opponent.shop) {
      opponent.flags.pvpShopInflationActive = (opponent.flags.pvpShopInflationActive || 0) + 2;
      applyShopInflationImmediate(opponent, 2);
    } else {
      opponent.flags.pvpShopInflationNext += 2;
    }
    events.push({ t: 'inflationCurseApplied', amount: 2 });
  } else if (augmentId === 'mult_drain') {
    opponent.flags.pvpMultDrainNext += 2;
    events.push({ t: 'multDrainApplied', amount: 2 });
  } else if (augmentId === 'golden_supply') {
    actor.money = (actor.money || 0) + 8;
    events.push({ t: 'money', amount: 8, total: actor.money, src: { kind: 'augment', id: augmentId } });
    if (actor.phase === 'blindSelect' || actor.phase === 'shop') {
      openBoosterPack(actor, 'mega_standard', events);
    } else {
      actor.flags.pvpPendingPacks.push('mega_standard');
    }
    events.push({ t: 'packGranted', packId: 'mega_standard' });
  } else if (augmentId === 'joker_lottery') {
    const jid = rollRandomJokerId(actor, 'pvp_joker_lottery');
    const added = addJoker(actor, jid, {}, events);
    if (!added) {
      actor.money = (actor.money || 0) + 8;
      events.push({ t: 'message', text: '조커 슬롯이 가득 차 보상금 +$8 지급', tone: 'warn' });
      events.push({ t: 'money', amount: 8, total: actor.money, src: { kind: 'augment', id: augmentId } });
    }
  } else if (augmentId === 'black_market') {
    actor.flags.pvpFreeJoker = true;
    events.push({ t: 'blackMarketArmed' });
  } else if (augmentId === 'vip_interest') {
    actor.money = (actor.money || 0) + 8;
    actor.flags.pvpInterestCapBonus += 5;
    events.push({ t: 'money', amount: 8, total: actor.money, src: { kind: 'augment', id: augmentId } });
    events.push({ t: 'message', text: '🏦 VIP 복리 계좌: +$8 & 이자 상한 +$5!', tone: 'info' });
  } else if (augmentId === 'foil_foundry') {
    const eligible = (actor.jokers || []).filter(j => !j.edition);
    if (eligible.length > 0) {
      const target = pick(actor, 'pvp_foil_foundry_joker', eligible);
      const r = random(actor, 'pvp_foil_foundry_ed');
      const ed = r < 0.15 ? 'polychrome' : r < 0.50 ? 'holo' : 'foil';
      target.edition = ed;
      const edLabel = ed === 'polychrome' ? '폴리크롬' : ed === 'holo' ? '홀로그래픽' : '포일';
      events.push({ t: 'jokerChanged', uid: target.uid, edition: ed });
      events.push({ t: 'message', text: `✨ ${JOKER_MAP[target.id]?.name || '조커'}에 ${edLabel} 에디션 부여!`, tone: 'info' });
    } else {
      actor.money = (actor.money || 0) + 10;
      events.push({ t: 'money', amount: 10, total: actor.money, src: { kind: 'augment', id: augmentId } });
      events.push({ t: 'message', text: '✨ 적용 대상 조커 없음 — 보상금 +$10 지급!', tone: 'info' });
    }
  } else if (augmentId === 'tarot_vault') {
    actor.money = (actor.money || 0) + 5;
    events.push({ t: 'money', amount: 5, total: actor.money, src: { kind: 'augment', id: augmentId } });
    if (actor.phase === 'blindSelect' || actor.phase === 'shop') {
      openBoosterPack(actor, 'mega_arcana', events);
    } else {
      actor.flags.pvpPendingPacks.push('mega_arcana');
    }
    events.push({ t: 'packGranted', packId: 'mega_arcana' });
  } else if (augmentId === 'insurance_cert') {
    actor.flags.pvpInsurance += 1;
    events.push({ t: 'insuranceArmed', charges: actor.flags.pvpInsurance });
  } else if (augmentId === 'medic_kit') {
    if (!actor.pvp) actor.pvp = { hp: PVP_MAX_HP };
    const before = typeof actor.pvp.hp === 'number' ? actor.pvp.hp : PVP_MAX_HP;
    actor.pvp.hp = Math.min(PVP_MAX_HP, before + 18);
    actor.flags.pvpExtraHandsNext += 1;
    events.push({ t: 'message', text: `❤️‍🩹 긴급 수혈: HP +${actor.pvp.hp - before} & 다음 라운드 핸드 +1!`, tone: 'info' });
  }

  return { ok: true, blocked: false, augmentId, actor, opponent, events };
}

/**
 * Compares two players' final round scores and calculates HP damage.
 * playerA / playerB: { uid, hp, roundScore, target }
 */
export function resolveShowdown(playerA, playerB, ante = 1, blindIndex = 0, opts = {}) {
  const scoreA = Math.max(0, Number(playerA.roundScore) || 0);
  const scoreB = Math.max(0, Number(playerB.roundScore) || 0);
  const hpA = typeof playerA.hp === 'number' ? playerA.hp : PVP_MAX_HP;
  const hpB = typeof playerB.hp === 'number' ? playerB.hp : PVP_MAX_HP;
  const blindType = blindIndex === 2 ? 'boss' : blindIndex === 1 ? 'big' : 'small';
  const stakesMult = Math.max(1, Number(opts?.stakesMult) || 1);
  const bloodBetA = Boolean(opts?.bloodBetA);
  const bloodBetB = Boolean(opts?.bloodBetB);

  const base = blindType === 'boss'
    ? (10 + 4 * ante)
    : blindType === 'big'
      ? (6 + 3 * ante)
      : (4 + 2 * ante);

  let roundWinnerUid = null;
  let loserUid = null;
  let damage = 0;
  let bloodBetBonus = 0;
  let missedTarget = false;
  let ratioMult = 1;
  let newHpA = hpA;
  let newHpB = hpB;

  if (scoreA !== scoreB) {
    const aWon = scoreA > scoreB;
    const winScore = aWon ? scoreA : scoreB;
    const loseScore = Math.max(1, aWon ? scoreB : scoreA);
    const loser = aWon ? playerB : playerA;
    roundWinnerUid = aWon ? playerA.uid : playerB.uid;
    loserUid = loser.uid;

    ratioMult = Math.min(2.5, Math.max(1, 1 + Math.log10(winScore / loseScore)));
    missedTarget = typeof loser.target === 'number' && loser.target > 0 && (aWon ? scoreB : scoreA) < loser.target;
    damage = Math.max(1, Math.round(base * ratioMult * (missedTarget ? 1.25 : 1) * stakesMult));

    const winnerHasBloodBet = aWon ? bloodBetA : bloodBetB;
    const loserHasBloodBet = aWon ? bloodBetB : bloodBetA;
    if (winnerHasBloodBet) bloodBetBonus += BLOOD_BET_WIN_DMG;
    if (loserHasBloodBet) bloodBetBonus += BLOOD_BET_LOSE_DMG;
    damage += bloodBetBonus;

    if (aWon) newHpB = Math.max(0, hpB - damage);
    else newHpA = Math.max(0, hpA - damage);
  }

  let matchOver = false;
  let matchWinnerUid = null;
  let endReason = null;

  if (newHpA <= 0 && newHpB <= 0) {
    matchOver = true;
    endReason = 'double_ko';
  } else if (newHpA <= 0) {
    matchOver = true;
    matchWinnerUid = playerB.uid;
    endReason = 'ko';
  } else if (newHpB <= 0) {
    matchOver = true;
    matchWinnerUid = playerA.uid;
    endReason = 'ko';
  } else if (ante >= 8 && blindIndex === 2) {
    if (newHpA !== newHpB) {
      matchOver = true;
      matchWinnerUid = newHpA > newHpB ? playerA.uid : playerB.uid;
      endReason = 'ante8_hp';
    }
  }

  return {
    ante,
    blindIndex,
    blindType,
    scoreA,
    scoreB,
    roundWinnerUid,
    loserUid,
    damage,
    bloodBetBonus,
    base,
    ratioMult,
    stakesMult,
    missedTarget,
    winBonus: roundWinnerUid ? SHOWDOWN_WIN_BONUS : 0,
    hpBefore: { [playerA.uid]: hpA, [playerB.uid]: hpB },
    hpAfter: { [playerA.uid]: newHpA, [playerB.uid]: newHpB },
    matchOver,
    matchWinnerUid,
    endReason
  };
}
