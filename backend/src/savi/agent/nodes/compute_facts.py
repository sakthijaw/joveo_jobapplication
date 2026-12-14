"""Node 11: `compute_facts` — pure Python statistics, skills, outlook, and Fact table."""

from __future__ import annotations

import time
from typing import Any

from savi.agent.events import emit, emit_node_completed, emit_node_started, emit_warning
from savi.agent.state import Extraction, Posting, SaviState
from savi.analysis.facts import build_facts
from savi.analysis.outlook import compute_outlook
from savi.analysis.salary import analyse_salaries
from savi.analysis.skills import aggregate_skills
from savi.analysis.stats import compute_recency_buckets, compute_salary_stats, compute_top_employers
from savi.config import COUNTRY_DEFAULT_CURRENCY


async def compute_facts_node(state: SaviState) -> dict[str, Any]:
    """Run all deterministic Python computations to produce `facts` and `stats`."""
    t0 = time.perf_counter()
    emit_node_started("compute_facts")

    req = state["request"]
    plan = state["plan"]
    raw_postings: list[Posting] = list(state.get("postings") or [])
    extractions: list[Extraction] = list(state.get("extractions") or [])
    cleaning_stats = state.get("cleaning_stats") or {}

    ext_by_id = {e.posting_id: e for e in extractions}

    # Filter out postings explicitly flagged irrelevant by worker second opinion (when we have enough)
    filtered_postings = [
        p for p in raw_postings if ext_by_id.get(p.posting_id) is None or ext_by_id[p.posting_id].relevant
    ]
    if len(filtered_postings) >= max(5, len(raw_postings) // 2):
        postings = filtered_postings
    else:
        postings = raw_postings

    relevant_ids = {p.posting_id for p in postings}
    relevant_extractions = [e for e in extractions if e.posting_id in relevant_ids]

    source_currency = COUNTRY_DEFAULT_CURRENCY.get(plan.country.lower(), "USD")
    target_currency = req.currency or source_currency

    salary_analysis = analyse_salaries(postings, ext_by_id, source_currency, target_currency)
    salary_stats = compute_salary_stats(salary_analysis)
    recency = compute_recency_buckets(postings)
    top_employers, distinct_employers = compute_top_employers(postings)
    skill_analysis = aggregate_skills(relevant_extractions, total_analysed=len(postings))
    outlook = compute_outlook(
        relevant_count=len(postings),
        max_days_old=plan.max_days_old,
        last_14_count=len(recency["last_14_ids"]),
        unique_employers=distinct_employers,
        reposts_detected=int(cleaning_stats.get("reposts_detected", 0)),
    )

    for mg in skill_analysis.merged_groups:
        emit("skill_merged", "compute_facts", mg)

    facts = build_facts(
        postings=postings,
        currency=target_currency,
        salary_analysis=salary_analysis,
        salary_stats=salary_stats,
        recency=recency,
        top_employers=top_employers,
        distinct_employers=distinct_employers,
        skill_analysis=skill_analysis,
        outlook=outlook,
    )

    for f in facts:
        emit(
            "fact_added",
            "compute_facts",
            {"fact": f.model_copy(update={"posting_ids": f.posting_ids[:200]}).model_dump()},
        )

    stats = {
        "salary": salary_stats,
        "salary_histogram": salary_stats["histogram"],
        "top_skills": [
            {"skill": sk.skill, "share_pct": sk.share_pct, "n": sk.count}
            for sk in skill_analysis.top_skills
        ],
        "lead_skills": [
            {"skill": sk.skill, "share_pct": sk.share_pct, "n": sk.count}
            for sk in skill_analysis.lead_skills
        ],
        "top_employers": [{"name": e["name"], "n": e["n"]} for e in top_employers],
        "distinct_employers": distinct_employers,
        "recency": recency,
        "outlook": outlook,
        "with_disclosed_salary": salary_stats["n"],
        "with_predicted_salary": salary_analysis.predicted_count,
        "analysed_count": len(postings),
        "currency": target_currency,
    }

    emit(
        "stats_ready",
        "compute_facts",
        {
            "salary_histogram": stats["salary_histogram"],
            "top_skills": stats["top_skills"],
            "top_employers": stats["top_employers"],
            "outlook_score": outlook["score"],
        },
    )

    new_warnings: list[str] = []
    if len(postings) < 10:
        new_warnings.append("THIN_DATA")
        emit_warning(
            "compute_facts",
            "THIN_DATA",
            f"Only {len(postings)} relevant postings found; insights are directional only.",
        )

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "compute_facts",
        dur_ms,
        f"Computed {len(facts)} source-audited facts across {len(postings)} postings",
        f"compute_facts facts={len(facts)} disclosed_sal={salary_stats['n']} outlook={outlook['score']}",
    )

    out: dict[str, Any] = {
        "postings": postings,
        "facts": facts,
        "stats": stats,
        "warnings": new_warnings,
    }
    if salary_analysis.assumptions:
        out["assumptions"] = salary_analysis.assumptions
    return out
