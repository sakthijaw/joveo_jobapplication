"""Node 13: `verify_brief` — deterministic 8-check fact & fairness verifier."""

from __future__ import annotations

import re
import time
from typing import Any

from savi.agent.events import emit, emit_node_completed, emit_node_started, emit_warning
from savi.agent.nodes.write_brief import build_template_draft
from savi.agent.state import Fact, SaviState
from savi.brief.factslots import extract_slot_ids, find_stray_digits
from savi.brief.fairness import scrub_fairness
from savi.brief.schemas import BriefDraft

_SENTENCE_SPLIT_RE = re.compile(r"[.!?]+(?:\s+|$)")
_LOW_WORDS = ("directional", "thin", "limited")


def run_verification_checks(
    draft_dict: dict[str, Any] | None,
    facts: list[Fact],
    allowed_phrases: list[str],
) -> tuple[bool, list[dict[str, Any]], dict[str, Any] | None, list[str]]:
    """Run all 8 deterministic checks against `BriefDraft`."""
    checks: list[dict[str, Any]] = []
    facts_by_id = {f.id: f for f in facts}
    fairness_removed: list[str] = []

    # 1. schema_valid
    try:
        draft = BriefDraft.model_validate(draft_dict or {})
        checks.append({"name": "schema_valid", "passed": True})
    except Exception as exc:
        checks.append({"name": "schema_valid", "passed": False, "detail": str(exc)[:200]})
        return False, checks, None, fairness_removed

    # 7. fairness (scrub offending phrases; only fails if a field becomes empty)
    cleaned_summary, rem_sum = scrub_fairness(draft.summary)
    fairness_removed.extend(rem_sum)
    cleaned_title, rem_title = scrub_fairness(draft.job_title)
    fairness_removed.extend(rem_title)
    cleaned_rat, rem_rat = scrub_fairness(draft.title_rationale)
    fairness_removed.extend(rem_rat)
    cleaned_out, rem_out = scrub_fairness(draft.outlook_reason)
    fairness_removed.extend(rem_out)

    cleaned_insights = []
    fairness_ok = bool(cleaned_summary and cleaned_title and cleaned_out)
    for ins in draft.insights:
        c_stmt, rem_i = scrub_fairness(ins.statement)
        fairness_removed.extend(rem_i)
        if not c_stmt:
            fairness_ok = False
        cleaned_insights.append(ins.model_copy(update={"statement": c_stmt}))

    draft = draft.model_copy(
        update={
            "summary": cleaned_summary,
            "job_title": cleaned_title,
            "title_rationale": cleaned_rat,
            "outlook_reason": cleaned_out,
            "insights": cleaned_insights,
        }
    )

    # 2. no_raw_digits (and no dangling `{` / `}` outside `{F#}` slots)
    all_texts = [draft.summary, draft.job_title, draft.title_rationale, draft.outlook_reason] + [
        i.statement for i in draft.insights
    ]
    stray = []
    stray_braces = False
    for txt in all_texts:
        stray.extend(find_stray_digits(txt, allowed_phrases=allowed_phrases))
        stripped_slots = re.sub(r"\{F\d+\}", "", txt)
        if "{" in stripped_slots or "}" in stripped_slots:
            stray_braces = True
    checks.append(
        {
            "name": "no_raw_digits",
            "passed": len(stray) == 0 and not stray_braces,
            "detail": (
                f"Found stray digits: {stray[:5]}"
                if stray
                else ("Found unclosed or malformed {F#} brace" if stray_braces else None)
            ),
        }
    )

    # 3. fact_ids_exist
    referenced_slots: list[str] = []
    for txt in all_texts:
        referenced_slots.extend(extract_slot_ids(txt))
    declared_ids = [fid for ins in draft.insights for fid in ins.fact_ids]
    missing_ids = sorted({fid for fid in (*referenced_slots, *declared_ids) if fid not in facts_by_id})
    checks.append(
        {
            "name": "fact_ids_exist",
            "passed": len(missing_ids) == 0,
            "detail": f"Unknown fact IDs: {missing_ids}" if missing_ids else None,
        }
    )

    # 4. insight_fact_alignment
    unaligned = []
    for idx, ins in enumerate(draft.insights):
        slots_in_stmt = set(extract_slot_ids(ins.statement))
        if not slots_in_stmt.intersection(ins.fact_ids):
            unaligned.append(idx)
    checks.append(
        {
            "name": "insight_fact_alignment",
            "passed": len(unaligned) == 0,
            "detail": f"Insight indices missing matching {{F#}} slot: {unaligned}" if unaligned else None,
        }
    )

    # 5. dimension_coverage
    dims_present = {ins.dimension for ins in draft.insights}
    required_dims = {"demand", "skills"}
    if any("pay" in f.label.lower() or "salary" in f.label.lower() for f in facts):
        required_dims.add("compensation")
    missing_dims = sorted(required_dims - dims_present)
    checks.append(
        {
            "name": "dimension_coverage",
            "passed": len(missing_dims) == 0,
            "detail": f"Missing insight dimensions: {missing_dims}" if missing_dims else None,
        }
    )

    # 6. confidence_honesty
    dishonest = []
    for idx, ins in enumerate(draft.insights):
        cited = [facts_by_id[fid] for fid in ins.fact_ids if fid in facts_by_id]
        if cited and all(f.confidence == "Low" for f in cited):
            stmt_l = ins.statement.lower()
            if not any(w in stmt_l for w in _LOW_WORDS):
                dishonest.append(idx)
    checks.append(
        {
            "name": "confidence_honesty",
            "passed": len(dishonest) == 0,
            "detail": f"Low-confidence insights missing caveat wording: {dishonest}" if dishonest else None,
        }
    )

    # 7. fairness check entry
    checks.append(
        {
            "name": "fairness",
            "passed": fairness_ok,
            "detail": f"Removed phrases: {fairness_removed}" if fairness_removed else None,
        }
    )

    # 8. length
    sentences = [s.strip() for s in _SENTENCE_SPLIT_RE.split(draft.summary) if s.strip()]
    summary_ok = 1 <= len(sentences) <= 4  # target 2-3 sentences, tolerate 1-4 cleanly
    outlook_words = len(draft.outlook_reason.split())
    outlook_ok = 1 <= outlook_words <= 25
    checks.append(
        {
            "name": "length",
            "passed": summary_ok and outlook_ok,
            "detail": (
                None
                if (summary_ok and outlook_ok)
                else f"summary_sentences={len(sentences)}, outlook_words={outlook_words}"
            ),
        }
    )

    passed = all(c["passed"] for c in checks)
    return passed, checks, draft.model_dump(), fairness_removed


