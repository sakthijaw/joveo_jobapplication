# Claude Code: complete SaVi Scout v2 from this checkpoint

This is the complete continuation prompt. Work directly in the existing repository. This is a tested implementation checkpoint, **not a fully validated v2 release**. The user requested this handoff because the current assistant’s usage allowance may end. Do not restart the project or ask the user to repeat this conversation.

## 1. Authority, scope and latest user corrections

- Repository: `C:\Projects Vijay\Sakthi intern`.
- Remote: `https://github.com/sakthijaw/joveo_jobapplication.git`.
- Branch at handoff: `main`. Start with `git status --short`, `git log -5 --oneline`, and `git tag --list v2.0.0`. Preserve every existing change. Do not reset, clean, stash, or overwrite another agent’s work.
- The original request is to implement the full audit and premium redesign in the v2 master prompt appended below, finish all local quality gates, push and tag v2.0.0, then wait for the user’s local visual approval before deployment.
- The user wants autonomous engineering decisions; record them in `frontend/DECISIONS.md` and `docs/DECISIONS.md`. Do not ask permission for routine fixes.
- The user specifically rejected excessive blank space. Keep the important hero copy, query and actions in the first viewport. The rest of the landing page still scrolls normally.
- The user rejected the broken bento preview and requested a creative vertical composition. It is now five compact editorial product rows. Preserve/refine this direction; do not restore the empty grid.
- The user supplied a screenshot showing the entire left side of Trust blank. This was a reveal-animation visibility bug, not intentional whitespace. The clipped element now observes its unclipped parent. Recheck every masked reveal and direct hash link.
- Login should have no ordinary vertical scrolling. It was checked at 1440×768, 390×844 and 390×667: document overflow was 0px. Preserve all usable controls and check signup separately.
- Keep the premium silky, sculptural, project-specific parallax story: scattered job postings become checked evidence and one clear hiring insight. Reuse the existing transparent art; do not spend more image-generation calls unnecessarily.
- Finish the work and verify it before claiming completion. Never invent Lighthouse/FPS measurements or mark an unexecuted gate Done.

## 2. Absolute restrictions

1. **ZERO live Adzuna calls for all local work.** Set `ADZUNA_MODE=fixtures` explicitly on each backend process and use `--mode fixtures` in the CLI. Check `/api/system/budget` before tests and compare it after. Check `run_notes.api_calls.live == 0` in produced briefs.
2. The original configured database ledger was 12 used / 25 total / 13 remaining. The separate `savi_scout_v2_validation` database has a separate ledger; do not mistake its zero count for the real remaining allowance.
3. Never print, copy into a prompt, or commit `.env`, keys, JWTs, cookies, browser storage-state files or PDFs. Read settings through the application; do not dump secret values. Local auth state/downloads belong in ignored `out/v2/`.
4. **Do not deploy yet.** No Render service creation, no Atlas network changes and no production smoke call until the user explicitly approves the local build. A later approved deployment may spend at most one live Adzuna call, under the original rules.
5. Do not tag v2.0.0 until the release gates actually pass. This checkpoint deliberately has no release tag.
6. Another agent may be active. Check ownership/current processes before editing or stopping anything. Do not stop the user’s server on port 8000 or assume any port’s process belongs to you.

## 3. Source material and precedence

Read this checkpoint first, then:
- `docs/07_REDESIGN_MASTER_PROMPT.md` (also appended verbatim below).
- `docs/prompts/00_START_HERE.md` through `06_DEPLOY_PROMPT.md` (copied into git for portable handoff).
- `docs/AUDIT.md` (143-row baseline audit; statuses require final reconciliation).
- `docs/API_CONTRACT.md` (current contract, including v2 additions).
- `docs/DECISIONS.md`, `frontend/DECISIONS.md`, `docs/3D_NOTES.md`.
- `docs/VALIDATION.md` (contains older v1 evidence; final v2 gates are not yet established).
- `docs/ANTIGRAVITY_HANDOFF.md` (independent reviewer’s handoff; the later fixes listed here supersede its pending-findings wording).

The user’s latest instructions and this continuation checkpoint override superseded v1 styling, giant footer, public technical copy, old tag name, live-call allowances and immediate-deployment instructions. Exact API shapes follow the current contract. The original local ignored pack and the user’s ZIP remain available, but the copied Markdown sources remove that dependency.

## 4. What is already implemented

Pushed milestones before this final checkpoint: `f703c83` (audit/contract fixes), `4aee811` (budgets and patched dependencies), `648843a` (Silk brand/public/auth/onboarding/dashboard). Find the latest checkpoint commit with `git log`; do not assume 648843a is still HEAD.

### Backend

- Tests collect from the repository root. Windows CLI output is UTF-8.
- Rate limits use the signed user subject, not a shared JWT prefix. Default request limits and existing ownership/CSRF/auth checks remain.
- The runner publishes `run_completed` only after durable brief, evidence and run-status writes.
- Evidence pay uses the same annualisation, predicted-pay exclusion, FX and outlier handling as facts.
- Vague answers such as “not sure” retain ambiguity and cause the bounded second clarification round.
- Every actual posting HTTP retry reserves and records a separate budget slot. Only pre-connect failures release reservations.
- A shared context-local model-call budget covers parallel Send workers and retries; its count survives API pauses.
- Preferences persist currency/country/seniority/work-mode defaults. Explicit API alias maps replace rather than merge, so individual chips can be removed; agent memory updates still merge.
- `/api/auth/session` is an anonymous-safe 200 bootstrap; `/api/auth/me` retains its protected 401 contract.
- Final rendered `MarketBrief` is Pydantic-validated, in addition to the draft. Optional `charts` preserve Python-computed salary histogram, employer counts and recency groups. Old briefs show unavailable chart detail honestly.
- SPA fallback preserves API 404s, returns the error envelope and guards file paths.
- The independent review found an early-interrupt race. It has now been corrected: raw graph interrupts are suppressed in the runner; the canonical interrupt envelope is published after the checkpoint stream stops and paused state is stored. `test_runner_pause.py` tests that ordering. Verify the real browser pause too.
- `backend/uv.lock` and hashed `backend/requirements.lock` exist. A fresh locked pip installation was exercised in `out/v2/locked-env`. This host blocked uv’s Windows PE launcher-resource update, so pip is the working fallback.
- Project version is 2.0.0; brief schema_version remains 1.0 for contract compatibility.

