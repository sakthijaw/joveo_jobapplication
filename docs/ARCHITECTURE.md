# SaVi Scout: Architecture

How the agent is built, why, and where to find each piece in the code. Diagram sources live in [`diagrams/`](diagrams/) and are validated in CI.

Legend for the diagrams: indigo = LLM step, teal = deterministic Python, amber = human pause, grey = external service, neutral = storage.

## 1. System context

```mermaid
flowchart LR
  user(["Recruiter or hiring manager"])
  subgraph render["Render web service - one origin"]
    spa["React SPA - frontend/dist"]
    api["FastAPI - savi.api.main"]
    runner["RunManager - agent/runner.py"]
    agent["SAVI agent - LangGraph StateGraph"]
  end
  nim[("NVIDIA NIM - ChatNVIDIA")]
  adz[("Adzuna Jobs API")]
  mongo[("MongoDB Atlas")]
  user -->|"HTTPS"| spa
  spa -->|"REST and SSE under /api"| api
  api --> runner
  runner --> agent
  agent -->|"structured output and tool calls"| nim
  agent -->|"search_jobs tool - cache first, 25-call ledger"| adz
  agent -->|"checkpoints, Store memory"| mongo
  api -->|"users, runs, run_events, briefs, ledger, audit"| mongo
  classDef svc fill:#eef2ff,stroke:#4f46e5,color:#1e1b4b
  classDef ext fill:#f1f5f9,stroke:#64748b,color:#0f172a
  classDef store fill:#fafafa,stroke:#737373,color:#171717
  class spa,api,runner,agent svc
  class nim,adz ext
  class mongo store
```

One FastAPI service serves the built React app and the API from a single origin. `RunManager` ([`agent/runner.py`](../backend/src/savi/agent/runner.py)) starts `graph.astream(...)`, stores every event in `run_events`, and streams them to the browser over SSE with replay (`Last-Event-ID` or `?after=`).

## 2. The SAVI agent graph

```mermaid
flowchart TD
  S(["START"]) --> intake["intake - LLM"]
  intake --> clarity_gate["clarity_gate - Python rules"]
  clarity_gate -->|"ambiguous and rounds below 2"| clarify{{"clarify - PAUSE 1 interrupt"}}
  clarify --> clarity_gate
  clarity_gate -->|"clear or rounds exhausted"| plan["plan - LLM"]
  plan --> approve_plan{{"approve_plan - PAUSE 2 interrupt"}}
  approve_plan --> fetch_agent["fetch_agent - LLM with search_jobs tool"]
  fetch_agent -->|"tool_calls and budget left"| tools["tools - search_jobs"]
  tools --> fetch_agent
  fetch_agent -->|"no tool calls"| clean["clean - Python"]
  clean -->|"relevant below 30 and retries below 2"| broaden["broaden - ladder"]
  broaden --> fetch_agent
  clean -->|"enough postings or retries used"| dispatch["dispatch - Python"]
  dispatch ==>|"Send per batch of 40"| extract_batch["extract_batch xN - LLM workers"]
  dispatch -->|"no postings"| compute_facts
  extract_batch ==>|"fan-in via operator.add"| compute_facts["compute_facts - Python"]
  compute_facts --> write_brief["write_brief - LLM"]
  write_brief --> verify_brief["verify_brief - Python"]
  verify_brief -->|"verification failed"| write_brief
  verify_brief -->|"passed"| finalize["finalize - Python"]
  finalize --> E(["END"])
  classDef llm fill:#e0e7ff,stroke:#4338ca,color:#1e1b4b
  classDef py fill:#ccfbf1,stroke:#0f766e,color:#042f2e
  classDef human fill:#fef3c7,stroke:#b45309,color:#451a03
  class intake,plan,fetch_agent,extract_batch,write_brief llm
  class clarity_gate,tools,clean,broaden,dispatch,compute_facts,verify_brief,finalize py
  class clarify,approve_plan human
```

The graph is one `StateGraph` over one typed state, built in [`agent/graph.py`](../backend/src/savi/agent/graph.py). The structure above matches the LangGraph-generated export in [`diagrams/agent_graph.generated.mmd`](diagrams/agent_graph.generated.mmd) (regenerate with `python backend/scripts/export_graph.py`).

### Node reference

