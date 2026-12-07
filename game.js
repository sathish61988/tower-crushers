(() => {
  "use strict";

  // =========================================================================
  // 1. TAPZONE ARCADE ECOSYSTEM INTEGRATION
  // =========================================================================
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
    } catch (_) {}
  }

  const LOBBY_URL = "https://tapzone-arcade-lobby.vercel.app";
  const FIREBASE_DB_URL = "https://tapzone-arcade-default-rtdb.asia-southeast1.firebasedatabase.app";
  const urlParams = new URLSearchParams(window.location.search);
  const ADSGRAM_BLOCK_ID = urlParams.get("blockId") || "63871";

  let adController = null;
  try {
    if (window.Adsgram && typeof window.Adsgram.init === "function") {
      adController = window.Adsgram.init({ blockId: String(ADSGRAM_BLOCK_ID) });
    }
  } catch (_) {
    adController = null;
  }

  function goToLobby() {
    cleanupPresence();
    const hash = window.location.hash || "";
    let target = LOBBY_URL;
    if (hash.includes("tgWebAppData")) {
      target = `${LOBBY_URL}${hash}`;
    } else if (tg && tg.initData) {
      target = `${LOBBY_URL}#tgWebAppData=${encodeURIComponent(tg.initData)}`;
    }
    window.location.href = target;
  }

  if (tg && tg.BackButton) {
    try {
      tg.BackButton.show();
      tg.BackButton.onClick(goToLobby);
    } catch (_) {}
  }

  const lobbyBtn = document.getElementById("lobby-btn");
  if (lobbyBtn) {
    lobbyBtn.addEventListener("click", goToLobby);
  }

  function getUserId() {
    const tgId = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id;
    if (tgId) return String(tgId);
    let localUid = localStorage.getItem("tapzone_uid");
    if (!localUid) {
      localUid = "guest_" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("tapzone_uid", localUid);
    }
    return localUid;
  }

  const uid = getUserId();
  const sessionId = `tc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const presenceUrl = `${FIREBASE_DB_URL}/online/${encodeURIComponent(sessionId)}.json`;
  const coinsUrl = `${FIREBASE_DB_URL}/users/${encodeURIComponent(uid)}/coins.json`;

  function updatePresence() {
    fetch(presenceUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        game: "tower-crushers",
        uid,
        ts: Date.now()
      })
    }).catch(() => {});
  }

  function cleanupPresence() {
    try {
      fetch(presenceUrl, {
        method: "DELETE",
        keepalive: true
      }).catch(() => {});
    } catch (_) {}
  }

  updatePresence();
  const presenceInterval = setInterval(updatePresence, 30000);
  window.addEventListener("beforeunload", () => {
    clearInterval(presenceInterval);
    cleanupPresence();
  });
  window.addEventListener("pagehide", cleanupPresence);

  // Coin Management (localStorage + Firebase RTDB)
  let totalCoins = parseInt(localStorage.getItem("tapzone_coins") || "0", 10);
  if (Number.isNaN(totalCoins) || totalCoins < 0) totalCoins = 0;

  function renderCoins() {
    const el = document.getElementById("coin-value");
    if (el) el.textContent = String(totalCoins);
    const shopEl = document.getElementById("shop-coins-label");
    if (shopEl) shopEl.textContent = String(totalCoins);
  }

  function saveCoins(newAmount) {
    totalCoins = Math.max(0, Math.floor(newAmount));
    localStorage.setItem("tapzone_coins", String(totalCoins));
    renderCoins();
    fetch(coinsUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(totalCoins)
    }).catch(() => {});
  }

  fetch(coinsUrl)
    .then((r) => (r.ok ? r.json() : null))
    .then((remoteCoins) => {
      if (typeof remoteCoins === "number" && remoteCoins > totalCoins) {
        totalCoins = Math.floor(remoteCoins);
        localStorage.setItem("tapzone_coins", String(totalCoins));
        renderCoins();
      }
    })
    .catch(() => {});

  renderCoins();

  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("visible");
    }, 2600);
  }

  function showRewardedAd(onReward) {
    if (!tg || !tg.initData) {
      showToast("Rewarded ads are only available inside Telegram Mini App.");
      return;
    }
    if (!adController) {
      showToast("Ad service is currently unavailable.");
      return;
    }
    adController
      .show()
      .then(() => {
        onReward();
      })
      .catch(() => {
        showToast("Ad could not be loaded. Please try again.");
      });
  }

  // =========================================================================
  // 2. PROCEDURAL WEB AUDIO API SOUND EFFECTS
  // =========================================================================
  let audioCtx = null;
  let isMuted = localStorage.getItem("tc_muted") === "1";

  const muteBtn = document.getElementById("mute-btn");
  function updateMuteUI() {
    if (muteBtn) muteBtn.textContent = isMuted ? "🔇" : "🔊";
  }
  updateMuteUI();

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      isMuted = !isMuted;
      localStorage.setItem("tc_muted", isMuted ? "1" : "0");
      updateMuteUI();
    });
  }

  function ensureAudio() {
    if (isMuted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playCannonLaunch() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);

    const bufSize = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.22);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  let lastChimeTime = 0;
  function playMultiplierChime(mult) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastChimeTime < 0.07) return;
    lastChimeTime = now;

    const baseFreq = mult >= 50 ? 660 : mult >= 20 ? 523.25 : 440;
    [1, 1.25, 1.5].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * ratio, now + idx * 0.035);
      gain.gain.setValueAtTime(0.001, now + idx * 0.035);
      gain.gain.linearRampToValueAtTime(0.15, now + idx * 0.035 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.035 + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.035);
      osc.stop(now + idx * 0.035 + 0.24);
    });
  }

  let lastExplosionTime = 0;
  function playStoneExplosion(heavy = false) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!heavy && now - lastExplosionTime < 0.045) return;
    lastExplosionTime = now;

    const dur = heavy ? 0.3 : 0.14;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.5);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(heavy ? 480 : 720, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.34 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  function playVictoryFanfare() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.42);
    });
  }

  // =========================================================================
  // 3. CANVAS & LOGICAL COORDINATE SYSTEM (420 x 760 Portrait)
  // =========================================================================
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const W = 420;
  const H = 760;
  const GRAVITY = 285;
  const LAUNCH_SPEED = 495;
  const DECK_Y = 548;
  const TANK_Y = DECK_Y - 14;
  const TANK_MIN_X = 24;
  const TANK_MAX_X = 112;
  const ENEMY_CANNON_X = 382;
  const ENEMY_CANNON_Y = DECK_Y - 14;
  const MAX_STAGES = 25;

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let scaleX = 1;
  let scaleY = 1;
  let viewOffsetX = 0;
  let viewOffsetY = 0;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));

    const fitScale = Math.min(rect.width / W, rect.height / H);
    scaleX = fitScale;
    scaleY = fitScale;
    viewOffsetX = (rect.width - W * fitScale) * 0.5;
    viewOffsetY = (rect.height - H * fitScale) * 0.5;
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function clientToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - viewOffsetX) / scaleX;
    const y = (clientY - rect.top - viewOffsetY) / scaleY;
    return { x, y };
  }

  // =========================================================================
  // 4. UPGRADES & PROGRESSION STATE
  // =========================================================================
  const MAX_UPGRADE_LV = 10;

  let fortLevel = parseInt(localStorage.getItem("tc_fort_level") || "1", 10);
  if (Number.isNaN(fortLevel) || fortLevel < 1 || fortLevel > MAX_UPGRADE_LV) fortLevel = 1;

  let tankLevel = parseInt(localStorage.getItem("tc_tank_level") || "1", 10);
  if (Number.isNaN(tankLevel) || tankLevel < 1 || tankLevel > MAX_UPGRADE_LV) tankLevel = 1;

  let currentStage = parseInt(localStorage.getItem("tc_stage") || "1", 10);
  if (Number.isNaN(currentStage) || currentStage < 1 || currentStage > MAX_STAGES) currentStage = 1;

  function getUpgradeCost(level) {
    return 60 * level;
  }

  function getPlayerBaseRockets() {
    return 1 + Math.floor((tankLevel - 1) / 3);
  }

  function getPlayerRocketDamage() {
    return Math.round(44 + (tankLevel - 1) * 14);
  }

  function getAimArcSteps() {
    return 13 + tankLevel * 2;
  }

  // =========================================================================
  // 5. BATTLEFIELD STATE & STAGE GENERATOR
  // =========================================================================
  let state = "aiming"; // "aiming" | "player_firing" | "enemy_aim" | "enemy_firing" | "victory" | "defeat"
  let isDragging = false;
  let tankX = 46;
  let moveDir = 0; // -1 left, 0 stop, 1 right
  let aimAngle = -0.55;
  let enemyAimAngle = -2.55;
  let enemyTargetAngle = -2.55;
  let enemySolvedVx = -220;
  let enemySolvedVy = -220;
  let enemyAimTimer = 0;
  let playerRecoil = 0;
  let enemyRecoil = 0;
  let screenShake = 0;
  let elapsed = 0;
  let coinsAdUsed = false;
  let boostAdUsed = false;
  let lastStageReward = 0;

  let gates = [];
  let playerBlocks = [];
  let enemyBlocks = [];
  let defenders = [];
  let rockets = [];
  let particles = [];
  let floatingTexts = [];
  let stars = [];

  let playerMaxFortHp = 1;
  let enemyMaxFortHp = 1;

  for (let i = 0; i < 36; i++) {
    stars.push({
      x: Math.random() * W,
      y: 20 + Math.random() * 200,
      r: 0.7 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2
    });
  }

  function buildPlayerFort() {
    playerBlocks = [];
    const blockW = 26;
    const blockH = 26;
    const cols = fortLevel >= 5 ? 3 : 2;
    const tiers = Math.min(5, 2 + Math.floor((fortLevel + 1) / 2));
    const hpScale = 1 + (fortLevel - 1) * 0.25;
    const startX = 64;

    for (let row = 0; row < tiers; row++) {
      const y = DECK_Y - (row + 1) * blockH;
      for (let col = 0; col < cols; col++) {
        if (row === tiers - 1 && cols === 3 && col === 0 && fortLevel < 8) continue;
        const isGold = row === 0 || (row + col) % 2 === 0;
        const maxHp = Math.round((isGold ? 135 : 100) * hpScale);
        playerBlocks.push({
          x: startX + col * blockW,
          y,
          w: blockW - 2,
          h: blockH - 2,
          hp: maxHp,
          maxHp,
          kind: isGold ? "gold" : "stone",
          vy: 0,
          hitFlash: 0
        });
      }
    }

    playerMaxFortHp = Math.max(1, playerBlocks.reduce((sum, b) => sum + b.maxHp, 0));
  }

  function createStage(stageNum) {
    state = "aiming";
    coinsAdUsed = false;
    boostAdUsed = false;
    rockets = [];
    particles = [];
    floatingTexts = [];
    defenders = [];
    playerRecoil = 0;
    enemyRecoil = 0;
    screenShake = 0;
    tankX = 40;
    aimAngle = -0.58;

    // Center canyon multiplier gates (x: 174..246)
    const gateSpeedScale = 1 + (stageNum - 1) * 0.05;
    const patterns = [
      [20, 10, 50],
      [10, 50, 20],
      [30, 15, 50],
      [20, 40, 10],
      [50, 10, 25]
    ];
    const p = patterns[(stageNum - 1) % patterns.length];
    const palette = [
      { color: "#ffd166", glow: "#ffb703" },
      { color: "#38bdf8", glow: "#0284c7" },
      { color: "#4ade80", glow: "#16a34a" }
    ];

    gates = [0, 1, 2].map((idx) => {
      const mult = p[idx];
      const pal = mult >= 40 ? palette[2] : mult >= 20 ? palette[0] : palette[1];
      return {
        id: `g_${idx}`,
        x: 176,
        baseY: 205 + idx * 134,
        y: 205 + idx * 134,
        w: Math.max(56, 68 - Math.floor(stageNum * 0.35)),
        h: Math.max(64, 76 - Math.floor(stageNum * 0.4)),
        mult,
        color: pal.color,
        glow: pal.glow,
        amp: 16 + (stageNum % 3) * 5,
        speed: (1.4 + idx * 0.25) * gateSpeedScale,
        phase: idx * 2.1 + stageNum * 0.5,
        flash: 0
      };
    });

    // Left Player Fort
    buildPlayerFort();

    // Right Enemy Fort
    enemyBlocks = [];
    const eCols = stageNum <= 4 ? 3 : 4;
    const eBlockW = eCols === 4 ? 26 : 32;
    const eBlockH = 28;
    const eStartX = 290;
    const eTiers = Math.min(6, 3 + Math.floor((stageNum + 1) / 4));
    const eHpScale = 1 + (stageNum - 1) * 0.26;

    for (let row = 0; row < eTiers; row++) {
      const y = DECK_Y - (row + 1) * eBlockH;
      for (let col = 0; col < eCols; col++) {
        if (row >= eTiers - 1 && eCols === 4 && (col === 0 || col === 3) && stageNum % 2 === 0) {
          continue;
        }
        const isSteel = row === 0 || (row + col) % 3 === 0;
        const maxHp = Math.round((isSteel ? 145 : 105) * eHpScale);
        enemyBlocks.push({
          x: eStartX + col * eBlockW,
          y,
          w: eBlockW - 2,
          h: eBlockH - 2,
          hp: maxHp,
          maxHp,
          kind: isSteel ? "steel" : "stone",
          vy: 0,
          hitFlash: 0
        });
      }
    }

    // Enemy turret / pointed red roofs on top blocks
    const topEnemy = enemyBlocks.filter(
      (b) => !enemyBlocks.some((o) => o !== b && Math.abs(o.x - b.x) < 8 && o.y < b.y)
    );
    topEnemy.forEach((tb, idx) => {
      if (idx % 2 === 0 || stageNum >= 4) {
        const roofHp = Math.round(85 * eHpScale);
        enemyBlocks.push({
          x: tb.x,
          y: tb.y - 24,
          w: tb.w,
          h: 22,
          hp: roofHp,
          maxHp: roofHp,
          kind: "turret",
          vy: 0,
          hitFlash: 0
        });
      }
    });

    // Armored Knight / Golem Defenders on enemy ledges
    const defCount = Math.min(3, 1 + Math.floor(stageNum / 4));
    const candidates = enemyBlocks.filter((b) => b.kind !== "turret");
    for (let i = 0; i < defCount && i < candidates.length; i++) {
      const host = candidates[(i * 3 + stageNum) % candidates.length];
      const defHp = Math.round(120 * eHpScale);
      defenders.push({
        x: host.x + host.w * 0.5,
        y: host.y - 13,
        w: 18,
        h: 24,
        hp: defHp,
        maxHp: defHp,
        type: (i + stageNum) % 2 === 0 ? "knight" : "golem",
        phase: i * 1.4,
        hitFlash: 0
      });
    }

    enemyMaxFortHp = Math.max(
      1,
      enemyBlocks.reduce((s, b) => s + b.maxHp, 0) + defenders.reduce((s, d) => s + d.maxHp, 0)
    );

    updateHUD();
    hideModals();
    const hint = document.getElementById("aim-hint");
    if (hint) hint.classList.remove("hidden");
  }

  function updateHUD() {
    const stageEl = document.getElementById("stage-label");
    if (stageEl) stageEl.textContent = `Stage ${currentStage} / ${MAX_STAGES}`;

    const pCurHp = playerBlocks.reduce((s, b) => s + Math.max(0, b.hp), 0);
    const eCurHp =
      enemyBlocks.reduce((s, b) => s + Math.max(0, b.hp), 0) +
      defenders.reduce((s, d) => s + Math.max(0, d.hp), 0);

    const pFill = document.getElementById("player-hp-fill");
    const eFill = document.getElementById("enemy-hp-fill");
    if (pFill) pFill.style.width = `${Math.max(0, Math.min(100, (pCurHp / playerMaxFortHp) * 100))}%`;
    if (eFill) eFill.style.width = `${Math.max(0, Math.min(100, (eCurHp / enemyMaxFortHp) * 100))}%`;

    const pLbl = document.getElementById("player-blocks-label");
    const eLbl = document.getElementById("enemy-blocks-label");
    if (pLbl) pLbl.textContent = `${playerBlocks.length} blk`;
    if (eLbl) eLbl.textContent = `${enemyBlocks.length + defenders.length} tgt`;

    const turnEl = document.getElementById("turn-pill");
    if (turnEl) {
      turnEl.classList.remove("player", "enemy");
      if (state === "aiming" || state === "player_firing") {
        turnEl.textContent = state === "aiming" ? "YOUR TURN" : "FIRING!";
        turnEl.classList.add("player");
      } else if (state === "enemy_aim" || state === "enemy_firing") {
        turnEl.textContent = "ENEMY TURN";
        turnEl.classList.add("enemy");
      } else {
        turnEl.textContent = state === "victory" ? "VICTORY" : "DEFEAT";
      }
    }
  }

  // =========================================================================
  // 6. TANK MOVEMENT & DRAG-TO-AIM INPUT
  // =========================================================================
  const moveLeftBtn = document.getElementById("move-left-btn");
  const moveRightBtn = document.getElementById("move-right-btn");

  function bindHoldButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      moveDir = dir;
    });
    const stop = () => {
      if (moveDir === dir) moveDir = 0;
    };
    btn.addEventListener("pointerup", stop);
    btn.addEventListener("pointercancel", stop);
    btn.addEventListener("pointerleave", stop);
  }
  bindHoldButton(moveLeftBtn, -1);
  bindHoldButton(moveRightBtn, 1);

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") moveDir = -1;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") moveDir = 1;
  });
  window.addEventListener("keyup", (e) => {
    if (
      (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") &&
      moveDir === -1
    ) {
      moveDir = 0;
    }
    if (
      (e.key === "ArrowRight" || e.key === "d" || e.key === "D") &&
      moveDir === 1
    ) {
      moveDir = 0;
    }
  });

  function updateAimFromPointer(pt) {
    let dx = pt.x - tankX;
    let dy = pt.y - TANK_Y;
    if (dx < -10) {
      dx = -dx;
      dy = -dy;
    }
    if (dx < 20) dx = 20;
    let angle = Math.atan2(dy, dx);
    // Upward parabolic arc range: -74 deg to -12 deg
    angle = Math.max(-1.29, Math.min(-0.2, angle));
    aimAngle = angle;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "aiming") return;
    ensureAudio();
    isDragging = true;
    canvas.setPointerCapture(e.pointerId);
    const pt = clientToLogical(e.clientX, e.clientY);
    updateAimFromPointer(pt);
    const hint = document.getElementById("aim-hint");
    if (hint) hint.classList.add("hidden");
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging || state !== "aiming") return;
    const pt = clientToLogical(e.clientX, e.clientY);
    updateAimFromPointer(pt);
  });

  function finishAim(e) {
    if (!isDragging) return;
    isDragging = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
    if (state === "aiming") {
      firePlayerVolley();
    }
  }

  canvas.addEventListener("pointerup", finishAim);
  canvas.addEventListener("pointercancel", () => {
    isDragging = false;
  });

  function firePlayerVolley() {
    state = "player_firing";
    playerRecoil = 11;
    screenShake = 5;
    updateHUD();
    playCannonLaunch();

    const baseCount = getPlayerBaseRockets();
    const dmg = getPlayerRocketDamage();
    const muzzleX = tankX + Math.cos(aimAngle) * 30;
    const muzzleY = TANK_Y + Math.sin(aimAngle) * 30;

    for (let i = 0; i < baseCount; i++) {
      const spread = baseCount > 1 ? (i - (baseCount - 1) * 0.5) * 0.045 : 0;
      const ang = aimAngle + spread;
      rockets.push({
        owner: "player",
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(ang) * LAUNCH_SPEED,
        vy: Math.sin(ang) * LAUNCH_SPEED,
        damage: dmg,
        passedGates: new Set(),
        smokeTimer: 0
      });
    }

    spawnMuzzleParticles(muzzleX, muzzleY, aimAngle);
  }

  function startEnemyTurn() {
    state = "enemy_aim";
    enemyAimTimer = 0.72;

    // Pick a surviving Player Fort block (or Player Tank as fallback)
    let targetX = tankX;
    let targetY = TANK_Y;
    if (playerBlocks.length > 0) {
      const targetBlock = playerBlocks[Math.floor(Math.random() * playerBlocks.length)];
      targetX = targetBlock.x + targetBlock.w * 0.5;
      targetY = targetBlock.y + targetBlock.h * 0.5;
    }

    // Stage-based variance: +-25px in Stage 1, tighter in later stages
    const variance = Math.max(6, 26 - currentStage * 0.8);
    targetX += (Math.random() - 0.5) * 2 * variance;

    // Realistic flight duration T (1.35s - 1.75s, ~81-105 frames) to arc through center gates
    const T = 1.35 + Math.random() * 0.4;

    // Solve exact projectile equations iteratively with actual muzzle position
    let muzzleX = ENEMY_CANNON_X - 24;
    let muzzleY = ENEMY_CANNON_Y - 18;
    let vx = 0;
    let vy = 0;
    for (let iter = 0; iter < 2; iter++) {
      const dx = targetX - muzzleX;
      const dy = targetY - muzzleY;
      vx = dx / T;
      vy = (dy - 0.5 * GRAVITY * T * T) / T;
      const ang = Math.atan2(vy, vx);
      muzzleX = ENEMY_CANNON_X + Math.cos(ang) * 30;
      muzzleY = ENEMY_CANNON_Y + Math.sin(ang) * 30;
    }

    enemySolvedVx = vx;
    enemySolvedVy = vy;
    enemyTargetAngle = Math.atan2(vy, vx);
    updateHUD();
  }

  function fireEnemyVolley() {
    state = "enemy_firing";
    enemyRecoil = 11;
    screenShake = 5;
    enemyAimAngle = enemyTargetAngle;
    updateHUD();
    playCannonLaunch();

    const count = 1 + Math.floor((currentStage - 1) / 8);
    const dmg = Math.round(24 + currentStage * 3.5);
    const muzzleX = ENEMY_CANNON_X + Math.cos(enemyAimAngle) * 30;
    const muzzleY = ENEMY_CANNON_Y + Math.sin(enemyAimAngle) * 30;
    const baseSpeed = Math.hypot(enemySolvedVx, enemySolvedVy);

    for (let i = 0; i < count; i++) {
      const spread = count > 1 ? (i - (count - 1) * 0.5) * 0.04 : 0;
      const ang = enemyAimAngle + spread;
      rockets.push({
        owner: "enemy",
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(ang) * baseSpeed,
        vy: Math.sin(ang) * baseSpeed,
        damage: dmg,
        passedGates: new Set(),
        smokeTimer: 0
      });
    }

    spawnMuzzleParticles(muzzleX, muzzleY, enemyAimAngle);
  }

  function spawnMuzzleParticles(mx, my, angle) {
    for (let i = 0; i < 10; i++) {
      const ang = angle + (Math.random() - 0.5) * 0.65;
      const spd = 40 + Math.random() * 105;
      particles.push({
        x: mx,
        y: my,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 4 + Math.random() * 5,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color: i < 4 ? "#ffbe0b" : "#7a6f69"
      });
    }
  }

  // =========================================================================
  // 7. MODALS & UPGRADE SHOP
  // =========================================================================
  const overlayModal = document.getElementById("overlay-modal");
  const modalBadge = document.getElementById("modal-badge");
  const modalTitle = document.getElementById("modal-title");
  const modalSub = document.getElementById("modal-sub");
  const modalReward = document.getElementById("modal-reward");
  const modalAdBtn = document.getElementById("modal-ad-btn");
  const modalBoostAdBtn = document.getElementById("modal-boost-ad-btn");
  const modalUpgradeBtn = document.getElementById("modal-upgrade-btn");
  const modalNextBtn = document.getElementById("modal-next-btn");
  const modalRetryBtn = document.getElementById("modal-retry-btn");

  const upgradeModal = document.getElementById("upgrade-modal");
  const shopBtn = document.getElementById("shop-btn");
  const closeUpgradeBtn = document.getElementById("close-upgrade-btn");
  const fortUpgTitle = document.getElementById("fort-upg-title");
  const fortUpgDesc = document.getElementById("fort-upg-desc");
  const fortUpgBtn = document.getElementById("fort-upg-btn");
  const tankUpgTitle = document.getElementById("tank-upg-title");
  const tankUpgDesc = document.getElementById("tank-upg-desc");
  const tankUpgBtn = document.getElementById("tank-upg-btn");

  function hideModals() {
    if (overlayModal) overlayModal.classList.remove("visible");
    if (upgradeModal) upgradeModal.classList.remove("visible");
  }

  function renderUpgradeShop() {
    renderCoins();
    const fCost = getUpgradeCost(fortLevel);
    const tCost = getUpgradeCost(tankLevel);

    if (fortUpgTitle) fortUpgTitle.textContent = `Fort Upgrade (Lv ${fortLevel}/${MAX_UPGRADE_LV})`;
    if (fortUpgDesc) {
      fortUpgDesc.textContent =
        fortLevel >= MAX_UPGRADE_LV
          ? "Max level! Maximum blocks & armor."
          : `Next: More defensive blocks & +25% HP`;
    }
    if (fortUpgBtn) {
      fortUpgBtn.textContent = fortLevel >= MAX_UPGRADE_LV ? "MAX" : `🪙 ${fCost}`;
      fortUpgBtn.disabled = fortLevel >= MAX_UPGRADE_LV || totalCoins < fCost;
    }

    if (tankUpgTitle) tankUpgTitle.textContent = `Tank Upgrade (Lv ${tankLevel}/${MAX_UPGRADE_LV})`;
    if (tankUpgDesc) {
      tankUpgDesc.textContent =
        tankLevel >= MAX_UPGRADE_LV
          ? `Max! ${getPlayerBaseRockets()} rockets/volley, ${getPlayerRocketDamage()} dmg`
          : `Now: ${getPlayerBaseRockets()} rocket(s), ${getPlayerRocketDamage()} dmg (+arc)`;
    }
    if (tankUpgBtn) {
      tankUpgBtn.textContent = tankLevel >= MAX_UPGRADE_LV ? "MAX" : `🪙 ${tCost}`;
      tankUpgBtn.disabled = tankLevel >= MAX_UPGRADE_LV || totalCoins < tCost;
    }
  }

  if (shopBtn) {
    shopBtn.addEventListener("click", () => {
      renderUpgradeShop();
      if (upgradeModal) upgradeModal.classList.add("visible");
    });
  }

  if (modalUpgradeBtn) {
    modalUpgradeBtn.addEventListener("click", () => {
      renderUpgradeShop();
      if (upgradeModal) upgradeModal.classList.add("visible");
    });
  }

  if (closeUpgradeBtn) {
    closeUpgradeBtn.addEventListener("click", () => {
      if (upgradeModal) upgradeModal.classList.remove("visible");
    });
  }

  if (fortUpgBtn) {
    fortUpgBtn.addEventListener("click", () => {
      const cost = getUpgradeCost(fortLevel);
      if (fortLevel >= MAX_UPGRADE_LV || totalCoins < cost) return;
      saveCoins(totalCoins - cost);
      fortLevel += 1;
      localStorage.setItem("tc_fort_level", String(fortLevel));
      if (state === "aiming") {
        buildPlayerFort();
        updateHUD();
      }
      renderUpgradeShop();
      showToast(`Fort upgraded to Level ${fortLevel}!`);
    });
  }

  if (tankUpgBtn) {
    tankUpgBtn.addEventListener("click", () => {
      const cost = getUpgradeCost(tankLevel);
      if (tankLevel >= MAX_UPGRADE_LV || totalCoins < cost) return;
      saveCoins(totalCoins - cost);
      tankLevel += 1;
      localStorage.setItem("tc_tank_level", String(tankLevel));
      renderUpgradeShop();
      showToast(`Tank upgraded to Level ${tankLevel}!`);
    });
  }

  function showVictoryModal() {
    state = "victory";
    updateHUD();
    lastStageReward = 55 + currentStage * 15;
    saveCoins(totalCoins + lastStageReward);
    playVictoryFanfare();

    if (currentStage >= MAX_STAGES) {
      localStorage.setItem("tc_stage", "1");
    } else {
      localStorage.setItem("tc_stage", String(currentStage + 1));
    }

    if (modalBadge) modalBadge.textContent = `Stage ${currentStage} Victory`;
    if (modalTitle) modalTitle.textContent = currentStage >= MAX_STAGES ? "All Forts Conquered!" : "Enemy Fort Crushed!";
    if (modalSub) modalSub.textContent = "Your fort held strong! Upgrade your army or advance.";
    if (modalReward) {
      modalReward.style.display = "inline-flex";
      modalReward.textContent = `🪙 +${lastStageReward} Coins`;
    }
    if (modalAdBtn) {
      modalAdBtn.style.display = "block";
      modalAdBtn.disabled = coinsAdUsed;
      modalAdBtn.textContent = coinsAdUsed ? "✓ 2x Coins Claimed" : "📺 2x Coins (Watch Ad)";
    }
    if (modalBoostAdBtn) {
      modalBoostAdBtn.style.display = "block";
      modalBoostAdBtn.disabled = boostAdUsed;
      modalBoostAdBtn.textContent = boostAdUsed ? "✓ Upgrade Boost Applied" : "📺 Free Upgrade Boost (Ad)";
    }
    if (modalNextBtn) {
      modalNextBtn.style.display = "block";
      modalNextBtn.textContent = currentStage >= MAX_STAGES ? "Play Again from Stage 1" : "Next Stage →";
    }
    if (modalRetryBtn) modalRetryBtn.style.display = "block";
    if (overlayModal) overlayModal.classList.add("visible");
  }

  function showDefeatModal() {
    state = "defeat";
    updateHUD();
    if (modalBadge) modalBadge.textContent = `Stage ${currentStage} Defeat`;
    if (modalTitle) modalTitle.textContent = "Your Fort Fell!";
    if (modalSub) modalSub.textContent = "Upgrade your Fort & Tank, then strike back!";
    if (modalReward) modalReward.style.display = "none";
    if (modalAdBtn) modalAdBtn.style.display = "none";
    if (modalBoostAdBtn) {
      modalBoostAdBtn.style.display = "block";
      modalBoostAdBtn.disabled = boostAdUsed;
      modalBoostAdBtn.textContent = boostAdUsed ? "✓ Upgrade Boost Applied" : "📺 Free Upgrade Boost (Ad)";
    }
    if (modalNextBtn) modalNextBtn.style.display = "none";
    if (modalRetryBtn) modalRetryBtn.style.display = "block";
    if (overlayModal) overlayModal.classList.add("visible");
  }

  if (modalAdBtn) {
    modalAdBtn.addEventListener("click", () => {
      if (coinsAdUsed || state !== "victory") return;
      showRewardedAd(() => {
        coinsAdUsed = true;
        saveCoins(totalCoins + lastStageReward);
        if (modalReward) modalReward.textContent = `🪙 +${lastStageReward * 2} Coins (2x!)`;
        modalAdBtn.disabled = true;
        modalAdBtn.textContent = "✓ 2x Coins Claimed";
        showToast(`+${lastStageReward} Bonus Coins!`);
      });
    });
  }

  if (modalBoostAdBtn) {
    modalBoostAdBtn.addEventListener("click", () => {
      if (boostAdUsed || (state !== "victory" && state !== "defeat")) return;
      showRewardedAd(() => {
        boostAdUsed = true;
        if (tankLevel <= fortLevel && tankLevel < MAX_UPGRADE_LV) {
          tankLevel += 1;
          localStorage.setItem("tc_tank_level", String(tankLevel));
          showToast(`Free Boost: Tank Lv ${tankLevel}!`);
        } else if (fortLevel < MAX_UPGRADE_LV) {
          fortLevel += 1;
          localStorage.setItem("tc_fort_level", String(fortLevel));
          showToast(`Free Boost: Fort Lv ${fortLevel}!`);
        } else {
          saveCoins(totalCoins + 120);
          showToast("Max Upgrades! +120 Bonus Coins!");
        }
        modalBoostAdBtn.disabled = true;
        modalBoostAdBtn.textContent = "✓ Upgrade Boost Applied";
      });
    });
  }

  if (modalNextBtn) {
    modalNextBtn.addEventListener("click", () => {
      currentStage = currentStage >= MAX_STAGES ? 1 : currentStage + 1;
      localStorage.setItem("tc_stage", String(currentStage));
      createStage(currentStage);
    });
  }

  if (modalRetryBtn) {
    modalRetryBtn.addEventListener("click", () => {
      createStage(currentStage);
    });
  }

  // =========================================================================
  // 8. PHYSICS & COMBAT SIMULATION
  // =========================================================================
  const MAX_ACTIVE_ROCKETS = 220;

  function spawnGateSwarm(parentRocket, gate) {
    gate.flash = 1.0;
    playMultiplierChime(gate.mult);

    floatingTexts.push({
      x: gate.x + gate.w * 0.5,
      y: gate.y + gate.h * 0.5,
      vy: -42,
      text: `x${gate.mult}!`,
      color: gate.color,
      life: 0.85,
      maxLife: 0.85,
      scale: 1.2
    });

    // Enemy counter-rockets cap their visual/damage swarm so battles stay fair & balanced
    const effectiveMult = parentRocket.owner === "enemy" ? Math.min(gate.mult, 6) : gate.mult;
    const availableSlots = Math.max(0, MAX_ACTIVE_ROCKETS - rockets.length);
    const spawnExtra = Math.min(effectiveMult - 1, availableSlots);
    const totalRepresented = 1 + spawnExtra;
    const damageScale = effectiveMult / totalRepresented;

    parentRocket.damage *= damageScale;

    const baseSpeed = Math.hypot(parentRocket.vx, parentRocket.vy);
    const baseAngle = Math.atan2(parentRocket.vy, parentRocket.vx);

    for (let i = 0; i < spawnExtra; i++) {
      const frac = spawnExtra > 1 ? i / (spawnExtra - 1) - 0.5 : 0;
      const spreadAngle = baseAngle + frac * 0.32 + (Math.random() - 0.5) * 0.06;
      const speedJitter = baseSpeed * (0.93 + Math.random() * 0.14);
      const offsetAlong = (Math.random() - 0.5) * 16;
      const offsetPerp = frac * 22;

      const childGates = new Set(parentRocket.passedGates);
      const nx = parentRocket.x + Math.cos(baseAngle) * offsetAlong - Math.sin(baseAngle) * offsetPerp;
      const ny = parentRocket.y + Math.sin(baseAngle) * offsetAlong + Math.cos(baseAngle) * offsetPerp;

      rockets.push({
        owner: parentRocket.owner,
        x: nx,
        y: ny,
        vx: Math.cos(spreadAngle) * speedJitter,
        vy: Math.sin(spreadAngle) * speedJitter,
        damage: parentRocket.damage,
        passedGates: childGates,
        smokeTimer: Math.random() * 0.04
      });
    }
  }

  function spawnDebris(x, y, color, count, speed = 150) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        r: 2.5 + Math.random() * 4.5,
        life: 0.38 + Math.random() * 0.42,
        maxLife: 0.8,
        color,
        gravity: 260
      });
    }
  }

  function damageTarget(target, dmg, hitX, hitY, isDefender = false) {
    const actualDmg = Math.max(1, Math.round(dmg));
    target.hp -= actualDmg;
    target.hitFlash = 0.14;
    screenShake = Math.min(13, screenShake + (isDefender ? 3.5 : 2));
    playStoneExplosion(target.hp <= 0);

    floatingTexts.push({
      x: hitX + (Math.random() - 0.5) * 14,
      y: hitY - 6,
      vy: -46,
      text: `-${actualDmg}`,
      color: "#ff3b30",
      life: 0.7,
      maxLife: 0.7,
      scale: 0.95
    });

    spawnDebris(hitX, hitY, "#8d8682", 4, 100);
    spawnDebris(hitX, hitY, "#ff7b00", 2, 70);

    if (target.hp <= 0) {
      const debrisColor = isDefender
        ? "#94a3b8"
        : target.kind === "turret"
          ? "#d62828"
          : target.kind === "gold"
            ? "#e9c46a"
            : "#7d7772";
      spawnDebris(
        target.x + (isDefender ? 0 : target.w * 0.5),
        target.y + (isDefender ? 0 : target.h * 0.5),
        debrisColor,
        10,
        165
      );
    }
  }

  function applyGravityToBlocks(blockList) {
    blockList.sort((a, b) => b.y - a.y);
    for (const b of blockList) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - 0.016);
      let supportY = DECK_Y;
      for (const other of blockList) {
        if (other === b) continue;
        if (other.y >= b.y + b.h - 4) {
          const overlapX = Math.min(b.x + b.w, other.x + other.w) - Math.max(b.x, other.x);
          if (overlapX > 5) supportY = Math.min(supportY, other.y);
        }
      }
      if (b.y + b.h < supportY - 1) {
        b.vy += 400 * 0.016;
        b.y += b.vy * 0.016;
        if (b.y + b.h >= supportY) {
          b.y = supportY - b.h;
          if (b.vy > 130) b.hp -= Math.round(b.vy * 0.12);
          b.vy = 0;
        }
      } else {
        b.vy = 0;
      }
    }
    for (let i = blockList.length - 1; i >= 0; i--) {
      if (blockList[i].hp <= 0) {
        const b = blockList[i];
        spawnDebris(b.x + b.w * 0.5, b.y + b.h * 0.5, "#7d7772", 7, 120);
        blockList.splice(i, 1);
      }
    }
  }

  function update(dt) {
    elapsed += dt;
    if (playerRecoil > 0) playerRecoil = Math.max(0, playerRecoil - dt * 36);
    if (enemyRecoil > 0) enemyRecoil = Math.max(0, enemyRecoil - dt * 36);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

    // Move Player Tank on left fort deck during aiming
    if (state === "aiming" && moveDir !== 0) {
      tankX = Math.max(TANK_MIN_X, Math.min(TANK_MAX_X, tankX + moveDir * 78 * dt));
    }

    // Enemy aim telegraph
    if (state === "enemy_aim") {
      enemyAimAngle += (enemyTargetAngle - enemyAimAngle) * Math.min(1, dt * 6);
      enemyAimTimer -= dt;
      if (enemyAimTimer <= 0) {
        fireEnemyVolley();
      }
    }

    // Oscillate center canyon multiplier gates
    for (const g of gates) {
      g.y = g.baseY + Math.sin(elapsed * g.speed + g.phase) * g.amp;
      if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3.5);
    }

    // Update rockets
    let hudDirty = false;
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vy += GRAVITY * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;

      // Smoke trail
      r.smokeTimer -= dt;
      if (r.smokeTimer <= 0 && particles.length < 700) {
        r.smokeTimer = 0.026;
        particles.push({
          x: r.x - r.vx * 0.014,
          y: r.y - r.vy * 0.014,
          vx: (Math.random() - 0.5) * 16,
          vy: -12 - Math.random() * 16,
          r: 3.5 + Math.random() * 4,
          life: 0.34 + Math.random() * 0.18,
          maxLife: 0.52,
          color: r.owner === "player" ? "#6e6159" : "#4a3f55",
          gravity: -15
        });
      }

      // Center multiplier gates
      for (const g of gates) {
        if (!r.passedGates.has(g.id)) {
          if (r.x >= g.x && r.x <= g.x + g.w && r.y >= g.y && r.y <= g.y + g.h) {
            r.passedGates.add(g.id);
            spawnGateSwarm(r, g);
          }
        }
      }

      let hit = false;
      if (r.owner === "player") {
        // Check enemy defenders
        for (let dIdx = defenders.length - 1; dIdx >= 0; dIdx--) {
          const d = defenders[dIdx];
          if (Math.abs(r.x - d.x) <= d.w * 0.65 && Math.abs(r.y - d.y) <= d.h * 0.65) {
            damageTarget(d, r.damage, r.x, r.y, true);
            if (d.hp <= 0) defenders.splice(dIdx, 1);
            hit = true;
            hudDirty = true;
            break;
          }
        }
        // Check enemy fort blocks
        if (!hit) {
          for (let bIdx = enemyBlocks.length - 1; bIdx >= 0; bIdx--) {
            const b = enemyBlocks[bIdx];
            if (r.x >= b.x - 3 && r.x <= b.x + b.w + 3 && r.y >= b.y - 3 && r.y <= b.y + b.h + 3) {
              damageTarget(b, r.damage, r.x, r.y, false);
              if (b.hp <= 0) enemyBlocks.splice(bIdx, 1);
              hit = true;
              hudDirty = true;
              break;
            }
          }
        }
      } else {
        // Enemy rocket hitting Player's left fort blocks
        for (let bIdx = playerBlocks.length - 1; bIdx >= 0; bIdx--) {
          const b = playerBlocks[bIdx];
          if (r.x >= b.x - 3 && r.x <= b.x + b.w + 3 && r.y >= b.y - 3 && r.y <= b.y + b.h + 3) {
            damageTarget(b, r.damage, r.x, r.y, false);
            if (b.hp <= 0) playerBlocks.splice(bIdx, 1);
            hit = true;
            hudDirty = true;
            break;
          }
        }
      }

      if (hit || r.x > W + 30 || r.x < -30 || r.y > 670 || r.y < -150) {
        if (!hit && r.y >= 660) {
          spawnDebris(r.x, 660, "#c77dff", 4, 80);
        }
        rockets.splice(i, 1);
      }
    }

    // Structural collapse for both forts
    applyGravityToBlocks(enemyBlocks);
    applyGravityToBlocks(playerBlocks);

    // Defenders gravity
    for (const d of defenders) {
      if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);
      let supportY = DECK_Y;
      for (const b of enemyBlocks) {
        if (d.x >= b.x - 4 && d.x <= b.x + b.w + 4 && b.y >= d.y) {
          supportY = Math.min(supportY, b.y);
        }
      }
      if (d.y + d.h * 0.5 < supportY - 1) {
        d.y += 220 * dt;
        if (d.y + d.h * 0.5 >= supportY) d.y = supportY - d.h * 0.5;
      }
    }

    // Particles & floating texts
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (p.gravity) p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (hudDirty) updateHUD();

    // Win / Loss / Turn transitions
    if (state === "player_firing" || state === "enemy_firing" || state === "aiming") {
      if (enemyBlocks.length === 0 && defenders.length === 0) {
        showVictoryModal();
        return;
      }
      if (playerBlocks.length === 0) {
        showDefeatModal();
        return;
      }
      if (state === "player_firing" && rockets.length === 0) {
        startEnemyTurn();
      } else if (state === "enemy_firing" && rockets.length === 0) {
        state = "aiming";
        updateHUD();
      }
    }
  }

  // =========================================================================
  // 9. PROCEDURAL CANVAS ARTWORK RENDERING
  // =========================================================================
  function drawPineTree(x, y, h, color) {
    ctx.fillStyle = color;
    for (let tier = 0; tier < 3; tier++) {
      const topY = y - h + tier * (h * 0.24);
      const botY = topY + h * 0.42;
      const halfW = (tier + 1) * (h * 0.14);
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x - halfW, botY);
      ctx.lineTo(x + halfW, botY);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBackground() {
    // Twilight sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, "#eb9ac9");
    skyGrad.addColorStop(0.28, "#a65eb9");
    skyGrad.addColorStop(0.62, "#461868");
    skyGrad.addColorStop(1, "#1f0836");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    for (const s of stars) {
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.2 + s.phase));
      ctx.fillStyle = `rgba(255, 240, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant purple mountain silhouettes
    ctx.fillStyle = "#532278";
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.lineTo(55, 320);
    ctx.lineTo(130, 385);
    ctx.lineTo(210, 290);
    ctx.lineTo(295, 375);
    ctx.lineTo(365, 315);
    ctx.lineTo(W, 395);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Glowing violet canyon energy/water base
    const waterGrad = ctx.createLinearGradient(0, 650, 0, H);
    waterGrad.addColorStop(0, "#b967ff");
    waterGrad.addColorStop(0.35, "#7b2cbf");
    waterGrad.addColorStop(1, "#240046");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 656, W, H - 656);

    ctx.strokeStyle = "rgba(235, 185, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const wy = 660 + Math.sin(x * 0.05 + elapsed * 3.2) * 3.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    // Left Steep Dark-Purple Mountain & Fort Deck
    ctx.fillStyle = "#160728";
    ctx.beginPath();
    ctx.moveTo(0, 248);
    ctx.lineTo(34, 286);
    ctx.lineTo(12, 355);
    ctx.lineTo(12, DECK_Y);
    ctx.lineTo(134, DECK_Y);
    ctx.lineTo(148, 760);
    ctx.lineTo(0, 760);
    ctx.closePath();
    ctx.fill();

    // Left fort deck surface
    ctx.fillStyle = "#2b124c";
    ctx.fillRect(8, DECK_Y, 126, 16);
    ctx.strokeStyle = "#6c35a6";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(8, DECK_Y);
    ctx.lineTo(134, DECK_Y);
    ctx.stroke();

    drawPineTree(18, 260, 40, "#0d031a");
    drawPineTree(36, 286, 32, "#0d031a");

    // Right Steep Dark-Purple Mountain & Fort Deck
    ctx.fillStyle = "#160728";
    ctx.beginPath();
    ctx.moveTo(W, 248);
    ctx.lineTo(386, 286);
    ctx.lineTo(408, 355);
    ctx.lineTo(408, DECK_Y);
    ctx.lineTo(286, DECK_Y);
    ctx.lineTo(272, 760);
    ctx.lineTo(W, 760);
    ctx.closePath();
    ctx.fill();

    // Right fort deck surface
    ctx.fillStyle = "#2b124c";
    ctx.fillRect(286, DECK_Y, 126, 16);
    ctx.strokeStyle = "#6c35a6";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(286, DECK_Y);
    ctx.lineTo(412, DECK_Y);
    ctx.stroke();

    drawPineTree(402, 260, 40, "#0d031a");
    drawPineTree(384, 286, 32, "#0d031a");
  }

  function drawGates() {
    for (const g of gates) {
      ctx.save();
      const pulse = 1 + g.flash * 0.12;
      const cx = g.x + g.w * 0.5;
      const cy = g.y + g.h * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      ctx.shadowColor = g.glow;
      ctx.shadowBlur = 16 + g.flash * 14;

      ctx.fillStyle = g.color + "38";
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-g.w * 0.5, -g.h * 0.5, g.w, g.h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(-g.w * 0.36, -g.h * 0.38, g.w * 0.72, 5);

      ctx.font = "900 22px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeText(`x${g.mult}`, 0, 2);
      ctx.fillStyle = g.glow;
      ctx.fillText(`x${g.mult}`, 0, 2);

      ctx.restore();
    }
  }

  function drawTank(x, y, angle, recoil, isEnemy) {
    ctx.save();
    // Tank treads
    ctx.fillStyle = "#1f1d2b";
    ctx.strokeStyle = isEnemy ? "#ef4444" : "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 18, y + 4, 36, 11, 5);
    ctx.fill();
    ctx.stroke();

    // Turret dome
    ctx.fillStyle = isEnemy ? "#7f1d1d" : "#334155";
    ctx.beginPath();
    ctx.arc(x, y + 2, 11, Math.PI, 0);
    ctx.fill();

    // Barrel
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const rx = -recoil;
    ctx.fillStyle = isEnemy ? "#991b1b" : "#2b2d42";
    ctx.beginPath();
    ctx.roundRect(rx - 6, -6, 34, 12, 4);
    ctx.fill();

    ctx.fillStyle = isEnemy ? "#f97316" : "#ffd166";
    ctx.fillRect(rx + 21, -7, 6, 14);
    ctx.restore();

    // Rollers
    ctx.fillStyle = "#ffd166";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(x + i * 10, y + 9.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTrajectoryArc() {
    if (state !== "aiming") return;
    const muzzleX = tankX + Math.cos(aimAngle) * 30;
    const muzzleY = TANK_Y + Math.sin(aimAngle) * 30;
    const vx = Math.cos(aimAngle) * LAUNCH_SPEED;
    const vy = Math.sin(aimAngle) * LAUNCH_SPEED;

    const steps = getAimArcSteps();
    const dtStep = 0.042;
    for (let i = 1; i <= steps; i++) {
      const t = i * dtStep;
      const px = muzzleX + vx * t;
      const py = muzzleY + vy * t + 0.5 * GRAVITY * t * t;
      if (px > W || py > 660) break;
      const alpha = Math.max(0.15, 1 - i / (steps + 2));
      ctx.fillStyle = `rgba(255, 240, 170, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.6, 3.2 - i * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBlockList(list) {
    for (const b of list) {
      ctx.save();
      const flash = b.hitFlash > 0;
      if (b.kind === "turret") {
        ctx.fillStyle = flash ? "#ffffff" : "#d62828";
        ctx.strokeStyle = "#780000";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x - 2, b.y + b.h);
        ctx.lineTo(b.x + b.w * 0.5, b.y);
        ctx.lineTo(b.x + b.w + 2, b.y + b.h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(b.x + b.w * 0.5, b.y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isGold = b.kind === "gold";
        const isSteel = b.kind === "steel";
        ctx.fillStyle = flash ? "#ffffff" : isGold ? "#7f6848" : isSteel ? "#475569" : "#5c5766";
        ctx.strokeStyle = isGold ? "#ffd166" : isSteel ? "#94a3b8" : "#322e3b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 3);
        ctx.fill();
        ctx.stroke();

        if ((isGold || isSteel) && !flash) {
          ctx.fillStyle = isGold ? "#e9c46a" : "#cbd5e1";
          ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 3);
        }

        const dmgRatio = 1 - b.hp / b.maxHp;
        if (dmgRatio > 0.25) {
          ctx.strokeStyle = "#1a1423";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(b.x + b.w * 0.3, b.y + 3);
          ctx.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.5);
          ctx.lineTo(b.x + b.w * 0.36, b.y + b.h - 3);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawDefenders() {
    for (const d of defenders) {
      const bob = Math.sin(elapsed * 4 + d.phase) * 1.5;
      ctx.save();
      ctx.translate(d.x, d.y + bob);

      const flash = d.hitFlash > 0;
      const bodyColor = flash ? "#ffffff" : d.type === "knight" ? "#64748b" : "#7c3aed";
      const accentColor = d.type === "knight" ? "#ffd166" : "#38bdf8";

      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = "#1e1b2e";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-7, -3, 14, 14, 3);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -8, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accentColor;
      ctx.fillRect(-3.5, -10, 7, 2.5);
      ctx.restore();
    }
  }

  function drawRockets() {
    for (const r of rockets) {
      const angle = Math.atan2(r.vy, r.vx);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(angle);

      const flameLen = 8 + Math.random() * 5;
      ctx.fillStyle = r.owner === "player" ? "#ff9f1c" : "#f43f5e";
      ctx.beginPath();
      ctx.moveTo(-7, -3);
      ctx.lineTo(-7 - flameLen, 0);
      ctx.lineTo(-7, 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = r.owner === "player" ? "#e63946" : "#7c3aed";
      ctx.beginPath();
      ctx.roundRect(-7, -4, 14, 8, 3);
      ctx.fill();

      ctx.fillStyle = r.owner === "player" ? "#ffd166" : "#38bdf8";
      ctx.fillRect(-2, -4, 3, 8);
      ctx.fillRect(3, -4, 3, 8);

      ctx.fillStyle = r.owner === "player" ? "#d62828" : "#be123c";
      ctx.beginPath();
      ctx.moveTo(7, -4);
      ctx.lineTo(13, 0);
      ctx.lineTo(7, 4);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  function drawParticlesAndTexts() {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const ft of floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(15 * ft.scale)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function render() {
    const rect = canvas.getBoundingClientRect();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    ctx.save();
    ctx.translate(viewOffsetX, viewOffsetY);
    ctx.scale(scaleX, scaleY);

    if (screenShake > 0) {
      const sx = (Math.random() - 0.5) * screenShake;
      const sy = (Math.random() - 0.5) * screenShake;
      ctx.translate(sx, sy);
    }

    drawBackground();
    drawGates();
    drawTrajectoryArc();
    drawBlockList(playerBlocks);
    drawBlockList(enemyBlocks);
    drawDefenders();
    drawTank(tankX, TANK_Y, aimAngle, playerRecoil, false);
    drawTank(ENEMY_CANNON_X, ENEMY_CANNON_Y, enemyAimAngle, enemyRecoil, true);
    drawRockets();
    drawParticlesAndTexts();

    ctx.restore();
  }

  // =========================================================================
  // 10. MAIN LOOP
  // =========================================================================
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  createStage(currentStage);
  requestAnimationFrame(loop);
})();
