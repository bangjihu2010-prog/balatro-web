(function(global){
const module = { exports: {} };
const exports = module.exports;
/**
 * BALATRO-WEB Pure DOM-Free Game Engine (Stage 4)
 * Extracted directly from index.html (4d645be) for shared client/server calculation.
 * Zero DOM / window / document / SoundFX / animation dependencies.
 */
    const SUITS = ['S', 'H', 'C', 'D'];
    const SUIT_ORDER = { S: 0, H: 1, C: 2, D: 3 };
    const SUIT_SYMBOL = { S: '♠', H: '♥', C: '♣', D: '♦' };
    const SUIT_NAME = { S: '스페이드', H: '하트', C: '클럽', D: '다이아몬드' };
    const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
    const RANK_LABEL = { 2:'2',3:'3',4:'4',5:'5',6:'6',7:'7',8:'8',9:'9',10:'10',11:'J',12:'Q',13:'K',14:'A' };

    const SUIT_PALETTES = {
      vivid4:   { label: '4색 선명 (♥빨강 ♦파랑 ♣초록)', S: '#181c28', H: '#e11d48', C: '#059669', D: '#1d63ed' },
      balatro4: { label: '발라트로 고대비 (♥빨강 ♦주황 ♣파랑)', S: '#181c28', H: '#e11d48', C: '#1d63ed', D: '#f59e0b' },
      classic2: { label: '클래식 2색 (♥♦빨강 ♠♣검정)', S: '#111827', H: '#dc2626', C: '#111827', D: '#dc2626' }
    };

    const DECK_DEFS = [
      { id: 'red',       name: '레드 덱',   color: '#dc2626', desc: '매 라운드 버리기 +1' },
      { id: 'blue',      name: '블루 덱',   color: '#2563eb', desc: '매 라운드 핸드 +1' },
      { id: 'yellow',    name: '옐로우 덱', color: '#d97706', desc: '시작 자금 +$10 (총 $14)' },
      { id: 'green',     name: '그린 덱',   color: '#059669', desc: '이자 없음 / 남은 핸드×$2, 남은 버리기×$1' },
      { id: 'checkered', name: '체커 덱',   color: '#7c3aed', desc: '♠ 26장 + ♥ 26장으로 시작' },
      { id: 'black',     name: '블랙 덱',   color: '#1e293b', desc: '조커 슬롯 +1 / 매 라운드 핸드 -1' }
    ];
    const DECK_MAP = Object.fromEntries(DECK_DEFS.map(d => [d.id, d]));

    const HAND_DEFS = [
      { id: 'flush_five',  name: '플러시 파이브',    chips: 160, mult: 16, addChips: 50, addMult: 3, planet: '에리스',   secret: true },
      { id: 'flush_house', name: '플러시 하우스',    chips: 140, mult: 14, addChips: 40, addMult: 4, planet: '세레스',   secret: true },
      { id: 'five_kind',   name: '파이브 카드',      chips: 120, mult: 12, addChips: 35, addMult: 3, planet: '행성 X',   secret: true },
      { id: 'str_flush',   name: '스트레이트 플러시', chips: 100, mult: 8,  addChips: 40, addMult: 4, planet: '해왕성',   secret: false },
      { id: 'four_kind',   name: '포카드',          chips: 60,  mult: 7,  addChips: 30, addMult: 3, planet: '화성',     secret: false },
      { id: 'full_house',  name: '풀하우스',        chips: 40,  mult: 4,  addChips: 25, addMult: 2, planet: '지구',     secret: false },
      { id: 'flush',       name: '플러시',          chips: 35,  mult: 4,  addChips: 15, addMult: 2, planet: '목성',     secret: false },
      { id: 'straight',    name: '스트레이트',      chips: 30,  mult: 4,  addChips: 30, addMult: 3, planet: '토성',     secret: false },
      { id: 'three_kind',  name: '트리플',          chips: 30,  mult: 3,  addChips: 20, addMult: 2, planet: '금성',     secret: false },
      { id: 'two_pair',    name: '투페어',          chips: 20,  mult: 2,  addChips: 20, addMult: 1, planet: '천왕성',   secret: false },
      { id: 'one_pair',    name: '원페어',          chips: 10,  mult: 2,  addChips: 15, addMult: 1, planet: '수성',     secret: false },
      { id: 'high_card',   name: '하이카드',        chips: 5,   mult: 1,  addChips: 10, addMult: 1, planet: '명왕성',   secret: false }
    ];
    const HAND_MAP = Object.fromEntries(HAND_DEFS.map(h => [h.id, h]));
    const ANTE_BASE = [0, 300, 800, 2000, 5000, 11000, 20000, 35000, 50000];

    const TAG_DEFS = [
      { id: 'investment',  name: '투자 태그',   icon: '💰', desc: '보스 블라인드 격파 시 +$25' },
      { id: 'coupon',      name: '쿠폰 태그',   icon: '🎟️', desc: '다음 상점 초기 진열 카드 전부 $0' },
      { id: 'free_reroll', name: '무료 리롤',   icon: '🔄', desc: '다음 상점 첫 리롤 $0' },
      { id: 'rare_joker',  name: '희귀 태그',   icon: '🌟', desc: '희귀 조커 1장 즉시 무료 획득' },
      { id: 'poly_joker',  name: '폴리크롬',    icon: '🌈', desc: '폴리크롬 조커 1장 즉시 무료 획득' },
      { id: 'neg_joker',   name: '네거티브',    icon: '🌑', desc: '네거티브 조커 1장 즉시 무료 획득' },
      { id: 'cash10',      name: '보너스 자금', icon: '💵', desc: '즉시 +$10 획득' }
    ];
    const TAG_MAP = Object.fromEntries(TAG_DEFS.map(t => [t.id, t]));

    const BOSS_DEFS = [
      { id: 'wall',    name: '거대 벽',       desc: '목표 점수 2배 증가' },
      { id: 'flint',   name: '부싯돌',        desc: '기본 칩과 배수가 절반이 됨' },
      { id: 'mouth',   name: '입',            desc: '이번 라운드 첫 플레이 족보 1종만 인정' },
      { id: 'hook',    name: '갈고리',        desc: '핸드 플레이마다 손패 2장 무작위 버림' },
      { id: 'water',   name: '절제',          desc: '버리기 0회로 시작' },
      { id: 'psychic', name: '사이킥',        desc: '반드시 정확히 5장을 플레이해야 함' },
      { id: 'club',    name: '곤봉',          desc: '모든 ♣ 클럽 카드 디버프', suit: 'C' },
      { id: 'goad',    name: '가시',          desc: '모든 ♠ 스페이드 카드 디버프', suit: 'S' },
      { id: 'suit_h',  name: '머리',          desc: '모든 ♥ 하트 카드 디버프', suit: 'H' },
      { id: 'suit_d',  name: '창문',          desc: '모든 ♦ 다이아몬드 카드 디버프', suit: 'D' },
      { id: 'eye',     name: '눈',           desc: '이번 라운드에서 낸 족보 중복 플레이 불가' },
      { id: 'tooth',   name: '이빨',         desc: '플레이한 카드 1장당 $1 차감' },
      { id: 'arm',     name: '팔',           desc: '플레이한 족보의 레벨 1 감소 (최소 Lv.1)' },
      { id: 'plant',   name: '식물',         desc: '모든 페이스 카드(J, Q, K) 디버프' },
      { id: 'needle',  name: '바늘',         desc: '핸드 1회만 플레이 가능 (목표 점수 낮음)' },
      { id: 'serpent', name: '뱀',           desc: '플레이 또는 버리기 후 항상 3장 드로우' },
      { id: 'acorn',   name: '호박색 도토리', desc: '모든 조커를 뒤집고 무작위로 섞음' },
      { id: 'violet_vessel', name: '보라색 그릇', desc: '매우 큰 블라인드 (목표 점수 3배)' },
      { id: 'crimson', name: '진홍색 심장',   desc: '매 핸드마다 무작위 조커 1장 비활성화' }
    ];

    const JOKER_DEFS = [
      { id: 'joker',       name: '기본 조커',     cost: 2, rarity: 'common',   desc: '+4 배수' },
      { id: 'greedy',      name: '탐욕의 조커',   cost: 5, rarity: 'common',   desc: '득점한 ♦ 카드당 +3 배수' },
      { id: 'lusty',       name: '색욕의 조커',   cost: 5, rarity: 'common',   desc: '득점한 ♥ 카드당 +3 배수' },
      { id: 'wrathful',    name: '분노의 조커',   cost: 5, rarity: 'common',   desc: '득점한 ♠ 카드당 +3 배수' },
      { id: 'gluttonous',  name: '폭식의 조커',   cost: 5, rarity: 'common',   desc: '득점한 ♣ 카드당 +3 배수' },
      { id: 'clever',      name: '영리한 조커',   cost: 4, rarity: 'common',   desc: '투페어 포함 시 +80 칩' },
      { id: 'half',        name: '반쪽 조커',     cost: 5, rarity: 'common',   desc: '3장 이하 플레이 시 +20 배수' },
      { id: 'banner',      name: '배너',         cost: 5, rarity: 'common',   desc: '남은 버리기 1회당 +30 칩' },
      { id: 'mystic',      name: '미스틱 서밋',   cost: 5, rarity: 'common',   desc: '남은 버리기 0회일 때 +15 배수' },
      { id: 'green',       name: '그린 조커',     cost: 4, rarity: 'common',   desc: '플레이당 +1배수, 버리기당 -1배수 누적' },
      { id: 'scholar',     name: '학자',         cost: 4, rarity: 'common',   desc: '득점한 A 카드당 +20 칩, +4 배수' },
      { id: 'even_steven', name: '짝수 스티븐',   cost: 4, rarity: 'common',   desc: '득점한 짝수(2,4,6,8,10) 카드당 +4 배수' },
      { id: 'odd_todd',    name: '홀수 토드',     cost: 4, rarity: 'common',   desc: '득점한 홀수(A,9,7,5,3) 카드당 +31 칩' },
      { id: 'arrowhead',   name: '화살촉',       cost: 7, rarity: 'uncommon', desc: '득점한 ♠ 카드당 +50 칩' },
      { id: 'onyx',        name: '옥석',         cost: 7, rarity: 'uncommon', desc: '득점한 ♣ 카드당 +7 배수' },
      { id: 'bloodstone',  name: '혈석',         cost: 7, rarity: 'uncommon', desc: '득점한 ♥ 카드당 1/2 확률로 ×1.5 배수' },
      { id: 'rough_gem',   name: '원석',         cost: 7, rarity: 'uncommon', desc: '득점한 ♦ 카드당 +$1 획득' },
      { id: 'mime',        name: '마임',         cost: 5, rarity: 'uncommon', desc: '손에 남은 카드(강철·골드 등) 효과 1회 재발동' },
      { id: 'steel_joker', name: '스틸 조커',     cost: 7, rarity: 'uncommon', desc: '덱의 강철 카드 1장당 ×0.2 배수 추가' },
      { id: 'constell',    name: '별자리',       cost: 6, rarity: 'uncommon', desc: '행성 카드 사용당 ×0.1 배수 누적' },
      { id: 'card_sharp',  name: '카드 샤프',     cost: 6, rarity: 'uncommon', desc: '이번 라운드 이미 낸 족보 재사용 시 ×3 배수' },
      { id: 'golden',      name: '황금 조커',     cost: 4, rarity: 'common',   desc: '라운드 종료 시 +$4 획득' },
      { id: 'gros_michel', name: '그로 미셸',     cost: 5, rarity: 'common',   desc: '+15 배수 (라운드 종료 시 1/6 확률 소멸)' },
      { id: 'cavendish',   name: '캐번디시',      cost: 4, rarity: 'common',   desc: '×3 배수 (라운드 종료 시 1/1000 확률 소멸)' },
      { id: 'blueprint',   name: '청사진',       cost: 10, rarity: 'rare',    desc: '바로 오른쪽 조커의 능력을 복제합니다' },
      { id: 'brainstorm',      name: '브레인스토밍',   cost: 10, rarity: 'rare',      desc: '가장 왼쪽 조커의 능력을 복제합니다' },
      { id: 'baron',           name: '배런',           cost: 8,  rarity: 'rare',      desc: '손에 든 K(킹) 카드당 ×1.5 배수' },
      { id: 'idol',            name: '우상',           cost: 6,  rarity: 'uncommon',  desc: '매 라운드 덱의 특정 카드 1종 득점 시 ×2 배수' },
      { id: 'sock_and_buskin', name: '삭 앤 버스킨',   cost: 6,  rarity: 'uncommon',  desc: '플레이한 페이스 카드(J·Q·K) 1회 재발동' },
      { id: 'triboulet',       name: '트리불렛',       cost: 20, rarity: 'legendary', desc: '득점한 K·Q 카드당 ×2 배수 (영혼 획득 전용)' },
      { id: 'perkeo',          name: '페르케오',       cost: 20, rarity: 'legendary', desc: '상점 종료 시 보유 소모품 1장 네거티브 복제 (영혼 획득 전용)' }
    ];
    const JOKER_MAP = Object.fromEntries(JOKER_DEFS.map(j => [j.id, j]));

    const TAROT_DEFS = [
      { id: 'magician',   name: '마법사',   need: [1,2], desc: '선택한 카드 최대 2장을 럭키(1/5 +20배수, 1/15 +$20)로 강화' },
      { id: 'hierophant', name: '교황',     need: [1,2], desc: '선택한 카드 최대 2장에 보너스(+30칩) 영구 부여' },
      { id: 'empress',    name: '여황제',   need: [1,2], desc: '선택한 카드 최대 2장에 배수(+4배수) 영구 부여' },
      { id: 'justice',    name: '정의',     need: [1,1], desc: '선택한 카드 1장을 유리(×2배수, 1/4 파괴)로 강화' },
      { id: 'chariot',    name: '전차',     need: [1,1], desc: '선택한 카드 1장을 강철(손 보유 시 ×1.5배수)로 강화' },
      { id: 'tower',      name: '탑',       need: [1,1], desc: '선택한 카드 1장을 스톤(+50칩, 숫자/문양 없음)으로 변환' },
      { id: 'devil',      name: '악마',     need: [1,1], desc: '선택한 카드 1장을 골드(라운드 종료 시 손 보유 +$3)로 강화' },
      { id: 'hanged',     name: '교수형',   need: [1,2], desc: '선택한 카드 최대 2장을 덱에서 영구 삭제' },
      { id: 'strength',   name: '힘',       need: [1,2], desc: '선택한 카드 최대 2장의 숫자를 +1 증가 (K→A, A→2)' },
      { id: 'death',      name: '죽음',     need: [2,2], desc: '2장 선택: 왼쪽 카드를 오른쪽 카드로 완전 복제' },
      { id: 'hermit',     name: '은둔자',   need: [0,0], desc: '보유 자금을 2배로 증가 (최대 +$20)' },
      { id: 'temperance', name: '절제',     need: [0,0], desc: '보유 조커들의 판매가 총합만큼 자금 획득 (최대 +$50)' },
      { id: 'fool',       name: '바보',     need: [0,0], desc: '직전에 사용한 타로 또는 행성 카드 1장 생성' },
      { id: 'sun',        name: '태양',     need: [1,3], desc: '선택한 카드 최대 3장을 ♥ 하트로 변환' },
      { id: 'star',       name: '별',       need: [1,3], desc: '선택한 카드 최대 3장을 ♦ 다이아몬드로 변환' },
      { id: 'moon',       name: '달',       need: [1,3], desc: '선택한 카드 최대 3장을 ♣ 클럽으로 변환' },
      { id: 'world',      name: '세계',     need: [1,3], desc: '선택한 카드 최대 3장을 ♠ 스페이드로 변환' },
      { id: 'wheel_of_fortune', name: '운명의 수레바퀴', need: [0,0], desc: '1/4 확률로 무작위 조커 1장에 포일/홀로/폴리크롬 부여' },
      { id: 'judgement',  name: '심판',     need: [0,0], desc: '조커 슬롯이 비어 있으면 무작위 조커 1장 생성' }
    ];
    const TAROT_MAP = Object.fromEntries(TAROT_DEFS.map(t => [t.id, t]));

    const SPECTRAL_DEFS = [
      { id: 'aura',    name: '오라',   need: [1,1], desc: '선택한 카드 1장에 포일/홀로/폴리크롬 에디션 부여' },
      { id: 'dejavu',  name: '데자뷰', need: [1,1], desc: '선택한 카드 1장에 레드 봉인(효과 1회 재발동) 부여' },
      { id: 'talisman',name: '부적',   need: [1,1], desc: '선택한 카드 1장에 골드 봉인(득점 시 +$3) 부여' },
      { id: 'wraith',  name: '환상',   need: [0,0], desc: '희귀 조커 1장 즉시 생성 (자금 $0이 됨)' },
      { id: 'soul',    name: '영혼',   need: [0,0], desc: '전설 조커 1장 즉시 생성 (트리불렛/페르케오)' },
      { id: 'black_hole', name: '블랙홀', need: [0,0], desc: '모든 12개 포커 족보 레벨 +1' },
      { id: 'ectoplasm',  name: '심령체', need: [0,0], desc: '무작위 조커 1장에 네거티브 부여, 핸드 크기 -1' },
      { id: 'immolate',   name: '제물',   need: [0,0], desc: '손/덱 무작위 카드 5장 파괴, +$20 획득' },
      { id: 'hex',        name: '주술',   need: [0,0], desc: '무작위 조커 1장에 폴리크롬 부여, 나머지 파괴' },
      { id: 'ankh',       name: '앙크',   need: [0,0], desc: '무작위 조커 1장 복제, 나머지 모두 파괴' },
      { id: 'cryptid',    name: '미확인', need: [1,1], desc: '선택한 카드 1장의 복제본 2장을 핸드/덱에 추가' },
      { id: 'medium',     name: '영매',   need: [1,1], desc: '선택한 카드 1장에 퍼플 봉인(버릴 때 타로 생성) 부여' }
    ];
    const SPECTRAL_MAP = Object.fromEntries(SPECTRAL_DEFS.map(s => [s.id, s]));

    const VOUCHER_DEFS = [
      { id: 'overstock',    name: '과잉 재고',       cost: 10, desc: '상점 카드 진열 슬롯 +1 (기존 진열 유지)' },
      { id: 'grabber',      name: '손잡이',         cost: 10, desc: '매 라운드 핸드 횟수 +1' },
      { id: 'wasteful',     name: '낭비자',         cost: 10, desc: '매 라운드 버리기 횟수 +1' },
      { id: 'crystal_ball', name: '수정구',         cost: 10, desc: '소모품 슬롯 +1 (최대 3칸)' },
      { id: 'clearance',    name: '클리어런스 세일', cost: 10, desc: '상점 모든 항목 25% 할인' },
      { id: 'seed_money',   name: '종자돈',         cost: 10, desc: '라운드당 이자 상한 $5 → $10 ($50 기준)' },
      { id: 'money_tree',   name: '돈나무',         cost: 10, req: 'seed_money', desc: '라운드당 이자 상한 $10 → $20 ($100 기준)' },
      { id: 'observatory',  name: '관측소',         cost: 10, req: 'crystal_ball', desc: '보유한 행성 카드와 같은 족보 플레이 시 각 ×1.5 배수' }
    ];
    const VOUCHER_MAP = Object.fromEntries(VOUCHER_DEFS.map(v => [v.id, v]));

    const PACK_DEFS = [
      { id: 'arcana',          cat: 'arcana',    weight: 4,    name: '아르카나 팩',        cost: 4, count: 3, pick: 1, tag: '타로 3장 중 1장',   desc: '타로 카드 3장 중 1장을 선택해 즉시 사용합니다.' },
      { id: 'jumbo_arcana',    cat: 'arcana',    weight: 2,    name: '점보 아르카나 팩',   cost: 6, count: 5, pick: 1, tag: '타로 5장 중 1장',   desc: '타로 카드 5장 중 1장을 선택해 즉시 사용합니다.' },
      { id: 'mega_arcana',     cat: 'arcana',    weight: 0.5,  name: '메가 아르카나 팩',   cost: 8, count: 5, pick: 2, tag: '타로 5장 중 2장',   desc: '타로 카드 5장 중 2장을 선택해 즉시 사용합니다.' },
      { id: 'celestial',       cat: 'celestial', weight: 4,    name: '천체 팩',            cost: 4, count: 3, pick: 1, tag: '행성 3장 중 1장',   desc: '행성 카드 3장 중 1장을 선택해 족보를 강화합니다.' },
      { id: 'jumbo_celestial', cat: 'celestial', weight: 2,    name: '점보 천체 팩',       cost: 6, count: 5, pick: 1, tag: '행성 5장 중 1장',   desc: '행성 카드 5장 중 1장을 선택해 족보를 강화합니다.' },
      { id: 'mega_celestial',  cat: 'celestial', weight: 0.5,  name: '메가 천체 팩',       cost: 8, count: 5, pick: 2, tag: '행성 5장 중 2장',   desc: '행성 카드 5장 중 2장을 선택해 족보를 강화합니다.' },
      { id: 'standard',        cat: 'standard',  weight: 4,    name: '스탠다드 팩',        cost: 4, count: 3, pick: 1, tag: '트럼프 3장 중 1장', desc: '트럼프 카드 3장 중 1장을 덱에 영구 추가합니다.' },
      { id: 'jumbo_standard',  cat: 'standard',  weight: 2,    name: '점보 스탠다드 팩',   cost: 6, count: 5, pick: 1, tag: '트럼프 5장 중 1장', desc: '트럼프 카드 5장 중 1장을 덱에 영구 추가합니다.' },
      { id: 'mega_standard',   cat: 'standard',  weight: 0.5,  name: '메가 스탠다드 팩',   cost: 8, count: 5, pick: 2, tag: '트럼프 5장 중 2장', desc: '트럼프 카드 5장 중 2장을 덱에 영구 추가합니다.' },
      { id: 'buffoon',         cat: 'buffoon',   weight: 1.2,  name: '버푼 팩',            cost: 4, count: 2, pick: 1, tag: '조커 2장 중 1장',   desc: '조커 2장 중 1장을 선택해 슬롯에 추가합니다.' },
      { id: 'jumbo_buffoon',   cat: 'buffoon',   weight: 0.6,  name: '점보 버푼 팩',       cost: 6, count: 4, pick: 1, tag: '조커 4장 중 1장',   desc: '조커 4장 중 1장을 선택해 슬롯에 추가합니다.' },
      { id: 'mega_buffoon',    cat: 'buffoon',   weight: 0.15, name: '메가 버푼 팩',       cost: 8, count: 4, pick: 2, tag: '조커 4장 중 2장',   desc: '조커 4장 중 2장을 선택해 슬롯에 추가합니다.' },
      { id: 'spectral',        cat: 'spectral',  weight: 0.6,  name: '스펙트럴 팩',        cost: 4, count: 2, pick: 1, tag: '유령 2장 중 1장',   desc: '유령 카드 2장 중 1장을 선택해 즉시 사용합니다.' },
      { id: 'jumbo_spectral',  cat: 'spectral',  weight: 0.3,  name: '점보 스펙트럴 팩',   cost: 6, count: 4, pick: 1, tag: '유령 4장 중 1장',   desc: '유령 카드 4장 중 1장을 선택해 즉시 사용합니다.' },
      { id: 'mega_spectral',   cat: 'spectral',  weight: 0.07, name: '메가 스펙트럴 팩',   cost: 8, count: 4, pick: 2, tag: '유령 4장 중 2장',   desc: '유령 카드 4장 중 2장을 선택해 즉시 사용합니다.' }
    ];
    const PACK_MAP = Object.fromEntries(PACK_DEFS.map(p => [p.id, p]));

    const STAKE_DEFS = [
      { id: 1, name: '화이트 스테이크', color: '#f8fafc', desc: '기본 난이도' },
      { id: 2, name: '레드 스테이크',   color: '#ef4444', desc: '스몰 블라인드 보상금 $0' },
      { id: 3, name: '그린 스테이크',   color: '#22c55e', desc: '목표 점수 ×1.25 가속' },
      { id: 4, name: '블랙 스테이크',   color: '#475569', desc: '상점 시작 리롤 비용 +$1' },
      { id: 5, name: '블루 스테이크',   color: '#3b82f6', desc: '버리기 횟수 -1' },
      { id: 6, name: '퍼플 스테이크',   color: '#a855f7', desc: '목표 점수 ×1.5 가속' },
      { id: 7, name: '오렌지 스테이크', color: '#f97316', desc: '부스터 팩 가격 +$1' },
      { id: 8, name: '골드 스테이크',   color: '#eab308', desc: '핸드 크기 -1' }
    ];


// ── Deterministic Seeded RNG (Mulberry32) ─────────────────────────────────
function createSeededRng(seed = 1) {
  let a = (Number(seed) >>> 0) || 1;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cloneState(s) {
  return JSON.parse(JSON.stringify(s));
}

function shuffleWithRng(arr, rng = createSeededRng(1)) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sortCards(cards, mode = 'rank') {
  return cards.slice().sort((a, b) => {
    const aStone = a.enh === 'stone' ? 1 : 0;
    const bStone = b.enh === 'stone' ? 1 : 0;
    if (aStone !== bStone) return aStone - bStone;
    if (mode === 'suit') {
      if (a.suit !== b.suit) return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
      return b.rank - a.rank;
    }
    if (b.rank !== a.rank) return b.rank - a.rank;
    return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
  });
}

function createInitialDeck(deckId = 'red', nextUid = (() => { let n = 0; return (p = 'c') => `${p}_${++n}`; })()) {
  const deck = [];
  const suits = deckId === 'checkered' ? ['S', 'S', 'H', 'H'] : SUITS;
  for (const s of suits) {
    for (const r of RANKS) {
      deck.push({ id: nextUid('c'), suit: s, rank: r, enh: null, edition: null, seal: null });
    }
  }
  return deck;
}

function getCardChips(c) {
  return c.enh === 'stone' ? 50 : (c.rank === 14 ? 11 : c.rank >= 11 ? 10 : c.rank);
}

function cardHasSuit(c, s) {
  return c.enh !== 'stone' && (c.enh === 'wild' || c.suit === s);
}

function applyDiscount(state, p) {
  return (state && Array.isArray(state.vouchers) && state.vouchers.includes('clearance'))
    ? Math.max(1, Math.floor(p * 0.75))
    : p;
}

function getEditionExtraCost(ed) {
  return (ed === 'foil' || ed === 'holo') ? 2 : (ed === 'poly' || ed === 'neg') ? 4 : 0;
}

function getJokerBuyPrice(state, id, ed) {
  return applyDiscount(state, JOKER_MAP[id].cost + getEditionExtraCost(ed));
}

function getJokerSellPrice(j) {
  return Math.max(1, Math.floor((JOKER_MAP[j.id].cost + getEditionExtraCost(j.edition)) / 2));
}

function getEffectiveMaxJokers(state) {
  return state.maxJokers + (state.jokers || []).filter(j => j.edition === 'neg').length;
}

function getEffectiveMaxCons(state) {
  return state.maxCons + (state.consumables || []).filter(c => c.edition === 'neg').length;
}

function getEffectiveJokerTarget(jokers, index) {
  const visited = new Set();
  let cur = index;
  while (cur >= 0 && cur < jokers.length) {
    if (visited.has(cur)) return null;
    visited.add(cur);
    const j = jokers[cur];
    if (!j || j.disabled) return null;
    if (j.id === 'blueprint') cur += 1;
    else if (j.id === 'brainstorm') cur = 0;
    else return j;
  }
  return null;
}

function isCardDebuffed(state, c) {
  if (!state || state.blindIndex !== 2 || !state.boss) return false;
  if (state.boss.suit && cardHasSuit(c, state.boss.suit)) return true;
  if (state.boss.id === 'plant' && c.enh !== 'stone' && c.rank >= 11 && c.rank <= 13) return true;
  return false;
}

function evaluateHand(cards) {
  if (!cards || !cards.length) return null;
  const stones = cards.filter(c => c.enh === 'stone');
  const normal = cards.filter(c => c.enh !== 'stone');
  if (!normal.length) return { id: 'high_card', scoring: stones.slice(), containsTwoPair: false };

  const byRank = {};
  for (const c of normal) (byRank[c.rank] ||= []).push(c);
  const groups = Object.values(byRank).sort((a, b) => b.length - a.length || b[0].rank - a[0].rank);

  let isFlush = false;
  if (normal.length === 5) {
    for (const s of SUITS) if (normal.every(c => cardHasSuit(c, s))) { isFlush = true; break; }
  }
  let isStraight = false;
  if (normal.length === 5 && groups.length === 5) {
    const sr = normal.map(c => c.rank).sort((a, b) => a - b);
    if (sr[4] - sr[0] === 4 || sr.join(',') === '2,3,4,5,14') isStraight = true;
  }

  const containsTwoPair = groups[0].length >= 2 && groups[1] && groups[1].length >= 2;
  let id = 'high_card';
  let scoring = [normal.slice().sort((a, b) => b.rank - a.rank)[0]];

  if (groups[0].length >= 5 && isFlush) { id = 'flush_five'; scoring = normal.slice(); }
  else if (groups[0].length === 3 && groups[1] && groups[1].length === 2 && isFlush) { id = 'flush_house'; scoring = normal.slice(); }
  else if (groups[0].length >= 5) { id = 'five_kind'; scoring = groups[0].slice(0, 5); }
  else if (isFlush && isStraight) { id = 'str_flush'; scoring = normal.slice(); }
  else if (groups[0].length === 4) { id = 'four_kind'; scoring = groups[0].slice(); }
  else if (groups[0].length === 3 && groups[1] && groups[1].length === 2) { id = 'full_house'; scoring = normal.slice(); }
  else if (isFlush) { id = 'flush'; scoring = normal.slice(); }
  else if (isStraight) { id = 'straight'; scoring = normal.slice(); }
  else if (groups[0].length === 3) { id = 'three_kind'; scoring = groups[0].slice(); }
  else if (containsTwoPair) { id = 'two_pair'; scoring = [...groups[0], ...groups[1]]; }
  else if (groups[0].length === 2) { id = 'one_pair'; scoring = groups[0].slice(); }

  return { id, scoring: [...scoring, ...stones], containsTwoPair };
}

function getHandStats(state, handId) {
  const def = HAND_MAP[handId];
  const lv = (state && state.handLevels && state.handLevels[handId]) || 1;
  return { level: lv, chips: def.chips + (lv - 1) * def.addChips, mult: def.mult + (lv - 1) * def.addMult };
}

function getUnlockedHands(state) {
  return HAND_DEFS.filter(h => !h.secret || ((state && state.handPlays && state.handPlays[h.id]) || 0) > 0);
}

function formatScore(n) {
  if (!Number.isFinite(n)) return '∞';
  const a = Math.abs(n);
  if (a >= 1e12) return n.toExponential(2);
  return Math.floor(n).toLocaleString('ko-KR');
}

function calcTargetScore(state, ante, blindIdx) {
  let base;
  if (ante <= 8) {
    base = ANTE_BASE[ante];
  } else {
    const a = 50000, b = 1.6, c = ante - 8, d = 1 + 0.2 * (ante - 8);
    const raw = Math.floor(a * Math.pow(b + Math.pow(0.75 * c, d), c));
    if (!Number.isFinite(raw)) return raw;
    const mag = Math.pow(10, Math.floor(Math.log10(raw) - 1));
    base = Math.floor(raw / mag) * mag;
  }
  const stakeScale = (state && state.stake >= 6) ? 1.5 : (state && state.stake >= 3) ? 1.25 : 1;
  base = Math.floor(base * stakeScale);
  const isBoss = blindIdx === 2 && state && state.boss;
  const mult = blindIdx === 0 ? 1 : blindIdx === 1 ? 1.5 : (isBoss && state.boss.id === 'needle') ? 1 : (isBoss && state.boss.id === 'violet_vessel') ? 6 : 2;
  let target = Math.floor(base * mult);
  if (isBoss && state.boss.id === 'wall') target = Math.floor(target * 2);
  return target;
}

function pickIdolTarget(deck, rng = createSeededRng(1)) {
  const pool = (deck || []).filter(c => c.enh !== 'stone');
  if (!pool.length) return { rank: 14, suit: 'S' };
  const pick = pool[Math.floor(rng() * pool.length)];
  return { rank: pick.rank, suit: pick.suit };
}

function rollJokerEdition(rng = createSeededRng(1)) {
  const er = rng();
  if (er < 0.02) return 'foil';
  if (er < 0.034) return 'holo';
  if (er < 0.037) return 'poly';
  if (er < 0.04) return 'neg';
  return null;
}

function pickRandomJokerDef(state, forcedRarity = null, rng = createSeededRng(1)) {
  const owned = new Set((state.jokers || []).map(j => j.id));
  const eligible = JOKER_DEFS.filter(j => {
    if (j.rarity === 'legendary') return false;
    if (j.id === 'gros_michel' && state.grosExtinct) return false;
    if (j.id === 'cavendish' && !state.grosExtinct) return false;
    return true;
  });
  let rarity = forcedRarity;
  if (!rarity) {
    const rr = rng();
    rarity = rr < 0.70 ? 'common' : rr < 0.95 ? 'uncommon' : 'rare';
  }
  let pool = eligible.filter(j => !owned.has(j.id) && j.rarity === rarity);
  if (!pool.length) pool = eligible.filter(j => j.rarity === rarity);
  if (!pool.length) pool = eligible.filter(j => !owned.has(j.id));
  if (!pool.length) pool = eligible;
  return pool[Math.floor(rng() * pool.length)];
}

function rollSingleShopItem(state, free = false, rng = createSeededRng(1)) {
  const r = rng() * 28;
  if (r < 20) {
    const def = pickRandomJokerDef(state, null, rng);
    const ed = rollJokerEdition(rng);
    return { kind: 'joker', id: def.id, edition: ed, cost: free ? 0 : getJokerBuyPrice(state, def.id, ed), sold: false };
  } else if (r < 24) {
    const def = TAROT_DEFS[Math.floor(rng() * TAROT_DEFS.length)];
    return { kind: 'tarot', id: def.id, cost: free ? 0 : applyDiscount(state, 3), sold: false };
  } else {
    const u = getUnlockedHands(state);
    const def = u[Math.floor(rng() * u.length)];
    return { kind: 'planet', id: def.id, cost: free ? 0 : applyDiscount(state, 3), sold: false };
  }
}

function rollShopStock(state, consumeTags = false, rng = createSeededRng(1)) {
  const next = cloneState(state);
  const hasCoupon = consumeTags && Array.isArray(next.activeTags) && next.activeTags.includes('coupon');
  const cards = [];
  for (let i = 0; i < (next.shopSlots || 2); i++) {
    cards.push(rollSingleShopItem(next, hasCoupon, rng));
  }
  const packPool = PACK_DEFS.slice();
  const pickedPacks = [];
  for (let i = 0; i < 2 && packPool.length; i++) {
    const totalW = packPool.reduce((sum, p) => sum + (p.weight || 1), 0);
    let r = rng() * totalW;
    let idx = 0;
    for (let j = 0; j < packPool.length; j++) {
      r -= (packPool[j].weight || 1);
      if (r <= 0) { idx = j; break; }
    }
    pickedPacks.push(packPool.splice(idx, 1)[0]);
  }
  const packs = pickedPacks.map(p => ({
    id: p.id,
    cost: applyDiscount(next, p.cost + (next.stake >= 7 ? 1 : 0)),
    sold: false
  }));
  if (hasCoupon) next.activeTags.splice(next.activeTags.indexOf('coupon'), 1);
  next.shop = { cards, packs };
  return next;
}

function getRerollCost(state, rerollTax = 0) {
  const base = state.rerollCost === 0 ? 0 : (state.rerollCost || (state.stake >= 4 ? 6 : 5));
  return base + Math.max(0, Number(rerollTax) || 0);
}

// ── Pure Hand Resolution Pipeline (zero DOM / animation) ──────────────────
function resolvePlayedHand(inputState, selectedIds, rng = createSeededRng(1)) {
  const s = cloneState(inputState);
  const selSet = new Set(selectedIds || []);
  const played = (s.hand || []).filter(c => selSet.has(c.id));
  if (!played.length) {
    return { blocked: true, blockReason: 'empty', ev: null, handType: null, chips: 0, mult: 0, finalScore: 0, brokenGlass: [], moneyDelta: 0, events: [], nextState: s };
  }
  if (s.blindIndex === 2 && s.boss && s.boss.id === 'psychic' && played.length !== 5) {
    return { blocked: true, blockReason: 'psychic', ev: null, handType: null, chips: 0, mult: 0, finalScore: 0, brokenGlass: [], moneyDelta: 0, events: [], nextState: s };
  }

  const events = [];
  const startMoney = s.money || 0;
  s.hand = (s.hand || []).filter(c => !selSet.has(c.id));
  if (!Array.isArray(s.discardPile)) s.discardPile = [];
  s.discardPile.push(...played);
  s.selectedIds = [];
  s.handsLeft = (s.handsLeft || 0) - 1;
  s.playedHandsThisRound = Array.isArray(s.playedHandsThisRound) ? s.playedHandsThisRound : [];
  s.handPlays = s.handPlays || {};
  s.handLevels = s.handLevels || {};
  s.jokers = Array.isArray(s.jokers) ? s.jokers : [];
  s.consumables = Array.isArray(s.consumables) ? s.consumables : [];
  s.vouchers = Array.isArray(s.vouchers) ? s.vouchers : [];

  if (s.blindIndex === 2 && s.boss && s.boss.id === 'hook') {
    for (let k = 0; k < 2 && s.hand.length > 0; k++) {
      const [removed] = s.hand.splice(Math.floor(rng() * s.hand.length), 1);
      if (removed) {
        s.discardPile.push(removed);
        events.push({ type: 'hook_discard', cardId: removed.id });
        if (removed.seal === 'purple' && s.consumables.length < getEffectiveMaxCons(s)) {
          const t = TAROT_DEFS[Math.floor(rng() * TAROT_DEFS.length)];
          s.consumables.push({ uid: `cs_hook_${events.length}`, kind: 'tarot', id: t.id });
          events.push({ type: 'purple_seal', tarotId: t.id });
        }
      }
    }
  }

  const ev = evaluateHand(played);
  let blocked = false;
  let blockReason = null;
  if (s.blindIndex === 2 && s.boss && s.boss.id === 'mouth') {
    if (!s.lockedHandType) s.lockedHandType = ev.id;
    else if (s.lockedHandType !== ev.id) { blocked = true; blockReason = 'mouth'; }
  }
  if (s.blindIndex === 2 && s.boss && s.boss.id === 'eye') {
    if (s.playedHandsThisRound.includes(ev.id)) { blocked = true; blockReason = 'eye'; }
  }
  if (s.blindIndex === 2 && s.boss && s.boss.id === 'tooth') {
    s.money = (s.money || 0) - played.length;
    events.push({ type: 'tooth', delta: -played.length });
  }
  if (s.blindIndex === 2 && s.boss && s.boss.id === 'arm') {
    const curLv = s.handLevels[ev.id] || 1;
    if (curLv > 1) {
      s.handLevels[ev.id] = curLv - 1;
      events.push({ type: 'arm', handId: ev.id, newLevel: curLv - 1 });
    }
  }

  s.handPlays[ev.id] = (s.handPlays[ev.id] || 0) + 1;
  s.lastPlayedHandType = ev.id;
  s.jokers.forEach(j => { if (j.id === 'green' && !j.disabled) j.val = (j.val || 0) + 1; });

  let chips = 0;
  let mult = 0;
  const brokenGlass = [];

  if (!blocked) {
    const st = getHandStats(s, ev.id);
    chips = st.chips;
    mult = st.mult;
    if (s.blindIndex === 2 && s.boss && s.boss.id === 'flint') {
      chips = Math.max(1, Math.floor(chips / 2));
      mult = Math.max(1, Math.floor(mult / 2));
      events.push({ type: 'flint', chips, mult });
    }

    let sockCount = 0;
    for (let ji = 0; ji < s.jokers.length; ji++) {
      const eff = getEffectiveJokerTarget(s.jokers, ji);
      if (eff && eff.id === 'sock_and_buskin') sockCount += 1;
    }

    for (const c of ev.scoring) {
      if (isCardDebuffed(s, c)) {
        events.push({ type: 'debuffed', cardId: c.id });
        continue;
      }
      const isFace = c.enh !== 'stone' && c.rank >= 11 && c.rank <= 13;
      const reps = 1 + (c.seal === 'red' ? 1 : 0) + (isFace ? sockCount : 0);
      for (let r = 0; r < reps; r++) {
        const cv = getCardChips(c);
        chips += cv;
        events.push({ type: 'card_chips', cardId: c.id, delta: cv });
        if (c.enh === 'bonus') { chips += 30; events.push({ type: 'enh_bonus', cardId: c.id, delta: 30 }); }
        else if (c.enh === 'mult') { mult += 4; events.push({ type: 'enh_mult', cardId: c.id, delta: 4 }); }
        else if (c.enh === 'lucky') {
          if (rng() < 0.2) { mult += 20; events.push({ type: 'lucky_mult', cardId: c.id, delta: 20 }); }
          if (rng() < 1 / 15) { s.money = (s.money || 0) + 20; events.push({ type: 'lucky_money', cardId: c.id, delta: 20 }); }
        } else if (c.enh === 'glass') {
          mult *= 2;
          events.push({ type: 'enh_glass', cardId: c.id, factor: 2 });
          if (r === 0 && rng() < 0.25) brokenGlass.push(c.id);
        }
        if (c.edition === 'foil') { chips += 50; events.push({ type: 'ed_foil', cardId: c.id, delta: 50 }); }
        else if (c.edition === 'holo') { mult += 10; events.push({ type: 'ed_holo', cardId: c.id, delta: 10 }); }
        else if (c.edition === 'poly') { mult *= 1.5; events.push({ type: 'ed_poly', cardId: c.id, factor: 1.5 }); }
        if (c.seal === 'gold') { s.money = (s.money || 0) + 3; events.push({ type: 'seal_gold', cardId: c.id, delta: 3 }); }

        for (let ji = 0; ji < s.jokers.length; ji++) {
          const target = getEffectiveJokerTarget(s.jokers, ji);
          if (!target) continue;
          if (target.id === 'greedy' && cardHasSuit(c, 'D')) { mult += 3; events.push({ type: 'joker', id: target.id, mult: 3 }); }
          else if (target.id === 'lusty' && cardHasSuit(c, 'H')) { mult += 3; events.push({ type: 'joker', id: target.id, mult: 3 }); }
          else if (target.id === 'wrathful' && cardHasSuit(c, 'S')) { mult += 3; events.push({ type: 'joker', id: target.id, mult: 3 }); }
          else if (target.id === 'gluttonous' && cardHasSuit(c, 'C')) { mult += 3; events.push({ type: 'joker', id: target.id, mult: 3 }); }
          else if (target.id === 'arrowhead' && cardHasSuit(c, 'S')) { chips += 50; events.push({ type: 'joker', id: target.id, chips: 50 }); }
          else if (target.id === 'onyx' && cardHasSuit(c, 'C')) { mult += 7; events.push({ type: 'joker', id: target.id, mult: 7 }); }
          else if (target.id === 'bloodstone' && cardHasSuit(c, 'H') && rng() < 0.5) { mult *= 1.5; events.push({ type: 'joker', id: target.id, xmult: 1.5 }); }
          else if (target.id === 'rough_gem' && cardHasSuit(c, 'D')) { s.money = (s.money || 0) + 1; events.push({ type: 'joker', id: target.id, money: 1 }); }
          else if (target.id === 'scholar' && c.enh !== 'stone' && c.rank === 14) { chips += 20; mult += 4; events.push({ type: 'joker', id: target.id, chips: 20, mult: 4 }); }
          else if (target.id === 'even_steven' && c.enh !== 'stone' && c.rank <= 10 && c.rank % 2 === 0) { mult += 4; events.push({ type: 'joker', id: target.id, mult: 4 }); }
          else if (target.id === 'odd_todd' && c.enh !== 'stone' && (c.rank === 14 || (c.rank <= 9 && c.rank % 2 === 1))) { chips += 31; events.push({ type: 'joker', id: target.id, chips: 31 }); }
          else if (target.id === 'triboulet' && c.enh !== 'stone' && (c.rank === 12 || c.rank === 13)) { mult *= 2; events.push({ type: 'joker', id: target.id, xmult: 2 }); }
          else if (target.id === 'idol' && c.enh !== 'stone' && s.idolTarget && c.rank === s.idolTarget.rank && c.suit === s.idolTarget.suit) { mult *= 2; events.push({ type: 'joker', id: target.id, xmult: 2 }); }
        }
      }
    }

    if (brokenGlass.length) {
      const dead = new Set(brokenGlass);
      s.deck = (s.deck || []).filter(c => !dead.has(c.id));
      events.push({ type: 'glass_shatter', cardIds: brokenGlass.slice() });
    }

    // Held-in-hand effects (Steel / Baron / Mime / Red Seal)
    let mimeCount = 0;
    let baronCount = 0;
    for (let ji = 0; ji < s.jokers.length; ji++) {
      const eff = getEffectiveJokerTarget(s.jokers, ji);
      if (eff && eff.id === 'mime') mimeCount += 1;
      if (eff && eff.id === 'baron') baronCount += 1;
    }
    for (const hc of s.hand) {
      if (isCardDebuffed(s, hc)) continue;
      const hasSteel = hc.enh === 'steel';
      const isBaronK = hc.enh !== 'stone' && hc.rank === 13 && baronCount > 0;
      if (!hasSteel && !isBaronK) continue;
      const reps = 1 + mimeCount + (hc.seal === 'red' ? 1 : 0);
      for (let r = 0; r < reps; r++) {
        if (hasSteel) { mult *= 1.5; events.push({ type: 'held_steel', cardId: hc.id, xmult: 1.5 }); }
        if (isBaronK) {
          for (let b = 0; b < baronCount; b++) { mult *= 1.5; events.push({ type: 'held_baron', cardId: hc.id, xmult: 1.5 }); }
        }
      }
    }

    // Post-scoring Jokers + Joker Editions
    for (let ji = 0; ji < s.jokers.length; ji++) {
      const rawJ = s.jokers[ji];
      const target = getEffectiveJokerTarget(s.jokers, ji);
      if (target) {
        if (target.id === 'joker') { mult += 4; events.push({ type: 'joker', id: target.id, mult: 4 }); }
        else if (target.id === 'clever' && ev.containsTwoPair) { chips += 80; events.push({ type: 'joker', id: target.id, chips: 80 }); }
        else if (target.id === 'half' && played.length <= 3) { mult += 20; events.push({ type: 'joker', id: target.id, mult: 20 }); }
        else if (target.id === 'banner' && (s.discardsLeft || 0) > 0) { const a = s.discardsLeft * 30; chips += a; events.push({ type: 'joker', id: target.id, chips: a }); }
        else if (target.id === 'mystic' && (s.discardsLeft || 0) === 0) { mult += 15; events.push({ type: 'joker', id: target.id, mult: 15 }); }
        else if (target.id === 'green' && (target.val || 0) > 0) { mult += target.val; events.push({ type: 'joker', id: target.id, mult: target.val }); }
        else if (target.id === 'card_sharp' && s.playedHandsThisRound.includes(ev.id)) { mult *= 3; events.push({ type: 'joker', id: target.id, xmult: 3 }); }
        else if (target.id === 'steel_joker') {
          const sc = (s.deck || []).filter(c => c.enh === 'steel').length;
          if (sc > 0) { const f = 1 + sc * 0.2; mult *= f; events.push({ type: 'joker', id: target.id, xmult: f }); }
        }
        else if (target.id === 'constell' && (target.val || 1) > 1) { mult *= target.val; events.push({ type: 'joker', id: target.id, xmult: target.val }); }
        else if (target.id === 'gros_michel') { mult += 15; events.push({ type: 'joker', id: target.id, mult: 15 }); }
        else if (target.id === 'cavendish') { mult *= 3; events.push({ type: 'joker', id: target.id, xmult: 3 }); }
      }
      if (!rawJ.disabled) {
        if (rawJ.edition === 'foil') { chips += 50; events.push({ type: 'joker_ed', ed: 'foil', chips: 50 }); }
        else if (rawJ.edition === 'holo') { mult += 10; events.push({ type: 'joker_ed', ed: 'holo', mult: 10 }); }
        else if (rawJ.edition === 'poly') { mult *= 1.5; events.push({ type: 'joker_ed', ed: 'poly', xmult: 1.5 }); }
      }
    }

    if (s.vouchers.includes('observatory')) {
      for (const cc of s.consumables) {
        if (cc.kind === 'planet' && cc.id === ev.id) {
          mult *= 1.5;
          events.push({ type: 'observatory', planetId: cc.id, xmult: 1.5 });
        }
      }
    }
  }

  const finalScore = Math.floor(chips * mult);
  s.score = (s.score || 0) + finalScore;
  s.playedHandsThisRound.push(ev.id);
  if (!s.stats) s.stats = { bestHand: 0, totalHands: 0, totalDiscards: 0 };
  s.stats.totalHands += 1;
  if (finalScore > s.stats.bestHand) s.stats.bestHand = finalScore;

  // Draw replacement cards (Serpent boss caps draw at 3)
  if (Array.isArray(s.drawPile) && s.score < (s.targetScore || Infinity) && (s.handsLeft || 0) > 0) {
    const drawCap = (s.blindIndex === 2 && s.boss && s.boss.id === 'serpent')
      ? Math.min(s.handSize, s.hand.length + 3)
      : s.handSize;
    while (s.hand.length < drawCap && s.drawPile.length > 0) {
      s.hand.push(s.drawPile.pop());
    }
  }

  return {
    blocked,
    blockReason,
    ev,
    handType: ev.id,
    chips,
    mult,
    finalScore,
    brokenGlass,
    moneyDelta: (s.money || 0) - startMoney,
    events,
    nextState: s
  };
}

function resolveCashout(inputState, rng = createSeededRng(1)) {
  const s = cloneState(inputState);
  let mimeCount = 0;
  for (let ji = 0; ji < (s.jokers || []).length; ji++) {
    const eff = getEffectiveJokerTarget(s.jokers, ji);
    if (eff && eff.id === 'mime') mimeCount += 1;
  }
  let blueSpawned = 0;
  for (const hc of (s.hand || [])) {
    if (hc.seal === 'blue' && !isCardDebuffed(s, hc) && s.lastPlayedHandType) {
      for (let r = 0; r < 1 + mimeCount; r++) {
        if ((s.consumables || []).length < getEffectiveMaxCons(s)) {
          s.consumables.push({ uid: `cs_blue_${++blueSpawned}`, kind: 'planet', id: s.lastPlayedHandType });
        }
      }
    }
  }
  const extinct = [];
  s.jokers = (s.jokers || []).filter(j => {
    if (j.id === 'gros_michel' && rng() < 1 / 6) { s.grosExtinct = true; extinct.push('gros_michel'); return false; }
    if (j.id === 'cavendish' && rng() < 1 / 1000) { extinct.push('cavendish'); return false; }
    return true;
  });

  const base = (s.blindIndex === 0 && s.stake >= 2) ? 0 : (s.blindIndex === 0 ? 3 : s.blindIndex === 1 ? 4 : 5);
  const isGreen = s.deckId === 'green';
  const handB = isGreen ? (s.handsLeft || 0) * 2 : (s.handsLeft || 0);
  const discB = isGreen ? (s.discardsLeft || 0) : 0;
  const interestCap = (s.vouchers || []).includes('money_tree') ? 20 : (s.vouchers || []).includes('seed_money') ? 10 : 5;
  const interest = isGreen ? 0 : Math.min(interestCap, Math.floor((s.money || 0) / 5));
  const goldJ = s.jokers.filter(j => j.id === 'golden').length * 4;
  const goldC = (s.hand || []).filter(c => c.enh === 'gold').length * 3 * (1 + mimeCount);
  let invB = 0;
  if (s.blindIndex === 2 && Array.isArray(s.activeTags)) {
    while (s.activeTags.includes('investment')) {
      s.activeTags.splice(s.activeTags.indexOf('investment'), 1);
      invB += 25;
    }
  }
  const totalReward = base + handB + discB + interest + goldJ + goldC + invB;
  return { base, handB, discB, interest, interestCap, goldJ, goldC, invB, totalReward, blueSpawned, extinct, nextState: s };
}

/* ───────────────────────────────────────────────────────────────────────────
 * Stage 5: Pure State Transitions (Discard, Tarots, Spectrals, Packs, Tags, Vouchers, Shop)
 * Zero DOM, zero Math.random() — deterministic via injectable rng.
 * ─────────────────────────────────────────────────────────────────────────── */

function nextUid(s, prefix) {
  s._uidSeq = (s._uidSeq || 1) + 1;
  return `${prefix}_${s._uidSeq}`;
}

function drawUpToHandSize(s, rng, exactCount = null) {
  if (!Array.isArray(s.deck)) s.deck = [];
  if (!Array.isArray(s.hand)) s.hand = [];
  if (!Array.isArray(s.discardPile)) s.discardPile = [];
  const target = exactCount !== null ? (s.hand.length + exactCount) : (s.handSize || 8);
  while (s.hand.length < target) {
    if (s.deck.length === 0) {
      if (s.discardPile.length === 0) break;
      s.deck = shuffleWithRng(s.discardPile, rng);
      s.discardPile = [];
    }
    const c = s.deck.pop();
    if (c) s.hand.push(c);
  }
  s.hand = sortCards(s.hand, s.sortMode || 'rank');
}

function getEffectiveRerollCost(state) {
  const base = getRerollCost(state);
  const tax = state && typeof state.rerollTax === 'number' ? Math.max(0, state.rerollTax) : 0;
  return base + tax;
}

function discardCards(inputState, cardUids, rng = createSeededRng(1)) {
  const s = cloneState(inputState);
  if ((s.discardsLeft || 0) <= 0) {
    return { ok: false, error: 'NO_DISCARDS_LEFT', nextState: s };
  }
  const uidSet = new Set(Array.isArray(cardUids) ? cardUids : []);
  if (uidSet.size === 0) {
    return { ok: false, error: 'NO_CARDS_SELECTED', nextState: s };
  }
  if (uidSet.size > 5) {
    return { ok: false, error: 'TOO_MANY_CARDS', nextState: s };
  }
  const discarded = [];
  const remaining = [];
  for (const c of (s.hand || [])) {
    if (uidSet.has(c.id || c.uid)) discarded.push(c);
    else remaining.push(c);
  }
  if (discarded.length === 0) {
    return { ok: false, error: 'CARDS_NOT_IN_HAND', nextState: s };
  }
  s.hand = remaining;
  if (!Array.isArray(s.discardPile)) s.discardPile = [];
  s.discardPile.push(...discarded);
  s.discardsLeft = Math.max(0, (s.discardsLeft || 0) - 1);

  const events = [];
  for (const c of discarded) {
    if (c.seal === 'purple' && !isCardDebuffed(s, c)) {
      if ((s.consumables || []).length < getEffectiveMaxCons(s)) {
        const t = TAROT_DEFS[Math.floor(rng() * TAROT_DEFS.length)];
        if (t) {
          s.consumables.push({ uid: nextUid(s, 'cs_purp'), kind: 'tarot', id: t.id });
          events.push({ type: 'purple_seal', tarotId: t.id });
        }
      }
    }
  }
  const isSerpent = s.bossId === 'serpent' && s.blindIndex === 2;
  drawUpToHandSize(s, rng, isSerpent ? 3 : null);
  return { ok: true, discardedCount: discarded.length, events, nextState: s };
}

function makeRandomCard(s, rng, withEnh = true) {
  const suit = SUITS[Math.floor(rng() * SUITS.length)];
  const rank = RANKS[Math.floor(rng() * RANKS.length)];
  const card = { uid: nextUid(s, 'c_gen'), suit, rank, bonusChips: 0 };
  if (withEnh && rng() < 0.4) {
    const enhs = ['bonus', 'mult', 'wild', 'glass', 'steel', 'stone', 'gold', 'lucky'];
    card.enh = enhs[Math.floor(rng() * enhs.length)];
  }
  if (rng() < 0.12) {
    const eds = ['foil', 'holo', 'poly'];
    card.edition = eds[Math.floor(rng() * eds.length)];
  }
  if (rng() < 0.1) {
    const seals = ['red', 'gold', 'blue', 'purple'];
    card.seal = seals[Math.floor(rng() * seals.length)];
  }
  return card;
}

function applyTarotOrSpectral(inputState, kind, id, targetUids = [], rng = createSeededRng(1)) {
  const s = cloneState(inputState);
  if (!Array.isArray(s.hand)) s.hand = [];
  if (!Array.isArray(s.jokers)) s.jokers = [];
  if (!Array.isArray(s.consumables)) s.consumables = [];
  if (!Array.isArray(s.handLevels)) s.handLevels = [];
  if (!s.handLevels || typeof s.handLevels !== 'object') s.handLevels = {};

  const targets = s.hand.filter(c => targetUids.includes(c.id || c.uid));
  const events = [];

  if (kind === 'planet') {
    if (!HAND_MAP[id]) return { ok: false, error: 'INVALID_PLANET', nextState: s };
    s.handLevels[id] = (s.handLevels[id] || 1) + 1;
    s.lastUsedConsumable = { kind: 'planet', id };
    events.push({ type: 'level_up', handId: id, level: s.handLevels[id] });
    return { ok: true, events, nextState: s };
  }

  if (kind === 'tarot') {
    const def = TAROT_MAP[id];
    if (!def) return { ok: false, error: 'INVALID_TAROT', nextState: s };
    const enhMap = {
      magician: 'lucky', hierophant: 'bonus', empress: 'mult',
      justice: 'glass', chariot: 'steel', tower: 'stone', devil: 'gold'
    };
    const suitMap = { sun: 'hearts', star: 'diamonds', moon: 'clubs', world: 'spades' };
    if (enhMap[id]) {
      const maxT = (id === 'magician' || id === 'hierophant' || id === 'empress') ? 2 : 1;
      const chosen = targets.slice(0, maxT);
      if (chosen.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      for (const c of chosen) c.enh = enhMap[id];
      events.push({ type: 'enhance', enh: enhMap[id], count: chosen.length });
    } else if (suitMap[id]) {
      const chosen = targets.slice(0, 3);
      if (chosen.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      for (const c of chosen) c.suit = suitMap[id];
      events.push({ type: 'convert_suit', suit: suitMap[id], count: chosen.length });
    } else if (id === 'hanged') {
      const chosen = targets.slice(0, 2);
      if (chosen.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      const rm = new Set(chosen.map(c => c.id || c.uid));
      s.hand = s.hand.filter(c => !rm.has(c.id || c.uid));
      events.push({ type: 'destroy_cards', count: chosen.length });
    } else if (id === 'strength') {
      const chosen = targets.slice(0, 2);
      if (chosen.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      for (const c of chosen) c.rank = c.rank >= 14 ? 2 : c.rank + 1;
      events.push({ type: 'strength', count: chosen.length });
    } else if (id === 'death') {
      const chosen = targets.slice(0, 2);
      if (chosen.length < 2) return { ok: false, error: 'TWO_TARGETS_REQUIRED', nextState: s };
      const [left, right] = chosen;
      left.suit = right.suit;
      left.rank = right.rank;
      left.enh = right.enh;
      left.edition = right.edition;
      left.seal = right.seal;
      events.push({ type: 'death_copy', from: right.uid, to: left.uid });
    } else if (id === 'hermit') {
      const gain = Math.min(20, Math.max(0, s.money || 0));
      s.money = (s.money || 0) + gain;
      events.push({ type: 'money', delta: gain });
    } else if (id === 'temperance') {
      const total = Math.min(50, s.jokers.reduce((acc, j) => acc + getJokerSellPrice(j), 0));
      s.money = (s.money || 0) + total;
      events.push({ type: 'money', delta: total });
    } else if (id === 'fool') {
      const last = s.lastUsedConsumable;
      if (!last || (last.kind === 'tarot' && last.id === 'fool')) {
        return { ok: false, error: 'NO_VALID_LAST_CONSUMABLE', nextState: s };
      }
      if (s.consumables.length < getEffectiveMaxCons(s)) {
        s.consumables.push({ uid: nextUid(s, 'cs_fool'), kind: last.kind, id: last.id });
        events.push({ type: 'spawn_consumable', spawned: last });
      }
    } else if (id === 'wheel_of_fortune') {
      const eligible = s.jokers.filter(j => !j.edition);
      if (eligible.length > 0 && rng() < 0.25) {
        const pick = eligible[Math.floor(rng() * eligible.length)];
        const edRoll = rng();
        pick.edition = edRoll < 0.5 ? 'foil' : (edRoll < 0.85 ? 'holo' : 'poly');
        events.push({ type: 'wheel_hit', jokerId: pick.id, edition: pick.edition });
      } else {
        events.push({ type: 'wheel_nope' });
      }
    } else if (id === 'judgement') {
      if (s.jokers.length >= getEffectiveMaxJokers(s)) {
        return { ok: false, error: 'JOKER_SLOTS_FULL', nextState: s };
      }
      const defJ = pickRandomJokerDef(s, null, rng);
      if (defJ) {
        const jObj = { uid: nextUid(s, 'jk_judg'), id: defJ.id, edition: rollJokerEdition(rng) };
        s.jokers.push(jObj);
        events.push({ type: 'spawn_joker', joker: jObj });
      }
    }
    s.lastUsedConsumable = { kind: 'tarot', id };
    return { ok: true, events, nextState: s };
  }

  if (kind === 'spectral') {
    const def = SPECTRAL_MAP[id];
    if (!def) return { ok: false, error: 'INVALID_SPECTRAL', nextState: s };
    if (id === 'black_hole') {
      for (const h of HAND_DEFS) {
        s.handLevels[h.id] = (s.handLevels[h.id] || 1) + 1;
      }
      events.push({ type: 'black_hole', count: HAND_DEFS.length });
    } else if (id === 'aura') {
      if (targets.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      const eds = ['foil', 'holo', 'poly'];
      targets[0].edition = eds[Math.floor(rng() * eds.length)];
      events.push({ type: 'aura', edition: targets[0].edition });
    } else if (id === 'dejavu') {
      if (targets.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      targets[0].seal = 'red';
      events.push({ type: 'seal', seal: 'red' });
    } else if (id === 'talisman') {
      if (targets.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      targets[0].seal = 'gold';
      events.push({ type: 'seal', seal: 'gold' });
    } else if (id === 'medium') {
      if (targets.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      targets[0].seal = 'purple';
      events.push({ type: 'seal', seal: 'purple' });
    } else if (id === 'wraith') {
      if (s.jokers.length >= getEffectiveMaxJokers(s)) return { ok: false, error: 'JOKER_SLOTS_FULL', nextState: s };
      const rare = pickRandomJokerDef(s, 'rare', rng) || pickRandomJokerDef(s, null, rng);
      if (rare) {
        const jObj = { uid: nextUid(s, 'jk_wraith'), id: rare.id, edition: rollJokerEdition(rng) };
        s.jokers.push(jObj);
        s.money = 0;
        events.push({ type: 'wraith', joker: jObj });
      }
    } else if (id === 'soul') {
      if (s.jokers.length >= getEffectiveMaxJokers(s)) return { ok: false, error: 'JOKER_SLOTS_FULL', nextState: s };
      const leg = pickRandomJokerDef(s, 'legendary', rng) || pickRandomJokerDef(s, 'rare', rng);
      if (leg) {
        const jObj = { uid: nextUid(s, 'jk_soul'), id: leg.id, edition: rollJokerEdition(rng) };
        s.jokers.push(jObj);
        events.push({ type: 'soul', joker: jObj });
      }
    } else if (id === 'ectoplasm') {
      const eligible = s.jokers.filter(j => !j.edition);
      if (eligible.length === 0) return { ok: false, error: 'NO_ELIGIBLE_JOKER', nextState: s };
      const pick = eligible[Math.floor(rng() * eligible.length)];
      pick.edition = 'negative';
      s.ectoplasmCount = (s.ectoplasmCount || 0) + 1;
      s.handSize = Math.max(1, (s.handSize || 8) - s.ectoplasmCount);
      events.push({ type: 'ectoplasm', jokerId: pick.id, handSize: s.handSize });
    } else if (id === 'immolate') {
      const pool = [...s.hand];
      const destroyed = [];
      for (let i = 0; i < 5 && pool.length > 0; i++) {
        const rIdx = Math.floor(rng() * pool.length);
        destroyed.push(pool.splice(rIdx, 1)[0]);
      }
      const rm = new Set(destroyed.map(c => c.id || c.uid));
      s.hand = s.hand.filter(c => !rm.has(c.id || c.uid));
      s.money = (s.money || 0) + 20;
      events.push({ type: 'immolate', destroyed: destroyed.length, moneyDelta: 20 });
    } else if (id === 'hex') {
      if (s.jokers.length === 0) return { ok: false, error: 'NO_JOKERS', nextState: s };
      const keep = s.jokers[Math.floor(rng() * s.jokers.length)];
      keep.edition = 'poly';
      s.jokers = s.jokers.filter(j => j.uid === keep.uid || j.eternal);
      events.push({ type: 'hex', keptId: keep.id });
    } else if (id === 'ankh') {
      if (s.jokers.length === 0) return { ok: false, error: 'NO_JOKERS', nextState: s };
      const pick = s.jokers[Math.floor(rng() * s.jokers.length)];
      s.jokers = s.jokers.filter(j => j.uid === pick.uid || j.eternal);
      if (s.jokers.length < getEffectiveMaxJokers(s)) {
        const copy = Object.assign({}, pick, { uid: nextUid(s, 'jk_ankh') });
        if (copy.edition === 'negative') copy.edition = null;
        s.jokers.push(copy);
        events.push({ type: 'ankh', copiedId: copy.id });
      }
    } else if (id === 'cryptid') {
      if (targets.length === 0) return { ok: false, error: 'TARGET_REQUIRED', nextState: s };
      const base = targets[0];
      for (let i = 0; i < 2; i++) {
        s.hand.push(Object.assign({}, base, { uid: nextUid(s, 'c_cryp') }));
      }
      events.push({ type: 'cryptid', count: 2 });
    }
    return { ok: true, events, nextState: s };
  }

  return { ok: false, error: 'UNKNOWN_CONSUMABLE_KIND', nextState: s };
}

function openBoosterPack(inputState, packId, rng = createSeededRng(1)) {
  const s = cloneState(inputState);
  const pack = PACK_MAP[packId];
  if (!pack) return { ok: false, error: 'INVALID_PACK', nextState: s };

  const pKind = pack.cat || pack.kind;
  const count = pack.count || pack.choices || (pack.size === 'mega' ? 5 : pack.size === 'jumbo' ? 5 : 3);
  const picksLeft = pack.pick || pack.picks || (pack.size === 'mega' ? 2 : 1);
  const options = [];
  const usedIds = new Set();

  for (let i = 0; i < count; i++) {
    if (pKind === 'arcana') {
      if (rng() < 0.003 && !usedIds.has('soul')) {
        usedIds.add('soul');
        options.push({ kind: 'spectral', id: 'soul' });
      } else {
        const pool = TAROT_DEFS.filter(t => !usedIds.has(t.id));
        const pick = pool[Math.floor(rng() * pool.length)] || TAROT_DEFS[0];
        usedIds.add(pick.id);
        options.push({ kind: 'tarot', id: pick.id });
      }
    } else if (pKind === 'celestial') {
      if (rng() < 0.003 && !usedIds.has('black_hole')) {
        usedIds.add('black_hole');
        options.push({ kind: 'spectral', id: 'black_hole' });
      } else {
        const unlocked = getUnlockedHands(s);
        const pool = unlocked.filter(h => !usedIds.has(h.id));
        const pick = (pool.length ? pool : unlocked)[Math.floor(rng() * (pool.length || unlocked.length))];
        usedIds.add(pick.id);
        options.push({ kind: 'planet', id: pick.id });
      }
    } else if (pKind === 'spectral') {
      const pool = SPECTRAL_DEFS.filter(sp => !usedIds.has(sp.id));
      const pick = pool[Math.floor(rng() * pool.length)] || SPECTRAL_DEFS[0];
      usedIds.add(pick.id);
      options.push({ kind: 'spectral', id: pick.id });
    } else if (pKind === 'buffoon') {
      const defJ = pickRandomJokerDef(s, null, rng);
      if (defJ) {
        options.push({ kind: 'joker', id: defJ.id, edition: rollJokerEdition(rng) });
      }
    } else if (pKind === 'standard') {
      options.push({ kind: 'card', card: makeRandomCard(s, rng, true) });
    }
  }

  return {
    ok: true,
    packState: {
      packId,
      kind: pKind,
      picksLeft,
      options
    },
    nextState: s
  };
}

function pickBoosterOption(inputState, packState, choiceIndex, targetUids = [], rng = createSeededRng(1)) {
  const s = cloneState(inputState);
  if (!packState || packState.picksLeft <= 0) {
    return { ok: false, error: 'NO_PICKS_LEFT', packState, nextState: s };
  }
  const opt = (packState.options || [])[choiceIndex];
  if (!opt) return { ok: false, error: 'INVALID_OPTION', packState, nextState: s };

  const nextPack = {
    packId: packState.packId,
    kind: packState.kind,
    picksLeft: packState.picksLeft - 1,
    options: packState.options.filter((_, idx) => idx !== choiceIndex)
  };

  if (opt.kind === 'joker') {
    if (s.jokers.length >= getEffectiveMaxJokers(s)) {
      return { ok: false, error: 'JOKER_SLOTS_FULL', packState, nextState: s };
    }
    s.jokers.push({ uid: nextUid(s, 'jk_pack'), id: opt.id, edition: opt.edition || null });
    return { ok: true, packState: nextPack, nextState: s };
  }

  if (opt.kind === 'card') {
    if (!Array.isArray(s.deck)) s.deck = [];
    s.deck.push(opt.card);
    return { ok: true, packState: nextPack, nextState: s };
  }

  const res = applyTarotOrSpectral(s, opt.kind, opt.id, targetUids, rng);
  if (!res.ok) return { ok: false, error: res.error, packState, nextState: s };
  return { ok: true, events: res.events, packState: nextPack, nextState: res.nextState };
}

function applySkipTag(inputState, tagId, rng = createSeededRng(1)) {
  const s = cloneState(inputState);
  if (!TAG_MAP[tagId]) return { ok: false, error: 'INVALID_TAG', nextState: s };
  if (!Array.isArray(s.activeTags)) s.activeTags = [];
  if (tagId === 'cash10') {
    s.money = (s.money || 0) + 10;
    return { ok: true, tagId, moneyDelta: 10, nextState: s };
  }
  s.activeTags.push(tagId);
  return { ok: true, tagId, nextState: s };
}

function buyVoucher(inputState, voucherId) {
  const s = cloneState(inputState);
  const v = VOUCHER_MAP[voucherId];
  if (!v) return { ok: false, error: 'INVALID_VOUCHER', nextState: s };
  if (!Array.isArray(s.vouchers)) s.vouchers = [];
  if (s.vouchers.includes(voucherId)) return { ok: false, error: 'ALREADY_OWNED', nextState: s };
  const prereq = v.req || v.requires;
  if (prereq && !s.vouchers.includes(prereq)) return { ok: false, error: 'PREREQ_MISSING', nextState: s };
  const cost = applyDiscount(s, v.cost || 10);
  if ((s.money || 0) < cost) return { ok: false, error: 'INSUFFICIENT_FUNDS', nextState: s };

  s.money -= cost;
  s.vouchers.push(voucherId);
  if (voucherId === 'grabber') s.maxHands = (s.maxHands || 4) + 1;
  if (voucherId === 'wasteful') s.maxDiscards = (s.maxDiscards || 3) + 1;
  if (voucherId === 'crystal_ball') s.maxCons = (s.maxCons || 2) + 1;
  return { ok: true, voucherId, cost, nextState: s };
}

function buyShopItem(inputState, itemIndex, rng = createSeededRng(1)) {
  const s = cloneState(inputState);
  if (!Array.isArray(s.shopStock) || !s.shopStock[itemIndex]) {
    return { ok: false, error: 'INVALID_SHOP_ITEM', nextState: s };
  }
  const item = s.shopStock[itemIndex];
  if (item.sold) return { ok: false, error: 'ALREADY_SOLD', nextState: s };

  let cost = typeof item.cost === 'number' ? item.cost : 0;
  let usedBlackMarket = false;
  if (item.kind === 'joker' && s.blackMarketFreeJoker) {
    cost = 0;
    usedBlackMarket = true;
  }
  if ((s.money || 0) < cost) return { ok: false, error: 'INSUFFICIENT_FUNDS', nextState: s };

  if (item.kind === 'joker') {
    if ((s.jokers || []).length >= getEffectiveMaxJokers(s)) {
      return { ok: false, error: 'JOKER_SLOTS_FULL', nextState: s };
    }
    s.money -= cost;
    if (usedBlackMarket) s.blackMarketFreeJoker = false;
    s.jokers.push({ uid: nextUid(s, 'jk_shop'), id: item.id, edition: item.edition || null });
    s.shopStock[itemIndex].sold = true;
    return { ok: true, cost, usedBlackMarket, kind: 'joker', nextState: s };
  }

  if (item.kind === 'tarot' || item.kind === 'planet' || item.kind === 'spectral') {
    if ((s.consumables || []).length >= getEffectiveMaxCons(s)) {
      return { ok: false, error: 'CONSUMABLE_SLOTS_FULL', nextState: s };
    }
    s.money -= cost;
    s.consumables.push({ uid: nextUid(s, 'cs_shop'), kind: item.kind, id: item.id });
    s.shopStock[itemIndex].sold = true;
    return { ok: true, cost, kind: item.kind, nextState: s };
  }

  if (item.kind === 'card') {
    s.money -= cost;
    s.deck.push(item.card || makeRandomCard(s, rng, true));
    s.shopStock[itemIndex].sold = true;
    return { ok: true, cost, kind: 'card', nextState: s };
  }

  return { ok: false, error: 'UNKNOWN_ITEM_KIND', nextState: s };
}

function sellJoker(inputState, jokerUid) {
  const s = cloneState(inputState);
  const idx = (s.jokers || []).findIndex(j => j.uid === jokerUid);
  if (idx === -1) return { ok: false, error: 'JOKER_NOT_FOUND', nextState: s };
  const j = s.jokers[idx];
  if (j.eternal) return { ok: false, error: 'JOKER_ETERNAL', nextState: s };
  const value = getJokerSellPrice(j);
  s.jokers.splice(idx, 1);
  s.money = (s.money || 0) + value;
  return { ok: true, value, soldId: j.id, nextState: s };
}

function sellConsumable(inputState, consUid) {
  const s = cloneState(inputState);
  const idx = (s.consumables || []).findIndex(c => c.uid === consUid);
  if (idx === -1) return { ok: false, error: 'CONSUMABLE_NOT_FOUND', nextState: s };
  const c = s.consumables[idx];
  const value = 2;
  s.consumables.splice(idx, 1);
  s.money = (s.money || 0) + value;
  return { ok: true, value, soldId: c.id, nextState: s };
}

/* ───────────────────────────────────────────────────────────────────────────
 * Stage 7: PvP Augment System (Ante 2, 4, 6)
 * ─────────────────────────────────────────────────────────────────────────── */

const AUGMENT_DEFS = [
  {
    id: 'glass_hammer',
    name: '유리 망치',
    kind: 'attack',
    desc: '25% 확률로 상대의 무작위 일반 조커 1장 파괴'
  },
  {
    id: 'amber_shard',
    name: '호박색 파편',
    kind: 'attack',
    desc: '이번 라운드 동안 상대 조커 최대 2장 비활성화'
  },
  {
    id: 'reroll_tax',
    name: '리롤 세금',
    kind: 'attack',
    desc: '상대의 상점 리롤 비용 영구 +$3 증가'
  },
  {
    id: 'golden_supply',
    name: '황금 보급품',
    kind: 'economy',
    desc: '메가 스탠다드 팩 1개 + $6 즉시 지급'
  },
  {
    id: 'joker_lottery',
    name: '조커 복권',
    kind: 'economy',
    desc: '무작위 조커 1장 즉시 획득 (슬롯 여유 시)'
  },
  {
    id: 'black_market',
    name: '블랙마켓',
    kind: 'economy',
    desc: '다음 상점 조커 구매 1회 무료'
  },
  {
    id: 'insurance_cert',
    name: '보험 증서',
    kind: 'defense',
    desc: '상대의 공격 증강 1회 차단 + $10 환급'
  }
];

const AUGMENT_MAP = Object.fromEntries(AUGMENT_DEFS.map(a => [a.id, a]));

function rollAugmentChoices(ante, alreadyPickedIds = [], rng = createSeededRng(1)) {
  if (![2, 4, 6].includes(Number(ante))) return [];
  const used = new Set(Array.isArray(alreadyPickedIds) ? alreadyPickedIds : []);
  const pool = AUGMENT_DEFS.filter(a => !used.has(a.id));
  const shuffled = shuffleWithRng(pool, rng);
  return shuffled.slice(0, Math.min(3, shuffled.length)).map(a => a.id);
}

function applyAugment(actorInput, opponentInput, augmentId, rng = createSeededRng(1)) {
  const actor = cloneState(actorInput);
  const opponent = cloneState(opponentInput);
  const def = AUGMENT_MAP[augmentId];
  if (!def) {
    return { ok: false, error: 'INVALID_AUGMENT', actor, opponent, events: [] };
  }
  const events = [{ type: 'augment_picked', augmentId, name: def.name, kind: def.kind }];

  if (!Array.isArray(actor.pickedAugments)) actor.pickedAugments = [];
  if (actor.pickedAugments.includes(augmentId)) {
    return { ok: false, error: 'DUPLICATE_AUGMENT', actor, opponent, events: [] };
  }
  actor.pickedAugments.push(augmentId);

  // Defense check for attack augments
  if (def.kind === 'attack' && (opponent.insuranceCharges || 0) > 0) {
    opponent.insuranceCharges -= 1;
    opponent.money = (opponent.money || 0) + 10;
    events.push({ type: 'insurance_blocked', augmentId, refund: 10 });
    return { ok: true, blocked: true, augmentId, actor, opponent, events };
  }

  if (augmentId === 'glass_hammer') {
    const roll = rng();
    const candidates = (opponent.jokers || []).filter(j => {
      const jd = JOKER_MAP[j.id];
      return jd && jd.rarity === 'common' && !j.eternal;
    });
    if (roll < 0.25 && candidates.length > 0) {
      const victim = candidates[Math.floor(rng() * candidates.length)];
      opponent.jokers = opponent.jokers.filter(j => j.uid !== victim.uid);
      events.push({ type: 'glass_hammer_hit', destroyedJokerId: victim.id, roll });
    } else {
      events.push({ type: 'glass_hammer_miss', roll, hadCandidates: candidates.length > 0 });
    }
  } else if (augmentId === 'amber_shard') {
    const candidates = shuffleWithRng([...(opponent.jokers || [])], rng);
    const disabledUids = candidates.slice(0, 2).map(j => j.uid);
    opponent.disabledJokerUids = disabledUids;
    events.push({ type: 'amber_shard', disabledCount: disabledUids.length, disabledUids });
  } else if (augmentId === 'reroll_tax') {
    opponent.rerollTax = (opponent.rerollTax || 0) + 3;
    events.push({ type: 'reroll_tax', totalTax: opponent.rerollTax });
  } else if (augmentId === 'golden_supply') {
    actor.money = (actor.money || 0) + 6;
    if (!Array.isArray(actor.pendingPacks)) actor.pendingPacks = [];
    actor.pendingPacks.push('mega_standard');
    events.push({ type: 'golden_supply', moneyDelta: 6, packId: 'mega_standard' });
  } else if (augmentId === 'joker_lottery') {
    if ((actor.jokers || []).length < getEffectiveMaxJokers(actor)) {
      const jd = pickRandomJokerDef(actor, null, rng);
      if (jd) {
        const jObj = { uid: nextUid(actor, 'jk_lotto'), id: jd.id, edition: rollJokerEdition(rng) };
        actor.jokers.push(jObj);
        events.push({ type: 'joker_lottery', joker: jObj });
      }
    } else {
      actor.money = (actor.money || 0) + 6;
      events.push({ type: 'joker_lottery_fallback_cash', moneyDelta: 6 });
    }
  } else if (augmentId === 'black_market') {
    actor.blackMarketFreeJoker = true;
    events.push({ type: 'black_market_ready' });
  } else if (augmentId === 'insurance_cert') {
    actor.insuranceCharges = (actor.insuranceCharges || 0) + 1;
    events.push({ type: 'insurance_armed', charges: actor.insuranceCharges });
  }

  return { ok: true, blocked: false, augmentId, actor, opponent, events };
}

/* ───────────────────────────────────────────────────────────────────────────
 * Stage 6: PvP Player Init & Showdown Resolution
 * ─────────────────────────────────────────────────────────────────────────── */

function initPvpPlayerState(deckId = 'red', stake = 1, seed = 1) {
  const rng = createSeededRng(seed);
  const deck = shuffleWithRng(createInitialDeck(deckId), rng);
  const dk = DECK_MAP[deckId] || DECK_DEFS[0];
  const s = {
    deckId: dk.id,
    stake: stake || 1,
    ante: 1,
    blindIndex: 0,
    hp: 100,
    maxHp: 100,
    money: 4,
    handSize: dk.id === 'painted' ? 10 : 8,
    maxHands: dk.id === 'blue' ? 5 : 4,
    maxDiscards: dk.id === 'red' ? 4 : 3,
    handsLeft: dk.id === 'blue' ? 5 : 4,
    discardsLeft: dk.id === 'red' ? 4 : 3,
    maxJokers: dk.id === 'painted' ? 4 : 5,
    maxCons: dk.id === 'crystal' ? 3 : 2,
    jokers: [],
    consumables: [],
    vouchers: [],
    activeTags: [],
    pendingPacks: [],
    pickedAugments: [],
    disabledJokerUids: [],
    rerollTax: 0,
    blackMarketFreeJoker: false,
    insuranceCharges: 0,
    handLevels: Object.fromEntries(HAND_DEFS.map(h => [h.id, 1])),
    deck,
    hand: [],
    discardPile: [],
    roundScore: 0,
    rerollsUsed: 0,
    sortMode: 'rank',
    _uidSeq: 1
  };
  drawUpToHandSize(s, rng);
  return s;
}

function resolveShowdownRound(playerA, playerB, ante = 1) {
  const scoreA = Math.max(0, Math.floor(Number(playerA.roundScore) || 0));
  const scoreB = Math.max(0, Math.floor(Number(playerB.roundScore) || 0));
  const hpA = typeof playerA.hp === 'number' ? playerA.hp : 100;
  const hpB = typeof playerB.hp === 'number' ? playerB.hp : 100;

  // Base HP damage scales smoothly with Ante
  const baseDmg = 10 + Math.min(25, Math.max(0, ante - 1) * 4);
  let winner = 'draw';
  let dmgA = 0;
  let dmgB = 0;

  if (scoreA > scoreB) {
    winner = 'A';
    const ratio = Math.min(1, (scoreA - scoreB) / Math.max(100, scoreA));
    dmgB = Math.max(baseDmg, Math.round(baseDmg + ratio * 15));
  } else if (scoreB > scoreA) {
    winner = 'B';
    const ratio = Math.min(1, (scoreB - scoreA) / Math.max(100, scoreB));
    dmgA = Math.max(baseDmg, Math.round(baseDmg + ratio * 15));
  }

  const nextHpA = Math.max(0, hpA - dmgA);
  const nextHpB = Math.max(0, hpB - dmgB);

  let matchWinner = null;
  if (nextHpA <= 0 && nextHpB <= 0) matchWinner = 'draw';
  else if (nextHpA <= 0) matchWinner = 'B';
  else if (nextHpB <= 0) matchWinner = 'A';

  return {
    ante,
    scoreA,
    scoreB,
    roundWinner: winner,
    dmgA,
    dmgB,
    nextHpA,
    nextHpB,
    matchWinner,
    nextAnte: matchWinner ? ante : ante + 1,
    triggerAugment: !matchWinner && [2, 4, 6].includes(ante + 1)
  };
}

module.exports = {
  SUITS, SUIT_ORDER, SUIT_SYMBOL, SUIT_NAME, RANKS, RANK_LABEL, SUIT_PALETTES,
  DECK_DEFS, DECK_MAP, HAND_DEFS, HAND_MAP, ANTE_BASE,
  TAG_DEFS, TAG_MAP, BOSS_DEFS, JOKER_DEFS, JOKER_MAP,
  TAROT_DEFS, TAROT_MAP, SPECTRAL_DEFS, SPECTRAL_MAP,
  VOUCHER_DEFS, VOUCHER_MAP, PACK_DEFS, PACK_MAP, STAKE_DEFS,
  createSeededRng, cloneState, shuffleWithRng, sortCards, createInitialDeck,
  getCardChips, cardHasSuit, applyDiscount, getEditionExtraCost,
  getJokerBuyPrice, getJokerSellPrice, getEffectiveMaxJokers, getEffectiveMaxCons,
  getEffectiveJokerTarget, isCardDebuffed, evaluateHand, getHandStats, getUnlockedHands,
  formatScore, calcTargetScore, pickIdolTarget, rollJokerEdition, pickRandomJokerDef,
  rollSingleShopItem, rollShopStock, getRerollCost, resolvePlayedHand, resolveCashout,
  drawUpToHandSize, getEffectiveRerollCost, discardCards, applyTarotOrSpectral,
  openBoosterPack, pickBoosterOption, applySkipTag, buyVoucher, buyShopItem,
  sellJoker, sellConsumable,
  AUGMENT_DEFS, AUGMENT_MAP, rollAugmentChoices, applyAugment,
  initPvpPlayerState, resolveShowdownRound
};

global.BalatroEngine = module.exports;
})(typeof window !== 'undefined' ? window : globalThis);
