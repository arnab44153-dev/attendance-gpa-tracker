from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth_routes import get_current_user
from db import get_connection
from services import get_subject_with_stats

router = APIRouter(prefix="/api", tags=["Timetable"])

DAY_NAMES = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]


class TimetableSlotCreate(BaseModel):
    subject_id: int
    day_of_week: int = Field(..., ge=0, le=6)
    start_time: str = Field(..., min_length=4, max_length=10)
    class_weight: int = Field(default=1, ge=1, le=6)


@router.get("/timetable")
def list_timetable(user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT
                t.id, t.subject_id, s.name AS subject_name,
                t.day_of_week, t.start_time, t.class_weight
            FROM timetable_slots t
            JOIN subjects s ON s.id = t.subject_id
            WHERE t.user_id = ?
            ORDER BY t.day_of_week ASC, t.start_time ASC
            """,
            (user["id"],),
        ).fetchall()

    return [{**dict(row), "day_name": DAY_NAMES[row["day_of_week"]]} for row in rows]


@router.post("/timetable", status_code=201)
def create_timetable_slot(
    payload: TimetableSlotCreate, user: dict = Depends(get_current_user)
):
    start_time = payload.start_time.strip()
    with get_connection() as conn:
        subject = conn.execute(
            "SELECT id, name FROM subjects WHERE id = ? AND user_id = ?",
            (payload.subject_id, user["id"]),
        ).fetchone()
        if not subject:
            raise HTTPException(status_code=404, detail="Subject not found.")

        cur = conn.execute(
            """
            INSERT INTO timetable_slots (user_id, subject_id, day_of_week, start_time, class_weight)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user["id"], payload.subject_id, payload.day_of_week, start_time, payload.class_weight),
        )
        conn.commit()

    return {
        "id": cur.lastrowid,
        "subject_id": payload.subject_id,
        "subject_name": subject["name"],
        "day_of_week": payload.day_of_week,
        "day_name": DAY_NAMES[payload.day_of_week],
        "start_time": start_time,
        "class_weight": payload.class_weight,
    }


@router.delete("/timetable/{slot_id}")
def delete_timetable_slot(slot_id: int, user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM timetable_slots WHERE id = ? AND user_id = ?",
            (slot_id, user["id"]),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Timetable slot not found.")
    return {"deleted": True, "id": slot_id}


@router.get("/today")
def get_today_classes(
    day_of_week: Optional[int] = Query(default=None, ge=0, le=6),
    client_date: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    today = date.today()
    target_day = today.weekday() if day_of_week is None else day_of_week
    today_iso = client_date or today.isoformat()

    with get_connection() as conn:
        slots = conn.execute(
            """
            SELECT id, subject_id, day_of_week, start_time, class_weight
            FROM timetable_slots
            WHERE user_id = ? AND day_of_week = ?
            ORDER BY start_time ASC
            """,
            (user["id"], target_day),
        ).fetchall()

        classes = []
        for slot in slots:
            stats = get_subject_with_stats(conn, user["id"], slot["subject_id"])
            if not stats:
                continue
            logged = conn.execute(
                """
                SELECT status FROM attendance_logs
                WHERE user_id = ? AND subject_id = ? AND log_date = ?
                ORDER BY id DESC
                LIMIT 1
                """,
                (user["id"], slot["subject_id"], today_iso),
            ).fetchone()

            classes.append(
                {
                    "slot_id": slot["id"],
                    "start_time": slot["start_time"],
                    "class_weight": slot["class_weight"],
                    "logged_today": logged["status"] if logged else None,
                    "subject": stats,
                }
            )

    return {
        "date": today_iso,
        "day_of_week": target_day,
        "day_name": DAY_NAMES[target_day],
        "classes": classes,
    }