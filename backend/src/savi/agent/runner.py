"""Background graph runner, SSE event persistence/pub-sub, and interrupt resume/cancel."""

from __future__ import annotations

import asyncio
import uuid
from datetime import UTC, datetime
from typing import Any

from langgraph.types import Command

from savi.config import get_settings
from savi.db.briefs_repo import save_brief_doc
from savi.db.events_repo import append_run_event, get_last_seq
from savi.db.runs_repo import create_run_doc, get_run_doc, update_run_doc
from savi.llm.models import get_model_info
from savi.logging import get_logger

log = get_logger(__name__)

_TERMINAL_EVENTS = frozenset({"run_completed", "error"})


class RunManager:
    """Manages active LangGraph background runs and per-run SSE subscriber queues."""

    def __init__(self) -> None:
        self._tasks: dict[str, asyncio.Task[None]] = {}
        self._subscribers: dict[str, set[asyncio.Queue[dict[str, Any] | None]]] = {}
        self._graph: Any | None = None

    def set_graph(self, graph: Any) -> None:
        self._graph = graph

    def get_graph(self) -> Any:
        if self._graph is None:
            from savi.agent.graph import build_graph

            self._graph = build_graph()
        return self._graph

    def subscribe(self, run_id: str) -> asyncio.Queue[dict[str, Any] | None]:
        q: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue(maxsize=500)
        self._subscribers.setdefault(run_id, set()).add(q)
        return q

    def unsubscribe(self, run_id: str, q: asyncio.Queue[dict[str, Any] | None]) -> None:
        subs = self._subscribers.get(run_id)
        if subs:
            subs.discard(q)
            if not subs:
                self._subscribers.pop(run_id, None)

    def _publish(self, run_id: str, item: dict[str, Any] | None) -> None:
        for q in list(self._subscribers.get(run_id) or ()):
            try:
                q.put_nowait(item)
            except asyncio.QueueFull:
                pass

    async def _emit_envelope(
        self,
        run_id: str,
        event_type: str,
        node: str | None,
        data: dict[str, Any],
        seq_counter: list[int],
    ) -> dict[str, Any]:
        seq_counter[0] += 1
        envelope = {
            "seq": seq_counter[0],
            "type": event_type,
            "run_id": run_id,
            "ts": datetime.now(UTC).isoformat(),
            "node": node,
            "data": data,
        }
        await append_run_event(run_id, seq_counter[0], envelope)
        self._publish(run_id, envelope)
        return envelope

    async def start_run(
        self,
        *,
        user_id: str,
        request_input: dict[str, Any],
        adzuna_mode_override: str | None = None,
        llm_overrides: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Create run doc in MongoDB and launch background execution."""
        settings = get_settings()
        run_id = f"r_{uuid.uuid4().hex[:12]}"
        thread_id = f"{user_id}:{run_id}"
        doc = await create_run_doc(
            run_id=run_id,
            user_id=user_id,
            thread_id=thread_id,
            request_input=request_input,
        )

        initial_state: dict[str, Any] = {
            "run_id": run_id,
            "user_id": user_id,
            "request_input": request_input,
            "adzuna_mode_override": adzuna_mode_override,
        }
        seq_counter = [0]
        await self._emit_envelope(
            run_id,
            "run_started",
            None,
            {
                "request": request_input,
                "models": {k: v for k, v in get_model_info().items() if k != "verified_at"},
                "adzuna_mode": adzuna_mode_override or settings.ADZUNA_MODE,
            },
            seq_counter,
        )

        task = asyncio.create_task(
            self._drive_graph(
                run_id=run_id,
                user_id=user_id,
                thread_id=thread_id,
                graph_input=initial_state,
                seq_counter=seq_counter,
                llm_overrides=llm_overrides,
            )
        )
        self._tasks[run_id] = task
        return doc

    async def resume_run(
        self,
        *,
        run_doc: dict[str, Any],
        resume_payload: dict[str, Any],
        llm_overrides: dict[str, Any] | None = None,
    ) -> None:
        """Resume a paused run with `Command(resume=...)` on the exact saved thread."""
        run_id = run_doc["run_id"]
        user_id = run_doc["user_id"]
        thread_id = run_doc["thread_id"]
        last_seq = await get_last_seq(run_id)
        seq_counter = [last_seq]

        await update_run_doc(run_id, {"status": "running", "pending_interrupt": None})
        task = asyncio.create_task(
            self._drive_graph(
                run_id=run_id,
                user_id=user_id,
                thread_id=thread_id,
                graph_input=Command(resume=resume_payload),
                seq_counter=seq_counter,
                llm_overrides=llm_overrides,
            )
        )
        self._tasks[run_id] = task

    async def cancel_run(self, run_id: str) -> None:
        """Cancel an active or paused run cleanly."""
        task = self._tasks.get(run_id)
        if task and not task.done():
            task.cancel()
        await update_run_doc(run_id, {"status": "cancelled", "pending_interrupt": None})
        last_seq = await get_last_seq(run_id)
        await self._emit_envelope(
            run_id,
            "error",
            None,
            {"code": "RUN_CANCELLED", "message": "Run cancelled by user.", "recoverable": False},
            [last_seq],
        )
        self._publish(run_id, None)

    async def _drive_graph(
        self,
        *,
        run_id: str,
        user_id: str,
        thread_id: str,
        graph_input: Any,
        seq_counter: list[int],
        llm_overrides: dict[str, Any] | None = None,
    ) -> None:
        settings = get_settings()
        graph = self.get_graph()
        config: dict[str, Any] = {"configurable": {"thread_id": thread_id, "user_id": user_id}}
        if llm_overrides:
            config["configurable"]["llm_overrides"] = llm_overrides

        async def _run_stream() -> None:
            async for stream_mode, payload in graph.astream(
                graph_input,
                config=config,
                stream_mode=["custom", "updates"],
            ):
                if stream_mode == "custom" and isinstance(payload, dict):
                    etype = str(payload.get("type") or "node_progress")
                    node = payload.get("node")
                    data = dict(payload.get("data") or {})
                    # Deduplicate interrupt event emission: runner handles canonical pause status below
                    if etype == "node_started" and node:
                        await update_run_doc(run_id, {"current_node": node})
                    await self._emit_envelope(run_id, etype, node, data, seq_counter)

        try:
            await asyncio.wait_for(_run_stream(), timeout=settings.RUN_TIMEOUT_S)

            snapshot = await graph.aget_state(config)
            interrupts = [intr for t in (snapshot.tasks or ()) for intr in (getattr(t, "interrupts", ()) or ())]
            if interrupts:
                intr_payload = interrupts[0].value
                await update_run_doc(
                    run_id,
                    {"status": "paused", "pending_interrupt": intr_payload},
                )
                return

            values = snapshot.values or {}
            brief = values.get("brief")
            brief_md = values.get("brief_markdown") or ""
            if isinstance(brief, dict) and brief.get("brief_id"):
                meta_cur = ((brief.get("meta") or {}).get("currency")) or "USD"
                evidence_map: dict[str, dict[str, Any]] = {}
                for p in values.get("postings") or []:
                    sal_val = None
                    if p.salary_min is not None and p.salary_max is not None:
                        sal_val = round((p.salary_min + p.salary_max) / 2.0, 2)
                    elif p.salary_min is not None or p.salary_max is not None:
                        sal_val = float(p.salary_min if p.salary_min is not None else p.salary_max)
                    evidence_map[p.posting_id] = {
                        "posting_id": p.posting_id,
                        "title": p.title,
                        "company": p.company,
                        "location": p.location,
                        "created": p.created,
                        "salary_annual": sal_val,
                        "salary_is_predicted": bool(p.salary_is_predicted),
                        "currency": meta_cur,
                        "url": p.url,
                    }
                await save_brief_doc(
                    brief_id=brief["brief_id"],
                    run_id=run_id,
                    user_id=user_id,
                    brief=brief,
                    markdown=brief_md,
                    evidence_postings=evidence_map,
                )
                outlook_label = (brief.get("hiring_outlook") or {}).get("label")
                await update_run_doc(
                    run_id,
                    {
                        "status": "completed",
                        "pending_interrupt": None,
                        "outlook": outlook_label,
                        "brief_id": brief["brief_id"],
                    },
                )
            else:
                await update_run_doc(run_id, {"status": "failed"})
                await self._emit_envelope(
                    run_id,
                    "error",
                    None,
                    {"code": "INTERNAL", "message": "Run ended without producing a brief.", "recoverable": False},
                    seq_counter,
                )
            self._publish(run_id, None)

        except TimeoutError:
            log.warning("run_timeout", run_id=run_id, timeout_s=settings.RUN_TIMEOUT_S)
            await update_run_doc(run_id, {"status": "failed", "pending_interrupt": None})
            await self._emit_envelope(
                run_id,
                "error",
                None,
                {"code": "RUN_TIMEOUT", "message": "Run timed out before completion.", "recoverable": False},
                seq_counter,
            )
            self._publish(run_id, None)
        except asyncio.CancelledError:
            log.info("run_cancelled", run_id=run_id)
            raise
        except Exception as exc:
            log.exception("run_failed", run_id=run_id, error=str(exc))
            current = await get_run_doc(run_id)
            if not current or current.get("status") != "cancelled":
                await update_run_doc(run_id, {"status": "failed", "pending_interrupt": None})
                await self._emit_envelope(
                    run_id,
                    "error",
                    None,
                    {"code": "INTERNAL", "message": "Agent run failed unexpectedly.", "recoverable": False},
                    seq_counter,
                )
                self._publish(run_id, None)
        finally:
            self._tasks.pop(run_id, None)


run_manager = RunManager()
