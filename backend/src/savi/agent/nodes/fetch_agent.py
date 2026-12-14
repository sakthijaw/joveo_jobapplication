"""Nodes 6a & 6b: `fetch_agent` (LLM + `search_jobs` @tool) and `tools` (ToolNode)."""

from __future__ import annotations

import json
import time
import uuid
from typing import Any

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.runnables import RunnableConfig

from savi.agent.events import (
    emit,
    emit_node_completed,
    emit_node_progress,
    emit_node_started,
    emit_warning,
)
from savi.agent.nodes.helpers import load_prompt
from savi.agent.state import Posting, SaviState
from savi.config import get_settings
from savi.llm.budget import consume_call
from savi.llm.models import get_llm
from savi.logging import get_logger
from savi.tools.search_jobs import execute_search_jobs, search_jobs

log = get_logger(__name__)


async def fetch_agent_node(state: SaviState, config: RunnableConfig) -> dict[str, Any]:
    """Ask the main LLM (bound to `search_jobs`) which Adzuna search call(s) to make next."""
    t0 = time.perf_counter()
    emit_node_started("fetch_agent")
    settings = get_settings()

    plan = state["plan"]
    messages = list(state.get("messages") or [])
    raw_count = len(state.get("raw_postings") or [])
    tool_calls_used = state.get("tool_calls_used", 0)
    llm_calls = state.get("llm_calls", 0)

    if tool_calls_used >= settings.MAX_TOOL_CALLS_PER_RUN or llm_calls >= settings.MAX_LLM_CALLS_PER_RUN:
        done_msg = AIMessage(content="DONE")
        dur_ms = int((time.perf_counter() - t0) * 1000)
        emit_node_completed("fetch_agent", dur_ms, "Finished collecting postings", "fetch_agent budget stop -> clean")
        return {"messages": [done_msg]}

    prompt_messages: list[Any] = [SystemMessage(content=load_prompt("fetch_agent.md"))]
    if not messages:
        seed_human = HumanMessage(
            content=json.dumps(
                {
                    "plan": plan.model_dump(),
                    "already_fetched": raw_count,
                    "tool_calls_used": tool_calls_used,
                    "max_tool_calls": settings.MAX_TOOL_CALLS_PER_RUN,
                }
            )
        )
        prompt_messages.append(seed_human)
        extra_state_msgs = [seed_human]
    else:
        prompt_messages.extend(messages)
        extra_state_msgs = []

    cfg_overrides = (config.get("configurable") or {}).get("llm_overrides") or {}
    base_llm = cfg_overrides.get("main") or get_llm(role="main", temperature=0.0, max_completion_tokens=1024)
    llm_with_tools = base_llm.bind_tools([search_jobs])

    try:
        consume_call()
        ai_msg = await llm_with_tools.ainvoke(prompt_messages)
        llm_calls += 1
    except Exception as exc:
        log.warning("fetch_agent_llm_error", error=str(exc))
        if raw_count == 0 and tool_calls_used == 0:
            ai_msg = AIMessage(
                content="",
                tool_calls=[
                    {
                        "id": f"tc_{uuid.uuid4().hex[:8]}",
                        "name": "search_jobs",
                        "args": {
                            "what": plan.title_variants[0],
                            "where": plan.location,
                            "country": plan.country,
                            "page": 1,
                            "max_days_old": plan.max_days_old,
                        },
                    }
                ],
            )
        else:
            ai_msg = AIMessage(content="DONE")

    # Safety: if the model skipped calling any tool before anything was fetched, trigger page 1 once
    if not getattr(ai_msg, "tool_calls", None) and tool_calls_used == 0:
        ai_msg = AIMessage(
            content="",
            tool_calls=[
                {
                    "id": f"tc_{uuid.uuid4().hex[:8]}",
                    "name": "search_jobs",
                    "args": {
                        "what": plan.title_variants[0],
                        "where": plan.location,
                        "country": plan.country,
                        "page": 1,
                        "max_days_old": plan.max_days_old,
                    },
                }
            ],
        )

    planned_calls = len(getattr(ai_msg, "tool_calls", None) or [])
    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "fetch_agent",
        dur_ms,
        f"Requested {planned_calls} search batch(es)" if planned_calls else "Finished collecting postings",
        f"fetch_agent tool_calls={planned_calls} raw_so_far={raw_count}",
    )
    return {"messages": [*extra_state_msgs, ai_msg], "llm_calls": llm_calls}


