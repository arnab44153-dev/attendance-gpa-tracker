/*
  PulseTrack v3.1 — Theme Engine & Tactile Cursor
  - Persists theme under localStorage key "pulsetrack_theme" (default: "dark")
  - Applies data-theme="dark" | "light" immediately to prevent theme flash
  - Subtle desktop-only custom cursor ring that respects touch & reduced motion
*/
(function () {
  const THEME_KEY = "pulsetrack_theme";

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === "light" ? "light" : "dark";
    } catch (_) {
      return "dark";
    }
  }

  function applyTheme(theme, persist = false) {
    const resolved = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", resolved);
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, resolved);
      } catch (_) {}
    }
    updateToggleButtons(resolved);
    window.dispatchEvent(new CustomEvent("pulsetrack:themechange", { detail: { theme: resolved } }));
  }

  function updateToggleButtons(theme) {
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      const isLight = theme === "light";
      btn.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
      btn.setAttribute("title", isLight ? "Switch to dark mode" : "Switch to light mode");
      btn.setAttribute("data-current-theme", theme);
      const sun = btn.querySelector(".icon-sun");
      const moon = btn.querySelector(".icon-moon");
      if (sun && moon) {
        sun.classList.toggle("hidden", !isLight);
        moon.classList.toggle("hidden", isLight);
      }
      const label = btn.querySelector(".theme-label");
      if (label) {
        label.textContent = isLight ? "Light" : "Dark";
      }
    });
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(current === "dark" ? "light" : "dark", true);
  }

  // Apply immediately before first paint
  applyTheme(getSavedTheme(), false);

  window.PulseTrackTheme = {
    get: () => document.documentElement.getAttribute("data-theme") || "dark",
    set: (t) => applyTheme(t, true),
    toggle: toggleTheme,
    key: THEME_KEY,
  };

  function initCustomCursor() {
    if (window.PulseTrackStudioCursor) return;
    const supportsFinePointer =
      window.matchMedia &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!supportsFinePointer || prefersReduced) return;

    const ring = document.createElement("div");
    ring.className = "pt-cursor-ring";
    ring.setAttribute("aria-hidden", "true");
    document.body.appendChild(ring);

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let rafId = null;
    let visible = false;

    const interactiveSel =
      "a, button, summary, [role='tab'], [role='button'], .hm-cell, .day-pill, .btn, .nav-tab, .footer-link, .profile-pill, input[type='checkbox']";
    const textSel =
      "input[type='text'], input[type='number'], input[type='date'], input[type='time'], input[type='search'], input[type='email'], textarea, select";

    function render() {
      currentX += (targetX - currentX) * 0.24;
      currentY += (targetY - currentY) * 0.24;
      ring.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
      if (Math.abs(targetX - currentX) > 0.1 || Math.abs(targetY - currentY) > 0.1) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = null;
      }
    }

    function schedule() {
      if (rafId === null) rafId = requestAnimationFrame(render);
    }

    document.addEventListener("mousemove", (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        currentX = targetX;
        currentY = targetY;
        ring.classList.add("is-visible");
      }
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const isText = el && el.closest(textSel);
      const isInteractive = el && !isText && el.closest(interactiveSel);
      ring.classList.toggle("is-text", Boolean(isText));
      ring.classList.toggle("is-hover", Boolean(isInteractive));
      schedule();
    }, { passive: true });

    document.addEventListener("mouseleave", () => {
      visible = false;
      ring.classList.remove("is-visible", "is-hover", "is-down");
    });

    document.addEventListener("mousedown", () => {
      ring.classList.add("is-down");
    });

    document.addEventListener("mouseup", () => {
      ring.classList.remove("is-down");
    });

    document.addEventListener("blur", () => {
      visible = false;
      ring.classList.remove("is-visible");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    updateToggleButtons(getSavedTheme());
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", toggleTheme);
    });
    initCustomCursor();
  });
})();
