/*
  PulseTrack v4.0 — Takeaway Coffee Cup Component (Left side of desk)
  Coordinates measured from desk-hero.jpeg:
  Cup x:82–194, y:450–624 | Lid y:450–496 | Sleeve label cx:144 cy:563 r:29
  - Hover rises slightly with label & attached lid highlight + subtle steam
  - Click tilts gently with fuller steam and returns cleanly (no spilling)
*/
export function createTakeawayCup({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-takeaway-cup");
  group.setAttribute("data-desk-obj", "takeaway-cup");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Takeaway coffee cup");
  group.style.transformOrigin = "138px 618px";

  group.innerHTML = `
    <g class="tk-steam" pointer-events="none" opacity="0.55">
      <path class="steam-wisp w1" d="M126,448 C118,430 132,414 124,394" fill="none" stroke="rgba(160,136,120,0.45)" stroke-width="2" stroke-linecap="round" />
      <path class="steam-wisp w2" d="M148,446 C158,426 140,410 152,388" fill="none" stroke="rgba(196,127,94,0.34)" stroke-width="1.8" stroke-linecap="round" />
    </g>
    <g class="tk-body">
      <path class="tk-outline" d="M84,484 L192,482 L180,614 Q138,632 100,614 Z"
        fill="rgba(246,240,233,0.02)" stroke="rgba(184,170,160,0)" stroke-width="1.8" />
      <ellipse class="tk-lid-glow" cx="138" cy="469" rx="53" ry="18"
        fill="rgba(255,252,247,0.04)" stroke="rgba(196,127,94,0)" stroke-width="1.6" />
      <circle class="tk-label-ring" cx="144" cy="563" r="29"
        fill="none" stroke="rgba(215,173,117,0)" stroke-width="1.6" />
    </g>
  `;

  svgLayer.appendChild(group);

  const onLeave = () => {
    group.classList.remove("is-hover", "is-tilting");
    manager.clearHovered("takeaway-cup");
  };
  group.addEventListener("pointerenter", () => {
    group.classList.add("is-hover");
    manager.setHovered("takeaway-cup", "interactive");
  });
  group.addEventListener("pointerleave", onLeave);
  group.addEventListener("pointercancel", onLeave);
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    group.classList.add("is-tilting");
    manager.pulseGust(0.45);
    setTimeout(() => group.classList.remove("is-tilting"), 620);
  });

  return { group };
}
