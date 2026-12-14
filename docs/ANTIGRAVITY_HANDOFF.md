# Antigravity continuation prompt — SaVi Scout v2

Use this prompt with the existing repository. Continue the work already implemented; do not rebuild the application or discard its working-tree changes.

**This is a continuation checkpoint, not a completed v2 release.** The primary agent is securing passing implementation checks and handing off the remaining browser/visual/performance validation because of the user's remaining usage allowance. Do not describe the full local release or `v2.0.0` tag as complete without checking fresh evidence.

## Latest checkpoint update

The primary agent corrected all four independent findings: canonical interrupts are emitted after the durable pause; mock templates are deep-cloned; fresh-state restore timers no longer duplicate; salary confidence comes from cited facts. New regression checks passed. Final checkpoint: backend 25 tests, frontend 5 tests, Ruff, mypy, ESLint, typecheck and build pass. The user’s bento was replaced with vertical editorial rows; clipped reveals observe an unclipped parent. Login overflow is 0px at three checked sizes. Full final browser/production/Lighthouse/screenshot gates remain pending. The complete updated continuation prompt, with original v2 specification appended, is `docs/CLAUDE_CODE_HANDOFF.md`; prefer it if any wording below is stale.

## Objective and authority

Implement and validate the complete local v2 experience specified in `docs/07_REDESIGN_MASTER_PROMPT.md`. The original prompts 00–06 are in the local ignored `SaVi_Scout_Prompt_Pack/` directory. The user explicitly requested autonomous normal decisions, recorded in `frontend/DECISIONS.md` and `docs/DECISIONS.md`.

Repository: `C:\Projects Vijay\Sakthi intern`

Remote: `https://github.com/sakthijaw/joveo_jobapplication.git`

Branch at this handoff: `main`. Inspect `git status --short` and `git log -5 --oneline` before changing anything. Several v2 implementation and validation changes may still be uncommitted when this prompt is read.

**Deployment is not authorised yet.** Finish the local run and present it to the user. Only after the user explicitly confirms that the local run looks good may you perform Step 4 from the original request: one Render web service from `render.yaml`, Atlas setup guidance, and a post-deploy smoke test with at most one live posting call. Do not create or deploy a service automatically.

**Use zero live Adzuna calls during all local work.** Set `ADZUNA_MODE=fixtures` on every local backend process, and `--mode fixtures` for CLI runs. Check `/api/system/budget` before validation. The original configured ledger initially reported 12 used / 25 total / 13 remaining. The isolated `savi_scout_v2_validation` database has its own ledger; do not confuse the two. Recheck actual counters and inspect each generated brief's `run_notes.api_calls.live`.

Never print or commit `.env`, keys, cookies, storage-state files, or PDFs. Local browser state and downloaded validation artifacts belong under ignored `out/v2/`. The application can use the existing local `.env` without exposing it.

## Latest user design corrections

- Keep the experience premium, silky, sculptural and specific to SaVi's purpose. Scattered postings should visually become checked evidence and a clear hiring insight.
- Reduce excessive whitespace between landing sections.
- Keep the important first-screen hero copy, query and actions visible without scrolling at normal laptop/phone sizes. The entire landing page still has sections below the hero.
- Login should fit the viewport without ordinary vertical scrolling. Verify short laptop and phone viewports, not only a tall desktop screenshot.
- The product preview/bento had a missing or blank area in user review. The primary agent is refining it into a denser editorial composition; inspect the current implementation before modifying it again.
- Reuse the existing transparent artwork. Additional image-generation calls are unnecessary.
- Finish the work and run the checks before the final handoff; do not merely propose a plan or label unfinished checks as passed.

Suggested viewport checks: 1440×900, 1366×768, 1024×768, 390×844, and 390×667. For login, compare document scroll height with viewport height and confirm every form control remains usable. For the landing hero, inspect its first-screen content rather than expecting the whole multi-section page to have no scroll.

## Completed implementation to preserve

Pushed audit fix commits include `f703c83` and `4aee811`. The Silk public/authentication feature set was pushed as `648843a`. Later app-screen, scene and validation changes may be in the working tree or newer commits.

Implemented backend changes include:

