/*
  PulseTrack v4.0 — ScrollChoreography (GSAP Flip Tied to Scroll + Sideways Text + Hero Bridge)
  - Smoothly detaches a single shared Pulse Core focal token from the hero study desk
    and guides it between alternating dashed target slots across:
      Hero Desk -> Attendance -> Timetable -> Tasks -> 90-Day Heatmap -> Sign In
  - Uses GSAP Flip + ScrollTrigger scrub when available (online browser) and a clean
    real-time geometric interpolation fallback when offline / CDN blocked.
  - Drives horizontal opposing Sideways Text display tracks scrubbed directly to vertical scroll.
  - Respects prefers-reduced-motion with a clean static layout.
*/

export class ScrollChoreography {
  constructor(manager) {
    this.manager = manager;
    this.token = document.getElementById("flip-focal-token");
    this.tokenLabel = document.getElementById("flip-token-label");
    this.tokenPct = document.getElementById("flip-token-meta");
    this.slots = Array.from(document.querySelectorAll("[data-flip-slot]"));
    this.sidewaysTracks = Array.from(document.querySelectorAll("[data-sideways-track]"));
    this.deskWrap = document.getElementById("desk-stage-wrap");
    this.heroCopy = document.getElementById("hero-copy");
    this.heroHint = document.querySelector(".desk-hint-bar");
    this.activeSlotIdx = 0;
    this.flipCtx = null;
    this.prefersReduced = manager ? manager.prefersReduced : false;
  }

  init() {
    if (!this.token || this.slots.length < 2) return;

    if (this.prefersReduced) {
      this.token.style.display = "none";
      return;
    }

    // Recompute cleanly on resize/load
    this._onResize = () => {
      if (this._useGsapFlip) {
        this._buildGsapFlipTimeline();
      } else if (typeof this._updateManual === "function") {
        this._updateManual();
      }
    };
    window.addEventListener("resize", this._onResize, { passive: true });

    // Try GSAP Flip + ScrollTrigger first; fall back cleanly offline
    const tryGsap = () => {
      if (window.gsap && window.ScrollTrigger && window.Flip) {
        window.gsap.registerPlugin(window.ScrollTrigger, window.Flip);
        this._useGsapFlip = true;
        this._buildGsapFlipTimeline();
        this._initSidewaysText();
        this._initHeroBridgeParallax();
        return true;
      }
      return false;
    };

    if (!tryGsap()) {
      // Allow deferred CDN scripts a brief window to finish loading, else use smooth fallback
      let attempts = 0;
      const poll = setInterval(() => {
        if (tryGsap()) {
          clearInterval(poll);
        } else if (++attempts >= 12) {
          clearInterval(poll);
          this._useGsapFlip = false;
          this._initManualFallback();
        }
      }, 150);
    }

    // Keep token internal meta & active slot border highlighted on scroll
    this._onScrollState = () => this._syncActiveSlotMeta();
    window.addEventListener("scroll", this._onScrollState, { passive: true });
    this._syncActiveSlotMeta();
  }

