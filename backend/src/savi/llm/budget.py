"""Per-run LLM call budget guard helpers."""

from __future__ import annotations

from contextvars import ContextVar
from dataclasses import dataclass

from savi.config import get_settings


@dataclass
class RunCallBudget:
    """Shared by parallel child tasks; synchronous reservation has no await race."""

    used: int = 0


active_budget: ContextVar[RunCallBudget | None] = ContextVar("savi_llm_budget", default=None)


def consume_call() -> None:
    """Reserve every actual provider attempt, including retries and Send workers."""
    budget = active_budget.get()
    if budget is not None:
        if budget.used >= get_settings().MAX_LLM_CALLS_PER_RUN:
            from savi.llm.structured import LLMBudgetExceededError

            raise LLMBudgetExceededError("Model call limit reached; continuing with checked evidence")
        budget.used += 1


def remaining_llm_calls(llm_calls_used: int) -> int:
    """Return remaining LLM calls allowed in the current run."""
    return max(0, get_settings().MAX_LLM_CALLS_PER_RUN - llm_calls_used)


def has_llm_budget(llm_calls_used: int, needed: int = 1) -> bool:
    """Check whether at least `needed` LLM calls remain in the run budget."""
    return llm_calls_used + needed <= get_settings().MAX_LLM_CALLS_PER_RUN