### Frontend

- Self-hosted Cabinet Grotesk, Satoshi, Gambetta and Geist Mono; Silk tokens, auras, texture, responsive layouts and compact footer.
- Precise 48×48 dotted-S SVG, small mark, wordmarks, favicon sizes, touch icon and OG image. Orbit motif is confined to loading/intro.
- Session-only, skippable intro, mint pulse/ripple, letter reveal and navbar-position transition. Reduced motion gets a short fade.
- Persistent floating public/app navbar, mobile keyboard handling and account menu.
- Rewritten landing, How it works, Use cases, Trust, About, Terms, 404, auth, welcome, onboarding and dashboard.
- Five vertical product preview rows replace the rejected bento. Numbers and example evidence are explicitly illustrative; actual app briefs remain fact-derived.
- New scout uses saved defaults. Briefs/history supports search, outlook/date/status filters and pagination.
- Settings has Profile, Preferences, Memory, Privacy and Session panels; instant saves; individual alias removal; focus-trapped clear-memory confirmation.
- Mission retains reducer/replay, journey rail, stage canvas and evidence board. Technical information is behind Details. Snapshot hydration no longer consumes SSE sequence 1. Run-ID changes remount mission state.
- Pause cards and evidence drawer have focus trapping/restoration. Drawer links allow HTTP(S) only and use safe external-link attributes.
- Magazine brief, confidence rows, evidence drawer, Python-derived charts, JSON/Markdown downloads in real and mock modes, and A4 print styling.
- Pay-confidence display now derives from the cited salary facts rather than independent UI n-thresholds.
- Mock-only state persists across refresh. Brief templates are deep-cloned per run and fresh state no longer starts duplicate restore timers. New tests cover both defects. Real session credentials never enter localStorage.
- Old v1 public pages/lattice components were removed; current public routes use `PublicPages.tsx` and `Marketing.tsx`.

### Visual assets and 3D

- `frontend/public/images/silk-sculpture.png`: generated alpha PNG, retained for auth/About and art direction. Full prompt/provenance is in `docs/3D_NOTES.md`.
- `SilkRibbon.tsx`: physical ribbon displaced in onBeforeCompile along a Catmull-Rom curve, GPU point particles, mint physical pearl, local lightformer environment, damped camera pointer response, adaptive DPR/quality and visibility/tab pause.
- `HeroScene.tsx`: lazy loading, first-frame fade, pause button, no-WebGL/reduced-motion fallback.
- `silk-scene-frame.png/.webp`: actual exported scene frame matching the live renderer. The transparent artwork and actual renderer differ; review the live frame’s visual finish before final acceptance.
- Preliminary headless Chrome frame-cadence checks reported about 124 fps and 87 fps under 4× CPU slowdown, with no recorded post-init long tasks in that run. **These were development RAF cadence measurements, not a final production/device FPS certification.** The old dev server also emitted router warnings before restart. Rerun and label the environment honestly.

## 5. Evidence already executed

- Final checkpoint: **25 backend tests passed** in the clean locked environment, including the new durable-pause ordering regression. Ruff and mypy pass.
- Final checkpoint: **5 frontend tests passed** (3 reducer tests plus 2 mock-regression tests).
- Frontend lint, typecheck and production build passed after the vertical-layout, reveal, confidence and mock fixes.
- `scripts/audit_brief_numbers.py`: both committed samples passed.
- Full-history secret/PDF scanner passed earlier. Rerun after staging this checkpoint.
- Earlier real UI baseline: signup, clear and ambiguous searches, vague second clarification, plan edit, paused/running refresh, evidence, JSON/Markdown downloads and memory clearing passed with zero page errors and zero live calls. Report: `out/v2/baseline.json`.
- Actual process restart while paused passed on run `r_a7738e17484e`; report: `out/v2/restart-result.json`.
- The final redesigned workflow and the new optional chart contract still need complete browser revalidation.
- Latest targeted visual checks: login document overflow 0px at 1440×768, 390×844 and 390×667; Trust heading appears after the reveal fix. Screenshots: `docs/screenshots/v2/checkpoint-login-*.png`, `checkpoint-trust-fixed.png`, `checkpoint-product-vertical.png` (also in ignored out/v2).
- npm audit previously reported zero vulnerabilities after compatible upgrades to Vite 7/plugin 5/Vitest 4/Router 7/Zod 4. Recheck lockfile state.
- Final Lighthouse, complete three-width screenshot sweep and final production-console gate have **not** been completed. Do not fabricate scores.

## 6. Existing servers and environments

At the checkpoint, assistant-owned servers were:
- Vite real mode: `http://127.0.0.1:5174`, proxy to backend 8001.
- Backend: `http://127.0.0.1:8001`, fixtures, database `savi_scout_v2_validation`, clean environment `out/v2/locked-env`.
- The backend process may predate the latest runner fix; restart only the process you own before testing it.
- A user-owned backend may be on 8000. Leave it alone.

