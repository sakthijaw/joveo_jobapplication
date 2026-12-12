# SaVi Scout: Engineering Write-Up

**SaVi Scout** (*Every hiring insight, source-audited*) turns a natural-language hiring request such as `"Engineer, Texas"` or `"Data Analyst, Bangalore"` into a verifiable talent-market brief backed by real Adzuna job postings.

## 1. Graph Architecture & Why "LLM Words, Python Numbers"

The **SAVI** agent is implemented as a single `langgraph.graph.StateGraph` operating over a typed **Evidence Blackboard** (`SaviState`). Rather than letting an LLM summarize raw job descriptions directly into statistics—which causes hallucinated medians, miscounted skills, and unverifiable percentages—SaVi Scout enforces a strict separation of responsibilities:

1. **LLMs handle ambiguity, search planning, snippet extraction, and prose.**
   - `intake` parses free-text role/location inputs into `HiringRequest`.
   - `plan` proposes title variants and exclusions (`SearchPlan`).
   - `fetch_agent` drives the `@tool search_jobs` loop.
   - `dispatch` fans out postings in batches of 40 via LangGraph's `Send()` API to parallel `extract_batch` workers that extract canonical skills, seniority, work mode, and pay-period hints from `<posting>`-fenced snippets.
   - `write_brief` authors a `BriefDraft` containing **only `{F#}` fact-slot placeholders** and **zero raw digits**.
2. **Deterministic Python computes every number and enforces every invariant.**
   - `clean` deduplicates by `posting_id` and `sha1(title|company|location)` fingerprint (counting reposts) and runs a RapidFuzz relevance gate.
   - `compute_facts` normalizes pay periods, excludes Adzuna-predicted salaries (`salary_is_predicted`), computes NumPy linear percentiles/IQR, merges skill aliases + `rapidfuzz >= 92` near-duplicates once per posting, scores the 4-signal demand-side Hiring Outlook (`0–100`), assigns `High`/`Medium`/`Low` confidence tags, and emits ordered `Fact` records (`F1..Fn`) with full `posting_ids`.
   - `verify_brief` runs 8 deterministic checks (schema, zero stray digits, valid `{F#}` IDs, insight-fact alignment, dimension coverage, low-confidence caveats, fair-hiring scrubbing, length). Repeated failures escalate to a fallback NIM model (`use_fallback_model=True`) and ultimately a zero-digit deterministic template safety net (`BRIEF_TEMPLATE_FALLBACK`).

## 2. Human-in-the-Loop & Thread Persistence

SaVi Scout pauses twice using LangGraph `interrupt()` and `MongoDBSaver`:
- **Pause 1 (`clarify`):** Triggered by `clarity_gate` when a role is generic (e.g., `"Engineer"`), a location is statewide/country-wide (`"Texas"`), or the country is unknown. `MongoDBStore` recalls prior role/location aliases so returning users see `"(same as last time)"` first. Vague answers loop back to `clarity_gate` up to `MAX_CLARIFY_ROUNDS=2` before recording an explicit assumption.
- **Pause 2 (`approve_plan`):** Presents the `SearchPlan` before querying Adzuna, letting the recruiter approve or edit title variants, exclusions, location, window, or page caps.

Each run binds `thread_id = "{user_id}:{run_id}"`. Resuming via `POST /api/runs/{run_id}/resume` verifies run ownership (`403` otherwise) and invokes `graph.astream(Command(resume=payload), config)` on the persisted MongoDB checkpoint, surviving server restarts seamlessly. All SSE events are persisted in `run_events` with monotonic `seq` IDs for full `Last-Event-ID` replay on browser refresh.

## 3. Honest Failure Modes & Limitations

1. **Truncated Adzuna Descriptions:** Adzuna search snippets truncate full job descriptions, meaning skill frequencies represent lower-bound coverage of what appears in snippets rather than complete JD text.
2. **Demand-Side Outlook Proxy:** The Hiring Outlook score reflects employer posting volume, freshness, employer spread, and repost rate—not candidate supply, application rates, or interview conversion.
3. **Salary Period Inference:** Many postings omit explicit pay cadence (`per annum` vs `per month`). Magnitude-based heuristics can misclassify edge-case salaries near currency thresholds, though every inferred count is disclosed in `run_notes.assumptions`.
4. **25-Call Trial Budget:** Adzuna's pending-activation tier caps live calls at 25 total. Once exhausted, the persistent Mongo ledger switches runs cleanly to cached/fixture data with a user-visible warning banner.
5. **NIM Model Availability & Latency:** Hosted NIM endpoints occasionally deprecate models (`nemotron-3-super-120b-a12b` returned `410 Gone`, resolved by startup verification + fallback to `nemotron-3.5-super-vl-120b-a12b`) or experience transient timeouts under parallel `Send` fan-out.
6. **Thin Niche Markets:** Highly specialized roles in smaller cities can return fewer than 30 postings even after the 2-step `broaden` ladder; these are flagged `THIN_DATA` and `Low` confidence rather than padded.

## 4. What's Next

- Full job-description ingestion via a licensed partner feed or ATS webhook for complete skill extraction.
- Supply-side labor signals (applicant-to-posting ratios) to complement demand-side competition scoring.
- Time-series salary & demand snapshots in MongoDB to track month-over-month market shifts.
- Multi-location side-by-side comparison briefs and an automated LLM evaluation harness across 25+ benchmark roles.