| Node | File | Reads | Writes | Model role | Failure behaviour |
|---|---|---|---|---|---|
| `intake` | `agent/nodes/intake.py` | `request_input`, `preferences` | `request` | main | Structured-output retry chain, then rule-based parse |
| `clarity_gate` | `agent/nodes/clarity_gate.py` | `request`, `clarify_rounds` | `clarity`, `assumptions` | none | Pure rules, cannot fail on model output |
| `clarify` | `agent/nodes/clarify.py` | `clarity`, `request` | `request`, `qa_log`, `clarify_rounds` | none (questions are templated) | Pause; vague answers re-enter `clarity_gate` |
| `plan` | `agent/nodes/plan.py` | `request`, `qa_log` | `plan` | main | Validated against `SearchPlan`; on failure a rule-built plan and a `PLAN_FALLBACK` warning |
| `approve_plan` | `agent/nodes/approve_plan.py` | `plan` | `plan`, `plan_approved`, `qa_log` | none | Pause; edits re-validated by `SearchPlan` |
| `fetch_agent` | `agent/nodes/fetch_agent.py` | `plan`, `messages` | `messages` | main (tool calling) | Tool-call cap `MAX_TOOL_CALLS_PER_RUN` |
| `tools` | `agent/nodes/fetch_agent.py` | `messages` | `raw_postings`, `api_calls`, `tool_calls_used`, `circuit_open` | none | Cache, ledger and circuit breaker in `tools/search_jobs.py` |
| `clean` | `agent/nodes/clean.py` | `raw_postings` | `postings`, `cleaning_stats` | none | Pure code |
| `broaden` | `agent/nodes/broaden.py` | `plan`, `retry_count` | `plan`, `retry_count`, `retries`, `messages` | worker (synonyms only) | Static synonym map if the model fails |
| `dispatch` | `agent/nodes/dispatch.py` | `postings` | none (routing fan-out) | none | Empty input goes straight to `compute_facts` |
| `extract_batch` | `agent/nodes/extract_batch.py` | worker state | `extractions` | worker | Missing postings are retried singly, then a deterministic regex extractor fills them |
| `compute_facts` | `agent/nodes/compute_facts.py` | `postings`, `extractions` | `facts`, `stats` | none | Pure code |
| `write_brief` | `agent/nodes/write_brief.py` | `facts`, `stats` | `draft`, `write_attempts` | main, then fallback | After 4 failed attempts a zero-digit template brief is used |
| `verify_brief` | `agent/nodes/verify_brief.py` | `draft`, `facts` | `verification` | none | Eight deterministic checks |
| `finalize` | `agent/nodes/finalize.py` | `draft`, `facts` | `brief`, `brief_markdown` | none | Renders slot values from code |

### Routing reference

All conditional edges live in [`agent/routing.py`](../backend/src/savi/agent/routing.py).

| Function | Condition in words |
|---|---|
| `route_after_clarity` | Go to `clarify` when the request is ambiguous and fewer than `MAX_CLARIFY_ROUNDS` (2) rounds are done; otherwise `plan` |
| `route_after_fetch_agent` | Go to `tools` when the last message has tool calls and `tool_calls_used < MAX_TOOL_CALLS_PER_RUN`; otherwise `clean` |
| `route_after_clean` | Go to `broaden` when relevant postings are below `MIN_RELEVANT_POSTINGS` (30) and `retry_count < MAX_RETRIES` (2); otherwise `dispatch` |
| `route_after_dispatch` | Return one `Send("extract_batch", ...)` per batch of `BATCH_SIZE` (40) postings; with no postings go to `compute_facts` |
| `route_after_verify` | `finalize` when `verification.passed`, otherwise back to `write_brief` |

```python
def route_after_dispatch(state):
    ...
    for idx, start in enumerate(range(0, len(postings), batch_size)):
        sends.append(Send("extract_batch", {"run_id": run_id, "batch_index": idx,
                                            "role": role_name, "postings": postings[start:start + batch_size]}))
    return sends
```

## 3. Human in the loop

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant B as Browser
  participant A as FastAPI
  participant G as Graph
  participant M as MongoDB
  U->>B: Role and location
  B->>A: POST /api/runs
  A->>G: astream with thread_id user_id:run_id
  G->>G: intake then clarity_gate flags the request as ambiguous
  G->>M: clarify calls interrupt, checkpoint saved
  A->>M: run status paused, interrupt event stored
  A-->>B: SSE interrupt event with questions
  U->>B: Answers questions
  B->>A: POST /api/runs/id/resume
  A->>A: verify run ownership
  A->>G: astream with Command resume on the same thread_id
  G->>M: load checkpoint
  G->>G: clarity_gate again, plan, approve_plan calls interrupt
  A-->>B: SSE interrupt event with the plan
  U->>B: Approve or edit plan
  B->>A: POST /api/runs/id/resume
  A->>G: Command resume with approval or edits
  G-->>A: fetch, analyse, write, verify, finalize
  A-->>B: SSE run_completed
  Note over G,M: If the server restarts while paused, the checkpoint survives. The next resume rebuilds the graph and continues from the saved state.
