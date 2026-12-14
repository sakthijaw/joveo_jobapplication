"""MongoDB repository for generated `briefs` and evidence posting snapshots."""

from __future__ import annotations

from typing import Any

from savi.db.mongo import get_async_db


async def save_brief_doc(
    *,
    brief_id: str,
    run_id: str,
    user_id: str,
    brief: dict[str, Any],
    markdown: str,
    evidence_postings: dict[str, dict[str, Any]] | None = None,
) -> None:
    await get_async_db()["briefs"].update_one(
        {"run_id": run_id},
        {
            "$set": {
                "brief_id": brief_id,
                "run_id": run_id,
                "user_id": user_id,
                "brief": brief,
                "markdown": markdown,
                "evidence_postings": evidence_postings or {},
            }
        },
        upsert=True,
    )


async def get_brief_doc(run_id: str) -> dict[str, Any] | None:
    return await get_async_db()["briefs"].find_one({"run_id": run_id}, {"_id": 0})
