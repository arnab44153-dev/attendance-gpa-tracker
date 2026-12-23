from datetime import date, datetime
import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth_routes import get_current_user
from db import get_connection
from services import get_subject_with_stats

router = APIRouter(prefix="/api", tags=["Timetable"])

ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_24H_RE = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")

DAY_NAMES = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]


def validate_iso_date(value: str, field_name: str = "date") -> str:
    cleaned = value.strip()
    if not ISO_DATE_RE.match(cleaned):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid {field_name}. Expected a valid YYYY-MM-DD date.",
        )
    try:
        datetime.strptime(cleaned, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid {field_name}. Expected a valid YYYY-MM-DD date.",
        )
    return cleaned


def validate_24h_time(value: str, field_name: str = "start_time") -> str:
    cleaned = value.strip()
    if not TIME_24H_RE.match(cleaned):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid {field_name}. Expected 24-hour HH:MM format (00:00 to 23:59).",
        )
    return cleaned


def _to_minutes(hhmm: str) -> int:
    h, m = map(int, hhmm.split(":"))
    return h * 60 + m


def _from_minutes(total_mins: int) -> str:
    capped = min(total_mins, 23 * 60 + 59)
    return f"{capped // 60:02d}:{capped % 60:02d}"


def _compute_end_time(start_time: str, class_weight: int) -> str:
    return _from_minutes(_to_minutes(start_time) + int(class_weight) * 60)


def _find_free_periods(slots: list[dict], min_gap_minutes: int = 15) -> list[dict]:
    if len(slots) < 2:
        return []
    ordered = sorted(slots, key=lambda s: _to_minutes(s["start_time"]))
    gaps = []
    cur_end = _to_minutes(ordered[0]["start_time"]) + int(ordered[0]["class_weight"]) * 60
    for slot in ordered[1:]:
        s_start = _to_minutes(slot["start_time"])
        s_end = s_start + int(slot["class_weight"]) * 60
        if s_start - cur_end >= min_gap_minutes:
            gaps.append(
                {
                    "start_time": _from_minutes(cur_end),
                    "end_time": _from_minutes(s_start),
                    "duration_minutes": s_start - cur_end,
                }
            )
        if s_end > cur_end:
            cur_end = s_end
    return gaps


class TimetableSlotCreate(BaseModel):
    subject_id: int
    day_of_week: int = Field(..., ge=0, le=6)
    start_time: str = Field(..., min_length=1, max_length=10)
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

    return [
        {
            **dict(row),
            "day_name": DAY_NAMES[row["day_of_week"]],
            "end_time": _compute_end_time(row["start_time"], row["class_weight"]),
        }
        for row in rows
    ]


@router.get("/timetable/weekly")
def get_weekly_timetable(user: dict = Depends(get_current_user)):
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

    by_day: dict[int, list[dict]] = {d: [] for d in range(7)}
    for row in rows:
        item = {
            **dict(row),
            "day_name": DAY_NAMES[row["day_of_week"]],
            "end_time": _compute_end_time(row["start_time"], row["class_weight"]),
        }
        by_day[row["day_of_week"]].append(item)

    days = []
    for d in range(7):
        day_slots = by_day[d]
        days.append(
            {
                "day_of_week": d,
                "day_name": DAY_NAMES[d],
                "slots": day_slots,
                "free_periods": _find_free_periods(day_slots),
            }
        )
    return {"days": days}


@router.post("/timetable", status_code=201)
def create_timetable_slot(
    payload: TimetableSlotCreate, user: dict = Depends(get_current_user)
):
    start_time = validate_24h_time(payload.start_time, "start_time")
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
        "end_time": _compute_end_time(start_time, payload.class_weight),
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
    today_iso = (
        validate_iso_date(client_date, "client_date")
        if client_date is not None
        else today.isoformat()
    )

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
        valid_slots = []
        for slot in slots:
            stats = get_subject_with_stats(conn, user["id"], slot["subject_id"])
            if not stats:
                continue
            slot_dict = dict(slot)
            valid_slots.append(slot_dict)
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
                    "end_time": _compute_end_time(slot["start_time"], slot["class_weight"]),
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
        "free_periods": _find_free_periods(valid_slots),
    }