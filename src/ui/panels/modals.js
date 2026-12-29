/**
 * ROYAL FLUSH — Modals: Run Info / Deck Viewer, Collection, Options & Game Over / Victory
 */
import { DATA } from '../../core/index.js';
import { createCardElement } from '../../render/cardView.js';
import { createBossMedallionSvg } from '../../render/cardArt.js';
import { formatNumber } from '../format.js';
import { escapeHtml, renderMarkup } from '../markup.js';
import { sfx } from '../../audio/index.js';

function getModalRoot() {
  return document.getElementById('modal-root');
}

export function closeModal() {
  const root = getModalRoot();
  if (root) root.innerHTML = '';
}

function mountBackdrop(html) {
  const root = getModalRoot();
  if (!root) return null;
  root.innerHTML = `<div class="modal-backdrop" id="modal-bd">${html}</div>`;
  const bd = root.querySelector('#modal-bd');
  bd.addEventListener('click', (e) => {
    if (e.target === bd) { sfx('button'); closeModal(); }
  });
  bd.querySelector('[data-close-modal]')?.addEventListener('click', () => {
    sfx('button');
    closeModal();
  });
  return bd;
}

export function openRunInfoModal(app, initialTab = 'hands') {
  const { state, view } = app;
  if (!state || !view) return;
  let tab = initialTab;

  function render() {
    let body = '';
    if (tab === 'hands') {
      body = `
        <table class="hands-table">
          <thead><tr><th>족보</th><th>레벨</th><th>칩 × 배수</th><th>플레이 횟수</th></tr></thead>
          <tbody>
            ${view.handLevels.filter(h => !h.secret || h.played > 0).map(h => `
              <tr>
                <td><strong>${escapeHtml(h.name)}</strong></td>
                <td><span style="color:#67d9e8">Lv.${h.level}</span></td>
                <td style="font-family:var(--font-num);font-weight:900">
                  <span class="mk-chips">${h.curChips}</span> × <span class="mk-mult">${h.curMult}</span>
                </td>
                <td>${h.played}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    } else if (tab === 'deck') {
      const suits = [['S', '♠ 스페이드'], ['H', '♥ 하트'], ['C', '♣ 클럽'], ['D', '♦ 다이아몬드']];
      const rankLbl = { 2:'2',3:'3',4:'4',5:'5',6:'6',7:'7',8:'8',9:'9',10:'10',11:'J',12:'Q',13:'K',14:'A' };
      const allCards = Object.values(state.cards);
      const inDeckSet = new Set(state.deck);
      body = suits.map(([s, label]) => {
        const list = allCards.filter(c => c.suit === s).sort((a, b) => b.rank - a.rank);
        return `
          <div class="deck-suit-group">
            <div class="deck-suit-title">${label} (${list.length}장)</div>
            <div class="deck-mini-grid">
              ${list.map(c => {
                const used = !inDeckSet.has(c.id);
                const enh = c.enhancement ? `·${c.enhancement[0].toUpperCase()}` : '';
                return `<span class="deck-mini-card ${s} ${used ? 'used' : ''}">${c.enhancement === 'stone' ? '석' : rankLbl[c.rank]}${enh}</span>`;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');
    } else {
      const curBoss = state.blinds?.[2]?.bossId ? DATA.BOSS_MAP[state.blinds[2].bossId] : null;
      body = `
        <div style="display:flex;flex-direction:column;gap:10px">
          <div class="opt-row">
            <div style="display:flex;align-items:center;gap:12px">
              <div style="width:52px;height:52px">${createBossMedallionSvg(curBoss)}</div>
              <div>
                <div style="font-size:16px;font-weight:700;color:var(--brass-100)">이번 앤티 보스: ${curBoss?.name || '-'}</div>
                <div style="font-size:13px">${renderMarkup(curBoss?.desc || '')}</div>
              </div>
            </div>
          </div>
          <div class="shop-section-label">보유 바우처 (${state.vouchers.length})</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            ${state.vouchers.length ? state.vouchers.map(id => {
              const v = DATA.VOUCHER_MAP[id];
              return `<span class="tt-tag" style="padding:6px 10px;font-size:13px">${v?.name || id}</span>`;
            }).join('') : '<span class="phase-sub">아직 획득한 바우처가 없습니다.</span>'}
          </div>
          <div class="shop-section-label">런 시드</div>
          <div style="font-family:var(--font-display);font-size:18px;color:var(--brass-300)">${escapeHtml(state.seed)}</div>
        </div>
      `;
    }

    const bd = mountBackdrop(`
      <div class="modal-card wood-panel" role="dialog" aria-label="런 정보">
        <div class="modal-head">
          <h2 class="modal-title">런 정보 · RUN INFO</h2>
          <button type="button" class="btn-casino btn-dark" data-close-modal>닫기</button>
        </div>
        <div class="tabs-bar">
          <button type="button" class="tab-btn ${tab === 'hands' ? 'active' : ''}" data-tab="hands">족보 레벨</button>
          <button type="button" class="tab-btn ${tab === 'deck' ? 'active' : ''}" data-tab="deck">전체 덱 (${Object.keys(state.cards).length}장)</button>
          <button type="button" class="tab-btn ${tab === 'boss' ? 'active' : ''}" data-tab="boss">보스 · 바우처</button>
        </div>
        <div>${body}</div>
      </div>
    `);
    bd.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        sfx('button');
        tab = btn.dataset.tab;
        render();
      });
    });
  }
  render();
}

export function openCollectionModal() {
  let tab = 'jokers';
  const tabs = [
    ['jokers', `조커 (${DATA.JOKERS.length})`],
    ['tarots', `타로 (${DATA.TAROTS.length})`],
    ['planets', `행성 (${DATA.PLANETS.length})`],
    ['spectrals', `스펙트럴 (${DATA.SPECTRALS.length})`],
    ['vouchers', `바우처 (${DATA.VOUCHERS.length})`],
    ['bosses', `보스 (${DATA.BOSSES.length})`]
  ];

  function render() {
    const bd = mountBackdrop(`
      <div class="modal-card wood-panel" role="dialog" aria-label="컬렉션">
        <div class="modal-head">
          <h2 class="modal-title">컬렉션 · COLLECTION</h2>
          <button type="button" class="btn-casino btn-dark" data-close-modal>닫기</button>
        </div>
        <div class="tabs-bar">
          ${tabs.map(([id, lbl]) => `<button type="button" class="tab-btn ${tab === id ? 'active' : ''}" data-tab="${id}">${lbl}</button>`).join('')}
        </div>
        <div class="collection-grid" id="col-grid"></div>
      </div>
    `);

    const grid = bd.querySelector('#col-grid');
    if (tab === 'jokers') {
      for (const j of DATA.JOKERS) grid.appendChild(createCardElement('joker', { id: j.id }));
    } else if (tab === 'tarots') {
      for (const t of DATA.TAROTS) grid.appendChild(createCardElement('tarot', { id: t.id }));
    } else if (tab === 'planets') {
      for (const p of DATA.PLANETS) grid.appendChild(createCardElement('planet', { id: p.id }));
    } else if (tab === 'spectrals') {
      for (const s of DATA.SPECTRALS) grid.appendChild(createCardElement('spectral', { id: s.id }));
    } else if (tab === 'vouchers') {
      for (const v of DATA.VOUCHERS) grid.appendChild(createCardElement('voucher', { id: v.id }));
    } else if (tab === 'bosses') {
      grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(220px, 1fr))';
      for (const b of DATA.BOSSES) {
        const el = document.createElement('div');
        el.className = 'opt-row';
        el.style.width = '100%';
        el.innerHTML = `<div style="width:44px;height:44px;flex:0 0 44px">${createBossMedallionSvg(b)}</div>
          <div style="flex:1;min-width:0"><strong style="color:var(--brass-100)">${b.name}</strong><div style="font-size:12px">${renderMarkup(b.desc)}</div></div>`;
        grid.appendChild(el);
      }
    }

    bd.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        sfx('button');
        tab = btn.dataset.tab;
        render();
      });
    });
  }
  render();
}

export function openOptionsModal(app) {
  const o = app.options;
  const bd = mountBackdrop(`
    <div class="modal-card wood-panel" style="width:min(540px,95vw)" role="dialog" aria-label="설정">
      <div class="modal-head">
        <h2 class="modal-title">설정 · OPTIONS</h2>
        <button type="button" class="btn-casino btn-dark" data-close-modal>닫기</button>
      </div>
      <div class="opts-grid">
        <div class="opt-row">
          <span>마스터 볼륨</span>
          <input type="range" id="opt-master" min="0" max="1" step="0.05" value="${o.master}" />
        </div>
        <div class="opt-row">
          <span>배경 음악 (라운지 재즈)</span>
          <input type="range" id="opt-music" min="0" max="1" step="0.05" value="${o.music}" />
        </div>
        <div class="opt-row">
          <span>효과음 (SFX)</span>
          <input type="range" id="opt-sfx" min="0" max="1" step="0.05" value="${o.sfx}" />
        </div>
        <div class="opt-row">
          <span>게임 속도</span>
          <div style="display:flex;gap:6px">
            ${[1, 2, 4].map(sp => `<button type="button" class="tab-btn ${o.speed === sp ? 'active' : ''}" data-speed="${sp}">${sp}×</button>`).join('')}
          </div>
        </div>
        <div class="opt-row">
          <span>화면 흔들림 (Shake)</span>
          <button type="button" class="tab-btn ${o.shake ? 'active' : ''}" id="opt-shake">${o.shake ? '켜짐' : '꺼짐'}</button>
        </div>
        <div class="opt-row">
          <span>CRT 스캔라인</span>
          <button type="button" class="tab-btn ${o.crt ? 'active' : ''}" id="opt-crt">${o.crt ? '켜짐' : '꺼짐'}</button>
        </div>
        <div class="opt-row">
          <span>4색 고대비 문양 점</span>
          <button type="button" class="tab-btn ${o.suits4 ? 'active' : ''}" id="opt-suits4">${o.suits4 ? '켜짐' : '꺼짐'}</button>
        </div>
        <div class="opt-row">
          <span>온라인 1대1 PvP</span>
          <button type="button" class="btn-casino btn-royal" id="opt-pvp" style="min-height:36px;padding:6px 14px">PvP 로비 열기</button>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;gap:10px;padding-top:6px">
        <button type="button" class="btn-casino btn-mult" id="opt-reset" style="font-size:13px">현재 v9 저장 초기화</button>
        <button type="button" class="btn-casino btn-dark" id="opt-home" style="font-size:13px">타이틀 화면으로</button>
      </div>
    </div>
  `);

  const sync = (patch) => { app.updateOptions(patch); };
  bd.querySelector('#opt-master').addEventListener('input', e => sync({ master: Number(e.target.value) }));
  bd.querySelector('#opt-music').addEventListener('input', e => sync({ music: Number(e.target.value) }));
  bd.querySelector('#opt-sfx').addEventListener('input', e => sync({ sfx: Number(e.target.value) }));
  bd.querySelectorAll('[data-speed]').forEach(btn => {
    btn.addEventListener('click', () => {
      sfx('button');
      sync({ speed: Number(btn.dataset.speed) });
      openOptionsModal(app);
    });
  });
  bd.querySelector('#opt-shake').addEventListener('click', () => {
    sfx('button');
    sync({ shake: !app.options.shake });
    openOptionsModal(app);
  });
  bd.querySelector('#opt-crt').addEventListener('click', () => {
    sfx('button');
    sync({ crt: !app.options.crt });
    openOptionsModal(app);
  });
  bd.querySelector('#opt-suits4').addEventListener('click', () => {
    sfx('button');
    sync({ suits4: !app.options.suits4 });
    openOptionsModal(app);
  });
  bd.querySelector('#opt-pvp').addEventListener('click', () => {
    sfx('button');
    closeModal();
    app.openPvp();
  });
  bd.querySelector('#opt-reset').addEventListener('click', () => {
    sfx('discard');
    app.clearSave();
    closeModal();
    app.go('title');
  });
  bd.querySelector('#opt-home').addEventListener('click', () => {
    sfx('button');
    closeModal();
    app.go('title');
  });
}

export function openGameOverModal(app, victory = false) {
  const s = app.state;
  if (!s) return;
  const bd = mountBackdrop(`
    <div class="modal-card wood-panel" style="width:min(520px,95vw);text-align:center" role="dialog" aria-label="${victory ? '승리' : '게임 오버'}">
      <h2 class="modal-title" style="font-size:32px;color:${victory ? '#7ef7bd' : '#ff6b74'}">${victory ? 'VICTORY · 승리!' : 'GAME OVER'}</h2>
      <div class="phase-sub">${victory ? '앤티 8 보스를 격파했습니다!' : `앤티 ${s.ante}에서 도전을 마쳤습니다.`}</div>
      <div class="gameover-stats">
        <div class="go-tile"><div class="k">최고 핸드 점수</div><div class="v">${formatNumber(s.stats.bestHand || 0)}</div></div>
        <div class="go-tile"><div class="k">도달 앤티 / 라운드</div><div class="v">A${s.ante} · R${s.round}</div></div>
        <div class="go-tile"><div class="k">플레이한 핸드</div><div class="v">${s.stats.handsPlayed || 0}</div></div>
        <div class="go-tile"><div class="k">시드</div><div class="v" style="font-size:16px;color:var(--brass-300)">${escapeHtml(s.seed)}</div></div>
      </div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        ${victory ? `<button type="button" class="btn-casino btn-royal" id="go-endless">엔드리스 계속</button>` : ''}
        <button type="button" class="btn-casino btn-brass" id="go-new">새 게임</button>
        <button type="button" class="btn-casino btn-dark" id="go-title">타이틀로</button>
      </div>
    </div>
  `);
  bd.querySelector('#go-endless')?.addEventListener('click', () => {
    sfx('play');
    closeModal();
    app.dispatch({ type: 'endlessContinue' });
  });
  bd.querySelector('#go-new').addEventListener('click', () => {
    sfx('button');
    closeModal();
    app.go('setup');
  });
  bd.querySelector('#go-title').addEventListener('click', () => {
    sfx('button');
    closeModal();
    app.go('title');
  });
}
