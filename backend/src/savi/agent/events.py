"""Custom event emission helpers using LangGraph `get_stream_writer()`."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from langgraph.config import get_stream_writer

from savi.logging import get_logger

log = get_logger(__name__)

NODE_LABELS: dict[str, tuple[str, str, int]] = {
    "intake": ("Reading your request", "intake · LLM structured parse + Store recall", 1),
    "clarity_gate": ("Checking what's unclear", "clarity_gate · rule-based router", 2),
    "clarify": ("Asking you a quick question", "clarify · interrupt()", 2),
    "plan": ("Planning the search", "plan · LLM → SearchPlan", 3),
    "approve_plan": ("Waiting for your OK", "approve_plan · interrupt()", 3),
    "fetch_agent": ("Collecting job posts", "fetch_agent · LLM + search_jobs @tool", 4),
    "tools": ("Collecting job posts", "ToolNode · Adzuna", 4),
    "clean": ("Removing duplicates and noise", "clean · dedupe + relevance gate", 5),
    "broaden": ("Widening the search", "broaden · ladder step", 5),
    "dispatch": ("Reading job descriptions", "dispatch · Send() fan-out", 6),
    "extract_batch": ("Reading job descriptions", "extract_batch · worker LLM", 6),
    "compute_facts": ("Crunching the numbers", "compute_facts · Python stats", 7),
    "write_brief": ("Writing your brief", "write_brief · LLM fact-slot writer", 8),
    "verify_brief": ("Fact-checking every number", "verify_brief · deterministic verifier", 9),
    "finalize": ("Your brief is ready", "finalize · render + save + memory", 9),
}


def emit(event_type: str, node: str | None, data: dict[str, Any]) -> None:
    """Emit a custom stream event through LangGraph's stream writer (safe no-op outside graph)."""
    payload = {
        "type": event_type,
        "node": node,
        "ts": datetime.now(UTC).isoformat(),
        "data": data,
    }
    try:
        writer = get_stream_writer()
        if writer is not None:
            writer(payload)
    except Exception:
        # Running outside a LangGraph streaming context (e.g. direct unit test call)
        log.debug("emit_outside_stream", event_type=event_type, node=node)


def emit_node_started(node: str) -> None:
    """Emit standard `node_started` event using contract labels."""
    simple, tech, station = NODE_LABELS.get(node, (node, node, 1))
    emit(
        "node_started",
        node,
        {"label_simple": simple, "label_tech": tech, "station": station},
    )


def emit_node_completed(node: str, duration_ms: int, summary_simple: str, summary_tech: str) -> None:
    """Emit standard `node_completed` event."""
    emit(
        "node_completed",
        node,
        {
            "duration_ms": duration_ms,
            "summary_simple": summary_simple,
            "summary_tech": summary_tech,
        },
    )


def emit_node_progress(
    node: str,
    message_simple: str,
    message_tech: str,
    metrics: dict[str, int | float] | None = None,
) -> None:
    """Emit `node_progress` event."""
    data: dict[str, Any] = {"message_simple": message_simple, "message_tech": message_tech}
    if metrics:
        data["metrics"] = metrics
    emit("node_progress", node, data)


def emit_warning(node: str | None, code: str, message: str) -> None:
    """Emit non-fatal `warning` event."""
    emit("warning", node, {"code": code, "message": message})
