# SaVi Scout: Security and Safety

Measures implemented in the code, with file paths. Nothing here is aspirational.

```mermaid
flowchart TD
  e["Edge: HTTPS, HSTS, CSP, X-Frame-Options, CORS allowlist, slowapi rate limits"] --> a["Auth: Argon2id, JWT in HttpOnly SameSite cookie, double-submit CSRF, lockout after 5 failures"]
  a --> v["Input validation: Pydantic models, supported country list, bounded plan fields"]
  v --> o["Ownership: every run, resume, brief and download checks user_id"]
  o --> g["Agent guards: tool-call cap, LLM-call cap, run timeout, Adzuna ledger and circuit breaker"]
  g --> f["Untrusted data fencing: posting text wrapped in posting tags, injection phrases neutralised"]
  f --> r["Output checks: fact-slot verifier, fairness filter, sanitised Markdown rendering"]
  r --> s["Storage and ops: TTL indexes, audit log, log redaction, secret scan in CI"]
```

## Measures

| Area | Measure | Where |
|---|---|---|
| Transport and headers | HSTS in production, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and a CSP with `default-src 'self'` and `script-src 'self'` | `backend/src/savi/api/security.py` |
| CORS | No wildcard. Production serves the SPA and API from one origin so no cross-origin access is allowed; development uses the `CORS_ORIGINS` allowlist | `api/main.py`, `config.py` |
| Rate limits | `slowapi`: 120 per minute default, 5 per minute on signup, login and demo, 5 runs per hour and 30 resumes per hour per signed user | `api/security.py`, `api/routes_auth.py`, `api/routes_runs.py` |
| Passwords | Argon2id hashing | `auth/passwords.py` |
| Sessions | Signed HS256 JWT in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` in production, expiry from `JWT_TTL_HOURS`, with `jti` and a token version | `auth/tokens.py`, `api/routes_auth.py` |
| CSRF | Double-submit cookie `savi_csrf` plus `X-CSRF-Token` header, compared in constant time, required on every state-changing route | `api/security.py` |
| Lockout | Five failed logins in 15 minutes locks the account for that window; attempts expire after one day | `auth/lockout.py`, `db/indexes.py` |
| Input validation | Pydantic request models; `SearchPlan` bounds and supported-country list; tool arguments validated before any Adzuna call | `agent/state.py`, `tools/search_jobs.py` |
| Ownership | Runs, events, resume, cancel, briefs, evidence and downloads check the owning `user_id`; resume returns 403 otherwise | `api/routes_runs.py`, `api/routes_briefs.py` |
| Agent cost caps | Tool-call cap, LLM-call cap, run timeout, 25-call Adzuna ledger with atomic reservation, cache first, circuit breaker | `config.py`, `llm/budget.py`, `tools/budget.py`, `tools/search_jobs.py` |
| Prompt injection | Posting text is untrusted: HTML stripped, truncated, injection-like lines dropped, then wrapped in `<posting>` tags; prompts say tool output and posting text are data | `analysis/relevance.py`, `agent/nodes/extract_batch.py`, `agent/prompts/` |
| Output verification | Eight deterministic checks including no raw digits, valid fact IDs and alignment of insights to facts | `agent/nodes/verify_brief.py` |
| Fairness | Phrases implying age, gender, marital status, religion or caste, or nationality restrictions are removed from generated text | `brief/fairness.py` |
| Safe rendering | Markdown output passed through `nh3` with all tags removed | `brief/render_markdown.py` |
| Log redaction | Secret-bearing keys and emails redacted; `httpx` query logging suppressed so `app_key` never appears | `savi/logging.py` |
| Data retention | `run_events` expire after 30 days, `login_attempts` after one day, cached postings by `ADZUNA_CACHE_TTL_DAYS` | `db/indexes.py` |
| Audit | Security-relevant actions recorded in `audit_log` | `db/audit_repo.py` |
| Secrets | `.env*` and PDFs blocked by pre-commit (`gitleaks` plus `scripts/check_no_secrets.py`) and by CI | `.pre-commit-config.yaml`, `scripts/` |

## What we store and for how long

| Data | Purpose | Retention |
|---|---|---|
| Account email and Argon2id hash | Login | Until the account is removed |
| Runs, briefs, preferences | Show history and memory | Until the user removes them |
| Run events | Replay after refresh | 30 days |
| Login attempts | Lockout | 1 day |
| Cached Adzuna pages | Save the call budget | `ADZUNA_CACHE_TTL_DAYS` (default 14) |
| Checkpoints | Resume paused runs | Kept with the run |

Posting content comes from Adzuna and is stored only as returned snippets with a link to the original posting.

## Known gaps

- CSP still allows inline styles (`style-src 'unsafe-inline'`) for the font loader and component styles.
- Rate limiting is per process; a multi-instance deployment would need a shared store.
- The verifier checks numbers and phrases, not tone or nuance.

## Reporting a vulnerability

Please open a private security advisory on the GitHub repository, or contact the repository owner directly. Do not post secrets or exploit details in public issues.
