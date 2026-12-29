/**
 * ROYAL FLUSH — Save Serialization & Safe Deserialization (v9)
 * NEVER reads, writes, or deletes legacy `balatro_web_v8_save`.
 */
import { SAVE_VERSION } from './constants.js';

export function serializeRun(state) {
  if (!state || typeof state !== 'object') return null;
  return JSON.stringify(state);
}

export function deserializeRun(raw) {
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || typeof data !== 'object') return null;
    if (data.version !== SAVE_VERSION) return null;
    if (!data.cards || !Array.isArray(data.blinds) || !data.handLevels || !data.rng) return null;
    return data;
  } catch {
    return null;
  }
}
