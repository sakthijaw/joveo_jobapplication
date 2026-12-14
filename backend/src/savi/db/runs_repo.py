"""MongoDB repository for `runs`."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from pymongo import DESCENDING

from savi.db.mongo import get_async_db


def to_run_summary(doc: dict[str, Any]) -> dict[str, Any]:
    """Project internal run document to contract `RunSummary`."""
    return {
        "run_id": doc["run_id"],
        "status": doc["status"],
        "request": doc["request"],
        "pending_interrupt": doc.get("pending_interrupt"),
        "current_node": doc.get("current_node"),
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
        "outlook": doc.get("outlook"),
        "brief_id": doc.get("brief_id"),
    }


async def create_run_doc(
    *,
    run_id: str,
    user_id: str,
    thread_id: str,
    request_input: dict[str, Any],
) -> dict[str, Any]:
    now = datetime.now(UTC).isoformat()
    doc = {
        "run_id": run_id,
        "user_id": user_id,
        "thread_id": thread_id,
        "status": "running",
        "request": request_input,
        "pending_interrupt": None,
        "current_node": None,
        "created_at": now,
        "updated_at": now,
        "outlook": None,
        "brief_id": None,
    }
    await get_async_db()["runs"].insert_one(doc)
    return doc


async def get_run_doc(run_id: str) -> dict[str, Any] | None:
    return await get_async_db()["runs"].find_one({"run_id": run_id}, {"_id": 0})


async def update_run_doc(run_id: str, updates: dict[str, Any]) -> None:
    payload = {**updates, "updated_at": datetime.now(UTC).isoformat()}
    await get_async_db()["runs"].update_one({"run_id": run_id}, {"$set": payload})


async def list_user_runs(user_id: str, limit: int = 20, cursor: str | None = None) -> tuple[list[dict[str, Any]], str | None]:
    query: dict[str, Any] = {"user_id": user_id}
    if cursor:
        query["created_at"] = {"$lt": cursor}
    docs = (
        await get_async_db()["runs"]
        .find(query, {"_id": 0})
        .sort("created_at", DESCENDING)
        .limit(limit + 1)
        .to_list(length=limit + 1)
    )
    next_cursor = None
    if len(docs) > limit:
        docs = docs[:limit]
        next_cursor = docs[-1]["created_at"]
    return [to_run_summary(d) for d in docs], next_cursor


async def count_user_runs_today(user_id: str) -> int:
    day_prefix = datetime.now(UTC).date().isoformat()
    return await get_async_db()["runs"].count_documents(
        {"user_id": user_id, "created_at": {"$regex": f"^{day_prefix}"}}
    )
