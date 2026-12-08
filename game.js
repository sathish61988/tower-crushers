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
  const WINNERS_RTDB_URL = `${FIREBASE_DB_URL}/winners.json`;
  const _reportedWinKeys = new Set();
  function getPlayerDisplayName() {
    try {
      const q = new URLSearchParams(window.location.search).get("uname");
      if (q && q.trim()) {
        const clean = q.trim().slice(0, 24);
        try { localStorage.setItem("tz_verified_name", clean); } catch (_) {}
        return clean;
      }
    } catch (_) {}
    try {
      const tgFirst = window.Telegram?.WebApp?.initDataUnsafe?.user?.first_name;
      if (tgFirst && String(tgFirst).trim()) return String(tgFirst).trim().slice(0, 24);
    } catch (_) {}
    try {
      const lsName = localStorage.getItem("tz_verified_name");
      if (lsName && lsName.trim() && lsName.trim() !== "Explorer") return lsName.trim().slice(0, 24);
    } catch (_) {}
    return "Player";
  }
  function getPlayerUid() {
    try {
      const tgId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
      if (tgId) return String(tgId);
      const q = new URLSearchParams(window.location.search).get("uid");
      if (q && q.trim() && q.trim() !== "guest_browser") {
        try { localStorage.setItem("tz_uid", q.trim()); } catch (_) {}
        return q.trim();
      }
      const ls = localStorage.getItem("tz_verified_uid") || localStorage.getItem("tz_uid");
      if (ls && ls.trim() && ls.trim() !== "guest_browser") return ls.trim();
      const generated = "web_" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("tz_uid", generated);
      return generated;
    } catch (_) {}
    return "web_" + Math.random().toString(36).slice(2, 10);
  }
  function reportLiveWinner(gameTitle, rewardText, eventKey) {
    try {
      if (!rewardText) return;
      if (eventKey) {
        if (_reportedWinKeys.has(eventKey)) return;
        _reportedWinKeys.add(eventKey);
      }
      fetch(WINNERS_RTDB_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: getPlayerDisplayName(),
          game: gameTitle,
          reward: String(rewardText).trim(),
          uid: getPlayerUid(),
          ts: Date.now(),
        }),
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }
  const urlParams = new URLSearchParams(window.location.search);
  const DEFAULT_ADSGRAM_BLOCK_ID = "64076";
  const rawBlockId = (urlParams.get("blockId") || "").trim();
  const ADSGRAM_BLOCK_ID = /^\d+$/.test(rawBlockId) ? rawBlockId : DEFAULT_ADSGRAM_BLOCK_ID;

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
    const hash = (window.__tzAdsgram && window.__tzAdsgram.getFullHash()) || window.location.hash || sessionStorage.getItem("tz_full_tg_hash") || localStorage.getItem("tz_full_tg_hash") || sessionStorage.getItem("tz_tg_hash") || "";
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
    return getPlayerUid();
  }

  const uid = getUserId();
  const sessionId = `tc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const presenceUrl = `${FIREBASE_DB_URL}/online/${encodeURIComponent(sessionId)}.json`;
  const coinsUrl = `${FIREBASE_DB_URL}/users/${encodeURIComponent(uid)}/coins.json`;
  const lastCoinSourceUrl = `${FIREBASE_DB_URL}/users/${encodeURIComponent(uid)}/lastCoinSource.json`;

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

  // Coin & Upgrade State (localStorage + Firebase RTDB)
  const MAX_UPGRADE_LV = 10;
  let fortLevel = parseInt(localStorage.getItem("tc_fort_level") || "1", 10);
  if (Number.isNaN(fortLevel) || fortLevel < 1 || fortLevel > MAX_UPGRADE_LV) fortLevel = 1;

  let tankLevel = parseInt(localStorage.getItem("tc_tank_level") || "1", 10);
  if (Number.isNaN(tankLevel) || tankLevel < 1 || tankLevel > MAX_UPGRADE_LV) tankLevel = 1;

  let bombLevel = parseInt(localStorage.getItem("tc_bomb_level") || "1", 10);
  if (Number.isNaN(bombLevel) || bombLevel < 1 || bombLevel > MAX_UPGRADE_LV) bombLevel = 1;

  function getUpgradeCost(level) {
    return 45 * level;
  }

  let totalCoins = parseInt(localStorage.getItem("tapzone_coins") || "0", 10);
  if (Number.isNaN(totalCoins) || totalCoins < 0) totalCoins = 0;

  function renderCoins() {
    const el = document.getElementById("coin-value");
    if (el) el.textContent = String(totalCoins);
    const shopEl = document.getElementById("shop-coins-label");
    if (shopEl) shopEl.textContent = String(totalCoins);
    const canAfford =
      (fortLevel < MAX_UPGRADE_LV && totalCoins >= getUpgradeCost(fortLevel)) ||
      (tankLevel < MAX_UPGRADE_LV && totalCoins >= getUpgradeCost(tankLevel)) ||
      (bombLevel < MAX_UPGRADE_LV && totalCoins >= getUpgradeCost(bombLevel));
    const sBtn = document.getElementById("shop-btn");
    if (sBtn) sBtn.classList.toggle("has-upgrade", canAfford);
    const homeDot = document.getElementById("home-upg-dot");
    if (homeDot) homeDot.classList.toggle("visible", canAfford);
  }

  let isFirebaseCoinsLoaded = false;
  let serverCoins = 0;

  function writeLastCoinSource(delta, before, after) {
    try {
      fetch(lastCoinSourceUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: "tower-crushers", delta, before, after, ts: Date.now() }),
        keepalive: true
      }).catch(() => {});
    } catch (_) {}
  }

  function saveCoins(newAmount) {
    if (!isFirebaseCoinsLoaded) return;
    const delta = Math.floor(newAmount) - totalCoins;
    if (!Number.isFinite(delta) || delta === 0 || delta > 600) return;
    totalCoins = Math.max(0, Math.floor(newAmount));
    localStorage.setItem("tapzone_coins", String(totalCoins));
    renderCoins();
    fetch(coinsUrl, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((remoteCoins) => {
        const base = typeof remoteCoins === "number" ? Math.max(0, Math.floor(remoteCoins)) : serverCoins;
        const next = Math.max(0, base + delta);
        serverCoins = next;
        totalCoins = next;
        localStorage.setItem("tapzone_coins", String(totalCoins));
        renderCoins();
        writeLastCoinSource(delta, base, next);
        return fetch(coinsUrl, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(totalCoins)
        });
      })
      .catch(() => {});
  }

  fetch(coinsUrl, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((remoteCoins) => {
      serverCoins = typeof remoteCoins === "number" ? Math.max(0, Math.floor(remoteCoins)) : 0;
      totalCoins = serverCoins;
      isFirebaseCoinsLoaded = true;
      localStorage.setItem("tapzone_coins", String(totalCoins));
      renderCoins();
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

  function hydrateTelegramHash() {
    try {
      const h = window.__RAW_TG_HASH__ || window.location.hash || sessionStorage.getItem("tz_tg_hash") || "";
      const p = new URLSearchParams(h.charAt(0) === "#" ? h.slice(1) : h);
      const raw = sessionStorage.getItem("__telegram__initParams");
      const s = raw ? JSON.parse(raw) : null;
      if (!p.get("tgWebAppData") && s && s.tgWebAppData) p.set("tgWebAppData", s.tgWebAppData);
      if (p.get("tgWebAppData")) {
        if (!p.get("tgWebAppVersion")) p.set("tgWebAppVersion", (s && s.tgWebAppVersion) || "8.0");
        if (!p.get("tgWebAppPlatform")) p.set("tgWebAppPlatform", (s && s.tgWebAppPlatform) || "android");
        if (!p.get("tgWebAppThemeParams")) {
          const tp = s && s.tgWebAppThemeParams;
          p.set("tgWebAppThemeParams", typeof tp === "string" ? tp : JSON.stringify(tp || {}));
        }
        const nextHash = "#" + p.toString();
        try { sessionStorage.setItem("tz_tg_hash", nextHash); } catch (_) {}
        if (nextHash !== window.location.hash) {
          history.replaceState(null, "", window.location.pathname + window.location.search + nextHash);
        }
      }
    } catch (_) {}
  }

  function isInsideTelegramEnv() {
    let tzHash = "";
    try { tzHash = sessionStorage.getItem("tz_tg_hash") || ""; } catch (_) {}
    return Boolean(
      window.TelegramWebviewProxy ||
      (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.platform && window.Telegram.WebApp.platform !== "unknown") ||
      (window.location.hash || "").includes("tgWebAppData") ||
      (window.__RAW_TG_HASH__ || "").includes("tgWebAppData") ||
      tzHash.includes("tgWebAppData")
    );
  }

  function waitForAdsgram(timeoutMs = 3000) {
    return new Promise((resolve) => {
      if (window.Adsgram && typeof window.Adsgram.init === "function") return resolve(window.Adsgram);
      const start = Date.now();
      const iv = setInterval(() => {
        if (window.Adsgram && typeof window.Adsgram.init === "function") {
          clearInterval(iv);
          resolve(window.Adsgram);
        } else if (Date.now() - start >= timeoutMs) {
          clearInterval(iv);
          resolve(null);
        }
      }, 100);
    });
  }

  async function showRewardedAd(onReward, onFinally) {
    hydrateTelegramHash();
    if (!isInsideTelegramEnv()) {
      showToast("Open inside Telegram to watch rewarded ads.");
      if (onFinally) onFinally();
      return;
    }
    const sdk = await waitForAdsgram(3000);
    if (!sdk) {
      showToast("Ad SDK still loading. Try again.");
      if (onFinally) onFinally();
      return;
    }
    try {
      const ctrl = adController || sdk.init({ blockId: String(ADSGRAM_BLOCK_ID) });
      adController = ctrl;
      await ctrl.show();
      onReward();
    } catch (err) {
      console.error("[AdsGram Error]", ADSGRAM_BLOCK_ID, err);
      showToast(err?.description || err?.message || "Ad not filled right now, try again.");
    } finally {
      if (onFinally) onFinally();
    }
  }

  // =========================================================================
  // 2. PROCEDURAL WEB AUDIO API SOUND EFFECTS & BACKGROUND MUSIC (BGM)
  // =========================================================================
  let audioCtx = null;
  let bgmGain = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let isMuted = localStorage.getItem("tc_muted") === "1";

  let lastHapticTime = 0;
  function triggerLightHaptic() {
    const now = performance.now();
    if (now - lastHapticTime < 320) return;
    lastHapticTime = now;
    try {
      tg?.HapticFeedback?.impactOccurred?.("light");
    } catch (_) {}
  }

  const muteBtn = document.getElementById("mute-btn");
  function updateMuteUI() {
    if (muteBtn) muteBtn.textContent = isMuted ? "🔇" : "🔊";
    if (bgmGain && audioCtx) {
      bgmGain.gain.setTargetAtTime(isMuted ? 0 : 0.14, audioCtx.currentTime, 0.04);
    }
  }
  updateMuteUI();

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      isMuted = !isMuted;
      localStorage.setItem("tc_muted", isMuted ? "1" : "0");
      updateMuteUI();
      if (!isMuted) ensureAudio();
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (!audioCtx) return;
    if (document.hidden) {
      audioCtx.suspend().catch(() => {});
    } else if (!isMuted) {
      audioCtx.resume().catch(() => {});
    }
  });

  function startBGM() {
    if (bgmTimer || !audioCtx || !bgmGain) return;
    const bassNotes = [73.42, 73.42, 58.27, 58.27, 65.41, 65.41, 55.0, 65.41]; // D2, Bb1, C2, A1
    const leadNotes = [293.66, 0, 349.23, 440.0, 392.0, 0, 329.63, 261.63]; // D4, F4, A4, G4, E4, C4

    bgmTimer = setInterval(() => {
      if (!audioCtx || !bgmGain || isMuted || document.hidden || audioCtx.state !== "running") return;
      const now = audioCtx.currentTime;
      const step = bgmStep % 16;
      bgmStep++;

      // Heroic war kick on main beats
      if (step % 4 === 0 || step === 14) {
        const kOsc = audioCtx.createOscillator();
        const kGain = audioCtx.createGain();
        kOsc.type = "sine";
        kOsc.frequency.setValueAtTime(115, now);
        kOsc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kGain.gain.setValueAtTime(0.42, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kOsc.connect(kGain).connect(bgmGain);
        kOsc.start(now);
        kOsc.stop(now + 0.15);
      }

      // Crisp hi-hat tick on off-beats
      if (step % 2 === 1) {
        const hOsc = audioCtx.createOscillator();
        const hGain = audioCtx.createGain();
        hOsc.type = "triangle";
        hOsc.frequency.setValueAtTime(5200, now);
        hGain.gain.setValueAtTime(0.04, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        hOsc.connect(hGain).connect(bgmGain);
        hOsc.start(now);
        hOsc.stop(now + 0.035);
      }

      // Deep bass pulse
      if (step % 2 === 0) {
        const bFreq = bassNotes[Math.floor(step / 2) % bassNotes.length];
        const bOsc = audioCtx.createOscillator();
        const bGain = audioCtx.createGain();
        bOsc.type = "sawtooth";
        const bFilter = audioCtx.createBiquadFilter();
        bFilter.type = "lowpass";
        bFilter.frequency.setValueAtTime(260, now);
        bOsc.frequency.setValueAtTime(bFreq, now);
        bGain.gain.setValueAtTime(0.18, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        bOsc.connect(bFilter).connect(bGain).connect(bgmGain);
        bOsc.start(now);
        bOsc.stop(now + 0.25);
      }

      // Atmospheric synth melody
      if (step % 2 === 0) {
        const lFreq = leadNotes[Math.floor(step / 2) % leadNotes.length];
        if (lFreq > 0) {
          const lOsc = audioCtx.createOscillator();
          const lGain = audioCtx.createGain();
          lOsc.type = "triangle";
          lOsc.frequency.setValueAtTime(lFreq, now);
          lGain.gain.setValueAtTime(0.001, now);
          lGain.gain.linearRampToValueAtTime(0.11, now + 0.03);
          lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          lOsc.connect(lGain).connect(bgmGain);
          lOsc.start(now);
          lOsc.stop(now + 0.32);
        }
      }
    }, 185);
  }

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC();
        bgmGain = audioCtx.createGain();
        bgmGain.gain.value = isMuted ? 0 : 0.14;
        bgmGain.connect(audioCtx.destination);
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    if (audioCtx && !bgmTimer) startBGM();
    if (isMuted) return null;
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
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  let lastChimeTime = 0;
  function playMultiplierChime(mult) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastChimeTime < 0.07) return;
    lastChimeTime = now;

    const baseFreq = mult >= 40 ? 660 : mult >= 20 ? 523.25 : 440;
    [1, 1.25, 1.5].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * ratio, now + idx * 0.03);
      gain.gain.setValueAtTime(0.001, now + idx * 0.03);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.03 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.03 + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.03);
      osc.stop(now + idx * 0.03 + 0.22);
    });
  }

  let lastExplosionTime = 0;
  function playStoneExplosion(heavy = false) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!heavy && now - lastExplosionTime < 0.05) return;
    lastExplosionTime = now;

    const dur = heavy ? 0.28 : 0.12;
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
    gain.gain.setValueAtTime(heavy ? 0.32 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  let lastClashTime = 0;
  function playSwordClash() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastClashTime < 0.12) return;
    lastClashTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(980 + Math.random() * 260, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  function playVictoryFanfare() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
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
  const GRAVITY = 420;
  const LAUNCH_SPEED = 415;
  const DECK_Y = 548;
  const TANK_Y = DECK_Y - 14;
  const TANK_MIN_X = 94;
  const TANK_MAX_X = 132;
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
  // 4. STAGE THEMES (5 Distinct Worlds across Stages 1-25) & UPGRADES
  // =========================================================================
  const THEMES = [
    {
      name: "Twilight",
      fullName: "Twilight Canyon",
      sky: ["#eb9ac9", "#a65eb9", "#461868", "#1f0836"],
      mountain: "#532278",
      cliff: "#160728",
      deck: "#2b124c",
      deckRim: "#6c35a6",
      river: ["#b967ff", "#7b2cbf", "#240046"],
      bridgeStone: "#4a3f5c",
      bridgeWood: "#7f5539",
      weather: "stars"
    },
    {
      name: "Inferno",
      fullName: "Volcanic Inferno",
      sky: ["#ff9e00", "#e63946", "#6a040f", "#240006"],
      mountain: "#4a0e0e",
      cliff: "#1c0909",
      deck: "#381410",
      deckRim: "#f97316",
      river: ["#ffbe0b", "#fb5607", "#9b2226"],
      bridgeStone: "#44302b",
      bridgeWood: "#6c341f",
      weather: "embers"
    },
    {
      name: "Glacier",
      fullName: "Frozen Glacier",
      sky: ["#e0f2fe", "#7dd3fc", "#0369a1", "#0c2d48"],
      mountain: "#1e4e79",
      cliff: "#0b2239",
      deck: "#164e63",
      deckRim: "#67e8f9",
      river: ["#a5f3fc", "#0284c7", "#082f49"],
      bridgeStone: "#335c7d",
      bridgeWood: "#4f7cac",
      weather: "snow"
    },
    {
      name: "Storm",
      fullName: "Storm Citadel",
      sky: ["#64748b", "#334155", "#1e1b4b", "#090a1a"],
      mountain: "#1e293b",
      cliff: "#0f172a",
      deck: "#1e293b",
      deckRim: "#38bdf8",
      river: ["#38bdf8", "#1d4ed8", "#0f172a"],
      bridgeStone: "#334155",
      bridgeWood: "#475569",
      weather: "storm"
    },
    {
      name: "Eclipse",
      fullName: "Solar Eclipse",
      sky: ["#fde68a", "#92400e", "#2e1065", "#090412"],
      mountain: "#240a3d",
      cliff: "#10041c",
      deck: "#2d1600",
      deckRim: "#fbbf24",
      river: ["#fbbf24", "#b45309", "#1e0a00"],
      bridgeStone: "#3b2c1a",
      bridgeWood: "#78350f",
      weather: "eclipse"
    }
  ];

  function getStageTheme(stageNum) {
    const idx = Math.min(4, Math.floor((stageNum - 1) / 5));
    return THEMES[idx];
  }

  let currentStage = parseInt(localStorage.getItem("tc_stage") || "1", 10);
  if (Number.isNaN(currentStage) || currentStage < 1 || currentStage > MAX_STAGES) currentStage = 1;

  let maxUnlockedStage = parseInt(localStorage.getItem("tc_max_stage") || "5", 10);
  if (Number.isNaN(maxUnlockedStage) || maxUnlockedStage < 5) maxUnlockedStage = 5;
  maxUnlockedStage = Math.min(MAX_STAGES, Math.max(maxUnlockedStage, currentStage));
  localStorage.setItem("tc_max_stage", String(maxUnlockedStage));

  function getGrenadeSplashDamage() {
    return Math.round(24 + (bombLevel - 1) * 7);
  }

  function getSiegeBombDamage() {
    return Math.round(48 + (bombLevel - 1) * 14);
  }

  function getPlayerBaseRockets() {
    return 1 + Math.floor((tankLevel - 1) / 3);
  }

  function getPlayerRocketDamage() {
    return Math.round(30 + (tankLevel - 1) * 8);
  }

  function getTankMagazineSize() {
    return Math.min(4, 2 + Math.floor((tankLevel - 1) / 3));
  }

  function getPlayerShieldMaxHp() {
    return Math.round(160 + (currentStage - 1) * 28 + (fortLevel - 1) * 55);
  }

  function getAimArcSteps() {
    return 34 + tankLevel * 2;
  }

  // =========================================================================
  // 5. REAL-TIME BATTLEFIELD STATE
  // =========================================================================
  let state = "ready"; // "ready" | "battle" | "victory" | "defeat"
  let battleStarted = false;
  let isDragging = false;
  let tankX = 42;
  let moveDir = 0;
  let aimAngle = -0.52;
  let ammoInMag = 2;
  let playerReloadTimer = 0;
  const MAG_RELOAD_TIME = 2.0;

  let enemyAimAngle = -2.55;
  let enemyCannonTimer = 3.2;
  let enemyBurstRemaining = 0;
  let enemyBurstDelay = 0;
  let enemyBurstSpacing = 0;
  let enemyBurstSpeedMult = 1.0;
  let enemyCharge = 0;
  let enemySpawnTimer = 1.6;
  let playerSpawnTimer = 2.8;

  function getEnemyCannonInterval(stage) {
    if (stage <= 3) return 3.2;
    if (stage <= 8) return 2.2;
    if (stage <= 15) return 1.6;
    return 1.1;
  }

  function getEnemyBurstConfig(stage) {
    if (stage <= 3) return { count: 1, spacing: 0, speedMult: 1.0 };
    if (stage <= 8) return { count: Math.random() < 0.5 ? 2 : 1, spacing: 0.25, speedMult: 1.25 };
    if (stage <= 15) return { count: 2, spacing: 0.25, speedMult: 1.4 };
    return { count: 3, spacing: 0.2, speedMult: 1.55 };
  }

  let playerRecoil = 0;
  let enemyRecoil = 0;
  let screenShake = 0;
  let lightningFlash = 0;
  let elapsed = 0;
  let windAccel = 0;
  let coinsAdUsed = false;
  let repairAdUsed = false;
  let lastStageReward = 0;

  let gates = [];
  let deflectors = [];
  let enemyShield = null;
  let playerShield = null;
  let shieldShockwaves = [];
  let isAdPaused = false;
  let playerBlocks = [];
  let enemyBlocks = [];
  let defenders = [];
  let soldiers = [];
  let grenades = [];
  let rockets = [];
  let particles = [];
  let floatingTexts = [];
  let ambientParticles = [];

  let playerMaxFortHp = 1;
  let enemyMaxFortHp = 1;
  let nextVolleyId = 1;
  let homeDemoTimer = 0.6;
  const volleySpawnCounts = new Map();

  function initAmbient(theme) {
    ambientParticles = [];
    for (let i = 0; i < 36; i++) {
      ambientParticles.push({
        x: Math.random() * W,
        y: theme.weather === "embers" ? 400 + Math.random() * 340 : Math.random() * 480,
        r: 0.9 + Math.random() * 1.8,
        spd: 18 + Math.random() * 28,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function buildPlayerFort() {
    playerBlocks = [];

    // Automatic stage-based fort growth + manual Fort Upgrade bonus
    let cols = 2;
    let tiers = 3;
    let addTurrets = false;

    if (currentStage <= 4) {
      cols = 2;
      tiers = 3 + (currentStage >= 3 ? 1 : 0); // 6-8 blocks
    } else if (currentStage <= 9) {
      cols = 2;
      tiers = 5 + (currentStage >= 7 ? 1 : 0); // 10-12 taller wall blocks
    } else if (currentStage <= 15) {
      cols = 3;
      tiers = 4; // 12 base + 2-3 turrets = 14-15+ blocks
      addTurrets = true;
    } else {
      cols = 4;
      tiers = 4 + (currentStage >= 21 ? 1 : 0); // 16-20 base + turrets = 18-22+ blocks
      addTurrets = true;
    }

    // Manual Fort Upgrade adds extra rows/blocks and +22% HP per level
    const bonusBlocks = Math.floor((fortLevel - 1) / 2);
    const blockW = cols === 4 ? 19 : cols === 3 ? 23 : 26;
    const blockH = 22;
    const hpScale = (1 + (fortLevel - 1) * 0.22) * (1 + (currentStage - 1) * 0.08);
    const startX = 10;

    for (let row = 0; row < tiers; row++) {
      const y = DECK_Y - (row + 1) * blockH;
      for (let col = 0; col < cols; col++) {
        const isSteel = currentStage >= 10 && (row === 0 || (row + col) % 2 === 0);
        const isGold = !isSteel && (row === 0 || (row + col) % 2 === 0);
        const kind = isSteel ? "steel" : isGold ? "gold" : "stone";
        const baseHp = isSteel ? 175 : isGold ? 145 : 115;
        const maxHp = Math.round(baseHp * hpScale);
        playerBlocks.push({
          x: startX + col * blockW,
          y,
          w: blockW - 2,
          h: blockH - 2,
          hp: maxHp,
          maxHp,
          kind,
          vy: 0,
          hitFlash: 0
        });
      }
    }

    // Extra blocks from manual Fort Upgrade
    for (let b = 0; b < bonusBlocks; b++) {
      const col = b % cols;
      const topInCol = playerBlocks
        .filter((blk) => Math.abs(blk.x - (startX + col * blockW)) < 4)
        .reduce((minY, blk) => Math.min(minY, blk.y), DECK_Y);
      const maxHp = Math.round(160 * hpScale);
      playerBlocks.push({
        x: startX + col * blockW,
        y: topInCol - blockH,
        w: blockW - 2,
        h: blockH - 2,
        hp: maxHp,
        maxHp,
        kind: "steel",
        vy: 0,
        hitFlash: 0
      });
    }

    // Mini defensive roof turrets for Stages 10+ (or Fort Lv 6+)
    if (addTurrets || fortLevel >= 6) {
      const topBlocks = playerBlocks.filter(
        (b) => !playerBlocks.some((o) => o !== b && Math.abs(o.x - b.x) < 6 && o.y < b.y)
      );
      topBlocks.forEach((tb, idx) => {
        if (idx % 2 === 0 || currentStage >= 16) {
          const tHp = Math.round(110 * hpScale);
          playerBlocks.push({
            x: tb.x,
            y: tb.y - 20,
            w: tb.w,
            h: 18,
            hp: tHp,
            maxHp: tHp,
            kind: "turret",
            vy: 0,
            hitFlash: 0
          });
        }
      });
    }

    playerMaxFortHp = Math.max(1, playerBlocks.reduce((s, b) => s + b.maxHp, 0));
  }

  function createStage(stageNum) {
    const shell = document.getElementById("game-shell");
    if (shell) shell.classList.remove("is-home");
    state = "ready";
    battleStarted = false;
    coinsAdUsed = false;
    repairAdUsed = false;
    rockets = [];
    grenades = [];
    particles = [];
    floatingTexts = [];
    soldiers = [];
    defenders = [];
    shieldShockwaves = [];
    isAdPaused = false;
    volleySpawnCounts.clear();
    nextVolleyId = 1;
    ammoInMag = getTankMagazineSize();
    playerReloadTimer = 0;
    enemyCannonTimer = getEnemyCannonInterval(stageNum);
    enemyBurstRemaining = 0;
    enemyBurstDelay = 0;
    enemyCharge = 0;
    enemySpawnTimer = 1.2;
    playerSpawnTimer = 2.4;
    playerRecoil = 0;
    enemyRecoil = 0;
    screenShake = 0;
    lightningFlash = 0;
    tankX = 108;
    aimAngle = -0.98;

    const theme = getStageTheme(stageNum);
    initAmbient(theme);

    // Wind challenge in Frozen Glacier (11-15), Storm Citadel (16-20), Solar Eclipse (21-25)
    if (stageNum >= 11 && stageNum <= 15) {
      windAccel = (stageNum % 2 === 0 ? 1 : -1) * (28 + (stageNum - 11) * 6);
    } else if (stageNum >= 16) {
      windAccel = (stageNum % 2 === 0 ? -1 : 1) * (22 + (stageNum - 16) * 4);
    } else {
      windAccel = 0;
    }

    // Multiplier gates spaced cleanly without overlap; all 4 gates in every stage (1-25)
    const gateSpeed = stageNum <= 3 ? 0.85 + (stageNum - 1) * 0.05 : 1.0 + (stageNum - 1) * 0.045;
    const upperBoost = stageNum >= 4 ? 1.18 : 1.0;
    gates = [
      {
        id: "g_x10_1",
        x: 158,
        baseY: 434,
        y: 434,
        w: 48,
        h: 52,
        mult: 10,
        color: "#38bdf8",
        glow: "#0284c7",
        amp: 7,
        speed: 1.3 * gateSpeed,
        phase: 0.3,
        flash: 0,
        cooldown: 0,
        cooldownMax: 2.5,
        activeVolleyId: null
      },
      {
        id: "g_x10_2",
        x: 222,
        baseY: 452,
        y: 452,
        w: 48,
        h: 52,
        mult: 10,
        color: "#38bdf8",
        glow: "#0284c7",
        amp: 8,
        speed: 1.5 * gateSpeed,
        phase: 2.1,
        flash: 0,
        cooldown: 0,
        cooldownMax: 2.5,
        activeVolleyId: null
      },
      {
        id: "g_x20",
        x: 192,
        baseY: 374,
        y: 374,
        w: 50,
        h: 50,
        mult: 20,
        color: "#ffd166",
        glow: "#ffb703",
        amp: 7,
        speed: 1.45 * gateSpeed * upperBoost,
        phase: 3.7,
        flash: 0,
        cooldown: 0,
        cooldownMax: 2.5,
        activeVolleyId: null
      },
      {
        id: "g_x40",
        x: 192,
        baseY: 300,
        y: 300,
        w: 54,
        h: 48,
        mult: 40,
        color: "#4ade80",
        glow: "#16a34a",
        amp: 7,
        speed: 1.3 * gateSpeed * upperBoost,
        phase: 5.0,
        flash: 0,
        cooldown: 0,
        cooldownMax: 2.5,
        activeVolleyId: null
      }
    ];

    // Stage-based Enemy Energy Shield (Stages 4+)
    if (stageNum >= 4) {
      const sHp = Math.round(240 + (stageNum - 4) * 75);
      enemyShield = {
        x: 280,
        y: 382,
        w: 8,
        h: 166,
        hp: sHp,
        maxHp: sHp,
        hitFlash: 0
      };
    } else {
      enemyShield = null;
    }

    // Stage-based Sliding Steel Deflectors (Stages 9-15: x40 only; Stages 16-25: x20 and x40)
    deflectors = [];
    if (stageNum >= 9) {
      deflectors.push({
        x: 174,
        baseY: 300,
        y: 300,
        w: 10,
        h: stageNum >= 16 ? 46 : 40,
        amp: 34,
        speed: stageNum >= 16 ? 1.45 : 1.05,
        phase: 1.1
      });
    }
    if (stageNum >= 16) {
      deflectors.push({
        x: 174,
        baseY: 374,
        y: 374,
        w: 10,
        h: 42,
        amp: 30,
        speed: 1.25,
        phase: 3.4
      });
    }

    buildPlayerFort();

    const pShMax = getPlayerShieldMaxHp();
    playerShield = {
      x: 88,
      y: 382,
      w: 8,
      h: 166,
      hp: pShMax,
      maxHp: pShMax,
      hitFlash: 0
    };

    // Right Enemy Fort (scaled smoothly so battles last 30-60s)
    enemyBlocks = [];
    const eCols = stageNum <= 4 ? 3 : 4;
    const eBlockW = eCols === 4 ? 26 : 32;
    const eBlockH = 26;
    const eStartX = 290;
    const eTiers = Math.min(6, 3 + Math.floor((stageNum + 1) / 4));
    const eHpScale = 1 + (stageNum - 1) * 0.24;

    for (let row = 0; row < eTiers; row++) {
      const y = DECK_Y - (row + 1) * eBlockH;
      for (let col = 0; col < eCols; col++) {
        if (row >= eTiers - 1 && eCols === 4 && (col === 0 || col === 3) && stageNum % 2 === 0) {
          continue;
        }
        const isSteel = stageNum >= 16 ? row < 2 || (row + col) % 2 === 0 : row === 0 || (row + col) % 3 === 0;
        const maxHp = Math.round((isSteel ? 150 : 105) * eHpScale);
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

    const topEnemy = enemyBlocks.filter(
      (b) => !enemyBlocks.some((o) => o !== b && Math.abs(o.x - b.x) < 8 && o.y < b.y)
    );
    topEnemy.forEach((tb, idx) => {
      if (idx % 2 === 0 || stageNum >= 4) {
        const roofHp = Math.round(90 * eHpScale);
        enemyBlocks.push({
          x: tb.x,
          y: tb.y - 22,
          w: tb.w,
          h: 20,
          hp: roofHp,
          maxHp: roofHp,
          kind: "turret",
          vy: 0,
          hitFlash: 0
        });
      }
    });

    const defCount = Math.min(3, 1 + Math.floor(stageNum / 4));
    const candidates = enemyBlocks.filter((b) => b.kind !== "turret");
    for (let i = 0; i < defCount && i < candidates.length; i++) {
      const host = candidates[(i * 3 + stageNum) % candidates.length];
      const defHp = Math.round(120 * eHpScale);
      defenders.push({
        x: host.x + host.w * 0.5,
        y: host.y - 12,
        w: 18,
        h: 22,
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
    const theme = getStageTheme(currentStage);
    const stageEl = document.getElementById("stage-label");
    if (stageEl) stageEl.textContent = `Stg ${currentStage} • ${theme.name} ▾`;

    const pCurHp = playerBlocks.reduce((s, b) => s + Math.max(0, b.hp), 0);
    const eCurHp =
      enemyBlocks.reduce((s, b) => s + Math.max(0, b.hp), 0) +
      defenders.reduce((s, d) => s + Math.max(0, d.hp), 0);

    const pFill = document.getElementById("player-hp-fill");
    const eFill = document.getElementById("enemy-hp-fill");
    if (pFill) pFill.style.width = `${Math.max(0, Math.min(100, (pCurHp / playerMaxFortHp) * 100))}%`;
    if (eFill) eFill.style.width = `${Math.max(0, Math.min(100, (eCurHp / enemyMaxFortHp) * 100))}%`;

    const pShieldFill = document.getElementById("player-shield-fill");
    if (pShieldFill) {
      const shPct = playerShield && playerShield.hp > 0 ? (playerShield.hp / playerShield.maxHp) * 100 : 0;
      pShieldFill.style.width = `${Math.max(0, Math.min(100, shPct))}%`;
    }

    const rechargeBtn = document.getElementById("recharge-shield-btn");
    if (rechargeBtn) {
      const showRecharge =
        (state === "ready" || state === "battle") && (!playerShield || playerShield.hp <= 0);
      rechargeBtn.classList.toggle("visible", showRecharge);
    }

    const pLbl = document.getElementById("player-blocks-label");
    const eLbl = document.getElementById("enemy-blocks-label");
    if (pLbl) pLbl.textContent = `${playerBlocks.length} blk`;
    if (eLbl) eLbl.textContent = `${enemyBlocks.length + defenders.length} tgt`;

    const turnEl = document.getElementById("turn-pill");
    if (turnEl) {
      turnEl.classList.remove("reloading");
      if (state === "victory") {
        turnEl.textContent = "VICTORY";
      } else if (state === "defeat") {
        turnEl.textContent = "DEFEAT";
      } else if (playerReloadTimer > 0) {
        turnEl.textContent = `RELOAD ${playerReloadTimer.toFixed(1)}s`;
        turnEl.classList.add("reloading");
      } else {
        const mag = getTankMagazineSize();
        const dots = "●".repeat(ammoInMag) + "○".repeat(Math.max(0, mag - ammoInMag));
        turnEl.textContent = `AMMO ${dots}`;
      }
    }

    const windEl = document.getElementById("wind-pill");
    if (windEl) {
      if (Math.abs(windAccel) > 1) {
        windEl.classList.add("visible");
        const dir = windAccel > 0 ? "►" : "◄";
        windEl.textContent = `WIND: ${dir} ${Math.round(Math.abs(windAccel))}`;
      } else {
        windEl.classList.remove("visible");
      }
    }
  }

  // =========================================================================
  // 6. TANK MOVEMENT, DRAG-TO-AIM & REAL-TIME SOLDIER SPAWNING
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
    if ((e.key === "ArrowLeft" || e.key === "a" || e.key === "A") && moveDir === -1) moveDir = 0;
    if ((e.key === "ArrowRight" || e.key === "d" || e.key === "D") && moveDir === 1) moveDir = 0;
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
    angle = Math.max(-1.32, Math.min(-0.18, angle));
    aimAngle = angle;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "ready" && state !== "battle") return;
    ensureAudio();
    isDragging = true;
    canvas.setPointerCapture(e.pointerId);
    const pt = clientToLogical(e.clientX, e.clientY);
    updateAimFromPointer(pt);
    const hint = document.getElementById("aim-hint");
    if (hint) hint.classList.add("hidden");
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const pt = clientToLogical(e.clientX, e.clientY);
    updateAimFromPointer(pt);
  });

  function finishAim(e) {
    if (!isDragging) return;
    isDragging = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
    if ((state === "ready" || state === "battle") && playerReloadTimer <= 0 && ammoInMag > 0) {
      firePlayerVolley();
    }
  }

  canvas.addEventListener("pointerup", finishAim);
  canvas.addEventListener("pointercancel", () => {
    isDragging = false;
  });

  function firePlayerVolley() {
    if (ammoInMag <= 0 || playerReloadTimer > 0) return;
    if (!battleStarted) {
      battleStarted = true;
      state = "battle";
    }
    ammoInMag -= 1;
    if (ammoInMag <= 0) {
      playerReloadTimer = MAG_RELOAD_TIME;
    }
    playerRecoil = 11;
    screenShake = Math.min(3.5, screenShake + 1.1);
    triggerLightHaptic();
    updateHUD();
    playCannonLaunch();

    const baseCount = getPlayerBaseRockets();
    const dmg = getPlayerRocketDamage();
    const muzzleX = tankX + Math.cos(aimAngle) * 30;
    const muzzleY = TANK_Y + Math.sin(aimAngle) * 30;
    const volleyId = nextVolleyId++;
    volleySpawnCounts.set(volleyId, baseCount);

    for (let i = 0; i < baseCount; i++) {
      const spread = baseCount > 1 ? (i - (baseCount - 1) * 0.5) * 0.045 : 0;
      const ang = aimAngle + spread;
      rockets.push({
        owner: "player",
        volleyId,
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

  function fireEnemyBallisticShot(speedMult = 1.0) {
    if (enemyBlocks.length === 0) return;

    // Prefer aiming through an active (non-cooling) center multiplier gate
    const allowX20 = currentStage >= 9;
    const activeGates = gates.filter(
      (g) => g.cooldown <= 0 && (g.mult === 10 || (allowX20 && g.mult === 20))
    );

    let targetX = tankX;
    let targetY = TANK_Y;
    let T = (1.32 + Math.random() * 0.3) / speedMult;

    const gateChance = currentStage <= 3 ? 0.35 : currentStage <= 8 ? 0.65 : 0.85;
    if (activeGates.length > 0 && Math.random() < gateChance) {
      const chosenGate = activeGates[Math.floor(Math.random() * activeGates.length)];
      targetX = chosenGate.x + chosenGate.w * 0.5;
      targetY = chosenGate.y + chosenGate.h * 0.5;
      // Time to reach gate scaled by stage rocket speed multiplier
      T = (0.64 + Math.random() * 0.12) / speedMult;
    } else if (playerBlocks.length > 0) {
      const targetBlock = playerBlocks[Math.floor(Math.random() * playerBlocks.length)];
      targetX = targetBlock.x + targetBlock.w * 0.5;
      targetY = targetBlock.y + targetBlock.h * 0.5;
      const variance = Math.max(6, 24 - currentStage * 0.7);
      targetX += (Math.random() - 0.5) * 2 * variance;
    }

    let muzzleX = ENEMY_CANNON_X - 24;
    let muzzleY = ENEMY_CANNON_Y - 18;
    let vx = 0;
    let vy = 0;

    for (let iter = 0; iter < 2; iter++) {
      const dx = targetX - muzzleX;
      const dy = targetY - muzzleY;
      vx = (dx - 0.5 * windAccel * 0.5 * T * T) / T;
      vy = (dy - 0.5 * GRAVITY * T * T) / T;
      const ang = Math.atan2(vy, vx);
      muzzleX = ENEMY_CANNON_X + Math.cos(ang) * 30;
      muzzleY = ENEMY_CANNON_Y + Math.sin(ang) * 30;
    }

    enemyAimAngle = Math.atan2(vy, vx);
    enemyRecoil = 11;
    playCannonLaunch();

    const dmg = Math.round(18 + currentStage * 2.4);
    const volleyId = nextVolleyId++;
    volleySpawnCounts.set(volleyId, 1);

    rockets.push({
      owner: "enemy",
      volleyId,
      x: muzzleX,
      y: muzzleY,
      vx,
      vy,
      damage: dmg,
      passedGates: new Set(),
      smokeTimer: 0
    });
    spawnMuzzleParticles(muzzleX, muzzleY, enemyAimAngle);
  }

  function spawnSoldier(side, kind, xPos, yPos) {
    if (soldiers.length >= 46) return;
    if (side === "player") {
      const isHeavy = kind === "heavy_bomber";
      const hp = Math.round((isHeavy ? 115 : 58) + (fortLevel - 1) * 16 + (bombLevel - 1) * 8);
      const dmg = Math.round((isHeavy ? 26 : 15) + (fortLevel - 1) * 4 + (bombLevel - 1) * 3);
      soldiers.push({
        side: "player",
        kind: kind || "vanguard",
        x: xPos !== undefined ? xPos : 134,
        y: yPos !== undefined ? yPos : DECK_Y,
        vy: 0,
        vx: (isHeavy ? 31 : 38) + Math.random() * 6,
        hp,
        maxHp: hp,
        dmg,
        atkTimer: 0,
        grenadeCd: 0.4,
        hasSiegeBomb: true,
        hitFlash: 0,
        parachute: yPos !== undefined && yPos < DECK_Y - 8
      });
    } else {
      const hpScale = 1 + (currentStage - 1) * 0.16;
      const stats =
        kind === "knight"
          ? { hp: 85, spd: 26, dmg: 16 }
          : kind === "bomber"
            ? { hp: 42, spd: 44, dmg: 52 }
            : { hp: 45, spd: 40, dmg: 11 };
      const maxHp = Math.round(stats.hp * hpScale);
      soldiers.push({
        side: "enemy",
        kind,
        x: xPos !== undefined ? xPos : 288,
        y: DECK_Y,
        vy: 0,
        vx: -(stats.spd + Math.random() * 6),
        hp: maxHp,
        maxHp,
        dmg: Math.round(stats.dmg * hpScale),
        atkTimer: 0,
        hitFlash: 0,
        parachute: false
      });
    }
  }

  function spawnMuzzleParticles(mx, my, angle) {
    for (let i = 0; i < 9; i++) {
      const ang = angle + (Math.random() - 0.5) * 0.65;
      const spd = 40 + Math.random() * 100;
      particles.push({
        x: mx,
        y: my,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 3.5 + Math.random() * 4.5,
        life: 0.32 + Math.random() * 0.22,
        maxLife: 0.54,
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
  const modalRepairAdBtn = document.getElementById("modal-repair-ad-btn");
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
  const bombUpgTitle = document.getElementById("bomb-upg-title");
  const bombUpgDesc = document.getElementById("bomb-upg-desc");
  const bombUpgBtn = document.getElementById("bomb-upg-btn");
  const shopFreeUpgAdBtn = document.getElementById("shop-free-upg-ad-btn");
  const shopSquadAdBtn = document.getElementById("shop-squad-ad-btn");

  const stageModal = document.getElementById("stage-modal");
  const stageLabelBtn = document.getElementById("stage-label");
  const stageGroupsEl = document.getElementById("stage-groups");
  const unlockStageAdBtn = document.getElementById("unlock-stage-ad-btn");
  const closeStageBtn = document.getElementById("close-stage-btn");

  const rechargeShieldBtn = document.getElementById("recharge-shield-btn");
  if (rechargeShieldBtn) {
    rechargeShieldBtn.addEventListener("click", () => {
      if ((state !== "ready" && state !== "battle") || (playerShield && playerShield.hp > 0)) return;
      isAdPaused = true;
      isDragging = false;
      showRewardedAd(
        () => {
          const pShMax = getPlayerShieldMaxHp();
          playerShield = {
            x: 88,
            y: 382,
            w: 8,
            h: 166,
            hp: pShMax,
            maxHp: pShMax,
            hitFlash: 0.18
          };
          shieldShockwaves.push({
            x: 92,
            y: DECK_Y - 30,
            r: 12,
            maxR: 155,
            life: 0.45,
            maxLife: 0.45
          });
          // Knock back & damage nearby enemy bridge soldiers
          for (let i = soldiers.length - 1; i >= 0; i--) {
            const s = soldiers[i];
            if (s.side === "enemy" && s.x < 235) {
              s.x = Math.min(280, s.x + 56);
              s.hp -= 24;
              s.hitFlash = 0.16;
              if (s.hp <= 0) {
                spawnDebris(s.x, s.y - 10, "#22d3ee", 6, 100);
                soldiers.splice(i, 1);
              }
            }
          }
          playMultiplierChime(40);
          updateHUD();
          showToast("Shield Restored (100%) + Shockwave!");
        },
        () => {
          isAdPaused = false;
        }
      );
    });
  }

  const gameShell = document.getElementById("game-shell");
  const homeBtn = document.getElementById("home-btn");
  const homePlayBtn = document.getElementById("home-play-btn");
  const homeUpgradesBtn = document.getElementById("home-upgrades-btn");
  const homeStagesBtn = document.getElementById("home-stages-btn");
  const homeCoinsAdBtn = document.getElementById("home-coins-ad-btn");
  const homeProgressPill = document.getElementById("home-progress-pill");

  function goToHome() {
    createStage(currentStage);
    state = "home";
    battleStarted = false;
    isDragging = false;
    homeDemoTimer = 0.5;
    if (!enemyShield) {
      enemyShield = { x: 280, y: 382, w: 8, h: 166, hp: 9999, maxHp: 9999, hitFlash: 0 };
    }
    if (gameShell) gameShell.classList.add("is-home");
    if (homeProgressPill) {
      const theme = getStageTheme(currentStage);
      homeProgressPill.textContent = `STAGE ${currentStage} • ${theme.fullName.toUpperCase()}`;
    }
    updateHUD();
  }

  if (homeBtn) {
    homeBtn.addEventListener("click", goToHome);
  }

  if (homePlayBtn) {
    homePlayBtn.addEventListener("click", () => {
      ensureAudio();
      createStage(currentStage);
    });
  }

  if (homeUpgradesBtn) {
    homeUpgradesBtn.addEventListener("click", () => {
      renderUpgradeShop();
      if (upgradeModal) upgradeModal.classList.add("visible");
    });
  }

  if (homeStagesBtn) {
    homeStagesBtn.addEventListener("click", () => {
      renderStageSelectModal();
      if (stageModal) stageModal.classList.add("visible");
    });
  }

  if (homeCoinsAdBtn) {
    homeCoinsAdBtn.addEventListener("click", () => {
      showRewardedAd(() => {
        saveCoins(totalCoins + 150);
        showToast("+150 TapZone Coins!");
      });
    });
  }

  function hideModals() {
    if (overlayModal) overlayModal.classList.remove("visible");
    if (upgradeModal) upgradeModal.classList.remove("visible");
    if (stageModal) stageModal.classList.remove("visible");
  }

  function renderStageSelectModal() {
    if (!stageGroupsEl) return;
    stageGroupsEl.innerHTML = "";
    THEMES.forEach((theme, tIdx) => {
      const startStg = tIdx * 5 + 1;
      const endStg = startStg + 4;
      const group = document.createElement("div");

      const title = document.createElement("h4");
      title.className = "stage-group-title";
      title.textContent = `Stages ${startStg}–${endStg} • ${theme.fullName}`;
      group.appendChild(title);

      const grid = document.createElement("div");
      grid.className = "stage-grid";
      for (let stg = startStg; stg <= endStg; stg++) {
        const btn = document.createElement("button");
        btn.type = "button";
        const unlocked = stg <= maxUnlockedStage;
        btn.className =
          "stage-cell" +
          (stg === currentStage ? " current" : "") +
          (!unlocked ? " locked" : "");
        btn.textContent = unlocked ? String(stg) : `🔒${stg}`;
        btn.addEventListener("click", () => {
          if (!unlocked) {
            showToast(`Clear Stage ${maxUnlockedStage} or watch an ad to unlock Stage ${stg}!`);
            return;
          }
          currentStage = stg;
          localStorage.setItem("tc_stage", String(currentStage));
          createStage(currentStage);
        });
        grid.appendChild(btn);
      }
      group.appendChild(grid);
      stageGroupsEl.appendChild(group);
    });

    if (unlockStageAdBtn) {
      const allUnlocked = maxUnlockedStage >= MAX_STAGES;
      unlockStageAdBtn.disabled = allUnlocked;
      unlockStageAdBtn.textContent = allUnlocked
        ? "✓ All 25 Stages Unlocked"
        : `📺 Unlock Stage ${maxUnlockedStage + 1} (Watch Ad)`;
    }
  }

  if (stageLabelBtn) {
    stageLabelBtn.addEventListener("click", () => {
      renderStageSelectModal();
      if (stageModal) stageModal.classList.add("visible");
    });
  }

  if (closeStageBtn) {
    closeStageBtn.addEventListener("click", () => {
      if (stageModal) stageModal.classList.remove("visible");
    });
  }

  if (unlockStageAdBtn) {
    unlockStageAdBtn.addEventListener("click", () => {
      if (maxUnlockedStage >= MAX_STAGES) return;
      showRewardedAd(() => {
        maxUnlockedStage = Math.min(MAX_STAGES, maxUnlockedStage + 1);
        localStorage.setItem("tc_max_stage", String(maxUnlockedStage));
        renderStageSelectModal();
        showToast(`Stage ${maxUnlockedStage} Unlocked!`);
      });
    });
  }

  function renderUpgradeShop() {
    renderCoins();
    const fCost = getUpgradeCost(fortLevel);
    const tCost = getUpgradeCost(tankLevel);
    const bCost = getUpgradeCost(bombLevel);

    if (fortUpgTitle) fortUpgTitle.textContent = `Fort Upgrade (Lv ${fortLevel}/${MAX_UPGRADE_LV})`;
    if (fortUpgDesc) {
      fortUpgDesc.textContent =
        fortLevel >= MAX_UPGRADE_LV
          ? "Max level! 16 Reinforced Fort Blocks."
          : "+25% Fort HP & extra defensive blocks (up to 16)";
    }
    if (fortUpgBtn) {
      fortUpgBtn.textContent = fortLevel >= MAX_UPGRADE_LV ? "MAX" : `🪙 ${fCost}`;
      fortUpgBtn.disabled = fortLevel >= MAX_UPGRADE_LV || totalCoins < fCost;
    }

    if (tankUpgTitle) tankUpgTitle.textContent = `Tank Upgrade (Lv ${tankLevel}/${MAX_UPGRADE_LV})`;
    if (tankUpgDesc) {
      tankUpgDesc.textContent =
        tankLevel >= MAX_UPGRADE_LV
          ? `Max! ${getTankMagazineSize()} mag, ${getPlayerBaseRockets()} rockets, ${getPlayerRocketDamage()} dmg`
          : `Mag: ${getTankMagazineSize()} | ${getPlayerBaseRockets()} rocket(s), ${getPlayerRocketDamage()} dmg`;
    }
    if (tankUpgBtn) {
      tankUpgBtn.textContent = tankLevel >= MAX_UPGRADE_LV ? "MAX" : `🪙 ${tCost}`;
      tankUpgBtn.disabled = tankLevel >= MAX_UPGRADE_LV || totalCoins < tCost;
    }

    if (bombUpgTitle) bombUpgTitle.textContent = `Bomb Squad (Lv ${bombLevel}/${MAX_UPGRADE_LV})`;
    if (bombUpgDesc) {
      bombUpgDesc.textContent =
        bombLevel >= MAX_UPGRADE_LV
          ? `Max! Heavy Bombers, ${getSiegeBombDamage()} siege splash`
          : `Grenade ${getGrenadeSplashDamage()} / Siege ${getSiegeBombDamage()} splash${bombLevel >= 4 ? " (Heavy)" : ""}`;
    }
    if (bombUpgBtn) {
      bombUpgBtn.textContent = bombLevel >= MAX_UPGRADE_LV ? "MAX" : `🪙 ${bCost}`;
      bombUpgBtn.disabled = bombLevel >= MAX_UPGRADE_LV || totalCoins < bCost;
    }

    if (shopFreeUpgAdBtn) {
      const allMax = fortLevel >= MAX_UPGRADE_LV && tankLevel >= MAX_UPGRADE_LV && bombLevel >= MAX_UPGRADE_LV;
      shopFreeUpgAdBtn.disabled = allMax;
      shopFreeUpgAdBtn.textContent = allMax ? "All Upgrades Maxed" : "📺 Free +1 Upgrade (Watch Ad)";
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
      if (!battleStarted) {
        buildPlayerFort();

    const pShMax = getPlayerShieldMaxHp();
    playerShield = {
      x: 88,
      y: 382,
      w: 8,
      h: 166,
      hp: pShMax,
      maxHp: pShMax,
      hitFlash: 0
    };
        updateHUD();
      }
      renderUpgradeShop();
      showToast(`Fort & Soldiers Lv ${fortLevel}!`);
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
      showToast(`Tank Power Lv ${tankLevel}!`);
    });
  }

  if (bombUpgBtn) {
    bombUpgBtn.addEventListener("click", () => {
      const cost = getUpgradeCost(bombLevel);
      if (bombLevel >= MAX_UPGRADE_LV || totalCoins < cost) return;
      saveCoins(totalCoins - cost);
      bombLevel += 1;
      localStorage.setItem("tc_bomb_level", String(bombLevel));
      renderUpgradeShop();
      showToast(bombLevel === 4 ? "Heavy Bombers Unlocked!" : `Bomb Squad Lv ${bombLevel}!`);
    });
  }

  if (shopFreeUpgAdBtn) {
    shopFreeUpgAdBtn.addEventListener("click", () => {
      showRewardedAd(() => {
        // Alternate / pick lowest upgrade among Tank, Bomb Squad, Fort
        if (tankLevel <= bombLevel && tankLevel <= fortLevel && tankLevel < MAX_UPGRADE_LV) {
          tankLevel += 1;
          localStorage.setItem("tc_tank_level", String(tankLevel));
          showToast(`Free Upgrade: Tank Lv ${tankLevel}!`);
        } else if (bombLevel <= fortLevel && bombLevel < MAX_UPGRADE_LV) {
          bombLevel += 1;
          localStorage.setItem("tc_bomb_level", String(bombLevel));
          showToast(`Free Upgrade: Bomb Squad Lv ${bombLevel}!`);
        } else if (fortLevel < MAX_UPGRADE_LV) {
          fortLevel += 1;
          localStorage.setItem("tc_fort_level", String(fortLevel));
          if (!battleStarted) {
            buildPlayerFort();

    const pShMax = getPlayerShieldMaxHp();
    playerShield = {
      x: 88,
      y: 382,
      w: 8,
      h: 166,
      hp: pShMax,
      maxHp: pShMax,
      hitFlash: 0
    };
            updateHUD();
          }
          showToast(`Free Upgrade: Fort Lv ${fortLevel}!`);
        } else {
          saveCoins(totalCoins + 100);
          showToast("+100 Bonus Coins!");
        }
        renderUpgradeShop();
      });
    });
  }

  if (shopSquadAdBtn) {
    shopSquadAdBtn.addEventListener("click", () => {
      showRewardedAd(() => {
        if (!battleStarted) {
          battleStarted = true;
          state = "battle";
        }
        for (let i = 0; i < 5; i++) {
          spawnSoldier("player", "heavy_bomber", 128 + i * 16);
        }
        if (upgradeModal) upgradeModal.classList.remove("visible");
        showToast("5 Heavy Bomb Soldiers Deployed!");
      });
    });
  }

  function showVictoryModal() {
    state = "victory";
    updateHUD();
    lastStageReward = 65 + currentStage * 20;
    saveCoins(totalCoins + lastStageReward);
    reportLiveWinner("Tower Crushers", `+${lastStageReward} 🪙`, `tc_stage_${currentStage}_${totalCoins}`);
    playVictoryFanfare();

    if (currentStage >= MAX_STAGES) {
      localStorage.setItem("tc_stage", "1");
    } else {
      localStorage.setItem("tc_stage", String(currentStage + 1));
      if (currentStage + 1 > maxUnlockedStage) {
        maxUnlockedStage = currentStage + 1;
        localStorage.setItem("tc_max_stage", String(maxUnlockedStage));
      }
    }

    if (modalBadge) modalBadge.textContent = `Stage ${currentStage} Victory`;
    if (modalTitle) modalTitle.textContent = currentStage >= MAX_STAGES ? "All Realms Conquered!" : "Enemy Fort Crushed!";
    if (modalSub) modalSub.textContent = "Your Bomb Squad and artillery overwhelmed the enemy!";
    if (modalReward) {
      modalReward.style.display = "inline-flex";
      modalReward.textContent = `🪙 +${lastStageReward} Coins`;
    }
    if (modalAdBtn) {
      modalAdBtn.style.display = "block";
      modalAdBtn.disabled = coinsAdUsed;
      modalAdBtn.textContent = coinsAdUsed ? "✓ 2x Coins Claimed" : "📺 2x Coins (Watch Ad)";
    }
    if (modalRepairAdBtn) {
      modalRepairAdBtn.style.display = "none";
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
    if (modalSub) modalSub.textContent = "Repair your Fort with an ad or upgrade your army!";
    if (modalReward) modalReward.style.display = "none";
    if (modalAdBtn) modalAdBtn.style.display = "none";
    if (modalRepairAdBtn) {
      modalRepairAdBtn.style.display = "block";
      modalRepairAdBtn.disabled = repairAdUsed;
      modalRepairAdBtn.textContent = repairAdUsed
        ? "Repair Already Used"
        : "📺 Repair Fort & Continue (Watch Ad)";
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

  if (modalRepairAdBtn) {
    modalRepairAdBtn.addEventListener("click", () => {
      if (repairAdUsed || state !== "defeat") return;
      showRewardedAd(() => {
        repairAdUsed = true;
        buildPlayerFort();

    const pShMax = getPlayerShieldMaxHp();
    playerShield = {
      x: 88,
      y: 382,
      w: 8,
      h: 166,
      hp: pShMax,
      maxHp: pShMax,
      hitFlash: 0
    };
        // Restore ~60% of fort blocks
        const keepCount = Math.max(2, Math.ceil(playerBlocks.length * 0.6));
        playerBlocks = playerBlocks.slice(0, keepCount);
        for (const b of playerBlocks) b.hp = b.maxHp;
        // Clear any enemy soldiers directly inside player fort
        soldiers = soldiers.filter((s) => !(s.side === "enemy" && s.x < 130));
        // Spawn counter-bomb wave
        for (let i = 0; i < 4; i++) {
          spawnSoldier("player", "heavy_bomber", 128 + i * 16);
        }
        state = "battle";
        battleStarted = true;
        hideModals();
        updateHUD();
        showToast("Fort Repaired (60%) + Bomb Squad Deployed!");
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
  // 8. PHYSICS, MULTIPLIER GATES & REAL-TIME SOLDIER COMBAT
  // =========================================================================
  const MAX_ACTIVE_ROCKETS = 210;
  const MAX_PLAYER_VOLLEY_ROCKETS = 24;

  function spawnGateSwarm(parentRocket, gate) {
    gate.flash = 1.0;
    if (gate.cooldown <= 0) {
      gate.cooldown = gate.cooldownMax;
      gate.activeVolleyId = parentRocket.volleyId;
    }
    if (!parentRocket.demo) playMultiplierChime(gate.mult);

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

    // Precision x40 gate also deploys allied paratroopers onto the bridge
    if (parentRocket.owner === "player" && !parentRocket.demo && gate.mult >= 40) {
      for (let p = 0; p < 3; p++) {
        spawnSoldier("player", "vanguard", gate.x + 12 + p * 16, gate.y + gate.h * 0.5);
      }
    }

    const volleyCap =
      parentRocket.owner === "enemy"
        ? Math.min(18, 4 + Math.floor(currentStage * 0.6))
        : MAX_PLAYER_VOLLEY_ROCKETS;

    const currentVolleyCount = volleySpawnCounts.get(parentRocket.volleyId) || 1;
    const remainingBudget = Math.max(0, volleyCap - currentVolleyCount);
    const desiredExtra = gate.mult - 1;
    const availableSlots = Math.max(0, MAX_ACTIVE_ROCKETS - rockets.length);
    const spawnExtra = Math.min(desiredExtra, remainingBudget, availableSlots);

    volleySpawnCounts.set(parentRocket.volleyId, currentVolleyCount + spawnExtra);

    // Balanced per-rocket damage scaling so dual-gate swarms deal ~35-45% fort HP
    if (spawnExtra > 0) {
      parentRocket.damage = Math.max(8, Math.round(parentRocket.damage * 0.72));
    }

    const baseSpeed = Math.hypot(parentRocket.vx, parentRocket.vy);
    const baseAngle = Math.atan2(parentRocket.vy, parentRocket.vx);

    for (let i = 0; i < spawnExtra; i++) {
      const frac = spawnExtra > 1 ? i / (spawnExtra - 1) - 0.5 : 0;
      const spreadAngle = baseAngle + frac * 0.3 + (Math.random() - 0.5) * 0.06;
      const speedJitter = baseSpeed * (0.93 + Math.random() * 0.14);
      const offsetAlong = (Math.random() - 0.5) * 16;
      const offsetPerp = frac * 22;

      const childGates = new Set(parentRocket.passedGates);
      const nx = parentRocket.x + Math.cos(baseAngle) * offsetAlong - Math.sin(baseAngle) * offsetPerp;
      const ny = parentRocket.y + Math.sin(baseAngle) * offsetAlong + Math.cos(baseAngle) * offsetPerp;

      rockets.push({
        owner: parentRocket.owner,
        demo: Boolean(parentRocket.demo),
        volleyId: parentRocket.volleyId,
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
        r: 2.5 + Math.random() * 4.2,
        life: 0.36 + Math.random() * 0.4,
        maxLife: 0.76,
        color,
        gravity: 260
      });
    }
  }

  function damageTarget(target, dmg, hitX, hitY, isDefender = false) {
    const actualDmg = Math.max(1, Math.round(dmg));
    target.hp -= actualDmg;
    target.hitFlash = 0.14;
    screenShake = Math.min(3.2, screenShake + (isDefender ? 0.9 : 0.45));
    if (target.hp <= 0) triggerLightHaptic();
    playStoneExplosion(target.hp <= 0);

    floatingTexts.push({
      x: hitX + (Math.random() - 0.5) * 14,
      y: hitY - 6,
      vy: -46,
      text: `-${actualDmg}`,
      color: "#ff3b30",
      life: 0.65,
      maxLife: 0.65,
      scale: 0.92
    });

    spawnDebris(hitX, hitY, "#8d8682", 3, 95);
    spawnDebris(hitX, hitY, "#ff7b00", 2, 65);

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
        9,
        155
      );
    }
  }

  function damagePlayerShield(dmg, hitX, hitY) {
    if (!playerShield || playerShield.hp <= 0) return false;
    const actualDmg = Math.max(1, Math.round(dmg));
    playerShield.hp -= actualDmg;
    playerShield.hitFlash = 0.14;
    spawnDebris(hitX, hitY, "#22d3ee", 4, 95);
    playStoneExplosion(playerShield.hp <= 0);
    if (playerShield.hp <= 0) {
      spawnDebris(playerShield.x + 4, playerShield.y + playerShield.h * 0.5, "#67e8f9", 14, 150);
      floatingTexts.push({
        x: playerShield.x + 24,
        y: playerShield.y - 10,
        vy: -36,
        text: "SHIELD BROKEN!",
        color: "#22d3ee",
        life: 1.0,
        maxLife: 1.0,
        scale: 1.05
      });
      playerShield = null;
      triggerLightHaptic();
    }
    return true;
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
        spawnDebris(b.x + b.w * 0.5, b.y + b.h * 0.5, "#7d7772", 6, 120);
        blockList.splice(i, 1);
      }
    }
  }

  function updateSoldiers(dt) {
    let hudDirty = false;

    for (let i = soldiers.length - 1; i >= 0; i--) {
      const s = soldiers[i];
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
      if (s.atkTimer > 0) s.atkTimer = Math.max(0, s.atkTimer - dt);
      if (s.grenadeCd > 0) s.grenadeCd = Math.max(0, s.grenadeCd - dt);

      // Paratrooper descent onto bridge
      if (s.parachute) {
        s.y += 95 * dt;
        if (s.y >= DECK_Y) {
          s.y = DECK_Y;
          s.parachute = false;
        }
        continue;
      }

      // Player soldier tosses short-range grenade when approaching enemy soldiers
      if (s.side === "player" && s.grenadeCd <= 0) {
        const approachingFoe = soldiers.find(
          (o) => o.side === "enemy" && !o.parachute && o.x > s.x && o.x - s.x < 46
        );
        if (approachingFoe) {
          s.grenadeCd = 2.4;
          grenades.push({
            x: s.x + 6,
            y: s.y - 14,
            vx: 88,
            vy: -125,
            dmg: getGrenadeSplashDamage(),
            radius: 28,
            kind: "grenade"
          });
        }
      }

      // Find nearest opposing soldier in melee range
      let foe = null;
      let foeDist = 999;
      for (const other of soldiers) {
        if (other.side === s.side || other.parachute) continue;
        const d = Math.abs(other.x - s.x);
        if (d < 16 && d < foeDist) {
          foe = other;
          foeDist = d;
        }
      }

      if (foe) {
        if (s.atkTimer <= 0) {
          s.atkTimer = 0.55;
          foe.hp -= s.dmg;
          foe.hitFlash = 0.12;
          foe.x += (s.side === "player" ? 1 : -1) * 5;
          playSwordClash();
          spawnDebris((s.x + foe.x) * 0.5, s.y - 10, "#fde047", 3, 60);
        }
      } else if (s.side === "enemy" && playerShield && playerShield.hp > 0 && s.x <= playerShield.x + playerShield.w + 8) {
        // Enemy soldier / bomber hits Player 3D Energy Shield first!
        if (s.kind === "bomber") {
          damagePlayerShield(s.dmg, s.x, DECK_Y - 12);
          s.hp = 0;
          hudDirty = true;
        } else if (s.atkTimer <= 0) {
          s.atkTimer = 0.75;
          damagePlayerShield(s.dmg, s.x - 4, DECK_Y - 12);
          hudDirty = true;
        }
      } else if (s.side === "enemy" && s.x <= 86 && playerBlocks.length > 0) {
        // Enemy soldier slashing Player Fort!
        if (s.kind === "bomber") {
          const target = playerBlocks[0];
          damageTarget(target, s.dmg, s.x, DECK_Y - 12, false);
          if (target.hp <= 0) playerBlocks.shift();
          s.hp = 0;
          hudDirty = true;
        } else if (s.atkTimer <= 0) {
          s.atkTimer = 0.75;
          const target = playerBlocks[playerBlocks.length - 1];
          damageTarget(target, s.dmg, s.x - 6, DECK_Y - 12, false);
          if (target.hp <= 0) playerBlocks.pop();
          hudDirty = true;
        }
      } else if (s.side === "player" && s.x >= 282 && enemyBlocks.length > 0) {
        // Player soldier plants/throws heavy Siege Bomb on Enemy Fort!
        if (s.hasSiegeBomb) {
          s.hasSiegeBomb = false;
          const siegeDmg = getSiegeBombDamage() * (s.kind === "heavy_bomber" ? 1.45 : 1);
          const boomX = s.x + 12;
          const boomY = DECK_Y - 14;
          const radius = s.kind === "heavy_bomber" ? 48 : 38;
          spawnDebris(boomX, boomY, "#ff7b00", 12, 160);
          spawnDebris(boomX, boomY, "#fde047", 6, 120);
          playStoneExplosion(true);
          screenShake = Math.min(3.5, screenShake + 1.4);
          triggerLightHaptic();
          for (let bIdx = enemyBlocks.length - 1; bIdx >= 0; bIdx--) {
            const b = enemyBlocks[bIdx];
            const bx = b.x + b.w * 0.5;
            const by = b.y + b.h * 0.5;
            if (Math.hypot(bx - boomX, by - boomY) <= radius) {
              damageTarget(b, siegeDmg, bx, by, false);
              if (b.hp <= 0) enemyBlocks.splice(bIdx, 1);
            }
          }
          if (s.kind === "heavy_bomber") s.hp = 0;
          hudDirty = true;
        } else if (s.atkTimer <= 0) {
          s.atkTimer = 0.72;
          const target = enemyBlocks[0];
          damageTarget(target, s.dmg, s.x + 6, DECK_Y - 12, false);
          if (target.hp <= 0) enemyBlocks.shift();
          hudDirty = true;
        }
      } else {
        s.x += s.vx * dt;
      }

      if (s.hp <= 0 || s.x < 10 || s.x > W - 10) {
        if (s.hp <= 0) {
          spawnDebris(s.x, s.y - 10, s.side === "player" ? "#38bdf8" : "#ef4444", 6, 90);
        }
        soldiers.splice(i, 1);
      }
    }

    // Update thrown grenades
    for (let i = grenades.length - 1; i >= 0; i--) {
      const gr = grenades[i];
      gr.vy += GRAVITY * dt;
      gr.x += gr.vx * dt;
      gr.y += gr.vy * dt;

      let detonate = gr.y >= DECK_Y;
      if (!detonate) {
        for (const o of soldiers) {
          if (o.side === "enemy" && Math.abs(o.x - gr.x) < 12 && Math.abs(o.y - 10 - gr.y) < 14) {
            detonate = true;
            break;
          }
        }
      }

      if (detonate) {
        spawnDebris(gr.x, Math.min(DECK_Y, gr.y) - 4, "#fb923c", 8, 120);
        playStoneExplosion(false);
        for (let j = soldiers.length - 1; j >= 0; j--) {
          const o = soldiers[j];
          if (o.side === "enemy" && Math.abs(o.x - gr.x) <= gr.radius) {
            o.hp -= gr.dmg;
            o.hitFlash = 0.14;
            if (o.hp <= 0) {
              spawnDebris(o.x, o.y - 10, "#ef4444", 5, 85);
              soldiers.splice(j, 1);
            }
          }
        }
        grenades.splice(i, 1);
      }
    }

    return hudDirty;
  }

  function update(dt) {
    if (isAdPaused) return;
    elapsed += dt;
    const theme = getStageTheme(currentStage);

    if (playerRecoil > 0) playerRecoil = Math.max(0, playerRecoil - dt * 36);
    if (enemyRecoil > 0) enemyRecoil = Math.max(0, enemyRecoil - dt * 36);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 18);
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 3.5);

    if (theme.weather === "storm" && Math.random() < 0.008) {
      lightningFlash = 0.75;
    }

    // Update ambient weather
    for (const a of ambientParticles) {
      if (theme.weather === "embers") {
        a.y -= a.spd * dt;
        a.x += Math.sin(elapsed * 2 + a.phase) * 14 * dt;
        if (a.y < 120) {
          a.y = 660;
          a.x = Math.random() * W;
        }
      } else if (theme.weather === "snow") {
        a.y += a.spd * dt;
        a.x += (windAccel * 0.45 + Math.sin(elapsed * 2 + a.phase) * 14) * dt;
        if (a.y > 650) {
          a.y = -10;
          a.x = Math.random() * W;
        }
        if (a.x < 0) a.x = W;
        if (a.x > W) a.x = 0;
      }
    }

    // Move Player Tank
    if ((state === "ready" || state === "battle") && moveDir !== 0) {
      tankX = Math.max(TANK_MIN_X, Math.min(TANK_MAX_X, tankX + moveDir * 82 * dt));
    }

    // Magazine reload timer (2.0s)
    let hudDirty = false;
    if (playerReloadTimer > 0) {
      const prevTenths = Math.ceil(playerReloadTimer * 10);
      playerReloadTimer = Math.max(0, playerReloadTimer - dt);
      if (Math.ceil(playerReloadTimer * 10) !== prevTenths) hudDirty = true;
      if (playerReloadTimer === 0) {
        ammoInMag = getTankMagazineSize();
        hudDirty = true;
      }
    }

    if (enemyShield && enemyShield.hitFlash > 0) {
      enemyShield.hitFlash = Math.max(0, enemyShield.hitFlash - dt);
    }
    if (playerShield && playerShield.hitFlash > 0) {
      playerShield.hitFlash = Math.max(0, playerShield.hitFlash - dt);
    }
    for (let i = shieldShockwaves.length - 1; i >= 0; i--) {
      const sw = shieldShockwaves[i];
      sw.life -= dt;
      sw.r += ((sw.maxR - 12) / sw.maxLife) * dt;
      if (sw.life <= 0) shieldShockwaves.splice(i, 1);
    }

    // Oscillate gates, update 2.5s cooldown & sliding steel deflectors
    for (const g of gates) {
      g.y = g.baseY + Math.sin(elapsed * g.speed + g.phase) * g.amp;
      if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3.5);
      if (g.cooldown > 0) {
        g.cooldown = Math.max(0, g.cooldown - dt);
        if (g.cooldown <= 0) g.activeVolleyId = null;
      }
    }
    for (const df of deflectors) {
      df.y = df.baseY + Math.sin(elapsed * df.speed + df.phase) * df.amp;
    }

    if (state === "home") {
      homeDemoTimer -= dt;
      if (homeDemoTimer <= 0) {
        homeDemoTimer = 2.2 + Math.random() * 0.9;
        const angles = [-0.92, -1.04, -1.2];
        const ang = angles[Math.floor(Math.random() * angles.length)];
        aimAngle = ang;
        playerRecoil = 9;
        const mx = tankX + Math.cos(ang) * 30;
        const my = TANK_Y + Math.sin(ang) * 30;
        const vId = nextVolleyId++;
        volleySpawnCounts.set(vId, 1);
        rockets.push({
          owner: "player",
          demo: true,
          volleyId: vId,
          x: mx,
          y: my,
          vx: Math.cos(ang) * LAUNCH_SPEED,
          vy: Math.sin(ang) * LAUNCH_SPEED,
          damage: 0,
          passedGates: new Set(),
          smokeTimer: 0
        });
        spawnMuzzleParticles(mx, my, ang);
      }
    }

    // Real-time combat timers once battle starts
    if (state === "battle" && battleStarted) {
      enemySpawnTimer -= dt;
      if (enemySpawnTimer <= 0) {
        const spawnInterval =
          currentStage <= 5
            ? Math.max(2.1, 3.2 - currentStage * 0.15)
            : Math.max(1.05, 2.35 - (currentStage - 5) * 0.065);
        enemySpawnTimer = spawnInterval;
        const roll = Math.random();
        let kind = "raider";
        if (currentStage >= 4 && roll > 0.72) {
          kind = "bomber";
        } else if (currentStage >= 6 && roll < 0.34) {
          kind = "knight";
        }
        spawnSoldier("enemy", kind);
      }

      playerSpawnTimer -= dt;
      if (playerSpawnTimer <= 0) {
        playerSpawnTimer = Math.max(1.5, 3.2 - bombLevel * 0.16);
        const kind = bombLevel >= 4 && Math.random() < 0.35 ? "heavy_bomber" : "vanguard";
        spawnSoldier("player", kind);
      }

      // Enemy Cannon Charge-Up (0.35s) & Multi-Burst Volley Queue
      if (enemyBurstRemaining > 0) {
        enemyCharge = 0;
        enemyBurstDelay -= dt;
        if (enemyBurstDelay <= 0) {
          fireEnemyBallisticShot(enemyBurstSpeedMult);
          enemyBurstRemaining -= 1;
          enemyBurstDelay = enemyBurstSpacing;
        }
      } else {
        enemyCannonTimer -= dt;
        enemyCharge =
          enemyCannonTimer <= 0.35 && enemyBlocks.length > 0
            ? Math.min(1, (0.35 - Math.max(0, enemyCannonTimer)) / 0.35)
            : 0;
        if (enemyCannonTimer <= 0) {
          enemyCannonTimer = getEnemyCannonInterval(currentStage);
          const cfg = getEnemyBurstConfig(currentStage);
          enemyBurstRemaining = cfg.count;
          enemyBurstDelay = 0;
          enemyBurstSpacing = cfg.spacing;
          enemyBurstSpeedMult = cfg.speedMult;
          enemyCharge = 0;
        }
      }
    } else {
      enemyCharge = 0;
    }

    // Update rockets
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vx += windAccel * 0.5 * dt;
      r.vy += GRAVITY * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;

      r.smokeTimer -= dt;
      if (r.smokeTimer <= 0 && particles.length < 700) {
        r.smokeTimer = 0.026;
        particles.push({
          x: r.x - r.vx * 0.014,
          y: r.y - r.vy * 0.014,
          vx: (Math.random() - 0.5) * 16,
          vy: -12 - Math.random() * 16,
          r: 3.5 + Math.random() * 4,
          life: 0.32 + Math.random() * 0.18,
          maxLife: 0.5,
          color: r.owner === "player" ? "#6e6159" : "#4a3f55",
          gravity: -15
        });
      }

      // Check sliding metallic steel deflector shields
      let deflected = false;
      if (r.owner === "player") {
        for (const df of deflectors) {
          if (r.x >= df.x && r.x <= df.x + df.w && r.y >= df.y && r.y <= df.y + df.h) {
            spawnDebris(r.x, r.y, "#cbd5e1", 5, 115);
            playStoneExplosion(false);
            rockets.splice(i, 1);
            deflected = true;
            break;
          }
        }
      }
      if (deflected) continue;

      // Center multiplier gates (2.5s per-gate cooldown between volleys)
      for (const g of gates) {
        if (!r.passedGates.has(g.id)) {
          const canTrigger = g.cooldown <= 0 || g.activeVolleyId === r.volleyId;
          if (canTrigger && r.x >= g.x && r.x <= g.x + g.w && r.y >= g.y && r.y <= g.y + g.h) {
            r.passedGates.add(g.id);
            spawnGateSwarm(r, g);
          }
        }
      }

      let hit = false;
      if (r.demo) {
        if (
          enemyShield &&
          r.x >= enemyShield.x - 3 &&
          r.x <= enemyShield.x + enemyShield.w + 4 &&
          r.y >= enemyShield.y &&
          r.y <= enemyShield.y + enemyShield.h
        ) {
          enemyShield.hitFlash = 0.1;
          spawnDebris(r.x, r.y, "#38bdf8", 4, 85);
          hit = true;
        } else if (r.x >= 288 && r.y >= 410 && r.y <= DECK_Y) {
          spawnDebris(r.x, r.y, "#ff7b00", 4, 85);
          hit = true;
        }
      } else if (r.owner === "player") {
        // Enemy Holographic Energy Shield (Stages 4+)
        if (
          enemyShield &&
          enemyShield.hp > 0 &&
          r.x >= enemyShield.x - 3 &&
          r.x <= enemyShield.x + enemyShield.w + 4 &&
          r.y >= enemyShield.y &&
          r.y <= enemyShield.y + enemyShield.h
        ) {
          enemyShield.hp -= r.damage;
          enemyShield.hitFlash = 0.12;
          spawnDebris(r.x, r.y, "#38bdf8", 4, 90);
          playStoneExplosion(enemyShield.hp <= 0);
          if (enemyShield.hp <= 0) {
            spawnDebris(enemyShield.x, enemyShield.y + enemyShield.h * 0.5, "#67e8f9", 14, 150);
            floatingTexts.push({
              x: enemyShield.x,
              y: enemyShield.y - 10,
              vy: -36,
              text: "SHIELD DOWN!",
              color: "#38bdf8",
              life: 1.0,
              maxLife: 1.0,
              scale: 1.1
            });
            enemyShield = null;
          }
          hit = true;
        }
        // Damage enemy soldiers on bridge
        if (!hit) {
          for (let sIdx = soldiers.length - 1; sIdx >= 0; sIdx--) {
            const s = soldiers[sIdx];
            if (s.side === "enemy" && Math.abs(r.x - s.x) <= 12 && Math.abs(r.y - (s.y - 10)) <= 14) {
              s.hp -= r.damage;
              s.hitFlash = 0.14;
              spawnDebris(r.x, r.y, "#ff7b00", 4, 85);
              if (s.hp <= 0) soldiers.splice(sIdx, 1);
              hit = true;
              break;
            }
          }
        }
        // Damage enemy defenders
        if (!hit) {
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
        }
        // Damage enemy fort blocks
        if (!hit) {
          for (let bIdx = enemyBlocks.length - 1; bIdx >= 0; bIdx--) {
            const b = enemyBlocks[bIdx];
            if (r.x >= b.x - 3 && r.x <= b.x + b.w + 3 && r.y >= b.y - 3 && r.y <= b.y + b.h + 3) {
              damageTarget(b, r.damage, r.x, r.y, false);
              if (b.hp <= 0) enemyBlocks.splice(bIdx, 1);
              if (Math.random() < 0.14) spawnSoldier("player", "vanguard", 136);
              hit = true;
              hudDirty = true;
              break;
            }
          }
        }
        // Bridge impact spawns occasional vanguard trooper
        if (!hit && r.y >= DECK_Y && r.x >= 134 && r.x <= 286) {
          spawnDebris(r.x, DECK_Y, "#7f5539", 4, 80);
          if (Math.random() < 0.2) spawnSoldier("player", "vanguard", Math.min(250, r.x));
          hit = true;
        }
      } else {
        // Enemy rocket hitting Player 3D Energy Shield first, then Player Fort blocks
        if (
          playerShield &&
          playerShield.hp > 0 &&
          r.x >= playerShield.x - 4 &&
          r.x <= playerShield.x + playerShield.w + 4 &&
          r.y >= playerShield.y &&
          r.y <= playerShield.y + playerShield.h
        ) {
          damagePlayerShield(r.damage, r.x, r.y);
          hit = true;
          hudDirty = true;
        }
        if (!hit) {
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
      }

      if (hit || r.x > W + 30 || r.x < -30 || r.y > 670 || r.y < -160) {
        if (!hit && r.y >= 660) {
          spawnDebris(r.x, 660, theme.river[0], 4, 80);
        }
        rockets.splice(i, 1);
      }
    }

    // Mid-air rocket clash interception (Player vs Enemy rockets)
    for (let i = rockets.length - 1; i >= 0; i--) {
      const a = rockets[i];
      if (!a || a.owner !== "player") continue;
      for (let j = rockets.length - 1; j >= 0; j--) {
        if (i === j) continue;
        const b = rockets[j];
        if (!b || b.owner !== "enemy") continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < 11) {
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          spawnDebris(mx, my, "#fde047", 6, 120);
          spawnDebris(mx, my, "#fb7185", 4, 95);
          playStoneExplosion(false);
          if (i > j) {
            rockets.splice(i, 1);
            rockets.splice(j, 1);
            i--;
          } else {
            rockets.splice(j, 1);
            rockets.splice(i, 1);
          }
          break;
        }
      }
    }

    if (updateSoldiers(dt)) hudDirty = true;

    applyGravityToBlocks(enemyBlocks);
    applyGravityToBlocks(playerBlocks);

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

    if (state === "ready" || state === "battle") {
      if (enemyBlocks.length === 0 && defenders.length === 0) {
        showVictoryModal();
      } else if (playerBlocks.length === 0) {
        showDefeatModal();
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
    const theme = getStageTheme(currentStage);

    // Dynamic Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, theme.sky[0]);
    skyGrad.addColorStop(0.28, theme.sky[1]);
    skyGrad.addColorStop(0.62, theme.sky[2]);
    skyGrad.addColorStop(1, theme.sky[3]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle Volumetric Sky Rays & Celestial Glow
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const sunX = W * 0.52;
    const sunY = 128;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 175);
    sunGlow.addColorStop(0, "rgba(255, 240, 210, 0.28)");
    sunGlow.addColorStop(0.45, "rgba(255, 200, 160, 0.09)");
    sunGlow.addColorStop(1, "rgba(255, 200, 160, 0)");
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, W, 380);

    for (let r = 0; r < 4; r++) {
      const rayGrad = ctx.createLinearGradient(sunX, sunY, sunX + (r - 1.5) * 140, 440);
      rayGrad.addColorStop(0, "rgba(255, 245, 220, 0.08)");
      rayGrad.addColorStop(1, "rgba(255, 245, 220, 0)");
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(sunX - 10, sunY);
      ctx.lineTo(sunX + (r - 1.5) * 140 - 38, 440);
      ctx.lineTo(sunX + (r - 1.5) * 140 + 38, 440);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Solar Eclipse Corona in Stages 21-25
    if (theme.weather === "eclipse") {
      ctx.save();
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 35;
      ctx.fillStyle = "#090412";
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Weather particles (Stars / Embers / Snow)
    for (const a of ambientParticles) {
      if (theme.weather === "embers") {
        ctx.fillStyle = "rgba(255, 160, 40, 0.78)";
      } else if (theme.weather === "snow") {
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      } else {
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.2 + a.phase));
        ctx.fillStyle = `rgba(255, 240, 255, ${alpha.toFixed(2)})`;
      }
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (lightningFlash > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${lightningFlash * 0.45})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Multi-layer Parallax Mountains with Atmospheric Haze
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = theme.mountain;
    ctx.beginPath();
    ctx.moveTo(0, 405);
    ctx.lineTo(75, 280);
    ctx.lineTo(155, 360);
    ctx.lineTo(240, 265);
    ctx.lineTo(320, 355);
    ctx.lineTo(W, 295);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = theme.mountain;
    ctx.beginPath();
    ctx.moveTo(0, 435);
    ctx.lineTo(55, 330);
    ctx.lineTo(130, 395);
    ctx.lineTo(210, 305);
    ctx.lineTo(295, 385);
    ctx.lineTo(365, 325);
    ctx.lineTo(W, 405);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Atmospheric Horizon Haze
    const hazeGrad = ctx.createLinearGradient(0, 370, 0, 560);
    hazeGrad.addColorStop(0, "rgba(255,255,255,0)");
    hazeGrad.addColorStop(0.5, "rgba(220, 200, 255, 0.12)");
    hazeGrad.addColorStop(1, "rgba(220, 200, 255, 0)");
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, 370, W, 190);

    // Animated Reflective Water / Lava Canyon Floor
    const riverGrad = ctx.createLinearGradient(0, 650, 0, H);
    riverGrad.addColorStop(0, theme.river[0]);
    riverGrad.addColorStop(0.35, theme.river[1]);
    riverGrad.addColorStop(1, theme.river[2]);
    ctx.fillStyle = riverGrad;
    ctx.fillRect(0, 656, W, H - 656);

    // Shimmering reflection bands on water/lava
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    for (let r = 0; r < 4; r++) {
      const ry = 674 + r * 18;
      const rx = 148 + Math.sin(elapsed * 2.1 + r * 1.5) * 16;
      const rw = 110 - r * 14;
      ctx.fillRect(rx, ry, rw, 2.5);
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const wy = 660 + Math.sin(x * 0.05 + elapsed * 3.2) * 3.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    // Left Mountain & 3D Beveled Fort Deck
    const leftCliffGrad = ctx.createLinearGradient(0, 250, 145, 760);
    leftCliffGrad.addColorStop(0, theme.cliff);
    leftCliffGrad.addColorStop(1, "#07030d");
    ctx.fillStyle = leftCliffGrad;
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

    ctx.fillStyle = theme.deck;
    ctx.fillRect(8, DECK_Y, 126, 16);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(8, DECK_Y, 126, 4);
    ctx.strokeStyle = theme.deckRim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(8, DECK_Y);
    ctx.lineTo(134, DECK_Y);
    ctx.stroke();

    drawPineTree(18, 260, 40, "#090412");
    drawPineTree(36, 286, 32, "#090412");

    // Right Mountain & 3D Beveled Fort Deck
    const rightCliffGrad = ctx.createLinearGradient(280, 250, W, 760);
    rightCliffGrad.addColorStop(0, theme.cliff);
    rightCliffGrad.addColorStop(1, "#07030d");
    ctx.fillStyle = rightCliffGrad;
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

    ctx.fillStyle = theme.deck;
    ctx.fillRect(286, DECK_Y, 126, 16);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(286, DECK_Y, 126, 4);
    ctx.strokeStyle = theme.deckRim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(286, DECK_Y);
    ctx.lineTo(412, DECK_Y);
    ctx.stroke();

    drawPineTree(402, 260, 40, "#090412");
    drawPineTree(384, 286, 32, "#090412");

    // 3D Stone-and-Timber Battle Bridge
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(132, DECK_Y + 18, 156, 6);
    ctx.fillStyle = theme.bridgeStone;
    ctx.fillRect(132, DECK_Y + 6, 156, 14);
    ctx.fillStyle = theme.bridgeWood;
    ctx.fillRect(132, DECK_Y, 156, 8);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(132, DECK_Y, 156, 2.5);
    ctx.strokeStyle = theme.bridgeStone;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(140, DECK_Y + 18);
    ctx.quadraticCurveTo(210, DECK_Y + 48, 280, DECK_Y + 18);
    ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    for (let bx = 142; bx < 282; bx += 14) {
      ctx.fillRect(bx, DECK_Y, 2, 8);
    }
  }

  function drawGates() {
    for (const g of gates) {
      ctx.save();
      const cooling = g.cooldown > 0;
      const pulse = 1 + g.flash * 0.12;
      const cx = g.x + g.w * 0.5;
      const cy = g.y + g.h * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      if (cooling) {
        ctx.globalAlpha = 0.38;
        ctx.shadowBlur = 0;
      } else {
        ctx.shadowColor = g.glow;
        ctx.shadowBlur = 18 + g.flash * 14;
      }

      // 3D Beveled Metallic Outer Frame
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(-g.w * 0.5 - 3, -g.h * 0.5 - 3, g.w + 6, g.h + 6, 11);
      ctx.fill();

      // Translucent Holographic Glass Interior
      const glassGrad = ctx.createLinearGradient(-g.w * 0.5, -g.h * 0.5, g.w * 0.5, g.h * 0.5);
      glassGrad.addColorStop(0, g.color + "66");
      glassGrad.addColorStop(0.5, g.glow + "33");
      glassGrad.addColorStop(1, g.color + "55");
      ctx.fillStyle = glassGrad;
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-g.w * 0.5, -g.h * 0.5, g.w, g.h, 8);
      ctx.fill();
      ctx.stroke();

      // Animated Diagonal Light-Sweep Reflection
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-g.w * 0.5, -g.h * 0.5, g.w, g.h, 8);
      ctx.clip();
      const sweep = ((elapsed * 48 + g.phase * 25) % (g.w + 48)) - g.w * 0.5 - 24;
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.beginPath();
      ctx.moveTo(sweep, -g.h * 0.5);
      ctx.lineTo(sweep + 14, -g.h * 0.5);
      ctx.lineTo(sweep - 4, g.h * 0.5);
      ctx.lineTo(sweep - 18, g.h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.shadowBlur = 0;
      ctx.font = "900 19px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.fillText(`x${g.mult}`, 1.5, 3.5);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeText(`x${g.mult}`, 0, 2);
      ctx.fillStyle = g.glow;
      ctx.fillText(`x${g.mult}`, 0, 2);

      // Recharge progress bar when cooling down
      if (cooling) {
        ctx.globalAlpha = 0.92;
        const pct = Math.max(0, 1 - g.cooldown / g.cooldownMax);
        const barW = g.w * 0.74;
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(-barW * 0.5, g.h * 0.5 - 8, barW, 4);
        ctx.fillStyle = g.color;
        ctx.fillRect(-barW * 0.5, g.h * 0.5 - 8, barW * pct, 4);
      }

      ctx.restore();
    }

    // 3D Beveled Sliding Steel Deflector Shields
    for (const df of deflectors) {
      ctx.save();
      const plateGrad = ctx.createLinearGradient(df.x, 0, df.x + df.w, 0);
      plateGrad.addColorStop(0, "#e2e8f0");
      plateGrad.addColorStop(0.5, "#64748b");
      plateGrad.addColorStop(1, "#1e293b");
      ctx.fillStyle = plateGrad;
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(df.x, df.y, df.w, df.h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3D Holographic Enemy Energy Shield (Stages 4+) with visible HP bar
    if (enemyShield && enemyShield.hp > 0) {
      ctx.save();
      const sh = enemyShield;
      const flash = sh.hitFlash > 0;
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = flash ? 22 : 14;
      const shGrad = ctx.createLinearGradient(sh.x, sh.y, sh.x + sh.w, sh.y + sh.h);
      shGrad.addColorStop(0, flash ? "rgba(255,255,255,0.9)" : "rgba(56, 189, 248, 0.72)");
      shGrad.addColorStop(0.5, flash ? "rgba(255,255,255,0.85)" : "rgba(168, 85, 247, 0.52)");
      shGrad.addColorStop(1, flash ? "rgba(255,255,255,0.9)" : "rgba(56, 189, 248, 0.72)");
      ctx.fillStyle = shGrad;
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(sh.x, sh.y, sh.w, sh.h, 4);
      ctx.fill();
      ctx.stroke();

      // Visible Shield HP Bar above shield
      ctx.shadowBlur = 0;
      const barW = 46;
      const barX = sh.x + sh.w * 0.5 - barW * 0.5;
      const barY = sh.y - 12;
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(barX, barY, barW, 5);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(barX, barY, barW * Math.max(0, sh.hp / sh.maxHp), 5);
      ctx.restore();
    }

    // Player 3D Holographic Cyan-Blue Energy Shield
    if (playerShield && playerShield.hp > 0) {
      ctx.save();
      const sh = playerShield;
      const flash = sh.hitFlash > 0;
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = flash ? 22 : 14;
      const shGrad = ctx.createLinearGradient(sh.x, sh.y, sh.x + sh.w, sh.y + sh.h);
      shGrad.addColorStop(0, flash ? "rgba(255,255,255,0.92)" : "rgba(34, 211, 238, 0.78)");
      shGrad.addColorStop(0.5, flash ? "rgba(255,255,255,0.85)" : "rgba(99, 102, 241, 0.52)");
      shGrad.addColorStop(1, flash ? "rgba(255,255,255,0.92)" : "rgba(34, 211, 238, 0.78)");
      ctx.fillStyle = shGrad;
      ctx.strokeStyle = "#a5f3fc";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(sh.x, sh.y, sh.w, sh.h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Defensive Shield Recharge Shockwave Rings
    for (const sw of shieldShockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, -Math.PI * 0.55, Math.PI * 0.15);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTank(x, y, angle, recoil, isEnemy) {
    ctx.save();
    // Ground drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.beginPath();
    ctx.ellipse(x, y + 15, 20, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3D Shaded Treads
    const treadGrad = ctx.createLinearGradient(x, y + 3, x, y + 16);
    treadGrad.addColorStop(0, "#334155");
    treadGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = treadGrad;
    ctx.strokeStyle = isEnemy ? "#ef4444" : "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 18, y + 4, 36, 11, 5);
    ctx.fill();
    ctx.stroke();

    // 3D Shaded Armored Turret Dome
    const domeGrad = ctx.createRadialGradient(x - 4, y - 5, 2, x, y + 2, 13);
    domeGrad.addColorStop(0, isEnemy ? "#ef4444" : "#64748b");
    domeGrad.addColorStop(1, isEnemy ? "#450a0a" : "#1e293b");
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(x, y + 2, 11, Math.PI, 0);
    ctx.fill();

    // 3D Cylindrical Metallic Barrel with Specular Shine
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const rx = -recoil;
    const barrelGrad = ctx.createLinearGradient(0, -6, 0, 6);
    barrelGrad.addColorStop(0, isEnemy ? "#7f1d1d" : "#1e293b");
    barrelGrad.addColorStop(0.32, isEnemy ? "#fca5a5" : "#94a3b8");
    barrelGrad.addColorStop(0.65, isEnemy ? "#991b1b" : "#334155");
    barrelGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = barrelGrad;
    ctx.beginPath();
    ctx.roundRect(rx - 6, -6, 34, 12, 4);
    ctx.fill();

    ctx.fillStyle = isEnemy ? "#f97316" : "#ffd166";
    ctx.fillRect(rx + 21, -7, 6, 14);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(rx + 22, -5, 4, 4);

    // 0.35s glowing red charge-up flash on Enemy Cannon before burst
    if (isEnemy && enemyCharge > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 16 * enemyCharge;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.45 + 0.5 * enemyCharge})`;
      ctx.beginPath();
      ctx.arc(rx + 28, 0, 5 + 5 * enemyCharge, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    ctx.fillStyle = "#ffd166";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(x + i * 10, y + 9.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTrajectoryArc() {
    if (state !== "ready" && state !== "battle") return;
    const muzzleX = tankX + Math.cos(aimAngle) * 30;
    const muzzleY = TANK_Y + Math.sin(aimAngle) * 30;
    const vx = Math.cos(aimAngle) * LAUNCH_SPEED;
    const vy = Math.sin(aimAngle) * LAUNCH_SPEED;

    const steps = getAimArcSteps();
    const dtStep = 0.048;
    for (let i = 1; i <= steps; i++) {
      const t = i * dtStep;
      const px = muzzleX + vx * t + 0.5 * windAccel * 0.5 * t * t;
      const py = muzzleY + vy * t + 0.5 * GRAVITY * t * t;
      if (px > W || py > 660) break;
      const alpha = Math.max(0.18, 1 - i / (steps + 3));
      ctx.fillStyle = `rgba(255, 240, 170, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.5, 3.1 - i * 0.04), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBlockList(list) {
    const depth = 4;
    for (const b of list) {
      ctx.save();
      const flash = b.hitFlash > 0;
      if (b.kind === "turret") {
        // 3D Faceted Conical Roof (left-lit / right-shaded)
        const midX = b.x + b.w * 0.5;
        ctx.fillStyle = flash ? "#ffffff" : "#ef4444";
        ctx.beginPath();
        ctx.moveTo(b.x - 2, b.y + b.h);
        ctx.lineTo(midX, b.y);
        ctx.lineTo(midX, b.y + b.h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = flash ? "#ffffff" : "#991b1b";
        ctx.beginPath();
        ctx.moveTo(midX, b.y);
        ctx.lineTo(b.x + b.w + 2, b.y + b.h);
        ctx.lineTo(midX, b.y + b.h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "#450a0a";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(b.x - 2, b.y + b.h);
        ctx.lineTo(midX, b.y);
        ctx.lineTo(b.x + b.w + 2, b.y + b.h);
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(midX, b.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isGold = b.kind === "gold";
        const isSteel = b.kind === "steel";
        const frontTop = flash ? "#ffffff" : isGold ? "#b08d57" : isSteel ? "#64748b" : "#716b7d";
        const frontBot = flash ? "#ffffff" : isGold ? "#6b5230" : isSteel ? "#334155" : "#443f4f";
        const topColor = flash ? "#ffffff" : isGold ? "#fde68a" : isSteel ? "#cbd5e1" : "#9d96ab";
        const sideColor = flash ? "#ffffff" : isGold ? "#543e21" : isSteel ? "#1e293b" : "#2b2733";

        // Contact shadow under block
        ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
        ctx.fillRect(b.x + 2, b.y + b.h, b.w, 2.5);

        // 3D Extruded Top Face
        ctx.fillStyle = topColor;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + depth, b.y - depth);
        ctx.lineTo(b.x + b.w + depth, b.y - depth);
        ctx.lineTo(b.x + b.w, b.y);
        ctx.closePath();
        ctx.fill();

        // 3D Extruded Right Side Face
        ctx.fillStyle = sideColor;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w, b.y);
        ctx.lineTo(b.x + b.w + depth, b.y - depth);
        ctx.lineTo(b.x + b.w + depth, b.y + b.h - depth);
        ctx.lineTo(b.x + b.w, b.y + b.h);
        ctx.closePath();
        ctx.fill();

        // Lit Front Face with Beveled Rim
        const faceGrad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
        faceGrad.addColorStop(0, frontTop);
        faceGrad.addColorStop(1, frontBot);
        ctx.fillStyle = faceGrad;
        ctx.strokeStyle = isGold ? "#ffd166" : isSteel ? "#94a3b8" : "#27232e";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 2);
        ctx.fill();
        ctx.stroke();

        // Glowing fracture cracks on damage
        const dmgRatio = 1 - b.hp / b.maxHp;
        if (dmgRatio > 0.25) {
          ctx.strokeStyle = dmgRatio > 0.6 ? "#fb923c" : "#1a1423";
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

  function drawSoldiers() {
    for (const s of soldiers) {
      ctx.save();
      ctx.translate(s.x, s.y);

      // Ground drop shadow
      if (!s.parachute) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Parachute canopy if dropping from x40
      if (s.parachute) {
        ctx.fillStyle = "#4ade80";
        ctx.beginPath();
        ctx.arc(0, -24, 11, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-10, -24);
        ctx.lineTo(0, -10);
        ctx.moveTo(10, -24);
        ctx.lineTo(0, -10);
        ctx.stroke();
      }

      const isPlayer = s.side === "player";
      const flash = s.hitFlash > 0;
      const bodyLight = flash
        ? "#ffffff"
        : isPlayer
          ? "#38bdf8"
          : s.kind === "knight"
            ? "#dc2626"
            : s.kind === "bomber"
              ? "#fb923c"
              : "#f87171";
      const bodyDark = flash
        ? "#ffffff"
        : isPlayer
          ? "#0369a1"
          : s.kind === "knight"
            ? "#7f1d1d"
            : s.kind === "bomber"
              ? "#9a3412"
              : "#991b1b";
      const trimCol = isPlayer ? "#bae6fd" : "#fde047";

      // 3D Shaded Armor Torso
      const bodyGrad = ctx.createLinearGradient(-5, -13, 5, -1);
      bodyGrad.addColorStop(0, bodyLight);
      bodyGrad.addColorStop(1, bodyDark);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-5, -13, 10, 12, 3);
      ctx.fill();

      // 3D Specular Helmet
      const helmGrad = ctx.createRadialGradient(-1.5, -17.5, 1, 0, -16, 5);
      helmGrad.addColorStop(0, "#ffffff");
      helmGrad.addColorStop(0.45, bodyLight);
      helmGrad.addColorStop(1, bodyDark);
      ctx.fillStyle = helmGrad;
      ctx.beginPath();
      ctx.arc(0, -16, 4.6, 0, Math.PI * 2);
      ctx.fill();

      // Weapon / Glowing Bomb
      ctx.fillStyle = trimCol;
      const dir = isPlayer ? 1 : -1;
      ctx.fillRect(dir * 4, -12, dir * 6, 2.5);

      if (isPlayer && s.hasSiegeBomb) {
        ctx.save();
        ctx.shadowColor = "#fb923c";
        ctx.shadowBlur = 6;
        ctx.fillStyle = s.kind === "heavy_bomber" ? "#f97316" : "#1e293b";
        ctx.beginPath();
        ctx.arc(-4, -10, s.kind === "heavy_bomber" ? 4.4 : 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.fillRect(-5, -14.5, 2, 2);
        ctx.restore();
      }

      // Mini HP bar above soldier
      if (s.hp < s.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(-7, -25, 14, 3);
        ctx.fillStyle = isPlayer ? "#38bdf8" : "#f87171";
        ctx.fillRect(-7, -25, Math.max(1, 14 * (s.hp / s.maxHp)), 3);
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
      const bodyLight = flash ? "#ffffff" : d.type === "knight" ? "#94a3b8" : "#a78bfa";
      const bodyDark = flash ? "#ffffff" : d.type === "knight" ? "#334155" : "#4c1d95";
      const accentColor = d.type === "knight" ? "#ffd166" : "#38bdf8";

      const torsoGrad = ctx.createLinearGradient(-7, -3, 7, 11);
      torsoGrad.addColorStop(0, bodyLight);
      torsoGrad.addColorStop(1, bodyDark);
      ctx.fillStyle = torsoGrad;
      ctx.strokeStyle = "#1e1b2e";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-7, -3, 14, 14, 3);
      ctx.fill();
      ctx.stroke();

      const helmGrad = ctx.createRadialGradient(-2, -10, 1, 0, -8, 6);
      helmGrad.addColorStop(0, "#ffffff");
      helmGrad.addColorStop(0.5, bodyLight);
      helmGrad.addColorStop(1, bodyDark);
      ctx.fillStyle = helmGrad;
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

      // Additive volumetric thruster flare
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const flameLen = 9 + Math.random() * 6;
      const glowGrad = ctx.createRadialGradient(-9, 0, 1, -9, 0, 11);
      glowGrad.addColorStop(0, "rgba(255, 240, 180, 0.9)");
      glowGrad.addColorStop(1, r.owner === "player" ? "rgba(255, 130, 0, 0)" : "rgba(244, 63, 94, 0)");
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(-9, 0, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = r.owner === "player" ? "#ff9f1c" : "#f43f5e";
      ctx.beginPath();
      ctx.moveTo(-7, -3.2);
      ctx.lineTo(-7 - flameLen, 0);
      ctx.lineTo(-7, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3D Shaded Metallic Fuselage
      const bodyGrad = ctx.createLinearGradient(0, -4, 0, 4);
      bodyGrad.addColorStop(0, r.owner === "player" ? "#ff758f" : "#c084fc");
      bodyGrad.addColorStop(0.45, r.owner === "player" ? "#e63946" : "#7c3aed");
      bodyGrad.addColorStop(1, r.owner === "player" ? "#7f1d1d" : "#3b0764");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-7, -4, 14, 8, 3);
      ctx.fill();

      ctx.fillStyle = r.owner === "player" ? "#ffd166" : "#38bdf8";
      ctx.fillRect(-2, -4, 3, 8);
      ctx.fillRect(3, -4, 3, 8);

      // Metallic Nose Cone
      ctx.fillStyle = r.owner === "player" ? "#fca5a5" : "#e879f9";
      ctx.beginPath();
      ctx.moveTo(7, -4);
      ctx.lineTo(13.5, 0);
      ctx.lineTo(7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = r.owner === "player" ? "#991b1b" : "#831843";
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(13.5, 0);
      ctx.lineTo(7, 4);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  function drawParticlesAndTexts() {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      const isSpark = p.color === "#ff7b00" || p.color === "#fde047" || p.color === "#ffbe0b";
      if (isSpark) ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha * (isSpark ? 0.9 : 0.72);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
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
    drawSoldiers();
    for (const gr of grenades) {
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#fb923c";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gr.x, gr.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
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

  goToHome();
  requestAnimationFrame(loop);
})();
