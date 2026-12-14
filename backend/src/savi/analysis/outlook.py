"""Deterministic Hiring Outlook scoring (0-100) and label thresholds."""

from __future__ import annotations

import math
from typing import Any, Literal

OutlookLabel = Literal["Favourable", "Competitive", "Hard to fill"]


def compute_outlook(
    *,
    relevant_count: int,
    max_days_old: int,
    last_14_count: int,
    unique_employers: int,
    reposts_detected: int,
) -> dict[str, Any]:
    """Compute demand-side Hiring Outlook score and signals per spec §9.6."""
    relevant_per_30d = relevant_count * (30.0 / max(1, max_days_old))
    volume = min(100.0, 100.0 * math.log10(1.0 + relevant_per_30d) / math.log10(1.0 + 500.0))
    freshness = (last_14_count / max(1, relevant_count)) * 100.0 if relevant_count > 0 else 0.0
    employer_spread = min(100.0, 100.0 * (unique_employers / max(1, relevant_count)) * 1.5) if relevant_count > 0 else 0.0
    repost_rate = min(100.0, 100.0 * (reposts_detected / max(1, relevant_count)) * 4.0) if relevant_count > 0 else 0.0

    score = 0.35 * volume + 0.20 * freshness + 0.25 * employer_spread + 0.20 * repost_rate
    score_rounded = round(max(0.0, min(100.0, score)), 1)

    if score_rounded < 40.0:
        label: OutlookLabel = "Favourable"
    elif score_rounded < 70.0:
        label = "Competitive"
    else:
        label = "Hard to fill"

    return {
        "label": label,
        "score": score_rounded,
        "signals": {
            "volume": round(volume, 1),
            "freshness": round(freshness, 1),
            "employer_spread": round(employer_spread, 1),
            "repost_rate": round(repost_rate, 1),
        },
    }
