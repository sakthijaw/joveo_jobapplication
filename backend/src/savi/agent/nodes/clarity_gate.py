"""Node 2: `clarity_gate` — deterministic ambiguity scoring & assumption fallback."""

from __future__ import annotations

import time
from typing import Any

from savi.agent.events import emit, emit_node_completed, emit_node_started, emit_warning
from savi.agent.nodes.clarify import VAGUE_ANSWERS
from savi.agent.state import ClarityResult, SaviState
from savi.config import SUPPORTED_ADZUNA_COUNTRIES, get_settings

GENERIC_ROLES: frozenset[str] = frozenset(
    {
        "engineer",
        "developer",
        "manager",
        "consultant",
        "designer",
        "analyst",
        "associate",
        "executive",
        "officer",
        "specialist",
        "technician",
        "architect",
        "scientist",
    }
)

DEFAULT_ROLE_ASSUMPTIONS: dict[str, str] = {
    "engineer": "Software Engineer",
    "developer": "Software Developer",
    "manager": "Project Manager",
    "consultant": "Management Consultant",
    "designer": "Product Designer",
    "analyst": "Data Analyst",
    "associate": "Business Associate",
    "executive": "Account Executive",
    "officer": "Operations Officer",
    "specialist": "Marketing Specialist",
    "technician": "IT Support Technician",
    "architect": "Solutions Architect",
    "scientist": "Data Scientist",
}


async def clarity_gate_node(state: SaviState) -> dict[str, Any]:
    """Evaluate fixed ambiguity rules against the current `HiringRequest`."""
    t0 = time.perf_counter()
    emit_node_started("clarity_gate")
    settings = get_settings()

    req = state["request"]
    prefs = state.get("preferences") or {}
    qa_log = state.get("qa_log") or []
    rounds = state.get("clarify_rounds", 0)
    reasons: list[str] = []

    role_norm = req.role.strip().lower()
    role_raw_norm = req.role_raw.strip().lower()
    latest_answers = {q.question_id: q.answer.strip().lower() for q in qa_log}
    def answered(qid: str) -> bool:
        return latest_answers.get(qid, "") not in VAGUE_ANSWERS | {"(no answer)"}

    already_clarified_role = answered("q_role") and role_norm not in GENERIC_ROLES and req.role_confidence >= 0.7
    already_clarified_loc = answered("q_location")
    already_clarified_country = answered("q_country") and req.country in SUPPORTED_ADZUNA_COUNTRIES

    # 1. Role ambiguity
    recalled_role = (prefs.get("role_aliases") or {}).get(role_raw_norm)
    if not already_clarified_role:
        if recalled_role and role_raw_norm in GENERIC_ROLES:
            reasons.append("memory_role_confirm")
        elif role_norm in GENERIC_ROLES or req.role_confidence < 0.7:
            reasons.append("generic_role")

    # 2. Location missing / unsupported country
    if not req.location.strip():
        reasons.append("missing_location")
    elif not already_clarified_country and (req.country is None or req.country not in SUPPORTED_ADZUNA_COUNTRIES):
        reasons.append("unknown_country")

    # 3. Region/country granularity for local search
    notes_l = (req.notes or "").lower()
    explicit_broad = any(k in notes_l for k in ("whole state", "whole country", "nationwide", "anywhere"))
    if (
        not already_clarified_loc
        and req.work_mode != "remote"
        and not explicit_broad
        and req.location_level in {"region", "country"}
        and "missing_location" not in reasons
    ):
        reasons.append("broad_location")

    ambiguous = len(reasons) > 0
    new_assumptions: list[str] = []
    updated_req = req

    if ambiguous and rounds >= settings.MAX_CLARIFY_ROUNDS:
        # Exhausted max clarify rounds: apply deterministic assumptions and continue
        if "generic_role" in reasons or "memory_role_confirm" in reasons:
            assumed = DEFAULT_ROLE_ASSUMPTIONS.get(role_norm, f"Senior {req.role}" if role_norm in GENERIC_ROLES else req.role)
            if role_norm in GENERIC_ROLES:
                assumed = DEFAULT_ROLE_ASSUMPTIONS[role_norm]
                updated_req = updated_req.model_copy(update={"role": assumed, "role_confidence": 0.8})
                msg = f"Assumed '{req.role_raw}' means {assumed}, the most common meaning in job postings."
                new_assumptions.append(msg)
                emit_warning("clarity_gate", "ASSUMPTION_MADE", msg)
        if "broad_location" in reasons:
            msg = f"Kept region-wide search across '{req.location}' after clarification limit."
            new_assumptions.append(msg)
            emit_warning("clarity_gate", "ASSUMPTION_MADE", msg)
        if "unknown_country" in reasons or "missing_location" in reasons:
            fallback_country = req.country or prefs.get("default_country") or "us"
            updated_req = updated_req.model_copy(
                update={"country": fallback_country, "location": req.location or "United States"}
            )
            msg = f"Assumed country '{fallback_country.upper()}' after clarification limit."
            new_assumptions.append(msg)
            emit_warning("clarity_gate", "ASSUMPTION_MADE", msg)
        ambiguous = False

    clarity = ClarityResult(ambiguous=ambiguous, reasons=reasons, round=rounds)
    emit(
        "clarity_result",
        "clarity_gate",
        {"ambiguous": clarity.ambiguous, "reasons": clarity.reasons, "round": rounds},
    )

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "clarity_gate",
        dur_ms,
        "Need a quick clarification before searching" if ambiguous else "Request is clear enough to plan search",
        f"clarity ambiguous={ambiguous} reasons={reasons} round={rounds}",
    )

    out: dict[str, Any] = {"clarity": clarity, "request": updated_req}
    if new_assumptions:
        out["assumptions"] = new_assumptions
    return out
