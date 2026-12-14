"""Node 1: `intake` — structured request parsing + Store memory recall."""

from __future__ import annotations

import json
import time
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langgraph.config import get_store
from langgraph.store.base import BaseStore
from pydantic import BaseModel, Field

from savi.agent.events import emit, emit_node_completed, emit_node_started
from savi.agent.memory import load_preferences
from savi.agent.nodes.helpers import (
    COUNTRY_NAMES,
    REGION_LOCATIONS,
    infer_country,
    load_prompt,
    resolve_currency,
)
from savi.agent.state import HiringRequest, SaviState
from savi.config import SUPPORTED_ADZUNA_COUNTRIES
from savi.llm.structured import invoke_structured
from savi.logging import get_logger

log = get_logger(__name__)


class _IntakeLLMOutput(BaseModel):
    role: str
    role_confidence: float = Field(ge=0.0, le=1.0)
    location: str
    location_level: str = "city"
    country: str | None = None


def _fallback_parse(request_input: dict[str, Any]) -> _IntakeLLMOutput:
    role_raw = str(request_input.get("role") or "").strip()
    loc_raw = str(request_input.get("location") or "").strip()
    loc_l = loc_raw.lower()
    if loc_l in REGION_LOCATIONS:
        loc_level = "region"
    elif loc_l in {v.lower() for v in COUNTRY_NAMES.values()} or loc_l in {"india", "usa", "us", "uk"}:
        loc_level = "country"
    elif loc_raw:
        loc_level = "city"
    else:
        loc_level = "unknown"

    words = [w for w in role_raw.split() if w]
    conf = 0.45 if len(words) <= 1 else 0.9
    return _IntakeLLMOutput(
        role=role_raw.title() if role_raw else "Role",
        role_confidence=conf,
        location=loc_raw,
        location_level=loc_level,
        country=infer_country(loc_raw),
    )


async def intake_node(
    state: SaviState,
    config: RunnableConfig,
    *,
    store: BaseStore | None = None,
) -> dict[str, Any]:
    """Parse free-text hiring request into `HiringRequest` and recall user memory."""
    t0 = time.perf_counter()
    emit_node_started("intake")

    user_id = state.get("user_id", "cli")
    req_in = state.get("request_input") or {}
    if store is None:
        try:
            store = get_store()
        except Exception:
            store = None
    role_raw = str(req_in.get("role") or "").strip()
    loc_raw = str(req_in.get("location") or "").strip()
    prefs = await load_preferences(store, user_id)

    cfg_overrides = (config.get("configurable") or {}).get("llm_overrides") or {}
    llm_calls = state.get("llm_calls", 0)
    warnings: list[str] = []

    try:
        sys_prompt = load_prompt("intake.md")
        human_payload = json.dumps(
            {
                "role": role_raw,
                "location": loc_raw,
                "seniority": req_in.get("seniority", "any"),
                "work_mode": req_in.get("work_mode", "any"),
                "notes": req_in.get("notes") or "",
            }
        )
        parsed, calls_made, used_fb, fb_reason = await invoke_structured(
            _IntakeLLMOutput,
            [SystemMessage(content=sys_prompt), HumanMessage(content=human_payload)],
            role="main",
            temperature=0.0,
            max_completion_tokens=512,
            llm_calls_so_far=llm_calls,
            llm_override=cfg_overrides.get("main"),
            fallback_override=cfg_overrides.get("fallback"),
        )
        llm_calls += calls_made
        if used_fb and fb_reason:
            emit("fallback_used", "intake", {"model": "fallback", "reason": fb_reason})
    except Exception as exc:
        log.warning("intake_llm_fallback", error=str(exc))
        parsed = _fallback_parse(req_in)
        warnings.append("INTAKE_FALLBACK")

    loc_level = parsed.location_level if parsed.location_level in {"city", "region", "country", "unknown"} else "city"
    if loc_raw.strip().lower() in REGION_LOCATIONS:
        loc_level = "region"

    country = infer_country(loc_raw, parsed.country)
    if country is None and loc_raw.strip().lower() in (prefs.get("location_aliases") or {}):
        aliased_loc = prefs["location_aliases"][loc_raw.strip().lower()]
        country = infer_country(aliased_loc, parsed.country)
    if country not in SUPPORTED_ADZUNA_COUNTRIES:
        country = None

    resolved_role = parsed.role.strip() or role_raw
    role_aliases = prefs.get("role_aliases") or {}
    if role_raw.lower() in role_aliases:
        resolved_role = role_aliases[role_raw.lower()]

    currency = resolve_currency(req_in.get("currency"), prefs, country)
    seniority = req_in.get("seniority") or "any"
    if seniority not in {"intern", "junior", "mid", "senior", "lead", "any"}:
        seniority = "any"
    work_mode = req_in.get("work_mode") or "any"
    if work_mode not in {"onsite", "hybrid", "remote", "any"}:
        work_mode = "any"

    hiring_req = HiringRequest(
        role_raw=role_raw,
        role=resolved_role,
        role_confidence=parsed.role_confidence,
        location_raw=loc_raw,
        location=parsed.location.strip() or loc_raw,
        location_level=loc_level,  # type: ignore[arg-type]
        country=country,
        seniority=seniority,  # type: ignore[arg-type]
        work_mode=work_mode,  # type: ignore[arg-type]
        currency=currency,
        notes=req_in.get("notes"),
    )

    recalled: dict[str, Any] = {}
    if prefs.get("currency"):
        recalled["currency"] = prefs["currency"]
    if role_raw.lower() in role_aliases:
        recalled["role_aliases"] = {role_raw.lower(): role_aliases[role_raw.lower()]}
    if loc_raw.lower() in (prefs.get("location_aliases") or {}):
        recalled["location_aliases"] = {loc_raw.lower(): prefs["location_aliases"][loc_raw.lower()]}

    emit("request_parsed", "intake", {"request": hiring_req.model_dump(), "recalled": recalled})
    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "intake",
        dur_ms,
        f"Parsed '{hiring_req.role}' in {hiring_req.location or 'unspecified location'}",
        f"intake parsed role={hiring_req.role} conf={hiring_req.role_confidence:.2f} country={hiring_req.country}",
    )
    return {
        "request": hiring_req,
        "preferences": prefs,
        "llm_calls": llm_calls,
        "warnings": warnings,
        "clarify_rounds": state.get("clarify_rounds", 0),
        "retry_count": state.get("retry_count", 0),
        "tool_calls_used": state.get("tool_calls_used", 0),
        "write_attempts": state.get("write_attempts", 0),
        "started_at_ts": state.get("started_at_ts") or time.time(),
    }
