/*
  PulseTrack v4.0 — Pulse Lab (Secret Logo-Click Arcade)
  Triggered by clicking the PulseTrack logo on ALL pages (/login, /dashboard, /developer).
  3 original Pulse-themed 60fps canvas games + built-in Web Audio harmonic synth:
    01. HEARTBEAT SYNC   — Ride real P-Q-R-S-T EKG spikes through the Sync Gate
    02. ECHO RING        — Tap contracting sonar rings & spark Harmonic Overdrive
    03. FLATLINE DODGER  — Pilot a live EKG phosphor pen through threshold gates
  Persists real personal bests in localStorage("pulsetrack_pulse_lab_scores").
  Zero external assets, zero fake scores, zero backend/DB changes.
*/
(function () {
  "use strict";

  const SCORES_KEY = "pulsetrack_pulse_lab_scores";
  const MUTE_KEY = "pulsetrack_pulse_lab_muted";
  const THEME_KEY = "pulsetrack_theme";

  const LOGO_SELECTORS = ["#dash-brand-btn", ".v4-brand-lockup", ".dev-brand"];

  const GAME_META = {
    sync: {
      id: "sync",
      num: "01",
      title: "Heartbeat Sync",
      accent: "amber",
      desc: "Hit SPACE or tap right as each P-Q-R-S-T cardiac spike crosses the golden Sync Gate. Combos accelerate the BPM.",
      hint: "SPACE / Click / Tap when spike hits the gate  ·  R Replay  ·  ESC Exit",
    },
    echo: {
      id: "echo",
      num: "02",
      title: "Echo Ring",
      accent: "coral",
      desc: "Tap each pulsing node the exact instant its contracting sonar ring kisses the core. Chain 4+ for Harmonic Overdrive.",
      hint: "Click / Tap shrinking rings on beat  ·  R Replay  ·  ESC Exit",
    },
    pilot: {
      id: "pilot",
      num: "03",
      title: "Flatline Dodger",
      accent: "sage",
      desc: "Hold SPACE or press to lift your live EKG pen; release to glide. Thread sweet-spot gates and grab Calm Pills.",
      hint: "Hold SPACE / Mouse / Touch to pulse UP  ·  R Replay  ·  ESC Exit",
    },
  };

  function getInitialTheme() {
    const docAttr = document.documentElement.getAttribute("data-theme");
    if (docAttr === "light" || docAttr === "dark") return docAttr;
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (_) {}
    if (document.body && document.body.classList.contains("v4-body")) {
      return document.body.getAttribute("data-active-mode") === "dark" ? "dark" : "light";
    }
    if (document.querySelector(".dev-card")) return "light";
    return "dark";
  }

  function loadScores() {
    try {
      const raw = JSON.parse(localStorage.getItem(SCORES_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch (_) {
      return {};
    }
  }

  function saveScore(gameId, score) {
    const scores = loadScores();
    const prev = Number(scores[gameId] || 0);
    const isBest = score > prev;
    if (isBest) {
      scores[gameId] = score;
      try {
        localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
      } catch (_) {}
    }
    return { isBest, best: Math.max(prev, score) };
  }

  function getPalette(theme) {
    if (theme === "light") {
      return {
        bg: "#f3ece1",
        text: "#241f1c",
        muted: "#665b52",
        amber: "#c9832a",
        coral: "#d96b43",
        sage: "#447f63",
        slate: "#357094",
        danger: "#b53a2e",
        line: "rgba(36,31,28,0.16)",
        gateBg: "rgba(201,131,42,0.12)",
        gateWall: "#2f2924",
        spark: "#d9922f",
      };
    }
    return {
      bg: "#181513",
      text: "#ede8e0",
      muted: "#a69d91",
      amber: "#e5a95c",
      coral: "#e07a5f",
      sage: "#7bc09d",
      slate: "#79a9c9",
      danger: "#d65d4f",
      line: "rgba(237,232,224,0.14)",
      gateBg: "rgba(229,169,92,0.13)",
      gateWall: "#3b342e",
      spark: "#f0bc72",
    };
  }

  /* ==================== BUILT-IN WEB AUDIO SYNTH ==================== */
  class PulseAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      try {
        this.muted = localStorage.getItem(MUTE_KEY) === "1";
      } catch (_) {}
    }

    unlock() {
      if (this.muted) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        try { this.ctx = new AC(); } catch (_) { return; }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      try { localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0"); } catch (_) {}
      if (!this.muted) this.unlock();
      return this.muted;
    }

    tone(freq, dur = 0.14, type = "sine", vol = 0.12, endFreq = null, delay = 0) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t + dur);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    heartbeatOpen() {
      this.unlock();
      this.tone(92, 0.16, "triangle", 0.18, 52, 0);
      this.tone(76, 0.14, "sine", 0.14, 46, 0.16);
      this.tone(440, 0.22, "sine", 0.06, 660, 0.08);
    }

    perfect(combo = 1) {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const base = pentatonic[Math.min(combo, pentatonic.length - 1) % pentatonic.length];
      this.tone(base, 0.22, "sine", 0.11);
      this.tone(base * 1.5, 0.18, "triangle", 0.055, null, 0.025);
    }

    good() {
      this.tone(440, 0.14, "triangle", 0.08, 493.88);
    }

    miss() {
      this.tone(175, 0.24, "sawtooth", 0.065, 92);
    }

    spark() {
      this.tone(740, 0.12, "sine", 0.09, 1180);
    }

    slowmo() {
      this.tone(587.33, 0.34, "sine", 0.09, 293.66);
      this.tone(880, 0.28, "triangle", 0.05, 440, 0.05);
    }

    gameOver() {
      this.tone(280, 0.26, "triangle", 0.1, 180, 0);
      this.tone(190, 0.38, "sawtooth", 0.055, 95, 0.16);
    }

    fanfare() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone(f, 0.28, "sine", 0.08, null, i * 0.075);
      });
    }
  }

  /* ==================== HELPERS ==================== */
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function spawnLaunchRings(x, y) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    [false, true].forEach((second) => {
      const r = document.createElement("span");
      r.className = "pl-launch-ring" + (second ? " is-second" : "");
      r.style.left = `${x}px`;
      r.style.top = `${y}px`;
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 820);
    });
  }

  function svgIcon(id) {
    if (id === "sync") {
      return `<svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 14h5l3-8 4 16 3-11 2 3h7"/></svg>`;
    }
    if (id === "echo") {
      return `<svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="14" cy="14" r="3" fill="currentColor"/><circle cx="14" cy="14" r="7.5" opacity="0.8"/><circle cx="14" cy="14" r="12" opacity="0.45" stroke-dasharray="3 3"/></svg>`;
    }
    return `<svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="9" y1="3" x2="9" y2="10"/><line x1="9" y1="18" x2="9" y2="25"/><line x1="19" y1="3" x2="19" y2="13"/><line x1="19" y1="21" x2="19" y2="25"/><path d="M2 14c4 0 5-1 8 0s6 4 10 3 4-3 6-3"/></svg>`;
  }

  function heartSvg() {
    return `<svg class="pl-heart" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
  }

  /* ==================== MAIN PULSE LAB CONTROLLER ==================== */
  class PulseLab {
    constructor() {
      this.audio = new PulseAudio();
      this.root = null;
      this.canvas = null;
      this.ctx = null;
      this.theme = getInitialTheme();
      this.isOpen = false;
      this.raf = null;
      this.lastTs = 0;
      this.w = 1280;
      this.h = 720;
      this.dpr = 1;
      this.mode = "hub"; // "hub" | "sync" | "echo" | "pilot"
      this.running = false;
      this.pointer = { x: 640, y: 360, down: false };
      this.ripples = [];
      this.particles = [];
      this.popups = [];
      this.shake = 0;
      this.damageFlash = 0;
      this.statusToastTimer = null;
      this.ambientPhase = 0;
      this.state = null;
      this.prevLenisStopped = false;
      this.boundKeyDown = (e) => this.onKeyDown(e);
      this.boundKeyUp = (e) => this.onKeyUp(e);
      this.boundResize = () => this.resize();
    }

    ensureMounted() {
      if (this.root) return;

      const root = document.createElement("div");
      root.id = "pulse-lab-root";
      root.className = "pl-root";
      root.setAttribute("role", "dialog");
      root.setAttribute("aria-modal", "true");
      root.setAttribute("aria-label", "PulseTrack Pulse Lab Arcade");
      root.setAttribute("data-pl-theme", this.theme);

      root.innerHTML = `
        <div class="pl-grid-bg" aria-hidden="true"></div>
        <canvas class="pl-canvas" id="pl-canvas"></canvas>
        <div class="pl-vignette" aria-hidden="true"></div>

        <header class="pl-hud">
          <div class="pl-hud-left">
            <div class="pl-brand-pill">
              <img src="/static/assets/logo_kit/pulse-core-mark-transparent.svg" alt="" />
              <span class="pl-brand-name">PULSE LAB</span>
              <span class="pl-live-badge" id="pl-mode-badge">Arcade</span>
            </div>
          </div>

          <div class="pl-hud-center">
            <div class="pl-stat-strip is-hidden" id="pl-stat-strip">
              <span class="pl-stat-cell">
                <span class="pl-stat-label">Score</span>
                <span class="pl-stat-val is-amber" id="pl-hud-score">0</span>
              </span>
              <span class="pl-stat-cell">
                <span class="pl-stat-label">Combo</span>
                <span class="pl-stat-val is-sage" id="pl-hud-combo">×1</span>
              </span>
              <span class="pl-stat-cell">
                <span class="pl-stat-label" id="pl-hud-extra-label">BPM</span>
                <span class="pl-stat-val is-coral" id="pl-hud-extra">76</span>
              </span>
              <span class="pl-lives" id="pl-hud-lives">${heartSvg()}${heartSvg()}${heartSvg()}</span>
            </div>
          </div>

          <div class="pl-hud-right">
            <button type="button" class="pl-icon-btn is-hidden" id="pl-hub-btn" title="Back to Pulse Lab Hub">&larr; Games</button>
            <button type="button" class="pl-icon-btn" id="pl-mute-btn" title="Toggle synth audio (M)">Sound</button>
            <button type="button" class="pl-icon-btn" id="pl-theme-btn" title="Toggle theme">${this.theme === "dark" ? "Light" : "Dark"}</button>
            <button type="button" class="pl-icon-btn is-exit" id="pl-close-btn" title="Close Pulse Lab (ESC)">Exit &times;</button>
          </div>
        </header>

        <div class="pl-status-toast" id="pl-status-toast" aria-live="polite"></div>

        <main class="pl-hub" id="pl-hub">
          <div class="pl-hub-hero">
            <div class="pl-hub-eyebrow">
              <span class="pl-hub-dot" aria-hidden="true"></span>
              Secret Signal Unlocked
            </div>
            <h2 class="pl-hub-title">RIDE THE PULSE.</h2>
            <p class="pl-hub-sub">Three tactile oscilloscope mini-games built right inside PulseTrack. Personal bests stay private in your browser.</p>
          </div>

          <div class="pl-cards" id="pl-cards">
            ${Object.values(GAME_META).map((g) => `
              <button type="button" class="pl-card" data-pl-game="${g.id}" data-accent="${g.accent}">
                <div class="pl-card-top">
                  <span class="pl-card-icon">${svgIcon(g.id)}</span>
                  <span class="pl-card-key">KEY ${g.num[1]}</span>
                </div>
                <div class="pl-card-title">${g.title}</div>
                <div class="pl-card-desc">${g.desc}</div>
                <div class="pl-card-foot">
                  <span class="pl-card-best" data-pl-best="${g.id}">Best: <strong>—</strong></span>
                  <span class="pl-card-play">Play &rarr;</span>
                </div>
              </button>
            `).join("")}
          </div>

          <div class="pl-hub-hints">
            <span><span class="pl-kbd">1</span><span class="pl-kbd">2</span><span class="pl-kbd">3</span> Launch game</span>
            <span><span class="pl-kbd">Space</span> Action</span>
            <span><span class="pl-kbd">R</span> Instant replay</span>
            <span><span class="pl-kbd">M</span> Mute synth</span>
            <span><span class="pl-kbd">Esc</span> Return</span>
          </div>
        </main>

        <div class="pl-game-banner is-hidden" id="pl-game-banner"></div>

        <section class="pl-result" id="pl-result" aria-live="polite">
          <div class="pl-result-card">
            <span class="pl-result-badge" id="pl-res-badge">Run Complete</span>
            <div>
              <div class="pl-result-title" id="pl-res-game">Heartbeat Sync</div>
              <div class="pl-result-score" id="pl-res-score">0</div>
            </div>
            <div class="pl-result-metrics">
              <div class="pl-rm-cell">
                <span class="pl-rm-val" id="pl-res-best">0</span>
                <span class="pl-rm-label">Best</span>
              </div>
              <div class="pl-rm-cell">
                <span class="pl-rm-val" id="pl-res-combo">×1</span>
                <span class="pl-rm-label">Max Combo</span>
              </div>
              <div class="pl-rm-cell">
                <span class="pl-rm-val" id="pl-res-extra">0</span>
                <span class="pl-rm-label" id="pl-res-extra-label">Hits</span>
              </div>
            </div>
            <div class="pl-result-actions">
              <button type="button" class="pl-btn pl-btn-primary" id="pl-res-retry">Play Again (R)</button>
              <button type="button" class="pl-btn" id="pl-res-hub">All Games</button>
            </div>
          </div>
        </section>
      `;

      document.body.appendChild(root);
      this.root = root;
      this.canvas = root.querySelector("#pl-canvas");
      this.ctx = this.canvas.getContext("2d");

      this.els = {
        badge: root.querySelector("#pl-mode-badge"),
        statStrip: root.querySelector("#pl-stat-strip"),
        hudScore: root.querySelector("#pl-hud-score"),
        hudCombo: root.querySelector("#pl-hud-combo"),
        hudExtraLabel: root.querySelector("#pl-hud-extra-label"),
        hudExtra: root.querySelector("#pl-hud-extra"),
        hudLives: root.querySelector("#pl-hud-lives"),
        hubBtn: root.querySelector("#pl-hub-btn"),
        muteBtn: root.querySelector("#pl-mute-btn"),
        themeBtn: root.querySelector("#pl-theme-btn"),
        closeBtn: root.querySelector("#pl-close-btn"),
        hub: root.querySelector("#pl-hub"),
        banner: root.querySelector("#pl-game-banner"),
        toast: root.querySelector("#pl-status-toast"),
        result: root.querySelector("#pl-result"),
        resBadge: root.querySelector("#pl-res-badge"),
        resGame: root.querySelector("#pl-res-game"),
        resScore: root.querySelector("#pl-res-score"),
        resBest: root.querySelector("#pl-res-best"),
        resCombo: root.querySelector("#pl-res-combo"),
        resExtra: root.querySelector("#pl-res-extra"),
        resExtraLabel: root.querySelector("#pl-res-extra-label"),
        resRetry: root.querySelector("#pl-res-retry"),
        resHub: root.querySelector("#pl-res-hub"),
      };

      // Wire controls
      this.els.closeBtn.addEventListener("click", () => this.close());
      this.els.hubBtn.addEventListener("click", () => this.showHub());
      this.els.resHub.addEventListener("click", () => this.showHub());
      this.els.resRetry.addEventListener("click", () => this.startGame(this.mode));
      this.els.muteBtn.addEventListener("click", () => this.updateMuteLabel(this.audio.toggleMute()));
      this.els.themeBtn.addEventListener("click", () => this.toggleTheme());
      this.updateMuteLabel(this.audio.muted);

      root.querySelectorAll("[data-pl-game]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.unlock();
          this.startGame(btn.getAttribute("data-pl-game"));
        });
      });

      // Canvas interactions
      this.canvas.addEventListener("pointermove", (e) => {
        this.pointer.x = e.clientX;
        this.pointer.y = e.clientY;
      });
      this.canvas.addEventListener("pointerdown", (e) => {
        if (e.button && e.button !== 0) return;
        this.audio.unlock();
        this.pointer.x = e.clientX;
        this.pointer.y = e.clientY;
        this.pointer.down = true;
        this.onCanvasPress(e.clientX, e.clientY);
      });
      window.addEventListener("pointerup", () => {
        this.pointer.down = false;
      });
    }

    updateMuteLabel(muted) {
      if (!this.els) return;
      this.els.muteBtn.textContent = muted ? "Muted" : "Sound";
    }

    toggleTheme() {
      this.theme = this.theme === "dark" ? "light" : "dark";
      this.root.setAttribute("data-pl-theme", this.theme);
      this.els.themeBtn.textContent = this.theme === "dark" ? "Light" : "Dark";
    }

    refreshBestBadges() {
      const scores = loadScores();
      this.root.querySelectorAll("[data-pl-best]").forEach((el) => {
        const id = el.getAttribute("data-pl-best");
        const val = Number(scores[id] || 0);
        el.innerHTML = val > 0 ? `Best: <strong>${val.toLocaleString()}</strong>` : `Best: <strong>—</strong>`;
      });
    }

    open(originX, originY) {
      this.theme = getInitialTheme();
      this.ensureMounted();
      this.root.setAttribute("data-pl-theme", this.theme);
      this.els.themeBtn.textContent = this.theme === "dark" ? "Light" : "Dark";
      this.root.style.setProperty("--pl-ox", `${originX}px`);
      this.root.style.setProperty("--pl-oy", `${originY}px`);

      spawnLaunchRings(originX, originY);
      this.audio.heartbeatOpen();

      // Pause background Lenis smooth scroll if present
      if (window.__lenis && typeof window.__lenis.stop === "function") {
        try { window.__lenis.stop(); this.prevLenisStopped = true; } catch (_) {}
      }

      document.body.style.overflow = "hidden";
      document.body.classList.add("is-pulse-lab-open");
      this.root.classList.remove("is-closing");
      this.root.offsetWidth; // flush reflow for crisp circle transition
      this.root.classList.add("is-open");
      this.isOpen = true;
      this.resize();
      this.showHub();

      window.addEventListener("keydown", this.boundKeyDown);
      window.addEventListener("keyup", this.boundKeyUp);
      window.addEventListener("resize", this.boundResize);

      this.lastTs = performance.now();
      if (this.raf) cancelAnimationFrame(this.raf);
      const tick = (now) => {
        if (!this.isOpen) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
        this.lastTs = now;
        this.update(dt, now);
        this.render(now);
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.running = false;
      if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
      window.removeEventListener("keydown", this.boundKeyDown);
      window.removeEventListener("keyup", this.boundKeyUp);
      window.removeEventListener("resize", this.boundResize);
      this.root.classList.remove("is-open", "is-overdrive", "is-slowmo", "is-damage");
      this.root.classList.add("is-closing");
      document.body.classList.remove("is-pulse-lab-open");
      document.body.style.overflow = "";
      if (this.prevLenisStopped && window.__lenis && typeof window.__lenis.start === "function") {
        try { window.__lenis.start(); } catch (_) {}
        this.prevLenisStopped = false;
      }
    }

    resize() {
      if (!this.canvas) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    showStatusToast(text, kind) {
      if (!this.els.toast) return;
      clearTimeout(this.statusToastTimer);
      this.els.toast.textContent = text;
      this.els.toast.className = `pl-status-toast is-show is-${kind}`;
      this.statusToastTimer = setTimeout(() => {
        this.els.toast.classList.remove("is-show");
      }, 1500);
    }

    showHub() {
      this.mode = "hub";
      this.running = false;
      this.state = null;
      this.particles = [];
      this.popups = [];
      this.root.classList.remove("is-overdrive", "is-slowmo", "is-damage");
      this.els.hub.classList.remove("is-hidden");
      this.els.result.classList.remove("is-open");
      this.els.statStrip.classList.add("is-hidden");
      this.els.hubBtn.classList.add("is-hidden");
      this.els.banner.classList.add("is-hidden");
      this.els.badge.textContent = "Arcade";
      this.refreshBestBadges();
    }

    startGame(id) {
      if (!GAME_META[id]) return;
      this.mode = id;
      this.running = true;
      this.particles = [];
      this.popups = [];
      this.ripples = [];
      this.shake = 0;
      this.damageFlash = 0;
      this.root.classList.remove("is-overdrive", "is-slowmo", "is-damage");
      this.els.hub.classList.add("is-hidden");
      this.els.result.classList.remove("is-open");
      this.els.statStrip.classList.remove("is-hidden");
      this.els.hubBtn.classList.remove("is-hidden");
      this.els.banner.textContent = GAME_META[id].hint;
      this.els.banner.classList.remove("is-hidden");
      this.els.badge.textContent = GAME_META[id].title;

      if (id === "sync") this.initSync();
      else if (id === "echo") this.initEcho();
      else if (id === "pilot") this.initPilot();
      this.updateHud();
    }

    endGame(score, maxCombo, extraVal, extraLabel) {
      this.running = false;
      this.audio.gameOver();
      const { isBest, best } = saveScore(this.mode, score);
      if (isBest && score > 0) {
        this.audio.fanfare();
        this.spawnBurst(this.w / 2, this.h / 2, 34, getPalette(this.theme).amber, 320);
        this.spawnBurst(this.w / 2, this.h / 2, 22, getPalette(this.theme).coral, 260);
      }
      this.els.resBadge.textContent = isBest && score > 0 ? "★ New Personal Best!" : "Signal Logged";
      this.els.resBadge.classList.toggle("is-new", isBest && score > 0);
      this.els.resGame.textContent = GAME_META[this.mode].title;
      this.els.resScore.textContent = score.toLocaleString();
      this.els.resBest.textContent = best.toLocaleString();
      this.els.resCombo.textContent = `×${maxCombo}`;
      this.els.resExtra.textContent = String(extraVal);
      this.els.resExtraLabel.textContent = extraLabel;
      this.els.banner.classList.add("is-hidden");
      this.els.result.classList.add("is-open");
      this.refreshBestBadges();
    }

    onKeyDown(e) {
      if (!this.isOpen) return;
      if (e.key === "Escape") {
        e.preventDefault();
        this.close();
        return;
      }
      if (e.key === "m" || e.key === "M") {
        this.updateMuteLabel(this.audio.toggleMute());
        return;
      }
      if (e.key === "1") { this.audio.unlock(); this.startGame("sync"); return; }
      if (e.key === "2") { this.audio.unlock(); this.startGame("echo"); return; }
      if (e.key === "3") { this.audio.unlock(); this.startGame("pilot"); return; }
      if (e.key === "r" || e.key === "R") {
        if (this.mode !== "hub") {
          this.audio.unlock();
          this.startGame(this.mode);
        }
        return;
      }
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        this.audio.unlock();
        if (this.mode === "sync" && this.running && !e.repeat) {
          this.triggerSyncHit();
        } else if (this.mode === "pilot" && this.running) {
          this.pointer.down = true;
        } else if (!this.running && this.mode !== "hub") {
          this.startGame(this.mode);
        }
      }
    }

    onKeyUp(e) {
      if (e.code === "Space" || e.key === " ") {
        this.pointer.down = false;
      }
    }

    onCanvasPress(x, y) {
      const pal = getPalette(this.theme);
      if (this.mode === "hub") {
        this.ripples.push({ x, y, r: 8, maxR: 150, alpha: 0.72, color: pal.amber });
        this.audio.tone(330 + (1 - y / this.h) * 320, 0.14, "sine", 0.055);
      } else if (this.mode === "sync" && this.running) {
        this.triggerSyncHit();
      } else if (this.mode === "echo" && this.running) {
        this.triggerEchoClick(x, y);
      }
    }

    spawnBurst(x, y, count, color, speed = 220) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = speed * (0.45 + Math.random() * 0.75);
        this.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2.2 + Math.random() * 3.4,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color,
        });
      }
    }

    addPopup(x, y, text, color) {
      this.popups.push({ x, y, text, color, life: 0.75, maxLife: 0.75 });
    }

    /* ==================== GAME 01: HEARTBEAT SYNC ==================== */
    initSync() {
      this.state = {
        score: 0,
        combo: 0,
        maxCombo: 1,
        hits: 0,
        misses: 0,
        lives: 3,
        bpm: 78,
        speed: 360,
        elapsed: 0,
        nextSpawn: 0.72,
        pulses: [
          { x: Math.round(this.w * 0.68), hit: false, verdict: null, golden: false, amp: 84 },
        ],
        gateFlash: 0,
        gateColor: getPalette(this.theme).amber,
        beatNumber: 0,
      };
      this.els.hudExtraLabel.textContent = "BPM";
    }

    triggerSyncHit() {
      const s = this.state;
      const gateX = Math.round(this.w * 0.28);
      const midY = this.h * 0.52;
      const pal = getPalette(this.theme);

      let bestPulse = null;
      let bestDist = Infinity;
      for (const p of s.pulses) {
        if (p.hit) continue;
        const d = Math.abs(p.x - gateX);
        if (d < bestDist) {
          bestDist = d;
          bestPulse = p;
        }
      }

      const perfectPx = Math.max(26, s.speed * 0.068);
      const goodPx = Math.max(58, s.speed * 0.14);

      if (bestPulse && bestDist <= perfectPx) {
        bestPulse.hit = true;
        bestPulse.verdict = "pure";
        s.combo++;
        s.hits++;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        const mult = Math.min(8, 1 + Math.floor(s.combo / 4));
        const gain = (bestPulse.golden ? 260 : 150) * mult;
        s.score += gain;
        s.gateFlash = 1;
        s.gateColor = pal.amber;
        this.shake = Math.min(8, 2.5 + mult * 0.6);
        this.ripples.push({ x: gateX, y: midY, r: 10, maxR: 135, alpha: 0.9, color: pal.amber });
        this.spawnBurst(gateX, midY - 40, bestPulse.golden ? 22 : 14, pal.amber, 250);
        this.addPopup(gateX, midY - 82, bestPulse.golden ? `FEVER +${gain}` : `PURE! +${gain}`, pal.amber);
        this.audio.perfect(s.combo);

        if (s.combo > 0 && s.combo % 5 === 0) {
          s.bpm = Math.min(168, s.bpm + 12);
          s.speed = Math.min(720, s.speed + 44);
          this.showStatusToast(`BPM SURGE · ${s.bpm}`, "overdrive");
          this.root.classList.add("is-overdrive");
        }
      } else if (bestPulse && bestDist <= goodPx) {
        bestPulse.hit = true;
        bestPulse.verdict = "good";
        s.combo++;
        s.hits++;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        const mult = Math.min(8, 1 + Math.floor(s.combo / 4));
        const gain = 75 * mult;
        s.score += gain;
        s.gateFlash = 0.7;
        s.gateColor = pal.sage;
        this.ripples.push({ x: gateX, y: midY, r: 10, maxR: 92, alpha: 0.65, color: pal.sage });
        this.spawnBurst(gateX, midY - 30, 8, pal.sage, 170);
        this.addPopup(gateX, midY - 72, `GOOD +${gain}`, pal.sage);
        this.audio.good();
      } else {
        this.syncMiss(gateX, midY - 40, "EARLY");
      }
      this.updateHud();
    }

    syncMiss(x, y, label = "MISS") {
      const s = this.state;
      const pal = getPalette(this.theme);
      s.combo = 0;
      s.misses++;
      s.lives--;
      s.gateFlash = 1;
      s.gateColor = pal.danger;
      this.damageFlash = 0.45;
      this.shake = 7;
      this.root.classList.remove("is-overdrive");
      this.spawnBurst(x, y, 10, pal.danger, 160);
      this.addPopup(x, y - 34, label, pal.danger);
      this.audio.miss();
      this.updateHud();
      if (s.lives <= 0) {
        this.endGame(s.score, s.maxCombo, s.hits, "Hits");
      }
    }

    updateSync(dt) {
      const s = this.state;
      const gateX = Math.round(this.w * 0.28);
      const midY = this.h * 0.52;
      s.elapsed += dt;
      s.gateFlash = Math.max(0, s.gateFlash - dt * 3.2);

      s.nextSpawn -= dt;
      if (s.nextSpawn <= 0) {
        s.beatNumber++;
        const golden = s.beatNumber % 6 === 0;
        s.pulses.push({
          x: this.w + 90,
          hit: false,
          verdict: null,
          golden,
          amp: golden ? 104 : 74 + Math.random() * 14,
        });
        const baseInterval = 60 / s.bpm;
        const doubleBeat = s.combo >= 8 && Math.random() < 0.24;
        s.nextSpawn = doubleBeat ? baseInterval * 0.52 : baseInterval * (0.92 + Math.random() * 0.16);
      }

      const missPx = Math.max(66, s.speed * 0.155);
      for (const p of s.pulses) {
        p.x -= s.speed * dt;
        if (!p.hit && p.x < gateX - missPx) {
          p.hit = true;
          p.verdict = "miss";
          this.syncMiss(gateX, midY - 40, "FLATLINE");
          if (!this.running) return;
        }
      }
      s.pulses = s.pulses.filter((p) => p.x > -180);
    }

    renderSync(ctx, pal, now) {
      const s = this.state;
      const gateX = Math.round(this.w * 0.28);
      const midY = this.h * 0.52;

      // Ambient horizontal center line
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(this.w, midY);
      ctx.stroke();

      // Golden Sync Gate corridor
      const gw = Math.max(54, s.speed * 0.13);
      ctx.fillStyle = s.gateFlash > 0.08 ? `rgba(229,169,92,${0.09 + s.gateFlash * 0.18})` : pal.gateBg;
      ctx.fillRect(gateX - gw / 2, midY - 145, gw, 290);

      // Gate crisp frame lines
      ctx.strokeStyle = s.gateFlash > 0.08 ? s.gateColor : pal.amber;
      ctx.lineWidth = 2.5 + s.gateFlash * 2;
      ctx.beginPath();
      ctx.moveTo(gateX, midY - 155);
      ctx.lineTo(gateX, midY + 155);
      ctx.stroke();

      // Gate corner caps
      ctx.fillStyle = pal.amber;
      ctx.beginPath();
      ctx.arc(gateX, midY - 155, 4.5, 0, Math.PI * 2);
      ctx.arc(gateX, midY + 155, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Continuous authentic P-Q-R-S-T EKG waveform
      const drawWave = (lineWidth, strokeStyle, alpha = 1) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        const step = 4;
        for (let x = 0; x <= this.w; x += step) {
          let dy = Math.sin(x * 0.015 + now * 0.0025) * 3;
          for (const p of s.pulses) {
            const dx = x - p.x;
            if (Math.abs(dx) < 88) {
              const scale = p.hit && p.verdict === "miss" ? 0.18 : 1;
              // P-wave, Q-dip, sharp R-peak, S-dip, soft T-wave
              dy += -12 * p.amp / 78 * scale * Math.exp(-Math.pow((dx + 44) / 13, 2));
              dy += 18 * p.amp / 78 * scale * Math.exp(-Math.pow((dx + 14) / 6.5, 2));
              dy += -p.amp * scale * Math.exp(-Math.pow(dx / 7.5, 2));
              dy += 28 * p.amp / 78 * scale * Math.exp(-Math.pow((dx - 14) / 7, 2));
              dy += -20 * p.amp / 78 * scale * Math.exp(-Math.pow((dx - 46) / 16, 2));
            }
          }
          if (x === 0) ctx.moveTo(x, midY + dy);
          else ctx.lineTo(x, midY + dy);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawWave(8, pal.amber, 0.14);
      drawWave(2.8, pal.coral, 0.96);

      // Peak target dots on unhit spikes
      for (const p of s.pulses) {
        if (p.hit) continue;
        ctx.save();
        ctx.fillStyle = p.golden ? pal.amber : pal.text;
        ctx.beginPath();
        ctx.arc(p.x, midY - p.amp, p.golden ? 8.5 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        if (p.golden) {
          ctx.strokeStyle = pal.amber;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(p.x, midY - p.amp, 14 + Math.sin(now * 0.012) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    /* ==================== GAME 02: ECHO RING ==================== */
    initEcho() {
      this.state = {
        score: 0,
        combo: 0,
        maxCombo: 1,
        ringsCleared: 0,
        lives: 3,
        spawnTimer: 0.55,
        elapsed: 0,
        nodes: [],
        lastNode: null,
        links: [],
        nextId: 1,
      };
      this.spawnEchoNode();
      this.els.hudExtraLabel.textContent = "Rings";
    }

    spawnEchoNode() {
      const s = this.state;
      const padX = Math.max(100, this.w * 0.12);
      const padTop = 128;
      const padBot = 98;
      let x = this.w / 2;
      let y = this.h / 2;
      for (let tries = 0; tries < 14; tries++) {
        const cx = padX + Math.random() * Math.max(120, this.w - padX * 2);
        const cy = padTop + Math.random() * Math.max(120, this.h - padTop - padBot);
        if (s.nodes.every((n) => Math.hypot(n.x - cx, n.y - cy) > 135)) {
          x = cx;
          y = cy;
          break;
        }
      }
      const speedScale = Math.min(1.8, 1 + s.elapsed * 0.018);
      const duration = 1.9 / speedScale;
      const pal = getPalette(this.theme);
      const colors = [pal.amber, pal.coral, pal.sage, pal.slate];
      s.nodes.push({
        id: s.nextId++,
        x, y,
        coreR: 26,
        startR: 96,
        t: 0,
        duration,
        color: colors[Math.floor(Math.random() * colors.length)],
        golden: s.nextId % 6 === 0,
      });
    }

    triggerEchoClick(x, y) {
      const s = this.state;
      const pal = getPalette(this.theme);
      let target = null;
      let bestDist = Infinity;

      for (const n of s.nodes) {
        const curR = n.startR + (n.coreR * 0.45 - n.startR) * (n.t / n.duration);
        const hitR = Math.max(n.coreR + 28, curR + 12);
        const d = Math.hypot(n.x - x, n.y - y);
        if (d <= hitR && d < bestDist) {
          bestDist = d;
          target = n;
        }
      }

      if (!target) {
        this.ripples.push({ x, y, r: 4, maxR: 42, alpha: 0.35, color: pal.muted });
        return;
      }

      const curR = target.startR + (target.coreR * 0.45 - target.startR) * (target.t / target.duration);
      const diff = Math.abs(curR - target.coreR);
      s.nodes = s.nodes.filter((n) => n.id !== target.id);

      if (diff <= 19) {
        s.combo++;
        s.ringsCleared++;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        const mult = Math.min(8, 1 + Math.floor(s.combo / 4));
        const gain = (target.golden ? 280 : 160) * mult;
        s.score += gain;
        this.ripples.push({ x: target.x, y: target.y, r: target.coreR, maxR: 132, alpha: 0.9, color: target.color });
        this.spawnBurst(target.x, target.y, target.golden ? 22 : 14, target.color, 240);
        this.addPopup(target.x, target.y - 34, `SYNC! +${gain}`, target.color);
        this.audio.perfect(s.combo);

        if (s.lastNode) {
          s.links.push({ x1: s.lastNode.x, y1: s.lastNode.y, x2: target.x, y2: target.y, life: 0.75, color: target.color });
        }
        s.lastNode = { x: target.x, y: target.y };

        if (s.combo === 4) {
          this.root.classList.add("is-overdrive");
          this.showStatusToast("HARMONIC OVERDRIVE", "overdrive");
        }
      } else if (diff <= 38) {
        s.combo++;
        s.ringsCleared++;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        const mult = Math.min(8, 1 + Math.floor(s.combo / 4));
        const gain = 80 * mult;
        s.score += gain;
        this.ripples.push({ x: target.x, y: target.y, r: target.coreR, maxR: 92, alpha: 0.65, color: pal.sage });
        this.spawnBurst(target.x, target.y, 9, pal.sage, 165);
        this.addPopup(target.x, target.y - 30, `GOOD +${gain}`, pal.sage);
        this.audio.good();
        s.lastNode = { x: target.x, y: target.y };
      } else {
        this.echoMiss(target.x, target.y, "TOO EARLY");
      }
      this.updateHud();
    }

    echoMiss(x, y, label = "MISSED") {
      const s = this.state;
      const pal = getPalette(this.theme);
      s.combo = 0;
      s.lives--;
      s.lastNode = null;
      this.damageFlash = 0.42;
      this.shake = 6;
      this.root.classList.remove("is-overdrive");
      this.spawnBurst(x, y, 10, pal.danger, 150);
      this.addPopup(x, y - 28, label, pal.danger);
      this.audio.miss();
      this.updateHud();
      if (s.lives <= 0) {
        this.endGame(s.score, s.maxCombo, s.ringsCleared, "Rings");
      }
    }

    updateEcho(dt) {
      const s = this.state;
      s.elapsed += dt;
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0 && s.nodes.length < 4) {
        this.spawnEchoNode();
        s.spawnTimer = clamp(1.18 - s.elapsed * 0.015, 0.56, 1.18);
      }

      const alive = [];
      for (const n of s.nodes) {
        n.t += dt;
        if (n.t >= n.duration) {
          this.echoMiss(n.x, n.y, "POPPED");
          if (!this.running) return;
        } else {
          alive.push(n);
        }
      }
      s.nodes = alive;
      s.links.forEach((l) => { l.life -= dt; });
      s.links = s.links.filter((l) => l.life > 0);
    }

    renderEcho(ctx, pal) {
      const s = this.state;

      // Constellation links during combos
      for (const l of s.links) {
        ctx.save();
        ctx.globalAlpha = clamp(l.life / 0.75, 0, 1) * 0.75;
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();
        ctx.restore();
      }

      for (const n of s.nodes) {
        const p = n.t / n.duration;
        const curR = n.startR + (n.coreR * 0.45 - n.startR) * p;
        const aligned = Math.abs(curR - n.coreR) <= 18;

        // Soft aura when aligned!
        if (aligned) {
          ctx.save();
          ctx.globalAlpha = 0.24;
          ctx.fillStyle = n.color;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.coreR + 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Core target ring
        ctx.strokeStyle = aligned ? pal.text : n.color;
        ctx.lineWidth = aligned ? 3.2 : 2.2;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.coreR, 0, Math.PI * 2);
        ctx.stroke();

        // Inner pulsing center dot
        ctx.fillStyle = n.golden ? pal.amber : n.color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.golden ? 10 : 7, 0, Math.PI * 2);
        ctx.fill();

        // Shrinking sonar ring
        ctx.save();
        ctx.strokeStyle = aligned ? pal.amber : n.color;
        ctx.lineWidth = aligned ? 3.5 : 2;
        ctx.globalAlpha = clamp(0.25 + p * 0.85, 0, 1);
        ctx.beginPath();
        ctx.arc(n.x, n.y, Math.max(4, curR), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    /* ==================== GAME 03: FLATLINE DODGER ==================== */
    initPilot() {
      this.state = {
        score: 0,
        combo: 0,
        maxCombo: 1,
        gatesPassed: 0,
        lives: 3,
        playerY: this.h * 0.5,
        vy: 0,
        speed: 290,
        spawnTimer: 0.75,
        slowMo: 0,
        invuln: 0,
        trail: [],
        gates: [],
        sparks: [],
      };
      this.els.hudExtraLabel.textContent = "Gates";
    }

    updatePilot(dt) {
      const s = this.state;
      const pal = getPalette(this.theme);
      const px = Math.round(this.w * 0.24);
      const timeScale = s.slowMo > 0 ? 0.55 : 1;

      if (s.slowMo > 0) {
        s.slowMo -= dt;
        if (s.slowMo <= 0) this.root.classList.remove("is-slowmo");
      }
      if (s.invuln > 0) s.invuln -= dt;

      // Smooth wave physics: hold to pulse UP, release to glide DOWN
      const accel = this.pointer.down ? -1560 : 1240;
      s.vy += accel * dt;
      s.vy *= Math.pow(0.22, dt);
      s.vy = clamp(s.vy, -560, 560);
      s.playerY += s.vy * dt;

      const minY = 78;
      const maxY = this.h - 46;
      if (s.playerY < minY) { s.playerY = minY; s.vy = Math.max(0, s.vy); }
      if (s.playerY > maxY) { s.playerY = maxY; s.vy = Math.min(0, s.vy); }

      // Scrolling trail
      const worldDx = s.speed * timeScale * dt;
      s.trail.forEach((pt) => { pt.x -= worldDx; });
      s.trail.push({ x: px, y: s.playerY });
      s.trail = s.trail.filter((pt) => pt.x > -40);

      // Slowly ramp score & speed
      s.score += Math.round(28 * dt * timeScale);
      s.speed = Math.min(540, s.speed + 9 * dt);

      // Spawn Threshold Gates + optional Sparks & Calm Pills
      s.spawnTimer -= dt * timeScale;
      if (s.spawnTimer <= 0) {
        const gap = Math.max(158, 224 - s.gatesPassed * 2.5);
        const safeTop = 104 + gap / 2;
        const safeBot = this.h - 76 - gap / 2;
        const centerY = safeTop + Math.random() * Math.max(40, safeBot - safeTop);
        const gx = this.w + 90;
        s.gates.push({ x: gx, centerY, gap, w: 30, passed: false, hit: false });

        if (Math.random() < 0.72) {
          const isCalm = Math.random() < 0.2;
          s.sparks.push({
            x: gx + 150,
            y: clamp(centerY + (Math.random() - 0.5) * 140, 120, this.h - 100),
            kind: isCalm ? "calm" : "spark",
            collected: false,
          });
        }
        s.spawnTimer = clamp(1.52 - s.gatesPassed * 0.014, 0.92, 1.52);
      }

      // Move & collide gates
      for (const g of s.gates) {
        g.x -= worldDx;
        const insideX = px + 9 > g.x && px - 9 < g.x + g.w;
        const inGap = s.playerY > g.centerY - g.gap / 2 + 8 && s.playerY < g.centerY + g.gap / 2 - 8;

        if (insideX && !inGap && s.invuln <= 0 && !g.hit) {
          g.hit = true;
          s.lives--;
          s.combo = 0;
          s.invuln = 1.15;
          this.damageFlash = 0.45;
          this.shake = 8;
          this.spawnBurst(px, s.playerY, 14, pal.danger, 220);
          this.addPopup(px, s.playerY - 28, "CLIPPED", pal.danger);
          this.audio.miss();
          this.updateHud();
          if (s.lives <= 0) {
            this.endGame(s.score, s.maxCombo, s.gatesPassed, "Gates");
            return;
          }
        }

        if (!g.passed && g.x + g.w < px - 10) {
          g.passed = true;
          s.gatesPassed++;
          const sweet = Math.abs(s.playerY - g.centerY) <= g.gap * 0.24;
          s.combo++;
          s.maxCombo = Math.max(s.maxCombo, s.combo);
          const bonus = sweet ? 180 : 90;
          s.score += bonus;
          if (sweet) {
            this.ripples.push({ x: px, y: s.playerY, r: 8, maxR: 84, alpha: 0.72, color: pal.amber });
            this.addPopup(px, s.playerY - 26, `SWEET +${bonus}`, pal.amber);
            this.audio.perfect(s.combo);
          } else {
            this.audio.good();
          }
        }
      }
      s.gates = s.gates.filter((g) => g.x > -100);

      // Collect sparks / calm pills
      for (const sp of s.sparks) {
        sp.x -= worldDx;
        if (!sp.collected && Math.hypot(sp.x - px, sp.y - s.playerY) < 28) {
          sp.collected = true;
          if (sp.kind === "calm") {
            s.slowMo = 4.2;
            s.score += 120;
            this.root.classList.add("is-slowmo");
            this.showStatusToast("CALM PULSE · SLOW-MO", "slowmo");
            this.spawnBurst(sp.x, sp.y, 16, pal.sage, 200);
            this.addPopup(sp.x, sp.y - 24, "SLOW-MO", pal.sage);
            this.audio.slowmo();
          } else {
            s.score += 100;
            this.spawnBurst(sp.x, sp.y, 10, pal.amber, 160);
            this.addPopup(sp.x, sp.y - 22, "+100", pal.amber);
            this.audio.spark();
          }
        }
      }
      s.sparks = s.sparks.filter((sp) => !sp.collected && sp.x > -60);
      this.updateHud();
    }

    renderPilot(ctx, pal, now) {
      const s = this.state;
      const px = Math.round(this.w * 0.24);

      // Threshold Gates
      for (const g of s.gates) {
        const topH = g.centerY - g.gap / 2;
        const botY = g.centerY + g.gap / 2;
        ctx.fillStyle = pal.gateWall;
        ctx.beginPath();
        ctx.roundRect(g.x, -6, g.w, Math.max(0, topH + 6), 8);
        ctx.roundRect(g.x, botY, g.w, Math.max(0, this.h - botY + 6), 8);
        ctx.fill();

        // Crisp accent lip on gate ends
        ctx.fillStyle = g.passed ? pal.sage : pal.coral;
        ctx.fillRect(g.x - 2, topH - 4, g.w + 4, 4);
        ctx.fillRect(g.x - 2, botY, g.w + 4, 4);

        // Subtle golden sweet-spot guide line
        ctx.save();
        ctx.strokeStyle = pal.amber;
        ctx.globalAlpha = 0.28;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(g.x + g.w / 2, g.centerY - g.gap * 0.22);
        ctx.lineTo(g.x + g.w / 2, g.centerY + g.gap * 0.22);
        ctx.stroke();
        ctx.restore();
      }

      // Sparks & Calm Pills
      for (const sp of s.sparks) {
        const bob = Math.sin(now * 0.006 + sp.x * 0.05) * 4;
        ctx.save();
        if (sp.kind === "calm") {
          ctx.strokeStyle = pal.sage;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y + bob, 11 + Math.sin(now * 0.01) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = pal.sage;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y + bob, 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = pal.amber;
          ctx.translate(sp.x, sp.y + bob);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-6, -6, 12, 12);
        }
        ctx.restore();
      }

      // Live Phosphor Trail
      if (s.trail.length > 2) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = s.slowMo > 0 ? pal.sage : pal.amber;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 9;
        ctx.beginPath();
        s.trail.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        ctx.globalAlpha = 0.96;
        ctx.strokeStyle = s.slowMo > 0 ? pal.sage : pal.coral;
        ctx.lineWidth = 3;
        ctx.beginPath();
        s.trail.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.restore();
      }

      // Player EKG Pen Head
      ctx.save();
      if (s.invuln > 0 && Math.floor(now / 90) % 2 === 0) ctx.globalAlpha = 0.4;
      ctx.fillStyle = pal.text;
      ctx.beginPath();
      ctx.arc(px, s.playerY, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = s.slowMo > 0 ? pal.sage : pal.amber;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, s.playerY, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    /* ==================== SHARED LOOP ==================== */
    updateHud() {
      if (!this.state || !this.els) return;
      const s = this.state;
      this.els.hudScore.textContent = s.score.toLocaleString();
      this.els.hudCombo.textContent = `×${Math.max(1, s.combo)}`;
      if (this.mode === "sync") this.els.hudExtra.textContent = String(s.bpm);
      else if (this.mode === "echo") this.els.hudExtra.textContent = String(s.ringsCleared);
      else if (this.mode === "pilot") this.els.hudExtra.textContent = String(s.gatesPassed);

      const hearts = this.els.hudLives.querySelectorAll(".pl-heart");
      hearts.forEach((h, idx) => h.classList.toggle("is-lost", idx >= s.lives));
    }

    update(dt, now) {
      this.ambientPhase += dt;
      this.shake = Math.max(0, this.shake - dt * 28);
      if (this.damageFlash > 0) {
        this.damageFlash -= dt;
        this.root.classList.toggle("is-damage", this.damageFlash > 0);
      }

      if (this.running) {
        if (this.mode === "sync") this.updateSync(dt);
        else if (this.mode === "echo") this.updateEcho(dt);
        else if (this.mode === "pilot") this.updatePilot(dt);
      }

      // Shared ripples, particles, floating score popups
      this.ripples.forEach((r) => {
        r.r += (r.maxR - r.r) * Math.min(1, dt * 7);
        r.alpha -= dt * 1.45;
      });
      this.ripples = this.ripples.filter((r) => r.alpha > 0.02);

      this.particles.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
        p.life -= dt;
      });
      this.particles = this.particles.filter((p) => p.life > 0);

      this.popups.forEach((pp) => {
        pp.y -= 36 * dt;
        pp.life -= dt;
      });
      this.popups = this.popups.filter((pp) => pp.life > 0);
    }

    renderHubWave(ctx, pal, now) {
      // Gentle living EKG oscilloscope behind the 3 game cards
      const midY = this.h * 0.5;
      const mouseInfluence = clamp((this.pointer.y - midY) / (this.h * 0.5), -1, 1);

      ctx.save();
      ctx.strokeStyle = pal.amber;
      ctx.globalAlpha = this.theme === "light" ? 0.24 : 0.22;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const beatX = ((now * 0.24) % (this.w + 260)) - 130;
      for (let x = 0; x <= this.w; x += 6) {
        const distToCursor = Math.exp(-Math.pow((x - this.pointer.x) / 140, 2));
        const dx = x - beatX;
        let y = Math.sin(x * 0.011 + now * 0.002) * 14 + mouseInfluence * distToCursor * 34;
        if (Math.abs(dx) < 82) {
          y += -68 * Math.exp(-Math.pow(dx / 9, 2)) + 26 * Math.exp(-Math.pow((dx - 16) / 8, 2));
        }
        if (x === 0) ctx.moveTo(x, midY + y);
        else ctx.lineTo(x, midY + y);
      }
      ctx.stroke();
      ctx.restore();
    }

    render(now) {
      const ctx = this.ctx;
      const pal = getPalette(this.theme);
      ctx.clearRect(0, 0, this.w, this.h);

      ctx.save();
      if (this.shake > 0.2) {
        const sx = (Math.random() - 0.5) * this.shake * 2;
        const sy = (Math.random() - 0.5) * this.shake * 2;
        ctx.translate(sx, sy);
      }

      if (this.mode === "hub") this.renderHubWave(ctx, pal, now);
      else if (this.mode === "sync" && this.state) this.renderSync(ctx, pal, now);
      else if (this.mode === "echo" && this.state) this.renderEcho(ctx, pal);
      else if (this.mode === "pilot" && this.state) this.renderPilot(ctx, pal, now);

      // Shared ripples
      for (const r of this.ripples) {
        ctx.save();
        ctx.globalAlpha = clamp(r.alpha, 0, 1);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Shared particles
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Shared floating verdicts
      for (const pp of this.popups) {
        const a = clamp(pp.life / pp.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = pp.color;
        ctx.font = '400 16px "Unibody 8", "Unibody 8 Regular", monospace';
        ctx.textAlign = "center";
        ctx.fillText(pp.text, pp.x, pp.y);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  /* ==================== WIRE LOGO CLICK ON ALL PAGES ==================== */
  const lab = new PulseLab();
  window.PulseLab = lab;

  function attachLogos() {
    LOGO_SELECTORS.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (el.dataset.plWired === "1") return;
        el.dataset.plWired = "1";
        el.setAttribute("title", "PulseTrack — Click to launch Pulse Lab");
        el.addEventListener(
          "click",
          (e) => {
            e.preventDefault();
            e.stopPropagation();
            const r = el.getBoundingClientRect();
            const ox = e.clientX || r.left + r.width / 2;
            const oy = e.clientY || r.top + r.height / 2;
            lab.open(ox, oy);
          },
          true
        );
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", attachLogos, { once: true });
  } else {
    attachLogos();
  }
})();
