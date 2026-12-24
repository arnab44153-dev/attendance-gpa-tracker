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


POSTGRES_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        google_sub TEXT UNIQUE,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        avatar_url TEXT DEFAULT '',
        bio TEXT DEFAULT '',
        college TEXT DEFAULT '',
        department TEXT DEFAULT '',
        semester TEXT DEFAULT '',
        roll_number TEXT DEFAULT '',
        roll_no TEXT DEFAULT '',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS subjects (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        target_pct DOUBLE PRECISION NOT NULL DEFAULT 75.0,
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


def _migrate_remove_gpa_postgres(conn) -> None:
    conn.execute("DROP TABLE IF EXISTS grade_scale CASCADE")
    conn.execute("DROP TABLE IF EXISTS past_semesters CASCADE")
    conn.execute("ALTER TABLE subjects DROP COLUMN IF EXISTS credits")
    conn.execute("ALTER TABLE subjects DROP COLUMN IF EXISTS expected_grade")


def _migrate_remove_gpa_sqlite(conn: sqlite3.Connection) -> None:
    # Idempotently remove GPA-only tables and columns while preserving all
    # existing users, subject IDs, attendance logs, timetable slots, and assignments.
    cols = {
        row["name"]
        for row in conn.execute("PRAGMA table_info(subjects)").fetchall()
    }
    has_legacy_cols = "credits" in cols or "expected_grade" in cols
    legacy_tables = {
        row["name"]
        for row in conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('grade_scale', 'past_semesters')"
        ).fetchall()
    }

    if not has_legacy_cols and not legacy_tables:
        return

    conn.execute("PRAGMA foreign_keys = OFF;")
    try:
        conn.execute("DROP TABLE IF EXISTS grade_scale;")
        conn.execute("DROP TABLE IF EXISTS past_semesters;")

        if has_legacy_cols:
            conn.execute(
                """
                CREATE TABLE subjects_v32 (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    name TEXT NOT NULL,
                    target_pct REAL NOT NULL DEFAULT 75.0,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    UNIQUE(user_id, name),
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                """
            )
            conn.execute(
                """
                INSERT INTO subjects_v32 (id, user_id, name, target_pct, created_at)
                SELECT id, user_id, name, target_pct, created_at FROM subjects;
                """
            )
            conn.execute("DROP TABLE subjects;")
            conn.execute("ALTER TABLE subjects_v32 RENAME TO subjects;")
    finally:
        conn.execute("PRAGMA foreign_keys = ON;")


def _migrate_profile_fields_postgres(conn) -> None:
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS college TEXT DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS semester TEXT DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS roll_no TEXT DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT ''")
    # Preserve any legacy roll_number values without dropping the column
    conn.execute(
        """
        UPDATE users
        SET roll_no = roll_number
        WHERE (roll_no IS NULL OR roll_no = '')
          AND roll_number IS NOT NULL AND roll_number <> ''
        """
    )


def _migrate_profile_fields_sqlite(conn: sqlite3.Connection) -> None:
    cols = {row["name"] for row in conn.execute("PRAGMA table_info(users)").fetchall()}
    for col, col_def in (
        ("avatar_url", "TEXT DEFAULT ''"),
        ("bio", "TEXT DEFAULT ''"),
        ("college", "TEXT DEFAULT ''"),
        ("semester", "TEXT DEFAULT ''"),
        ("roll_no", "TEXT DEFAULT ''"),
    ):
        if col not in cols:
            conn.execute(f"ALTER TABLE users ADD COLUMN {col} {col_def};")

    if "roll_number" in cols:
        conn.execute(
            """
            UPDATE users
            SET roll_no = roll_number
            WHERE (roll_no IS NULL OR roll_no = '')
              AND roll_number IS NOT NULL AND roll_number <> ''
            """
        )


def init_db() -> None:
    if USE_POSTGRES:
        with get_connection() as conn:
            for stmt in POSTGRES_STATEMENTS:
                conn.execute(stmt)
            _migrate_remove_gpa_postgres(conn)
            _migrate_profile_fields_postgres(conn)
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
                bio TEXT DEFAULT '',
                college TEXT DEFAULT '',
                department TEXT DEFAULT '',
                semester TEXT DEFAULT '',
                roll_number TEXT DEFAULT '',
                roll_no TEXT DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS subjects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                target_pct REAL NOT NULL DEFAULT 75.0,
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
        _migrate_remove_gpa_sqlite(conn)
        _migrate_profile_fields_sqlite(conn)


if __name__ == "__main__":
    init_db()
    mode = "PostgreSQL (Cloud)" if USE_POSTGRES else f"SQLite ({DB_PATH})"
    print(f"Database initialized cleanly using: {mode}")
