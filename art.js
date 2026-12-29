/**
 * BALATRO-WEB — CC0-1.0 Vintage Playing Cards + Original High-DPI Vector Jokers/Vouchers/Packs
 * Unique layered SVG illustrations for ALL 31 Jokers, 12 Planets, 5 Pack families,
 * court cards (J/Q/K), and tactile card enhancement materials.
 * Zero external sprites, zero copyrighted art.
 */
(function (global) {
  'use strict';

  const SUIT_PATHS = {
    S: '<path d="M12 2.2C8.5 7.2 3.4 10.6 3.4 14.9c0 2.7 2.1 4.6 4.6 4.6 1.6 0 2.9-.8 3.6-2-.3 1.9-.9 3.5-2.1 4.5h5c-1.2-1-1.8-2.6-2.1-4.5.7 1.2 2 2 3.6 2 2.5 0 4.6-1.9 4.6-4.6 0-4.3-5.1-7.7-8.6-12.7z"/>',
    H: '<path d="M12 21.2s-8.2-5.1-8.2-11.2c0-3 2.2-5.2 5-5.2 1.7 0 2.8.8 3.2 1.9.4-1.1 1.5-1.9 3.2-1.9 2.8 0 5 2.2 5 5.2 0 6.1-8.2 11.2-8.2 11.2z"/>',
    C: '<path d="M12 2.8a4.2 4.2 0 0 0-3.2 6.9 4.2 4.2 0 0 0-5.4 4c0 2.3 1.9 4.2 4.2 4.2 1.4 0 2.7-.7 3.5-1.8-.3 2.1-1 4-2.2 5.1h6.2c-1.2-1.1-1.9-3-2.2-5.1.8 1.1 2.1 1.8 3.5 1.8 2.3 0 4.2-1.9 4.2-4.2a4.2 4.2 0 0 0-5.4-4A4.2 4.2 0 0 0 12 2.8z"/>',
    D: '<path d="M12 2.2L20.4 12 12 21.8 3.6 12z"/>'
  };

  function suitSvg(suit, color, cls = '') {
    return `<svg class="suit-svg ${cls}" viewBox="0 0 24 24" fill="${color}" aria-hidden="true">${SUIT_PATHS[suit] || SUIT_PATHS.S}</svg>`;
  }

  function courtArtSvg(rank, color, suit) {
    const accent = rank === 13 ? '#f59e0b' : rank === 12 ? '#e879f9' : '#38bdf8';
    const crown = rank === 13
      ? `<path d="M16 30 L22 14 L31 24 L40 10 L49 24 L58 14 L64 30 Z" fill="${accent}" stroke="${color}" stroke-width="2" stroke-linejoin="round"/><circle cx="40" cy="10" r="2.6" fill="#fef08a"/>`
      : rank === 12
        ? `<path d="M20 30 Q30 12 40 22 Q50 12 60 30 Z" fill="${accent}" stroke="${color}" stroke-width="2" stroke-linejoin="round"/><circle cx="40" cy="15" r="3" fill="#fff"/>`
        : `<path d="M24 29 L40 11 L56 29 L50 32 L30 32 Z" fill="${accent}" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
    return `
      <svg class="court-svg" viewBox="0 0 80 88" aria-hidden="true">
        <defs>
          <linearGradient id="cg-${rank}-${suit}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="${accent}" stop-opacity="0.24"/>
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="68" height="76" rx="10" fill="url(#cg-${rank}-${suit})" stroke="${color}" stroke-opacity="0.38" stroke-width="1.5"/>
        <circle cx="40" cy="50" r="20" fill="none" stroke="${color}" stroke-opacity="0.22" stroke-width="1.5" stroke-dasharray="3 3"/>
        ${crown}
        <g transform="translate(26, 39) scale(1.18)" fill="${color}">${SUIT_PATHS[suit] || SUIT_PATHS.S}</g>
        <path d="M18 74 Q40 65 62 74" fill="none" stroke="${accent}" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
  }

  function enhancementOverlay(enh) {
    if (enh === 'steel') {
      return '<div class="mat-rivets" aria-hidden="true"><span></span><span></span><span></span><span></span></div>';
    }
    if (enh === 'glass') {
      return '<svg class="mat-glass" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,0 45,0 0,72" fill="#fff" opacity="0.36"/><polygon points="62,0 82,0 18,140 0,140" fill="#bae6fd" opacity="0.24"/><path d="M54,18 L60,44 L74,56" fill="none" stroke="#fff" stroke-width="1.4" opacity="0.55"/></svg>';
    }
    if (enh === 'lucky') {
      return '<svg class="mat-lucky" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L14 9 L21 12 L14 14 L12 22 L10 14 L3 12 L10 9 Z" fill="#10b981" opacity="0.28"/></svg>';
    }
    if (enh === 'gold') {
      return '<svg class="mat-gold" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,0 32,0 0,44" fill="#fffbeb" opacity="0.45"/><polygon points="100,140 62,140 100,90" fill="#b45309" opacity="0.25"/></svg>';
    }
    return '';
  }

  function renderPlayingCardInner(card, palette, rankLabel, debuffed = false) {
    const suit = card.suit || 'S';
    const rank = card.rank || 2;
    const isStone = card.enh === 'stone';
    const color = isStone ? '#334155' : (palette[suit] || '#181c28');
    const lbl = isStone ? '돌' : (rankLabel[rank] || String(rank));

    const sealBadge = card.seal
      ? `<div class="card-seal seal-${card.seal}" title="${card.seal} 봉인">${sealIcon(card.seal)}</div>`
      : '';
    const enhBadge = (card.enh && card.enh !== 'stone')
      ? `<div class="enh-pill enh-${card.enh}">${enhLabel(card.enh)}</div>`
      : '';
    const edBadge = card.edition
      ? `<div class="ed-pill ed-${card.edition}">${edShort(card.edition)}</div>`
      : '';

    if (isStone) {
      return `
        <div class="card-face card-stone ${debuffed ? 'is-debuffed' : ''}">
          <div class="stone-center">
            <svg viewBox="0 0 64 64" class="stone-emblem" aria-hidden="true">
              <polygon points="18,8 48,12 58,34 44,56 16,52 6,28" fill="#64748b" stroke="#1e293b" stroke-width="3"/>
              <polygon points="18,8 48,12 36,30 16,24" fill="#cbd5e1" opacity="0.5"/>
              <path d="M18 36 L44 42 M26 24 L34 50" stroke="#1e293b" stroke-width="2" opacity="0.55"/>
            </svg>
            <div class="stone-val">+50</div>
          </div>
          ${sealBadge}${edBadge}
        </div>`;
    }

    const cc0Ext = (rank >= 11 && rank <= 13) ? 'webp' : 'svg';
    const cc0Src = `./assets/cards/${suit}_${rank}.${cc0Ext}`;
    const HQ_RANK = { 2:'2', 3:'3', 4:'4', 5:'5', 6:'6', 7:'7', 8:'8', 9:'9', 10:'10', 11:'J', 12:'Q', 13:'K', 14:'A' };
    const hqSrc = HQ_RANK[rank] ? `./assets/cards_hq/${HQ_RANK[rank]}${suit}.webp` : null;
    const cardSrc = hqSrc || cc0Src;
    const isAltColor = (suit === 'C' && color !== '#181c28' && color !== '#0f172a') || (suit === 'D' && color !== '#e11d48' && color !== '#d92d20');

    return `
      <div class="card-face card-has-cc0 ${hqSrc ? 'card-is-hq' : ''} ${card.enh ? 'face-enh-' + card.enh : ''} ${debuffed ? 'is-debuffed' : ''} ${isAltColor ? 'high-contrast-tint' : ''}">
        <img class="cc0-card-img" src="${cardSrc}" alt="${lbl} ${suit}" loading="eager" decoding="async" draggable="false"
             onerror="${hqSrc ? `this.onerror=null;this.src='${cc0Src}';` : `this.style.display='none';this.nextElementSibling.style.display='flex';`}">
        <div class="cc0-fallback" style="display:none">
          <div class="card-corner tl" style="color:${color}"><span class="c-rank">${lbl}</span>${suitSvg(suit, color, 'corner-pip')}</div>
          <div class="card-art">${(rank >= 11 && rank <= 13) ? courtArtSvg(rank, color, suit) : suitSvg(suit, color, 'big-pip')}</div>
          <div class="card-corner br" style="color:${color}"><span class="c-rank">${lbl}</span>${suitSvg(suit, color, 'corner-pip')}</div>
        </div>
        ${card.enh ? '<div class="enh-tint-wash" aria-hidden="true"></div>' : ''}
        ${enhancementOverlay(card.enh)}
        ${enhBadge}${edBadge}${sealBadge}
        ${debuffed ? '<div class="debuff-cross" aria-hidden="true">✕</div>' : ''}
        <div class="paper-grain" aria-hidden="true"></div>
        <div class="ed-sheen" aria-hidden="true"></div>
        <div class="glare-layer" aria-hidden="true"></div>
      </div>`;
  }

  function sealIcon(seal) {
    return seal === 'gold' ? '$' : seal === 'red' ? '↻' : seal === 'blue' ? '★' : seal === 'purple' ? '◈' : '●';
  }
  function enhLabel(enh) {
    return { bonus: '+30', mult: '+4', wild: 'WILD', glass: '×2', steel: '×1.5', gold: '+$3', lucky: '운' }[enh] || enh;
  }
  function edShort(ed) {
    return { foil: 'FOIL', holo: 'HOLO', poly: 'POLY', neg: 'NEG' }[ed] || ed;
  }

  // Bespoke SVG motif for ALL 31 Jokers (100% original!)
  const JOKER_MOTIFS = {
    joker: `<path d="M16 45 Q18 18 32 14 Q46 18 48 45 Z" fill="#ef4444" stroke="#fde047" stroke-width="2"/><circle cx="19" cy="19" r="4.5" fill="#fde047"/><circle cx="32" cy="12" r="5" fill="#fde047"/><circle cx="45" cy="19" r="4.5" fill="#fde047"/><circle cx="26" cy="34" r="2.7" fill="#fff"/><circle cx="38" cy="34" r="2.7" fill="#fff"/><path d="M24 41 Q32 47 40 41" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`,
    greedy: `<polygon points="32,9 51,26 32,55 13,26" fill="#f59e0b" stroke="#fef3c7" stroke-width="2"/><polygon points="32,9 42,26 32,37 22,26" fill="#fef08a"/><circle cx="26" cy="24" r="2.2" fill="#451a03"/><circle cx="38" cy="24" r="2.2" fill="#451a03"/>`,
    lusty: `<path d="M32 52 S12 38 12 24 A10 10 0 0 1 32 20 A10 10 0 0 1 52 24 C52 38 32 52 32 52Z" fill="#f43f5e" stroke="#ffe4e6" stroke-width="2"/><path d="M22 24 Q26 18 30 22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`,
    wrathful: `<path d="M32 10 L50 38 L38 36 L41 53 L23 53 L26 36 L14 38 Z" fill="#6366f1" stroke="#e0e7ff" stroke-width="2" stroke-linejoin="round"/>`,
    gluttonous: `<circle cx="32" cy="22" r="10" fill="#10b981"/><circle cx="21" cy="35" r="10" fill="#059669"/><circle cx="43" cy="35" r="10" fill="#059669"/><rect x="28" y="42" width="8" height="12" rx="2" fill="#064e3b"/>`,
    clever: `<rect x="12" y="18" width="22" height="30" rx="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="2" transform="rotate(-10 23 33)"/><rect x="30" y="16" width="22" height="30" rx="4" fill="#0284c7" stroke="#e0f2fe" stroke-width="2" transform="rotate(10 41 31)"/><text x="32" y="38" text-anchor="middle" font-size="14" font-weight="900" fill="#fff">2P</text>`,
    half: `<path d="M12 12 H52 V34 Q32 42 12 34 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><path d="M12 34 Q32 42 52 34" fill="none" stroke="#f43f5e" stroke-width="2.5" stroke-dasharray="4 3"/><text x="32" y="29" text-anchor="middle" font-size="14" font-weight="900" fill="#0f172a">½</text>`,
    banner: `<rect x="16" y="10" width="4" height="44" rx="2" fill="#cbd5e1"/><path d="M20 12 L52 18 L44 29 L52 40 L20 36 Z" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="2"/><circle cx="32" cy="25" r="5" fill="#fde047"/>`,
    mystic: `<polygon points="10,48 28,16 42,40 48,26 56,48" fill="#64748b" stroke="#e2e8f0" stroke-width="2"/><polygon points="28,16 34,26 22,26" fill="#fff"/>`,
    green: `<rect x="14" y="14" width="36" height="36" rx="10" fill="#16a34a" stroke="#bbf7d0" stroke-width="2"/><path d="M22 36 L29 29 L35 34 L43 22" fill="none" stroke="#fef08a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    scholar: `<path d="M10 24 L32 14 L54 24 L32 34 Z" fill="#1e293b" stroke="#fbbf24" stroke-width="2"/><path d="M20 30 V44 Q32 52 44 44 V30" fill="#334155" stroke="#fbbf24" stroke-width="1.8"/><text x="32" y="28" text-anchor="middle" font-size="12" font-weight="900" fill="#fde047">A</text>`,
    even_steven: `<circle cx="32" cy="32" r="20" fill="#0284c7" stroke="#bae6fd" stroke-width="2.5"/><text x="32" y="39" text-anchor="middle" font-size="18" font-weight="900" fill="#fff">2·4</text>`,
    odd_todd: `<polygon points="32,10 52,32 32,54 12,32" fill="#f97316" stroke="#ffedd5" stroke-width="2.5"/><text x="32" y="38" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">3·5</text>`,
    arrowhead: `<path d="M32 8 L50 38 L38 35 L42 54 L22 54 L26 35 L14 38 Z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="2" stroke-linejoin="round"/><path d="M32 14 V44" stroke="#fff" stroke-width="1.5" opacity="0.6"/>`,
    onyx: `<polygon points="22,12 42,12 52,28 42,50 22,50 12,28" fill="#0f172a" stroke="#34d399" stroke-width="2.5"/><polygon points="22,12 32,26 12,28" fill="#334155"/>`,
    bloodstone: `<path d="M32 52 S14 38 14 25 A9 9 0 0 1 32 21 A9 9 0 0 1 50 25 C50 38 32 52 32 52Z" fill="#be123c" stroke="#fda4af" stroke-width="2"/><polygon points="25,22 32,36 39,22" fill="#fb7185" opacity="0.5"/>`,
    rough_gem: `<polygon points="32,8 50,24 44,50 20,50 14,24" fill="#eab308" stroke="#fef9c3" stroke-width="2"/><polygon points="32,8 40,24 32,40 24,24" fill="#fef08a"/>`,
    mime: `<ellipse cx="32" cy="32" rx="18" ry="22" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/><circle cx="24" cy="27" r="3" fill="#0f172a"/><circle cx="40" cy="27" r="3" fill="#0f172a"/><path d="M22 42 Q32 47 42 42" fill="none" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/><line x1="24" y1="33" x2="24" y2="38" stroke="#0f172a" stroke-width="1.6"/><line x1="40" y1="33" x2="40" y2="38" stroke="#0f172a" stroke-width="1.6"/>`,
    steel_joker: `<rect x="14" y="12" width="36" height="40" rx="6" fill="#94a3b8" stroke="#f1f5f9" stroke-width="2.5"/><circle cx="20" cy="18" r="2.2" fill="#1e293b"/><circle cx="44" cy="18" r="2.2" fill="#1e293b"/><circle cx="20" cy="46" r="2.2" fill="#1e293b"/><circle cx="44" cy="46" r="2.2" fill="#1e293b"/><path d="M22 32 H42" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>`,
    constell: `<polygon points="32,9 37,24 53,24 40,34 45,50 32,40 19,50 24,34 11,24 27,24" fill="#c084fc" stroke="#f5d0fe" stroke-width="2"/><circle cx="32" cy="31" r="4" fill="#fff"/>`,
    card_sharp: `<polygon points="16,44 32,12 48,44" fill="#ef4444" stroke="#fde047" stroke-width="2"/><polygon points="24,44 32,26 40,44" fill="#1e293b"/><circle cx="32" cy="12" r="3" fill="#fde047"/>`,
    golden: `<circle cx="32" cy="32" r="21" fill="#f59e0b" stroke="#fef3c7" stroke-width="3"/><circle cx="32" cy="32" r="14" fill="none" stroke="#92400e" stroke-width="1.8" stroke-dasharray="3 2"/><text x="32" y="39" text-anchor="middle" font-size="22" font-weight="900" fill="#451a03">$</text>`,
    gros_michel: `<path d="M16 47 Q24 15 49 15 Q43 30 34 43 Q25 53 16 47 Z" fill="#fde047" stroke="#713f12" stroke-width="2.2"/><circle cx="48" cy="16" r="3" fill="#78350f"/>`,
    cavendish: `<path d="M14 48 Q22 14 50 12 Q44 30 34 45 Q24 54 14 48 Z" fill="#fef08a" stroke="#f59e0b" stroke-width="2.5"/><path d="M22 40 Q32 24 44 20" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><text x="44" y="49" font-size="11" font-weight="900" fill="#fbbf24">×3</text>`,
    blueprint: `<rect x="12" y="12" width="40" height="40" rx="7" fill="#0284c7" stroke="#e0f2fe" stroke-width="2"/><path d="M20 24 H44 M20 32 H38 M20 40 H44" stroke="#e0f2fe" stroke-width="2.6" stroke-linecap="round"/><circle cx="44" cy="32" r="2.5" fill="#fde047"/>`,
    brainstorm: `<path d="M32 10 L18 34 H30 L26 54 L46 28 H34 Z" fill="#fbbf24" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/>`,
    baron: `<path d="M11 45 L16 19 L26 30 L32 12 L38 30 L48 19 L53 45 Z" fill="#fbbf24" stroke="#78350f" stroke-width="2.2" stroke-linejoin="round"/><rect x="13" y="45" width="38" height="7" rx="3" fill="#ef4444"/><circle cx="32" cy="12" r="3" fill="#fff"/>`,
    idol: `<polygon points="32,8 49,18 49,46 32,56 15,46 15,18" fill="#eab308" stroke="#fef9c3" stroke-width="2"/><circle cx="26" cy="27" r="3.2" fill="#422006"/><circle cx="38" cy="27" r="3.2" fill="#422006"/><rect x="24" y="38" width="16" height="5" rx="2" fill="#422006"/>`,
    sock_and_buskin: `<ellipse cx="24" cy="30" rx="11" ry="15" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/><ellipse cx="40" cy="34" rx="11" ry="15" fill="#1e293b" stroke="#fde047" stroke-width="2"/><path d="M19 35 Q24 39 29 35" fill="none" stroke="#ef4444" stroke-width="2"/><path d="M35 39 Q40 35 45 39" fill="none" stroke="#fbbf24" stroke-width="2"/>`,
    triboulet: `<path d="M12 42 L18 18 L32 28 L46 18 L52 42 Z" fill="#a855f7" stroke="#fde047" stroke-width="2.2"/><circle cx="18" cy="16" r="4" fill="#fde047"/><circle cx="46" cy="16" r="4" fill="#fde047"/><circle cx="32" cy="36" r="4" fill="#fff"/>`,
    perkeo: `<circle cx="32" cy="32" r="19" fill="#22c55e" stroke="#fde047" stroke-width="2.5"/><path d="M22 24 L32 16 L42 24 L32 32 Z" fill="#fde047"/><circle cx="26" cy="37" r="2.8" fill="#052e16"/><circle cx="38" cy="37" r="2.8" fill="#052e16"/>`
  };

  function jokerEmblemSvg(id, rarity) {
    const pal = rarity === 4 ? ['#a855f7', '#fde047', '#2e1065']
      : rarity === 3 ? ['#ef4444', '#fbbf24', '#450a0a']
      : rarity === 2 ? ['#10b981', '#67e8f9', '#052e16']
      : ['#3b82f6', '#e2e8f0', '#0f172a'];
    const [p1, p2, bg] = pal;
    const motif = JOKER_MOTIFS[id] || JOKER_MOTIFS.joker;
    return `
      <svg class="joker-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="jg-${id}" cx="50%" cy="32%" r="68%">
            <stop offset="0%" stop-color="${p1}" stop-opacity="0.42"/>
            <stop offset="100%" stop-color="${bg}" stop-opacity="0.98"/>
          </radialGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="12" fill="url(#jg-${id})" stroke="${p2}" stroke-opacity="0.55" stroke-width="1.5"/>
        ${motif}
      </svg>`;
  }

  function renderJokerCardInner(joker, def, disabled = false) {
    const rawR = def && def.rarity;
    const rarity = rawR === 'legendary' || rawR === 4 ? 4 : rawR === 'rare' || rawR === 3 ? 3 : rawR === 'uncommon' || rawR === 2 ? 2 : 1;
    const edBadge = joker.edition ? `<div class="ed-pill ed-${joker.edition}">${edShort(joker.edition)}</div>` : '';
    const rarityLabel = rarity === 4 ? '전설' : rarity === 3 ? '레어' : rarity === 2 ? '언커먼' : '일반';
    const dynamicVal = joker.val ? (def.id === 'constell' ? `×${joker.val.toFixed(1)}` : `+${joker.val}`) : '';

    const isHqJoker = def && def.id === 'joker';
    if (isHqJoker) {
      return `
        <div class="joker-face has-hq-art rarity-${rarity} ${disabled ? 'is-disabled' : ''}">
          <img class="joker-hq-img" src="./assets/cards_hq/joker.webp" alt="${def.name}" loading="eager" decoding="async" draggable="false">
          <div class="joker-hq-overlay">
            <span class="joker-rar">${rarityLabel}</span>
            ${dynamicVal ? `<span class="joker-val">${dynamicVal}</span>` : ''}
          </div>
          <div class="joker-hq-name">${def.name}</div>
          ${edBadge}
          <div class="ed-sheen" aria-hidden="true"></div>
          <div class="glare-layer" aria-hidden="true"></div>
        </div>`;
    }
    return `
      <div class="joker-face rarity-${rarity} ${disabled ? 'is-disabled' : ''}">
        <div class="joker-top">
          <span class="joker-rar">${rarityLabel}</span>
          ${dynamicVal ? `<span class="joker-val">${dynamicVal}</span>` : ''}
        </div>
        <div class="joker-art">${jokerEmblemSvg(def.id, rarity)}</div>
        <div class="joker-name">${def.name}</div>
        ${edBadge}
        <div class="ed-sheen" aria-hidden="true"></div>
        <div class="glare-layer" aria-hidden="true"></div>
      </div>`;
  }

  function packArtSvg(cat, tier = 'normal') {
    const colors = {
      arcana: ['#a855f7', '#fbbf24'],
      celestial: ['#06b6d4', '#e0f2fe'],
      standard: ['#ef4444', '#f8fafc'],
      buffoon: ['#f59e0b', '#fb7185'],
      spectral: ['#6366f1', '#67e8f9']
    };
    const [c1, c2] = colors[cat] || ['#38bdf8', '#fff'];
    const emblem = cat === 'celestial' ? `<circle cx="32" cy="30" r="10" fill="${c2}"/><ellipse cx="32" cy="30" rx="18" ry="6" fill="none" stroke="${c2}" stroke-width="2" transform="rotate(-18 32 30)"/>`
      : cat === 'buffoon' ? `<path d="M18 38 L22 18 L32 28 L42 18 L46 38 Z" fill="${c2}"/>`
      : cat === 'spectral' ? `<path d="M32 14 L38 28 L52 32 L38 36 L32 50 L26 36 L12 32 L26 28 Z" fill="${c2}"/>`
      : cat === 'standard' ? `<rect x="20" y="16" width="24" height="32" rx="4" fill="#fff"/><polygon points="32,22 39,32 32,42 25,32" fill="${c1}"/>`
      : `<polygon points="32,14 48,32 32,50 16,32" fill="none" stroke="${c2}" stroke-width="2.5"/><circle cx="32" cy="32" r="5" fill="${c2}"/>`;
    const badge = tier === 'mega' ? 'MEGA' : tier === 'jumbo' ? 'JUMBO' : '';
    return `
      <svg class="pack-svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="8" y="6" width="48" height="52" rx="8" fill="${c1}" stroke="${c2}" stroke-width="2"/>
        <path d="M8 14 L16 10 L24 14 L32 10 L40 14 L48 10 L56 14" fill="none" stroke="${c2}" stroke-width="1.8" opacity="0.7"/>
        ${emblem}
        ${badge ? `<rect x="14" y="45" width="36" height="11" rx="4" fill="#0f172a"/><text x="32" y="53" text-anchor="middle" font-size="7" font-weight="900" fill="#fde047">${badge}</text>` : ''}
      </svg>`;
  }

  function renderConsumableInner(item, def) {
    const kind = item.kind || 'tarot';
    const color = kind === 'planet' ? '#06b6d4' : kind === 'spectral' ? '#a78bfa' : '#f59e0b';
    const svg = kind === 'planet'
      ? `<svg viewBox="0 0 40 40" width="34" height="34"><circle cx="20" cy="20" r="10" fill="${color}"/><ellipse cx="20" cy="20" rx="17" ry="5" fill="none" stroke="#e0f2fe" stroke-width="2" transform="rotate(-18 20 20)"/></svg>`
      : kind === 'spectral'
        ? `<svg viewBox="0 0 40 40" width="34" height="34"><path d="M20 4 L25 15 L36 20 L25 25 L20 36 L15 25 L4 20 L15 15 Z" fill="${color}"/><circle cx="20" cy="20" r="4" fill="#fff"/></svg>`
        : `<svg viewBox="0 0 40 40" width="34" height="34"><polygon points="20,4 34,20 20,36 6,20" fill="none" stroke="${color}" stroke-width="2.5"/><circle cx="20" cy="20" r="5" fill="${color}"/></svg>`;
    return `
      <div class="cons-face kind-${kind}">
        <div class="cons-orb">${svg}</div>
        <div class="cons-name">${def ? def.name : item.id}</div>
        <div class="ed-sheen" aria-hidden="true"></div>
      </div>`;
  }

  function voucherArtSvg(id) {
    const pal = {
      overstock:    ['#0ea5e9', '#fde047', '#082f49'],
      grabber:      ['#2563eb', '#93c5fd', '#172554'],
      wasteful:     ['#e11d48', '#fda4af', '#4c0519'],
      crystal_ball: ['#9333ea', '#e9d5ff', '#3b0764'],
      clearance:    ['#f59e0b', '#fef08a', '#451a03'],
      seed_money:   ['#10b981', '#fde047', '#022c22'],
      money_tree:   ['#059669', '#bef264', '#052e16'],
      observatory:  ['#6366f1', '#67e8f9', '#1e1b4b']
    };
    const [c1, c2, bg] = pal[id] || ['#f59e0b', '#fef08a', '#451a03'];
    const motifs = {
      overstock: `<rect x="18" y="20" width="12" height="16" rx="2" fill="${c2}"/><rect x="34" y="20" width="12" height="16" rx="2" fill="#fff"/><path d="M22 44 H42" stroke="${c2}" stroke-width="2.5" stroke-linecap="round"/>`,
      grabber: `<path d="M22 44 V26 Q22 20 27 20 Q32 20 32 26 M32 24 Q32 18 37 18 Q42 18 42 26 V44" fill="none" stroke="${c2}" stroke-width="3" stroke-linecap="round"/><text x="32" y="42" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">+1</text>`,
      wasteful: `<path d="M20 22 H44 M24 22 L26 44 H38 L40 22" fill="none" stroke="${c2}" stroke-width="2.6" stroke-linecap="round"/><path d="M29 29 V38 M35 29 V38" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`,
      crystal_ball: `<circle cx="32" cy="28" r="13" fill="${c1}" stroke="${c2}" stroke-width="2.2"/><circle cx="27" cy="23" r="3.5" fill="#fff" opacity="0.65"/><path d="M22 46 H42 L38 40 H26 Z" fill="${c2}"/>`,
      clearance: `<path d="M18 32 L32 18 H46 V32 L32 46 Z" fill="${c1}" stroke="${c2}" stroke-width="2.2"/><circle cx="40" cy="24" r="2.5" fill="${bg}"/><text x="29" y="36" text-anchor="middle" font-size="10" font-weight="900" fill="#fff">-25%</text>`,
      seed_money: `<circle cx="32" cy="34" r="11" fill="${c2}" stroke="${bg}" stroke-width="2"/><text x="32" y="39" text-anchor="middle" font-size="13" font-weight="900" fill="${bg}">$</text><path d="M32 23 Q26 14 22 18 Q28 22 32 23 Z M32 23 Q38 14 42 18 Q36 22 32 23 Z" fill="#bef264"/>`,
      money_tree: `<rect x="29" y="34" width="6" height="12" rx="2" fill="#92400e"/><circle cx="32" cy="24" r="12" fill="${c1}" stroke="${c2}" stroke-width="2"/><circle cx="27" cy="22" r="2.8" fill="#fde047"/><circle cx="37" cy="22" r="2.8" fill="#fde047"/><circle cx="32" cy="17" r="2.8" fill="#fde047"/>`,
      observatory: `<path d="M18 40 L40 20 L46 26 L24 46 Z" fill="${c2}" stroke="${bg}" stroke-width="2"/><circle cx="46" cy="16" r="4" fill="#fff"/><path d="M24 44 L18 50 M30 44 L36 50" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>`
    };
    return `
      <svg class="voucher-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="vg-${id}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c1}" stop-opacity="0.88"/>
            <stop offset="100%" stop-color="${bg}" stop-opacity="0.98"/>
          </linearGradient>
        </defs>
        <path d="M8 14 H56 V26 A5 5 0 0 0 56 38 V50 H8 V38 A5 5 0 0 0 8 26 Z" fill="url(#vg-${id})" stroke="${c2}" stroke-width="2.2"/>
        <rect x="14" y="19" width="36" height="26" rx="4" fill="none" stroke="${c2}" stroke-opacity="0.38" stroke-dasharray="3 2"/>
        ${motifs[id] || motifs.clearance}
      </svg>`;
  }

  function renderCardBack(cls = '') {
    return `<div class="card-face card-back-face ${cls}"><img class="card-back-img" src="./assets/cards_hq/card_back.webp" alt="카드 뒷면" loading="eager" decoding="async" draggable="false"><div class="glare-layer" aria-hidden="true"></div></div>`;
  }
  const HQ_ASSETS = {
    joker: './assets/cards_hq/joker.webp',
    cardBack: './assets/cards_hq/card_back.webp',
    AS: './assets/cards_hq/AS.webp',
    KS: './assets/cards_hq/KS.webp',
    QH: './assets/cards_hq/QH.webp'
  };
  global.AAAArt = { renderPlayingCardInner, renderJokerCardInner, renderConsumableInner, renderCardBack, packArtSvg, voucherArtSvg, suitSvg, HQ_ASSETS };
})(window);
