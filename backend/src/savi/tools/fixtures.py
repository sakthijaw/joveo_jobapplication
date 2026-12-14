"""Recorded Adzuna fixture loader and writer (`backend/fixtures/adzuna/`)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from rapidfuzz import fuzz
from slugify import slugify

from savi.config import get_settings


def fixture_slug(what: str, where: str, max_days_old: int) -> str:
    """Build deterministic filename slug for a recorded Adzuna query."""
    base = f"{what}_{where or 'all'}_{max_days_old}d"
    return slugify(base, separator="_")


def fixture_path(country: str, what: str, where: str, page: int, max_days_old: int = 30) -> Path:
    """Return path `backend/fixtures/adzuna/{country}/{slug}_p{page}.json`."""
    settings = get_settings()
    slug = fixture_slug(what, where, max_days_old)
    return settings.fixtures_dir / country.lower() / f"{slug}_p{page}.json"


def save_fixture(
    country: str,
    what: str,
    where: str,
    page: int,
    max_days_old: int,
    payload: dict[str, Any],
) -> Path:
    """Persist an Adzuna raw JSON payload (without secrets) to fixtures."""
    target = fixture_path(country, what, where, page, max_days_old)
    target.parent.mkdir(parents=True, exist_ok=True)
    record = {
        "_meta": {
            "country": country.lower(),
            "what": what,
            "where": where,
            "page": page,
            "max_days_old": max_days_old,
        },
        **payload,
    }
    target.write_text(json.dumps(record, indent=2, ensure_ascii=False), encoding="utf-8")
    return target


def load_fixture(
    country: str,
    what: str,
    where: str,
    page: int,
    max_days_old: int = 30,
) -> tuple[dict[str, Any] | None, bool]:
    """Load exact fixture, or nearest fixture for the country if exact is absent.

    Returns `(payload, substituted)`.
    """
    settings = get_settings()
    exact = fixture_path(country, what, where, page, max_days_old)
    if exact.is_file():
        return json.loads(exact.read_text(encoding="utf-8")), False

    # Try ignoring max_days_old difference first
    country_dir = settings.fixtures_dir / country.lower()
    candidates: list[Path] = []
    if country_dir.is_dir():
        candidates = sorted(country_dir.glob(f"*_p{page}.json"))
        if not candidates:
            candidates = sorted(country_dir.glob("*.json"))

    if not candidates and settings.fixtures_dir.is_dir():
        candidates = sorted(settings.fixtures_dir.glob("*/*.json"))

    if not candidates:
        return None, False

    query_str = f"{what} {where} p{page}".lower()
    best_path: Path | None = None
    best_score = -1.0
    for cand in candidates:
        score = fuzz.token_set_ratio(query_str, cand.stem.replace("_", " "))
        if f"_p{page}" in cand.stem:
            score += 15
        if score > best_score:
            best_score = score
            best_path = cand

    if best_path is None:
        return None, False

    data = json.loads(best_path.read_text(encoding="utf-8"))
    meta = data.get("_meta", {})
    exact_match = (
        meta.get("what", "").lower() == what.lower()
        and meta.get("where", "").lower() == where.lower()
        and meta.get("page") == page
    )
    return data, not exact_match
