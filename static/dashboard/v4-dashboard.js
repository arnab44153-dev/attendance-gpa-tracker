/*
  PulseTrack v4.0 — Authenticated Dashboard Motion, Atmosphere, Wipe & Liquid Cursor
  Keeps 100% of existing API hooks, IDs, and CRUD untouched while delivering exact
  visual and interactive parity with the v4.0 /login studio.
*/
(function () {
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------
     1. RADIAL DARK MODE WIPE (Topnav + Settings Synced!)
     ------------------------------------------------------------ */
  function toggleThemeWithWipe(nextTheme, sourceEl) {
    const api = window.PulseTrackTheme;
    if (!api) return;
    const current = api.get();
    const target = nextTheme || (current === "dark" ? "light" : "dark");
    if (target === current) return;

    const rect = sourceEl ? sourceEl.getBoundingClientRect() : { left: window.innerWidth - 60, top: 34, width: 32, height: 32 };
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    if (prefersReduced) {
      api.set(target);
      return;
    }

    if (typeof document.startViewTransition === "function") {
      const vt = document.startViewTransition(() => api.set(target));
      vt.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxR.toFixed(0)}px at ${x}px ${y}px)`,
            ],
          },
          { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" }
        );
      }).catch(() => {});
    } else {
      const wipe = document.getElementById("dash-theme-wipe");
      if (wipe) {
        wipe.style.background = target === "dark" ? "#181513" : "#F3ECE1";
        wipe.style.setProperty("--wx", `${x}px`);
        wipe.style.setProperty("--wy", `${y}px`);
        wipe.classList.remove("is-wiping");
        void wipe.offsetWidth;
        wipe.classList.add("is-wiping");
        setTimeout(() => api.set(target), 220);
        setTimeout(() => wipe.classList.remove("is-wiping"), 660);
      } else {
        api.set(target);
      }
    }
  }
  window.PulseTrackThemeWipe = toggleThemeWithWipe;

  function initHeaderThemeButton() {
    const btn = document.getElementById("dash-theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", () => toggleThemeWithWipe(null, btn));
  }

  /* ------------------------------------------------------------
     2. MULTI-DEPTH 3D PARALLAX PARTICLE ATMOSPHERE (60FPS CANVAS)
        Replaces repelling dot-grid; paired with CSS architectural grid lines.
     ------------------------------------------------------------ */
  function initDashAtmosphere() {
    const canvas = document.getElementById("dash-dust-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w = 0;
    let h = 0;
    let pmx = 0.5;
    let pmy = 0.5;
    let tmx = 0.5;
    let tmy = 0.5;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    // 3 depth planes: 0=far slow tiny, 1=mid crisp, 2=near larger bokeh
    const particles = Array.from({ length: 56 }, (_, i) => {
      const depth = i < 24 ? 0 : i < 44 ? 1 : 2;
      const scale = depth === 0 ? 0.55 : depth === 1 ? 1.0 : 1.75;
      return {
        x: Math.random() * (window.innerWidth || 1440),
        y: Math.random() * (window.innerHeight || 900),
        depth,
        r: (1.0 + Math.random() * 1.45) * scale,
        vx: (0.08 + Math.random() * 0.22) * (0.45 + depth * 0.45),
        vy: (-0.06 + Math.random() * 0.12) * (0.5 + depth * 0.4),
        a: depth === 0 ? 0.14 : depth === 1 ? 0.22 : 0.16,
        phase: Math.random() * Math.PI * 2,
        kind: i % 4,
      };
    });

    const drawStatic = () => {
      const isLight = document.documentElement.getAttribute("data-theme") === "light";
      ctx.clearRect(0, 0, w, h);
      for (const m of particles) {
        const rgb = isLight
          ? (m.kind === 0 ? "217,107,67" : m.kind === 1 ? "77,139,111" : m.kind === 2 ? "61,122,158" : "90,79,70")
          : (m.kind === 0 ? "229,169,92" : m.kind === 1 ? "123,192,157" : m.kind === 2 ? "121,169,201" : "237,232,224");
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${m.a.toFixed(3)})`;
        ctx.fill();
      }
    };

    if (prefersReduced) {
      drawStatic();
      window.addEventListener("pulsetrack:themechange", drawStatic);
    } else {
      document.addEventListener("mousemove", (e) => {
        tmx = e.clientX / Math.max(1, w);
        tmy = e.clientY / Math.max(1, h);
      }, { passive: true });

      function tick(t) {
        pmx += (tmx - pmx) * 0.045;
        pmy += (tmy - pmy) * 0.045;
        const isLight = document.documentElement.getAttribute("data-theme") === "light";
        ctx.clearRect(0, 0, w, h);
        for (const m of particles) {
          m.x += m.vx;
          m.y += m.vy + Math.sin(t * 0.0007 + m.phase) * (0.06 + m.depth * 0.04);
          if (m.x > w + 24) m.x = -24;
          if (m.y < -24) m.y = h + 24;
          if (m.y > h + 24) m.y = -24;

          const pxOff = (pmx - 0.5) * (m.depth === 0 ? 10 : m.depth === 1 ? 26 : 48);
          const pyOff = (pmy - 0.5) * (m.depth === 0 ? 8 : m.depth === 1 ? 20 : 38);
          const drawX = m.x - pxOff;
          const drawY = m.y - pyOff;

          const rgb = isLight
            ? (m.kind === 0 ? "217,107,67" : m.kind === 1 ? "77,139,111" : m.kind === 2 ? "61,122,158" : "90,79,70")
            : (m.kind === 0 ? "229,169,92" : m.kind === 1 ? "123,192,157" : m.kind === 2 ? "121,169,201" : "237,232,224");
          const twinkle = 0.78 + Math.sin(t * 0.0014 + m.phase) * 0.22;

          ctx.beginPath();
          ctx.arc(drawX, drawY, m.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb}, ${(m.a * twinkle).toFixed(3)})`;
          ctx.fill();
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }

    // Optional subtle low-opacity Vanta.js FOG
    const vEl = document.getElementById("dash-vanta-bg");
    if (vEl && window.VANTA && window.VANTA.FOG && window.THREE) {
      let inst = null;
      const pal = (dark) =>
        dark
          ? { highlightColor: 0x2e2824, midtoneColor: 0x241f1c, lowlightColor: 0x181513, baseColor: 0x181513 }
          : { highlightColor: 0xfaf6ef, midtoneColor: 0xede4d6, lowlightColor: 0xc2d5cb, baseColor: 0xf3ece1 };
      try {
        inst = window.VANTA.FOG({
          el: vEl,
          THREE: window.THREE,
          mouseControls: true,
          touchControls: false,
          gyroControls: false,
          blurFactor: 0.78,
          speed: 0.28,
          zoom: 0.8,
          ...pal(document.documentElement.getAttribute("data-theme") !== "light"),
        });
        window.addEventListener("pulsetrack:themechange", (e) => {
          try { inst.setOptions(pal(e.detail.theme !== "light")); } catch (_) {}
        });
      } catch (_) {}
    }
  }

  /* ------------------------------------------------------------
     3. FULL v4.0 LIQUID CURSOR REVEAL (With Input I-Beam!)
     ------------------------------------------------------------ */
  function initDashLiquidCursor() {
    const fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine || prefersReduced) return;

    const svgNS = "http://www.w3.org/2000/svg";
    if (!document.getElementById("dash-liquid-svg")) {
      const defs = document.createElementNS(svgNS, "svg");
      defs.id = "dash-liquid-svg";
      defs.setAttribute("aria-hidden", "true");
      defs.style.cssText = "position:fixed;width:0;height:0;pointer-events:none;overflow:hidden;";
      defs.innerHTML = `<defs><filter id="dash-liquid-goo"><feGaussianBlur in="SourceGraphic" stdDeviation="3.4" result="blur"/><feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 18 -7" result="goo"/><feComposite in="SourceGraphic" in2="goo" operator="atop"/></filter></defs>`;
      document.body.appendChild(defs);
    }

    const root = document.createElement("div");
    root.className = "dash-cursor";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = `
      <div class="dash-goo-layer">
        <span class="dash-drop dash-drop-0"></span>
        <span class="dash-drop dash-drop-1"></span>
        <span class="dash-drop dash-drop-2"></span>
      </div>
      <div class="dash-cursor-shell"><span class="dash-cursor-dot"></span></div>
      <!-- Exact tip-anchored Painter's Brush SVG: bristle tip sits strictly at (0,0) = (clientX, clientY) -->
      <svg class="dash-brush-svg" viewBox="0 0 36 36" width="34" height="34" fill="none" aria-hidden="true">
        <path d="M1,1 C5,2 9,6 10,10 C6,9 2,5 1,1 Z" fill="var(--primary)" stroke="var(--text)" stroke-width="1.2" stroke-linejoin="round" />
        <path d="M9,9 L13,13 L11,15 L7,11 Z" fill="#C9C1B6" stroke="var(--text)" stroke-width="1.1" />
        <path d="M12,12 L33,31 C34.5,32.4 32.4,34.5 31,33 L12,14 Z" fill="var(--text)" stroke="var(--bg)" stroke-width="0.9" />
      </svg>
    `;
    document.body.appendChild(root);
    document.body.classList.add("dash-has-cursor");

    const shell = root.querySelector(".dash-cursor-shell");
    const brushSvg = root.querySelector(".dash-brush-svg");
    const drops = Array.from(root.querySelectorAll(".dash-drop"));
    const trail = drops.map(() => ({ x: -200, y: -200 }));
    let tx = -200, ty = -200, cx = -200, cy = -200, visible = false;

    const textSel = "input[type='text'], input[type='number'], input[type='date'], input[type='time'], input[type='search'], input[type='email'], textarea, select";
    const precisionSel = ".hm-cell, .progress-track";
    const magnetSel = "a, button, [role='tab'], .profile-pill, .day-pill, .chapter-tag, .date-pill";

    document.addEventListener("mousemove", (e) => {
      tx = e.clientX; ty = e.clientY;
      if (!visible) { visible = true; cx = tx; cy = ty; root.classList.add("is-visible"); }
      const el = document.elementFromPoint(tx, ty);
      if (document.documentElement.getAttribute("data-pt-brush") === "1" || (el && el.closest("#greeting-heading"))) root.dataset.state = "brush";
      else if (el && el.closest(textSel)) root.dataset.state = "text";
      else if (el && el.closest(precisionSel)) root.dataset.state = "precision";
      else if (el && el.closest(magnetSel)) root.dataset.state = "magnet";
      else root.dataset.state = "default";
    }, { passive: true });
    document.addEventListener("mousedown", () => root.classList.add("is-pressed"), { passive: true });
    document.addEventListener("mouseup", () => root.classList.remove("is-pressed"), { passive: true });
    document.addEventListener("mouseleave", () => { visible = false; root.classList.remove("is-visible"); });

    function loop() {
      cx += (tx - cx) * 0.24;
      cy += (ty - cy) * 0.24;
      shell.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      // Exact pixel-zero anchor: Painter's Brush bristle tip sits at (tx, ty) = (clientX, clientY) with ZERO offset!
      if (brushSvg) {
        brushSvg.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      }
      let lx = cx, ly = cy;
      for (let i = 0; i < trail.length; i++) {
        trail[i].x += (lx - trail[i].x) * (0.28 - i * 0.05);
        trail[i].y += (ly - trail[i].y) * (0.28 - i * 0.05);
        drops[i].style.transform = `translate3d(${trail[i].x.toFixed(1)}px, ${trail[i].y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        lx = trail[i].x; ly = trail[i].y;
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------
     4. SLIDING ACTIVE TAB PILL INDICATOR
     ------------------------------------------------------------ */
  function initSlidingTabPill() {
    const nav = document.querySelector(".tabs");
    if (!nav) return;
    let pill = nav.querySelector(".nav-active-pill");
    if (!pill) {
      pill = document.createElement("span");
      pill.className = "nav-active-pill";
      pill.setAttribute("aria-hidden", "true");
      nav.insertBefore(pill, nav.firstChild);
    }

    const sync = () => {
      const active = nav.querySelector(".tab-btn.active");
      if (!active) { pill.style.opacity = "0"; return; }
      const navRect = nav.getBoundingClientRect();
      const btnRect = active.getBoundingClientRect();
      pill.style.opacity = "1";
      pill.style.width = `${btnRect.width.toFixed(1)}px`;
      pill.style.transform = `translate3d(${(btnRect.left - navRect.left + nav.scrollLeft).toFixed(1)}px, 0, 0)`;
    };

    nav.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => setTimeout(sync, 16)));
    document.querySelectorAll("[data-go-tab], #hdr-profile-btn").forEach((el) => el.addEventListener("click", () => setTimeout(sync, 20)));
    window.addEventListener("resize", sync, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(sync).catch(() => {});
    }
    setTimeout(sync, 60);
    setTimeout(sync, 240);
  }

  /* ------------------------------------------------------------
     4b. GREETING LETTER DODGE MICRO-RESPONSE
     ------------------------------------------------------------ */
  function initGreetingLetterDodge() {
    const fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine || prefersReduced) return;
    const heading = document.getElementById("greeting-heading");
    if (!heading) return;

    let lastRaw = "";
    const splitHeading = () => {
      const txt = heading.textContent || "";
      if (!txt || (txt === lastRaw && heading.querySelector(".dash-dodge-char"))) return;
      lastRaw = txt;
      heading.setAttribute("aria-label", txt);
      heading.innerHTML = Array.from(txt)
        .map((ch) => (ch === " " ? " " : `<span class="dash-dodge-char" aria-hidden="true">${ch.replace(/[<>&"]/g, "")}</span>`))
        .join("");
    };

    splitHeading();
    const mo = new MutationObserver(() => {
      // Ignore our own span replacements
      if (!heading.querySelector(".dash-dodge-char")) {
        splitHeading();
      }
    });
    mo.observe(heading, { childList: true, characterData: true, subtree: false });

    heading.addEventListener("mousemove", (e) => {
      const chars = heading.querySelectorAll(".dash-dodge-char");
      for (const ch of chars) {
        const r = ch.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = cx - e.clientX;
        const dy = cy - e.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist < 52 && dist > 0.1) {
          const force = (1 - dist / 52) * 3.8;
          ch.style.transition = "transform 90ms ease-out";
          ch.style.transform = `translate3d(${((dx / dist) * force).toFixed(1)}px, ${((dy / dist) * force - 1.2).toFixed(1)}px, 0)`;
        } else {
          ch.style.transition = "transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)";
          ch.style.transform = "translate3d(0, 0, 0)";
        }
      }
    }, { passive: true });

    heading.addEventListener("mouseleave", () => {
      const chars = heading.querySelectorAll(".dash-dodge-char");
      for (const ch of chars) {
        ch.style.transition = "transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)";
        ch.style.transform = "translate3d(0, 0, 0)";
      }
    });
  }

  /* ------------------------------------------------------------
     4c. KPI NUMBER COUNT-UP ROLL
     ------------------------------------------------------------ */
  function initKpiCountUp() {
    if (prefersReduced) return;
    const targets = ["sum-classes-today", "sum-day-streak"];
    targets.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      let lastVal = Number(el.textContent) || 0;
      let rolling = false;
      const mo = new MutationObserver(() => {
        if (rolling) return;
        const nextVal = parseInt(el.textContent, 10);
        if (Number.isNaN(nextVal) || nextVal === lastVal || nextVal <= 0) {
          lastVal = Number.isNaN(nextVal) ? 0 : nextVal;
          return;
        }
        const from = lastVal;
        lastVal = nextVal;
        rolling = true;
        const t0 = performance.now();
        const dur = 420;
        const step = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = String(Math.round(from + (nextVal - from) * eased));
          if (p < 1) requestAnimationFrame(step);
          else { el.textContent = String(nextVal); rolling = false; }
        };
        requestAnimationFrame(step);
      });
      mo.observe(el, { childList: true });
    });
  }

  /* ------------------------------------------------------------
     5. HEATMAP FLOATING OPPOSITE-MODE TOOLTIP + NEIGHBOR RIPPLE
     ------------------------------------------------------------ */
  function initHeatmapTooltipAndRipple() {
    const tip = document.createElement("div");
    tip.className = "hm-floating-tooltip";
    tip.setAttribute("aria-hidden", "true");
    document.body.appendChild(tip);

    let activeCells = [];
    const clearRipple = () => {
      for (const c of activeCells) c.style.transform = "";
      activeCells = [];
    };

    document.addEventListener("mouseover", (e) => {
      const cell = e.target.closest("#heatmap-grid .hm-cell[data-detail]");
      if (!cell) return;
      const r = cell.getBoundingClientRect();
      tip.textContent = cell.getAttribute("data-detail") || "";
      tip.style.left = `${(r.left + r.width / 2).toFixed(0)}px`;
      tip.style.top = `${r.top.toFixed(0)}px`;
      tip.classList.add("is-visible");

      if (!prefersReduced) {
        clearRipple();
        const grid = cell.closest("#heatmap-grid");
        if (grid) {
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          grid.querySelectorAll(".hm-cell[data-detail]").forEach((peer) => {
            const pr = peer.getBoundingClientRect();
            const d = Math.hypot(pr.left + pr.width / 2 - cx, pr.top + pr.height / 2 - cy);
            if (d < 42) {
              const s = peer === cell ? 1.28 : d < 24 ? 1.14 : 1.06;
              peer.style.transform = `scale(${s})`;
              activeCells.push(peer);
            }
          });
        }
      }
    });
    document.addEventListener("mouseout", (e) => {
      if (e.target.closest("#heatmap-grid .hm-cell")) {
        tip.classList.remove("is-visible");
        clearRipple();
      }
    });
    window.addEventListener("scroll", () => {
      tip.classList.remove("is-visible");
      clearRipple();
    }, { passive: true });
  }

  /* ------------------------------------------------------------
     6. TACTILE SUNLIT SPARKLE BURST ON + ATTENDED / + MISSED
     ------------------------------------------------------------ */
  function spawnSparkBurst(x, y, color) {
    if (prefersReduced) return;
    for (let i = 0; i < 10; i++) {
      const dot = document.createElement("span");
      dot.className = "dash-spark-dot";
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      dot.style.background = color;
      document.body.appendChild(dot);
      const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
      const dist = 24 + Math.random() * 28;
      dot.animate(
        [
          { transform: "translate(-50%, -50%) scale(1)", opacity: 0.9 },
          { transform: `translate(calc(-50% + ${(Math.cos(ang) * dist).toFixed(1)}px), calc(-50% + ${(Math.sin(ang) * dist).toFixed(1)}px)) scale(0.2)`, opacity: 0 },
        ],
        { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
      ).onfinish = () => dot.remove();
    }
  }

  document.addEventListener("click", (e) => {
    const safeBtn = e.target.closest(".btn-safe");
    if (safeBtn) {
      spawnSparkBurst(e.clientX, e.clientY, "var(--safe)");
      return;
    }
    const dangerBtn = e.target.closest(".btn-danger");
    if (dangerBtn && dangerBtn.id !== "btn-logout") {
      spawnSparkBurst(e.clientX, e.clientY, "var(--danger)");
    }
  });

  /* ------------------------------------------------------------
     7. LENIS SMOOTH SCROLL + ELASTIC OVERSCROLL
     ------------------------------------------------------------ */
  function initDashLenis() {
    if (prefersReduced) return;
    if (window.Lenis) {
      const lenis = new window.Lenis({ autoRaf: true, lerp: 0.1, smoothWheel: true });
      window.__PT_DASH_LENIS__ = lenis;
    }
    const shell = document.getElementById("main-content");
    if (shell) {
      let stretch = 0, timer = null;
      window.addEventListener("wheel", (e) => {
        if (!document.getElementById("modal-root")?.classList.contains("hidden")) return;
        const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        if ((window.scrollY <= 1 && e.deltaY < 0) || (window.scrollY >= max - 2 && e.deltaY > 0)) {
          stretch = Math.max(-24, Math.min(24, stretch - e.deltaY * 0.1));
          shell.style.transition = "transform 110ms ease-out";
          shell.style.transform = `translate3d(0, ${stretch.toFixed(1)}px, 0)`;
          clearTimeout(timer);
          timer = setTimeout(() => {
            stretch = 0;
            shell.style.transition = "transform 480ms cubic-bezier(0.34, 1.56, 0.64, 1)";
            shell.style.transform = "translate3d(0, 0, 0)";
          }, 110);
        }
      }, { passive: true });
    }
  }

  /* ------------------------------------------------------------
     7b. MARK 3 CURSOR-TRACKING WARM SHEEN ON BENTO CARDS & NAV ISLANDS
     ------------------------------------------------------------ */
  function initCardPointerSheen() {
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest ? e.target.closest(".bento-card, .heatmap-card") : null;
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(0)}px`);
        card.style.setProperty("--my", `${(e.clientY - r.top).toFixed(0)}px`);
      }
      const island = e.target.closest ? e.target.closest(".nav-island-center, .nav-island-utility, .footer-island-links, .footer-island-return") : null;
      if (island) {
        const r = island.getBoundingClientRect();
        island.style.setProperty("--nav-mx", `${(e.clientX - r.left).toFixed(0)}px`);
        island.style.setProperty("--nav-my", `${(e.clientY - r.top).toFixed(0)}px`);
      }
    }, { passive: true });
  }

  /* ------------------------------------------------------------
     7c. SCROLL-DRIVEN SIDEWAYS TEXT, SECTION REVEALS & BACK TO TOP
     ------------------------------------------------------------ */
  function initScrollChoreography() {
    const topBtn = document.getElementById("footer-back-top");
    const scrollPctEl = document.getElementById("footer-scroll-pct");
    if (topBtn) {
      topBtn.addEventListener("click", () => {
        if (window.__PT_DASH_LENIS__ && typeof window.__PT_DASH_LENIS__.scrollTo === "function") {
          window.__PT_DASH_LENIS__.scrollTo(0, { duration: 0.9 });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }

    const updateScrollPct = () => {
      if (!scrollPctEl) return;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round(((window.scrollY || 0) / max) * 100)));
      scrollPctEl.textContent = `${pct}%`;
    };
    window.addEventListener("scroll", updateScrollPct, { passive: true });
    window.addEventListener("resize", updateScrollPct, { passive: true });
    setTimeout(updateScrollPct, 120);

    if (prefersReduced) return;

    const bands = Array.from(document.querySelectorAll(".dash-sideways-band"));
    const updateSideways = () => {
      const sy = window.scrollY || 0;
      for (const band of bands) {
        const dir = Number(band.getAttribute("data-sw-dir") || "1");
        const track = band.querySelector(".dash-sideways-track");
        if (!track) continue;
        const shift = ((sy * 0.16 * dir) % 180) - (dir > 0 ? 90 : -90);
        track.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
      }
    };
    window.addEventListener("scroll", updateSideways, { passive: true });
    updateSideways();

    const sections = Array.from(document.querySelectorAll(".dash-scroll-section"));
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in-view");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
      );
      sections.forEach((s) => io.observe(s));
    } else {
      sections.forEach((s) => s.classList.add("is-in-view"));
    }

    // Wire GSAP ScrollTrigger if CDN loaded cleanly
    setTimeout(() => {
      if (window.gsap && window.ScrollTrigger) {
        try {
          window.gsap.registerPlugin(window.ScrollTrigger);
          if (window.__PT_DASH_LENIS__ && typeof window.__PT_DASH_LENIS__.on === "function") {
            window.__PT_DASH_LENIS__.on("scroll", window.ScrollTrigger.update);
          }
        } catch (_) {}
      }
    }, 280);
  }

  /* ------------------------------------------------------------
     8. BOOT + TRIGGER 5-BEAT POST-LOGIN INTRO ONCE
     ------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initHeaderThemeButton();
    initDashAtmosphere();
    initDashLiquidCursor();
    initSlidingTabPill();
    initGreetingLetterDodge();
    initKpiCountUp();
    initHeatmapTooltipAndRipple();
    initDashLenis();
    initCardPointerSheen();
    initScrollChoreography();

    // v4-intro.js auto-starts immediately on Frame 0 when html.pt-intro-lock is active.
    if (!window.PulseTrackIntro || !window.PulseTrackIntro.shouldPlay()) {
      document.body.classList.add("dash-cards-reveal");
    }
  });
})();
