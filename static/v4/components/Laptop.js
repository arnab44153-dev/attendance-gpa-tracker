/*
  PulseTrack v4.0 — Laptop Component (Body, Hinge & Cinematic Screen Zoom-In)
  Coordinates measured from desk-hero.jpeg (viewBox 0 0 1000 1000):
  - Outer lid: x 198–534, y 295–512
  - Inner glass screen: M211,308 L508,304 L521,493 L222,509 Z
  Hover: body lifts 3-5px with edge highlight + travelling screen sheen +
  palette-matched "Explore Developer" prompt (no dark generic floating box).
  Click: cinematic camera push-in keeping the physical bezel visible as a frame
  around the expanding Developer Details view. Scroll-up, Back button, Escape,
  or browser popstate smoothly reverses the zoom without reloading.
*/
export function createLaptop({ svgLayer, stageWrap, deskStage, manager, onZoomChange }) {
  const ns = "http://www.w3.org/2000/svg";

  // 1. Body/Hinge subtle rim highlight group
  const bodyGroup = document.createElementNS(ns, "g");
  bodyGroup.setAttribute("class", "obj-laptop-body");
  bodyGroup.setAttribute("data-desk-obj", "laptop-body");
  bodyGroup.innerHTML = `
    <path class="laptop-contact-shadow"
      d="M214,622 L626,574 L610,592 L226,634 Z"
      fill="rgba(43,38,35,0.12)" />
    <path class="laptop-chassis-rim"
      d="M202,300 Q201,294 210,294 L506,292 Q518,292 520,302 L532,494 Q532,502 522,503 L222,516 Q210,516 209,506 Z"
      fill="none" stroke="rgba(111,138,112,0)" stroke-width="2.5" />
    <path class="laptop-hinge-glint"
      d="M226,512 L516,498" stroke="rgba(215,173,117,0.35)" stroke-width="2.4" stroke-linecap="round" />
  `;

  // 2. Interactive Screen glass group (clicks zoom into Developer Details)
  const screenGroup = document.createElementNS(ns, "g");
  screenGroup.setAttribute("class", "obj-laptop-screen");
  screenGroup.setAttribute("data-desk-obj", "laptop-screen");
  screenGroup.setAttribute("role", "button");
  screenGroup.setAttribute("tabindex", "0");
  screenGroup.setAttribute("aria-label", "Explore Developer Details inside laptop screen");
  screenGroup.innerHTML = `
    <defs>
      <clipPath id="pt-laptop-screen-clip">
        <path d="M214,311 L504,307 L517,489 L225,504 Z" />
      </clipPath>
      <linearGradient id="pt-screen-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="rgba(255,252,247,0)" />
        <stop offset="46%" stop-color="rgba(255,252,247,0.36)" />
        <stop offset="56%" stop-color="rgba(215,173,117,0.22)" />
        <stop offset="100%" stop-color="rgba(255,252,247,0)" />
      </linearGradient>
    </defs>
    <path class="laptop-screen-hit"
      d="M214,311 L504,307 L517,489 L225,504 Z"
      fill="rgba(201,207,189,0.01)" stroke="rgba(111,138,112,0)" stroke-width="2" />
    <g clip-path="url(#pt-laptop-screen-clip)" pointer-events="none">
      <rect class="laptop-screen-glow" x="200" y="295" width="330" height="220"
        fill="rgba(251,247,242,0.08)" opacity="0" />
      <rect class="laptop-screen-sheen-bar" x="-120" y="280" width="160" height="260"
        transform="skewX(-22)" fill="url(#pt-screen-sheen)" opacity="0" />
      <circle class="laptop-alive-dot" cx="491" cy="326" r="4.5" fill="#6F8A70" />
      <circle class="laptop-alive-ring" cx="491" cy="326" r="9" fill="none" stroke="#6F8A70" stroke-width="1.2" opacity="0.4" />
      <g class="laptop-explore-badge" transform="translate(362,456)" opacity="0">
        <rect x="-78" y="-15" width="156" height="30" rx="15"
          fill="rgba(251,247,242,0.92)" stroke="#6F8A70" stroke-width="1.4" />
        <text x="0" y="4" text-anchor="middle"
          font-family="'Share Tech Mono', monospace" font-size="10.5"
          letter-spacing="1.4" fill="#2B2623">EXPLORE DEVELOPER</text>
      </g>
    </g>
  `;

  svgLayer.appendChild(bodyGroup);
  svgLayer.appendChild(screenGroup);

  let isZoomed = false;
  let savedScrollY = 0;

  const bezelModal = document.getElementById("laptop-dev-portal");
  const devScroller = document.getElementById("laptop-dev-scroll");
  const devBackBtn = document.getElementById("laptop-dev-back");

  const setHover = (on) => {
    if (isZoomed) return;
    bodyGroup.classList.toggle("is-hover", on);
    screenGroup.classList.toggle("is-hover", on);
    if (on) {
      // Keep cursor as sleek magnifying lens without duplicating the screen's own badge text
      manager.setHovered("laptop-screen", "laptop", "");
      manager.pulseGust(0.35);
    } else {
      manager.clearHovered("laptop-screen");
    }
  };

  function computeZoomTransform() {
    // Target the inner screen center (SVG coords 365, 405 out of 1000x1000)
    const stageRect = deskStage.getBoundingClientRect();
    const sx = stageRect.left + stageRect.width * 0.365;
    const sy = stageRect.top + stageRect.height * 0.405;
    const vx = window.innerWidth / 2;
    const vy = window.innerHeight / 2;
    // Scale so the physical laptop bezel frames the viewport nicely (~92% of viewport width/height)
    const laptopW = stageRect.width * 0.31;
    const laptopH = stageRect.height * 0.2;
    const scale = Math.max(
      1.8,
      Math.min(
        (window.innerWidth * 0.88) / Math.max(120, laptopW),
        (window.innerHeight * 0.86) / Math.max(100, laptopH)
      )
    );
    const tx = vx - sx;
    const ty = vy - sy;
    return `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  }

  function openZoom(pushState = true) {
    if (isZoomed || manager.isLocked("zoom")) return;
    if (!manager.acquire("zoom")) return;
    savedScrollY = window.scrollY;
    isZoomed = true;
    manager.clearHovered();
    setHover(false);

    if (onZoomChange) onZoomChange(true);
    manager.pauseScroll();
    document.body.classList.add("is-laptop-zoomed");

    // Reset desk 3D tilt flat before zooming into bezel
    deskStage.style.setProperty("--tilt-x", "0deg");
    deskStage.style.setProperty("--tilt-y", "0deg");
    deskStage.style.transformOrigin = "36.5% 40.5%";

    // Apply zoom transform straight into laptop bezel frame
    const stageRect = deskStage.getBoundingClientRect();
    const originX = stageRect.left + stageRect.width * 0.365;
    const originY = stageRect.top + stageRect.height * 0.405;
    const vx = window.innerWidth / 2;
    const vy = window.innerHeight / 2;
    const screenW = stageRect.width * 0.3;
    const screenH = stageRect.height * 0.195;
    const scale = Math.min(
      (window.innerWidth * 0.92) / Math.max(120, screenW),
      (window.innerHeight * 0.88) / Math.max(100, screenH)
    );
    stageWrap.style.transition = manager.prefersReduced
      ? "none"
      : "transform 860ms cubic-bezier(0.22, 1, 0.36, 1)";
    stageWrap.style.transformOrigin = `${originX}px ${originY}px`;
    stageWrap.style.transform = `translate3d(${(vx - originX).toFixed(1)}px, ${(vy - originY).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;

    const delay = manager.prefersReduced ? 0 : 420;
    setTimeout(() => {
      if (bezelModal) {
        bezelModal.classList.add("is-open");
        bezelModal.setAttribute("aria-hidden", "false");
        if (devScroller) devScroller.scrollTop = 0;
        if (devBackBtn) devBackBtn.focus({ preventScroll: true });
      }
      manager.release("zoom");
    }, delay);

    if (pushState && window.history && window.history.pushState) {
      window.history.pushState({ pulsetrackView: "developer" }, "", "#developer-view");
    }
  }

  function closeZoom(popState = false) {
    if (!isZoomed || manager.isLocked("zoom")) return;
    if (!manager.acquire("zoom")) return;

    if (bezelModal) {
      bezelModal.classList.remove("is-open");
      bezelModal.setAttribute("aria-hidden", "true");
    }

    const waitClose = manager.prefersReduced ? 0 : 180;
    setTimeout(() => {
      stageWrap.style.transition = manager.prefersReduced
        ? "none"
        : "transform 760ms cubic-bezier(0.22, 1, 0.36, 1)";
      stageWrap.style.transform = "translate3d(0, 0, 0) scale(1)";

      setTimeout(() => {
        stageWrap.style.transition = "";
        stageWrap.style.transformOrigin = "";
        stageWrap.style.transform = "";
        document.body.classList.remove("is-laptop-zoomed");
        isZoomed = false;
        bodyGroup.classList.remove("is-hover");
        screenGroup.classList.remove("is-hover");
        if (document.activeElement === screenGroup) screenGroup.blur();
        manager.clearHovered("laptop-screen");
        manager.resumeScroll();
        if (onZoomChange) onZoomChange(false);
        window.scrollTo({ top: savedScrollY, behavior: "auto" });
        manager.release("zoom");
      }, manager.prefersReduced ? 0 : 760);
    }, waitClose);

    if (!popState && window.location.hash === "#developer-view" && window.history?.back) {
      // Clear hash cleanly without re-triggering loop
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }

  screenGroup.addEventListener("mouseenter", () => setHover(true));
  screenGroup.addEventListener("mouseleave", () => setHover(false));
  screenGroup.addEventListener("focus", () => setHover(true));
  screenGroup.addEventListener("blur", () => setHover(false));
  screenGroup.addEventListener("click", (e) => {
    e.preventDefault();
    openZoom(true);
  });
  screenGroup.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openZoom(true);
    }
  });

  if (devBackBtn) {
    devBackBtn.addEventListener("click", () => closeZoom(false));
  }

  // Smooth scroll-back upward inside developer screen exits bezel zoom
  if (devScroller) {
    let upwardAccum = 0;
    devScroller.addEventListener(
      "wheel",
      (e) => {
        if (!isZoomed) return;
        if (devScroller.scrollTop <= 2 && e.deltaY < -14) {
          upwardAccum += Math.abs(e.deltaY);
          if (upwardAccum >= 80) {
            upwardAccum = 0;
            closeZoom(false);
          }
        } else {
          upwardAccum = 0;
        }
      },
      { passive: true }
    );
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isZoomed) closeZoom(false);
  });

  window.addEventListener("popstate", () => {
    if (isZoomed && window.location.hash !== "#developer-view") {
      closeZoom(true);
    }
  });

  // Expose helper for programmatic tests / scroll button
  return {
    openZoom,
    closeZoom,
    isZoomed: () => isZoomed,
    computeZoomTransform,
  };
}
