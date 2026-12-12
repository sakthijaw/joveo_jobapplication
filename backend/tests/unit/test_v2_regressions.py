"""Regressions found by the v2 audit; entirely offline."""

from unittest.mock import AsyncMock, patch

import httpx
import pytest
import respx
from langgraph.store.memory import InMemoryStore
from starlette.requests import Request

from savi.agent.memory import load_preferences, save_preferences
from savi.agent.nodes.clarity_gate import clarity_gate_node
from savi.agent.state import QA, HiringRequest
from savi.api.routes_runs import _user_rate_key
from savi.auth.tokens import create_session_token
from savi.tools.search_jobs import execute_search_jobs


@pytest.mark.asyncio
async def test_vague_answer_does_not_mark_role_resolved() -> None:
    result = await clarity_gate_node({
        "request": HiringRequest(role_raw="Engineer", role="Engineer", role_confidence=0.4,
            location_raw="Texas", location="Austin", location_level="city", country="us"),
        "qa_log": [QA(question_id="q_role", question="Which engineer?", answer="not sure", round=1)],
        "clarify_rounds": 1,
    })
    assert result["clarity"].ambiguous
    assert "generic_role" in result["clarity"].reasons


def test_rate_limit_isolates_users_and_shares_user_sessions() -> None:
    def key(uid: str) -> str:
        token = create_session_token(uid, 1)
        req = Request({"type": "http", "headers": [(b"cookie", f"savi_session={token}".encode())]})
        return _user_rate_key(req)

    assert key("alice") == key("alice")
    assert key("alice") != key("bob")


@pytest.mark.asyncio
async def test_preference_chip_removal_and_defaults_persist() -> None:
    store = InMemoryStore()
    await save_preferences(store, "a", {"role_aliases": {"engineer": "Software Engineer", "analyst": "Data Analyst"}})
    await save_preferences(store, "a", {"role_aliases": {"analyst": "Data Analyst"}, "default_work_mode": "hybrid"}, replace_aliases=True)
    prefs = await load_preferences(store, "a")
    assert prefs["role_aliases"] == {"analyst": "Data Analyst"}
    assert prefs["default_work_mode"] == "hybrid"
    assert (await load_preferences(store, "b"))["role_aliases"] == {}


@pytest.mark.asyncio
async def test_each_http_retry_reserves_and_records_budget() -> None:
    with (
        respx.mock() as http,
        patch("savi.tools.search_jobs.get_cached_response", new=AsyncMock(return_value=None)),
        patch("savi.tools.search_jobs.put_cached_response", new=AsyncMock()),
        patch("savi.tools.search_jobs.reserve_live_call", new=AsyncMock(return_value=(True, 13, 25))) as reserve,
        patch("savi.tools.search_jobs.record_live_call", new=AsyncMock()) as record,
    ):
        http.get("https://api.adzuna.com/v1/api/jobs/in/search/1").mock(side_effect=[
            httpx.Response(429), httpx.Response(200, json={"results": [], "count": 0}),
        ])
        await execute_search_jobs({"what": "Data Analyst", "where": "Bangalore", "country": "in", "page": 1}, mode_override="live")
        assert reserve.await_count == 2
        assert [c.kwargs["status_code"] for c in record.await_args_list] == [429, 200]
