"""`search_jobs` LangChain tool and cache/budget/fixture-aware execution service."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Literal

from langchain_core.tools import tool
from pydantic import BaseModel, Field

from savi.agent.state import Posting
from savi.config import SUPPORTED_ADZUNA_COUNTRIES, get_settings
from savi.logging import get_logger
from savi.tools.adzuna_client import (
    AdzunaNetworkError,
    fetch_adzuna_page,
    normalize_adzuna_results,
)
from savi.tools.budget import (
    record_live_call,
    release_live_reservation,
    reserve_live_call,
)
from savi.tools.cache import get_cached_response, make_query_key, put_cached_response
from savi.tools.fixtures import load_fixture
from savi.tools.mock_data import generate_mock_adzuna_response

log = get_logger(__name__)

CountryLiteral = Literal[
    "at",
    "au",
    "be",
    "br",
    "ca",
    "ch",
    "de",
    "es",
    "fr",
    "gb",
    "in",
    "it",
    "mx",
    "nl",
    "nz",
    "pl",
    "sg",
    "us",
    "za",
]


class SearchJobsArgs(BaseModel):
    """Validated input schema for the `search_jobs` tool."""

    what: str = Field(min_length=2, max_length=80)
    where: str = Field(default="", max_length=80)
    country: CountryLiteral
    page: int = Field(ge=1, le=5)
    max_days_old: Literal[7, 14, 30, 60, 90] = 30


@tool("search_jobs", args_schema=SearchJobsArgs)
def search_jobs(
    what: str,
    where: str = "",
    country: CountryLiteral = "in",
    page: int = 1,
    max_days_old: Literal[7, 14, 30, 60, 90] = 30,
) -> str:
    """Search real job postings on Adzuna for a title and location.

    Returns a short JSON summary: number of postings returned, total available, and whether more pages exist.
    """
    # Synchronous fallback descriptor; graph execution intercepts tool calls via `execute_search_jobs`.
    return json.dumps(
        {
            "what": what,
            "where": where,
            "country": country,
            "page": page,
            "max_days_old": max_days_old,
            "status": "deferred_to_tool_node",
        }
    )


@dataclass
class SearchJobsOutcome:
    """Result returned by `execute_search_jobs` to the graph's ToolNode."""

    summary: dict[str, Any]
    postings: list[Posting]
    source: Literal["live", "cache", "fixture", "mock"]
    query_key: str
    total_available: int | None
    warnings: list[tuple[str, str]] = field(default_factory=list)
    consecutive_live_failures: int = 0
    circuit_open: bool = False


def _try_fixture_fallback(
    args: SearchJobsArgs,
    query_key: str,
    warnings: list[tuple[str, str]],
    consecutive_failures: int,
    circuit_open: bool,
) -> SearchJobsOutcome:
    payload, substituted = load_fixture(
        country=args.country,
        what=args.what,
        where=args.where,
        page=args.page,
        max_days_old=args.max_days_old,
    )
    if payload is None:
        warnings.append(("FIXTURE_MISSING", f"No recorded fixture for {args.country}/{args.what}; returned empty."))
        return SearchJobsOutcome(
            summary={"returned": 0, "total_available": 0, "has_more": False, "source": "fixture"},
            postings=[],
            source="fixture",
            query_key=query_key,
            total_available=0,
            warnings=warnings,
            consecutive_live_failures=consecutive_failures,
            circuit_open=circuit_open,
        )
    if substituted:
        warnings.append(
            ("FIXTURE_SUBSTITUTED", f"Used nearest recorded fixture for '{args.what}' in {args.country.upper()}.")
        )
    postings, total = normalize_adzuna_results(payload, query_title=args.what)
    has_more = (
        args.page < get_settings().MAX_PAGES_PER_TITLE
        and len(postings) > 0
        and (total is None or args.page * len(postings) < total)
    )
    return SearchJobsOutcome(
        summary={
            "returned": len(postings),
            "total_available": total,
            "has_more": has_more,
            "source": "fixture",
        },
        postings=postings,
        source="fixture",
        query_key=query_key,
        total_available=total,
        warnings=warnings,
        consecutive_live_failures=consecutive_failures,
        circuit_open=circuit_open,
    )


