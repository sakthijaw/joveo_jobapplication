"""The UI must not receive an actionable pause before durable paused state."""
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

from savi.agent.runner import RunManager


@pytest.mark.asyncio
async def test_interrupt_is_published_after_durable_paused_update() -> None:
    order: list[str] = []
    payload = {"kind": "plan", "plan": {}, "editable_fields": []}

    async def stream(*args, **kwargs):
        yield "custom", {"type": "interrupt", "node": "approve_plan", "data": payload}

    graph = SimpleNamespace(astream=stream, aget_state=AsyncMock(return_value=SimpleNamespace(
        tasks=[SimpleNamespace(interrupts=[SimpleNamespace(value=payload)])], values={})))

    async def update(run_id, fields):
        if fields.get("status") == "paused":
            order.append("durable_pause")

    async def append(run_id, seq, env):
        if env["type"] == "interrupt":
            order.append("interrupt_event")

    manager = RunManager()
    manager.set_graph(graph)
    with (
        patch("savi.agent.runner.get_run_doc", new=AsyncMock(return_value={})),
        patch("savi.agent.runner.update_run_doc", side_effect=update),
        patch("savi.agent.runner.append_run_event", side_effect=append),
    ):
        await manager._drive_graph(run_id="r_test", user_id="u_test", thread_id="u_test:r_test", graph_input={}, seq_counter=[0])
    assert order == ["durable_pause", "interrupt_event"]
