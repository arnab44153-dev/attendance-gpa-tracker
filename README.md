# 📊 PulseTrack — Student Attendance & GPA Tracker

A full-stack academic dashboard built to help students manage daily attendance, monitor subject-wise progress, and estimate their SGPA. PulseTrack combines a timetable, attendance tools, and GPA planning in one place.

---

## 🌐 Live Demo

**Coming soon** — PulseTrack requires a hosted Python backend and database before a public live demo can be available.

---

## ✨ Features

- 📅 **Weekly Timetable:** View classes by day of the week.
- ✅ **Quick Attendance Logging:** Mark classes as attended or missed with one click.
- ↩️ **Undo Support:** Reverse the latest attendance action when needed.
- 🧮 **Attendance Buffer Calculator:** Check how many classes you can skip or need to attend to reach your target attendance percentage.
- 🎓 **SGPA Estimator:** Estimate your SGPA and explore different grade scenarios.
- 📈 **What-If Mode:** Preview how grade changes can affect your SGPA.
- ⚙️ **Custom Grading Scale:** Edit the default 10-point grading scale to match your college's system.
- 💾 **Data Backup:** Export your data in CSV or JSON format.
- 🧪 **Demo Mode:** Load sample data to explore the dashboard.

---

## 🛠️ Tech Stack

| Part | Technology |
| --- | --- |
| Backend | Python, FastAPI, Uvicorn |
| Validation | Pydantic |
| Database | SQLite |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| API Communication | Fetch API |

---

## 📂 Project Structure

```
attendance-gpa-tracker/
│
├── main.py              # FastAPI application entry point
├── db.py                # Database setup and operations
├── services.py          # Shared application services
├── extra_routes.py      # Additional application routes
├── timetable_routes.py  # Timetable and attendance routes
├── gpa_routes.py        # GPA-related routes
├── requirements.txt     # Python dependencies
│
├── static/
│   ├── index.html        # Main dashboard
│   ├── styles.css        # Application styling
│   ├── app.js            # Main frontend logic
│   ├── subjects.js       # Subject management
│   └── gpa.js            # GPA calculator logic
│
└── README.md
```

---

## 🎯 Main Modules

**Attendance Management**
- Organize classes by weekday.
- Record attended and missed classes.
- Track attendance against a target threshold.

**Timetable**
- View the weekly class schedule.
- Support multi-hour lab sessions.

**GPA Planning**
- Estimate SGPA using subject grades and credits.
- Try different grade combinations before updating records.
- Customize the grading scale.

**Data & Testing**
- Export records for backup.
- Load demo data to try the dashboard.

---

## 📚 What I Practised

- Building REST APIs with FastAPI
- Connecting Python applications to SQLite
- Organizing backend code using separate route modules
- Connecting a JavaScript frontend to backend APIs
- Handling attendance and GPA calculations
- Working with CSV and JSON data exports
- Building a responsive dashboard interface

---

## 👨‍💻 Author

**Arnab Mahato**

GitHub: [@arnab44153-dev](https://github.com/arnab44153-dev)

---

## ⭐ Support

If you find this project useful, consider giving the repository a star!
