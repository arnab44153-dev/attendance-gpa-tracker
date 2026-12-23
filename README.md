# PulseTrack — Student Attendance & GPA Tracker

PulseTrack is a full-stack student productivity dashboard for managing attendance, class schedules, assignments, academic consistency, and semester performance.

## Live Demo

**Website:** https://attendance-gpa-tracker.onrender.com

## Features

- **Google Sign-In:** Sign in with a Google account and keep academic data in your own account.
- **Private Demo Sandbox:** Explore the app with an isolated demo session.
- **Smart Timetable:** Manage weekly class slots, switch between daily and weekly views, and see free periods.
- **Today's Classes:** View scheduled classes and quickly record attendance.
- **Attendance Tracking:** Record attended or missed classes and review attendance history.
- **Undo Attendance:** Reverse an attendance entry for a selected date.
- **Attendance Buffer Calculator:** Calculate how many classes you can miss or need to attend to reach your target.
- **Assignment Manager:** Add, edit, complete, filter, and delete assignments with due dates, subject links, notes, and deadline alerts.
- **Academic Consistency Heatmap:** Review daily attendance and completed-assignment activity, active days, and streaks.
- **SGPA Estimator:** Estimate SGPA using subject credits and expected grades.
- **What-If Mode:** Preview how changing grades affects SGPA.
- **Custom Grading Scale:** Configure grade labels and grade points.
- **Data Export:** Download attendance and academic data as CSV or JSON.
- **Profile & Past Semesters:** Manage profile details and add previous semester results.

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
├── auth_routes.py           # Google authentication, demo sessions and profile APIs
├── db.py                    # SQLite/PostgreSQL connection handling and schema setup
├── services.py              # Shared attendance calculations and data helpers
├── timetable_routes.py      # Smart timetable and today's-class APIs
├── assignment_routes.py     # Assignment CRUD and deadline status APIs
├── heatmap_routes.py        # Academic activity heatmap and streak calculations
├── gpa_routes.py            # SGPA, grade-scale and what-if APIs
├── extra_routes.py          # Demo data and CSV/JSON export APIs
├── requirements.txt         # Python dependencies
├── .env.example             # Example local environment configuration
├── tests/
│   └── test_pulsetrack.py   # API and regression tests
├── static/
│   ├── index.html            # Main dashboard
│   ├── login.html            # Login and demo entry page
│   ├── styles.css            # Application styles
│   ├── app.js                # Main dashboard and timetable interactions
│   ├── assignments.js        # Assignment manager interactions
│   ├── heatmap.js            # Academic consistency heatmap UI
│   ├── subjects.js           # Subject management
│   ├── gpa.js                # GPA calculator interactions
│   └── profile.js            # Profile and past-semester interactions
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
| `GOOGLE_CLIENT_ID` | Optional for local demo | Google OAuth client ID. Required to enable Google Sign-In. |
| `DATABASE_URL` | Optional locally; recommended in production | PostgreSQL connection URL. If omitted, the app uses its local SQLite database. |

**Security:** Never commit your real `.env` file, session secret, OAuth credentials, or database URL. The `.env` file is ignored by Git. On Render, configure secrets in the service's Environment settings. Production startup rejects a missing or weak `SESSION_SECRET`.

### 5. Start the application

```bash
uvicorn main:app --reload
```

Open http://127.0.0.1:8000 in your browser.

## Database Notes

- When `DATABASE_URL` contains a PostgreSQL URL, PulseTrack uses PostgreSQL through Psycopg.
- When `DATABASE_URL` is not configured, PulseTrack uses a local SQLite database file.
- For a hosted deployment, use a managed PostgreSQL database and keep its connection URL in Render environment variables.
- Do not rely on an ephemeral application filesystem for production SQLite data.

## Run Tests

Run the API and regression test suite from the repository root:

```bash
python -m unittest discover -s tests -v
```

The suite covers health checks, authentication, isolated demo sessions, database connection cleanup, subject and attendance operations, attendance undo, input validation, timetable responses, assignment CRUD and deadline alerts, heatmap aggregation, GPA calculations, demo data, and exports.

## Deployment on Render

The live application is hosted on Render and is connected to the `main` branch of this GitHub repository. New commits to `main` trigger an automatic deployment.

Required production configuration:

- `SESSION_SECRET`: strong random secret (at least 32 characters).
- `DATABASE_URL`: managed PostgreSQL connection URL for persistent cloud data.
- `GOOGLE_CLIENT_ID`: configure this if Google Sign-In should be enabled.

The application listens on Render's `PORT` and exposes `/api/health` as its health-check endpoint.

## What I Practised

- Building REST APIs with FastAPI.
- Working with relational databases using SQLite and PostgreSQL.
- Organizing backend code into route modules.
- Connecting a JavaScript frontend to backend APIs.
- Implementing authentication and session handling.
- Building timetable, assignment, and academic activity features.
- Writing automated API and regression tests.
- Deploying and maintaining a full-stack application.

## Author

**Arnab Mahato**

GitHub: [@arnab44153-dev](https://github.com/arnab44153-dev)

If you find PulseTrack useful, feel free to star the repository.
