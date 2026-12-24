/*
  PulseTrack v4.0 — DesktopScene Orchestrator
  Mounts the full-bleed living study desk & all 14 modular interactive components
  in exact painter's order with multi-layer mouse parallax and calm contact shadows.
*/
import { createLaptop } from "./components/Laptop.js";
import { createKeyboard } from "./components/Keyboard.js";
import { createTrackpad } from "./components/Trackpad.js";
import { createPen } from "./components/Pen.js";
import { createOpenNotebook } from "./components/OpenNotebook.js";
import { createClosedNotebook } from "./components/ClosedNotebook.js";
import { createGlasses } from "./components/Glasses.js";
import { createPlant } from "./components/Plant.js";
import { createCalendar } from "./components/Calendar.js";
import { createCalendarClips } from "./components/CalendarClips.js";
import { createTakeawayCup } from "./components/TakeawayCup.js";
import { createCoffeeMug } from "./components/CoffeeMug.js";
import { createLoosePaper } from "./components/LoosePaper.js";
import { createTableLamp } from "./components/TableLamp.js";
import { createPaperAeroplane } from "./components/PaperAeroplane.js";

export class DesktopScene {
  constructor({ heroEl, stageWrap, deskStage, svgLayer, manager }) {
    this.heroEl = heroEl;
    this.stageWrap = stageWrap;
    this.deskStage = deskStage;
    this.svgLayer = svgLayer;
    this.manager = manager;
    this.components = {};
    this.parallaxRaf = null;
    this.zoomed = false;
  }

  init() {
    if (!this.svgLayer || !this.deskStage || !this.heroEl) return;

    // Painter's order: back -> front
    this.components.loosePaper = createLoosePaper({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.calendar = createCalendar({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.calendarClips = createCalendarClips({
      svgLayer: this.svgLayer,
      manager: this.manager,
      onNudgeCalendar: () => this.components.calendar?.nudgePaper(),
    });
    this.components.plant = createPlant({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.tableLamp = createTableLamp({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.takeawayCup = createTakeawayCup({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.coffeeMug = createCoffeeMug({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.laptop = createLaptop({
      svgLayer: this.svgLayer,
      stageWrap: this.stageWrap,
      deskStage: this.deskStage,
      manager: this.manager,
      onZoomChange: (isZoomed) => {
        this.zoomed = isZoomed;
        if (isZoomed) {
          this.tx = 0;
          this.ty = 0;
          this.px = 0;
          this.py = 0;
        }
      },
    });
    this.components.keyboard = createKeyboard({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.trackpad = createTrackpad({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.openNotebook = createOpenNotebook({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.glasses = createGlasses({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.closedNotebook = createClosedNotebook({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.pen = createPen({ svgLayer: this.svgLayer, manager: this.manager });
    this.components.paperAeroplane = createPaperAeroplane({ heroEl: this.heroEl, manager: this.manager });

    this._initParallax();
  }

  _initParallax() {
    if (this.manager.prefersReduced) return;
    this.tx = 0;
    this.ty = 0;
    this.cx = 0;
    this.cy = 0;
    this.px = 0;
    this.py = 0;

    this.heroEl.addEventListener(
      "mousemove",
      (e) => {
        if (this.zoomed) return;
        const rect = this.heroEl.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        this.ty = nx * 4.2;
        this.tx = -ny * 3.1;
        this.px = nx * 10;
        this.py = ny * 7;
      },
      { passive: true }
    );

    this.heroEl.addEventListener("mouseleave", () => {
      this.tx = 0;
      this.ty = 0;
      this.px = 0;
      this.py = 0;
    });

    const step = () => {
      if (!this.zoomed) {
        this.cx += (this.tx - this.cx) * 0.08;
        this.cy += (this.ty - this.cy) * 0.08;
        this.deskStage.style.setProperty("--tilt-x", `${this.cx.toFixed(2)}deg`);
        this.deskStage.style.setProperty("--tilt-y", `${this.cy.toFixed(2)}deg`);
        this.deskStage.style.setProperty("--par-x", `${(this.px * 0.7).toFixed(1)}px`);
        this.deskStage.style.setProperty("--par-y", `${(this.py * 0.6).toFixed(1)}px`);
      }
      this.parallaxRaf = requestAnimationFrame(step);
    };
    this.parallaxRaf = requestAnimationFrame(step);
  }
}
