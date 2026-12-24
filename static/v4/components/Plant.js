/*
  PulseTrack v4.0 — Plant & Individual Leaves Component
  Separate pot (x:580–682, y:424–548) and 5 individual sage leaves (y:344–432).
  - Idle gentle breeze sway synced to wind atmosphere
  - Hover pot elevates & rotates 1–2°
  - Leaves sway away from cursor with staggered timings
  - Click triggers subtle rustle + soft warm ambient sparkle
*/
export function createPlant({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-plant");
  group.setAttribute("data-desk-obj", "plant");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Desk plant — hover to sway leaves in breeze");

  const leaves = [
    { d: "M596,426 C578,390 582,356 594,352 C606,356 614,394 606,428 Z", fill: "#A5B7A2", ox: 601, oy: 426, delay: 0 },
    { d: "M612,428 C606,386 614,350 626,348 C638,354 638,392 626,428 Z", fill: "#95A992", ox: 619, oy: 428, delay: 70 },
    { d: "M634,428 C638,388 652,350 664,352 C674,360 666,396 648,430 Z", fill: "#8FA38C", ox: 641, oy: 428, delay: 140 },
    { d: "M652,430 C662,390 682,358 696,362 C706,374 688,408 664,432 Z", fill: "#9EB29B", ox: 658, oy: 430, delay: 200 },
    { d: "M660,432 C676,404 696,380 708,388 C712,402 690,424 670,434 Z", fill: "#B0C1AD", ox: 665, oy: 432, delay: 260 },
  ];

  group.innerHTML = `
    <g class="plant-leaves">
      ${leaves
        .map(
          (l, idx) => `
          <g class="plant-leaf leaf-${idx}" style="transform-origin:${l.ox}px ${l.oy}px;--leaf-delay:${l.delay}ms">
            <path d="${l.d}" fill="${l.fill}" fill-opacity="0.34" stroke="#6F8A70" stroke-width="1" stroke-opacity="0.28" />
          </g>`
        )
        .join("")}
    </g>
    <g class="plant-pot" style="transform-origin:630px 544px">
      <path d="M582,428 Q630,440 680,428 L678,530 Q630,554 584,530 Z"
        fill="rgba(244,238,231,0.02)" stroke="rgba(111,138,112,0)" stroke-width="1.6" />
    </g>
    <g class="plant-sparkles" opacity="0" pointer-events="none">
      <circle cx="602" cy="340" r="2.2" fill="#D7AD75" />
      <circle cx="654" cy="332" r="2.8" fill="#A9BBA8" />
      <circle cx="696" cy="350" r="2" fill="#D49A7A" />
    </g>
    <rect x="576" y="344" width="136" height="206" rx="18" fill="transparent" />
  `;

  svgLayer.appendChild(group);

  const leafEls = Array.from(group.querySelectorAll(".plant-leaf"));
  const sparkles = group.querySelector(".plant-sparkles");

  const swayFromPointer = (e) => {
    if (manager.prefersReduced) return;
    const rect = svgLayer.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 1000;
    leafEls.forEach((leaf, idx) => {
      const originX = leaves[idx].ox;
      const dir = sx < originX ? 1 : -1;
      const deg = dir * (4.5 + idx * 1.1);
      leaf.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    });
  };

  const resetLeaves = () => {
    leafEls.forEach((leaf) => {
      leaf.style.transform = "";
    });
  };

  const onLeave = () => {
    group.classList.remove("is-hover");
    resetLeaves();
    manager.clearHovered("plant");
  };
  group.addEventListener("pointerenter", () => {
    group.classList.add("is-hover");
    manager.setHovered("plant", "interactive");
    manager.pulseGust(0.75);
  });
  group.addEventListener("pointermove", swayFromPointer);
  group.addEventListener("pointerleave", onLeave);
  group.addEventListener("pointercancel", onLeave);
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    manager.pulseGust(1.1);
    group.classList.add("is-rustling");
    sparkles.style.opacity = "1";
    setTimeout(() => {
      group.classList.remove("is-rustling");
      sparkles.style.opacity = "0";
    }, 680);
  });

  return { group };
}
