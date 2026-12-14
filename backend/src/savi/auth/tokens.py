"""JWT HS256 session tokens and CSRF token generation."""

from __future__ import annotations

import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt

from savi.config import get_settings


def create_session_token(user_id: str, token_version: int) -> str:
    """Create a signed HS256 JWT containing `sub`, `iat`, `exp`, `jti`, and `tv`."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": user_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=settings.JWT_TTL_HOURS)).timestamp()),
        "jti": uuid.uuid4().hex,
        "tv": token_version,
    }
    return jwt.encode(payload, settings.JWT_SECRET.get_secret_value(), algorithm="HS256")


def decode_session_token(token: str) -> dict[str, Any] | None:
    """Decode and validate an HS256 JWT; return claims dict or None on failure."""
    settings = get_settings()
    try:
        claims = jwt.decode(
            token,
            settings.JWT_SECRET.get_secret_value(),
            algorithms=["HS256"],
            options={"require": ["sub", "iat", "exp", "jti", "tv"]},
        )
        return dict(claims)
    except jwt.PyJWTError:
        return None


def generate_csrf_token() -> str:
    """Generate a cryptographically random CSRF token."""
    return secrets.token_urlsafe(32)
