/*
  PulseTrack v4.0 — Loose Paper Sheet Component (Behind Glasses)
  Coordinates measured from desk-hero.jpeg:
  M756,554 L880,552 L914,614 L848,664 L792,576 Z
  - Hover lifts corner, subtle edge rotation & gentle paper wind wave
  - Click slides forward slightly to reveal a minimal decorative reminder note
    without colliding with glasses or open notebook
*/
export function createLoosePaper({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-loose-paper");
  group.setAttribute("data-desk-obj", "loose-paper");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Loose study note behind glasses");
  group.style.transformOrigin = "836px 592px";

  let pulled = false;

  group.innerHTML = `
    <g class="paper-sheet-visual">
      <path class="paper-outline"
        d="M758,554 L878,550 L912,612 L848,662 L794,578 Z"
        fill="rgba(251,249,246,0.02)" stroke="rgba(169,187,168,0)" stroke-width="1.6" />
      <g class="paper-note-reveal" opacity="0" pointer-events="none">
        <path d="M778,546 L918,542 L940,618 L822,642 Z"
          fill="#FBF7F2" stroke="#C8CDC6" stroke-width="1.3" />
        <rect x="812" y="556" width="84" height="10" rx="2" fill="rgba(169,187,168,0.45)" transform="rotate(6 854 561)" />
        <text x="816" y="592" font-family="'Share Tech Mono', monospace" font-size="9.5" fill="#5A514A" transform="rotate(-6 816 592)">75% Goal</text>
        <text x="820" y="610" font-family="'Rajdhani', sans-serif" font-size="11.5" font-weight="600" fill="#6F8A70" transform="rotate(-6 820 610)">Stay consistent</text>
      </g>
    </g>
  `;

  svgLayer.appendChild(group);

  const onLeave = () => {
    group.classList.remove("is-hover");
    manager.clearHovered("loose-paper");
  };
  group.addEventListener("pointerenter", () => {
    group.classList.add("is-hover");
    manager.setHovered("loose-paper", "interactive");
  });
  group.addEventListener("pointerleave", onLeave);
  group.addEventListener("pointercancel", onLeave);
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    pulled = !pulled;
    group.classList.toggle("is-pulled", pulled);
  });

  return { group };
}