Check ports/PIDs and current state; sessions may no longer exist after handoff. All process-level settings override `.env` safely without editing or printing secrets.

## 7. Exact local commands (PowerShell)

From the repository root:

```powershell
cd 'C:\Projects Vijay\Sakthi intern'
$env:ADZUNA_MODE='fixtures'
.\backend\.venv\Scripts\python.exe -m ruff check backend
.\backend\.venv\Scripts\python.exe -m mypy backend/src/savi --ignore-missing-imports
.\backend\.venv\Scripts\python.exe -m pytest backend/tests -q
.\backend\.venv\Scripts\python.exe scripts/audit_brief_numbers.py
.\backend\.venv\Scripts\python.exe scripts/check_no_secrets.py --all
```

Fresh locked installation, if needed (do not disturb another active environment):

```powershell
py -3.11 -m venv out/v2/claude-env
.\out\v2\claude-env\Scripts\python.exe -m pip install --require-hashes -r backend/requirements.lock
.\out\v2\claude-env\Scripts\python.exe -m pip install --no-deps -e backend
```

Frontend gates:

```powershell
cd frontend
npm ci
npm run lint
npm run typecheck
npm test
$env:VITE_USE_MOCKS='false'
npm run build
```

Development backend, from root, in its own terminal:

```powershell
$env:ADZUNA_MODE='fixtures'
$env:MONGODB_DB='savi_scout_v2_validation'
.\out\v2\locked-env\Scripts\python.exe -m uvicorn savi.api.main:app --host 127.0.0.1 --port 8001
```

Development frontend, from frontend, in a second terminal:

```powershell
$env:VITE_USE_MOCKS='false'
$env:VITE_PROXY_TARGET='http://127.0.0.1:8001'
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Final browser journey, from frontend:

```powershell
$env:TEST_BASE_URL='http://127.0.0.1:5174'
$env:TEST_LABEL='dev'
Remove-Item Env:NO_RESTART -ErrorAction SilentlyContinue
npm run test:e2e
```

The e2e script pauses on the ambiguous plan and prints `RESTART_READY`. It writes `out/v2/dev-paused.json`. In a separate supervised terminal, restart only your backend with the same database and environment. Then write the exact run ID as UTF-8 into `out/v2/dev-restarted.txt`. Avoid PowerShell UTF-16/BOM surprises; Python `Path.write_text(..., encoding='utf-8')` works. The script then reloads and resumes. Reports and auth state stay in ignored `out/v2/`.

Production-style same-origin check, after building real-mode frontend, from root:

```powershell
$env:APP_ENV='production'
$env:ADZUNA_MODE='fixtures'
$env:MONGODB_DB='savi_scout_v2_validation'
$env:FRONTEND_DIST='frontend/dist'
.\out\v2\locked-env\Scripts\python.exe -m uvicorn savi.api.main:app --host 127.0.0.1 --port 8002
```

Use `http://localhost:8002` for browser testing of production Secure cookies on loopback. Verify cookie behaviour rather than weakening production cookie security.

From frontend:

```powershell
$env:TEST_BASE_URL='http://localhost:8002'
$env:TEST_LABEL='production'
$env:NO_RESTART='1'
npm run test:e2e
npm run shoot
npm run quality
npm run test:scene
```

`shoot.ts` expects a successful `out/v2/e2e-production.json` and `auth-production.json`. It captures public/auth/app/settings/brief/evidence screens at 1440/1024/390 and checks console output, public banned copy and horizontal overflow. `quality.mjs` runs desktop Lighthouse and computes actual loaded initial JS gzip size from dist. Scripts are prepared but still require execution/debugging; do not assume passing status merely because they exist.

For scene export/profile, `scene-check.mjs` uses `/?exportScene=1`, exports the actual Canvas frame, and records preliminary frame cadence plus 4× CPU long tasks. Avoid overwriting a carefully accepted frame without reviewing the new one. A real Android device has not been tested.

For mock mode, run Vite on a separate owned port, e.g. 5175, with `VITE_USE_MOCKS=true`. Verify both flows, vague response handling, edited plan, pause/running refresh, downloads and preference clearing. Real-mode e2e script assumes API endpoints; adapt a mock-only harness instead of pointing API assertions at a missing backend.

## 8. Remaining work, in order

1. Run the new regression tests and full gates. Fix any failure. Confirm canonical interrupt ordering in a real browser after restarting the backend.
2. Review the latest density changes, vertical product rows and all previously hidden masked headings. Fix direct hash scrolling after lazy route load if needed. Review desktop/mobile hero first screen; check signup as well as login at short heights.
3. Finish both mock workflows and the final real-mode workflow exactly: signup → three onboarding steps → dashboard → Data Analyst/Bangalore → plan pause → brief → evidence → downloads; Engineer/Texas → vague answer once → second clarification → edited plan → brief; refresh while running and paused; actual paused server restart; settings alias removal and complete memory clear.
4. Run the built frontend served by FastAPI on one origin and confirm deep-link refresh, cookies/CSRF/SSE, asset loading, API 404s and all brief actions.
5. Execute the screenshot script at all three widths and inspect every screenshot, not just the error report. Fix empty areas, invisible content, wrapping, overflow and inconsistent density. Capture pause states at additional widths if required.
6. Run Lighthouse: desktop Performance≥90, Accessibility≥95, Best Practices≥95, CLS<0.05; initial landing JS excluding lazy 3D≤220KB gzip. Fix actual findings. Existing harmless Rollup comments from Zod and a lazy 3D chunk-size warning are build warnings, not measured browser-console failures; document or resolve appropriately.
7. Rerun production scene checks, visibility pause, reduced motion, no-WebGL fallback, keyboard navigation, focus restoration, and public banned-copy scan. Record device/environment limits honestly.
8. Reconcile every row of AUDIT.md against fresh evidence; update VALIDATION.md, README local commands, DECISIONS and 3D_NOTES. Do not label deployed-app evidence Done while deployment is intentionally deferred.
9. Before each push: lint, typecheck, build, frontend tests, backend tests and secret/PDF scan. Conventional commits. Pull/rebase origin main first. If the working tree is dirty, preserve/commit validated work before rebasing; never discard it.
10. When all local gates actually pass: push and create/push v2.0.0 if absent. Give the user exact local run commands, measured Lighthouse/frame data, screenshot folder, zero live calls used and final commit hash. Then wait for the user’s visual approval.
11. Only after that approval: follow 06_DEPLOY_PROMPT.md for one Render service, verified current dashboard instructions, secrets entered only in Render, smoke test at most one live call, live URL in README/VALIDATION, and final push.

