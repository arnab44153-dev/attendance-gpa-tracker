import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "tracker.db"

DEFAULT_GRADE_SCALE = [
    ("O", 10.0, 1),
    ("A+", 9.0, 2),
    ("A", 8.0, 3),
    ("B+", 7.0, 4),
    ("B", 6.0, 5),
    ("C", 5.0, 6),
    ("P", 4.0, 7),
    ("F", 0.0, 8),
]


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def seed_grade_scale_for_user(conn: sqlite3.Connection, user_id: int) -> None:
    count = conn.execute(
        "SELECT COUNT(*) FROM grade_scale WHERE user_id = ?", (user_id,)
    ).fetchone()[0]
    if count == 0:
        conn.executemany(
            """
            INSERT INTO grade_scale (user_id, label, points, sort_order)
            VALUES (?, ?, ?, ?)
            """,
            [(user_id, label, pts, order) for label, pts, order in DEFAULT_GRADE_SCALE],
        )


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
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

            CREATE TABLE IF NOT EXISTS subjects (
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

            CREATE TABLE IF NOT EXISTS timetable_slots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subject_id INTEGER NOT NULL,
                day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
                start_time TEXT NOT NULL,
                class_weight INTEGER NOT NULL DEFAULT 1 CHECK (class_weight >= 1),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS attendance_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subject_id INTEGER NOT NULL,
                log_date TEXT NOT NULL,
                status TEXT NOT NULL CHECK (status IN ('attended', 'missed')),
                weight INTEGER NOT NULL DEFAULT 1 CHECK (weight >= 1),
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS grade_scale (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                label TEXT NOT NULL,
                points REAL NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                UNIQUE(user_id, label),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS past_semesters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                semester_name TEXT NOT NULL,
                credits REAL NOT NULL,
                sgpa REAL NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )
        conn.commit()


if __name__ == "__main__":
    init_db()
    with get_connection() as conn:
        tables = [
            row["name"]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
            ).fetchall()
        ]
    print(f"v2 Database ready at: {DB_PATH}")
    print("Tables:", tables)