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


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS subjects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                credits REAL NOT NULL DEFAULT 3.0,
                target_pct REAL NOT NULL DEFAULT 75.0,
                expected_grade TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS timetable_slots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                subject_id INTEGER NOT NULL,
                day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
                start_time TEXT NOT NULL,
                class_weight INTEGER NOT NULL DEFAULT 1 CHECK (class_weight >= 1),
                FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS attendance_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                subject_id INTEGER NOT NULL,
                log_date TEXT NOT NULL,
                status TEXT NOT NULL CHECK (status IN ('attended', 'missed')),
                weight INTEGER NOT NULL DEFAULT 1 CHECK (weight >= 1),
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS grade_scale (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                label TEXT NOT NULL UNIQUE,
                points REAL NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0
            );
            """
        )

        # Seed default 10-point grading scale if table is empty
        count = conn.execute("SELECT COUNT(*) FROM grade_scale").fetchone()[0]
        if count == 0:
            conn.executemany(
                "INSERT INTO grade_scale (label, points, sort_order) VALUES (?, ?, ?)",
                DEFAULT_GRADE_SCALE,
            )
        conn.commit()


if __name__ == "__main__":
    init_db()
    with get_connection() as conn:
        grades = conn.execute(
            "SELECT label, points FROM grade_scale ORDER BY sort_order"
        ).fetchall()
    print(f"Database initialized at: {DB_PATH}")
    print("Seeded grade scale:", [(g["label"], g["points"]) for g in grades])