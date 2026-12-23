from datetime import date, datetime
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth_routes import get_current_user
from db import get_connection
from timetable_routes import validate_iso_date

router = APIRouter(prefix="/api", tags=["Assignments"])


class AssignmentCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=150)
    due_date: str
    subject_id: Optional[int] = None
    notes: str = Field(default="", max_length=500)


class AssignmentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=150)
    due_date: Optional[str] = None
    subject_id: Optional[int] = None
    status: Optional[Literal["pending", "completed"]] = None
    completed_at: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=500)


def _format_assignment(row, today_date: date) -> dict:
    item = dict(row)
    due = datetime.strptime(item["due_date"], "%Y-%m-%d").date()
    days_left = (due - today_date).days
    if item["status"] == "completed":
        urgency = "completed"
    elif days_left < 0:
        urgency = "overdue"
    elif days_left <= 3:
        urgency = "due_soon"
    else:
        urgency = "upcoming"
    item["days_left"] = days_left
    item["urgency"] = urgency
    return item


@router.get("/assignments")
def list_assignments(
    client_date: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    today_iso = (
        validate_iso_date(client_date, "client_date")
        if client_date is not None
        else date.today().isoformat()
    )
    today_date = datetime.strptime(today_iso, "%Y-%m-%d").date()

    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT a.*, s.name AS subject_name
            FROM assignments a
            LEFT JOIN subjects s ON s.id = a.subject_id
            WHERE a.user_id = ?
            ORDER BY
                CASE WHEN a.status = 'pending' THEN 0 ELSE 1 END,
                a.due_date ASC,
                a.id DESC
            """,
            (user["id"],),
        ).fetchall()

    items = [_format_assignment(r, today_date) for r in rows]
    alerts = {
        "overdue": sum(1 for i in items if i["urgency"] == "overdue"),
        "due_soon": sum(1 for i in items if i["urgency"] == "due_soon"),
        "pending": sum(1 for i in items if i["status"] == "pending"),
        "completed": sum(1 for i in items if i["status"] == "completed"),
    }
    return {"date": today_iso, "alerts": alerts, "assignments": items}


@router.post("/assignments", status_code=201)
def create_assignment(
    payload: AssignmentCreate, user: dict = Depends(get_current_user)
):
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Assignment title cannot be empty.")
    due_date = validate_iso_date(payload.due_date, "due_date")

    with get_connection() as conn:
        if payload.subject_id is not None:
            subj = conn.execute(
                "SELECT id FROM subjects WHERE id = ? AND user_id = ?",
                (payload.subject_id, user["id"]),
            ).fetchone()
            if not subj:
                raise HTTPException(status_code=404, detail="Subject not found.")

        cur = conn.execute(
            """
            INSERT INTO assignments (user_id, subject_id, title, due_date, status, notes)
            VALUES (?, ?, ?, ?, 'pending', ?)
            """,
            (user["id"], payload.subject_id, title, due_date, payload.notes.strip()),
        )
        conn.commit()
        row = conn.execute(
            """
            SELECT a.*, s.name AS subject_name
            FROM assignments a
            LEFT JOIN subjects s ON s.id = a.subject_id
            WHERE a.id = ? AND a.user_id = ?
            """,
            (cur.lastrowid, user["id"]),
        ).fetchone()

    return _format_assignment(row, date.today())


@router.put("/assignments/{assignment_id}")
def update_assignment(
    assignment_id: int,
    payload: AssignmentUpdate,
    user: dict = Depends(get_current_user),
):
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM assignments WHERE id = ? AND user_id = ?",
            (assignment_id, user["id"]),
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Assignment not found.")

        updates = payload.model_dump(exclude_unset=True)
        if "title" in updates and updates["title"] is not None:
            updates["title"] = updates["title"].strip()
            if not updates["title"]:
                raise HTTPException(status_code=400, detail="Assignment title cannot be empty.")

        if "due_date" in updates and updates["due_date"] is not None:
            updates["due_date"] = validate_iso_date(updates["due_date"], "due_date")

        if "notes" in updates and updates["notes"] is not None:
            updates["notes"] = updates["notes"].strip()

        if "subject_id" in updates and updates["subject_id"] is not None:
            subj = conn.execute(
                "SELECT id FROM subjects WHERE id = ? AND user_id = ?",
                (updates["subject_id"], user["id"]),
            ).fetchone()
            if not subj:
                raise HTTPException(status_code=404, detail="Subject not found.")

        if "status" in updates:
            if updates["status"] == "completed":
                comp_date = updates.get("completed_at")
                updates["completed_at"] = (
                    validate_iso_date(comp_date, "completed_at")
                    if comp_date
                    else date.today().isoformat()
                )
            else:
                updates["completed_at"] = None
        elif "completed_at" in updates and updates["completed_at"] is not None:
            updates["completed_at"] = validate_iso_date(updates["completed_at"], "completed_at")

        if updates:
            set_clause = ", ".join(f"{col} = ?" for col in updates)
            values = list(updates.values()) + [assignment_id, user["id"]]
            conn.execute(
                f"UPDATE assignments SET {set_clause} WHERE id = ? AND user_id = ?",
                values,
            )
            conn.commit()

        row = conn.execute(
            """
            SELECT a.*, s.name AS subject_name
            FROM assignments a
            LEFT JOIN subjects s ON s.id = a.subject_id
            WHERE a.id = ? AND a.user_id = ?
            """,
            (assignment_id, user["id"]),
        ).fetchone()

    return _format_assignment(row, date.today())


@router.delete("/assignments/{assignment_id}")
def delete_assignment(assignment_id: int, user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM assignments WHERE id = ? AND user_id = ?",
            (assignment_id, user["id"]),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Assignment not found.")
    return {"deleted": True, "id": assignment_id}