```

The agent pauses twice, both before any Adzuna call is spent: `clarify` (Pause 1) and `approve_plan` (Pause 2). Each calls `interrupt(payload)`; the checkpoint is written by `MongoDBSaver` and the API stores the `interrupt` event only after the checkpoint and the `paused` status are durable, so a refresh or restart never loses the question. Resume is `Command(resume=...)` on the same `thread_id` (`"{user_id}:{run_id}"`), see `RunManager.resume` in [`agent/runner.py`](../backend/src/savi/agent/runner.py). Resume checks run ownership first.

## 4. State: the Evidence Blackboard

```mermaid
flowchart LR
  subgraph bb["SaviState - Evidence Blackboard"]
    direction TB
    g1["Request and memory: request_input, request, preferences"]
    g2["Clarification: clarity, clarify_rounds, qa_log add, assumptions add"]
    g3["Planning: plan, plan_approved"]
    g4["Fetching: messages add_messages, raw_postings add, api_calls add, tool_calls_used, circuit_open"]
    g5["Cleaning: postings, cleaning_stats, retry_count, retries add"]
    g6["Parallel extraction: extractions add"]
    g7["Facts: facts, stats"]
    g8["Writing: draft, verification, write_attempts, use_fallback_model"]
    g9["Output: brief, brief_markdown, warnings add, errors add, llm_calls"]
  end
  intake --> g1
  clarity_gate --> g2
  clarify --> g2
  plan --> g3
  approve_plan --> g3
  fetch_agent --> g4
  tools --> g4
  clean --> g5
  broaden --> g5
  extract_batch ==>|"parallel writers, reducer merges"| g6
  compute_facts --> g7
  write_brief --> g8
  verify_brief --> g8
  finalize --> g9
```

Field-by-field detail is in [STATE.md](STATE.md). Parallel workers append to `extractions` through an `operator.add` reducer, which is what makes the `Send` fan-in safe.

## 5. Why no number is hallucinated

```mermaid
flowchart LR
  P["Adzuna postings with IDs"] --> C["clean - dedupe and relevance gate"]
  C --> X["extract_batch - LLM reads snippets: skills, seniority, mode, pay period"]
  X --> F["compute_facts - Python: F1 to Fn with posting_ids"]
  F --> W["write_brief - LLM: main model twice, then fallback model"]
  W --> V{"verify_brief - 8 checks"}
  V -->|"fail"| W
  W -->|"after 4 failed attempts"| T["Template brief with zero digits"]
  T --> N
  V -->|"pass"| N["finalize - code renders slot values"]
  N --> B["Brief JSON and Markdown with evidence links"]
  classDef llm fill:#e0e7ff,stroke:#4338ca,color:#1e1b4b
  classDef py fill:#ccfbf1,stroke:#0f766e,color:#042f2e
  class X,W llm
  class C,F,V,T,N py
```

The LLM never emits a statistic. It extracts skills from snippets and writes prose containing fact slots such as `{F7}`. Python computes every value in `compute_facts` and attaches the posting IDs behind it. `verify_brief` then rejects drafts that contain digits, unknown slot IDs, missing coverage, or discriminatory phrases. `finalize` substitutes values from the fact table, so the displayed number is always the computed one.

## 6. Broaden, retry and budget logic

```mermaid
flowchart TD
  A["clean: count relevant postings"] --> Q{"relevant at least 30?"}
  Q -->|"yes"| D["dispatch to extraction"]
  Q -->|"no, retries 2 or more"| L["Proceed with thin data: THIN_DATA warning, Low confidence, recorded in run notes"]
  Q -->|"no, retries below 2"| R{"which attempt?"}
  R -->|"attempt 1"| S1["Add title synonyms and widen window to 60 days"]
  R -->|"attempt 2"| S2["Widen location to region or country and window to 90 days"]
  S1 --> FA["fetch_agent searches again"]
  S2 --> FA
  FA --> A
  L --> D
  subgraph guard["Inside every search_jobs call"]
    direction TB
    c1{"cache hit?"} -->|"yes"| c2["Return cached page, no live call"]
    c1 -->|"no"| c3{"ledger reserve below 25?"}
    c3 -->|"no"| c4["Cache or fixture mode with banner"]
    c3 -->|"yes"| c5["Live Adzuna call, record result"]
    c5 -->|"repeated failures"| c6["Circuit breaker opens, fall back to cache"]
  end
