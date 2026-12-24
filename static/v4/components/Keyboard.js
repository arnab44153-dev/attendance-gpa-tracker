/*
  PulseTrack v4.0 — Keyboard Component
  Individual keys mapped to desk-hero.jpeg keybed:
  M224,522 L535,507 L564,544 L232,566 Z
  - Hover highlights individual keys softly in warm cream/sage
  - Moving pointer depresses nearby keys
  - Click plays a smooth sequential typing wave across the keyboard
*/
export function createKeyboard({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-keyboard");
  group.setAttribute("data-desk-obj", "keyboard");
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  group.setAttribute("aria-label", "Laptop keyboard — click for typing wave");

  const rows = 4;
  const cols = 12;
  const keys = [];

  // Bilinear interpolation across the angled keybed quad
  const p00 = { x: 226, y: 523 }; // top-left
  const p10 = { x: 529, y: 508 }; // top-right
  const p01 = { x: 235, y: 564 }; // bottom-left
  const p11 = { x: 558, y: 543 }; // bottom-right

  const lerpPt = (u, v) => ({
    x: (1 - v) * ((1 - u) * p00.x + u * p10.x) + v * ((1 - u) * p01.x + u * p11.x),
    y: (1 - v) * ((1 - u) * p00.y + u * p10.y) + v * ((1 - u) * p01.y + u * p11.y),
  });

  for (let r = 0; r < rows; r++) {
    const v0 = (r + 0.1) / rows;
    const v1 = (r + 0.86) / rows;
    for (let c = 0; c < cols; c++) {
      // Spacebar merges center columns on bottom row
      let cEnd = c + 1;
      if (r === 3 && c === 3) cEnd = 8;
      else if (r === 3 && c > 3 && c < 8) continue;

      const u0 = (c + 0.08) / cols;
      const u1 = (cEnd - 0.08) / cols;
      const a = lerpPt(u0, v0);
      const b = lerpPt(u1, v0);
      const d = lerpPt(u1, v1);
      const e = lerpPt(u0, v1);
      const cx = (a.x + b.x + d.x + e.x) / 4;
      const cy = (a.y + b.y + d.y + e.y) / 4;

      const poly = document.createElementNS(ns, "polygon");
      poly.setAttribute(
        "points",
        `${a.x.toFixed(1)},${a.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)} ${d.x.toFixed(1)},${d.y.toFixed(1)} ${e.x.toFixed(1)},${e.y.toFixed(1)}`
      );
      poly.setAttribute("class", "kb-key");
      poly.dataset.cx = cx.toFixed(1);
      poly.dataset.cy = cy.toFixed(1);
      poly.dataset.col = String(c);
      group.appendChild(poly);
      keys.push({ el: poly, cx, cy, col: c, row: r });
    }
  }

  svgLayer.appendChild(group);

  let waveRunning = false;

  const depressNear = (e) => {
    const rect = svgLayer.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 1000;
    const sy = ((e.clientY - rect.top) / rect.height) * 1000;
    for (const k of keys) {
      const dist = Math.hypot(k.cx - sx, k.cy - sy);
      if (dist < 28) {
        k.el.classList.add("is-pressed");
      } else {
        k.el.classList.remove("is-pressed");
      }
    }
  };

  const clearKeys = () => {
    if (waveRunning) return;
    keys.forEach((k) => k.el.classList.remove("is-pressed", "is-wave"));
  };

  const playTypingWave = () => {
    if (waveRunning || manager.prefersReduced) return;
    waveRunning = true;
    const ordered = [...keys].sort((a, b) => a.col - b.col || a.row - b.row);
    ordered.forEach((k, i) => {
      const delay = (k.col * 46) + (k.row * 22);
      setTimeout(() => {
        k.el.classList.add("is-wave");
        setTimeout(() => k.el.classList.remove("is-wave"), 210);
      }, delay);
      if (i === ordered.length - 1) {
        setTimeout(() => { waveRunning = false; }, delay + 260);
      }
    });
  };

  group.addEventListener("mouseenter", () => {
    manager.setHovered("keyboard", "interactive");
  });
  group.addEventListener("mousemove", depressNear);
  group.addEventListener("mouseleave", () => {
    clearKeys();
    manager.clearHovered("keyboard");
  });
  group.addEventListener("click", (e) => {
    e.stopPropagation();
    playTypingWave();
  });
  group.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      playTypingWave();
    }
  });

  return { group, playTypingWave };
}
