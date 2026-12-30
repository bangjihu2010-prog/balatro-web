/**
 * ROYAL FLUSH — Blinds, Boss Selection, Ante Scaling & Skip Tags
 */
import { ANTE_BASE_TARGETS, BLIND_MULTIPLIERS, BLIND_REWARDS } from './constants.js';
import { BOSS_DEFS, BOSS_MAP } from './data/bosses.js';
import { TAG_DEFS, TAG_MAP } from './data/tags.js';
import { HAND_DEFS, getHandStats } from './data/hands.js';
import { JOKER_DEFS } from './data/jokers.js';
import { pick } from './rng.js';
import { addJoker } from './jokers.js';

export function getAnteBaseTarget(ante, stakeId = 1) {
  const table = stakeId >= 6
    ? ANTE_BASE_TARGETS.purple
    : stakeId >= 3
      ? ANTE_BASE_TARGETS.green
      : ANTE_BASE_TARGETS.normal;

  if (ante <= 8) return table[Math.max(1, ante)];
  const base8 = table[8];
  const a = ante - 8;
  const raw = base8 * Math.pow(1.6 + Math.pow(0.75 * a, 1 + 0.18 * a), a);
  if (!Number.isFinite(raw)) return 1e300;
  // Clean 2-3 significant digit rounding like Balatro
  const mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(raw)) - 2));
  return Math.round(raw / mag) * mag;
}

export function computeBlindTarget(state, type, bossId = null) {
  const base = getAnteBaseTarget(state.ante, state.stakeId);
  let mult = BLIND_MULTIPLIERS[type] || 1;
  if (type === 'boss' && bossId && BOSS_MAP[bossId]) {
    mult = BOSS_MAP[bossId].mult || 2;
  }
  if (state.deckId === 'plasma') mult *= 2;
  return Math.floor(base * mult);
}

export function pickBossForAnte(state, ante, excludeIds = []) {
  const isFinisher = ante > 0 && ante % 8 === 0;
  const used = new Set([...(state.usedBosses || []), ...excludeIds]);

  let pool = BOSS_DEFS.filter(b =>
    (isFinisher ? Boolean(b.finisher) : !b.finisher) &&
    b.minAnte <= ante &&
    !used.has(b.id)
  );
  if (pool.length === 0) {
    // Pool exhausted: allow repeats of matching category
    pool = BOSS_DEFS.filter(b =>
      (isFinisher ? Boolean(b.finisher) : !b.finisher) &&
      b.minAnte <= ante &&
      !excludeIds.includes(b.id)
    );
  }
  if (pool.length === 0) pool = BOSS_DEFS;

  const stream = state.mode === 'pvp' ? 'pvp_boss' : 'boss';
  const chosen = pick(state, stream, pool);
  if (chosen && !state.usedBosses.includes(chosen.id)) {
    state.usedBosses.push(chosen.id);
  }
  return chosen ? chosen.id : 'hook';
}

export function buildBlindsForAnte(state) {
  const bossId = pickBossForAnte(state, state.ante);
  const tag1 = pick(state, 'tags', TAG_DEFS)?.id || 'cash10';
  const tag2Pool = TAG_DEFS.filter(t => t.id !== tag1);
  const tag2 = pick(state, 'tags', tag2Pool)?.id || 'investment';

  const isPvp = state.mode === 'pvp';
  const smallReward = isPvp ? 5 : (state.stakeId >= 2 ? 0 : BLIND_REWARDS.small);
  const bigReward = isPvp ? 6 : BLIND_REWARDS.big;
  const bossReward = isPvp ? 8 : BLIND_REWARDS.boss;
  state.blinds = [
    {
      type: 'small',
      name: '스몰 블라인드',
      target: computeBlindTarget(state, 'small'),
      reward: smallReward,
      tag: tag1,
      state: 'current'
    },
    {
      type: 'big',
      name: '빅 블라인드',
      target: computeBlindTarget(state, 'big'),
      reward: bigReward,
      tag: tag2,
      state: 'upcoming'
    },
    {
      type: 'boss',
      name: BOSS_MAP[bossId]?.name || '보스 블라인드',
      bossId,
      target: computeBlindTarget(state, 'boss', bossId),
      reward: bossReward,
      tag: null,
      state: 'upcoming'
    }
  ];
  state.blindIndex = 0;
  state.flags.bossRerolledThisAnte = false;
}

export function grantSkipTag(state, tagId, events = []) {
  const def = TAG_MAP[tagId];
  if (!def) return;
  events.push({ t: 'tagGained', tagId, name: def.name });

  // Immediate tags
  if (tagId === 'cash10') {
    state.money += 10;
    events.push({ t: 'tagTriggered', tagId, text: '+$10' });
    events.push({ t: 'money', amount: 10, total: state.money, src: { kind: 'tag', id: tagId } });
    return;
  }
  if (tagId === 'economy') {
    const gain = Math.min(40, Math.max(0, state.money));
    state.money += gain;
    events.push({ t: 'tagTriggered', tagId, text: `+$${gain}` });
    events.push({ t: 'money', amount: gain, total: state.money, src: { kind: 'tag', id: tagId } });
    return;
  }
  if (tagId === 'juggle') {
    state.flags.juggleBonus = (state.flags.juggleBonus || 0) + 3;
    events.push({ t: 'tagTriggered', tagId, text: '다음 라운드 핸드 +3' });
    return;
  }
  if (tagId === 'orbital') {
    const visibleHands = HAND_DEFS.filter(h => !h.secret || (state.handLevels[h.id]?.played || 0) > 0);
    const chosen = pick(state, 'orbital', visibleHands) || HAND_DEFS[HAND_DEFS.length - 1];
    const hl = state.handLevels[chosen.id];
    const from = hl.level;
    hl.level += 3;
    const ns = getHandStats(chosen.id, hl.level);
    events.push({ t: 'tagTriggered', tagId, text: `${ns.name} +3 Lv!` });
    events.push({ t: 'handLevelUp', handId: chosen.id, from, to: hl.level, chips: ns.chips, mult: ns.mult });
    return;
  }
  if (['rare_joker', 'poly_joker', 'neg_joker', 'foil_joker', 'holo_joker'].includes(tagId)) {
    const owned = new Set(state.jokers.map(j => j.id));
    let pool = JOKER_DEFS.filter(j =>
      j.rarity !== 'legendary' &&
      !owned.has(j.id) &&
      (!j.requiresFlag || state.flags?.[j.requiresFlag])
    );
    if (tagId === 'rare_joker') pool = pool.filter(j => j.rarity === 'rare');
    if (pool.length === 0) pool = JOKER_DEFS.filter(j => j.rarity === 'common');
    const picked = pick(state, 'tag_joker', pool);
    const editionMap = { poly_joker: 'polychrome', neg_joker: 'negative', foil_joker: 'foil', holo_joker: 'holo' };
    const added = addJoker(state, picked.id, { edition: editionMap[tagId] || null }, events);
    if (added) {
      events.push({ t: 'tagTriggered', tagId, text: `${picked.name} 획득!` });
    } else {
      events.push({ t: 'message', text: '조커 슬롯이 가득 차 태그 조커를 받지 못했습니다.', tone: 'warn' });
    }
    return;
  }

  // Deferred tags (investment, coupon, free_reroll)
  state.tags.push(tagId);
}
