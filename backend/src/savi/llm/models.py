"""NVIDIA NIM LLM factory and role configuration."""

from __future__ import annotations

from typing import Any, Literal

from langchain_nvidia_ai_endpoints import ChatNVIDIA

from savi.config import get_settings

ModelRole = Literal["main", "worker", "fallback"]

# Runtime-verified model overrides populated by `verify_models()`.
_verified_models: dict[ModelRole, str] = {}
_verified_at: str | None = None


def set_verified_models(models: dict[ModelRole, str], verified_at: str) -> None:
    """Store verified model IDs for the current process."""
    global _verified_at
    _verified_models.clear()
    _verified_models.update(models)
    _verified_at = verified_at


def get_model_info() -> dict[str, str | None]:
    """Return active model IDs and verification timestamp."""
    settings = get_settings()
    return {
        "main": _verified_models.get("main", settings.NIM_MAIN_MODEL),
        "worker": _verified_models.get("worker", settings.NIM_WORKER_MODEL),
        "fallback": _verified_models.get("fallback", settings.NIM_FALLBACK_MODEL),
        "verified_at": _verified_at,
    }


def get_model_name(role: ModelRole) -> str:
    """Resolve the active model name for a logical role."""
    settings = get_settings()
    if role in _verified_models:
        return _verified_models[role]
    if role == "main":
        return settings.NIM_MAIN_MODEL
    if role == "worker":
        return settings.NIM_WORKER_MODEL
    return settings.NIM_FALLBACK_MODEL


def get_llm(
    role: ModelRole = "main",
    temperature: float = 0.2,
    max_completion_tokens: int = 2048,
    disable_thinking: bool = True,
) -> ChatNVIDIA:
    """Construct a configured ChatNVIDIA client for the requested role."""
    settings = get_settings()
    model_name = get_model_name(role)

    model_kwargs: dict[str, Any] = {}
    if disable_thinking and ("nemotron" in model_name or "qwen3" in model_name):
        model_kwargs["chat_template_kwargs"] = {"enable_thinking": False}

    return ChatNVIDIA(
        model=model_name,
        nvidia_api_key=settings.NVIDIA_API_KEY.get_secret_value(),
        temperature=temperature,
        max_completion_tokens=max_completion_tokens,
        timeout=settings.NIM_TIMEOUT_S,
        model_kwargs=model_kwargs if model_kwargs else None,
    )
