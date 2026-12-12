"""Pydantic schemas for LLM `BriefDraft` and final `MarketBrief`."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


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
