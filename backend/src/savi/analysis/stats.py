"""Descriptive statistics, salary histogram, recency buckets, and employer normalization."""

from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Any

import numpy as np

from savi.agent.state import Posting
from savi.analysis.salary import SalaryAnalysis

_CORP_SUFFIX_RE = re.compile(
    r",?\s+\b(pvt\.?\s*ltd\.?|private\s+limited|limited|ltd\.?|inc\.?|llc|l\.l\.c\.?|corp\.?|corporation|co\.?|gmbh|plc)\b\.?$",
    re.IGNORECASE,
)


def normalise_company_name(name: str) -> str:
    """Strip common corporate suffixes while preserving readable capitalization."""
    cleaned = " ".join((name or "Unknown").split())
    for _ in range(2):
        cleaned = _CORP_SUFFIX_RE.sub("", cleaned).strip(" ,.-")
    return cleaned or name.strip() or "Unknown"


def compute_salary_stats(salary_analysis: SalaryAnalysis) -> dict[str, Any]:
    """Compute NumPy median, P25, P75, IQR, and an 8-12 bucket histogram."""
    vals = [r.annual_amount for r in salary_analysis.annual_values]
    if not vals:
        return {
            "n": 0,
            "median": None,
            "p25": None,
            "p75": None,
            "iqr": None,
            "iqr_over_median": None,
            "histogram": [],
        }

    arr = np.array(vals, dtype=float)
    median = float(np.median(arr))
    p25, p75 = [float(x) for x in np.percentile(arr, [25, 75], method="linear")]
    iqr = max(0.0, p75 - p25)
    iqr_ratio = (iqr / median) if median > 0 else 0.0

    # Build 8-10 histogram buckets with rounded boundaries
    vmin = float(arr.min())
    vmax = float(arr.max())
    histogram: list[dict[str, Any]] = []
    if vmax <= vmin:
        histogram.append({"bucket_min": round(vmin), "bucket_max": round(vmax), "count": len(vals)})
    else:
        num_bins = min(10, max(8, len(set(vals))))
        if num_bins < 2:
            num_bins = 2
        counts, edges = np.histogram(arr, bins=num_bins)
        for idx, count in enumerate(counts):
            histogram.append(
                {
                    "bucket_min": round(float(edges[idx])),
                    "bucket_max": round(float(edges[idx + 1])),
                    "count": int(count),
                }
            )

    return {
        "n": len(vals),
        "median": round(median, 2),
        "p25": round(p25, 2),
        "p75": round(p75, 2),
        "iqr": round(iqr, 2),
        "iqr_over_median": round(iqr_ratio, 3),
        "histogram": histogram,
    }


def compute_recency_buckets(postings: list[Posting], reference_dt: datetime | None = None) -> dict[str, Any]:
    """Bucket postings by age (`<=7`, `8-14`, `15-30`, `31+` days) and track <=14d IDs."""
    parsed_dates: list[tuple[Posting, datetime]] = []
    for p in postings:
        if not p.created:
            continue
        try:
            dt = datetime.fromisoformat(p.created.replace("Z", "+00:00"))
            parsed_dates.append((p, dt))
        except ValueError:
            continue

    now = reference_dt or datetime.now(UTC)
    if parsed_dates:
        # Ensure reference date is at least newest posting if running against historical fixtures
        newest = max(dt for _, dt in parsed_dates)
        if newest > now:
            now = newest

    b_7: list[str] = []
    b_14: list[str] = []
    b_30: list[str] = []
    b_31p: list[str] = []

    for p, dt in parsed_dates:
        age_days = max(0, (now - dt).days)
        if age_days <= 7:
            b_7.append(p.posting_id)
        elif age_days <= 14:
            b_14.append(p.posting_id)
        elif age_days <= 30:
            b_30.append(p.posting_id)
        else:
            b_31p.append(p.posting_id)

    last_14_ids = b_7 + b_14
    date_from = min((dt for _, dt in parsed_dates), default=now).date().isoformat()
    date_to = max((dt for _, dt in parsed_dates), default=now).date().isoformat()

    return {
        "buckets": {
            "0_7": len(b_7),
            "8_14": len(b_14),
            "15_30": len(b_30),
            "31_plus": len(b_31p),
        },
        "last_14_ids": last_14_ids,
        "data_window": {"from": date_from, "to": date_to},
    }


def compute_top_employers(postings: list[Posting], limit: int = 8) -> tuple[list[dict[str, Any]], int]:
    """Return top employers (normalised) with posting IDs and total distinct employers."""
    groups: dict[str, dict[str, Any]] = {}
    for p in postings:
        norm = normalise_company_name(p.company)
        key = norm.lower()
        if key not in groups:
            groups[key] = {"name": norm, "n": 0, "posting_ids": []}
        groups[key]["n"] += 1
        groups[key]["posting_ids"].append(p.posting_id)

    ranked = sorted(groups.values(), key=lambda g: (-g["n"], g["name"]))
    return ranked[:limit], len(groups)