```

Ladder: attempt 1 adds synonyms and widens the window to 60 days; attempt 2 widens the location (city to region, or region to the whole country) and the window to 90 days. After two attempts the run proceeds with a `THIN_DATA` warning and Low confidence. Every live call reserves budget first (`api_ledger`), cache is checked before any live call, and repeated live failures open a circuit breaker that falls back to cache or fixtures.

## 7. Data model

```mermaid
erDiagram
  users ||--o{ runs : owns
  runs ||--o{ run_events : emits
  runs ||--o| briefs : produces
  users ||--o{ audit_log : acts
  users ||--o{ login_attempts : attempts
  runs ||--o{ checkpoints : "thread user_id:run_id"
  users ||--o{ langgraph_store : "namespace users/user_id/preferences"
  users {
    string email UK
    string password_hash
    datetime created_at
  }
  runs {
    string run_id UK
    string user_id
    string status
    object request
    datetime created_at
  }
  run_events {
    string run_id
    int seq
    string type
    object data
    datetime ts_dt "TTL 30 days"
  }
  briefs {
    string brief_id UK
    string run_id UK
    object brief_json
    string brief_markdown
  }
  postings_cache {
    string key UK
    object response
    datetime expires "TTL by ADZUNA_CACHE_TTL_DAYS"
  }
  api_ledger {
    string provider
    datetime ts
    int status_code
  }
  audit_log {
    string user_id
    string action
    datetime ts
  }
  login_attempts {
    string email
    datetime ts "TTL 1 day"
  }
  checkpoints {
    string thread_id
    object state
  }
  langgraph_store {
    array namespace
    string key
    object value
  }
```

Indexes and TTLs are created in [`db/indexes.py`](../backend/src/savi/db/indexes.py). Checkpoint collections are created by `MongoDBSaver`; user memory lives in the `langgraph_store` collection.

## 8. Event stream

SSE event types (full payloads in [API_CONTRACT.md](API_CONTRACT.md)): `run_started`, `node_started`, `node_progress`, `node_completed`, `request_parsed`, `clarity_result`, `interrupt`, `resumed`, `plan_ready`, `tool_called`, `tool_result`, `postings_update`, `warning`, `batch_dispatched`, `batch_completed`, `skill_merged`, `stats_ready`, `fact_added`, `brief_section`, `verification`, `fallback_used`, `retry_started`, `run_completed`. Every event gets a monotonic `seq` and is persisted in `run_events` (30-day TTL).

## 9. Model strategy

| Role | Default model (`config.py`) | Used for |
|---|---|---|
| main | `nvidia/nemotron-3.5-super-vl-120b-a12b` | intake, plan, fetch_agent tool calling, write_brief |
| worker | `nvidia/nemotron-3.5-lightning-30b-a3b` | extract_batch, broaden synonyms |
| fallback | `nvidia/nemotron-3-ultra-550b-a55b` | write_brief after two failed verifications |

`python -m savi.llm.check_models` probes each model (including a tool-call probe) and falls back across candidates on 404 or 410. Structured output goes through `invoke_structured` in [`llm/structured.py`](../backend/src/savi/llm/structured.py): parse, one repair retry, then the fallback model. A run-wide `LLM_CALLS` budget (`MAX_LLM_CALLS_PER_RUN`) is shared across parallel workers.

## 10. Analysis methods

| Topic | Method | File |
|---|---|---|
| Dedupe | `posting_id`, then SHA-1 of normalised `title\|company\|location`; reposts counted | `analysis/dedupe.py` |
| Relevance | RapidFuzz title match against plan variants and excludes, plus the worker's `relevant` flag | `analysis/relevance.py` |
| Salary | Disclosed only; `salary_is_predicted` excluded; period from text, then worker hint, then magnitude; annualised; outliers trimmed; one currency via a static dated FX table | `analysis/salary.py`, `analysis/fx.py` |
| Percentiles | NumPy linear interpolation (P25, median, P75) | `analysis/stats.py` |
| Skills | Alias map (`skill_aliases.yaml`) plus RapidFuzz at 92 or higher; counted once per posting | `analysis/skills.py` |
| Confidence | n below 10 is Low; n at least 30 with consistency is High; otherwise Medium. Salary consistency needs 15 or more disclosed values and IQR/median at most 0.6; skills need at least 25% share; demand needs 5 or more employers | `analysis/confidence.py` |
| Hiring outlook | Score = 0.35 volume + 0.20 freshness + 0.25 employer spread + 0.20 repost rate. Below 40 Favourable, below 70 Competitive, otherwise Hard to fill. It is a demand-side proxy | `analysis/outlook.py` |

## 11. Trade-offs

| Decision | Alternative | Why this one |
|---|---|---|
| One agent with specialist nodes | Several cooperating agents | One typed state is easier to checkpoint, replay and verify; routing stays inspectable |
| Python computes numbers | LLM computes statistics | Statistics must be reproducible and traceable to posting IDs |
| Fact slots plus verifier | Ask the LLM to be careful | A deterministic check catches what a prompt cannot promise |
| `Send` for batches | Sequential loop | Parallel extraction with a safe reducer on `extractions` |
| Mongo for checkpoints and Store | `MemorySaver` | Pauses must survive a restart and one database keeps ops simple |
| One Render service serving the SPA | Vercel plus Render | Same origin means simple cookies and CSRF, one deploy |
| Pause before fetching | Pause after results | The 25-call trial budget makes wasted fetches expensive |

More choices are recorded in [DECISIONS.md](DECISIONS.md).
