#!/usr/bin/env node
/**
 * ROYAL FLUSH — Headless Chrome Visual & Runtime Audit (v9 Track 1 + Track 2)
 * Captures PC (1920x1080), iPad Landscape (1366x1024), iPad Portrait (1024x1366), Mobile (390x844)
 * across Singleplayer (Title, Setup, Blind, Play, CashOut, Pack, Shop) and Full-Table PvP
 * (Lobby, Active Duel, Showdown Clash, PvP Shop w/ Tactical Hexes).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const puppeteer = require('/tmp/pptr/node_modules/puppeteer-core');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = '/tmp/shots';
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  let filePath = path.join(root, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (!filePath.startsWith(root) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise(resolve => server.listen(8765, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:8765/';
const errors = [];
const httpFails = [];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist'
  ]
});

try {
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(`PAGEERROR: ${e.message}`));
  page.on('console', m => {
    if (m.type() === 'error') {
      const txt = m.text();
      // Ignore network errors from external Firebase CDN if blocked in offline sandbox
      if (!txt.includes('gstatic.com') && !txt.includes('firebase')) {
        errors.push(`CONSOLE: ${txt}`);
      }
    }
  });
  page.on('response', r => {
    if (r.status() >= 400 && r.url().startsWith(url)) {
      httpFails.push(`${r.status()} ${r.url()}`);
    }
  });

  const checkOverflow = async (label) => {
    const ov = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth
    }));
    if (ov.sw > ov.cw + 2) errors.push(`OVERFLOW ${label}: ${ov.sw} > ${ov.cw}`);
  };

  // 1. Desktop 1920x1080 full journey
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 700));
  await page.screenshot({ path: `${outDir}/pc_title.png` });
  await checkOverflow('pc_title');

  // Setup screen
  await page.click('#btn-new-game');
  await new Promise(r => setTimeout(r, 350));
  await page.screenshot({ path: `${outDir}/pc_setup.png` });
  await checkOverflow('pc_setup');

  // Start run -> Blind select
  await page.click('#setup-start');
  await new Promise(r => setTimeout(r, 400));
  await page.screenshot({ path: `${outDir}/pc_blind.png` });
  await checkOverflow('pc_blind');

  // Play showcase + verify zero-rebuild selection sync!
  await page.evaluate(async () => {
    const app = window.__app;
    const { addJoker } = await import('./src/core/jokers.js');
    const { addConsumable } = await import('./src/core/consumables.js');
    const { startBlind } = await import('./src/core/run.js');
    addJoker(app.state, 'triboulet', { edition: 'polychrome' });
    addJoker(app.state, 'blueprint', { edition: 'foil' });
    addJoker(app.state, 'baron', { edition: 'holo' });
    addJoker(app.state, 'brainstorm');
    addJoker(app.state, 'bloodstone');
    addConsumable(app.state, 'tarot', 'justice');
    addConsumable(app.state, 'planet', 'jupiter');
    startBlind(app.state);
    app.state.cards[app.state.hand[0]].edition = 'polychrome';
    app.state.cards[app.state.hand[1]].enhancement = 'glass';
    app.state.cards[app.state.hand[2]].enhancement = 'gold';
    app.state.cards[app.state.hand[2]].seal = 'red';
    app.selectedIds = app.state.hand.slice(0, 2);
    app.view = (await import('./src/core/index.js')).getView(app.state);
    app.render({ deal: false });
    window.__cardNodeBefore = document.querySelector('#hand-row .card-wrap[data-card-id]');
  });
  await new Promise(r => setTimeout(r, 450));
  await page.screenshot({ path: `${outDir}/pc_play.png` });
  await checkOverflow('pc_play');

  // Click 3rd card & assert DOM node was NOT rebuilt (zero-rebuild selection!)
  const sameNodeAfterSelect = await page.evaluate(() => {
    const third = document.querySelectorAll('#hand-row .card-wrap[data-card-id]')[2];
    third?.click();
    return {
      same: window.__cardNodeBefore === document.querySelector('#hand-row .card-wrap[data-card-id]'),
      playText: document.getElementById('btn-play')?.textContent?.trim(),
      handName: document.getElementById('hud-hand-name')?.textContent?.trim()
    };
  });
  console.log('Selection sync check:', sameNodeAfterSelect);
  if (!sameNodeAfterSelect.same) errors.push('DOM REBUILT ON CARD SELECT');
  if (!sameNodeAfterSelect.playText?.includes('(3)')) errors.push(`PLAY BTN COUNT WRONG: ${sameNodeAfterSelect.playText}`);

  // Verify real Play click scores > 0 & FLIP works cleanly
  await page.click('#btn-play');
  await page.waitForFunction(() => !window.__app.busy, { timeout: 15000 });
  const afterScore = await page.evaluate(() => window.__app.state.roundScore);
  console.log('Real Play click roundScore:', afterScore);
  if (!(afterScore > 0)) errors.push(`PLAY SCORE DID NOT INCREASE: ${afterScore}`);

  // Cash Out staggered tally showcase
  await page.evaluate(async () => {
    const app = window.__app;
    const { getView } = await import('./src/core/index.js');
    app.state.phase = 'roundWon';
    app.state.cashOut = {
      rows: [
        { label: '스몰 블라인드 보상', amount: 3 },
        { label: '남은 핸드 (3회)', amount: 3 },
        { label: '이자 보너스', amount: 4 },
        { label: '황금 카드', amount: 3 }
      ],
      total: 13
    };
    app.view = getView(app.state);
    app.render({ deal: false });
  });
  await new Promise(r => setTimeout(r, 1100));
  await page.screenshot({ path: `${outDir}/pc_cashout.png` });
  await checkOverflow('pc_cashout');

  // Shop screen w/ Tarot Buy & Use button check
  await page.evaluate(async () => {
    const app = window.__app;
    const { enterShop, getView } = await import('./src/core/index.js');
    app.state.money = 42;
    enterShop(app.state);
    // Inject a non-targeted tarot to verify Buy & Use button appears
    app.state.shop.items[1] = { uid: 'shot_hermit', kind: 'tarot', id: 'hermit', price: 3, sold: false };
    app.selectedIds = [];
    app.view = getView(app.state);
    app.render({ deal: false });
  });
  await new Promise(r => setTimeout(r, 500));
  const hasUseNow = await page.evaluate(() => [...document.querySelectorAll('.shop-buy-btns button')].some(b => b.textContent.includes('즉시사용')));
  console.log('Shop Buy & Use present:', hasUseNow);
  if (!hasUseNow) errors.push('MISSING SHOP BUY & USE BUTTON FOR TAROT');
  await page.screenshot({ path: `${outDir}/pc_shop.png` });
  await checkOverflow('pc_shop');

  // Booster Pack foil tear showcase
  await page.evaluate(async () => {
    const app = window.__app;
    const { openBoosterPack, getView } = await import('./src/core/index.js');
    openBoosterPack(app.state, 'mega_arcana');
    app.view = getView(app.state);
    app.render({ deal: false });
  });
  await new Promise(r => setTimeout(r, 650));
  await page.screenshot({ path: `${outDir}/pc_pack.png` });
  await checkOverflow('pc_pack');

  // PvP Lobby + Full-Table Duel Arena + Showdown Clash + PvP Shop w/ Hexes!
  await page.evaluate(async () => { await window.__app.openPvp(); });
  await new Promise(r => setTimeout(r, 550));
  await page.screenshot({ path: `${outDir}/pc_pvp_lobby.png` });
  await checkOverflow('pc_pvp_lobby');

  // Switch to Highroller PRO and launch AI 1v1 Duel on the REAL table
  await page.click('[data-diff="highroller"]');
  await new Promise(r => setTimeout(r, 150));
  await page.click('#pvp-spar');
  await new Promise(r => setTimeout(r, 600));
  await page.screenshot({ path: `${outDir}/pc_pvp.png` });
  await checkOverflow('pc_pvp');

  // Verify PvP Raise -> Play -> Showdown Clash -> PvP Shop with Tactical Hexes
  await page.click('#btn-pvp-raise');
  await page.waitForFunction(() => !window.__app.busy, { timeout: 10000 });
  await page.click('#btn-pvp-end-round');
  await page.waitForFunction(() => !window.__app.busy && Boolean(document.getElementById('pvp-sd-bd')), { timeout: 15000 });
  await new Promise(r => setTimeout(r, 350));
  await page.screenshot({ path: `${outDir}/pc_pvp_showdown.png` });
  await checkOverflow('pc_pvp_showdown');

  await page.click('#pvp-sd-next');
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ path: `${outDir}/pc_pvp_shop.png` });
  await checkOverflow('pc_pvp_shop');

  // Mobile PvP Shop & Mobile PvP Table!
  await page.setViewport({ width: 390, height: 844 });
  await new Promise(r => setTimeout(r, 450));
  await page.screenshot({ path: `${outDir}/mobile_pvp_shop.png` });
  await checkOverflow('mobile_pvp_shop');

  await page.click('#btn-shop-next');
  await page.waitForFunction(() => !window.__app.busy && window.__app.state.phase === 'playing', { timeout: 10000 });
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ path: `${outDir}/mobile_pvp.png` });
  await checkOverflow('mobile_pvp');

  // Exit PvP back to Singleplayer table for iPad/Mobile audits
  await page.evaluate(async () => {
    const app = window.__app;
    app.exitPvp();
    const { newRun, startBlind, getView } = await import('./src/core/index.js');
    const { addJoker } = await import('./src/core/jokers.js');
    const { addConsumable } = await import('./src/core/consumables.js');
    app.state = newRun({ deckId: 'red', stakeId: 1, mode: 'single' });
    addJoker(app.state, 'triboulet', { edition: 'polychrome' });
    addJoker(app.state, 'blueprint', { edition: 'foil' });
    addJoker(app.state, 'baron', { edition: 'holo' });
    addJoker(app.state, 'brainstorm');
    addJoker(app.state, 'bloodstone');
    addConsumable(app.state, 'tarot', 'justice');
    startBlind(app.state);
    app.selectedIds = app.state.hand.slice(0, 2);
    app.view = getView(app.state);
    app.go('run');
  });

  // 2. iPad Landscape 1366x1024
  await page.setViewport({ width: 1366, height: 1024 });
  await new Promise(r => setTimeout(r, 450));
  await page.screenshot({ path: `${outDir}/ipad_land_play.png` });
  await checkOverflow('ipad_land_play');

  // 3. iPad Portrait 1024x1366
  await page.setViewport({ width: 1024, height: 1366 });
  await new Promise(r => setTimeout(r, 450));
  await page.screenshot({ path: `${outDir}/ipad_port_play.png` });
  await checkOverflow('ipad_port_play');

  // 4. Mobile Portrait 390x844
  await page.setViewport({ width: 390, height: 844 });
  await new Promise(r => setTimeout(r, 450));
  await page.screenshot({ path: `${outDir}/mobile_play.png` });
  await checkOverflow('mobile_play');

  // Mobile Title
  await page.evaluate(() => window.__app.go('title'));
  await new Promise(r => setTimeout(r, 400));
  await page.screenshot({ path: `${outDir}/mobile_title.png` });
  await checkOverflow('mobile_title');

  // Verify localStorage invariant
  const lsKeys = await page.evaluate(() => Object.keys(localStorage));
  console.log('localStorage keys:', lsKeys);
  if (lsKeys.includes('balatro_web_v8_save')) errors.push('LEGACY SAVE KEY TOUCHED!');

} finally {
  await browser.close();
  server.close();
}

console.log('HTTP >= 400 failures:', httpFails);
console.log('Errors:', errors);
if (httpFails.length > 0 || errors.length > 0) process.exit(1);
console.log('ALL SCREENSHOTS CAPTURED CLEANLY -> /tmp/shots');
