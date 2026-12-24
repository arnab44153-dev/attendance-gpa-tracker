/*
  PulseTrack v4.0 — Pen Component (Writing Interaction)
  Coordinates measured from desk-hero.jpeg:
  Tip (207, 682) -> Cap (409, 646)
  - Subtle idle float
  - Hover lifts pen, rotates to writing angle, tip glides over open notebook
    while drawing an animated ink stroke following the nib
  - Mouse leave stops cleanly (unfinished ink stays faintly until reset)
  - Click plays a smooth handwritten "PulseTrack" demo across the page
*/
export function createPen({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";

  // Ink layer rests ON the open notebook left page
  const inkLayer = document.createElementNS(ns, "g");
  inkLayer.setAttribute("class", "obj-pen-ink-layer");
  inkLayer.setAttribute("pointer-events", "none");
  inkLayer.innerHTML = `
    <path id="pen-live-stroke"
      d="M412,664 C428,648 446,668 468,648 C488,630 508,666 534,644 C554,628 574,654 590,646"
      fill="none" stroke="#C47F5E" stroke-width="2.1" stroke-linecap="round"
      stroke-dasharray="240" stroke-dashoffset="240" opacity="0" />
    <text id="pen-signature-text"
      x="426" y="704"
      font-family="'Exo 2', sans-serif" font-size="19" font-weight="600"
      font-style="italic" letter-spacing="0.4"
      fill="#4A423B" opacity="0">PulseTrack</text>
  `;
  svgLayer.appendChild(inkLayer);

  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-pen");
  group.setAttribute("data-desk-obj", "pen");

  // Drawn to match exact silhouette & warm cream/taupe palette
  // Visual sub-group moves freely while FIXED hitbox stays anchored -> ZERO pointerleave flicker!
  group.innerHTML = `
    <g class="pen-motion-group" pointer-events="none">
      <path class="pen-shadow"
        d="M210,690 L408,655 L412,661 L212,695 Z"
        fill="rgba(43,38,35,0.14)" />
      <g class="pen-body-visual">
        <path d="M234,672 L396,641 Q406,639 408,647 Q409,654 399,656 L236,685 Z"
          fill="#F4EDE4" stroke="#5A514A" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M242,674 L388,646" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.65" />
        <path d="M258,668 L262,681" stroke="#4D8B6F" stroke-width="2.2" />
        <path d="M342,647 L390,638 Q396,637 397,642" fill="none" stroke="#9C8F82" stroke-width="2.2" stroke-linecap="round" />
        <path d="M234,672 L207,682 L236,685 Z"
          fill="#E9E0D5" stroke="#5A514A" stroke-width="1.6" stroke-linejoin="round" />
        <circle cx="207" cy="682" r="2.2" fill="#2B2623" />
      </g>
    </g>
    <!-- FIXED Hitbox (never moves or buffers!) -->
    <polygon class="pen-hit-zone" points="196,660 418,622 424,668 202,702"
      fill="transparent" role="button" tabindex="0"
      aria-label="Pen — hover to write ink, click for PulseTrack signature" />
  `;

  svgLayer.appendChild(group);

  const motionGroup = group.querySelector(".pen-motion-group");
  const hitZone = group.querySelector(".pen-hit-zone");
  const liveStroke = inkLayer.querySelector("#pen-live-stroke");
  const sigText = inkLayer.querySelector("#pen-signature-text");
  let animId = null;
  let demoTimer = null;
  let demoRunning = false;
  let currentDash = 240;

  const stopAnim = () => {
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    if (demoTimer) {
      clearTimeout(demoTimer);
      demoTimer = null;
    }
  };

  function runWriteHover() {
    if (demoRunning || manager.prefersReduced) return;
    stopAnim();
    group.classList.add("is-writing");
    liveStroke.style.opacity = "0.9";
    const startDash = currentDash;
    const start = performance.now();
    const dur = 1050;

    const frame = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 2.2);
      currentDash = startDash * (1 - eased);
      liveStroke.setAttribute("stroke-dashoffset", currentDash.toFixed(1));
      const tx = 196 + eased * 182;
      const ty = -24 + Math.sin(eased * Math.PI * 3.5) * 9;
      motionGroup.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(-18deg)`;
      if (p < 1) {
        animId = requestAnimationFrame(frame);
      } else {
        animId = null;
      }
    };
    animId = requestAnimationFrame(frame);
  }

  function resetHover() {
    stopAnim();
    demoRunning = false;
    manager.release("pen-demo");
    group.classList.remove("is-writing");
    motionGroup.style.transform = "";
    if (currentDash < 238) {
      liveStroke.style.opacity = "0.48";
    }
  }

  function playSignatureDemo() {
    if (demoRunning || !manager.acquire("pen-demo")) return;
    demoRunning = true;
    stopAnim();
    group.classList.add("is-writing");

    if (manager.prefersReduced) {
      sigText.style.opacity = "0.9";
      demoRunning = false;
      manager.release("pen-demo");
      return;
    }

    sigText.style.opacity = "0";
    sigText.style.clipPath = "inset(0 100% 0 0)";
    liveStroke.style.opacity = "0.24";

    const start = performance.now();
    const dur = 1550;

    const frame = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      sigText.style.opacity = "0.92";
      sigText.style.clipPath = `inset(0 ${((1 - eased) * 100).toFixed(1)}% 0 0)`;
      const tx = 216 + eased * 110;
      const ty = 14 + Math.sin(eased * Math.PI * 8) * 4;
      motionGroup.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(-22deg)`;

      if (p < 1) {
        animId = requestAnimationFrame(frame);
      } else {
        animId = null;
        demoTimer = setTimeout(() => {
          motionGroup.style.transform = "";
          group.classList.remove("is-writing");
          demoRunning = false;
          manager.release("pen-demo");
        }, 380);
      }
    };
    animId = requestAnimationFrame(frame);
  }

  hitZone.addEventListener("pointerenter", () => {
    manager.setHovered("pen", "pen");
    runWriteHover();
  });
  hitZone.addEventListener("pointerleave", () => {
    resetHover();
    manager.clearHovered("pen");
  });
  hitZone.addEventListener("pointercancel", () => {
    resetHover();
    manager.clearHovered("pen");
  });
  hitZone.addEventListener("click", (e) => {
    e.stopPropagation();
    playSignatureDemo();
  });
  hitZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      playSignatureDemo();
    }
  });

  return { group, playSignatureDemo };
}
