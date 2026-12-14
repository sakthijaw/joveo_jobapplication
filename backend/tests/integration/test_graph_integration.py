"""End-to-end LangGraph integration tests in fixtures mode."""

from __future__ import annotations

from typing import Any

import pytest
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.store.memory import InMemoryStore
from langgraph.types import Command

from savi.agent.graph import build_graph
from tests.conftest import FakeChatModel


async def _drive_to_interrupt_or_end(
    graph: Any,
    inp: Any,
    config: dict[str, Any],
) -> tuple[list[dict[str, Any]], list[Any]]:
    events: list[dict[str, Any]] = []
    async for mode, payload in graph.astream(inp, config=config, stream_mode=["custom", "updates"]):
        if mode == "custom" and isinstance(payload, dict):
            events.append(payload)
    snap = await graph.aget_state(config)
    interrupts = [intr for t in (snap.tasks or ()) for intr in (getattr(t, "interrupts", ()) or ())]
    return events, interrupts


@pytest.mark.asyncio
async def test_clear_request_only_plan_interrupt(fake_llm_overrides: dict[str, Any]) -> None:
    graph = build_graph(checkpointer=InMemorySaver(), store=InMemoryStore())
    config = {"configurable": {"thread_id": "u1:r_clear", "user_id": "u1", "llm_overrides": fake_llm_overrides}}

    events1, intrs1 = await _drive_to_interrupt_or_end(
        graph,
        {
            "run_id": "r_clear",
            "user_id": "u1",
            "adzuna_mode_override": "fixtures",
            "request_input": {"role": "Data Analyst", "location": "Bangalore"},
        },
        config,
    )
    assert len(intrs1) == 1
    assert intrs1[0].value["kind"] == "plan"

    events2, intrs2 = await _drive_to_interrupt_or_end(
        graph,
        Command(resume={"kind": "plan", "action": "approve"}),
        config,
    )
    assert intrs2 == []
    state = (await graph.aget_state(config)).values
    brief = state["brief"]
    assert brief is not None
    from savi.brief.schemas import MarketBrief
    assert MarketBrief.model_validate(brief).charts["salary_histogram"]
    assert brief["run_notes"]["postings"]["relevant"] >= 30
    assert any(e["type"] == "run_completed" for e in events1 + events2)


@pytest.mark.asyncio
async def test_ambiguous_request_clarify_then_plan(fake_llm_overrides: dict[str, Any]) -> None:
    store = InMemoryStore()
    graph = build_graph(checkpointer=InMemorySaver(), store=store)
    config = {"configurable": {"thread_id": "u1:r_amb", "user_id": "u1", "llm_overrides": fake_llm_overrides}}

    _, intrs1 = await _drive_to_interrupt_or_end(
        graph,
        {
            "run_id": "r_amb",
            "user_id": "u1",
            "adzuna_mode_override": "fixtures",
            "request_input": {"role": "Engineer", "location": "Texas"},
        },
        config,
    )
    assert len(intrs1) == 1
    assert intrs1[0].value["kind"] == "clarify"
    qids = {q["question_id"] for q in intrs1[0].value["questions"]}
    assert {"q_role", "q_location"}.issubset(qids)

    _, intrs2 = await _drive_to_interrupt_or_end(
        graph,
        Command(
            resume={
                "kind": "clarify",
                "answers": [
                    {"question_id": "q_role", "answer": "Software Engineer"},
                    {"question_id": "q_location", "answer": "Austin"},
                ],
            }
        ),
        config,
    )
    assert len(intrs2) == 1
    assert intrs2[0].value["kind"] == "plan"

    _, intrs3 = await _drive_to_interrupt_or_end(
        graph,
        Command(resume={"kind": "plan", "action": "approve"}),
        config,
    )
    assert intrs3 == []
    state = (await graph.aget_state(config)).values
    assert len(state["brief"]["run_notes"]["questions_asked"]) == 2
    assert state["brief"]["meta"]["country"] == "us"

    # Verify Store long-term memory persisted role & location aliases
    mem_item = await store.aget(("users", "u1", "preferences"), "profile")
    assert mem_item is not None
    assert mem_item.value["role_aliases"].get("engineer") == "Software Engineer"
    assert mem_item.value["location_aliases"].get("texas") == "Austin"


