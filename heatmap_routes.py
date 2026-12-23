from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query

from auth_routes import get_current_user
from db import get_connection
from timetable_routes import validate_iso_date

router = APIRouter(prefix="/api", tags=["Activity Heatmap"])


def _score_to_level(score: int) -> int:
    if score <= 0:
        return 0
    if score == 1:
        return 1
    if score <= 3:
        return 2
    if score <= 5:
        return 3
    return 4


def _build_heatmap_payload(
    start_day: date,
    end_day: date,
    attendance_by_date: dict[str, dict[str, int]],
    assignments_by_date: dict[str, int],
) -> dict:
    days_list = []
    active_days = 0
    total_attended = 0
    total_missed = 0
    total_assignments_done = 0

    longest_streak = 0
    running_streak = 0

    total_days = (end_day - start_day).days + 1
    for offset in range(total_days):
        current = start_day + timedelta(days=offset)
        iso = current.isoformat()

        att_entry = attendance_by_date.get(iso, {})
        attended = int(att_entry.get("attended", 0))
        missed = int(att_entry.get("missed", 0))
        assignments_done = int(assignments_by_date.get(iso, 0))

        score = attended + (assignments_done * 2)
        level = _score_to_level(score)

        total_attended += attended
        total_missed += missed
        total_assignments_done += assignments_done

        if score > 0:
            active_days += 1
            running_streak += 1
            if running_streak > longest_streak:
                longest_streak = running_streak
        else:
            running_streak = 0

        days_list.append(
            {
                "date": iso,
                "weekday": current.weekday(),
                "attended": attended,
                "missed": missed,
                "assignments_done": assignments_done,
                "score": score,
                "level": level,
            }
        )

    # Current streak: count backwards from today (or yesterday if today has no activity yet)
    current_streak = 0
    idx = len(days_list) - 1
    if idx >= 0 and days_list[idx]["score"] == 0:
        idx -= 1
    while idx >= 0 and days_list[idx]["score"] > 0:
        current_streak += 1
        idx -= 1

    consistency_pct = (
        round((active_days / total_days) * 100, 1) if total_days > 0 else 0.0
    )

    return {
        "start_date": start_day.isoformat(),
        "end_date": end_day.isoformat(),
        "days": days_list,
        "summary": {
            "active_days": active_days,
            "total_days": total_days,
            "current_streak": current_streak,
            "longest_streak": longest_streak,
            "total_attended": total_attended,
            "total_missed": total_missed,
            "total_assignments_done": total_assignments_done,
            "consistency_pct": consistency_pct,
        },
    }


@router.get("/activity/heatmap")
def get_activity_heatmap(
    days: int = Query(default=90, ge=14, le=365),
    client_date: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    end_day = (
        date.fromisoformat(validate_iso_date(client_date))
        if client_date
        else date.today()
    )
    start_day = end_day - timedelta(days=days - 1)
    start_iso = start_day.isoformat()
    end_iso = end_day.isoformat()
    next_day_iso = (end_day + timedelta(days=1)).isoformat()

    with get_connection() as conn:
        att_rows = conn.execute(
            """
            SELECT
                log_date,
                COALESCE(SUM(CASE WHEN status = 'attended' THEN weight ELSE 0 END), 0) AS attended,
                COALESCE(SUM(CASE WHEN status = 'missed' THEN weight ELSE 0 END), 0) AS missed
            FROM attendance_logs
            WHERE user_id = ?
              AND log_date >= ?
              AND log_date <= ?
            GROUP BY log_date
            """,
            (user["id"], start_iso, end_iso),
        ).fetchall()

        asg_rows = conn.execute(
            """
            SELECT completed_at
            FROM assignments
            WHERE user_id = ?
              AND status = 'completed'
              AND completed_at IS NOT NULL
              AND completed_at >= ?
              AND completed_at < ?
            """,
            (user["id"], start_iso, next_day_iso),
        ).fetchall()

    attendance_by_date: dict[str, dict[str, int]] = {}
    for row in att_rows:
        day_key = str(row["log_date"])[:10]
        attendance_by_date[day_key] = {
            "attended": int(row["attended"] or 0),
            "missed": int(row["missed"] or 0),
        }

    assignments_by_date: dict[str, int] = {}
    for row in asg_rows:
        day_key = str(row["completed_at"])[:10]
        assignments_by_date[day_key] = assignments_by_date.get(day_key, 0) + 1

    return _build_heatmap_payload(
        start_day=start_day,
        end_day=end_day,
        attendance_by_date=attendance_by_date,
        assignments_by_date=assignments_by_date,
    )