# PulseTrack — Student Attendance & GPA Tracker

A full-stack personal academic dashboard built with **Python (FastAPI)**, **SQLite**, and a responsive vanilla **HTML/CSS/JS** frontend. Designed for fast daily attendance logging and live SGPA planning.

## Features
- **Today's Classes Timetable View:** Filter classes by weekday (Mon–Sun), support multi-hour lab weights (`2x`), and log `+ Attended` / `+ Missed` with 1-click **Undo**.
- **Smart Skip / Attend Buffer Calculator:** Automatically calculates how many classes you can safely miss or must attend consecutively to hit your target attendance threshold (default 75%).
- **SGPA Estimator & What-If Mode:** Test grade changes live with delta previews (`+0.25` / `-0.15`) before saving them to the database.
- **Custom Editable Grading Scale:** Pre-seeded with a 10-point scale (`O` to `F`) and fully customizable to any college grading system (including 4-point GPA).
- **Backup & Demo Mode:** 1-click CSV/JSON export and a **Load Demo Data** button for instant testing.

## Tech Stack
- **Backend:** Python, FastAPI, Uvicorn, Pydantic
- **Database:** SQLite (`subjects`, `timetable_slots`, `attendance_logs`, `grade_scale`)
- **Frontend:** Vanilla HTML5, CSS3, JavaScript (Fetch API)

## Run Locally
```bash
git clone [https://github.com/](https://github.com/)<your-username>/attendance-gpa-tracker.git
cd attendance-gpa-tracker

python -m venv .venv
# Windows:
.venv\Scripts\activate
# Mac/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload