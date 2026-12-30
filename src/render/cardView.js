/**
 * ROYAL FLUSH — Card DOM View Builder
 * Builds vintage playing cards, bespoke/engraved jokers, consumables, vouchers & packs
 * with 3D tilt hover, specular glare, edition shaders, seals, stickers & tooltips.
 */
import { DATA, describeJoker } from '../core/index.js';
import {
  createDeckBackSvg, createJokerEmblemSvg, createPackArtSvg,
  createPlanetArtSvg, createSpectralArtSvg, createTarotArtSvg, createVoucherArtSvg,
  getJokerArtSrc, getPackArtSrc, getPlayingCardSrc
} from './cardArt.js';
import { escapeHtml } from '../ui/markup.js';
import { hideTooltip, showTooltip } from '../ui/tooltip.js';
import { sfx } from '../audio/index.js';
import { clearCardTiltTarget, registerCardSpring, setCardTiltTarget } from './spring.js';

const ENH_SHORT = {
  bonus: { text: '+30', bg: '#1f8bff' },
  mult:  { text: '+4',  bg: '#ff3b47' },
  wild:  { text: 'W',   bg: '#9b59d0' },
  glass: { text: '×2',  bg: '#0ea5e9' },
  steel: { text: '×1.5',bg: '#64748b' },
  stone: { text: '+50', bg: '#57534e' },
  gold:  { text: '$3',  bg: '#ca8a04' },
  lucky: { text: '♣',   bg: '#059669' }
};

const SEAL_CHAR = { gold: '$', red: '↺', blue: '★', purple: '✦' };
const RANK_LABEL = { 2:'2',3:'3',4:'4',5:'5',6:'6',7:'7',8:'8',9:'9',10:'10',11:'J',12:'Q',13:'K',14:'A' };
const SUIT_SYM = { S: '♠', H: '♥', C: '♣', D: '♦' };

export function buildTooltipData(kind, model, state) {
  if (kind === 'playing') {
    const isStone = model.enhancement === 'stone';
    const title = isStone ? '석재 카드' : `${SUIT_SYM[model.suit] || ''} ${RANK_LABEL[model.rank] || model.rank}`;
    const parts = [];
    const tags = [];
    if (model.enhancement && DATA.ENHANCEMENTS[model.enhancement]) {
      const e = DATA.ENHANCEMENTS[model.enhancement];
      parts.push(`[${e.name}] ${e.desc}`);
      tags.push(e.name);
    }
    if (model.edition && DATA.EDITIONS[model.edition]) {
      const ed = DATA.EDITIONS[model.edition];
      parts.push(`[${ed.name}] ${ed.desc}`);
      tags.push(ed.name);
    }
    if (model.seal && DATA.SEALS[model.seal]) {
      const s = DATA.SEALS[model.seal];
      parts.push(`[${s.name}] ${s.desc}`);
      tags.push(s.name);
    }
    if (model.bonusChips > 0) parts.push(`영구 보너스 {C:chips}+${model.bonusChips} 칩{/}`);
    if (model.debuffed) parts.push('{C:mult}보스 블라인드로 디버프됨{/}');
    return {
      name: title,
      badge: isStone ? '특수' : (model.debuffed ? '디버프' : '트럼프'),
      badgeColor: model.debuffed ? '#a8111c' : '#5a2c1a',
      desc: parts.length ? parts.join('<br>') : `기본 칩 {C:chips}+${model.rank === 14 ? 11 : Math.min(10, model.rank)} 칩{/}`,
      tags
    };
  }

  if (kind === 'joker') {
    if (model.faceDown) {
      return { name: '???', badge: '뒤집힘', badgeColor: '#475569', desc: '보스 블라인드 효과로 뒤집힌 조커입니다.' };
    }
    const def = DATA.JOKER_MAP[model.id] || { name: model.id, rarity: 'common', desc: '' };
    const rMap = { common: ['일반', '#2563eb'], uncommon: ['고급', '#059669'], rare: ['희귀', '#dc2626'], legendary: ['전설', '#9333ea'] };
    const [badge, badgeColor] = rMap[def.rarity] || rMap.common;
    const tags = [];
    if (model.edition && DATA.EDITIONS[model.edition]) tags.push(DATA.EDITIONS[model.edition].name);
    if (model.stickers?.eternal) tags.push('영원');
    if (model.stickers?.perishable) tags.push(`소멸성(${model.perishRounds ?? 5}R)`);
    if (model.stickers?.rental) tags.push('임대(-$3)');
    if (model.disabled) tags.push('비활성');
    return {
      name: def.name,
      badge,
      badgeColor,
      desc: state ? describeJoker(state, model) : def.desc,
      tags,
      meta: model.sellValue ? `판매가 $${model.sellValue}` : ''
    };
  }

  if (kind === 'tarot' || kind === 'planet' || kind === 'spectral') {
    const map = kind === 'tarot' ? DATA.TAROT_MAP : kind === 'planet' ? DATA.PLANET_MAP : DATA.SPECTRAL_MAP;
    const def = map[model.id] || { name: model.id, desc: '' };
    const bCol = kind === 'tarot' ? '#7e22ce' : kind === 'planet' ? '#0e7490' : '#3730a3';
    const bName = kind === 'tarot' ? '타로' : kind === 'planet' ? '행성' : '스펙트럴';
    const tags = [];
    if (model.edition === 'negative') tags.push('네거티브');
    if (def.need && def.need[1] > 0) tags.push(`대상 ${def.need[0]}~${def.need[1]}장`);
    return { name: def.name, badge: bName, badgeColor: bCol, desc: def.desc, tags };
  }

  if (kind === 'voucher') {
    const def = DATA.VOUCHER_MAP[model.id] || { name: model.id, desc: '' };
    return { name: def.name, badge: `바우처 T${def.tier || 1}`, badgeColor: '#a16207', desc: def.desc };
  }

  if (kind === 'pack') {
    const def = DATA.PACK_MAP[model.id] || { name: model.id, desc: '', tag: '' };
    return { name: def.name, badge: '부스터 팩', badgeColor: '#7c2d12', desc: def.desc, tags: def.tag ? [def.tag] : [] };
  }

  return { name: model.name || '', desc: model.desc || '' };
}

