"""Security headers middleware, CSRF double-submit verification, and rate limiter."""

from __future__ import annotations

import hmac
from collections.abc import Awaitable, Callable

from fastapi import Request, Response, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.middleware.base import BaseHTTPMiddleware

from savi.api.errors import APIError
from savi.config import get_settings

limiter = Limiter(key_func=get_remote_address, default_limits=["120/minute"])


def _csp_header() -> str:
    return (
        "default-src 'self'; "
        "img-src 'self' data: blob:; "
        "style-src 'self' 'unsafe-inline' https://api.fontshare.com https://fonts.googleapis.com; "
        "font-src 'self' https://cdn.fontshare.com https://fonts.gstatic.com; "
        "connect-src 'self'; "
        "script-src 'self'"
    )


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach strict transport, framing, content-type, referrer, permissions, and CSP headers."""

    async def dispatch(self, request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
        response = await call_next(request)
        settings = get_settings()
        if settings.APP_ENV == "production":
            response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["Content-Security-Policy"] = _csp_header()
        return response


def verify_csrf(request: Request) -> None:
    """Validate double-submit CSRF cookie vs `X-CSRF-Token` header in constant time."""
    cookie_token = request.cookies.get("savi_csrf")
    header_token = request.headers.get("X-CSRF-Token")
    if not cookie_token or not header_token:
        raise APIError("FORBIDDEN", "Missing CSRF token.", status_code=status.HTTP_403_FORBIDDEN)
    if not hmac.compare_digest(cookie_token, header_token):
        raise APIError("FORBIDDEN", "Invalid CSRF token.", status_code=status.HTTP_403_FORBIDDEN)
