/*
  PulseTrack v4.0 — Trackpad Component
  Polygon mapped to desk-hero.jpeg: M351,558 L480,550 L504,585 L361,598 Z
  Soft hover highlight, pointer-follow sheen dot beneath cursor, tactile press.
*/
export function createTrackpad({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-trackpad");
  group.setAttribute("data-desk-obj", "trackpad");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Laptop trackpad");

  group.innerHTML = `
    <defs>
      <clipPath id="pt-trackpad-clip">
        <path d="M351,558 L480,550 L504,585 L361,598 Z" />
      </clipPath>
    </defs>
    <path class="tp-surface"
      d="M351,558 L480,550 L504,585 L361,598 Z"
      fill="rgba(235,229,221,0.04)" stroke="rgba(196,127,94,0)" stroke-width="1.6" />
    <g clip-path="url(#pt-trackpad-clip)" pointer-events="none">
      <circle class="tp-sheen" cx="425" cy="574" r="24"
        fill="rgba(215,173,117,0.28)" opacity="0" />
    </g>
  `;
  svgLayer.appendChild(group);

  const sheen = group.querySelector(".tp-sheen");

  group.addEventListener("mouseenter", () => {
    group.classList.add("is-hover");
    manager.setHovered("trackpad", "interactive");
  });
  group.addEventListener("mousemove", (e) => {
    const rect = svgLayer.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 1000;
    const sy = ((e.clientY - rect.top) / rect.height) * 1000;
    sheen.setAttribute("cx", sx.toFixed(1));
    sheen.setAttribute("cy", sy.toFixed(1));
  });
  group.addEventListener("mouseleave", () => {
    group.classList.remove("is-hover", "is-pressed");
    manager.clearHovered("trackpad");
  });
  group.addEventListener("mousedown", () => group.classList.add("is-pressed"));
  group.addEventListener("mouseup", () => group.classList.remove("is-pressed"));
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    group.classList.add("is-pressed");
    setTimeout(() => group.classList.remove("is-pressed"), 190);
  });

  return { group };
}
