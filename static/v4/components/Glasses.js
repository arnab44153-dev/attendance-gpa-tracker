/*
  PulseTrack v4.0 — Reading Glasses Component
  Coordinates measured from desk-hero.jpeg:
  Left lens center (644, 616), Right lens center (735, 622)
  - Idle soft lens reflection
  - Hover lifts gently, tilts toward cursor, enhances reflection + tiny edge sparkle
  - Click lifts slightly with a subtle magnifying focus reveal over notebook beneath
*/
export function createGlasses({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-glasses");
  group.setAttribute("data-desk-obj", "glasses");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Reading glasses — click to magnify notebook focus");

  let focused = false;

  group.innerHTML = `
    <g class="glasses-visual">
      <!-- Subtle lens reflection glints -->
      <ellipse class="glass-lens-left" cx="644" cy="619" rx="34" ry="27"
        fill="rgba(255,252,247,0.06)" stroke="rgba(90,81,74,0)" stroke-width="1.8" />
      <ellipse class="glass-lens-right" cx="734" cy="624" rx="34" ry="27"
        fill="rgba(255,252,247,0.06)" stroke="rgba(90,81,74,0)" stroke-width="1.8" />
      <!-- Magnify text cue inside lenses on click -->
      <g class="glass-focus-hint" opacity="0" pointer-events="none">
        <text x="644" y="623" text-anchor="middle" font-family="'Share Tech Mono', monospace" font-size="11.5" font-weight="700" fill="#2B2623">75%+</text>
        <text x="734" y="628" text-anchor="middle" font-family="'Share Tech Mono', monospace" font-size="11.5" font-weight="700" fill="#6F8A70">SAFE</text>
      </g>
      <!-- Travelling sparkle -->
      <path class="glass-sparkle" d="M628,602 L630,608 L636,610 L630,612 L628,618 L626,612 L620,610 L626,608 Z"
        fill="#D7AD75" opacity="0" pointer-events="none" />
      <path class="glass-glint-line" d="M626,608 L652,630" stroke="rgba(255,255,255,0.68)" stroke-width="2.4" stroke-linecap="round" opacity="0" pointer-events="none" />
      <path class="glass-glint-line" d="M716,612 L742,634" stroke="rgba(255,255,255,0.68)" stroke-width="2.4" stroke-linecap="round" opacity="0" pointer-events="none" />
    </g>
    <!-- Hitbox -->
    <rect x="598" y="586" width="188" height="70" rx="28" fill="transparent" />
  `;

  svgLayer.appendChild(group);

  const onLeave = () => {
    group.classList.remove("is-hover");
    manager.clearHovered("glasses");
  };
  group.addEventListener("pointerenter", () => {
    group.classList.add("is-hover");
    manager.setHovered("glasses", "interactive");
  });
  group.addEventListener("pointerleave", onLeave);
  group.addEventListener("pointercancel", onLeave);
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    focused = !focused;
    group.classList.toggle("is-focused", focused);
  });
  group.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      focused = !focused;
      group.classList.toggle("is-focused", focused);
    }
  });

  return { group };
}
