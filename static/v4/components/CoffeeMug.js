/*
  PulseTrack v4.0 — Ceramic Coffee Mug Component (Beside Plant)
  Distinct from takeaway cup: attached 3D handle, warm ceramic highlight,
  subtle coffee liquid reflection, richer curling steam.
  Coordinates measured from desk-hero.jpeg:
  Body x:668–760, y:464–578 | Handle x:752–792, y:485–552 | Liquid cx:714 cy:478
*/
export function createCoffeeMug({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-coffee-mug");
  group.setAttribute("data-desk-obj", "coffee-mug");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Ceramic coffee mug");
  group.style.transformOrigin = "716px 572px";

  group.innerHTML = `
    <g class="mug-steam" pointer-events="none">
      <path class="steam-wisp w1" d="M698,464 C686,442 708,424 694,400 C688,386 698,374 698,368"
        fill="none" stroke="rgba(110,98,88,0.42)" stroke-width="2.2" stroke-linecap="round" />
      <path class="steam-wisp w2" d="M716,462 C728,438 706,418 720,394 C726,380 714,368 716,362"
        fill="none" stroke="rgba(196,127,94,0.34)" stroke-width="2" stroke-linecap="round" />
      <path class="steam-wisp w3" d="M734,464 C726,444 742,428 734,406"
        fill="none" stroke="rgba(111,138,112,0.3)" stroke-width="1.8" stroke-linecap="round" />
    </g>
    <g class="mug-body">
      <path class="mug-outline" d="M670,478 L758,478 L756,564 Q714,584 672,564 Z"
        fill="rgba(200,201,191,0.02)" stroke="rgba(111,138,112,0)" stroke-width="1.8" />
      <!-- Attached Handle -->
      <path class="mug-handle" d="M756,492 C786,488 790,536 756,544"
        fill="none" stroke="rgba(111,138,112,0)" stroke-width="2.4" stroke-linecap="round" />
      <!-- Coffee liquid reflection oval -->
      <ellipse class="mug-liquid-glint" cx="714" cy="478" rx="38" ry="11"
        fill="rgba(215,173,117,0.12)" stroke="rgba(255,252,247,0.28)" stroke-width="1" opacity="0.4" />
    </g>
    <rect x="664" y="458" width="128" height="126" rx="18" fill="transparent" />
  `;

  svgLayer.appendChild(group);

  const onLeave = () => {
    group.classList.remove("is-hover", "is-lifting");
    manager.clearHovered("coffee-mug");
  };
  group.addEventListener("pointerenter", () => {
    group.classList.add("is-hover");
    manager.setHovered("coffee-mug", "interactive");
  });
  group.addEventListener("pointerleave", onLeave);
  group.addEventListener("pointercancel", onLeave);
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    group.classList.add("is-lifting");
    setTimeout(() => group.classList.remove("is-lifting"), 650);
  });

  return { group };
}
