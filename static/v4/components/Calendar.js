/*
  PulseTrack v4.0 — Wall/Desk Calendar Component
  Coordinates measured from desk-hero.jpeg:
  M684,288 L932,308 L898,546 L678,510 Z
  - Hover lifts frame gently with soft contact shadow + curling corner + live date pill
  - Click flips cleanly to the next month with compact illustration-matched preview
*/
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function createCalendar({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-calendar");
  group.setAttribute("data-desk-obj", "calendar");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Desk calendar — click to flip to next month");

  const now = new Date();
  let offset = 0;

  const renderMonthSheet = (monthOffset) => {
    const dt = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const mName = MONTH_NAMES[dt.getMonth()].toUpperCase();
    const yr = dt.getFullYear();
    const daysInMonth = new Date(yr, dt.getMonth() + 1, 0).getDate();
    const firstDow = (dt.getDay() + 6) % 7;
    const isCurrent = monthOffset === 0;
    const todayDate = now.getDate();

    let cells = "";
    for (let i = 0; i < Math.min(35, firstDow + daysInMonth); i++) {
      const col = i % 7;
      const row = Math.floor(i / 7);
      const dayNum = i - firstDow + 1;
      if (dayNum < 1 || dayNum > daysInMonth) continue;
      const x = 716 + col * 26.5;
      const y = 374 + row * 24 + col * 1.4;
      const active = isCurrent && dayNum === todayDate;
      if (active) {
        cells += `<circle cx="${x}" cy="${y - 3}" r="9.5" fill="#C47F5E" />`;
      }
      cells += `<text x="${x}" y="${y}" text-anchor="middle" font-family="'Share Tech Mono', monospace" font-size="9.5" fill="${active ? "#FBF7F2" : "#4A423B"}">${dayNum}</text>`;
    }

    return `
      <text x="806" y="346" text-anchor="middle" transform="rotate(3.5 806 346)" font-family="'Exo 2', sans-serif" font-size="11.5" font-weight="700" letter-spacing="1.4" fill="#2B2623">${mName} ${yr}</text>
      <line x1="704" y1="354" x2="896" y2="366" stroke="rgba(43,38,35,0.14)" stroke-width="1" />
      ${cells}
    `;
  };

  group.innerHTML = `
    <path class="cal-hit-frame"
      d="M684,288 L932,308 L898,546 L678,510 Z"
      fill="rgba(255,255,255,0.01)" stroke="rgba(196,127,94,0)" stroke-width="1.8" />
    <g class="cal-sheet-overlay" opacity="0" pointer-events="none">
      <path d="M688,302 L924,322 L894,528 L678,496 Z"
        fill="#FCFAF8" stroke="#C9BFB5" stroke-width="1.4" />
      <path d="M678,496 L894,528 L892,542 L678,508 Z"
        fill="#D49A7A" opacity="0.88" />
      <g id="cal-month-content">${renderMonthSheet(0)}</g>
    </g>
    <!-- Live today badge pinned subtly on hover -->
    <g class="cal-today-pill" opacity="0" pointer-events="none" transform="translate(804, 488)">
      <rect x="-44" y="-12" width="88" height="22" rx="11" fill="#C47F5E" />
      <text x="0" y="3" text-anchor="middle" font-family="'Share Tech Mono', monospace" font-size="9.5" fill="#FBF7F2">
        ${now.toLocaleDateString(undefined, { month: "short", day: "numeric" }).toUpperCase()}
      </text>
    </g>
    <!-- Paper curl bottom right -->
    <path class="cal-corner-curl"
      d="M862,516 L898,542 L862,538 Q868,526 862,516 Z"
      fill="#F4EDE4" stroke="#B8AAA0" stroke-width="1" opacity="0" pointer-events="none" />
  `;

  svgLayer.appendChild(group);

  const sheetOverlay = group.querySelector(".cal-sheet-overlay");
  const content = group.querySelector("#cal-month-content");

  const nudgePaper = () => {
    group.classList.add("is-nudged");
    setTimeout(() => group.classList.remove("is-nudged"), 360);
  };

  function flipNextMonth() {
    if (!manager.acquire("cal-flip")) return;
    offset = (offset + 1) % 12;
    content.innerHTML = renderMonthSheet(offset);
    sheetOverlay.style.opacity = "0.98";
    const todayPill = group.querySelector(".cal-today-pill");
    if (todayPill) todayPill.style.display = offset === 0 ? "" : "none";
    group.classList.add("is-flipping");
    setTimeout(() => {
      group.classList.remove("is-flipping");
      manager.release("cal-flip");
    }, manager.prefersReduced ? 10 : 620);
  }

  group.addEventListener("mouseenter", () => {
    group.classList.add("is-hover");
    manager.setHovered("calendar", "interactive");
  });
  group.addEventListener("mouseleave", () => {
    group.classList.remove("is-hover");
    if (offset === 0) sheetOverlay.style.opacity = "0";
    manager.clearHovered("calendar");
  });
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    flipNextMonth();
  });
  group.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      flipNextMonth();
    }
  });

  return { group, flipNextMonth, nudgePaper };
}
