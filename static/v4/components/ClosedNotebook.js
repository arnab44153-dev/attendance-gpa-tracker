/*
  PulseTrack v4.0 — Closed Sage Green Notebook Component (Independent!)
  Polygon measured from desk-hero.jpeg:
  M118,660 L250,618 L385,738 L228,828 Z
  Hover elevates cover, tilts subtly with travelling sage highlight.
  Click opens cover smoothly revealing minimal ruled pages underneath.
*/
export function createClosedNotebook({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-closed-notebook");
  group.setAttribute("data-desk-obj", "closed-notebook");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Closed green notebook — click to open cover");

  let isOpen = false;

  group.innerHTML = `
    <defs>
      <clipPath id="pt-closed-nb-clip">
        <path d="M118,660 L250,618 L385,738 L228,828 Z" />
      </clipPath>
      <linearGradient id="pt-closed-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="rgba(255,252,247,0)" />
        <stop offset="50%" stop-color="rgba(255,252,247,0.34)" />
        <stop offset="100%" stop-color="rgba(255,252,247,0)" />
      </linearGradient>
    </defs>

    <!-- Contact shadow -->
    <path class="cnb-shadow"
      d="M122,672 L254,628 L392,746 L232,836 Z"
      fill="rgba(43,38,35,0.12)" />

    <!-- Revealed ruled pages underneath cover -->
    <g class="cnb-inner-pages" opacity="0" pointer-events="none">
      <path d="M124,660 L250,620 L382,736 L228,820 Z"
        fill="#FBF7F2" stroke="#9C9187" stroke-width="1.4" />
      <line x1="168" y1="674" x2="262" y2="644" stroke="rgba(111,138,112,0.45)" stroke-width="1.2" />
      <line x1="184" y1="696" x2="286" y2="664" stroke="rgba(90,81,74,0.28)" stroke-width="1.1" />
      <line x1="200" y1="718" x2="310" y2="684" stroke="rgba(90,81,74,0.28)" stroke-width="1.1" />
      <line x1="216" y1="740" x2="332" y2="704" stroke="rgba(196,127,94,0.36)" stroke-width="1.2" />
      <text x="196" y="772" font-family="'Share Tech Mono', monospace" font-size="9.5" fill="#6F8A70" transform="rotate(-17 196 772)">DAILY LOG</text>
    </g>

    <!-- Moving Cover -->
    <g class="cnb-cover-group">
      <path class="cnb-cover"
        d="M118,660 L250,618 L385,738 L228,828 Z"
        fill="rgba(188,196,180,0.02)" stroke="rgba(111,138,112,0)" stroke-width="1.8" />
      <g clip-path="url(#pt-closed-nb-clip)" pointer-events="none">
        <rect class="cnb-sheen" x="60" y="600" width="90" height="260"
          transform="rotate(-28 240 720)" fill="url(#pt-closed-sheen)" opacity="0" />
      </g>
    </g>
  `;

  svgLayer.appendChild(group);

  const toggleOpen = () => {
    if (!manager.acquire("cnb-toggle")) return;
    isOpen = !isOpen;
    group.classList.toggle("is-open", isOpen);
    setTimeout(() => manager.release("cnb-toggle"), manager.prefersReduced ? 10 : 520);
  };

  const onLeave = () => {
    group.classList.remove("is-hover");
    manager.clearHovered("closed-notebook");
  };
  group.addEventListener("pointerenter", () => {
    group.classList.add("is-hover");
    manager.setHovered("closed-notebook", "notebook");
  });
  group.addEventListener("pointerleave", onLeave);
  group.addEventListener("pointercancel", onLeave);
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleOpen();
  });
  group.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleOpen();
    }
  });

  return { group, toggleOpen };
}
