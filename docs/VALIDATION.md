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

## v2 local validation, 2026-12-12 (final run: production build served by FastAPI on one origin, fixtures mode)

Environment: Windows host, headless Chrome, `APP_ENV=production`, `ADZUNA_MODE=fixtures`, `http://localhost:8002`. Live Adzuna calls used: **0** (budget 0/25 before and after every run). Evidence files are in the git-ignored `out/v2/`.

| Gate | Result |
| --- | --- |
| Backend pytest, ruff, mypy | 25 passed; clean; clean with `--ignore-missing-imports` (the venv lacks the `types-PyYAML` stub, so plain `mypy src` reports 1 missing-stub error in `analysis/skills.py`; no code issue) |
| Frontend lint, typecheck, vitest, build | clean; clean; 7 passed; built |
| Secret/PDF scan, brief-number audit | passed; both samples passed |
| API smoke (`scripts/api_smoke.py`) | 32/32 |
| Production e2e | passed (signup, onboarding, both clarification flows, edited plan, paused/running refresh, evidence drawer, downloads, memory removal/clearing) |
| Actual paused-server restart (`out/v2/e2e-restart.json`) | passed on the real backend; same run id resumed to completion. Console noise was only connection-reset messages from the deliberately stopped server. |
| Mock-mode e2e (`e2e-mock.mjs`) | passed, including refresh while paused and while running |
| Keyboard-only pass (`a11y-keyboard.mjs`) | 34 passed, 0 failed, 0 console issues |
| No-WebGL and reduced-motion, including live switch (`motion-modes.mjs`) | 24 passed, 0 failed |
| Screenshots (63: 21 pages at 1440/1024/390) | 0 console errors, 0 horizontal overflow, 0 banned public copy; reviewed by eye |
| Lighthouse desktop `/` | Performance 99, Accessibility 100, Best Practices 96, CLS 0.032, LCP 0.93 s |
| Initial landing JS excluding lazy 3D | 208.7 KB gzip (limit 220 KB). The 3D chunk (`SilkRibbon`) is no longer preloaded. |
| Scene (headless Chrome, software renderer) | 129 fps, p95 6.2 ms; 163 fps raf under throttle; no long tasks. Software-renderer figures, not a physical-device measurement. |

Changes in this pass: plain full-page brand intro followed by an animated landing; broader scroll motion (kickers, paragraphs, bars, numbers, chips, footer) and CSS entrance motion inside the app; keyboard fixes (Escape handling, `aria-pressed` chips, focus rings); auth-aware footer link; a scrollable use-cases track with controls; the mock-mode duplicate-interrupt replay fix with a regression test; and a fix for landing kickers being left at partial opacity (they were matched by two tweens at once).

Not measured: performance on a physical Android phone (Partial). Deployment is not authorised and has not been attempted.
