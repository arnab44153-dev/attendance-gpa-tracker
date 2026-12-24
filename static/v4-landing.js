/*
  PulseTrack v4.0 — Visual Polish & Fun Factor Orchestrator (15-Skill Architecture)
  - 01 / Logo Cutout Reveal pre-loader (FLIP-docked to top-left header)
  - Vanta.js FOG matte ambient WebGL layer (three@r134, safe fallback)
  - Shifting diagonal warm sunbeams + swipe-to-gust wind + click-burst sand ripples
  - Pure Liquid Cursor Reveal (zero black floating hover pills!)
  - 14 modular interactive desk objects + cinematic Laptop bezel zoom-in
  - Lenis silky inertia scroll tightly synced to GSAP ScrollTrigger + 3D scroll rail
  - Signature text effects: Letter Dodge (hero) + Outline Fill & Ink Bleed (sections)
  - Preserved Google Identity Services auth flow (zero demo login, zero GPA)
*/
import { InteractionManager } from "./v4/InteractionManager.js";
import { DesktopEnvironment } from "./v4/DesktopEnvironment.js";
import { CustomCursor } from "./v4/CustomCursor.js";
import { DesktopScene } from "./v4/DesktopScene.js";
import { initLetterDodge, initOutlineFillAndInkBleed } from "./v4/TextEffects.js";
import { ScrollChoreography } from "./v4/ScrollChoreography.js";

const prefersReduced =
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------
   1. 01 / LOGO CUTOUT PRE-LOADER (~2.7s timeline)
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

function runPreloader(manager) {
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
    manager.pulseGust(1.3);
  };

  if (skipBtn) skipBtn.addEventListener("click", stopAll);

  timers.push(setTimeout(() => { if (!cancelled) pre.classList.add("stage-split"); }, 460));
  timers.push(setTimeout(() => { if (!cancelled) pre.classList.add("stage-cutout"); }, 1100));
  timers.push(
    setTimeout(() => {
      if (cancelled) return;
      pre.classList.add("stage-expand");
      manager.pulseGust(1.55);
      if (hdrLogo) {
        const toRect = hdrLogo.getBoundingClientRect();
        flyer.style.transition = "all 700ms cubic-bezier(0.16, 1, 0.3, 1)";
        flyer.style.left = `${toRect.left}px`;
        flyer.style.top = `${toRect.top}px`;
        flyer.style.right = "auto";
        flyer.style.bottom = "auto";
        flyer.style.width = `${toRect.width}px`;
        flyer.style.height = `${toRect.height}px`;
        flyer.style.transform = "translate3d(0, 0, 0)";
      }
      if (heroCopy) heroCopy.classList.add("is-revealed");
    }, 1980)
  );
  timers.push(
    setTimeout(() => {
      if (cancelled) return;
      if (hdrLogo) hdrLogo.classList.add("is-docked");
      if (hdrMeta) hdrMeta.classList.add("is-visible");
      flyer.style.opacity = "0";
      pre.classList.add("is-done");
      document.body.classList.remove("is-preloading");
    }, 2740)
  );
}

/* ------------------------------------------------------------
   2. VANTA.JS MATTE AMBIENT LAYER (three@r134, safe fallback)
   ------------------------------------------------------------ */
function initVantaAmbient(manager) {
  const el = document.getElementById("vanta-bg");
  if (!el || prefersReduced) return null;

  let vantaInstance = null;
  let retries = 0;

  const paletteFor = (mode) =>
    mode === "dark"
      ? { highlightColor: 0x3a332d, midtoneColor: 0x241f1c, lowlightColor: 0x181513, baseColor: 0x181513 }
      : { highlightColor: 0xf3ece1, midtoneColor: 0xeae1d3, lowlightColor: 0xbecdc0, baseColor: 0xf3ece1 };

  const mount = () => {
    if (!window.VANTA || !window.VANTA.FOG || !window.THREE) {
      if (++retries < 16) setTimeout(mount, 250);
      return;
    }
    try {
      vantaInstance = window.VANTA.FOG({
        el,
        THREE: window.THREE,
        mouseControls: true,
        touchControls: false,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        blurFactor: 0.72,
        speed: 0.42,
        zoom: 0.85,
        ...paletteFor(manager.themeMode),
      });
    } catch (_) {
      vantaInstance = null;
    }
  };

  mount();

  manager.on("theme", (mode) => {
    if (vantaInstance && typeof vantaInstance.setOptions === "function") {
      try {
        vantaInstance.setOptions(paletteFor(mode));
      } catch (_) {}
    }
  });

  window.addEventListener("beforeunload", () => {
    if (vantaInstance && typeof vantaInstance.destroy === "function") {
      vantaInstance.destroy();
    }
  });
}

