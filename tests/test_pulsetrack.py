
import os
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


    def test_health_check(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {"status": "ok"})

    def test_unauthenticated_access_blocked(self):
        for path in ("/api/subjects", "/api/gpa", "/api/timetable", "/api/auth/me"):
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
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

    # --- Database Lifecycle (B05) ---

    def test_b05_connection_closes_and_rolls_back(self):
        leaked = None
        with db.get_connection() as conn:
            leaked = conn
            conn.execute("SELECT 1")
        with self.assertRaises(sqlite3.ProgrammingError):
            leaked.execute("SELECT 1")

        # Verify rollback on exception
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

    # --- Subjects, Attendance & Undo (B08, B07, B09) ---

    def test_subject_crud_and_duplicate_conflict(self):
        self._act_as(self._create_test_user())
        res = self.client.post("/api/subjects", json={"name": "Compiler Design", "credits": 4.0, "target_pct": 80.0})
        self.assertEqual(res.status_code, 201)
        sid = res.json()["id"]

        dup = self.client.post("/api/subjects", json={"name": "Compiler Design", "credits": 4.0})
        self.assertEqual(dup.status_code, 409)

        upd = self.client.put(f"/api/subjects/{sid}", json={"credits": 3.0, "expected_grade": "A+"})
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["credits"], 3.0)

        dele = self.client.delete(f"/api/subjects/{sid}")
        self.assertEqual(dele.status_code, 200)
        self.assertEqual(self.client.get("/api/subjects").json(), [])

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

        # Undo 2026-12-21 only
        res = self.client.delete(f"/api/attendance/undo/{sid}?log_date=2026-12-21")
        self.assertEqual(res.status_code, 200)
        history = self.client.get(f"/api/attendance/{sid}").json()
        self.assertEqual([h["log_date"] for h in history], ["2026-12-20"])

        # Second undo on 2026-12-21 must 404 and leave 2026-12-20 intact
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

    # --- Timetable & Today's Classes ---

    def test_timetable_and_today_view(self):
        self._act_as(self._create_test_user())
        sid = self.client.post("/api/subjects", json={"name": "Algorithms"}).json()["id"]
        slot = self.client.post(
            "/api/timetable",
            json={"subject_id": sid, "day_of_week": 0, "start_time": "09:30", "class_weight": 2},
        )
        self.assertEqual(slot.status_code, 201)

        self.client.post("/api/attendance", json={"subject_id": sid, "status": "attended", "log_date": "2026-12-21", "weight": 2})
        today = self.client.get("/api/today?day_of_week=0&client_date=2026-12-21").json()
        self.assertEqual(today["date"], "2026-12-21")
        self.assertEqual(len(today["classes"]), 1)
        self.assertEqual(today["classes"][0]["logged_today"], "attended")

    # --- GPA & Custom Grade Scale ---

    def test_gpa_what_if_and_custom_scale(self):
        self._act_as(self._create_test_user())
        s1 = self.client.post("/api/subjects", json={"name": "Math", "credits": 4.0, "expected_grade": "O"}).json()["id"]
        s2 = self.client.post("/api/subjects", json={"name": "Physics", "credits": 4.0, "expected_grade": "A"}).json()["id"]

        gpa = self.client.get("/api/gpa").json()
        self.assertEqual(gpa["sgpa"], 9.0)

        sim = self.client.post("/api/gpa/what-if", json={"overrides": {str(s2): "O"}}).json()
        self.assertEqual(sim["simulated_sgpa"], 10.0)
        self.assertEqual(sim["delta"], 1.0)

        # Custom 4-point scale & reset
        upd = self.client.put("/api/grade-scale", json={"grades": [{"label": "A", "points": 4.0}, {"label": "B", "points": 3.0}]})
        self.assertEqual(upd.status_code, 200)
        reset = self.client.post("/api/grade-scale/reset")
        self.assertEqual(reset.status_code, 200)
        self.assertEqual(len(reset.json()), 8)

    # --- Demo Data (B03) & Exports ---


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

        listing = self.client.get(f"/api/assignments?client_date={today.isoformat()}").json()
        self.assertEqual(listing["alerts"]["pending"], 1)
        self.assertEqual(listing["alerts"]["due_soon"], 1)

        completed = self.client.put(
            f"/api/assignments/{assignment_id}",
            json={"status": "completed", "completed_at": today.isoformat()},
        )
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.json()["status"], "completed")
        self.assertEqual(completed.json()["urgency"], "completed")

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


    # Demo removal and per-user isolation checks

    def test_demo_endpoints_removed(self):
        # Unauthenticated demo login endpoint must not exist
        self.assertEqual(self.client.post("/api/auth/demo").status_code, 404)

        # Authenticated demo data loader endpoint must not exist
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
        res = self.client.post("/api/subjects", json={"name": "User A Only", "credits": 4.0})
        self.assertEqual(res.status_code, 201)
        subj_id = res.json()["id"]

        asg_res = self.client.post(
            "/api/assignments",
            json={"title": "User A Homework", "due_date": "2026-12-30", "subject_id": subj_id},
        )
        self.assertEqual(asg_res.status_code, 201)

        # Switch to User B — must not see User A's subject or assignment
        self._act_as(user_b)
        self.assertEqual(self.client.get("/api/subjects").json(), [])
        self.assertEqual(self.client.get("/api/assignments").json()["assignments"], [])
        self.assertEqual(self.client.delete(f"/api/subjects/{subj_id}").status_code, 404)


    # --- Assignments & Academic Activity Heatmap ---

    def test_assignment_crud_and_deadline_alerts(self):
        self._login_demo()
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

        listing = self.client.get(f"/api/assignments?client_date={today.isoformat()}").json()
        self.assertEqual(listing["alerts"]["pending"], 1)
        self.assertEqual(listing["alerts"]["due_soon"], 1)

        completed = self.client.put(
            f"/api/assignments/{assignment_id}",
            json={"status": "completed", "completed_at": today.isoformat()},
        )
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.json()["status"], "completed")
        self.assertEqual(completed.json()["urgency"], "completed")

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
        self._login_demo()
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


if __name__ == "__main__":
    unittest.main()