/**
 * ROYAL FLUSH — 22 Tarots, 12 Planets, 14 Spectrals
 */
import { HAND_DEFS } from './hands.js';

export const TAROT_DEFS = [
  { id: 'fool',             numeral: '0',     name: '바보',            cost: 3, need: [0, 0], desc: '이번 런에서 마지막으로 사용한 {C:tarot}타로{/}/{C:planet}행성{/} 카드 1장 복제 (바보 제외)' },
  { id: 'magician',         numeral: 'I',     name: '마법사',          cost: 3, need: [1, 2], desc: '선택한 카드 최대 2장을 {C:attention}행운 카드{/}로 강화' },
  { id: 'high_priestess',   numeral: 'II',    name: '여사제',          cost: 3, need: [0, 0], desc: '무작위 {C:planet}행성 카드{/} 최대 2장 생성 (슬롯 필요)' },
  { id: 'empress',          numeral: 'III',   name: '여황제',          cost: 3, need: [1, 2], desc: '선택한 카드 최대 2장을 {C:mult}멀트 카드(+4 배수){/}로 강화' },
  { id: 'emperor',          numeral: 'IV',    name: '황제',            cost: 3, need: [0, 0], desc: '무작위 {C:tarot}타로 카드{/} 최대 2장 생성 (슬롯 필요)' },
  { id: 'hierophant',       numeral: 'V',     name: '교황',            cost: 3, need: [1, 2], desc: '선택한 카드 최대 2장을 {C:chips}보너스 카드(+30 칩){/}로 강화' },
  { id: 'lovers',           numeral: 'VI',    name: '연인',            cost: 3, need: [1, 1], desc: '선택한 카드 1장을 {C:attention}와일드 카드{/}로 강화' },
  { id: 'chariot',          numeral: 'VII',   name: '전차',            cost: 3, need: [1, 1], desc: '선택한 카드 1장을 {C:attention}강철 카드(보유 시 ×1.5){/}로 강화' },
  { id: 'justice',          numeral: 'VIII',  name: '정의',            cost: 3, need: [1, 1], desc: '선택한 카드 1장을 {C:attention}유리 카드(×2, 1/4 파괴){/}로 강화' },
  { id: 'hermit',           numeral: 'IX',    name: '은둔자',          cost: 3, need: [0, 0], desc: '보유 자금을 {C:money}2배{/}로 증가 (최대 {C:money}+$20{/})' },
  { id: 'wheel_of_fortune', numeral: 'X',     name: '운명의 수레바퀴', cost: 3, need: [0, 0], desc: '{C:attention}1/4 확률{/}로 무작위 조커에 포일·홀로·폴리크롬 부여' },
  { id: 'strength',         numeral: 'XI',    name: '힘',              cost: 3, need: [1, 2], desc: '선택한 카드 최대 2장의 숫자를 {C:attention}+1{/} 상승 (K→A, A→2)' },
  { id: 'hanged_man',       numeral: 'XII',   name: '매달린 남자',     cost: 3, need: [1, 2], desc: '선택한 카드 최대 2장을 영구 {C:mult}파괴{/}' },
  { id: 'death',            numeral: 'XIII',  name: '죽음',            cost: 3, need: [2, 2], desc: '선택한 2장 중 {C:attention}왼쪽 카드{/}를 {C:attention}오른쪽 카드{/}의 완전 복제본으로 변환' },
  { id: 'temperance',       numeral: 'XIV',   name: '절제',            cost: 3, need: [0, 0], desc: '보유 조커들의 총 판매가만큼 자금 획득 (최대 {C:money}$50{/})' },
  { id: 'devil',            numeral: 'XV',    name: '악마',            cost: 3, need: [1, 1], desc: '선택한 카드 1장을 {C:money}황금 카드{/}로 강화' },
  { id: 'tower',            numeral: 'XVI',   name: '탑',              cost: 3, need: [1, 1], desc: '선택한 카드 1장을 {C:chips}석재 카드(+50 칩){/}로 강화' },
  { id: 'star',             numeral: 'XVII',  name: '별',              cost: 3, need: [1, 3], desc: '선택한 카드 최대 3장을 {C:attention}♦ 다이아몬드{/}로 변환' },
  { id: 'moon',             numeral: 'XVIII', name: '달',              cost: 3, need: [1, 3], desc: '선택한 카드 최대 3장을 {C:attention}♣ 클럽{/}으로 변환' },
  { id: 'sun',              numeral: 'XIX',   name: '태양',            cost: 3, need: [1, 3], desc: '선택한 카드 최대 3장을 {C:attention}♥ 하트{/}로 변환' },
  { id: 'judgement',        numeral: 'XX',    name: '심판',            cost: 3, need: [0, 0], desc: '조커 슬롯이 비어 있으면 무작위 조커 1장 생성' },
  { id: 'world',            numeral: 'XXI',   name: '세계',            cost: 3, need: [1, 3], desc: '선택한 카드 최대 3장을 {C:attention}♠ 스페이드{/}로 변환' }
];
export const TAROT_MAP = Object.fromEntries(TAROT_DEFS.map(t => [t.id, t]));