/* ------------------------------------------------------------
   3. LENIS SMOOTH SCROLL + GSAP SCROLLTRIGGER SYNC
   ------------------------------------------------------------ */
function initLenisAndGsap(manager) {
  if (prefersReduced) return null;
  let lenis = null;

  if (window.Lenis) {
    lenis = new window.Lenis({
      autoRaf: false,
      lerp: 0.09,
      smoothWheel: true,
    });
    manager.setLenis(lenis);

    if (window.gsap && window.ScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      lenis.on("scroll", window.ScrollTrigger.update);
      window.gsap.ticker.add((time) => lenis.raf(time * 1000));
      window.gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => {
        lenis.raf(t);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
  }

  // Hook all hash anchor links through Lenis when active
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (!href || href.length < 2) return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { offset: 0 });
      else target.scrollIntoView({ behavior: "smooth" });
    });
  });

  return lenis;
}

/* ------------------------------------------------------------
   4. SHIFTING SUNBEAMS PARALLAX + CLICK BURST ON OPEN DESK
   ------------------------------------------------------------ */
function initFunAtmosphereInteractions(manager) {
  const hero = document.getElementById("section-desk");
  const beams = document.getElementById("sunbeams");
  if (!hero) return;

  if (beams && !prefersReduced) {
    let bx = 0;
    let tx = 0;
    hero.addEventListener("mousemove", (e) => {
      tx = ((e.clientX / window.innerWidth) - 0.5) * 44;
    }, { passive: true });
    const step = () => {
      bx += (tx - bx) * 0.05;
      beams.style.transform = `translate3d(${bx.toFixed(1)}px, 0, 0)`;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Click anywhere on open desk space -> subtle sunlit sand burst ripple!
  hero.addEventListener("click", (e) => {
    if (e.target.closest("[data-desk-obj], a, button, .laptop-dev-portal")) return;
    manager.triggerClickBurst(e.clientX, e.clientY);
  });
}

/* ------------------------------------------------------------
   5. SCROLL-LINKED DYNAMIC BACKGROUNDS, THEME COHERENCE & 3D RAIL
   ------------------------------------------------------------ */
function initScrollJourney(manager, lenis) {
  const sections = Array.from(document.querySelectorAll("[data-section-bg]"));
  const nodes = Array.from(document.querySelectorAll(".rail-node"));
  const fill = document.getElementById("scroll-rail-fill");
  const railWrap = document.getElementById("scroll-rail-wrap");
  const header = document.getElementById("v4-header");

  nodes.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const el = targetId && document.getElementById(targetId);
      if (!el) return;
      if (lenis) lenis.scrollTo(el, { offset: 0 });
      else el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
    });
  });

  // Trigger signature chapter animations when entering viewport
  const revealEls = document.querySelectorAll(".reveal-3d, [data-sig-chapter]");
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
      { threshold: 0.16 }
    );
    revealEls.forEach((el) => revObs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-in"));
  }

  // Interactive Chapter 2 Timetable split-flap preview
  const ttBtns = document.querySelectorAll(".tt-switch-btn");
  const ttCard = document.getElementById("tt-demo-body");
  ttBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      ttBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (!ttCard) return;
      ttCard.classList.remove("is-flap");
      void ttCard.offsetWidth;
      ttCard.classList.add("is-flap");
      const mode = btn.dataset.ttMode;
      ttCard.innerHTML =
        mode === "weekly"
          ? `
            <div class="tt-weekly-mini">
              <div><strong>Mon</strong><span>3 classes</span></div>
              <div><strong>Tue</strong><span>4 classes</span></div>
              <div><strong>Wed</strong><span>2 classes</span></div>
              <div><strong>Thu</strong><span>3 classes</span></div>
              <div><strong>Fri</strong><span>2 classes</span></div>
              <div><strong>Sat</strong><span>Lab (2x)</span></div>
            </div>
          `
          : `
            <div class="preview-row">
              <div class="preview-row-top">
                <span class="preview-row-name">09:30–10:30 &middot; Algorithms</span>
                <span class="preview-pill safe">Attended</span>
              </div>
            </div>
            <div class="preview-row">
              <div class="preview-row-top">
                <span class="preview-row-name">11:30–13:30 &middot; Systems Lab (2x)</span>
                <span class="preview-pill warn">Starts soon</span>
              </div>
            </div>
          `;
    });
  });

  // Interactive Chapter 3 Task ink-strike checklist toggle
  document.querySelectorAll(".task-sub-row").forEach((row) => {
    row.addEventListener("click", () => {
      row.classList.toggle("done");
      const chk = row.querySelector(".task-check");
      if (chk) {
        chk.classList.toggle("checked");
        chk.textContent = chk.classList.contains("checked") ? "✓" : "";
      }
    });
  });

  function updateScroll() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(1, Math.max(0, scrollTop / maxScroll));
    if (fill) fill.style.transform = `scaleY(${pct.toFixed(4)})`;
    if (railWrap) railWrap.classList.toggle("is-converged", pct > 0.91);

    const probeY = window.innerHeight * 0.48;
    let active = sections[0];
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= probeY) active = sec;
    }

  if (active) {
      const globalTheme = document.body.getAttribute("data-global-theme") || "light";
      const isDark = globalTheme === "dark";
      const bg = isDark
        ? (active.id === "section-signin" ? "#181513" : "#1A1714")
        : (active.id === "section-attendance" ? "#E8EEE7"
          : active.id === "section-timetable" ? "#EFE8DB"
          : active.id === "section-tasks" ? "#F1E3DA"
          : active.id === "section-heatmap" ? "#E5EDE7"
          : active.id === "section-signin" ? "#EAE1D3"
          : "#F3ECE1");
      if (bg) document.body.style.setProperty("--page-bg", bg);
      document.body.style.setProperty("--page-ink", isDark ? "#EDE8E0" : "#241F1C");
      document.body.setAttribute("data-active-mode", globalTheme);
      if (header) header.classList.toggle("is-dark", isDark);
      if (railWrap) railWrap.classList.toggle("is-dark", isDark);
      manager.setThemeMode(globalTheme);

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
   6. CHAPTER 4: 90-DAY HEATMAP WITH 3D ISOMETRIC WAVE + RIPPLE HOVER
   ------------------------------------------------------------ */
function initHeatmapPreview() {
  const grid = document.getElementById("hm-preview-grid");
  if (!grid) return;
  const pattern = [0, 1, 2, 1, 3, 2, 0, 2, 3, 4, 3, 2, 1, 0, 3, 4, 4, 2, 3, 1, 0, 1, 2, 3, 3, 4, 2, 1];
  const cols = 13;
  const rows = 7;
  let html = "";
  for (let i = 0; i < cols * rows; i++) {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const lvl = pattern[(i * 7 + (i % 5)) % pattern.length];
    const cls = lvl > 0 ? `hm-sq l${lvl}` : "hm-sq";
    const delay = col * 36 + row * 24;
    html += `<span class="${cls}" data-c="${col}" data-r="${row}" style="--wave-delay:${delay}ms" aria-hidden="true"></span>`;
  }
  grid.innerHTML = html;

  const cells = Array.from(grid.querySelectorAll(".hm-sq"));
  grid.addEventListener("mouseover", (e) => {
    const target = e.target.closest(".hm-sq");
    if (!target) return;
    const tc = Number(target.dataset.c);
    const tr = Number(target.dataset.r);
    for (const sq of cells) {
      const d = Math.hypot(Number(sq.dataset.c) - tc, Number(sq.dataset.r) - tr);
      if (d === 0) sq.style.transform = "scale(1.26) translateZ(8px)";
      else if (d <= 1.5) sq.style.transform = "scale(1.12)";
      else if (d <= 2.4) sq.style.transform = "scale(1.04)";
      else sq.style.transform = "";
    }
  });
  grid.addEventListener("mouseleave", () => {
    for (const sq of cells) sq.style.transform = "";
  });
}

/* ------------------------------------------------------------
   7. GOOGLE SIGN-IN (Preserved Exact Backend Flow, Theme-Coherent)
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
        <button type="button" id="btn-retry-google" class="btn-retry-gsi">Retry Google Sign-In</button>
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
      try {
        sessionStorage.removeItem("pulsetrack_v4_intro_seen");
        sessionStorage.setItem("pt_post_login_intro", "1");
      } catch (_) {}
      window.location.href = "/dashboard?welcome=1";
    } catch (err) {
      showError(err.message);
    }
  }

  function renderButton(cfg) {
    if (!window.google || !window.google.accounts || !window.google.accounts.id || !cfg) return;
    box.innerHTML = "";
    const btnWidth = Math.min(340, Math.max(240, Math.floor((box.clientWidth || 320) - 8)));
    const isDark = (document.body.getAttribute("data-global-theme") || "light") === "dark";
    window.google.accounts.id.initialize({
      client_id: cfg.google_client_id,
      callback: handleCredential,
    });
    window.google.accounts.id.renderButton(box, {
      theme: isDark ? "filled_black" : "outline",
      size: "large",
      shape: "rectangular",
      width: btnWidth,
      text: "continue_with",
    });
  }

  async function boot() {
    if (gsiPollTimer) { clearInterval(gsiPollTimer); gsiPollTimer = null; }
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

/* ------------------------------------------------------------
   8. GLOBAL LIGHT / DARK MODE + CIRCULAR DARK MODE WIPE
   ------------------------------------------------------------ */
const THEME_KEY = "pulsetrack_theme";

function applyGlobalTheme(mode, manager) {
  const safe = mode === "dark" ? "dark" : "light";
  const isDark = safe === "dark";
  document.documentElement.setAttribute("data-theme", safe);
  document.body.setAttribute("data-global-theme", safe);
  document.body.setAttribute("data-active-mode", safe);
  document.body.style.setProperty("--page-bg", isDark ? "#181513" : "#F3ECE1");
  document.body.style.setProperty("--page-ink", isDark ? "#EDE8E0" : "#241F1C");

  const header = document.getElementById("v4-header");
  const railWrap = document.getElementById("scroll-rail-wrap");
  const token = document.getElementById("flip-focal-token");
  const toolbar = document.getElementById("floating-toolbar");
  if (header) header.classList.toggle("is-dark", isDark);
  if (railWrap) railWrap.classList.toggle("is-dark", isDark);
  if (token) token.classList.toggle("is-on-dark", isDark);
  if (toolbar) toolbar.classList.toggle("is-dark", isDark);
  manager.setThemeMode(safe);

  // Sync pressed state on toggles
  document.querySelectorAll("#v4-theme-toggle, #ft-theme-toggle").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(isDark));
  });
}

