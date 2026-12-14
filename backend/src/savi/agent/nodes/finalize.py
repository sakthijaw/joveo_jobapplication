"""Node 14: `finalize` — render fact slots, build `MarketBrief` + Markdown, and update Store memory."""

from __future__ import annotations

import time
import uuid
from datetime import UTC, datetime
from typing import Any

from langchain_core.runnables import RunnableConfig
from langgraph.config import get_store
from langgraph.store.base import BaseStore

from savi import __version__
from savi.agent.events import emit, emit_node_completed, emit_node_started
from savi.agent.memory import save_preferences
from savi.agent.state import Fact, SaviState
from savi.analysis.fx import format_money
from savi.brief.factslots import render_slots
from savi.brief.render_markdown import render_brief_markdown
from savi.brief.schemas import MarketBrief
from savi.llm.budget import active_budget
from savi.llm.models import get_model_info

_CONF_RANK = {"Low": 0, "Medium": 1, "High": 2}


def _lowest_confidence(cited_facts: list[Fact]) -> str:
    if not cited_facts:
        return "Low"
    return min(cited_facts, key=lambda f: _CONF_RANK.get(f.confidence, 0)).confidence


async def finalize_node(
    state: SaviState,
    config: RunnableConfig,
    *,
    store: BaseStore | None = None,
) -> dict[str, Any]:
    """Render final `MarketBrief` JSON + Markdown and persist preferences to Store."""
    t0 = time.perf_counter()
    emit_node_started("finalize")

    run_id = state.get("run_id", f"r_{uuid.uuid4().hex[:10]}")
    user_id = state.get("user_id", "cli")
    req = state["request"]
    plan = state["plan"]
    facts: list[Fact] = list(state.get("facts") or [])
    facts_by_id = {f.id: f for f in facts}
    stats = state.get("stats") or {}
    draft = state.get("draft") or {}
    cleaning_stats = state.get("cleaning_stats") or {}
    verification = state.get("verification") or {}

    api_calls = list(state.get("api_calls") or [])
    live_calls = sum(1 for c in api_calls if c.get("source") == "live")
    cached_calls = sum(1 for c in api_calls if c.get("source") == "cache")
    fixture_calls = sum(1 for c in api_calls if c.get("source") in {"fixture", "mock"})
    sources_used = {c.get("source") for c in api_calls}
    if not sources_used:
        adzuna_source = "fixture"
    elif len(sources_used) == 1:
        only = next(iter(sources_used))
        adzuna_source = "fixture" if only == "mock" else str(only)
    else:
        adzuna_source = "mixed"

    summary_rendered = render_slots(str(draft.get("summary") or ""), facts_by_id)
    rendered_insights: list[dict[str, Any]] = []

    for idx, ins in enumerate(draft.get("insights") or [], 1):
        fids = [fid for fid in (ins.get("fact_ids") or []) if fid in facts_by_id]
        cited_facts = [facts_by_id[fid] for fid in fids]
        evidence_ids = sorted({pid for f in cited_facts for pid in f.posting_ids})
        conf = _lowest_confidence(cited_facts)
        reason = cited_facts[0].method if cited_facts else "Computed from verified postings"
        rendered_insights.append(
            {
                "id": f"I{idx}",
                "dimension": ins.get("dimension", "demand"),
                "statement": render_slots(str(ins.get("statement") or ""), facts_by_id),
                "fact_ids": fids,
                "posting_count": len(evidence_ids),
                "confidence": conf,
                "confidence_reason": reason,
                "evidence_posting_ids": evidence_ids,
            }
        )

    currency = stats.get("currency") or req.currency or "USD"
    sal_stats = stats.get("salary") or {}
    p25 = float(sal_stats.get("p25") or 0.0)
    med = float(sal_stats.get("median") or 0.0)
    p75 = float(sal_stats.get("p75") or 0.0)
    sal_n = int(sal_stats.get("n") or 0)
    sal_fids = [f.id for f in facts if "pay" in f.label.lower() or "salary" in f.label.lower()]
    band_display = f"{format_money(p25, currency)} – {format_money(p75, currency)}" if sal_n > 0 else "Insufficient disclosed data"

    lead_skills_out: list[dict[str, Any]] = []
    skill_facts_by_name = {
        f.label.replace("Skill share: ", ""): f.id for f in facts if f.label.startswith("Skill share: ")
    }
    for sk in (stats.get("lead_skills") or [])[:5]:
        lead_skills_out.append(
            {
                "skill": sk["skill"],
                "share_pct": sk["share_pct"],
                "n": sk["n"],
                "fact_id": skill_facts_by_name.get(sk["skill"], facts[0].id if facts else "F1"),
            }
        )

    outlook = stats.get("outlook") or {"label": "Competitive", "score": 50, "signals": {}}
    outlook_fids = [f.id for f in facts if "outlook" in f.label.lower() or f.id == "F1"]

    model_info = get_model_info()
    duration_ms = int((time.time() - (state.get("started_at_ts") or time.time())) * 1000)
    brief_id = f"b_{uuid.uuid4().hex[:12]}"
    call_budget = active_budget.get()

    market_brief: dict[str, Any] = {
        "brief_id": brief_id,
        "run_id": run_id,
        "schema_version": "1.0",
        "meta": {
            "role": req.role,
            "location": req.location,
            "country": plan.country,
            "currency": currency,
            "period": "year",
            "generated_at": datetime.now(UTC).isoformat(),
            "data_window": (stats.get("recency") or {}).get("data_window") or {"from": "", "to": ""},
            "models": {
                "main": model_info["main"],
                "worker": model_info["worker"],
                "fallback": model_info["fallback"],
                "used_fallback": bool(state.get("use_fallback_model", False)),
            },
            "adzuna_source": adzuna_source,
            "version": __version__,
        },
        "summary": summary_rendered,
        "insights": rendered_insights,
        "recommendations": {
            "job_title": str(draft.get("job_title") or req.role),
            "title_rationale": render_slots(str(draft.get("title_rationale") or ""), facts_by_id),
            "salary_band": {
                "low": p25,
                "mid": med,
                "high": p75,
                "currency": currency,
                "period": "year",
                "display": band_display,
                "basis": f"P25–P75 of {sal_n} disclosed annualised salaries",
                "n": sal_n,
                "fact_ids": sal_fids,
            },
            "lead_skills": lead_skills_out,
        },
        "hiring_outlook": {
            "label": outlook.get("label", "Competitive"),
            "reason": render_slots(str(draft.get("outlook_reason") or ""), facts_by_id),
            "score": outlook.get("score", 50),
            "signals": outlook.get("signals", {}),
            "fact_ids": outlook_fids,
        },
        "run_notes": {
            "questions_asked": [
                {"question": q.question, "answer": q.answer, "round": q.round}
                for q in (state.get("qa_log") or [])
            ],
            "assumptions": list(dict.fromkeys(state.get("assumptions") or [])),
            "plan": plan.model_dump(),
            "postings": {
                "fetched": int(cleaning_stats.get("raw", len(state.get("raw_postings") or []))),
                "unique": int(cleaning_stats.get("unique", len(state.get("postings") or []))),
                "relevant": int(cleaning_stats.get("relevant", len(state.get("postings") or []))),
                "analysed": int(stats.get("analysed_count", len(state.get("postings") or []))),
                "with_disclosed_salary": int(stats.get("with_disclosed_salary", 0)),
                "with_predicted_salary": int(stats.get("with_predicted_salary", 0)),
            },
            "retries": [r.model_dump() for r in (state.get("retries") or [])],
            "api_calls": {
                "live": live_calls,
                "cached": cached_calls,
                "fixture": fixture_calls,
            },
            "llm_calls": call_budget.used if call_budget is not None else int(state.get("llm_calls", 0)),
            "verification_attempts": int(state.get("write_attempts", 1)),
            "fallback_used": bool(state.get("use_fallback_model", False)),
            "warnings": list(dict.fromkeys(state.get("warnings") or [])),
            "fairness_removed": list(verification.get("fairness_removed") or []),
            "duration_ms": max(1, duration_ms),
        },
        "facts": [f.model_dump() for f in facts],
        "charts": {
            "salary_histogram": stats.get("salary_histogram") or [],
            "top_employers": stats.get("top_employers") or [],
            "recency": (stats.get("recency") or {}).get("buckets") or {},
        },
    }

    market_brief = MarketBrief.model_validate(market_brief).model_dump()

    markdown_text = render_brief_markdown(market_brief)

    # Stream rendered sections for Mission View
    emit("brief_section", "finalize", {"section": "summary", "content": market_brief["summary"]})
    emit("brief_section", "finalize", {"section": "insights", "content": market_brief["insights"]})
    emit("brief_section", "finalize", {"section": "recommendations", "content": market_brief["recommendations"]})
    emit("brief_section", "finalize", {"section": "hiring_outlook", "content": market_brief["hiring_outlook"]})

    # Update long-term user preferences in MongoDBStore
    if store is None:
        try:
            store = get_store()
        except Exception:
            store = None
    pref_updates: dict[str, Any] = {
        "currency": currency,
        "default_country": plan.country,
    }
    if req.role_raw.strip().lower() != req.role.strip().lower():
        pref_updates["role_aliases"] = {req.role_raw.strip().lower(): req.role.strip()}
    if req.location_raw.strip().lower() != req.location.strip().lower():
        pref_updates["location_aliases"] = {req.location_raw.strip().lower(): req.location.strip()}
    await save_preferences(store, user_id, pref_updates)

    emit(
        "run_completed",
        "finalize",
        {
            "brief_id": brief_id,
            "outlook": market_brief["hiring_outlook"]["label"],
            "duration_ms": max(1, duration_ms),
        },
    )

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "finalize",
        dur_ms,
        f"Market brief ready ({market_brief['hiring_outlook']['label']})",
        f"finalize brief_id={brief_id} facts={len(facts)}",
    )
    return {
        "brief": market_brief,
        "brief_markdown": markdown_text,
    }
