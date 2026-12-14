"""LangGraph StateGraph builder for the SAVI talent-market agent."""

from __future__ import annotations

from typing import Any

from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.checkpoint.mongodb import MongoDBSaver
from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
from langgraph.graph import END, START, StateGraph
from langgraph.store.base import BaseStore
from langgraph.store.mongodb import MongoDBStore

from savi.agent.nodes.approve_plan import approve_plan_node
from savi.agent.nodes.broaden import broaden_node
from savi.agent.nodes.clarify import clarify_node
from savi.agent.nodes.clarity_gate import clarity_gate_node
from savi.agent.nodes.clean import clean_node
from savi.agent.nodes.compute_facts import compute_facts_node
from savi.agent.nodes.dispatch import dispatch_node
from savi.agent.nodes.extract_batch import extract_batch_node
from savi.agent.nodes.fetch_agent import fetch_agent_node, tools_node
from savi.agent.nodes.finalize import finalize_node
from savi.agent.nodes.intake import intake_node
from savi.agent.nodes.plan import plan_node
from savi.agent.nodes.verify_brief import verify_brief_node
from savi.agent.nodes.write_brief import write_brief_node
from savi.agent.routing import (
    route_after_clarity,
    route_after_clean,
    route_after_dispatch,
    route_after_fetch_agent,
    route_after_verify,
)
from savi.agent.state import SaviState
from savi.config import get_settings
from savi.db.mongo import get_sync_client, get_sync_db


def create_mongo_checkpointer() -> MongoDBSaver:
    """Create MongoDB-backed LangGraph checkpointer with explicit Pydantic allowlist."""
    settings = get_settings()
    serde = JsonPlusSerializer(
        allowed_msgpack_modules=[
            ("savi.agent.state", "HiringRequest"),
            ("savi.agent.state", "ClarityResult"),
            ("savi.agent.state", "QA"),
            ("savi.agent.state", "SearchPlan"),
            ("savi.agent.state", "Posting"),
            ("savi.agent.state", "Extraction"),
            ("savi.agent.state", "Fact"),
            ("savi.agent.state", "RetryRecord"),
        ]
    )
    return MongoDBSaver(client=get_sync_client(), db_name=settings.MONGODB_DB, serde=serde)


def create_mongo_store() -> MongoDBStore:
    """Create MongoDB-backed LangGraph Store for cross-run user memory."""
    return MongoDBStore(collection=get_sync_db()["langgraph_store"])


def build_graph(
    checkpointer: BaseCheckpointSaver | None = None,
    store: BaseStore | None = None,
) -> Any:
    """Assemble and compile the SAVI StateGraph."""
    builder = StateGraph(SaviState)

    builder.add_node("intake", intake_node)
    builder.add_node("clarity_gate", clarity_gate_node)
    builder.add_node("clarify", clarify_node)
    builder.add_node("plan", plan_node)
    builder.add_node("approve_plan", approve_plan_node)
    builder.add_node("fetch_agent", fetch_agent_node)
    builder.add_node("tools", tools_node)
    builder.add_node("clean", clean_node)
    builder.add_node("broaden", broaden_node)
    builder.add_node("dispatch", dispatch_node)
    builder.add_node("extract_batch", extract_batch_node)
    builder.add_node("compute_facts", compute_facts_node)
    builder.add_node("write_brief", write_brief_node)
    builder.add_node("verify_brief", verify_brief_node)
    builder.add_node("finalize", finalize_node)

    builder.add_edge(START, "intake")
    builder.add_edge("intake", "clarity_gate")
    builder.add_conditional_edges("clarity_gate", route_after_clarity, {"clarify": "clarify", "plan": "plan"})
    builder.add_edge("clarify", "clarity_gate")
    builder.add_edge("plan", "approve_plan")
    builder.add_edge("approve_plan", "fetch_agent")
    builder.add_conditional_edges("fetch_agent", route_after_fetch_agent, {"tools": "tools", "clean": "clean"})
    builder.add_edge("tools", "fetch_agent")
    builder.add_conditional_edges("clean", route_after_clean, {"broaden": "broaden", "dispatch": "dispatch"})
    builder.add_edge("broaden", "fetch_agent")
    builder.add_conditional_edges(
        "dispatch",
        route_after_dispatch,
        {"extract_batch": "extract_batch", "compute_facts": "compute_facts"},
    )
    builder.add_edge("extract_batch", "compute_facts")
    builder.add_edge("compute_facts", "write_brief")
    builder.add_edge("write_brief", "verify_brief")
    builder.add_conditional_edges(
        "verify_brief",
        route_after_verify,
        {"finalize": "finalize", "write_brief": "write_brief"},
    )
    builder.add_edge("finalize", END)

    return builder.compile(
        checkpointer=checkpointer if checkpointer is not None else create_mongo_checkpointer(),
        store=store if store is not None else create_mongo_store(),
    )
