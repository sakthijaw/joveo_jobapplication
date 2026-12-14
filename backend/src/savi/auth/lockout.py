"""Login brute-force lockout tracking in MongoDB (`login_attempts`)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from savi.db.mongo import get_async_db

MAX_FAILED_ATTEMPTS = 5
WINDOW_MINUTES = 15


async def is_locked_out(email: str) -> bool:
    """Return True if `email` has >= 5 failed login attempts within the last 15 minutes."""
    db = get_async_db()
    cutoff = datetime.now(UTC) - timedelta(minutes=WINDOW_MINUTES)
    count = await db["login_attempts"].count_documents(
        {"email": email.strip().lower(), "ts": {"$gte": cutoff}}
    )
    return count >= MAX_FAILED_ATTEMPTS


async def record_failed_attempt(email: str) -> int:
    """Insert a failed login attempt timestamp and return the active window failure count."""
    db = get_async_db()
    norm_email = email.strip().lower()
    now = datetime.now(UTC)
    await db["login_attempts"].insert_one({"email": norm_email, "ts": now})
    cutoff = now - timedelta(minutes=WINDOW_MINUTES)
    return await db["login_attempts"].count_documents({"email": norm_email, "ts": {"$gte": cutoff}})


async def clear_failed_attempts(email: str) -> None:
    """Clear login failure records after successful authentication."""
    db = get_async_db()
    await db["login_attempts"].delete_many({"email": email.strip().lower()})
