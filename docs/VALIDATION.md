# v2 continuation checkpoint — final release gates still pending

This is not a fully validated v2 release. See `CLAUDE_CODE_HANDOFF.md` for complete continuation instructions and remaining checks. The original v1 matrix below is historical evidence, not proof that the final redesigned build passed its final browser, screenshot or Lighthouse gates. No v2.0.0 release tag or deployment has been completed at this checkpoint.

Executed at the final checkpoint: 25 backend tests pass in the clean locked environment, including durable-pause event ordering; frontend lint/typecheck/build and 5 tests pass, including mock timer/template regressions. Ruff and mypy pass. Earlier real fixture UI and actual paused-process restart passed. Targeted final login overflow was 0px at 1440×768, 390×844 and 390×667; the missing Trust heading was visually confirmed fixed. Full final counts/gates must be updated after the checkpoint checks finish.

Zero live posting calls were used in this work. Original ledger was 12/25 used; local validation uses fixtures and an isolated database.

---

# SaVi Scout: Requirements Validation Matrix

| # | Requirement | Evidence | Status |
|---|---|---|---|
| 1 | LangGraph `StateGraph` with typed state | `backend/src/savi/agent/state.py` (`SaviState`), `backend/src/savi/agent/graph.py` (`build_graph`), exported in `docs/graph.mmd` | Verified |
| 2 | Step 2 pause with `interrupt()` + `Command(resume=...)` + checkpointer | `backend/src/savi/agent/nodes/clarify.py`, `MongoDBSaver` in `agent/graph.py`, `test_ambiguous_request_clarify_then_plan`, `test_server_restart_resume_works_across_rebuilt_graph` | Verified |
| 3 | Conditional edges: clarify vs skip; enough postings vs retry ≤ 2 | `backend/src/savi/agent/routing.py` (`route_after_clarity`, `route_after_clean`), `test_niche_request_triggers_two_retries_and_warnings` | Verified |
| 4 | Jobs API as LangChain `@tool` bound to the model | `backend/src/savi/tools/search_jobs.py` (`@tool("search_jobs")`), `llm.bind_tools([search_jobs])` in `agent/nodes/fetch_agent.py` | Verified |
| 5 | Pydantic structured brief, JSON + Markdown | `backend/src/savi/brief/schemas.py` (`BriefDraft`), `brief/render_markdown.py`, `routes_briefs.py` (`/json`, `/markdown`) | Verified |
| 6 | Two sample runs in `samples/` (clear + ambiguous with questions) | `samples/01_clear_data_analyst_bangalore/`, `samples/02_ambiguous_engineer_texas/` (`request.json`, `questions.json`, `plan.json`, `brief.json`, `brief.md`, `events.jsonl`, `README.md`) | Verified |
| 7 | Web UI handles the clarifying pause | `frontend/src/components/mission/QuestionCard.tsx`, `frontend/src/pages/Mission.tsx`, `frontend/src/state/missionReducer.test.ts` | Verified |
| 8 | Live deployed application | Render blueprint ready in `render.yaml` (`FRONTEND_DIST` static SPA + `--proxy-headers` verified locally in `APP_ENV=production`; awaiting user Render deploy click) | Ready for Deploy |
| 9 | Second pause: approve/edit plan | `backend/src/savi/agent/nodes/approve_plan.py`, `frontend/src/components/mission/PlanApprovalCard.tsx` | Verified |
| 10 | Parallel batch analysis (> 200 postings) via `Send` API | `route_after_dispatch` in `agent/routing.py`, `extract_batch.py`, `test_200_plus_postings_dispatches_multiple_send_batches` | Verified |
| 11 | Retries / fallback model for malformed output | `backend/src/savi/llm/structured.py` (`invoke_structured`), `verify_brief.py`, `test_malformed_llm_output_triggers_fallback_and_completes` | Verified |
| 12 | Long-term memory via LangGraph Store | `MongoDBStore` (`langgraph-store-mongodb==0.4.1`) in `agent/memory.py`, `routes_prefs.py`, `frontend/src/pages/Settings.tsx` | Verified |
| 13 | Every number in both sample briefs traces to posting IDs | `python scripts/audit_brief_numbers.py` (`01_clear_data_analyst_bangalore` PASS, `02_ambiguous_engineer_texas` PASS) | Verified |
| 14 | No secrets / PDF in repo history | `python scripts/check_no_secrets.py --all` PASS; `.gitignore` + `.pre-commit-config.yaml` block `.env*` & `*.pdf` | Verified |
| 15 | Edge cases & security: >200, niche, vague, salary mess, API errors, CSRF/XSS/lockout | `backend/tests/unit/*` + `backend/tests/integration/*` (20/20 passing), `frontend` `vitest` (2/2 passing) | Verified |
