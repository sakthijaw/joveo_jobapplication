"""Canonical skill normalization, fuzzy near-duplicate merging, and per-posting counting."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml
from rapidfuzz import fuzz

from savi.agent.state import Extraction

_ALIASES_FILE = Path(__file__).resolve().with_name("skill_aliases.yaml")
_VERSION_TAIL_RE = re.compile(r"\s+v?\d+(?:\.\d+)*$", re.IGNORECASE)
_PUNCT_RE = re.compile(r"[^\w\s+#./-]")


@lru_cache(maxsize=1)
def load_skill_aliases() -> dict[str, str]:
    """Load lowercase->canonical skill alias mapping from YAML."""
    data = yaml.safe_load(_ALIASES_FILE.read_text(encoding="utf-8")) or {}
    raw = data.get("aliases") or {}
    return {str(k).strip().lower(): str(v).strip() for k, v in raw.items()}


def canonicalise_skill(raw_skill: str) -> str:
    """Normalise punctuation/version tails and apply alias dictionary."""
    aliases = load_skill_aliases()
    cleaned = _PUNCT_RE.sub(" ", raw_skill.strip())
    cleaned = " ".join(cleaned.split())
    if not cleaned:
        return ""
    lowered = cleaned.lower()
    if lowered in aliases:
        return aliases[lowered]
    stripped_ver = _VERSION_TAIL_RE.sub("", lowered).strip()
    if stripped_ver in aliases:
        return aliases[stripped_ver]
    if len(cleaned) <= 4 and cleaned.isupper():
        return cleaned
    return cleaned if any(c.isupper() for c in cleaned[1:]) else cleaned.title()


@dataclass
class SkillStat:
    skill: str
    count: int
    share_pct: float
    posting_ids: list[str] = field(default_factory=list)


@dataclass
class SkillAnalysis:
    top_skills: list[SkillStat] = field(default_factory=list)  # top 15
    lead_skills: list[SkillStat] = field(default_factory=list)  # top 5
    merged_groups: list[dict[str, Any]] = field(default_factory=list)  # {from: [...], to: "..."}


def aggregate_skills(extractions: list[Extraction], total_analysed: int) -> SkillAnalysis:
    """Count each canonical skill at most once per posting and merge >=92 fuzzy matches."""
    posting_sets: dict[str, set[str]] = {}
    merges: dict[str, set[str]] = {}

    # 1. Per-posting deduplication + alias lookup
    for ext in extractions:
        seen_in_posting: set[str] = set()
        for raw in ext.skills:
            canon = canonicalise_skill(raw)
            if not canon:
                continue
            if raw.strip() and raw.strip().lower() != canon.lower():
                merges.setdefault(canon, set()).add(raw.strip())
            if canon not in seen_in_posting:
                seen_in_posting.add(canon)
                posting_sets.setdefault(canon, set()).add(ext.posting_id)

    # 2. Fuzzy near-duplicate merge (rapidfuzz.fuzz.ratio >= 92), processing most frequent first
    ordered = sorted(posting_sets.keys(), key=lambda s: len(posting_sets[s]), reverse=True)
    merged_into: dict[str, str] = {}
    final_sets: dict[str, set[str]] = {}

    for cand in ordered:
        target: str | None = None
        for anchor in final_sets:
            if fuzz.ratio(cand.lower(), anchor.lower()) >= 92:
                target = anchor
                break
        if target is None:
            final_sets[cand] = set(posting_sets[cand])
        else:
            final_sets[target] |= posting_sets[cand]
            merged_into[cand] = target
            merges.setdefault(target, set()).add(cand)

    denom = max(1, total_analysed)
    ranked = sorted(final_sets.items(), key=lambda kv: (-len(kv[1]), kv[0]))

    stats = [
        SkillStat(
            skill=name,
            count=len(pids),
            share_pct=round((len(pids) / denom) * 100.0, 1),
            posting_ids=sorted(pids),
        )
        for name, pids in ranked[:15]
    ]

    merged_groups = [
        {"from": sorted(srcs), "to": canon}
        for canon, srcs in sorted(merges.items())
        if len(srcs) > 0 and canon in final_sets
    ]

    return SkillAnalysis(
        top_skills=stats,
        lead_skills=stats[:5],
        merged_groups=merged_groups,
    )
