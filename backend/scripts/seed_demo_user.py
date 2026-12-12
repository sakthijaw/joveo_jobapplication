"""Seed the shared demo guest user in MongoDB (password never printed)."""

from __future__ import annotations

import asyncio

from savi.auth.repo import get_or_create_demo_user
from savi.db.indexes import ensure_indexes
from savi.db.mongo import close_mongo, get_async_db


async def main() -> None:
    await ensure_indexes(get_async_db())
    user = await get_or_create_demo_user()
    print(f"Demo user ready: id={user['id']} email={user['email']} is_demo={user['is_demo']}")
    await close_mongo()


if __name__ == "__main__":
    asyncio.run(main())
