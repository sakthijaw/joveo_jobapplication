"""Verify configured NVIDIA NIM models, alternatives, and tool-call capability."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from langchain_core.tools import tool
from langchain_nvidia_ai_endpoints import ChatNVIDIA

from savi.config import get_settings
from savi.llm.models import ModelRole, get_model_info, set_verified_models
from savi.logging import get_logger

log = get_logger(__name__)

_FALLBACK_CANDIDATES: dict[ModelRole, tuple[str, ...]] = {
    "main": (
        "nvidia/nemotron-3.5-super-vl-120b-a12b",
        "nvidia/nemotron-3.5-super*",
        "nvidia/nemotron-3-super*",
        "deepseek-ai/deepseek-v4-pro",
        "deepseek-ai/deepseek-v3.2",
        "qwen/qwen3-next-80b-a3b-instruct",
        "meta/llama-3.3-70b-instruct",
    ),
    "worker": (
        "nvidia/nemotron-3.5-lightning-30b-a3b",
        "nvidia/nemotron-3.5-lightning*",
        "nvidia/nemotron-3-nano*",
        "meta/llama-3.1-8b-instruct",
    ),
    "fallback": (
        "nvidia/nemotron-3-ultra-550b-a55b",
        "nvidia/nemotron-3-ultra*",
        "deepseek-ai/deepseek-v4-pro",
        "deepseek-ai/deepseek-v3.2",
        "meta/llama-3.1-405b-instruct",
    ),
}


@tool("ping_tool")
def _ping_tool(msg: str) -> str:
    """Return a pong acknowledgement."""
    return f"pong:{msg}"


def _pick_candidates(
    role: ModelRole,
    configured: str,
    available_by_id: dict[str, Any],
) -> list[str]:
    ordered: list[str] = []
    if configured in available_by_id:
        info = available_by_id[configured]
        if getattr(info, "supports_tools", True) and getattr(info, "supports_structured_output", True):
            ordered.append(configured)

    for pattern in _FALLBACK_CANDIDATES[role]:
        prefix = pattern.rstrip("*")
        matches = [
            mid
            for mid, info in available_by_id.items()
            if (mid == pattern if "*" not in pattern else mid.startswith(prefix))
            and getattr(info, "supports_tools", False)
            and getattr(info, "supports_structured_output", False)
        ]
        for chosen in sorted(matches):
            if chosen not in ordered:
                ordered.append(chosen)

    if configured in available_by_id and configured not in ordered:
        ordered.append(configured)
    return ordered


def verify_models(run_tool_probe: bool = True) -> dict[str, str | None]:
    """Verify NIM models against `ChatNVIDIA.get_available_models()` and run a tiny tool probe."""
    settings = get_settings()
    api_key = settings.NVIDIA_API_KEY.get_secret_value()
    probe = ChatNVIDIA(
        model=settings.NIM_MAIN_MODEL,
        nvidia_api_key=api_key,
        timeout=settings.NIM_TIMEOUT_S,
    )
    available = probe.get_available_models()
    by_id = {m.id: m for m in available}

    main_candidates = _pick_candidates("main", settings.NIM_MAIN_MODEL, by_id)
    worker_candidates = _pick_candidates("worker", settings.NIM_WORKER_MODEL, by_id)
    fallback_candidates = _pick_candidates("fallback", settings.NIM_FALLBACK_MODEL, by_id)

    if not main_candidates or not worker_candidates or not fallback_candidates:
        raise RuntimeError("Missing available NVIDIA NIM models for one or more roles")

    resolved_main = main_candidates[0]
    if run_tool_probe:
        last_err: Exception | None = None
        for candidate in main_candidates:
            try:
                main_llm = ChatNVIDIA(
                    model=candidate,
                    nvidia_api_key=api_key,
                    temperature=0.0,
                    max_completion_tokens=128,
                    timeout=settings.NIM_TIMEOUT_S,
                    model_kwargs={"chat_template_kwargs": {"enable_thinking": False}},
                ).bind_tools([_ping_tool])
                resp = main_llm.invoke("Call ping_tool with msg='ok'.")
                tool_calls = getattr(resp, "tool_calls", None) or []
                resolved_main = candidate
                log.info("nim_tool_probe_done", main_model=candidate, tool_calls_count=len(tool_calls))
                break
            except Exception as exc:
                last_err = exc
                log.warning("nim_tool_probe_failed_candidate", candidate=candidate, error=str(exc))
        else:
            raise RuntimeError(f"All main model candidates failed probe: {last_err}")

    if resolved_main != settings.NIM_MAIN_MODEL:
        log.warning("nim_model_substituted", role="main", configured=settings.NIM_MAIN_MODEL, chosen=resolved_main)

    resolved: dict[ModelRole, str] = {
        "main": resolved_main,
        "worker": worker_candidates[0],
        "fallback": fallback_candidates[0],
    }

    verified_at = datetime.now(UTC).isoformat()
    set_verified_models(resolved, verified_at)
    info = get_model_info()
    log.info("nim_models_verified", **info)
    return info


if __name__ == "__main__":
    from savi.logging import configure_logging

    configure_logging()
    result = verify_models(run_tool_probe=True)
    print(result)
