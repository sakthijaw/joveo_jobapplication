# SaVi Scout: Typed State

The graph state is `SaviState` in [`backend/src/savi/agent/state.py`](../backend/src/savi/agent/state.py), a `TypedDict(total=False)` that works as an evidence blackboard: nodes read what earlier nodes proved and write only their own group of fields. Fields with a reducer can be written by several nodes or parallel workers without overwriting each other; all others keep the last written value.

Domain models used inside the state (all Pydantic, all in the same file and on the checkpoint serializer allowlist in [`graph.py`](../backend/src/savi/agent/graph.py)): `HiringRequest`, `ClarityResult`, `QA`, `SearchPlan`, `Posting`, `Extraction`, `Fact`, `RetryRecord`.

## Fields

| Field | Type | Reducer | Written by | Read by | Why it exists |
|---|---|---|---|---|---|
| `run_id` | str | last write wins | `runner` | `fetch_agent`, `finalize`, `route_after_dispatch` | Ties events, ledger entries and the brief to one run |
| `user_id` | str | last write wins | `runner` | `intake`, `finalize` | Owner; checked on every resume and used for Store memory |
| `adzuna_mode_override` | str or None | last write wins | `runner` | `fetch_agent` | Forces fixtures or cache for a run (demo and test safety) |
| `request_input` | dict | last write wins | `runner` | `intake` | Raw role, location and options exactly as submitted |
| `request` | HiringRequest | last write wins | `intake`, `clarify` | `clarity_gate`, `plan`, `compute_facts`, `write_brief`, `finalize` | Normalised role, location level, country, seniority |
| `preferences` | dict | last write wins | `intake` (from Store) | `clarity_gate`, `clarify` | Recalled aliases so returning users see prior answers first |
| `clarity` | ClarityResult | last write wins | `clarity_gate` | `clarify`, `route_after_clarity` | Ambiguity flag and reason codes |
| `clarify_rounds` | int | last write wins | `intake` (init), `clarify` | `clarity_gate`, `route_after_clarity` | Caps clarification at two rounds |
| `qa_log` | list[QA] | `operator.add` | `clarify`, `approve_plan` | `clarity_gate`, `finalize` | Append-only record of questions, answers and plan edits |
| `assumptions` | list[str] | `operator.add` | `clarity_gate`, `compute_facts` | `write_brief`, `finalize` | Assumptions stated in the brief's run notes |
| `plan` | SearchPlan | last write wins | `plan`, `approve_plan`, `broaden` | `fetch_agent`, `clean`, `compute_facts` | The approved, validated search; `broaden` replaces it on retry |
| `plan_approved` | bool | last write wins | `approve_plan` | none | Set when Pause 2 completes; kept for the checkpoint record |
| `messages` | list | `add_messages` | `fetch_agent`, `broaden` | `fetch_agent`, `route_after_fetch_agent` | Tool-calling conversation; tool results are compact JSON summaries |
| `raw_postings` | list[Posting] | `operator.add` | `tools` | `clean` | Every posting retrieved across pages and retries |
| `api_calls` | list[dict] | `operator.add` | `tools` | `finalize` | Per-call metadata (cache, live, status) for run notes |
| `tool_calls_used` | int | last write wins | `intake` (init), `tools` | `route_after_fetch_agent` | Tool-call cap |
| `consecutive_live_failures` | int | last write wins | `tools` | `tools` | Circuit-breaker counter |
| `circuit_open` | bool | last write wins | `tools` | `tools` | True once live Adzuna calls are suspended for the run |
| `postings` | list[Posting] | last write wins | `clean` | `dispatch`, `compute_facts`, `route_after_clean` | Deduplicated, relevant postings |
| `cleaning_stats` | dict[str,int] | last write wins | `clean` | `compute_facts`, `finalize` | Raw, unique, duplicates, irrelevant and repost counts |
| `retry_count` | int | last write wins | `intake` (init), `broaden` | `route_after_clean` | Caps broadening at two attempts |
| `retries` | list[RetryRecord] | `operator.add` | `broaden` | `write_brief`, `finalize` | What was widened and what it yielded |
| `extractions` | list[Extraction] | `operator.add` | `extract_batch` (parallel) | `compute_facts` | Fan-in of per-posting skills, seniority, mode and pay hint |
| `facts` | list[Fact] | last write wins | `compute_facts` | `write_brief`, `verify_brief`, `finalize` | The only source of numbers; each carries `posting_ids` |
| `stats` | dict | last write wins | `compute_facts` | `write_brief`, `finalize` | Histogram, top skills, top employers, outlook signals |
| `draft` | dict or None | last write wins | `write_brief` | `verify_brief`, `finalize` | Writer output containing fact slots only |
| `verification` | dict or None | last write wins | `verify_brief` | `route_after_verify`, `finalize` | Per-check pass or fail report |
| `write_attempts` | int | last write wins | `intake` (init), `write_brief` | `verify_brief` | Drives main, fallback and template stages |
| `use_fallback_model` | bool | last write wins | `write_brief` | `write_brief` | Switches the writer to the fallback model |
| `brief` | dict or None | last write wins | `finalize` | API layer | Final `MarketBrief` JSON |
| `brief_markdown` | str or None | last write wins | `finalize` | API layer | Rendered Markdown |
| `warnings` | list[str] | `operator.add` | `plan`, `tools`, `compute_facts`, `write_brief`, `verify_brief` | `finalize` | Non-fatal conditions such as `THIN_DATA` or `PLAN_FALLBACK` |
| `llm_calls` | int | last write wins | every LLM node | every LLM node | Counts toward `MAX_LLM_CALLS_PER_RUN` |
| `errors` | list[str] | `operator.add` | none currently | none | Reserved for captured node errors; non-fatal failures use `warnings` |
| `started_at_ts` | float | last write wins | `intake` | `finalize` | Run duration in the brief |

Group view and ownership: see diagram D4 in [ARCHITECTURE.md](ARCHITECTURE.md#4-state-the-evidence-blackboard).

## Worker state for `Send`

`ExtractBatchState` is the private input of each parallel `extract_batch` worker. It is not part of `SaviState`.

| Field | Type | Why it exists |
|---|---|---|
| `run_id` | str | Attributes events and budget to the parent run |
| `batch_index` | int | Zero-based batch number for progress events |
| `role` | str | Target role for the worker's relevance second opinion |
| `postings` | list[Posting] | The slice of at most `BATCH_SIZE` (40) postings to read |

Each worker returns `{"extractions": [...]}`; the `operator.add` reducer on `extractions` merges all workers into one list before `compute_facts` runs.

## Notes on accuracy

The "Written by" and "Read by" columns were derived from the node code and routing functions; counters such as `retry_count` and `write_attempts` are initialised by `intake` and updated by their owning node.
