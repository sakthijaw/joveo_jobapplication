# SaVi Scout: Deployment Prompt

> **Use after `05_TEST_AND_VALIDATE_PROMPT.md` is complete and pushed.** Paste into Antigravity with the repo open.

---

## 0. Target

One **Render Web Service** that builds the React app and serves it from FastAPI (same origin → no cross-site cookies, no CORS, SSE works directly). MongoDB stays on Atlas.

Why not Vercel + Render? Two domains would need cross-site cookies (blocked by many browsers) or a proxy that may cut long SSE streams. One origin is more reliable for the interview.

## 1. Files to add

### `render.yaml` (Blueprint)
```yaml
services:
  - type: web
    name: savi-scout
    runtime: python
    plan: free
    region: singapore
    buildCommand: |
      cd frontend && npm ci && npm run build && cd .. &&
      pip install --upgrade pip && pip install -e backend
    startCommand: uvicorn savi.api.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"
    healthCheckPath: /api/health
    envVars:
      - key: APP_ENV
        value: production
      - key: COOKIE_SECURE
        value: "true"
      - key: PYTHON_VERSION
        value: "3.11.9"
      - key: NODE_VERSION
        value: "20"
      - key: FRONTEND_DIST
        value: frontend/dist
      - key: ADZUNA_MODE
        value: live
      - key: JWT_SECRET
        generateValue: true
      - key: MONGODB_URI
        sync: false
      - key: MONGODB_DB
        value: savi_scout
      - key: NVIDIA_API_KEY
        sync: false
      - key: ADZUNA_APP_ID
        sync: false
      - key: ADZUNA_APP_KEY
        sync: false
      - key: NIM_MAIN_MODEL
        sync: false
      - key: NIM_WORKER_MODEL
        sync: false
      - key: NIM_FALLBACK_MODEL
        sync: false
```
Adjust the build if the backend uses `uv` (install uv in the build command). Verify the Render YAML keys against Render's current docs.

### Backend production behaviour (verify it exists)
- Serves `FRONTEND_DIST` static files with SPA fallback; `/api/*` untouched.
- Security headers + CSP active; HSTS on.
- `--proxy-headers` so rate limiting sees real client IPs (use `X-Forwarded-For` safely).
- Startup: create indexes, verify models (log warnings, don't crash if a model check fails; fall back per §10 of the backend prompt), seed the demo user if missing.

## 2. Steps (tell the user exactly which ones they must click)

1. **MongoDB Atlas → Network Access:** Render free instances have no fixed outbound IP. Add `0.0.0.0/0` (document this trade-off in README; the DB user has access to only the `savi_scout` database and a strong password). If the user upgrades Render, switch to Render's static outbound IPs.
2. **Atlas → Database Access:** confirm a dedicated user with `readWrite` on `savi_scout` only.
3. **Render:** New → Blueprint → connect the GitHub repo → it reads `render.yaml` → fill the `sync: false` secrets in the dashboard (never in git) → Deploy.
4. Wait for the build; open `https://<service>.onrender.com/api/health` → `{"status":"ok"}`.
5. Free tier sleeps after inactivity: the first request can take ~30–60 s. Before the interview, open the site 2 minutes early.

## 3. Post-deploy smoke test (≤ 1 live Adzuna call)

1. Landing loads; 3D hero renders; no console errors; navbar behaviour OK on mobile (use device emulation).
2. **Try the demo** → New scout "Data Analyst · Bangalore" → completes from cache (0 live calls).
3. Sign up a new user → "Engineer · Texas" → clarify + plan pauses work in production → completes (cache/fixtures; 0 live calls if cached).
4. Optional single live check: a new query not in cache (1 live call), only if `GET /api/system/budget` shows ≥ 10 remaining.
5. Check response headers (`curl -I`): HSTS, CSP, X-Frame-Options, nosniff present; cookie flags `HttpOnly; Secure; SameSite=Lax`.

## 4. Finish

- Put the live URL in README (top), in `docs/VALIDATION.md` row 8, and in the write-up.
- Commit `chore(deploy): render blueprint and production notes` and push.
- Report: live URL, remaining Adzuna calls, cold-start note.

## 5. Interview-day checklist (add to README "Demo guide")

- Open the live site 2 minutes early (cold start).
- Budget: check `/api/system/budget`. If low, activate Adzuna's paid "API Access" plan beforehand, or demo with cached queries and say so honestly.
- Have the CLI ready locally as a backup: `python -m savi.cli run --role "<role they give>" --location "<location>" --mode live`.
- Show: graph diagram (`docs/graph.mmd`), state fields (`agent/state.py`), the two interrupts, the routing functions, the fact-slot writer + verifier, and a brief's evidence drawer.
