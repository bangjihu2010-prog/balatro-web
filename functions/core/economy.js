/**
 * ROYAL FLUSH — Economy & Cash-Out Calculator
 * Pure, deterministic breakdown for round-end rewards.
 */
import { BLIND_REWARDS } from './constants.js';
import { resolveEffectiveJoker } from './jokers.js';

export function getInterestCap(state) {
  let cap = state.mode === 'pvp' ? 6 : 5;
  if (state.vouchers?.includes('money_tree')) cap = Math.max(cap, 20);
  else if (state.vouchers?.includes('seed_money')) cap = Math.max(cap, 10);
  if (state.mode === 'pvp' && state.flags?.pvpInterestCapBonus) {
    cap += state.flags.pvpInterestCapBonus;
  }
  return cap;
}

const PVP_BLIND_STIPENDS = { small: 5, big: 6, boss: 8 };

export function calculateCashOut(state) {
  const rows = [];
  const blind = state.blinds?.[state.blindIndex] || { type: 'small', reward: BLIND_REWARDS.small };

  // 1. Blind reward (PvP grants a higher round stipend so players can actively buy jokers, raises & hexes)
  const blindReward = state.mode === 'pvp'
    ? (PVP_BLIND_STIPENDS[blind.type] ?? 5)
    : (typeof blind.reward === 'number'
      ? blind.reward
      : (blind.type === 'small' && state.stakeId >= 2 ? 0 : (BLIND_REWARDS[blind.type] ?? 3)));
  rows.push({
    label: blind.type === 'boss' ? '보스 블라인드 보상' : blind.type === 'big' ? '빅 블라인드 보상' : '스몰 블라인드 보상',
    amount: blindReward,
    kind: 'blind'
  });

  // 2. Remaining hands
  const handsLeft = Math.max(0, state.handsLeft || 0);
  if (handsLeft > 0) {
    const perHand = state.mode === 'pvp'
      ? (state.deckId === 'green' ? 3 : 2)
      : (state.deckId === 'green' ? 2 : 1);
    rows.push({
      label: `남은 핸드 (${handsLeft}회 × $${perHand})`,
      amount: handsLeft * perHand,
      kind: 'hands'
    });
  }

  // 3. Green deck remaining discards
  const discardsLeft = Math.max(0, state.discardsLeft || 0);
  if (state.deckId === 'green' && discardsLeft > 0) {
    rows.push({
      label: `남은 버리기 (${discardsLeft}회 × $1)`,
      amount: discardsLeft,
      kind: 'discards'
    });
  }

  // 4. Interest (skipped on Green deck)
  if (state.deckId !== 'green' && state.money > 0) {
    const cap = getInterestCap(state);
    const interest = Math.min(cap, Math.floor(state.money / 5));
    if (interest > 0) {
      rows.push({
        label: `이자 ($5당 $1, 상한 $${cap})`,
        amount: interest,
        kind: 'interest'
      });
    }
  }

  // 5. Golden Jokers (+$4 each, blueprint/brainstorm compatible if enabled? golden is bp:false)
  let goldenCount = 0;
  for (let i = 0; i < (state.jokers || []).length; i++) {
    const host = state.jokers[i];
    if (!host || host.disabled || host.debuffed) continue;
    const eff = resolveEffectiveJoker(state, i);
    if (eff?.id === 'golden') goldenCount += 1;
  }
  if (goldenCount > 0) {
    rows.push({
      label: `황금 조커 (${goldenCount}장 × $4)`,
      amount: goldenCount * 4,
      kind: 'joker'
    });
  }

  // 6. Held Gold Cards in hand (+$3 each, retriggered by Red Seal and Mime)
  let mimeCount = 0;
  for (let i = 0; i < (state.jokers || []).length; i++) {
    const eff = resolveEffectiveJoker(state, i);
    if (eff?.id === 'mime') mimeCount += 1;
  }
  let goldCardTriggers = 0;
  for (const cid of state.hand || []) {
    const card = state.cards?.[cid];
    if (!card || card.debuffed || card.enhancement !== 'gold') continue;
    const reps = 1 + (card.seal === 'red' ? 1 : 0) + mimeCount;
    goldCardTriggers += reps;
  }
  if (goldCardTriggers > 0) {
    rows.push({
      label: `보유 황금 카드 (${goldCardTriggers}회 × $3)`,
      amount: goldCardTriggers * 3,
      kind: 'card'
    });
  }

  // 7. Investment tags on Boss Blind victory
  if (blind.type === 'boss') {
    const investCount = (state.tags || []).filter(t => t === 'investment').length;
    if (investCount > 0) {
      rows.push({
        label: `투자 태그 (${investCount}개 × $25)`,
        amount: investCount * 25,
        kind: 'tag'
      });
    }
  }

  // 8. Rental sticker upkeep (-$3 per rental joker)
  const rentalCount = (state.jokers || []).filter(j => j && j.stickers?.rental).length;
  if (rentalCount > 0) {
    rows.push({
      label: `임대 스티커 유지비 (${rentalCount}장 × -$3)`,
      amount: -rentalCount * 3,
      kind: 'rental'
    });
  }

  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  return { rows, total };
}
