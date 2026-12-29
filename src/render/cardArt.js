/**
 * ROYAL FLUSH — Asset Manifest Registry & Ornate Procedural Vintage Art Emblems
 * Zero 404s: checks manifest before loading bespoke WebP files; draws engraved SVG crests otherwise.
 */

const RANK_FILE = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A'
};

let manifest = {
  jokers: new Set([
    'baron', 'bloodstone', 'blueprint', 'brainstorm', 'canio', 'chicot',
    'constell', 'greedy', 'joker', 'mime', 'perkeo', 'triboulet', 'yorick'
  ]),
  packs: new Set(),
  consumables: new Set(),
  backs: new Set(),
  bosses: new Set(),
  vouchers: new Set()
};

export async function loadArtManifest() {
  try {
    const res = await fetch('./assets/manifest.json');
    if (res.ok) {
      const m = await res.json();
      manifest = {
        jokers: new Set(m.jokers || []),
        packs: new Set(m.packs || []),
        consumables: new Set(m.consumables || []),
        backs: new Set(m.backs || []),
        bosses: new Set(m.bosses || []),
        vouchers: new Set(m.vouchers || [])
      };
    }
  } catch {}
}

export function getPlayingCardSrc(card) {
  if (!card) return './assets/cards/card_back.webp';
  if (card.faceDown) return './assets/cards/card_back.webp';
  if (card.enhancement === 'stone') return './assets/cards/stone.webp';
  const r = RANK_FILE[card.rank] || 'A';
  const s = card.suit || 'S';
  return `./assets/cards/${r}${s}.webp`;
}

export function hasJokerArt(id) {
  return manifest.jokers.has(id);
}

export function getJokerArtSrc(id) {
  if (manifest.jokers.has(id)) return `./assets/jokers/${id}.webp`;
  return null;
}

const JOKER_MOTIF = {
  lusty: '♥', wrathful: '♠', gluttonous: '♣', greedy: '♦',
  jolly: 'II', zany: 'III', mad: '◈', crazy: '✦', droll: '❂',
  sly: '♠', clever: '♦', half: '½', banner: '⚑', mystic: '▲',
  misprint: '?', abstract: '❖', scary_face: 'J·Q', smiley_face: 'K·Q',
  even_steven: '2·4', odd_todd: '3·5', scholar: 'A', green: '♣',
  supernova: '✺', runner: '⟫', splash: '≋', photograph: '▣',
  hanging_chad: '⋮', golden: '$', gros_michel: '☾', cavendish: '♛',
  shoot_the_moon: '☽', swashbuckler: '⚔', egg: '◉', juggler: '◎',
  drunkard: '◒', chaos: '∞', arrowhead: '⟰', onyx: '◆',
  rough_gem: '◇', fibonacci: 'φ', sock_and_buskin: 'K·Q', hack: '234',
  dusk: '◐', acrobat: '✧', steel_joker: '⛨', hologram: '⬡',
  vampire: '☽', lucky_cat: '♣', spare_trousers: 'Π', card_sharp: '×3',
  blackboard: '▦', throwback: '↺', idol: '✪', bull: 'IV',
  bootstraps: '$', four_fingers: 'IV', shortcut: '⤳', smeared_joker: '◈',
  pareidolia: '♔', midas_mask: '♛', oops_all_6s: '66', luchador: '✦',
  mr_bones: '†', dna: '⧖', stuntman: '★', wee_joker: '2',
  baseball_card: '×1.5', the_duo: '×2', the_trio: '×3', the_family: '×4',
  the_order: '×3', the_tribe: '×2'
};

