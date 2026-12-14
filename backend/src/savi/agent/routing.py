"""All conditional-edge routing functions for the SAVI LangGraph StateGraph."""

from __future__ import annotations

from typing import Literal

from langgraph.types import Send

from savi.agent.state import SaviState
from savi.config import get_settings


def route_after_clarity(state: SaviState) -> Literal["clarify", "plan"]:
    """Route to `clarify` pause if ambiguous and rounds remain, else `plan`."""
    settings = get_settings()
    clarity = state.get("clarity")
    if clarity is not None and clarity.ambiguous and state.get("clarify_rounds", 0) < settings.MAX_CLARIFY_ROUNDS:
        return "clarify"
    return "plan"


def route_after_fetch_agent(state: SaviState) -> Literal["tools", "clean"]:
    """Route to `tools` when the model emitted tool calls and tool budget remains."""
    settings = get_settings()
    messages = state.get("messages") or []
    if not messages:
        return "clean"
    last = messages[-1]
    if getattr(last, "tool_calls", None) and state.get("tool_calls_used", 0) < settings.MAX_TOOL_CALLS_PER_RUN:
        return "tools"
    return "clean"


def route_after_clean(state: SaviState) -> Literal["broaden", "dispatch"]:
    """Route to `broaden` if relevant postings < threshold and retries < MAX_RETRIES."""
    settings = get_settings()
    postings = state.get("postings") or []
    enough = len(postings) >= settings.MIN_RELEVANT_POSTINGS
    if not enough and state.get("retry_count", 0) < settings.MAX_RETRIES:
        return "broaden"
    return "dispatch"


def route_after_dispatch(state: SaviState) -> list[Send] | Literal["compute_facts"]:
    """Fan out postings in batches of `BATCH_SIZE` via LangGraph `Send` API."""
    settings = get_settings()
    postings = state.get("postings") or []
    if not postings:
        return "compute_facts"

    batch_size = settings.BATCH_SIZE
    req = state.get("request")
    role_name = req.role if req is not None else "Target Role"
    run_id = state.get("run_id", "")

    sends: list[Send] = []
    for idx, start in enumerate(range(0, len(postings), batch_size)):
        batch = postings[start : start + batch_size]
        sends.append(
            Send(
                "extract_batch",
                {
                    "run_id": run_id,
                    "batch_index": idx,
                    "role": role_name,
                    "postings": batch,
                },
            )
        )
    return sends


def route_after_verify(state: SaviState) -> Literal["finalize", "write_brief"]:
    """Route to `finalize` if verifier passed, else retry `write_brief`."""
    verification = state.get("verification") or {}
    if verification.get("passed"):
        return "finalize"
    return "write_brief"
