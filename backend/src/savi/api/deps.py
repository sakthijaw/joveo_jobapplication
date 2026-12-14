"""FastAPI dependencies: session auth, CSRF enforcement, and run ownership checks."""

from __future__ import annotations

from typing import Any

from fastapi import Depends, Request, status

from savi.api.errors import APIError
from savi.api.security import verify_csrf
from savi.auth.repo import get_user_by_id, to_public_user
from savi.auth.tokens import decode_session_token
from savi.db.runs_repo import get_run_doc


async def get_current_user(request: Request) -> dict[str, Any]:
    """Authenticate `savi_session` JWT cookie and verify user & token_version."""
    token = request.cookies.get("savi_session")
    if not token:
        raise APIError("UNAUTHENTICATED", "Authentication required.", status_code=status.HTTP_401_UNAUTHORIZED)
    claims = decode_session_token(token)
    if not claims:
        raise APIError("UNAUTHENTICATED", "Session expired or invalid.", status_code=status.HTTP_401_UNAUTHORIZED)

    user_doc = await get_user_by_id(str(claims["sub"]))
    if not user_doc or int(user_doc.get("token_version", 1)) != int(claims.get("tv", -1)):
        raise APIError("UNAUTHENTICATED", "Session is no longer valid.", status_code=status.HTTP_401_UNAUTHORIZED)

    return to_public_user(user_doc)


def require_csrf(request: Request) -> None:
    """FastAPI dependency enforcing double-submit CSRF validation."""
    verify_csrf(request)


async def get_owned_run(
    run_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Load run document and enforce `run.user_id == current_user.id`."""
    run_doc = await get_run_doc(run_id)
    if run_doc is None:
        raise APIError("RUN_NOT_FOUND", f"Run '{run_id}' not found.", status_code=status.HTTP_404_NOT_FOUND)
    if run_doc["user_id"] != current_user["id"]:
        raise APIError("FORBIDDEN", "You do not have access to this run.", status_code=status.HTTP_403_FORBIDDEN)
    return run_doc
