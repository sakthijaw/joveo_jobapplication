"""Sanitised Markdown renderer for `MarketBrief`."""

from __future__ import annotations

import html
from typing import Any

import nh3


def _safe_text(val: Any) -> str:
    """Escape HTML tags and unsafe characters before embedding into Markdown."""
    raw = str(val or "")
    cleaned = nh3.clean(raw, tags=set())
    return html.unescape(cleaned).replace("\r", " ").strip()


def render_brief_markdown(brief: dict[str, Any]) -> str:
    """Render a `MarketBrief` dict into clean, printable Markdown."""
    meta = brief.get("meta") or {}
    rec = brief.get("recommendations") or {}
    band = rec.get("salary_band") or {}
    outlook = brief.get("hiring_outlook") or {}
    signals = outlook.get("signals") or {}
    notes = brief.get("run_notes") or {}
    postings_stats = notes.get("postings") or {}
    facts = brief.get("facts") or []

    lines: list[str] = [
        f"# Talent Market Brief: {_safe_text(meta.get('role'))} — {_safe_text(meta.get('location'))}",
        "",
        (
            f"**Country:** {_safe_text(str(meta.get('country', '')).upper())} · "
            f"**Currency:** {_safe_text(meta.get('currency'))} · "
            f"**Window:** {_safe_text((meta.get('data_window') or {}).get('from'))} to "
            f"{_safe_text((meta.get('data_window') or {}).get('to'))} · "
            f"**Generated:** {_safe_text(meta.get('generated_at'))}"
        ),
        "",
        "## Summary",
        "",
        _safe_text(brief.get("summary")),
        "",
        "## Key Insights",
        "",
        "| ID | Dimension | Insight | Confidence | Postings |",
        "|---|---|---|---|---|",
    ]

    for ins in brief.get("insights") or []:
        lines.append(
            f"| {_safe_text(ins.get('id'))} | {_safe_text(ins.get('dimension'))} | "
            f"{_safe_text(ins.get('statement'))} | {_safe_text(ins.get('confidence'))} | "
            f"{ins.get('posting_count', 0)} |"
        )

    lines.extend(
        [
            "",
            "## Recommendations",
            "",
            f"- **Suggested Job Title:** {_safe_text(rec.get('job_title'))} — {_safe_text(rec.get('title_rationale'))}",
            f"- **Target Salary Band ({_safe_text(band.get('currency'))}/year):** {_safe_text(band.get('display'))} ({_safe_text(band.get('basis'))})",
            "- **Top Skills to Lead With:**",
        ]
    )

    for sk in rec.get("lead_skills") or []:
        lines.append(
            f"  - {_safe_text(sk.get('skill'))} ({sk.get('share_pct', 0)}% of postings, n={sk.get('n', 0)}, [{_safe_text(sk.get('fact_id'))}])"
        )

    lines.extend(
        [
            "",
            "## Hiring Outlook",
            "",
            f"- **Verdict:** **{_safe_text(outlook.get('label'))}** (Score: {outlook.get('score', 0)}/100)",
            f"- **Reason:** {_safe_text(outlook.get('reason'))}",
            (
                f"- **Signals:** Volume {signals.get('volume', 0)} · Freshness {signals.get('freshness', 0)} · "
                f"Employer Spread {signals.get('employer_spread', 0)} · Repost Rate {signals.get('repost_rate', 0)}"
            ),
            "",
            "## Run Notes",
            "",
            (
                f"- **Postings:** fetched={postings_stats.get('fetched', 0)}, "
                f"unique={postings_stats.get('unique', 0)}, "
                f"relevant={postings_stats.get('relevant', 0)}, "
                f"analysed={postings_stats.get('analysed', 0)}, "
                f"disclosed_salary={postings_stats.get('with_disclosed_salary', 0)}, "
                f"predicted_salary={postings_stats.get('with_predicted_salary', 0)}"
            ),
            f"- **Adzuna Source:** {_safe_text(meta.get('adzuna_source'))}",
            f"- **Models:** main=`{_safe_text((meta.get('models') or {}).get('main'))}`, worker=`{_safe_text((meta.get('models') or {}).get('worker'))}`, fallback_used={notes.get('fallback_used', False)}",
        ]
    )

    if notes.get("questions_asked"):
        lines.append("- **Clarifications / Edits:**")
        for qa in notes["questions_asked"]:
            lines.append(f"  - Round {qa.get('round', 1)}: {_safe_text(qa.get('question'))} → **{_safe_text(qa.get('answer'))}**")
    if notes.get("assumptions"):
        lines.append("- **Assumptions:**")
        for a in notes["assumptions"]:
            lines.append(f"  - {_safe_text(a)}")
    if notes.get("warnings"):
        lines.append(f"- **Warnings:** {', '.join(_safe_text(w) for w in notes['warnings'])}")

    lines.extend(
        [
            "",
            "## Facts Table (Source-Audited)",
            "",
            "| Fact ID | Metric | Value | n | Confidence | Method |",
            "|---|---|---|---|---|---|",
        ]
    )

    for f in facts:
        lines.append(
            f"| {_safe_text(f.get('id'))} | {_safe_text(f.get('label'))} | "
            f"{_safe_text(f.get('display'))} | {f.get('n', 0)} | "
            f"{_safe_text(f.get('confidence'))} | {_safe_text(f.get('method'))} |"
        )

    lines.append("")
    return "\n".join(lines)
