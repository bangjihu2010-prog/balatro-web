/**
 * ROYAL FLUSH — Enhancements, Editions, Seals, Stickers
 */

export const ENHANCEMENTS = {
  bonus: { id: 'bonus', name: '보너스 카드', color: '#1f8bff', desc: '득점 시 {C:chips}+30 칩{/}' },
  mult:  { id: 'mult',  name: '멀트 카드',   color: '#ff3b47', desc: '득점 시 {C:mult}+4 배수{/}' },
  wild:  { id: 'wild',  name: '와일드 카드', color: '#c86bff', desc: '모든 문양으로 취급됨' },
  glass: { id: 'glass', name: '유리 카드',   color: '#7dd3fc', desc: '득점 시 {C:xmult}×2 배수{/}, {C:attention}1/4 확률{/}로 파괴' },
  steel: { id: 'steel', name: '강철 카드',   color: '#94a3b8', desc: '손에 보유 시 {C:xmult}×1.5 배수{/}' },
  stone: { id: 'stone', name: '석재 카드',   color: '#a8a29e', desc: '{C:chips}+50 칩{/}, 숫자/문양 없음, 항상 득점' },
  gold:  { id: 'gold',  name: '황금 카드',   color: '#f2c14e', desc: '라운드 종료 시 손에 보유하면 {C:money}+$3{/}' },
  lucky: { id: 'lucky', name: '행운 카드',   color: '#34d399', desc: '{C:attention}1/5 확률{/} {C:mult}+20 배수{/}, {C:attention}1/15 확률{/} {C:money}+$20{/}' }
};

export const EDITIONS = {
  foil:       { id: 'foil',       name: '포일',       color: '#60a5fa', extraCost: 2, desc: '{C:chips}+50 칩{/}' },
  holo:       { id: 'holo',       name: '홀로그래픽', color: '#f472b6', extraCost: 3, desc: '{C:mult}+10 배수{/}' },
  polychrome: { id: 'polychrome', name: '폴리크롬',   color: '#f59e0b', extraCost: 5, desc: '{C:xmult}×1.5 배수{/}' },
  negative:   { id: 'negative',   name: '네거티브',   color: '#a78bfa', extraCost: 5, desc: '슬롯 {C:attention}+1{/}' }
};

export const SEALS = {
  gold:   { id: 'gold',   name: '골드 인장',   color: '#f2c14e', desc: '득점 시 {C:money}+$3{/} 획득' },
  red:    { id: 'red',    name: '레드 인장',   color: '#ef4444', desc: '이 카드의 효과 {C:attention}1회 재발동{/}' },
  blue:   { id: 'blue',   name: '블루 인장',   color: '#3b82f6', desc: '라운드 종료 시 손에 보유하면 마지막 족보의 {C:planet}행성{/} 생성' },
  purple: { id: 'purple', name: '퍼플 인장',   color: '#a855f7', desc: '버릴 때 무작위 {C:tarot}타로{/} 카드 생성' }
};

export const STICKERS = {
  eternal:    { id: 'eternal',    name: '영원',   color: '#ef4444', desc: '판매하거나 파괴할 수 없음' },
  perishable: { id: 'perishable', name: '소멸성', color: '#60a5fa', desc: '5라운드 후 비활성화' },
  rental:     { id: 'rental',     name: '임대',   color: '#f2c14e', desc: '구매가 $1, 매 라운드 종료 시 {C:money}-$3{/}' }
};