function initGlobalThemeSwitcher(manager) {
  let saved = "light";
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "dark" || stored === "light") saved = stored;
  } catch (_) {}

  applyGlobalTheme(saved, manager);

  const toggleWithWipe = (e) => {
    const current = document.body.getAttribute("data-global-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch (_) {}

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || rect.left + rect.width / 2;
    const y = e.clientY || rect.top + rect.height / 2;
    const maxR = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    if (prefersReduced) {
      applyGlobalTheme(next, manager);
      return;
    }

    if (typeof document.startViewTransition === "function") {
      const vt = document.startViewTransition(() => applyGlobalTheme(next, manager));
      vt.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxR.toFixed(0)}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 620,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      }).catch(() => {});
    } else {
      const overlay = document.getElementById("theme-wipe-overlay");
      if (overlay) {
        overlay.style.background = next === "dark" ? "#161412" : "#F9F4F1";
        overlay.style.setProperty("--wx", `${x}px`);
        overlay.style.setProperty("--wy", `${y}px`);
        overlay.classList.remove("is-wiping");
        void overlay.offsetWidth;
        overlay.classList.add("is-wiping");
        setTimeout(() => applyGlobalTheme(next, manager), 240);
        setTimeout(() => overlay.classList.remove("is-wiping"), 680);
      } else {
        applyGlobalTheme(next, manager);
      }
    }
  };

  document.querySelectorAll("#v4-theme-toggle, #ft-theme-toggle").forEach((btn) => {
    btn.addEventListener("click", toggleWithWipe);
  });
}

