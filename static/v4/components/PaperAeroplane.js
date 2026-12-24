/*
  PulseTrack v4.0 — Hand-Drawn Paper Aeroplane Component
  Matches the attached blush-cream folded paper sketch with delicate ink hatching
  and a playful looping flight trail drifting smoothly across the hero viewport!
  - Ambient wind glide: smoothly banks & waves along curved organic wind paths.
  - Hover: banks playfully with gentle wind boost around pointer.
  - Click: fun mini loop-de-loop swoosh + sunlit dust sparkles burst!
  - Swipe-to-Gust coupling: brisk pointer swipes nudge flight trajectory!
  - Clean cancellation on pointerleave/pointercancel (zero buffering or stuck loops).
*/
export function createPaperAeroplane({ heroEl, manager }) {
  if (!heroEl) return null;

  const wrapper = document.createElement("div");
  wrapper.id = "paper-aeroplane-layer";
  wrapper.className = "paper-plane-layer";
  wrapper.setAttribute("aria-hidden", "true");

  wrapper.innerHTML = `
    <svg class="paper-plane-trail-svg" aria-hidden="true">
      <path id="paper-plane-trail-path" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="5 7" />
    </svg>
    <div id="paper-plane-actor" class="paper-plane-actor" data-desk-obj="paper-aeroplane" role="button" tabindex="0" aria-label="Paper aeroplane — hover to bank, click for loop-de-loop">
      <svg viewBox="0 0 120 76" width="84" height="53" fill="none" aria-hidden="true" class="paper-plane-svg">
        <!-- Speed lines on wing edge -->
        <line x1="14" y1="30" x2="26" y2="54" stroke="var(--plane-ink, #3E322D)" stroke-width="1" opacity="0.45" />
        <line x1="10" y1="36" x2="20" y2="56" stroke="var(--plane-ink, #3E322D)" stroke-width="0.9" opacity="0.32" />
        <!-- Lower fold shadow -->
        <path d="M8,16 L60,54 L66,42 L106,36 Z" fill="var(--plane-shade, #E9CECA)" stroke="var(--plane-ink, #3E322D)" stroke-width="1.8" stroke-linejoin="round" />
        <!-- Left lower wing -->
        <path d="M8,16 L36,64 L54,48 Z" fill="var(--plane-body, #F8E8E4)" stroke="var(--plane-ink, #3E322D)" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Hatching marks inside fold -->
        <path d="M40,56 L48,49 M44,58 L52,51 M56,49 L64,44 M62,48 L69,43" stroke="var(--plane-ink, #3E322D)" stroke-width="0.9" opacity="0.45" />
        <!-- Main top right wing -->
        <path d="M8,16 L108,32 L64,42 Z" fill="var(--plane-top, #FBF4F2)" stroke="var(--plane-ink, #3E322D)" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Center ridge crease -->
        <path d="M8,16 L66,42" stroke="var(--plane-ink, #3E322D)" stroke-width="1.5" />
      </svg>
    </div>
  `;

  heroEl.appendChild(wrapper);

  const actor = wrapper.querySelector("#paper-plane-actor");
  const trailSvg = wrapper.querySelector(".paper-plane-trail-svg");
  const trailPath = wrapper.querySelector("#paper-plane-trail-path");

  if (manager.prefersReduced) {
    actor.style.transform = "translate3d(72vw, 24vh, 0) rotate(-12deg)";
    return { wrapper, actor };
  }

  let w = heroEl.clientWidth || window.innerWidth;
  let h = heroEl.clientHeight || window.innerHeight;
  const resize = () => {
    w = heroEl.clientWidth || window.innerWidth;
    h = heroEl.clientHeight || window.innerHeight;
    trailSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  let phase = 0.6;
  let px = w * 0.28;
  let py = h * 0.22;
  let boostVx = 0;
  let boostVy = 0;
  let hovered = false;
  let looping = false;
  let loopStart = 0;
  const trailPts = [];

  // React to Swipe-to-Gust wind nudges
  manager.on("gust", ({ strength = 1, dirX = 1, dirY = 0 }) => {
    boostVx += dirX * strength * 4.5;
    boostVy += dirY * strength * 2.2;
  });

  const onEnter = () => {
    hovered = true;
    actor.classList.add("is-hover");
    manager.setHovered("paper-aeroplane", "interactive");
    boostVy -= 1.8;
  };

  const onLeave = () => {
    hovered = false;
    actor.classList.remove("is-hover");
    manager.clearHovered("paper-aeroplane");
  };

  const triggerLoop = (e) => {
    if (e) e.stopPropagation();
    if (looping) return;
    looping = true;
    loopStart = performance.now();
    manager.triggerClickBurst(px, py);
    manager.pulseGust(0.85, 1, -0.2);
  };

  actor.addEventListener("pointerenter", onEnter);
  actor.addEventListener("pointerleave", onLeave);
  actor.addEventListener("pointercancel", onLeave);
  actor.addEventListener("click", triggerLoop);
  actor.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      triggerLoop(e);
    }
  });

  let lastAngle = 0;
  let rafId = null;

  function tick(now) {
    // Only run heavy frame updates while hero is in/near view
    const heroRect = heroEl.getBoundingClientRect();
    if (heroRect.bottom > -120) {
      phase += hovered ? 0.011 : 0.0068;

      // Graceful looping figure-8 path strictly floating across upper/side sky (never hits headline!)
      const baseTx = w * (0.5 + 0.4 * Math.sin(phase));
      const baseTy = h * (0.29 + 0.08 * Math.sin(phase * 2.1) + 0.04 * Math.cos(phase * 1.4));

      // Damp gust nudges gently
      boostVx *= 0.94;
      boostVy *= 0.94;

      const prevX = px;
      const prevY = py;

      if (looping) {
        const lp = Math.min(1, (now - loopStart) / 960);
        const loopAng = lp * Math.PI * 2;
        px = baseTx + Math.cos(loopAng) * 56;
        py = baseTy - Math.sin(loopAng) * 56;
        lastAngle = (loopAng * 180) / Math.PI - 12;
        if (lp >= 1) looping = false;
      } else {
        px += ((baseTx + boostVx * 8) - px) * 0.085;
        py += ((baseTy + boostVy * 8) - py) * 0.085;
        const dx = px - prevX;
        const dy = py - prevY;
        const targetAng = Math.hypot(dx, dy) > 0.15
          ? (Math.atan2(dy, dx) * 180) / Math.PI
          : lastAngle;
        // Plane SVG nose points left-up (~18deg offset); rotate smoothly so nose leads travel
        const flip = dx >= 0 ? -1 : 1;
        lastAngle = Math.max(-28, Math.min(28, dy * 6));
        actor.dataset.dir = flip === -1 ? "right" : "left";
        void targetAng;
      }

      const scaleX = actor.dataset.dir === "right" ? -1 : 1;
      const bank = hovered ? 1.1 : 1;
      actor.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(scaleX * bank).toFixed(2)}, ${bank.toFixed(2)}) rotate(${lastAngle.toFixed(1)}deg)`;

      // Update fading dashed ink loop trail
      trailPts.push({ x: px, y: py });
      if (trailPts.length > 36) trailPts.shift();
      if (trailPts.length > 2) {
        let d = `M ${trailPts[0].x.toFixed(1)} ${trailPts[0].y.toFixed(1)}`;
        for (let i = 1; i < trailPts.length; i++) {
          d += ` L ${trailPts[i].x.toFixed(1)} ${trailPts[i].y.toFixed(1)}`;
        }
        trailPath.setAttribute("d", d);
      }
    }

    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);
  window.addEventListener("beforeunload", () => rafId && cancelAnimationFrame(rafId));

  return { wrapper, actor, triggerLoop };
}
