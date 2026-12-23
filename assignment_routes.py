from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth_routes import get_current_user
import db
from timetable_routes import validate_iso_date

router = APIRouter(prefix="/api", tags=["Assignments"])

PRIORITY_RANK = {"high": 0, "medium": 1, "low": 2}


class AssignmentCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    subject_id: Optional[int] = None
    due_date: str
    notes: str = Field(default="", max_length=500)
    priority: Literal["low", "medium", "high"] = "medium"
    weightage: Optional[float] = Field(default=None, ge=0, le=100)


class AssignmentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    subject_id: Optional[int] = None
    due_date: Optional[str] = None
    status: Optional[Literal["pending", "completed"]] = None
    completed_at: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=500)
    priority: Optional[Literal["low", "medium", "high"]] = None
    weightage: Optional[float] = Field(default=None, ge=0, le=100)


class SubtaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)


class SubtaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    is_done: Optional[bool] = None


def _ensure_assignment_enhancements(conn) -> None:
    if getattr(db, "USE_POSTGRES", False):
        conn.execute(
            "ALTER TABLE assignments ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'medium'"
        )
        conn.execute(
            "ALTER TABLE assignments ADD COLUMN IF NOT EXISTS weightage DOUBLE PRECISION"
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS assignment_subtasks (
                id SERIAL PRIMARY KEY,
                assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                is_done INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
    else:
        cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(assignments)").fetchall()
        }
        if "priority" not in cols:
            conn.execute(
                "ALTER TABLE assignments ADD COLUMN priority TEXT NOT NULL DEFAULT 'medium'"
            )
        if "weightage" not in cols:
            conn.execute("ALTER TABLE assignments ADD COLUMN weightage REAL")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS assignment_subtasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                is_done INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


def _insert_returning_id(conn, sql: str, params: tuple) -> int:
    if getattr(db, "USE_POSTGRES", False):
        cur = conn.execute(sql + " RETURNING id", params)
        return int(cur.fetchone()["id"])
    cur = conn.execute(sql, params)
    return int(cur.lastrowid)


@router.get("/assignments")
def list_assignments(
    client_date: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    today = (
        date.fromisoformat(validate_iso_date(client_date))
        if client_date
        else date.today()
    )

    with db.get_connection() as conn:
        _ensure_assignment_enhancements(conn)
        rows = conn.execute(
            """
            SELECT a.id, a.subject_id, s.name AS subject_name, a.title, a.due_date,
                   a.status, a.completed_at, a.notes, a.priority, a.weightage, a.created_at
            FROM assignments a
            LEFT JOIN subjects s ON s.id = a.subject_id
            WHERE a.user_id = ?
            """,
            (user["id"],),
        ).fetchall()

        sub_rows = conn.execute(
            """
            SELECT id, assignment_id, title, is_done
            FROM assignment_subtasks
            WHERE user_id = ?
            ORDER BY id ASC
            """,
            (user["id"],),
        ).fetchall()

    subtasks_by_asg: dict[int, list[dict]] = {}
    for sr in sub_rows:
        aid = int(sr["assignment_id"])
        subtasks_by_asg.setdefault(aid, []).append(
            {
                "id": int(sr["id"]),
                "title": sr["title"],
                "is_done": bool(sr["is_done"]),
            }
        )

    assignments = []
    overdue_count = 0
    due_soon_count = 0
    pending_count = 0
    completed_count = 0

    for row in rows:
        item = dict(row)
        due = date.fromisoformat(str(item["due_date"])[:10])
        days_left = (due - today).days
        status = item["status"]
        priority = (item.get("priority") or "medium").lower()
        if priority not in PRIORITY_RANK:
            priority = "medium"

        if status == "completed":
            completed_count += 1
            urgency = "completed"
        else:
            pending_count += 1
            if days_left < 0:
                overdue_count += 1
                urgency = "overdue"
            elif days_left <= 3:
                due_soon_count += 1
                urgency = "due_soon"
            else:
                urgency = "normal"

        subs = subtasks_by_asg.get(int(item["id"]), [])
        item["priority"] = priority
        item["weightage"] = (
            float(item["weightage"]) if item.get("weightage") is not None else None
        )
        item["days_left"] = days_left
        item["urgency"] = urgency
        item["subtasks"] = subs
        item["subtasks_done"] = sum(1 for st in subs if st["is_done"])
        item["subtasks_total"] = len(subs)
        assignments.append(item)

    # Pending first -> closer submission date -> higher priority -> higher weightage
    assignments.sort(
        key=lambda x: (
            1 if x["status"] == "completed" else 0,
            str(x["due_date"]),
            PRIORITY_RANK.get(x["priority"], 1),
            -(x["weightage"] or 0.0),
            x["id"],
        )
    )

    return {
        "assignments": assignments,
        "alerts": {
            "overdue": overdue_count,
            "due_soon": due_soon_count,
            "pending": pending_count,
            "completed": completed_count,
        },
    }


@router.post("/assignments", status_code=201)
def create_assignment(
    payload: AssignmentCreate,
    user: dict = Depends(get_current_user),
):
    clean_date = validate_iso_date(payload.due_date)
    clean_title = payload.title.strip()
    if not clean_title:
        raise HTTPException(status_code=400, detail="Assignment title cannot be empty.")

    with db.get_connection() as conn:
        _ensure_assignment_enhancements(conn)
        if payload.subject_id is not None:
            subj = conn.execute(
                "SELECT id FROM subjects WHERE id = ? AND user_id = ?",
                (payload.subject_id, user["id"]),
            ).fetchone()
            if not subj:
                raise HTTPException(status_code=404, detail="Subject not found.")

        new_id = _insert_returning_id(
            conn,
            """
            INSERT INTO assignments
                (user_id, subject_id, title, due_date, status, notes, priority, weightage)
            VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)
            """,
            (
                user["id"],
                payload.subject_id,
                clean_title,
                clean_date,
                payload.notes.strip(),
                payload.priority,
                payload.weightage,
            ),
        )
        conn.commit()
        row = conn.execute(
            """
            SELECT a.id, a.subject_id, s.name AS subject_name, a.title, a.due_date,
                   a.status, a.completed_at, a.notes, a.priority, a.weightage, a.created_at
            FROM assignments a
            LEFT JOIN subjects s ON s.id = a.subject_id
            WHERE a.id = ?
            """,
            (new_id,),
        ).fetchone()

    result = dict(row)
    result["subtasks"] = []
    result["subtasks_done"] = 0
    result["subtasks_total"] = 0
    return result


@router.put("/assignments/{assignment_id}")
def update_assignment(
    assignment_id: int,
    payload: AssignmentUpdate,
    user: dict = Depends(get_current_user),
):
    with db.get_connection() as conn:
        _ensure_assignment_enhancements(conn)
        existing = conn.execute(
            "SELECT * FROM assignments WHERE id = ? AND user_id = ?",
            (assignment_id, user["id"]),
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Assignment not found.")

        data = payload.model_dump(exclude_unset=True)
        title = (
            data["title"].strip()
            if "title" in data and data["title"] is not None
            else existing["title"]
        )
        if not title:
            raise HTTPException(status_code=400, detail="Assignment title cannot be empty.")

        subject_id = data["subject_id"] if "subject_id" in data else existing["subject_id"]
        if subject_id is not None:
            subj = conn.execute(
                "SELECT id FROM subjects WHERE id = ? AND user_id = ?",
                (subject_id, user["id"]),
            ).fetchone()
            if not subj:
                raise HTTPException(status_code=404, detail="Subject not found.")

        due_date = (
            validate_iso_date(data["due_date"])
            if "due_date" in data and data["due_date"] is not None
            else existing["due_date"]
        )
        notes = (
            data["notes"].strip()
            if "notes" in data and data["notes"] is not None
            else existing["notes"]
        )
        priority = (
            data["priority"]
            if "priority" in data and data["priority"] is not None
            else (existing["priority"] or "medium")
        )
        weightage = data["weightage"] if "weightage" in data else existing["weightage"]

        status = (
            data["status"]
            if "status" in data and data["status"] is not None
            else existing["status"]
        )
        completed_at = existing["completed_at"]
        if status == "completed":
            if "completed_at" in data and data["completed_at"]:
                completed_at = validate_iso_date(data["completed_at"])
            elif not completed_at:
                completed_at = date.today().isoformat()
        elif "status" in data and status == "pending":
            completed_at = None

        conn.execute(
            """
            UPDATE assignments
            SET title = ?, subject_id = ?, due_date = ?, status = ?,
                completed_at = ?, notes = ?, priority = ?, weightage = ?
            WHERE id = ? AND user_id = ?
            """,
            (
                title,
                subject_id,
                due_date,
                status,
                completed_at,
                notes,
                priority,
                weightage,
                assignment_id,
                user["id"],
            ),
        )
        conn.commit()
        row = conn.execute(
            """
            SELECT a.id, a.subject_id, s.name AS subject_name, a.title, a.due_date,
                   a.status, a.completed_at, a.notes, a.priority, a.weightage, a.created_at
            FROM assignments a
            LEFT JOIN subjects s ON s.id = a.subject_id
            WHERE a.id = ?
            """,
            (assignment_id,),
        ).fetchone()

    return dict(row)


@router.delete("/assignments/{assignment_id}")
def delete_assignment(
    assignment_id: int,
    user: dict = Depends(get_current_user),
):
    with db.get_connection() as conn:
        _ensure_assignment_enhancements(conn)
        existing = conn.execute(
            "SELECT id FROM assignments WHERE id = ? AND user_id = ?",
            (assignment_id, user["id"]),
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Assignment not found.")

        conn.execute(
            "DELETE FROM assignments WHERE id = ? AND user_id = ?",
            (assignment_id, user["id"]),
        )
        conn.commit()

    return {"deleted": True, "id": assignment_id}


# --- Sub-tasks ---


@router.post("/assignments/{assignment_id}/subtasks", status_code=201)
def create_subtask(
    assignment_id: int,
    payload: SubtaskCreate,
    user: dict = Depends(get_current_user),
):
    clean_title = payload.title.strip()
    if not clean_title:
        raise HTTPException(status_code=400, detail="Sub-task title cannot be empty.")

    with db.get_connection() as conn:
        _ensure_assignment_enhancements(conn)
        parent = conn.execute(
            "SELECT id FROM assignments WHERE id = ? AND user_id = ?",
            (assignment_id, user["id"]),
        ).fetchone()
        if not parent:
            raise HTTPException(status_code=404, detail="Assignment not found.")

        new_id = _insert_returning_id(
            conn,
            """
            INSERT INTO assignment_subtasks (assignment_id, user_id, title, is_done)
            VALUES (?, ?, ?, 0)
            """,
            (assignment_id, user["id"], clean_title),
        )
        conn.commit()

    return {
        "id": new_id,
        "assignment_id": assignment_id,
        "title": clean_title,
        "is_done": False,
    }


@router.put("/assignments/subtasks/{subtask_id}")
def update_subtask(
    subtask_id: int,
    payload: SubtaskUpdate,
    user: dict = Depends(get_current_user),
):
    with db.get_connection() as conn:
        _ensure_assignment_enhancements(conn)
        existing = conn.execute(
            "SELECT * FROM assignment_subtasks WHERE id = ? AND user_id = ?",
            (subtask_id, user["id"]),
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Sub-task not found.")

        data = payload.model_dump(exclude_unset=True)
        title = (
            data["title"].strip()
            if "title" in data and data["title"] is not None
            else existing["title"]
        )
        if not title:
            raise HTTPException(status_code=400, detail="Sub-task title cannot be empty.")
        is_done = (
            int(bool(data["is_done"]))
            if "is_done" in data and data["is_done"] is not None
            else int(existing["is_done"])
        )

        conn.execute(
            "UPDATE assignment_subtasks SET title = ?, is_done = ? WHERE id = ? AND user_id = ?",
            (title, is_done, subtask_id, user["id"]),
        )
        conn.commit()

    return {
        "id": subtask_id,
        "assignment_id": int(existing["assignment_id"]),
        "title": title,
        "is_done": bool(is_done),
    }


@router.delete("/assignments/subtasks/{subtask_id}")
def delete_subtask(
    subtask_id: int,
    user: dict = Depends(get_current_user),
):
    with db.get_connection() as conn:
        _ensure_assignment_enhancements(conn)
        existing = conn.execute(
            "SELECT id FROM assignment_subtasks WHERE id = ? AND user_id = ?",
            (subtask_id, user["id"]),
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Sub-task not found.")

        conn.execute(
            "DELETE FROM assignment_subtasks WHERE id = ? AND user_id = ?",
            (subtask_id, user["id"]),
        )
        conn.commit()

    return {"deleted": True, "id": subtask_id}