"""Pydantic schemas for LLM `BriefDraft` and final `MarketBrief`."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

from savi.agent.state import Fact


class DraftInsight(BaseModel):
    """Single insight produced by `write_brief` with fact-slot placeholders."""

    dimension: Literal["demand", "compensation", "skills", "employers", "recency"]
    statement: str
    fact_ids: list[str] = Field(min_length=1)


class BriefDraft(BaseModel):
    """LLM-authored narrative draft referencing computed facts by ID only."""

    summary: str
    insights: list[DraftInsight] = Field(min_length=4, max_length=8)
    job_title: str
    title_rationale: str
    outlook_reason: str


class BriefMeta(BaseModel):
    role: str
    location: str
    country: str
    currency: str
    period: Literal["year"]
    generated_at: str
    data_window: dict[str, str]
    models: dict[str, str | bool | None]
    adzuna_source: Literal["live", "cache", "fixture", "mixed"]
    version: str = "2.0.0"


class Insight(BaseModel):
    id: str
    dimension: Literal["demand", "compensation", "skills", "employers", "recency"]
    statement: str
    fact_ids: list[str]
    posting_count: int = Field(ge=0)
    confidence: Literal["High", "Medium", "Low"]
    confidence_reason: str
    evidence_posting_ids: list[str]


class SalaryBand(BaseModel):
    low: float = Field(ge=0)
    mid: float = Field(ge=0)
    high: float = Field(ge=0)
    currency: str
    period: Literal["year"]
    display: str
    basis: str
    n: int = Field(ge=0)
    fact_ids: list[str]


class LeadSkill(BaseModel):
    skill: str
    share_pct: float = Field(ge=0, le=100)
    n: int = Field(ge=0)
    fact_id: str


class Recommendations(BaseModel):
    job_title: str
    title_rationale: str
    salary_band: SalaryBand
    lead_skills: list[LeadSkill]


class HiringOutlook(BaseModel):
    label: Literal["Favourable", "Competitive", "Hard to fill"]
    reason: str
    score: float = Field(ge=0, le=100)
    signals: dict[str, float]
    fact_ids: list[str]


class MarketBrief(BaseModel):
    """Validate rendered output as well as the model-authored draft before saving."""

    brief_id: str
    run_id: str
    schema_version: Literal["1.0"]
    meta: BriefMeta
    summary: str
    insights: list[Insight] = Field(min_length=4, max_length=8)
    recommendations: Recommendations
    hiring_outlook: HiringOutlook
    run_notes: dict[str, Any]
    facts: list[Fact]
    charts: dict[str, Any] = Field(default_factory=dict)
