"""Fair-hiring filter removing discriminatory language from generated recommendations/insights."""

from __future__ import annotations

import re

_FAIRNESS_RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("age_restriction", re.compile(r"\b(?:under|below|max(?:imum)?\s+age|aged?\s*\d+|young\s+candidates?|fresh\s+blood)\b", re.IGNORECASE)),
    ("gender_restriction", re.compile(r"\b(?:male\s+only|female\s+only|males?\s+preferred|females?\s+preferred|only\s+(?:men|women)|lady\s+candidate)\b", re.IGNORECASE)),
    ("marital_status", re.compile(r"\b(?:unmarried\s+only|single\s+candidates?|married\s+only)\b", re.IGNORECASE)),
    ("religion_caste", re.compile(r"\b(?:hindu|muslim|christian|sikh|brahmin|caste)\s+(?:only|preferred)\b", re.IGNORECASE)),
    ("nationality_restriction", re.compile(r"\b(?:local\s+citizens?\s+only|native\s+speakers?\s+only|citizenship\s+required)\b", re.IGNORECASE)),
)


def scrub_fairness(text: str) -> tuple[str, list[str]]:
    """Remove prohibited discriminatory phrases and return `(cleaned_text, removed_phrases)`."""
    cleaned = text or ""
    removed: list[str] = []
    for label, pattern in _FAIRNESS_RULES:
        for match in pattern.finditer(cleaned):
            removed.append(f"{label}: {match.group(0)}")
        cleaned = pattern.sub("", cleaned)
    cleaned = " ".join(cleaned.split())
    return cleaned, removed
