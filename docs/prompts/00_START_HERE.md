# SaVi Scout: Start Here

**SaVi Scout**, *Every hiring insight, source-audited.*
An AI talent-market agent (**SAVI**: **S**kills **A**nd **V**acancy **I**ntelligence) built with LangGraph, LangChain, NVIDIA NIM, the Adzuna Jobs API and MongoDB Atlas.

This folder is a complete hand-off pack. Anyone (or any coding agent) with this folder can build the whole product without other context.

## 1. What's in the pack

| File | What it is | Who uses it |
|---|---|---|
| `00_START_HERE.md` | This guide: order, setup, rules | You |
| `01_PRODUCT_BIBLE.md` | The single source of truth: product, agent flow, blackboard, numbers, confidence, outlook, design identity, security, requirements map, the 25-call budget | Every agent, first |
| `02_API_CONTRACT.md` | Binding API + live-event (SSE) contract shared by backend and frontend | Both agents |
| `03_BACKEND_MASTER_PROMPT.md` | Full backend build: SAVI agent graph, nodes, prompts, tools, analysis, API, security, tests, samples, README, write-up | Antigravity |
| `04_FRONTEND_UI_MASTER_PROMPT.md` | Full UI build: design system, pill navbar, 3D Evidence Lattice, landing sections, auth, Mission View, brief page, motion and performance rules | Codex (or Antigravity) |
| `05_TEST_AND_VALIDATE_PROMPT.md` | Integration, 2 real end-to-end test runs, security probes, validation matrix, final push | Antigravity, after 03 + 04 |
| `06_DEPLOY_PROMPT.md` | One-service Render deployment, Atlas network setup, smoke test, interview checklist | Antigravity, after 05 |
| `assets/SaVi_Scout_Workflow.png` / `.pdf` | The end-to-end workflow diagram | Everyone; also goes into `docs/workflow.png` |

## 2. Order of work

```
           ┌──────────────────────────────┐
           │ 1. Set up repo + .env (you)  │
           └──────────────┬───────────────┘
        ┌─────────────────┴─────────────────┐
        ▼                                   ▼
 2a. Antigravity: 03 backend         2b. Codex: 04 frontend
     (in /backend, /docs, /samples)      (in /frontend, mock mode)
        └─────────────────┬─────────────────┘
                          ▼
            3. Antigravity: 05 test + validate
                          ▼
            4. Antigravity: 06 deploy
```

Backend and frontend run **at the same time** without blocking each other: the frontend builds against its mock layer, and both follow `02_API_CONTRACT.md`. If you prefer one tool only, run 03, then 04, then 05, then 06 in Antigravity.

## 3. One-time setup (you)

1. **Rotate the Adzuna key** (it was pasted in a chat): Adzuna dashboard → *Create new key* → use the new key → delete the old one.
2. **Rotate the MongoDB password** if it was ever shared in a chat or image.
3. Create the GitHub repo (public) and clone it. Put this pack's `.md` files in a local folder **outside** the repo, or in `docs/` (they're safe to commit: they contain no secrets).
4. Create `.env` at the repo root from the template in `03_BACKEND_MASTER_PROMPT.md` §2. Fill: `MONGODB_URI`, `NVIDIA_API_KEY`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, and a random `JWT_SECRET` (`python -c "import secrets;print(secrets.token_urlsafe(64))"`).
5. Atlas → Network Access: add your current IP for development.
6. **Never** commit `.env` or the assessment PDF.

## 4. How to start each agent

**Antigravity (backend):** open the repo, attach `01`, `02`, `03` (and the workflow PNG), and send:
> Build the SaVi Scout backend exactly as specified in `03_BACKEND_MASTER_PROMPT.md`. Read `01_PRODUCT_BIBLE.md` and `02_API_CONTRACT.md` fully first. Work only in `/backend`, `/docs`, `/samples` and root config files. Follow the build phases in §17, commit and push after each feature (at least every ~10 minutes of working code), and obey the Adzuna 25-call budget rules in §3. Don't ask me for approval on normal decisions; record them in `docs/DECISIONS.md`. Ask me only before spending live Adzuna calls (show the plan and wait for `y`). The GitHub remote is `<YOUR_GITHUB_REPO_URL>`.

**Codex (frontend):** open the same repo, attach `01`, `02`, `04` (and the workflow PNG), and send:
> Build the SaVi Scout frontend exactly as specified in `04_FRONTEND_UI_MASTER_PROMPT.md`. Read `01_PRODUCT_BIBLE.md` and `02_API_CONTRACT.md` fully first. Work only in `/frontend`. Start in mock mode. Follow the build phases in §17, commit and push after each feature (at least every ~10 minutes of working code), and `git pull --rebase` before each push. Don't ask me for approval on normal decisions; record them in `frontend/DECISIONS.md`. Design references to study for inspiration (don't copy): https://motionsites.ai/3d-websites, https://reactbits.dev/, https://dribbble.com/tags/product-website, https://www.behance.net/search/projects/product%20website%20design

> Note: Dribbble and Behance block automated reading, so agents may not be able to open them. If you have favourite shots from those sites, save 3–6 screenshots into `frontend/design-refs/` and tell the agent to study them.

## 5. The Adzuna budget in one glance

25 live calls total on the trial key. Plan: **12** for recording fixtures (backend phase 2) · **≤ 3** for real test runs (prompt 05) · **≤ 1** for the deploy smoke test · **≥ 9** reserved for the interview. Everything else runs on cache and fixtures. The app shows a banner when it falls back to cached data. Activate Adzuna's paid "API Access" plan before the interview if you can.

## 6. Git rules (both agents)

- Commit and push after every finished feature, and at least every ~10 minutes of working code.
- `git pull --rebase origin main` before pushing; each agent stays in its own folders, so conflicts stay rare.
- Conventional Commits with clear messages.
- Secret scan before every push; never commit `.env`, keys or PDFs.

## 7. Done means

All boxes in the assessment form are backed by evidence in `docs/VALIDATION.md`, both samples are committed, the app is live on Render, and the README lets a stranger clone, configure and run it.
