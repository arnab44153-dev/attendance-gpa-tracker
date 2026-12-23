import os
import secrets
from typing import Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from pydantic import BaseModel, Field

from db import get_connection, seed_grade_scale_for_user

load_dotenv()

INSECURE_SECRET_PREFIXES = (
    "pulsetrack-dev-secret",
    "replace-with-",
    "changeme",
    "secret",
)


def _load_session_secret() -> str:
    is_production = (
        bool(os.getenv("RENDER", "").strip())
        or os.getenv("ENVIRONMENT", "").strip().lower() in {"prod", "production"}
    )
    raw = os.getenv("SESSION_SECRET", "").strip()

    low = raw.lower()
    is_weak = (
        len(raw) < 32
        or any(low.startswith(prefix) or low == prefix for prefix in INSECURE_SECRET_PREFIXES)
    )

    if is_production:
        if not raw or is_weak:
            raise RuntimeError(
                "Startup blocked: SESSION_SECRET must be set to a strong random value "
                "(at least 32 characters, not a placeholder) in production."
            )
        return raw

    return raw if raw else secrets.token_urlsafe(32)


SESSION_SECRET = _load_session_secret()
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
COOKIE_NAME = "pulsetrack_session"
SESSION_MAX_AGE = 60 * 60 * 24 * 14  # 14 days

serializer = URLSafeTimedSerializer(SESSION_SECRET)
router = APIRouter(prefix="/api", tags=["Auth & Profile"])


class GoogleLoginPayload(BaseModel):
    credential: str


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


def _is_https(request: Request) -> bool:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return proto == "https"


def set_session_cookie(request: Request, response: Response, user_id: int) -> None:
    token = serializer.dumps({"user_id": user_id})
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=SESSION_MAX_AGE,
        httponly=True,
        secure=_is_https(request),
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


def _upsert_google_user(google_sub: str, email: str, name: str, avatar_url: str = "") -> dict:
    email_lower = email.lower()
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM users WHERE google_sub = ?", (google_sub,)
        ).fetchone()

        if not existing:
            demo_row = conn.execute(
                "SELECT * FROM users WHERE email = ? AND substr(google_sub, 1, 5) = 'demo:'",
                (email_lower,),
            ).fetchone()
            if demo_row:
                conn.execute(
                    "UPDATE users SET google_sub = ?, avatar_url = ? WHERE id = ?",
                    (google_sub, avatar_url, demo_row["id"]),
                )
                existing = demo_row

        if existing:
            if avatar_url:
                conn.execute(
                    "UPDATE users SET avatar_url = ? WHERE id = ?",
                    (avatar_url, existing["id"]),
                )
            user_id = existing["id"]
        else:
            cur = conn.execute(
                "INSERT INTO users (google_sub, email, name, avatar_url) VALUES (?, ?, ?, ?)",
                (google_sub, email_lower, name.strip(), avatar_url),
            )
            user_id = cur.lastrowid

        seed_grade_scale_for_user(conn, user_id)
        conn.commit()
        user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(user)


def _create_isolated_demo_user() -> dict:
    demo_id = secrets.token_hex(8)
    demo_sub = f"demo:{demo_id}"
    demo_email = f"demo-{demo_id}@pulsetrack.local"
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO users (google_sub, email, name, avatar_url) VALUES (?, ?, ?, ?)",
            (demo_sub, demo_email, "Demo Student", ""),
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
def login_with_google(
    payload: GoogleLoginPayload, request: Request, response: Response
):
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=503,
            detail="GOOGLE_CLIENT_ID is not configured yet.",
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

    user = _upsert_google_user(
        google_sub=google_sub, email=email, name=name, avatar_url=avatar
    )
    set_session_cookie(request, response, user["id"])
    return {"user": user}


@router.post("/auth/demo")
def login_demo_student(request: Request, response: Response):
    user = _create_isolated_demo_user()
    set_session_cookie(request, response, user["id"])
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