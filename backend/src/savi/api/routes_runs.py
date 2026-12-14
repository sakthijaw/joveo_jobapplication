"""Run lifecycle, SSE streaming, and interrupt resume endpoints (`/api/runs/*`)."""

from __future__ import annotations

import re
from typing import Any, Literal

from fastapi import APIRouter, Depends, Header, Query, Request, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sse_starlette.sse import EventSourceResponse

from savi.agent.runner import run_manager
from savi.api.deps import get_current_user, get_owned_run, require_csrf
from savi.api.errors import APIError
from savi.api.security import limiter
from savi.api.sse import stream_run_events
from savi.auth.tokens import decode_session_token
from savi.config import get_settings
from savi.db.audit_repo import record_audit
from savi.db.runs_repo import count_user_runs_today, list_user_runs, to_run_summary

router = APIRouter(prefix="/api/runs", tags=["runs"])

_ALLOWED_TEXT_RE = re.compile(r"^[A-Za-z0-9\s,.\-/&()+#'']+$")


def _user_rate_key(request: Request) -> str:
    claims = decode_session_token(request.cookies.get("savi_session", ""))
    if claims:
        return f"user:{claims['sub']}"
    return request.client.host if request.client else "anon"


class HiringRequestInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: str = Field(min_length=2, max_length=80)
    location: str = Field(min_length=2, max_length=80)
    seniority: Literal["intern", "junior", "mid", "senior", "lead", "any"] = "any"
    work_mode: Literal["onsite", "hybrid", "remote", "any"] = "any"
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    notes: str | None = Field(default=None, max_length=300)

    @field_validator("role", "location")
    @classmethod
    def _validate_allowed_chars(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2 or len(cleaned) > 80:
            raise ValueError("Must be between 2 and 80 characters.")
        if not _ALLOWED_TEXT_RE.match(cleaned):
            raise ValueError("Contains disallowed characters.")
        return cleaned

    @field_validator("currency")
    @classmethod
    def _validate_currency(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().upper()
        if not cleaned.isalpha() or len(cleaned) != 3:
            raise ValueError("Currency must be a 3-letter ISO-4217 code.")
        return cleaned


class CreateRunBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request: HiringRequestInput


class ClarifyAnswerItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question_id: str = Field(min_length=1, max_length=32)
    answer: str = Field(max_length=120)


class ResumeClarifyBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["clarify"]
    answers: list[ClarifyAnswerItem] = Field(min_length=1, max_length=5)


class ResumePlanBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["plan"]
    action: Literal["approve", "edit"]
    plan: dict[str, Any] | None = None


@router.post("", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(require_csrf)])
@limiter.limit("5/hour", key_func=_user_rate_key)
async def create_run(
    request: Request,
    body: CreateRunBody,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, str]:
    settings = get_settings()
    mode_override: str | None = None

    if current_user.get("is_demo"):
        used_today = await count_user_runs_today(current_user["id"])
        if used_today >= settings.DEMO_MAX_RUNS_PER_DAY:
            raise APIError(
                "RATE_LIMITED",
                "Demo account daily run limit reached. Sign up for your own account to continue.",
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        # Demo users are forced to cache/fixtures mode so live Adzuna budget is protected
        mode_override = "cache_only" if settings.ADZUNA_MODE == "live" else settings.ADZUNA_MODE

    doc = await run_manager.start_run(
        user_id=current_user["id"],
        request_input=body.request.model_dump(),
        adzuna_mode_override=mode_override,
    )
    await record_audit(
        user_id=current_user["id"],
        action="run_start",
        ip=request.client.host if request.client else None,
        details={"run_id": doc["run_id"]},
    )
    return {"run_id": doc["run_id"], "status": "running"}


@router.get("")
async def list_runs(
    limit: int = Query(default=20, ge=1, le=50),
    cursor: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    items, next_cursor = await list_user_runs(current_user["id"], limit=limit, cursor=cursor)
    return {"items": items, "next_cursor": next_cursor}


@router.get("/{run_id}")
async def get_run(run_doc: dict[str, Any] = Depends(get_owned_run)) -> dict[str, Any]:
    return to_run_summary(run_doc)


@router.get("/{run_id}/events")
async def stream_events(
    request: Request,
    run_doc: dict[str, Any] = Depends(get_owned_run),
    after: int = Query(default=0, ge=0),
    last_event_id: str | None = Header(default=None, alias="Last-Event-ID"),
) -> EventSourceResponse:
    after_seq = after
    if last_event_id and last_event_id.isdigit():
        after_seq = max(after_seq, int(last_event_id))
    return EventSourceResponse(
        stream_run_events(run_id=run_doc["run_id"], request=request, after_seq=after_seq),
        media_type="text/event-stream",
    )


@router.post("/{run_id}/resume", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(require_csrf)])
@limiter.limit("30/hour", key_func=_user_rate_key)
async def resume_run(
    request: Request,
    body: ResumeClarifyBody | ResumePlanBody,
    run_doc: dict[str, Any] = Depends(get_owned_run),
) -> dict[str, str]:
    if run_doc.get("status") != "paused" or not run_doc.get("pending_interrupt"):
        raise APIError(
            "RUN_NOT_PAUSED",
            "This run is not currently paused waiting for input.",
            status_code=status.HTTP_409_CONFLICT,
        )

    pending_kind = (run_doc.get("pending_interrupt") or {}).get("kind")
    if pending_kind != body.kind:
        raise APIError(
            "VALIDATION_ERROR",
            f"Run is paused for '{pending_kind}', not '{body.kind}'.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        )

    await run_manager.resume_run(run_doc=run_doc, resume_payload=body.model_dump())
    await record_audit(
        user_id=run_doc["user_id"],
        action="run_resume",
        ip=request.client.host if request.client else None,
        details={"run_id": run_doc["run_id"], "kind": body.kind},
    )
    return {"status": "running"}


@router.post("/{run_id}/cancel", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(require_csrf)])
async def cancel_run(
    request: Request,
    run_doc: dict[str, Any] = Depends(get_owned_run),
) -> dict[str, str]:
    await run_manager.cancel_run(run_doc["run_id"])
    await record_audit(
        user_id=run_doc["user_id"],
        action="run_cancel",
        ip=request.client.host if request.client else None,
        details={"run_id": run_doc["run_id"]},
    )
    return {"status": "cancelled"}
