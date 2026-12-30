#!/usr/bin/env node
/**
 * ROYAL FLUSH — Exhaustive Interactive UX & Visual Audit
 * Verifies:
 *   - Deselect drops card ALL the way back down even while cursor hovers on it
 *   - Exact 1:1 hit-testing on all 8 hand cards (incl. clicking right neighbor while left card selected)
 *   - Zero edge clipping of hand cards on 1280×720, 1920×1080 & 390×844
 *   - Zero vertical clipping (panelScrollY <= 2) on 1280×720 Blind Select, Cash Out, Shop & PvP Shop
 *   - Zero horizontal banner clipping for short & long Korean banners on laptop & mobile
 *   - Safe inline action strips for Jokers (no double-click sell) & Consumables (both 사용 & 판매)
 *   - Zero console errors, zero HTTP >= 400 failures, zero legacy save touch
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

  const checkCardFeelAndHitBoxes = async (label) => {
    await page.mouse.move(10, 10);
    await new Promise(r => setTimeout(r, 260));

    // Hand bounds inside viewport
    const hb = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#hand-row .card-wrap')];
      if (!cards.length) return { count: 0 };
      const first = cards[0].getBoundingClientRect();
      const last = cards[cards.length - 1].getBoundingClientRect();
      return { count: cards.length, firstLeft: Math.round(first.left), lastRight: Math.round(last.right), vpW: window.innerWidth };
    });
    if (hb.firstLeft < 0 || hb.lastRight > hb.vpW) {
      errors.push(`HAND_CLIP ${label}: firstLeft=${hb.firstLeft}, lastRight=${hb.lastRight}, vpW=${hb.vpW}`);
    }

    // Deselect drop proof: click card 2 to select, click SAME spot to deselect while cursor stays parked!
    const card2 = await page.evaluate(() => {
      const c = document.querySelectorAll('#hand-row .card-wrap')[2];
      const r = c.getBoundingClientRect();
      return { id: c.dataset.cardId, x: r.left + r.width * 0.45, y: r.top + r.height * 0.55, topRest: Math.round(r.top) };
    });
    await page.mouse.move(card2.x, card2.y);
    await new Promise(r => setTimeout(r, 260));
    await page.mouse.click(card2.x, card2.y);
    await new Promise(r => setTimeout(r, 280));
    const selState = await page.evaluate(() => {
      const c = document.querySelectorAll('#hand-row .card-wrap')[2];
      return { sel: c.classList.contains('selected'), top: Math.round(c.getBoundingClientRect().top) };
    });
    if (!selState.sel || selState.top > card2.topRest - 25) {
      errors.push(`SELECT_LIFT_FAIL ${label}: rest=${card2.topRest}, sel=${JSON.stringify(selState)}`);
    }

    // Check clicking card 3's visible left corner while card 2 is selected hits CARD 3 (not card 2!)
    const hitCheck3 = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#hand-row .card-wrap')];
      const r3 = cards[3].getBoundingClientRect();
      const hit = document.elementFromPoint(r3.left + 8, r3.top + r3.height * 0.55)?.closest('.card-wrap');
      return { hitIdx: cards.indexOf(hit) };
    });
    if (hitCheck3.hitIdx !== 3) {
      errors.push(`NEIGHBOR_STEAL ${label}: expected card 3, got ${hitCheck3.hitIdx}`);
    }

    // Now click SAME spot on card 2 to DESELECT while cursor remains hovering on it!
    await page.mouse.click(card2.x, card2.y);
    await new Promise(r => setTimeout(r, 320));
    const deselState = await page.evaluate(() => {
      const c = document.querySelectorAll('#hand-row .card-wrap')[2];
      return {
        sel: c.classList.contains('selected'),
        justDesel: c.classList.contains('just-deselected'),
        top: Math.round(c.getBoundingClientRect().top)
      };
    });
    if (deselState.sel || Math.abs(deselState.top - card2.topRest) > 3) {
      errors.push(`DESELECT_STUCK ${label}: rest=${card2.topRest}, after=${JSON.stringify(deselState)}`);
    }

    // Verify clicking every card center hits the exact card index
    await page.mouse.move(10, 10);
    await new Promise(r => setTimeout(r, 220));
    const misclicks = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#hand-row .card-wrap')];
      const bad = [];
      cards.forEach((c, idx) => {
        const r = c.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width * 0.42, r.top + r.height * 0.55)?.closest('.card-wrap');
        const hi = cards.indexOf(hit);
        if (hi !== idx) bad.push({ idx, hitIdx: hi });
      });
      return bad;
    });
    if (misclicks.length > 0) errors.push(`MISCLICKS ${label}: ${JSON.stringify(misclicks)}`);
    console.log(`Card feel [${label}]:`, { hb, rest: card2.topRest, selTop: selState.top, deselTop: deselState.top, misclicks: misclicks.length });
  };

  const checkBanners = async (label) => {
    const res = await page.evaluate(async () => {
      const { showBanner, hideBanner } = await import('./src/render/director.js');
      const msgs = ['블라인드 격파!', '보스 등장: 진홍빛 심장', '상대 방해 [암흑 딜링]: 카드 2장 뒤집힘!'];
      const bad = [];
      for (const m of msgs) {
        showBanner(m, 'win', 3000);
        const r = document.getElementById('fx-banner').getBoundingClientRect();
        if (r.left < 4 || r.right > window.innerWidth - 4) {
          bad.push({ m, left: Math.round(r.left), right: Math.round(r.right), vpW: window.innerWidth });
        }
      }
      hideBanner();
      return bad;
    });
    if (res.length) errors.push(`BANNER_CLIP ${label}: ${JSON.stringify(res)}`);
  };

  const checkPanelNoClip = async (label) => {
    const info = await page.evaluate(() => {
      const pp = document.getElementById('phase-panel');
      return pp ? { scrollY: pp.scrollHeight - pp.clientHeight, h: pp.clientHeight, sh: pp.scrollHeight } : { scrollY: 0 };
    });
    console.log(`Panel fit [${label}]:`, info);
    if (info.scrollY > 2) errors.push(`PANEL_CLIP ${label}: scrollY=${info.scrollY}`);
  };

  // ── 1. Laptop 1280×720 Full Clipping & Feel Audit ─────────────────────────
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.click('#btn-new-game');
  await new Promise(r => setTimeout(r, 250));
  await page.click('#setup-start');
  await new Promise(r => setTimeout(r, 350));
  await checkPanelNoClip('laptop_1280_blind');
  await page.screenshot({ path: `${outDir}/laptop_1280_blind.png` });
  await checkOverflow('laptop_1280_blind');

  await page.click('[data-action="selectBlind"]');
  await new Promise(r => setTimeout(r, 600));
  await checkCardFeelAndHitBoxes('laptop_1280');
  await checkBanners('laptop_1280');

  // Cash Out fit on 1280×720
  await page.evaluate(async () => {
    const app = window.__app;
    const { getView } = await import('./src/core/index.js');
    app.state.phase = 'roundWon';
    app.state.cashOut = {
      rows: [{ label: '스몰 블라인드', amount: 3 }, { label: '남은 핸드', amount: 3 }, { label: '이자', amount: 2 }],
      total: 8
    };
    app.view = getView(app.state);
    app.render({ deal: false });
  });
  await new Promise(r => setTimeout(r, 400));
  await checkPanelNoClip('laptop_1280_cashout');

  // Shop fit on 1280×720
  await page.evaluate(async () => {
    const app = window.__app;
    const { enterShop, getView } = await import('./src/core/index.js');
    app.state.money = 35;
    enterShop(app.state);
    app.view = getView(app.state);
    app.render({ deal: false });
  });
  await new Promise(r => setTimeout(r, 350));
  await checkPanelNoClip('laptop_1280_shop');
  await page.screenshot({ path: `${outDir}/laptop_1280_shop.png` });
  await checkOverflow('laptop_1280_shop');

  // PvP Shop fit on 1280×720 (pick Opening Augment first!)
  await page.evaluate(() => window.__app.openPvp());
  await new Promise(r => setTimeout(r, 350));
  await page.click('#pvp-spar');
  await new Promise(r => setTimeout(r, 400));
  await page.click('#btn-pvp-end-round');
  await page.waitForFunction(() => !window.__app.busy && Boolean(document.getElementById('pvp-sd-bd')), { timeout: 12000 });
  await page.click('#pvp-sd-next');
  await new Promise(r => setTimeout(r, 350));
  if (await page.$('#pvp-aug-bd [data-aug]')) {
    await page.click('#pvp-aug-bd [data-aug]');
    await new Promise(r => setTimeout(r, 400));
    if (await page.$('#btn-pack-skip')) {
      await page.click('#btn-pack-skip');
      await new Promise(r => setTimeout(r, 350));
    }
  }
  await checkPanelNoClip('laptop_1280_pvp_shop');
  await page.screenshot({ path: `${outDir}/laptop_1280_pvp_shop.png` });
  await checkOverflow('laptop_1280_pvp_shop');

  // ── 2. Desktop 1920×1080 Showcase + Unclipped Floating Joker/Consumable Strips ──
  await page.setViewport({ width: 1920, height: 1080 });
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
    addConsumable(app.state, 'planet', 'jupiter');
    startBlind(app.state);
    app.selectedIds = app.state.hand.slice(0, 2);
    app.view = getView(app.state);
    app.go('run');
  });
  await new Promise(r => setTimeout(r, 550));
  await page.screenshot({ path: `${outDir}/pc_play.png` });
  await checkOverflow('pc_play');

  // Safe Joker & Consumable floating action strips (mounted on body -> ZERO rack clipping & NO accidental sell/consume!)
  const stripChecks = await page.evaluate(() => {
    const j0 = document.querySelector('#joker-rack .card-wrap');
    const jBefore = window.__app.state.jokers.length;
    j0.click();
    const jStripEl = document.querySelector('body > .inline-action-strip');
    const jRect = jStripEl ? jStripEl.getBoundingClientRect() : null;
    const jHit = jRect ? document.elementFromPoint(jRect.left + jRect.width / 2, jRect.top + jRect.height / 2) : null;
    const jStrip = Boolean(jStripEl && jRect.height >= 36 && jHit && jStripEl.contains(jHit));
    // Second click closes strip instead of selling!
    j0.click();
    const jClosed = !document.querySelector('body > .inline-action-strip');
    const jAfter = window.__app.state.jokers.length;

    const c0 = document.querySelector('#cons-rack .card-wrap');
    const cBefore = window.__app.state.consumables.length;
    c0.click();
    const cStripEl = document.querySelector('body > .inline-action-strip');
    const cRect = cStripEl ? cStripEl.getBoundingClientRect() : null;
    const cHit = cRect ? document.elementFromPoint(cRect.left + cRect.width / 2, cRect.top + cRect.height / 2) : null;
    const cBtns = [...(cStripEl?.querySelectorAll('button') || [])].map(b => b.textContent.trim());
    const cUnclipped = Boolean(cStripEl && cRect.height >= 36 && cHit && cStripEl.contains(cHit));
    const cAfter = window.__app.state.consumables.length;
    return { jStrip, jClosed, jKept: jBefore === jAfter, cBtns, cUnclipped, cKept: cBefore === cAfter };
  });
  console.log('Safe rack strips:', stripChecks);
  if (!stripChecks.jStrip || !stripChecks.jClosed || !stripChecks.jKept) errors.push(`JOKER_STRIP_FAIL: ${JSON.stringify(stripChecks)}`);
  if (!stripChecks.cKept || !stripChecks.cUnclipped || stripChecks.cBtns.length !== 2) errors.push(`CONS_STRIP_FAIL: ${JSON.stringify(stripChecks)}`);

  // Clear selections and run Desktop 1920 card feel check
  await page.evaluate(() => {
    window.__app.selectedIds = [];
    window.__app.render({ deal: false });
  });
  await new Promise(r => setTimeout(r, 300));
  await checkCardFeelAndHitBoxes('desktop_1920');

  // Real Play click scores > 0
  await page.evaluate(() => {
    window.__app.selectedIds = window.__app.state.hand.slice(0, 3);
    window.__app.render({ deal: false });
  });
  await page.click('#btn-play');
  await page.waitForFunction(() => !window.__app.busy, { timeout: 15000 });
  const scoreAfter = await page.evaluate(() => window.__app.state.roundScore);
  console.log('Real Play click roundScore:', scoreAfter);
  if (!(scoreAfter > 0)) errors.push(`PLAY_SCORE_FAIL: ${scoreAfter}`);

  // ── 3. Mobile 390×844 Feel, Hand Bounds, Banners, PvP & Shop ──────────────
  await page.setViewport({ width: 390, height: 844 });
  await page.evaluate(async () => {
    const app = window.__app;
    const { startBlind, getView } = await import('./src/core/index.js');
    startBlind(app.state);
    app.selectedIds = [];
    app.view = getView(app.state);
    app.render({ deal: false });
  });
  await new Promise(r => setTimeout(r, 400));
  await checkCardFeelAndHitBoxes('mobile_390');
  await checkBanners('mobile_390');

  await page.evaluate(async () => {
    const app = window.__app;
    app.toggleSelectCard(app.state.hand[1]);
    app.toggleSelectCard(app.state.hand[2]);
  });
  await new Promise(r => setTimeout(r, 300));
  await page.screenshot({ path: `${outDir}/mobile_play.png` });
  await checkOverflow('mobile_play');

  // Mobile Shop
  await page.evaluate(async () => {
    const app = window.__app;
    const { enterShop, getView } = await import('./src/core/index.js');
    app.state.money = 35;
    enterShop(app.state);
    app.view = getView(app.state);
    app.render({ deal: false });
  });
  await new Promise(r => setTimeout(r, 350));
  await page.screenshot({ path: `${outDir}/mobile_shop.png` });
  await checkOverflow('mobile_shop');

  // Mobile PvP Duel Table
  await page.evaluate(() => window.__app.openPvp());
  await new Promise(r => setTimeout(r, 300));
  await page.click('#pvp-spar');
  await new Promise(r => setTimeout(r, 600));
  await page.screenshot({ path: `${outDir}/mobile_pvp.png` });
  await checkOverflow('mobile_pvp');

  // Verify localStorage isolation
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
console.log('ALL INTERACTIVE UX ASSERTIONS & SCREENSHOTS PASSED -> /tmp/shots');
