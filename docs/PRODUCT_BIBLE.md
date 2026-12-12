# SaVi Scout: Product Bible

> **Read this file first.** It is the single source of truth for what SaVi Scout is, how it works end to end, and how it must look and behave. Every other file in this pack (API contract, backend prompt, frontend prompt, test prompt, deploy prompt) builds on it. If anything conflicts, this file wins, except the API contract, which wins on exact field names.

---

## 1. One-line summary

**SaVi Scout** turns a hiring request ("Data Analyst, Bangalore") into an evidence-backed talent market brief: how many jobs are open, what they pay, which skills employers want, and how hard the role will be to hire. Every number in the brief traces back to real job postings.

- **Product name:** SaVi Scout
- **Agent name:** SAVI
- **SAVI stands for:** **S**kills **A**nd **V**acancy **I**ntelligence
- **Slogan:** *Every hiring insight, source-audited.*
- **Secondary line (marketing):** *Know the talent market before you post the job.*

## 2. The problem we solve

Recruitment marketing teams (customer success managers at a job-ads company) get the same three questions from every client before a hiring campaign:

1. How competitive is this role in this location?
2. What should we pay?
3. Which skills should the job description lead with?

Today a person answers these by hand. It takes hours per role, and the answers are rarely backed by traceable evidence. SaVi Scout does it in minutes, and shows its evidence.

## 3. Who uses it

| Persona | What they need | How SaVi serves them |
|---|---|---|
| HR / recruiter / CSM (non-technical) | A clear answer they can hand to a client | "Simple" view, plain-English progress, a clean brief, a PDF-style Markdown export |
| Technical reviewer / engineer | Proof the agent is well built | "Technical" view: node names, tool calls, models used, timings, the LangGraph graph |

## 4. Core design principles (non-negotiable)

1. **The LLM writes words; Python computes every number.** The LLM never produces a statistic. Medians, percentiles, counts, shares, confidence tags and the outlook score are computed in code.
2. **Fact slots.** When the LLM writes the brief, it may only reference facts by ID, e.g. `Median pay is {F7}`. Code replaces `{F7}` with the computed value. Any raw digit the LLM writes outside a fact slot fails verification.
3. **Fact Checker before anything reaches the user.** A deterministic verifier checks every number, every fact ID and the Pydantic schema. Failure → rewrite (max 2) → fallback model.
4. **Evidence trail.** Every fact and insight stores the IDs of the postings behind it. The UI lets the user click an insight and see those postings.
5. **Human stays in control.** Two pauses: clarify an ambiguous request, and approve or edit the search plan.
6. **Honest uncertainty.** Thin evidence is labelled Low confidence. Retries, broadened searches, cached data and assumptions are always written into the run notes.
7. **Never crash, never return garbage.** Every external call has timeouts, retries, budgets and a graceful fallback.

## 5. Architecture at a glance

```
Browser (React SPA)
   │  HTTPS, httpOnly cookie, CSRF header
   ▼
FastAPI backend  ── SSE stream of agent events ──►  Mission View
   │
   ▼
SAVI agent = LangGraph StateGraph (typed state = "Evidence Blackboard")
   │            │                    │
   ▼            ▼                    ▼
NVIDIA NIM   Adzuna Jobs API      MongoDB Atlas
(LLMs)       (via @tool)          users · checkpoints · Store memory · postings cache
                                   · runs · briefs · events · API call ledger · audit log
```

### 5.1 Tech stack

