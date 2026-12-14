"""Node 7: `clean` — exact & fingerprint deduplication, repost detection, and relevance gate."""

from __future__ import annotations

import time
from typing import Any

from savi.agent.events import emit, emit_node_completed, emit_node_started
from savi.agent.state import SaviState
from savi.analysis.dedupe import dedupe_postings
from savi.analysis.relevance import filter_relevant_postings


async def clean_node(state: SaviState) -> dict[str, Any]:
    """Deduplicate raw postings and apply the title relevance gate."""
    t0 = time.perf_counter()
    emit_node_started("clean")

    raw_postings = list(state.get("raw_postings") or [])
    plan = state["plan"]

    unique, duplicates_removed, reposts_detected = dedupe_postings(raw_postings)
    relevant, _, irrelevant_removed = filter_relevant_postings(
        unique,
        title_variants=plan.title_variants,
        exclude_keywords=plan.exclude_keywords,
    )

    stats = {
        "raw": len(raw_postings),
        "unique": len(unique),
        "duplicates_removed": duplicates_removed,
        "irrelevant_removed": irrelevant_removed,
        "relevant": len(relevant),
        "reposts_detected": reposts_detected,
    }
    emit("postings_update", "clean", stats)

    # Record relevant_after on the latest retry if one just executed
    retries = list(state.get("retries") or [])
    if retries and retries[-1].relevant_after is None:
        retries[-1].relevant_after = len(relevant)

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "clean",
        dur_ms,
        f"Kept {len(relevant)} relevant postings ({duplicates_removed} duplicates removed)",
        f"clean raw={len(raw_postings)} unique={len(unique)} relevant={len(relevant)} reposts={reposts_detected}",
    )

    return {
        "postings": relevant,
        "cleaning_stats": stats,
    }
