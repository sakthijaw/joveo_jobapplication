"""MongoDB-backed cache for Adzuna search responses."""

from __future__ import annotations

import hashlib
import re
from datetime import UTC, datetime
from typing import Any

from savi.db.mongo import get_async_db

_WS_RE = re.compile(r"\s+")


def normalise_query_part(text: str) -> str:
    """Lowercase and collapse internal whitespace for deterministic cache keys."""
    return _WS_RE.sub(" ", text.strip().lower())


def make_query_key(
    country: str,
    what: str,
    where: str,
    max_days_old: int,
    page: int,
    results_per_page: int,
) -> str:
    """Compute SHA-256 cache key per spec §3.3."""
    raw = "|".join(
        [
            normalise_query_part(country),
            normalise_query_part(what),
            normalise_query_part(where),
            str(max_days_old),
            str(page),
            str(results_per_page),
        ]
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


async def get_cached_response(query_key: str) -> dict[str, Any] | None:
    """Fetch a cached Adzuna JSON response from `postings_cache` if present."""
    db = get_async_db()
    doc = await db["postings_cache"].find_one({"key": query_key}, {"_id": 0, "response": 1, "fetched_at": 1})
    if not doc:
        return None
    resp = doc.get("response")
    if isinstance(resp, dict):
        fetched_at = doc.get("fetched_at")
        if isinstance(fetched_at, datetime):
            resp = {**resp, "_cached_at": fetched_at.isoformat()}
        return resp
    return None


async def put_cached_response(query_key: str, response: dict[str, Any]) -> None:
    """Store or refresh an Adzuna JSON response in `postings_cache`."""
    db = get_async_db()
    await db["postings_cache"].update_one(
        {"key": query_key},
        {
            "$set": {
                "key": query_key,
                "response": response,
                "fetched_at": datetime.now(UTC),
            }
        },
        upsert=True,
    )
