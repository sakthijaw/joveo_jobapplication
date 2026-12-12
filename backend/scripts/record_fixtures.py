"""Record the 12 planned Adzuna API fixtures into `backend/fixtures/adzuna/` and Mongo cache.

Usage:
    python scripts/record_fixtures.py [--yes]
"""

from __future__ import annotations

import argparse
import asyncio
import sys

from savi.config import get_settings
from savi.db.indexes import ensure_indexes
from savi.db.mongo import close_mongo, get_async_db
from savi.logging import configure_logging
from savi.tools.adzuna_client import fetch_adzuna_page
from savi.tools.budget import get_budget_status, record_live_call, release_live_reservation, reserve_live_call
from savi.tools.cache import make_query_key, put_cached_response
from savi.tools.fixtures import fixture_path, save_fixture

PLANNED_QUERIES: list[tuple[str, str, str, int, int]] = [
    # 1-2: Data Analyst, Bangalore (pages 1-2)
    ("in", "Data Analyst", "Bangalore", 1, 30),
    ("in", "Data Analyst", "Bangalore", 2, 30),
    # 3-4: Software Engineer, Austin US (for ambiguous "Engineer, Texas" sample)
    ("us", "Software Engineer", "Austin", 1, 30),
    ("us", "Software Engineer", "Austin", 2, 30),
    # 5-9: Software Engineer, Bangalore (pages 1-5 -> 200+ postings for Send API test)
    ("in", "Software Engineer", "Bangalore", 1, 30),
    ("in", "Software Engineer", "Bangalore", 2, 30),
    ("in", "Software Engineer", "Bangalore", 3, 30),
    ("in", "Software Engineer", "Bangalore", 4, 30),
    ("in", "Software Engineer", "Bangalore", 5, 30),
    # 10-12: Niche Marine Biologist, Coimbatore + 2 broaden ladder steps
    ("in", "Marine Biologist", "Coimbatore", 1, 30),
    ("in", "Marine Scientist", "Coimbatore", 1, 60),
    ("in", "Marine Biologist", "Tamil Nadu", 1, 90),
]


async def main(auto_yes: bool) -> int:
    settings = get_settings()
    configure_logging(settings.LOG_LEVEL)
    db = get_async_db()
    await ensure_indexes(db)

    budget = await get_budget_status(mode_override="live")
    print(f"Current Adzuna budget: {budget['calls_used']}/{budget['calls_limit']} used ({budget['calls_remaining']} remaining)")
    print(f"Planned live calls ({len(PLANNED_QUERIES)}):")
    for i, (country, what, where, page, max_days) in enumerate(PLANNED_QUERIES, 1):
        out_path = fixture_path(country, what, where, page, max_days)
        exists = "EXISTS (skip)" if out_path.is_file() else "LIVE"
        print(f"  {i:2d}. [{exists}] {country} | {what} | {where} | p{page} | {max_days}d -> {out_path.name}")

    pending = [q for q in PLANNED_QUERIES if not fixture_path(q[0], q[1], q[2], q[3], q[4]).is_file()]
    if not pending:
        print("All 12 fixtures already recorded locally. 0 live calls needed.")
        await close_mongo()
        return 0

    if not auto_yes:
        ans = input(f"\nProceed with {len(pending)} live Adzuna calls? [y/N]: ").strip().lower()
        if ans != "y":
            print("Aborted.")
            await close_mongo()
            return 1

    rpp = settings.ADZUNA_RESULTS_PER_PAGE
    for country, what, where, page, max_days in pending:
        allowed, used_after, limit = await reserve_live_call()
        if not allowed:
            print(f"STOPPED: Adzuna budget exhausted ({used_after}/{limit}).")
            await close_mongo()
            return 2

        qkey = make_query_key(country, what, where, max_days, page, rpp)
        try:
            payload, status_code, effective_rpp = await fetch_adzuna_page(
                country=country,
                what=what,
                where=where,
                page=page,
                results_per_page=rpp,
                max_days_old=max_days,
            )
        except Exception as exc:
            status = getattr(exc, "status_code", None)
            if status is None:
                await release_live_reservation()
            else:
                await record_live_call(qkey, status, run_id="record_fixtures")
            print(f"ERROR fetching {country}/{what}/p{page}: {exc}")
            continue

        await record_live_call(qkey, status_code, run_id="record_fixtures")
        eff_key = make_query_key(country, what, where, max_days, page, effective_rpp)
        await put_cached_response(eff_key, payload)
        if eff_key != qkey:
            await put_cached_response(qkey, payload)
        saved = save_fixture(country, what, where, page, max_days, payload)
        count = len(payload.get("results") or [])
        print(f"  OK ({used_after}/{limit}): {saved.name} -> {count} postings (total={payload.get('count')})")

    final_budget = await get_budget_status(mode_override="live")
    print(f"\nDone. Ledger: {final_budget['calls_used']}/{final_budget['calls_limit']} used.")
    await close_mongo()
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Record Adzuna API fixtures (12-call plan)")
    parser.add_argument("--yes", "-y", action="store_true", help="Skip confirmation prompt")
    cli_args = parser.parse_args()
    raise SystemExit(asyncio.run(main(cli_args.yes)))
