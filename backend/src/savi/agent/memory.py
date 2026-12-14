"""Long-term user memory helpers backed by LangGraph Store (`MongoDBStore`)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from langgraph.store.base import BaseStore

from savi.logging import get_logger

log = get_logger(__name__)

PREFS_KEY = "profile"


def prefs_namespace(user_id: str) -> tuple[str, str, str]:
    """Per-user isolated Store namespace."""
    return ("users", user_id, "preferences")


def default_preferences() -> dict[str, Any]:
    """Return an empty Preferences object matching `02_API_CONTRACT.md` §4."""
    return {
        "currency": None,
        "default_country": None,
        "default_seniority": "any",
        "default_work_mode": "any",
        "role_aliases": {},
        "location_aliases": {},
        "updated_at": None,
    }


async def load_preferences(store: BaseStore | None, user_id: str) -> dict[str, Any]:
    """Load user preferences from Store (async)."""
    base = default_preferences()
    if store is None or not user_id:
        return base
    try:
        item = await store.aget(prefs_namespace(user_id), PREFS_KEY)
        if item and isinstance(item.value, dict):
            return {
                "currency": item.value.get("currency"),
                "default_country": item.value.get("default_country"),
                "default_seniority": item.value.get("default_seniority", "any"),
                "default_work_mode": item.value.get("default_work_mode", "any"),
                "role_aliases": dict(item.value.get("role_aliases") or {}),
                "location_aliases": dict(item.value.get("location_aliases") or {}),
                "updated_at": item.value.get("updated_at"),
            }
    except Exception as exc:
        log.warning("store_load_prefs_failed", user_id=user_id, error=str(exc))
    return base


async def save_preferences(
    store: BaseStore | None,
    user_id: str,
    updates: dict[str, Any],
    *,
    replace_aliases: bool = False,
) -> dict[str, Any]:
    """Merge and persist user preferences into Store."""
    current = await load_preferences(store, user_id)
    if "currency" in updates:
        current["currency"] = updates["currency"]
    if "default_country" in updates:
        current["default_country"] = updates["default_country"]
    for key in ("default_seniority", "default_work_mode"):
        if key in updates:
            current[key] = updates[key]
    if "role_aliases" in updates and isinstance(updates["role_aliases"], dict):
        merged_roles = {} if replace_aliases else dict(current["role_aliases"])
        for k, v in updates["role_aliases"].items():
            merged_roles[str(k).strip().lower()] = str(v).strip()
        current["role_aliases"] = merged_roles
    if "location_aliases" in updates and isinstance(updates["location_aliases"], dict):
        merged_locs = {} if replace_aliases else dict(current["location_aliases"])
        for k, v in updates["location_aliases"].items():
            merged_locs[str(k).strip().lower()] = str(v).strip()
        current["location_aliases"] = merged_locs

    current["updated_at"] = datetime.now(UTC).isoformat()
    if store is not None and user_id:
        await store.aput(prefs_namespace(user_id), PREFS_KEY, current)
    return current


async def clear_preferences(store: BaseStore | None, user_id: str) -> None:
    """Delete all stored preferences for a user."""
    if store is None or not user_id:
        return
    try:
        await store.adelete(prefs_namespace(user_id), PREFS_KEY)
    except Exception as exc:
        log.warning("store_clear_prefs_failed", user_id=user_id, error=str(exc))
        raise
