"""Rich interactive CLI for running the SAVI agent end-to-end (`python -m savi.cli run ...`)."""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from langgraph.types import Command
from rich.console import Console
from rich.panel import Panel
from rich.prompt import Prompt

from savi.agent.graph import build_graph
from savi.config import REPO_ROOT
from savi.db.indexes import ensure_indexes
from savi.db.mongo import close_mongo, get_async_db
from savi.llm.budget import RunCallBudget, active_budget
from savi.llm.check_models import verify_models
from savi.logging import configure_logging

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

console = Console()


async def run_cli_flow(
    *,
    role: str,
    location: str,
    currency: str | None = None,
    mode: str = "fixtures",
    auto_approve_plan: bool = False,
    user_id: str = "cli",
    scripted_clarify: list[str] | None = None,
    out_dir: Path | None = None,
) -> dict[str, Any]:
    """Execute one full SAVI run via CLI, writing outputs and returning final state."""
    configure_logging("WARNING")
    budget_token = active_budget.set(RunCallBudget())
    await ensure_indexes(get_async_db())
    try:
        verify_models(run_tool_probe=False)
    except Exception:
        pass

    run_id = f"r_{uuid.uuid4().hex[:10]}"
    thread_id = f"{user_id}:{run_id}"
    graph = build_graph()
    config: dict[str, Any] = {"configurable": {"thread_id": thread_id, "user_id": user_id}}

    events_out: list[dict[str, Any]] = []
    questions_out: list[dict[str, Any]] = []
    seq = 0

    def _record_event(raw: dict[str, Any]) -> None:
        nonlocal seq
        seq += 1
        env = {
            "seq": seq,
            "type": raw.get("type", "node_progress"),
            "run_id": run_id,
            "ts": raw.get("ts") or datetime.now(UTC).isoformat(),
            "node": raw.get("node"),
            "data": raw.get("data") or {},
        }
        events_out.append(env)
        etype = env["type"]
        data = env["data"]
        if etype == "node_started":
            console.print(f"[bold cyan]>[/bold cyan] {data.get('label_simple')} [dim]({data.get('label_tech')})[/dim]")
        elif etype == "node_progress":
            console.print(f"  [dim]{data.get('message_simple')}[/dim]")
        elif etype == "warning":
            console.print(f"  [yellow]WARN [{data.get('code')}]:[/yellow] {data.get('message')}")
        elif etype == "verification":
            console.print(f"  [green]Verification attempt {data.get('attempt')}: passed={data.get('passed')}[/green]")

    current_input: Any = {
        "run_id": run_id,
        "user_id": user_id,
        "adzuna_mode_override": mode,
        "request_input": {
            "role": role,
            "location": location,
            "currency": currency,
            "seniority": "any",
            "work_mode": "any",
        },
    }

    script_idx = 0
    while True:
        async for chunk_mode, payload in graph.astream(
            current_input,
            config=config,
            stream_mode=["custom", "updates"],
        ):
            if chunk_mode == "custom" and isinstance(payload, dict):
                _record_event(payload)

        snapshot = await graph.aget_state(config)
        interrupts = [intr for task in (snapshot.tasks or ()) for intr in (getattr(task, "interrupts", ()) or ())]
        if not interrupts:
            break

        intr_val = interrupts[0].value
        kind = intr_val.get("kind")
        if kind == "clarify":
            console.print(Panel(intr_val.get("context", "Clarification needed"), title="Pause 1: Clarify"))
            answers: list[dict[str, str]] = []
            for q in intr_val.get("questions") or []:
                opts = q.get("options") or []
                console.print(f"\n[bold]{q['text']}[/bold] [dim]({q['why']})[/dim]")
                for idx, opt in enumerate(opts, 1):
                    console.print(f"  {idx}. {opt}")
                if scripted_clarify and script_idx < len(scripted_clarify):
                    raw_ans = scripted_clarify[script_idx]
                    script_idx += 1
                    console.print(f"  [cyan]Scripted answer:[/cyan] {raw_ans}")
                else:
                    raw_ans = Prompt.ask("Enter option number or text", default="1" if opts else "")
                if raw_ans.isdigit() and 1 <= int(raw_ans) <= len(opts):
                    chosen = opts[int(raw_ans) - 1]
                else:
                    chosen = raw_ans
                answers.append({"question_id": q["question_id"], "answer": chosen})
                questions_out.append({"question": q["text"], "answer": chosen, "round": intr_val.get("round", 1)})
            current_input = Command(resume={"kind": "clarify", "answers": answers})
        elif kind == "plan":
            plan_data = intr_val.get("plan") or {}
            console.print(Panel(json.dumps(plan_data, indent=2), title="Pause 2: Approve Search Plan"))
            if auto_approve_plan:
                console.print("  [cyan]Auto-approving search plan[/cyan]")
                current_input = Command(resume={"kind": "plan", "action": "approve"})
            else:
                choice = Prompt.ask("[a]pprove or [e]dit JSON", choices=["a", "e"], default="a")
                if choice == "a":
                    current_input = Command(resume={"kind": "plan", "action": "approve"})
                else:
                    raw_json = Prompt.ask("Paste edited plan JSON fields")
                    edits = json.loads(raw_json)
                    current_input = Command(resume={"kind": "plan", "action": "edit", "plan": edits})
        else:
            current_input = Command(resume={})

    final_state = (await graph.aget_state(config)).values
    target_dir = out_dir or (REPO_ROOT / "out" / run_id)
    target_dir.mkdir(parents=True, exist_ok=True)

    brief = final_state.get("brief") or {}
    brief_md = final_state.get("brief_markdown") or ""
    (target_dir / "brief.json").write_text(json.dumps(brief, indent=2, ensure_ascii=False), encoding="utf-8")
    (target_dir / "brief.md").write_text(brief_md, encoding="utf-8")
    (target_dir / "questions.json").write_text(json.dumps(questions_out, indent=2, ensure_ascii=False), encoding="utf-8")
    (target_dir / "events.jsonl").write_text(
        "\n".join(json.dumps(e, ensure_ascii=False) for e in events_out) + "\n",
        encoding="utf-8",
    )

    console.print(
        Panel(
            f"Run ID: {run_id}\nOutlook: {(brief.get('hiring_outlook') or {}).get('label')}\nSaved to: {target_dir}",
            title="SAVI Run Completed",
            border_style="green",
        )
    )
    await close_mongo()
    active_budget.reset(budget_token)
    return {"run_id": run_id, "out_dir": str(target_dir), "brief": brief, "events_count": len(events_out)}


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m savi.cli", description="SaVi Scout CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    run_p = sub.add_parser("run", help="Run SAVI talent market scout")
    run_p.add_argument("--role", required=True, help="Target role title")
    run_p.add_argument("--location", required=True, help="Target city, region, or country")
    run_p.add_argument("--currency", default=None, help="Override currency (e.g. INR, USD)")
    run_p.add_argument("--mode", default="fixtures", choices=["fixtures", "mock", "cache_only", "live"])
    run_p.add_argument("--auto-approve-plan", action="store_true")
    run_p.add_argument("--user", default="cli")

    args = parser.parse_args()
    if args.command == "run":
        asyncio.run(
            run_cli_flow(
                role=args.role,
                location=args.location,
                currency=args.currency,
                mode=args.mode,
                auto_approve_plan=args.auto_approve_plan,
                user_id=args.user,
            )
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
