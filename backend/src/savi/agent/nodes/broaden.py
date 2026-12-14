"""Node 9: `broaden` — deterministic 2-step search broadening ladder."""

from __future__ import annotations

import json
import time
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from pydantic import BaseModel, Field

from savi.agent.events import emit, emit_node_completed, emit_node_started
from savi.agent.nodes.helpers import CITY_TO_REGION, COUNTRY_NAMES
from savi.agent.state import RetryRecord, SaviState
from savi.llm.structured import invoke_structured

SYNONYM_MAP: dict[str, list[str]] = {
    "data analyst": ["Business Intelligence Analyst", "Analytics Specialist", "BI Analyst"],
    "software engineer": ["Software Developer", "Backend Engineer", "Full Stack Engineer"],
    "marine biologist": ["Marine Scientist", "Aquatic Biologist", "Oceanographer"],
    "product manager": ["Associate Product Manager", "Technical Product Manager", "Product Owner"],
    "data scientist": ["Machine Learning Engineer", "Applied Scientist", "Analytics Scientist"],
}


class _SynonymsOut(BaseModel):
    extra_titles: list[str] = Field(default_factory=list, max_length=4)


async def broaden_node(state: SaviState, config: RunnableConfig) -> dict[str, Any]:
    """Widen `SearchPlan` following the fixed 2-step ladder."""
    t0 = time.perf_counter()
    emit_node_started("broaden")

    plan = state["plan"]
    attempt = state.get("retry_count", 0) + 1
    llm_calls = state.get("llm_calls", 0)
    cfg_overrides = (config.get("configurable") or {}).get("llm_overrides") or {}
    changes: list[str] = []
    updated_plan = plan

    if attempt == 1:
        strategy = "synonyms_and_longer_window"
        base_role = plan.title_variants[0].lower()
        extras = list(SYNONYM_MAP.get(base_role, []))
        if not extras:
            try:
                syn_out, calls_made, _, _ = await invoke_structured(
                    _SynonymsOut,
                    [
                        SystemMessage(
                            content="Suggest 2-3 close job-title synonyms employers use on job boards. Return JSON only."
                        ),
                        HumanMessage(content=f"Primary title: {plan.title_variants[0]}"),
                    ],
                    role="worker",
                    temperature=0.1,
                    max_completion_tokens=256,
                    llm_calls_so_far=llm_calls,
                    llm_override=cfg_overrides.get("worker"),
                    fallback_override=cfg_overrides.get("fallback"),
                )
                llm_calls += calls_made
                extras = syn_out.extra_titles
            except Exception:
                extras = [f"{plan.title_variants[0]} Specialist"]

        merged = list(plan.title_variants)
        for ex in extras:
            ex_c = ex.strip()[:60]
            if ex_c and ex_c.lower() not in {m.lower() for m in merged} and len(merged) < 6:
                merged.append(ex_c)
        new_days = 60 if plan.max_days_old < 60 else 90
        if len(merged) > len(plan.title_variants):
            added = merged[len(plan.title_variants) :]
            changes.append(f"Added title variants: {', '.join(added)}")
        if new_days != plan.max_days_old:
            changes.append(f"Extended window: {plan.max_days_old}d -> {new_days}d")

        updated_plan = plan.model_copy(update={"title_variants": merged, "max_days_old": new_days})
    else:
        strategy = "wider_location_and_90d_window"
        loc_l = plan.location.strip().lower()
        region = CITY_TO_REGION.get(loc_l)
        if region and region.lower() != loc_l:
            new_loc = region
            changes.append(f"Widened location: {plan.location} -> {region}")
        else:
            new_loc = ""
            country_name = COUNTRY_NAMES.get(plan.country, plan.country.upper())
            changes.append(f"Widened location: {plan.location or 'region'} -> whole {country_name}")
        new_days = 90
        if plan.max_days_old != 90:
            changes.append(f"Extended window: {plan.max_days_old}d -> 90d")
        updated_plan = plan.model_copy(update={"location": new_loc, "max_days_old": new_days})

    retry_rec = RetryRecord(attempt=attempt, strategy=strategy, changes=changes)
    emit(
        "retry_started",
        "broaden",
        {"attempt": attempt, "strategy": strategy, "changes": changes},
    )

    re_fetch_msg = HumanMessage(
        content=json.dumps(
            {
                "instruction": "Not enough relevant postings yet. Fetch using the broadened plan.",
                "plan": updated_plan.model_dump(),
                "attempt": attempt,
                "changes": changes,
            }
        )
    )

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "broaden",
        dur_ms,
        f"Widened search (attempt {attempt}): {'; '.join(changes)}",
        f"broaden attempt={attempt} strategy={strategy}",
    )
    return {
        "plan": updated_plan,
        "retry_count": attempt,
        "retries": [retry_rec],
        "messages": [re_fetch_msg],
        "llm_calls": llm_calls,
    }