## 9. Definition of an honest final response

Lead with whether local v2 is actually ready. List measured results, not targets. Name any unresolved gate plainly. Provide clickable local documentation paths and exact commands. Keep deployment pending unless approved. If usage ends before completion, update this file with the latest commit, completed checks, failures and the next concrete action; do not leave a vague “continue polishing” note.

---
# Appendix: original v2 redesign master prompt (verbatim)

The checkpoint/latest-user constraints above take precedence where they clarify or supersede this original specification.

# SaVi Scout: Redesign & Finish Master Prompt (v2)

> **For Codex.** Paste this whole file. The repo already contains a working first version built from `00`–`06` prompts (in `/docs` or attached). This prompt does two things:
> **Part A:** audit everything against the earlier prompts and fix every gap.
> **Part B:** throw away the current look and rebuild every page as a premium, finished product that feels designed by an expensive studio, not generated by AI.
>
> Don't ask for approval on normal decisions. Record them in `frontend/DECISIONS.md`. Commit and push after every finished feature and at least every ~10 minutes of working code (`git pull --rebase origin main` first; lint, typecheck, build and tests must pass). Conventional Commits. Never commit `.env*`, keys or PDFs.

---

## The honest problem with v1

The current site looks AI-made: generic layout, generic text, unfinished details, a heavy footer, a 3D scene without polish, and a landing page that talks about **our tech stack** instead of **what the user gets**. A recruiter landing on it should understand in 5 seconds what SaVi Scout does for them, want to try it, and feel the product is expensive and trustworthy.

**New rule for all public pages:** talk about the user's outcome, never our implementation. No "LangGraph", "NVIDIA NIM", "MongoDB", "FastAPI", "React", "Adzuna API", "LLM", "nodes", "built with", GitHub links, API docs, assessment mentions, or architecture words on public pages. (The README and repo keep all of that for reviewers. Inside the app, technical detail lives only behind a "Details" toggle in the live run screen.) Allowed trust phrases: "real, live job postings", "every number checked before you see it", "you approve the search", "your data stays yours".

---

# PART A: Audit and fix (do this first)

1. Read `00_START_HERE.md`, `01_PRODUCT_BIBLE.md`, `02_API_CONTRACT.md`, `03_BACKEND_MASTER_PROMPT.md`, `04_FRONTEND_UI_MASTER_PROMPT.md`, `05_TEST_AND_VALIDATE_PROMPT.md`, `06_DEPLOY_PROMPT.md` (in `/docs` or as attachments).
2. Create `docs/AUDIT.md`: a table with one row per requirement/feature in those files (at least: every assessment requirement, every node and routing function, both interrupts + resume on the same thread, Mongo checkpointer, Store memory, Send batches, structured output + retry + fallback model, fact slots + verifier, fairness filter, Adzuna budget ledger + cache + fixtures modes, every API endpoint and SSE event in the contract, SSE replay, every security item in backend §12, every page/route, samples folder contents, README/WRITEUP/DECISIONS/VALIDATION docs, tests). Columns: `Requirement · Source (file §) · Status (Done / Partial / Missing / Broken) · Evidence (path:line or test) · Fix commit`.
3. Verify by **running**, not by reading: backend tests, CLI clear + ambiguous runs in fixtures mode, the API with the frontend in real mode (signup → new scout → both pauses → brief → evidence → downloads → settings memory clear), a page refresh mid-run, and a server restart while paused.
4. Fix every Partial/Missing/Broken item. If a fix needs a contract change, update `docs/API_CONTRACT.md` and both sides in the same commit (`contract: ...`).
5. **Adzuna budget:** check `/api/system/budget` first. Spend **zero** live calls in this whole prompt unless a fix truly needs one; use fixtures/cache. If you think you need one, stop and ask.
6. Commit `fix: audit findings` in small commits per area, then continue to Part B.

---

# PART B: Premium redesign (every page)

## B1. Design direction: "Silk & Signal"

A **premium silky-white** product: soft pearl whites with a subtle sheen, generous space, crisp black type, and **colour used like light**: each section has its own soft, luminous colour atmosphere, so the site feels colourful and alive without ever looking loud or cheap. Reference feeling: high-end fintech + editorial magazine + Apple-level finish.

### Avoid the "AI-made" look (hard rules)
- No generic purple-to-blue gradients, no neon glow, no glassmorphism everywhere, no emoji, no stock illustrations, no 3-identical-cards-in-a-row for every section, no centred-everything layouts, no "Unlock the power of…", "Revolutionize", "Seamless", "Leverage", "Cutting-edge", "Supercharge".
- Every section must have a **distinct composition** (split, offset, editorial columns, bento, sticky-scroll, horizontal reveal), not the same template repeated.
- Use **real, specific example content** (roles, cities, numbers that look like a real brief) instead of placeholders.
- Optical polish: 8-pt spacing grid, consistent radii, aligned baselines, balanced line lengths (45–70 characters), no orphan words in headings (`text-wrap: balance`), hanging punctuation where possible.
- Icons: one family only (lucide, 1.5 px stroke), sized consistently, never decorative filler.