  _buildGsapFlipTimeline() {
    if (this.flipCtx) this.flipCtx.revert();
    const gsap = window.gsap;
    const Flip = window.Flip;

    // Position token using viewport-fixed coordinates so Flip.fit computes smoothly across chapters
    const getSlotDocBox = (el) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2 + window.scrollY,
        w: r.width,
        h: r.height,
        rot: Number(el.dataset.flipRot || 0),
      };
    };

    this.flipCtx = gsap.context(() => {
      const computeBoxes = () => this.slots.map(getSlotDocBox);
      // Place fixed overlay token dynamically synced to current scrollY
      this.token.style.position = "fixed";
      this.token.style.left = "0px";
      this.token.style.top = "0px";
      this.token.style.margin = "0";
      this.token.style.opacity = "1";

      // Compute exact slot-to-slot progress against each slot's TRUE document Y center
      // so the focal token lands 100% pixel-exact inside every dashed target slot!
      const applyTokenAt = () => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const probeDocY = scrollTop + window.innerHeight * 0.48;
        const centers = this.slots.map((s) => {
          const r = s.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, docY: r.top + r.height / 2 + scrollTop, w: r.width, h: r.height, rot: Number(s.dataset.flipRot || 0) };
        });

        let i = 0;
        let t = 0;
        if (probeDocY <= centers[0].docY) {
          i = 0; t = 0;
        } else if (probeDocY >= centers[centers.length - 1].docY) {
          i = centers.length - 2; t = 1;
        } else {
          for (let k = 0; k < centers.length - 1; k++) {
            if (probeDocY >= centers[k].docY && probeDocY <= centers[k + 1].docY) {
              i = k;
              const span = Math.max(1, centers[k + 1].docY - centers[k].docY);
              t = Math.min(1, Math.max(0, (probeDocY - centers[k].docY) / span));
              break;
            }
          }
        }
        // Subtle dwell/snap at slot ends so token rests cleanly centered inside each dashed box
        const snapped = t < 0.14 ? 0 : t > 0.86 ? 1 : (t - 0.14) / 0.72;
        const eased = snapped < 0.5 ? 2 * snapped * snapped : 1 - Math.pow(-2 * snapped + 2, 2) / 2;
        const a = centers[i];
        const b = centers[i + 1];

        const cx = a.x + (b.x - a.x) * eased;
        const cy = a.y + (b.y - a.y) * eased;
        const curSize = Math.min(a.w, a.h) + (Math.min(b.w, b.h) - Math.min(a.w, a.h)) * eased;
        const scale = curSize / 92;
        const rot = a.rot + (b.rot - a.rot) * eased + Math.sin(eased * Math.PI) * (i % 2 === 0 ? 18 : -18);

        const zoomed = document.body.classList.contains("is-laptop-zoomed");
        this.token.style.opacity = zoomed ? "0" : "1";
        this.token.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
        this.token.dataset.docked = (snapped === 0 || snapped === 1) ? "true" : "false";

        if (scrollTop < window.innerHeight * 1.15 && this.deskWrap && !zoomed) {
          const hp = Math.min(1, scrollTop / Math.max(1, window.innerHeight));
          this.deskWrap.style.filter = hp > 0.1 ? `opacity(${(1 - hp * 0.32).toFixed(3)})` : "";
          if (this.heroCopy) {
            this.heroCopy.style.transform = `translate3d(0, ${(-hp * 48).toFixed(1)}px, 0)`;
          }
          if (this.heroHint) {
            this.heroHint.style.opacity = String(Math.max(0, 1 - hp * 2.5));
          }
        }
      };

      // Initial Flip state sanity ping
      if (typeof Flip.getState === "function") Flip.getState(this.token);

      window.ScrollTrigger.create({
        trigger: "main",
        start: "top top",
        end: "bottom bottom",
        scrub: 0.45,
        onUpdate: applyTokenAt,
        onRefresh: applyTokenAt,
      });

      // Also track smooth real-time viewport position during Lenis wheel/scroll
      window.addEventListener("scroll", applyTokenAt, { passive: true });
      this._applyTokenFn = applyTokenAt;
      applyTokenAt();
    });
  }

  _initSidewaysText() {
    const gsap = window.gsap;
    this.sidewaysTracks.forEach((track) => {
      const target = track.querySelector(".sideways-scrub-wrap") || track.querySelector(".sideways-track-inner");
      if (!target) return;
      const dir = track.dataset.sidewaysDir === "right" ? 1 : -1;
      gsap.fromTo(
        target,
        { xPercent: dir === 1 ? -14 : 6 },
        {
          xPercent: dir === 1 ? 6 : -14,
          ease: "none",
          scrollTrigger: {
            trigger: track,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.45,
          },
        }
      );
    });
  }

  _initHeroBridgeParallax() {
    const gsap = window.gsap;
    document.querySelectorAll(".spot-visual-parallax").forEach((img) => {
      gsap.fromTo(
        img,
        { y: 26, rotate: -1.5 },
        {
          y: -26,
          rotate: 1.5,
          ease: "none",
          scrollTrigger: {
            trigger: img.closest(".chapter") || img,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.6,
          },
        }
      );
    });
  }

  _initManualFallback() {
    this._updateManual = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const probeDocY = scrollTop + window.innerHeight * 0.48;
      const centers = this.slots.map((s) => {
        const r = s.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, docY: r.top + r.height / 2 + scrollTop, w: r.width, h: r.height, rot: Number(s.dataset.flipRot || 0) };
      });

      let i = 0;
      let t = 0;
      if (probeDocY <= centers[0].docY) { i = 0; t = 0; }
      else if (probeDocY >= centers[centers.length - 1].docY) { i = centers.length - 2; t = 1; }
      else {
        for (let k = 0; k < centers.length - 1; k++) {
          if (probeDocY >= centers[k].docY && probeDocY <= centers[k + 1].docY) {
            i = k;
            t = Math.min(1, Math.max(0, (probeDocY - centers[k].docY) / Math.max(1, centers[k + 1].docY - centers[k].docY)));
            break;
          }
        }
      }
      const snapped = t < 0.14 ? 0 : t > 0.86 ? 1 : (t - 0.14) / 0.72;
      const eased = snapped < 0.5 ? 2 * snapped * snapped : 1 - Math.pow(-2 * snapped + 2, 2) / 2;
      const a = centers[i];
      const b = centers[i + 1];
      const cx = a.x + (b.x - a.x) * eased;
      const cy = a.y + (b.y - a.y) * eased;
      const scale = (Math.min(a.w, a.h) + (Math.min(b.w, b.h) - Math.min(a.w, a.h)) * eased) / 92;
      const rot = a.rot + (b.rot - a.rot) * eased + Math.sin(eased * Math.PI) * (i % 2 === 0 ? 18 : -18);

      const zoomed = document.body.classList.contains("is-laptop-zoomed");
      this.token.style.position = "fixed";
      this.token.style.left = "0px";
      this.token.style.top = "0px";
      this.token.style.opacity = zoomed ? "0" : "1";
      this.token.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;

      // Sideways text manual scrub on wrapper (doesn't clash with CSS marquee on inner!)
      this.sidewaysTracks.forEach((track) => {
        const target = track.querySelector(".sideways-scrub-wrap") || track.querySelector(".sideways-track-inner");
        if (!target) return;
        const r = track.getBoundingClientRect();
        const tp = Math.min(1, Math.max(0, (window.innerHeight - r.top) / (window.innerHeight + r.height)));
        const dir = track.dataset.sidewaysDir === "right" ? 1 : -1;
        const xp = dir === 1 ? -14 + tp * 20 : 6 - tp * 20;
        target.style.transform = `translate3d(${xp.toFixed(2)}%, 0, 0)`;
      });
    };

    window.addEventListener("scroll", this._updateManual, { passive: true });
    this._updateManual();
  }

  _syncActiveSlotMeta() {
    const probeY = window.innerHeight * 0.48;
    let bestIdx = 0;
    let bestDist = Infinity;
    this.slots.forEach((slot, idx) => {
      const r = slot.getBoundingClientRect();
      const dist = Math.abs(r.top + r.height / 2 - probeY);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    this.slots.forEach((slot, idx) => slot.classList.toggle("is-slot-active", idx === bestIdx));

    if (bestIdx !== this.activeSlotIdx) {
      this.activeSlotIdx = bestIdx;
      const active = this.slots[bestIdx];
      if (this.tokenLabel) this.tokenLabel.textContent = active.dataset.flipLabel || "PULSE";
      if (this.tokenPct) this.tokenPct.textContent = active.dataset.flipMeta || "v4.0";
      const globalTheme = document.body.getAttribute("data-global-theme") || "light";
      const dark = globalTheme === "dark";
      this.token.classList.toggle("is-on-dark", dark);
      this.token.dataset.accent = active.dataset.flipAccent || "sage";
    }
  }
}
