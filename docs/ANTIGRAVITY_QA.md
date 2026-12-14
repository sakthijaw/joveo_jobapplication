# SaVi Scout v2 — Antigravity Independent Review & QA Report

**Date:** 2026-12-12  
**Branch:** `main` (HEAD at review: `a84ea32`, plus uncommitted working-tree edits from the active agent session)  
**Scope:** Independent code review, automated gate verification, and live browser QA across `http://127.0.0.1:5174` / `http://127.0.0.1:8001` (`savi_scout_v2_validation`, `ADZUNA_MODE=fixtures`).  
**Coordination note:** Another coding agent (`claude.exe`, PID `51956`, running `APP_ENV=production` validation on `http://localhost:8002`) was actively modifying `frontend/src/` and capturing `out/v2/` reports during this pass. Per handover/coordination rules, application source files were **not** edited here; findings are recorded below for resolution before final commit/`v2.0.0` tag.

---

## 1. Automated Gate Results (Directly Executed)

| Check | Command | Result |
|---|---|---|
| Backend unit + integration tests | `.\backend\.venv\Scripts\python.exe -m pytest backend/tests -q` | **PASS** — `25 passed in 16.71s` (`PYTEST_RC=0`) |
| Backend lint | `.\backend\.venv\Scripts\python.exe -m ruff check backend` | **PASS** — `All checks passed!` (`RUFF_RC=0`) |
| Backend typecheck | `.\backend\.venv\Scripts\python.exe -m mypy backend/src/savi --ignore-missing-imports` | **PASS** — `Success: no issues found in 77 source files` (`MYPY_RC=0`) |
| Sample brief number audit | `.\backend\.venv\Scripts\python.exe scripts/audit_brief_numbers.py` | **PASS** — `01_clear_data_analyst_bangalore` & `02_ambiguous_engineer_texas` |
| Secrets / PDF history scan | `.\backend\.venv\Scripts\python.exe scripts/check_no_secrets.py --all` | **PASS** |
| Frontend lint | `cd frontend && npm run lint` | **PASS** — `LINT_RC=0` |
| Frontend typecheck | `cd frontend && npm run typecheck` | **PASS** — `TSC_RC=0` |
| Frontend tests | `cd frontend && npm test` | **PASS** — `2 test files, 5 passed` (`missionReducer.test.ts`: 3, `handlers.test.ts`: 2) (`VITEST_RC=0`) |
| Frontend production build | `cd frontend && npm run build` | **PASS** (`BUILD_RC=0`; initial JS chunks excl. `vendor-three` 241.56 kB & `SilkRibbon` 2.51 kB) |
| Live Adzuna call budget | `GET http://127.0.0.1:8001/api/system/budget` (before & after browser QA) | **ZERO live calls** — `adzuna_mode="fixtures"`, `calls_used=0`, `calls_remaining=25` |

### Observed Active-Session Production Reports (`out/v2/`, generated on `http://localhost:8002`)
- `out/v2/e2e-production.json`: `passed: true`, `errors: []`, `budget_before/after: fixtures, calls_used: 0`.
- `out/v2/screenshots.json`: 63 screenshots captured (`1440`, `1024`, `390`), `errors: []`, `overflow: []`, `banned: []`.
- `out/v2/quality.json`: Desktop Lighthouse scores **Performance `96`**, **Accessibility `100`**, **Best Practices `96`**, **CLS `0.0322`**, **LCP `1322.36 ms`**, **`initial_js_gzip_bytes`: `206,372` bytes** (`< 220,000` budget; excludes `vendor-three` / `SilkRibbon`).

---

## 2. Disposition of Previously Flagged Independent Findings