async def tools_node(state: SaviState) -> dict[str, Any]:
    """Execute `search_jobs` tool calls safely and store full postings onto blackboard state."""
    t0 = time.perf_counter()
    emit_node_started("tools")
    settings = get_settings()

    messages = state.get("messages") or []
    last_msg = messages[-1] if messages else None
    tool_calls = list(getattr(last_msg, "tool_calls", None) or [])

    run_id = state.get("run_id")
    mode_override = state.get("adzuna_mode_override")
    tool_calls_used = state.get("tool_calls_used", 0)
    consecutive_failures = state.get("consecutive_live_failures", 0)
    circuit_open = state.get("circuit_open", False)
    existing_raw_count = len(state.get("raw_postings") or [])

    new_tool_msgs: list[ToolMessage] = []
    new_postings: list[Posting] = []
    new_api_calls: list[dict[str, Any]] = []
    new_warnings: list[str] = []

    for tc in tool_calls:
        tc_id = str(tc.get("id") or f"tc_{uuid.uuid4().hex[:8]}")
        if tool_calls_used >= settings.MAX_TOOL_CALLS_PER_RUN:
            new_tool_msgs.append(
                ToolMessage(
                    content=json.dumps({"error": "MAX_TOOL_CALLS_PER_RUN reached; stop calling search_jobs."}),
                    tool_call_id=tc_id,
                )
            )
            continue

        raw_args = dict(tc.get("args") or {})
        plan = state["plan"]
        tool_calls_used += 1
        try:
            if (raw_args.get("what") not in plan.title_variants
                or raw_args.get("country") != plan.country
                or raw_args.get("where", "") != plan.location
                or raw_args.get("max_days_old", 30) != plan.max_days_old
                or int(raw_args.get("page", 1)) > min(plan.max_pages_per_title, settings.MAX_PAGES_PER_TITLE)):
                raise ValueError("Search must follow the approved titles, location, country, window and page limit")
            outcome = await execute_search_jobs(
                raw_args,
                run_id=run_id,
                mode_override=mode_override,
                consecutive_live_failures=consecutive_failures,
                circuit_open=circuit_open,
            )
        except Exception as exc:
            log.warning("search_jobs_arg_error", error=str(exc), args=raw_args)
            new_tool_msgs.append(
                ToolMessage(
                    content=json.dumps({"error": f"Invalid tool args: {exc}"}),
                    tool_call_id=tc_id,
                )
            )
            continue

        consecutive_failures = outcome.consecutive_live_failures
        circuit_open = outcome.circuit_open

        emit(
            "tool_called",
            "tools",
            {
                "tool": "search_jobs",
                "args": {
                    "what": raw_args.get("what", ""),
                    "where": raw_args.get("where", ""),
                    "country": raw_args.get("country", ""),
                    "page": raw_args.get("page", 1),
                    "results_per_page": settings.ADZUNA_RESULTS_PER_PAGE,
                    "max_days_old": raw_args.get("max_days_old", 30),
                },
                "source": outcome.source,
            },
        )

        for w_code, w_msg in outcome.warnings:
            new_warnings.append(w_code)
            emit_warning("tools", w_code, w_msg)

        emit(
            "tool_result",
            "tools",
            {
                "count": len(outcome.postings),
                "page": int(raw_args.get("page", 1)),
                "total_available": outcome.total_available,
                "source": outcome.source,
            },
        )

        if outcome.postings:
            sample = [
                {
                    "posting_id": p.posting_id,
                    "title": p.title,
                    "company": p.company,
                    "location": p.location,
                }
                for p in outcome.postings[:12]
            ]
            emit("posting_sample", "tools", {"postings": sample})

        new_postings.extend(outcome.postings)
        new_api_calls.append(
            {
                "source": outcome.source,
                "query_key": outcome.query_key,
                "count": len(outcome.postings),
            }
        )
        emit(
            "postings_update",
            "tools",
            {
                "raw": existing_raw_count + len(new_postings),
                "unique": 0,
                "duplicates_removed": 0,
                "irrelevant_removed": 0,
                "relevant": 0,
                "reposts_detected": 0,
            },
        )
        emit_node_progress(
            "tools",
            f"Collected {existing_raw_count + len(new_postings)} postings so far",
            f"search_jobs returned {len(outcome.postings)} ({outcome.source})",
            {"raw": existing_raw_count + len(new_postings)},
        )

        new_tool_msgs.append(ToolMessage(content=json.dumps(outcome.summary), tool_call_id=tc_id))

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "tools",
        dur_ms,
        f"Fetched {len(new_postings)} job posting(s)",
        f"tools executed={len(new_api_calls)} added={len(new_postings)}",
    )

    return {
        "messages": new_tool_msgs,
        "raw_postings": new_postings,
        "api_calls": new_api_calls,
        "tool_calls_used": tool_calls_used,
        "consecutive_live_failures": consecutive_failures,
        "circuit_open": circuit_open,
        "warnings": new_warnings,
    }
