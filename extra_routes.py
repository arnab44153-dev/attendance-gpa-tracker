import csv
from datetime import date, timedelta
import io
import json

from fastapi import APIRouter, Depends
from fastapi.responses import Response, StreamingResponse

from auth_routes import get_current_user
from db import get_connection, seed_grade_scale_for_user
from services import list_subjects_with_stats

router = APIRouter(prefix="/api", tags=["Export & Demo"])


def _build_demo_attendance_logs(
    uid: int, sid: int, today: date, attended: int, missed: int
) -> list[tuple[int, int, str, str, int]]:
    total = attended + missed
    if total == 0:
        return []

    # Spread missed classes evenly across distinct past days so no date overlaps
    missed_indices = (
        {int((k + 0.5) * total / missed) for k in range(missed)}
        if missed > 0
        else set()
    )

    logs = []
    for offset in range(total):
        log_date = (today - timedelta(days=offset + 1)).isoformat()
        status = "missed" if offset in missed_indices else "attended"
        logs.append((uid, sid, log_date, status, 1))
    return logs


@router.get("/export/json")
def export_json(user: dict = Depends(get_current_user)):
    uid = user["id"]
    with get_connection() as conn:
        data = {
            "exported_on": date.today().isoformat(),
            "student": {
                "name": user["name"],
                "email": user["email"],
                "college": user["college"],
                "department": user["department"],
                "semester": user["semester"],
                "roll_number": user["roll_number"],
            },
            "subjects": [
                dict(r) for r in conn.execute("SELECT * FROM subjects WHERE user_id = ? ORDER BY id", (uid,)).fetchall()
            ],
            "timetable_slots": [
                dict(r) for r in conn.execute("SELECT * FROM timetable_slots WHERE user_id = ? ORDER BY id", (uid,)).fetchall()
            ],
            "attendance_logs": [
                dict(r) for r in conn.execute("SELECT * FROM attendance_logs WHERE user_id = ? ORDER BY id", (uid,)).fetchall()
            ],
            "grade_scale": [
                dict(r) for r in conn.execute("SELECT * FROM grade_scale WHERE user_id = ? ORDER BY sort_order", (uid,)).fetchall()
            ],
            "past_semesters": [
                dict(r) for r in conn.execute("SELECT * FROM past_semesters WHERE user_id = ? ORDER BY id", (uid,)).fetchall()
            ],
        }

    return Response(
        content=json.dumps(data, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="pulsetrack_backup.json"'},
    )


@router.get("/export/csv")
def export_csv(user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        subjects = list_subjects_with_stats(conn, user["id"])

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Subject", "Credits", "Target %", "Attended", "Missed",
        "Total", "Attendance %", "Status", "Expected Grade", "Buffer Message"
    ])
    for s in subjects:
        writer.writerow([
            s["name"], s["credits"], s["target_pct"], s["attended"], s["missed"],
            s["total"], s["percentage"] if s["percentage"] is not None else "",
            s["status"], s["expected_grade"] or "", s["message"]
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="pulsetrack_summary.csv"'},
    )


@router.post("/demo/load")
def load_demo_data(user: dict = Depends(get_current_user)):
    uid = user["id"]
    demo_subjects = [
        ("Data Structures & Algorithms", 4.0, 75.0, "A+", 14, 2),
        ("Operating Systems", 4.0, 75.0, "A", 12, 4),
        ("Database Management", 3.0, 75.0, "B+", 9, 5),
        ("Computer Networks", 3.0, 75.0, "A", 11, 2),
        ("Algorithms Lab", 2.0, 75.0, "O", 7, 1),
    ]

    today = date.today()
    with get_connection() as conn:
        conn.execute("DELETE FROM attendance_logs WHERE user_id = ?", (uid,))
        conn.execute("DELETE FROM timetable_slots WHERE user_id = ?", (uid,))
        conn.execute("DELETE FROM subjects WHERE user_id = ?", (uid,))
        conn.execute("DELETE FROM grade_scale WHERE user_id = ?", (uid,))
        seed_grade_scale_for_user(conn, uid)

        subject_ids = {}
        for name, credits, target_pct, grade, attended, missed in demo_subjects:
            cur = conn.execute(
                "INSERT INTO subjects (user_id, name, credits, target_pct, expected_grade) VALUES (?, ?, ?, ?, ?)",
                (uid, name, credits, target_pct, grade),
            )
            sid = cur.lastrowid
            subject_ids[name] = sid

            logs = _build_demo_attendance_logs(uid, sid, today, attended, missed)
            conn.executemany(
                "INSERT INTO attendance_logs (user_id, subject_id, log_date, status, weight) VALUES (?, ?, ?, ?, ?)",
                logs,
            )

        timetable = [
            ("Data Structures & Algorithms", 0, "09:00", 1),
            ("Operating Systems", 0, "11:00", 1),
            ("Database Management", 1, "10:00", 1),
            ("Computer Networks", 1, "14:00", 1),
            ("Data Structures & Algorithms", 2, "09:00", 1),
            ("Algorithms Lab", 2, "14:00", 2),
            ("Operating Systems", 3, "10:00", 1),
            ("Database Management", 3, "12:00", 1),
            ("Computer Networks", 4, "09:00", 1),
            ("Algorithms Lab", 4, "11:00", 2),
            ("Data Structures & Algorithms", 5, "10:00", 1),
        ]
        for subj_name, day, time_str, weight in timetable:
            conn.execute(
                "INSERT INTO timetable_slots (user_id, subject_id, day_of_week, start_time, class_weight) VALUES (?, ?, ?, ?, ?)",
                (uid, subject_ids[subj_name], day, time_str, weight),
            )
        conn.commit()

    return {"loaded": True, "subjects_count": len(demo_subjects)}