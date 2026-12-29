/**
 * BALATRO-WEB AAA — Main Game Controller
 * Bridges verified pure BalatroEngine (engine-browser.js) with
 * AAAShaders, AAAudio, AAAArt, AAAPhysics, and AAADirector.
 * Saves strictly to `balatro_aaa_v1_save` (live `balatro_web_v8_save` untouched).
 */
(function () {
  'use strict';

  const E = window.BalatroEngine;
  const SAVE_KEY = 'balatro_aaa_v1_save';
  const OPTS_KEY = 'balatro_aaa_v1_opts';

  const BLIND_NAMES = ['스몰 블라인드', '빅 블라인드', '보스 블라인드'];
  const BLIND_REWARDS = [3, 4, 5];

  let opts = {
    palette: 'vivid4',
    crt: true,
    muted: false,
    volume: 0.68
  };

  let state = null;
  let selectedIds = [];
  let isScoring = false;
  let phase = 'title'; // title | play | cashout | shop | pack | gameover | victory
  let sortMode = 'rank';
  let packState = null;

  let swirl, flame, director;
  let lastFrame = performance.now();
  let chosenDeck = 'red';
  let chosenStake = 1;

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function loadOpts() {
    try {
      const raw = localStorage.getItem(OPTS_KEY);
      if (raw) Object.assign(opts, JSON.parse(raw));
    } catch (_) {}
    window.AAAudio.setMuted(opts.muted);
    window.AAAudio.setVolume(opts.volume);
    if (swirl) swirl.crtEnabled = opts.crt;
  }

  function saveOpts() {
    try { localStorage.setItem(OPTS_KEY, JSON.stringify(opts)); } catch (_) {}
  }

  function saveGame() {
    if (!state || phase === 'title') return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ state, phase, version: 1 }));
    } catch (_) {}
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.state ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function createRng() {
    const seed = Math.floor(Math.random() * 1e9) ^ Date.now();
    return E.createSeededRng(seed);
  }

  function pickBoss(ante) {
    const list = E.BOSS_DEFS;
    const finishers = list.filter(b => b.finisher);
    const regulars = list.filter(b => !b.finisher);
    const pool = (ante % 8 === 0 && finishers.length) ? finishers : regulars;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function startNewRun(deckId = chosenDeck, stake = chosenStake) {
    window.AAAudio.unlock();
    const rng = createRng();
    const deck = E.shuffleWithRng(E.createInitialDeck(deckId), rng);
    const dk = E.DECK_MAP[deckId] || E.DECK_DEFS[0];

    state = {
      deckId: dk.id,
      stake: stake || 1,
      ante: 1,
      blindIndex: 0,
      boss: pickBoss(1),
      score: 0,
      targetScore: 300,
      money: dk.id === 'yellow' ? 14 : 4,
      handSize: 8,
      maxHands: dk.id === 'blue' ? 5 : dk.id === 'black' ? 3 : 4,
      maxDiscards: dk.id === 'red' ? 4 : 3,
      handsLeft: dk.id === 'blue' ? 5 : dk.id === 'black' ? 3 : 4,
      discardsLeft: dk.id === 'red' ? 4 : 3,
      maxJokers: dk.id === 'black' ? 6 : 5,
      maxCons: 2,
      deck,
      drawPile: [],
      discardPile: [],
      hand: [],
      jokers: [],
      consumables: [],
      vouchers: [],
      handLevels: Object.fromEntries(E.HAND_DEFS.map(h => [h.id, 1])),
      handPlayCounts: {},
      playedHandsThisRound: [],
      lastPlayedHandType: null,
      lastConsumableUsed: null,
      rerollsThisShop: 0,
      activeTags: [],
      shop: null,
      grosExtinct: false,
      idolTarget: E.pickIdolTarget(deck, rng),
      crimsonDisabledId: null,
      bestHandScore: 0
    };

    // Starter gift: give 1 lively random common joker on fresh AAA preview? No, preserve pure Balatro rules!
    selectedIds = [];
    startBlind();
    $('title-overlay').classList.add('hidden');
    saveGame();
  }

  function startBlind() {
    phase = 'play';
    selectedIds = [];
    const rng = createRng();
    const isBoss = state.blindIndex === 2;
    if (isBoss && !state.boss) state.boss = pickBoss(state.ante);

    state.targetScore = E.calcTargetScore(state, state.ante, state.blindIndex);
    state.score = 0;
    state.handsLeft = (isBoss && state.boss.id === 'needle') ? 1 : state.maxHands;
    state.discardsLeft = (isBoss && state.boss.id === 'water') ? 0 : state.maxDiscards;
    state.playedHandsThisRound = [];
    state.discardPile = [];
    state.drawPile = E.shuffleWithRng(state.deck.map(c => ({ ...c })), rng);
    state.hand = [];
    state.shop = null;
    state.crimsonDisabledId = (isBoss && state.boss.id === 'crimson' && state.jokers.length)
      ? state.jokers[Math.floor(Math.random() * state.jokers.length)].id
      : null;

    drawUpTo(state.handSize);
    sortHand();

    // Update GPU atmosphere & audio mood
    if (isBoss) {
      swirl.setBossMood(state.boss.id);
      swirl.triggerFlash(0.28);
      window.AAAudio.setAmbient('boss');
      window.AAAudio.bossSlam();
      director.shake(12);
      const fb = $('fx-banner'); if (fb) fb.classList.remove('is-on');
      const bi = $('boss-intro');
      if (bi) {
        $('bi-name').textContent = state.boss.name;
        $('bi-desc').textContent = state.boss.desc;
        $('bi-goal').textContent = `목표 점수 ${E.formatScore(state.targetScore)}`;
        bi.classList.add('is-on');
        clearTimeout(bi._t);
        bi._t = setTimeout(() => bi.classList.remove('is-on'), 1650);
      }
    } else if (state.blindIndex === 1) {
      swirl.setMood('big');
      window.AAAudio.setAmbient('calm');
      director.showBanner(`앤티 ${state.ante} · 빅 블라인드`, `목표 ${E.formatScore(state.targetScore)}`, 'gold', 1100);
    } else {
      swirl.setMood('small');
      window.AAAudio.setAmbient('calm');
      director.showBanner(`앤티 ${state.ante} · 스몰 블라인드`, `목표 ${E.formatScore(state.targetScore)}`, 'gold', 1100);
    }

    flame.setFlame(0, 0);
    renderAll();
    saveGame();
  }

  function drawUpTo(count) {
    let dealt = 0;
    while (state.hand.length < count && state.drawPile.length > 0) {
      state.hand.push(state.drawPile.pop());
      window.AAAudio.cardDeal(dealt++);
    }
  }

  function sortHand() {
    if (!state || !state.hand) return;
    if (sortMode === 'suit') {
      state.hand.sort((a, b) => (E.SUIT_ORDER[a.suit] - E.SUIT_ORDER[b.suit]) || (b.rank - a.rank));
    } else {
      state.hand.sort((a, b) => (b.rank - a.rank) || (E.SUIT_ORDER[a.suit] - E.SUIT_ORDER[b.suit]));
    }
  }

  function updatePreview() {
    const handEl = $('eq-hand');
    const cEl = $('eq-chips');
    const mEl = $('eq-mult');
    if (!state || phase !== 'play') return;

    if (!selectedIds.length) {
      handEl.innerHTML = '카드 선택 대기';
      cEl.textContent = '0';
      mEl.textContent = '0';
      flame.setFlame(0, 0);
      return;
    }

    const sel = state.hand.filter(c => selectedIds.includes(c.id));
    const ev = E.evaluateHand(sel);
    if (!ev) return;
    const stats = E.getHandStats(state, ev.id);
    const lv = (state.handLevels && state.handLevels[ev.id]) || 1;
    let chips = stats.chips;
    let mult = stats.mult;
    if (state.blindIndex === 2 && state.boss && state.boss.id === 'flint') {
      chips = Math.max(1, Math.floor(chips / 2));
      mult = Math.max(1, Math.floor(mult / 2));
    }
    const hDef = E.HAND_MAP[ev.id]; handEl.innerHTML = `${hDef ? hDef.name : ev.id}<span>Lv.${lv}</span>`;
    cEl.textContent = String(chips);
    mEl.textContent = String(mult);

    const playBtn = $('btn-play');
    const blockedPsychic = state.blindIndex === 2 && state.boss && state.boss.id === 'psychic' && sel.length < 5;
    if (playBtn) playBtn.disabled = isScoring || sel.length === 0 || state.handsLeft <= 0 || blockedPsychic;

    // Gentle flame hint if base hand alone clears blind
    if (chips * mult >= state.targetScore - state.score && state.targetScore > state.score) {
      flame.setFlame(0.65, 0.25);
    } else {
      flame.setFlame(0, 0);
    }
  }

  function popCounter(chips, mult, handName, kind) {
    const cEl = $('eq-chips');
    const mEl = $('eq-mult');
    const hEl = $('eq-hand');
    if (hEl && handName) hEl.textContent = handName;
    if (cEl) {
      cEl.textContent = E.formatScore(Math.floor(chips));
      if (kind === 'chips' || kind === 'slam') {
        cEl.classList.remove('pop'); void cEl.offsetWidth; cEl.classList.add('pop');
      }
    }
    if (mEl) {
      mEl.textContent = mult % 1 ? mult.toFixed(1) : String(Math.floor(mult));
      if (kind === 'xmult' || kind === 'slam') { const sb = document.querySelector('.score-box'); if (sb) { sb.classList.remove('is-hit'); void sb.offsetWidth; sb.classList.add('is-hit'); } }
      if (kind === 'mult' || kind === 'xmult' || kind === 'slam') {
        mEl.classList.remove('pop'); void mEl.offsetWidth; mEl.classList.add('pop');
      }
    }
  }

  async function onPlayHand() {
    if (isScoring || phase !== 'play' || !selectedIds.length || state.handsLeft <= 0) return;
    window.AAAudio.unlock();
    isScoring = true;
    const ids = [...selectedIds];
    const playedCards = state.hand.filter(c => ids.includes(c.id));

    // Show played cards in the center arena during choreography
    const playedRow = $('played-row');
    playedRow.innerHTML = '';
    const palette = E.SUIT_PALETTES[opts.palette] || E.SUIT_PALETTES.vivid4;
    playedCards.forEach(c => {
      const el = createPlayingCardEl(c, palette, true);
      el.classList.add('in-play');
      playedRow.appendChild(el);
      window.AAAPhysics.bind(c.id, el);
    });

    const rng = createRng();
    const res = E.resolvePlayedHand(state, ids, rng);
    if (res.blocked) {
      isScoring = false;
      const reasonMsg = res.blockReason === 'psychic'
        ? '5장을 모두 선택해야 합니다'
        : res.blockReason === 'mouth'
          ? '이번 라운드에 허용된 족보만 낼 수 있습니다'
          : res.blockReason === 'eye'
            ? '이미 낸 족보는 중복 플레이할 수 없습니다'
            : '조건을 확인하세요';
      director.showBanner('플레이 불가', reasonMsg, 'boss', 1100);
      playedRow.innerHTML = '';
      return;
    }

    const handDef = E.HAND_MAP[res.handType] || (res.ev && E.HAND_MAP[res.ev.id]) || null;
    const handLvl = (state.handLevels && res.handType && state.handLevels[res.handType]) || 1;
    const baseChips = handDef ? (handDef.chips + (handLvl - 1) * (handDef.lChips || 10)) : 0;
    const baseMult = handDef ? (handDef.mult + (handLvl - 1) * (handDef.lMult || 1)) : 1;
    const handLabel = (res.ev && res.ev.name) || (handDef && handDef.name) || '핸드';
    const handScore = typeof res.finalScore === 'number' ? res.finalScore : Math.floor((res.chips || 0) * (res.mult || 1));

    // Temporarily render remaining hand visually without selected cards
    state.hand = state.hand.filter(c => !ids.includes(c.id));
    selectedIds = [];
    renderHand();

    await director.playEvents({
      events: res.events || [],
      baseChips,
      baseMult,
      handName: `${handLabel} Lv.${handLvl}`,
      targetScore: state.targetScore - state.score,
      totalScore: handScore,
      callbacks: {
        onUpdateCounter: popCounter,
        onFlash: (s) => swirl.triggerFlash(s),
        onFlame: (i, o) => flame.setFlame(i, o)
      }
    });

    // Apply verified engine next state
    state = res.nextState;
    state.bestHandScore = Math.max(state.bestHandScore || 0, handScore);
    playedRow.innerHTML = '';
    isScoring = false;

    renderHud();

    if (state.score >= state.targetScore) {
      window.AAAudio.blindClear();
      swirl.triggerFlash(0.36);
      director.showBanner('블라인드 클리어!', `+${E.formatScore(handScore)}점`, 'gold', 1100);
      setTimeout(() => openCashout(), 680);
    } else if (state.handsLeft <= 0) {
      phase = 'gameover';
      window.AAAudio.bossSlam();
      showGameOver();
    } else {
      const drawTarget = (state.blindIndex === 2 && state.boss && state.boss.id === 'serpent')
        ? state.hand.length + 3
        : state.handSize;
      drawUpTo(drawTarget);
      sortHand();
      renderAll();
      saveGame();
    }
  }

  function onDiscard() {
    if (isScoring || phase !== 'play' || !selectedIds.length || state.discardsLeft <= 0) return;
    window.AAAudio.unlock();
    const rng = createRng();
    const res = E.discardCards(state, selectedIds, rng);
    if (!res.ok) return;
    state = res.nextState;
    window.AAAudio.cardSlide();
    director.shake(3.5);
    selectedIds = [];
    const drawTarget = (state.blindIndex === 2 && state.boss && state.boss.id === 'serpent')
      ? state.hand.length + 3
      : state.handSize;
    drawUpTo(drawTarget);
    sortHand();
    renderAll();
    saveGame();
  }

  function openCashout() {
    phase = 'cashout';
    const rng = createRng();
    const res = E.resolveCashout(state, rng);
    state = res.nextState;
    const baseReward = BLIND_REWARDS[state.blindIndex] || 3;
    state.money += baseReward;

    const list = $('cashout-list');
    list.innerHTML = '';
    const rows = [
      [`${BLIND_NAMES[state.blindIndex]} 클리어`, `+$${baseReward}`],
      ...(res.breakdown || []).map(b => [b.label, `+$${b.amount}`])
    ];
    rows.forEach(([lbl, val], i) => {
      setTimeout(() => {
        window.AAAudio.coin(i);
        const r = document.createElement('div');
        r.className = 'cashout-row slam-in';
        r.innerHTML = `<span>${lbl}</span><strong>${val}</strong>`;
        list.appendChild(r);
        director.burst(window.innerWidth * 0.5, window.innerHeight * 0.44, '#fbbf24', 8, { speedMax: 220 });
      }, i * 180);
    });
    $('cashout-total').textContent = `보유 자금 $${state.money}`;
    $('cashout-overlay').classList.remove('hidden');
    renderHud();
    saveGame();
  }

  function pickShopVoucher(st) {
    const owned = new Set(st.vouchers || []);
    const pool = E.VOUCHER_DEFS.filter(v => {
      if (owned.has(v.id)) return false;
      const req = v.req || v.requires;
      if (req && !owned.has(req)) return false;
      return true;
    });
    if (!pool.length) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { id: pick.id, cost: E.applyDiscount(st, pick.cost || 10), sold: false };
  }

  function proceedToShop() {
    $('cashout-overlay').classList.add('hidden');
    if (state.blindIndex === 2 && state.ante === 8) {
      phase = 'victory';
      director.showBanner('런 승리!', '엔드리스 모드로 계속 도전할 수 있습니다', 'gold', 2200);
    }
    phase = 'shop';
    swirl.setMood('shop');
    window.AAAudio.setAmbient('calm');
    state.rerollsThisShop = 0;
    state = E.rollShopStock(state, true, createRng());
    if (state.shop && !state.shop.voucher) state.shop.voucher = pickShopVoucher(state);
    renderAll();
    saveGame();
  }

  function advanceNextBlind() {
    if (state.blindIndex < 2) {
      state.blindIndex++;
    } else {
      state.ante++;
      state.blindIndex = 0;
      state.boss = pickBoss(state.ante);
    }
    startBlind();
  }

  function showGameOver() {
    const el = $('gameover-overlay');
    $('go-stats').innerHTML = `
      <div class="cashout-row"><span>도달 앤티</span><strong>${state.ante} / 8</strong></div>
      <div class="cashout-row"><span>최고 핸드 점수</span><strong>${E.formatScore(state.bestHandScore || 0)}</strong></div>
      <div class="cashout-row"><span>보유 자금</span><strong>$${state.money}</strong></div>`;
    el.classList.remove('hidden');
  }

  // Tooltip
  function showTooltip(target, title, desc, meta = '') {
    const tt = $('tooltip');
    tt.innerHTML = `<div class="tt-title">${title}</div><div class="tt-desc">${desc}</div>${meta ? `<div class="tt-meta">${meta}</div>` : ''}`;
    const r = target.getBoundingClientRect();
    tt.style.left = `${Math.min(window.innerWidth - 230, Math.max(10, r.left + r.width / 2 - 110))}px`;
    tt.style.top = `${Math.max(10, r.top - 90)}px`;
    tt.classList.add('is-on');
  }
  function hideTooltip() { $('tooltip').classList.remove('is-on'); }

  // Element builders
  function createPlayingCardEl(card, palette, readonly = false) {
    const el = document.createElement('div');
    el.className = `p-card ${card.edition ? 'has-ed-' + card.edition : ''}`;
    el.dataset.cardId = card.id;
    const isDeb = state && E.isCardDebuffed(state, card);
    el.innerHTML = window.AAAArt.renderPlayingCardInner(card, palette, E.RANK_LABEL, isDeb);
    if (selectedIds.includes(card.id)) el.classList.add('is-selected');

    if (!readonly) {
      attachCardInteraction(el, card.id);
    }
    return el;
  }

  function attachCardInteraction(el, cardId) {
    let startX = 0, startY = 0, moved = false, dragIdx = -1;

    el.addEventListener('pointerdown', (e) => {
      if (isScoring || phase !== 'play') return;
      window.AAAudio.unlock();
      el.setPointerCapture(e.pointerId);
      startX = e.clientX; startY = e.clientY; moved = false;
      dragIdx = state.hand.findIndex(c => c.id === cardId);
      const b = window.AAAPhysics.get(cardId);
      if (b) { b.dragging = true; b.glare = 1; }
    });

    el.addEventListener('pointermove', (e) => {
      const b = window.AAAPhysics.get(cardId);
      if (!b || !b.dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 8) moved = true;
      if (!moved) return;

      b.tx += e.movementX;
      b.ty += e.movementY * 0.45;
      b.trot = Math.max(-18, Math.min(18, e.movementX * 0.65));

      // Live magnetic neighbor reorder
      const curIdx = state.hand.findIndex(c => c.id === cardId);
      const fanRect = $('fan-stage').getBoundingClientRect();
      const relX = e.clientX - fanRect.left;
      const n = state.hand.length;
      const targetIdx = Math.max(0, Math.min(n - 1, Math.floor((relX / Math.max(1, fanRect.width)) * n)));
      if (targetIdx !== curIdx && curIdx !== -1) {
        const [item] = state.hand.splice(curIdx, 1);
        state.hand.splice(targetIdx, 0, item);
        window.AAAudio.cardSlide();
        layoutCurrentFan();
      }
    });

    const endDrag = () => {
      const b = window.AAAPhysics.get(cardId);
      if (b) b.dragging = false;
      if (!moved) {
        toggleSelect(cardId);
      } else {
        layoutCurrentFan();
      }
    };

    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
  }

  function toggleSelect(cardId) {
    const idx = selectedIds.indexOf(cardId);
    const cardEl = document.querySelector(`[data-card-id="${cardId}"]`);
    const pan = cardEl ? (((cardEl.getBoundingClientRect().left + 40) / Math.max(1, window.innerWidth)) * 2 - 1) * 0.65 : 0;
    if (idx !== -1) {
      selectedIds.splice(idx, 1);
      window.AAAudio.cardSelect(false, pan);
    } else if (selectedIds.length < 5) {
      selectedIds.push(cardId);
      window.AAAudio.cardSelect(true, pan);
      window.AAAPhysics.impulse(cardId, { vy: -130, vscale: 1.2 });
    } else {
      director.shake(2.5);
      return;
    }
    const el = document.querySelector(`[data-card-id="${cardId}"]`);
    if (el) el.classList.toggle('is-selected', selectedIds.includes(cardId));
    layoutCurrentFan();
    updatePreview();
  }

  function layoutCurrentFan() {
    if (!state) return;
    const stage = $('fan-stage');
    if (!stage) return;
    const ids = state.hand.map(c => c.id);
    window.AAAPhysics.layoutFan(ids, new Set(selectedIds), stage.clientWidth || window.innerWidth);
  }

  // Renderers
  function renderHud() {
    if (!state) return;
    const isBoss = state.blindIndex === 2 && state.boss;
    const banner = $('blind-banner');
    banner.classList.toggle('is-boss', isBoss);
    banner.classList.toggle('is-big', !isBoss && state.blindIndex === 1);
    banner.classList.toggle('is-small', !isBoss && state.blindIndex === 0);
    const eqBox = document.querySelector('.eq-box');
    if (eqBox) eqBox.classList.toggle('has-selection', selectedIds.length > 0);
    $('blind-tag').textContent = `앤티 ${state.ante} · 스테이크 ${state.stake}`;
    $('blind-name').textContent = isBoss ? state.boss.name : BLIND_NAMES[state.blindIndex];
    $('blind-desc').textContent = isBoss ? state.boss.desc : (state.blindIndex === 1 ? '중간 난이도 블라인드' : '기본 블라인드');
    $('blind-goal').textContent = E.formatScore(state.targetScore);

    $('score-val').textContent = E.formatScore(state.score);
    const pct = state.targetScore > 0 ? Math.min(100, (state.score / state.targetScore) * 100) : 0;
    $('progress-fill').style.width = `${pct.toFixed(1)}%`;

    $('stat-hands').textContent = state.handsLeft;
    $('stat-discards').textContent = state.discardsLeft;
    $('stat-money').textContent = `$${state.money}`;
    $('stat-deck').textContent = `${state.drawPile.length}/${state.deck.length}`;
    $('joker-count').textContent = `${state.jokers.length}/${E.getEffectiveMaxJokers(state)}`;
    $('cons-count').textContent = `${state.consumables.length}/${E.getEffectiveMaxCons(state)}`;

    const discBtn = $('btn-discard');
    if (discBtn) discBtn.disabled = isScoring || phase !== 'play' || state.discardsLeft <= 0 || !selectedIds.length;
    updatePreview();
  }

  function renderJokersAndCons() {
    const jRow = $('joker-row');
    jRow.innerHTML = '';
    state.jokers.forEach((j, idx) => {
      const def = E.JOKER_MAP[j.id] || { id: j.id, name: j.id, desc: '', rarity: 1 };
      const el = document.createElement('div');
      el.className = `j-card ${j.edition ? 'has-ed-' + j.edition : ''}`;
      el.dataset.jokerId = j.id;
      const disabled = state.crimsonDisabledId === j.id;
      el.innerHTML = window.AAAArt.renderJokerCardInner(j, def, disabled);
      el.addEventListener('pointerenter', () => {
        showTooltip(el, def.name, def.desc || '', `판매가 $${E.getJokerSellPrice(j)} (클릭: 판매)`);
      });
      el.addEventListener('pointerleave', hideTooltip);
      el.addEventListener('click', () => {
        if (confirm(`${def.name} 조커를 $${E.getJokerSellPrice(j)}에 판매할까요?`)) {
          const res = E.sellJoker(state, j.uid || idx);
          if (res.ok) {
            state = res.nextState;
            window.AAAudio.coin(0);
            hideTooltip();
            renderAll();
            saveGame();
          }
        }
      });
      jRow.appendChild(el);
      window.AAAPhysics.bind(`j-${j.id}-${idx}`, el);
    });
    const maxJ = E.getEffectiveMaxJokers(state);
    for (let i = state.jokers.length; i < maxJ; i++) {
      const gh = document.createElement('div');
      gh.className = 'slot-ghost joker-ghost';
      gh.setAttribute('aria-hidden', 'true');
      gh.innerHTML = '<span>JOKER</span>';
      jRow.appendChild(gh);
    }

    const cRow = $('cons-row');
    cRow.innerHTML = '';
    state.consumables.forEach((c, idx) => {
      const def = c.kind === 'planet' ? E.HAND_MAP[c.id] : c.kind === 'spectral' ? E.SPECTRAL_MAP[c.id] : E.TAROT_MAP[c.id];
      const el = document.createElement('div');
      el.className = 'c-card';
      el.innerHTML = window.AAAArt.renderConsumableInner(c, def);
      el.addEventListener('pointerenter', () => {
        showTooltip(el, def ? def.name : c.id, def ? (def.desc || `${def.name} 족보 레벨 +1`) : '', '클릭: 사용');
      });
      el.addEventListener('pointerleave', hideTooltip);
      el.addEventListener('click', () => {
        const res = E.applyTarotOrSpectral(state, c.kind, c.id, selectedIds, createRng());
        if (res.ok) {
          state = res.nextState;
          window.AAAudio.multHit(3);
          director.showBanner(def ? def.name : c.id, '효과 발동!', 'gold', 900);
          hideTooltip();
          selectedIds = [];
          renderAll();
          saveGame();
        }
      });
      cRow.appendChild(el);
    });
    const maxC = E.getEffectiveMaxCons(state);
    for (let i = state.consumables.length; i < maxC; i++) {
      const gh = document.createElement('div');
      gh.className = 'slot-ghost cons-ghost';
      gh.setAttribute('aria-hidden', 'true');
      gh.innerHTML = '<span>✦</span>';
      cRow.appendChild(gh);
    }
  }

  function renderHand() {
    const stage = $('fan-stage');
    stage.innerHTML = '';
    const palette = E.SUIT_PALETTES[opts.palette] || E.SUIT_PALETTES.vivid4;
    const activeIds = new Set();
    state.hand.forEach(c => {
      const el = createPlayingCardEl(c, palette, false);
      stage.appendChild(el);
      window.AAAPhysics.bind(c.id, el);
      activeIds.add(c.id);
    });
    layoutCurrentFan();
  }

  function renderShop() {
    const arena = $('arena-body');
    if (phase !== 'shop' || !state.shop) {
      arena.innerHTML = `<div class="played-row" id="played-row"></div>`;
      return;
    }
    const rerollCost = E.getRerollCost(state);
    const items = (state.shop.items || state.shop.cards || []);
    const htmlCards = items.map((it, i) => {
      if (it.sold) return '';
      const def = it.kind === 'joker' ? E.JOKER_MAP[it.id]
        : it.kind === 'planet' ? E.HAND_MAP[it.id]
        : it.kind === 'spectral' ? E.SPECTRAL_MAP[it.id]
        : E.TAROT_MAP[it.id];
      const name = def ? def.name : it.id;
      const desc = def ? (def.desc || `${def.name} 레벨업`) : it.kind;
      const cost = it.cost || it.price || 4;
      const art = it.kind === 'joker' && def
        ? `<div class="shop-art">${window.AAAArt.renderJokerCardInner(it, def, false)}</div>`
        : `<div class="shop-art-sm">${window.AAAArt.renderConsumableInner(it, def)}</div>`;
      return `
        <div class="shop-item">
          ${art}
          <div class="shop-item-name">${name}</div>
          <div class="shop-item-desc">${desc}</div>
          <button class="buy-btn" data-shop-idx="${i}" ${state.money < cost ? 'disabled' : ''}>$${cost} 구매</button>
        </div>`;
    }).join('');

    arena.innerHTML = `
      <div class="shop-panel">
        <div class="shop-head">
          <div class="shop-title">상점 · 자금 $${state.money}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="hud-btn" id="btn-reroll" ${state.money < rerollCost ? 'disabled' : ''}>리롤 $${rerollCost}</button>
            <button class="btn-primary btn-gold" id="btn-next-blind" style="padding:10px 18px;font-size:13px">다음 블라인드 →</button>
          </div>
        </div>
        <div class="shop-grid">${htmlCards || '<div style="opacity:.6;font-size:13px">진열된 상품을 모두 구매했습니다.</div>'}</div>
        <div class="shop-bottom-row">
          <div class="shop-voucher-slot">${(() => {
            const v = state.shop && state.shop.voucher;
            if (!v || v.sold) {
              return `<div class="voucher-empty">바우처<br><span>${v && v.sold ? '구매 완료' : '소진'}</span></div>`;
            }
            const vDef = E.VOUCHER_MAP[v.id] || { id: v.id, name: v.id, desc: '', cost: 10 };
            const vCost = E.applyDiscount(state, vDef.cost || 10);
            return `<div class="voucher-card">
              <div class="voucher-tag">바우처</div>
              ${window.AAAArt.voucherArtSvg(vDef.id)}
              <div class="shop-item-name">${vDef.name}</div>
              <div class="shop-item-desc">${vDef.desc}</div>
              <button class="buy-btn voucher-buy" data-voucher-id="${vDef.id}" ${state.money < vCost ? 'disabled' : ''}>$${vCost} 구매</button>
            </div>`;
          })()}</div>
          <div class="shop-packs">${(state.shop.packs || []).map((pk, pi) => {
          if (pk.bought || pk.sold) return '';
          const pDef = E.PACK_MAP[pk.id] || { id: pk.id, name: pk.id, cat: 'arcana', cost: 4 };
          const pCost = pk.cost || pDef.cost || 4;
          const tier = pDef.id.startsWith('mega') ? 'mega' : pDef.id.startsWith('jumbo') ? 'jumbo' : 'normal';
          return `<div class="pack-card">
            ${window.AAAArt.packArtSvg(pDef.cat || pDef.kind || 'arcana', tier)}
            <div class="pack-name">${pDef.name}</div>
            <button class="buy-btn" data-pack-idx="${pi}" ${state.money < pCost ? 'disabled' : ''}>$${pCost} 개봉</button>
          </div>`;
        }).join('')}</div>
        </div>
      </div>`;

    $('btn-reroll')?.addEventListener('click', () => {
      const cost = E.getRerollCost(state);
      if (state.money < cost) return;
      state.money -= cost;
      state.rerollsThisShop = (state.rerollsThisShop || 0) + 1;
      const prevVoucher = state.shop && state.shop.voucher;
      const prevPacks = state.shop && state.shop.packs;
      state = E.rollShopStock(state, false, createRng());
      if (state.shop) { if (prevVoucher) state.shop.voucher = prevVoucher; if (prevPacks) state.shop.packs = prevPacks; }
      window.AAAudio.cardSlide();
      renderAll();
      saveGame();
    });
    $('btn-next-blind')?.addEventListener('click', advanceNextBlind);
    arena.querySelectorAll('[data-voucher-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const vid = btn.dataset.voucherId;
        const res = E.buyVoucher(state, vid);
        if (res.ok) {
          state = res.nextState;
          if (state.shop && state.shop.voucher) state.shop.voucher.sold = true;
          // Refresh prices if clearance sale bought
          const vDef = E.VOUCHER_MAP[vid];
          window.AAAudio.rareStab(0);
          swirl.triggerFlash(0.24);
          director.burst(window.innerWidth * 0.42, window.innerHeight * 0.62, '#fbbf24', 22, { speedMax: 300 });
          director.showBanner(vDef ? vDef.name : vid, '바우처 효과 영구 적용!', 'gold', 1200);
          renderAll();
          saveGame();
        }
      });
    });
    arena.querySelectorAll('[data-pack-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pi = Number(btn.dataset.packIdx);
        const pk = state.shop && state.shop.packs && state.shop.packs[pi];
        if (!pk || pk.bought) return;
        const pDef = E.PACK_MAP[pk.id] || { id: pk.id, name: pk.id, cost: 4 };
        const pCost = pk.cost || pDef.cost || 4;
        if (state.money < pCost) return;
        const res = E.openBoosterPack(state, pk.id, createRng());
        const nextPack = res && (res.packState || res.pack);
        if (res && res.ok && nextPack) {
          state = res.nextState;
          state.money = Math.max(0, (state.money || 0) - pCost);
          if (state.shop && state.shop.packs && state.shop.packs[pi]) {
            state.shop.packs[pi].bought = true;
          }
          packState = nextPack;
          window.AAAudio.packTear();
          swirl.triggerFlash(0.24);
          director.shake(6);
          director.burst(window.innerWidth * 0.5, window.innerHeight * 0.5, '#fde047', 24, { speedMax: 340 });
          openPackModal(pDef, nextPack);
          renderAll();
          saveGame();
        } else {
          director.showBanner('개봉 불가', '부스터 팩을 열 수 없습니다', 'boss', 900);
        }
      });
    });
    arena.querySelectorAll('[data-shop-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.shopIdx);
        const stockSrc = state.shop && (state.shop.items || state.shop.cards);
        if (Array.isArray(stockSrc)) state.shopStock = stockSrc;
        const res = E.buyShopItem(state, idx, createRng());
        if (res.ok) {
          state = res.nextState;
          if (state.shop && Array.isArray(state.shopStock)) {
            if (Array.isArray(state.shop.items)) state.shop.items = state.shopStock;
            else state.shop.cards = state.shopStock;
          }
          const br = btn.getBoundingClientRect();
          window.AAAudio.coin(0);
          window.AAAudio.shopBell();
          director.burst(br.left + br.width / 2, br.top + br.height / 2, '#fbbf24', 14, { speedMax: 220 });
          renderAll();
          saveGame();
        } else {
          const msg = res.error === 'JOKER_SLOTS_FULL'
            ? '조커 슬롯이 가득 찼습니다'
            : res.error === 'CONSUMABLE_SLOTS_FULL'
              ? '소모품 슬롯이 가득 찼습니다'
              : res.error === 'INSUFFICIENT_FUNDS'
                ? '자금이 부족합니다'
                : '자금/슬롯을 확인하세요';
          director.showBanner('구매 불가', msg, 'boss', 900);
        }
      });
    });
  }

  function openPackModal(pDef, pack) {
    const ov = $('pack-overlay');
    const grid = $('pack-reveal-grid');
    if (!pack) return;
    const picksLeft = pack.picksLeft != null ? pack.picksLeft : (pack.pickCount || 1);
    $('pack-title').textContent = pDef.name || '부스터 팩 개봉';
    $('pack-sub').textContent = `선택 가능: ${picksLeft}장`;
    grid.innerHTML = '';
    (pack.options || []).forEach((opt, i) => {
      const def = opt.kind === 'joker' ? E.JOKER_MAP[opt.id]
        : opt.kind === 'planet' ? E.HAND_MAP[opt.id]
        : opt.kind === 'spectral' ? E.SPECTRAL_MAP[opt.id]
        : opt.kind === 'tarot' ? E.TAROT_MAP[opt.id] : null;
      const name = def ? def.name : (opt.rank ? `${E.RANK_LABEL[opt.rank] || opt.rank}${E.SUIT_SYMBOL[opt.suit] || ''}` : opt.id);
      const desc = def ? (def.desc || `${def.name} +1 Lv`) : (opt.enh || opt.kind || '');
      const card = document.createElement('div');
      card.className = 'pack-pick';
      card.style.animationDelay = `${i * 75}ms`;
      card.innerHTML = `<div class="shop-item-name">${name}</div><div class="shop-item-desc">${desc}</div>`;
      card.addEventListener('click', () => {
        const res = E.pickBoosterOption(state, pack, i, selectedIds, createRng());
        if (res.ok) {
          state = res.nextState;
          window.AAAudio.shopBell();
          const nextPack = res.packState;
          if (nextPack && nextPack.picksLeft > 0 && Array.isArray(nextPack.options) && nextPack.options.length > 0) {
            packState = nextPack;
            openPackModal(pDef, nextPack);
          } else {
            packState = null;
            ov.classList.add('hidden');
          }
          renderAll();
          saveGame();
        } else {
          const msg = res.error === 'JOKER_SLOTS_FULL'
            ? '조커 슬롯이 가득 찼습니다'
            : res.error === 'CONSUMABLE_SLOTS_FULL'
              ? '소모품 슬롯이 가득 찼습니다'
              : '선택할 수 없습니다';
          director.showBanner('선택 불가', msg, 'boss', 900);
        }
      });
      grid.appendChild(card);
    });
    $('btn-pack-skip').onclick = () => {
      packState = null;
      ov.classList.add('hidden');
    };
    ov.classList.remove('hidden');
  }

  function renderAll() {
    if (!state) return;
    renderHud();
    renderJokersAndCons();
    renderShop();
    if (phase === 'play') renderHand();
    else $('fan-stage').innerHTML = '';
    $('fan-stage').style.display = phase === 'play' ? 'flex' : 'none';
    $('hand-controls').style.display = phase === 'play' ? 'flex' : 'none';
  }

  function buildHeroFan() {
    const fan = $('hero-fan');
    if (!fan) return;
    const pal = E.SUIT_PALETTES[opts.palette] || E.SUIT_PALETTES.vivid4;
    const items = [
      `<div class="hero-card is-hq">${window.AAAArt.renderCardBack()}</div>`,
      `<div class="hero-card is-hq">${window.AAAArt.renderPlayingCardInner({ id: 'h2', rank: 12, suit: 'H' }, pal, E.RANK_LABEL, false)}</div>`,
      `<div class="hero-card is-hq hero-center">${window.AAAArt.renderJokerCardInner({ id: 'joker' }, { id: 'joker', name: '조커', rarity: 1 }, false)}</div>`,
      `<div class="hero-card is-hq">${window.AAAArt.renderPlayingCardInner({ id: 'h4', rank: 14, suit: 'S' }, pal, E.RANK_LABEL, false)}</div>`,
      `<div class="hero-card is-hq">${window.AAAArt.renderPlayingCardInner({ id: 'h5', rank: 13, suit: 'S' }, pal, E.RANK_LABEL, false)}</div>`
    ];
    fan.innerHTML = items.join('');
  }

  function buildTitleScreen() {
    buildHeroFan();
    const grid = $('deck-grid');
    grid.innerHTML = E.DECK_DEFS.map(d => `
      <button class="deck-chip ${d.id === chosenDeck ? 'is-sel' : ''}" data-deck="${d.id}">
        <b>${d.name}</b><span>${d.desc}</span>
      </button>`).join('');
    grid.querySelectorAll('[data-deck]').forEach(b => {
      b.addEventListener('click', () => {
        chosenDeck = b.dataset.deck;
        grid.querySelectorAll('[data-deck]').forEach(x => x.classList.toggle('is-sel', x.dataset.deck === chosenDeck));
        window.AAAudio.cardSelect(true);
      });
    });

    const saved = loadSave();
    const contBtn = $('btn-continue');
    if (saved) {
      contBtn.style.display = 'inline-flex';
      contBtn.textContent = `이어하기 (앤티 ${saved.state.ante} · $${saved.state.money})`;
      contBtn.onclick = () => {
        window.AAAudio.unlock();
        state = saved.state;
        phase = saved.phase === 'title' ? 'play' : saved.phase;
        $('title-overlay').classList.add('hidden');
        if (state.blindIndex === 2 && state.boss) swirl.setBossMood(state.boss.id);
        else swirl.setMood(phase === 'shop' ? 'shop' : state.blindIndex === 1 ? 'big' : 'small');
        renderAll();
      };
    } else {
      contBtn.style.display = 'none';
    }
  }

  // Single unified 60–120fps rAF loop
  function frame(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    swirl.tick(dt);
    flame.tick(dt);
    window.AAAPhysics.tick(dt);
    director.tick(dt);
    requestAnimationFrame(frame);
  }

  function init() {
    swirl = new window.AAAShaders.SwirlEngine($('swirl-canvas'));
    flame = new window.AAAShaders.FlameRenderer($('flame-canvas'));
    director = new window.AAADirector($('particle-canvas'), $('stage'));
    loadOpts();
    buildTitleScreen();

    // Wire buttons
    $('btn-start-run').addEventListener('click', () => startNewRun(chosenDeck, chosenStake));
    $('btn-play').addEventListener('click', onPlayHand);
    $('btn-discard').addEventListener('click', onDiscard);
    $('btn-sort-rank').addEventListener('click', () => { sortMode = 'rank'; sortHand(); renderHand(); window.AAAudio.cardSlide(); });
    $('btn-sort-suit').addEventListener('click', () => { sortMode = 'suit'; sortHand(); renderHand(); window.AAAudio.cardSlide(); });
    $('btn-cashout-next').addEventListener('click', proceedToShop);
    $('btn-go-retry').addEventListener('click', () => { $('gameover-overlay').classList.add('hidden'); startNewRun(chosenDeck, chosenStake); });

    // Audio toggle
    $('btn-audio').addEventListener('click', () => {
      opts.muted = !opts.muted;
      window.AAAudio.setMuted(opts.muted);
      $('btn-audio').textContent = opts.muted ? '음소거됨' : '사운드 켜짐';
      saveOpts();
    });
    // CRT toggle
    $('btn-crt').addEventListener('click', () => {
      opts.crt = !opts.crt;
      swirl.crtEnabled = opts.crt;
      $('btn-crt').textContent = opts.crt ? 'CRT 켜짐' : 'CRT 꺼짐';
      saveOpts();
    });
    // Palette cycle
    $('btn-palette').addEventListener('click', () => {
      const keys = Object.keys(E.SUIT_PALETTES);
      opts.palette = keys[(keys.indexOf(opts.palette) + 1) % keys.length];
      if (state) renderHand();
      saveOpts();
    });
    // Menu / Title
    $('btn-menu').addEventListener('click', () => {
      phase = 'title';
      swirl.setMood('title');
      buildTitleScreen();
      $('title-overlay').classList.remove('hidden');
    });

    window.addEventListener('resize', () => {
      if (state && phase === 'play') layoutCurrentFan();
    });

    // Expose read-only debug/QA handle
    window.__AAA = { getState: () => state, getPhase: () => phase, startNewRun, openShop: () => { if (!state) return; phase = 'shop'; swirl.setMood('shop'); state.money = Math.max(state.money, 40); state = E.rollShopStock(state, true, createRng()); if (state.shop && !state.shop.voucher) state.shop.voucher = pickShopVoucher(state); renderAll(); }, forceBoss: (id) => {
      if (!state) return;
      state.blindIndex = 2;
      state.boss = E.BOSS_DEFS.find(b => b.id === id) || E.BOSS_DEFS[0];
      startBlind();
    }, grantTestHand: () => {
      if (!state) return;
      state.jokers = [
        { id: 'joker', uid: 'tj1', edition: 'holo' },
        { id: 'baron', uid: 'tj2', edition: 'poly' },
        { id: 'cavendish', uid: 'tj3', edition: 'foil' },
        { id: 'blueprint', uid: 'tj4', edition: 'neg' }
      ];
      if (state.hand[0]) { state.hand[0].edition = 'poly'; state.hand[0].enh = 'glass'; state.hand[0].seal = 'red'; }
      if (state.hand[1]) { state.hand[1].edition = 'holo'; state.hand[1].enh = 'mult'; state.hand[1].seal = 'gold'; }
      if (state.hand[2]) { state.hand[2].edition = 'foil'; state.hand[2].enh = 'bonus'; }
      if (state.hand[3]) { state.hand[3].enh = 'steel'; }
      renderAll();
    }};

    requestAnimationFrame(frame);
  }

  window.addEventListener('DOMContentLoaded', init);
})();
