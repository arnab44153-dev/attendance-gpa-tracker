# PulseTrack v4.0 — Student Attendance & Productivity Workspace

PulseTrack is a full-stack, editorial-styled student productivity platform for subject-centric attendance tracking, smart timetables, assignment workflows, daily consistency streaks, and calm visual craft.

## Live Demo

**Website:** https://attendance-gpa-tracker.onrender.com

## Highlights in v4.0

- **Interactive Study-Desk Landing (`/login`):** Logo cutout pre-loader, full-bleed interactive illustrated study desk (16 responsive objects including grounded table lamp lighting, paper aeroplane in wind, laptop zoom-in to Developer Details), Liquid Cursor Reveal, Letter Dodge headline, GSAP Flip scroll choreography, sideways kinetic typography, and radial Light/Dark Mode Wipe.
- **Post-Login Expanding Hero Reveal:** Zero-flash expanding frame opening with the Pulse Core mark, connected **Italianno** calligraphic handwriting welcome (`Welcome, [First Name]`) with royal-blue stroke lead, color-wave sweep & flourish, gravity ink drop, curved arc to the profile avatar, and radial ink bloom into the dashboard.
- **Editorial Daily Folio Dashboard (`/dashboard`):**
  - Tri-Island floating auto-hide navbar with live clock, 7-day **Notification Center** (swipe-left actions & hold-to-delete crimson flood), inline radial Theme Wipe toggle, and **Slide-to-Logout** profile avatar gesture.
  - Above-the-fold Masthead + Momentum Ledger (Living Streak Fire + Classes Today), open `01 / Daily Sheet` planner, 50/50 `02 / Standing` & `03 / Deadlines` showcase, and full-width `04 / Consistency` 90-day heatmap.
  - Architectural grid-line studio backdrop with 3-depth parallax dust particles, Painter's Brush greeting cursor, and slow zigzag Paper Aeroplane celebration with cursor-playable confetti pile.
- **Secret Pulse Lab Arcade (Click the Logo on Any Page):** Hidden oscilloscope mini-game portal unlocked by clicking the PulseTrack logo on `/login`, `/dashboard`, or `/developer` — featuring **Heartbeat Sync** (P–Q–R–S–T rhythm), **Echo Ring** (contracting sonar rings & Harmonic Overdrive), and **Flatline Dodger** (live EKG pen pilot), complete with Web Audio synth sound and private `localStorage` personal bests.
- **Core Student Features:**
  - **Google Sign-In Only:** Isolated per-user data with signed HTTP-only cookies and zero demo accounts.
  - **Subject-Centric Attendance:** Per-subject percentages, attended/missed/total counts, target thresholds, buffer guidance, undo by date, and full attendance history.
  - **Smart Timetable (Day & Weekly Views):** Strict Day vs. 7-day Weekly overview with live class status, free periods, and Holiday / Cancelled Class markers.
  - **Assignment Manager:** Due dates, subject links, priority levels, weightage %, sub-task checklists, and deadline alerts.
  - **Profile & Settings Studio:** Centered hero card (show-only-if-available bio & academic strip), client-side cropped avatar upload modal, dual-theme console, and CSV/JSON exports.
- **Dual Matte Themes:** **Espresso & Sand** (Dark default) and **Warm Parchment** (Light), synced cleanly across `/login`, `/dashboard`, `/developer`, and **Pulse Lab**.

## Tech Stack

| Area | Technology |
| --- | --- |
| Backend | Python, FastAPI, Uvicorn |
| Validation | Pydantic |
| Cloud Database | PostgreSQL (via `DATABASE_URL`) |
| Local Database | SQLite fallback |
| PostgreSQL Driver | Psycopg 3 |
| Frontend | HTML5, CSS3, Vanilla JS / ES Modules, Canvas 2D, Web Audio API |
| Motion | GSAP (`ScrollTrigger`, `Flip`), Lenis, Vanta.js (`three@r134`) |
| Auth | Google Identity Services + signed session cookies (`itsdangerous`) |
| Hosting | Render |

## Project Structure

```text
attendance-gpa-tracker/
├── main.py                  # FastAPI app, routes, subjects & attendance APIs
├── auth_routes.py           # Google Sign-In, session cookies & profile APIs
├── db.py                    # Dual SQLite/PostgreSQL schema & idempotent migrations
├── services.py              # Shared attendance calculations & helpers
├── timetable_routes.py      # Smart timetable & today's-class APIs
├── assignment_routes.py     # Assignment CRUD, sub-tasks & deadline APIs
├── heatmap_routes.py        # 90-day consistency heatmap & streak APIs
├── exception_routes.py      # Holiday & cancelled-class exception APIs
├── extra_routes.py          # CSV/JSON export APIs
├── tests/
│   └── test_pulsetrack.py   # 22 API, migration & frontend contract tests
├── static/
│   ├── login.html           # Interactive v4.0 study-desk landing & Google Sign-In
│   ├── index.html           # Authenticated v4.0 dashboard
│   ├── developer.html       # Dual-theme Developer Details page
│   ├── pulse-lab.css/.js    # Secret logo-click 3-game oscilloscope arcade
│   ├── v4-landing.css/.js   # Landing orchestration & theme wipe
│   ├── v4/                  # Modular 16-object desk, cursor & scroll choreography
│   ├── dashboard/           # v4.0 dashboard CSS, intro, features & motion
│   ├── fonts/               # Local Unibody 8 Regular & Priestacy fallback fonts
│   ├── fonts.css            # Typography stack (Unibody 8, Italianno, Orbitron, Rajdhani)
│   └── app.js, subjects.js, assignments.js, heatmap.js, exceptions.js, profile.js, legal.js, theme.js
├── requirements.txt
└── README.md
```

## Run Locally

```bash
git clone https://github.com/arnab44153-dev/attendance-gpa-tracker.git
cd attendance-gpa-tracker
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS / Linux:      source .venv/bin/activate
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and configure:

| Variable | Required? | Description |
| --- | --- | --- |
| `SESSION_SECRET` | Yes in production | Strong random secret (≥ 32 chars) used to sign session cookies. |
| `GOOGLE_CLIENT_ID` | Optional locally | Google OAuth client ID for Google Sign-In. |
| `DATABASE_URL` | Optional locally; recommended in production | PostgreSQL connection string (uses SQLite if unset). |

Start the server:

```bash
uvicorn main:app --reload
```

Open `http://127.0.0.1:8000`.

## Run Tests

```bash
python -m unittest discover -s tests -v
```

## Author

**Arnab Mahato** — [@arnab44153-dev](https://github.com/arnab44153-dev)