export function attachCardTiltAndTooltip(wrap, kind, model, state, opts = {}) {
  registerCardSpring(wrap, {
    ampY: opts.noSway ? 0 : (kind === 'playing' ? 1.8 : 1.3),
    ampRot: opts.noSway ? 0 : (kind === 'playing' ? 0.6 : 0.35)
  });

  wrap.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const rect = wrap.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    wrap.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    wrap.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    setCardTiltTarget(wrap, (0.5 - py) * 18, (px - 0.5) * 18);
  });

  wrap.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!opts.silentHover) sfx('card_hover', { x: wrap.getBoundingClientRect().left / Math.max(1, window.innerWidth) });
    if (!opts.noTooltip) showTooltip(buildTooltipData(kind, model, state), wrap);
  });

  wrap.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    wrap.classList.remove('just-deselected');
    clearCardTiltTarget(wrap);
    hideTooltip();
  });

  if (kind !== 'playing' && !opts.noTooltip) {
    wrap.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' || wrap.dataset.wasDragged) return;
      showTooltip(buildTooltipData(kind, model, state), wrap, { toggle: true });
    });
  }
}

export function createCardElement(kind, model, state = null, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'card-wrap';
  if (opts.selected) wrap.classList.add('selected');
  if (opts.forced) wrap.classList.add('forced');
  if (model?.debuffed) wrap.classList.add('debuffed');
  if (model?.disabled) wrap.classList.add('disabled');
  if (opts.fanRot) wrap.style.setProperty('--fan-rot', `${opts.fanRot.toFixed(2)}deg`);
  if (model?.id) wrap.dataset.cardId = model.id;
  if (model?.uid) wrap.dataset.uid = model.uid;

  const inner = document.createElement('div');
  inner.className = 'card-inner';
  if (model?.enhancement) inner.classList.add(`enh-${model.enhancement}`);
  if (model?.edition) inner.classList.add(`ed-${model.edition}`);

  if (kind === 'playing') {
    if (model.faceDown && state?.deckId) {
      const backFrame = document.createElement('div');
      backFrame.className = 'card-art-frame full-bleed deck-back-face';
      backFrame.innerHTML = createDeckBackSvg(state.deckId);
      inner.appendChild(backFrame);
    } else {
      const img = document.createElement('img');
      img.className = 'card-face-img';
      img.src = getPlayingCardSrc(model);
      img.alt = model.enhancement === 'stone' ? '석재 카드' : `${model.suit}${model.rank}`;
      img.decoding = 'async';
      img.draggable = false;
      inner.appendChild(img);
    }

    if (!model.faceDown && model.enhancement && ENH_SHORT[model.enhancement] && model.enhancement !== 'stone') {
      const eb = document.createElement('div');
      eb.className = 'enh-badge';
      eb.style.background = ENH_SHORT[model.enhancement].bg;
      eb.textContent = ENH_SHORT[model.enhancement].text;
      inner.appendChild(eb);
    }
    if (!model.faceDown && model.enhancement !== 'stone') {
      const sd = document.createElement('div');
      sd.className = `suit-dot ${model.suit}`;
      inner.appendChild(sd);
    }
    if (!model.faceDown && model.seal) {
      const sb = document.createElement('div');
      sb.className = `seal-badge seal-${model.seal}`;
      sb.textContent = SEAL_CHAR[model.seal] || '●';
      inner.appendChild(sb);
    }
  } else if (kind === 'joker') {
    if (model.faceDown) {
      if (state?.deckId) {
        const backFrame = document.createElement('div');
        backFrame.className = 'card-art-frame full-bleed deck-back-face';
        backFrame.innerHTML = createDeckBackSvg(state.deckId);
        inner.appendChild(backFrame);
      } else {
        const img = document.createElement('img');
        img.className = 'card-face-img';
        img.src = './assets/cards/card_back.webp';
        img.draggable = false;
        inner.appendChild(img);
      }
    } else {
      const def = DATA.JOKER_MAP[model.id] || { name: model.id, rarity: 'common' };
      const artSrc = getJokerArtSrc(model.id);
      if (artSrc) {
        const frame = document.createElement('div');
        frame.className = 'card-art-frame full-bleed';
        const img = document.createElement('img');
        img.className = 'card-face-img';
        img.src = artSrc;
        img.alt = def.name;
        img.decoding = 'async';
        img.draggable = false;
        frame.appendChild(img);
        inner.appendChild(frame);
      } else {
        const frame = document.createElement('div');
        frame.className = 'card-art-frame';
        frame.innerHTML = `<div class="proc-emblem">${createJokerEmblemSvg(model.id, def.rarity)}</div>`;
        inner.appendChild(frame);
      }
      const lbl = document.createElement('div');
      lbl.className = 'joker-label-pill';
      lbl.textContent = def.name;
      inner.appendChild(lbl);

      const gem = document.createElement('div');
      gem.className = `rarity-gem ${def.rarity || 'common'}`;
      inner.appendChild(gem);

      if (model.stickers && (model.stickers.eternal || model.stickers.perishable || model.stickers.rental)) {
        const ss = document.createElement('div');
        ss.className = 'sticker-strip';
        if (model.stickers.eternal) ss.innerHTML += `<span class="sticker-pill sticker-eternal">영원</span>`;
        if (model.stickers.perishable) ss.innerHTML += `<span class="sticker-pill sticker-perishable">${model.perishRounds ?? 5}R</span>`;
        if (model.stickers.rental) ss.innerHTML += `<span class="sticker-pill sticker-rental">임대</span>`;
        inner.appendChild(ss);
      }
    }
  } else if (kind === 'tarot' || kind === 'planet' || kind === 'spectral') {
    const map = kind === 'tarot' ? DATA.TAROT_MAP : kind === 'planet' ? DATA.PLANET_MAP : DATA.SPECTRAL_MAP;
    const def = map[model.id] || { name: model.id };
    const artSvg = kind === 'tarot'
      ? createTarotArtSvg(model.id, def.numeral || '✦')
      : kind === 'planet'
        ? createPlanetArtSvg(model.id)
        : createSpectralArtSvg(model.id);
    const frame = document.createElement('div');
    frame.className = `card-art-frame kind-${kind}`;
    frame.innerHTML = `<div class="proc-emblem">${artSvg}</div><div class="proc-banner">${escapeHtml(def.name)}</div>`;
    inner.appendChild(frame);
  } else if (kind === 'voucher') {
    const def = DATA.VOUCHER_MAP[model.id] || { name: model.id, tier: 1 };
    const frame = document.createElement('div');
    frame.className = `card-art-frame kind-voucher ${def.tier === 2 ? 'tier-2' : ''}`;
    frame.innerHTML = `<div class="proc-emblem">${createVoucherArtSvg(model.id, def.tier || 1)}</div><div class="proc-banner">${escapeHtml(def.name)}</div>`;
    inner.appendChild(frame);
  } else if (kind === 'pack') {
    const def = DATA.PACK_MAP[model.id] || { name: model.id, cat: 'buffoon', size: 'normal' };
    const packSrc = getPackArtSrc(model.id, def.cat);
    const frame = document.createElement('div');
    frame.className = `card-art-frame kind-pack pack-${def.cat} pack-size-${def.size || 'normal'}${packSrc ? ' full-bleed' : ''}`;
    if (packSrc) {
      const sizePill = def.size === 'mega' ? '<span class="pack-size-pill mega">MEGA</span>'
        : def.size === 'jumbo' ? '<span class="pack-size-pill jumbo">JUMBO</span>' : '';
      frame.innerHTML = `<img class="card-face-img" src="${packSrc}" alt="${escapeHtml(def.name)}" decoding="async" draggable="false"/>${sizePill}<div class="proc-banner">${escapeHtml(def.name)}</div>`;
    } else {
      frame.innerHTML = `<div class="proc-emblem">${createPackArtSvg(def.cat, def.size || 'normal')}</div><div class="proc-banner">${escapeHtml(def.name)}</div>`;
    }
    inner.appendChild(frame);
  }

  // Edition shader overlay & glare
  const edLayer = document.createElement('div');
  edLayer.className = 'edition-layer';
  inner.appendChild(edLayer);

  const glare = document.createElement('div');
  glare.className = 'card-glare';
  inner.appendChild(glare);

  if (model?.debuffed || model?.disabled) {
    const db = document.createElement('div');
    db.className = 'debuff-overlay';
    db.innerHTML = '<span>✕</span>';
    inner.appendChild(db);
  }

  wrap.appendChild(inner);
  attachCardTiltAndTooltip(wrap, kind, model, state, opts);
  return wrap;
}
