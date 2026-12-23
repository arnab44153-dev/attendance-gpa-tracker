from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth_routes import get_current_user
import db
from timetable_routes import validate_iso_date

router = APIRouter(prefix="/api", tags=["Schedule Exceptions"])


class ScheduleExceptionCreate(BaseModel):
    exception_date: str
    exception_type: Literal["holiday", "cancelled"]
    subject_id: Optional[int] = None
    note: str = Field(default="", max_length=120)


def _ensure_exceptions_table(conn) -> None:
    if getattr(db, "USE_POSTGRES", False):
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schedule_exceptions (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                exception_date TEXT NOT NULL,
                exception_type TEXT NOT NULL CHECK (exception_type IN ('holiday', 'cancelled')),
                subject_id INTEGER REFERENCES subjects(id) ON DELETE CASCADE,
                note TEXT DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
    else:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schedule_exceptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                exception_date TEXT NOT NULL,
                exception_type TEXT NOT NULL CHECK (exception_type IN ('holiday', 'cancelled')),
                subject_id INTEGER REFERENCES subjects(id) ON DELETE CASCADE,
                note TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


@router.get("/schedule/exceptions")
def list_schedule_exceptions(
    exception_date: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    clean_date = validate_iso_date(exception_date) if exception_date else None

    with db.get_connection() as conn:
        _ensure_exceptions_table(conn)
        if clean_date:
            rows = conn.execute(
                """
                SELECT e.id, e.exception_date, e.exception_type, e.subject_id,
                       e.note, s.name AS subject_name
                FROM schedule_exceptions e
                LEFT JOIN subjects s ON s.id = e.subject_id
                WHERE e.user_id = ? AND e.exception_date = ?
                ORDER BY e.id ASC
                """,
                (user["id"], clean_date),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT e.id, e.exception_date, e.exception_type, e.subject_id,
                       e.note, s.name AS subject_name
                FROM schedule_exceptions e
                LEFT JOIN subjects s ON s.id = e.subject_id
                WHERE e.user_id = ?
                ORDER BY e.exception_date DESC, e.id DESC
                LIMIT 100
                """,
                (user["id"],),
            ).fetchall()

    items = [dict(r) for r in rows]
    holiday = next((x for x in items if x["exception_type"] == "holiday"), None)
    cancelled = [x for x in items if x["exception_type"] == "cancelled"]

    return {
        "date": clean_date,
        "is_holiday": holiday is not None,
        "holiday": holiday,
        "cancelled": cancelled,
        "cancelled_subject_ids": [
            c["subject_id"] for c in cancelled if c["subject_id"] is not None
        ],
        "exceptions": items,
    }


@router.post("/schedule/exceptions", status_code=201)
def create_schedule_exception(
    payload: ScheduleExceptionCreate,
    user: dict = Depends(get_current_user),
):
    clean_date = validate_iso_date(payload.exception_date)
    clean_note = payload.note.strip()

    if payload.exception_type == "cancelled" and payload.subject_id is None:
        raise HTTPException(
            status_code=400,
            detail="subject_id is required when marking a class as cancelled.",
        )

    subject_id = None if payload.exception_type == "holiday" else payload.subject_id

    with db.get_connection() as conn:
        _ensure_exceptions_table(conn)

        if subject_id is not None:
            subj = conn.execute(
                "SELECT id, name FROM subjects WHERE id = ? AND user_id = ?",
                (subject_id, user["id"]),
            ).fetchone()
            if not subj:
                raise HTTPException(status_code=404, detail="Subject not found.")

            existing = conn.execute(
                """
                SELECT id FROM schedule_exceptions
                WHERE user_id = ? AND exception_date = ?
                  AND exception_type = 'cancelled' AND subject_id = ?
                """,
                (user["id"], clean_date, subject_id),
            ).fetchone()
            if existing:
                raise HTTPException(
                    status_code=409,
                    detail="This class is already marked as cancelled for that date.",
                )
        else:
            existing = conn.execute(
                """
                SELECT id FROM schedule_exceptions
                WHERE user_id = ? AND exception_date = ? AND exception_type = 'holiday'
                """,
                (user["id"], clean_date),
            ).fetchone()
            if existing:
                raise HTTPException(
                    status_code=409,
                    detail="This date is already marked as a holiday.",
                )

        if getattr(db, "USE_POSTGRES", False):
            cur = conn.execute(
                """
                INSERT INTO schedule_exceptions
                    (user_id, exception_date, exception_type, subject_id, note)
                VALUES (?, ?, ?, ?, ?)
                RETURNING id
                """,
                (user["id"], clean_date, payload.exception_type, subject_id, clean_note),
            )
            new_id = cur.fetchone()["id"]
        else:
            cur = conn.execute(
                """
                INSERT INTO schedule_exceptions
                    (user_id, exception_date, exception_type, subject_id, note)
                VALUES (?, ?, ?, ?, ?)
                """,
                (user["id"], clean_date, payload.exception_type, subject_id, clean_note),
            )
            new_id = cur.lastrowid

        conn.commit()
        row = conn.execute(
            """
            SELECT e.id, e.exception_date, e.exception_type, e.subject_id,
                   e.note, s.name AS subject_name
            FROM schedule_exceptions e
            LEFT JOIN subjects s ON s.id = e.subject_id
            WHERE e.id = ?
            """,
            (new_id,),
        ).fetchone()

    return dict(row)


@router.delete("/schedule/exceptions/{exception_id}")
def delete_schedule_exception(
    exception_id: int,
    user: dict = Depends(get_current_user),
):
    with db.get_connection() as conn:
        _ensure_exceptions_table(conn)
        existing = conn.execute(
            "SELECT id FROM schedule_exceptions WHERE id = ? AND user_id = ?",
            (exception_id, user["id"]),
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Schedule exception not found.")

        conn.execute(
            "DELETE FROM schedule_exceptions WHERE id = ? AND user_id = ?",
            (exception_id, user["id"]),
        )
        conn.commit()

    return {"deleted": True, "id": exception_id}