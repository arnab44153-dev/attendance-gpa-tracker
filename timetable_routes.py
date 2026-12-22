from datetime import date
from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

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
    day_of_week: int = Field(..., ge=0, le=6, description="0=Monday ... 6=Sunday")
    start_time: str = Field(..., min_length=4, max_length=10, examples=["09:00"])
    class_weight: int = Field(default=1, ge=1, le=6)


@router.get("/timetable")
def list_timetable():
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT
                t.id,
                t.subject_id,
                s.name AS subject_name,
                t.day_of_week,
                t.start_time,
                t.class_weight
            FROM timetable_slots t
            JOIN subjects s ON s.id = t.subject_id
            ORDER BY t.day_of_week ASC, t.start_time ASC
            """
        ).fetchall()

    return [
        {**dict(row), "day_name": DAY_NAMES[row["day_of_week"]]}
        for row in rows
    ]


@router.post("/timetable", status_code=201)
def create_timetable_slot(payload: TimetableSlotCreate):
    start_time = payload.start_time.strip()
    with get_connection() as conn:
        subject = conn.execute(
            "SELECT id, name FROM subjects WHERE id = ?", (payload.subject_id,)
        ).fetchone()
        if not subject:
            raise HTTPException(status_code=404, detail="Subject not found.")

        cur = conn.execute(
            """
            INSERT INTO timetable_slots (subject_id, day_of_week, start_time, class_weight)
            VALUES (?, ?, ?, ?)
            """,
            (payload.subject_id, payload.day_of_week, start_time, payload.class_weight),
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
def delete_timetable_slot(slot_id: int):
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM timetable_slots WHERE id = ?", (slot_id,))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Timetable slot not found.")
    return {"deleted": True, "id": slot_id}


@router.get("/today")
def get_today_classes(
    day_of_week: Optional[int] = Query(default=None, ge=0, le=6)
):
    today = date.today()
    target_day = today.weekday() if day_of_week is None else day_of_week
    today_iso = today.isoformat()

    with get_connection() as conn:
        slots = conn.execute(
            """
            SELECT id, subject_id, day_of_week, start_time, class_weight
            FROM timetable_slots
            WHERE day_of_week = ?
            ORDER BY start_time ASC
            """,
            (target_day,),
        ).fetchall()

        classes = []
        for slot in slots:
            stats = get_subject_with_stats(conn, slot["subject_id"])
            if not stats:
                continue
            logged = conn.execute(
                """
                SELECT status FROM attendance_logs
                WHERE subject_id = ? AND log_date = ?
                ORDER BY id DESC
                LIMIT 1
                """,
                (slot["subject_id"], today_iso),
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