- Test collection from repository root, UTF-8 Windows CLI output, and clean Python lint/type checks.
- Signed user-subject rate limiting instead of a shared JWT prefix.
- Durable brief/evidence persistence before `run_completed` is published.
- Evidence salary annualisation, predicted-pay exclusion and currency handling aligned with fact computation.
- Vague clarification answers retain ambiguity and trigger the bounded second round.
- Each actual HTTP retry reserves/records its posting budget slot. Shared model-call accounting includes parallel workers and survives API pauses.
- Preferences support persisted seniority/work-mode defaults and explicit alias-map replacement for removing a memory chip.
- Anonymous-safe `/api/auth/session`, while protected `/api/auth/me` retains its original 401 contract.
- Final rendered `MarketBrief` has Pydantic validation. Optional `charts` preserve Python-computed salary histogram, employer counts and recency buckets.
- Production SPA fallback preserves API 404s and guards file paths.
- Patched frontend dependencies; the primary agent previously observed zero npm audit vulnerabilities.
- `backend/uv.lock` and `backend/requirements.lock` support reproducible installation. A clean pip-based installation was exercised in ignored `out/v2/locked-env` because this host blocked uv's launcher-resource update.

Implemented frontend changes include:

- Silk palette, local Cabinet Grotesk/Satoshi/Gambetta/Geist Mono fonts, compact floating footer and persistent pill navigation.
- Precise dotted S vector on a 48×48 grid, five-dot small mark, exported favicon/touch/OG assets. Raster concept sketches are references only. Orbit/spark is a loading/intro motif.
- Skippable session intro, welcome moment, signup onboarding and real saved preferences.
- Outcome-led public landing, How it works, Use cases, Trust/privacy, About, Terms and 404 pages. `/security` redirects to `/trust`; `/app/history` redirects to `/app/briefs`.
- Explicitly illustrative interactive marketing sample. Actual application briefs remain derived from checked postings.
- Dashboard, command-style new scout, filtered/paginated brief collection, five settings panels and memory confirmation dialog.
- Mission rail, stage scenes, source board, Details-only model/event information, SSE replay and snapshot hydration that does not consume a sequence number.
- Focus-trapped question/plan cards, evidence drawer and memory confirmation; HTTP(S)-only external evidence links.
- Magazine-style brief, source drawers, actual chart data, working JSON/Markdown downloads in real/mock mode, and A4 print styling.
- Mock state persistence for refresh, with a separate mock-only localStorage key. Real session tokens remain in HttpOnly cookies.
- Lazy physical silk ribbon, shader particles, mint pearl, adaptive quality/DPR, off-screen/tab pause, reduced-motion fallback and a static frame exported from the live scene.

Main files: `frontend/src/components/landing/Marketing.tsx`, `frontend/src/pages/PublicPages.tsx`, `frontend/src/styles/{silk,product,responsive}.css`, `frontend/src/components/three/{HeroScene,SilkRibbon}.tsx`, `frontend/src/pages/{AuthPage,Onboarding,Dashboard,NewScout,Mission,Brief,History,Settings}.tsx`.

Artwork: `frontend/public/images/silk-sculpture.png` is the generated transparent editorial art plate. `silk-scene-frame.png` and `.webp` are the matching live-scene frame. Prompt/provenance belongs in `docs/3D_NOTES.md`. Do not replace the vector logo with either raster asset.

## Executed checks versus final checks

Before the latest density refinements, the primary agent ran 24 backend tests, clean Ruff/mypy, frontend lint/typecheck/build and three reducer tests successfully. The clean locked Python environment also passed the backend suite. Independent review reran the three reducer tests and six auth/audit-regression tests successfully on 2026-12-12.

Earlier real browser baseline runs passed signup, both fixture searches, a vague clarification answer followed by round two, plan editing, paused/running refresh, source drawer, JSON/Markdown downloads, memory clearing, and an actual process restart while paused. Those baseline artifacts are under `out/v2/`; they are not a substitute for rerunning the redesigned final application.

The final production-style run, screenshot matrix, Lighthouse, console/copy/overflow checks, final commit and `v2.0.0` tag must be confirmed from the latest reports. Do not invent scores or FPS. `docs/3D_NOTES.md`, `docs/VALIDATION.md` and `docs/AUDIT.md` must reflect measured evidence and the deployment gate honestly.

## Independent findings to verify against the latest code

These were sent to the primary agent for correction. They may already be fixed when you read this; inspect their current disposition before doing more work.

1. In `backend/src/savi/agent/runner.py`, raw `interrupt` events were forwarded before the checkpoint/run became durably paused. Suppress the raw server event and emit one canonical interrupt after the paused run update, preventing an immediate resume from returning 409.
2. `frontend/src/mocks/handlers.ts` shallow-spread imported brief templates, then mutated nested `run_notes`. Deep-clone each template to avoid contaminating seeded/future runs.
3. Fresh mock runs could get a second playback timer through the `resumedRestored` path. Guard active timers or distinguish restored runs from newly created runs.
4. `Brief.tsx` derived pay confidence from salary count alone. Use the checked salary-value facts' confidence rather than duplicating incomplete thresholds in the UI.

## Exact validation commands

