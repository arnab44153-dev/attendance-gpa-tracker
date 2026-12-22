import math
import sqlite3
from typing import Any


def calculate_attendance_stats(
    attended: int, total: int, target_pct: float
) -> dict[str, Any]:
    if total == 0:
        return {
            "attended": 0,
            "missed": 0,
            "total": 0,
            "percentage": None,
            "status": "neutral",
            "can_skip": 0,
            "must_attend": 0,
            "message": "No classes logged yet.",
        }

    missed = total - attended
    percentage = round((attended / total) * 100, 2)
    p = target_pct / 100.0

    if (attended / total) + 1e-9 >= p:
        can_skip = max(0, math.floor((attended / p) - total + 1e-9))
        status = "warning" if can_skip == 0 else "safe"
        if can_skip == 0:
            message = "On the edge — attend the next class."
        else:
            word = "class" if can_skip == 1 else "classes"
            message = f"You can safely miss {can_skip} more {word}."
        return {
            "attended": attended,
            "missed": missed,
            "total": total,
            "percentage": percentage,
            "status": status,
            "can_skip": can_skip,
            "must_attend": 0,
            "message": message,
        }

    if p >= 1.0:
        return {
            "attended": attended,
            "missed": missed,
            "total": total,
            "percentage": percentage,
            "status": "danger",
            "can_skip": 0,
            "must_attend": None,
            "message": "100% target is unreachable after a missed class.",
        }

    must_attend = max(1, math.ceil((p * total - attended) / (1.0 - p) - 1e-9))
    word = "class" if must_attend == 1 else "classes"
    return {
        "attended": attended,
        "missed": missed,
        "total": total,
        "percentage": percentage,
        "status": "danger",
        "can_skip": 0,
        "must_attend": must_attend,
        "message": f"Attend the next {must_attend} {word} in a row to reach {target_pct:g}%.",
    }


def get_subject_with_stats(
    conn: sqlite3.Connection, user_id: int, subject_id: int
) -> dict[str, Any] | None:
    subject = conn.execute(
        "SELECT * FROM subjects WHERE id = ? AND user_id = ?", (subject_id, user_id)
    ).fetchone()
    if not subject:
        return None

    totals = conn.execute(
        """
        SELECT
            COALESCE(SUM(CASE WHEN status = 'attended' THEN weight ELSE 0 END), 0) AS attended,
            COALESCE(SUM(weight), 0) AS total
        FROM attendance_logs
        WHERE subject_id = ? AND user_id = ?
        """,
        (subject_id, user_id),
    ).fetchone()

    stats = calculate_attendance_stats(
        attended=int(totals["attended"]),
        total=int(totals["total"]),
        target_pct=float(subject["target_pct"]),
    )
    return {**dict(subject), **stats}


def list_subjects_with_stats(
    conn: sqlite3.Connection, user_id: int
) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT
            s.*,
            COALESCE(SUM(CASE WHEN a.status = 'attended' THEN a.weight ELSE 0 END), 0) AS attended,
            COALESCE(SUM(a.weight), 0) AS total
        FROM subjects s
        LEFT JOIN attendance_logs a ON a.subject_id = s.id AND a.user_id = s.user_id
        WHERE s.user_id = ?
        GROUP BY s.id
        ORDER BY s.name COLLATE NOCASE
        """,
        (user_id,),
    ).fetchall()

    result = []
    for row in rows:
        item = dict(row)
        attended = int(item.pop("attended"))
        total = int(item.pop("total"))
        stats = calculate_attendance_stats(attended, total, float(item["target_pct"]))
        result.append({**item, **stats})
    return result