### Palette: Silk (replace the v1 tokens)

```css
:root {
  /* silk whites */
  --silk-0: #FFFFFF;      /* cards */
  --silk-1: #FBFAF8;      /* page background */
  --silk-2: #F5F3EF;      /* sunken areas, inputs */
  --silk-3: #ECE9E3;      /* hairlines */
  --pearl-sheen: linear-gradient(135deg, #FFFFFF 0%, #F7F5F2 45%, #FFFFFF 55%, #F3F1EC 100%);

  /* ink */
  --ink: #111114;  --ink-2: #4B4B57;  --ink-3: #8C8C99;

  /* brand */
  --indigo: #4338CA;  --indigo-deep: #312E81;  --indigo-soft: #E9E8FD;
  --mint:   #10A37F;  --mint-soft:   #E3F6EF;            /* verified only */
  --amber:  #C2700E;  --amber-soft:  #FDF1DE;            /* needs your input only */

  /* section atmospheres: soft light, never flat fills */
  --aura-lavender: #EDEBFF;
  --aura-mint:     #E4F7F0;
  --aura-peach:    #FFEDE3;
  --aura-sky:      #E5F1FF;
  --aura-rose:     #FCE9F1;
  --aura-butter:   #FFF6DA;

  /* outlook */
  --fav: #10A37F;  --comp: #4338CA;  --hard: #D9480F;

  /* shadows: layered, warm, soft */
  --sh-1: 0 1px 2px rgba(17,17,20,.04);
  --sh-2: 0 10px 30px -12px rgba(17,17,20,.12), 0 2px 6px rgba(17,17,20,.04);
  --sh-3: 0 30px 80px -30px rgba(49,46,129,.22), 0 10px 24px -12px rgba(17,17,20,.08);

  --r-sm: 10px; --r-md: 16px; --r-lg: 24px; --r-xl: 32px; --r-pill: 999px;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-silk: cubic-bezier(0.65, 0.05, 0.36, 1);
}
```

**How colour is used:** each section sits on `--silk-1` with one or two very large, blurred, slowly drifting **aura blobs** (CSS radial gradients, 40–60% viewport size, opacity 0.6–0.9, `filter: blur(60px)`, animated with `transform` only, 20–30 s loops, paused off-screen). Each section gets its own aura pair (e.g. hero lavender + sky; problem peach; how-it-works sky + mint; brief preview lavender + butter; trust mint; CTA rose + lavender). Cards stay white with a 1 px `--silk-3` border, `--sh-2`, and a faint pearl sheen on hover. Data colours inside cards (charts, chips, outlook) give the extra colour.

A very subtle silk texture (2% opacity fine diagonal noise SVG) over the page background.

### Typography (replace the v1 fonts)

All free for commercial use from Fontshare + Google Fonts:
- **Display & headings:** *Cabinet Grotesk* (Fontshare), weights 500/700/800. Tight tracking (−0.03 to −0.045em), line-height 0.95–1.05.
- **Body & UI:** *Satoshi* (Fontshare), 400/500/700.
- **Editorial accent:** *Gambetta* Italic (Fontshare) for 1–3 accent words per heading, e.g. "Know what the market *really* pays."
- **Numbers & labels:** *Geist Mono* (Google Fonts) for figures, IDs, small caps labels; `tabular-nums` everywhere numbers change.

Scale: Display `clamp(52px, 8vw, 128px)` · H1 `clamp(42px, 5.5vw, 80px)` · H2 `clamp(32px, 3.8vw, 56px)` · H3 26px · Body L 20px/1.6 · Body 16px/1.65 · Label 12px mono uppercase +0.08em.
Self-host fonts in `/public/fonts` (woff2, subset Latin) with `font-display: swap`; preload Cabinet Grotesk 700 + Satoshi 500. Update CSP if needed.

## B2. Logo

Four AI-generated concept images are in `frontend/design-refs/logo-concepts/` (01 dot-grid check, 02 card with check, 03 dotted "S" monogram, 04 dotted orbit with spark). They are **raster sketches with uneven edges; do not use them directly.**