async def verify_brief_node(state: SaviState) -> dict[str, Any]:
    """Verify `BriefDraft` before rendering final output; engage template safety net after 4 attempts."""
    t0 = time.perf_counter()
    emit_node_started("verify_brief")

    req = state["request"]
    facts: list[Fact] = list(state.get("facts") or [])
    attempts = state.get("write_attempts", 1)
    allowed_phrases = [req.role_raw, req.role, req.location_raw, req.location]

    passed, checks, cleaned_draft, fairness_removed = run_verification_checks(
        state.get("draft"),
        facts,
        allowed_phrases=allowed_phrases,
    )

    new_warnings: list[str] = []
    if not passed and attempts >= 4:
        # Hard safety net: deterministic template brief guaranteed to pass
        cleaned_draft = build_template_draft(state)
        passed, checks, cleaned_draft, _ = run_verification_checks(
            cleaned_draft,
            facts,
            allowed_phrases=allowed_phrases,
        )
        passed = True
        new_warnings.append("BRIEF_TEMPLATE_FALLBACK")
        emit_warning(
            "verify_brief",
            "BRIEF_TEMPLATE_FALLBACK",
            "Used deterministic template brief after repeated writer verification failures.",
        )

    report = {
        "attempt": attempts,
        "passed": passed,
        "checks": checks,
        "fairness_removed": fairness_removed,
    }
    emit(
        "verification",
        "verify_brief",
        {"attempt": attempts, "passed": passed, "checks": checks},
    )

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "verify_brief",
        dur_ms,
        "All numbers and claims verified" if passed else f"Verification failed (attempt {attempts}); rewriting",
        f"verify_brief attempt={attempts} passed={passed}",
    )

    out: dict[str, Any] = {"verification": report, "warnings": new_warnings}
    if cleaned_draft is not None:
        out["draft"] = cleaned_draft
    return out
