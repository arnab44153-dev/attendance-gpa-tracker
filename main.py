from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Literal, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from auth_routes import get_current_user, get_optional_user, router as auth_router
from db import INTEGRITY_ERRORS, get_connection, init_db
from extra_routes import router as extra_router
from gpa_routes import router as gpa_router
from services import get_subject_with_stats, list_subjects_with_stats
from timetable_routes import router as timetable_router, validate_iso_date
from assignment_routes import router as assignment_router
from heatmap_routes import router as heatmap_router
from exception_routes import router as exception_router

@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="PulseTrack // Student Attendance & GPA Tracker", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(timetable_router)
app.include_router(gpa_router)
app.include_router(extra_router)
app.include_router(assignment_router)
app.include_router(heatmap_router)
app.include_router(exception_router)


class SubjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    credits: float = Field(default=3.0, gt=0, le=20)
    target_pct: float = Field(default=75.0, gt=0, le=100)
    expected_grade: Optional[str] = None


class SubjectUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    credits: Optional[float] = Field(default=None, gt=0, le=20)
    target_pct: Optional[float] = Field(default=None, gt=0, le=100)
    expected_grade: Optional[str] = None


class AttendanceLogCreate(BaseModel):
    subject_id: int
    status: Literal["attended", "missed"]
    log_date: Optional[str] = None
    weight: int = Field(default=1, ge=1, le=6)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/subjects")
def list_subjects(user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        return list_subjects_with_stats(conn, user["id"])


@app.post("/api/subjects", status_code=201)
def create_subject(payload: SubjectCreate, user: dict = Depends(get_current_user)):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Subject name cannot be empty.")

    try:
        with get_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO subjects (user_id, name, credits, target_pct, expected_grade)
                VALUES (?, ?, ?, ?, ?)
                """,
                (user["id"], name, payload.credits, payload.target_pct, payload.expected_grade),
            )
            conn.commit()
            return get_subject_with_stats(conn, user["id"], cur.lastrowid)
    except INTEGRITY_ERRORS:
        raise HTTPException(status_code=409, detail="A subject with this name already exists.")


@app.put("/api/subjects/{subject_id}")
def update_subject(
    subject_id: int, payload: SubjectUpdate, user: dict = Depends(get_current_user)
):
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM subjects WHERE id = ? AND user_id = ?",
            (subject_id, user["id"]),
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Subject not found.")

        updates = payload.model_dump(exclude_unset=True)
        if "name" in updates and updates["name"] is not None:
            updates["name"] = updates["name"].strip()
            if not updates["name"]:
                raise HTTPException(status_code=400, detail="Subject name cannot be empty.")

        if updates:
            set_clause = ", ".join(f"{col} = ?" for col in updates)
            values = list(updates.values()) + [subject_id, user["id"]]
            try:
                conn.execute(
                    f"UPDATE subjects SET {set_clause} WHERE id = ? AND user_id = ?",
                    values,
                )
                conn.commit()
            except INTEGRITY_ERRORS:
                raise HTTPException(status_code=409, detail="A subject with this name already exists.")

        return get_subject_with_stats(conn, user["id"], subject_id)


@app.delete("/api/subjects/{subject_id}")
def delete_subject(subject_id: int, user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM subjects WHERE id = ? AND user_id = ?",
            (subject_id, user["id"]),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Subject not found.")
    return {"deleted": True, "id": subject_id}


@app.post("/api/attendance", status_code=201)
def log_attendance(payload: AttendanceLogCreate, user: dict = Depends(get_current_user)):
    log_date = (
        validate_iso_date(payload.log_date, "log_date")
        if payload.log_date is not None
        else date.today().isoformat()
    )
    with get_connection() as conn:
        exists = conn.execute(
            "SELECT id FROM subjects WHERE id = ? AND user_id = ?",
            (payload.subject_id, user["id"]),
        ).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Subject not found.")

        cur = conn.execute(
            """
            INSERT INTO attendance_logs (user_id, subject_id, log_date, status, weight)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user["id"], payload.subject_id, log_date, payload.status, payload.weight),
        )
        conn.commit()
        updated_subject = get_subject_with_stats(conn, user["id"], payload.subject_id)

    return {"log_id": cur.lastrowid, "subject": updated_subject}


@app.delete("/api/attendance/undo/{subject_id}")
def undo_last_attendance(
    subject_id: int,
    log_date: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    target_date = (
        validate_iso_date(log_date, "log_date")
        if log_date is not None
        else date.today().isoformat()
    )
    with get_connection() as conn:
        exists = conn.execute(
            "SELECT id FROM subjects WHERE id = ? AND user_id = ?",
            (subject_id, user["id"]),
        ).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Subject not found.")

        latest = conn.execute(
            """
            SELECT id FROM attendance_logs
            WHERE subject_id = ? AND user_id = ? AND log_date = ?
            ORDER BY id DESC
            LIMIT 1
            """,
            (subject_id, user["id"], target_date),
        ).fetchone()
        if not latest:
            raise HTTPException(
                status_code=404,
                detail=f"No attendance logs to undo for {target_date}.",
            )

        conn.execute(
            "DELETE FROM attendance_logs WHERE id = ? AND user_id = ?",
            (latest["id"], user["id"]),
        )
        conn.commit()
        updated_subject = get_subject_with_stats(conn, user["id"], subject_id)

    return {
        "undone_log_id": latest["id"],
        "log_date": target_date,
        "subject": updated_subject,
    }


@app.delete("/api/attendance/log/{log_id}")
def delete_specific_log(log_id: int, user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM attendance_logs WHERE id = ? AND user_id = ?",
            (log_id, user["id"]),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Attendance log not found.")
    return {"deleted": True, "log_id": log_id}


@app.get("/api/attendance/{subject_id}")
def get_attendance_history(
    subject_id: int,
    limit: int = Query(default=30, ge=1, le=200),
    user: dict = Depends(get_current_user),
):
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT * FROM attendance_logs
            WHERE subject_id = ? AND user_id = ?
            ORDER BY log_date DESC, id DESC
            LIMIT ?
            """,
            (subject_id, user["id"], limit),
        ).fetchall()
    return [dict(row) for row in rows]


STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def root_redirect(request: Request):
    if get_optional_user(request):
        return RedirectResponse(url="/dashboard", status_code=302)
    return RedirectResponse(url="/login", status_code=302)


@app.get("/login")
def serve_login(request: Request):
    if get_optional_user(request):
        return RedirectResponse(url="/dashboard", status_code=302)
    return FileResponse(STATIC_DIR / "login.html")


@app.get("/dashboard")
def serve_dashboard(request: Request):
    if not get_optional_user(request):
        return RedirectResponse(url="/login", status_code=302)
    return FileResponse(STATIC_DIR / "index.html")