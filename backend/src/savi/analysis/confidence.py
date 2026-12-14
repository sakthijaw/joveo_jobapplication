"""Deterministic confidence tag assignment per Product Bible §6.6."""

from __future__ import annotations

from typing import Literal

Confidence = Literal["High", "Medium", "Low"]


def confidence_tag(n: int, consistency_ok: bool) -> Confidence:
    """Assign High / Medium / Low confidence strictly from sample size and consistency."""
    if n < 10:
        return "Low"
    if n >= 30 and consistency_ok:
        return "High"
    return "Medium"


def salary_consistency_ok(disclosed_count: int, iqr_over_median: float | None) -> bool:
    """Salary consistency requires >= 15 disclosed salaries and IQR/median <= 0.6."""
    if disclosed_count < 15 or iqr_over_median is None:
        return False
    return iqr_over_median <= 0.6


def skill_consistency_ok(share_pct: float) -> bool:
    """Skill consistency requires >= 25% share."""
    return share_pct >= 25.0


def demand_consistency_ok(distinct_employers: int) -> bool:
    """Demand consistency requires >= 5 distinct employers."""
    return distinct_employers >= 5
