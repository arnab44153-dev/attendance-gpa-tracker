from contextlib import contextmanager
import os
from pathlib import Path
import re
import sqlite3
from typing import Any

from dotenv import load_dotenv

load_dotenv()

try:
    import psycopg
    from psycopg.rows import dict_row
    HAS_PSYCOPG = True
except ImportError:
    psycopg = None
    dict_row = None
    HAS_PSYCOPG = False

DB_PATH = Path(__file__).parent / "tracker.db"
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
USE_POSTGRES = DATABASE_URL.startswith(("postgres://", "postgresql://"))

INTEGRITY_ERRORS: tuple[type[Exception], ...] = (
    (sqlite3.IntegrityError, psycopg.IntegrityError)
    if HAS_PSYCOPG
    else (sqlite3.IntegrityError,)
)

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


class _PgCursorWrapper:
    def __init__(self, cur: Any, lastrowid: int | None = None):
        self._cur = cur
        self.lastrowid = lastrowid

    @property
    def rowcount(self) -> int:
        return self._cur.rowcount

    def fetchone(self):
        return self._cur.fetchone()

    def fetchall(self):
        return self._cur.fetchall()


class _PgConnectionWrapper:
    def __init__(self, conn: Any):
        self._conn = conn

    def _translate(self, sql: str) -> str:
        sql = re.sub(r"\bCOLLATE\s+NOCASE\b", "", sql, flags=re.IGNORECASE)
        return sql.replace("?", "%s")

    def execute(self, sql: str, params: Any = ()):
        pg_sql = self._translate(sql).strip()
        is_insert = pg_sql.upper().startswith("INSERT ")
        cur = self._conn.cursor(row_factory=dict_row)
        if is_insert and "RETURNING" not in pg_sql.upper():
            cur.execute(f"{pg_sql} RETURNING id", params)
            row = cur.fetchone()
            return _PgCursorWrapper(cur, lastrowid=row["id"] if row else None)
        cur.execute(pg_sql, params)
        return _PgCursorWrapper(cur)

    def executemany(self, sql: str, seq_of_params: Any):
        pg_sql = self._translate(sql)
        cur = self._conn.cursor(row_factory=dict_row)
        cur.executemany(pg_sql, seq_of_params)
        return _PgCursorWrapper(cur)

    def commit(self) -> None:
        self._conn.commit()

    def rollback(self) -> None:
        self._conn.rollback()

    def close(self) -> None:
        self._conn.close()


@contextmanager
def get_connection():
    if USE_POSTGRES:
        if not HAS_PSYCOPG:
            raise RuntimeError("psycopg is required when DATABASE_URL is set.")
        conn = _PgConnectionWrapper(psycopg.connect(DATABASE_URL, row_factory=dict_row))
    else:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")

    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def seed_grade_scale_for_user(conn, user_id: int) -> None:
    row = conn.execute(
        "SELECT COUNT(*) AS cnt FROM grade_scale WHERE user_id = ?", (user_id,)
    ).fetchone()
    if int(row["cnt"]) == 0:
        conn.executemany(
            """
            INSERT INTO grade_scale (user_id, label, points, sort_order)
            VALUES (?, ?, ?, ?)
            """,
            [(user_id, label, pts, order) for label, pts, order in DEFAULT_GRADE_SCALE],
        )


POSTGRES_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        google_sub TEXT UNIQUE,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        avatar_url TEXT DEFAULT '',
        college TEXT DEFAULT '',
        department TEXT DEFAULT '',
        semester TEXT DEFAULT '',
        roll_number TEXT DEFAULT '',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS subjects (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        credits DOUBLE PRECISION NOT NULL DEFAULT 3.0,
        target_pct DOUBLE PRECISION NOT NULL DEFAULT 75.0,
        expected_grade TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, name)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS timetable_slots (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
        start_time TEXT NOT NULL,
        class_weight INTEGER NOT NULL DEFAULT 1 CHECK (class_weight >= 1)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS attendance_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        log_date TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('attended', 'missed')),
        weight INTEGER NOT NULL DEFAULT 1 CHECK (weight >= 1),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS grade_scale (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        points DOUBLE PRECISION NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        UNIQUE(user_id, label)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS past_semesters (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        semester_name TEXT NOT NULL,
        credits DOUBLE PRECISION NOT NULL,
        sgpa DOUBLE PRECISION NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS assignments (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        due_date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
        completed_at TEXT,
        notes TEXT DEFAULT '',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
]


def init_db() -> None:
    if USE_POSTGRES:
        with get_connection() as conn:
            for stmt in POSTGRES_STATEMENTS:
                conn.execute(stmt)
        return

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

            CREATE TABLE IF NOT EXISTS assignments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subject_id INTEGER,
                title TEXT NOT NULL,
                due_date TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
                completed_at TEXT,
                notes TEXT DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
            );
            """
        )


if __name__ == "__main__":
    init_db()
    mode = "PostgreSQL (Cloud)" if USE_POSTGRES else f"SQLite ({DB_PATH})"
    print(f"Database initialized cleanly using: {mode}")