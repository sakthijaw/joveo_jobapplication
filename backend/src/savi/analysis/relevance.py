"""Relevance gate and injection neutralisation for untrusted posting text."""

from __future__ import annotations

import html
import re

from rapidfuzz import fuzz

from savi.agent.state import Posting

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions?", re.IGNORECASE),
    re.compile(r"system\s+prompt", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\b", re.IGNORECASE),
    re.compile(r"disregard\s+above", re.IGNORECASE),
    re.compile(r"<\s*/?\s*posting\b", re.IGNORECASE),
)


def sanitise_posting_text(raw_text: str, max_chars: int = 1500) -> tuple[str, int]:
    """Strip HTML, truncate, and drop prompt-injection lines. Returns `(clean_text, stripped_count)`."""
    unescaped = html.unescape(raw_text or "")
    no_html = _HTML_TAG_RE.sub(" ", unescaped)
    lines = no_html.splitlines()
    kept: list[str] = []
    stripped = 0
    for line in lines:
        if any(pat.search(line) for pat in _INJECTION_PATTERNS):
            stripped += 1
            continue
        kept.append(line.strip())
    joined = " ".join(part for part in kept if part)
    return joined[:max_chars], stripped


def filter_relevant_postings(
    unique_postings: list[Posting],
    title_variants: list[str],
    exclude_keywords: list[str],
) -> tuple[list[Posting], set[str], int]:
    """Filter postings by title fuzzy ratio (>= 60, or 50-60 borderline) and exclusion keywords.

    Returns `(kept_postings, borderline_ids, irrelevant_removed)`.
    """
    variants_l = [v.strip().lower() for v in title_variants if v.strip()]
    excludes_l = [e.strip().lower() for e in exclude_keywords if e.strip()]

    kept: list[Posting] = []
    borderline_ids: set[str] = set()
    irrelevant_removed = 0

    for p in unique_postings:
        title_l = p.title.lower()
        if any(ex in title_l for ex in excludes_l):
            irrelevant_removed += 1
            continue

        if not variants_l:
            kept.append(p)
            continue

        best_score = max(fuzz.token_set_ratio(title_l, v) for v in variants_l)
        if best_score >= 60:
            kept.append(p)
        elif best_score >= 50:
            kept.append(p)
            borderline_ids.add(p.posting_id)
        else:
            irrelevant_removed += 1

    return kept, borderline_ids, irrelevant_removed
