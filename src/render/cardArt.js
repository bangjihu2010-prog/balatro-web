/**
 * ROYAL FLUSH — Asset Manifest Registry & Museum-Grade Engraved Vintage Art Emblems
 * Zero 404s: checks manifest before loading bespoke WebP files; draws rich multi-layered
 * antique engraved illustrations for every Joker, Tarot, Planet, Spectral, Voucher,
 * Booster Pack, Boss Medallion & Deck Back.
 */

const RANK_FILE = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A'
};

let manifest = {
  jokers: new Set([
    'baron', 'bloodstone', 'blueprint', 'brainstorm', 'bull', 'canio',
    'cavendish', 'chicot', 'constell', 'dna', 'egg', 'greedy', 'gros_michel',
    'hanging_chad', 'hologram', 'joker', 'lucky_cat', 'midas_mask', 'mime',
    'misprint', 'perkeo', 'photograph', 'triboulet', 'vampire', 'yorick'
  ]),
  packs: new Set(['arcana']),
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

export function getPackArtSrc(cat) {
  if (manifest.packs.has(cat)) return `./assets/packs/${cat}.webp`;
  return null;
}

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// ── Shared Engraved Vector Motifs (centered around 50,55 in 100x120 viewBox) ──
const ICON_PATHS = {
  crown: `<path d="M24 68 L28 42 L40 53 L50 36 L60 53 L72 42 L76 68 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
          <rect x="24" y="68" width="52" height="6" rx="2" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.6"/>
          <circle cx="50" cy="33" r="3" fill="currentColor"/><circle cx="28" cy="39" r="2.4" fill="currentColor"/><circle cx="72" cy="39" r="2.4" fill="currentColor"/>`,
  heart: `<path d="M50 76 C50 76 24 58 24 42 C24 33 31 28 38 28 C44 28 48 32 50 36 C52 32 56 28 62 28 C69 28 76 33 76 42 C76 58 50 76 50 76 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2.4"/>`,
  spade: `<path d="M50 26 C50 26 25 46 25 58 C25 66 32 71 39 70 C43 69 47 67 48 64 L44 77 L56 77 L52 64 C53 67 57 69 61 70 C68 71 75 66 75 58 C75 46 50 26 50 26 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`,
  diamond: `<polygon points="50,24 74,54 50,82 26,54" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2.4"/>
            <polygon points="50,35 63,54 50,71 37,54" fill="none" stroke="currentColor" stroke-width="1.3" stroke-opacity="0.7"/>`,
  club: `<circle cx="50" cy="38" r="11" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="2.2"/>
         <circle cx="37" cy="54" r="11" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="2.2"/>
         <circle cx="63" cy="54" r="11" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="2.2"/>
         <path d="M47 60 L43 77 L57 77 L53 60 Z" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="1.8"/>`,
  swords: `<path d="M27 74 L70 31 M63 30 L72 29 L71 38 M32 62 L42 72" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
           <path d="M73 74 L30 31 M37 30 L28 29 L29 38 M68 62 L58 72" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
           <circle cx="50" cy="52" r="5" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.6"/>`,
  scales: `<path d="M50 26 L50 76 M36 76 L64 76 M24 38 L76 38" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
           <path d="M28 38 L20 56 L36 56 Z M72 38 L64 56 L80 56 Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.7"/>
           <path d="M20 56 Q28 64 36 56 M64 56 Q72 64 80 56" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.8"/>`,
  moon: `<path d="M58 28 A24 24 0 1 0 72 68 A19 19 0 1 1 58 28 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2.3"/>
         <circle cx="65" cy="40" r="2.2" fill="currentColor"/><circle cx="71" cy="51" r="1.5" fill="currentColor"/>`,
  sun: `<circle cx="50" cy="53" r="14" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2.3"/>
        <circle cx="50" cy="53" r="8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.7"/>
        <path d="M50 26 L50 34 M50 72 L50 80 M23 53 L31 53 M69 53 L77 53 M31 34 L37 40 M63 66 L69 72 M69 34 L63 40 M37 66 L31 72" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  star: `<polygon points="50,24 56,43 76,43 60,55 66,75 50,63 34,75 40,55 24,43 44,43" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
         <circle cx="50" cy="52" r="5" fill="currentColor" fill-opacity="0.5"/>`,
  eye: `<path d="M18 53 Q50 28 82 53 Q50 78 18 53 Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="2.3"/>
        <circle cx="50" cy="53" r="11" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2"/>
        <circle cx="50" cy="53" r="4.5" fill="currentColor"/>
        <path d="M50 28 L50 34 M34 32 L37 37 M66 32 L63 37" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  wheel: `<circle cx="50" cy="53" r="24" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="2.4"/>
          <circle cx="50" cy="53" r="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 2"/>
          <circle cx="50" cy="53" r="5" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="1.8"/>
          <path d="M50 29 L50 77 M26 53 L74 53 M33 36 L67 70 M67 36 L33 70" stroke="currentColor" stroke-width="1.6"/>`,
  scythe: `<path d="M58 26 L44 78" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
           <path d="M57 28 C34 26 22 39 22 52 C32 41 44 39 54 41 Z" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>`,
  lantern: `<path d="M44 26 L56 26 M50 26 L50 33" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
            <polygon points="38,35 62,35 66,68 34,68" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="2.2"/>
            <path d="M50 43 C54 49 54 57 50 61 C46 57 46 49 50 43 Z" fill="currentColor"/>
            <rect x="33" y="68" width="34" height="5" rx="2" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="1.5"/>`,
  tower: `<path d="M36 78 L39 42 L61 42 L64 78 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2.2"/>
          <path d="M34 42 L34 34 L41 34 L41 38 L47 38 L47 34 L53 34 L53 38 L59 38 L59 34 L66 34 L66 42 Z" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.8"/>
          <path d="M68 24 L56 38 L64 40 L52 54" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  chalice: `<path d="M32 32 L68 32 C66 50 58 57 50 58 C42 57 34 50 32 32 Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2.2"/>
            <path d="M50 58 L50 74 M36 74 L64 74" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
            <path d="M38 38 L62 38" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.7"/>`,
  skull: `<path d="M32 50 C32 34 40 27 50 27 C60 27 68 34 68 50 C68 58 63 62 60 65 L60 74 L40 74 L40 65 C37 62 32 58 32 50 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2.2"/>
          <circle cx="42" cy="49" r="5" fill="currentColor"/><circle cx="58" cy="49" r="5" fill="currentColor"/>
          <path d="M48 59 L50 55 L52 59 M45 69 L45 74 M50 69 L50 74 M55 69 L55 74" stroke="currentColor" stroke-width="1.8"/>`,
  flame: `<path d="M50 24 C62 39 70 48 70 60 C70 71 61 78 50 78 C39 78 30 71 30 60 C30 49 38 42 42 35 C42 42 46 44 48 40 C48 33 50 28 50 24 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2.2"/>
          <path d="M50 48 C56 55 58 61 56 68 C54 72 46 72 44 68 C42 61 45 55 50 48 Z" fill="currentColor" fill-opacity="0.6"/>`,
  ankh: `<ellipse cx="50" cy="38" rx="11" ry="13" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="2.6"/>
         <path d="M50 51 L50 79 M34 59 L66 59" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>`,
  coin: `<circle cx="50" cy="53" r="23" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2.5"/>
         <circle cx="50" cy="53" r="17" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 2"/>
         <text x="50" y="62" text-anchor="middle" fill="currentColor" font-family="Cinzel, serif" font-weight="900" font-size="26">$</text>`,
  shield: `<path d="M27 30 L50 24 L73 30 L70 57 C68 68 58 76 50 80 C42 76 32 68 30 57 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
           <path d="M50 26 L50 77 M31 48 L69 48" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.7"/>`,
  mask: `<path d="M23 44 C26 35 38 33 50 38 C62 33 74 35 77 44 C76 60 66 69 58 67 C53 66 51 61 50 61 C49 61 47 66 42 67 C34 69 24 60 23 44 Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2.2"/>
         <ellipse cx="38" cy="49" rx="6" ry="3.5" fill="#0b0504" stroke="currentColor" stroke-width="1.4"/>
         <ellipse cx="62" cy="49" rx="6" ry="3.5" fill="#0b0504" stroke="currentColor" stroke-width="1.4"/>`,
  jester: `<path d="M25 56 C22 39 32 30 43 38 C46 27 54 27 57 38 C68 30 78 39 75 56 Z" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>
           <path d="M28 56 Q50 74 72 56" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="2.1"/>
           <circle cx="24" cy="41" r="3" fill="currentColor"/><circle cx="50" cy="26" r="3.2" fill="currentColor"/><circle cx="76" cy="41" r="3" fill="currentColor"/>`,
  hourglass: `<path d="M33 28 L67 28 M33 78 L67 78 M37 28 C37 44 47 50 50 53 C53 50 63 44 63 28 M37 78 C37 62 47 56 50 53 C53 56 63 62 63 78" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
              <polygon points="42,74 58,74 50,62" fill="currentColor" fill-opacity="0.55"/>`,
  cards: `<rect x="26" y="34" width="30" height="42" rx="4" transform="rotate(-11 41 55)" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2"/>
          <rect x="44" y="32" width="30" height="42" rx="4" transform="rotate(10 59 53)" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2.2"/>
          <polygon points="59,46 64,53 59,60 54,53" fill="currentColor"/>`,
  gem: `<polygon points="34,34 66,34 78,49 50,79 22,49" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M22 49 L78 49 M34 34 L42 49 L50 79 M66 34 L58 49 L50 79 M42 49 L50 34 L58 49" stroke="currentColor" stroke-width="1.3" stroke-opacity="0.75"/>`,
  banner: `<path d="M32 25 L32 80 M32 29 L73 36 L65 48 L73 59 L32 56 Z" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`,
  dice: `<rect x="28" y="31" width="44" height="44" rx="8" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2.3"/>
         <circle cx="39" cy="42" r="3.2" fill="currentColor"/><circle cx="61" cy="42" r="3.2" fill="currentColor"/>
         <circle cx="39" cy="53" r="3.2" fill="currentColor"/><circle cx="61" cy="53" r="3.2" fill="currentColor"/>
         <circle cx="39" cy="64" r="3.2" fill="currentColor"/><circle cx="61" cy="64" r="3.2" fill="currentColor"/>`,
  crystal: `<circle cx="50" cy="49" r="21" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2.2"/>
            <path d="M39 42 Q45 34 55 36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <path d="M35 72 L65 72 L60 64 L40 64 Z" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="1.8"/>`,
  blackhole: `<circle cx="50" cy="53" r="14" fill="#05030a" stroke="currentColor" stroke-width="2.4"/>
              <ellipse cx="50" cy="53" rx="30" ry="9" transform="rotate(-18 50 53)" fill="none" stroke="currentColor" stroke-width="2.1"/>
              <ellipse cx="50" cy="53" rx="22" ry="6" transform="rotate(-18 50 53)" fill="none" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.7"/>`,
  key: `<circle cx="38" cy="46" r="11" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="2.4"/>
        <path d="M49 46 L76 46 L76 57 M68 46 L68 54" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>`,
  wing: `<path d="M24 64 C26 42 42 29 74 28 C66 38 62 45 72 45 C61 52 56 56 64 58 C50 64 38 67 24 64 Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>`,
  arrow: `<path d="M50 24 L70 50 L57 50 L57 78 L43 78 L43 50 L30 50 Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`,
  brush: `<path d="M29 75 C32 63 39 58 45 58 L69 30 L74 35 L50 63 C50 69 44 76 29 75 Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>`,
  clapboard: `<rect x="25" y="42" width="50" height="33" rx="4" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2.2"/>
              <path d="M25 42 L73 30 L75 39 L27 51 Z" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="2"/>
              <path d="M36 39 L40 48 M50 36 L54 45 M64 33 L68 42" stroke="#0b0504" stroke-width="2"/>`,
  wreath: `<path d="M34 74 C21 62 21 38 38 28 M66 74 C79 62 79 38 62 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
           <circle cx="50" cy="52" r="14" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.8"/>
           <polygon points="50,41 53,49 61,49 55,54 57,62 50,57 43,62 45,54 39,49 47,49" fill="currentColor"/>`,
  infinity: `<path d="M30 53 C30 43 42 43 50 53 C58 63 70 63 70 53 C70 43 58 43 50 53 C42 63 30 63 30 53 Z" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>`,
  ghost: `<path d="M31 74 L31 46 C31 33 40 26 50 26 C60 26 69 33 69 46 L69 74 L61 67 L54 74 L46 67 L39 74 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
          <circle cx="43" cy="46" r="3.5" fill="currentColor"/><circle cx="57" cy="46" r="3.5" fill="currentColor"/>`,
  seal: `<circle cx="50" cy="53" r="19" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2.5"/>
         <circle cx="50" cy="53" r="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 2"/>
         <path d="M41 69 L36 84 L46 78 L50 84 L54 78 L64 84 L59 69" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.7"/>`,
  hand: `<path d="M33 72 L33 44 C33 41 37 41 37 44 L37 54 L41 34 C41 31 46 31 46 34 L46 52 L50 31 C50 28 55 28 55 31 L55 52 L59 36 C59 33 64 33 64 36 L64 58 C64 68 58 76 48 76 C39 76 33 75 33 72 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>`,
  hook: `<path d="M55 24 L55 58 C55 70 46 76 38 74 C30 72 28 63 34 57 L40 61" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  needle: `<path d="M72 26 L28 78" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
           <ellipse cx="66" cy="33" rx="3.2" ry="6" transform="rotate(42 66 33)" fill="#0b0504" stroke="currentColor" stroke-width="1.8"/>
           <path d="M62 36 C48 34 40 44 46 54 C52 64 42 74 30 72" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 2"/>`,
  bell: `<path d="M50 26 C38 26 32 36 32 52 L25 65 L75 65 L68 52 C68 36 62 26 50 26 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
         <circle cx="50" cy="72" r="5" fill="currentColor"/>`,
  leaf: `<path d="M27 74 C29 46 46 28 74 26 C72 54 54 72 27 74 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2.2"/>
         <path d="M27 74 L67 34 M42 59 L55 56 M48 53 L47 40" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  acorn: `<path d="M32 45 C32 33 68 33 68 45 Z" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="2.1"/>
          <path d="M50 35 L54 25" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M36 46 L64 46 C64 62 57 72 50 76 C43 72 36 62 36 46 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2.2"/>`,
  serpent: `<path d="M62 28 C44 26 34 36 48 45 C64 54 62 68 44 72 C32 75 26 67 32 59" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
            <circle cx="64" cy="29" r="4" fill="currentColor"/>`,
  tooth: `<path d="M32 30 C32 26 42 26 50 32 C58 26 68 26 68 30 C68 50 62 74 56 76 C52 77 52 60 50 60 C48 60 48 77 44 76 C38 74 32 50 32 30 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2.2"/>`,
  water: `<path d="M50 24 C50 24 72 48 72 60 C72 72 62 79 50 79 C38 79 28 72 28 60 C28 48 50 24 50 24 Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2.3"/>`,
  wall: `<rect x="24" y="34" width="52" height="40" rx="2" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2.2"/>
         <path d="M24 47 L76 47 M24 60 L76 60 M41 34 L41 47 M59 34 L59 47 M33 47 L33 60 M50 47 L50 60 M67 47 L67 60 M41 60 L41 74 M59 60 L59 74" stroke="currentColor" stroke-width="1.6"/>`,
  pillar: `<rect x="30" y="27" width="40" height="7" rx="1.5" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.8"/>
           <rect x="36" y="34" width="28" height="36" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2"/>
           <path d="M44 34 L44 70 M50 34 L50 70 M56 34 L56 70" stroke="currentColor" stroke-width="1.3" stroke-opacity="0.7"/>
           <rect x="30" y="70" width="40" height="7" rx="1.5" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.8"/>`
};

const JOKER_ICON = {
  lusty: 'heart', wrathful: 'spade', gluttonous: 'club', greedy: 'diamond',
  jolly: 'jester', zany: 'jester', mad: 'mask', crazy: 'star', droll: 'cards',
  sly: 'spade', clever: 'diamond', half: 'cards', banner: 'banner', mystic: 'star',
  misprint: 'jester', abstract: 'mask', scary_face: 'skull', smiley_face: 'sun',
  even_steven: 'scales', odd_todd: 'star', scholar: 'crown', green: 'club',
  supernova: 'sun', runner: 'wing', splash: 'water', photograph: 'eye',
  hanging_chad: 'cards', golden: 'coin', gros_michel: 'moon', cavendish: 'crown',
  shoot_the_moon: 'moon', swashbuckler: 'swords', egg: 'gem', juggler: 'hand',
  drunkard: 'chalice', chaos: 'infinity', arrowhead: 'arrow', onyx: 'spade',
  rough_gem: 'gem', fibonacci: 'infinity', sock_and_buskin: 'mask', hack: 'jester',
  dusk: 'moon', acrobat: 'wing', steel_joker: 'shield', hologram: 'crystal',
  vampire: 'chalice', lucky_cat: 'coin', spare_trousers: 'cards', card_sharp: 'swords',
  blackboard: 'spade', throwback: 'hourglass', idol: 'crown', bull: 'coin',
  bootstraps: 'coin', four_fingers: 'hand', shortcut: 'arrow', smeared_joker: 'brush',
  pareidolia: 'mask', midas_mask: 'crown', oops_all_6s: 'dice', luchador: 'shield',
  mr_bones: 'skull', dna: 'infinity', stuntman: 'star', wee_joker: 'cards',
  baseball_card: 'star', the_duo: 'cards', the_trio: 'crown', the_family: 'wreath',
  the_order: 'swords', the_tribe: 'diamond'
};

const JOKER_SUBLABEL = {
  jolly: 'PAIR', zany: '3×', mad: '2P', crazy: 'STR', droll: 'FLS',
  half: '≤3', even_steven: '2·4·6', odd_todd: 'A·3·5', scholar: 'ACE',
  card_sharp: '×3', oops_all_6s: '66', the_duo: '×2', the_trio: '×3',
  the_family: '×4', the_order: '×3', the_tribe: '×2', baseball_card: '×1.5',
  four_fingers: 'IV', wee_joker: '2'
};

const TAROT_ICON = {
  fool: 'jester', magician: 'infinity', high_priestess: 'moon', empress: 'crown',
  emperor: 'shield', hierophant: 'key', lovers: 'heart', chariot: 'wheel',
  justice: 'scales', hermit: 'lantern', wheel_of_fortune: 'wheel', strength: 'sun',
  hanged_man: 'hourglass', death: 'scythe', temperance: 'chalice', devil: 'flame',
  tower: 'tower', star: 'star', moon: 'moon', sun: 'sun',
  judgement: 'wing', world: 'wreath'
};

const SPECTRAL_ICON = {
  aura: 'star', dejavu: 'seal', talisman: 'coin', trance: 'seal',
  medium: 'crystal', cryptid: 'cards', sigil: 'eye', wraith: 'ghost',
  ectoplasm: 'ghost', immolate: 'flame', hex: 'flame', ankh: 'ankh',
  soul: 'gem', black_hole: 'blackhole'
};

const VOUCHER_ICON = {
  overstock: 'cards', overstock_plus: 'cards', clearance: 'coin', liquidation: 'coin',
  hone: 'star', glow_up: 'sun', reroll_surplus: 'wheel', reroll_glut: 'wheel',
  crystal_ball: 'crystal', observatory: 'eye', grabber: 'hand', nacho_tong: 'hand',
  wasteful: 'flame', recyclomancy: 'infinity', seed_money: 'coin', money_tree: 'wreath',
  paint_brush: 'brush', palette: 'brush', directors_cut: 'clapboard', retcon: 'clapboard'
};

const BOSS_ICON = {
  hook: 'hook', club: 'club', goad: 'spade', head: 'heart', window: 'diamond',
  psychic: 'eye', wall: 'wall', flint: 'flame', mouth: 'tooth', water: 'water',
  arm: 'shield', needle: 'needle', eye: 'eye', tooth: 'tooth', plant: 'leaf',
  serpent: 'serpent', acorn: 'acorn', violet_vessel: 'chalice', crimson: 'heart',
  verdant_leaf: 'leaf', cerulean_bell: 'bell'
};

const PLANET_STYLE = {
  mercury:  { c1: '#e6d8c3', c2: '#8a7a68', r: 16, craters: true },
  venus:    { c1: '#ffe0a3', c2: '#c97b36', r: 19, bands: ['#f7c572', '#a85c24'] },
  earth:    { c1: '#68c8ff', c2: '#1b5a8a', r: 19, land: '#49a86b', moon: true },
  mars:     { c1: '#ff8a65', c2: '#8f2c1b', r: 17, craters: true },
  jupiter:  { c1: '#f5cfa0', c2: '#9e532b', r: 23, bands: ['#d98952', '#7a3b1e', '#f7e0bd'], spot: '#c9452a' },
  saturn:   { c1: '#f7dfa8', c2: '#a88342', r: 18, ring: '#f5d996', bands: ['#dfc07d', '#9e7c3e'] },
  uranus:   { c1: '#9bf2ff', c2: '#2e88a6', r: 19, vring: '#b8f7ff' },
  neptune:  { c1: '#6aa4ff', c2: '#1a368a', r: 19, bands: ['#3b6be0', '#8bbdff'] },
  pluto:    { c1: '#d9d4e3', c2: '#635c75', r: 14, craters: true, heart: true },
  planet_x: { c1: '#d89bff', c2: '#4b1c82', r: 21, ring: '#e8c4ff', bands: ['#8d47cc', '#371261'] },
  ceres:    { c1: '#c8d6d0', c2: '#5c6b66', r: 15, craters: true },
  eris:     { c1: '#ffd0ec', c2: '#7a2c61', r: 17, ring: '#ffe2f5', craters: true }
};

export function createEngravedEmblemSvg(glyph, color = '#f6d57c', bg = '#2b1218', subRing = true) {
  const safeGlyph = String(glyph || '✦').slice(0, 4);
  const fontSize = safeGlyph.length >= 4 ? 22 : safeGlyph.length === 3 ? 27 : safeGlyph.length === 2 ? 35 : 46;
  const gid = `eg_${hash(color + safeGlyph + bg)}`;
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="50%" cy="44%" r="62%">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.34"/>
        <stop offset="68%" stop-color="${bg}" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="#0b0504" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect x="4" y="4" width="92" height="112" rx="10" fill="url(#${gid})" stroke="${color}" stroke-width="2.2"/>
    <rect x="9" y="9" width="82" height="102" rx="7" fill="none" stroke="${color}" stroke-opacity="0.48" stroke-width="1" stroke-dasharray="3 2"/>
    <path d="M10 24 Q10 10 24 10 M76 10 Q90 10 90 24 M10 96 Q10 110 24 110 M76 110 Q90 110 90 96" fill="none" stroke="${color}" stroke-width="1.6" stroke-opacity="0.72"/>
    ${subRing ? `<circle cx="50" cy="56" r="31" fill="none" stroke="${color}" stroke-width="1.4" stroke-opacity="0.75"/>
    <polygon points="50,19 82,56 50,93 18,56" fill="none" stroke="${color}" stroke-opacity="0.4" stroke-width="1.1"/>` : ''}
    <text x="50" y="65" text-anchor="middle" fill="${color}" font-family="Cinzel, Playfair Display, serif" font-weight="900" font-size="${fontSize}">${safeGlyph}</text>
  </svg>`;
}

export function createJokerEmblemSvg(jokerId, rarity = 'common') {
  const palette = {
    legendary: { color: '#ecc2ff', accent: '#f7d87c', bg: '#2b1047', bg2: '#140622' },
    rare:      { color: '#ff969e', accent: '#f5cf78', bg: '#471019', bg2: '#1a0509' },
    uncommon:  { color: '#74ebb0', accent: '#f2d480', bg: '#0d3625', bg2: '#051710' },
    common:    { color: '#f4d382', accent: '#d6a44a', bg: '#351812', bg2: '#140705' }
  }[rarity] || { color: '#f4d382', accent: '#d6a44a', bg: '#351812', bg2: '#140705' };

  const iconKey = JOKER_ICON[jokerId] || 'jester';
  const icon = ICON_PATHS[iconKey] || ICON_PATHS.jester;
  const sub = JOKER_SUBLABEL[jokerId] || '';
  const gid = `jk_${hash(jokerId + rarity)}`;

  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="50%" cy="42%" r="64%">
        <stop offset="0%" stop-color="${palette.color}" stop-opacity="0.32"/>
        <stop offset="56%" stop-color="${palette.bg}" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="${palette.bg2}" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect x="3" y="3" width="94" height="114" rx="9" fill="url(#${gid})" stroke="${palette.accent}" stroke-width="2"/>
    <rect x="8" y="8" width="84" height="104" rx="6" fill="none" stroke="${palette.color}" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="3 2"/>
    <path d="M50 12 L50 20 M14 54 L20 54 M80 54 L86 54" stroke="${palette.accent}" stroke-width="1.2" stroke-opacity="0.5"/>
    <circle cx="50" cy="54" r="32" fill="rgba(10,4,4,0.34)" stroke="${palette.color}" stroke-opacity="0.52" stroke-width="1.2"/>
    <circle cx="50" cy="54" r="27" fill="none" stroke="${palette.accent}" stroke-opacity="0.35" stroke-width="0.9" stroke-dasharray="2 3"/>
    <g style="color:${palette.color}">${icon}</g>
    ${sub ? `<rect x="30" y="81" width="40" height="13" rx="6" fill="rgba(12,5,5,0.78)" stroke="${palette.accent}" stroke-width="1"/>
    <text x="50" y="90.5" text-anchor="middle" fill="${palette.accent}" font-family="Cinzel, serif" font-weight="900" font-size="8.5" letter-spacing="0.6">${sub}</text>` : ''}
    <circle cx="14" cy="14" r="2" fill="${palette.accent}"/><circle cx="86" cy="14" r="2" fill="${palette.accent}"/>
    <circle cx="14" cy="106" r="2" fill="${palette.accent}"/><circle cx="86" cy="106" r="2" fill="${palette.accent}"/>
  </svg>`;
}

export function createTarotArtSvg(id, numeral = '✦') {
  const icon = ICON_PATHS[TAROT_ICON[id] || 'star'] || ICON_PATHS.star;
  const gid = `tr_${hash(id)}`;
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="50%" cy="44%" r="64%">
        <stop offset="0%" stop-color="#c084fc" stop-opacity="0.35"/>
        <stop offset="60%" stop-color="#2b1046" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="#110520" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect x="3" y="3" width="94" height="114" rx="9" fill="url(#${gid})" stroke="#e5c57a" stroke-width="2"/>
    <path d="M12 96 L12 42 A38 30 0 0 1 88 42 L88 96 Z" fill="rgba(12,4,24,0.42)" stroke="#e5c57a" stroke-opacity="0.62" stroke-width="1.3"/>
    <path d="M16 92 L16 44 A34 26 0 0 1 84 44 L84 92 Z" fill="none" stroke="#dfb6ff" stroke-opacity="0.32" stroke-width="0.9" stroke-dasharray="2 2"/>
    <text x="50" y="21" text-anchor="middle" fill="#f7e2a8" font-family="Cinzel, serif" font-weight="900" font-size="10.5" letter-spacing="1">${String(numeral).slice(0, 5)}</text>
    <g transform="translate(0,4) scale(0.92) translate(4.3,3)" style="color:#f5d996">${icon}</g>
    <circle cx="17" cy="20" r="1.6" fill="#f7e2a8"/><circle cx="83" cy="20" r="1.6" fill="#f7e2a8"/>
  </svg>`;
}

export function createPlanetArtSvg(id) {
  const st = PLANET_STYLE[id] || PLANET_STYLE.jupiter;
  const gid = `pl_${hash(id)}`;
  const cid = `plc_${hash(id)}`;
  const bgid = `plb_${hash(id)}`;
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${bgid}" cx="50%" cy="46%" r="68%">
        <stop offset="0%" stop-color="#195575" stop-opacity="0.72"/>
        <stop offset="62%" stop-color="#0b2338" stop-opacity="0.98"/>
        <stop offset="100%" stop-color="#040d18" stop-opacity="1"/>
      </radialGradient>
      <radialGradient id="${gid}" cx="36%" cy="34%" r="68%">
        <stop offset="0%" stop-color="${st.c1}"/>
        <stop offset="72%" stop-color="${st.c2}"/>
        <stop offset="100%" stop-color="#07111f"/>
      </radialGradient>
      <clipPath id="${cid}"><circle cx="50" cy="54" r="${st.r}"/></clipPath>
    </defs>
    <rect x="3" y="3" width="94" height="114" rx="9" fill="url(#${bgid})" stroke="#7de6f5" stroke-width="1.9"/>
    <rect x="8" y="8" width="84" height="104" rx="6" fill="none" stroke="#f2d68a" stroke-opacity="0.4" stroke-width="1" stroke-dasharray="2 3"/>
    <circle cx="20" cy="24" r="1.2" fill="#e8fbff"/><circle cx="79" cy="21" r="1.5" fill="#f7e2a8"/>
    <circle cx="25" cy="84" r="1" fill="#9eeeff"/><circle cx="78" cy="79" r="1.3" fill="#e8fbff"/>
    <circle cx="67" cy="28" r="0.9" fill="#fff"/><circle cx="31" cy="31" r="0.9" fill="#fff"/>
    <ellipse cx="50" cy="54" rx="38" ry="22" transform="rotate(-24 50 54)" fill="none" stroke="#f2d68a" stroke-opacity="0.34" stroke-width="1"/>
    <circle cx="50" cy="54" r="32" fill="none" stroke="#7de6f5" stroke-opacity="0.28" stroke-width="0.9" stroke-dasharray="3 3"/>
    ${st.ring ? `<ellipse cx="50" cy="54" rx="${st.r + 16}" ry="8" transform="rotate(-18 50 54)" fill="none" stroke="${st.ring}" stroke-width="4.2" stroke-opacity="0.72"/>` : ''}
    ${st.vring ? `<ellipse cx="50" cy="54" rx="7" ry="${st.r + 13}" transform="rotate(14 50 54)" fill="none" stroke="${st.vring}" stroke-width="2.4" stroke-opacity="0.7"/>` : ''}
    <circle cx="50" cy="54" r="${st.r}" fill="url(#${gid})" stroke="#f7e7b4" stroke-opacity="0.55" stroke-width="1.2"/>
    <g clip-path="url(#${cid})">
      ${(st.bands || []).map((b, i) => `<path d="M20 ${44 + i * 7} Q50 ${40 + i * 7} 80 ${45 + i * 7}" fill="none" stroke="${b}" stroke-width="4" stroke-opacity="0.55"/>`).join('')}
      ${st.land ? `<path d="M38 44 Q47 39 54 47 Q58 55 48 61 Q39 60 38 44 Z M57 52 Q65 49 67 58 Q61 65 56 59 Z" fill="${st.land}" fill-opacity="0.72"/>` : ''}
      ${st.spot ? `<ellipse cx="56" cy="58" rx="6" ry="3.5" fill="${st.spot}" fill-opacity="0.82"/>` : ''}
      ${st.craters ? `<circle cx="44" cy="48" r="3.4" fill="rgba(0,0,0,0.22)"/><circle cx="57" cy="57" r="4.4" fill="rgba(0,0,0,0.2)"/><circle cx="48" cy="63" r="2.2" fill="rgba(0,0,0,0.18)"/>` : ''}
      ${st.heart ? `<path d="M50 61 C45 57 44 53 47 51 C49 50 50 52 50 52 C50 52 51 50 53 51 C56 53 55 57 50 61 Z" fill="#f5eefc" fill-opacity="0.62"/>` : ''}
    </g>
    ${st.ring ? `<path d="M${50 - st.r - 15} 58 A${st.r + 16} 8 -18 0 0 ${50 + st.r + 15} 50" fill="none" stroke="${st.ring}" stroke-width="3.6" stroke-opacity="0.9"/>` : ''}
    ${st.moon ? `<circle cx="76" cy="36" r="4" fill="#e6ecf5" stroke="#94a3b8" stroke-width="0.8"/>` : ''}
  </svg>`;
}

export function createSpectralArtSvg(id) {
  const icon = ICON_PATHS[SPECTRAL_ICON[id] || 'ghost'] || ICON_PATHS.ghost;
  const gid = `sp_${hash(id)}`;
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="50%" cy="46%" r="65%">
        <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.42"/>
        <stop offset="52%" stop-color="#192878" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="#070b24" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect x="3" y="3" width="94" height="114" rx="9" fill="url(#${gid})" stroke="#9ec5ff" stroke-width="2"/>
    <polygon points="50,12 86,54 50,96 14,54" fill="rgba(125,211,252,0.08)" stroke="#9ec5ff" stroke-opacity="0.52" stroke-width="1.2"/>
    <circle cx="50" cy="54" r="30" fill="none" stroke="#c7d2fe" stroke-opacity="0.4" stroke-width="1" stroke-dasharray="4 3"/>
    <g style="color:#dbeafe">${icon}</g>
  </svg>`;
}

export function createVoucherArtSvg(id, tier = 1) {
  const icon = ICON_PATHS[VOUCHER_ICON[id] || 'crown'] || ICON_PATHS.crown;
  const isT2 = tier === 2;
  const rim = isT2 ? '#ffe082' : '#deb868';
  const accent = isT2 ? '#ff8a9e' : '#f7e7b4';
  const bg = isT2 ? '#4d1424' : '#4a2f10';
  const gid = `vc_${hash(id + tier)}`;
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="55%" stop-color="#1f1208"/>
        <stop offset="100%" stop-color="${bg}"/>
      </linearGradient>
    </defs>
    <path d="M12 6 H88 A6 6 0 0 1 94 12 V46 A8 8 0 0 0 94 64 V108 A6 6 0 0 1 88 114 H12 A6 6 0 0 1 6 108 V64 A8 8 0 0 0 6 46 V12 A6 6 0 0 1 12 6 Z" fill="url(#${gid})" stroke="${rim}" stroke-width="2.2"/>
    <rect x="13" y="13" width="74" height="94" rx="4" fill="none" stroke="${rim}" stroke-opacity="0.52" stroke-width="1.1" stroke-dasharray="3 2"/>
    <text x="50" y="24" text-anchor="middle" fill="${accent}" font-family="Cinzel, serif" font-weight="900" font-size="8" letter-spacing="1.4">${isT2 ? '★ TIER II ★' : 'VOUCHER'}</text>
    <g transform="translate(0,2) scale(0.88) translate(6.8,5)" style="color:${accent}">${icon}</g>
  </svg>`;
}

export function createPackArtSvg(cat = 'buffoon', size = 'normal') {
  const cfg = {
    arcana:    { c1: '#592082', c2: '#22093a', rim: '#f7d881', icon: 'eye' },
    celestial: { c1: '#155c78', c2: '#071d30', rim: '#8ceeff', icon: 'star' },
    standard:  { c1: '#852028', c2: '#2e0a0e', rim: '#f7e4b0', icon: 'cards' },
    buffoon:   { c1: '#6e1928', c2: '#1a2e22', rim: '#f7d881', icon: 'jester' },
    spectral:  { c1: '#1b3185', c2: '#090e33', rim: '#bfd8ff', icon: 'skull' }
  }[cat] || { c1: '#6e1928', c2: '#220912', rim: '#f7d881', icon: 'jester' };

  const icon = ICON_PATHS[cfg.icon] || ICON_PATHS.star;
  const gid = `pk_${hash(cat + size)}`;
  const sizeBadge = size === 'mega' ? 'MEGA' : size === 'jumbo' ? 'JUMBO' : '';
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${cfg.c1}"/>
        <stop offset="50%" stop-color="${cfg.c2}"/>
        <stop offset="100%" stop-color="${cfg.c1}"/>
      </linearGradient>
      <linearGradient id="${gid}_foil" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#8a6220"/><stop offset="28%" stop-color="#fae5a5"/>
        <stop offset="52%" stop-color="#b88832"/><stop offset="78%" stop-color="#fff0bc"/>
        <stop offset="100%" stop-color="#8a6220"/>
      </linearGradient>
    </defs>
    <rect x="4" y="12" width="92" height="96" fill="url(#${gid})" stroke="${cfg.rim}" stroke-width="1.6"/>
    <path d="M4 12 L9 5 L14 12 L19 5 L24 12 L29 5 L34 12 L39 5 L44 12 L49 5 L54 12 L59 5 L64 12 L69 5 L74 12 L79 5 L84 12 L89 5 L96 12 V17 H4 Z" fill="url(#${gid}_foil)"/>
    <path d="M4 108 L9 115 L14 108 L19 115 L24 108 L29 115 L34 108 L39 115 L44 108 L49 115 L54 108 L59 115 L64 108 L69 115 L74 108 L79 115 L84 108 L89 115 L96 108 V103 H4 Z" fill="url(#${gid}_foil)"/>
    <rect x="11" y="21" width="78" height="78" rx="6" fill="rgba(8,4,10,0.34)" stroke="${cfg.rim}" stroke-opacity="0.72" stroke-width="1.4"/>
    <rect x="15" y="25" width="70" height="70" rx="4" fill="none" stroke="${cfg.rim}" stroke-opacity="0.36" stroke-width="0.9" stroke-dasharray="3 2"/>
    <g transform="translate(0,4) scale(0.9) translate(5.5,2)" style="color:${cfg.rim}">${icon}</g>
    ${sizeBadge ? `<rect x="27" y="19" width="46" height="12" rx="6" fill="#180c08" stroke="${cfg.rim}" stroke-width="1.1"/>
    <text x="50" y="28" text-anchor="middle" fill="${cfg.rim}" font-family="Cinzel, serif" font-weight="900" font-size="8" letter-spacing="1">${sizeBadge}</text>` : ''}
  </svg>`;
}

export function createDeckBackSvg(deckId = 'red') {
  const map = {
    red:       { c1: '#7d1722', c2: '#33080d', rim: '#f4d382', icon: 'heart' },
    blue:      { c1: '#183f7d', c2: '#091836', rim: '#9fd4ff', icon: 'spade' },
    yellow:    { c1: '#8c6112', c2: '#382405', rim: '#ffe694', icon: 'coin' },
    green:     { c1: '#125e3e', c2: '#062619', rim: '#8af2bc', icon: 'club' },
    checkered: { c1: '#591a2e', c2: '#15254d', rim: '#f7d881', icon: 'diamond' },
    black:     { c1: '#26232a', c2: '#0b090e', rim: '#e6c87a', icon: 'crown' },
    magic:     { c1: '#532182', c2: '#1c0933', rim: '#e5b8ff', icon: 'crystal' },
    ghost:     { c1: '#1c2f73', c2: '#080e29', rim: '#b8e0ff', icon: 'ghost' },
    abandoned: { c1: '#524338', c2: '#1f1712', rim: '#dfd1be', icon: 'skull' },
    plasma:    { c1: '#5b1e78', c2: '#0d3659', rim: '#9ef6ff', icon: 'star' }
  };
  const cfg = map[deckId] || map.red;
  const icon = ICON_PATHS[cfg.icon] || ICON_PATHS.spade;
  const gid = `dk_${hash(deckId)}`;
  return `<svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="50%" cy="48%" r="65%">
        <stop offset="0%" stop-color="${cfg.c1}"/>
        <stop offset="100%" stop-color="${cfg.c2}"/>
      </radialGradient>
    </defs>
    <rect x="2" y="2" width="96" height="136" rx="9" fill="url(#${gid})" stroke="${cfg.rim}" stroke-width="2.4"/>
    <rect x="8" y="8" width="84" height="124" rx="6" fill="none" stroke="${cfg.rim}" stroke-opacity="0.72" stroke-width="1.2"/>
    <rect x="13" y="13" width="74" height="114" rx="4" fill="none" stroke="${cfg.rim}" stroke-opacity="0.35" stroke-width="0.9" stroke-dasharray="3 3"/>
    <polygon points="50,20 82,70 50,120 18,70" fill="rgba(0,0,0,0.22)" stroke="${cfg.rim}" stroke-opacity="0.48" stroke-width="1.2"/>
    <circle cx="50" cy="70" r="24" fill="rgba(8,4,8,0.45)" stroke="${cfg.rim}" stroke-width="1.6"/>
    <g transform="translate(8,22) scale(0.84)" style="color:${cfg.rim}">${icon}</g>
    <circle cx="15" cy="15" r="2.2" fill="${cfg.rim}"/><circle cx="85" cy="15" r="2.2" fill="${cfg.rim}"/>
    <circle cx="15" cy="125" r="2.2" fill="${cfg.rim}"/><circle cx="85" cy="125" r="2.2" fill="${cfg.rim}"/>
  </svg>`;
}

export function createBossMedallionSvg(bossDef) {
  const col = bossDef?.color || '#b52d2d';
  const iconKey = BOSS_ICON[bossDef?.id] || 'skull';
  const icon = ICON_PATHS[iconKey];
  const gid = `bm_${hash((bossDef?.id || 'boss') + col)}`;
  return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="40%" cy="34%" r="68%">
        <stop offset="0%" stop-color="${col}"/>
        <stop offset="100%" stop-color="#140606"/>
      </radialGradient>
    </defs>
    <circle cx="40" cy="40" r="36" fill="url(#${gid})" stroke="#f7e7b4" stroke-width="3.6"/>
    <circle cx="40" cy="40" r="29" fill="none" stroke="#f7e7b4" stroke-width="2.2" stroke-dasharray="6 5"/>
    <circle cx="40" cy="40" r="22" fill="rgba(16,6,6,0.58)" stroke="#c9a24a" stroke-width="1.4"/>
    <g transform="translate(11,9) scale(0.58)" style="color:#fff4d6">${icon}</g>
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
