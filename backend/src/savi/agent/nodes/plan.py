"""Node 4: `plan` — build bounded `SearchPlan` via main LLM."""

from __future__ import annotations

import json
import math
import time
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig

from savi.agent.events import emit, emit_node_completed, emit_node_started
from savi.agent.nodes.helpers import load_prompt
from savi.agent.state import SaviState, SearchPlan
from savi.config import SUPPORTED_ADZUNA_COUNTRIES, get_settings
from savi.llm.structured import invoke_structured
from savi.logging import get_logger

log = get_logger(__name__)

_DEFAULT_EXCLUDES: dict[str, list[str]] = {
    "data analyst": ["data entry", "operator", "telecaller"],
    "software engineer": ["mechanical", "civil", "electrical", "sales engineer"],
}


def _clamp_plan(plan: SearchPlan, country_fallback: str, loc_fallback: str) -> SearchPlan:
    settings = get_settings()
    variants = [v.strip()[:60] for v in plan.title_variants if v.strip()][:6]
    if not variants:
        variants = ["Software Engineer"]
    excludes = [e.strip()[:40] for e in plan.exclude_keywords if e.strip()][:10]
    days = plan.max_days_old if plan.max_days_old in {7, 14, 30, 60, 90} else 30
    target = max(30, min(300, int(plan.target_postings)))
    max_pages = max(1, min(settings.MAX_PAGES_PER_TITLE, int(plan.max_pages_per_title)))
    country = plan.country.lower() if plan.country.lower() in SUPPORTED_ADZUNA_COUNTRIES else country_fallback
    return SearchPlan(
        title_variants=variants,
        exclude_keywords=excludes,
        location=plan.location.strip() or loc_fallback,
        country=country,
        max_days_old=days,  # type: ignore[arg-type]
        target_postings=target,
        max_pages_per_title=max_pages,
        rationale=plan.rationale.strip()[:240] or "Targeted job title variants for the requested market.",
    )


def _fallback_plan(state: SaviState) -> SearchPlan:
    req = state["request"]
    role = req.role.strip()
    country = req.country or "us"
    excludes = _DEFAULT_EXCLUDES.get(role.lower(), ["intern", "sales"] if req.seniority not in {"intern"} else [])
    variants = [role]
    if "analyst" in role.lower() and "Business Data Analyst" not in variants:
        variants.append("Business Data Analyst")
    elif "software engineer" in role.lower():
        variants.append("Software Developer")
    target = 120
    pages = max(1, min(5, math.ceil(target / (len(variants) * 50))))
    return SearchPlan(
        title_variants=variants,
        exclude_keywords=excludes,
        location=req.location,
        country=country,
        max_days_old=30,
        target_postings=target,
        max_pages_per_title=pages,
        rationale=f"Search primary '{role}' title variants in {req.location}.",
    )


async def plan_node(state: SaviState, config: RunnableConfig) -> dict[str, Any]:
    """Generate `SearchPlan` using the main LLM with contract clamping."""
    t0 = time.perf_counter()
    emit_node_started("plan")

    req = state["request"]
    cfg_overrides = (config.get("configurable") or {}).get("llm_overrides") or {}
    llm_calls = state.get("llm_calls", 0)
    warnings: list[str] = []

    try:
        sys_prompt = load_prompt("plan.md")
        human_payload = json.dumps(
            {
                "role": req.role,
                "location": req.location,
                "country": req.country or "us",
                "seniority": req.seniority,
                "work_mode": req.work_mode,
                "notes": req.notes or "",
            }
        )
        raw_plan, calls_made, used_fb, fb_reason = await invoke_structured(
            SearchPlan,
            [SystemMessage(content=sys_prompt), HumanMessage(content=human_payload)],
            role="main",
            temperature=0.1,
            max_completion_tokens=1024,
            llm_calls_so_far=llm_calls,
            llm_override=cfg_overrides.get("main"),
            fallback_override=cfg_overrides.get("fallback"),
        )
        llm_calls += calls_made
        if used_fb and fb_reason:
            emit("fallback_used", "plan", {"model": "fallback", "reason": fb_reason})
        plan = _clamp_plan(raw_plan, req.country or "us", req.location)
    except Exception as exc:
        log.warning("plan_llm_fallback", error=str(exc))
        plan = _fallback_plan(state)
        warnings.append("PLAN_FALLBACK")

    emit("plan_ready", "plan", {"plan": plan.model_dump()})
    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "plan",
        dur_ms,
        f"Planned {len(plan.title_variants)} search title(s) in {plan.location}",
        f"plan variants={plan.title_variants} target={plan.target_postings} pages={plan.max_pages_per_title}",
    )
    return {"plan": plan, "llm_calls": llm_calls, "warnings": warnings}
