"""Unit tests for clarity gate rules, tool argument validation, and budget ledger."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import httpx
import pytest
import respx
from pydantic import ValidationError

from savi.agent.nodes.clarity_gate import clarity_gate_node
from savi.agent.state import HiringRequest
from savi.tools.adzuna_client import fetch_adzuna_page
from savi.tools.search_jobs import SearchJobsArgs, execute_search_jobs


@pytest.mark.asyncio
async def test_clarity_gate_ambiguous_vs_clear() -> None:
    ambig = await clarity_gate_node(
        {
            "request": HiringRequest(
                role_raw="Engineer",
                role="Engineer",
                role_confidence=0.4,
                location_raw="Texas",
                location="Texas",
                location_level="region",
                country="us",
            ),
            "clarify_rounds": 0,
            "qa_log": [],
            "preferences": {},
        }
    )
    assert ambig["clarity"].ambiguous is True
    assert "generic_role" in ambig["clarity"].reasons
    assert "broad_location" in ambig["clarity"].reasons

    clear = await clarity_gate_node(
        {
            "request": HiringRequest(
                role_raw="Data Analyst",
                role="Data Analyst",
                role_confidence=0.95,
                location_raw="Bangalore",
                location="Bangalore",
                location_level="city",
                country="in",
            ),
            "clarify_rounds": 0,
            "qa_log": [],
            "preferences": {},
        }
    )
    assert clear["clarity"].ambiguous is False
    assert clear["clarity"].reasons == []

    # After MAX_CLARIFY_ROUNDS=2, ambiguity resolves to explicit assumption
    exhausted = await clarity_gate_node(
        {
            "request": HiringRequest(
                role_raw="Engineer",
                role="Engineer",
                role_confidence=0.4,
                location_raw="Texas",
                location="Texas",
                location_level="region",
                country="us",
            ),
            "clarify_rounds": 2,
            "qa_log": [],
            "preferences": {},
        }
    )
    assert exhausted["clarity"].ambiguous is False
    assert exhausted["request"].role == "Software Engineer"
    assert len(exhausted["assumptions"]) >= 1


def test_tool_args_validation() -> None:
    with pytest.raises(ValidationError):
        SearchJobsArgs(what="Data Analyst", where="Bangalore", country="in", page=9)
    with pytest.raises(ValidationError):
        SearchJobsArgs(what="Data Analyst", where="Bangalore", country="xx", page=1)  # type: ignore[arg-type]


@pytest.mark.asyncio
async def test_budget_refuses_at_limit_and_cache_hit_skips_budget() -> None:
    with (
        patch("savi.tools.search_jobs.get_cached_response", new=AsyncMock(return_value={"results": [], "count": 0, "_cached_at": "2026-12-12"})),
        patch("savi.tools.search_jobs.reserve_live_call", new=AsyncMock()) as mock_reserve,
    ):
        outcome = await execute_search_jobs(
            {"what": "Data Analyst", "where": "Bangalore", "country": "in", "page": 1, "max_days_old": 30},
            mode_override="live",
        )
        assert outcome.source == "cache"
        mock_reserve.assert_not_awaited()

    with (
        patch("savi.tools.search_jobs.get_cached_response", new=AsyncMock(return_value=None)),
        patch("savi.tools.search_jobs.reserve_live_call", new=AsyncMock(return_value=(False, 25, 25))),
    ):
        outcome2 = await execute_search_jobs(
            {"what": "Data Analyst", "where": "Bangalore", "country": "in", "page": 1, "max_days_old": 30},
            mode_override="live",
        )
        assert outcome2.source == "fixture"
        assert any(code == "ADZUNA_BUDGET_EXHAUSTED" for code, _ in outcome2.warnings)


@pytest.mark.asyncio
async def test_adzuna_429_retries_and_timeout_falls_back_gracefully() -> None:
    url = "https://api.adzuna.com/v1/api/jobs/in/search/1"
    with respx.mock(assert_all_called=True) as mock_http:
        route = mock_http.get(url).mock(
            side_effect=[
                httpx.Response(429, headers={"Retry-After": "0"}),
                httpx.Response(200, json={"results": [], "count": 0}),
            ]
        )
        data, code, _ = await fetch_adzuna_page("in", "Data Analyst", "Bangalore", 1, results_per_page=50)
        assert code == 200
        assert data["count"] == 0
        assert route.call_count == 2

    with (
        respx.mock() as mock_http,
        patch("savi.tools.search_jobs.get_cached_response", new=AsyncMock(return_value=None)),
        patch("savi.tools.search_jobs.reserve_live_call", new=AsyncMock(return_value=(True, 1, 25))),
        patch("savi.tools.search_jobs.release_live_reservation", new=AsyncMock()) as mock_release,
    ):
        mock_http.get(url).mock(side_effect=httpx.ConnectTimeout("timed out"))
        outcome = await execute_search_jobs(
            {"what": "Data Analyst", "where": "Bangalore", "country": "in", "page": 1, "max_days_old": 30},
            mode_override="live",
        )
        mock_release.assert_awaited_once()
        assert outcome.source == "fixture"
        assert any(c == "ADZUNA_LIVE_ERROR" for c, _ in outcome.warnings)
