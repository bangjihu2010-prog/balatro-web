/**
 * BALATRO-WEB 온라인 1v1 PvP UI 컨트롤러 (Stage 10)
 *
 * 특징:
 * - 기존 싱글플레이 DOM/로직을 훼손하지 않고 독립 오버레이로 마운트
 * - 타이틀 화면에 '온라인 1v1 PvP' 버튼 주입
 * - 6자리 방 생성/참가 로비, 상대 HP/앤티/준비 HUD 바, 쇼다운 오버레이,
 *   앤티 2/4/6 증강 선택 모달, 연결 끊김 배너, 결과/재대결 모달 제공
 * - Cloud Functions 미배포(Spark 무료 플랜) 시 친절한 안내 표시
 */

(function () {
  "use strict";

  const AUGMENT_INFO = {
    glass_hammer: { name: "유리 망치", kind: "attack", desc: "25% 확률로 상대 무작위 일반 조커 1장 파괴" },
    amber_shard: { name: "호박색 파편", kind: "attack", desc: "이번 라운드 동안 상대 조커 최대 2장 비활성화" },
    reroll_tax: { name: "리롤 세금", kind: "attack", desc: "상대의 상점 리롤 비용 영구 +$3" },
    golden_supply: { name: "황금 보급품", kind: "economy", desc: "메가 스탠다드 팩 1개 + $6 즉시 지급" },
    joker_lottery: { name: "조커 복권", kind: "economy", desc: "무작위 조커 1장 즉시 획득" },
    black_market: { name: "블랙마켓", kind: "economy", desc: "다음 상점 조커 구매 1회 무료" },
    insurance_cert: { name: "보험 증서", kind: "defense", desc: "상대 공격 증강 1회 차단 + $10 환급" }
  };

  let lastShownShowdownKey = null;
  let lastMessage = "";

  function getClient() {
    return window.BalatroPvpClient || null;
  }

  function el(tag, attrs = {}, html = "") {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "className") node.className = v;
      else if (k === "textContent") node.textContent = v;
      else node.setAttribute(k, v);
    }
    if (html) node.innerHTML = html;
    return node;
  }

  function injectTitleButton() {
    if (document.getElementById("btn-pvp-open")) return;
    const titleOverlay = document.getElementById("title-overlay");
    if (!titleOverlay) return;
    const btn = el("button", {
      id: "btn-pvp-open",
      type: "button",
      textContent: "온라인 1v1 PvP"
    });
    btn.addEventListener("click", openLobby);

    const target =
      titleOverlay.querySelector(".title-btns") ||
      titleOverlay.querySelector(".title-card") ||
      titleOverlay;
    target.appendChild(btn);
  }

  function buildModals() {
    if (document.getElementById("pvp-lobby-modal")) return;

    // 1. Lobby Modal
    const lobby = el("div", { id: "pvp-lobby-modal", className: "pvp-modal-backdrop", role: "dialog", "aria-label": "온라인 1v1 PvP 로비" }, `
      <div class="pvp-modal-card">
        <div class="pvp-modal-header">
          <h2 class="pvp-modal-title">온라인 1v1 PvP</h2>
          <button type="button" class="pvp-close-btn" id="pvp-lobby-close">닫기</button>
        </div>
        <div class="pvp-status-pill">
          <span class="pvp-dot" id="pvp-conn-dot"></span>
          <span id="pvp-conn-text">연결 확인 중...</span>
        </div>
        <div class="pvp-notice" id="pvp-server-notice">
          현재 Firebase 무료(Spark) 플랜으로 연결되어 있습니다. 실시간 매칭·쇼다운 서버(Cloud Functions)는 Blaze 플랜 승인 및 배포 후 활성화됩니다. 싱글플레이는 영향 없이 정상 작동합니다.
        </div>
        <div class="pvp-field-group">
          <label for="pvp-nickname">닉네임</label>
          <input id="pvp-nickname" class="pvp-input" type="text" maxlength="20" placeholder="플레이어" value="플레이어" />
        </div>
        <div class="pvp-btn-row" style="margin-bottom:14px;">
          <button type="button" class="pvp-btn pvp-btn-accent" id="pvp-btn-create">새 방 만들기</button>
          <button type="button" class="pvp-btn pvp-btn-ghost" id="pvp-btn-resume">이전 매치 복구</button>
        </div>
        <div class="pvp-field-group">
          <label for="pvp-room-code">6자리 방 코드 참가</label>
          <input id="pvp-room-code" class="pvp-input pvp-code-input" type="text" inputmode="numeric" maxlength="6" placeholder="000000" />
        </div>
        <div class="pvp-btn-row">
          <button type="button" class="pvp-btn pvp-btn-primary" id="pvp-btn-join">방 참가하기</button>
          <button type="button" class="pvp-btn pvp-btn-ghost" id="pvp-btn-back-sp">싱글플레이로</button>
        </div>
        <p id="pvp-lobby-msg" style="margin:10px 0 0; font-size:13px; color:#fcd34d; min-height:18px;"></p>
      </div>
    `);
    document.body.appendChild(lobby);

    // 2. Opponent HUD Bar
    const hud = el("div", { id: "pvp-hud-bar" }, `
      <div class="pvp-hud-meta">
        <strong id="pvp-hud-room">방 ------</strong>
        <span id="pvp-hud-ante">앤티 1</span>
        <span id="pvp-hud-opp-name">상대 대기중</span>
      </div>
      <div class="pvp-hud-meta">
        <span>상대 HP <strong id="pvp-hud-opp-hp">100</strong></span>
        <div class="pvp-hp-wrap"><div class="pvp-hp-fill" id="pvp-hud-hp-fill" style="width:100%;"></div></div>
        <span id="pvp-hud-opp-ready">대기</span>
        <button type="button" class="pvp-close-btn" id="pvp-hud-exit">나가기</button>
      </div>
    `);
    document.body.appendChild(hud);

    // 3. Disconnect Banner
    const disc = el("div", { id: "pvp-disconnect-banner" }, `
      <span id="pvp-disc-text">연결이 끊어졌습니다. 재접속 시도 중...</span>
      <button type="button" class="pvp-close-btn" id="pvp-disc-retry">재접속</button>
    `);
    document.body.appendChild(disc);

    // 4. Showdown Modal
    const showdown = el("div", { id: "pvp-showdown-modal", className: "pvp-modal-backdrop" }, `
      <div class="pvp-modal-card">
        <div class="pvp-modal-header">
          <h2 class="pvp-modal-title" id="pvp-sd-title">쇼다운 결과</h2>
          <button type="button" class="pvp-close-btn" id="pvp-sd-close">확인</button>
        </div>
        <div class="pvp-sd-grid">
          <div class="pvp-sd-box">
            <div>나</div>
            <div class="pvp-sd-score" id="pvp-sd-my-score">0</div>
            <div class="pvp-sd-dmg" id="pvp-sd-my-dmg"></div>
          </div>
          <div style="font-weight:900; font-size:18px; color:#94a3b8;">VS</div>
          <div class="pvp-sd-box">
            <div>상대</div>
            <div class="pvp-sd-score" id="pvp-sd-opp-score">0</div>
            <div class="pvp-sd-dmg" id="pvp-sd-opp-dmg"></div>
          </div>
        </div>
        <p id="pvp-sd-summary" style="text-align:center; font-size:14px; font-weight:700; margin:6px 0 0;"></p>
      </div>
    `);
    document.body.appendChild(showdown);

    // 5. Augment Modal (Ante 2, 4, 6)
    const aug = el("div", { id: "pvp-augment-modal", className: "pvp-modal-backdrop" }, `
      <div class="pvp-modal-card">
        <div class="pvp-modal-header">
          <h2 class="pvp-modal-title" id="pvp-aug-title">증강 선택</h2>
        </div>
        <p style="margin:0; font-size:13px; color:#cbd5e1;">1개를 선택해 전략을 강화하거나 상대를 견제하세요.</p>
        <div class="pvp-aug-grid" id="pvp-aug-grid"></div>
      </div>
    `);
    document.body.appendChild(aug);

    // 6. Result / Rematch Modal
    const res = el("div", { id: "pvp-result-modal", className: "pvp-modal-backdrop" }, `
      <div class="pvp-modal-card" style="text-align:center;">
        <h2 class="pvp-modal-title" id="pvp-res-title" style="margin-bottom:10px;">매치 종료</h2>
        <p id="pvp-res-desc" style="color:#e2e8f0; margin-bottom:16px;"></p>
        <div class="pvp-btn-row">
          <button type="button" class="pvp-btn pvp-btn-accent" id="pvp-res-rematch">다시 하기</button>
          <button type="button" class="pvp-btn pvp-btn-ghost" id="pvp-res-sp">싱글플레이 복귀</button>
        </div>
      </div>
    `);
    document.body.appendChild(res);

    // Wire events
    document.getElementById("pvp-lobby-close").onclick = closeLobby;
    document.getElementById("pvp-btn-back-sp").onclick = exitToSingleplayer;
    document.getElementById("pvp-hud-exit").onclick = exitToSingleplayer;
    document.getElementById("pvp-sd-close").onclick = () => document.getElementById("pvp-showdown-modal").classList.remove("open");
    document.getElementById("pvp-res-sp").onclick = exitToSingleplayer;
    document.getElementById("pvp-res-rematch").onclick = () => {
      document.getElementById("pvp-result-modal").classList.remove("open");
      const c = getClient();
      if (c) c.clearPvpSession();
      openLobby();
    };
    document.getElementById("pvp-disc-retry").onclick = () => {
      const c = getClient();
      if (c) c.resumeMatch();
    };

    const codeInput = document.getElementById("pvp-room-code");
    codeInput.addEventListener("input", () => {
      codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
    });

    document.getElementById("pvp-btn-create").onclick = async () => {
      const c = getClient();
      if (!c) return;
      const displayName = (document.getElementById("pvp-nickname").value || "플레이어 1").trim().slice(0, 20);
      setLobbyMsg("방 생성 요청 중...");
      const out = await c.createRoom({ displayName });
      if (out && out.ok) {
        setLobbyMsg(`방 생성 완료! 코드: ${out.roomCode}`);
        closeLobby();
      } else {
        setLobbyMsg(out && out.message ? out.message : `오류: ${out && out.error ? out.error : "UNKNOWN"}`);
      }
    };

    document.getElementById("pvp-btn-join").onclick = async () => {
      const c = getClient();
      if (!c) return;
      const code = (codeInput.value || "").trim();
      if (!/^\d{6}$/.test(code)) {
        setLobbyMsg("6자리 숫자 방 코드를 입력해 주세요.");
        return;
      }
      const displayName = (document.getElementById("pvp-nickname").value || "플레이어 2").trim().slice(0, 20);
      setLobbyMsg("방 참가 요청 중...");
      const out = await c.joinRoom(code, { displayName });
      if (out && out.ok) {
        setLobbyMsg("매치에 참가했습니다!");
        closeLobby();
      } else {
        setLobbyMsg(out && out.message ? out.message : `오류: ${out && out.error ? out.error : "UNKNOWN"}`);
      }
    };

    document.getElementById("pvp-btn-resume").onclick = async () => {
      const c = getClient();
      if (!c) return;
      setLobbyMsg("이전 매치 복구 시도 중...");
      const out = await c.resumeMatch();
      if (out && out.ok) {
        setLobbyMsg("매치를 복구했습니다.");
        closeLobby();
      } else {
        setLobbyMsg(out && out.message ? out.message : "복구할 진행 중 매치가 없습니다.");
      }
    };
  }

  function setLobbyMsg(text) {
    lastMessage = text;
    const node = document.getElementById("pvp-lobby-msg");
    if (node) node.textContent = text;
  }

  function openLobby() {
    buildModals();
    const modal = document.getElementById("pvp-lobby-modal");
    if (modal) modal.classList.add("open");
    const c = getClient();
    if (c) renderSnapshot(c.getSnapshot());
  }

  function closeLobby() {
    const modal = document.getElementById("pvp-lobby-modal");
    if (modal) modal.classList.remove("open");
  }

  function exitToSingleplayer() {
    const c = getClient();
    if (c) {
      c.setGameMode("single");
      c.clearPvpSession();
    } else {
      window.GAME_MODE = "single";
    }
    ["pvp-lobby-modal", "pvp-showdown-modal", "pvp-augment-modal", "pvp-result-modal"].forEach((id) => {
      const m = document.getElementById(id);
      if (m) m.classList.remove("open");
    });
    const hud = document.getElementById("pvp-hud-bar");
    if (hud) hud.classList.remove("active");
    const disc = document.getElementById("pvp-disconnect-banner");
    if (disc) disc.classList.remove("active");
  }

  function renderSnapshot(snap) {
    if (!snap) return;

    // Lobby connection indicator
    const dot = document.getElementById("pvp-conn-dot");
    const connText = document.getElementById("pvp-conn-text");
    if (dot && connText) {
      if (!snap.configured) {
        dot.className = "pvp-dot warn";
        connText.textContent = "Firebase 설정 대기 중";
      } else if (snap.connected) {
        dot.className = "pvp-dot ok";
        connText.textContent = snap.functionsStatus === "available"
          ? "온라인 서버 연결됨"
          : "Firebase 연결됨 (서버 함수 미배포)";
      } else if (snap.status === "connecting") {
        dot.className = "pvp-dot warn";
        connText.textContent = "Firebase 연결 중...";
      } else {
        dot.className = "pvp-dot err";
        connText.textContent = "오프라인 (대기 모드)";
      }
    }

    // HUD Bar
    const hud = document.getElementById("pvp-hud-bar");
    if (hud) {
      const inPvp = snap.mode === "pvp" && Boolean(snap.matchId);
      hud.classList.toggle("active", inPvp);
      if (inPvp) {
        document.getElementById("pvp-hud-room").textContent = `방 ${snap.roomCode || "------"}`;
        document.getElementById("pvp-hud-ante").textContent = `앤티 ${snap.publicMatch ? snap.publicMatch.ante : 1}`;
        const opp = snap.opponent;
        document.getElementById("pvp-hud-opp-name").textContent = opp ? opp.displayName : "상대 대기중";
        const hp = opp && typeof opp.hp === "number" ? opp.hp : 100;
        const maxHp = opp && typeof opp.maxHp === "number" ? opp.maxHp : 100;
        document.getElementById("pvp-hud-opp-hp").textContent = String(hp);
        document.getElementById("pvp-hud-hp-fill").style.width = `${Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100))}%`;
        document.getElementById("pvp-hud-opp-ready").textContent = opp && opp.ready ? "준비 완료" : "플레이 중";
      }
    }

    // Disconnect Banner
    const disc = document.getElementById("pvp-disconnect-banner");
    if (disc) {
      const oppOffline = snap.mode === "pvp" && snap.opponent && snap.opponentPresence && snap.opponentPresence.online === false;
      const selfOffline = snap.mode === "pvp" && !snap.connected;
      disc.classList.toggle("active", Boolean(oppOffline || selfOffline));
      if (selfOffline) {
        document.getElementById("pvp-disc-text").textContent = "내 연결이 끊어졌습니다. 재접속 시도 중...";
      } else if (oppOffline) {
        document.getElementById("pvp-disc-text").textContent = "상대방 연결이 끊어졌습니다. 대기 중...";
      }
    }

    // Augment Modal (Ante 2, 4, 6)
    const augModal = document.getElementById("pvp-augment-modal");
    if (augModal) {
      const priv = snap.privateMatch;
      const shouldOpen = snap.mode === "pvp" && priv && priv.augmentPending && Array.isArray(priv.augmentChoices) && priv.augmentChoices.length > 0;
      augModal.classList.toggle("open", Boolean(shouldOpen));
      if (shouldOpen) {
        document.getElementById("pvp-aug-title").textContent = `앤티 ${priv.ante} 증강 선택`;
        const grid = document.getElementById("pvp-aug-grid");
        grid.innerHTML = "";
        for (const augId of priv.augmentChoices) {
          const info = AUGMENT_INFO[augId] || { name: augId, kind: "economy", desc: "" };
          const card = el("button", { type: "button", className: "pvp-aug-card" }, `
            <div class="aug-name">${info.name}<span class="aug-kind ${info.kind}">${info.kind === "attack" ? "공격" : info.kind === "defense" ? "방어" : "경제"}</span></div>
            <div class="aug-desc">${info.desc}</div>
          `);
          card.onclick = async () => {
            const c = getClient();
            if (c) await c.submitAction("pickAugment", { augmentId: augId });
          };
          grid.appendChild(card);
        }
      }
    }

    // Showdown Modal
    if (snap.mode === "pvp" && snap.lastShowdown && snap.lastShowdown.resolvedAt) {
      const key = `${snap.lastShowdown.ante}_${snap.lastShowdown.resolvedAt}`;
      if (key !== lastShownShowdownKey) {
        lastShownShowdownKey = key;
        const sd = snap.lastShowdown;
        const isA = sd.uidA === snap.uid;
        document.getElementById("pvp-sd-title").textContent = `앤티 ${sd.ante} 쇼다운 결과`;
        document.getElementById("pvp-sd-my-score").textContent = String(isA ? sd.scoreA : sd.scoreB);
        document.getElementById("pvp-sd-opp-score").textContent = String(isA ? sd.scoreB : sd.scoreA);
        const myDmg = isA ? sd.dmgA : sd.dmgB;
        const oppDmg = isA ? sd.dmgB : sd.dmgA;
        document.getElementById("pvp-sd-my-dmg").textContent = myDmg > 0 ? `-${myDmg} HP` : "";
        document.getElementById("pvp-sd-opp-dmg").textContent = oppDmg > 0 ? `-${oppDmg} HP` : "";
        document.getElementById("pvp-sd-summary").textContent =
          sd.roundWinner === "draw" ? "무승부! 피해 없음" :
          ((sd.roundWinner === "A") === isA ? "라운드 승리!" : "라운드 패배...");
        document.getElementById("pvp-showdown-modal").classList.add("open");
      }
    }

    // Match Result Modal
    const resModal = document.getElementById("pvp-result-modal");
    if (resModal && snap.mode === "pvp" && snap.publicMatch && snap.publicMatch.status === "finished") {
      const w = snap.publicMatch.winnerUid;
      const win = w === snap.uid;
      document.getElementById("pvp-res-title").textContent = w === "draw" ? "무승부!" : (win ? "최종 승리!" : "아쉬운 패배");
      document.getElementById("pvp-res-desc").textContent = snap.publicMatch.endReason === "disconnect_forfeit"
        ? "상대방 연결 시간 초과로 매치가 종료되었습니다."
        : "모든 라운드가 종료되었습니다.";
      resModal.classList.add("open");
    }
  }

  function init() {
    injectTitleButton();
    buildModals();
    let tries = 0;
    const attach = () => {
      const c = getClient();
      if (c && typeof c.subscribe === "function") {
        c.subscribe(renderSnapshot);
      } else if (++tries < 20) {
        setTimeout(attach, 150);
      }
    };
    attach();
  }

  window.BalatroPvpUI = { openLobby, closeLobby, exitToSingleplayer, renderSnapshot, getLastMessage: () => lastMessage };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
