import os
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
        sub: str = "google:test-user-1",
        email: str = "student1@example.com",
        name: str = "Test Student",
    ) -> dict:
        with db.get_connection() as conn:
            cur = conn.execute(
                "INSERT INTO users (google_sub, email, name, avatar_url) VALUES (?, ?, ?, ?)",
                (sub, email, name, ""),
            )
            uid = cur.lastrowid
            db.seed_grade_scale_for_user(conn, uid)
            conn.commit()
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
            return dict(row)

    def _act_as(self, user: dict):
        main.app.dependency_overrides[auth_routes.get_current_user] = lambda: user

    def _clear_auth(self):
        main.app.dependency_overrides.pop(auth_routes.get_current_user, None)

    # --- Health, Auth & Removed Demo Endpoints ---

    def test_health_check(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {"status": "ok"})

    def test_unauthenticated_access_blocked(self):
        for path in (
            "/api/subjects",
            "/api/gpa",
            "/api/timetable",
            "/api/assignments",
            "/api/activity/heatmap",
            "/api/auth/me",
        ):
            res = self.client.get(path)
            self.assertEqual(res.status_code, 401, f"Expected 401 on {path}")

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

    def test_logout_clears_session(self):
        user = self._create_test_user()
        self._act_as(user)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)
        res = self.client.post("/api/auth/logout")
        self.assertEqual(res.status_code, 200)
        self._clear_auth()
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