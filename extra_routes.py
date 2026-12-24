import csv
from datetime import date
import io
import json

from fastapi import APIRouter, Depends
from fastapi.responses import Response, StreamingResponse

from auth_routes import get_current_user
from db import get_connection
from services import list_subjects_with_stats

router = APIRouter(prefix="/api", tags=["Export"])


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
            "assignments": [
                dict(r) for r in conn.execute("SELECT * FROM assignments WHERE user_id = ? ORDER BY id", (uid,)).fetchall()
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
        "Subject", "Target %", "Attended", "Missed",
        "Total", "Attendance %", "Status", "Buffer Message"
    ])
    for s in subjects:
        writer.writerow([
            s["name"], s["target_pct"], s["attended"], s["missed"],
            s["total"], s["percentage"] if s["percentage"] is not None else "",
            s["status"], s["message"]
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="pulsetrack_summary.csv"'},
    )
