/**
 * ROYAL FLUSH — Pure 1v1 PvP Rules, Augments (Ante 2/4/6) & Server Showdown Resolution
 * Shared identically by Cloud Functions (`functions/core/pvp-rules.js`) and client sparring mode.
 */
import { JOKER_MAP } from './data/jokers.js';
import { pick, random, shuffle } from './rng.js';
import { addJoker, removeJoker } from './jokers.js';
import { rollRandomJokerId } from './consumables.js';
import { openBoosterPack } from './packs.js';

export const AUGMENT_ANTES = [2, 4, 6];
export const PVP_MAX_HP = 100;

export const AUGMENT_DEFS = [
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
    id: 'golden_supply',
    name: '황금 보급품',
    kind: 'economy',
    icon: '📦',
    color: '#f2c14e',
    desc: '메가 스탠다드 팩 1개 + {C:money}+$6{/} 즉시 지급'
  },
  {
    id: 'joker_lottery',
    name: '조커 복권',
    kind: 'economy',
    icon: '🎟️',
    color: '#34d399',
    desc: '무작위 조커 1장 즉시 획득 (슬롯 여유 시)'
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
    id: 'insurance_cert',
    name: '보험 증서',
    kind: 'defense',
    icon: '🛡️',
    color: '#38bdf8',
    desc: '상대의 공격 증강 {C:attention}1회 차단{/} + {C:money}+$10{/} 환급'
  }
];

export const AUGMENT_MAP = Object.fromEntries(AUGMENT_DEFS.map(a => [a.id, a]));

export function rollAugmentChoices(ante, alreadyPickedIds = [], rngContainer = null) {
  if (!AUGMENT_ANTES.includes(Number(ante))) return [];
  const used = new Set(Array.isArray(alreadyPickedIds) ? alreadyPickedIds : []);
  const pool = AUGMENT_DEFS.filter(a => !used.has(a.id));
  const stateLike = rngContainer?.rng ? rngContainer : { rng: rngContainer || { seed: `AUG_${ante}`, baseHash: ante * 2654435761 >>> 0, streams: {} } };
  const shuffled = shuffle(stateLike, 'pvp_augment', pool);
  return shuffled.slice(0, Math.min(3, shuffled.length)).map(a => a.id);
}

function ensurePvpFlags(state) {
  if (!state.flags) state.flags = {};
  if (!Array.isArray(state.flags.pvpPickedAugments)) state.flags.pvpPickedAugments = [];
  if (!Array.isArray(state.flags.pvpDisabledJokers)) state.flags.pvpDisabledJokers = [];
  if (typeof state.flags.pvpRerollTax !== 'number') state.flags.pvpRerollTax = 0;
  if (typeof state.flags.pvpInsurance !== 'number') state.flags.pvpInsurance = 0;
  if (typeof state.flags.pvpFreeJoker !== 'boolean') state.flags.pvpFreeJoker = false;
  if (!Array.isArray(state.flags.pvpPendingPacks)) state.flags.pvpPendingPacks = [];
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
  } else if (augmentId === 'golden_supply') {
    actor.money = (actor.money || 0) + 6;
    events.push({ t: 'money', amount: 6, total: actor.money, src: { kind: 'augment', id: augmentId } });
    // Queue or immediately open Mega Standard Pack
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
      actor.money = (actor.money || 0) + 4;
      events.push({ t: 'message', text: '조커 슬롯이 가득 차 보상금 +$4 지급', tone: 'warn' });
      events.push({ t: 'money', amount: 4, total: actor.money, src: { kind: 'augment', id: augmentId } });
    }
  } else if (augmentId === 'black_market') {
    actor.flags.pvpFreeJoker = true;
    events.push({ t: 'blackMarketArmed' });
  } else if (augmentId === 'insurance_cert') {
    actor.flags.pvpInsurance += 1;
    events.push({ t: 'insuranceArmed', charges: actor.flags.pvpInsurance });
  }

  return { ok: true, blocked: false, augmentId, actor, opponent, events };
}

/**
 * Compares two players' final round scores and calculates HP damage.
 * playerA / playerB: { uid, hp, roundScore, target }
 */
export function resolveShowdown(playerA, playerB, ante = 1, blindIndex = 0) {
  const scoreA = Math.max(0, Number(playerA.roundScore) || 0);
  const scoreB = Math.max(0, Number(playerB.roundScore) || 0);
  const hpA = typeof playerA.hp === 'number' ? playerA.hp : PVP_MAX_HP;
  const hpB = typeof playerB.hp === 'number' ? playerB.hp : PVP_MAX_HP;
  const blindType = blindIndex === 2 ? 'boss' : blindIndex === 1 ? 'big' : 'small';

  const base = blindType === 'boss'
    ? (10 + 4 * ante)
    : blindType === 'big'
      ? (6 + 3 * ante)
      : (4 + 2 * ante);

  let roundWinnerUid = null;
  let loserUid = null;
  let damage = 0;
  let missedTarget = false;
  let newHpA = hpA;
  let newHpB = hpB;

  if (scoreA !== scoreB) {
    const aWon = scoreA > scoreB;
    const winScore = aWon ? scoreA : scoreB;
    const loseScore = Math.max(1, aWon ? scoreB : scoreA);
    const loser = aWon ? playerB : playerA;
    roundWinnerUid = aWon ? playerA.uid : playerB.uid;
    loserUid = loser.uid;

    const ratioMult = Math.min(2.5, Math.max(1, 1 + Math.log10(winScore / loseScore)));
    missedTarget = typeof loser.target === 'number' && loser.target > 0 && (aWon ? scoreB : scoreA) < loser.target;
    damage = Math.max(1, Math.round(base * ratioMult * (missedTarget ? 1.25 : 1)));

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
    // Tie on Ante 8 Boss triggers sudden death round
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
    missedTarget,
    hpBefore: { [playerA.uid]: hpA, [playerB.uid]: hpB },
    hpAfter: { [playerA.uid]: newHpA, [playerB.uid]: newHpB },
    matchOver,
    matchWinnerUid,
    endReason
  };
}
