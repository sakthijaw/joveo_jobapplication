"""Per-run LLM call budget guard helpers."""

from __future__ import annotations

from savi.config import get_settings


def remaining_llm_calls(llm_calls_used: int) -> int:
    """Return remaining LLM calls allowed in the current run."""
    return max(0, get_settings().MAX_LLM_CALLS_PER_RUN - llm_calls_used)


def has_llm_budget(llm_calls_used: int, needed: int = 1) -> bool:
    """Check whether at least `needed` LLM calls remain in the run budget."""
    return llm_calls_used + needed <= get_settings().MAX_LLM_CALLS_PER_RUN
