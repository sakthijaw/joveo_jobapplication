"""Exact and fingerprint deduplication with repost detection."""

from __future__ import annotations

from datetime import datetime

from savi.agent.state import Posting


def _parse_created_ts(created: str) -> float:
    if not created:
        return 0.0
    try:
        return datetime.fromisoformat(created.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return 0.0


def dedupe_postings(raw_postings: list[Posting]) -> tuple[list[Posting], int, int]:
    """Dedupe by exact `posting_id`, then by `fingerprint` (keeping newest).

    Returns `(unique_postings, duplicates_removed, reposts_detected)`.
    """
    # 1. Exact ID dedupe
    by_id: dict[str, Posting] = {}
    exact_dupes = 0
    for p in raw_postings:
        if p.posting_id in by_id:
            exact_dupes += 1
            continue
        by_id[p.posting_id] = p

    # 2. Fingerprint dedupe + repost counting
    by_fp: dict[str, list[Posting]] = {}
    for p in by_id.values():
        by_fp.setdefault(p.fingerprint, []).append(p)

    unique: list[Posting] = []
    fp_dupes = 0
    reposts = 0
    for group in by_fp.values():
        if len(group) >= 2:
            reposts += 1
            fp_dupes += len(group) - 1
        # Keep the newest posting in the group
        newest = max(group, key=lambda x: _parse_created_ts(x.created))
        unique.append(newest)

    return unique, exact_dupes + fp_dupes, reposts
