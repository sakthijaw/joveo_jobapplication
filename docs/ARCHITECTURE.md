# SaVi Scout Architecture

## 1. End-to-End System Flow

![SaVi Scout Workflow](workflow.png)

1. **Client (React SPA / CLI)** submits a hiring request (`role`, `location`, optional `seniority`, `work_mode`, `currency`, `notes`) via `POST /api/runs` or `python -m savi.cli run`.
2. **FastAPI + RunManager (`savi/agent/runner.py`)** creates a run document in MongoDB (`runs`), launches `graph.astream(..., stream_mode=["custom", "updates"])`, persists every event envelope to `run_events`, and fans them out to connected SSE clients (`/api/runs/{run_id}/events` with `Last-Event-ID` / `?after=` replay).
3. **SAVI Agent (`savi/agent/graph.py`)** runs on a single typed **Evidence Blackboard** (`SaviState`) persisted at every step via `MongoDBSaver` (`thread_id = "{user_id}:{run_id}"`) with long-term per-user memory in `MongoDBStore` (`("users", user_id, "preferences")`).

## 2. LangGraph StateGraph Topology

```mermaid
graph TD;
	__start__([__start__]) --> intake;
	intake --> clarity_gate;
	clarity_gate -. route_after_clarity .-> clarify;
	clarity_gate -. route_after_clarity .-> plan;
	clarify --> clarity_gate;
	plan --> approve_plan;
	approve_plan --> fetch_agent;
	fetch_agent -. route_after_fetch_agent .-> tools;
	fetch_agent -. route_after_fetch_agent .-> clean;
	tools --> fetch_agent;
	clean -. route_after_clean .-> broaden;
	clean -. route_after_clean .-> dispatch;
	broaden --> fetch_agent;
	dispatch -. Send per batch .-> extract_batch;
	dispatch -. empty .-> compute_facts;
	extract_batch --> compute_facts;
	compute_facts --> write_brief;
	write_brief --> verify_brief;
	verify_brief -. route_after_verify .-> finalize;
	verify_brief -. retry or fallback .-> write_brief;
	finalize --> __end__([__end__]);
```

## 3. Evidence Blackboard (`SaviState`)

| Group | Fields | Purpose |
|---|---|---|
| Identity & mode | `run_id`, `user_id`, `adzuna_mode_override` | Ownership enforcement and demo/fixture isolation |
| Request & memory | `request_input`, `request`, `preferences` | Structured `HiringRequest` + recalled `MongoDBStore` aliases/currency |
| Clarification (Pause 1) | `clarity`, `clarify_rounds`, `qa_log`, `assumptions` | Ambiguity gate output, Q&A audit trail, round-limit assumptions |
| Planning (Pause 2) | `plan`, `plan_approved` | Bounded `SearchPlan` and approval state |
| Fetching | `messages`, `raw_postings`, `api_calls`, `tool_calls_used`, `consecutive_live_failures`, `circuit_open` | Tool-calling loop state, postings accumulation, Adzuna circuit breaker |
| Cleaning & broaden | `postings`, `cleaning_stats`, `retry_count`, `retries` | Deduplicated relevant postings, repost counts, retry history |
| Parallel extraction | `extractions` | Fan-in list of `Extraction` items from `Send("extract_batch", ...)` workers |
| Computed facts | `facts`, `stats` | Ordered `F1..Fn` facts with `posting_ids` + histogram/skills/outlook signals |
| Writing & verify | `draft`, `verification`, `write_attempts`, `use_fallback_model` | Fact-slot `BriefDraft`, 8-check verifier report, fallback escalation flag |
| Output & telemetry | `brief`, `brief_markdown`, `warnings`, `llm_calls`, `errors`, `started_at_ts` | Final `MarketBrief` JSON/Markdown, warnings, LLM call cap tracking |

## 4. Adzuna Budget, Cache, and Fixtures

- **Modes:** `live` (cache first, then atomic Mongo ledger check), `cache_only`, `fixtures` (reads `backend/fixtures/adzuna/{country}/`), `mock` (seeded synthetic generator).
- **Atomic Budget Ledger:** `api_budget_counters` + `api_ledger` in MongoDB enforce the 25-call cap atomically (`reserve_live_call()`). Network errors prior to an HTTP response release the reservation; HTTP responses are recorded immutably.
- **Cache:** `postings_cache` keys on `sha256(country|what|where|max_days_old|page|results_per_page)` with a MongoDB TTL index (`ADZUNA_CACHE_TTL_DAYS`).

## 5. Security Architecture

- **Auth:** Argon2id password hashing, HS256 JWT in `HttpOnly`, `SameSite=Lax` cookie (`savi_session`) with `token_version` revocation, and 5-failure / 15-minute MongoDB account lockout (`423 ACCOUNT_LOCKED`).
- **CSRF & Headers:** Double-submit cookie (`savi_csrf` + `X-CSRF-Token`), `slowapi` per-IP/user rate limits, strict CSP/HSTS/nosniff/XFO headers, and ownership validation (`run.user_id == current_user.id`).
- **Prompt & Output Safety:** Job snippets are HTML-stripped, injection-filtered, truncated to 1,500 chars, and fenced inside `<posting>` XML tags; Markdown output is sanitized via `nh3` and scrubbed by `brief/fairness.py`.
