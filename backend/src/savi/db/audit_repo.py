"""Audit logging repository (`audit_log`)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from savi.db.mongo import get_async_db
from savi.logging import hash_pii


async def record_audit(
    *,
    user_id: str | None,
    action: str,
    ip: str | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    """Write a security audit record with hashed client IP."""
    db = get_async_db()
    await db["audit_log"].insert_one(
        {
            "user_id": user_id or "anonymous",
            "action": action,
            "ts": datetime.now(UTC).isoformat(),
            "ip_hash": hash_pii(ip or "unknown"),
            "details": details or {},
        }
    )
