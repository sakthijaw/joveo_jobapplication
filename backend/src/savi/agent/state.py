"""Evidence Blackboard typed graph state and core Pydantic models."""

from __future__ import annotations

import operator
from typing import Annotated, Any, Literal, TypedDict

from langgraph.graph.message import add_messages
from pydantic import BaseModel, ConfigDict, Field, field_validator

from savi.config import SUPPORTED_ADZUNA_COUNTRIES


class HiringRequest(BaseModel):
    """Structured representation of the user's hiring market request."""

    role_raw: str  # raw role string typed by the user
    role: str  # normalised full job title
    role_confidence: float = Field(ge=0.0, le=1.0)  # intake confidence in role specificity
    location_raw: str  # raw location string typed by the user
    location: str  # normalised city/region string for Adzuna "where"
    location_level: Literal["city", "region", "country", "unknown"]  # granularity of location
    country: str | None = None  # two-letter Adzuna country code, e.g. "in", "us"
    seniority: Literal["intern", "junior", "mid", "senior", "lead", "any"] = "any"  # requested seniority
    work_mode: Literal["onsite", "hybrid", "remote", "any"] = "any"  # requested work mode
    currency: str | None = None  # ISO-417 target display currency
    notes: str | None = None  # optional user notes


class ClarityResult(BaseModel):
    """Result of deterministic ambiguity rules."""

    ambiguous: bool  # whether clarification is required before planning
    reasons: list[str] = Field(default_factory=list)  # machine-readable ambiguity codes
    round: int = 0  # current clarification round index


class QA(BaseModel):
    """Recorded question-and-answer pair from Pause 1 or plan edits from Pause 2."""

    question_id: str  # identifier such as q1 or plan
    question: str  # question shown to the user
    answer: str  # user response or edit summary
    round: int  # round number


class SearchPlan(BaseModel):
    """Approved job search execution plan."""

    model_config = ConfigDict(extra="forbid")
    title_variants: list[Annotated[str, Field(min_length=2, max_length=60)]] = Field(min_length=1, max_length=6)
    exclude_keywords: list[Annotated[str, Field(max_length=60)]] = Field(default_factory=list, max_length=10)
    location: str = Field(default="", max_length=80)
    country: str  # Adzuna two-letter country code
    max_days_old: Literal[7, 14, 30, 60, 90] = 30  # recency window in days
    target_postings: int = Field(ge=30, le=300, default=120)  # target postings count
    max_pages_per_title: int = Field(ge=1, le=5, default=2)  # pagination cap per title
    rationale: str  # short explanation of search plan

    @field_validator("country")
    @classmethod
    def supported_country(cls, value: str) -> str:
        if value not in SUPPORTED_ADZUNA_COUNTRIES:
            raise ValueError("Choose a supported country")
        return value


class Posting(BaseModel):
    """Normalised job posting stored on the Evidence Blackboard."""

    posting_id: str  # unique Adzuna posting id
    title: str  # posting title
    company: str  # employer display name
    location: str  # location display name
    area: list[str] = Field(default_factory=list)  # hierarchical location tags
    description: str  # Adzuna snippet (untrusted text)
    created: str  # ISO-8601 creation timestamp
    salary_min: float | None = None  # minimum raw salary if disclosed
    salary_max: float | None = None  # maximum raw salary if disclosed
    salary_is_predicted: bool = False  # true when Adzuna estimated the salary
    contract_time: str | None = None  # full_time / part_time
    contract_type: str | None = None  # permanent / contract
    category: str | None = None  # Adzuna category label
    url: str  # Adzuna redirect_url
    query_title: str  # title variant that retrieved this posting
    fingerprint: str  # SHA-1 hash of normalised title|company|location


class Extraction(BaseModel):
    """Structured extraction from a single posting by a parallel worker."""

    posting_id: str  # posting id being analysed
    skills: list[str] = Field(default_factory=list)  # canonical skill names (unique per posting)
    seniority: Literal["intern", "junior", "mid", "senior", "lead", "unknown"] = "unknown"  # inferred seniority
    work_mode: Literal["onsite", "hybrid", "remote", "unknown"] = "unknown"  # inferred work mode
    salary_period_hint: Literal["year", "month", "day", "hour", "unknown"] = "unknown"  # stated pay period
    relevant: bool = True  # worker relevance confirmation


