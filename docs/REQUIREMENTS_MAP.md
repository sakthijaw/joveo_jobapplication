# SaVi Scout: Requirements Map

One row per requirement. Code links point at the lines that implement it, tests are in `backend/tests/` unless noted, and evidence is a sample, diagram or screenshot you can open. The README checklist uses the same rows.

| Requirement | Implementation | Tests | Evidence | Notes |
|---|---|---|---|---|
| Single `StateGraph` with typed state | [`graph.py#L63`](../backend/src/savi/agent/graph.py#L63), [`state.py#L123`](../backend/src/savi/agent/state.py#L123) | `test_graph_integration.py` (all six) | D2, [STATE.md](STATE.md) |  |
| `interrupt()` pause with `Command(resume=...)` and a checkpointer | [`clarify.py#L95`](../backend/src/savi/agent/nodes/clarify.py#L95), [`approve_plan.py#L37`](../backend/src/savi/agent/nodes/approve_plan.py#L37), [`runner.py#L135`](../backend/src/savi/agent/runner.py#L135), [`graph.py#L40`](../backend/src/savi/agent/graph.py#L40) | `test_ambiguous_request_clarify_then_plan`, `test_server_restart_resume_works_across_rebuilt_graph`, `test_interrupt_is_published_after_durable_paused_update` | Sample 02; D3 |  |
| Conditional routing: clarify or skip | [`routing.py#L13`](../backend/src/savi/agent/routing.py#L13) | `test_clarity_gate_ambiguous_vs_clear`, `test_clear_request_only_plan_interrupt` | Samples 01 and 02 |  |
| Retry and broaden at most twice | [`routing.py#L34`](../backend/src/savi/agent/routing.py#L34), [`broaden.py`](../backend/src/savi/agent/nodes/broaden.py) | `test_niche_request_triggers_two_retries_and_warnings` | D6 | No committed niche sample; covered by the integration test only |
| Jobs API as a `@tool` bound to the model | [`search_jobs.py#L64`](../backend/src/savi/tools/search_jobs.py#L64), [`fetch_agent.py#L69`](../backend/src/savi/agent/nodes/fetch_agent.py#L69) | `test_tool_args_validation` | Sample events (`tool_called`) |  |
| Parallel batches with `Send` | [`routing.py#L44`](../backend/src/savi/agent/routing.py#L44), [`extract_batch.py`](../backend/src/savi/agent/nodes/extract_batch.py) | `test_200_plus_postings_dispatches_multiple_send_batches` | D2 | No committed 200+ sample |
| Structured brief as JSON and Markdown | [`schemas.py`](../backend/src/savi/brief/schemas.py), [`render_markdown.py`](../backend/src/savi/brief/render_markdown.py) | `test_factslots_render_and_stray_digits` | `samples/*/brief.json`, `brief.md` |  |
| Every number traces to postings; verifier | [`verify_brief.py#L20`](../backend/src/savi/agent/nodes/verify_brief.py#L20), [`compute_facts.py`](../backend/src/savi/agent/nodes/compute_facts.py) | `test_verifier_passes_valid_and_catches_each_failure` | `python scripts/audit_brief_numbers.py` passes for both samples; D5 |  |
| Clarifying questions recorded | `questions.json` per sample, `qa_log` in state | `test_ambiguous_request_clarify_then_plan`, `test_vague_answer_does_not_mark_role_resolved` | `samples/02_*/questions.json` | The committed sample 02 uses clear answers; vague-answer handling is covered by the clarity tests and the second-round rule |
| Rate limits and 429 handling | [`adzuna_client.py`](../backend/src/savi/tools/adzuna_client.py), [`budget.py#L47`](../backend/src/savi/tools/budget.py#L47) | `test_adzuna_429_retries_and_timeout_falls_back_gracefully`, `test_budget_refuses_at_limit_and_cache_hit_skips_budget` | D6 |  |
| Fallback model for malformed output | [`structured.py`](../backend/src/savi/llm/structured.py), [`write_brief.py#L23`](../backend/src/savi/agent/nodes/write_brief.py#L23) | `test_malformed_llm_output_triggers_fallback_and_completes` | D5 |  |
| Salary normalisation and fairness | [`salary.py`](../backend/src/savi/analysis/salary.py), [`fairness.py#L16`](../backend/src/savi/brief/fairness.py#L16) | `test_salary_midpoint_predicted_period_and_outliers`, `test_fairness_and_markdown_sanitisation` | Run notes in each brief |  |
| Auth, CSRF and ownership | [`security.py`](../backend/src/savi/api/security.py), [`routes_runs.py`](../backend/src/savi/api/routes_runs.py) | `test_csrf_required_on_mutations`, `test_signup_duplicate_login_lockout_and_ownership` | [SECURITY.md](SECURITY.md) |  |
| Stretch: long-term memory with the LangGraph Store | [`graph.py#L58`](../backend/src/savi/agent/graph.py#L58), [`memory.py`](../backend/src/savi/agent/memory.py), [`routes_prefs.py`](../backend/src/savi/api/routes_prefs.py) | `test_v2_regressions.py` (preference contract) | Settings page in the app |  |
| Web UI handling pauses and refresh | [`QuestionCard.tsx`](../frontend/src/components/mission/QuestionCard.tsx), [`PlanApprovalCard.tsx`](../frontend/src/components/mission/PlanApprovalCard.tsx) | `missionReducer.test.ts`, `handlers.test.ts`, `frontend/scripts/e2e.mjs` | [`docs/screenshots/v2/`](screenshots/v2/) |  |
| Live deployed app | [`render.yaml`](../render.yaml) | none | `<RENDER_URL>` | Not deployed yet; deployment awaits approval |

## Test totals

Backend: 27 tests (`cd backend && python -m pytest -q`). Frontend: 7 vitest tests. Browser end-to-end scripts are described in the root README. Line anchors were taken from the code at the time of writing; if they drift, search the named function.
