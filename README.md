# SaVi Scout

**Every hiring insight, source-audited.**

SaVi Scout (**SAVI**: **S**kills **A**nd **V**acancy **I**ntelligence) turns a hiring request (such as `"Data Analyst, Bangalore"` or `"Engineer, Texas"`) into an evidence-backed talent market brief: active vacancy volume, disclosed annual compensation bands (P25 / median / P75), top required skills, leading employers, and a demand-side hiring outlook score—where every statistic traces back to real job postings.

![SaVi Scout Workflow](docs/workflow.png)

---

## Architecture

- **Orchestration:** LangGraph `StateGraph` (`savi.agent.graph`) over a typed Evidence Blackboard (`SaviState`) with `MongoDBSaver` checkpoints and `MongoDBStore` long-term user memory.
- **LLMs:** NVIDIA NIM via `langchain-nvidia-ai-endpoints` (`ChatNVIDIA` with `bind_tools`, `with_structured_output`, repair retries, and fallback model escalation).
- **Jobs Data:** Adzuna Jobs API via `@tool search_jobs` with MongoDB SHA-256 caching, atomic 25-call live budget ledger (`api_ledger`), circuit breaker, recorded fixtures, and seeded offline mock mode.
- **Analytics & Verification:** Pure Python (`numpy`, `rapidfuzz`) computes every number; the LLM writer only writes `{F#}` fact-slot placeholders, audited by an 8-check deterministic verifier (`verify_brief`).
- **API & Streaming:** FastAPI + `sse-starlette` with Argon2id + JWT `HttpOnly` cookies, double-submit CSRF, `slowapi` rate limits, MongoDB account lockout, and persisted SSE event replay (`Last-Event-ID` / `?after=`).

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/WRITEUP.md](docs/WRITEUP.md), and [docs/graph.mmd](docs/graph.mmd) for full details.

### Requirements Map

| Requirement | Implementation |
|---|---|
| `StateGraph` + typed state | `backend/src/savi/agent/state.py`, `graph.py` |
| `interrupt()` + `Command(resume=...)` + checkpointer | `clarify`, `approve_plan` nodes; `MongoDBSaver` |
| Conditional edges (clarify vs skip; broaden ≤ 2) | `agent/routing.py` (`route_after_clarity`, `route_after_clean`) |
| Jobs API as `@tool` bound to model | `tools/search_jobs.py`; `llm.bind_tools([search_jobs])` in `fetch_agent` |
| Parallel batches via `Send()` API | `dispatch` (`route_after_dispatch`) → `extract_batch` |
| Structured brief (JSON + Markdown) + Verifier | `brief/schemas.py`, `factslots.py`, `render_markdown.py`, `verify_brief.py` |
| Long-term memory (`Store`) | `MongoDBStore` via `agent/memory.py` |
| Committed sample runs | `samples/01_clear_data_analyst_bangalore/`, `samples/02_ambiguous_engineer_texas/` |

---

## Setup

