"""Node 3: `clarify` — Pause 1 via LangGraph `interrupt()`."""

from __future__ import annotations

import time
from typing import Any

from langgraph.types import interrupt

from savi.agent.events import emit, emit_node_completed, emit_node_started
from savi.agent.nodes.helpers import COUNTRY_NAMES, REGION_LOCATIONS, infer_country, resolve_currency
from savi.agent.state import QA, SaviState

ROLE_OPTIONS: dict[str, list[str]] = {
    "engineer": ["Software Engineer", "Data Engineer", "Civil Engineer", "Mechanical Engineer", "Electrical Engineer"],
    "developer": ["Full Stack Developer", "Backend Developer", "Frontend Developer", "Mobile Developer"],
    "analyst": ["Data Analyst", "Business Analyst", "Financial Analyst", "Security Analyst"],
    "manager": ["Product Manager", "Project Manager", "Engineering Manager", "Operations Manager"],
    "consultant": ["Management Consultant", "IT Consultant", "HR Consultant", "Strategy Consultant"],
    "designer": ["Product Designer", "UI/UX Designer", "Graphic Designer"],
    "scientist": ["Data Scientist", "Research Scientist", "Machine Learning Scientist"],
    "architect": ["Solutions Architect", "Cloud Architect", "Software Architect", "Enterprise Architect"],
}

VAGUE_ANSWERS: frozenset[str] = frozenset({"", "any", "not sure", "idk", "whatever", "anything", "none", "skip"})


def _build_questions(state: SaviState) -> list[dict[str, Any]]:
    req = state["request"]
    clarity = state["clarity"]
    prefs = state.get("preferences") or {}
    questions: list[dict[str, Any]] = []

    if "generic_role" in clarity.reasons or "memory_role_confirm" in clarity.reasons:
        raw_l = req.role_raw.strip().lower()
        base_opts = list(ROLE_OPTIONS.get(raw_l, ROLE_OPTIONS.get(req.role.lower(), ["Software Engineer", "Data Analyst", "Product Manager"])))
        recalled = (prefs.get("role_aliases") or {}).get(raw_l)
        if recalled:
            base_opts = [o for o in base_opts if o.lower() != recalled.lower()]
            base_opts.insert(0, f"{recalled} (same as last time)")
        questions.append(
            {
                "question_id": "q_role",
                "text": f"Which kind of {req.role_raw} do you mean?",
                "why": f"'{req.role_raw}' can refer to several distinct hiring markets.",
                "options": base_opts[:3 if state.get("clarify_rounds", 0) else 5],
                "allow_free_text": True,
            }
        )

    if "broad_location" in clarity.reasons:
        loc_l = req.location.strip().lower()
        cities = REGION_LOCATIONS.get(loc_l, [])
        opts = [f"Whole {req.location}"] + cities[:3]
        questions.append(
            {
                "question_id": "q_location",
                "text": f"Do you want the whole of {req.location}, or a specific city?",
                "why": "Pay and competition vary strongly between major metro hubs and statewide averages.",
                "options": opts,
                "allow_free_text": True,
            }
        )

    if "unknown_country" in clarity.reasons or "missing_location" in clarity.reasons:
        questions.append(
            {
                "question_id": "q_country",
                "text": f"Which country is '{req.location or 'this search'}' in?",
                "why": "Adzuna searches job boards per country.",
                "options": ["United States", "India", "United Kingdom", "Canada", "Australia", "Singapore"],
                "allow_free_text": True,
            }
        )

    return questions[:3]


async def clarify_node(state: SaviState) -> dict[str, Any]:
    """Pause with `interrupt()` to collect clarification answers, then update `request`."""
    t0 = time.perf_counter()
    emit_node_started("clarify")

    round_num = state.get("clarify_rounds", 0) + 1
    questions = _build_questions(state)
    payload = {
        "kind": "clarify",
        "round": round_num,
        "questions": questions,
        "context": f"Clarifying '{state['request'].role_raw}' in '{state['request'].location_raw}' before planning.",
    }
    emit("interrupt", "clarify", payload)

    # Pause execution here until resumed via Command(resume=...)
    resume_val = interrupt(payload)

    # Normalize resume payload (accept list[dict] or {"answers": [...]})
    raw_answers: list[dict[str, Any]]
    if isinstance(resume_val, dict):
        raw_answers = list(resume_val.get("answers") or [])
    elif isinstance(resume_val, list):
        raw_answers = list(resume_val)
    else:
        raw_answers = []

    by_qid = {str(a.get("question_id")): str(a.get("answer") or "").strip()[:120] for a in raw_answers if isinstance(a, dict)}

    req = state["request"]
    prefs = state.get("preferences") or {}
    qa_entries: list[QA] = []
    updated_fields: dict[str, Any] = {}

    for q in questions:
        qid = q["question_id"]
        ans = by_qid.get(qid, "").strip()
        qa_entries.append(QA(question_id=qid, question=q["text"], answer=ans or "(no answer)", round=round_num))

        if ans.lower() in VAGUE_ANSWERS:
            continue

        if qid == "q_role":
            cleaned_role = ans.replace("(same as last time)", "").strip()
            updated_fields["role"] = cleaned_role
            updated_fields["role_confidence"] = 0.95
        elif qid == "q_location":
            if ans.lower().startswith("whole "):
                updated_fields["location_level"] = "region"
                notes_prev = req.notes or ""
                updated_fields["notes"] = (notes_prev + " whole state").strip()
            else:
                updated_fields["location"] = ans
                updated_fields["location_level"] = "city"
                c = infer_country(ans)
                if c:
                    updated_fields["country"] = c
        elif qid == "q_country":
            c = infer_country(ans)
            if not c:
                for code, cname in COUNTRY_NAMES.items():
                    if cname.lower() == ans.lower():
                        c = code
                        break
            if c:
                updated_fields["country"] = c
                if not req.location.strip():
                    updated_fields["location"] = COUNTRY_NAMES.get(c, ans)
                updated_fields["currency"] = resolve_currency(None, prefs, c)

    updated_req = req.model_copy(update=updated_fields)
    summary_parts = [f"{qa.question_id}: {qa.answer}" for qa in qa_entries]
    emit("resumed", "clarify", {"kind": "clarify", "summary": "; ".join(summary_parts) or "Resumed"})

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "clarify",
        dur_ms,
        "Got your clarification",
        f"clarify round={round_num} answers={len(qa_entries)}",
    )
    return {
        "request": updated_req,
        "qa_log": qa_entries,
        "clarify_rounds": round_num,
    }
