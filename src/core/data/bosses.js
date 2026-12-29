/**
 * ROYAL FLUSH — 21 Boss Blinds (All 19 classic + Verdant Leaf & Cerulean Bell finishers)
 * Finisher bosses appear only on Ante 8, 16, 24...
 */

export const BOSS_DEFS = [
  // Classic bosses
  { id: 'hook',    name: '갈고리',       minAnte: 1, mult: 2, color: '#a84024', desc: '핸드 플레이마다 손패 {C:attention}2장{/} 무작위 버림' },
  { id: 'club',    name: '곤봉',         minAnte: 1, mult: 2, color: '#3c7a57', suit: 'C', desc: '모든 {C:attention}♣ 클럽{/} 카드 디버프' },
  { id: 'goad',    name: '가시',         minAnte: 1, mult: 2, color: '#7a3560', suit: 'S', desc: '모든 {C:attention}♠ 스페이드{/} 카드 디버프' },
  { id: 'head',    name: '머리',         minAnte: 1, mult: 2, color: '#8f3045', suit: 'H', desc: '모든 {C:attention}♥ 하트{/} 카드 디버프' },
  { id: 'window',  name: '창문',         minAnte: 1, mult: 2, color: '#8c6d3f', suit: 'D', desc: '모든 {C:attention}♦ 다이아몬드{/} 카드 디버프' },
  { id: 'psychic', name: '사이킥',       minAnte: 1, mult: 2, color: '#c48f1d', desc: '반드시 정확히 {C:attention}5장{/}을 플레이해야 득점' },
  { id: 'wall',    name: '거대 벽',      minAnte: 2, mult: 4, color: '#724296', desc: '초대형 블라인드 (목표 점수 {C:attention}×4{/})' },
  { id: 'flint',   name: '부싯돌',       minAnte: 2, mult: 2, color: '#c45323', desc: '기본 {C:chips}칩{/}과 {C:mult}배수{/}가 절반으로 감소' },
  { id: 'mouth',   name: '입',           minAnte: 2, mult: 2, color: '#9c4c70', desc: '이번 라운드 처음 낸 {C:attention}족보 1종{/}만 인정' },
  { id: 'water',   name: '절제',         minAnte: 2, mult: 2, color: '#2b7a9b', desc: '버리기 {C:mult}0회{/}로 시작' },
  { id: 'arm',     name: '팔',           minAnte: 2, mult: 2, color: '#4f46e5', desc: '플레이한 족보의 레벨 {C:mult}-1{/} (최소 Lv.1)' },
  { id: 'needle',  name: '바늘',         minAnte: 2, mult: 1, color: '#566b28', desc: '핸드 {C:attention}1회{/}만 플레이 가능 (목표 점수 ×1)' },
  { id: 'eye',     name: '눈',           minAnte: 3, mult: 2, color: '#2e54c9', desc: '이번 라운드에 이미 낸 족보 중복 플레이 불가' },
  { id: 'tooth',   name: '이빨',         minAnte: 3, mult: 2, color: '#a82222', desc: '플레이한 카드 1장당 {C:money}-$1{/} 차감' },
  { id: 'plant',   name: '식물',         minAnte: 4, mult: 2, color: '#3b735f', desc: '모든 {C:attention}페이스 카드(J·Q·K){/} 디버프' },
  { id: 'serpent', name: '뱀',           minAnte: 5, mult: 2, color: '#2f823c', desc: '플레이·버리기 후 항상 정확히 {C:attention}3장{/} 드로우' },
  // Finisher bosses (Ante 8 multiples)
  { id: 'acorn',          name: '호박색 도토리', minAnte: 8, finisher: true, mult: 2, color: '#c97a08', desc: '모든 조커를 뒤집고 무작위로 섞음' },
  { id: 'violet_vessel',  name: '보라색 그릇',   minAnte: 8, finisher: true, mult: 6, color: '#6d4cd6', desc: '극초대형 블라인드 (목표 점수 {C:attention}×6{/})' },
  { id: 'crimson',        name: '진홍색 심장',   minAnte: 8, finisher: true, mult: 2, color: '#9c1c26', desc: '매 핸드마다 무작위 조커 1장 비활성화' },
  { id: 'verdant_leaf',   name: '신록의 잎',     minAnte: 8, finisher: true, mult: 2, color: '#2e8c68', desc: '조커 1장을 판매하기 전까지 모든 카드 디버프' },
  { id: 'cerulean_bell',  name: '청람의 종',     minAnte: 8, finisher: true, mult: 2, color: '#0b7ed1', desc: '매 드로우마다 카드 1장을 강제 선택 상태로 고정' }
];

export const BOSS_MAP = Object.fromEntries(BOSS_DEFS.map(b => [b.id, b]));
