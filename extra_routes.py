import csv
from datetime import date, timedelta
import io
import json

from fastapi import APIRouter
from fastapi.responses import Response, StreamingResponse

from db import DEFAULT_GRADE_SCALE, get_connection
from services import list_subjects_with_stats

router = APIRouter(prefix="/api", tags=["Export & Demo"])


@router.get("/export/json")
def export_json():
    with get_connection() as conn:
        data = {
            "exported_on": date.today().isoformat(),
            "subjects": [
                dict(r) for r in conn.execute("SELECT * FROM subjects ORDER BY id").fetchall()
            ],
            "timetable_slots": [
                dict(r) for r in conn.execute("SELECT * FROM timetable_slots ORDER BY id").fetchall()
            ],
            "attendance_logs": [
                dict(r) for r in conn.execute("SELECT * FROM attendance_logs ORDER BY id").fetchall()
            ],
            "grade_scale": [
                dict(r) for r in conn.execute("SELECT * FROM grade_scale ORDER BY sort_order").fetchall()
            ],
        }

    return Response(
        content=json.dumps(data, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="pulsetrack_backup.json"'},
    )


@router.get("/export/csv")
def export_csv():
    with get_connection() as conn:
        subjects = list_subjects_with_stats(conn)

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
def load_demo_data():
    demo_subjects = [
        ("Data Structures & Algorithms", 4.0, 75.0, "A+", 14, 2),  # 87.5% (safe)
        ("Operating Systems", 4.0, 75.0, "A", 12, 4),              # 75.0% (warning/on edge)
        ("Database Management", 3.0, 75.0, "B+", 9, 5),            # 64.3% (danger)
        ("Computer Networks", 3.0, 75.0, "A", 11, 2),              # 84.6% (safe)
        ("Algorithms Lab", 2.0, 75.0, "O", 7, 1),                  # 87.5% (safe)
    ]

    today = date.today()
    with get_connection() as conn:
        conn.execute("DELETE FROM attendance_logs")
        conn.execute("DELETE FROM timetable_slots")
        conn.execute("DELETE FROM subjects")
        conn.execute("DELETE FROM grade_scale")
        conn.executemany(
            "INSERT INTO grade_scale (label, points, sort_order) VALUES (?, ?, ?)",
            DEFAULT_GRADE_SCALE,
        )

        subject_ids = {}
        for name, credits, target_pct, grade, attended, missed in demo_subjects:
            cur = conn.execute(
                "INSERT INTO subjects (name, credits, target_pct, expected_grade) VALUES (?, ?, ?, ?)",
                (name, credits, target_pct, grade),
            )
            sid = cur.lastrowid
            subject_ids[name] = sid

            logs = []
            for i in range(attended):
                d = (today - timedelta(days=i + 1)).isoformat()
                logs.append((sid, d, "attended", 1))
            for i in range(missed):
                d = (today - timedelta(days=i + 1)).isoformat()
                logs.append((sid, d, "missed", 1))
            conn.executemany(
                "INSERT INTO attendance_logs (subject_id, log_date, status, weight) VALUES (?, ?, ?, ?)",
                logs,
            )

        timetable = [
            # Mon (0) - Fri (4)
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
                "INSERT INTO timetable_slots (subject_id, day_of_week, start_time, class_weight) VALUES (?, ?, ?, ?)",
                (subject_ids[subj_name], day, time_str, weight),
            )
        conn.commit()

    return {"loaded": True, "subjects_count": len(demo_subjects)}