@pytest.mark.asyncio
async def test_niche_request_triggers_two_retries_and_warnings(fake_llm_overrides: dict[str, Any]) -> None:
    graph = build_graph(checkpointer=InMemorySaver(), store=InMemoryStore())
    config = {"configurable": {"thread_id": "u1:r_niche", "user_id": "u1", "llm_overrides": fake_llm_overrides}}

    _, intrs1 = await _drive_to_interrupt_or_end(
        graph,
        {
            "run_id": "r_niche",
            "user_id": "u1",
            "adzuna_mode_override": "fixtures",
            "request_input": {"role": "Marine Biologist", "location": "Coimbatore"},
        },
        config,
    )
    assert intrs1[0].value["kind"] == "plan"

    events2, intrs2 = await _drive_to_interrupt_or_end(
        graph,
        Command(resume={"kind": "plan", "action": "approve"}),
        config,
    )
    assert intrs2 == []
    state = (await graph.aget_state(config)).values
    assert state["retry_count"] == 2
    assert len(state["retries"]) == 2
    assert "THIN_DATA" in state["brief"]["run_notes"]["warnings"]
    assert any(e["type"] == "retry_started" for e in events2)


@pytest.mark.asyncio
async def test_200_plus_postings_dispatches_multiple_send_batches(fake_llm_overrides: dict[str, Any]) -> None:
    graph = build_graph(checkpointer=InMemorySaver(), store=InMemoryStore())
    config = {"configurable": {"thread_id": "u1:r_big", "user_id": "u1", "llm_overrides": fake_llm_overrides}}

    _, intrs1 = await _drive_to_interrupt_or_end(
        graph,
        {
            "run_id": "r_big",
            "user_id": "u1",
            "adzuna_mode_override": "mock",
            "request_input": {"role": "Software Engineer", "location": "Bangalore"},
        },
        config,
    )
    assert intrs1[0].value["kind"] == "plan"

    events2, intrs2 = await _drive_to_interrupt_or_end(
        graph,
        Command(resume={"kind": "plan", "action": "approve"}),
        config,
    )
    assert intrs2 == []
    dispatch_ev = next(e for e in events2 if e["type"] == "batch_dispatched")
    assert dispatch_ev["data"]["batches"] >= 5
    state = (await graph.aget_state(config)).values
    assert len(state["extractions"]) == len(state["postings"])
    assert len(state["postings"]) >= 200


@pytest.mark.asyncio
async def test_malformed_llm_output_triggers_fallback_and_completes() -> None:
    overrides = {
        "main": FakeChatModel(fail_mode="garbage", role_hint="main", pages_to_fetch=2),
        "worker": FakeChatModel(role_hint="worker"),
        "fallback": FakeChatModel(role_hint="fallback"),
    }
    graph = build_graph(checkpointer=InMemorySaver(), store=InMemoryStore())
    config = {"configurable": {"thread_id": "u1:r_fb", "user_id": "u1", "llm_overrides": overrides}}

    events1, intrs1 = await _drive_to_interrupt_or_end(
        graph,
        {
            "run_id": "r_fb",
            "user_id": "u1",
            "adzuna_mode_override": "fixtures",
            "request_input": {"role": "Data Analyst", "location": "Bangalore"},
        },
        config,
    )
    assert intrs1[0].value["kind"] == "plan"

    events2, intrs2 = await _drive_to_interrupt_or_end(
        graph,
        Command(resume={"kind": "plan", "action": "approve"}),
        config,
    )
    assert intrs2 == []
    assert any(e["type"] == "fallback_used" for e in events1 + events2)
    state = (await graph.aget_state(config)).values
    assert state["brief"] is not None


@pytest.mark.asyncio
async def test_server_restart_resume_works_across_rebuilt_graph(fake_llm_overrides: dict[str, Any]) -> None:
    shared_cp = InMemorySaver()
    shared_store = InMemoryStore()
    graph_before_restart = build_graph(checkpointer=shared_cp, store=shared_store)
    config = {"configurable": {"thread_id": "u1:r_restart", "user_id": "u1", "llm_overrides": fake_llm_overrides}}

    _, intrs1 = await _drive_to_interrupt_or_end(
        graph_before_restart,
        {
            "run_id": "r_restart",
            "user_id": "u1",
            "adzuna_mode_override": "fixtures",
            "request_input": {"role": "Data Analyst", "location": "Bangalore"},
        },
        config,
    )
    assert intrs1[0].value["kind"] == "plan"

    # Simulate process restart: build brand-new graph instance attached to same checkpointer + store
    graph_after_restart = build_graph(checkpointer=shared_cp, store=shared_store)
    _, intrs2 = await _drive_to_interrupt_or_end(
        graph_after_restart,
        Command(resume={"kind": "plan", "action": "approve"}),
        config,
    )
    assert intrs2 == []
    state = (await graph_after_restart.aget_state(config)).values
    assert state["brief"] is not None
