"""Deterministic salary selection, period normalisation, annualisation, and outlier trimming."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

import numpy as np

from savi.agent.state import Extraction, Posting
from savi.analysis.fx import convert_currency, fx_note

_HOURLY_RE = re.compile(r"\b(per\s+hour|/hr\b|/hour\b|hourly\b)", re.IGNORECASE)
_DAILY_RE = re.compile(r"\b(per\s+day|/day\b|daily\b)", re.IGNORECASE)
_MONTHLY_RE = re.compile(r"\b(per\s+month|/mo\b|/month\b|p\.m\.|monthly\b)", re.IGNORECASE)
_ANNUAL_RE = re.compile(r"\b(per\s+annum|p\.a\.|per\s+year|/yr\b|/year\b|annual\b|lpa\b)", re.IGNORECASE)


@dataclass
class SalaryRecord:
    posting_id: str
    annual_amount: float
    period_source: str  # explicit | hint | magnitude


@dataclass
class SalaryAnalysis:
    annual_values: list[SalaryRecord] = field(default_factory=list)
    disclosed_posting_ids: list[str] = field(default_factory=list)
    predicted_count: int = 0
    outliers_dropped: int = 0
    inferred_by_magnitude: int = 0
    fx_converted: bool = False
    assumptions: list[str] = field(default_factory=list)


def _detect_explicit_period(text: str) -> str | None:
    if _HOURLY_RE.search(text):
        return "hour"
    if _DAILY_RE.search(text):
        return "day"
    if _MONTHLY_RE.search(text):
        return "month"
    if _ANNUAL_RE.search(text):
        return "year"
    return None


def _infer_period_by_magnitude(amount: float, currency: str) -> str:
    cur = currency.upper()
    if cur == "INR":
        if amount < 2_000:
            return "hour"
        if amount < 200_000:
            return "month"
        return "year"
    if amount < 200:
        return "hour"
    if amount < 15_000:
        return "month"
    return "year"


def _annualise(amount: float, period: str) -> float:
    if period == "hour":
        return amount * 2_080.0
    if period == "day":
        return amount * 260.0
    if period == "month":
        return amount * 12.0
    return amount


def analyse_salaries(
    postings: list[Posting],
    extractions_by_id: dict[str, Extraction],
    source_currency: str,
    target_currency: str,
) -> SalaryAnalysis:
    """Compute annualised disclosed salaries (excluding Adzuna-predicted values)."""
    result = SalaryAnalysis()
    records: list[SalaryRecord] = []

    for p in postings:
        has_sal = p.salary_min is not None or p.salary_max is not None
        if not has_sal:
            continue
        if p.salary_is_predicted:
            result.predicted_count += 1
            continue

        if p.salary_min is not None and p.salary_max is not None:
            raw_val = (p.salary_min + p.salary_max) / 2.0
        else:
            raw_val = float(p.salary_min if p.salary_min is not None else (p.salary_max or 0.0))

        if raw_val <= 0:
            continue

        text_blob = f"{p.title} {p.description}"
        explicit = _detect_explicit_period(text_blob)
        ext = extractions_by_id.get(p.posting_id)
        hint = ext.salary_period_hint if ext and ext.salary_period_hint != "unknown" else None

        if explicit:
            period = explicit
            src = "explicit"
        elif hint:
            period = hint
            src = "hint"
        else:
            period = _infer_period_by_magnitude(raw_val, source_currency)
            src = "magnitude"
            result.inferred_by_magnitude += 1

        annual = _annualise(raw_val, period)
        converted_val, was_fx = convert_currency(annual, source_currency, target_currency)
        if was_fx:
            result.fx_converted = True

        records.append(SalaryRecord(posting_id=p.posting_id, annual_amount=converted_val, period_source=src))

    # Outlier trimming outside [P1, P99] when n >= 50
    if len(records) >= 50:
        arr = np.array([r.annual_amount for r in records], dtype=float)
        p1, p99 = np.percentile(arr, [1, 99], method="linear")
        kept = [r for r in records if p1 <= r.annual_amount <= p99]
        dropped = len(records) - len(kept)
        if dropped > 0:
            result.outliers_dropped = dropped
            result.assumptions.append(f"Trimmed {dropped} salary outlier(s) outside [P1, P99].")
            records = kept

    result.annual_values = records
    result.disclosed_posting_ids = [r.posting_id for r in records]

    if result.inferred_by_magnitude > 0:
        result.assumptions.append(
            f"{result.inferred_by_magnitude} salaries had no stated period; inferred by magnitude."
        )
    if result.fx_converted:
        result.assumptions.append(f"Salaries {fx_note()} ({source_currency} -> {target_currency}).")

    return result
