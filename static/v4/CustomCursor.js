/*
  PulseTrack v4.0 — Liquid Cursor Reveal (Clean, Pure Icon Feedback)
  NO floating black text pill boxes! Uses a gooey SVG metaball droplet trail,
  velocity stretch, spring click compression, and delicate context icons
  (nib on pen, page mark on notebook, lens on laptop screen).
  Automatically disabled on touch devices and prefers-reduced-motion.
*/
export class CustomCursor {
  constructor(manager) {
    this.manager = manager;
    this.fine =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    this.enabled = this.fine && !(manager && manager.prefersReduced);
    this.state = "default";
    this.theme = "light";
    this.visible = false;
    this.pressed = false;
    this.tx = -200;
    this.ty = -200;
    this.cx = -200;
    this.cy = -200;
    this.lastX = -200;
    this.lastY = -200;
    this.trail = [];
    this.rafId = null;

    if (manager) manager.cursorHandler = this;
  }

  init() {
    if (!this.enabled) return;
    this._injectMarkup();
    document.body.classList.add("v4-has-cursor");

    this._onMove = (e) => {
      const dx = e.clientX - (this.lastX < -100 ? e.clientX : this.lastX);
      const dy = e.clientY - (this.lastY < -100 ? e.clientY : this.lastY);
      this.tx = this.lastX = e.clientX;
      this.ty = this.lastY = e.clientY;
      if (!this.visible) {
        this.visible = true;
        this.cx = this.tx;
        this.cy = this.ty;
        this.trail.forEach((p) => {
          p.x = this.tx;
          p.y = this.ty;
        });
        this.root.classList.add("is-visible");
      }
      if (this.manager) {
        this.manager.updatePointer(e.clientX, e.clientY, dx, dy, true);
      }
      this._refreshMagneticTargets(e.clientX, e.clientY);
    };

    this._onDown = () => {
      this.pressed = true;
      this.root.classList.add("is-pressed");
    };

    this._onUp = () => {
      this.pressed = false;
      this.root.classList.remove("is-pressed");
    };

    this._onLeave = () => {
      this.visible = false;
      this.root.classList.remove("is-visible");
      if (this.manager) this.manager.updatePointer(-999, -999, 0, 0, false);
    };

    this._onScroll = () => {
      if (this.visible) this._refreshMagneticTargets(this.lastX, this.lastY);
    };

    document.addEventListener("mousemove", this._onMove, { passive: true });
    document.addEventListener("mousedown", this._onDown, { passive: true });
    document.addEventListener("mouseup", this._onUp, { passive: true });
    document.addEventListener("mouseleave", this._onLeave);
    window.addEventListener("scroll", this._onScroll, { passive: true });

    document.querySelectorAll("[data-magnetic]").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        const mx = (e.clientX - (r.left + r.width / 2)) * 0.2;
        const my = (e.clientY - (r.top + r.height / 2)) * 0.2;
        el.style.transform = `translate3d(${mx.toFixed(1)}px, ${my.toFixed(1)}px, 0)`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "";
      });
    });

    this._loop();
  }

  _injectMarkup() {
    const svgNS = "http://www.w3.org/2000/svg";
    if (!document.getElementById("liquid-cursor-svg-defs")) {
      const defsSvg = document.createElementNS(svgNS, "svg");
      defsSvg.id = "liquid-cursor-svg-defs";
      defsSvg.setAttribute("aria-hidden", "true");
      defsSvg.style.cssText = "position:fixed;width:0;height:0;pointer-events:none;overflow:hidden;";
      defsSvg.innerHTML = `
        <defs>
          <filter id="pt-liquid-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4.2" result="blur" />
            <feColorMatrix in="blur" mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -8" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      `;
      document.body.appendChild(defsSvg);
    }

    let root = document.getElementById("v4-cursor");
    if (!root) {
      root = document.createElement("div");
      root.id = "v4-cursor";
      root.className = "v4-cursor";
      root.setAttribute("aria-hidden", "true");
      document.body.appendChild(root);
    }

    root.innerHTML = `
      <div class="liquid-goo-layer" aria-hidden="true">
        <span class="liquid-drop liquid-drop-0"></span>
        <span class="liquid-drop liquid-drop-1"></span>
        <span class="liquid-drop liquid-drop-2"></span>
        <span class="liquid-drop liquid-drop-3"></span>
      </div>
      <div class="v4-cursor-shell">
        <span class="v4-cursor-icon" id="v4-cursor-icon"></span>
        <span class="v4-cursor-dot"></span>
      </div>
    `;

    this.root = root;
    this.shell = root.querySelector(".v4-cursor-shell");
    this.iconEl = root.querySelector("#v4-cursor-icon");
    this.drops = Array.from(root.querySelectorAll(".liquid-drop"));
    this.trail = this.drops.map(() => ({ x: -200, y: -200 }));
  }

  setState(state = "default") {
    if (!this.enabled || !this.root) return;
    this.state = state || "default";
    this.root.dataset.state = this.state;

    if (!this.iconEl) return;
    if (this.state === "pen") {
      this.iconEl.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/></svg>`;
    } else if (this.state === "notebook") {
      this.iconEl.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`;
    } else if (this.state === "laptop") {
      this.iconEl.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
    } else {
      this.iconEl.innerHTML = "";
    }
  }

  setTheme(mode) {
    this.theme = mode === "dark" ? "dark" : "light";
    if (this.root) this.root.classList.toggle("is-on-dark", this.theme === "dark");
  }

  _refreshMagneticTargets(x, y) {
    if (this.manager && this.manager.hoveredObject) return;
    const target = document.elementFromPoint(x, y);
    if (!target) return;
    const magnet = target.closest("[data-magnetic], .rail-node, a, button");
    if (magnet && !target.closest("[data-desk-obj]")) {
      this.setState("magnet");
    } else if (!target.closest("[data-desk-obj]")) {
      this.setState("default");
    }
  }

  _loop() {
    const ease = this.pressed ? 0.34 : 0.22;
    this.cx += (this.tx - this.cx) * ease;
    this.cy += (this.ty - this.cy) * ease;

    const dx = this.tx - this.cx;
    const dy = this.ty - this.cy;
    const speed = Math.min(24, Math.hypot(dx, dy));
    const stretchX = this.state === "default" ? 1 + speed * 0.018 : 1;
    const stretchY = this.state === "default" ? Math.max(0.76, 1 - speed * 0.012) : 1;
    const angle = speed > 1.2 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0;

    if (this.shell) {
      this.shell.style.transform = `translate3d(${this.cx.toFixed(1)}px, ${this.cy.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${angle.toFixed(1)}deg) scale(${stretchX.toFixed(3)}, ${stretchY.toFixed(3)})`;
    }

    let leadX = this.cx;
    let leadY = this.cy;
    for (let i = 0; i < this.trail.length; i++) {
      const p = this.trail[i];
      const follow = 0.28 - i * 0.045;
      p.x += (leadX - p.x) * follow;
      p.y += (leadY - p.y) * follow;
      const drop = this.drops[i];
      if (drop) {
        const sc = Math.max(0.28, (1 - i * 0.2) * (this.pressed ? 0.85 : 1));
        drop.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sc.toFixed(2)})`;
      }
      leadX = p.x;
      leadY = p.y;
    }

    this.rafId = requestAnimationFrame(() => this._loop());
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    document.removeEventListener("mousemove", this._onMove);
    document.removeEventListener("mousedown", this._onDown);
    document.removeEventListener("mouseup", this._onUp);
    document.removeEventListener("mouseleave", this._onLeave);
    window.removeEventListener("scroll", this._onScroll);
  }
}
