/**
 * ROYAL FLUSH — 12 Poker Hand Definitions (exact Balatro values + Korean labels)
 */

export const HAND_DEFS = [
  { id: 'flush_five',     name: '플러시 파이브',    chips: 160, mult: 16, addChips: 50, addMult: 3, planet: 'eris',     planetName: '에리스',   secret: true  },
  { id: 'flush_house',    name: '플러시 하우스',    chips: 140, mult: 14, addChips: 40, addMult: 4, planet: 'ceres',    planetName: '세레스',   secret: true  },
  { id: 'five_kind',      name: '파이브 카드',      chips: 120, mult: 12, addChips: 35, addMult: 3, planet: 'planet_x', planetName: '플래닛 X', secret: true  },
  { id: 'straight_flush', name: '스트레이트 플러시', chips: 100, mult: 8,  addChips: 40, addMult: 4, planet: 'neptune',  planetName: '해왕성',   secret: false },
  { id: 'four_kind',      name: '포카드',          chips: 60,  mult: 7,  addChips: 30, addMult: 3, planet: 'mars',     planetName: '화성',     secret: false },
  { id: 'full_house',     name: '풀 하우스',       chips: 40,  mult: 4,  addChips: 25, addMult: 2, planet: 'earth',    planetName: '지구',     secret: false },
  { id: 'flush',          name: '플러시',          chips: 35,  mult: 4,  addChips: 15, addMult: 2, planet: 'jupiter',  planetName: '목성',     secret: false },
  { id: 'straight',       name: '스트레이트',      chips: 30,  mult: 4,  addChips: 30, addMult: 3, planet: 'saturn',   planetName: '토성',     secret: false },
  { id: 'three_kind',     name: '트리플',          chips: 30,  mult: 3,  addChips: 20, addMult: 2, planet: 'venus',    planetName: '금성',     secret: false },
  { id: 'two_pair',       name: '투 페어',         chips: 20,  mult: 2,  addChips: 20, addMult: 1, planet: 'uranus',   planetName: '천왕성',   secret: false },
  { id: 'pair',           name: '원 페어',         chips: 10,  mult: 2,  addChips: 15, addMult: 1, planet: 'mercury',  planetName: '수성',     secret: false },
  { id: 'high_card',      name: '하이 카드',       chips: 5,   mult: 1,  addChips: 10, addMult: 1, planet: 'pluto',    planetName: '명왕성',   secret: false }
];

export const HAND_MAP = Object.fromEntries(HAND_DEFS.map(h => [h.id, h]));

export function getHandStats(handId, level = 1) {
  const def = HAND_MAP[handId] || HAND_MAP.high_card;
  const lv = Math.max(1, level);
  return {
    id: def.id,
    name: def.name,
    level: lv,
    chips: def.chips + (lv - 1) * def.addChips,
    mult: def.mult + (lv - 1) * def.addMult
  };
}