| Layer | Choice |
|---|---|
| Language | Python 3.11+ (backend), TypeScript (frontend) |
| Agent | LangGraph (StateGraph, interrupt, Command, Send, Store) + LangChain (`@tool`, `ChatNVIDIA`) |
| LLM provider | NVIDIA NIM via `langchain-nvidia-ai-endpoints` |
| Models | Main: `nvidia/nemotron-3-super` (exact ID verified at startup) · Worker: `nvidia/nemotron-3.5-lightning-30b-a3b` · Fallback: `nvidia/nemotron-3-ultra-550b-a55b`. All IDs come from `.env`. |
| Jobs data | Adzuna API (`app_id` + `app_key`) |
| Database | MongoDB Atlas (checkpointer `MongoDBSaver`, long-term memory `MongoDBStore`, app collections) |
| API | FastAPI, Server-Sent Events, Pydantic v2 |
| Frontend | React 18+ (Vite), TypeScript, Tailwind CSS, shadcn/ui base, React Bits components, Motion (Framer Motion), GSAP + ScrollTrigger, Lenis, React Three Fiber + drei, Recharts, TanStack Query |
| Deploy | One Render web service: FastAPI serves the built React app (same origin, no cross-site cookies, no CORS in production) |

## 6. The SAVI agent: end-to-end flow

The agent is **one** LangGraph graph. Inside it, named specialist **nodes** do one job each. These are steps of a single agent, not separate agents.

| # | Node (id) | Plain name (UI "Simple" label) | Type | What it does | Writes to blackboard |
|---|---|---|---|---|---|
| 1 | `intake` | Reading your request | LLM | Parses the free-text request into `HiringRequest` fields. Loads user memory (currency, past role meanings) from the Store. | `request`, `preferences` |
| 2 | `clarity_gate` | Checking what's unclear | Code | Scores ambiguity with fixed rules. Routes to `clarify` or `plan`. | `clarity` |
| 3 | `clarify` | Asking you a quick question | **Pause 1** | `interrupt()` with 1–3 targeted questions. Resumes with `Command(resume=answers)`, then goes back to `clarity_gate`. Max 2 rounds; then a stated assumption. | `qa_log`, `assumptions` |
| 4 | `plan` | Planning the search | LLM | Builds `SearchPlan`: title variants, exclusions, location, country, date range, target count. | `plan` |
| 5 | `approve_plan` | Waiting for your OK | **Pause 2** | `interrupt()` shows the plan; user approves or edits. | `plan` (edited), `qa_log` |
| 6 | `fetch_agent` + `tools` | Collecting job posts | LLM + tool | Model bound to `search_jobs` @tool decides the calls (titles × pages). ToolNode executes. Cache-first, budget-guarded. | `raw_postings`, `api_calls` |
| 7 | `clean` | Removing duplicates and noise | Code | Dedupe (Adzuna id + fingerprint), relevance gate, repost detection. | `postings`, `cleaning_stats` |
| 8 | `sufficiency` (router) | — | Code | Enough relevant postings? If not and `retry_count < 2` → `broaden`. Else → `dispatch`. | — |
| 9 | `broaden` | Widening the search | Code | Fixed ladder: retry 1 = synonyms + longer date window; retry 2 = wider location. Back to `fetch_agent`. | `plan`, `retry_count`, `retries` |
| 10 | `dispatch` → `extract_batch` ×N | Reading job descriptions | LLM (parallel via `Send`) | Splits postings into batches of 40; each worker extracts skills, seniority, work mode per posting. | `extractions` (reducer: append) |
| 11 | `compute_facts` | Crunching the numbers | Code | Salary normalisation, median, P25–P75, disclosure share, skill counts (once per posting, aliases merged), top employers, recency, confidence tags, outlook score. | `facts`, `stats` |
| 12 | `write_brief` | Writing your brief | LLM | Produces `BriefDraft` (Pydantic) using fact IDs only. | `draft` |
| 13 | `verify_brief` | Fact-checking every number | Code | Checks schema, fact IDs, no stray digits, confidence rules, fairness filter. Pass → `finalize`. Fail → retry (max 2) → fallback model. | `verification` |
| 14 | `finalize` | Your brief is ready | Code | Renders the final `MarketBrief` JSON + Markdown, saves to DB, updates Store memory. | `brief` |

### 6.1 The two routing decisions (conditional edges)

