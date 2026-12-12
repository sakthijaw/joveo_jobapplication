"""Shared pytest fixtures and offline fake LLMs for unit and integration tests."""

from __future__ import annotations

import json
import uuid
from typing import Any

import pytest
from langchain_core.messages import AIMessage
from pydantic import BaseModel

from savi.agent.nodes.extract_batch import BatchExtraction
from savi.agent.nodes.intake import _IntakeLLMOutput
from savi.agent.state import Extraction, SearchPlan
from savi.brief.schemas import BriefDraft, DraftInsight


class FakeStructuredRunnable:
    """Fake runnable returned by `FakeChatModel.with_structured_output(schema)`."""

    def __init__(self, schema: type[BaseModel], *, fail_mode: str | None = None, role_hint: str = "main") -> None:
        self.schema = schema
        self.fail_mode = fail_mode
        self.role_hint = role_hint

    async def ainvoke(self, messages: list[Any]) -> Any:
        if self.fail_mode == "garbage":
            raise ValueError("Simulated malformed structured output")

        # Read the original JSON human payload (messages[1]) even when repair_msg is appended at [-1]
        human_msgs = [m for m in messages if str(getattr(m, "content", "")).lstrip().startswith("{")]
        content = str(getattr(human_msgs[0], "content", "")) if human_msgs else str(getattr(messages[-1], "content", ""))

        if self.schema is _IntakeLLMOutput:
            payload = json.loads(content)
            role = payload.get("role", "").strip()
            loc = payload.get("location", "").strip()
            role_l = role.lower()
            loc_l = loc.lower()
            conf = 0.4 if role_l in {"engineer", "analyst", "manager"} else 0.95
            loc_level = "region" if loc_l in {"texas", "california", "karnataka"} else "city"
            country = "in" if "bangalore" in loc_l or "coimbatore" in loc_l else "us"
            return _IntakeLLMOutput(
                role=role,
                role_confidence=conf,
                location=loc,
                location_level=loc_level,
                country=country,
            )

        if self.schema is SearchPlan:
            payload = json.loads(content)
            role = payload.get("role", "Data Analyst")
            loc = payload.get("location", "Bangalore")
            country = payload.get("country", "in")
            if "software engineer" in role.lower() and country == "in":
                return SearchPlan(
                    title_variants=["Software Engineer", "Software Developer"],
                    exclude_keywords=["civil", "mechanical"],
                    location=loc,
                    country=country,
                    max_days_old=30,
                    target_postings=280,
                    max_pages_per_title=3,
                    rationale="Fetch multiple variants and pages for 200+ batch test.",
                )
            return SearchPlan(
                title_variants=[role],
                exclude_keywords=["data entry"],
                location=loc,
                country=country,
                max_days_old=30,
                target_postings=100,
                max_pages_per_title=2,
                rationale="Targeted primary role search.",
            )

        if self.schema is BatchExtraction:
            # Extract `<posting id="...">` IDs from fenced XML
            import re

            ids = re.findall(r'<posting id="([^"]+)">', content)
            items = [
                Extraction(
                    posting_id=pid,
                    skills=["Python", "SQL", "PostgreSQL"],
                    seniority="mid",
                    work_mode="hybrid",
                    salary_period_hint="year",
                    relevant=True,
                )
                for pid in ids
            ]
            return BatchExtraction(items=items)

        if self.schema is BriefDraft:
            payload = json.loads(content)
            facts = payload.get("facts_table") or []
            f_rel = facts[0]["id"] if facts else "F1"
            f_14 = facts[1]["id"] if len(facts) > 1 else f_rel
            f_sal_share = next((f["id"] for f in facts if "Disclosed-salary" in f["label"]), f_rel)
            f_med = next((f["id"] for f in facts if "Median annual pay" in f["label"]), None)
            f_sk = next((f["id"] for f in facts if f["label"].startswith("Skill share:")), f_rel)
            f_out = next((f["id"] for f in facts if "outlook score" in f["label"].lower()), f_rel)
            f_emp = next((f["id"] for f in facts if f["label"].startswith("Top employer #1")), f_rel)

            is_low = all(f.get("confidence") == "Low" for f in facts[:2]) if facts else False
            thin_str = " Evidence is limited and directional only." if is_low else ""

            sal_low = any(f["id"] in {f_sal_share, f_med} and f.get("confidence") == "Low" for f in facts)
            sal_thin = " Sample is limited and directional only." if sal_low else ""

            sk_low = any(f["id"] == f_sk and f.get("confidence") == "Low" for f in facts)
            sk_thin = " Sample is directional only." if sk_low else ""

            comp_stmt = (
                f"Disclosed pay covers {{{f_sal_share}}} with median {{{f_med}}}.{sal_thin}"
                if f_med
                else f"Salary disclosure covers {{{f_sal_share}}} of listings; pay evidence is limited and directional only."
            )

            return BriefDraft(
                summary=(
                    f"Active market demand includes {{{f_rel}}} relevant postings with {{{f_14}}} recent.{thin_str} "
                    f"Hiring outlook is assessed at {{{f_out}}}."
                ),
                insights=[
                    DraftInsight(
                        dimension="demand",
                        statement=f"Employer demand shows {{{f_rel}}} active listings and {{{f_14}}} recent posts.{thin_str}",
                        fact_ids=[f_rel, f_14] if f_14 != f_rel else [f_rel],
                    ),
                    DraftInsight(
                        dimension="compensation",
                        statement=comp_stmt,
                        fact_ids=[f_sal_share, f_med] if f_med else [f_sal_share],
                    ),
                    DraftInsight(
                        dimension="skills",
                        statement=f"Top requested technical capability appears in {{{f_sk}}} of roles.{sk_thin}",
                        fact_ids=[f_sk],
                    ),
                    DraftInsight(
                        dimension="employers",
                        statement=f"Leading employer volume comes from {{{f_emp}}}.{thin_str}",
                        fact_ids=[f_emp],
                    ),
                ],
                job_title=payload.get("role", "Target Role"),
                title_rationale=f"Directly matches {{{f_rel}}} active listings.",
                outlook_reason=f"Market conditions score {{{f_out}}} based on volume and competition.",
            )

        raise ValueError(f"Unsupported fake schema: {self.schema}")


