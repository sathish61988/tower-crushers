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

  // Sync initial coins from Firebase if higher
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

  // Toast helper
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

    // Deep punch
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);

    // Rocket whoosh noise
    const bufSize = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.24);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  let lastChimeTime = 0;
  function playMultiplierChime(mult) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastChimeTime < 0.06) return;
    lastChimeTime = now;

    const baseFreq = mult >= 50 ? 660 : mult >= 20 ? 523.25 : 440;
    [1, 1.25, 1.5].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * ratio, now + idx * 0.035);
      gain.gain.setValueAtTime(0.001, now + idx * 0.035);
      gain.gain.linearRampToValueAtTime(0.16, now + idx * 0.035 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.035 + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.035);
      osc.stop(now + idx * 0.035 + 0.25);
    });
  }

  let lastExplosionTime = 0;
  function playStoneExplosion(heavy = false) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!heavy && now - lastExplosionTime < 0.045) return;
    lastExplosionTime = now;

    const dur = heavy ? 0.32 : 0.14;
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
    gain.gain.setValueAtTime(heavy ? 0.36 : 0.16, now);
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
      gain.gain.linearRampToValueAtTime(0.24, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.44);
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
  const CANNON_X = 76;
  const CANNON_Y = 418;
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
  // 4. GAME STATE & STAGE GENERATOR (25 Escalating Fortress Stages)
  // =========================================================================
  let currentStage = parseInt(localStorage.getItem("tc_stage") || "1", 10);
  if (Number.isNaN(currentStage) || currentStage < 1 || currentStage > MAX_STAGES) {
    currentStage = 1;
  }

  let volleysLeft = 4;
  let state = "aiming"; // "aiming" | "firing" | "victory" | "defeat"
  let isDragging = false;
  let aimAngle = -0.32;
  let cannonRecoil = 0;
  let screenShake = 0;
  let elapsed = 0;
  let adUsedThisStage = false;
  let lastStageReward = 0;

  let gates = [];
  let blocks = [];
  let defenders = [];
  let wheels = [];
  let rockets = [];
  let particles = [];
  let floatingTexts = [];
  let stars = [];

  for (let i = 0; i < 36; i++) {
    stars.push({
      x: Math.random() * W,
      y: 20 + Math.random() * 210,
      r: 0.7 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2
    });
  }

  function createStage(stageNum) {
    state = "aiming";
    adUsedThisStage = false;
    rockets = [];
    particles = [];
    floatingTexts = [];
    blocks = [];
    defenders = [];
    wheels = [];
    cannonRecoil = 0;
    screenShake = 0;

    // Volleys per stage
    volleysLeft = stageNum <= 5 ? 4 : stageNum <= 15 ? 4 : 5;

    // Gates inside the narrow vertical canyon gap (x: 134..234)
    const gateSpeedScale = 1 + (stageNum - 1) * 0.055;
    const gateShift = ((stageNum - 1) % 3) * 14 - 14;

    if (stageNum === 1) {
      gates = [
        {
          id: "g_top",
          x: 146,
          baseY: 205,
          y: 205,
          w: 72,
          h: 82,
          mult: 20,
          color: "#ffd166",
          glow: "#ffb703",
          amp: 18,
          speed: 1.5,
          phase: 0,
          flash: 0
        },
        {
          id: "g_mid",
          x: 146,
          baseY: 345,
          y: 345,
          w: 72,
          h: 82,
          mult: 10,
          color: "#38bdf8",
          glow: "#0284c7",
          amp: 20,
          speed: 1.8,
          phase: 2.1,
          flash: 0
        },
        {
          id: "g_bot",
          x: 146,
          baseY: 485,
          y: 485,
          w: 72,
          h: 82,
          mult: 50,
          color: "#4ade80",
          glow: "#16a34a",
          amp: 18,
          speed: 1.6,
          phase: 4.2,
          flash: 0
        }
      ];
    } else {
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
          x: 142 + (idx % 2 === 0 ? 4 : -4) + gateShift * 0.25,
          baseY: 200 + idx * 142 + gateShift * 0.5,
          y: 200 + idx * 142,
          w: Math.max(58, 72 - Math.floor(stageNum * 0.45)),
          h: Math.max(66, 82 - Math.floor(stageNum * 0.5)),
          mult,
          color: pal.color,
          glow: pal.glow,
          amp: 18 + (stageNum % 4) * 5,
          speed: (1.4 + idx * 0.25) * gateSpeedScale,
          phase: idx * 2.0 + stageNum * 0.7,
          flash: 0
        };
      });
    }

    // Build Multi-Tiered Stone-and-Gold Fortress on Right Cliff above Violet Energy Base
    const baseY = 588;
    const cols = stageNum <= 3 ? 3 : stageNum <= 10 ? 3 : 4;
    const blockW = cols === 4 ? 32 : 38;
    const blockH = 34;
    const startX = 276 + (cols === 3 ? 12 : 0);
    const tiers = Math.min(6, 3 + Math.floor((stageNum + 1) / 4));
    const hpScale = 1 + (stageNum - 1) * 0.28;

    // Tank-tread wheels under the fortress chassis
    const chassisW = cols * blockW + 8;
    const wheelCount = cols + 1;
    for (let i = 0; i < wheelCount; i++) {
      wheels.push({
        x: startX - 4 + (chassisW / (wheelCount - 1)) * i,
        y: baseY + 12,
        r: 12
      });
    }

    for (let row = 0; row < tiers; row++) {
      const y = baseY - (row + 1) * blockH;
      for (let col = 0; col < cols; col++) {
        // Taper upper tiers on some stages for silhouette variety
        if (row >= tiers - 1 && cols >= 4 && (col === 0 || col === cols - 1) && stageNum % 2 === 0) {
          continue;
        }
        const isGoldTrim = row === 0 || (row + col) % 3 === 0;
        const maxHp = Math.round((isGoldTrim ? 150 : 110) * hpScale);
        blocks.push({
          x: startX + col * blockW,
          y,
          w: blockW - 2,
          h: blockH - 2,
          hp: maxHp,
          maxHp,
          kind: isGoldTrim ? "gold" : "stone",
          vy: 0,
          hitFlash: 0
        });
      }
    }

    // Pointed red roofs on top columns
    const topBlocks = blocks.filter((b) => {
      return !blocks.some((other) => other !== b && Math.abs(other.x - b.x) < 10 && other.y < b.y);
    });
    topBlocks.forEach((tb, idx) => {
      if (idx % 2 === 0 || stageNum >= 4) {
        const roofHp = Math.round(85 * hpScale);
        blocks.push({
          x: tb.x,
          y: tb.y - 30,
          w: tb.w,
          h: 28,
          hp: roofHp,
          maxHp: roofHp,
          kind: "roof",
          vy: 0,
          hitFlash: 0
        });
      }
    });

    // Armored Knight / Golem Defenders on ledges
    const defenderCount = Math.min(4, 1 + Math.floor(stageNum / 3));
    const ledgeCandidates = blocks.filter((b) => b.kind !== "roof");
    for (let i = 0; i < defenderCount && i < ledgeCandidates.length; i++) {
      const host = ledgeCandidates[(i * 3 + stageNum) % ledgeCandidates.length];
      const defHp = Math.round(130 * hpScale);
      defenders.push({
        x: host.x + host.w * 0.5,
        y: host.y - 16,
        w: 22,
        h: 30,
        hp: defHp,
        maxHp: defHp,
        type: (i + stageNum) % 2 === 0 ? "knight" : "golem",
        phase: i * 1.4,
        hitFlash: 0
      });
    }

    updateHUD();
    hideModal();
    const hint = document.getElementById("aim-hint");
    if (hint) hint.classList.remove("hidden");
  }

  function updateHUD() {
    const stageEl = document.getElementById("stage-label");
    const volleyEl = document.getElementById("volley-label");
    if (stageEl) stageEl.textContent = `Stage ${currentStage} / ${MAX_STAGES}`;
    if (volleyEl) volleyEl.textContent = `Rockets: ${volleysLeft}`;
  }

  // =========================================================================
  // 5. INPUT HANDLING (Drag-to-Aim & Release-to-Fire)
  // =========================================================================
  function updateAimFromPointer(pt) {
    let dx = pt.x - CANNON_X;
    let dy = pt.y - CANNON_Y;
    // Support both direct-aim (right of cannon) and slingshot-pull (left of cannon)
    if (dx < -10) {
      dx = -dx;
      dy = -dy;
    }
    if (dx < 20) dx = 20;
    let angle = Math.atan2(dy, dx);
    // Clamp between -68 deg and +36 deg
    angle = Math.max(-1.18, Math.min(0.62, angle));
    aimAngle = angle;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "aiming" || volleysLeft <= 0) return;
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
    if (state === "aiming" && volleysLeft > 0) {
      fireCannon();
    }
  }

  canvas.addEventListener("pointerup", finishAim);
  canvas.addEventListener("pointercancel", () => {
    isDragging = false;
  });

  function fireCannon() {
    volleysLeft -= 1;
    state = "firing";
    cannonRecoil = 12;
    screenShake = 5;
    updateHUD();
    playCannonLaunch();

    const muzzleX = CANNON_X + Math.cos(aimAngle) * 34;
    const muzzleY = CANNON_Y + Math.sin(aimAngle) * 34;

    rockets.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(aimAngle) * LAUNCH_SPEED,
      vy: Math.sin(aimAngle) * LAUNCH_SPEED,
      damage: 42 + currentStage * 4,
      passedGates: new Set(),
      smokeTimer: 0,
      alive: true
    });

    // Muzzle flash & smoke burst
    for (let i = 0; i < 12; i++) {
      const ang = aimAngle + (Math.random() - 0.5) * 0.7;
      const spd = 40 + Math.random() * 110;
      particles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 4 + Math.random() * 6,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color: i < 5 ? "#ffbe0b" : "#7a6f69"
      });
    }
  }

  // =========================================================================
  // 6. MODAL & POST-LEVEL ACTIONS
  // =========================================================================
  const modal = document.getElementById("overlay-modal");
  const modalBadge = document.getElementById("modal-badge");
  const modalTitle = document.getElementById("modal-title");
  const modalSub = document.getElementById("modal-sub");
  const modalReward = document.getElementById("modal-reward");
  const modalAdBtn = document.getElementById("modal-ad-btn");
  const modalNextBtn = document.getElementById("modal-next-btn");
  const modalRetryBtn = document.getElementById("modal-retry-btn");

  function hideModal() {
    if (modal) modal.classList.remove("visible");
  }

  function showVictoryModal() {
    state = "victory";
    lastStageReward = 50 + currentStage * 15;
    saveCoins(totalCoins + lastStageReward);
    playVictoryFanfare();

    if (currentStage >= MAX_STAGES) {
      localStorage.setItem("tc_stage", "1");
    } else {
      localStorage.setItem("tc_stage", String(currentStage + 1));
    }

    if (modalBadge) modalBadge.textContent = `Stage ${currentStage} Cleared`;
    if (modalTitle) modalTitle.textContent = currentStage >= MAX_STAGES ? "All Fortresses Crushed!" : "Fortress Crushed!";
    if (modalSub) modalSub.textContent = "Awesome canyon barrage! Collect your reward.";
    if (modalReward) {
      modalReward.style.display = "inline-flex";
      modalReward.textContent = `🪙 +${lastStageReward} Coins`;
    }
    if (modalAdBtn) {
      modalAdBtn.style.display = "block";
      modalAdBtn.disabled = adUsedThisStage;
      modalAdBtn.textContent = adUsedThisStage ? "✓ 2x Coins Claimed" : "📺 2x Coins (Watch Ad)";
    }
    if (modalNextBtn) {
      modalNextBtn.style.display = "block";
      modalNextBtn.textContent = currentStage >= MAX_STAGES ? "Play Again from Stage 1" : "Next Stage →";
    }
    if (modalRetryBtn) modalRetryBtn.style.display = "block";
    if (modal) modal.classList.add("visible");
  }

  function showDefeatModal() {
    state = "defeat";
    if (modalBadge) modalBadge.textContent = `Stage ${currentStage}`;
    if (modalTitle) modalTitle.textContent = "Out of Rockets!";
    if (modalSub) modalSub.textContent = "The fortress still stands. Grab an extra volley or retry!";
    if (modalReward) modalReward.style.display = "none";
    if (modalAdBtn) {
      modalAdBtn.style.display = "block";
      modalAdBtn.disabled = adUsedThisStage;
      modalAdBtn.textContent = adUsedThisStage ? "Extra Volley Used" : "📺 Extra Volley (+2 Rockets)";
    }
    if (modalNextBtn) modalNextBtn.style.display = "none";
    if (modalRetryBtn) modalRetryBtn.style.display = "block";
    if (modal) modal.classList.add("visible");
  }

  if (modalAdBtn) {
    modalAdBtn.addEventListener("click", () => {
      if (adUsedThisStage) return;
      showRewardedAd(() => {
        adUsedThisStage = true;
        if (state === "victory") {
          saveCoins(totalCoins + lastStageReward);
          if (modalReward) modalReward.textContent = `🪙 +${lastStageReward * 2} Coins (2x!)`;
          modalAdBtn.disabled = true;
          modalAdBtn.textContent = "✓ 2x Coins Claimed";
          showToast(`+${lastStageReward} Bonus Coins!`);
        } else if (state === "defeat") {
          volleysLeft += 2;
          state = "aiming";
          updateHUD();
          hideModal();
          showToast("+2 Extra Rockets!");
        }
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
  // 7. PHYSICS & SIMULATION
  // =========================================================================
  const MAX_ACTIVE_ROCKETS = 240;

  function spawnGateSwarm(parentRocket, gate) {
    gate.flash = 1.0;
    playMultiplierChime(gate.mult);

    floatingTexts.push({
      x: gate.x + gate.w * 0.5,
      y: gate.y + gate.h * 0.5,
      vy: -42,
      text: `x${gate.mult}!`,
      color: gate.color,
      life: 0.9,
      maxLife: 0.9,
      scale: 1.25
    });

    const desiredCount = gate.mult;
    const availableSlots = Math.max(0, MAX_ACTIVE_ROCKETS - rockets.length);
    const spawnExtra = Math.min(desiredCount - 1, availableSlots);
    const totalRepresented = 1 + spawnExtra;
    const damageScale = desiredCount / totalRepresented;

    parentRocket.damage *= damageScale;

    const baseSpeed = Math.hypot(parentRocket.vx, parentRocket.vy);
    const baseAngle = Math.atan2(parentRocket.vy, parentRocket.vx);

    for (let i = 0; i < spawnExtra; i++) {
      const frac = spawnExtra > 1 ? i / (spawnExtra - 1) - 0.5 : 0;
      const spreadAngle = baseAngle + frac * 0.34 + (Math.random() - 0.5) * 0.06;
      const speedJitter = baseSpeed * (0.92 + Math.random() * 0.16);
      const offsetAlong = (Math.random() - 0.5) * 18;
      const offsetPerp = frac * 26;

      const childGates = new Set(parentRocket.passedGates);
      const nx = parentRocket.x + Math.cos(baseAngle) * offsetAlong - Math.sin(baseAngle) * offsetPerp;
      const ny = parentRocket.y + Math.sin(baseAngle) * offsetAlong + Math.cos(baseAngle) * offsetPerp;

      rockets.push({
        x: nx,
        y: ny,
        vx: Math.cos(spreadAngle) * speedJitter,
        vy: Math.sin(spreadAngle) * speedJitter,
        damage: parentRocket.damage,
        passedGates: childGates,
        smokeTimer: Math.random() * 0.04,
        alive: true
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
        r: 3 + Math.random() * 5,
        life: 0.4 + Math.random() * 0.45,
        maxLife: 0.85,
        color,
        gravity: 260
      });
    }
  }

  function damageTarget(target, dmg, hitX, hitY, isDefender = false) {
    const actualDmg = Math.max(1, Math.round(dmg));
    target.hp -= actualDmg;
    target.hitFlash = 0.14;
    screenShake = Math.min(14, screenShake + (isDefender ? 4 : 2.5));
    playStoneExplosion(target.hp <= 0);

    floatingTexts.push({
      x: hitX + (Math.random() - 0.5) * 16,
      y: hitY - 6,
      vy: -48,
      text: `-${actualDmg}`,
      color: "#ff3b30",
      life: 0.72,
      maxLife: 0.72,
      scale: 1
    });

    // Grey debris & smoke burst
    spawnDebris(hitX, hitY, "#8d8682", 5, 110);
    spawnDebris(hitX, hitY, "#ff7b00", 3, 80);

    if (target.hp <= 0) {
      const debrisColor = isDefender
        ? "#94a3b8"
        : target.kind === "roof"
          ? "#d62828"
          : target.kind === "gold"
            ? "#e9c46a"
            : "#7d7772";
      spawnDebris(target.x + (isDefender ? 0 : target.w * 0.5), target.y + (isDefender ? 0 : target.h * 0.5), debrisColor, 12, 180);
    }
  }

  function update(dt) {
    elapsed += dt;
    if (cannonRecoil > 0) cannonRecoil = Math.max(0, cannonRecoil - dt * 36);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

    // Oscillate gates smoothly
    for (const g of gates) {
      g.y = g.baseY + Math.sin(elapsed * g.speed + g.phase) * g.amp;
      if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3.5);
    }

    // Update rockets
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vy += GRAVITY * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;

      // Thick brownish-grey smoke trail
      r.smokeTimer -= dt;
      if (r.smokeTimer <= 0 && particles.length < 750) {
        r.smokeTimer = 0.025;
        particles.push({
          x: r.x - r.vx * 0.015,
          y: r.y - r.vy * 0.015,
          vx: (Math.random() - 0.5) * 18,
          vy: -12 - Math.random() * 18,
          r: 4 + Math.random() * 4.5,
          life: 0.38 + Math.random() * 0.2,
          maxLife: 0.58,
          color: Math.random() < 0.55 ? "#6e6159" : "#4f4640",
          gravity: -15
        });
      }

      // Check multiplier gates
      for (const g of gates) {
        if (!r.passedGates.has(g.id)) {
          if (r.x >= g.x && r.x <= g.x + g.w && r.y >= g.y && r.y <= g.y + g.h) {
            r.passedGates.add(g.id);
            spawnGateSwarm(r, g);
          }
        }
      }

      // Check collision with defenders
      let hit = false;
      for (let dIdx = defenders.length - 1; dIdx >= 0; dIdx--) {
        const d = defenders[dIdx];
        if (Math.abs(r.x - d.x) <= d.w * 0.6 && Math.abs(r.y - d.y) <= d.h * 0.6) {
          damageTarget(d, r.damage, r.x, r.y, true);
          if (d.hp <= 0) defenders.splice(dIdx, 1);
          hit = true;
          break;
        }
      }

      // Check collision with fortress blocks
      if (!hit) {
        for (let bIdx = blocks.length - 1; bIdx >= 0; bIdx--) {
          const b = blocks[bIdx];
          if (r.x >= b.x - 3 && r.x <= b.x + b.w + 3 && r.y >= b.y - 3 && r.y <= b.y + b.h + 3) {
            damageTarget(b, r.damage, r.x, r.y, false);
            if (b.hp <= 0) blocks.splice(bIdx, 1);
            hit = true;
            break;
          }
        }
      }

      // Check out of bounds or water/cliff impact
      if (hit || r.x > W + 30 || r.x < -30 || r.y > 670 || r.y < -120) {
        if (!hit && r.y >= 665) {
          spawnDebris(r.x, 665, "#c77dff", 5, 90);
        }
        rockets.splice(i, 1);
      }
    }

    // Progressive structural collapse: unsupported blocks fall
    const floorY = 588;
    blocks.sort((a, b) => b.y - a.y);
    for (const b of blocks) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      let supportY = floorY;
      for (const other of blocks) {
        if (other === b) continue;
        if (other.y >= b.y + b.h - 4) {
          const overlapX = Math.min(b.x + b.w, other.x + other.w) - Math.max(b.x, other.x);
          if (overlapX > 6) {
            supportY = Math.min(supportY, other.y);
          }
        }
      }
      if (b.y + b.h < supportY - 1) {
        b.vy += 420 * dt;
        b.y += b.vy * dt;
        if (b.y + b.h >= supportY) {
          b.y = supportY - b.h;
          if (b.vy > 130) {
            b.hp -= Math.round(b.vy * 0.14);
            screenShake = Math.min(10, screenShake + 2);
          }
          b.vy = 0;
        }
      } else {
        b.vy = 0;
      }
    }

    // Remove blocks crushed by falling
    for (let i = blocks.length - 1; i >= 0; i--) {
      if (blocks[i].hp <= 0) {
        const b = blocks[i];
        spawnDebris(b.x + b.w * 0.5, b.y + b.h * 0.5, "#7d7772", 8, 130);
        blocks.splice(i, 1);
      }
    }

    // Update defenders' hitFlash and gravity if their ledge broke
    for (let i = defenders.length - 1; i >= 0; i--) {
      const d = defenders[i];
      if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);
      let supportY = floorY;
      for (const b of blocks) {
        if (d.x >= b.x - 4 && d.x <= b.x + b.w + 4 && b.y >= d.y) {
          supportY = Math.min(supportY, b.y);
        }
      }
      if (d.y + d.h * 0.5 < supportY - 1) {
        d.y += 220 * dt;
        if (d.y + d.h * 0.5 >= supportY) {
          d.y = supportY - d.h * 0.5;
        }
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (p.gravity) p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update floating damage/multiplier texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    // Check stage win / loss
    if (state === "firing" || state === "aiming") {
      if (blocks.length === 0 && defenders.length === 0) {
        showVictoryModal();
      } else if (state === "firing" && rockets.length === 0) {
        if (volleysLeft > 0) {
          state = "aiming";
        } else {
          showDefeatModal();
        }
      }
    }
  }

  // =========================================================================
  // 8. PROCEDURAL CANVAS ARTWORK RENDERING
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
    // 1. Dusk twilight gradient sky (soft lavender-pink -> deep purple)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, "#eb9ac9");
    skyGrad.addColorStop(0.28, "#a65eb9");
    skyGrad.addColorStop(0.62, "#461868");
    skyGrad.addColorStop(1, "#1f0836");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle twinkling stars near top
    for (const s of stars) {
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.2 + s.phase));
      ctx.fillStyle = `rgba(255, 240, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Layered distant purple mountain silhouettes
    ctx.fillStyle = "#532278";
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.lineTo(55, 320);
    ctx.lineTo(125, 380);
    ctx.lineTo(210, 285);
    ctx.lineTo(295, 370);
    ctx.lineTo(365, 310);
    ctx.lineTo(W, 390);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#351152";
    ctx.beginPath();
    ctx.moveTo(0, 480);
    ctx.lineTo(80, 395);
    ctx.lineTo(165, 455);
    ctx.lineTo(255, 375);
    ctx.lineTo(340, 445);
    ctx.lineTo(W, 410);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // 3. Glowing violet energy/water base at bottom
    const waterGrad = ctx.createLinearGradient(0, 650, 0, H);
    waterGrad.addColorStop(0, "#b967ff");
    waterGrad.addColorStop(0.35, "#7b2cbf");
    waterGrad.addColorStop(1, "#240046");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 658, W, H - 658);

    // Animated energy/water ripples
    ctx.strokeStyle = "rgba(235, 185, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const wy = 662 + Math.sin(x * 0.05 + elapsed * 3.2) * 3.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    // 4. Tall curved dark-purple/black canyon cliffs + pine tree silhouettes
    // Left cliff
    ctx.fillStyle = "#160728";
    ctx.beginPath();
    ctx.moveTo(0, 240);
    ctx.quadraticCurveTo(68, 245, 96, 330);
    ctx.quadraticCurveTo(114, 395, 114, 428);
    ctx.lineTo(106, 448);
    ctx.quadraticCurveTo(122, 540, 128, 700);
    ctx.lineTo(0, 760);
    ctx.closePath();
    ctx.fill();

    // Left cliff rim highlight
    ctx.strokeStyle = "#4d2378";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 240);
    ctx.quadraticCurveTo(68, 245, 96, 330);
    ctx.quadraticCurveTo(114, 395, 114, 428);
    ctx.stroke();

    // Left peak pine silhouettes
    drawPineTree(22, 244, 44, "#0d031a");
    drawPineTree(46, 248, 52, "#0d031a");
    drawPineTree(72, 260, 36, "#0d031a");

    // Right cliff & fortress plateau
    ctx.fillStyle = "#160728";
    ctx.beginPath();
    ctx.moveTo(W, 250);
    ctx.quadraticCurveTo(355, 265, 345, 360);
    ctx.lineTo(272, 588);
    ctx.lineTo(256, 610);
    ctx.quadraticCurveTo(258, 665, 248, 760);
    ctx.lineTo(W, 760);
    ctx.closePath();
    ctx.fill();

    // Fortress plateau stone ledge
    ctx.fillStyle = "#260f42";
    ctx.fillRect(256, 588, W - 256, 22);
    ctx.strokeStyle = "#5a2a82";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(256, 588);
    ctx.lineTo(W, 588);
    ctx.stroke();

    // Right peak pine silhouettes
    drawPineTree(398, 258, 48, "#0d031a");
    drawPineTree(374, 268, 38, "#0d031a");
  }

  function drawGates() {
    for (const g of gates) {
      ctx.save();
      const pulse = 1 + g.flash * 0.12;
      const cx = g.x + g.w * 0.5;
      const cy = g.y + g.h * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      // Outer glow
      ctx.shadowColor = g.glow;
      ctx.shadowBlur = 18 + g.flash * 16;

      // Translucent glowing fill
      ctx.fillStyle = g.color + "38";
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-g.w * 0.5, -g.h * 0.5, g.w, g.h, 10);
      ctx.fill();
      ctx.stroke();

      // Inner shimmer bar
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(-g.w * 0.36, -g.h * 0.38, g.w * 0.72, 6);

      // Bold white-outlined multiplier text
      ctx.font = "900 24px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeText(`x${g.mult}`, 0, 2);
      ctx.fillStyle = g.glow;
      ctx.fillText(`x${g.mult}`, 0, 2);

      ctx.restore();
    }
  }

  function drawCannon() {
    ctx.save();
    // Stone pedestal
    ctx.fillStyle = "#41374f";
    ctx.fillRect(CANNON_X - 24, CANNON_Y + 8, 48, 18);
    ctx.fillStyle = "#2b2238";
    ctx.fillRect(CANNON_X - 28, CANNON_Y + 22, 56, 8);

    // Rotating brass-and-iron barrel
    ctx.save();
    ctx.translate(CANNON_X, CANNON_Y);
    ctx.rotate(aimAngle);
    const rx = -cannonRecoil;

    // Iron base barrel
    ctx.fillStyle = "#2b2d42";
    ctx.beginPath();
    ctx.roundRect(rx - 12, -11, 44, 22, 6);
    ctx.fill();

    // Sleek brass bands & muzzle ring
    ctx.fillStyle = "#e09f3e";
    ctx.fillRect(rx - 4, -12, 7, 24);
    ctx.fillRect(rx + 25, -13, 8, 26);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(rx + 27, -11, 4, 22);

    ctx.restore();

    // Spoked iron wheel
    ctx.fillStyle = "#1d1a26";
    ctx.strokeStyle = "#d4a338";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CANNON_X, CANNON_Y + 8, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(CANNON_X, CANNON_Y + 8, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawTrajectoryArc() {
    if (state !== "aiming" || volleysLeft <= 0) return;

    const muzzleX = CANNON_X + Math.cos(aimAngle) * 34;
    const muzzleY = CANNON_Y + Math.sin(aimAngle) * 34;
    const vx = Math.cos(aimAngle) * LAUNCH_SPEED;
    const vy = Math.sin(aimAngle) * LAUNCH_SPEED;

    const steps = 16;
    const dtStep = 0.045;
    for (let i = 1; i <= steps; i++) {
      const t = i * dtStep;
      const px = muzzleX + vx * t;
      const py = muzzleY + vy * t + 0.5 * GRAVITY * t * t;
      if (px > W || py > 660) break;
      const alpha = Math.max(0.15, 1 - i / (steps + 2));
      ctx.fillStyle = `rgba(255, 240, 170, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, 3.2 - i * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFortress() {
    // Tank-tread wheels on base
    if (blocks.length > 0 && wheels.length > 1) {
      const minX = wheels[0].x;
      const maxX = wheels[wheels.length - 1].x;
      ctx.fillStyle = "#1f1d2b";
      ctx.strokeStyle = "#6c757d";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(minX - 12, wheels[0].y - 11, maxX - minX + 24, 22, 11);
      ctx.fill();
      ctx.stroke();

      for (const w of wheels) {
        ctx.fillStyle = "#495057";
        ctx.beginPath();
        ctx.arc(w.x, w.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(w.x, w.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stone-and-gold blocks & pointed red roofs
    for (const b of blocks) {
      ctx.save();
      const flash = b.hitFlash > 0;
      if (b.kind === "roof") {
        // Pointed red roof with gold finial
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
        ctx.arc(b.x + b.w * 0.5, b.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isGold = b.kind === "gold";
        ctx.fillStyle = flash ? "#ffffff" : isGold ? "#7f6848" : "#5c5766";
        ctx.strokeStyle = isGold ? "#ffd166" : "#322e3b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 4);
        ctx.fill();
        ctx.stroke();

        // Gold trim / stone brick line
        if (isGold && !flash) {
          ctx.fillStyle = "#e9c46a";
          ctx.fillRect(b.x + 3, b.y + 3, b.w - 6, 4);
        } else if (!flash) {
          ctx.strokeStyle = "rgba(255,255,255,0.12)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(b.x + 4, b.y + b.h * 0.5);
          ctx.lineTo(b.x + b.w - 4, b.y + b.h * 0.5);
          ctx.stroke();
        }

        // Progressive crack lines when damaged
        const dmgRatio = 1 - b.hp / b.maxHp;
        if (dmgRatio > 0.25) {
          ctx.strokeStyle = "#1a1423";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(b.x + b.w * 0.3, b.y + 3);
          ctx.lineTo(b.x + b.w * 0.48, b.y + b.h * 0.5);
          ctx.lineTo(b.x + b.w * 0.36, b.y + b.h - 4);
          if (dmgRatio > 0.6) {
            ctx.moveTo(b.x + b.w * 0.48, b.y + b.h * 0.5);
            ctx.lineTo(b.x + b.w * 0.78, b.y + b.h * 0.72);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Original armored knight / golem defenders
    for (const d of defenders) {
      const bob = Math.sin(elapsed * 4 + d.phase) * 1.5;
      ctx.save();
      ctx.translate(d.x, d.y + bob);

      const flash = d.hitFlash > 0;
      const bodyColor = flash ? "#ffffff" : d.type === "knight" ? "#64748b" : "#7c3aed";
      const accentColor = d.type === "knight" ? "#ffd166" : "#38bdf8";

      // Torso armor
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = "#1e1b2e";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-8, -4, 16, 17, 4);
      ctx.fill();
      ctx.stroke();

      // Helmet / head
      ctx.beginPath();
      ctx.arc(0, -10, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing visor
      ctx.fillStyle = accentColor;
      ctx.fillRect(-4, -12, 8, 3);

      // Shield
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.roundRect(-12, -2, 6, 12, 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawRockets() {
    for (const r of rockets) {
      const angle = Math.atan2(r.vy, r.vx);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(angle);

      // Fiery exhaust cone
      const flameLen = 9 + Math.random() * 6;
      ctx.fillStyle = "#ff9f1c";
      ctx.beginPath();
      ctx.moveTo(-8, -3.5);
      ctx.lineTo(-8 - flameLen, 0);
      ctx.lineTo(-8, 3.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fff3b0";
      ctx.beginPath();
      ctx.moveTo(-8, -1.8);
      ctx.lineTo(-8 - flameLen * 0.55, 0);
      ctx.lineTo(-8, 1.8);
      ctx.closePath();
      ctx.fill();

      // Brass tail fins
      ctx.fillStyle = "#e09f3e";
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-11, -7);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.lineTo(-11, 7);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();

      // Red-and-gold striped turbo rocket body
      ctx.fillStyle = "#e63946";
      ctx.beginPath();
      ctx.roundRect(-8, -4.5, 16, 9, 3);
      ctx.fill();

      // Gold diagonal/vertical stripes
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(-3, -4.5, 3, 9);
      ctx.fillRect(3, -4.5, 3, 9);

      // Nosecone
      ctx.fillStyle = "#d62828";
      ctx.beginPath();
      ctx.moveTo(8, -4.5);
      ctx.lineTo(14, 0);
      ctx.lineTo(8, 4.5);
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
      ctx.font = `900 ${Math.round(16 * ft.scale)}px system-ui, -apple-system, sans-serif`;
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
    drawFortress();
    drawCannon();
    drawRockets();
    drawParticlesAndTexts();

    ctx.restore();
  }

  // =========================================================================
  // 9. MAIN LOOP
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
