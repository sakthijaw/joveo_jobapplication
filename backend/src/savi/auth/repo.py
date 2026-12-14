"""MongoDB repository for `users`."""

from __future__ import annotations

import secrets
import uuid
from datetime import UTC, datetime
from typing import Any

from pymongo.errors import DuplicateKeyError

from savi.auth.passwords import hash_password
from savi.config import get_settings
from savi.db.mongo import get_async_db


def to_public_user(doc: dict[str, Any]) -> dict[str, Any]:
    """Map internal user document to contract `User` shape."""
    return {
        "id": str(doc["id"]),
        "name": str(doc["name"]),
        "email": str(doc["email"]),
        "is_demo": bool(doc.get("is_demo", False)),
        "created_at": str(doc["created_at"]),
    }


async def get_user_by_email(email: str) -> dict[str, Any] | None:
    db = get_async_db()
    return await db["users"].find_one({"email": email.strip().lower()}, {"_id": 0})


async def get_user_by_id(user_id: str) -> dict[str, Any] | None:
    db = get_async_db()
    return await db["users"].find_one({"id": user_id}, {"_id": 0})


async def create_user(name: str, email: str, password: str, is_demo: bool = False) -> dict[str, Any]:
    """Create a new user document; raises DuplicateKeyError if email already exists."""
    db = get_async_db()
    doc = {
        "id": f"u_{uuid.uuid4().hex[:12]}",
        "name": name.strip(),
        "email": email.strip().lower(),
        "password_hash": hash_password(password),
        "is_demo": is_demo,
        "token_version": 1,
        "created_at": datetime.now(UTC).isoformat(),
    }
    await db["users"].insert_one(doc)
    return doc


async def get_or_create_demo_user() -> dict[str, Any]:
    """Return shared demo guest account, creating it with a random password if absent."""
    settings = get_settings()
    demo_email = settings.DEMO_USER_EMAIL.strip().lower()
    existing = await get_user_by_email(demo_email)
    if existing is not None:
        return existing
    random_pw = f"Demo{secrets.token_urlsafe(24)}9"
    try:
        return await create_user("Demo Guest", demo_email, random_pw, is_demo=True)
    except DuplicateKeyError:
        found = await get_user_by_email(demo_email)
        assert found is not None
        return found


async def increment_token_version(user_id: str) -> None:
    """Invalidate existing JWTs for `user_id` on logout/password change."""
    db = get_async_db()
    await db["users"].update_one({"id": user_id}, {"$inc": {"token_version": 1}})
