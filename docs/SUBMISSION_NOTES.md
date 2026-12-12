# Submission notes (ready to paste)

Replace the `<...>` placeholders before submitting. Nothing else needs editing.

## Form fields

| Field | Answer |
|---|---|
| Primary LLM provider | NVIDIA NIM (NVIDIA API catalog) through `langchain-nvidia-ai-endpoints` |
| Models used | main `nvidia/nemotron-3.5-super-vl-120b-a12b`; worker `nvidia/nemotron-3.5-lightning-30b-a3b`; fallback `nvidia/nemotron-3-ultra-550b-a55b` (these are the IDs recorded in the committed samples) |
| Jobs data API | Adzuna API |
| Repository | `<GITHUB_REPO_URL>` |
| Live deployed app | `<RENDER_URL>` (not deployed yet) |
| Demo video | `<VIDEO_URL>` |
| Write-up | `docs/WRITEUP.md` (one page) |

## Minimum bar

- [x] LangGraph `StateGraph` with typed state
- [x] `interrupt()` and `Command(resume=...)` with a checkpointer (MongoDB)
- [x] Conditional edges: clarify or skip; broaden at most twice
- [x] Jobs API as a `@tool` bound to the model
- [x] Parallel analysis with the `Send` API
- [x] Structured brief as JSON and Markdown, with a verifier
- [x] Two committed sample runs (clear and ambiguous)
- [x] README, `.env.example`, no secrets, write-up
- [ ] Live deployed app (blueprint ready in `render.yaml`, not deployed)

## Good to have and stretch (verified in this repo)

- [x] Retries with a fallback model and a deterministic template safety net
- [x] Persisted event replay so a refresh resumes the stream
- [x] Adzuna budget ledger, cache, fixtures mode and circuit breaker
- [x] Salary normalisation, one currency, fairness filter
- [x] Auth, CSRF, rate limits, injection fencing (see `docs/SECURITY.md`)
- [x] Stretch: long-term memory with the LangGraph Store
- [x] Web UI with pause cards, mission view and an evidence drawer

## Setup notes or trade-offs for reviewers (about 140 words)

Python 3.11 and Node 20. Copy `.env.example` to `.env`; only `JWT_SECRET`, `MONGODB_URI` and `NVIDIA_API_KEY` are required. The Adzuna trial key allows 25 live calls, so the repo runs in `ADZUNA_MODE=fixtures` by default with recorded data and a persistent call ledger; cached queries cost nothing. Use "Try the demo" on the login page. Render's free tier sleeps, so the first request can take 30 to 60 seconds. The deployment design is one service that serves the React build and the API from one origin to keep cookies and CSRF simple. The LLM writes words and Python computes numbers; a verifier checks both. Sample 01 fell back to the template brief, so sample 02 shows the normal path. Start with README, then `docs/ARCHITECTURE.md`, then `samples/`.
