"""Structured LLM invocation with validation-repair retry, fallback model, and tenacity backoff."""

from __future__ import annotations

import json
import re
from typing import Any, TypeVar

from langchain_core.exceptions import OutputParserException
from langchain_core.messages import BaseMessage, HumanMessage
from pydantic import BaseModel, ValidationError
from tenacity import AsyncRetrying, retry_if_exception, stop_after_attempt, wait_exponential_jitter

from savi.config import get_settings
from savi.llm.budget import consume_call
from savi.llm.models import ModelRole, get_llm, get_model_name
from savi.logging import get_logger

log = get_logger(__name__)

T = TypeVar("T", bound=BaseModel)

_JSON_BLOCK_RE = re.compile(r"```(?:json)?\s*([\s\S]*?)```", re.IGNORECASE)


class StructuredOutputError(Exception):
    """Raised when structured output fails across primary, repair, and fallback attempts."""


class LLMBudgetExceededError(Exception):
    """Raised when a run exceeds `MAX_LLM_CALLS_PER_RUN`."""


def _is_transient_llm_error(exc: BaseException) -> bool:
    msg = str(exc).lower()
    return any(tok in msg for tok in ("429", "500", "502", "503", "504", "timeout", "timed out", "connection"))


def _extract_json_fallback(raw_text: str, schema: type[T]) -> T | None:
    """Attempt best-effort JSON extraction if a provider returns raw JSON text."""
    text = raw_text.strip()
    m = _JSON_BLOCK_RE.search(text)
    if m:
        text = m.group(1).strip()
    if not text.startswith("{") and not text.startswith("["):
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            text = text[start : end + 1]
    try:
        data = json.loads(text)
        return schema.model_validate(data)
    except Exception:
        return None


async def _call_once_with_retry(
    schema: type[T],
    messages: list[BaseMessage],
    role: ModelRole,
    temperature: float,
    max_completion_tokens: int,
    disable_thinking: bool,
    llm_override: Any | None = None,
) -> T:
    llm = llm_override or get_llm(
        role=role,
        temperature=temperature,
        max_completion_tokens=max_completion_tokens,
        disable_thinking=disable_thinking,
    )
    structured_llm = llm.with_structured_output(schema)

    async for attempt in AsyncRetrying(
        stop=stop_after_attempt(3),
        wait=wait_exponential_jitter(initial=1.0, max=6.0),
        retry=retry_if_exception(_is_transient_llm_error),
        reraise=True,
    ):
        with attempt:
            consume_call()
            result = await structured_llm.ainvoke(messages)
            if result is None:
                raise OutputParserException("Model returned None for structured output")
            if isinstance(result, schema):
                return result
            if isinstance(result, dict):
                return schema.model_validate(result)
            if isinstance(result, str):
                parsed = _extract_json_fallback(result, schema)
                if parsed is not None:
                    return parsed
            raise OutputParserException(f"Unexpected structured output type: {type(result)}")

    raise OutputParserException("Structured output call exited retry loop without result")


async def invoke_structured(
    schema: type[T],
    messages: list[BaseMessage],
    *,
    role: ModelRole = "main",
    temperature: float = 0.2,
    max_completion_tokens: int = 2048,
    disable_thinking: bool = True,
    llm_calls_so_far: int = 0,
    llm_override: Any | None = None,
    fallback_override: Any | None = None,
) -> tuple[T, int, bool, str | None]:
    """Invoke structured output with repair retry + fallback model escalation.

    Returns `(parsed_model, calls_made, used_fallback, fallback_reason)`.
    """
    settings = get_settings()
    calls_made = 0

    def _check_budget() -> None:
        if llm_calls_so_far + calls_made >= settings.MAX_LLM_CALLS_PER_RUN:
            raise LLMBudgetExceededError(
                f"LLM call limit reached ({llm_calls_so_far + calls_made}/{settings.MAX_LLM_CALLS_PER_RUN})"
            )

    _check_budget()
    try:
        calls_made += 1
        res = await _call_once_with_retry(
            schema, messages, role, temperature, max_completion_tokens, disable_thinking, llm_override=llm_override
        )
        return res, calls_made, False, None
    except (ValidationError, OutputParserException, ValueError) as first_err:
        log.warning("structured_output_repair_retry", schema=schema.__name__, role=role, error=str(first_err)[:200])
        repair_msg = HumanMessage(
            content=(
                f"Your output failed validation: {str(first_err)[:400]}. "
                "Return only valid JSON matching the required schema."
            )
        )
        _check_budget()
        try:
            calls_made += 1
            res = await _call_once_with_retry(
                schema,
                [*messages, repair_msg],
                role,
                0.0,
                max_completion_tokens,
                disable_thinking,
                llm_override=llm_override,
            )
            return res, calls_made, False, None
        except (ValidationError, OutputParserException, ValueError) as second_err:
            log.warning(
                "structured_output_fallback_escalation",
                schema=schema.__name__,
                fallback_model=get_model_name("fallback"),
                error=str(second_err)[:200],
            )
            _check_budget()
            try:
                calls_made += 1
                res = await _call_once_with_retry(
                    schema,
                    [*messages, repair_msg],
                    "fallback",
                    0.0,
                    max_completion_tokens,
                    disable_thinking,
                    llm_override=fallback_override,
                )
                return res, calls_made, True, f"Primary {role} model failed schema validation twice"
            except Exception as third_err:
                raise StructuredOutputError(
                    f"Structured output failed for {schema.__name__}: {third_err}"
                ) from third_err
    except Exception as exc:
        # Transport / provider failure on primary -> try fallback once
        if _is_transient_llm_error(exc) or "410" in str(exc) or "404" in str(exc):
            log.warning("structured_output_provider_fallback", schema=schema.__name__, error=str(exc)[:200])
            _check_budget()
            try:
                calls_made += 1
                res = await _call_once_with_retry(
                    schema,
                    messages,
                    "fallback",
                    0.0,
                    max_completion_tokens,
                    disable_thinking,
                    llm_override=fallback_override,
                )
                return res, calls_made, True, f"Primary {role} model failed ({type(exc).__name__})"
            except Exception as fb_err:
                raise StructuredOutputError(f"Fallback failed for {schema.__name__}: {fb_err}") from fb_err
        raise StructuredOutputError(f"LLM invocation failed for {schema.__name__}: {exc}") from exc
