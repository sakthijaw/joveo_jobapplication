"""Create MongoDB collections and indexes idempotently at startup."""

from __future__ import annotations

from pymongo import ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from savi.config import get_settings
from savi.logging import get_logger

log = get_logger(__name__)


async def ensure_indexes(db: AsyncDatabase) -> None:
    """Create all required indexes for SaVi Scout collections."""
    settings = get_settings()

    # users
    await db["users"].create_index([("email", ASCENDING)], unique=True, name="uq_users_email")

    # login_attempts (1 day TTL)
    await db["login_attempts"].create_index([("email", ASCENDING), ("ts", ASCENDING)], name="ix_login_attempts_email_ts")
    await db["login_attempts"].create_index([("ts", ASCENDING)], expireAfterSeconds=86400, name="ttl_login_attempts_1d")

    # runs
    await db["runs"].create_index([("run_id", ASCENDING)], unique=True, name="uq_runs_run_id")
    await db["runs"].create_index([("user_id", ASCENDING), ("created_at", DESCENDING)], name="ix_runs_user_created")

    # run_events (30 days TTL)
    await db["run_events"].create_index([("run_id", ASCENDING), ("seq", ASCENDING)], unique=True, name="uq_run_events_run_seq")
    await db["run_events"].create_index([("ts_dt", ASCENDING)], expireAfterSeconds=30 * 86400, name="ttl_run_events_30d")

    # briefs
    await db["briefs"].create_index([("run_id", ASCENDING)], unique=True, name="uq_briefs_run_id")
    await db["briefs"].create_index([("brief_id", ASCENDING)], unique=True, name="uq_briefs_brief_id")

    # postings_cache (TTL per ADZUNA_CACHE_TTL_DAYS)
    await db["postings_cache"].create_index([("key", ASCENDING)], unique=True, name="uq_postings_cache_key")
    await db["postings_cache"].create_index(
        [("fetched_at", ASCENDING)],
        expireAfterSeconds=settings.ADZUNA_CACHE_TTL_DAYS * 86400,
        name="ttl_postings_cache",
    )

    # api_ledger
    await db["api_ledger"].create_index([("provider", ASCENDING), ("ts", ASCENDING)], name="ix_api_ledger_provider_ts")

    # audit_log
    await db["audit_log"].create_index([("user_id", ASCENDING), ("ts", ASCENDING)], name="ix_audit_log_user_ts")

    log.info("mongo_indexes_ensured", db=db.name)