**Final logo = concept 03, redrawn as a precise vector.**
- Mark: a letter **S** whose upper curve is made of evenly spaced dots (scattered data) that flow into a **solid stroke** for the lower curve (clean evidence), ending in a **mint dot** (the verified insight). Indigo `#4338CA` + mint `#10A37F`.
- Redraw on a 48×48 grid in SVG: dots of equal size on a true circular-arc path (build the S from two arcs; place dots with `getPointAtLength` at equal intervals), the solid stroke with round caps and the same thickness as the dot diameter, a 2 px gap before the mint dot. No raster tracing.
- Variants: `LogoMark` (full), `LogoMarkSmall` (≤ 20 px: 5 dots + stroke + mint dot only, so it stays crisp as a favicon), `Wordmark` ("SaVi" Cabinet Grotesk 800 + " Scout" Gambetta Italic), `LogoLockup` (mark + wordmark, horizontal and stacked).
- Export: `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (180), `og-image.png` (1200×630: lockup + slogan on silk with a lavender aura).
- **Secondary motif from concept 04** (dotted orbit + spark): use it as the loading spinner and in the intro animation, not as a logo.

## B3. Grand intro (first visit)

Shows once per browser session on `/` (sessionStorage), **max 2.4 s, skippable** (click, any key, or scroll), never on deep links or for `prefers-reduced-motion` (then just a 300 ms fade).

Sequence (GSAP timeline, transforms/opacity/clip-path only, 60 fps):
1. 0.0 s: silk-white screen; ~40 small indigo dots fade in scattered across the centre (gentle drift).
2. 0.4 s: dots glide along curved paths into the dotted upper half of the **S** mark; the lower half draws as a solid stroke (`stroke-dashoffset`).
3. 1.1 s: the mint dot drops in with a soft overshoot; a single mint ripple ring expands and fades.
4. 1.3 s: "SaVi Scout" wordmark reveals letter by letter from a mask (40 ms stagger), centred under the mark.
5. 1.7 s: slogan fades up below in Satoshi: *Every hiring insight, source-audited.*
6. 2.0–2.4 s: the whole intro scales to the navbar logo position (FLIP) while a silk curtain lifts (`clip-path: inset(0 0 100% 0)`), revealing the hero already rendered underneath.

The hero must already be in the DOM behind the intro (no layout shift, LCP unaffected).

## B4. Navbar (keep the floating pill; refine)

- Floating pill, centred, `top: 14px`, width `min(1040px, 100% - 28px)`, height 60 → 54 on scroll, `border-radius: var(--r-pill)`, white at 70% with `backdrop-filter: blur(18px) saturate(160%)`, 1 px `--silk-3` border, `--sh-2` → `--sh-3` on scroll. Hide on scroll down, reveal on scroll up.
- Left: LogoMark + Wordmark. Centre: **Product · How it works · Use cases · Trust · FAQ** with a sliding highlight pill. Right: **Log in** (text) + **Start free** (indigo pill, mint dot inside that pulses once on hover).
- App variant: LogoMark · **Home · New scout · Briefs** · a small live-data chip (only when budget is low) · avatar menu (Settings, Log out).
- Mobile: logo + menu button; full-width rounded sheet with staggered links.

## B5. Landing page (`/`): user-value story, new copy

Write the copy exactly in this voice (edit lightly for fit; no tech words).

### 1. Hero (lavender + sky aura, 3D silk ribbon)
- Label: `● FOR RECRUITERS, HR TEAMS & HIRING AGENCIES`
- Display: "Know the talent market *before* you post the job."
- Sub: "Type a role and a city. SaVi Scout reads hundreds of live job postings and tells you what to pay, which skills to lead with, and how hard the hire will be, with proof for every number."
- Slogan (small, mono, mint dot): `EVERY HIRING INSIGHT, SOURCE-AUDITED.`
- Primary CTA **Start free** · secondary **See a sample brief** (scrolls to section 5).
- Under the CTAs, an interactive **command bar** preview: a pill input with rotating placeholder "Data Analyst in Bangalore", "Nurse in London", "DevOps Engineer in Pune"; pressing it opens signup with the query prefilled.
- Right side: the **3D silk scene** (B6).

### 2. The cost of guessing (peach aura): editorial split layout
- H2: "Most job ads are written on *guesswork*."
- Left: three short statements with large numerals in Geist Mono: "Hours of manual research per role", "Salary bands copied from last year", "Skills lists nobody checked".
- Right: a "before vs after" card that flips on scroll from a messy notepad (scribbled ranges, question marks) to a clean SaVi brief card.

### 3. What you get (sky + mint aura): bento grid, 5 different-size tiles, each a live mini-UI
- **What to pay**: salary band bar (P25 · median · P75) animating in: "₹6.2L – ₹9.8L, median ₹7.8L".
- **What to lead with**: top skills bars: SQL 68%, Excel 61%, Power BI 44%, Python 39%, Tableau 27%.
- **How hard it is**: outlook dial landing on "Competitive" with a one-line reason.
- **Who's hiring**: top employer chips sliding in.
- **How fresh it is**: a small recency sparkline "62% posted in the last 14 days".
Every tile has a small "n postings" note to show the proof idea.

### 4. How it works, for the user (mint aura): 4 steps, sticky-scroll
Left column sticks; right column swaps a polished UI mock per step:
1. **Ask**: "Type the role and location, the way you'd say it."
2. **Clarify**: "If something's vague, SaVi asks one quick question. *Engineer* in *Texas*? It checks which one you mean."
3. **Approve**: "See exactly what SaVi will search for. Change anything, then approve."
4. **Get your brief**: "Pay, skills, competition and a clear outlook, with every number linked to the postings behind it."

### 5. A sample brief (lavender + butter aura): the "aha" moment
A full, real-looking interactive brief card for "Data Analyst · Bangalore": outlook badge, 2-sentence summary, 4 insights with confidence chips, salary band, lead skills. **Hovering any number** shows a popover "Based on 64 postings with disclosed pay" and 3 example posting rows (title, company, date). Caption: "Click any number. See where it came from."

### 6. Use cases (rose aura): horizontal-scroll cards
"Recruitment agencies pitching a client" · "HR teams setting a salary band" · "Hiring managers writing a job description" · "Talent partners planning a new location". Each card: a one-line scenario, the question it answers, and a mini result.

### 7. Trust (mint aura): calm two-column list, no tech jargon
"Real, live postings: never invented examples." · "Every number is checked before you see it." · "Thin data is labelled as thin." · "You approve every search." · "Fair-hiring safe: no age, gender or similar requirements in suggestions." · "Your data stays private. Delete your saved preferences any time."

### 8. FAQ (no aura, plain silk): accordion, 6–8 questions
Where does the data come from? (live job postings from a public jobs feed, refreshed on every search) · How accurate are the salaries? (only employer-disclosed pay is used; estimates are excluded; confidence is shown) · What if my role is rare? (SaVi widens the search and tells you) · Which countries? · Is it free? · What do you store?

### 9. Final CTA (rose + lavender aura)
Big line: "Your next job ad, *backed by evidence*." + **Start free** + **See a sample brief**.

### 10. Footer: small and elegant (replace the giant footer)
A single **floating rounded rectangle** (`--r-xl`), max 1040 px wide, ~120–150 px tall on desktop, white with `--sh-2`, 24 px above the page bottom:
- Left: LogoMark + Wordmark, slogan underneath in small text.
- Centre: 5 links in one row: Product · How it works · Use cases · Trust · FAQ (plus Privacy · Terms as small text).
- Right: "Start free" text link + © 2026.
- Mobile: stacks into 3 compact rows. No giant wordmark, no tech columns, no GitHub/docs links.

## B6. The 3D silk scene: rebuild with real polish

**Concept:** a single flowing ribbon of **white silk** with a pearly sheen floats in the hero. Thousands of tiny indigo particles (job postings) drift in from the edges, get caught by the ribbon's flow, travel along it, and settle at its end into one glowing **mint pearl** (the verified insight). Quiet, luxurious, hypnotic.

Implementation (React Three Fiber + drei + three):
- **Ribbon:** one `PlaneGeometry` (e.g. 220×24 segments) deformed in a **vertex shader** along a smooth 3D curve (CatmullRom precomputed to a texture or uniforms) with slow sine-based flow + gentle twist; material `MeshPhysicalMaterial` with `sheen: 1`, `sheenColor: #E9E8FD`, `sheenRoughness: 0.35`, `roughness: 0.38`, `clearcoat: 0.4`, `iridescence: 0.25`, `side: DoubleSide`, colour `#FFFFFF`. Lit by a soft `Environment` (drei `<Environment preset="studio" />` with low intensity, or a custom lightformer rig: one large soft key, one rim) so the silk shows highlights. **Use `onBeforeCompile` to inject the displacement** so you keep the physical material.
- **Particles:** one `Points` (desktop 3,500; mobile 1,200) with a custom shader: each particle has a seed and a phase; position = mix(edge spawn → ribbon path at `t`) driven by `uTime`; size attenuation; soft round sprite; indigo with alpha 0.25–0.7; near the end they blend to mint and shrink into the pearl.
- **Pearl:** small sphere, `MeshPhysicalMaterial` (transmission 0.6, mint tint, clearcoat 1), with a soft breathing scale (1 → 1.04, 3 s).
- **Interaction:** pointer parallax (camera ±3°, damped with `maath/easing`); scroll fades and lifts the scene out as the hero leaves.
- **Performance (non-negotiable):**
  - drei `<PerformanceMonitor>` + `<AdaptiveDpr>`: DPR between 1 and 1.75; on decline reduce particles by half, then drop iridescence.
  - Pause rendering off-screen (`frameloop="demand"` + invalidate in a single `useFrame` when visible, or toggle `frameloop` with IntersectionObserver).
  - One draw call for particles, one for the ribbon, one for the pearl. No postprocessing bloom; fake glow with an additive sprite behind the pearl.
  - Target 60 fps on an M1/i5 laptop at 1440 px and ≥ 45 fps on a mid-range Android; verify with Chrome Performance panel at 4× CPU throttle (no long tasks > 50 ms after load).
  - Lazy-load the 3D chunk; show a **static pre-rendered PNG/WebP of the same scene** (export a frame) as the placeholder and as the `prefers-reduced-motion` / no-WebGL fallback, so there's never an empty box or a pop.
  - Fade the canvas in over 600 ms only after the first frame renders (`onCreated` + a ready flag) to avoid any flash.