class FakeChatModel:
    """Offline deterministic replacement for ChatNVIDIA supporting `bind_tools` and `with_structured_output`."""

    def __init__(self, *, fail_mode: str | None = None, role_hint: str = "main", pages_to_fetch: int = 2) -> None:
        self.fail_mode = fail_mode
        self.role_hint = role_hint
        self.pages_to_fetch = pages_to_fetch
        self._tools_bound = False

    def bind_tools(self, tools: list[Any]) -> FakeChatModel:
        clone = FakeChatModel(fail_mode=self.fail_mode, role_hint=self.role_hint, pages_to_fetch=self.pages_to_fetch)
        clone._tools_bound = True
        return clone

    def with_structured_output(self, schema: type[BaseModel]) -> FakeStructuredRunnable:
        return FakeStructuredRunnable(schema, fail_mode=self.fail_mode, role_hint=self.role_hint)

    async def ainvoke(self, messages: list[Any]) -> AIMessage:
        # Used by `fetch_agent`
        last = messages[-1]
        from langchain_core.messages import ToolMessage

        if isinstance(last, ToolMessage):
            return AIMessage(content="DONE")

        payload = json.loads(str(last.content))
        plan = payload["plan"]
        where = plan["location"]
        country = plan["country"]
        days = plan["max_days_old"]
        max_pages = min(plan.get("max_pages_per_title", 1), self.pages_to_fetch)

        calls = [
            {
                "id": f"tc_{uuid.uuid4().hex[:8]}",
                "name": "search_jobs",
                "args": {
                    "what": what,
                    "where": where,
                    "country": country,
                    "page": p,
                    "max_days_old": days,
                },
            }
            for what in plan["title_variants"]
            for p in range(1, max_pages + 1)
        ]
        return AIMessage(content="", tool_calls=calls)


@pytest.fixture
def fake_llm_overrides() -> dict[str, Any]:
    return {
        "main": FakeChatModel(role_hint="main", pages_to_fetch=5),
        "worker": FakeChatModel(role_hint="worker"),
        "fallback": FakeChatModel(role_hint="fallback"),
    }
