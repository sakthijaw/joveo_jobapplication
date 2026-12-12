"""Scan staged (or all tracked) git files for secret patterns and forbidden PDFs."""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("NVIDIA API key", re.compile(r"nvapi-[A-Za-z0-9_-]{20,}")),
    ("MongoDB URI with password", re.compile(r"mongodb\+srv://[^:<\s]+:[^@<\s]{4,}@")),
    ("Adzuna 32-hex app_key", re.compile(r"""(?:ADZUNA_APP_KEY|app_key)\s*[=:]\s*['"]?[0-9a-f]{32}['"]?""")),
]


def main() -> int:
    check_all = "--all" in sys.argv[1:]
    cmd = ["git", "ls-files"] if check_all else ["git", "diff", "--cached", "--name-only", "--diff-filter=ACM"]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0:
        print(res.stderr, file=sys.stderr)
        return 1

    files = [f.strip() for f in res.stdout.splitlines() if f.strip()]
    if not files:
        print("No files to check.")
        return 0

    failed = False
    for rel in files:
        if rel.lower().endswith(".pdf"):
            print(f"ERROR: PDF file staged/tracked: {rel}")
            failed = True
        name = Path(rel).name
        if name == ".env" or (name.startswith(".env.") and name != ".env.example"):
            print(f"ERROR: Env file staged/tracked: {rel}")
            failed = True
        p = Path(rel)
        if not p.is_file():
            continue
        try:
            text = p.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for label, pat in PATTERNS:
            if pat.search(text):
                print(f"ERROR: {label} found in {rel}")
                failed = True

    if failed:
        print("Secret/PDF check FAILED.")
        return 1
    print("Secret/PDF check passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
