"""Structured JSON logging with secret and PII redaction."""

from __future__ import annotations

import hashlib
import logging
import re
from collections.abc import MutableMapping
from typing import Any

import structlog

_SECRET_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"nvapi-[A-Za-z0-9_-]{12,}"),
    re.compile(r"mongodb\+srv://[^:\s]+:[^@\s]+@"),
    re.compile(r"\b[0-9a-f]{32}\b"),
    re.compile(r"Bearer\s+[A-Za-z0-9._-]+", re.IGNORECASE),
)

_SENSITIVE_KEYS: frozenset[str] = frozenset(
    {
        "password",
        "password_hash",
        "token",
        "jwt",
        "jwt_secret",
        "api_key",
        "nvidia_api_key",
        "adzuna_app_key",
        "app_key",
        "mongodb_uri",
        "cookie",
        "savi_session",
        "savi_csrf",
        "authorization",
    }
)

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def hash_pii(value: str) -> str:
    """Return a short deterministic SHA-256 digest for logs and audit records."""
    return hashlib.sha256(value.strip().lower().encode("utf-8")).hexdigest()[:16]


def _redact_string(text: str) -> str:
    out = text
    for pat in _SECRET_PATTERNS:
        out = pat.sub("[REDACTED]", out)
    out = _EMAIL_RE.sub(lambda m: f"email:{hash_pii(m.group(0))}", out)
    return out


def _redact_value(key: str, value: Any) -> Any:
    if key.lower() in _SENSITIVE_KEYS:
        return "[REDACTED]"
    if key.lower() == "email" and isinstance(value, str):
        return f"email:{hash_pii(value)}"
    if isinstance(value, str):
        return _redact_string(value)
    if isinstance(value, dict):
        return {str(k): _redact_value(str(k), v) for k, v in value.items()}
    if isinstance(value, list):
        return [_redact_value(key, item) for item in value]
    return value


def _redact_processor(_: Any, __: str, event_dict: MutableMapping[str, Any]) -> dict[str, Any]:
    return {str(k): _redact_value(str(k), v) for k, v in event_dict.items()}


def configure_logging(level: str = "INFO") -> None:
    """Configure structlog JSON output with redaction."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    logging.basicConfig(level=numeric_level, format="%(message)s")
    # Prevent httpx from logging query URLs (which contain app_key) at INFO level
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)

    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.stdlib.add_log_level,
            structlog.stdlib.add_logger_name,
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            structlog.processors.StackInfoRenderer(),
            structlog.processors.format_exc_info,
            _redact_processor,
            structlog.processors.JSONRenderer(),
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )


def get_logger(name: str = "savi") -> structlog.stdlib.BoundLogger:
    """Get a bound structlog logger."""
    return structlog.get_logger(name)
