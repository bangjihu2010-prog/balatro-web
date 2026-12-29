/**
 * ROYAL FLUSH — 8 Cumulative Stakes (White → Gold)
 */

export const STAKE_DEFS = [
  { id: 1, key: 'white',  name: '화이트 스테이크', color: '#f1ede4', rim: '#a89f8f', desc: '기본 난이도' },
  { id: 2, key: 'red',    name: '레드 스테이크',   color: '#dc2626', rim: '#fca5a5', desc: '스몰 블라인드 보상금 없음 ({C:money}$0{/})' },
  { id: 3, key: 'green',  name: '그린 스테이크',   color: '#16a34a', rim: '#86efac', desc: '앤티별 필요 점수 상승 가속' },
  { id: 4, key: 'black',  name: '블랙 스테이크',   color: '#1f2937', rim: '#9ca3af', desc: '상점 조커에 {C:attention}영원{/} 스티커(판매·파괴 불가) 등장' },
  { id: 5, key: 'blue',   name: '블루 스테이크',   color: '#2563eb', rim: '#93c5fd', desc: '매 라운드 {C:mult}버리기 -1{/}' },
  { id: 6, key: 'purple', name: '퍼플 스테이크',   color: '#7c3aed', rim: '#c4b5fd', desc: '앤티별 필요 점수 한 단계 더 가속' },
  { id: 7, key: 'orange', name: '오렌지 스테이크', color: '#ea580c', rim: '#fdba74', desc: '상점 조커에 {C:attention}소멸성{/} 스티커(5라운드 후 비활성) 등장' },
  { id: 8, key: 'gold',   name: '골드 스테이크',   color: '#ca8a04', rim: '#fde047', desc: '상점 조커에 {C:money}임대{/} 스티커($1 구매, 매 라운드 -$3) 등장' }
];

export const STAKE_MAP = Object.fromEntries(STAKE_DEFS.map(s => [s.id, s]));