Run from the repository root, using an existing working Python environment or the clean locked one. Node 22.12+ / Node 24 is compatible with the upgraded Vite tooling.

```powershell
Set-Location 'C:\Projects Vijay\Sakthi intern'
.\backend\.venv\Scripts\python.exe -m ruff check backend
.\backend\.venv\Scripts\python.exe -m mypy backend/src/savi --ignore-missing-imports
.\backend\.venv\Scripts\python.exe -m pytest backend/tests -q
.\backend\.venv\Scripts\python.exe scripts/audit_brief_numbers.py
.\backend\.venv\Scripts\python.exe scripts/check_no_secrets.py --all
Set-Location frontend
npm run lint
npm run typecheck
npm test
npm run build
```

Development backend and frontend need separate terminals. Do not stop an existing user's process merely because it occupies a port. The primary agent used backend 8001 / frontend 5174 for isolated validation; default app ports are backend 8000 / frontend 5173.

At the independent-review snapshot, Vite 7 was running at `http://127.0.0.1:5174` and the isolated backend at `http://127.0.0.1:8001` using the clean locked environment `out/v2/locked-env`. Check that these processes are still running and identify ownership before restarting anything. A separate original user backend may occupy 8000; preserve it.

```powershell
# Terminal 1, repository root
$env:ADZUNA_MODE='fixtures'
$env:APP_ENV='development'
.\backend\.venv\Scripts\python.exe -m uvicorn savi.api.main:app --host 127.0.0.1 --port 8000

# Terminal 2, frontend directory
$env:VITE_USE_MOCKS='false'
npm run dev -- --host 127.0.0.1 --port 5173
```

For isolated validation, additionally set `MONGODB_DB=savi_scout_v2_validation` on the backend and `VITE_PROXY_TARGET=http://127.0.0.1:8001` on the frontend. Keep this override out of the user's permanent `.env` unless they request it.

The automated real-flow test, screenshots and performance scripts are:

```powershell
# Run in frontend. Set the actual active URLs and labels deliberately.
$env:TEST_BASE_URL='http://127.0.0.1:5174'
$env:TEST_LABEL='dev'
npm run test:e2e

# After the matching e2e report and browser state exist:
npm run shoot
npm run test:scene
npm run quality
```

`scripts/e2e.mjs` deliberately waits for a real process restart during the ambiguous plan pause unless `NO_RESTART=1`. It writes `out/v2/<label>-paused.json`; restart only your owned backend with identical database/settings, then write the exact run ID as UTF-8 into `out/v2/<label>-restarted.txt`. The script then reloads and resumes that same run. Do not fake this marker without performing the restart.

For the production-style local check, build the frontend, set `APP_ENV=production` and `ADZUNA_MODE=fixtures`, and run FastAPI on one port. Use a localhost origin and verify the production Secure/HttpOnly/SameSite cookies work there. Run the same browser flow against that origin; set `TEST_LABEL=production` and `NO_RESTART=1` if the actual restart was already verified in the development run. `shoot.ts` consumes the matching `e2e-<label>.json` and `auth-<label>.json` from ignored `out/v2/`.

Verify independently:

- Signup → welcome/onboarding → dashboard → Data Analyst/Bangalore → plan pause → brief → evidence → actual downloaded files.
- Engineer/Texas → vague answer once → round two → Software Engineer/Austin → edited plan → brief.
- Refresh during collecting and while paused; restart while paused; same run resumes.
- Individual memory removal and confirmed full memory clear, verified by the preferences response.
- Both mock flows, including refresh recovery and downloads.
- Screenshots at 1440/1024/390, inspected visually. Check login scroll and first-screen hero at the additional short heights listed above.
- No production console errors/warnings, no horizontal overflow, no banned implementation words on rendered public pages.
- Lighthouse desktop Performance ≥90, Accessibility ≥95, Best Practices ≥95, CLS <0.05; initial JS excluding the lazy scene ≤220 KB gzip.
- Record scene measurements honestly, including the browser/device/throttle used. Browser emulation is not a physical Android measurement.

## Finish and release

Update evidence-backed audit/validation/decisions/3D notes and README commands. Check git diff and secret/PDF scanning. The user asked for Conventional Commits and a push after each finished area, with `git pull --rebase origin main` before pushing, and passing lint/typecheck/build/tests. Preserve unrelated work. Do not force-push or overwrite shared history.

Only after the local quality gates pass, push and create/push `v2.0.0`. Report the exact commit, measured scores/FPS, screenshot folder, zero-live-call count and copy/paste local commands. Keep deployment explicitly pending the user's local review. After that approval, follow `06_DEPLOY_PROMPT.md`, place secrets only in the Render dashboard, and update the live URL in README/validation after the deployed smoke test.
