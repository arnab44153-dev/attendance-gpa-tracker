/*
  PulseTrack v4.0 — Centralized InteractionManager
  Coordinates exclusive locks, pure object hover states (no floating pill labels),
  swipe-to-gust breeze coupling (plant leaves, loose paper, coffee steam),
  click sand bursts, Lenis overlay pause/resume, and theme synchronization.
*/
export class InteractionManager {
  constructor() {
    this.prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.locks = new Set();
    this.hoveredObject = null;
    this.themeMode = "light";
    this.pointer = { x: -999, y: -999, vx: 0, vy: 0, inside: false };
    this.listeners = new Map();
    this.cursorHandler = null;
    this.envHandler = null;
    this.lenis = null;
    this._gustTimer = null;
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event)?.delete(fn);
  }

  emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }

  isLocked(key) {
    return key ? this.locks.has(key) : this.locks.size > 0;
  }

  acquire(key) {
    if (this.locks.has(key)) return false;
    this.locks.add(key);
    this.emit("lockchange", { key, locked: true });
    return true;
  }

  release(key) {
    this.locks.delete(key);
    this.emit("lockchange", { key, locked: false });
  }

  setHovered(id, cursorState = "interactive") {
    if (this.isLocked("zoom")) return;
    this.hoveredObject = id;
    this.emit("hover", { id, cursorState });
    if (this.cursorHandler) {
      // Pure icon/liquid feedback only — never spawn clunky black pill labels
      this.cursorHandler.setState(cursorState);
    }
  }

  clearHovered(id) {
    if (id && this.hoveredObject !== id) return;
    this.hoveredObject = null;
    this.emit("hover", { id: null, cursorState: "default" });
    if (this.cursorHandler) {
      this.cursorHandler.setState("default");
    }
  }

  setThemeMode(mode) {
    if (this.themeMode === mode) return;
    this.themeMode = mode;
    this.emit("theme", mode);
    if (this.cursorHandler) this.cursorHandler.setTheme(mode);
    if (this.envHandler) this.envHandler.setTheme(mode);
  }

  setLenis(lenis) {
    this.lenis = lenis;
  }

  pauseScroll() {
    if (this.lenis && typeof this.lenis.stop === "function") this.lenis.stop();
  }

  resumeScroll() {
    if (this.lenis && typeof this.lenis.start === "function") this.lenis.start();
  }

  updatePointer(x, y, vx, vy, inside = true) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.vx = vx;
    this.pointer.vy = vy;
    this.pointer.inside = inside;
    if (this.envHandler) {
      this.envHandler.setPointer(x, y, vx, vy, inside);
    }
  }

  pulseGust(strength = 1, dirX = 1, dirY = 0) {
    if (this.envHandler) this.envHandler.triggerGust(strength, dirX, dirY);
    this.emit("gust", { strength, dirX, dirY });
    // Toggle temporary gust state so leaves, loose paper, and steam physically react
    const stage = document.getElementById("desk-stage");
    if (stage && strength > 0.7 && !this.prefersReduced) {
      stage.classList.add("is-gusting");
      clearTimeout(this._gustTimer);
      this._gustTimer = setTimeout(() => stage.classList.remove("is-gusting"), 720);
    }
  }

  triggerClickBurst(x, y) {
    if (this.prefersReduced) return;
    if (this.envHandler) this.envHandler.spawnBurst(x, y);
    this.emit("burst", { x, y });
  }
}