| # | Area | Status | Verified Details |
|---|---|---|---|
| 1 | Interrupt durability before SSE emission (`backend/src/savi/agent/runner.py:208-227`) | **Fixed** | Raw `interrupt` events from node `emit()` are suppressed in `_run_stream()`; canonical `interrupt` is published only after `graph.aget_state(config)` + `update_run_doc(..., {"status": "paused", ...})`. Confirmed in `runner.py` and `pytest` (`25 passed`). |
| 2 | Shared mutable mock templates (`frontend/src/mocks/handlers.ts:65-66,242-245`) | **Fixed** | `ensureSeededRuns` and `createRun` now use `structuredClone(...)`. Verified in `handlers.test.ts` (`5 passed`). |
| 3 | Duplicate mock timers on refresh (`frontend/src/mocks/handlers.ts:50-60,110-154`) | **Partially Fixed** | `resumedRestored` avoids restarting `running` mocks on repeat `ensureSeededRuns()` calls (`handlers.test.ts` passes). However, `advanceMockRun(runId)` still schedules `window.setTimeout(stepNext, ...)` without tracking/clearing an `activeTimers` map per `runId`. |
| 4 | Salary confidence vs backend fact confidence (`frontend/src/pages/Brief.tsx:16`) | **Fixed** | `payConfidence` now takes the minimum confidence across cited salary facts (`median \| p25 \| p75 \| annual pay`). Confirmed live on `r_25a05cc856d1` (`Engineer / Texas`, `n=6`, `Low confidence` matches facts `F8`–`F11`). |

---

## 3. Confirmed Remaining UI, Accessibility & Functional Findings

