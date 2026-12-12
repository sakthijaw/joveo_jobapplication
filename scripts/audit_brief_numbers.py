"""Audit every number in `samples/*/brief.json` narrative text against `facts[]`."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

_NUM_RE = re.compile(r"\d+(?:\.\d+)?")


def _extract_tokens(text: str) -> list[str]:
    return _NUM_RE.findall(text or "")


def audit_brief(brief_path: Path) -> tuple[bool, list[str]]:
    data = json.loads(brief_path.read_text(encoding="utf-8"))
    facts = data.get("facts") or []

    allowed_nums: set[str] = set()
    for f in facts:
        allowed_nums.update(_extract_tokens(str(f.get("display", ""))))
        allowed_nums.update(_extract_tokens(str(f.get("value", ""))))
        allowed_nums.add(str(f.get("n", "")))

    meta = data.get("meta") or {}
    allowed_nums.update(_extract_tokens(str(meta.get("role", ""))))
    allowed_nums.update(_extract_tokens(str(meta.get("location", ""))))

    band = (data.get("recommendations") or {}).get("salary_band") or {}
    allowed_nums.update(_extract_tokens(str(band.get("display", ""))))
    allowed_nums.update(_extract_tokens(str(band.get("basis", ""))))

    outlook = data.get("hiring_outlook") or {}
    allowed_nums.update(_extract_tokens(str(outlook.get("score", ""))))

    texts: list[tuple[str, str]] = [
        ("summary", str(data.get("summary", ""))),
        ("title_rationale", str((data.get("recommendations") or {}).get("title_rationale", ""))),
        ("outlook_reason", str(outlook.get("reason", ""))),
    ]
    for ins in data.get("insights") or []:
        texts.append((f"insight.{ins.get('id')}", str(ins.get("statement", ""))))

    unmatched: list[str] = []
    for field, txt in texts:
        for num in _extract_tokens(txt):
            if num not in allowed_nums:
                unmatched.append(f"{field}: {num}")

    return len(unmatched) == 0, unmatched


def main() -> int:
    samples_dir = Path(__file__).resolve().parents[1] / "samples"
    brief_files = sorted(samples_dir.glob("*/brief.json"))
    if not brief_files:
        print("ERROR: No sample brief.json files found.")
        return 1

    all_ok = True
    print("| Sample | Status | Details |")
    print("|---|---|---|")
    for bf in brief_files:
        ok, issues = audit_brief(bf)
        if not ok:
            all_ok = False
        detail = "All text numbers match facts[]" if ok else ", ".join(issues)
        print(f"| {bf.parent.name} | {'PASS' if ok else 'FAIL'} | {detail} |")

    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
