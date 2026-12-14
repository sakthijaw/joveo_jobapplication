"""Node 10a: `dispatch` — pass-through node emitting batch dispatch count before `Send` fan-out."""

from __future__ import annotations

import time
from typing import Any

from savi.agent.events import emit, emit_node_completed, emit_node_started
from savi.agent.state import SaviState
from savi.config import get_settings


async def dispatch_node(state: SaviState) -> dict[str, Any]:
    """Emit `batch_dispatched` metadata before LangGraph `Send` fans out `extract_batch`."""
    t0 = time.perf_counter()
    emit_node_started("dispatch")
    settings = get_settings()

    postings = state.get("postings") or []
    batch_size = settings.BATCH_SIZE
    num_batches = (len(postings) + batch_size - 1) // batch_size if postings else 0

    emit(
        "batch_dispatched",
        "dispatch",
        {
            "batches": num_batches,
            "batch_size": batch_size,
            "postings": len(postings),
        },
    )

    dur_ms = int((time.perf_counter() - t0) * 1000)
    emit_node_completed(
        "dispatch",
        dur_ms,
        f"Split {len(postings)} postings into {num_batches} parallel batch(es)",
        f"dispatch batches={num_batches} batch_size={batch_size}",
    )
    return {}
