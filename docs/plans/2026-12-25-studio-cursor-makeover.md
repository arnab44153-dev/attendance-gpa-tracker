# PulseTrack v4.0 — Studio Cursor Makeover Plan

> **Execution:** Local-only upgrade (zero build step, FastAPI static serving). Strictly preserves the **Painter's Brush** (`data-pt-brush="1"` + `#greeting-heading` watercolor painting), `InteractionManager` API contracts, Google-only Sign-In, Pulse Lab handoff, touch disabling, and `prefers-reduced-motion` safety.

## Goal
Replace the two duplicated, heavy full-viewport SVG-goo cursor implementations (`/login` and `/`) and the unstyled OS cursor on `/developer` with one cohesive, 60-120fps **Atelier Ink & Drafting Studio Cursor** while keeping and dramatically upgrading the **Painter's Brush**.

## Root-Cause Audit (from `systematic-debugging` & `unslop`)
1. **Duplicate cursors on dashboard inputs:** `v4-dashboard.css` set `cursor: text !important` on inputs while `.dash-cursor[data-state="text"]` also drew a custom bar.
2. **Drag gesture conflict:** `#hdr-avatar` (`cursor: grab`) and swipeable notification rows lacked a dedicated `grab`/`grabbing` cursor state.
3. **Full-viewport SVG filter overhead:** `feGaussianBlur` + `feColorMatrix` over `position: fixed; inset: 0` forced full-screen raster work each frame.
4. **Idle `rAF` loops & missing tab-blur cleanup:** Both cursors ran `requestAnimationFrame` continuously when idle and did not sleep on `blur` / `visibilitychange` or when Pulse Lab was open.
5. **Basic Painter's Brush SVG:** 3 flat triangles with static fill and no pigment sync with `v4-features.js` or handle sway.
6. **Inconsistent `/developer` page:** Only showed the raw OS cursor.

## Design Direction
- **World:** Architect's drafting desk, fountain pen nib, brass reticle, sable watercolor brush, warm paper & espresso ink.
- **Character:** Exact, inked, tactile, quiet.
- **Zero fluff:** No neon glows, no purple gradients, no floating black pill labels, no extra WebGL context.

## Architecture (Single Shared Module)
- `static/cursor/studio-cursor.css` — Token-driven (`data-theme` & `data-active-mode`) styling for core nib, spring-damped reticle, corner-bracket magnet lock, surgical crosshair (`precision`), serif I-beam (`text`), grip arrows (`grab`/`grabbing`), desk loupe icons (`pen`/`notebook`/`laptop`), and the upgraded **Atelier Sable Painter's Brush** SVG.
- `static/cursor/studio-cursor.js` — Single zero-dependency engine (`window.PulseTrackStudioCursor`):
  - **Pixel-zero nib** (`translate3d(tx, ty, 0)`) so pointer hit-testing always feels instant.
  - **Spring-damped outer reticle** with velocity squash/stretch + angle alignment (GPU transforms only).
  - **DPR-capped Canvas2D calligraphic ink ribbon + watercolor brush dabs + radial click ripple bursts** (replaces expensive full-screen SVG goo blur!).
  - **Auto-sleeping `rAF` loop** (stops once pointer settles and ripples/trail fade; wakes on pointer/scroll events; pauses cleanly on `blur`, `visibilitychange`, and `body.is-pulse-lab-open`).
  - **Live Painter's Brush pigment sync** reading `--pt-brush-pigment` set by `v4-features.js`, velocity-reactive handle sway anchored strictly around `(0, 0)`, and press compression blot.
- `static/v4/CustomCursor.js` — Clean thin adapter delegating to `StudioCursor` while preserving the full `InteractionManager` API (`init`, `setState`, `setTheme`, `destroy`).
- `static/dashboard/v4-features.js` — Syncs `--pt-brush-pigment` on `document.documentElement` whenever a greeting letter is painted so the brush bristles visibly load the active ink color.
- `static/dashboard/v4-dashboard.js` & `static/dashboard/v4-dashboard.css` — Replaces duplicated cursor logic with `StudioCursor` and fixes double-cursor input rules.
- `static/login.html`, `static/index.html`, `static/developer.html` — Load shared cursor assets cleanly; `static/pulse-lab.css` hides `.pt-studio-cursor` when Pulse Lab is open.

## Verification
Run a native Python Playwright script against the running FastAPI app to verify:
- Zero console/page errors on `/login`, `/developer`, and dashboard view.
- Custom cursor activates on fine pointers and responds to `default`, `magnet`, `precision`, `text`, `grab`, `grabbing`, `pen`, `notebook`, `laptop`, and `brush`.
- Only one cursor renders on text inputs (no duplicate OS + custom I-beam).
- Painter's Brush bristle tip stays anchored at `(clientX, clientY)` with dynamic pigment sync (`--pt-brush-pigment`).
- Visual screenshots confirm craft quality in both Dark and Light modes.
