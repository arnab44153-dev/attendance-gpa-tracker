/*
  PulseTrack v4.0 — First-Impression Choreography & Google Sign-In
  - 01 / Logo Cutout Reveal pre-loader (FLIP-docked to top-left header logo)
  - 60fps Canvas2D sunlit dust motes
  - Mouse-driven 3D study-desk parallax + interactive hotspot feedback
  - Lerped custom cursor with contextual labels & magnetic pull
  - Scroll-linked dynamic chapter backgrounds + connected 3D progress rail
  - Preserved Google Identity Services auth flow (zero demo login, zero GPA)
*/
(function () {
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------
     1. 01 / LOGO CUTOUT PRE-LOADER (~2.8s timeline)
     ------------------------------------------------------------ */
  function finishPreloaderInstant() {
    const pre = document.getElementById("preloader");
    const hdrLogo = document.getElementById("header-logo-target");
    const hdrMeta = document.getElementById("header-brand-meta");
    const heroCopy = document.getElementById("hero-copy");
    if (pre) pre.classList.add("is-done");
    document.body.classList.remove("is-preloading");
    if (hdrLogo) hdrLogo.classList.add("is-docked");
    if (hdrMeta) hdrMeta.classList.add("is-visible");
    if (heroCopy) heroCopy.classList.add("is-revealed");
  }

  function runPreloader() {
    const pre = document.getElementById("preloader");
    const flyer = document.getElementById("preloader-logo-flyer");
    const hdrLogo = document.getElementById("header-logo-target");
    const hdrMeta = document.getElementById("header-brand-meta");
    const heroCopy = document.getElementById("hero-copy");
    const skipBtn = document.getElementById("preloader-skip");

    if (!pre || !flyer || prefersReduced) {
      finishPreloaderInstant();
      return;
    }

    let cancelled = false;
    const timers = [];

    const stopAll = () => {
      cancelled = true;
      timers.forEach((id) => clearTimeout(id));
      finishPreloaderInstant();
    };

    if (skipBtn) skipBtn.addEventListener("click", stopAll);

    // Stage 2 (0.5s): Split P [logo] T across bottom edge
    timers.push(
      setTimeout(() => {
        if (cancelled) return;
        pre.classList.add("stage-split");
      }, 480)
    );

    // Stage 3 (1.15s): Open sharp rectangular cutout window in center
    timers.push(
      setTimeout(() => {
        if (cancelled) return;
        pre.classList.add("stage-cutout");
      }, 1150)
    );

    // Stage 4 (2.05s): Expand cutout to full viewport & FLIP-dock Pulse Core logo to top-left
    timers.push(
      setTimeout(() => {
        if (cancelled) return;
        pre.classList.add("stage-expand");
        if (hdrLogo) {
          const fromRect = flyer.getBoundingClientRect();
          const toRect = hdrLogo.getBoundingClientRect();
          const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
          const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
          const scale = toRect.width / fromRect.width;
          // Apply FLIP transform relative to existing stage-split transform
          const currentTransform = getComputedStyle(flyer).transform;
          flyer.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) ${
            currentTransform && currentTransform !== "none" ? "" : ""
          }`;
          // Compute exact target via fixed left/top glide for pixel accuracy
          flyer.style.transition = "all 720ms cubic-bezier(0.16, 1, 0.3, 1)";
          flyer.style.left = `${toRect.left}px`;
          flyer.style.top = `${toRect.top}px`;
          flyer.style.right = "auto";
          flyer.style.bottom = "auto";
          flyer.style.width = `${toRect.width}px`;
          flyer.style.height = `${toRect.height}px`;
          flyer.style.transform = "translate3d(0, 0, 0)";
        }
        if (heroCopy) heroCopy.classList.add("is-revealed");
      }, 2050)
    );

    // Complete (2.82s): Swap flyer with docked header logo & unlock scroll
    timers.push(
      setTimeout(() => {
        if (cancelled) return;
        if (hdrLogo) hdrLogo.classList.add("is-docked");
        if (hdrMeta) hdrMeta.classList.add("is-visible");
        flyer.style.opacity = "0";
        pre.classList.add("is-done");
        document.body.classList.remove("is-preloading");
      }, 2820)
    );
  }

  /* ------------------------------------------------------------
     2. 60FPS WARM SUNLIGHT DUST MOTES CANVAS
     ------------------------------------------------------------ */
  function initDustCanvas() {
    const canvas = document.getElementById("dust-canvas");
    if (!canvas || prefersReduced) return;
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", resize, { passive: true });

    const count = 42;
    const motes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.9 + Math.random() * 2.1,
      vx: (Math.random() - 0.35) * 0.28,
      vy: -0.08 - Math.random() * 0.22,
      a: 0.14 + Math.random() * 0.34,
      phase: Math.random() * Math.PI * 2,
      hue: Math.random() > 0.45 ? "215, 173, 117" : "169, 187, 168",
    }));

    let rafId = null;
    function tick(t) {
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.x += m.vx + Math.sin(t * 0.0005 + m.phase) * 0.16;
        m.y += m.vy;
        if (m.y < -10) m.y = h + 10;
        if (m.x < -10) m.x = w + 10;
        if (m.x > w + 10) m.x = -10;
        const alpha = m.a * (0.72 + 0.28 * Math.sin(t * 0.0012 + m.phase));
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${m.hue}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
    window.addEventListener("beforeunload", () => rafId && cancelAnimationFrame(rafId));
  }

  /* ------------------------------------------------------------
     3. 3D MOUSE-DRIVEN DESK PARALLAX + MUG STEAM BOOST
     ------------------------------------------------------------ */
  function initDeskParallax() {
    const stage = document.getElementById("desk-stage");
    const hero = document.getElementById("section-desk");
    if (!stage || !hero || prefersReduced) return;

    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;

    hero.addEventListener("mousemove", (e) => {
      const rect = hero.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      ty = nx * 7;
      tx = -ny * 5.5;
    }, { passive: true });

    hero.addEventListener("mouseleave", () => {
      tx = 0;
      ty = 0;
    });

    function animate() {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      stage.style.setProperty("--tilt-x", `${cx.toFixed(2)}deg`);
      stage.style.setProperty("--tilt-y", `${cy.toFixed(2)}deg`);
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);

    const mug = document.getElementById("hs-mug");
    if (mug) {
      mug.addEventListener("mouseenter", () => stage.classList.add("is-mug-hover"));
      mug.addEventListener("mouseleave", () => stage.classList.remove("is-mug-hover"));
    }

    // Populate calendar today date badge dynamically
    const calToday = document.getElementById("hs-calendar-today");
    if (calToday) {
      const now = new Date();
      calToday.textContent = now.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    }
  }

  /* ------------------------------------------------------------
     4. UNIQUE LERPED CUSTOM CURSOR & MAGNETIC PULL
     ------------------------------------------------------------ */
  function initCustomCursor() {
    const fine =
      window.matchMedia &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine || prefersReduced) return;

    const cursor = document.getElementById("v4-cursor");
    const labelEl = document.getElementById("v4-cursor-label");
    if (!cursor || !labelEl) return;

    document.body.classList.add("v4-has-cursor");

    let tx = -200;
    let ty = -200;
    let cx = -200;
    let cy = -200;
    let visible = false;

    let lastClientX = -200;
    let lastClientY = -200;

    function refreshCursorTarget() {
      if (!visible) return;
      const target = document.elementFromPoint(lastClientX, lastClientY);
      const labelled = target && target.closest("[data-cursor-label]");
      const isPen = target && target.closest("#hs-pen");
      const magnet = target && target.closest(".v4-signin-jump, .rail-node");

      cursor.classList.toggle("is-labeled", Boolean(labelled));
      cursor.classList.toggle("is-pen", Boolean(isPen));
      cursor.classList.toggle("is-magnet", Boolean(magnet && !labelled));

      labelEl.textContent = labelled ? (labelled.getAttribute("data-cursor-label") || "") : "";
    }

    document.addEventListener("mousemove", (e) => {
      tx = lastClientX = e.clientX;
      ty = lastClientY = e.clientY;
      if (!visible) {
        visible = true;
        cx = tx;
        cy = ty;
        cursor.classList.add("is-visible");
      }
      refreshCursorTarget();
    }, { passive: true });

    window.addEventListener("scroll", refreshCursorTarget, { passive: true });

    document.addEventListener("mouseleave", () => {
      visible = false;
      cursor.classList.remove("is-visible");
    });

    function loop() {
      cx += (tx - cx) * 0.2;
      cy += (ty - cy) * 0.2;
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    // Subtle magnetic pull on top-right Sign In button
    document.querySelectorAll("[data-magnetic]").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.16;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.16;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* ------------------------------------------------------------
     5. SCROLL-LINKED DYNAMIC BACKGROUNDS & 3D PROGRESS RAIL
     ------------------------------------------------------------ */
  function initScrollJourney() {
    const sections = Array.from(document.querySelectorAll("[data-section-bg]"));
    const nodes = Array.from(document.querySelectorAll(".rail-node"));
    const fill = document.getElementById("scroll-rail-fill");
    const railWrap = document.getElementById("scroll-rail-wrap");
    const header = document.getElementById("v4-header");
    const cursor = document.getElementById("v4-cursor");

    if (nodes.length) {
      nodes.forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetId = btn.getAttribute("data-target");
          const el = targetId && document.getElementById(targetId);
          if (el) el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
        });
      });
    }

    // 3D depth card reveals
    const revealEls = document.querySelectorAll(".reveal-3d");
    if ("IntersectionObserver" in window && !prefersReduced) {
      const revObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in");
              revObs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.18 }
      );
      revealEls.forEach((el) => revObs.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("is-in"));
    }

    // Dynamic section background + dark header/rail switching
    function updateScroll() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, scrollTop / maxScroll));
      if (fill) {
        fill.style.transform = `scaleY(${pct.toFixed(4)})`;
      }

      const probeY = scrollTop + window.innerHeight * 0.45;
      let active = sections[0];
      for (const sec of sections) {
        if (sec.offsetTop <= probeY) active = sec;
      }

      if (active) {
        const bg = active.getAttribute("data-section-bg");
        const mode = active.getAttribute("data-theme-mode") || "light";
        const isDark = mode === "dark";
        if (bg) document.body.style.setProperty("--page-bg", bg);
        document.body.style.setProperty("--page-ink", isDark ? "#EDE8E0" : "#2B2623");
        if (header) header.classList.toggle("is-dark", isDark);
        if (railWrap) railWrap.classList.toggle("is-dark", isDark);
        if (cursor) cursor.classList.toggle("is-on-dark", isDark);

        nodes.forEach((n) => {
          n.classList.toggle("is-active", n.getAttribute("data-target") === active.id);
        });
      }
    }

    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    updateScroll();
  }

  /* ------------------------------------------------------------
     6. CHAPTER 4: ILLUSTRATIVE 90-DAY HEATMAP PREVIEW
     ------------------------------------------------------------ */
  function initHeatmapPreview() {
    const grid = document.getElementById("hm-preview-grid");
    if (!grid) return;
    const pattern = [0, 1, 2, 1, 3, 2, 0, 2, 3, 4, 3, 2, 1, 0, 3, 4, 4, 2, 3, 1, 0, 1, 2, 3, 3, 4, 2, 1];
    let html = "";
    for (let i = 0; i < 91; i++) {
      const lvl = pattern[(i * 7 + (i % 5)) % pattern.length];
      const cls = lvl > 0 ? `hm-sq l${lvl}` : "hm-sq";
      html += `<span class="${cls}" aria-hidden="true"></span>`;
    }
    grid.innerHTML = html;
  }

  /* ------------------------------------------------------------
     7. GOOGLE SIGN-IN (Preserved Exact Backend Flow)
     ------------------------------------------------------------ */
  function initGoogleSignIn() {
    const errBox = document.getElementById("login-error");
    const box = document.getElementById("google-section");
    if (!box) return;

    const GSI_TIMEOUT_MS = 8000;
    let gsiPollTimer = null;

    function showError(msg) {
      if (!errBox) return;
      errBox.textContent = msg;
      errBox.classList.remove("hidden");
    }

    function renderFallback(message) {
      box.innerHTML = `
        <div class="status-note">
          <div>${message}</div>
          <button type="button" id="btn-retry-google" class="btn-retry-gsi">
            Retry Google Sign-In
          </button>
        </div>
      `;
      const retry = document.getElementById("btn-retry-google");
      if (retry) retry.addEventListener("click", reloadScript);
    }

    function reloadScript() {
      window.gsiScriptFailed = false;
      const oldScript = document.getElementById("gsi-script");
      if (oldScript) oldScript.remove();
      box.innerHTML = `<div class="status-note">Loading Google Sign-In...</div>`;
      const script = document.createElement("script");
      script.id = "gsi-script";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onerror = () => { window.gsiScriptFailed = true; };
      document.head.appendChild(script);
      boot();
    }

    async function handleCredential(response) {
      if (errBox) errBox.classList.add("hidden");
      try {
        const res = await fetch("/api/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credential: response.credential }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Google sign-in failed");
        window.location.href = "/dashboard";
      } catch (err) {
        showError(err.message);
      }
    }

    function renderButton(cfg) {
      if (!window.google || !window.google.accounts || !window.google.accounts.id || !cfg) return;
      box.innerHTML = "";
      const btnWidth = Math.min(340, Math.max(240, Math.floor((box.clientWidth || 320) - 8)));
      window.google.accounts.id.initialize({
        client_id: cfg.google_client_id,
        callback: handleCredential,
      });
      // Crisp high-contrast outline button on white card (zero dark-on-dark bug)
      window.google.accounts.id.renderButton(box, {
        theme: "outline",
        size: "large",
        shape: "rectangular",
        width: btnWidth,
        text: "continue_with",
      });
    }

    async function boot() {
      if (gsiPollTimer) {
        clearInterval(gsiPollTimer);
        gsiPollTimer = null;
      }
      try {
        const res = await fetch("/api/auth/config");
        if (!res.ok) throw new Error("Config request failed");
        const cfg = await res.json();
        if (!cfg.google_enabled) {
          box.innerHTML = `<div class="status-note">Add <code>GOOGLE_CLIENT_ID</code> in environment settings to enable Google Sign-In.</div>`;
          return;
        }
        const startedAt = Date.now();
        if (window.google && window.google.accounts && window.google.accounts.id) {
          renderButton(cfg);
          return;
        }
        gsiPollTimer = setInterval(() => {
          if (window.google && window.google.accounts && window.google.accounts.id) {
            clearInterval(gsiPollTimer);
            gsiPollTimer = null;
            renderButton(cfg);
          } else if (window.gsiScriptFailed || Date.now() - startedAt >= GSI_TIMEOUT_MS) {
            clearInterval(gsiPollTimer);
            gsiPollTimer = null;
            const message = window.gsiScriptFailed
              ? "Google Sign-In could not load (blocked or offline). Check your connection and retry."
              : "Google Sign-In timed out. Check your connection or ad blocker, then retry.";
            renderFallback(message);
          }
        }, 100);
      } catch (_) {
        renderFallback("Could not load Google Sign-In config.");
      }
    }

    boot();
  }

  document.addEventListener("DOMContentLoaded", () => {
    initDustCanvas();
    initDeskParallax();
    initCustomCursor();
    initScrollJourney();
    initHeatmapPreview();
    initGoogleSignIn();
    runPreloader();
  });
})();
