"""Persistent Adzuna live-call budget ledger backed by MongoDB."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from pymongo import ReturnDocument

from savi.config import get_settings
from savi.db.mongo import get_async_db
from savi.logging import get_logger

log = get_logger(__name__)

PROVIDER = "adzuna"


async def get_budget_status(mode_override: str | None = None) -> dict[str, Any]:
    """Return current Adzuna budget ledger status matching `/api/system/budget`."""
    settings = get_settings()
    db = get_async_db()
    used = await db["api_ledger"].count_documents({"provider": PROVIDER})
    limit = settings.ADZUNA_CALL_BUDGET
    remaining = max(0, limit - used)
    return {
        "adzuna_mode": mode_override or settings.ADZUNA_MODE,
        "calls_used": used,
        "calls_limit": limit,
        "calls_remaining": remaining,
    }


async def _sync_counter_floor(db: Any, used_in_ledger: int) -> None:
    """Ensure the atomic counter document exists and is at least `used_in_ledger`."""
    await db["api_budget_counters"].update_one(
        {"_id": PROVIDER},
        {"$setOnInsert": {"used": used_in_ledger}},
        upsert=True,
    )
    await db["api_budget_counters"].update_one(
        {"_id": PROVIDER, "used": {"$lt": used_in_ledger}},
        {"$set": {"used": used_in_ledger}},
    )


async def reserve_live_call() -> tuple[bool, int, int]:
    """Atomically reserve one live Adzuna call slot.

    Returns `(allowed, used_after, limit)`.
    """
    settings = get_settings()
    limit = settings.ADZUNA_CALL_BUDGET
    db = get_async_db()
    ledger_count = await db["api_ledger"].count_documents({"provider": PROVIDER})
    await _sync_counter_floor(db, ledger_count)

    doc = await db["api_budget_counters"].find_one_and_update(
        {"_id": PROVIDER, "used": {"$lt": limit}},
        {"$inc": {"used": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if doc is None:
        return False, max(ledger_count, limit), limit
    return True, int(doc["used"]), limit


async def release_live_reservation() -> None:
    """Release a slot only when a network error occurred before reaching Adzuna."""
    db = get_async_db()
    await db["api_budget_counters"].update_one(
        {"_id": PROVIDER, "used": {"$gt": 0}},
        {"$inc": {"used": -1}},
    )


async def record_live_call(query_key: str, status_code: int, run_id: str | None) -> None:
    """Append an immutable entry to `api_ledger`."""
    db = get_async_db()
    await db["api_ledger"].insert_one(
        {
            "provider": PROVIDER,
            "ts": datetime.now(UTC),
            "query_key": query_key,
            "status_code": status_code,
            "run_id": run_id or "cli",
        }
    )
    log.info("adzuna_live_call_recorded", query_key=query_key[:12], status_code=status_code, run_id=run_id)