async def execute_search_jobs(
    raw_args: dict[str, Any],
    *,
    run_id: str | None = None,
    mode_override: str | None = None,
    consecutive_live_failures: int = 0,
    circuit_open: bool = False,
) -> SearchJobsOutcome:
    """Execute `search_jobs` honoring mode, Mongo cache, budget ledger, and circuit breaker."""
    settings = get_settings()
    args = SearchJobsArgs.model_validate(raw_args)
    if args.country not in SUPPORTED_ADZUNA_COUNTRIES:
        raise ValueError(f"Unsupported Adzuna country: {args.country}")

    effective_mode = mode_override or settings.ADZUNA_MODE
    rpp = settings.ADZUNA_RESULTS_PER_PAGE
    query_key = make_query_key(args.country, args.what, args.where, args.max_days_old, args.page, rpp)
    warnings: list[tuple[str, str]] = []

    # 1. Mock mode (unit tests, offline)
    if effective_mode == "mock":
        payload = generate_mock_adzuna_response(
            country=args.country,
            what=args.what,
            where=args.where,
            page=args.page,
            results_per_page=rpp,
            max_days_old=args.max_days_old,
        )
        postings, total = normalize_adzuna_results(payload, query_title=args.what)
        has_more = args.page < settings.MAX_PAGES_PER_TITLE and len(postings) >= rpp
        return SearchJobsOutcome(
            summary={"returned": len(postings), "total_available": total, "has_more": has_more, "source": "mock"},
            postings=postings,
            source="mock",
            query_key=query_key,
            total_available=total,
        )

    # 2. Fixtures mode
    if effective_mode == "fixtures":
        # Check cache first only if we want, or directly load fixtures per §3.1
        return _try_fixture_fallback(args, query_key, warnings, consecutive_live_failures, circuit_open)

    # 3. Cache check (applies to `cache_only` and `live`)
    try:
        cached = await get_cached_response(query_key)
    except Exception as exc:
        log.warning("cache_read_failed", error=str(exc))
        cached = None

    if cached is not None:
        cached_at = cached.get("_cached_at", "recent cache")
        postings, total = normalize_adzuna_results(cached, query_title=args.what)
        has_more = args.page < settings.MAX_PAGES_PER_TITLE and len(postings) >= min(rpp, 20) and (
            total is None or args.page * max(1, len(postings)) < total
        )
        warnings.append(("CACHE_USED", f"Served cached postings from {str(cached_at)[:10]}."))
        return SearchJobsOutcome(
            summary={"returned": len(postings), "total_available": total, "has_more": has_more, "source": "cache"},
            postings=postings,
            source="cache",
            query_key=query_key,
            total_available=total,
            warnings=warnings,
            consecutive_live_failures=consecutive_live_failures,
            circuit_open=circuit_open,
        )

    if effective_mode == "cache_only":
        warnings.append(("CACHE_USED", "Cache miss in cache_only mode; falling back to recorded fixtures."))
        return _try_fixture_fallback(args, query_key, warnings, consecutive_live_failures, circuit_open)

    # 4. Live mode: check circuit breaker and budget ledger
    if circuit_open or consecutive_live_failures >= 3:
        warnings.append(
            ("CIRCUIT_BREAKER_OPEN", "Adzuna live API temporarily disabled after 3 failures; showing cached/fixture data.")
        )
        return _try_fixture_fallback(args, query_key, warnings, consecutive_live_failures, True)

    allowed, used_after, limit = await reserve_live_call()
    if not allowed:
        warnings.append(
            (
                "ADZUNA_BUDGET_EXHAUSTED",
                "Live job data limit reached; showing cached/fixture postings.",
            )
        )
        return _try_fixture_fallback(args, query_key, warnings, consecutive_live_failures, circuit_open)

    remaining = max(0, limit - used_after)
    if remaining <= 5:
        warnings.append(
            ("ADZUNA_BUDGET_LOW", f"Adzuna live trial budget low ({remaining} calls remaining of {limit}).")
        )

    retry_slot_available = True

    async def before_retry(status_code: int) -> None:
        nonlocal retry_slot_available
        await record_live_call(query_key=query_key, status_code=status_code, run_id=run_id)
        retry_slot_available, _, _ = await reserve_live_call()
        if not retry_slot_available:
            raise RuntimeError("Adzuna budget exhausted before retry")

    try:
        payload, status_code, effective_rpp = await fetch_adzuna_page(
            country=args.country,
            what=args.what,
            where=args.where,
            page=args.page,
            results_per_page=rpp,
            max_days_old=args.max_days_old,
            before_retry=before_retry,
        )
    except AdzunaNetworkError as exc:
        await release_live_reservation()
        consecutive_live_failures += 1
        trip = consecutive_live_failures >= 3
        log.warning("adzuna_live_network_error", error=str(exc), failures=consecutive_live_failures)
        warnings.append(("ADZUNA_LIVE_ERROR", "Network error calling Adzuna; falling back to recorded fixtures."))
        return _try_fixture_fallback(args, query_key, warnings, consecutive_live_failures, trip)
    except Exception as exc:
        # HTTP response was received (4xx/5xx) so the call counts against Adzuna quota
        status = getattr(exc, "status_code", 500)
        if retry_slot_available:
            await record_live_call(query_key=query_key, status_code=status, run_id=run_id)
        consecutive_live_failures += 1
        trip = consecutive_live_failures >= 3
        log.warning("adzuna_live_http_error", status=status, error=str(exc), failures=consecutive_live_failures)
        warnings.append(("ADZUNA_LIVE_ERROR", f"Adzuna HTTP {status}; falling back to recorded fixtures."))
        return _try_fixture_fallback(args, query_key, warnings, consecutive_live_failures, trip)

    # Live call succeeded
    await record_live_call(query_key=query_key, status_code=status_code, run_id=run_id)
    effective_key = make_query_key(args.country, args.what, args.where, args.max_days_old, args.page, effective_rpp)
    try:
        await put_cached_response(effective_key, payload)
        if effective_key != query_key:
            await put_cached_response(query_key, payload)
    except Exception as exc:
        log.warning("cache_write_failed", error=str(exc))

    postings, total = normalize_adzuna_results(payload, query_title=args.what)
    has_more = (
        args.page < settings.MAX_PAGES_PER_TITLE
        and len(postings) >= effective_rpp
        and (total is None or args.page * len(postings) < total)
    )
    return SearchJobsOutcome(
        summary={"returned": len(postings), "total_available": total, "has_more": has_more, "source": "live"},
        postings=postings,
        source="live",
        query_key=effective_key,
        total_available=total,
        warnings=warnings,
        consecutive_live_failures=0,
        circuit_open=False,
    )
