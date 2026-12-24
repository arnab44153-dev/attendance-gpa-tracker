/*
  PulseTrack v4.0 — Two Independent Peach Calendar Clips Component
  Left clip: x 818–856, y 280–332
  Right clip: x 844–888, y 282–322
  Each responds independently with slight rotation, spring motion, and highlight;
  clicking triggers clip/unclip spring and nudges the calendar paper slightly.
*/
export function createCalendarClips({ svgLayer, manager, onNudgeCalendar }) {
  const ns = "http://www.w3.org/2000/svg";
  const wrapper = document.createElementNS(ns, "g");
  wrapper.setAttribute("class", "obj-calendar-clips");

  const clipDefs = [
    {
      id: "clip-left",
      path: "M826,282 L852,286 L844,332 L818,327 Z",
      ox: 838,
      oy: 288,
      label: "CLIP",
    },
    {
      id: "clip-right",
      path: "M852,282 L882,290 L870,322 L844,314 Z",
      ox: 866,
      oy: 288,
      label: "CLIP",
    },
  ];

  clipDefs.forEach((c) => {
    const g = document.createElementNS(ns, "g");
    g.setAttribute("class", `cal-clip ${c.id}`);
    g.setAttribute("data-desk-obj", c.id);
    g.setAttribute("role", "button");
    g.setAttribute("tabindex", "0");
    g.setAttribute("aria-label", `Calendar binder clip (${c.id})`);
    g.style.transformOrigin = `${c.ox}px ${c.oy}px`;
    g.innerHTML = `
      <path class="clip-body" d="${c.path}"
        fill="rgba(220,166,138,0.18)" stroke="rgba(196,127,94,0)" stroke-width="1.8" />
    `;
    let snapped = false;

    const onLeave = () => {
      g.classList.remove("is-hover");
      manager.clearHovered(c.id);
    };
    g.addEventListener("pointerenter", () => {
      g.classList.add("is-hover");
      manager.setHovered(c.id, "interactive");
    });
    g.addEventListener("pointerleave", onLeave);
    g.addEventListener("pointercancel", onLeave);
    g.addEventListener("click", (e) => {
      e.stopPropagation();
      snapped = !snapped;
      g.classList.toggle("is-unclipped", snapped);
      if (onNudgeCalendar) onNudgeCalendar();
    });
    wrapper.appendChild(g);
  });

  svgLayer.appendChild(wrapper);
  return { wrapper };
}
