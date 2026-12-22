import os
from typing import Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from pydantic import BaseModel, Field

from db import get_connection, seed_grade_scale_for_user

load_dotenv()

SESSION_SECRET = os.getenv("SESSION_SECRET", "pulsetrack-dev-secret-change-me")
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
COOKIE_NAME = "pulsetrack_session"
SESSION_MAX_AGE = 60 * 60 * 24 * 14  # 14 days

serializer = URLSafeTimedSerializer(SESSION_SECRET)
router = APIRouter(prefix="/api", tags=["Auth & Profile"])


class GoogleLoginPayload(BaseModel):
    credential: str


class DemoLoginPayload(BaseModel):
    name: str = Field(default="Arnab (Demo Student)", min_length=1, max_length=80)
    email: str = Field(default="demo.student@gmail.com", min_length=3, max_length=120)


class ProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    college: Optional[str] = Field(default=None, max_length=150)
    department: Optional[str] = Field(default=None, max_length=100)
    semester: Optional[str] = Field(default=None, max_length=40)
    roll_number: Optional[str] = Field(default=None, max_length=60)


class PastSemesterCreate(BaseModel):
    semester_name: str = Field(..., min_length=1, max_length=40)
    credits: float = Field(..., gt=0, le=60)
    sgpa: float = Field(..., ge=0, le=10)


def set_session_cookie(response: Response, user_id: int) -> None:
    token = serializer.dumps({"user_id": user_id})
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=SESSION_MAX_AGE,
        httponly=True,
        samesite="lax",
    )


def get_optional_user(request: Request) -> Optional[dict]:
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        return None
    try:
        data = serializer.loads(token, max_age=SESSION_MAX_AGE)
        user_id = int(data["user_id"])
    except (BadSignature, SignatureExpired, KeyError, ValueError):
        return None

    with get_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(row) if row else None


def get_current_user(request: Request) -> dict:
    user = get_optional_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated. Please sign in.")
    return user


def _upsert_user(google_sub: str, email: str, name: str, avatar_url: str = "") -> dict:
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM users WHERE google_sub = ? OR email = ?",
            (google_sub, email.lower()),
        ).fetchone()

        if existing:
            conn.execute(
                """
                UPDATE users
                SET google_sub = COALESCE(google_sub, ?),
                    avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END
                WHERE id = ?
                """,
                (google_sub, avatar_url, avatar_url, existing["id"]),
            )
            user_id = existing["id"]
        else:
            cur = conn.execute(
                """
                INSERT INTO users (google_sub, email, name, avatar_url)
                VALUES (?, ?, ?, ?)
                """,
                (google_sub, email.lower(), name.strip(), avatar_url),
            )
            user_id = cur.lastrowid

        seed_grade_scale_for_user(conn, user_id)
        conn.commit()
        user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(user)


@router.get("/auth/config")
def get_auth_config():
    return {
        "google_client_id": GOOGLE_CLIENT_ID,
        "google_enabled": bool(GOOGLE_CLIENT_ID),
    }


@router.post("/auth/google")
def login_with_google(payload: GoogleLoginPayload, response: Response):
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=503,
            detail="GOOGLE_CLIENT_ID is not configured in .env yet.",
        )

    try:
        idinfo = id_token.verify_oauth2_token(
            payload.credential,
            google_requests.Request(),
            GOOGLE_CLIENT_ID,
        )
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid Google sign-in token.")

    google_sub = idinfo.get("sub")
    email = idinfo.get("email")
    name = idinfo.get("name") or (email.split("@")[0] if email else "Student")
    avatar = idinfo.get("picture", "")

    if not google_sub or not email:
        raise HTTPException(status_code=400, detail="Google account email missing.")

    user = _upsert_user(google_sub=google_sub, email=email, name=name, avatar_url=avatar)
    set_session_cookie(response, user["id"])
    return {"user": user}


@router.post("/auth/demo")
def login_demo_student(payload: DemoLoginPayload, response: Response):
    email = payload.email.strip().lower()
    if "@" not in email:
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    user = _upsert_user(
        google_sub=f"demo:{email}",
        email=email,
        name=payload.name.strip(),
        avatar_url="",
    )
    set_session_cookie(response, user["id"])
    return {"user": user}


@router.post("/auth/logout")
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME)
    return {"logged_out": True}


@router.get("/auth/me")
def get_me(user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        semesters = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM past_semesters WHERE user_id = ? ORDER BY id ASC",
                (user["id"],),
            ).fetchall()
        ]
    total_sem_credits = sum(float(s["credits"]) for s in semesters)
    weighted_sgpa = sum(float(s["credits"]) * float(s["sgpa"]) for s in semesters)
    past_cgpa = round(weighted_sgpa / total_sem_credits, 2) if total_sem_credits > 0 else None

    return {
        "user": user,
        "past_semesters": semesters,
        "past_cgpa": past_cgpa,
        "past_credits": round(total_sem_credits, 2),
    }


@router.put("/profile")
def update_profile(payload: ProfileUpdate, user: dict = Depends(get_current_user)):
    updates = payload.model_dump(exclude_unset=True)
    cleaned = {k: (v.strip() if isinstance(v, str) else v) for k, v in updates.items()}
    if "name" in cleaned and not cleaned["name"]:
        raise HTTPException(status_code=400, detail="Name cannot be empty.")

    if cleaned:
        set_clause = ", ".join(f"{col} = ?" for col in cleaned)
        values = list(cleaned.values()) + [user["id"]]
        with get_connection() as conn:
            conn.execute(f"UPDATE users SET {set_clause} WHERE id = ?", values)
            conn.commit()
            updated = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return {"user": dict(updated)}

    return {"user": user}


@router.post("/profile/semesters", status_code=201)
def add_past_semester(payload: PastSemesterCreate, user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO past_semesters (user_id, semester_name, credits, sgpa)
            VALUES (?, ?, ?, ?)
            """,
            (user["id"], payload.semester_name.strip(), payload.credits, payload.sgpa),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM past_semesters WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


@router.delete("/profile/semesters/{semester_id}")
def delete_past_semester(semester_id: int, user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM past_semesters WHERE id = ? AND user_id = ?",
            (semester_id, user["id"]),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Semester not found.")
    return {"deleted": True, "id": semester_id}