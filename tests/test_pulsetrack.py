import csv
import io
import os
import re
from datetime import date, timedelta
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

import auth_routes
import db
import main


class PulseTrackTestCase(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.test_db = Path(self.tmpdir.name) / "test_tracker.db"
        self.orig_db_path = db.DB_PATH
        self.orig_use_pg = db.USE_POSTGRES
        db.DB_PATH = self.test_db
        db.USE_POSTGRES = False
        db.init_db()
        main.app.dependency_overrides.clear()
        self.client = TestClient(main.app)

    def tearDown(self):
        main.app.dependency_overrides.clear()
        self.client.close()
        db.DB_PATH = self.orig_db_path
        db.USE_POSTGRES = self.orig_use_pg
        self.tmpdir.cleanup()

    def _create_test_user(
        self,
        google_sub: str = "google:test-1",
        email: str = "student@example.com",
        name: str = "Test Student",
    ) -> dict:
        with db.get_connection() as conn:
            cur = conn.execute(
                "INSERT INTO users (google_sub, email, name) VALUES (?, ?, ?)",
                (google_sub, email, name),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)

    def _act_as(self, user: dict) -> None:
        main.app.dependency_overrides[auth_routes.get_current_user] = lambda: user

    # --- Health & Auth ---

    def test_health_check(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {"status": "ok"})

    def test_unauthenticated_access_blocked(self):
        for path in ("/api/subjects", "/api/timetable", "/api/auth/me", "/api/assignments"):
            res = self.client.get(path)
            self.assertEqual(res.status_code, 401, f"Expected 401 on {path}")

    def test_b01_production_secret_validation(self):
        with patch.dict(os.environ, {"RENDER": "true", "SESSION_SECRET": ""}, clear=False):
            with self.assertRaises(RuntimeError):
                auth_routes._load_session_secret()

        with patch.dict(
            os.environ,
            {"RENDER": "true", "SESSION_SECRET": "pulsetrack-dev-secret-change-me"},
            clear=False,
        ):
            with self.assertRaises(RuntimeError):
                auth_routes._load_session_secret()

        strong = "a" * 40
        with patch.dict(os.environ, {"RENDER": "true", "SESSION_SECRET": strong}, clear=False):
            self.assertEqual(auth_routes._load_session_secret(), strong)

    def test_logout_clears_session(self):
        self._act_as(self._create_test_user())
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)
        res = self.client.post("/api/auth/logout")
        self.assertEqual(res.status_code, 200)
        main.app.dependency_overrides.clear()
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

    # --- Database Lifecycle (B05) ---

    def test_b05_connection_closes_and_rolls_back(self):
        leaked = None
        with db.get_connection() as conn:
            leaked = conn
            conn.execute("SELECT 1")
        with self.assertRaises(sqlite3.ProgrammingError):
            leaked.execute("SELECT 1")

        with self.assertRaises(RuntimeError):
            with db.get_connection() as conn:
                conn.execute(
                    "INSERT INTO users (google_sub, email, name) VALUES (?, ?, ?)",
                    ("rollback:1", "rollback@example.com", "Rollback User"),
                )
                raise RuntimeError("boom")
        with db.get_connection() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", ("rollback@example.com",)).fetchone()
            self.assertIsNone(row)

    # --- v3.2 GPA Removal & Safe DB Migration ---

    def test_v32_gpa_and_grade_scale_routes_removed(self):
        self._act_as(self._create_test_user())
        self.assertEqual(self.client.get("/api/gpa").status_code, 404)
        self.assertEqual(self.client.post("/api/gpa/what-if", json={"overrides": {}}).status_code, 404)
        self.assertEqual(self.client.get("/api/grade-scale").status_code, 404)
        self.assertEqual(self.client.put("/api/grade-scale", json={"grades": []}).status_code, 404)
        self.assertEqual(self.client.post("/api/grade-scale/reset").status_code, 404)

    def test_v32_profile_no_gpa_history_and_updates_work(self):
        self._act_as(self._create_test_user())
        me = self.client.get("/api/auth/me")
        self.assertEqual(me.status_code, 200)
        payload = me.json()
        self.assertIn("user", payload)
        self.assertNotIn("past_semesters", payload)
        self.assertNotIn("past_cgpa", payload)
        self.assertNotIn("past_credits", payload)

        # Past semester GPA endpoints must be removed
        self.assertEqual(
            self.client.post("/api/profile/semesters", json={"semester_name": "Sem 1", "credits": 20, "sgpa": 9.0}).status_code,
            404,
        )
        self.assertEqual(self.client.delete("/api/profile/semesters/1").status_code, 404)

        # Normal profile update still works
        upd = self.client.put(
            "/api/auth/profile",
            json={
                "name": "Updated Student",
                "bio": "CS undergrad tracking daily lectures.",
                "college": "Test Institute",
                "department": "CSE",
                "semester": "Sem 4",
                "roll_no": "2026CSE001",
            },
        )
        self.assertEqual(upd.status_code, 200)
        u = upd.json()["user"]
        self.assertEqual(u["name"], "Updated Student")
        self.assertEqual(u["bio"], "CS undergrad tracking daily lectures.")
        self.assertEqual(u["college"], "Test Institute")
        self.assertEqual(u["semester"], "Sem 4")
        self.assertEqual(u["roll_no"], "2026CSE001")

    def test_v33_profile_avatar_validation_and_logout_cookie(self):
        self._act_as(self._create_test_user())

        # Valid lightweight base64 PNG data URL
        valid_png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        ok_res = self.client.put(
            "/api/auth/profile",
            json={
                "name": "Avatar Student",
                "bio": "Hello PulseTrack",
                "college": "HIT",
                "semester": "Sem 4",
                "roll_no": "CSE42",
                "avatar_url": valid_png,
            },
        )
        self.assertEqual(ok_res.status_code, 200)
        # Re-read the persisted user row (mimicking cookie auth's DB lookup)
        saved_user = ok_res.json()["user"]
        self._act_as(saved_user)
        me_user = self.client.get("/api/auth/me").json()["user"]
        self.assertEqual(me_user["avatar_url"], valid_png)
        self.assertEqual(me_user["bio"], "Hello PulseTrack")
        self.assertEqual(me_user["roll_no"], "CSE42")

        # Reject invalid or oversized avatar URLs with HTTP 400
        for bad_url in (
            "javascript:alert(1)",
            "data:text/html;base64,PHNjcmlwdD4=",
            "data:image/svg+xml;base64,PHN2Zz4=",
            "ftp://example.com/pic.png",
            "data:image/jpeg;base64," + ("A" * 150_050),
        ):
            bad_res = self.client.put("/api/auth/profile", json={"avatar_url": bad_url})
            self.assertEqual(bad_res.status_code, 400, f"Expected 400 for avatar_url={bad_url[:30]}")

        # Clearing avatar_url to empty string is allowed
        clr = self.client.put("/api/auth/profile", json={"avatar_url": ""})
        self.assertEqual(clr.status_code, 200)
        self.assertEqual(clr.json()["user"]["avatar_url"], "")

        # Logout deletes cookie with matching path/httponly/samesite flags
        lo = self.client.post("/api/auth/logout")
        self.assertEqual(lo.status_code, 200)
        set_cookie = lo.headers.get("set-cookie", "").lower()
        self.assertIn("pulsetrack_session=", set_cookie)
        self.assertIn("path=/", set_cookie)
        self.assertIn("httponly", set_cookie)
        self.assertIn("samesite=lax", set_cookie)

    def test_v32_sqlite_migration_removes_gpa_and_preserves_data(self):
        legacy_db = Path(self.tmpdir.name) / "legacy_v31.db"
        conn = sqlite3.connect(legacy_db)
        conn.row_factory = sqlite3.Row
        conn.executescript(
            """
            PRAGMA foreign_keys = ON;
            CREATE TABLE users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                google_sub TEXT UNIQUE,
                email TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                avatar_url TEXT DEFAULT '',
                college TEXT DEFAULT '',
                department TEXT DEFAULT '',
                semester TEXT DEFAULT '',
                roll_number TEXT DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE subjects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                credits REAL NOT NULL DEFAULT 3.0,
                target_pct REAL NOT NULL DEFAULT 75.0,
                expected_grade TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE(user_id, name),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            CREATE TABLE attendance_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subject_id INTEGER NOT NULL,
                log_date TEXT NOT NULL,
                status TEXT NOT NULL,
                weight INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
            );
            CREATE TABLE timetable_slots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subject_id INTEGER NOT NULL,
                day_of_week INTEGER NOT NULL,
                start_time TEXT NOT NULL,
                class_weight INTEGER NOT NULL DEFAULT 1,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
            );
            CREATE TABLE grade_scale (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                label TEXT NOT NULL,
                points REAL NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE past_semesters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                semester_name TEXT NOT NULL,
                credits REAL NOT NULL,
                sgpa REAL NOT NULL
            );
            CREATE TABLE assignments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subject_id INTEGER,
                title TEXT NOT NULL,
                due_date TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                completed_at TEXT,
                notes TEXT DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
            );
            INSERT INTO users (id, google_sub, email, name) VALUES (1, 'g:1', 'migrated@example.com', 'Migrated User');
            INSERT INTO subjects (id, user_id, name, credits, target_pct, expected_grade) VALUES (42, 1, 'Discrete Math', 4.0, 80.0, 'O');
            INSERT INTO attendance_logs (user_id, subject_id, log_date, status, weight) VALUES (1, 42, '2026-12-20', 'attended', 1);
            INSERT INTO timetable_slots (user_id, subject_id, day_of_week, start_time, class_weight) VALUES (1, 42, 0, '09:00', 1);
            INSERT INTO assignments (user_id, subject_id, title, due_date) VALUES (1, 42, 'Problem Set', '2026-12-28');
            INSERT INTO grade_scale (user_id, label, points, sort_order) VALUES (1, 'O', 10.0, 1);
            INSERT INTO past_semesters (user_id, semester_name, credits, sgpa) VALUES (1, 'Sem 1', 20.0, 9.2);
            """
        )
        conn.commit()
        conn.close()

        db.DB_PATH = legacy_db
        db.init_db()
        # Running init_db a second time must be idempotent
        db.init_db()

        with db.get_connection() as check_conn:
            tables = {
                r["name"]
                for r in check_conn.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'table'"
                ).fetchall()
            }
            self.assertNotIn("grade_scale", tables)
            self.assertNotIn("past_semesters", tables)

            subj_cols = {
                r["name"]
                for r in check_conn.execute("PRAGMA table_info(subjects)").fetchall()
            }
            self.assertNotIn("credits", subj_cols)
            self.assertNotIn("expected_grade", subj_cols)
            self.assertIn("target_pct", subj_cols)

            subj = check_conn.execute("SELECT * FROM subjects WHERE id = 42").fetchone()
            self.assertIsNotNone(subj)
            self.assertEqual(subj["name"], "Discrete Math")
            self.assertEqual(subj["target_pct"], 80.0)
            self.assertEqual(check_conn.execute("SELECT COUNT(*) AS c FROM attendance_logs WHERE subject_id = 42").fetchone()["c"], 1)
            self.assertEqual(check_conn.execute("SELECT COUNT(*) AS c FROM timetable_slots WHERE subject_id = 42").fetchone()["c"], 1)
            self.assertEqual(check_conn.execute("SELECT COUNT(*) AS c FROM assignments WHERE subject_id = 42").fetchone()["c"], 1)

    # --- Subjects, Attendance & Undo ---

    def test_subject_crud_and_duplicate_conflict(self):
        self._act_as(self._create_test_user())
        res = self.client.post("/api/subjects", json={"name": "Compiler Design", "target_pct": 80.0})
        self.assertEqual(res.status_code, 201)
        sid = res.json()["id"]
        self.assertNotIn("credits", res.json())
        self.assertNotIn("expected_grade", res.json())

        dup = self.client.post("/api/subjects", json={"name": "Compiler Design"})
        self.assertEqual(dup.status_code, 409)

        upd = self.client.put(f"/api/subjects/{sid}", json={"target_pct": 85.0})
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["target_pct"], 85.0)

        dele = self.client.delete(f"/api/subjects/{sid}")
        self.assertEqual(dele.status_code, 200)
        self.assertEqual(self.client.get("/api/subjects").json(), [])

    def test_subject_with_no_attendance_records_and_stats(self):
        self._act_as(self._create_test_user())
        res = self.client.post("/api/subjects", json={"name": "Graph Theory", "target_pct": 75.0})
        self.assertEqual(res.status_code, 201)
        subj = res.json()
        self.assertIsNone(subj["percentage"])
        self.assertEqual(subj["status"], "neutral")
        self.assertEqual(subj["attended"], 0)
        self.assertEqual(subj["missed"], 0)
        self.assertEqual(subj["total"], 0)
        self.assertEqual(subj["message"], "No classes logged yet.")

        sid = subj["id"]
        for _ in range(3):
            self.client.post("/api/attendance", json={"subject_id": sid, "status": "attended", "log_date": "2026-12-20"})
        self.client.post("/api/attendance", json={"subject_id": sid, "status": "missed", "log_date": "2026-12-20"})

        listed = self.client.get("/api/subjects").json()[0]
        self.assertEqual(listed["attended"], 3)
        self.assertEqual(listed["missed"], 1)
        self.assertEqual(listed["total"], 4)
        self.assertEqual(listed["percentage"], 75.0)
        self.assertEqual(listed["status"], "warning")
        self.assertEqual(listed["can_skip"], 0)

    def test_b08_undo_scoped_to_date(self):
        self._act_as(self._create_test_user())
        sid = self.client.post("/api/subjects", json={"name": "Operating Systems"}).json()["id"]

        self.assertEqual(
            self.client.post("/api/attendance", json={"subject_id": sid, "status": "attended", "log_date": "2026-12-20"}).status_code,
            201,
        )
        self.assertEqual(
            self.client.post("/api/attendance", json={"subject_id": sid, "status": "missed", "log_date": "2026-12-21"}).status_code,
            201,
        )

        res = self.client.delete(f"/api/attendance/undo/{sid}?log_date=2026-12-21")
        self.assertEqual(res.status_code, 200)
        history = self.client.get(f"/api/attendance/{sid}").json()
        self.assertEqual([h["log_date"] for h in history], ["2026-12-20"])

        res2 = self.client.delete(f"/api/attendance/undo/{sid}?log_date=2026-12-21")
        self.assertEqual(res2.status_code, 404)
        history2 = self.client.get(f"/api/attendance/{sid}").json()
        self.assertEqual([h["log_date"] for h in history2], ["2026-12-20"])

    def test_b07_invalid_date_and_time_rejected(self):
        self._act_as(self._create_test_user())
        sid = self.client.post("/api/subjects", json={"name": "Networks"}).json()["id"]

        for bad_date in ("2026-02-30", "2026-1-5", "not-a-date"):
            r1 = self.client.post("/api/attendance", json={"subject_id": sid, "status": "attended", "log_date": bad_date})
            self.assertEqual(r1.status_code, 400, f"Expected 400 for log_date={bad_date}")
            r2 = self.client.get(f"/api/today?day_of_week=0&client_date={bad_date}")
            self.assertEqual(r2.status_code, 400, f"Expected 400 for client_date={bad_date}")

        for bad_time in ("25:00", "9:00", "12:60", "abcd"):
            r3 = self.client.post(
                "/api/timetable",
                json={"subject_id": sid, "day_of_week": 0, "start_time": bad_time, "class_weight": 1},
            )
            self.assertEqual(r3.status_code, 400, f"Expected 400 for start_time={bad_time}")

    def test_b09_attendance_history_limit_bounds(self):
        self._act_as(self._create_test_user())
        sid = self.client.post("/api/subjects", json={"name": "DBMS"}).json()["id"]

        self.assertEqual(self.client.get(f"/api/attendance/{sid}").status_code, 200)
        self.assertEqual(self.client.get(f"/api/attendance/{sid}?limit=1").status_code, 200)
        self.assertEqual(self.client.get(f"/api/attendance/{sid}?limit=200").status_code, 200)
        for bad in (0, -1, 201, 9999):
            self.assertEqual(
                self.client.get(f"/api/attendance/{sid}?limit={bad}").status_code,
                422,
                f"Expected 422 for limit={bad}",
            )

    # --- Timetable Day View vs Weekly View ---

    def test_timetable_day_view_and_weekly_view(self):
        self._act_as(self._create_test_user())
        s_mon = self.client.post("/api/subjects", json={"name": "Algorithms"}).json()["id"]
        s_wed = self.client.post("/api/subjects", json={"name": "OS"}).json()["id"]

        self.assertEqual(
            self.client.post("/api/timetable", json={"subject_id": s_mon, "day_of_week": 0, "start_time": "09:30", "class_weight": 2}).status_code,
            201,
        )
        self.assertEqual(
            self.client.post("/api/timetable", json={"subject_id": s_wed, "day_of_week": 2, "start_time": "11:00", "class_weight": 1}).status_code,
            201,
        )

        self.client.post("/api/attendance", json={"subject_id": s_mon, "status": "attended", "log_date": "2026-12-21", "weight": 2})

        # Day View: Monday only
        mon = self.client.get("/api/today?day_of_week=0&client_date=2026-12-21").json()
        self.assertEqual(mon["day_name"], "Monday")
        self.assertEqual(len(mon["classes"]), 1)
        self.assertEqual(mon["classes"][0]["subject"]["name"], "Algorithms")
        self.assertEqual(mon["classes"][0]["logged_today"], "attended")

        # Day View: Wednesday only
        wed = self.client.get("/api/today?day_of_week=2&client_date=2026-12-23").json()
        self.assertEqual(wed["day_name"], "Wednesday")
        self.assertEqual(len(wed["classes"]), 1)
        self.assertEqual(wed["classes"][0]["subject"]["name"], "OS")

        # Weekly View: all 7 days
        weekly = self.client.get("/api/timetable/weekly").json()
        self.assertEqual(len(weekly["days"]), 7)
        self.assertEqual(len(weekly["days"][0]["slots"]), 1)
        self.assertEqual(len(weekly["days"][1]["slots"]), 0)
        self.assertEqual(len(weekly["days"][2]["slots"]), 1)

    # --- Assignments & Heatmap ---

    def test_assignment_crud_and_deadline_alerts(self):
        self._act_as(self._create_test_user())
        sid = self.client.post("/api/subjects", json={"name": "Data Structures"}).json()["id"]
        today = date.today()
        due_date = (today + timedelta(days=2)).isoformat()

        created = self.client.post(
            "/api/assignments",
            json={
                "title": "Trees worksheet",
                "subject_id": sid,
                "due_date": due_date,
                "notes": "Complete questions 1-5",
            },
        )
        self.assertEqual(created.status_code, 201)
        assignment_id = created.json()["id"]
        self.assertEqual(created.json()["subject_id"], sid)

        listing = self.client.get(f"/api/assignments?client_date={today.isoformat()}").json()
        self.assertEqual(listing["alerts"]["pending"], 1)
        self.assertEqual(listing["alerts"]["due_soon"], 1)
        self.assertEqual(listing["assignments"][0]["subject_name"], "Data Structures")

        completed = self.client.put(
            f"/api/assignments/{assignment_id}",
            json={"status": "completed", "completed_at": today.isoformat()},
        )
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.json()["status"], "completed")

        listing_done = self.client.get(f"/api/assignments?client_date={today.isoformat()}").json()
        self.assertEqual(listing_done["assignments"][0]["urgency"], "completed")

        pending = self.client.put(
            f"/api/assignments/{assignment_id}",
            json={"status": "pending"},
        )
        self.assertEqual(pending.status_code, 200)
        self.assertIsNone(pending.json()["completed_at"])

        deleted = self.client.delete(f"/api/assignments/{assignment_id}")
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(self.client.delete(f"/api/assignments/{assignment_id}").status_code, 404)

    def test_heatmap_counts_attendance_and_completed_assignments(self):
        self._act_as(self._create_test_user())
        sid = self.client.post("/api/subjects", json={"name": "Database Systems"}).json()["id"]
        today = date.today()
        yesterday = (today - timedelta(days=1)).isoformat()
        today_iso = today.isoformat()

        attendance = self.client.post(
            "/api/attendance",
            json={
                "subject_id": sid,
                "status": "attended",
                "log_date": yesterday,
                "weight": 2,
            },
        )
        self.assertEqual(attendance.status_code, 201)

        assignment = self.client.post(
            "/api/assignments",
            json={"title": "SQL practice", "due_date": today_iso},
        )
        self.assertEqual(assignment.status_code, 201)
        completed = self.client.put(
            f"/api/assignments/{assignment.json()['id']}",
            json={"status": "completed", "completed_at": today_iso},
        )
        self.assertEqual(completed.status_code, 200)

        response = self.client.get(
            f"/api/activity/heatmap?days=14&client_date={today_iso}"
        )
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        by_date = {item["date"]: item for item in payload["days"]}
        self.assertEqual(by_date[yesterday]["attended"], 2)
        self.assertEqual(by_date[today_iso]["assignments_done"], 1)
        self.assertEqual(payload["summary"]["active_days"], 2)
        self.assertEqual(payload["summary"]["current_streak"], 2)

    # --- Exports without GPA ---

    def test_v32_exports_work_without_gpa_fields(self):
        self._act_as(self._create_test_user())
        sid = self.client.post("/api/subjects", json={"name": "Linear Algebra", "target_pct": 80.0}).json()["id"]
        self.client.post("/api/attendance", json={"subject_id": sid, "status": "attended", "log_date": "2026-12-20"})

        json_res = self.client.get("/api/export/json")
        self.assertEqual(json_res.status_code, 200)
        exported = json_res.json()
        self.assertNotIn("grade_scale", exported)
        self.assertNotIn("past_semesters", exported)
        self.assertEqual(len(exported["subjects"]), 1)
        self.assertNotIn("credits", exported["subjects"][0])
        self.assertNotIn("expected_grade", exported["subjects"][0])

        csv_res = self.client.get("/api/export/csv")
        self.assertEqual(csv_res.status_code, 200)
        rows = list(csv.reader(io.StringIO(csv_res.text)))
        self.assertEqual(
            rows[0],
            ["Subject", "Target %", "Attended", "Missed", "Total", "Attendance %", "Status", "Buffer Message"],
        )
        self.assertEqual(rows[1][0], "Linear Algebra")

    # --- Demo removal & User Isolation ---

    def test_demo_endpoints_removed(self):
        self.assertEqual(self.client.post("/api/auth/demo").status_code, 404)
        user = self._create_test_user()
        self._act_as(user)
        self.assertEqual(self.client.post("/api/demo/load").status_code, 404)

    def test_login_page_has_no_demo_controls(self):
        res = self.client.get("/login")
        self.assertEqual(res.status_code, 200)
        self.assertNotIn("btn-demo-sandbox", res.text)
        self.assertNotIn("/api/auth/demo", res.text)

    def test_users_cannot_access_other_users_data(self):
        user_a = self._create_test_user("google:user-a", "a@example.com", "Student A")
        user_b = self._create_test_user("google:user-b", "b@example.com", "Student B")
        self.assertNotEqual(user_a["id"], user_b["id"])

        self._act_as(user_a)
        res = self.client.post("/api/subjects", json={"name": "User A Only", "target_pct": 75.0})
        self.assertEqual(res.status_code, 201)
        subj_id = res.json()["id"]

        asg_res = self.client.post(
            "/api/assignments",
            json={"title": "User A Homework", "due_date": "2026-12-30", "subject_id": subj_id},
        )
        self.assertEqual(asg_res.status_code, 201)

        self._act_as(user_b)
        self.assertEqual(self.client.get("/api/subjects").json(), [])
        self.assertEqual(self.client.get("/api/assignments").json()["assignments"], [])
        self.assertEqual(self.client.delete(f"/api/subjects/{subj_id}").status_code, 404)

    # --- v3.2 Frontend Structure Contract ---

    def test_v32_frontend_contracts(self):
        html = Path("static/index.html").read_text(encoding="utf-8")
        self.assertNotIn("gpa.js", html)
        self.assertNotIn("tab-gpa", html)
        self.assertNotIn("sum-free-periods", html)
        self.assertNotIn("subjects-ribbon", html)
        self.assertNotIn("today-attendance-ring", html)
        self.assertIn("today-subject-attendance-list", html)
        self.assertIn("v3.3", html)
        self.assertNotIn('id="theme-toggle"', html)
        self.assertFalse(Path("static/gpa.js").exists())
        self.assertFalse(Path("gpa_routes.py").exists())


if __name__ == "__main__":
    unittest.main()
