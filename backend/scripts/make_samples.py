"""Generate the committed sample runs (`samples/01_*` and `samples/02_*`) in fixtures mode."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

from savi.cli import run_cli_flow
from savi.config import REPO_ROOT


async def _write_sample(
    folder_name: str,
    *,
    role: str,
    location: str,
    currency: str | None,
    scripted_clarify: list[str] | None,
    readme_lines: list[str],
    user_id: str,
) -> None:
    sample_dir: Path = REPO_ROOT / "samples" / folder_name
    sample_dir.mkdir(parents=True, exist_ok=True)

    res = await run_cli_flow(
        role=role,
        location=location,
        currency=currency,
        mode="fixtures",
        auto_approve_plan=True,
        user_id=user_id,
        scripted_clarify=scripted_clarify,
        out_dir=sample_dir,
    )
    brief: dict[str, Any] = res["brief"]
    run_notes = brief.get("run_notes") or {}

    (sample_dir / "request.json").write_text(
        json.dumps(
            {"role": role, "location": location, "currency": currency, "seniority": "any", "work_mode": "any"},
            indent=2,
        ),
        encoding="utf-8",
    )
    (sample_dir / "plan.json").write_text(
        json.dumps(run_notes.get("plan") or {}, indent=2),
        encoding="utf-8",
    )

    if not scripted_clarify:
        (sample_dir / "questions.json").write_text(
            json.dumps({"questions": [], "note": "No clarification needed; request was unambiguous."}, indent=2),
            encoding="utf-8",
        )
    else:
        (sample_dir / "questions.json").write_text(
            json.dumps(
                {
                    "questions": run_notes.get("questions_asked") or [],
                    "note": "Clarified role and city on Pause 1, then approved SearchPlan on Pause 2.",
                },
                indent=2,
            ),
            encoding="utf-8",
        )

    (sample_dir / "README.md").write_text("\n".join(readme_lines) + "\n", encoding="utf-8")
    print(f"Sample ready: {sample_dir}")


async def main() -> None:
    await _write_sample(
        "01_clear_data_analyst_bangalore",
        role="Data Analyst",
        location="Bangalore",
        currency="INR",
        scripted_clarify=None,
        user_id="sample_clear",
        readme_lines=[
            "# Sample 01 — Clear Request (`Data Analyst, Bangalore`)",
            "",
            "Unambiguous city-level request: skipped Pause 1 (`clarify`), paused once at Pause 2 (`approve_plan`), collected postings from fixtures, extracted skills in parallel batches, and produced a verified MarketBrief.",
        ],
    )
    await _write_sample(
        "02_ambiguous_engineer_texas",
        role="Engineer",
        location="Texas",
        currency="USD",
        scripted_clarify=["Software Engineer", "Austin"],
        user_id="sample_ambiguous",
        readme_lines=[
            "# Sample 02 — Ambiguous Request (`Engineer, Texas`)",
            "",
            "Ambiguous generic role + state-level location: triggered Pause 1 (`clarify`) with scripted answers (`Software Engineer`, `Austin`), resumed on the same thread, paused at Pause 2 (`approve_plan`), and produced a verified MarketBrief.",
        ],
    )


if __name__ == "__main__":
    asyncio.run(main())
