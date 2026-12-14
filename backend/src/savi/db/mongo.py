"""MongoDB Atlas client, database accessor, and health checks."""

from __future__ import annotations

from pymongo import AsyncMongoClient, MongoClient
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.database import Database

from savi.config import get_settings
from savi.logging import get_logger

log = get_logger(__name__)

_sync_client: MongoClient | None = None
_async_client: AsyncMongoClient | None = None


def get_sync_client() -> MongoClient:
    """Return a shared PyMongo sync client."""
    global _sync_client
    if _sync_client is None:
        settings = get_settings()
        _sync_client = MongoClient(
            settings.MONGODB_URI.get_secret_value(),
            serverSelectionTimeoutMS=10_000,
            connectTimeoutMS=10_000,
        )
    return _sync_client


def get_sync_db() -> Database:
    """Return the configured sync PyMongo Database."""
    return get_sync_client()[get_settings().MONGODB_DB]


def get_async_client() -> AsyncMongoClient:
    """Return a shared PyMongo native AsyncMongoClient."""
    global _async_client
    if _async_client is None:
        settings = get_settings()
        _async_client = AsyncMongoClient(
            settings.MONGODB_URI.get_secret_value(),
            serverSelectionTimeoutMS=10_000,
            connectTimeoutMS=10_000,
        )
    return _async_client


def get_async_db() -> AsyncDatabase:
    """Return the configured async PyMongo Database."""
    return get_async_client()[get_settings().MONGODB_DB]


async def ping_mongo() -> bool:
    """Ping MongoDB Atlas and return True if healthy."""
    try:
        client = get_async_client()
        await client.admin.command("ping")
        return True
    except Exception as exc:
        log.warning("mongo_ping_failed", error=str(exc))
        return False


async def close_mongo() -> None:
    """Close shared MongoDB clients."""
    global _sync_client, _async_client
    if _async_client is not None:
        await _async_client.close()
        _async_client = None
    if _sync_client is not None:
        _sync_client.close()
        _sync_client = None
