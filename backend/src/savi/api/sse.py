"""SSE event stream generator with replay (`Last-Event-ID` / `after`) and 15s heartbeat."""

from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from typing import Any

from fastapi import Request

from savi.agent.runner import run_manager
from savi.db.events_repo import list_events_after
from savi.db.runs_repo import get_run_doc

_TERMINAL_RUN_STATUSES = frozenset({"completed", "failed", "cancelled"})


def _format_sse_frame(envelope: dict[str, Any]) -> dict[str, str]:
    return {
        "id": str(envelope["seq"]),
        "event": str(envelope["type"]),
        "data": json.dumps(envelope, ensure_ascii=False),
    }


async def stream_run_events(
    *,
    run_id: str,
    request: Request,
    after_seq: int,
) -> AsyncIterator[dict[str, str]]:
    """Yield persisted replay events followed by live tailing and 15s heartbeats."""
    queue = run_manager.subscribe(run_id)
    last_sent = after_seq
    try:
        # 1. Replay all persisted events after `after_seq`
        persisted = await list_events_after(run_id, after_seq=after_seq)
        for env in persisted:
            seq = int(env["seq"])
            if seq > last_sent:
                last_sent = seq
                yield _format_sse_frame(env)
                if env["type"] in {"run_completed", "error"} and not (
                    env["type"] == "error" and (env.get("data") or {}).get("recoverable")
                ):
                    return

        run_doc = await get_run_doc(run_id)
        if run_doc and run_doc.get("status") in _TERMINAL_RUN_STATUSES:
            return

        # 2. Live tailing with 15s heartbeat and 500ms DB fallback check
        last_heartbeat = asyncio.get_running_loop().time()
        while True:
            if await request.is_disconnected():
                return
            try:
                item = await asyncio.wait_for(queue.get(), timeout=0.5)
                if item is None:
                    # Drain any remaining persisted events before closing
                    tail = await list_events_after(run_id, after_seq=last_sent)
                    for env in tail:
                        last_sent = int(env["seq"])
                        yield _format_sse_frame(env)
                    return
                seq = int(item["seq"])
                if seq > last_sent:
                    last_sent = seq
                    yield _format_sse_frame(item)
                    if item["type"] in {"run_completed", "error"} and not (
                        item["type"] == "error" and (item.get("data") or {}).get("recoverable")
                    ):
                        return
            except TimeoutError:
                # Poll DB fallback in case event was persisted by another task/worker
                missed = await list_events_after(run_id, after_seq=last_sent)
                for env in missed:
                    last_sent = int(env["seq"])
                    yield _format_sse_frame(env)
                    if env["type"] in {"run_completed", "error"} and not (
                        env["type"] == "error" and (env.get("data") or {}).get("recoverable")
                    ):
                        return

                run_doc = await get_run_doc(run_id)
                if run_doc and run_doc.get("status") in _TERMINAL_RUN_STATUSES:
                    return

                now = asyncio.get_running_loop().time()
                if now - last_heartbeat >= 15.0:
                    last_heartbeat = now
                    hb = {
                        "seq": last_sent,
                        "type": "heartbeat",
                        "run_id": run_id,
                        "ts": datetime.now(UTC).isoformat(),
                        "node": None,
                        "data": {},
                    }
                    yield {"event": "heartbeat", "data": json.dumps(hb)}
    finally:
        run_manager.unsubscribe(run_id, queue)
