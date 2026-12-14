"""Node 10b: `extract_batch` — parallel worker LLM extraction via LangGraph `Send()`."""

from __future__ import annotations

import re
import time
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from pydantic import BaseModel, Field

from savi.agent.events import emit, emit_node_completed, emit_node_started, emit_warning
from savi.agent.nodes.helpers import load_prompt
from savi.agent.state import ExtractBatchState, Extraction, Posting
from savi.analysis.relevance import sanitise_posting_text
from savi.analysis.skills import load_skill_aliases
from savi.llm.structured import invoke_structured
from savi.logging import get_logger

log = get_logger(__name__)


class BatchExtraction(BaseModel):
    """Structured output returned by a worker for a batch of postings."""

    items: list[Extraction] = Field(default_factory=list)


def _deterministic_extract_one(posting: Posting, clean_text: str) -> Extraction:
    """Fallback deterministic extraction when worker LLM is unavailable or omits a posting."""
    blob = f"{posting.title} {clean_text}".lower()
    aliases = load_skill_aliases()
    found: list[str] = []
    for alias, canon in aliases.items():
        if len(alias) <= 2:
            if re.search(rf"\b{re.escape(alias)}\b", blob):
                if canon not in found:
                    found.append(canon)
        elif re.search(rf"(?<!\w){re.escape(alias)}(?!\w)", blob):
            if canon not in found:
                found.append(canon)
        if len(found) >= 15:
            break

    seniority = "unknown"
    if re.search(r"\bintern\b", blob):
        seniority = "intern"
    elif re.search(r"\b(lead|principal|staff)\b", blob):
        seniority = "lead"
    elif re.search(r"\b(senior|sr\.?)\b", blob):
        seniority = "senior"
    elif re.search(r"\b(junior|jr\.?|entry)\b", blob):
        seniority = "junior"
    elif re.search(r"\bmid\b", blob):
        seniority = "mid"

    work_mode = "unknown"
    if re.search(r"\bhybrid\b", blob):
        work_mode = "hybrid"
    elif re.search(r"\bremote\b", blob):
        work_mode = "remote"
    elif re.search(r"\b(onsite|on-site|in[- ]office)\b", blob):
        work_mode = "onsite"

    period_hint = "unknown"
    if re.search(r"(/hr|/hour|per\s+hour|hourly)", blob):
        period_hint = "hour"
    elif re.search(r"(/day|per\s+day|daily)", blob):
        period_hint = "day"
    elif re.search(r"(/mo|/month|per\s+month|p\.m\.)", blob):
        period_hint = "month"
    elif re.search(r"(/yr|/year|per\s+annum|p\.a\.|lpa)", blob):
        period_hint = "year"

    return Extraction(
        posting_id=posting.posting_id,
        skills=found,
        seniority=seniority,  # type: ignore[arg-type]
        work_mode=work_mode,  # type: ignore[arg-type]
        salary_period_hint=period_hint,  # type: ignore[arg-type]
        relevant=True,
    )


def _fence_postings(postings: list[Posting]) -> tuple[str, dict[str, str], int]:
    blocks: list[str] = []
    clean_texts: dict[str, str] = {}
    stripped_total = 0
    for p in postings:
        clean_desc, stripped = sanitise_posting_text(p.description, max_chars=1500)
        stripped_total += stripped
        clean_texts[p.posting_id] = clean_desc
        clean_title, _ = sanitise_posting_text(p.title, max_chars=200)
        clean_company, _ = sanitise_posting_text(p.company, max_chars=150)
        blocks.append(
            f'<posting id="{p.posting_id}">'
            f"<title>{clean_title}</title>"
            f"<company>{clean_company}</company>"
            f"<text>{clean_desc}</text>"
            f"</posting>"
        )
    return "\n".join(blocks), clean_texts, stripped_total


async def extract_batch_node(state: ExtractBatchState, config: RunnableConfig) -> dict[str, Any]:
    """Extract skills, seniority, work mode, and salary period hint for one posting batch."""
    t0 = time.perf_counter()
    emit_node_started("extract_batch")

    batch_idx = state.get("batch_index", 0)
    role = state.get("role", "Target Role")
    postings = list(state.get("postings") or [])
    if not postings:
        return {"extractions": []}

    fenced_xml, clean_texts, stripped_total = _fence_postings(postings)
    if stripped_total > 0:
        emit_warning(
            "extract_batch",
            "INJECTION_NEUTRALISED",
            f"Stripped {stripped_total} suspicious instruction-like line(s) from job snippets in batch {batch_idx}.",
        )

    cfg_overrides = (config.get("configurable") or {}).get("llm_overrides") or {}
    sys_prompt = load_prompt("extract.md").replace("{role}", role)

    by_id: dict[str, Extraction] = {}
    try:
        batch_out, _, used_fb, fb_reason = await invoke_structured(
            BatchExtraction,
            [SystemMessage(content=sys_prompt), HumanMessage(content=fenced_xml)],
            role="worker",
            temperature=0.0,
            max_completion_tokens=4096,
            llm_override=cfg_overrides.get("worker"),
            fallback_override=cfg_overrides.get("fallback"),
        )
        if used_fb and fb_reason:
            emit("fallback_used", "extract_batch", {"model": "fallback", "reason": fb_reason})
        for item in batch_out.items:
            by_id[str(item.posting_id)] = item
    except Exception as exc:
        log.warning("extract_batch_llm_fallback", batch=batch_idx, error=str(exc))

    # Retry any missing postings once individually; fall back to deterministic regex extractor
    final_items: list[Extraction] = []
    for p in postings:
        ext = by_id.get(p.posting_id)
        if ext is None:
            try:
                single_xml, _, _ = _fence_postings([p])
                single_out, _, _, _ = await invoke_structured(
                    Extraction,
                    [SystemMessage(content=sys_prompt), HumanMessage(content=single_xml)],
                    role="worker",
                    temperature=0.0,
                    max_completion_tokens=512,
                    llm_override=cfg_overrides.get("worker"),
                    fallback_override=cfg_overrides.get("fallback"),
                )
                ext = single_out.model_copy(update={"posting_id": p.posting_id})
            except Exception:
                ext = _deterministic_extract_one(p, clean_texts[p.posting_id])
        final_items.append(ext)

    skills_found = len({s for item in final_items for s in item.skills})
    emit(
        "batch_completed",
        "extract_batch",
        {"index": batch_idx, "postings": len(final_items), "skills_found": skills_found},
    )

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "extract_batch",
        dur_ms,
        f"Extracted skills from batch {batch_idx + 1} ({len(final_items)} postings)",
        f"extract_batch index={batch_idx} postings={len(final_items)} unique_skills={skills_found}",
    )
    return {"extractions": final_items}
