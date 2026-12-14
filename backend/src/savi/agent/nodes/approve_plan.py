"""Node 5: `approve_plan` — Pause 2 via LangGraph `interrupt()`."""

from __future__ import annotations

import time
from typing import Any

from langgraph.types import interrupt

from savi.agent.events import emit, emit_node_completed, emit_node_started, emit_warning
from savi.agent.state import QA, SaviState, SearchPlan

EDITABLE_FIELDS: list[str] = [
    "title_variants",
    "exclude_keywords",
    "location",
    "country",
    "max_days_old",
    "target_postings",
    "max_pages_per_title",
]


async def approve_plan_node(state: SaviState) -> dict[str, Any]:
    """Pause for user approval or editing of the SearchPlan."""
    t0 = time.perf_counter()
    emit_node_started("approve_plan")

    plan = state["plan"]
    payload = {
        "kind": "plan",
        "plan": plan.model_dump(),
        "editable_fields": EDITABLE_FIELDS,
    }
    emit("interrupt", "approve_plan", payload)

    decision = interrupt(payload)

    qa_entries: list[QA] = []
    updated_plan = plan
    summary = "Approved search plan"

    if isinstance(decision, dict) and decision.get("action") == "edit":
        edits = decision.get("plan") or {}
        if isinstance(edits, dict):
            candidate = plan.model_dump()
            applied: list[str] = []
            for field in EDITABLE_FIELDS:
                if field not in edits:
                    continue
                trial = {**candidate, field: edits[field]}
                try:
                    SearchPlan.model_validate(trial)
                    candidate[field] = edits[field]
                    applied.append(field)
                except Exception:
                    emit_warning(
                        "approve_plan",
                        "PLAN_EDIT_INVALID",
                        f"Ignored invalid edit to '{field}'; kept original value.",
                    )
            updated_plan = SearchPlan.model_validate(candidate)
            if applied:
                summary = f"User edited plan ({', '.join(applied)})"
                qa_entries.append(
                    QA(
                        question_id="plan",
                        question="Approve or edit search plan",
                        answer=summary,
                        round=1,
                    )
                )
                emit("plan_ready", "approve_plan", {"plan": updated_plan.model_dump()})

    emit("resumed", "approve_plan", {"kind": "plan", "summary": summary})
    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "approve_plan",
        dur_ms,
        summary,
        f"approve_plan approved={True} variants={updated_plan.title_variants}",
    )

    out: dict[str, Any] = {"plan": updated_plan, "plan_approved": True}
    if qa_entries:
        out["qa_log"] = qa_entries
    return out
