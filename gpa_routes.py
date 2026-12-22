from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from auth_routes import get_current_user
from db import get_connection, seed_grade_scale_for_user

router = APIRouter(prefix="/api", tags=["GPA & Grade Scale"])


class GradeEntry(BaseModel):
    label: str = Field(..., min_length=1, max_length=10)
    points: float = Field(..., ge=0, le=100)


class GradeScaleUpdate(BaseModel):
    grades: list[GradeEntry] = Field(..., min_length=1)


class WhatIfRequest(BaseModel):
    overrides: dict[int, Optional[str]] = Field(default_factory=dict)


def _compute_sgpa(
    subjects: list[dict],
    scale_map: dict[str, float],
    overrides: Optional[dict[int, Optional[str]]] = None,
) -> dict:
    overrides = overrides or {}
    total_credits = 0.0
    graded_credits = 0.0
    weighted_sum = 0.0
    breakdown = []

    for subj in subjects:
        sid = subj["id"]
        credits = float(subj["credits"])
        total_credits += credits

        grade_label = overrides[sid] if sid in overrides else subj["expected_grade"]
        points = scale_map.get(grade_label) if grade_label else None
        weighted = round(points * credits, 2) if points is not None else None

        if points is not None:
            graded_credits += credits
            weighted_sum += points * credits

        breakdown.append(
            {
                "id": sid,
                "name": subj["name"],
                "credits": credits,
                "grade": grade_label,
                "points": points,
                "weighted_points": weighted,
            }
        )

    sgpa = round(weighted_sum / graded_credits, 2) if graded_credits > 0 else None
    max_points = max(scale_map.values()) if scale_map else 10.0

    return {
        "sgpa": sgpa,
        "max_points": max_points,
        "total_credits": round(total_credits, 2),
        "graded_credits": round(graded_credits, 2),
        "subjects": breakdown,
    }


@router.get("/grade-scale")
def get_grade_scale(user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, label, points, sort_order
            FROM grade_scale
            WHERE user_id = ?
            ORDER BY sort_order ASC, points DESC
            """,
            (user["id"],),
        ).fetchall()
    return [dict(row) for row in rows]


@router.put("/grade-scale")
def update_grade_scale(
    payload: GradeScaleUpdate, user: dict = Depends(get_current_user)
):
    cleaned = []
    seen = set()
    for idx, entry in enumerate(payload.grades, start=1):
        label = entry.label.strip()
        if not label:
            raise HTTPException(status_code=400, detail="Grade label cannot be empty.")
        if label.upper() in seen:
            raise HTTPException(status_code=400, detail=f"Duplicate grade label: {label}")
        seen.add(label.upper())
        cleaned.append((user["id"], label, entry.points, idx))

    with get_connection() as conn:
        conn.execute("DELETE FROM grade_scale WHERE user_id = ?", (user["id"],))
        conn.executemany(
            "INSERT INTO grade_scale (user_id, label, points, sort_order) VALUES (?, ?, ?, ?)",
            cleaned,
        )
        conn.commit()
        rows = conn.execute(
            "SELECT id, label, points, sort_order FROM grade_scale WHERE user_id = ? ORDER BY sort_order ASC",
            (user["id"],),
        ).fetchall()
    return [dict(row) for row in rows]


@router.post("/grade-scale/reset")
def reset_grade_scale(user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        conn.execute("DELETE FROM grade_scale WHERE user_id = ?", (user["id"],))
        seed_grade_scale_for_user(conn, user["id"])
        conn.commit()
        rows = conn.execute(
            "SELECT id, label, points, sort_order FROM grade_scale WHERE user_id = ? ORDER BY sort_order ASC",
            (user["id"],),
        ).fetchall()
    return [dict(row) for row in rows]


@router.get("/gpa")
def get_sgpa(user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        scale_rows = conn.execute(
            "SELECT label, points FROM grade_scale WHERE user_id = ?", (user["id"],)
        ).fetchall()
        subject_rows = conn.execute(
            "SELECT id, name, credits, expected_grade FROM subjects WHERE user_id = ? ORDER BY name COLLATE NOCASE",
            (user["id"],),
        ).fetchall()

    scale_map = {row["label"]: float(row["points"]) for row in scale_rows}
    subjects = [dict(row) for row in subject_rows]
    return _compute_sgpa(subjects, scale_map)


@router.post("/gpa/what-if")
def simulate_what_if_sgpa(
    payload: WhatIfRequest, user: dict = Depends(get_current_user)
):
    with get_connection() as conn:
        scale_rows = conn.execute(
            "SELECT label, points FROM grade_scale WHERE user_id = ?", (user["id"],)
        ).fetchall()
        subject_rows = conn.execute(
            "SELECT id, name, credits, expected_grade FROM subjects WHERE user_id = ? ORDER BY name COLLATE NOCASE",
            (user["id"],),
        ).fetchall()

    scale_map = {row["label"]: float(row["points"]) for row in scale_rows}
    subjects = [dict(row) for row in subject_rows]

    current = _compute_sgpa(subjects, scale_map)
    simulated = _compute_sgpa(subjects, scale_map, overrides=payload.overrides)

    delta = None
    if current["sgpa"] is not None and simulated["sgpa"] is not None:
        delta = round(simulated["sgpa"] - current["sgpa"], 2)

    return {
        "current_sgpa": current["sgpa"],
        "simulated_sgpa": simulated["sgpa"],
        "delta": delta,
        **simulated,
    }