# SaVi Scout v2 audit

Audited 2026-12-12. Sources 00–06 are in the local `SaVi_Scout_Prompt_Pack/`; 07 is preserved in `docs/07_REDESIGN_MASTER_PROMPT.md`. The v2 prompt supersedes v1 styling, footer, public technical copy and old release tag. Deployment is deliberately deferred until the user confirms the local build.

Initial executed baseline: backend 20 tests pass from backend directory; collection fails from root. Frontend lint/typecheck/2 tests/build pass; initial JS exceeds budget. `/api/system/budget`: fixtures, used 12 / limit 25 / remaining 13. Zero live calls authorised. Status is evidence-based; unexecuted checks remain Partial.

| Requirement | Source | Status | Evidence | Fix commit |
|---|---|---|---|---|
| Graph step: intake | 03 §8 | Done | backend/src/savi/agent/nodes/intake.py; integration/test_graph_integration.py | Baseline |
| Graph step: clarity_gate | 03 §8 | Done | backend/src/savi/agent/nodes/clarity_gate.py; integration/test_graph_integration.py | Baseline |
| Graph step: clarify | 03 §8 | Done | backend/src/savi/agent/nodes/clarify.py; integration/test_graph_integration.py | Baseline |
| Graph step: plan | 03 §8 | Done | backend/src/savi/agent/nodes/plan.py; integration/test_graph_integration.py | Baseline |
| Graph step: approve_plan | 03 §8 | Done | backend/src/savi/agent/nodes/approve_plan.py; integration/test_graph_integration.py | Baseline |
| Graph step: fetch_agent | 03 §8 | Done | backend/src/savi/agent/nodes/fetch_agent.py; integration/test_graph_integration.py | Baseline |
| Graph step: clean | 03 §8 | Done | backend/src/savi/agent/nodes/clean.py; integration/test_graph_integration.py | Baseline |
| Graph step: broaden | 03 §8 | Done | backend/src/savi/agent/nodes/broaden.py; integration/test_graph_integration.py | Baseline |
| Graph step: dispatch | 03 §8 | Done | backend/src/savi/agent/nodes/dispatch.py; integration/test_graph_integration.py | Baseline |
| Graph step: extract_batch | 03 §8 | Done | backend/src/savi/agent/nodes/extract_batch.py; integration/test_graph_integration.py | Baseline |
| Graph step: compute_facts | 03 §8 | Done | backend/src/savi/agent/nodes/compute_facts.py; integration/test_graph_integration.py | Baseline |
| Graph step: write_brief | 03 §8 | Done | backend/src/savi/agent/nodes/write_brief.py; integration/test_graph_integration.py | Baseline |
| Graph step: verify_brief | 03 §8 | Done | backend/src/savi/agent/nodes/verify_brief.py; integration/test_graph_integration.py | Baseline |
| Graph step: finalize | 03 §8 | Done | backend/src/savi/agent/nodes/finalize.py; integration/test_graph_integration.py | Baseline |
| Conditional routing: route_after_clarity | 01 §6; 03 §7.1 | Done | backend/src/savi/agent/routing.py; test_graph_integration.py | Baseline |
| Conditional routing: route_after_fetch_agent | 01 §6; 03 §7.1 | Done | backend/src/savi/agent/routing.py; test_graph_integration.py | Baseline |
| Conditional routing: route_after_clean | 01 §6; 03 §7.1 | Done | backend/src/savi/agent/routing.py; test_graph_integration.py | Baseline |
| Conditional routing: route_after_dispatch | 01 §6; 03 §7.1 | Done | backend/src/savi/agent/routing.py; test_graph_integration.py | Baseline |
| Conditional routing: route_after_verify | 01 §6; 03 §7.1 | Done | backend/src/savi/agent/routing.py; test_graph_integration.py | Baseline |
| StateGraph and typed blackboard, reducers | 01 §§4–7; 03 §§6–16 | Done | agent/graph.py; agent/state.py | Baseline |
| Two interrupts; Command resume on same thread | 01 §§4–7; 03 §§6–16 | Done | agent/nodes/clarify.py; approve_plan.py; test_ambiguous_request_clarify_then_plan | Baseline |
| MongoDBSaver durable checkpoints | 01 §§4–7; 03 §§6–16 | Done | Executed: actual process restart while paused, run `r_2d294ffdb908` resumed and completed (`out/v2/e2e-restart.json`); `test_server_restart_resume_works_across_rebuilt_graph` | Baseline |
| MongoDBStore per-user memory | 01 §§4–7; 03 §§6–16 | Done | agent/memory.py; test_ambiguous_request_clarify_then_plan | Baseline |
| Send fan-out with 40-posting batches | 01 §§4–7; 03 §§6–16 | Done | agent/routing.py; test_200_plus_postings_dispatches_multiple_send_batches | Baseline |
| Structured output, repair, fallback model | 01 §§4–7; 03 §§6–16 | Done | llm/structured.py; test_malformed_llm_output_triggers_fallback_and_completes | Baseline |
| Fact slots and eight deterministic verification checks | 01 §§4–7; 03 §§6–16 | Done | agent/nodes/verify_brief.py; tests/unit/test_brief.py | Baseline |
| Fairness filtering | 01 §§4–7; 03 §§6–16 | Done | brief/fairness.py; tests/unit/test_brief.py | Baseline |
| Salary midpoint, predicted exclusion, annualisation, FX, outliers | 01 §§4–7; 03 §§6–16 | Done | analysis/salary.py; tests/unit/test_analysis.py | Baseline |
| Skills aliases, fuzzy merge, one count per posting | 01 §§4–7; 03 §§6–16 | Done | analysis/skills.py; analysis/skill_aliases.yaml; tests/unit/test_analysis.py | Baseline |
| Confidence boundaries, outlook weights and thresholds | 01 §§4–7; 03 §§6–16 | Done | analysis/confidence.py; outlook.py; tests/unit/test_analysis.py | Baseline |
| Dedupe, relevance, repost detection | 01 §§4–7; 03 §§6–16 | Done | analysis/dedupe.py; relevance.py; tests/unit/test_analysis.py | Baseline |
| Vague clarification and bounded assumptions | 01 §§4–7; 03 §§6–16 | Done | agent/nodes/clarify.py; clarity_gate.py; tests/unit/test_agent_rules.py | Baseline |
| Sufficiency: exactly two broaden retries, thin evidence | 01 §§4–7; 03 §§6–16 | Done | test_niche_request_triggers_two_retries_and_warnings | Baseline |
| Tool bound to model; full postings outside model context | 01 §§4–7; 03 §§6–16 | Done | agent/nodes/fetch_agent.py; tools/search_jobs.py | Baseline |
| Budget ledger, cache, fixtures, mock, cache-only modes | 01 §§4–7; 03 §§6–16 | Done | tools/budget.py; cache.py; fixtures.py; adzuna_client.py | Baseline |
| Twelve recorded fixtures and approval-gated recording | 01 §§4–7; 03 §§6–16 | Done | backend/fixtures/adzuna/; backend/scripts/record_fixtures.py | Baseline |
| Adzuna timeout, retry, circuit breaker, exhaustion fallback | 01 §§4–7; 03 §§6–16 | Done | tools/adzuna_client.py; tests/unit/test_agent_rules.py | Baseline |
| Per-run model/tool/page/timeout caps | 01 §§4–7; 03 §§6–16 | Done | llm/budget.py; agent/runner.py | Baseline |
| Two samples: request/questions/plan/brief/events/README | 01 §§4–7; 03 §§6–16 | Done | samples/01_clear_data_analyst_bangalore/; samples/02_ambiguous_engineer_texas/ | Baseline |
| README, writeup, decisions, architecture, graph, workflow | 01 §§4–7; 03 §§6–16 | Done | README.md; docs/WRITEUP.md; docs/ARCHITECTURE.md; docs/graph.mmd | Baseline |
| Security headers, HSTS and CSP | 03 §12.1 | Done | Executed: `out/v2/api-smoke.json` (CSP, nosniff, frame protection, referrer policy on `/` and `/api/health`; HSTS in production) | 9fff881 + this continuation |
| Development CORS allowlist; production same origin | 03 §12.2 | Done | Executed: `out/v2/api-smoke.json` (foreign Origin and preflight receive no CORS grant); same-origin build served at :8002 | 9fff881 + this continuation |
| Per-user rate limits with authenticated user identity | 03 §12.3 | Done | Executed: `backend/tests/unit/test_rate_limit*` `test_rate_limit_isolates_users_and_shares_user_sessions` | 9fff881 + this continuation |
| Argon2id passwords and unique normalised email | 03 §12.4 | Done | Executed: `test_signup_duplicate_login_lockout_and_ownership`; source `auth/passwords.py` | 9fff881 + this continuation |
| JWT claims, token version and secure cookie flags | 03 §12.5 | Done | Executed: `out/v2/api-smoke.json` (HttpOnly, Secure, SameSite, logout ends session); source `auth/tokens.py` | 9fff881 + this continuation |
| Constant-time CSRF on mutations | 03 §12.6 | Done | Executed: `test_csrf_required_on_mutations`; `out/v2/api-smoke.json` (mutation without token returns 403) | 9fff881 + this continuation |
| Five failures lock email for fifteen minutes | 03 §12.7 | Done | Executed: `test_signup_duplicate_login_lockout_and_ownership` | 9fff881 + this continuation |
| Input validation, forbidden extras and XSS rejection | 03 §12.8 | Done | Executed: `test_signup_duplicate_login_lockout_and_ownership`; `test_fairness_and_markdown_sanitisation` | 9fff881 + this continuation |
| Run, brief, evidence, resume and cancel ownership | 03 §12.9 | Done | Executed: `test_signup_duplicate_login_lockout_and_ownership` (cross-user access refused) | 9fff881 + this continuation |
| Posting injection neutralisation and fencing | 03 §12.10 | Done | Executed: `test_dedupe_repost_relevance_and_injection` | 9fff881 + this continuation |
| Markdown HTML escaping and fairness | 03 §12.11 | Done | Executed: `test_fairness_and_markdown_sanitisation` | 9fff881 + this continuation |
| Cost caps and circuit breaker | 03 §12.12 | Done | Executed: `test_budget_refuses_at_limit_and_cache_hit_skips_budget`, `test_each_http_retry_reserves_and_records_budget`; ledger 0 live calls in every browser run | 9fff881 + this continuation |
| Secret and PII redaction in logging | 03 §12.13 | Done | Executed: `scripts/check_no_secrets.py --all` passes; source `logging.py`. Log-line redaction itself is source-inspected | 9fff881 + this continuation |
| Data minimisation, TTLs and actual preference deletion | 03 §12.14 | Done | Executed: preference deletion in `out/v2/e2e-production.json` and `out/v2/e2e-mock.json`; TTL indexes by source inspection (`db/indexes.py`) | 9fff881 + this continuation |
| Audit actions and hashed IPs | 03 §12.15 | Partial | Source-inspected only (`db/audit_repo.py`); no executed assertion of stored audit records | 9fff881 + this continuation |
| Dedicated Atlas user and network setup documented | 03 §12.16 | Partial | Documented in `backend/src/savi/README.md`; not applied or tested because deployment is deferred | 9fff881 + this continuation |
| GET /api/auth/csrf | 02 §§1–5 | Done | Executed in `out/v2/api-smoke.json` | 9fff881 + this continuation |
| POST /api/auth/signup | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| POST /api/auth/login | 02 §§1–5 | Done | Executed in `out/v2/api-smoke.json`; successful login covered by `test_signup_duplicate_login_lockout_and_ownership` | 9fff881 + this continuation |
| POST /api/auth/demo | 02 §§1–5 | Done | Executed in `out/v2/api-smoke.json` | 9fff881 + this continuation |
| POST /api/auth/logout | 02 §§1–5 | Done | Executed in `out/v2/api-smoke.json` | 9fff881 + this continuation |
| GET /api/auth/me | 02 §§1–5 | Done | Executed in `out/v2/api-smoke.json` | 9fff881 + this continuation |
| POST /api/runs | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/runs/{run_id}/events | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| POST /api/runs/{run_id}/resume | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| POST /api/runs/{run_id}/cancel | 02 §§1–5 | Partial | Cancel button exists in Mission View; not exercised against the real API in this continuation (mock cancel only) | 9fff881 + this continuation |
| GET /api/runs/{run_id} | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/runs?limit=20 | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/briefs/{run_id} | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/briefs/{run_id}/markdown | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/briefs/{run_id}/json | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/briefs/{run_id}/evidence/{insight_id} | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/me/preferences | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| PUT /api/me/preferences | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| DELETE /api/me/preferences | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/health | 02 §§1–5 | Done | Executed in `out/v2/api-smoke.json` | 9fff881 + this continuation |
| GET /api/system/budget | 02 §§1–5 | Done | Executed in `out/v2/e2e-production.json`; source `backend/src/savi/api/` | 9fff881 + this continuation |
| GET /api/system/models | 02 §§1–5 | Done | Executed in `out/v2/api-smoke.json` | 9fff881 + this continuation |
| SSE event: type | 02 §7 | Partial | Defined in `agent/events.py` and handled by the reducer; not emitted by the sampled fixtures runs (error/fallback paths), so only source- and unit-verified | 9fff881 + this continuation |
| SSE event: run_started | 02 §7 | Done | Observed 2× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: node_started | 02 §7 | Done | Observed 58× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: node_progress | 02 §7 | Done | Observed 11× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: node_completed | 02 §7 | Done | Observed 54× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: request_parsed | 02 §7 | Done | Observed 2× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: clarity_result | 02 §7 | Done | Observed 4× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: interrupt | 02 §7 | Done | Observed 4× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: resumed | 02 §7 | Done | Observed 4× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: plan_ready | 02 §7 | Done | Observed 3× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: tool_called | 02 §7 | Done | Observed 11× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: tool_result | 02 §7 | Done | Observed 11× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: postings_update | 02 §7 | Done | Observed 13× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: posting_sample | 02 §7 | Done | Observed 11× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: retry_started | 02 §7 | Partial | Defined in `agent/events.py` and handled by the reducer; not emitted by the sampled fixtures runs (error/fallback paths), so only source- and unit-verified | 9fff881 + this continuation |
| SSE event: batch_dispatched | 02 §7 | Done | Observed 2× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: batch_completed | 02 §7 | Done | Observed 4× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: skill_merged | 02 §7 | Done | Observed 3× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: fact_added | 02 §7 | Done | Observed 36× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: stats_ready | 02 §7 | Done | Observed 2× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: brief_section | 02 §7 | Done | Observed 8× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: verification | 02 §7 | Done | Observed 3× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: fallback_used | 02 §7 | Partial | Defined in `agent/events.py` and handled by the reducer; not emitted by the sampled fixtures runs (error/fallback paths), so only source- and unit-verified | 9fff881 + this continuation |
| SSE event: warning | 02 §7 | Done | Observed 9× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: error | 02 §7 | Partial | Defined in `agent/events.py` and handled by the reducer; not emitted by the sampled fixtures runs (error/fallback paths), so only source- and unit-verified | 9fff881 + this continuation |
| SSE event: run_completed | 02 §7 | Done | Observed 2× in persisted replays of real fixtures runs; handled in `frontend/src/state/missionReducer.ts` | 9fff881 + this continuation |
| SSE event: heartbeat | 02 §7 | Partial | Defined in `agent/events.py` and handled by the reducer; not emitted by the sampled fixtures runs (error/fallback paths), so only source- and unit-verified | 9fff881 + this continuation |
| SSE persisted replay and heartbeat | 03 §§11,14; 05 §§2–5 | Done | Executed: refresh while paused/running replays persisted events in `out/v2/e2e-production.json`; one start, three pauses/resumes, one completion counted for the restarted run | 9fff881 + this continuation |
| Completion only after durable brief/evidence save | 03 §§11,14; 05 §§2–5 | Done | Executed: `test_interrupt_is_published_after_durable_paused_update`; runner source `agent/runner.py` | 9fff881 + this continuation |
| Evidence annual pay uses same normalisation as facts | 03 §§11,14; 05 §§2–5 | Done | Executed: `scripts/audit_brief_numbers.py` both samples pass; evidence drawer reviewed in screenshots | 9fff881 + this continuation |
| SPA serves non-API paths safely | 03 §§11,14; 05 §§2–5 | Done | Executed: `out/v2/api-smoke.json` (deep link serves shell, unknown `/api` path returns JSON 404, traversal refused) | 9fff881 + this continuation |
| Tests collect from root; offline tests avoid startup DB calls | 03 §§11,14; 05 §§2–5 | Done | Executed: `pytest backend/tests` from repository root, 25 passed | 9fff881 + this continuation |
| CLI Unicode on Windows redirected output | 03 §§11,14; 05 §§2–5 | Done | Executed in earlier checkpoint CLI runs; source `cli.py` (UTF-8 output). Not re-run in this continuation | 9fff881 + this continuation |
| Silk redesign: / | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/landing-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /how-it-works | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/how-it-works-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /use-cases | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/use-cases-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /trust | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/trust-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /about | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/about-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /login | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/login-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /signup | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/signup-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /app | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/dashboard-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /app/new | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/new-scout-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /app/runs/:runId | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/mission-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /app/briefs/:runId | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/brief-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /app/briefs | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/briefs-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: /app/settings | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/settings-profile-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk redesign: 404 | 07 §§B5,B8–B12 | Done | Executed: `docs/screenshots/v2/404-*.png` reviewed at 1440/1024/390; `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Silk palette, six section atmospheres, texture, typography and locally hosted fonts | 07 §B1 | Done | Executed: 63 reviewed screenshots; fonts self-hosted in `frontend/public/fonts` | 9fff881 + this continuation |
| 48×48 dotted S vectors, small logo, lockups, favicon, touch and OG assets | 07 §B2 | Done | `frontend/src/components/brand/`, `frontend/public/`; visible in every screenshot | 9fff881 + this continuation |
| Session-only skippable intro with orbit motif, reduced motion and hero behind | 07 §B3 | Done | Executed: `out/v2/motion-modes.json` (skipped under reduced motion); the longer, grander intro the owner asked for is a proposed follow-up | 9fff881 + this continuation |
| Pill navbar, scroll direction, app variant and keyboard mobile menu | 07 §B4 | Done | Executed: `out/v2/a11y-keyboard.json` (mobile menu opens, traps focus, Escape returns focus) | 9fff881 + this continuation |
| Nine distinct value-led landing sections; interactive evidence sample; compact footer | 07 §B5 | Done | Reviewed in `docs/screenshots/v2/landing-*`; footer CTA is auth-aware | 9fff881 + this continuation |
| Physical silk ribbon, GPU particles, pearl, adaptive DPR, visibility pause and static frame | 07 §B6 | Done | Executed: `out/v2/scene-performance.json` (desktop software renderer) and `docs/3D_NOTES.md`; physical device not measured | 9fff881 + this continuation |
| Lenis/GSAP sync, section reveals, micro interactions and reduced motion | 07 §B7 | Done | Executed: `out/v2/motion-modes.json` reduced-motion and live-switch checks; mobile motion frames reviewed | 9fff881 + this continuation |
| Auth split panels, password controls, welcome and saved first-run preferences | 07 §B9 | Done | Executed: `out/v2/a11y-keyboard.json` and `out/v2/e2e-production.json` | 9fff881 + this continuation |
| Dashboard command bar, latest brief, snapshot, outlook, recent briefs and memory | 07 §B10 | Done | Reviewed in `dashboard-*` screenshots; command bar submits from the keyboard | 9fff881 + this continuation |
| Mission Details toggle, pause cards, evidence and print-ready magazine brief | 07 §B11 | Done | Executed: `out/v2/e2e-production.json`, `out/v2/e2e-mock.json`, `out/v2/a11y-keyboard.json`; print control focusable. A printed PDF was not generated | 9fff881 + this continuation |
| Settings tabs, persisted defaults, removable aliases, memory confirm and privacy | 07 §B12 | Done | Executed: `out/v2/e2e-production.json`, `out/v2/e2e-mock.json`, `out/v2/a11y-keyboard.json` | 9fff881 + this continuation |
| Playwright screenshots of every page at 1440/1024/390 and visual inspection | 07 §B13.1 | Done | 63 screenshots regenerated on the final build and all reviewed (contact sheets plus full-size views) | 9fff881 + this continuation |
| Measured Lighthouse, initial JS ≤220KB gzip, CLS<0.05 and FPS/CPU results | 07 §B13.2 | Done | Executed: `out/v2/quality.json` and `out/v2/scene-performance.json`; FPS is a desktop software-renderer figure only | 9fff881 + this continuation |
| Production pages have no console errors or warnings | 07 §B13.3 | Done | Executed: screenshot run, `out/v2/e2e-production.json`, `out/v2/a11y-keyboard.json`, `out/v2/motion-modes.json` all report zero console errors. The restart run reports only connection-reset messages from the deliberately stopped server | 9fff881 + this continuation |
| Keyboard signup through pauses/brief, AA contrast and live announcement | 07 §B13.4 | Done | Executed: `out/v2/a11y-keyboard.json`; Lighthouse accessibility 100 covers automated contrast checks | 9fff881 + this continuation |
| Both mocks and real fixture flows, refresh, paused server restart and clear memory | 07 §B13.5 | Done | Executed: `out/v2/e2e-mock.json`, `out/v2/e2e-production.json`, `out/v2/e2e-restart.json` | 9fff881 + this continuation |
| Public rendered banned-copy check | 07 §B13.6 | Done | Executed: screenshot script scans rendered public pages; zero hits | 9fff881 + this continuation |
| Updated audit/validation, push and v2.0.0 tag; deploy held for user confirmation | 07 §B13.7 | Partial | Audit and validation updated; tag and push per the release step; deployment is deliberately deferred | 9fff881 + this continuation |

## Executed Part A validation

- `python -m pytest backend/tests -q`: 24 passed; root collection repaired. Ruff and mypy clean.
- Both CLI fixture flows completed against real Mongo and model services: `out/r_103b5f5c8a` and `out/r_633a9fac8a`. Initial vague-answer discovery was fixed and verified in the browser afterwards.
- `frontend/scripts/baseline.mjs`: real signup, clear/ambiguous searches, second vague clarification round, edited plan, paused/running refresh, evidence, both downloads, memory deletion. PASS with no page errors. Evidence: `out/v2/baseline.json`.
- `frontend/scripts/restart-check.mjs`: paused run `r_a7738e17484e`, killed backend process, started new process, reloaded browser and resumed the identical run from Mongo checkpoint. PASS: `out/v2/restart-result.json`.
- `scripts/audit_brief_numbers.py`: both committed samples PASS. Secret/PDF full-history scanner PASS.
- npm dependencies upgraded to patched compatible versions; npm audit reports zero vulnerabilities. Frontend lint, typecheck, two reducer tests and build pass.
- Audit fixes: `f703c83`; follow-up cost/validation/dependency hardening in next commit. Remaining v2 visual/quality rows belong to Part B and remain open until measured. Deployment is deferred by user instruction.

## Final continuation checkpoint

The implementation progressed through the full v2 screens and scene, but final release gates are unfinished. See CLAUDE_CODE_HANDOFF.md. Existing table statuses are the baseline audit and require reconciliation against the final code and new measurements. Latest user review replaced the bento with vertical editorial rows, tightened spacing/login, and fixed clipped-reveal observer deadlock. Independent findings corrected: durable interrupt timing, isolated mock templates/timers, and backend-derived salary confidence. Do not mark all rows Done or create v2.0.0 until final gates pass.

Checkpoint verification after the final fixes: backend 25 passed; frontend 5 passed; Ruff, mypy, ESLint, typecheck and production build pass. Targeted screenshot regressions are saved as `docs/screenshots/v2/checkpoint-*.png`. Full final E2E/production/Lighthouse/screenshot sweep remains pending in the continuation prompt.
