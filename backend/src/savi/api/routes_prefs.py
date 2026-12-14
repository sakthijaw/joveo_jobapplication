"""Long-term user preferences (LangGraph Store memory) endpoints (`/api/me/preferences`)."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel, ConfigDict, Field

from savi.agent.memory import clear_preferences, load_preferences, save_preferences
from savi.agent.runner import run_manager
from savi.api.deps import get_current_user, require_csrf
from savi.db.audit_repo import record_audit

router = APIRouter(prefix="/api/me", tags=["preferences"])


class PreferencesPatchBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    currency: str | None = Field(default=None, min_length=3, max_length=3)
    default_country: str | None = Field(default=None, min_length=2, max_length=2)
    default_seniority: Literal["intern", "junior", "mid", "senior", "lead", "any"] = "any"
    default_work_mode: Literal["onsite", "hybrid", "remote", "any"] = "any"
    role_aliases: dict[Annotated[str, Field(min_length=1, max_length=80)], Annotated[str, Field(max_length=120)]] | None = Field(default=None, max_length=100)
    location_aliases: dict[Annotated[str, Field(min_length=1, max_length=80)], Annotated[str, Field(max_length=120)]] | None = Field(default=None, max_length=100)


def _get_store() -> Any:
    return getattr(run_manager.get_graph(), "store", None)


@router.get("/preferences")
async def get_preferences(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return await load_preferences(_get_store(), current_user["id"])


@router.put("/preferences", dependencies=[Depends(require_csrf)])
async def update_preferences(
    body: PreferencesPatchBody,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    updates = body.model_dump(exclude_unset=True)
    if updates.get("currency"):
        updates["currency"] = updates["currency"].upper()
    if updates.get("default_country"):
        updates["default_country"] = updates["default_country"].lower()
    return await save_preferences(_get_store(), current_user["id"], updates, replace_aliases=True)


@router.delete("/preferences", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_csrf)])
async def delete_preferences(
    request: Request,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    await clear_preferences(_get_store(), current_user["id"])
    await record_audit(
        user_id=current_user["id"],
        action="preferences_clear",
        ip=request.client.host if request.client else None,
    )
