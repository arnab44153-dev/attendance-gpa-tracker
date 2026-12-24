# PulseTrack v4.0 Upgrade & Polish Plan

> **Execution:** Local-only upgrade (NO `git commit`, NO `git push`, NO Render deploy). Preserves Google-only Sign-In, zero GPA system, dual SQLite/PostgreSQL safety, `01 / Logo Cutout Reveal` pre-loader, and all v3.2/v3.3 dashboard routes.

**Goal:** Upgrade PulseTrack v4.0 `/login` to a full-bleed (`100vw × 100vh`) living interactive study-desk experience with 14 modular desk objects, cinematic laptop bezel zoom-in to Developer Details, lively wind/sand atmosphere with cursor turbulence, Liquid Cursor Reveal, strict dark/light theme coherence, and tactile signature animations across feature chapters and inner dashboard views.

**Architecture:** Zero build-step modular ES modules under `static/v4/` served cleanly by FastAPI, layered over `static/assets/desk-hero.jpeg` (`#F9F4F1` seamless edge-to-edge canvas). No React/Vite migration needed; preserves FastAPI static serving and zero production risk.

## Module Layout (`static/v4/`)
- `static/v4/InteractionManager.js` — Centralized state machine locking overlapping animations (page turns, zoom transitions, writing demos), focus/hover exclusivity, reduced-motion guard.
- `static/v4/DesktopEnvironment.js` — 60fps Canvas2D organic translucent wind ribbons + multi-depth sand/sunlit dust motes with cursor turbulence & theme-adaptive color ramps.
- `static/v4/CustomCursor.js` — Liquid Cursor Reveal (SVG gooey metaball filter + velocity-reactive trail + magnetic pull + context states: `default`, `interactive`, `pen`, `notebook`, `laptop`, `click`; disabled on touch & reduced motion).
- `static/v4/DesktopScene.js` — Full-bleed stage sizing, multi-layer mouse parallax, contact shadow depth response, wires all 14 modular objects.
- `static/v4/components/` (14 modular components registered to exact `viewBox="0 0 1000 1000"` illustration coordinates):
  - `Laptop.js` — Body/hinge lift + Screen cinematic zoom-in (keeps physical bezel visible as frame around expanding Developer Details view; scroll-up / Back / browser `popstate` smoothly reverses without reload).
  - `Keyboard.js` — 4-row individual key overlay; hover highlights keys, pointer depresses nearby keys, click triggers sequential typing wave.
  - `Trackpad.js` — Soft hover highlight, pointer-follow sheen, gentle press animation.
  - `Pen.js` — Idle float, hover lifts & rotates to writing angle, animated ink stroke following tip onto open notebook, leave preserves partial ink until reset, click runs handwritten `"PulseTrack"` demo.
  - `OpenNotebook.js` — Fixed spiral binding with metallic glint; left page warm highlight/lift; right page curl/turn right-to-left; click turns sequential study pages (blocks overlapping turns).
  - `ClosedNotebook.js` — Independent green notebook lift/tilt/travelling highlight; click opens cover revealing ruled mini pages with page turn.
  - `Glasses.js` — Idle lens reflection, hover lift/tilt/sparkle, click subtle optical magnifying reveal over notebook lines beneath.
  - `Plant.js` — Separate pot & 5 individual leaves; pot tilts/lifts subtly, leaves sway in wind & bend away from cursor staggered; click gentle rustle + soft warm sparkle.
  - `Calendar.js` — Frame lift, curling corner, live date highlight; click flips sheet to next month with compact illustration-matched preview.
  - `CalendarClips.js` — Two independent peach clips with spring tilt/rotation & click clip/unclip nudging calendar corner.
  - `TakeawayCup.js` — Left cup rise/lid highlight + upward fading steam; click gentle tilt + fuller steam.
  - `CoffeeMug.js` — Ceramic mug beside plant, attached 3D handle, liquid reflection; distinct lift + curling steam.
  - `LoosePaper.js` — Behind glasses; corner lift/paper wave; click slides forward showing minimal decorative study note without colliding.

## Key Polish Areas
1. **Full-Bleed Hero (`100vw × 100vh`)**: Seamless `#F9F4F1` canvas with `desk-hero.jpeg` scaled to generously anchor the lower-center viewport while keeping calm upper space for the floating `Unibody 8 Regular` hero title, minimal top-left docked logo, top-right magnetic `Sign In ↓`, and right-side 3D scroll rail.
2. **Strict Theme Coherence**: Every dark chapter (`#1C1917`, `#161412`) converts header, rail, cursor, wind/sand particles, cards, borders, **and the Google Sign-In card** into harmonious matte Espresso & Sand (`#211E1B` surface, `#342F2A` border, `#EDE8E0` text, `#A69D91` muted, high-contrast Google button surface). Light chapters harmonize in warm cream/sage/clay.
3. **Signature Animations**:
   - Attendance: kinetic buffer-gauge fill, SVG heartbeat pulse trace on subject bars, tactile spring press on buttons.
   - Timetable: mechanical split-flap / index-card flip between Day View & Weekly View with staggered slot reveal.
   - Assignments: physical ink-strike draw on completion, priority ribbon unfold, smooth card hover/reorder transitions.
   - Heatmap: staggered 3D isometric wave ignition + neighboring-cell ripple hover.
   - Login Finale: 3D scroll rail convergence into theme-coherent Google Sign-In stage.
4. **Verification**: `unittest` (22+ tests), `node --check` on all JS modules, Playwright interaction & responsive checks + visual screenshot review, and stitched Before/After video `demo_recordings/pulsetrack_v4_before_after.mp4` comparing `before_v4_0_pre_polish.webm` → `after_v4_polished.webm`.
