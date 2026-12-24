/*
  PulseTrack v4.0 — Open Spiral Notebook Component
  Fixed spiral wire rings (x:346–402, y:592–720) — NEVER rotate.
  - Left page hover: warm highlight + faint handwritten study notes + subtle lift
  - Right page hover: edge lift & gentle curl right-to-left revealing next page notes
  - Click turns sequential study pages with overlap lock via InteractionManager
*/
const STUDY_PAGES = [
  { heading: "Week 06 · DBMS", lines: ["ER diagram normalization", "B+ tree indexing lab", "Buffer: 86% · Skip 2"] },
  { heading: "Week 06 · OS", lines: ["Paging & TLB notes", "Deadlock banker check", "Target: Attend next 1"] },
  { heading: "Deadlines", lines: ["Lab 4 · Tomorrow (High)", "Network draft · Fri", "Checklist: 2 / 3 done"] },
];

export function createOpenNotebook({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-open-notebook");
  group.setAttribute("data-desk-obj", "open-notebook");

  let pageIndex = 0;

  const renderPageLines = (idx) => {
    const p = STUDY_PAGES[idx % STUDY_PAGES.length];
    return `
      <text x="646" y="618" font-family="'Share Tech Mono', monospace" font-size="10.5" fill="#6F8A70" letter-spacing="0.6">${p.heading}</text>
      <text x="652" y="644" font-family="'Rajdhani', sans-serif" font-size="12.5" font-weight="600" fill="#5A514A">${p.lines[0]}</text>
      <text x="656" y="666" font-family="'Rajdhani', sans-serif" font-size="12.5" font-weight="600" fill="#5A514A">${p.lines[1]}</text>
      <text x="660" y="690" font-family="'Share Tech Mono', monospace" font-size="10.5" fill="#C47F5E">${p.lines[2]}</text>
    `;
  };

  group.innerHTML = `
    <!-- Fixed Spiral Binding (subtle metallic glint only — matches raster rings cleanly) -->
    <g class="nb-spiral" pointer-events="none">
      <path class="nb-spiral-glint" d="M362,608 L362,714" stroke="rgba(255,252,247,0.55)" stroke-width="1.2" stroke-dasharray="5 12" />
    </g>

    <!-- Left Page -->
    <g class="nb-left-page" role="button" tabindex="0" aria-label="Open notebook left page">
      <path class="nb-left-sheet"
        d="M372,598 L595,602 L636,748 L374,752 Z"
        fill="rgba(251,247,242,0.01)" stroke="rgba(215,173,117,0)" stroke-width="1.6" />
      <g class="nb-left-notes" opacity="0" pointer-events="none">
        <text x="410" y="622" font-family="'Share Tech Mono', monospace" font-size="9.5" fill="#6F8A70">ATTENDANCE LOG</text>
        <line x1="406" y1="636" x2="562" y2="638" stroke="rgba(111,138,112,0.35)" stroke-width="1.2" />
        <line x1="406" y1="654" x2="554" y2="656" stroke="rgba(196,127,94,0.3)" stroke-width="1.2" />
        <line x1="406" y1="672" x2="540" y2="674" stroke="rgba(90,81,74,0.22)" stroke-width="1.2" />
      </g>
    </g>

    <!-- Underneath Revealed Next Page -->
    <g class="nb-under-page" opacity="0" pointer-events="none">
      <path d="M596,600 L792,576 L868,704 L640,748 Z"
        fill="#FBF7F2" stroke="#D8CEC2" stroke-width="1.2" />
      <g id="nb-under-content">${renderPageLines(0)}</g>
    </g>

    <!-- Right Page (turns smoothly right-to-left around spine) -->
    <g class="nb-right-page" role="button" tabindex="0" aria-label="Turn open notebook page">
      <path class="nb-right-sheet"
        d="M596,600 L792,576 L868,704 L640,748 Z"
        fill="rgba(254,252,250,0.02)" stroke="rgba(196,127,94,0)" stroke-width="1.6" />
      <!-- Curled edge highlight -->
      <path class="nb-right-curl"
        d="M842,662 L868,704 L824,712 Q840,686 842,662 Z"
        fill="#F4EDE4" stroke="#B8AAA0" stroke-width="1" opacity="0" pointer-events="none" />
    </g>
  `;

  svgLayer.appendChild(group);

  const leftPage = group.querySelector(".nb-left-page");
  const rightPage = group.querySelector(".nb-right-page");
  const underPage = group.querySelector(".nb-under-page");
  const underContent = group.querySelector("#nb-under-content");

  const leaveRight = () => {
    rightPage.classList.remove("is-hover");
    if (!manager.isLocked("nb-turn")) underPage.style.opacity = "0";
    manager.clearHovered("notebook-right");
  };
  const leaveLeft = () => {
    leftPage.classList.remove("is-hover");
    manager.clearHovered("notebook-left");
  };

  leftPage.addEventListener("pointerenter", () => {
    leftPage.classList.add("is-hover");
    manager.setHovered("notebook-left", "notebook");
  });
  leftPage.addEventListener("pointerleave", leaveLeft);
  leftPage.addEventListener("pointercancel", leaveLeft);

  rightPage.addEventListener("pointerenter", () => {
    rightPage.classList.add("is-hover");
    underPage.style.opacity = "0.94";
    manager.setHovered("notebook-right", "notebook");
  });
  rightPage.addEventListener("pointerleave", leaveRight);
  rightPage.addEventListener("pointercancel", leaveRight);

  function turnPage() {
    if (!manager.acquire("nb-turn")) return;
    pageIndex = (pageIndex + 1) % STUDY_PAGES.length;
    underContent.innerHTML = renderPageLines(pageIndex);
    underPage.style.opacity = "1";
    rightPage.classList.add("is-turning");

    setTimeout(() => {
      rightPage.classList.remove("is-turning");
      manager.release("nb-turn");
    }, manager.prefersReduced ? 10 : 780);
  }

  rightPage.addEventListener("click", (e) => {
    e.stopPropagation();
    turnPage();
  });
  rightPage.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      turnPage();
    }
  });

  return { group, turnPage };
}