export function createEngravedEmblemSvg(glyph, color = '#f6d57c', bg = '#2b1218', subRing = true) {
  const safeGlyph = String(glyph || '✦').slice(0, 4);
  const fontSize = safeGlyph.length >= 4 ? 22 : safeGlyph.length === 3 ? 27 : safeGlyph.length === 2 ? 35 : 46;
  const gid = `eg_${Math.abs(hash(color + safeGlyph))}`;
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="50%" cy="44%" r="62%">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.38"/>
        <stop offset="68%" stop-color="${bg}" stop-opacity="0.94"/>
        <stop offset="100%" stop-color="#0b0504" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect x="4" y="4" width="92" height="112" rx="10" fill="url(#${gid})" stroke="${color}" stroke-width="2.2"/>
    <rect x="9" y="9" width="82" height="102" rx="7" fill="none" stroke="${color}" stroke-opacity="0.48" stroke-width="1" stroke-dasharray="3 2"/>
    <path d="M10 24 Q10 10 24 10 M76 10 Q90 10 90 24 M10 96 Q10 110 24 110 M76 110 Q90 110 90 96" fill="none" stroke="${color}" stroke-width="1.6" stroke-opacity="0.72"/>
    ${subRing ? `<circle cx="50" cy="58" r="32" fill="none" stroke="${color}" stroke-width="1.5" stroke-opacity="0.78"/>
    <circle cx="50" cy="58" r="27" fill="none" stroke="${color}" stroke-width="0.9" stroke-opacity="0.42" stroke-dasharray="2 3"/>
    <polygon points="50,20 83,58 50,96 17,58" fill="none" stroke="${color}" stroke-opacity="0.45" stroke-width="1.2"/>` : ''}
    <text x="50" y="67" text-anchor="middle" fill="${color}" font-family="Cinzel, Playfair Display, serif" font-weight="900" font-size="${fontSize}">${safeGlyph}</text>
    <circle cx="14" cy="14" r="2.2" fill="${color}"/><circle cx="86" cy="14" r="2.2" fill="${color}"/>
    <circle cx="14" cy="106" r="2.2" fill="${color}"/><circle cx="86" cy="106" r="2.2" fill="${color}"/>
  </svg>`;
}

export function createJokerEmblemSvg(jokerId, rarity = 'common') {
  const color = rarity === 'legendary' ? '#e5b3ff' : rarity === 'rare' ? '#ff7d8a' : rarity === 'uncommon' ? '#63e6a1' : '#f2cf74';
  const bg = rarity === 'legendary' ? '#2c1147' : rarity === 'rare' ? '#471018' : rarity === 'uncommon' ? '#0e3626' : '#351712';
  const glyph = JOKER_MOTIF[jokerId] || '♛';
  return createEngravedEmblemSvg(glyph, color, bg);
}

export function createBossMedallionSvg(bossDef) {
  const col = bossDef?.color || '#b52d2d';
  const ch = (bossDef?.name || 'B').slice(0, 1);
  return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="40" cy="40" r="36" fill="${col}" stroke="#f7e7b4" stroke-width="4"/>
    <circle cx="40" cy="40" r="29" fill="none" stroke="#f7e7b4" stroke-width="2.5" stroke-dasharray="6 5"/>
    <circle cx="40" cy="40" r="21" fill="rgba(16,6,6,0.55)" stroke="#c9a24a" stroke-width="1.5"/>
    <text x="40" y="48" text-anchor="middle" fill="#fff5d8" font-family="Gowun Batang, Cinzel, serif" font-weight="900" font-size="24">${ch}</text>
  </svg>`;
}

export function createBlindChipSvg(type = 'small') {
  const col = type === 'big' ? '#1e5fb8' : '#117a54';
  const label = type === 'big' ? 'B' : 'S';
  return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="40" cy="40" r="36" fill="${col}" stroke="#f7e7b4" stroke-width="4"/>
    <circle cx="40" cy="40" r="28" fill="none" stroke="#f7e7b4" stroke-width="2.5" stroke-dasharray="7 5"/>
    <text x="40" y="49" text-anchor="middle" fill="#fff6da" font-family="Cinzel, serif" font-weight="900" font-size="26">${label}</text>
  </svg>`;
}

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return h;
}
