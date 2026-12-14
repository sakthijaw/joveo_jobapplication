"""System health, Adzuna budget ledger, and NIM model status endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from savi import __version__
from savi.db.mongo import ping_mongo
from savi.llm.models import get_model_info
from savi.tools.budget import get_budget_status

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health")
async def health() -> dict[str, str]:
    db_ok = await ping_mongo()
    return {
        "status": "ok" if db_ok else "degraded",
        "db": "ok" if db_ok else "error",
        "version": __version__,
    }


@router.get("/system/budget")
async def system_budget() -> dict[str, Any]:
    return await get_budget_status()


@router.get("/system/models")
async def system_models() -> dict[str, str | None]:
    return get_model_info()