1. **`route_after_clarity`** (after `clarity_gate`): `"clarify"` if ambiguous and `clarify_rounds < 2`, otherwise `"plan"` (when rounds are used up, an assumption is recorded).
2. **`route_after_clean`** (after `clean`): `"broaden"` if `relevant_count < MIN_RELEVANT_POSTINGS` and `retry_count < 2`; otherwise `"dispatch"` (and if still short, a warning goes in the run notes).

Two more conditional edges:
- `route_after_fetch_agent`: `"tools"` if the last AI message has tool calls, else `"clean"`.
- `route_after_verify`: `"finalize"` | `"write_brief"` (retry) | `"write_brief_fallback"` (after 2 failures, same node with the fallback model flag set).

### 6.2 The Evidence Blackboard (typed graph state)

The graph state is the "blackboard": every node reads from it and writes to it, and the checkpointer saves it after every step, so a paused run resumes exactly where it stopped. Field-by-field definition is in `03_BACKEND_MASTER_PROMPT.md` §6. Key idea: **facts carry posting IDs**, so the evidence chain is never broken.

### 6.3 Clarity rules (decision 1)

A request is **ambiguous** if any of these hold:
- The role is a generic word on the ambiguous list (`engineer`, `developer`, `manager`, `consultant`, `designer`, `analyst` *without a domain*, `associate`, `executive`, `officer`, `specialist`, `technician`, `architect`, `scientist` without domain), or the intake LLM's `role_confidence < 0.7`.
- The location is a state, region or country while the role is local by nature, and the user did not say "whole state/country"; or the location can't be mapped to a supported Adzuna country.
- Critical field missing: no location at all.

Questions are short, targeted and offer options (e.g. *"Which kind of engineer?" → Software · Civil · Mechanical · Electrical · Other*). If memory has a past meaning (`"engineer" → "Software Engineer"`), the first option says *"Software Engineer (same as last time)"*.

A **vague answer** ("any", "not sure", empty) triggers one more round with narrower options. After 2 rounds, the agent picks the most common interpretation, records it in `assumptions`, and continues.

### 6.4 Sufficiency and the broaden ladder (decision 2)

- `MIN_RELEVANT_POSTINGS = 30` (configurable).
- Retry 1: add 2–4 title synonyms from the planner, extend `max_days_old` from 30 → 60.
- Retry 2: widen location (city → its state, or drop `where` to search the whole country), `max_days_old` → 90.
- After 2 retries the agent continues with what it has. The brief's run notes say what was widened and how many postings it ended with, and every insight's confidence reflects the thin data.

### 6.5 Numbers: how they are computed

- **Salary source:** only postings with `salary_min`/`salary_max` present **and** `salary_is_predicted != "1"` (Adzuna marks estimated salaries; these are excluded from pay statistics and from the "share disclosing pay" figure; their count is shown separately).
- **Per-posting salary:** midpoint of min and max (or the single value).
- **Period normalisation to annual:** if the posting states a period, use it; otherwise infer by magnitude per currency (see backend prompt §9.2) and record the assumption.
- **Currency:** the country's currency. If the user prefers another currency, convert with a static, dated FX table in config and label it "converted at FX rates dated YYYY-MM-DD".
- **Median and middle 50%:** computed with NumPy (`percentile`, linear method) on annualised values.
- **Skills:** counted once per posting (set per posting), aliases merged (e.g. Postgres = PostgreSQL), share = postings mentioning skill ÷ relevant postings analysed.
- **Demand:** relevant postings count, recency buckets (≤7, 8–14, 15–30, 31+ days), top employers by posting count.

### 6.6 Confidence tags (set by code)

| Tag | Rule | Meaning |
|---|---|---|
| **High** | `n ≥ 30` **and** passes the dimension's consistency check | Strong, consistent evidence; safe to share |
| **Medium** | `10 ≤ n < 30`, or `n ≥ 30` but consistency fails | Partial or mixed; share with a caveat |
| **Low** | `n < 10` | Thin; directional only |

Consistency checks: salary → at least 15 disclosed salaries and IQR ÷ median ≤ 0.6; skill → share ≥ 25%; demand → postings span ≥ 5 distinct employers.