class Fact(BaseModel):
    """Deterministic computed statistic with full posting provenance."""

    id: str  # fact slot ID, e.g. F1
    label: str  # human-readable metric label
    value: float | str  # raw numeric or string value
    display: str  # formatted display string, e.g. ₹12.4L
    unit: str  # unit such as INR/year, %, postings, days
    n: int  # number of postings backing this fact
    method: str  # calculation method description
    posting_ids: list[str] = Field(default_factory=list)  # full evidence posting IDs
    confidence: Literal["High", "Medium", "Low"]  # deterministic confidence tag


class RetryRecord(BaseModel):
    """Record of one search-broadening retry."""

    attempt: int  # 1 or 2
    strategy: str  # broaden strategy name
    changes: list[str] = Field(default_factory=list)  # human-readable plan diffs
    relevant_after: int | None = None  # relevant posting count after retry


class SaviState(TypedDict, total=False):
    """Evidence Blackboard: shared typed LangGraph state read and written by all nodes."""

    # Identity & mode
    run_id: str  # unique run identifier
    user_id: str  # owning user id (verified on every resume)
    adzuna_mode_override: str | None  # optional per-run mode override (e.g. demo forced cache/fixtures)

    # 1. Request + memory
    request_input: dict[str, Any]  # raw HiringRequestInput payload from API/CLI
    request: HiringRequest  # structured parsed hiring request
    preferences: dict[str, Any]  # recalled user preferences from MongoDBStore

    # 2. Clarification (Pause 1)
    clarity: ClarityResult  # latest ambiguity check result
    clarify_rounds: int  # number of clarify pauses completed
    qa_log: Annotated[list[QA], operator.add]  # append-only Q&A and edit log
    assumptions: Annotated[list[str], operator.add]  # explicit assumptions made by code

    # 3. Planning (Pause 2)
    plan: SearchPlan  # active search plan
    plan_approved: bool  # whether Pause 2 approved the plan

    # 4. Fetching
    messages: Annotated[list[Any], add_messages]  # fetch_agent <-> tools message thread
    raw_postings: Annotated[list[Posting], operator.add]  # raw retrieved postings across pages
    api_calls: Annotated[list[dict[str, Any]], operator.add]  # recorded search call metadata
    tool_calls_used: int  # cumulative search_jobs tool calls in this run
    consecutive_live_failures: int  # circuit breaker counter for live Adzuna failures
    circuit_open: bool  # true when circuit breaker trips to cache/fixtures

    # 5. Cleaning + sufficiency
    postings: list[Posting]  # deduplicated and relevant postings
    cleaning_stats: dict[str, int]  # raw/unique/duplicates/irrelevant/reposts counters
    retry_count: int  # broaden attempts completed (0..2)
    retries: Annotated[list[RetryRecord], operator.add]  # broaden history

    # 6. Parallel extraction (Send API)
    extractions: Annotated[list[Extraction], operator.add]  # worker batch extractions (fan-in)

    # 7. Computed facts
    facts: list[Fact]  # ordered deterministic facts (F1..Fn)
    stats: dict[str, Any]  # salary histogram, top skills, top employers, outlook signals

    # 8. Writing + verification
    draft: dict[str, Any] | None  # BriefDraft JSON dict from LLM writer
    verification: dict[str, Any] | None  # latest verifier check report
    write_attempts: int  # number of write_brief attempts
    use_fallback_model: bool  # switched to NIM fallback model after 2 failures

    # 9. Final output & telemetry
    brief: dict[str, Any] | None  # final MarketBrief JSON
    brief_markdown: str | None  # rendered Markdown report
    warnings: Annotated[list[str], operator.add]  # non-fatal run warnings
    llm_calls: int  # cumulative LLM calls in this run
    errors: Annotated[list[str], operator.add]  # captured non-fatal/fatal node errors
    started_at_ts: float  # epoch start timestamp for duration calculation


class ExtractBatchState(TypedDict):
    """Worker state dispatched via LangGraph Send() for parallel extraction."""

    run_id: str  # parent run id
    batch_index: int  # 0-based worker batch index
    role: str  # target role name for relevance second opinion
    postings: list[Posting]  # slice of up to BATCH_SIZE postings
