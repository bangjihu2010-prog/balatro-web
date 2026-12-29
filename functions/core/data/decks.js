/**
 * ROYAL FLUSH — 10 Decks (6 core Balatro decks + 4 iconic bonus decks)
 */

export const DECK_DEFS = [
  { id: 'red',       name: '레드 덱',       color: '#c82333', accent: '#ff5263', desc: '매 라운드 {C:mult}버리기 +1{/}' },
  { id: 'blue',      name: '블루 덱',       color: '#1d5fd6', accent: '#4ea3ff', desc: '매 라운드 {C:chips}핸드 +1{/}' },
  { id: 'yellow',    name: '옐로 덱',       color: '#c48617', accent: '#f6c851', desc: '시작 자금 {C:money}+$10{/} (총 $14)' },
  { id: 'green',     name: '그린 덱',       color: '#117a56', accent: '#36d399', desc: '이자 없음 · 라운드 종료 시 남은 핸드×{C:money}$2{/}, 남은 버리기×{C:money}$1{/}' },
  { id: 'checkered', name: '체커 덱',       color: '#6d28d9', accent: '#a78bfa', desc: '{C:attention}♠ 26장 + ♥ 26장{/}으로 시작' },
  { id: 'black',     name: '블랙 덱',       color: '#1e2433', accent: '#94a3b8', desc: '조커 슬롯 {C:attention}+1{/} · 매 라운드 {C:chips}핸드 -1{/}' },
  { id: 'magic',     name: '매직 덱',       color: '#7e22ce', accent: '#d8b4fe', desc: '{C:tarot}수정 구슬{/} 바우처 + {C:tarot}바보{/} 타로 2장 보유 시작' },
  { id: 'ghost',     name: '고스트 덱',     color: '#312e81', accent: '#818cf8', desc: '상점에 {C:spectral}유령 카드{/} 등장 · {C:spectral}주술{/} 1장 보유 시작' },
  { id: 'abandoned', name: '버려진 덱',     color: '#7c2d12', accent: '#fb923c', desc: '페이스 카드(J·Q·K) 없는 {C:attention}40장{/} 덱으로 시작' },
  { id: 'plasma',    name: '플라즈마 덱',   color: '#9d174d', accent: '#f472b6', desc: '득점 시 {C:chips}칩{/}과 {C:mult}배수{/}를 평균으로 균형화 · 블라인드 목표 {C:attention}×2{/}' }
];

export const DECK_MAP = Object.fromEntries(DECK_DEFS.map(d => [d.id, d]));