### 6.7 Hiring outlook (exactly one per brief)

`score (0–100) = 0.35·volume + 0.20·freshness + 0.25·employer_spread + 0.20·repost_rate`, each signal normalised 0–100 (definitions in backend prompt §9.6).

- `score < 40` → **Favourable**
- `40 ≤ score < 70` → **Competitive**
- `score ≥ 70` → **Hard to fill**

The LLM only writes the one-line reason, using fact IDs. Honest limitation (stated in the write-up): postings measure employer demand, not talent supply; the outlook is a demand-side proxy.

## 7. The market brief (output)

Produced as Pydantic `MarketBrief` → JSON, plus a rendered Markdown file. Sections:

1. **Summary**: 2–3 sentences on the market for this role and location.
2. **Insights**: each with `confidence` (High/Medium/Low), `posting_count`, `fact_ids`, `evidence_posting_ids`.
3. **Recommendations**: suggested job title, salary band (P25–P75 of disclosed annual pay), top 5 skills to lead the JD with.
4. **Hiring outlook**: Favourable / Competitive / Hard to fill + one-line reason + signal breakdown.
5. **Run notes**: questions asked and answers given, plan used, postings fetched / unique / relevant / analysed, retries and what was widened, API calls (live vs cached), models used, fallback used, assumptions, warnings.
6. **Facts table**: every fact with value, unit, n, method and posting IDs.

## 8. Product flow (user journey)

1. Visitor lands on `/` (landing page) → reads the story → clicks **Start scouting** or **Try the demo**.
2. **Sign up** (name, email, password; no OTP, no email verification) or **Log in**. **Try the demo** logs into a shared guest account with limited runs.
3. **Dashboard** (`/app`): past briefs, saved preferences, API budget status, **New scout** button.
4. **New scout** (`/app/new`): role, location, optional seniority, work mode, currency. Example chips ("Data Analyst · Bangalore", "Engineer · Texas").
5. **Mission View** (`/app/runs/:id`): the agent runs live. Pause cards appear when needed (clarify, approve plan).
6. **Brief** (`/app/briefs/:id`): read, click insights to see evidence, download JSON/Markdown.
7. **Settings** (`/app/settings`): view and clear memory, change default currency, log out.

## 9. Visual identity (summary; full spec in the frontend prompt)

- **Mood:** premium, calm, precise, scientific. "A lab notebook designed by a luxury brand."
- **Background:** warm paper white `#FAFAF7`; surfaces pure white `#FFFFFF`.
- **Ink:** `#0E0E12` (primary text), `#4A4A55` (secondary), `#8A8A96` (muted). Hairlines `#E7E5DF`.
- **Accent, "Signal Indigo":** `#4338CA` (hover `#3730A3`, tint `#EEF0FF`).
- **Verified, "Proof Mint":** `#0E9F6E` (tint `#E6F7F0`). Used only for verified/checked states.
- **Pause, "Amber":** `#B45309` (tint `#FEF3E2`). Used only when the user's input is needed.
- **Typography:** *General Sans* (Fontshare) for headings and UI · *Instrument Serif* italic for accent words · *JetBrains Mono* for fact chips, IDs and technical labels.
- **Navbar:** floating pill (fully rounded, detached from the top edge), frosted blur that strengthens on scroll, hides on scroll-down and returns on scroll-up.
- **Signature 3D:** "The Evidence Lattice": thousands of particles (job postings) that condense, cluster and finally form a single verified brief card as you scroll.
- **Footer:** full, rich footer with a giant outlined wordmark.

## 10. Security and safety (summary; full spec in the backend prompt §12)

