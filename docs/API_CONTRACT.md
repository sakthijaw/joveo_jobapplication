# SaVi Scout: API Contract (v1)

> **Shared by backend and frontend.** Field names, event names and shapes in this file are binding. If an agent needs to change the contract, it must update this file (copied into the repo as `docs/API_CONTRACT.md`) in the same commit and note it in the commit message as `contract: ...`.

- Base path: `/api`
- Format: JSON, UTF-8. Times are ISO-8601 UTC strings.
- Auth: session JWT in an httpOnly cookie named `savi_session`.
- CSRF: double-submit. `GET /api/auth/csrf` sets a readable cookie `savi_csrf` and returns `{ "csrf_token": "..." }`. Every `POST`/`PUT`/`PATCH`/`DELETE` must send the header `X-CSRF-Token: <token>`.
- Errors always use this shape:

```json
{ "error": { "code": "RUN_NOT_FOUND", "message": "Human-readable message", "details": {} } }
```

Common codes: `VALIDATION_ERROR` (422), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `RATE_LIMITED` (429), `ACCOUNT_LOCKED` (423), `EMAIL_TAKEN` (409), `RUN_NOT_PAUSED` (409), `BUDGET_EXHAUSTED` (200 with warning event; never a hard error), `INTERNAL` (500).

---

## 1. Auth

### `GET /api/auth/csrf`
→ `200 { "csrf_token": "string" }` (also sets cookie `savi_csrf`)

### `POST /api/auth/signup`
```json
{ "name": "Priya R", "email": "priya@example.com", "password": "atleast10chars1" }
```
Rules: name 1–60 chars; valid email ≤ 254; password 10–128 chars with at least one letter and one digit.
→ `201 { "user": User }` and sets `savi_session`. Errors: `EMAIL_TAKEN`, `VALIDATION_ERROR`, `RATE_LIMITED`.

### `POST /api/auth/login`
```json
{ "email": "priya@example.com", "password": "..." }
```
→ `200 { "user": User }` and sets `savi_session`. After 5 failed attempts for an email in 15 minutes → `423 ACCOUNT_LOCKED` for 15 minutes. Wrong credentials always return the same generic message: *"Email or password is incorrect."*

### `POST /api/auth/demo`
→ `200 { "user": User }` logs into the shared guest account (`is_demo: true`). Demo users are limited to `DEMO_MAX_RUNS_PER_DAY` runs and are forced to cache/fixture mode for Adzuna.

### `POST /api/auth/logout`
→ `204`, clears cookie.

### `GET /api/auth/me`
→ `200 { "user": User }` or `401`.

```ts
type User = {
  id: string; name: string; email: string;
  is_demo: boolean; created_at: string;
};
```

---

## 2. Runs (the agent)

### `POST /api/runs`
```json
{
  "request": {
    "role": "Engineer",
    "location": "Texas",
    "seniority": "mid",            // optional: intern|junior|mid|senior|lead|any
    "work_mode": "any",            // optional: onsite|hybrid|remote|any
    "currency": "USD",             // optional ISO-4217; default from memory or country
    "notes": "Focus on startups"   // optional, ≤ 300 chars
  }
}
```
Validation: `role` 2–80 chars, `location` 2–80 chars; letters, digits, spaces and `,.-/&()+#'` only.
→ `202 { "run_id": "r_8f3a...", "status": "running" }`
The run starts immediately in the background. Connect to the event stream next.

### `GET /api/runs/{run_id}/events`  (Server-Sent Events)
- `Content-Type: text/event-stream`
- Supports `Last-Event-ID` header (and `?after=<seq>`) to replay missed events after reconnect. All events are persisted, so a page refresh replays the whole run.
- A `heartbeat` event every 15 s.
- Each SSE message: `id: <seq>`, `event: <type>`, `data: <Envelope JSON>`.

```ts
type Envelope<T = any> = {
  seq: number;            // 1, 2, 3 ... per run
  type: EventType;
  run_id: string;
  ts: string;             // ISO time
  node: NodeId | null;
  data: T;
};
```

### `POST /api/runs/{run_id}/resume`
Clarify answer:
```json
{ "kind": "clarify", "answers": [ { "question_id": "q1", "answer": "Software Engineer" },
                                   { "question_id": "q2", "answer": "Austin" } ] }
```
Plan decision:
```json
{ "kind": "plan", "action": "approve" }
```
```json
{ "kind": "plan", "action": "edit", "plan": { ...SearchPlan fields the user changed... } }
```
→ `202 { "status": "running" }`. Errors: `RUN_NOT_PAUSED` (409), `FORBIDDEN` (not your run), `VALIDATION_ERROR`.

