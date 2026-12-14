"""Node 12: `write_brief` — LLM narrative writer restricted to `{F#}` fact slots."""

from __future__ import annotations

import json
import time
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig

from savi.agent.events import emit, emit_node_completed, emit_node_started
from savi.agent.nodes.helpers import load_prompt
from savi.agent.state import Fact, SaviState
from savi.brief.schemas import BriefDraft, DraftInsight
from savi.llm.models import ModelRole
from savi.llm.structured import invoke_structured
from savi.logging import get_logger

log = get_logger(__name__)


def build_template_draft(state: SaviState) -> dict[str, Any]:
    """Deterministic template fallback brief using computed fact IDs only (zero raw digits)."""
    req = state["request"]
    facts: list[Fact] = list(state.get("facts") or [])
    stats = state.get("stats") or {}
    outlook = stats.get("outlook") or {"label": "Competitive"}

    def _find_id(prefix: str) -> str | None:
        for f in facts:
            if f.label.lower().startswith(prefix.lower()):
                return f.id
        return None

    f_rel = _find_id("Relevant active postings") or (facts[0].id if facts else "F1")
    f_14 = _find_id("Postings from last 14 days") or f_rel
    f_sal_share = _find_id("Disclosed-salary share") or f_rel
    f_med = _find_id("Median annual pay")
    f_p25 = _find_id("25th percentile")
    f_p75 = _find_id("75th percentile")
    f_out = _find_id("Hiring outlook score") or f_rel
    f_emp = _find_id("Top employer #1")
    skill_facts = [f for f in facts if f.label.startswith("Skill share:")]

    facts_by_id = {f.id: f for f in facts}
    is_thin = facts_by_id.get(f_rel) is not None and facts_by_id[f_rel].confidence == "Low"
    thin_note = " Evidence is limited and directional only." if is_thin else ""

    summary = (
        f"Current hiring activity for {req.role} in {req.location} reflects {{{f_rel}}} relevant postings, "
        f"with {{{f_14}}} posted recently.{thin_note} "
        f"Overall market conditions are assessed as {outlook['label']} at {{{f_out}}}."
    )

    insights: list[DraftInsight] = [
        DraftInsight(
            dimension="demand",
            statement=f"Active market demand covers {{{f_rel}}} relevant openings, including {{{f_14}}} recent listings.{thin_note}",
            fact_ids=[f_rel, f_14] if f_14 != f_rel else [f_rel],
        )
    ]

    if f_med and f_p25 and f_p75:
        sal_thin = " Sample is limited and directional only." if facts_by_id[f_med].confidence == "Low" else ""
        insights.append(
            DraftInsight(
                dimension="compensation",
                statement=(
                    f"Disclosed pay across {{{f_sal_share}}} of postings centers on {{{f_med}}} annually, "
                    f"spanning {{{f_p25}}} to {{{f_p75}}}.{sal_thin}"
                ),
                fact_ids=[f_sal_share, f_med, f_p25, f_p75],
            )
        )
    else:
        insights.append(
            DraftInsight(
                dimension="compensation",
                statement=f"Salary transparency covers {{{f_sal_share}}} of postings; compensation figures are directional only.",
                fact_ids=[f_sal_share],
            )
        )

    if skill_facts:
        top_sk = skill_facts[0]
        sk_thin = " Sample is directional only." if top_sk.confidence == "Low" else ""
        sk_name = top_sk.label.replace("Skill share: ", "")
        insights.append(
            DraftInsight(
                dimension="skills",
                statement=f"Employers most frequently specify {sk_name} at {{{top_sk.id}}} across analysed descriptions.{sk_thin}",
                fact_ids=[top_sk.id],
            )
        )
    else:
        insights.append(
            DraftInsight(
                dimension="skills",
                statement=f"Skill mentions across {{{f_rel}}} postings are limited and directional only.",
                fact_ids=[f_rel],
            )
        )

    if f_emp:
        emp_thin = " Sample is directional only." if facts_by_id[f_emp].confidence == "Low" else ""
        insights.append(
            DraftInsight(
                dimension="employers",
                statement=f"Leading hiring volume comes from {{{f_emp}}} among active employers.{emp_thin}",
                fact_ids=[f_emp],
            )
        )
    else:
        insights.append(
            DraftInsight(
                dimension="recency",
                statement=f"Recent posting velocity shows {{{f_14}}} listings within the latest window.{thin_note}",
                fact_ids=[f_14],
            )
        )

    draft = BriefDraft(
        summary=summary,
        insights=insights,
        job_title=req.role,
        title_rationale=f"Aligns directly with employer demand across {{{f_rel}}} active listings.",
        outlook_reason=f"Market outlook is {outlook['label']} at {{{f_out}}} based on volume and employer competition.",
    )
    return draft.model_dump()