### 3.1 Medium — `NewScout` Header Splits Into 3 Columns on Desktop
- **Where:** [NewScout.tsx](file:///c:/Projects%20Vijay/Sakthi%20intern/frontend/src/pages/NewScout.tsx#L14), [product.css](file:///c:/Projects%20Vijay/Sakthi%20intern/frontend/src/styles/product.css#L1), visually confirmed in [new-scout-1440.png](file:///c:/Projects%20Vijay/Sakthi%20intern/docs/screenshots/v2/new-scout-1440.png) and live on `:5174`.
- **Cause:** `<header className="app-heading text-center block">` relies on Tailwind's layered `.block` (`@layer utilities`), which is overridden by unlayered `.app-heading { display: flex; justify-content: space-between; ... }` in `product.css`. As a result, the eyebrow, `<h1>`, and subtitle render as three side-by-side columns, squeezing `"What's your next hiring question?"` into 4 narrow lines.
- **Suggested Fix:** Add `.app-heading.block { display: block; }` in `product.css` (or wrap the three children inside a single `<div>` like `Dashboard.tsx` and `History.tsx`).

### 3.2 Medium — `History` (`/app/briefs`) Filter Search Icon Overlaps Placeholder & Selects Stack Full-Width
- **Where:** [History.tsx](file:///c:/Projects%20Vijay/Sakthi%20intern/frontend/src/pages/History.tsx#L10), [product.css](file:///c:/Projects%20Vijay/Sakthi%20intern/frontend/src/styles/product.css#L2-L6), visually confirmed in [briefs-1440.png](file:///c:/Projects%20Vijay/Sakthi%20intern/docs/screenshots/v2/briefs-1440.png) and live on `:5174`.
- **Cause:** Unlayered `.field { padding: 13px 16px; width: 100%; }` in `product.css` overrides Tailwind's `pl-11` on `<input className="field pl-11">` and `w-auto` on the three `<select className="field w-auto">` controls. The `<Search>` icon overlaps `"Search a role or city"`, and the three dropdowns stretch to 100% width on separate stacked rows even at `1440px`.
- **Suggested Fix:** Add specific overrides `.filter-bar input.field { padding-left: 2.75rem; }` and `.filter-bar select.field { width: auto; min-width: 150px; }`.

### 3.3 Low (Accessibility) — `PlanApprovalCard` Window Buttons Missing `aria-pressed`
- **Where:** [PlanApprovalCard.tsx](file:///c:/Projects%20Vijay/Sakthi%20intern/frontend/src/components/mission/PlanApprovalCard.tsx#L141-L152).
- **Observation:** In live keyboard testing of Pause 2 on `:5174`, `7d`/`14d`/`30d`/`60d`/`90d` buttons are keyboard-operable (`Enter`/`Space`), but expose `aria-pressed=null` and `aria-selected=null`.
- **Related Keyboard Note:** [PillNavbar.tsx](file:///c:/Projects%20Vijay/Sakthi%20intern/frontend/src/components/layout/PillNavbar.tsx#L19) calls `menuButton.current?.focus()` on any global `Escape` keydown even when `mobile` and `avatar` are closed; on mobile viewports (`< 800px`), that can compete with `useFocusTrap`'s `Escape` focus restoration inside `EvidenceDrawer` or `QuestionCard`. Guard with `if (mobile || avatar)`.

### 3.4 Low — `StageCanvas` Duplicate User-Facing Warning Banner
- **Where:** [StageCanvas.tsx](file:///c:/Projects%20Vijay/Sakthi%20intern/frontend/src/components/mission/StageCanvas.tsx#L21).
- **Observation:** During `06 / READ POSTS` in live `Engineer / Texas` testing, `"Using previously collected postings for this search. The source and dates will appear in your brief."` rendered twice consecutively when `mission.warnings.slice(-2)` contained two events whose codes both matched `w.code.includes("FIXTURE")`.
- **Suggested Fix:** Deduplicate the formatted warning strings when `!technical`.

### 3.5 Low — Minor Visual & Mock-Harness Notes
- **Login art overlap on desktop:** In [login-1440.png](file:///c:/Projects%20Vijay/Sakthi%20intern/docs/screenshots/v2/login-1440.png), the upper-left indigo particles of `silk-sculpture.png` touch the left-column headline `"A more confident you."` under some viewport ratios. Both `/login` and `/signup` fit within a single viewport (`vertScroll = 0`) at `1440x900`, `1024x768`, and `390x844` (though `/login` & `/signup` measured `390.4px` container width vs `390px` viewport with `0` horizontal scroll shift).
- **Mock-mode live browser E2E (`VITE_USE_MOCKS=true`):** Unit tests (`handlers.test.ts`, `missionReducer.test.ts`) pass, but a dedicated Playwright flow in mock mode on a standalone port was not executed in this pass.
- **`EvidenceDrawer` sample outlier display:** Supporting posting `Principal Software Engineer` at `Jobot` (run `r_25a05cc856d1`) displays raw fixture salary `$52000K/yr` (`52,000,000` in recorded Adzuna fixture data); working as stored, just notable on visual review.

---

## 4. Summary of Live Browser Verification (`http://127.0.0.1:5174`)

- **Public routes (`/`, `/how-it-works`, `/use-cases`, `/trust`, `/about`, `/terms`, `/login`, `/signup`, `/missing-scout-page`):** Inspected at `1440x900`, `1024x768`, and `390x844`. Zero console/page errors, zero horizontal scroll shifts, zero matches for banned public copy (`LangGraph|NVIDIA|NIM|MongoDB|FastAPI|Adzuna|LLM|node|GitHub|assessment|revolutionize|seamless|leverage|cutting-edge`). Hero copy, primary actions, and quick query fit in the first viewport at `1440x900`, `1024x768`, and `390x844`; `/login` and `/signup` fit with zero vertical scroll (`vertScroll = 0`).
- **Authenticated workflows:** Verified demo sign-in, `Engineer / Texas` Pause 1 reload persistence and keyboard completion (`Space` / `Tab` / `Enter`), Pause 2 focus trap and approval, `Brief` salary confidence alignment with facts `F8`–`F11`, `EvidenceDrawer` keyboard trap + `Escape` focus restore, actual downloads (`savi-brief-r_25a05cc856d1.json` 21,981 B, `.md` 4,753 B), and Settings → Memory individual alias removal (`Forget engineer`) + keyboard-trapped `Clear all memory` modal confirmed by reload and `GET /api/me/preferences` (`role_aliases: {}`, `location_aliases: {}`).