### Prerequisites
- Python **3.11+** (`uv` recommended)
- MongoDB Atlas cluster (with current IP allowed in Network Access)
- NVIDIA NIM API key (`NVIDIA_API_KEY`)
- Adzuna App ID & Key (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`)

### 1. Install Backend
```bash
cd backend
uv venv .venv --python 3.11
# Windows PowerShell:
uv pip install --python .venv/Scripts/python.exe -e ".[dev]"
# macOS / Linux:
# uv pip install --python .venv/bin/python -e ".[dev]"
```

### 2. Configure `.env`
Copy `.env.example` to `.env` at the repository root and fill in `MONGODB_URI`, `NVIDIA_API_KEY`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, and a strong `JWT_SECRET`:
```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

> **Adzuna 25-Call Budget:** Trial keys have **25 live calls total**. Keep `ADZUNA_MODE=fixtures` for development and testing. All 12 planned fixtures are pre-recorded in `backend/fixtures/adzuna/`, and `api_ledger` enforces the hard cap in MongoDB.

### 3. Verify NIM Models & Seed Demo User
```bash
cd backend
.venv/Scripts/python.exe -m savi.llm.check_models
.venv/Scripts/python.exe scripts/seed_demo_user.py
```

---

## Running

### CLI (Rich interactive run)
```bash
cd backend
.venv/Scripts/python.exe -m savi.cli run --role "Data Analyst" --location "Bangalore" --mode fixtures --auto-approve-plan
.venv/Scripts/python.exe -m savi.cli run --role "Engineer" --location "Texas" --mode fixtures
```

### FastAPI Server (Development)
```bash
cd backend
.venv/Scripts/uvicorn.exe savi.api.main:app --reload --port 8000
```
Health check: `GET http://localhost:8000/api/health`

### Frontend (Development & Build)
```bash
cd frontend
npm install
# Mock mode (no backend required): VITE_USE_MOCKS=true npm run dev
npm run dev      # http://localhost:5173 (proxies /api -> http://localhost:8000)
npm run build    # outputs frontend/dist served by FastAPI in production
```

### Production Combined Build (Render)
Configured via [render.yaml](render.yaml) (`APP_ENV=production` serves `frontend/dist` from FastAPI on the same origin with `--proxy-headers`).

#### Deploy Steps on Render + MongoDB Atlas
1. **MongoDB Atlas → Network Access:** Add `0.0.0.0/0` (Render free-tier services have dynamic outbound IPs) and confirm a dedicated database user with `readWrite` on `savi_scout` only.
2. **Render → New Blueprint:** Connect this GitHub repository; Render reads `render.yaml`. Fill the `sync: false` secrets (`MONGODB_URI`, `NVIDIA_API_KEY`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`) in the Render dashboard.
3. Verify `https://<service>.onrender.com/api/health` returns `{"status":"ok","db":"ok"}`.

### Demo / Interview-Day Checklist
- Open the live site 2 minutes early (Render free tier sleeps after inactivity; first wake takes ~30–60 s).
- Check `/api/system/budget` before running live queries; cached queries (`Data Analyst · Bangalore`, `Software Engineer · Austin`) consume 0 live calls.
- Local backup CLI: `python -m savi.cli run --role "<role>" --location "<location>" --mode live`.
- Key files to walk through: `docs/graph.mmd`, `backend/src/savi/agent/state.py`, `clarify.py` & `approve_plan.py` (`interrupt()`), `routing.py`, `write_brief.py` + `verify_brief.py`, and the UI Evidence Drawer.

---

## Samples & Testing

- **Committed Sample Runs:**
  - `samples/01_clear_data_analyst_bangalore/` — unambiguous request (plan pause only)
  - `samples/02_ambiguous_engineer_texas/` — ambiguous role & state (clarify pause → same-thread resume → plan pause)
- **Run Tests & Lint:**
  ```bash
  cd backend
  .venv/Scripts/python.exe -m pytest -q
  .venv/Scripts/ruff.exe check src tests
  cd ../frontend
  npm run lint && npm run typecheck && npm run test && npm run build
  ```
- **Audit Sample Brief Numbers & Secret Scan:**
  ```bash
  python scripts/audit_brief_numbers.py
  python scripts/check_no_secrets.py --all
  ```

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

---

## Security Summary

- Argon2id password hashing + HS256 JWT in `HttpOnly` cookie (`savi_session`) with `token_version` revocation
- Double-submit CSRF (`savi_csrf` + `X-CSRF-Token`), `slowapi` rate limiting, and 5-failure / 15-minute account lockout
- Run ownership enforced on every read, resume, cancel, brief, and evidence route
- Prompt-injection neutralization + `<posting>` XML fencing; `nh3` Markdown sanitization + fair-hiring scrubbing
- Structlog JSON logging with automatic redaction of API keys, URIs, and hashed emails

---

## Known Limitations

- Adzuna search descriptions are truncated snippets, so extracted skill shares represent snippet coverage rather than full JD length.
- Hiring outlook measures demand-side posting activity, freshness, employer spread, and reposts—not candidate supply.
- Salaries lacking explicit cadence text are inferred by currency-specific magnitude thresholds and documented in `run_notes.assumptions`.
- Trial Adzuna access is limited to 25 live calls; excess runs automatically fall back to MongoDB cache or recorded fixtures.

---

## Project Structure

```text
.
├─ backend/
│  ├─ pyproject.toml
│  ├─ src/savi/
│  │  ├─ agent/          # StateGraph, blackboard state, nodes, prompts, runner, memory
│  │  ├─ analysis/       # Salary, FX, skills, stats, confidence, outlook, facts
│  │  ├─ api/            # FastAPI app, security headers/CSRF, SSE replay, routers
│  │  ├─ auth/           # Argon2id, JWT, lockout, users repository
│  │  ├─ brief/          # BriefDraft schema, fact slots, fairness filter, Markdown
│  │  ├─ db/             # Mongo clients, indexes, runs/briefs/events/audit repos
│  │  ├─ llm/            # ChatNVIDIA factory, check_models, structured output retries
│  │  └─ tools/          # Adzuna client, budget ledger, Mongo cache, fixtures, @tool
│  ├─ fixtures/adzuna/   # 12 recorded Adzuna JSON fixtures
│  ├─ scripts/           # record_fixtures.py, make_samples.py, export_graph.py, seed_demo_user.py
│  └─ tests/             # Unit + integration test suites
├─ docs/                 # PRODUCT_BIBLE.md, API_CONTRACT.md, ARCHITECTURE.md, WRITEUP.md, DECISIONS.md, graph.mmd, workflow.png
├─ samples/              # 01_clear_data_analyst_bangalore, 02_ambiguous_engineer_texas
├─ scripts/              # check_no_secrets.py, check_no_secrets.sh
├─ .env.example
├─ Makefile
└─ render.yaml
```