async def write_brief_node(state: SaviState, config: RunnableConfig) -> dict[str, Any]:
    """Author `BriefDraft` with `{F#}` fact-slot placeholders."""
    t0 = time.perf_counter()
    emit_node_started("write_brief")

    attempts = state.get("write_attempts", 0) + 1
    use_fallback = state.get("use_fallback_model", False) or attempts > 2
    llm_calls = state.get("llm_calls", 0)
    cfg_overrides = (config.get("configurable") or {}).get("llm_overrides") or {}

    if attempts > 4:
        draft_dict = build_template_draft(state)
        dur_ms = int((time.perf_counter() - t0) * 1000)
        emit_node_completed("write_brief", dur_ms, "Built safe template brief", "write_brief template_fallback")
        return {
            "draft": draft_dict,
            "write_attempts": attempts,
            "use_fallback_model": True,
            "warnings": ["BRIEF_TEMPLATE_FALLBACK"],
        }

    req = state["request"]
    facts: list[Fact] = list(state.get("facts") or [])
    stats = state.get("stats") or {}
    outlook = stats.get("outlook") or {"label": "Competitive", "score": 50}
    verification = state.get("verification") or {}

    facts_table = [
        {
            "id": f.id,
            "label": f.label,
            "display": f.display,
            "unit": f.unit,
            "n": f.n,
            "confidence": f.confidence,
            "method": f.method,
        }
        for f in facts
    ]

    sys_prompt = load_prompt("write_brief.md").replace("{outlook_label}", str(outlook.get("label", "Competitive")))
    user_payload: dict[str, Any] = {
        "role": req.role,
        "location": req.location,
        "outlook": outlook,
        "assumptions": state.get("assumptions") or [],
        "retries": [r.model_dump() for r in (state.get("retries") or [])],
        "facts_table": facts_table,
    }
    if verification and not verification.get("passed", True):
        user_payload["previous_verification_failures"] = [
            c for c in (verification.get("checks") or []) if not c.get("passed")
        ]

    role_to_use: ModelRole = "fallback" if use_fallback else "main"
    if use_fallback and attempts == 3:
        emit(
            "fallback_used",
            "write_brief",
            {"model": "fallback", "reason": "Writer failed verification twice on main model"},
        )

    try:
        draft_obj, calls_made, used_fb, fb_reason = await invoke_structured(
            BriefDraft,
            [SystemMessage(content=sys_prompt), HumanMessage(content=json.dumps(user_payload))],
            role=role_to_use,
            temperature=0.1,
            max_completion_tokens=2048,
            llm_calls_so_far=llm_calls,
            llm_override=cfg_overrides.get(role_to_use),
            fallback_override=cfg_overrides.get("fallback"),
        )
        llm_calls += calls_made
        if used_fb and fb_reason:
            use_fallback = True
            emit("fallback_used", "write_brief", {"model": "fallback", "reason": fb_reason})
        draft_dict = draft_obj.model_dump()
    except Exception as exc:
        log.warning("write_brief_llm_fallback", attempt=attempts, error=str(exc))
        draft_dict = build_template_draft(state)
        use_fallback = True

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "write_brief",
        dur_ms,
        f"Drafted brief (attempt {attempts})",
        f"write_brief attempt={attempts} model={role_to_use}",
    )
    return {
        "draft": draft_dict,
        "write_attempts": attempts,
        "use_fallback_model": use_fallback,
        "llm_calls": llm_calls,
    }
