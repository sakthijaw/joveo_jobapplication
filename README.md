<p align="center"><img src="frontend/public/logo-mark.svg" alt="SaVi Scout logo" width="64" height="64"></p>

<h1 align="center">SaVi Scout</h1>

<p align="center"><em>Every hiring insight, source-audited.</em><br>
A human-in-the-loop LangGraph agent that turns a hiring request into an evidence-backed talent market brief.</p>

<p align="center">
<img alt="Python 3.11" src="https://img.shields.io/badge/python-3.11-3776AB">
<img alt="LangGraph" src="https://img.shields.io/badge/LangGraph-StateGraph-4f46e5">
<img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-009688">
<img alt="React" src="https://img.shields.io/badge/React-18-61DAFB">
<a href=".github/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/badge/CI-workflow-informational"></a>
<a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-green"></a>
</p>

<p align="center"><b>Live demo</b> (pending deployment) · <a href="docs/WRITEUP.md">Write-up</a> · <b>Demo video</b> (to be added) · <a href="samples/">Samples</a> · <a href="docs/ARCHITECTURE.md">Architecture</a></p>

<p align="center">
<img src="docs/screenshots/readme/landing.jpg" alt="Landing page" width="32%">
<img src="docs/screenshots/readme/pause.jpg" alt="Clarifying question pause" width="32%">
<img src="docs/screenshots/readme/evidence.jpg" alt="Brief with evidence drawer" width="32%">
</p>

## What it does

Type a request such as `Engineer, Texas`. SaVi Scout asks a clarifying question if the request is ambiguous, shows you the search plan to approve or edit, fetches real Adzuna postings, analyses them in parallel, and returns a brief (JSON and Markdown) covering vacancy volume, disclosed pay bands, top skills, leading employers and a demand-side hiring outlook. Every figure links to the postings behind it.

The design principle: **the LLM writes words, Python computes every number, and a verifier checks both.**

## At a glance

![SaVi Scout workflow](docs/workflow.png)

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

## Requirements checklist

Each row links to the code and to a test or sample that proves it. The full map, with line links, is in [docs/REQUIREMENTS_MAP.md](docs/REQUIREMENTS_MAP.md).

