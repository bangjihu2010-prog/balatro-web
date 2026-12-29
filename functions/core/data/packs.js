/**
 * ROYAL FLUSH — 15 Booster Packs (5 families × Normal / Jumbo / Mega)
 */

export const PACK_DEFS = [
  { id: 'arcana',          cat: 'arcana',    size: 'normal', weight: 4.0,  name: '아르카나 팩',        cost: 4, count: 3, pick: 1, tag: '타로 3장 중 1장',   desc: '타로 카드 3장 중 1장을 선택해 즉시 사용합니다.' },
  { id: 'jumbo_arcana',    cat: 'arcana',    size: 'jumbo',  weight: 2.0,  name: '점보 아르카나 팩',   cost: 6, count: 5, pick: 1, tag: '타로 5장 중 1장',   desc: '타로 카드 5장 중 1장을 선택해 즉시 사용합니다.' },
  { id: 'mega_arcana',     cat: 'arcana',    size: 'mega',   weight: 0.5,  name: '메가 아르카나 팩',   cost: 8, count: 5, pick: 2, tag: '타로 5장 중 2장',   desc: '타로 카드 5장 중 2장을 선택해 즉시 사용합니다.' },

  { id: 'celestial',       cat: 'celestial', size: 'normal', weight: 4.0,  name: '천체 팩',            cost: 4, count: 3, pick: 1, tag: '행성 3장 중 1장',   desc: '행성 카드 3장 중 1장을 선택해 족보를 강화합니다.' },
  { id: 'jumbo_celestial', cat: 'celestial', size: 'jumbo',  weight: 2.0,  name: '점보 천체 팩',       cost: 6, count: 5, pick: 1, tag: '행성 5장 중 1장',   desc: '행성 카드 5장 중 1장을 선택해 족보를 강화합니다.' },
  { id: 'mega_celestial',  cat: 'celestial', size: 'mega',   weight: 0.5,  name: '메가 천체 팩',       cost: 8, count: 5, pick: 2, tag: '행성 5장 중 2장',   desc: '행성 카드 5장 중 2장을 선택해 족보를 강화합니다.' },

  { id: 'standard',        cat: 'standard',  size: 'normal', weight: 4.0,  name: '스탠다드 팩',        cost: 4, count: 3, pick: 1, tag: '트럼프 3장 중 1장', desc: '트럼프 카드 3장 중 1장을 덱에 영구 추가합니다.' },
  { id: 'jumbo_standard',  cat: 'standard',  size: 'jumbo',  weight: 2.0,  name: '점보 스탠다드 팩',   cost: 6, count: 5, pick: 1, tag: '트럼프 5장 중 1장', desc: '트럼프 카드 5장 중 1장을 덱에 영구 추가합니다.' },
  { id: 'mega_standard',   cat: 'standard',  size: 'mega',   weight: 0.5,  name: '메가 스탠다드 팩',   cost: 8, count: 5, pick: 2, tag: '트럼프 5장 중 2장', desc: '트럼프 카드 5장 중 2장을 덱에 영구 추가합니다.' },

  { id: 'buffoon',         cat: 'buffoon',   size: 'normal', weight: 1.2,  name: '버푼 팩',            cost: 4, count: 2, pick: 1, tag: '조커 2장 중 1장',   desc: '조커 2장 중 1장을 선택해 조커 슬롯에 추가합니다.' },
  { id: 'jumbo_buffoon',   cat: 'buffoon',   size: 'jumbo',  weight: 0.6,  name: '점보 버푼 팩',       cost: 6, count: 4, pick: 1, tag: '조커 4장 중 1장',   desc: '조커 4장 중 1장을 선택해 조커 슬롯에 추가합니다.' },
  { id: 'mega_buffoon',    cat: 'buffoon',   size: 'mega',   weight: 0.15, name: '메가 버푼 팩',       cost: 8, count: 4, pick: 2, tag: '조커 4장 중 2장',   desc: '조커 4장 중 2장을 선택해 조커 슬롯에 추가합니다.' },

  { id: 'spectral',        cat: 'spectral',  size: 'normal', weight: 0.6,  name: '스펙트럴 팩',        cost: 4, count: 2, pick: 1, tag: '유령 2장 중 1장',   desc: '강력한 유령 카드 2장 중 1장을 선택해 즉시 사용합니다.' },
  { id: 'jumbo_spectral',  cat: 'spectral',  size: 'jumbo',  weight: 0.3,  name: '점보 스펙트럴 팩',   cost: 6, count: 4, pick: 1, tag: '유령 4장 중 1장',   desc: '강력한 유령 카드 4장 중 1장을 선택해 즉시 사용합니다.' },
  { id: 'mega_spectral',   cat: 'spectral',  size: 'mega',   weight: 0.08, name: '메가 스펙트럴 팩',   cost: 8, count: 4, pick: 2, tag: '유령 4장 중 2장',   desc: '강력한 유령 카드 4장 중 2장을 선택해 즉시 사용합니다.' }
];

export const PACK_MAP = Object.fromEntries(PACK_DEFS.map(p => [p.id, p]));
