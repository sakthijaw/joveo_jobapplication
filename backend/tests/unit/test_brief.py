"""Unit tests for fact slots, 8-check brief verifier, fairness filter, and Markdown rendering."""

from __future__ import annotations

from savi.agent.nodes.verify_brief import run_verification_checks
from savi.agent.state import Fact
from savi.brief.factslots import extract_slot_ids, find_stray_digits, render_slots
from savi.brief.fairness import scrub_fairness
from savi.brief.render_markdown import render_brief_markdown


def _sample_facts() -> list[Fact]:
    return [
        Fact(id="F1", label="Relevant active postings", value=45, display="45", unit="postings", n=45, method="count", posting_ids=["1"], confidence="High"),
        Fact(id="F2", label="Median annual pay", value=1200000, display="₹12.0L", unit="INR/year", n=20, method="median", posting_ids=["1"], confidence="High"),
        Fact(id="F3", label="Skill share: SQL", value=60.0, display="60%", unit="%", n=27, method="share", posting_ids=["1"], confidence="High"),
        Fact(id="F4", label="Low sample skill", value=10.0, display="10%", unit="%", n=2, method="share", posting_ids=["1"], confidence="Low"),
    ]


def test_factslots_render_and_stray_digits() -> None:
    facts = {f.id: f for f in _sample_facts()}
    txt = "Demand stands at {F1} openings with pay {F2} for Level 2."
    assert extract_slot_ids(txt) == ["F1", "F2"]
    assert find_stray_digits(txt, allowed_phrases=["Level 2"]) == []
    assert find_stray_digits("Pay is 120k at {F1}") == ["1", "2", "0"]
    rendered = render_slots("Market has {F1} roles at {F2}.", facts)
    assert rendered == "Market has 45 roles at ₹12.0L."


def test_verifier_passes_valid_and_catches_each_failure() -> None:
    facts = _sample_facts()
    valid_draft = {
        "summary": "Hiring covers {F1} roles. Median compensation sits at {F2}.",
        "insights": [
            {"dimension": "demand", "statement": "Market demand reaches {F1} postings.", "fact_ids": ["F1"]},
            {"dimension": "compensation", "statement": "Annual median pay is {F2}.", "fact_ids": ["F2"]},
            {"dimension": "skills", "statement": "Employers lead with SQL at {F3}.", "fact_ids": ["F3"]},
            {"dimension": "recency", "statement": "Niche signal is {F4} and directional only.", "fact_ids": ["F4"]},
        ],
        "job_title": "Data Analyst",
        "title_rationale": "Backed by {F1} postings.",
        "outlook_reason": "Competition reflects {F1} open roles.",
    }
    passed, checks, _, _ = run_verification_checks(valid_draft, facts, ["Data Analyst", "Bangalore"])
    assert passed is True
    assert all(c["passed"] for c in checks)

    # Stray digit caught
    bad_digits = {**valid_draft, "summary": "Hiring covers 45 roles. Median compensation sits at {F2}."}
    passed, checks, _, _ = run_verification_checks(bad_digits, facts, [])
    assert not passed
    assert next(c for c in checks if c["name"] == "no_raw_digits")["passed"] is False

    # Unknown fact ID caught
    bad_id = {**valid_draft, "summary": "Hiring covers {F99} roles. Median compensation sits at {F2}."}
    passed, checks, _, _ = run_verification_checks(bad_id, facts, [])
    assert not passed
    assert next(c for c in checks if c["name"] == "fact_ids_exist")["passed"] is False

    # Low confidence honesty caught
    bad_low = {
        **valid_draft,
        "insights": [
            *valid_draft["insights"][:3],
            {"dimension": "recency", "statement": "Niche signal is {F4}.", "fact_ids": ["F4"]},
        ],
    }
    passed, checks, _, _ = run_verification_checks(bad_low, facts, [])
    assert not passed
    assert next(c for c in checks if c["name"] == "confidence_honesty")["passed"] is False


def test_fairness_and_markdown_sanitisation() -> None:
    cleaned, removed = scrub_fairness("Seeking Data Analyst, male only under age 30, with SQL.")
    assert len(removed) >= 2
    assert "male only" not in cleaned.lower()

    md = render_brief_markdown(
        {
            "meta": {"role": "<script>alert(1)</script>Data Analyst", "location": "Bangalore", "country": "in", "currency": "INR"},
            "summary": "Safe summary <img src=x onerror=alert(1)>",
            "insights": [],
            "recommendations": {"job_title": "Data Analyst", "title_rationale": "Good", "salary_band": {"currency": "INR", "display": "₹10L", "basis": "P25-P75"}, "lead_skills": []},
            "hiring_outlook": {"label": "Competitive", "score": 55, "reason": "Balanced", "signals": {}},
            "run_notes": {"postings": {}},
            "facts": [],
        }
    )
    assert "<script>" not in md
    assert "<img" not in md
