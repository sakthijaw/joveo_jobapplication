"""Fact-slot extraction, stray-digit detection, and deterministic slot rendering."""

from __future__ import annotations

import re

from savi.agent.state import Fact

_SLOT_RE = re.compile(r"\{(F\d+)\}")
_DIGIT_RE = re.compile(r"\d")


def extract_slot_ids(text: str) -> list[str]:
    """Return ordered list of `{F#}` slot IDs appearing in `text`."""
    return _SLOT_RE.findall(text or "")


def find_stray_digits(text: str, allowed_phrases: list[str] | None = None) -> list[str]:
    """Find any raw digits outside `{F#}` tokens and allowed user role/location phrases."""
    cleaned = _SLOT_RE.sub("", text or "")
    for phrase in allowed_phrases or []:
        if phrase:
            cleaned = cleaned.replace(phrase, "")
    return _DIGIT_RE.findall(cleaned)


def render_slots(text: str, facts_by_id: dict[str, Fact]) -> str:
    """Replace `{F#}` placeholders with the deterministic `fact.display` value."""

    def _replace(match: re.Match[str]) -> str:
        fid = match.group(1)
        fact = facts_by_id.get(fid)
        return fact.display if fact is not None else match.group(0)

    return _SLOT_RE.sub(_replace, text or "")
