/**
 * ROYAL FLUSH — Deterministic Named-Stream Seeded PRNG
 * Every RNG state lives as plain JSON inside state.rng so save/load & PvP replay are 100% deterministic.
 * Math.random() is NEVER used in src/core/.
 */

export function hashSeed(str) {
  const s = String(str ?? 'ROYALFLUSH');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 0x9e3779b9;
}

export function generateSeedString(entropy = Date.now()) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let x = hashSeed(String(entropy) + ':' + String((entropy * 2654435761) >>> 0));
  let out = '';
  for (let i = 0; i < 8; i++) {
    x = (Math.imul(x ^ (x >>> 15), 0x85ebca6b) + 0x9e3779b9) >>> 0;
    out += alphabet[x % alphabet.length];
  }
  return out;
}

export function createRng(seed) {
  const baseSeed = typeof seed === 'string' && seed.trim() ? seed.trim().toUpperCase() : 'ROYAL777';
  return {
    seed: baseSeed,
    baseHash: hashSeed(baseSeed),
    streams: {}
  };
}

function nextUint32(rng, streamName = 'default') {
  if (!rng.streams) rng.streams = {};
  if (rng.streams[streamName] === undefined) {
    rng.streams[streamName] = (rng.baseHash ^ hashSeed(streamName + ':' + rng.seed)) >>> 0;
    if (rng.streams[streamName] === 0) rng.streams[streamName] = 0x6d2b79f5;
  }
  let a = (rng.streams[streamName] + 0x6D2B79F5) >>> 0;
  rng.streams[streamName] = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (t ^ (t >>> 14)) >>> 0;
}

export function random(state, stream = 'default') {
  return nextUint32(state.rng, stream) / 4294967296;
}

export function randInt(state, stream, min, maxIncl) {
  if (maxIncl <= min) return min;
  const span = maxIncl - min + 1;
  return min + Math.floor(random(state, stream) * span);
}

export function pick(state, stream, arr) {
  if (!arr || arr.length === 0) return undefined;
  return arr[Math.floor(random(state, stream) * arr.length)];
}

export function pickWeighted(state, stream, items, weightFn = (x) => x.weight ?? 1) {
  if (!items || items.length === 0) return undefined;
  let total = 0;
  for (const it of items) {
    const w = Math.max(0, Number(weightFn(it)) || 0);
    total += w;
  }
  if (total <= 0) return pick(state, stream, items);
  let r = random(state, stream) * total;
  for (const it of items) {
    const w = Math.max(0, Number(weightFn(it)) || 0);
    r -= w;
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

export function shuffle(state, stream, arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random(state, stream) * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function getProbMultiplier(state) {
  if (!state || !Array.isArray(state.jokers)) return 1;
  let count = 0;
  for (const j of state.jokers) {
    if (j && !j.disabled && !j.debuffed && j.id === 'oops_all_6s') count++;
  }
  return Math.pow(2, count);
}

export function chance(state, stream, num, den) {
  const mult = getProbMultiplier(state);
  const effectiveNum = num * mult;
  if (effectiveNum >= den) return true;
  if (effectiveNum <= 0) return false;
  return random(state, stream) < (effectiveNum / den);
}
