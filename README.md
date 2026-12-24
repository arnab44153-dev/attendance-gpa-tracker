# PulseTrack v3.2 — Student Attendance & Productivity Tracker

PulseTrack is a full-stack student productivity dashboard for subject-centric attendance tracking, smart class timetables, assignment management, and academic consistency streaks.

## Live Demo

**Website:** https://attendance-gpa-tracker.onrender.com

## Features

- **Google Sign-In:** Sign in with a Google account to keep your own academic data isolated.
- **Subject-Centric Attendance:** Track attendance percentages, attended/missed/total classes, target thresholds, and buffer recommendations for every subject independently.
- **Today Dashboard:** View per-subject attendance status, daily summary (Classes Today & Day Streak), chronological timeline, upcoming deadlines, and 90-day consistency heatmap.
- **Smart Timetable (Day & Weekly Views):** Switch cleanly between a single-day schedule view (Mon–Sun) and a full 7-day weekly overview, with live class countdowns and free-period indicators.
- **Holiday & Cancelled Class Marker:** Mark full days as holidays or cancel individual classes without affecting attendance percentages.
- **Undo & Attendance History:** Reverse an attendance entry for a selected date or inspect and edit past attendance logs per subject.
- **Assignment Manager:** Add, edit, complete, filter, and delete assignments with due dates, subject links, priority levels, weightage, sub-task checklists, and deadline alerts.
- **Academic Consistency Heatmap:** Review 90-day attendance and completed-assignment activity, active days, and streaks.
- **Dual Matte Themes:** Espresso & Sand (Dark default) and Nordic Mist (Light), saved in browser storage.
- **Data Export:** Download attendance and academic records as CSV or JSON.
- **Profile Management:** Manage student academic details (college, department, current semester, roll number).

## Tech Stack

| Area | Technology |
| --- | --- |
| Backend | Python, FastAPI, Uvicorn |
| Data validation | Pydantic |
| Cloud database | PostgreSQL (when `DATABASE_URL` is configured) |
| Local database fallback | SQLite |
| PostgreSQL driver | Psycopg 3 |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Authentication | Google Identity Services, signed session cookies |
| Hosting | Render |

## Project Structure

```text
attendance-gpa-tracker/
├── main.py                  # FastAPI application and core subject/attendance APIs
├── auth_routes.py           # Google authentication and profile APIs
├── db.py                    # SQLite/PostgreSQL connection handling, schema setup, and migrations
├── services.py              # Shared attendance calculations and data helpers
├── timetable_routes.py      # Smart timetable and today's-class APIs
├── assignment_routes.py     # Assignment CRUD, sub-tasks, and deadline status APIs
├── heatmap_routes.py        # Academic activity heatmap and streak calculations
├── exception_routes.py      # Holiday and cancelled-class exception APIs
├── extra_routes.py          # CSV/JSON export APIs
├── requirements.txt         # Python dependencies
├── .env.example             # Example local environment configuration
├── tests/
│   └── test_pulsetrack.py   # API and regression tests
├── static/
│   ├── index.html            # Main dashboard
│   ├── login.html            # Google Sign-In page
│   ├── styles.css            # Dual-theme design system styles
│   ├── fonts.css             # Local Unibody 8 Regular + Google Fonts setup
│   ├── theme.js              # Theme toggle and desktop cursor ring
│   ├── legal.js              # About, Terms, Privacy, and Contact modals
│   ├── app.js                # Today dashboard and timetable interactions
│   ├── subjects.js           # Subject-centric management & attendance history
│   ├── assignments.js        # Assignment manager interactions
│   ├── heatmap.js            # Academic consistency heatmap UI
│   ├── exceptions.js         # Holiday & cancelled class controls
│   └── profile.js            # Profile and export interactions
└── README.md
```

## Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/arnab44153-dev/attendance-gpa-tracker.git
cd attendance-gpa-tracker
```

### 2. Create and activate a virtual environment

**Windows (PowerShell):**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux:**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables

Copy `.env.example` to `.env` and set the values for your environment.

| Variable | Required? | Description |
| --- | --- | --- |
| `SESSION_SECRET` | Yes in production | Random secret used to sign session cookies. Use a strong random value of at least 32 characters. |
| `GOOGLE_CLIENT_ID` | Optional locally | Google OAuth client ID. Required to enable Google Sign-In. |
| `DATABASE_URL` | Optional locally; recommended in production | PostgreSQL connection URL. If omitted, the app uses its local SQLite database. |

**Security:** Never commit your real `.env` file, session secret, OAuth credentials, or database URL. The `.env` file is ignored by Git. On Render, configure secrets in the service's Environment settings. Production startup rejects a missing or weak `SESSION_SECRET`.

### 5. Start the application

```bash
uvicorn main:app --reload
```

Open http://127.0.0.1:8000 in your browser.

## Run Tests

Run the API and regression test suite from the repository root:

```bash
python -m unittest discover -s tests -v
```

## Author

**Arnab Mahato**

GitHub: [@arnab44153-dev](https://github.com/arnab44153-dev)