### `POST /api/runs/{run_id}/cancel` → `202 { "status": "cancelled" }`

### `GET /api/runs/{run_id}`
```ts
type RunSummary = {
  run_id: string;
  status: "running" | "paused" | "completed" | "failed" | "cancelled";
  request: HiringRequestInput;
  pending_interrupt: InterruptPayload | null;   // present when status = "paused"
  current_node: NodeId | null;
  created_at: string; updated_at: string;
  outlook: "Favourable" | "Competitive" | "Hard to fill" | null;
  brief_id: string | null;
};
```

### `GET /api/runs?limit=20&cursor=...`
→ `200 { "items": RunSummary[], "next_cursor": string | null }` (current user's runs only, newest first)

---

## 3. Briefs

- `GET /api/briefs/{run_id}` → `200 MarketBrief` (JSON)
- `GET /api/briefs/{run_id}/markdown` → `200 text/markdown` (download, `Content-Disposition: attachment; filename="savi-brief-{slug}.md"`)
- `GET /api/briefs/{run_id}/json` → `200 application/json` (download)
- `GET /api/briefs/{run_id}/evidence/{insight_id}` → `200 { "insight_id": "I3", "postings": EvidencePosting[] }`

```ts
type EvidencePosting = {
  posting_id: string; title: string; company: string; location: string;
  created: string; salary_annual: number | null; salary_is_predicted: boolean;
  currency: string; url: string;   // Adzuna redirect_url
};
```

---

## 4. Preferences (long-term memory)

- `GET /api/me/preferences` → `200 Preferences`
- `PUT /api/me/preferences` → body `Partial<Preferences>` → `200 Preferences`
- `DELETE /api/me/preferences` → `204` (clears memory)

```ts
type Preferences = {
  currency: string | null;               // e.g. "INR"
  default_seniority: "intern" | "junior" | "mid" | "senior" | "lead" | "any";
  default_work_mode: "onsite" | "hybrid" | "remote" | "any";
  default_country: string | null;        // e.g. "in"
  role_aliases: Record<string, string>;  // { "engineer": "Software Engineer" }
  location_aliases: Record<string, string>; // { "texas": "Austin, TX" }
  updated_at: string | null;
};
```

---

## 5. System

- `GET /api/health` → `200 { "status": "ok", "db": "ok", "version": "1.0.0" }`
- `GET /api/system/budget` → `200 { "adzuna_mode": "live" | "fixtures" | "mock" | "cache_only", "calls_used": 9, "calls_limit": 25, "calls_remaining": 16 }`
- `GET /api/system/models` → `200 { "main": "...", "worker": "...", "fallback": "...", "verified_at": "..." }`

---

## 6. Node IDs (for `node` field and the Mission View rail)

| NodeId | Simple label | Technical label | Rail station |
|---|---|---|---|
| `intake` | Reading your request | intake · LLM structured parse + Store recall | 1 |
| `clarity_gate` | Checking what's unclear | clarity_gate · rule-based router | 2 |
| `clarify` | Asking you a quick question | clarify · interrupt() | 2 (pause) |
| `plan` | Planning the search | plan · LLM → SearchPlan | 3 |
| `approve_plan` | Waiting for your OK | approve_plan · interrupt() | 3 (pause) |
| `fetch_agent` | Collecting job posts | fetch_agent · LLM + search_jobs @tool | 4 |
| `tools` | Collecting job posts | ToolNode · Adzuna | 4 |
| `clean` | Removing duplicates and noise | clean · dedupe + relevance gate | 5 |
| `broaden` | Widening the search | broaden · ladder step | 5 (loop) |
| `dispatch` | Reading job descriptions | dispatch · Send() fan-out | 6 |
| `extract_batch` | Reading job descriptions | extract_batch · worker LLM | 6 |
| `compute_facts` | Crunching the numbers | compute_facts · Python stats | 7 |
| `write_brief` | Writing your brief | write_brief · LLM fact-slot writer | 8 |
| `verify_brief` | Fact-checking every number | verify_brief · deterministic verifier | 9 |
| `finalize` | Your brief is ready | finalize · render + save + memory | 9 |

---

## 7. Event types and payloads

| `type` | When | `data` |
|---|---|---|
| `run_started` | Run begins | `{ request: HiringRequestInput, models: {main, worker, fallback}, adzuna_mode }` |
| `node_started` | A node begins | `{ label_simple, label_tech, station: 1-9 }` |
| `node_progress` | Inside a node | `{ message_simple, message_tech, metrics?: Record<string, number> }` |
| `node_completed` | A node ends | `{ duration_ms, summary_simple, summary_tech }` |
| `request_parsed` | After intake | `{ request: HiringRequest, recalled: Partial<Preferences> }` |
| `clarity_result` | After clarity gate | `{ ambiguous: boolean, reasons: string[], round: number }` |
| `interrupt` | Pause begins | `InterruptPayload` |
| `resumed` | Pause answered | `{ kind: "clarify" \| "plan", summary: string }` |
| `plan_ready` | Plan built or edited | `{ plan: SearchPlan }` |
| `tool_called` | Model calls search_jobs | `{ tool: "search_jobs", args: SearchJobsArgs, source: "live" \| "cache" \| "fixture" \| "mock" }` |
| `tool_result` | Tool returns | `{ count: number, page: number, total_available: number \| null, source }` |
| `postings_update` | Counters change | `{ raw: number, unique: number, duplicates_removed: number, irrelevant_removed: number, relevant: number, reposts_detected: number }` |
| `posting_sample` | A few example postings for the UI animation (max 12 per fetch) | `{ postings: { posting_id, title, company, location }[] }` |
| `retry_started` | Broaden step | `{ attempt: 1 \| 2, strategy: string, changes: string[] }` |
| `batch_dispatched` | Send fan-out | `{ batches: number, batch_size: number, postings: number }` |
| `batch_completed` | One worker done | `{ index: number, postings: number, skills_found: number }` |
| `skill_merged` | Alias merge | `{ from: string[], to: string }` |
| `fact_added` | A fact is computed | `{ fact: Fact }` |
| `stats_ready` | All facts done | `{ salary_histogram: { bucket_min: number, bucket_max: number, count: number }[], top_skills: { skill: string, share_pct: number, n: number }[], top_employers: { name: string, n: number }[], outlook_score: number }` |
| `brief_section` | Writer output streamed by section (after rendering slots) | `{ section: "summary" \| "insights" \| "recommendations" \| "hiring_outlook", content: any }` |
| `verification` | Verifier result | `{ attempt: number, passed: boolean, checks: { name: string, passed: boolean, detail?: string }[] }` |
| `fallback_used` | Fallback model engaged | `{ model: string, reason: string }` |
| `warning` | Non-fatal issue | `{ code: string, message: string }` e.g. `ADZUNA_BUDGET_LOW`, `ADZUNA_BUDGET_EXHAUSTED`, `THIN_DATA`, `RATE_LIMITED_RETRYING`, `CACHE_USED`, `ASSUMPTION_MADE` |
| `error` | Fatal or recoverable error | `{ code: string, message: string, recoverable: boolean }` |
| `run_completed` | Brief ready | `{ brief_id: string, outlook: string, duration_ms: number }` |
| `heartbeat` | Every 15 s | `{}` |

```ts
type InterruptPayload =
  | { kind: "clarify"; round: number; questions: ClarifyQuestion[]; context: string }
  | { kind: "plan"; plan: SearchPlan; editable_fields: (keyof SearchPlan)[] };

type ClarifyQuestion = {
  question_id: string;           // "q1"
  text: string;                  // "Which kind of engineer do you mean?"
  why: string;                   // "Engineer can mean software, civil or mechanical."
  options: string[];             // ["Software Engineer (same as last time)", "Civil Engineer", ...]
  allow_free_text: boolean;
};

type SearchPlan = {
  title_variants: string[];      // 1–6 items, each ≤ 60 chars
  exclude_keywords: string[];    // ≤ 10
  location: string;              // Adzuna "where"
  country: string;               // Adzuna country code, e.g. "in", "us"
  max_days_old: 7 | 14 | 30 | 60 | 90;
  target_postings: number;       // 30–300
  max_pages_per_title: number;   // 1–5
  rationale: string;
};

type SearchJobsArgs = {
  what: string; where: string; country: string;
  page: number; results_per_page: number; max_days_old: number;
};

type Fact = {
  id: string;                    // "F7"
  label: string;                 // "Median annual pay"
  value: number | string;
  display: string;               // "₹12.4L" — formatted by code
  unit: string;                  // "INR/year", "%", "postings", "days"
  n: number;                     // postings behind it
  method: string;                // "median of 64 disclosed, non-predicted salaries"
  posting_ids: string[];         // capped at 200 in events; full list in brief
  confidence: "High" | "Medium" | "Low";
};
```

---

## 8. MarketBrief (final JSON)

```ts
type MarketBrief = {
  brief_id: string;
  run_id: string;
  schema_version: "1.0";
  meta: {
    role: string; location: string; country: string;
    currency: string; period: "year";
    generated_at: string;
    data_window: { from: string; to: string };
    models: { main: string; worker: string; fallback: string; used_fallback: boolean };
    adzuna_source: "live" | "cache" | "fixture" | "mixed";
  };
  summary: string;                         // 2–3 sentences, numbers already rendered
  insights: Insight[];                     // 4–8
  recommendations: {
    job_title: string;
    title_rationale: string;
    salary_band: { low: number; mid: number; high: number; currency: string; period: "year";
                   display: string; basis: string; n: number; fact_ids: string[] };
    lead_skills: { skill: string; share_pct: number; n: number; fact_id: string }[]; // top 5
  };
  hiring_outlook: {
    label: "Favourable" | "Competitive" | "Hard to fill";
    reason: string;                         // one line
    score: number;                          // 0–100
    signals: { volume: number; freshness: number; employer_spread: number; repost_rate: number };
    fact_ids: string[];
  };
  run_notes: {
    questions_asked: { question: string; answer: string; round: number }[];
    assumptions: string[];
    plan: SearchPlan;
    postings: { fetched: number; unique: number; relevant: number; analysed: number;
                with_disclosed_salary: number; with_predicted_salary: number };
    retries: { attempt: number; strategy: string; changes: string[]; relevant_after: number }[];
    api_calls: { live: number; cached: number; fixture: number };
    llm_calls: number;
    verification_attempts: number;
    fallback_used: boolean;
    warnings: string[];
    fairness_removed: string[];
    duration_ms: number;
  };
  facts: Fact[];
};

type Insight = {
  id: string;                              // "I1"
  dimension: "demand" | "compensation" | "skills" | "employers" | "recency";
  statement: string;                       // numbers rendered from fact slots
  fact_ids: string[];
  posting_count: number;
  confidence: "High" | "Medium" | "Low";
  confidence_reason: string;               // "64 disclosed salaries, IQR/median 0.41"
  evidence_posting_ids: string[];
};
```

---

## 9. Mock mode (frontend without backend)

The frontend must ship a mock layer (`VITE_USE_MOCKS=true`) that implements every endpoint above in memory and replays two scripted event streams:
- `mocks/run_clear.jsonl` → "Data Analyst, Bangalore": no clarify pause, plan pause, ~120 postings, completes.
- `mocks/run_ambiguous.jsonl` → "Engineer, Texas": clarify pause (2 questions), plan pause, one broaden retry, completes.

When the backend produces real sample runs, its `events.jsonl` files (same Envelope format) can replace these mocks one-to-one.

## v2 preference semantics

`PUT /api/me/preferences` replaces an explicitly supplied `role_aliases` or `location_aliases` map, allowing individual chip removal. Omitted maps remain unchanged. Each map is limited to 100 entries with bounded keys and values. Agent memory writes continue to merge. Added seniority and work mode defaults are persisted and used by New scout. All timestamps remain UTC.

Completion events are published only after the brief and evidence are durably saved. Evidence salaries use the same annualisation, predicted exclusion, FX and outlier rules as the brief; absent/estimated values return null.

GET /api/auth/session returns 200 {user: User | null} using the same signed session checks as /me. The protected /me endpoint retains its 401 contract. This anonymous-safe bootstrap avoids failed requests on public pages.

## v2 brief chart extension

MarketBrief may include `charts: {salary_histogram: {bucket_min:number,bucket_max:number,count:number}[], top_employers:{name:string,n:number}[], recency:Record<string,number>}`. Recency keys are `0_7`, `8_14`, `15_30`, `31_plus`. All chart values are computed by the existing Python analysis from the same filtered postings as the facts. Older briefs may omit this field; the UI shows an honest unavailable state rather than invented chart values. The final rendered MarketBrief is now validated by Pydantic as well as its draft.
