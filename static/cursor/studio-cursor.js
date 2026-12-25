/*
  PulseTrack v4.0 — Atelier Ink & Drafting Studio Cursor Engine
  Single zero-dependency engine shared by /login, /, and /developer.
  - Pixel-zero inner nib + spring-damped drafting reticle with velocity stretch
  - 4-corner bracket lock, surgical crosshair, editorial serif I-beam, grab arrows
  - DPR-capped Canvas2D calligraphic ink ribbon, watercolor brush dabs & click ripples
  - Auto-sleeping rAF loop (zero idle CPU, pauses cleanly on blur / Pulse Lab)
  - Preserves & upgrades the exact tip-anchored Painter's Brush with live pigment sync
*/
(function () {
  const DESK_ICONS = {
    pen: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/></svg>`,
    notebook: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
    laptop: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.8"/><line x1="21" y1="21" x2="16.3" y2="16.3"/></svg>`,
  };

  const DEFAULT_SELECTORS = {
    text: "input[type='text'], input[type='number'], input[type='date'], input[type='time'], input[type='search'], input[type='email'], input[type='password'], textarea, select",
    precision: ".hm-cell, .progress-track",
    grab: "#hdr-avatar, .notif-row-front",
    magnet: "[data-magnetic], .rail-node, a, button, summary, label[for], [role='tab'], [role='button'], .profile-pill, .day-pill, .chapter-tag, .date-pill",
    brush: "#greeting-heading",
  };

  class StudioCursor {
    constructor(options = {}) {
      this.options = {
        mode: options.mode || "dashboard",
        manager: options.manager || null,
      };
      this.fine =
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      this.prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.enabled = this.fine && !this.prefersReduced;

      this.state = "default";
      this.lockedState = null;
      this.theme = "dark";
      this.visible = false;
      this.pressed = false;
      this.grabbing = false;
      this.destroyed = false;

      // Pointer & spring physics state
      this.tx = -200;
      this.ty = -200;
      this.rx = -200;
      this.ry = -200;
      this.rvx = 0;
      this.rvy = 0;
      this.lastTx = -200;
      this.lastTy = -200;
      this.brushTilt = 0;
      this.brushScale = 1;
      this.lastMoveTs = 0;

      // Canvas trail & ripples
      this.trail = [];
      this.dabs = [];
      this.ripples = [];
      this.rafId = null;
      this.w = 0;
      this.h = 0;
      this.palette = {};
      this.magneticResetFns = [];
    }

    init() {
      if (!this.enabled || this.destroyed || this.root) return this;
      this._buildMarkup();
      this._resizeCanvas();
      this._refreshPalette();
      this._bindEvents();
      this._bindMagneticElements();
      document.body.classList.add("pt-has-studio-cursor");
      return this;
    }

    _buildMarkup() {
      const existing = document.getElementById("pt-studio-cursor");
      if (existing) existing.remove();

      const root = document.createElement("div");
      root.id = "pt-studio-cursor";
      root.className = "pt-studio-cursor";
      root.setAttribute("aria-hidden", "true");
      root.dataset.state = "default";
      root.innerHTML = `
        <canvas class="pt-sc-canvas" aria-hidden="true"></canvas>
        <div class="pt-sc-reticle">
          <span class="pt-sc-ring"></span>
          <span class="pt-sc-tick pt-sc-tick-n"></span>
          <span class="pt-sc-tick pt-sc-tick-s"></span>
          <span class="pt-sc-tick pt-sc-tick-w"></span>
          <span class="pt-sc-tick pt-sc-tick-e"></span>
          <span class="pt-sc-bracket pt-sc-bracket-tl"></span>
          <span class="pt-sc-bracket pt-sc-bracket-tr"></span>
          <span class="pt-sc-bracket pt-sc-bracket-bl"></span>
          <span class="pt-sc-bracket pt-sc-bracket-br"></span>
          <span class="pt-sc-arrows" aria-hidden="true">
            <svg viewBox="0 0 10 10" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="6.5 2 3 5 6.5 8"/></svg>
            <svg viewBox="0 0 10 10" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="3.5 2 7 5 3.5 8"/></svg>
          </span>
          <span class="pt-sc-icon"></span>
        </div>
        <div class="pt-sc-nib"></div>
        <div class="pt-sc-ibeam"><span class="pt-sc-ibeam-stem"></span></div>
        <svg class="pt-sc-brush" viewBox="-2 -2 64 64" width="64" height="64" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="pt-sc-ferrule-grad" x1="11" y1="18" x2="22" y2="11" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="var(--sc-ferrule-b)"/>
              <stop offset="48%" stop-color="var(--sc-ferrule-a)"/>
              <stop offset="100%" stop-color="var(--sc-ferrule-b)"/>
            </linearGradient>
            <linearGradient id="pt-sc-handle-grad" x1="20" y1="26" x2="32" y2="18" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="var(--sc-handle-b)"/>
              <stop offset="42%" stop-color="var(--sc-handle-a)"/>
              <stop offset="100%" stop-color="var(--sc-handle-b)"/>
            </linearGradient>
          </defs>
          <!-- Sable bristle belly (tip strictly anchored at exact 0,0) -->
          <path d="M0,0 C3.2,1.6 10.6,5.8 14.2,10.2 C15.2,11.4 15.2,13.6 14,14.8 C12.8,16 10.6,15.8 9.4,14.6 C5.4,10.6 1.5,3.4 0,0 Z"
                fill="var(--pt-brush-pigment, var(--sc-accent))"
                stroke="var(--sc-ink)" stroke-width="1.15" stroke-linejoin="round"/>
          <!-- Dark ink shadow along bristle base & crisp individual hair fibers -->
          <path d="M1.2,1.4 C4.6,4.2 8.2,8.4 11.4,13.6" stroke="var(--sc-ink)" stroke-opacity="0.34" stroke-width="0.9" stroke-linecap="round"/>
          <path d="M2.2,1.2 C6.2,3.8 9.8,7.2 13.6,11.8" stroke="#FFFFFF" stroke-opacity="0.42" stroke-width="0.85" stroke-linecap="round"/>
          <path d="M0.6,0.9 C4.8,3.4 8.8,7.5 12.6,12.8" stroke="var(--sc-ink)" stroke-opacity="0.22" stroke-width="0.7" stroke-linecap="round"/>
          <!-- Wet pigment glint right at the sable tip -->
          <circle cx="1.6" cy="1.6" r="1.1" fill="#FFFFFF" fill-opacity="0.65"/>
          <!-- Brushed brass/champagne ferrule -->
          <path d="M10.4,15.6 L15.6,10.4 L22.4,17.2 L17.2,22.4 Z"
                fill="url(#pt-sc-ferrule-grad)" stroke="var(--sc-ink)" stroke-width="1.05" stroke-linejoin="round"/>
          <line x1="12.1" y1="17.3" x2="17.3" y2="12.1" stroke="var(--sc-ink)" stroke-opacity="0.38" stroke-width="0.85"/>
          <line x1="15.3" y1="20.5" x2="20.5" y2="15.3" stroke="var(--sc-ink)" stroke-opacity="0.38" stroke-width="0.85"/>
          <!-- Turned walnut/espresso tapered wooden handle -->
          <path d="M17.6,22 L22,17.6 L53.4,48.6 C55.6,50.8 55.2,54 53.2,55.2 C51.4,56.2 48.6,55.6 46.8,53.6 Z"
                fill="url(#pt-sc-handle-grad)" stroke="var(--sc-ink)" stroke-width="1.05" stroke-linejoin="round"/>
          <!-- Subtle lacquer highlight along the handle shaft -->
          <path d="M22.6,20.2 L50.4,48.2" stroke="#FFFFFF" stroke-opacity="0.26" stroke-width="1.1" stroke-linecap="round"/>
          <!-- Brass cap finial at butt of brush -->
          <path d="M47.4,52.8 L52.6,47.6 C54.8,49.8 54.6,53.2 52.8,54.4 C51.2,55.4 48.9,54.6 47.4,52.8 Z"
                fill="url(#pt-sc-ferrule-grad)" stroke="var(--sc-ink)" stroke-opacity="0.5" stroke-width="0.7"/>
        </svg>
      `;
      document.body.appendChild(root);

      this.root = root;
      this.canvas = root.querySelector(".pt-sc-canvas");
      this.ctx = this.canvas.getContext("2d");
      this.reticle = root.querySelector(".pt-sc-reticle");
      this.iconEl = root.querySelector(".pt-sc-icon");
      this.nib = root.querySelector(".pt-sc-nib");
      this.ibeam = root.querySelector(".pt-sc-ibeam");
      this.brush = root.querySelector(".pt-sc-brush");

      this._syncInitialTheme();
    }

    _syncInitialTheme() {
      const docTheme = document.documentElement.getAttribute("data-theme");
      const activeMode = document.body.getAttribute("data-active-mode");
      const mode = activeMode || docTheme || "dark";
      this.setTheme(mode);
    }

    _refreshPalette() {
      if (!this.root) return;
      const cs = getComputedStyle(this.root);
      this.palette = {
        accent: cs.getPropertyValue("--sc-accent").trim() || "#C47F5E",
        trail: cs.getPropertyValue("--sc-trail").trim() || "rgba(196,127,94,0.34)",
        trailAlt: cs.getPropertyValue("--sc-trail-alt").trim() || "rgba(94,135,108,0.28)",
        ripple: cs.getPropertyValue("--sc-ripple").trim() || "rgba(196,127,94,0.5)",
        sage: cs.getPropertyValue("--sc-sage").trim() || "#5E876C",
      };
    }

    _getActiveBrushPigment() {
      const raw = getComputedStyle(document.documentElement)
        .getPropertyValue("--pt-brush-pigment")
        .trim();
      return raw || this.palette.accent || "#E5A95C";
    }

    _resizeCanvas() {
      if (!this.canvas || !this.ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _bindEvents() {
      this._onResize = () => this._resizeCanvas();

      this._onPointerMove = (e) => {
        if (this.destroyed || this._isSuspended()) return;
        const prevX = this.lastTx < -100 ? e.clientX : this.lastTx;
        const prevY = this.lastTy < -100 ? e.clientY : this.lastTy;
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        const dist = Math.hypot(dx, dy);

        this.tx = this.lastTx = e.clientX;
        this.ty = this.lastTy = e.clientY;
        this.lastMoveTs = performance.now();

        if (!this.visible) {
          this.visible = true;
          this.rx = this.tx;
          this.ry = this.ty;
          this.rvx = 0;
          this.rvy = 0;
          this.trail.length = 0;
          this.root.classList.add("is-visible");
        }

        if (this.options.manager) {
          this.options.manager.updatePointer(e.clientX, e.clientY, dx, dy, true);
        }

        this._resolvePointerState(e.clientX, e.clientY);

        if (dist > 1.2) {
          if (this.state === "brush") {
            const pigment = this._getActiveBrushPigment();
            this._pushTrailPoint(this.tx, this.ty, pigment, Math.min(7.5, 2.2 + dist * 0.14), true);
            if (dist > 4 && Math.random() < 0.35) {
              this.dabs.push({
                x: this.tx + (Math.random() - 0.5) * 6,
                y: this.ty + (Math.random() - 0.5) * 6,
                vx: dx * 0.05 + (Math.random() - 0.5) * 0.6,
                vy: dy * 0.05 + (Math.random() - 0.5) * 0.6,
                r: 1.4 + Math.random() * 2.4,
                alpha: 0.52,
                color: pigment,
              });
            }
          } else if (this.state !== "text") {
            const strokeColor =
              this.state === "precision" ? this.palette.sage : this.palette.trail;
            this._pushTrailPoint(this.tx, this.ty, strokeColor, Math.min(3.4, 1.4 + dist * 0.045), false);
          }
          // Subtle velocity-driven brush handle tilt anchored strictly at (0,0) bristle tip!
          const targetTilt = Math.max(-18, Math.min(18, dx * 0.62 - dy * 0.25));
          this.brushTilt += (targetTilt - this.brushTilt) * 0.35;
        }

        this._wakeLoop();
      };

      this._onPointerDown = (e) => {
        if (this.destroyed || this._isSuspended()) return;
        this.pressed = true;
        this.brushScale = 0.92;
        this.root.classList.add("is-pressed");

        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (target && target.closest && target.closest(DEFAULT_SELECTORS.grab)) {
          this.grabbing = true;
          this.setState("grabbing", false);
        }

        if (this.state === "brush") {
          const pigment = this._getActiveBrushPigment();
          this.ripples.push({ x: e.clientX, y: e.clientY, r: 3, maxR: 28, alpha: 0.55, color: pigment, filled: true });
        } else if (this.state !== "text") {
          const rippleColor =
            this.state === "precision" ? this.palette.sage : this.palette.ripple;
          this.ripples.push({ x: e.clientX, y: e.clientY, r: 4, maxR: 32, alpha: 0.58, color: rippleColor, filled: false });
        }
        this._wakeLoop();
      };

      this._onPointerUp = () => {
        if (this.destroyed) return;
        this.pressed = false;
        this.grabbing = false;
        this.brushScale = 1;
        this.root.classList.remove("is-pressed");
        if (this.visible) {
          this._resolvePointerState(this.lastTx, this.lastTy);
          this._wakeLoop();
        }
      };

      this._onLeave = () => {
        this.visible = false;
        this.grabbing = false;
        this.root.classList.remove("is-visible", "is-pressed");
        if (this.options.manager) {
          this.options.manager.updatePointer(-999, -999, 0, 0, false);
        }
      };

      this._onBlur = () => {
        this.visible = false;
        this.pressed = false;
        this.grabbing = false;
        this.root.classList.remove("is-visible", "is-pressed");
      };

      this._onScroll = () => {
        if (this.visible && !this._isSuspended()) {
          this._resolvePointerState(this.lastTx, this.lastTy);
          this._wakeLoop();
        }
      };

      this._onVisibility = () => {
        if (document.hidden) {
          this._sleepLoop();
        } else if (this.visible) {
          this._wakeLoop();
        }
      };

      this._onThemeChange = (e) => {
        const mode = e && e.detail && e.detail.theme;
        if (mode) this.setTheme(mode);
      };

      this._themeObserver = new MutationObserver(() => {
        if (document.body.classList.contains("is-pulse-lab-open")) {
          this._sleepLoop();
          this.trail.length = 0;
          this.dabs.length = 0;
          this.ripples.length = 0;
          if (this.ctx) this.ctx.clearRect(0, 0, this.w, this.h);
          return;
        }
        this._syncInitialTheme();
      });
      this._themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
      this._themeObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ["data-active-mode", "class"],
      });

      window.addEventListener("resize", this._onResize, { passive: true });
      document.addEventListener("pointermove", this._onPointerMove, { passive: true });
      document.addEventListener("pointerdown", this._onPointerDown, { passive: true });
      document.addEventListener("pointerup", this._onPointerUp, { passive: true });
      document.addEventListener("pointercancel", this._onPointerUp, { passive: true });
      document.addEventListener("mouseleave", this._onLeave);
      window.addEventListener("blur", this._onBlur);
      window.addEventListener("scroll", this._onScroll, { passive: true });
      document.addEventListener("visibilitychange", this._onVisibility);
      window.addEventListener("pulsetrack:themechange", this._onThemeChange);
    }

    _bindMagneticElements() {
      document.querySelectorAll("[data-magnetic]").forEach((el) => {
        if (el.dataset.scMagnetBound === "1") return;
        el.dataset.scMagnetBound = "1";
        const onMove = (e) => {
          const r = el.getBoundingClientRect();
          const mx = (e.clientX - (r.left + r.width / 2)) * 0.18;
          const my = (e.clientY - (r.top + r.height / 2)) * 0.18;
          el.style.transform = `translate3d(${mx.toFixed(1)}px, ${my.toFixed(1)}px, 0)`;
        };
        const onLeave = () => {
          el.style.transform = "";
        };
        el.addEventListener("pointermove", onMove, { passive: true });
        el.addEventListener("pointerleave", onLeave);
        this.magneticResetFns.push(() => {
          el.removeEventListener("pointermove", onMove);
          el.removeEventListener("pointerleave", onLeave);
        });
      });
    }

    _isSuspended() {
      return document.hidden || document.body.classList.contains("is-pulse-lab-open");
    }

    _pushTrailPoint(x, y, color, width, isBrush) {
      this.trail.push({ x, y, life: 1, color, width, isBrush });
      const maxLen = isBrush ? 18 : 14;
      if (this.trail.length > maxLen) {
        this.trail.shift();
      }
    }

    _resolvePointerState(x, y) {
      if (this.grabbing) {
        this.setState("grabbing", false);
        return;
      }

      // Painter's Brush takes top priority whenever active on #greeting-heading!
      const brushAttrActive = document.documentElement.getAttribute("data-pt-brush") === "1";
      const el = document.elementFromPoint(x, y);
      if (brushAttrActive || (el && el.closest && el.closest(DEFAULT_SELECTORS.brush))) {
        this.setState("brush", false);
        return;
      }

      // Respect explicit desk object lock from InteractionManager on /login
      if (this.options.manager && this.options.manager.hoveredObject && this.lockedState) {
        this.setState(this.lockedState, true);
        return;
      }

      if (!el || !el.closest) {
        this.setState("default", false);
        return;
      }
      if (el.closest(DEFAULT_SELECTORS.text)) {
        this.setState("text", false);
      } else if (el.closest(DEFAULT_SELECTORS.grab)) {
        this.setState("grab", false);
      } else if (el.closest(DEFAULT_SELECTORS.precision)) {
        this.setState("precision", false);
      } else if (el.closest("[data-desk-obj]")) {
        // Handled by InteractionManager on /login
        if (this.lockedState) this.setState(this.lockedState, true);
      } else if (el.closest(DEFAULT_SELECTORS.magnet)) {
        this.setState("magnet", false);
      } else {
        this.setState("default", false);
      }
    }

    setState(state = "default", fromManager = false) {
      if (!this.enabled || !this.root) return;
      const next = state || "default";
      if (fromManager) {
        this.lockedState = next === "default" ? null : next;
      }
      if (this.state === next) return;
      this.state = next;
      this.root.dataset.state = next;

      if (this.iconEl) {
        this.iconEl.innerHTML = DESK_ICONS[next] || "";
      }
      this._wakeLoop();
    }

    setTheme(mode) {
      this.theme = mode === "dark" ? "dark" : "light";
      if (this.root) {
        this.root.classList.toggle("is-on-dark", this.theme === "dark");
        this._refreshPalette();
      }
    }

    _wakeLoop() {
      if (this.rafId !== null || this.destroyed || this._isSuspended()) return;
      this.rafId = requestAnimationFrame(() => this._frame());
    }

    _sleepLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _frame() {
      this.rafId = null;
      if (this.destroyed || this._isSuspended()) return;

      // Critically-damped spring follow for the outer reticle
      const stiffness = this.pressed ? 0.34 : 0.22;
      const damping = 0.68;
      const ax = (this.tx - this.rx) * stiffness;
      const ay = (this.ty - this.ry) * stiffness;
      this.rvx = (this.rvx + ax) * damping;
      this.rvy = (this.rvy + ay) * damping;
      this.rx += this.rvx;
      this.ry += this.rvy;

      const dx = this.tx - this.rx;
      const dy = this.ty - this.ry;
      const lag = Math.hypot(dx, dy);
      const speed = Math.min(26, lag);
      const isStretchable = this.state === "default";
      const stretchX = isStretchable ? 1 + speed * 0.015 : 1;
      const stretchY = isStretchable ? Math.max(0.82, 1 - speed * 0.01) : 1;
      const angle = isStretchable && speed > 1.2 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0;

      // 1. Pixel-zero nib
      if (this.nib) {
        this.nib.style.transform = `translate3d(${this.tx.toFixed(1)}px, ${this.ty.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }

      // 2. Editorial serif I-beam
      if (this.ibeam) {
        this.ibeam.style.transform = `translate3d(${this.tx.toFixed(1)}px, ${this.ty.toFixed(1)}px, 0)`;
      }

      // 3. Spring-damped drafting reticle
      if (this.reticle) {
        this.reticle.style.transform = `translate3d(${this.rx.toFixed(1)}px, ${this.ry.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${angle.toFixed(1)}deg) scale(${stretchX.toFixed(3)}, ${stretchY.toFixed(3)})`;
      }

      // 4. Tip-anchored Atelier Sable Painter's Brush (strictly locked to clientX, clientY!)
      this.brushTilt *= 0.86;
      const targetScale = this.pressed ? 0.92 : 1;
      this.brushScale += (targetScale - this.brushScale) * 0.3;
      if (this.brush) {
        this.brush.style.transform = `translate3d(${this.tx.toFixed(1)}px, ${this.ty.toFixed(1)}px, 0) rotate(${this.brushTilt.toFixed(2)}deg) scale(${this.brushScale.toFixed(3)})`;
      }

      // 5. Render Canvas2D ink ribbon, watercolor dabs & click ripples
      const hasVisuals = this._renderCanvas();

      // Auto-sleep when pointer has settled and all ink/ripples finished fading!
      const stillMoving =
        lag > 0.15 ||
        Math.abs(this.rvx) > 0.08 ||
        Math.abs(this.rvy) > 0.08 ||
        Math.abs(this.brushTilt) > 0.15 ||
        Math.abs(targetScale - this.brushScale) > 0.005 ||
        hasVisuals;

      if (stillMoving) {
        this.rafId = requestAnimationFrame(() => this._frame());
      }
    }

    _renderCanvas() {
      const ctx = this.ctx;
      if (!ctx) return false;
      ctx.clearRect(0, 0, this.w, this.h);

      let active = false;

      // Tapered calligraphic ink ribbon / watercolor brush stroke trail
      if (this.trail.length > 1) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < this.trail.length; i++) {
          const prev = this.trail[i - 1];
          const curr = this.trail[i];
          const t = i / (this.trail.length - 1);
          ctx.globalAlpha = Math.max(0, curr.life * t * (curr.isBrush ? 0.42 : 0.7));
          ctx.strokeStyle = curr.color;
          ctx.lineWidth = Math.max(0.5, curr.width * t * curr.life);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (let i = this.trail.length - 1; i >= 0; i--) {
        const pt = this.trail[i];
        pt.life -= pt.isBrush ? 0.036 : 0.075;
        if (pt.life <= 0) this.trail.splice(i, 1);
      }
      if (this.trail.length > 0) active = true;

      // Watercolor wet pigment beads while painting
      for (let i = this.dabs.length - 1; i >= 0; i--) {
        const d = this.dabs[i];
        d.x += d.vx;
        d.y += d.vy;
        d.vx *= 0.94;
        d.vy *= 0.94;
        d.alpha -= 0.024;
        if (d.alpha <= 0) {
          this.dabs.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        active = true;
      }

      // Click ink-ring ripples & brush watercolor blots
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += (rp.maxR - rp.r) * 0.16;
        rp.alpha -= rp.filled ? 0.032 : 0.04;
        if (rp.alpha <= 0) {
          this.ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = rp.alpha;
        if (rp.filled) {
          ctx.fillStyle = rp.color;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = rp.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        active = true;
      }

      return active;
    }

    destroy() {
      this.destroyed = true;
      this._sleepLoop();
      if (this._themeObserver) this._themeObserver.disconnect();
      window.removeEventListener("resize", this._onResize);
      document.removeEventListener("pointermove", this._onPointerMove);
      document.removeEventListener("pointerdown", this._onPointerDown);
      document.removeEventListener("pointerup", this._onPointerUp);
      document.removeEventListener("pointercancel", this._onPointerUp);
      document.removeEventListener("mouseleave", this._onLeave);
      window.removeEventListener("blur", this._onBlur);
      window.removeEventListener("scroll", this._onScroll);
      document.removeEventListener("visibilitychange", this._onVisibility);
      window.removeEventListener("pulsetrack:themechange", this._onThemeChange);
      this.magneticResetFns.forEach((fn) => fn());
      document.body.classList.remove("pt-has-studio-cursor");
      if (this.root) this.root.remove();
      this.root = null;
    }
  }

  window.PulseTrackStudioCursor = StudioCursor;
})();