export const PLANET_DEFS = HAND_DEFS.map(h => ({
  id: h.planet,
  handId: h.id,
  name: h.planetName,
  cost: 3,
  need: [0, 0],
  secret: h.secret,
  desc: `{C:attention}${h.name}{/} 족보 레벨 {C:planet}+1{/} ({C:chips}+${h.addChips} 칩{/}, {C:mult}+${h.addMult} 배수{/})`
}));
export const PLANET_MAP = Object.fromEntries(PLANET_DEFS.map(p => [p.id, p]));
export const PLANET_BY_HAND = Object.fromEntries(PLANET_DEFS.map(p => [p.handId, p]));

export const SPECTRAL_DEFS = [
  { id: 'aura',       name: '오라',     cost: 4, need: [1, 1], desc: '선택한 카드 1장에 포일·홀로·폴리크롬 에디션 부여' },
  { id: 'dejavu',     name: '데자뷰',   cost: 4, need: [1, 1], desc: '선택한 카드 1장에 {C:mult}레드 인장{/}(효과 1회 재발동) 부여' },
  { id: 'talisman',   name: '부적',     cost: 4, need: [1, 1], desc: '선택한 카드 1장에 {C:money}골드 인장{/}(득점 시 +$3) 부여' },
  { id: 'trance',     name: '무아지경', cost: 4, need: [1, 1], desc: '선택한 카드 1장에 {C:chips}블루 인장{/}(종료 시 행성 생성) 부여' },
  { id: 'medium',     name: '영매',     cost: 4, need: [1, 1], desc: '선택한 카드 1장에 {C:tarot}퍼플 인장{/}(버릴 때 타로 생성) 부여' },
  { id: 'cryptid',    name: '크립티드', cost: 4, need: [1, 1], desc: '선택한 카드 1장의 완전 복제본 {C:attention}2장{/}을 손에 추가' },
  { id: 'sigil',      name: '인장',     cost: 4, need: [0, 0], desc: '손에 든 모든 카드를 무작위 {C:attention}단일 문양{/}으로 변환' },
  { id: 'wraith',     name: '망령',     cost: 4, need: [0, 0], desc: '무작위 {C:mult}희귀 조커{/} 1장 즉시 생성 · 보유 자금 {C:money}$0{/}' },
  { id: 'ectoplasm',  name: '심령체',   cost: 4, need: [0, 0], desc: '무작위 조커에 {C:spectral}네거티브{/} 부여 · 핸드 크기 {C:mult}-1{/}' },
  { id: 'immolate',   name: '분신',     cost: 4, need: [0, 0], desc: '손패 무작위 카드 5장 {C:mult}파괴{/} · 즉시 {C:money}+$20{/}' },
  { id: 'hex',        name: '주술',     cost: 4, need: [0, 0], desc: '무작위 조커 1장에 {C:xmult}폴리크롬{/} 부여 · 나머지 조커 파괴' },
  { id: 'ankh',       name: '앙크',     cost: 4, need: [0, 0], desc: '무작위 조커 1장 복제 · 나머지 조커 모두 파괴' },
  { id: 'soul',       name: '영혼',     cost: 4, need: [0, 0], rare: true, desc: '{C:attention}전설 조커{/} 1장 즉시 생성' },
  { id: 'black_hole', name: '블랙홀',   cost: 4, need: [0, 0], rare: true, desc: '모든 12개 포커 족보 레벨 {C:planet}+1{/}' }
];
export const SPECTRAL_MAP = Object.fromEntries(SPECTRAL_DEFS.map(s => [s.id, s]));

export function getConsumableDef(kind, id) {
  if (kind === 'tarot') return TAROT_MAP[id] || null;
  if (kind === 'planet') return PLANET_MAP[id] || null;
  if (kind === 'spectral') return SPECTRAL_MAP[id] || null;
  return null;
}
