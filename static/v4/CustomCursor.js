/*
  PulseTrack v4.0 — /login Adapter for the Shared Atelier Studio Cursor
  Preserves 100% of InteractionManager's cursor contract (init, setState,
  setTheme, destroy) while delegating rendering to PulseTrackStudioCursor.
*/
export class CustomCursor {
  constructor(manager) {
    this.manager = manager;
    this.instance = null;
    this.enabled = false;
    if (manager) manager.cursorHandler = this;
  }

  init() {
    const legacyEl = document.getElementById("v4-cursor");
    if (legacyEl) legacyEl.style.display = "none";

    const Engine = window.PulseTrackStudioCursor;
    if (!Engine) return;
    if (this.manager && this.manager.prefersReduced) return;

    this.instance = new Engine({ mode: "landing", manager: this.manager });
    this.instance.init();
    this.enabled = this.instance.enabled;
  }

  setState(state = "default") {
    if (this.instance) {
      this.instance.setState(state, true);
    }
  }

  setTheme(mode) {
    if (this.instance) {
      this.instance.setTheme(mode);
    }
  }

  destroy() {
    if (this.instance) {
      this.instance.destroy();
      this.instance = null;
    }
  }
}
