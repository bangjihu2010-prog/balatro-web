/**
 * ROYAL FLUSH — 18 Vouchers (9 Tier-1 / Tier-2 Pairs)
 */

export const VOUCHER_DEFS = [
  { id: 'overstock',       name: '과잉 재고',       cost: 10, tier: 1, desc: '상점 카드 진열 슬롯 {C:attention}+1{/}' },
  { id: 'overstock_plus',  name: '과잉 재고+',      cost: 10, tier: 2, req: 'overstock', desc: '상점 카드 진열 슬롯 추가로 {C:attention}+1{/}' },

  { id: 'clearance',       name: '클리어런스 세일', cost: 10, tier: 1, desc: '상점 모든 항목 {C:money}25% 할인{/}' },
  { id: 'liquidation',     name: '폐업 정리',       cost: 10, tier: 2, req: 'clearance', desc: '상점 모든 항목 {C:money}50% 할인{/}' },

  { id: 'hone',            name: '연마',            cost: 10, tier: 1, desc: '포일·홀로·폴리크롬 등장 확률 {C:attention}×2{/}' },
  { id: 'glow_up',         name: '광택',            cost: 10, tier: 2, req: 'hone', desc: '포일·홀로·폴리크롬 등장 확률 {C:attention}×4{/}' },

  { id: 'reroll_surplus',  name: '리롤 잉여',       cost: 10, tier: 1, desc: '상점 기본 리롤 비용 {C:money}-$2{/}' },
  { id: 'reroll_glut',     name: '리롤 과잉',       cost: 10, tier: 2, req: 'reroll_surplus', desc: '상점 기본 리롤 비용 추가 {C:money}-$2{/}' },

  { id: 'crystal_ball',    name: '수정 구슬',       cost: 10, tier: 1, desc: '소모품 슬롯 {C:attention}+1{/}' },
  { id: 'observatory',     name: '천문대',          cost: 10, tier: 2, req: 'crystal_ball', desc: '보유 중인 행성 카드와 같은 족보 플레이 시 각 {C:xmult}×1.5 배수{/}' },

  { id: 'grabber',         name: '손잡이',          cost: 10, tier: 1, desc: '매 라운드 {C:chips}핸드 +1{/}' },
  { id: 'nacho_tong',      name: '나초 집게',       cost: 10, tier: 2, req: 'grabber', desc: '매 라운드 {C:chips}핸드 +1{/}' },

  { id: 'wasteful',        name: '낭비자',          cost: 10, tier: 1, desc: '매 라운드 {C:mult}버리기 +1{/}' },
  { id: 'recyclomancy',    name: '재활용술',        cost: 10, tier: 2, req: 'wasteful', desc: '매 라운드 {C:mult}버리기 +1{/}' },

  { id: 'seed_money',      name: '종잣돈',          cost: 10, tier: 1, desc: '라운드당 이자 상한 {C:money}$10{/}로 증가' },
  { id: 'money_tree',      name: '돈나무',          cost: 10, tier: 2, req: 'seed_money', desc: '라운드당 이자 상한 {C:money}$20{/}로 증가' },

  { id: 'paint_brush',     name: '붓',              cost: 10, tier: 1, desc: '핸드 크기 {C:attention}+1{/}' },
  { id: 'palette',         name: '팔레트',          cost: 10, tier: 2, req: 'paint_brush', desc: '핸드 크기 추가로 {C:attention}+1{/}' },

  { id: 'directors_cut',   name: '감독판',          cost: 10, tier: 1, desc: '앤티당 1회 {C:money}$10{/}로 보스 블라인드 리롤 가능' },
  { id: 'retcon',          name: '설정 변경',       cost: 10, tier: 2, req: 'directors_cut', desc: '{C:money}$10{/}로 보스 블라인드 무제한 리롤 가능' }
];

export const VOUCHER_MAP = Object.fromEntries(VOUCHER_DEFS.map(v => [v.id, v]));
