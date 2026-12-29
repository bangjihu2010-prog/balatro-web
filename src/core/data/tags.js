/**
 * ROYAL FLUSH — 12 Skip Tags
 */

export const TAG_DEFS = [
  { id: 'investment',  name: '투자 태그',     color: '#f2c14e', glyph: '$', desc: '다음 보스 블라인드 격파 시 {C:money}+$25{/}' },
  { id: 'coupon',      name: '쿠폰 태그',     color: '#34d399', glyph: '%', desc: '다음 상점의 초기 진열 항목 전부 {C:money}$0{/}' },
  { id: 'free_reroll', name: 'D6 태그',       color: '#60a5fa', glyph: '🎲', desc: '다음 상점 리롤 시작 비용 {C:money}$0{/}' },
  { id: 'rare_joker',  name: '희귀 태그',     color: '#ff4d5e', glyph: '★', desc: '희귀 조커 1장 즉시 무료 획득 (슬롯 여유 시)' },
  { id: 'poly_joker',  name: '폴리크롬 태그', color: '#f472b6', glyph: '◈', desc: '폴리크롬 조커 1장 즉시 무료 획득' },
  { id: 'neg_joker',   name: '네거티브 태그', color: '#a78bfa', glyph: '◐', desc: '네거티브 조커 1장 즉시 무료 획득' },
  { id: 'foil_joker',  name: '포일 태그',     color: '#38bdf8', glyph: '✦', desc: '포일 조커 1장 즉시 무료 획득' },
  { id: 'holo_joker',  name: '홀로 태그',     color: '#e879f9', glyph: '✧', desc: '홀로그래픽 조커 1장 즉시 무료 획득' },
  { id: 'cash10',      name: '보너스 자금',   color: '#fbbf24', glyph: '₩', desc: '즉시 {C:money}+$10{/} 획득' },
  { id: 'economy',     name: '경제 태그',     color: '#eab308', glyph: '×2', desc: '현재 보유 자금을 2배로 증가 (최대 {C:money}+$40{/})' },
  { id: 'juggle',      name: '저글링 태그',   color: '#2dd4bf', glyph: '+3', desc: '다음 라운드 핸드 크기 {C:attention}+3{/}' },
  { id: 'orbital',     name: '궤도 태그',     color: '#2fb8c9', glyph: '◎', desc: '무작위 족보 1종을 즉시 {C:planet}+3 레벨{/} 강화' }
];

export const TAG_MAP = Object.fromEntries(TAG_DEFS.map(t => [t.id, t]));
