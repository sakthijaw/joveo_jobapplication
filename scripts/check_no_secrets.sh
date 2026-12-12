#!/usr/bin/env bash
set -euo pipefail

# Scan staged files (or tracked files if --all is passed) for secret patterns and forbidden PDFs.
if [[ "${1:-}" == "--all" ]]; then
  FILES=$(git ls-files)
else
  FILES=$(git diff --cached --name-only --diff-filter=ACM)
fi

if [[ -z "${FILES}" ]]; then
  echo "No files to check."
  exit 0
fi

FAILED=0

while IFS= read -r file; do
  [[ -z "$file" ]] && continue
  if [[ "$file" == *.pdf ]]; then
    echo "ERROR: PDF file staged/tracked: $file"
    FAILED=1
  fi
  if [[ "$file" == ".env" || ( "$file" == .env.* && "$file" != ".env.example" ) ]]; then
    echo "ERROR: Environment file staged/tracked: $file"
    FAILED=1
  fi
  if [[ -f "$file" ]]; then
    if grep -nE 'nvapi-[A-Za-z0-9_-]{20,}' "$file" >/dev/null 2>&1; then
      echo "ERROR: NVIDIA API key pattern found in $file"
      FAILED=1
    fi
    if grep -nE 'mongodb\+srv://[^:<]+:[^@<]{4,}@' "$file" >/dev/null 2>&1; then
      echo "ERROR: MongoDB URI with embedded password found in $file"
      FAILED=1
    fi
    if grep -nE '(ADZUNA_APP_KEY|app_key)\s*[=:]\s*["\x27]?[0-9a-f]{32}["\x27]?' "$file" >/dev/null 2>&1; then
      echo "ERROR: 32-hex Adzuna app_key found in $file"
      FAILED=1
    fi
  fi
done <<< "$FILES"

if [[ $FAILED -ne 0 ]]; then
  echo "Secret/PDF check FAILED."
  exit 1
fi

echo "Secret/PDF check passed."
