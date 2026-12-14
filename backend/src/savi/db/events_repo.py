"""MongoDB repository for persisted SSE `run_events`."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from pymongo import ASCENDING

from savi.db.mongo import get_async_db


async def append_run_event(run_id: str, seq: int, envelope: dict[str, Any]) -> None:
    """Persist an Envelope event for replay on SSE reconnect/refresh."""
    await get_async_db()["run_events"].insert_one(
        {
            "run_id": run_id,
            "seq": seq,
            "envelope": envelope,
            "ts_dt": datetime.now(UTC),
        }
    )


async def list_events_after(run_id: str, after_seq: int = 0) -> list[dict[str, Any]]:
    """Return all persisted envelopes for `run_id` with `seq > after_seq`."""
    docs = (
        await get_async_db()["run_events"]
        .find({"run_id": run_id, "seq": {"$gt": after_seq}}, {"_id": 0, "envelope": 1})
        .sort("seq", ASCENDING)
        .to_list(length=2000)
    )
    return [d["envelope"] for d in docs]


async def get_last_seq(run_id: str) -> int:
    """Return highest recorded `seq` for `run_id`, or 0 if none."""
    doc = await get_async_db()["run_events"].find_one(
        {"run_id": run_id},
        {"_id": 0, "seq": 1},
        sort=[("seq", -1)],
    )
    return int(doc["seq"]) if doc else 0
