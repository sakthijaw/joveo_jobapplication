"""Deterministic ordered Fact table builder (`F1..Fn`) with full provenance."""

from __future__ import annotations

from typing import Any

from savi.agent.state import Fact, Posting
from savi.analysis.confidence import (
    confidence_tag,
    demand_consistency_ok,
    salary_consistency_ok,
    skill_consistency_ok,
)
from savi.analysis.fx import format_money
from savi.analysis.salary import SalaryAnalysis
from savi.analysis.skills import SkillAnalysis


def build_facts(
    *,
    postings: list[Posting],
    currency: str,
    salary_analysis: SalaryAnalysis,
    salary_stats: dict[str, Any],
    recency: dict[str, Any],
    top_employers: list[dict[str, Any]],
    distinct_employers: int,
    skill_analysis: SkillAnalysis,
    outlook: dict[str, Any],
) -> list[Fact]:
    """Create ordered `Fact` list per spec §9.7."""
    facts: list[Fact] = []
    all_pids = [p.posting_id for p in postings]
    n_rel = len(postings)
    demand_ok = demand_consistency_ok(distinct_employers)

    def _add(
        label: str,
        value: float | str,
        display: str,
        unit: str,
        n: int,
        method: str,
        posting_ids: list[str],
        conf: str,
    ) -> None:
        fid = f"F{len(facts) + 1}"
        facts.append(
            Fact(
                id=fid,
                label=label,
                value=value,
                display=display,
                unit=unit,
                n=n,
                method=method,
                posting_ids=posting_ids,
                confidence=conf,  # type: ignore[arg-type]
            )
        )

    # F1: Relevant postings
    _add(
        "Relevant active postings",
        n_rel,
        f"{n_rel}",
        "postings",
        n_rel,
        "deduplicated and title-relevance filtered postings",
        all_pids,
        confidence_tag(n_rel, demand_ok),
    )

    # F2: Postings in last 14 days
    last14_ids = recency["last_14_ids"]
    last14_pct = round((len(last14_ids) / max(1, n_rel)) * 100.0, 1) if n_rel else 0.0
    _add(
        "Postings from last 14 days",
        len(last14_ids),
        f"{len(last14_ids)} ({round(last14_pct)}%)",
        "postings",
        len(last14_ids),
        "postings created within 14 days of newest capture",
        last14_ids,
        confidence_tag(n_rel, demand_ok),
    )

    # F3..F5: Top 3 employers
    for idx, emp in enumerate(top_employers[:3], 1):
        _add(
            f"Top employer #{idx} ({emp['name']})",
            emp["n"],
            f"{emp['name']} ({emp['n']})",
            "postings",
            emp["n"],
            f"normalised employer posting count rank #{idx}",
            emp["posting_ids"],
            confidence_tag(n_rel, demand_ok),
        )

    # Disclosed-salary share
    disclosed_n = salary_stats["n"]
    disclosed_pct = round((disclosed_n / max(1, n_rel)) * 100.0, 1) if n_rel else 0.0
    _add(
        "Disclosed-salary share",
        disclosed_pct,
        f"{round(disclosed_pct)}%",
        "%",
        disclosed_n,
        "share of relevant postings with non-predicted salary",
        salary_analysis.disclosed_posting_ids,
        confidence_tag(n_rel, salary_consistency_ok(disclosed_n, salary_stats["iqr_over_median"])),
    )

    # Predicted-salary count
    pred_ids = [p.posting_id for p in postings if p.salary_is_predicted]
    _add(
        "Estimated (predicted) salary count",
        salary_analysis.predicted_count,
        f"{salary_analysis.predicted_count}",
        "postings",
        salary_analysis.predicted_count,
        "Adzuna-predicted salaries excluded from pay statistics",
        pred_ids,
        confidence_tag(n_rel, True),
    )

    # Salary metrics when disclosed salaries exist
    sal_conf = confidence_tag(
        disclosed_n,
        salary_consistency_ok(disclosed_n, salary_stats["iqr_over_median"]),
    )
    if disclosed_n > 0 and salary_stats["median"] is not None:
        med = float(salary_stats["median"])
        p25 = float(salary_stats["p25"])
        p75 = float(salary_stats["p75"])
        iqr_ratio = float(salary_stats["iqr_over_median"])
        _add(
            "Median annual pay",
            med,
            format_money(med, currency),
            f"{currency}/year",
            disclosed_n,
            f"median of {disclosed_n} disclosed, non-predicted annualised salaries",
            salary_analysis.disclosed_posting_ids,
            sal_conf,
        )
        _add(
            "25th percentile annual pay (P25)",
            p25,
            format_money(p25, currency),
            f"{currency}/year",
            disclosed_n,
            "NumPy linear P25 of disclosed annualised salaries",
            salary_analysis.disclosed_posting_ids,
            sal_conf,
        )
        _add(
            "75th percentile annual pay (P75)",
            p75,
            format_money(p75, currency),
            f"{currency}/year",
            disclosed_n,
            "NumPy linear P75 of disclosed annualised salaries",
            salary_analysis.disclosed_posting_ids,
            sal_conf,
        )
        _add(
            "Salary spread (IQR / median)",
            iqr_ratio,
            f"{iqr_ratio:.2f}",
            "ratio",
            disclosed_n,
            "(P75 - P25) / median of disclosed salaries",
            salary_analysis.disclosed_posting_ids,
            sal_conf,
        )

    # Top 5 skill shares
    for sk in skill_analysis.lead_skills[:5]:
        _add(
            f"Skill share: {sk.skill}",
            sk.share_pct,
            f"{round(sk.share_pct)}%",
            "%",
            sk.count,
            f"unique postings mentioning {sk.skill} / {n_rel} analysed postings",
            sk.posting_ids,
            confidence_tag(n_rel, skill_consistency_ok(sk.share_pct)),
        )

    # Outlook score
    _add(
        "Hiring outlook score",
        outlook["score"],
        f"{round(outlook['score'])}/100",
        "score",
        n_rel,
        "0.35*volume + 0.20*freshness + 0.25*employer_spread + 0.20*repost_rate",
        all_pids,
        confidence_tag(n_rel, demand_ok),
    )

    # Data window
    win = recency["data_window"]
    _add(
        "Posting capture window",
        f"{win['from']} to {win['to']}",
        f"{win['from']} to {win['to']}",
        "date_range",
        n_rel,
        "earliest to newest posting creation date in dataset",
        all_pids,
        confidence_tag(n_rel, demand_ok),
    )

    return facts