| Requirement | Status | Code | Evidence |
|---|---|---|---|
| `StateGraph` with typed state | ✅ | [graph.py](backend/src/savi/agent/graph.py#L63), [state.py](backend/src/savi/agent/state.py#L123) | integration tests |
| `interrupt()` and `Command(resume=...)` with a checkpointer | ✅ | [clarify.py](backend/src/savi/agent/nodes/clarify.py#L95), [approve_plan.py](backend/src/savi/agent/nodes/approve_plan.py#L37), [runner.py](backend/src/savi/agent/runner.py#L135) | `test_server_restart_resume_works_across_rebuilt_graph` |
| Conditional edges: clarify or skip; broaden at most twice | ✅ | [routing.py](backend/src/savi/agent/routing.py#L13) | `test_niche_request_triggers_two_retries_and_warnings` |
| Jobs API as a `@tool` bound to the model | ✅ | [search_jobs.py](backend/src/savi/tools/search_jobs.py#L64), [fetch_agent.py](backend/src/savi/agent/nodes/fetch_agent.py#L69) | `test_tool_args_validation` |
| Parallel analysis with `Send` | ✅ | [routing.py](backend/src/savi/agent/routing.py#L44) | `test_200_plus_postings_dispatches_multiple_send_batches` |
| Structured brief (JSON and Markdown) with a verifier | ✅ | [verify_brief.py](backend/src/savi/agent/nodes/verify_brief.py#L20) | [samples](samples/), number audit |
| Two sample runs (clear and ambiguous) | ✅ | [samples/](samples/) | [samples/README.md](samples/README.md) |
| Retries and a fallback model | ✅ | [structured.py](backend/src/savi/llm/structured.py) | `test_malformed_llm_output_triggers_fallback_and_completes` |
| Stretch: long-term memory with the LangGraph Store | ✅ | [graph.py](backend/src/savi/agent/graph.py#L58), [memory.py](backend/src/savi/agent/memory.py) | Settings page |
| Live deployed app | ⏳ | [render.yaml](render.yaml) | Blueprint ready, not deployed |

## Architecture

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

| Node | Type | What it does | Writes |
|---|---|---|---|
| `intake` | LLM | Parses the request into a structured role, location and country | `request` |
| `clarity_gate` | Python | Deterministic ambiguity rules | `clarity`, `assumptions` |
| `clarify` | Pause | Asks questions with `interrupt()` | `request`, `qa_log` |
| `plan` | LLM | Proposes title variants, exclusions and window | `plan` |
| `approve_plan` | Pause | User approves or edits the plan | `plan`, `qa_log` |
| `fetch_agent` / `tools` | LLM + tool | Calls `search_jobs` per title and page | `raw_postings`, `api_calls` |
| `clean` | Python | Dedupe, repost count, relevance gate | `postings`, `cleaning_stats` |
| `broaden` | Python + LLM | Widens the search, at most twice | `plan`, `retries` |
| `dispatch` / `extract_batch` | Python / LLM | Fans out batches of 40 with `Send` | `extractions` |
| `compute_facts` | Python | Every number, with posting IDs | `facts`, `stats` |
| `write_brief` | LLM | Prose containing fact slots only | `draft` |
| `verify_brief` | Python | Eight deterministic checks | `verification` |
| `finalize` | Python | Renders slot values, JSON and Markdown | `brief`, `brief_markdown` |

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/STATE.md](docs/STATE.md), [docs/PROMPTS.md](docs/PROMPTS.md).

## Human-in-the-loop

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

- The agent pauses twice, **before** any Adzuna call is spent: once to clarify (`clarify`), once to approve the plan (`approve_plan`).
- Each pause calls `interrupt()` with the questions or the plan; the UI renders it as a card.
- The checkpoint is saved by `MongoDBSaver`, so a pause survives a refresh or a server restart.
- Resume is `Command(resume=...)` on the same `thread_id` (`user_id:run_id`) after an ownership check.
- A vague answer does not count as resolved; after two rounds the agent proceeds with a stated assumption.

## Why the numbers can be trusted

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

| Confidence | Rule |
|---|---|
| High | at least 30 postings and consistent data |
| Medium | 10 or more postings, or fewer than 30 / inconsistent data |
| Low | fewer than 10 postings |

Consistency means: salary needs 15 or more disclosed values and IQR/median of at most 0.6; skills need at least 25% share; demand needs 5 or more employers.

**Hiring outlook** = 0.35 volume + 0.20 freshness + 0.25 employer spread + 0.20 repost rate. Below 40 is Favourable, below 70 Competitive, otherwise Hard to fill. It measures demand only.

**Salary rules:** only disclosed salaries are used; Adzuna-predicted values (`salary_is_predicted`) are excluded; the pay period comes from the text, then the worker's hint, then magnitude; values are annualised, trimmed for outliers and shown in one currency using a static dated FX table.

## Quick start

Prerequisites: Python 3.11+, Node 20+, a MongoDB Atlas cluster (or local MongoDB), an NVIDIA API key. Adzuna keys are optional (see "No keys?").

```bash
git clone <this repository> && cd <repository folder>
cp .env.example .env            # then fill it in
```

| Variable | Required | Where to get it |
|---|---|---|
| `JWT_SECRET` | yes | `python -c "import secrets; print(secrets.token_urlsafe(64))"` |
| `MONGODB_URI` | yes | MongoDB Atlas, allow your IP in Network Access |
| `NVIDIA_API_KEY` | yes | NVIDIA API catalog |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | only for `ADZUNA_MODE=live` | Adzuna developer portal |

Backend:

```bash
cd backend
uv venv .venv --python 3.11
uv pip install --python .venv/Scripts/python.exe -e ".[dev]"   # macOS/Linux: .venv/bin/python
.venv/Scripts/python.exe -m savi.llm.check_models
.venv/Scripts/python.exe scripts/seed_demo_user.py
.venv/Scripts/uvicorn.exe savi.api.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies /api to port 8000
```

Open http://localhost:5173 and use **Try the demo** on the login page.

**No keys?** Set `ADZUNA_MODE=fixtures` (the default): searches use the recorded responses in `backend/fixtures/adzuna/` and make no live calls. You still need `NVIDIA_API_KEY` and a MongoDB URI for real runs. Without any backend, `VITE_USE_MOCKS=true npm run dev` runs the UI on built-in mock data. The committed [samples](samples/) show real output without running anything.

## Run from the CLI

```bash
cd backend
.venv/Scripts/python.exe -m savi.cli run --role "Data Analyst" --location "Bangalore" --mode fixtures --auto-approve-plan
.venv/Scripts/python.exe -m savi.cli run --role "Engineer" --location "Texas" --mode fixtures
```

The second command is ambiguous: the terminal prints the clarifying questions, you answer them (option number or free text), then it shows the plan to approve before fetching.

## Samples

| Sample | Request | What happened |
|---|---|---|
| [01_clear_data_analyst_bangalore](samples/01_clear_data_analyst_bangalore/) | Data Analyst, Bangalore | Clear: plan pause only. 47 relevant postings. Wording came from the template fallback (see [samples/README.md](samples/README.md)) |
| [02_ambiguous_engineer_texas](samples/02_ambiguous_engineer_texas/) | Engineer, Texas | Clarify pause (Software Engineer, Austin), resume on the same thread, plan pause, verified on the first attempt |

Each folder has `brief.md`, `brief.json`, `questions.json`, `plan.json`, `request.json` and `events.jsonl`.

## Testing

```bash
cd backend && .venv/Scripts/python.exe -m pytest -q          # 27 tests
.venv/Scripts/python.exe -m ruff check . && .venv/Scripts/python.exe -m mypy src
cd ../frontend && npm run lint && npm run typecheck && npm test && npm run build   # 7 tests
python scripts/audit_brief_numbers.py && python scripts/check_no_secrets.py --all
```

Backend tests run offline with fake LLMs and cover: the clarity rules, routing, tool-argument validation, budget and cache behaviour, Adzuna 429 and timeout handling, salary normalisation, percentiles, skill merging, dedupe and injection stripping, confidence and outlook thresholds, the verifier, fairness and sanitising, auth, CSRF, lockout and ownership, and six full graph runs (clear, ambiguous, niche with retries, 200+ postings with `Send`, malformed LLM output, and resume after a rebuilt graph). Latest local result: 27 passed, ruff clean, mypy clean, frontend 7 passed.

### Local release verification (fixtures mode, zero live posting calls)

Run every backend process with `ADZUNA_MODE=fixtures` and a separate validation database. Use `localhost` (not `127.0.0.1`) for the production-style build so secure cookies work.

```powershell
# 1. Build the real-mode frontend and serve it from FastAPI on one origin
cd frontend; $env:VITE_USE_MOCKS='false'; npm run build; cd ..
$env:APP_ENV='production'; $env:ADZUNA_MODE='fixtures'; $env:MONGODB_DB='savi_scout_v2_validation'; $env:FRONTEND_DIST='frontend/dist'
python -m uvicorn savi.api.main:app --host 127.0.0.1 --port 8002      # open http://localhost:8002

# 2. Mock mode (no backend): separate terminal
cd frontend; $env:VITE_USE_MOCKS='true'; npm run dev -- --host 127.0.0.1 --port 5175 --strictPort

# 3. Browser and API checks (reports are written to the ignored out/v2/ folder)
cd frontend; $env:TEST_BASE_URL='http://localhost:8002'
$env:TEST_LABEL='production'; $env:NO_RESTART='1'; npm run test:e2e   # signup, both clarification flows, downloads
npm run shoot                                                          # 63 screenshots into docs/screenshots/v2
npm run quality                                                        # Lighthouse + initial JS size
npm run test:scene                                                     # frame cadence; add -- --accept only to replace the accepted frame
node scripts/a11y-keyboard.mjs                                         # keyboard-only pass
node scripts/motion-modes.mjs                                          # no-WebGL, reduced motion, lazy 3D network check
node scripts/density.mjs                                               # first-screen and no-scroll checks
$env:TEST_BASE_URL='http://127.0.0.1:5175'; node scripts/e2e-mock.mjs  # mock-mode journeys
cd ..; python scripts/api_smoke.py http://localhost:8002               # endpoints, headers, cookies, CORS
```

Paused-server restart: run `test:e2e` without `NO_RESTART`. It prints `RESTART_READY` and writes `out/v2/<label>-paused.json`; stop only your own uvicorn, restart it with the same database, then write the run id into `out/v2/<label>-restarted.txt`.

## Robustness and edge cases

| Situation | Behaviour |
|---|---|
| More than 200 postings | Split into batches of 40 and analysed in parallel with `Send` |
| Niche role or small location | Up to two widenings, then Low confidence and a `THIN_DATA` note |
| Vague request or answer | Second clarification round, then a stated assumption |
| Missing, hourly or monthly salary | Normalised to annual, or excluded, with the assumption listed |
| Adzuna 429, timeout or errors | Backoff, circuit breaker, then cache or fixtures |
| Malformed LLM output | Repair retry, fallback model, then a template brief |
| Budget exhausted | Cache mode with a visible banner |

## Security

Argon2id passwords, JWT in an `HttpOnly` cookie, double-submit CSRF, rate limits, account lockout, strict headers and CSP, ownership checks on every run route, untrusted-text fencing, a fairness filter and log redaction. Details with file paths: [docs/SECURITY.md](docs/SECURITY.md).

## Adzuna call budget

Trial keys allow 25 live calls in total. The `api_ledger` collection reserves a call atomically before every live request; cached pages are checked first and cost nothing; `ADZUNA_MODE=fixtures` makes no live calls at all. Change `ADZUNA_CALL_BUDGET` to raise the cap once your key allows it. `ADZUNA_FALLBACK_CREDENTIALS` can list extra `app_id:app_key` pairs that are tried when the primary key is rejected or rate-limited. Check usage at `GET /api/system/budget`.

## Project structure

```text
.
├─ backend/
│  ├─ src/savi/
│  │  ├─ agent/       # StateGraph, state, nodes, prompts, routing, runner, memory
│  │  ├─ analysis/    # salary, FX, skills, stats, confidence, outlook, facts
│  │  ├─ api/         # FastAPI app, security, SSE, routers
│  │  ├─ auth/        # Argon2id, JWT, lockout
│  │  ├─ brief/       # schemas, fact slots, fairness, Markdown
│  │  ├─ db/          # Mongo clients, indexes, repositories
│  │  ├─ llm/         # ChatNVIDIA factory, model checks, structured output
│  │  └─ tools/       # Adzuna client, budget ledger, cache, fixtures, @tool
│  ├─ fixtures/adzuna/ # recorded Adzuna responses
│  └─ tests/          # unit and integration tests
├─ frontend/          # React + Vite app, browser check scripts
├─ docs/              # write-up, architecture, state, prompts, security, diagrams
├─ samples/           # committed example runs
├─ scripts/           # secret scan, number audit, API smoke test
├─ .github/workflows/ # CI
└─ render.yaml        # one-service deployment blueprint
```

## Known limitations

- Adzuna returns truncated description snippets, so skill extraction is partial and counts are lower bounds.
- Postings measure demand, not talent supply, so the outlook is a demand-side proxy.
- Salary period inference by magnitude can misclassify pay near thresholds; inferences are listed in the run notes.
- Adzuna coverage varies by country and city; some markets are thin.
- The FX table is static and dated, not live.
- Render's free tier sleeps, so the first request can take 30 to 60 seconds.
- The trial key allows only 25 live calls, so most development uses fixtures.
- Single region and single instance: SSE fan-out and rate limits are per process and do not scale horizontally yet.
- Sample 01's wording came from the template fallback after four failed verifications.

## Tech stack

| Layer | Technology |
|---|---|
| Agent | LangGraph 1.x, LangChain, `langchain-nvidia-ai-endpoints` |
| API | FastAPI, `sse-starlette`, `slowapi`, Argon2id, PyJWT |
| Data | MongoDB Atlas (`MongoDBSaver`, `MongoDBStore`), Adzuna API |
| Analysis | NumPy, RapidFuzz |
| Frontend | React 18, Vite, TypeScript, GSAP, Recharts |
| Models | NVIDIA NIM (Nemotron family) |

Job data is provided by the Adzuna API. Models are served through the NVIDIA API catalog.

## License

MIT. See [LICENSE](LICENSE).