1. HTTPS, security headers, CORS allowlist (dev only), rate limiting.
2. Argon2id password hashing, JWT in httpOnly Secure cookie, CSRF double-submit token, login lockout.
3. Input validation and length limits on every request (Pydantic).
4. Thread and run ownership check on every read and every resume.
5. Tool arguments validated (country enum, page cap, string lengths).
6. Job text treated as untrusted data (fenced, never followed as instructions).
7. Cost caps: max LLM calls, tool calls, pages and run time per run; retries with backoff; circuit breaker.
8. No number without a source posting (fact slots + verifier).
9. Fair-hiring filter on recommendations (no age, gender, religion, caste, marital status or nationality requirements).
10. Sanitised Markdown rendering (no XSS).
11. Per-user memory namespaces; secrets only in `.env`; secret scanning before every commit; no PII or keys in logs.

## 11. Assessment requirements → where they live

| Requirement | Where |
|---|---|
| StateGraph + typed state | `backend/src/savi/agent/state.py`, `graph.py` |
| `interrupt()` + `Command(resume=...)` + checkpointer | `clarify`, `approve_plan` nodes; `MongoDBSaver` |
| Conditional edges (clarify vs skip; enough vs retry ≤ 2) | `routing.py`: `route_after_clarity`, `route_after_clean` |
| Jobs API as `@tool` bound to the model | `tools/search_jobs.py`; `llm.bind_tools([search_jobs])` in `fetch_agent` |
| Structured brief via Pydantic (JSON + Markdown) | `brief/schemas.py`, `brief/render_markdown.py` |
| Two sample runs in `samples/` | `samples/01_clear_*`, `samples/02_ambiguous_*` |
| Web UI handles the pause | Mission View pause cards |
| Live deployed app | Render |
| Second pause (approve/edit plan) | `approve_plan` node |
| Parallel batches via Send API | `dispatch` → `extract_batch` |
| Retries / fallback for malformed output | `llm/structured.py` + `verify_brief` routing |
| Long-term memory (Store) | `MongoDBStore`, `agent/memory.py` |

## 12. The Adzuna 25-call budget (critical)

The Adzuna key is on **Pending Activation: 25 test calls total**. Full access (API Access plan: 5,000 calls/month, 500/day) requires adding a card and choosing a plan on the Adzuna dashboard.

Rules for everyone working on this project:
1. **Never call Adzuna live during normal development.** Use `ADZUNA_MODE=fixtures` (recorded responses) or `mock`.
2. Every live call goes through the **budget guard**, which keeps a persistent ledger in MongoDB (`api_ledger`) and refuses calls beyond `ADZUNA_CALL_BUDGET`.
3. **Cache-first:** every live response is cached in MongoDB (`postings_cache`, keyed by normalised query + page) and reused.
4. Planned spend (total 25):

| Purpose | Calls | Running total |
|---|---|---|
| Connectivity smoke test (Data Analyst, Bangalore, page 1) | 1 | 1 |
| Record fixtures: Data Analyst Bangalore page 2 | 1 | 2 |
| Record fixtures: Software Engineer Austin (for the ambiguous "Engineer, Texas" sample) pages 1–2 | 2 | 4 |
| Record fixtures: Software Engineer Bangalore pages 1–5 (200+ postings, Send API test) | 5 | 9 |
| Record fixtures: niche role (e.g. "Marine Biologist, Coimbatore") base + 2 retries | 3 | 12 |
| Final validation runs after integration | 3 | 15 |
| **Reserve** for deployed demo / interview | 10 | 25 |

5. When the budget is exhausted, the app switches to **cache mode**, serves cached results when the query matches, and shows a clear banner: *"Live job data limit reached; showing cached postings from {date}."*
6. Strongly recommended before deployment and the interview: activate the API Access plan.

## 13. Glossary

- **Blackboard**: the shared, typed LangGraph state all nodes read from and write to.
- **Fact**: a computed number with ID (`F1`…), value, unit, `n` and source posting IDs.
- **Fact slot**: `{F7}` placeholder the LLM uses instead of a number.
- **Pause / interrupt**: the graph stops, saves state, and waits for the user.
- **Thread**: one run's saved state in the checkpointer (`thread_id = "{user_id}:{run_id}"`).
- **Store**: long-term, cross-run memory (per-user preferences).
- **Mission View**: the live run screen.