/* ------------------------------------------------------------
   9. MARK 3: PREVIEW CARD 3D MICRO-TILT & SHADOW BLOOM
   ------------------------------------------------------------ */
function initCardMicroTilt() {
  if (prefersReduced) return;
  document.querySelectorAll(".preview-card").forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--card-rx", `${(-ny * 3.4).toFixed(2)}deg`);
      card.style.setProperty("--card-ry", `${(nx * 3.8).toFixed(2)}deg`);
    });
    card.addEventListener("mouseleave", () => {
      card.style.setProperty("--card-rx", "0deg");
      card.style.setProperty("--card-ry", "0deg");
    });
  });
}

/* ------------------------------------------------------------
   10. ELASTIC OVERSCROLL & FLOATING TOOLBAR
   ------------------------------------------------------------ */
function initElasticOverscrollAndToolbar(lenis) {
  const toolbar = document.getElementById("floating-toolbar");
  const mainEl = document.querySelector("main");

  if (toolbar) {
    const syncBar = () => {
      const show = window.scrollY > window.innerHeight * 0.62 && !document.body.classList.contains("is-laptop-zoomed");
      toolbar.classList.toggle("is-visible", show);
    };
    window.addEventListener("scroll", syncBar, { passive: true });
    syncBar();

    toolbar.querySelectorAll("[data-ft-target]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const el = document.getElementById(btn.getAttribute("data-ft-target"));
        if (!el) return;
        if (lenis) lenis.scrollTo(el, { offset: 0 });
        else el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
      });
    });
  }

  // Tactile Elastic Overscroll spring at top & bottom boundaries
  if (mainEl && !prefersReduced) {
    let stretch = 0;
    let resetTimer = null;
    window.addEventListener(
      "wheel",
      (e) => {
        if (document.body.classList.contains("is-laptop-zoomed")) return;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const atTop = window.scrollY <= 1 && e.deltaY < 0;
        const atBot = window.scrollY >= maxScroll - 2 && e.deltaY > 0;
        if (!atTop && !atBot) return;

        stretch = Math.max(-36, Math.min(36, stretch - e.deltaY * 0.14));
        mainEl.style.transition = "transform 120ms ease-out";
        mainEl.style.transform = `translate3d(0, ${stretch.toFixed(1)}px, 0)`;

        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          stretch = 0;
          mainEl.style.transition = "transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1)";
          mainEl.style.transform = "translate3d(0, 0, 0)";
        }, 120);
      },
      { passive: true }
    );
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const manager = new InteractionManager();
  const env = new DesktopEnvironment(document.getElementById("dust-canvas"), manager);
  const cursor = new CustomCursor(manager);
  const scene = new DesktopScene({
    heroEl: document.getElementById("section-desk"),
    stageWrap: document.getElementById("desk-stage-wrap"),
    deskStage: document.getElementById("desk-stage"),
    svgLayer: document.getElementById("desk-svg-layer"),
    manager,
  });

  initGlobalThemeSwitcher(manager);
  env.init();
  cursor.init();
  scene.init();
  initFunAtmosphereInteractions(manager);
  initVantaAmbient(manager);
  initLetterDodge(".hero-title", prefersReduced);
  initOutlineFillAndInkBleed(prefersReduced);
  initCardMicroTilt();

  const lenis = initLenisAndGsap(manager);
  const choreography = new ScrollChoreography(manager);
  choreography.init();
  initElasticOverscrollAndToolbar(lenis);
  initScrollJourney(manager, lenis);
  initHeatmapPreview();
  initGoogleSignIn();
  runPreloader(manager);

  window.__PT_DESK__ = { manager, scene, env, cursor, lenis, choreography };
});
