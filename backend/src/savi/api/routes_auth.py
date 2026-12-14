"""Authentication endpoints (`/api/auth/*`)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request, Response, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from pymongo.errors import DuplicateKeyError

from savi.api.deps import get_current_user, require_csrf
from savi.api.errors import APIError
from savi.api.security import limiter
from savi.auth.lockout import clear_failed_attempts, is_locked_out, record_failed_attempt
from savi.auth.passwords import validate_password_strength, verify_password
from savi.auth.repo import (
    create_user,
    get_or_create_demo_user,
    get_user_by_email,
    increment_token_version,
    to_public_user,
)
from savi.auth.tokens import create_session_token, generate_csrf_token
from savi.config import get_settings
from savi.db.audit_repo import record_audit

router = APIRouter(prefix="/api/auth", tags=["auth"])


class SignupBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=60)
    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=10, max_length=128)


class LoginBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=1, max_length=128)


def _set_session_cookie(response: Response, user_doc: dict[str, Any]) -> None:
    settings = get_settings()
    token = create_session_token(user_doc["id"], int(user_doc.get("token_version", 1)))
    response.set_cookie(
        key="savi_session",
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE or settings.APP_ENV == "production",
        samesite="lax",
        path="/",
        max_age=settings.JWT_TTL_HOURS * 3600,
    )


@router.get("/csrf")
async def get_csrf(response: Response) -> dict[str, str]:
    """Issue a double-submit CSRF cookie and return the token."""
    settings = get_settings()
    token = generate_csrf_token()
    response.set_cookie(
        key="savi_csrf",
        value=token,
        httponly=False,
        secure=settings.COOKIE_SECURE or settings.APP_ENV == "production",
        samesite="lax",
        path="/",
        max_age=settings.JWT_TTL_HOURS * 3600,
    )
    return {"csrf_token": token}


@router.post("/signup", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_csrf)])
@limiter.limit("5/minute")
async def signup(request: Request, response: Response, body: SignupBody) -> dict[str, Any]:
    pw_err = validate_password_strength(body.password)
    if pw_err:
        raise APIError("VALIDATION_ERROR", pw_err, status_code=status.HTTP_422_UNPROCESSABLE_CONTENT)

    try:
        user_doc = await create_user(body.name, str(body.email), body.password, is_demo=False)
    except DuplicateKeyError as exc:
        raise APIError("EMAIL_TAKEN", "An account with this email already exists.", status_code=status.HTTP_409_CONFLICT) from exc

    _set_session_cookie(response, user_doc)
    await record_audit(user_id=user_doc["id"], action="signup", ip=request.client.host if request.client else None)
    return {"user": to_public_user(user_doc)}


@router.post("/login", dependencies=[Depends(require_csrf)])
@limiter.limit("5/minute")
async def login(request: Request, response: Response, body: LoginBody) -> dict[str, Any]:
    email_str = str(body.email).strip().lower()
    client_ip = request.client.host if request.client else None

    if await is_locked_out(email_str):
        raise APIError(
            "ACCOUNT_LOCKED",
            "Too many failed login attempts. Try again in 15 minutes.",
            status_code=status.HTTP_423_LOCKED,
        )

    user_doc = await get_user_by_email(email_str)
    if not user_doc or not verify_password(body.password, user_doc["password_hash"]):
        failures = await record_failed_attempt(email_str)
        await record_audit(user_id=user_doc["id"] if user_doc else None, action="login_failed", ip=client_ip)
        if failures >= 5:
            raise APIError(
                "ACCOUNT_LOCKED",
                "Too many failed login attempts. Try again in 15 minutes.",
                status_code=status.HTTP_423_LOCKED,
            )
        raise APIError(
            "UNAUTHENTICATED",
            "Email or password is incorrect.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    await clear_failed_attempts(email_str)
    _set_session_cookie(response, user_doc)
    await record_audit(user_id=user_doc["id"], action="login_success", ip=client_ip)
    return {"user": to_public_user(user_doc)}


@router.post("/demo", dependencies=[Depends(require_csrf)])
@limiter.limit("5/minute")
async def login_demo(request: Request, response: Response) -> dict[str, Any]:
    user_doc = await get_or_create_demo_user()
    _set_session_cookie(response, user_doc)
    await record_audit(user_id=user_doc["id"], action="login_demo", ip=request.client.host if request.client else None)
    return {"user": to_public_user(user_doc)}


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_csrf)])
async def logout(
    request: Request,
    response: Response,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    await increment_token_version(current_user["id"])
    response.delete_cookie("savi_session", path="/")
    await record_audit(user_id=current_user["id"], action="logout", ip=request.client.host if request.client else None)


@router.get("/me")
async def me(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": current_user}


@router.get("/session")
async def optional_session(request: Request) -> dict[str, Any]:
    """Anonymous-safe bootstrap; the protected /me contract remains unchanged."""
    try:
        return {"user": await get_current_user(request)}
    except APIError as exc:
        if exc.status_code == 401:
            return {"user": None}
        raise