- Add a short `docs/3D_NOTES.md` explaining the technique and the performance results you measured.

## B7. Motion and smoothness rules

- Lenis smooth scroll (lerp 0.1), synced to GSAP ScrollTrigger; refresh after fonts load.
- Every section has its own entrance (mask reveal, clip-path wipe, number roll, sticky swap, horizontal drift); **no two adjacent sections use the same effect.**
- Animate only transform/opacity/clip-path. No layout thrash; reserve space for everything (zero CLS).
- Micro-interactions: buttons have a 1–2 px lift + shadow change + a subtle shine sweep; cards tilt ≤ 2° with a pearl sheen following the cursor; inputs have an animated focus ring.
- React Bits components may be used where they fit (text reveals, count-ups, magnet buttons, spotlight cards), always restyled to the Silk tokens and wrapped in `src/components/fx/*`.
- `prefers-reduced-motion`: no Lenis, no parallax, no auras moving, fades only.

## B8. Public pages

- **How it works (`/how-it-works`):** the 4 user steps in depth with large UI mocks; "What SaVi checks for you" (duplicates removed, look-alike jobs removed, estimated salaries excluded, rare roles widened, every number verified) as a friendly illustrated list; a "What a brief contains" anatomy diagram (annotated brief card).
- **Use cases (`/use-cases`):** 4 detailed scenarios with before/after.
- **Trust (`/trust`):** the trust promises in plain words; what is stored and for how long; how to delete preferences.
- **About (`/about`):** the product story ("Every campaign starts with the same three questions…"), what SAVI stands for (*Skills And Vacancy Intelligence*) with an animated acronym, three principles (Evidence first · You stay in control · Honest about uncertainty). No stack, no repo.
- **404:** the S mark's dots scatter on mouse move; "This page drifted off the market." + Back home.

## B9. Auth, welcome and first-run

