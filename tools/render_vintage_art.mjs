#!/usr/bin/env node
/**
 * ROYAL FLUSH — Museum-Grade Vintage Casino Illustration Renderer
 * Renders high-detail painterly oil-and-engraving 420x630 WebP artwork via Headless Chrome
 * Canvas 2D + rich multi-layered bespoke scenes + linen canvas texture + candlelit vignette
 * + hammered gold leaf filigree for all remaining Jokers (59) & all Booster Packs (15).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require('/tmp/pptr/node_modules/puppeteer-core');

const ROOT = process.cwd();
const OUT_JOKERS = path.join(ROOT, 'assets', 'jokers');
const OUT_PACKS = path.join(ROOT, 'assets', 'packs');
const TMP_DIR = '/tmp/vintage_art_renders';
fs.mkdirSync(TMP_DIR, { recursive: true });
fs.mkdirSync(OUT_JOKERS, { recursive: true });
fs.mkdirSync(OUT_PACKS, { recursive: true });

// 59 remaining Jokers with rich bespoke visual scenes, palettes, motifs & atmosphere
const JOKER_SPECS = [
  // Sinful suit jokers
  { id: 'lusty', rarity: 'common', theme: 'crimson', scene: 'heart_jester', accent: '#ff5268', secondary: '#f5cb73' },
  { id: 'wrathful', rarity: 'common', theme: 'obsidian', scene: 'spade_flame', accent: '#9bb4ff', secondary: '#ff6b4a' },
  { id: 'gluttonous', rarity: 'common', theme: 'emerald', scene: 'club_feast', accent: '#5ee8a2', secondary: '#f5cb73' },
  // Hand-type jesters
  { id: 'jolly', rarity: 'common', theme: 'burgundy', scene: 'twin_bells', accent: '#f7d67e', secondary: '#ff7084' },
  { id: 'zany', rarity: 'common', theme: 'plum', scene: 'triple_crown', accent: '#f5c76b', secondary: '#d89bff' },
  { id: 'mad', rarity: 'common', theme: 'crimson', scene: 'spiral_mask', accent: '#ff7b82', secondary: '#ffd573' },
  { id: 'crazy', rarity: 'common', theme: 'indigo', scene: 'comet_cards', accent: '#7ce6ff', secondary: '#f7d67e' },
  { id: 'droll', rarity: 'common', theme: 'teal', scene: 'flush_fan', accent: '#78f0d8', secondary: '#f7d67e' },
  { id: 'sly', rarity: 'common', theme: 'navy', scene: 'fox_spade', accent: '#7bc6ff', secondary: '#f7d67e' },
  { id: 'clever', rarity: 'common', theme: 'amber', scene: 'owl_glasses', accent: '#ffe18a', secondary: '#67d9e8' },
  // Classic Commons
  { id: 'half', rarity: 'common', theme: 'mahogany', scene: 'torn_jester', accent: '#f5d280', secondary: '#e85d6c' },
  { id: 'banner', rarity: 'common', theme: 'royal_blue', scene: 'herald_banner', accent: '#7bc6ff', secondary: '#f7d87a' },
  { id: 'mystic', rarity: 'common', theme: 'twilight', scene: 'mountain_peak', accent: '#ffae6e', secondary: '#9ec5ff' },
  { id: 'abstract', rarity: 'common', theme: 'velvet', scene: 'cubist_harlequin', accent: '#ff7a8a', secondary: '#6ce2ff' },
  { id: 'scary_face', rarity: 'common', theme: 'noir', scene: 'phantom_mask', accent: '#d2d8e8', secondary: '#ff4f5e' },
  { id: 'smiley_face', rarity: 'common', theme: 'gold', scene: 'radiant_sun_mask', accent: '#ffe07d', secondary: '#ff8a5c' },
  { id: 'even_steven', rarity: 'common', theme: 'emerald', scene: 'balanced_scales', accent: '#74ebb0', secondary: '#f7d87c' },
  { id: 'odd_todd', rarity: 'common', theme: 'sapphire', scene: 'odd_star_cards', accent: '#7cc8ff', secondary: '#f7d87c' },
  { id: 'scholar', rarity: 'common', theme: 'mahogany', scene: 'ace_quill', accent: '#f7dfa0', secondary: '#7bc6ff' },
  { id: 'green', rarity: 'common', theme: 'emerald', scene: 'emerald_clover_jester', accent: '#68f0a4', secondary: '#f7d67e' },
  { id: 'supernova', rarity: 'common', theme: 'cosmos', scene: 'supernova_burst', accent: '#ffd36e', secondary: '#ff6e9c' },
  { id: 'runner', rarity: 'common', theme: 'bronze', scene: 'winged_boot', accent: '#ffd980', secondary: '#72d4ff' },
  { id: 'splash', rarity: 'common', theme: 'ocean', scene: 'water_splash', accent: '#7be8ff', secondary: '#e8f9ff' },
  { id: 'golden', rarity: 'common', theme: 'gold', scene: 'gold_bullion', accent: '#ffe484', secondary: '#d9982b' },
  { id: 'shoot_the_moon', rarity: 'common', theme: 'midnight', scene: 'queen_crescent', accent: '#e6d8ff', secondary: '#ffd87a' },
  { id: 'swashbuckler', rarity: 'common', theme: 'mahogany', scene: 'crossed_cutlasses', accent: '#f7d882', secondary: '#ff6b6b' },
  { id: 'juggler', rarity: 'common', theme: 'burgundy', scene: 'juggling_orbs', accent: '#ffd36e', secondary: '#6de3ff' },
  { id: 'drunkard', rarity: 'common', theme: 'amber', scene: 'crystal_decanter', accent: '#ffba66', secondary: '#ff667a' },
  { id: 'chaos', rarity: 'common', theme: 'plum', scene: 'chaos_dice_clown', accent: '#ff8a9e', secondary: '#7ee6ff' },
  // Uncommons
  { id: 'arrowhead', rarity: 'uncommon', theme: 'slate', scene: 'obsidian_arrow', accent: '#82d4ff', secondary: '#f7d87c' },
  { id: 'onyx', rarity: 'uncommon', theme: 'obsidian', scene: 'onyx_agate', accent: '#d8b4fe', secondary: '#72ebb0' },
  { id: 'rough_gem', rarity: 'uncommon', theme: 'ruby', scene: 'uncut_diamond_gem', accent: '#ff96a8', secondary: '#ffe48a' },
  { id: 'fibonacci', rarity: 'uncommon', theme: 'parchment', scene: 'golden_spiral', accent: '#ffe082', secondary: '#72ebb0' },
  { id: 'sock_and_buskin', rarity: 'uncommon', theme: 'crimson', scene: 'comedy_tragedy', accent: '#f7dfa8', secondary: '#ff6e7e' },
  { id: 'hack', rarity: 'uncommon', theme: 'emerald', scene: 'stage_mic_jester', accent: '#76f0b2', secondary: '#f7d87e' },
  { id: 'dusk', rarity: 'uncommon', theme: 'sunset', scene: 'eclipse_horizon', accent: '#ff9a62', secondary: '#c084fc' },
  { id: 'acrobat', rarity: 'uncommon', theme: 'crimson', scene: 'trapeze_star', accent: '#ff8794', secondary: '#ffe082' },
  { id: 'steel_joker', rarity: 'uncommon', theme: 'steel', scene: 'armored_knight_jester', accent: '#c9d9eb', secondary: '#f7d87c' },
  { id: 'spare_trousers', rarity: 'uncommon', theme: 'mahogany', scene: 'tailor_trousers', accent: '#f0cfa0', secondary: '#74ebb0' },
  { id: 'card_sharp', rarity: 'uncommon', theme: 'emerald', scene: 'ace_dagger', accent: '#ff6e78', secondary: '#f7e0a0' },
  { id: 'blackboard', rarity: 'uncommon', theme: 'chalk', scene: 'chalk_spade_club', accent: '#e8f0e8', secondary: '#74ebb0' },
  { id: 'throwback', rarity: 'uncommon', theme: 'retro', scene: 'vintage_hourglass', accent: '#ffd372', secondary: '#7ce6ff' },
  { id: 'idol', rarity: 'uncommon', theme: 'gold', scene: 'aztec_gold_idol', accent: '#ffe27a', secondary: '#5ee8a2' },
  { id: 'bootstraps', rarity: 'uncommon', theme: 'leather', scene: 'gilded_boots_coins', accent: '#f5cb73', secondary: '#74ebb0' },
  { id: 'four_fingers', rarity: 'uncommon', theme: 'velvet', scene: 'four_finger_glove', accent: '#f7e0a6', secondary: '#74ebb0' },
  { id: 'shortcut', rarity: 'uncommon', theme: 'forest', scene: 'compass_lantern_path', accent: '#7ae8b2', secondary: '#ffe082' },
  { id: 'smeared_joker', rarity: 'uncommon', theme: 'painter', scene: 'palette_swirl', accent: '#ff6e82', secondary: '#72d8ff' },
  { id: 'pareidolia', rarity: 'uncommon', theme: 'indigo', scene: 'constellation_faces', accent: '#c8b8ff', secondary: '#ffe28a' },
  { id: 'oops_all_6s', rarity: 'uncommon', theme: 'emerald', scene: 'emerald_six_dice', accent: '#78f5b8', secondary: '#ffe282' },
  { id: 'luchador', rarity: 'uncommon', theme: 'crimson', scene: 'luchador_mask', accent: '#ffd36b', secondary: '#ff5266' },
  { id: 'mr_bones', rarity: 'uncommon', theme: 'noir', scene: 'gentleman_skull', accent: '#efe6d5', secondary: '#f7d378' },
  // Rares
  { id: 'stuntman', rarity: 'rare', theme: 'crimson', scene: 'flaming_helmet', accent: '#ff8a54', secondary: '#ffe07d' },
  { id: 'wee_joker', rarity: 'rare', theme: 'royal_blue', scene: 'miniature_deuce_jester', accent: '#80d4ff', secondary: '#ffe07d' },
  { id: 'baseball_card', rarity: 'rare', theme: 'vintage_cream', scene: 'vintage_batter_crest', accent: '#ff7078', secondary: '#f5d282' },
  { id: 'the_duo', rarity: 'rare', theme: 'crimson', scene: 'twin_scepters', accent: '#ff7a88', secondary: '#ffe28a' },
  { id: 'the_trio', rarity: 'rare', theme: 'ruby', scene: 'triad_chalices', accent: '#ff8896', secondary: '#ffe28a' },
  { id: 'the_family', rarity: 'rare', theme: 'royal_gold', scene: 'four_houses_crest', accent: '#ffe484', secondary: '#ff6b7a' },
  { id: 'the_order', rarity: 'rare', theme: 'sapphire', scene: 'five_stair_swords', accent: '#82d8ff', secondary: '#ffe28a' },
  { id: 'the_tribe', rarity: 'rare', theme: 'emerald', scene: 'five_suit_totem', accent: '#78f2b2', secondary: '#ffe28a' }
];

// All 15 Booster Packs (arcana variants enhance the AI-generated arcana.webp; the other 12 render luxury crimped foil packs)
const PACK_SPECS = [
  { id: 'arcana', cat: 'arcana', size: 'normal', useBaseAi: true },
  { id: 'jumbo_arcana', cat: 'arcana', size: 'jumbo', useBaseAi: true },
  { id: 'mega_arcana', cat: 'arcana', size: 'mega', useBaseAi: true },
  { id: 'celestial', cat: 'celestial', size: 'normal' },
  { id: 'jumbo_celestial', cat: 'celestial', size: 'jumbo' },
  { id: 'mega_celestial', cat: 'celestial', size: 'mega' },
  { id: 'standard', cat: 'standard', size: 'normal' },
  { id: 'jumbo_standard', cat: 'standard', size: 'jumbo' },
  { id: 'mega_standard', cat: 'standard', size: 'mega' },
  { id: 'buffoon', cat: 'buffoon', size: 'normal' },
  { id: 'jumbo_buffoon', cat: 'buffoon', size: 'jumbo' },
  { id: 'mega_buffoon', cat: 'buffoon', size: 'mega' },
  { id: 'spectral', cat: 'spectral', size: 'normal' },
  { id: 'jumbo_spectral', cat: 'spectral', size: 'jumbo' },
  { id: 'mega_spectral', cat: 'spectral', size: 'mega' }
];

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #000; width: 420px; height: 630px; overflow: hidden; }
  canvas { display: block; width: 420px; height: 630px; }
</style></head><body><canvas id="c" width="840" height="1260"></canvas>
<script>
const W = 840, H = 1260;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

function mulberry32(a) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const THEMES = {
  crimson:      ['#6b1220', '#2b070e', '#110205'],
  obsidian:     ['#282c3d', '#11131e', '#05060b'],
  emerald:      ['#10523a', '#07241a', '#020d09'],
  burgundy:     ['#5e1624', '#26080f', '#0d0306'],
  plum:         ['#4c1c66', '#1e092e', '#090312'],
  indigo:       ['#1e2c6b', '#0b1236', '#040614'],
  teal:         ['#0e4e5e', '#06222b', '#020c10'],
  navy:         ['#143366', '#071530', '#030814'],
  amber:        ['#6b3d12', '#2c1705', '#100702'],
  mahogany:     ['#572617', '#240d07', '#0c0402'],
  royal_blue:   ['#1a3d80', '#09193b', '#030817'],
  twilight:     ['#3b2059', '#190f30', '#070412'],
  velvet:       ['#54173a', '#210818', '#0a0208'],
  noir:         ['#2c262b', '#120f12', '#050406'],
  gold:         ['#6e4c14', '#2d1d06', '#100a02'],
  cosmos:       ['#281459', '#0e072b', '#040210'],
  bronze:       ['#5e3418', '#261408', '#0e0603'],
  ocean:        ['#0f4c6e', '#062033', '#020b14'],
  midnight:     ['#1b2352', '#090d26', '#03040f'],
  slate:        ['#2c3b4d', '#121a24', '#06090e'],
  ruby:         ['#73132b', '#2e0611', '#120206'],
  parchment:    ['#594224', '#261b0d', '#0f0a04'],
  sunset:       ['#6e2824', '#2d1022', '#100510'],
  steel:        ['#364252', '#161d26', '#070a0f'],
  chalk:        ['#18362a', '#0a1c15', '#040c09'],
  retro:        ['#5c351e', '#26150c', '#0e0704'],
  leather:      ['#522e19', '#241208', '#0d0603'],
  forest:       ['#17472c', '#082113', '#030c07'],
  painter:      ['#4d1c42', '#1e0b26', '#0a0410'],
  royal_gold:   ['#754d12', '#331b09', '#120803'],
  sapphire:     ['#153375', '#081536', '#030714'],
  vintage_cream:['#614326', '#2b1c0e', '#110a04']
};

function paintOilBackdrop(themeKey, rarity, seed) {
  const rng = mulberry32(seed);
  const [c0, c1, c2] = THEMES[themeKey] || THEMES.mahogany;

  // Base candlelight radial glow
  const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.48, H * 0.72);
  g.addColorStop(0, c0);
  g.addColorStop(0.58, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Architectural mahogany wainscot panels & velvet drapery hints
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 224, 155, 0.08)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 8;
  ctx.strokeRect(52, 52, W - 104, H - 104);

  // Soft velvet curtain folds in upper corners
  for (let side of [-1, 1]) {
    ctx.save();
    const cx = side < 0 ? 0 : W;
    const cg = ctx.createLinearGradient(cx, 0, cx - side * 260, 420);
    cg.addColorStop(0, 'rgba(18, 4, 8, 0.65)');
    cg.addColorStop(1, 'rgba(18, 4, 8, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx - side * 290, 0);
    ctx.quadraticCurveTo(cx - side * 140, 260, cx, 540);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Subtle oil brush strokes across canvas
  for (let i = 0; i < 240; i++) {
    const x = rng() * W, y = rng() * H;
    const len = 30 + rng() * 110;
    const ang = (rng() - 0.5) * 0.6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,235,190,0.025)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(-len / 2, -4, len, 6 + rng() * 10);
    ctx.restore();
  }

  // Warm overhead candle halo + atmospheric dust motes
  const haloCol = rarity === 'rare' ? 'rgba(255,115,130,0.22)' : rarity === 'uncommon' ? 'rgba(105,235,170,0.18)' : 'rgba(255,212,120,0.20)';
  const halo = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.42, 340);
  halo.addColorStop(0, haloCol);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // Fine engraved sunburst rays behind subject
  ctx.save();
  ctx.translate(W * 0.5, H * 0.44);
  for (let i = 0; i < 36; i++) {
    ctx.rotate((Math.PI * 2) / 36);
    ctx.beginPath();
    ctx.moveTo(90, 0);
    ctx.lineTo(310 + (i % 2) * 55, 0);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(247, 214, 128, 0.14)' : 'rgba(247, 214, 128, 0.06)';
    ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.2;
    ctx.stroke();
  }
  ctx.restore();

  // Ambient floating golden candle dust motes
  for (let i = 0; i < 42; i++) {
    const mx = 70 + rng() * (W - 140);
    const my = 70 + rng() * (H - 180);
    const mr = 1.5 + rng() * 3.8;
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 3.2);
    mg.addColorStop(0, 'rgba(255, 236, 175, 0.72)');
    mg.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGoldMedallionAura(cx, cy, r, accent, secondary) {
  ctx.save();
  // Pedestal dark medallion behind hero subject for silhouette contrast
  const bg = ctx.createRadialGradient(cx, cy - r * 0.2, 15, cx, cy, r);
  bg.addColorStop(0, 'rgba(255, 224, 150, 0.20)');
  bg.addColorStop(0.65, 'rgba(18, 8, 8, 0.58)');
  bg.addColorStop(1, 'rgba(8, 3, 4, 0.12)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Ornate engraved astrolabe / baroque rings
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2); ctx.stroke();

  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // Diamond compass filigree points
  ctx.fillStyle = accent;
  for (let a = 0; a < 4; a++) {
    const ang = a * Math.PI / 2;
    const px = cx + Math.cos(ang) * r * 0.92;
    const py = cy + Math.sin(ang) * r * 0.92;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function makeMetallicGrad(x0, y0, x1, y1, cLight, cMid, cDark) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, cDark);
  g.addColorStop(0.28, cLight);
  g.addColorStop(0.52, cMid);
  g.addColorStop(0.76, cLight);
  g.addColorStop(1, cDark);
  return g;
}

function drawSuitShape(suit, cx, cy, size, fill, stroke = '#fff0c4') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(3, size * 0.045);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (suit === 'H') {
    ctx.moveTo(0, size * 0.65);
    ctx.bezierCurveTo(-size * 0.88, size * 0.12, -size * 0.88, -size * 0.62, -size * 0.35, -size * 0.62);
    ctx.bezierCurveTo(-size * 0.1, -size * 0.62, 0, -size * 0.38, 0, -size * 0.25);
    ctx.bezierCurveTo(0, -size * 0.38, size * 0.1, -size * 0.62, size * 0.35, -size * 0.62);
    ctx.bezierCurveTo(size * 0.88, -size * 0.62, size * 0.88, size * 0.12, 0, size * 0.65);
  } else if (suit === 'S') {
    ctx.moveTo(0, -size * 0.72);
    ctx.bezierCurveTo(size * 0.88, -size * 0.08, size * 0.85, size * 0.52, size * 0.25, size * 0.42);
    ctx.lineTo(size * 0.14, size * 0.32);
    ctx.lineTo(size * 0.32, size * 0.78);
    ctx.lineTo(-size * 0.32, size * 0.78);
    ctx.lineTo(-size * 0.14, size * 0.32);
    ctx.lineTo(-size * 0.25, size * 0.42);
    ctx.bezierCurveTo(-size * 0.85, size * 0.52, -size * 0.88, -size * 0.08, 0, -size * 0.72);
  } else if (suit === 'D') {
    ctx.moveTo(0, -size * 0.82);
    ctx.quadraticCurveTo(size * 0.25, -size * 0.22, size * 0.65, 0);
    ctx.quadraticCurveTo(size * 0.25, size * 0.22, 0, size * 0.82);
    ctx.quadraticCurveTo(-size * 0.25, size * 0.22, -size * 0.65, 0);
    ctx.quadraticCurveTo(-size * 0.25, -size * 0.22, 0, -size * 0.82);
  } else {
    const r = size * 0.32;
    ctx.arc(0, -size * 0.32, r, 0, Math.PI * 2);
    ctx.moveTo(-size * 0.34 + r, size * 0.12);
    ctx.arc(-size * 0.34, size * 0.12, r, 0, Math.PI * 2);
    ctx.moveTo(size * 0.34 + r, size * 0.12);
    ctx.arc(size * 0.34, size * 0.12, r, 0, Math.PI * 2);
    ctx.moveTo(-size * 0.1, size * 0.18);
    ctx.lineTo(-size * 0.28, size * 0.75);
    ctx.lineTo(size * 0.28, size * 0.75);
    ctx.lineTo(size * 0.1, size * 0.18);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPlayingCardProp(cx, cy, w, h, rot, suit, accent = '#f7dfa8') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;

  const cg = ctx.createLinearGradient(-w/2, -h/2, w/2, h/2);
  cg.addColorStop(0, '#fcf4e3');
  cg.addColorStop(0.55, '#ead9b7');
  cg.addColorStop(1, '#c9ae7e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.roundRect(-w/2, -h/2, w, h, 18);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  ctx.strokeStyle = '#9c7738';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(156,119,56,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w/2 + 12, -h/2 + 12, w - 24, h - 24);

  const isRed = suit === 'H' || suit === 'D';
  drawSuitShape(suit, 0, 0, w * 0.34, isRed ? '#a81924' : '#1b1d29', '#7d5a24');
  ctx.restore();
}

function drawJesterBust(cx, cy, scale, opts = {}) {
  const {
    colL = '#8c1d2c', colR = '#165e44', maskCol = '#f4ead2',
    smile = 1, eyes = 'calm', horns = 3, split = false, helmet = false
  } = opts;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(0,0,0,0.72)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 16;

  // Ruffled velvet shoulders & collar
  const shG = ctx.createLinearGradient(-190, 90, 190, 260);
  shG.addColorStop(0, colL);
  shG.addColorStop(0.5, '#2b1218');
  shG.addColorStop(1, colR);
  ctx.fillStyle = shG;
  ctx.beginPath();
  ctx.moveTo(-210, 270);
  ctx.quadraticCurveTo(-185, 115, -60, 95);
  ctx.lineTo(60, 95);
  ctx.quadraticCurveTo(185, 115, 210, 270);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e5be6a';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Pleated ivory neck ruff
  for (let i = -5; i <= 5; i++) {
    ctx.save();
    ctx.translate(i * 24, 108 + Math.abs(i) * 4);
    ctx.rotate(i * 0.11);
    const rg = ctx.createLinearGradient(0, -28, 0, 34);
    rg.addColorStop(0, '#fcf3df');
    rg.addColorStop(1, '#b5976b');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#634723';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // Jester cap / horns with brass bells
  if (!helmet) {
    const drawHorn = (pts, fill, bx, by) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      ctx.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]);
      ctx.bezierCurveTo(pts[8], pts[9], pts[10], pts[11], pts[12], pts[13]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e8c474';
      ctx.lineWidth = 4;
      ctx.stroke();
      // Gold bell
      const bg = ctx.createRadialGradient(bx - 5, by - 5, 2, bx, by, 18);
      bg.addColorStop(0, '#fff4be');
      bg.addColorStop(0.55, '#d49d35');
      bg.addColorStop(1, '#5e3c09');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(bx, by, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#382205'; ctx.lineWidth = 2.5; ctx.stroke();
    };
    drawHorn([-20,-105, -90,-220, -205,-190, -225,-90, -170,-135, -110,-125, -75,-55], colL, -228, -80);
    drawHorn([20,-105, 90,-220, 205,-190, 225,-90, 170,-135, 110,-125, 75,-55], colR, 228, -80);
    if (horns >= 3) {
      drawHorn([-35,-100, -40,-215, 25,-245, 75,-215, 25,-180, 35,-135, 35,-100], makeMetallicGrad(-40,-230,70,-100,'#fae19e','#c79232','#6e460d'), 80, -214);
    }
  } else {
    // Flaming stuntman / armored steel helmet
    const hg = makeMetallicGrad(-120, -150, 120, 80, '#eef4fa', '#7f8fa6', '#222b38');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, -25, 122, Math.PI, 0);
    ctx.lineTo(118, 65);
    ctx.quadraticCurveTo(0, 125, -118, 65);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f2cf7c';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Sculpted Venetian ivory face/mask
  const fg = ctx.createRadialGradient(-24, -40, 18, 0, -10, 128);
  fg.addColorStop(0, maskCol);
  fg.addColorStop(0.72, '#d1bc97');
  fg.addColorStop(1, '#7a5f3e');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(88, -118, 106, -42, 92, 24);
  ctx.bezierCurveTo(78, 86, 36, 114, 0, 116);
  ctx.bezierCurveTo(-36, 114, -78, 86, -92, 24);
  ctx.bezierCurveTo(-106, -42, -88, -118, 0, -118);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c4020';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Golden crown brow band
  ctx.fillStyle = makeMetallicGrad(-95, -125, 95, -75, '#fff0b3', '#cfa03c', '#5e3c0b');
  ctx.beginPath();
  ctx.moveTo(-92, -62);
  ctx.lineTo(-70, -112); ctx.lineTo(-32, -86); ctx.lineTo(0, -124);
  ctx.lineTo(32, -86); ctx.lineTo(70, -112); ctx.lineTo(92, -62);
  ctx.quadraticCurveTo(0, -82, -92, -62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#472c07'; ctx.lineWidth = 3; ctx.stroke();

  // Eyes & painted diamonds
  for (let s of [-1, 1]) {
    ctx.fillStyle = s < 0 ? colL : colR;
    ctx.globalAlpha = 0.52;
    ctx.beginPath();
    ctx.moveTo(s * 42, -46); ctx.lineTo(s * 58, -18); ctx.lineTo(s * 42, 12); ctx.lineTo(s * 26, -18);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#140808';
    ctx.beginPath();
    if (eyes === 'scary') {
      ctx.ellipse(s * 42, -18, 22, 14, s * 0.2, 0, Math.PI * 2);
    } else if (eyes === 'happy') {
      ctx.arc(s * 42, -14, 18, Math.PI, 0);
    } else {
      ctx.ellipse(s * 42, -18, 18, 10, s * -0.1, 0, Math.PI * 2);
    }
    ctx.fill();
    if (eyes === 'scary') {
      ctx.fillStyle = '#ff4252';
      ctx.beginPath(); ctx.arc(s * 42, -18, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Expressive smile / grin
  ctx.strokeStyle = '#4a1218';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (smile > 0) {
    ctx.moveTo(-48, 34);
    ctx.quadraticCurveTo(0, 34 + 46 * smile, 48, 34);
  } else {
    ctx.moveTo(-42, 54);
    ctx.quadraticCurveTo(0, 26, 42, 54);
  }
  ctx.stroke();

  if (split) {
    // Torn jagged half-joker effect
    ctx.fillStyle = '#0e0505';
    ctx.beginPath();
    ctx.moveTo(0, -160);
    for (let y = -140; y <= 270; y += 36) {
      ctx.lineTo((y % 72 === 0 ? 18 : -10), y);
    }
    ctx.lineTo(260, 270); ctx.lineTo(260, -240); ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawHeroScene(spec) {
  const { scene, accent, secondary } = spec;
  const cx = W * 0.5, cy = H * 0.45;
  const gold = makeMetallicGrad(cx - 200, cy - 220, cx + 200, cy + 220, '#fff2b8', '#d4a13c', '#5e3b09');
  const silver = makeMetallicGrad(cx - 200, cy - 200, cx + 200, cy + 200, '#f4f8fc', '#95a5b8', '#334155');
  const ruby = makeMetallicGrad(cx - 160, cy - 180, cx + 160, cy + 180, '#ff8596', '#b8142a', '#4a0610');
  const emerald = makeMetallicGrad(cx - 160, cy - 180, cx + 160, cy + 180, '#88f5be', '#128051', '#052b1b');

  drawGoldMedallionAura(cx, cy, 290, accent, secondary);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.68)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 14;

  switch (scene) {
    case 'heart_jester':
      drawSuitShape('H', cx, cy + 10, 225, ruby, '#ffe49e');
      drawJesterBust(cx, cy + 45, 0.72, { colL: '#a8182d', colR: '#610c1c', smile: 1.1 });
      break;
    case 'spade_flame':
      drawSuitShape('S', cx, cy + 15, 240, '#181c2e', '#ff8c52');
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,112,62,0.55)' : 'rgba(255,212,96,0.55)';
        ctx.beginPath();
        ctx.ellipse(cx + i * 44, cy + 120 - Math.abs(i) * 18, 28, 86, i * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      drawSuitShape('S', cx, cy + 25, 165, '#0c0f1a', '#ffd278');
      break;
    case 'club_feast':
      drawSuitShape('C', cx, cy + 15, 235, emerald, '#ffe59c');
      drawSuitShape('C', cx, cy + 20, 145, gold, '#241404');
      break;
    case 'twin_bells':
      drawJesterBust(cx, cy + 45, 1.0, { colL: '#991b2e', colR: '#166346', smile: 1.25, eyes: 'happy' });
      break;
    case 'triple_crown':
      drawJesterBust(cx, cy + 60, 0.96, { colL: '#63228f', colR: '#991b3b', smile: 1.15, horns: 3 });
      break;
    case 'spiral_mask':
      drawJesterBust(cx, cy + 45, 1.02, { colL: '#8a1220', colR: '#2e0a12', smile: 1.4, eyes: 'scary' });
      break;
    case 'comet_cards':
      [-0.45, -0.22, 0, 0.22, 0.45].forEach((r, i) => {
        drawPlayingCardProp(cx + (i - 2) * 58, cy + Math.abs(i - 2) * 26, 130, 190, r, ['S','H','D','C','S'][i]);
      });
      break;
    case 'flush_fan':
      [-0.5, -0.25, 0, 0.25, 0.5].forEach((r, i) => {
        drawPlayingCardProp(cx + (i - 2) * 54, cy + 15 + Math.abs(i - 2) * 24, 136, 198, r, 'H');
      });
      break;
    case 'fox_spade':
      drawPlayingCardProp(cx - 58, cy + 25, 165, 238, -0.22, 'S');
      drawPlayingCardProp(cx + 58, cy + 15, 165, 238, 0.22, 'S');
      drawSuitShape('S', cx, cy + 12, 110, gold, '#1a1004');
      break;
    case 'owl_glasses':
      drawPlayingCardProp(cx - 64, cy + 20, 155, 224, -0.18, 'D');
      drawPlayingCardProp(cx + 64, cy + 20, 155, 224, 0.18, 'D');
      // Brass spectacles
      ctx.strokeStyle = gold; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(cx - 72, cy + 12, 62, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 72, cy + 12, 62, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 10, cy + 12); ctx.lineTo(cx + 10, cy + 12); ctx.stroke();
      break;
    case 'torn_jester':
      drawJesterBust(cx - 25, cy + 45, 1.02, { colL: '#99202e', colR: '#1a5e45', split: true, smile: 1.0 });
      break;
    case 'herald_banner':
      ctx.fillStyle = gold;
      ctx.fillRect(cx - 155, cy - 230, 18, 480);
      ctx.fillStyle = makeMetallicGrad(cx - 135, cy - 210, cx + 185, cy + 60, '#2a62bf', '#13316e', '#08173b');
      ctx.beginPath();
      ctx.moveTo(cx - 135, cy - 210); ctx.lineTo(cx + 185, cy - 155);
      ctx.lineTo(cx + 125, cy - 45); ctx.lineTo(cx + 185, cy + 65);
      ctx.lineTo(cx - 135, cy + 35); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = 8; ctx.stroke();
      drawSuitShape('S', cx + 10, cy - 68, 72, gold, '#0e1d42');
      break;
    case 'mountain_peak':
      // Moonlit twin peaks with golden star crest
      ctx.fillStyle = '#181433';
      ctx.beginPath(); ctx.moveTo(cx - 280, cy + 220); ctx.lineTo(cx - 80, cy - 120); ctx.lineTo(cx + 110, cy + 220); ctx.closePath(); ctx.fill();
      ctx.fillStyle = makeMetallicGrad(cx - 120, cy - 210, cx + 220, cy + 220, '#856cb8', '#3c2b66', '#140c29');
      ctx.beginPath(); ctx.moveTo(cx - 160, cy + 220); ctx.lineTo(cx + 30, cy - 205); ctx.lineTo(cx + 260, cy + 220); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = gold; ctx.lineWidth = 5; ctx.stroke();
      // Snow cap
      ctx.fillStyle = '#f8f0df';
      ctx.beginPath(); ctx.moveTo(cx + 30, cy - 205); ctx.lineTo(cx - 25, cy - 82); ctx.lineTo(cx + 15, cy - 102); ctx.lineTo(cx + 45, cy - 75); ctx.lineTo(cx + 95, cy - 92); ctx.closePath(); ctx.fill();
      break;
    case 'cubist_harlequin':
      // Abstract cubist stained-glass harlequin diamonds
      const cols = ['#c9243b', '#1c7c5a', '#245ea8', '#d99e2e', '#6f2ca8'];
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          if (Math.abs(r) + Math.abs(c) > 2) continue;
          const x = cx + c * 92, y = cy + r * 112;
          ctx.fillStyle = cols[(Math.abs(r * 3 + c * 2)) % cols.length];
          ctx.beginPath();
          ctx.moveTo(x, y - 54); ctx.lineTo(x + 44, y); ctx.lineTo(x, y + 54); ctx.lineTo(x - 44, y);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#f7e0a0'; ctx.lineWidth = 4; ctx.stroke();
        }
      }
      break;
    case 'phantom_mask':
      drawJesterBust(cx, cy + 45, 1.05, { colL: '#211c24', colR: '#42101a', maskCol: '#e8e4da', eyes: 'scary', smile: 1.35 });
      break;
    case 'radiant_sun_mask':
      drawJesterBust(cx, cy + 45, 1.05, { colL: '#b87614', colR: '#8c281c', maskCol: '#fff2cc', eyes: 'happy', smile: 1.35 });
      break;
    case 'balanced_scales':
      ctx.strokeStyle = gold; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy - 210); ctx.lineTo(cx, cy + 205); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 110, cy + 205); ctx.lineTo(cx + 110, cy + 205); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 210, cy - 115); ctx.lineTo(cx + 210, cy - 115); ctx.stroke();
      for (let s of [-1, 1]) {
        const px = cx + s * 175;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(px, cy - 115); ctx.lineTo(px - 68, cy + 40); ctx.moveTo(px, cy - 115); ctx.lineTo(px + 68, cy + 40); ctx.stroke();
        ctx.fillStyle = gold;
        ctx.beginPath(); ctx.arc(px, cy + 40, 70, 0, Math.PI); ctx.closePath(); ctx.fill();
      }
      break;
    case 'odd_star_cards':
      drawPlayingCardProp(cx - 75, cy + 40, 155, 224, -0.24, 'S');
      drawPlayingCardProp(cx + 75, cy + 40, 155, 224, 0.24, 'C');
      drawPlayingCardProp(cx, cy - 25, 165, 238, 0, 'H');
      break;
    case 'ace_quill':
      drawPlayingCardProp(cx - 28, cy + 12, 220, 315, -0.1, 'S');
      // Golden feather quill pen
      ctx.save(); ctx.translate(cx + 78, cy - 20); ctx.rotate(0.45);
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.ellipse(0, -40, 44, 170, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4a2e08'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -210); ctx.lineTo(0, 195); ctx.stroke();
      ctx.restore();
      break;
    case 'emerald_clover_jester':
      drawJesterBust(cx, cy + 45, 1.0, { colL: '#0e6943', colR: '#1a8a56', smile: 1.15 });
      break;
    case 'supernova_burst':
      for (let i = 0; i < 16; i++) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate((i * Math.PI) / 8);
        ctx.fillStyle = i % 2 === 0 ? gold : '#ff7b9c';
        ctx.beginPath(); ctx.moveTo(0, -250); ctx.lineTo(24, -35); ctx.lineTo(-24, -35); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#fff9df';
      ctx.beginPath(); ctx.arc(cx, cy, 74, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = gold; ctx.lineWidth = 8; ctx.stroke();
      break;
    case 'winged_boot':
      ctx.fillStyle = makeMetallicGrad(cx - 120, cy - 120, cx + 160, cy + 160, '#d99848', '#85461b', '#331707');
      ctx.beginPath();
      ctx.moveTo(cx - 80, cy - 150); ctx.lineTo(cx + 35, cy - 150); ctx.lineTo(cx + 45, cy + 50);
      ctx.quadraticCurveTo(cx + 185, cy + 65, cx + 195, cy + 155);
      ctx.lineTo(cx - 105, cy + 155); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.stroke();
      // Golden Hermes wing
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(cx - 35, cy - 40); ctx.bezierCurveTo(cx - 220, cy - 190, cx - 250, cy - 40, cx - 155, cy + 40);
      ctx.bezierCurveTo(cx - 110, cy + 20, cx - 60, cy + 20, cx - 35, cy - 40);
      ctx.fill(); ctx.strokeStyle = '#5c3b0a'; ctx.lineWidth = 4; ctx.stroke();
      break;
    case 'water_splash':
      // Crown of gleaming sapphire water droplets
      for (let i = 0; i < 9; i++) {
        const ang = -Math.PI * 0.85 + (i / 8) * Math.PI * 0.7;
        const dx = cx + Math.cos(ang) * 165, dy = cy + 20 + Math.sin(ang) * 165;
        ctx.fillStyle = makeMetallicGrad(dx - 30, dy - 60, dx + 30, dy + 60, '#d6f7ff', '#28a9e0', '#0a3a5e');
        ctx.beginPath(); ctx.ellipse(dx, dy, 28, 72, ang + Math.PI / 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = makeMetallicGrad(cx - 160, cy + 40, cx + 160, cy + 180, '#b5f3ff', '#1e8ac4', '#082c4a');
      ctx.beginPath(); ctx.ellipse(cx, cy + 115, 210, 62, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e0f9ff'; ctx.lineWidth = 5; ctx.stroke();
      break;
    case 'gold_bullion':
      for (let row = 0; row < 3; row++) {
        const count = 3 - row;
        for (let i = 0; i < count; i++) {
          const bx = cx + (i - (count - 1) / 2) * 170;
          const by = cy + 120 - row * 95;
          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.moveTo(bx - 76, by + 35); ctx.lineTo(bx - 56, by - 38);
          ctx.lineTo(bx + 56, by - 38); ctx.lineTo(bx + 76, by + 35); ctx.closePath();
          ctx.fill(); ctx.strokeStyle = '#5c3c09'; ctx.lineWidth = 4; ctx.stroke();
        }
      }
      break;
    case 'queen_crescent':
      // Giant luminous crescent moon cradling a Queen of Spades crown
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.arc(cx - 10, cy, 200, 0.35, Math.PI * 2 - 0.35);
      ctx.arc(cx + 68, cy - 18, 162, Math.PI * 2 - 0.55, 0.55, true);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 5; ctx.stroke();
      drawPlayingCardProp(cx + 55, cy + 18, 165, 240, 0.12, 'S');
      break;
    case 'crossed_cutlasses':
      for (let s of [-1, 1]) {
        ctx.save(); ctx.translate(cx, cy + 10); ctx.rotate(s * 0.72);
        ctx.fillStyle = silver;
        ctx.beginPath(); ctx.moveTo(-18, 80); ctx.quadraticCurveTo(-28, -90, 0, -245); ctx.quadraticCurveTo(32, -80, 18, 80); ctx.closePath();
        ctx.fill(); ctx.strokeStyle = '#243042'; ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = gold;
        ctx.fillRect(-58, 74, 116, 22);
        ctx.fillRect(-14, 96, 28, 92);
        ctx.beginPath(); ctx.arc(0, 198, 22, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      break;
    case 'juggling_orbs':
      drawJesterBust(cx, cy + 95, 0.78, { colL: '#8c1b30', colR: '#155e44', smile: 1.2 });
      [[-170,-120,'#ff5e73'], [-85,-225,'#ffe07d'], [85,-225,'#6ce3ff'], [170,-120,'#74f0a8']].forEach(([ox,oy,c]) => {
        const og = ctx.createRadialGradient(cx + ox - 12, cy + oy - 12, 4, cx + ox, cy + oy, 42);
        og.addColorStop(0, '#fff'); og.addColorStop(0.5, c); og.addColorStop(1, '#1a0c10');
        ctx.fillStyle = og;
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 42, 0, Math.PI * 2); ctx.fill();
      });
      break;
    case 'crystal_decanter':
      // Ornate crystal wine goblet & amber decanter
      ctx.fillStyle = makeMetallicGrad(cx - 110, cy - 150, cx + 110, cy + 180, '#ffcf82', '#b8531b', '#421605');
      ctx.beginPath();
      ctx.moveTo(cx - 42, cy - 210); ctx.lineTo(cx + 42, cy - 210); ctx.lineTo(cx + 32, cy - 80);
      ctx.bezierCurveTo(cx + 165, cy - 25, cx + 165, cy + 175, cx + 75, cy + 205);
      ctx.lineTo(cx - 75, cy + 205);
      ctx.bezierCurveTo(cx - 165, cy + 175, cx - 165, cy - 25, cx - 32, cy - 80);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff0c8'; ctx.lineWidth = 6; ctx.stroke();
      ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(cx, cy - 235, 30, 0, Math.PI * 2); ctx.fill();
      break;
    case 'chaos_dice_clown':
      drawJesterBust(cx, cy + 50, 0.96, { colL: '#7a1c8c', colR: '#b8253b', smile: 1.35, horns: 3 });
      break;
    case 'obsidian_arrow':
      ctx.fillStyle = makeMetallicGrad(cx - 130, cy - 230, cx + 130, cy + 230, '#85d6ff', '#27364d', '#090e17');
      ctx.beginPath();
      ctx.moveTo(cx, cy - 245); ctx.lineTo(cx + 155, cy + 60); ctx.lineTo(cx + 45, cy + 30);
      ctx.lineTo(cx + 70, cy + 220); ctx.lineTo(cx, cy + 155); ctx.lineTo(cx - 70, cy + 220);
      ctx.lineTo(cx - 45, cy + 30); ctx.lineTo(cx - 155, cy + 60); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = '#d4f2ff'; ctx.lineWidth = 5; ctx.stroke();
      break;
    case 'onyx_agate':
      ctx.fillStyle = makeMetallicGrad(cx - 150, cy - 220, cx + 150, cy + 220, '#806e99', '#251e33', '#09070f');
      ctx.beginPath(); ctx.ellipse(cx, cy, 175, 225, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = gold; ctx.lineWidth = 7; ctx.stroke();
      for (let r = 45; r <= 155; r += 34) {
        ctx.strokeStyle = r % 68 === 0 ? 'rgba(216,180,254,0.48)' : 'rgba(116,235,176,0.42)';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 1.25, 0.15, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    case 'uncut_diamond_gem':
      ctx.fillStyle = makeMetallicGrad(cx - 170, cy - 200, cx + 170, cy + 200, '#ffd4de', '#d4355a', '#4a0c1d');
      ctx.beginPath();
      ctx.moveTo(cx - 115, cy - 155); ctx.lineTo(cx + 115, cy - 155); ctx.lineTo(cx + 205, cy - 35);
      ctx.lineTo(cx, cy + 225); ctx.lineTo(cx - 205, cy - 35); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = '#fff0d4'; ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 205, cy - 35); ctx.lineTo(cx + 205, cy - 35);
      ctx.moveTo(cx - 115, cy - 155); ctx.lineTo(cx - 65, cy - 35); ctx.lineTo(cx, cy + 225);
      ctx.moveTo(cx + 115, cy - 155); ctx.lineTo(cx + 65, cy - 35); ctx.lineTo(cx, cy + 225);
      ctx.stroke();
      break;
    case 'golden_spiral':
      ctx.strokeStyle = gold; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let t = 0; t < 5.8 * Math.PI; t += 0.08) {
        const rad = 6 * Math.exp(0.21 * t);
        const px = cx + Math.cos(t) * rad, py = cy + Math.sin(t) * rad;
        if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    case 'comedy_tragedy':
      for (let s of [-1, 1]) {
        ctx.save(); ctx.translate(cx + s * 96, cy + s * 18); ctx.rotate(s * 0.16);
        ctx.fillStyle = s < 0 ? '#fcf1d8' : gold;
        ctx.beginPath(); ctx.ellipse(0, 0, 108, 146, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#4a2c0c'; ctx.lineWidth = 5; ctx.stroke();
        ctx.fillStyle = '#18080a';
        ctx.beginPath(); ctx.ellipse(-38, -28, 22, 13, 0, 0, Math.PI * 2); ctx.ellipse(38, -28, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#3b0b12'; ctx.lineWidth = 9;
        ctx.beginPath();
        if (s < 0) { ctx.moveTo(-46, 32); ctx.quadraticCurveTo(0, 86, 46, 32); }
        else { ctx.moveTo(-46, 68); ctx.quadraticCurveTo(0, 16, 46, 68); }
        ctx.stroke();
        ctx.restore();
      }
      break;
    case 'stage_mic_jester':
      ctx.fillStyle = silver;
      ctx.beginPath(); ctx.roundRect(cx - 64, cy - 210, 128, 195, 64); ctx.fill();
      ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.stroke();
      for (let y = -170; y <= -55; y += 22) {
        ctx.strokeStyle = '#1b2430'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(cx - 56, cy + y); ctx.lineTo(cx + 56, cy + y); ctx.stroke();
      }
      ctx.strokeStyle = gold; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(cx, cy - 70, 96, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy + 26); ctx.lineTo(cx, cy + 200); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 86, cy + 200); ctx.lineTo(cx + 86, cy + 200); ctx.stroke();
      break;
    case 'eclipse_horizon':
      // Glowing solar eclipse corona over dark velvet sea
      const ec = ctx.createRadialGradient(cx, cy - 15, 110, cx, cy - 15, 240);
      ec.addColorStop(0, '#ffd478'); ec.addColorStop(0.38, 'rgba(255,112,68,0.65)'); ec.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ec; ctx.beginPath(); ctx.arc(cx, cy - 15, 240, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0c0614'; ctx.beginPath(); ctx.arc(cx, cy - 15, 126, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffe599'; ctx.lineWidth = 5; ctx.stroke();
      break;
    case 'trapeze_star':
      ctx.strokeStyle = gold; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(cx - 125, 0); ctx.lineTo(cx - 125, cy + 40); ctx.moveTo(cx + 125, 0); ctx.lineTo(cx + 125, cy + 40); ctx.stroke();
      ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(cx - 145, cy + 40); ctx.lineTo(cx + 145, cy + 40); ctx.stroke();
      // Glowing acrobat star above bar
      ctx.fillStyle = ruby;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? 128 : 54;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        ctx[i === 0 ? 'moveTo' : 'lineTo'](cx + Math.cos(a) * rr, cy - 55 + Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = 5; ctx.stroke();
      break;
    case 'armored_knight_jester':
      drawJesterBust(cx, cy + 45, 1.0, { colL: '#475569', colR: '#334155', maskCol: '#d8e3ef', helmet: true, smile: 0.4 });
      break;
    case 'tailor_trousers':
      ctx.fillStyle = makeMetallicGrad(cx - 160, cy - 180, cx + 160, cy + 200, '#c2976b', '#754e2c', '#2e1c0d');
      ctx.beginPath();
      ctx.moveTo(cx - 135, cy - 190); ctx.lineTo(cx + 135, cy - 190);
      ctx.lineTo(cx + 155, cy + 205); ctx.lineTo(cx + 28, cy + 205);
      ctx.lineTo(cx, cy - 15); ctx.lineTo(cx - 28, cy + 205); ctx.lineTo(cx - 155, cy + 205);
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.stroke();
      ctx.fillStyle = gold; ctx.fillRect(cx - 135, cy - 190, 270, 32);
      break;
    case 'ace_dagger':
      drawPlayingCardProp(cx, cy + 12, 235, 336, -0.06, 'S');
      ctx.save(); ctx.translate(cx, cy + 10); ctx.rotate(0.65);
      ctx.fillStyle = silver;
      ctx.beginPath(); ctx.moveTo(0, -250); ctx.lineTo(26, 70); ctx.lineTo(-26, 70); ctx.closePath(); ctx.fill();
      ctx.fillStyle = gold; ctx.fillRect(-68, 65, 136, 22); ctx.fillRect(-16, 87, 32, 95);
      ctx.restore();
      break;
    case 'chalk_spade_club':
      ctx.fillStyle = '#142e22'; ctx.fillRect(cx - 230, cy - 175, 460, 350);
      ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 18; ctx.strokeRect(cx - 230, cy - 175, 460, 350);
      drawSuitShape('S', cx - 95, cy, 108, 'rgba(240,248,242,0.18)', '#eef7f0');
      drawSuitShape('C', cx + 95, cy, 108, 'rgba(240,248,242,0.18)', '#eef7f0');
      break;
    case 'vintage_hourglass':
      ctx.fillStyle = gold;
      ctx.fillRect(cx - 145, cy - 220, 290, 26); ctx.fillRect(cx - 145, cy + 194, 290, 26);
      ctx.fillStyle = 'rgba(215, 240, 255, 0.16)'; ctx.strokeStyle = gold; ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 115, cy - 194); ctx.bezierCurveTo(cx - 115, cy - 55, cx - 20, cy - 20, cx - 12, cy);
      ctx.bezierCurveTo(cx - 20, cy + 20, cx - 115, cy + 55, cx - 115, cy + 194);
      ctx.lineTo(cx + 115, cy + 194);
      ctx.bezierCurveTo(cx + 115, cy + 55, cx + 20, cy + 20, cx + 12, cy);
      ctx.bezierCurveTo(cx + 20, cy - 20, cx + 115, cy - 55, cx + 115, cy - 194);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.moveTo(cx - 86, cy + 188); ctx.lineTo(cx + 86, cy + 188); ctx.lineTo(cx, cy + 72); ctx.closePath(); ctx.fill();
      break;
    case 'aztec_gold_idol':
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.roundRect(cx - 130, cy - 175, 260, 355, 42); ctx.fill();
      ctx.strokeStyle = '#5c3807'; ctx.lineWidth = 7; ctx.stroke();
      // Emerald inlaid idol eyes & headdress
      ctx.fillStyle = emerald;
      ctx.beginPath(); ctx.arc(cx - 52, cy - 45, 28, 0, Math.PI * 2); ctx.arc(cx + 52, cy - 45, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ruby;
      ctx.beginPath(); ctx.arc(cx, cy - 130, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d2204'; ctx.fillRect(cx - 64, cy + 48, 128, 36);
      break;
    case 'gilded_boots_coins':
      for (let i = 0; i < 9; i++) {
        const bx = cx - 160 + (i % 3) * 160, by = cy + 145 - Math.floor(i / 3) * 28;
        ctx.fillStyle = gold; ctx.beginPath(); ctx.ellipse(bx, by, 58, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#5c3b08'; ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.fillStyle = makeMetallicGrad(cx - 100, cy - 170, cx + 120, cy + 120, '#b56e38', '#663414', '#261004');
      ctx.beginPath();
      ctx.moveTo(cx - 85, cy - 175); ctx.lineTo(cx + 35, cy - 175); ctx.lineTo(cx + 45, cy + 30);
      ctx.quadraticCurveTo(cx + 165, cy + 45, cx + 175, cy + 120); ctx.lineTo(cx - 105, cy + 120); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.stroke();
      break;
    case 'four_finger_glove':
      ctx.fillStyle = makeMetallicGrad(cx - 140, cy - 180, cx + 140, cy + 200, '#fcf3df', '#d4bd96', '#7d623b');
      [-105, -35, 35, 105].forEach((fx, i) => {
        ctx.beginPath(); ctx.roundRect(cx + fx - 26, cy - 195 + Math.abs(i - 1.5) * 24, 52, 210, 26); ctx.fill(); ctx.stroke();
      });
      ctx.beginPath(); ctx.roundRect(cx - 132, cy - 10, 264, 200, 48); ctx.fill();
      ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.stroke();
      break;
    case 'compass_lantern_path':
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.arc(cx, cy, 195, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0e281d'; ctx.beginPath(); ctx.arc(cx, cy, 168, 0, Math.PI * 2); ctx.fill();
      // Compass rose star
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 155); ctx.lineTo(cx + 34, cy - 34); ctx.lineTo(cx + 155, cy);
      ctx.lineTo(cx + 34, cy + 34); ctx.lineTo(cx, cy + 155); ctx.lineTo(cx - 34, cy + 34);
      ctx.lineTo(cx - 155, cy); ctx.lineTo(cx - 34, cy - 34); ctx.closePath(); ctx.fill();
      break;
    case 'palette_swirl':
      drawSuitShape('H', cx - 68, cy - 55, 130, ruby, '#ffd4e0');
      drawSuitShape('D', cx + 68, cy - 55, 130, '#ff6b4a', '#ffe49e');
      drawSuitShape('S', cx - 68, cy + 92, 125, '#1e2c59', '#94c5ff');
      drawSuitShape('C', cx + 68, cy + 92, 125, emerald, '#a4f5ca');
      break;
    case 'constellation_faces':
      drawJesterBust(cx, cy + 45, 0.92, { colL: '#253278', colR: '#4b2178', maskCol: '#e4e0ff', smile: 0.9 });
      break;
    case 'emerald_six_dice':
      for (let idx = 0; idx < 2; idx++) {
        ctx.save(); ctx.translate(cx + (idx === 0 ? -78 : 78), cy + (idx === 0 ? -38 : 54)); ctx.rotate(idx === 0 ? -0.18 : 0.22);
        ctx.fillStyle = emerald;
        ctx.beginPath(); ctx.roundRect(-98, -98, 196, 196, 28); ctx.fill();
        ctx.strokeStyle = gold; ctx.lineWidth = 7; ctx.stroke();
        ctx.fillStyle = '#fff5cc';
        for (let px of [-46, 46]) for (let py of [-52, 0, 52]) {
          ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      break;
    case 'luchador_mask':
      ctx.fillStyle = ruby;
      ctx.beginPath(); ctx.ellipse(cx, cy, 168, 210, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = gold; ctx.lineWidth = 9; ctx.stroke();
      // Gold wrestling wing ornaments
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.moveTo(cx, cy - 190); ctx.lineTo(cx + 125, cy - 75); ctx.lineTo(cx + 62, cy - 20); ctx.lineTo(cx, cy - 75);
      ctx.lineTo(cx - 62, cy - 20); ctx.lineTo(cx - 125, cy - 75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#180509';
      ctx.beginPath(); ctx.ellipse(cx - 58, cy - 24, 34, 22, -0.15, 0, Math.PI * 2); ctx.ellipse(cx + 58, cy - 24, 34, 22, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx, cy + 88, 56, 32, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'gentleman_skull':
      // Victorian top-hat gentleman skull
      ctx.fillStyle = '#1a161c'; ctx.strokeStyle = gold; ctx.lineWidth = 6;
      ctx.fillRect(cx - 140, cy - 125, 280, 26); ctx.strokeRect(cx - 140, cy - 125, 280, 26);
      ctx.fillRect(cx - 95, cy - 260, 190, 138); ctx.strokeRect(cx - 95, cy - 260, 190, 138);
      ctx.fillStyle = ruby; ctx.fillRect(cx - 95, cy - 152, 190, 24);
      // Ivory skull
      ctx.fillStyle = makeMetallicGrad(cx - 120, cy - 110, cx + 120, cy + 170, '#faf3e3', '#d4c4a8', '#78674e');
      ctx.beginPath(); ctx.arc(cx, cy + 8, 124, Math.PI * 0.85, Math.PI * 0.15);
      ctx.lineTo(cx + 76, cy + 176); ctx.lineTo(cx - 76, cy + 176); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#382a1a'; ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = '#120a0c';
      ctx.beginPath(); ctx.arc(cx - 46, cy + 16, 30, 0, Math.PI * 2); ctx.arc(cx + 46, cy + 16, 30, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx, cy + 52); ctx.lineTo(cx - 16, cy + 88); ctx.lineTo(cx + 16, cy + 88); ctx.closePath(); ctx.fill();
      break;
    case 'flaming_helmet':
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#ff6a33' : '#ffd24c';
        ctx.beginPath(); ctx.ellipse(cx + i * 52, cy - 110 - Math.abs(i) * 10, 38, 130, i * 0.18, 0, Math.PI * 2); ctx.fill();
      }
      drawJesterBust(cx, cy + 55, 0.95, { colL: '#a61c2c', colR: '#c95e14', helmet: true, smile: 0.6 });
      break;
    case 'miniature_deuce_jester':
      drawPlayingCardProp(cx, cy + 12, 230, 330, 0, 'S');
      drawJesterBust(cx, cy + 25, 0.52, { colL: '#1d4ed8', colR: '#b82538', smile: 1.3 });
      break;
    case 'vintage_batter_crest':
      ctx.fillStyle = '#f5e7c8'; ctx.strokeStyle = ruby; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.roundRect(cx - 190, cy - 230, 380, 460, 22); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = gold; ctx.lineWidth = 4; ctx.strokeRect(cx - 170, cy - 210, 340, 420);
      // Vintage stitched baseball & crossed bats
      for (let s of [-1, 1]) {
        ctx.save(); ctx.translate(cx, cy + 10); ctx.rotate(s * 0.68);
        ctx.fillStyle = makeMetallicGrad(-22, -200, 22, 180, '#d6a56b', '#875526', '#3d220c');
        ctx.beginPath(); ctx.roundRect(-20, -195, 40, 390, 20); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#fff9ec'; ctx.beginPath(); ctx.arc(cx, cy, 88, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a81c2c'; ctx.lineWidth = 5; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx - 64, cy, 68, -0.75, 0.75); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 64, cy, 68, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
      break;
    case 'twin_scepters':
      drawPlayingCardProp(cx - 88, cy + 15, 175, 255, -0.18, 'H');
      drawPlayingCardProp(cx + 88, cy + 15, 175, 255, 0.18, 'H');
      break;
    case 'triad_chalices':
      drawPlayingCardProp(cx - 110, cy + 45, 155, 224, -0.28, 'D');
      drawPlayingCardProp(cx + 110, cy + 45, 155, 224, 0.28, 'D');
      drawPlayingCardProp(cx, cy - 35, 165, 238, 0, 'D');
      break;
    case 'four_houses_crest':
      drawSuitShape('S', cx - 86, cy - 82, 95, '#1d2236', gold);
      drawSuitShape('H', cx + 86, cy - 82, 95, ruby, gold);
      drawSuitShape('C', cx - 86, cy + 92, 95, emerald, gold);
      drawSuitShape('D', cx + 86, cy + 92, 95, '#d97706', gold);
      break;
    case 'five_stair_swords':
      [-2,-1,0,1,2].forEach((k, i) => {
        drawPlayingCardProp(cx + k * 68, cy - k * 40, 128, 186, k * 0.08, ['S','H','C','D','S'][i]);
      });
      break;
    case 'five_suit_totem':
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        drawSuitShape('S', cx + Math.cos(a) * 140, cy + Math.sin(a) * 140, 72, emerald, gold);
      }
      drawSuitShape('S', cx, cy, 96, gold, '#0d261b');
      break;
  }
  ctx.restore();
}

function finishCanvasTexture(seed) {
  const rng = mulberry32(seed + 999);
  // Subtle canvas linen crosshatch weave
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.025)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Warm museum oil-painting edge vignette
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.25, W * 0.5, H * 0.5, H * 0.7);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.75, 'rgba(8,3,2,0.28)');
  vig.addColorStop(1, 'rgba(4,1,1,0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function renderJoker(spec) {
  ctx.clearRect(0, 0, W, H);
  const seed = hashStr(spec.id);
  paintOilBackdrop(spec.theme, spec.rarity, seed);
  drawHeroScene(spec);
  finishCanvasTexture(seed);
}

function renderPack(spec, baseImg) {
  ctx.clearRect(0, 0, W, H);
  const seed = hashStr(spec.id);
  const isMega = spec.size === 'mega';
  const isJumbo = spec.size === 'jumbo';

  if (baseImg) {
    ctx.drawImage(baseImg, 0, 0, W, H);
  } else {
    const pal = {
      celestial: { c0: '#166b8c', c1: '#0a3047', c2: '#04121f', rim: '#8ceeff', foil: ['#7c581c','#fce7a6','#b88830','#fff3c4','#6b4814'] },
      standard:  { c0: '#9c202c', c1: '#4a0d14', c2: '#1a0407', rim: '#f7e4b0', foil: ['#825b1d','#fae39e','#bd8d34','#fff2bf','#734e16'] },
      buffoon:   { c0: '#7d1b30', c1: '#193b2a', c2: '#0b1812', rim: '#f7d881', foil: ['#825b1d','#fae39e','#bd8d34','#fff2bf','#734e16'] },
      spectral:  { c0: '#203b9c', c1: '#0d1a4d', c2: '#05091f', rim: '#bfd8ff', foil: ['#68788f','#eef6ff','#8fa4bd','#ffffff','#4f5f75'] }
    }[spec.cat] || { c0: '#6e1928', c1: '#240911', c2: '#0d0306', rim: '#f7d881', foil: ['#825b1d','#fae39e','#bd8d34','#fff2bf','#734e16'] };

    // Metallic brushed foil body
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, pal.c1);
    bg.addColorStop(0.28, pal.c0);
    bg.addColorStop(0.55, pal.c2);
    bg.addColorStop(0.82, pal.c0);
    bg.addColorStop(1, pal.c2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Diagonal metallic foil sheen streaks
    const sheen = ctx.createLinearGradient(0, 120, W, H - 120);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.32, 'rgba(255,245,210,0.14)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.03)');
    sheen.addColorStop(0.68, 'rgba(255,240,195,0.16)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);

    // Crimped metallic foil top & bottom edges
    const fg = ctx.createLinearGradient(0, 0, W, 0);
    pal.foil.forEach((c, i) => fg.addColorStop(i / (pal.foil.length - 1), c));
    for (let yOff of [0, H - 108]) {
      ctx.fillStyle = fg;
      ctx.fillRect(0, yOff, W, 108);
      for (let x = 0; x < W; x += 22) {
        ctx.fillStyle = x % 44 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.22)';
        ctx.fillRect(x, yOff, 11, 108);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, yOff === 0 ? 108 : H - 108); ctx.lineTo(W, yOff === 0 ? 108 : H - 108); ctx.stroke();
    }

    // Embossed baroque inner frame
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 8;
    ctx.strokeRect(56, 152, W - 112, H - 304);
    ctx.lineWidth = 3;
    ctx.strokeRect(76, 172, W - 152, H - 344);

    // Center hero emblem per pack category
    const cx = W * 0.5, cy = H * 0.49;
    const gold = makeMetallicGrad(cx - 190, cy - 190, cx + 190, cy + 190, '#fff4bf', '#d49f38', '#613c08');
    drawGoldMedallionAura(cx, cy, 250, pal.rim, '#ffe49e');

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.68)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 12;
    if (spec.cat === 'celestial') {
      // Brass armillary sphere & ringed Saturn
      ctx.strokeStyle = gold; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(cx, cy, 215, 76, -0.35, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy, 215, 76, 0.35, 0, Math.PI * 2); ctx.stroke();
      const pg = ctx.createRadialGradient(cx - 42, cy - 42, 16, cx, cy, 132);
      pg.addColorStop(0, '#fff0be'); pg.addColorStop(0.55, '#2b95bd'); pg.addColorStop(1, '#082038');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(cx, cy, 122, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy, 225, 58, -0.26, 0, Math.PI); ctx.stroke();
    } else if (spec.cat === 'standard') {
      [-0.36, -0.12, 0.12, 0.36].forEach((r, i) => {
        drawPlayingCardProp(cx + (i - 1.5) * 68, cy + Math.abs(i - 1.5) * 20, 148, 216, r, ['S','H','D','C'][i]);
      });
    } else if (spec.cat === 'buffoon') {
      drawJesterBust(cx, cy + 45, 0.92, { colL: '#991b2e', colR: '#156648', smile: 1.25 });
    } else if (spec.cat === 'spectral') {
      // Ethereal glowing sapphire skull & arcane prism crystal
      ctx.fillStyle = makeMetallicGrad(cx - 140, cy - 220, cx + 140, cy + 220, '#e6f5ff', '#5ba4ff', '#16286e');
      ctx.beginPath();
      ctx.moveTo(cx, cy - 220); ctx.lineTo(cx + 150, cy - 10); ctx.lineTo(cx, cy + 220); ctx.lineTo(cx - 150, cy - 10); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.stroke();
      // Spectral glowing eyes inside prism
      ctx.fillStyle = '#070e2e';
      ctx.beginPath(); ctx.arc(cx - 44, cy - 18, 24, 0, Math.PI * 2); ctx.arc(cx + 44, cy - 18, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#aef0ff';
      ctx.beginPath(); ctx.arc(cx - 44, cy - 18, 10, 0, Math.PI * 2); ctx.arc(cx + 44, cy - 18, 10, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    finishCanvasTexture(seed);
  }

  // Tier ornamentation: JUMBO gets silver-sapphire double corner seals; MEGA gets radiant imperial gold/ruby foil trim!
  if (isJumbo || isMega) {
    ctx.save();
    const borderCol = isMega ? '#ffe282' : '#9ee8ff';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = isMega ? 14 : 9;
    ctx.strokeRect(22, 22, W - 44, H - 44);
    if (isMega) {
      // Golden corner jewels for MEGA packs
      for (let [x, y] of [[68, 148], [W - 68, 148], [68, H - 148], [W - 68, H - 148]]) {
        ctx.fillStyle = '#d91e36';
        ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffe590'; ctx.lineWidth = 5; ctx.stroke();
      }
    }
    ctx.restore();
  }
}

window.renderJokerToDataUrl = (spec) => { renderJoker(spec); return canvas.toDataURL('image/png'); };
window.renderPackToDataUrl = async (spec, baseDataUrl) => {
  let img = null;
  if (baseDataUrl) {
    img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = baseDataUrl; });
  }
  renderPack(spec, img);
  return canvas.toDataURL('image/png');
};
</script></body></html>`;

async function main() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 420, height: 630, deviceScaleFactor: 2 });
    await page.setContent(HTML);

    // 1. Render all 59 remaining Jokers
    for (const spec of JOKER_SPECS) {
      const dest = path.join(OUT_JOKERS, `${spec.id}.webp`);
      const dataUrl = await page.evaluate((s) => window.renderJokerToDataUrl(s), spec);
      const tmpPng = path.join(TMP_DIR, `joker_${spec.id}.png`);
      fs.writeFileSync(tmpPng, Buffer.from(dataUrl.split(',')[1], 'base64'));
      execFileSync('python3', ['tools/art_convert.py', tmpPng, dest, '--size', '420x630', '--quality', '84']);
    }

    // 2. Render all 15 Booster Packs (preserving arcana.webp as base for normal/jumbo/mega arcana!)
    const arcanaWebp = path.join(OUT_PACKS, 'arcana.webp');
    const arcanaDataUrl = fs.existsSync(arcanaWebp)
      ? `data:image/webp;base64,${fs.readFileSync(arcanaWebp).toString('base64')}`
      : null;

    for (const spec of PACK_SPECS) {
      const dest = path.join(OUT_PACKS, `${spec.id}.webp`);
      if (spec.id === 'arcana' && fs.existsSync(dest)) continue; // keep original AI foil arcana.webp untouched
      const dataUrl = await page.evaluate(
        (s, b) => window.renderPackToDataUrl(s, s.useBaseAi ? b : null),
        spec,
        arcanaDataUrl
      );
      const tmpPng = path.join(TMP_DIR, `pack_${spec.id}.png`);
      fs.writeFileSync(tmpPng, Buffer.from(dataUrl.split(',')[1], 'base64'));
      execFileSync('python3', ['tools/art_convert.py', tmpPng, dest, '--size', '420x630', '--quality', '84']);
    }

    console.log(`DONE: Rendered ${JOKER_SPECS.length} jokers + ${PACK_SPECS.length} packs!`);
  } finally {
    await browser.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