- **Login / Sign up:** split screen. Left: a calm panel with a slow lavender/mint aura, the logo lockup, and one rotating real-looking insight card ("Median pay for UX Designers in Pune: ₹11.2L · 48 postings"). Right: the form card (name, email, password with show/hide and strength meter; no OTP). **Try the demo** as a secondary button. Errors inline and friendly.
- **Welcome moment (after every login, max 1.6 s, skippable):** silk screen, the S mark's mint dot pulses, "Welcome back, Priya." (or "Welcome, Priya." on first login) types in with a mask reveal, the date and "3 briefs ready" appear below, then the screen dissolves into the dashboard while dashboard cards cascade in.
- **First-run onboarding (only after signup, 3 quick steps in a centred card, skippable):** 1) Preferred currency (chips: INR, USD, GBP, EUR, other). 2) Where do you hire most? (country chips). 3) "Try your first scout" with 3 example chips → starts a run. Saves to preferences.

## B10. Dashboard (`/app`): premium and genuinely useful

Layout: a bento grid on silk with soft auras, max 1280 px.
- **Header:** "Good evening, Priya." (Cabinet Grotesk) + date in mono + a large **command bar**: "What role are you hiring for?" with inline location field and **Scout** button (Enter submits). Recent queries appear as chips under it.
- **Tiles (different sizes, each with its own soft colour wash):**
  - *Latest brief* (large): role · city · outlook badge · salary band bar · top 3 skills · "Open brief".
  - *Your market snapshot*: briefs created, roles scouted, cities, average time to brief (CountUp).
  - *Outlook mix*: a small donut of Favourable/Competitive/Hard across your briefs.
  - *Recent briefs*: list with outlook colour strip, date, quick actions (open, download).
  - *What SaVi remembers*: currency, default country, remembered role meanings as chips, "Manage".
  - *Live data* (only if low): remaining live searches with a friendly note.
- **Empty state:** the dotted S drifting softly, "Your first brief is one question away.", the command bar, three example chips.
- Skeletons that match the final layout exactly (no jumping).

## B11. New scout, live run, brief: restyle to Silk

- **New scout:** a focused, centred composition: big command-style inputs for role and location, "More options" reveals seniority / work mode / currency / notes as segmented controls. Example chips. Submit button with a satisfying press.
- **Live run (Mission View):** keep the v1 structure (journey rail · stage canvas · evidence board) and the contract-driven reducer, but restyle: rail as an elegant vertical line with dotted segments that become solid as stages finish (the logo idea), stage canvas on a soft aura that changes colour per stage, evidence board as pinned white cards with mono IDs. Plain-language labels by default; a **Details** toggle shows technical labels and the event feed (the only place technical words appear in the product UI). Pause cards: amber-tinted, centred, beautiful option chips, keyboard friendly. Finale: the dotted line becomes solid all the way, the mint dot pulses, "Your brief is ready."
- **Brief page:** magazine-like layout: big role/city title, outlook badge with reason, summary in Body L, insights as elegant rows with confidence chips and "n postings" (click → evidence drawer), charts restyled (indigo bars, mint median line, rounded ends, no grid clutter), run notes accordion, downloads (JSON, Markdown) and **Print / Save as PDF** with a clean A4 print stylesheet.
- **Briefs (`/app/briefs`) list:** cards with outlook strip, search and filter by outlook/date.

## B12. Settings (`/app/settings`): high-class

Left sub-navigation, right content panels with smooth cross-fade:
- **Profile:** avatar initials on a colour wash, name, email (read-only), member since.
- **Preferences:** default currency, default country, default seniority and work mode (segmented controls), saved instantly with a small "Saved ✓" toast.
- **Memory:** "What SaVi remembers about you": remembered role and location meanings as removable chips, last updated date, **Clear all memory** (confirm dialog with a clear explanation).
- **Privacy:** what is stored, retention, a short plain-language note.
- **Session:** log out (and "log out of all devices" only if the backend supports token versioning via an endpoint; if not, add `POST /api/auth/logout-all` to the backend + contract, or omit the option).
Every panel uses the same card style, spacing and motion.

## B13. Quality gates (must pass before you finish)

1. **Visual QA with screenshots:** add a Playwright script `frontend/scripts/shoot.ts` that captures every page at 1440, 1024 and 390 widths into `docs/screenshots/v2/`. Review each screenshot yourself against this prompt and fix misalignments, overflow, awkward wraps, empty spaces and inconsistent spacing. Repeat until clean.
2. **Performance:** Lighthouse desktop Performance ≥ 90 on `/`, Accessibility ≥ 95, Best Practices ≥ 95, CLS < 0.05; initial landing JS (without the lazy 3D chunk) ≤ 220 KB gzip; no long tasks > 50 ms after load at 4× CPU throttle except the lazy 3D init.
3. **Zero console errors/warnings** on every page in production build.
4. **Accessibility:** keyboard-only pass through signup → scout → pauses → brief; visible focus rings; contrast AA; `aria-live` on the live run.
5. **Functional:** both mock runs and one real run (fixtures/cache) complete end to end with both pauses; refresh mid-run restores state.
6. **Copy check:** search the built site for banned words (`LangGraph|NVIDIA|NIM|MongoDB|FastAPI|Adzuna|LLM|node|GitHub|assessment|revolutionize|seamless|leverage|cutting-edge`) on public pages; fix any hit (the Details panel in the live run is the only allowed exception).
7. Update `docs/AUDIT.md` (Part A) to all Done, update `docs/VALIDATION.md`, push, tag `v2.0.0`.

## B14. Report back

A short summary: audit fixes made, pages redesigned, measured Lighthouse and FPS numbers, screenshots folder path, live Adzuna calls used (should be 0), and the final commit hash.
