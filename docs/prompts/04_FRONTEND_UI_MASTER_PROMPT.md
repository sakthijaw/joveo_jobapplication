# SaVi Scout: Frontend & UI Master Prompt

> **Paste this whole file into your coding agent (Codex, or Antigravity if you build everything there).** Also give it `01_PRODUCT_BIBLE.md` and `02_API_CONTRACT.md`. Read both completely first. You own `/frontend` only. Never edit `/backend`.

---

## 0. Your role and the bar

You are a senior product designer-engineer. Build the **SaVi Scout** web app: a premium marketing site (landing, how it works, about), simple auth, and the product app (dashboard, new scout, **Mission View**, brief, settings).

The bar: it should feel like an award-winning product site (calm, precise, expensive), not a template. Every section has its own considered motion. **Zero flicker, zero layout jank, zero console errors.** It must work on a mid-range laptop and a phone.

Work rules:
1. Don't stop to ask for approval on normal design or engineering choices; decide, note it in `frontend/DECISIONS.md`, continue. Ask only when truly blocked.
2. Build against the **mock layer first** (`VITE_USE_MOCKS=true`), so you never wait for the backend. The real API must work by only flipping that flag.
3. **Git:** commit and push after every completed feature and at least every ~10 minutes of work when it builds. `git pull --rebase origin main` first; run `npm run lint && npm run typecheck && npm run build` before pushing. Conventional Commits (`feat(landing): evidence lattice hero`, `fix(mission): sse reconnect`). Never commit `.env*` (except `.env.example`), never commit secrets or PDFs.

## 1. Stack

- **Vite + React 18+ + TypeScript (strict)**, React Router.
- **Tailwind CSS** with design tokens as CSS variables (below). **shadcn/ui** as the base for forms, dialogs, dropdowns, toasts, tabs, sheet/drawer (restyled to our tokens).
- **React Bits** (free, open-source components from reactbits.dev), installed per component with the shadcn CLI in the TypeScript + Tailwind variant:
  `npx shadcn@latest add @react-bits/<ComponentName>-TS-TW`
  (Open each component's page on reactbits.dev first to confirm its exact name, props and dependencies. Use free components only. Restyle every one to our tokens; never ship default demo colours.)
- **Motion** (`motion/react`, formerly Framer Motion) for UI transitions and layout animations.
- **GSAP + ScrollTrigger** for scroll-scrubbed sequences; **Lenis** for smooth scrolling (one instance, synced to ScrollTrigger via `lenis.on('scroll', ScrollTrigger.update)` and `gsap.ticker`).
- **React Three Fiber + @react-three/drei** (+ `three`) for the 3D hero; `@react-three/postprocessing` only if it stays within the performance budget.
- **TanStack Query** for API state; **zod** for runtime validation of API responses and SSE envelopes.
- **Recharts** for charts on the brief page.
- **react-markdown** (no `rehype-raw`) + **DOMPurify** for any rendered Markdown.
- **lucide-react** icons (1.5px stroke).

## 2. Brand

- **Wordmark:** "SaVi" in General Sans Semibold + "Scout" in Instrument Serif Italic, same baseline, tight tracking: **SaVi** *Scout*.
- **Logo mark:** a small rounded square containing a 3×3 dot grid where 4 dots form an upward check-shaped path in indigo, one dot mint (the "verified" fact). Build it as an inline SVG component `<LogoMark/>`, 24px default.
- **Slogan:** *Every hiring insight, source-audited.*
- **Hero line:** Know the talent market *before* you post the job.
- **Voice:** calm, specific, confident; short sentences; no hype ("revolutionary", "game-changing" are banned).

## 3. Design tokens (put in `src/styles/tokens.css`, map into Tailwind)

```css
:root {
  /* surfaces */
  --bg: #FAFAF7;          /* warm paper white: page background */
  --surface: #FFFFFF;     /* cards */
  --surface-2: #F3F2EE;   /* sunken panels, code, inputs */
  --line: #E7E5DF;        /* hairlines */
  --line-strong: #D6D3CB;

  /* ink */
  --ink: #0E0E12;
  --ink-2: #4A4A55;
  --ink-3: #8A8A96;

  /* accent: Signal Indigo */
  --accent: #4338CA;
  --accent-hover: #3730A3;
  --accent-tint: #EEF0FF;
  --accent-glow: rgba(67, 56, 202, 0.18);

  /* verified: Proof Mint (ONLY for verified/checked states) */
  --verified: #0E9F6E;
  --verified-tint: #E6F7F0;

  /* pause: Amber (ONLY when the user's input is needed) */
  --pause: #B45309;
  --pause-tint: #FEF3E2;

  /* confidence tags */
  --conf-high: #0E9F6E;   --conf-high-bg: #E6F7F0;
  --conf-med:  #B45309;   --conf-med-bg:  #FEF3E2;
  --conf-low:  #6B7280;   --conf-low-bg:  #F1F1F3;

  /* outlook */
  --out-fav:  #0E9F6E;
  --out-comp: #4338CA;
  --out-hard: #C2410C;

  --danger: #C2410C;

  /* radii */
  --r-sm: 8px; --r-md: 12px; --r-lg: 20px; --r-xl: 28px; --r-pill: 999px;

  /* shadows: soft, layered, never grey-muddy */
  --shadow-1: 0 1px 2px rgba(14,14,18,.04), 0 1px 1px rgba(14,14,18,.03);
  --shadow-2: 0 8px 24px -8px rgba(14,14,18,.10), 0 2px 6px rgba(14,14,18,.04);
  --shadow-3: 0 24px 60px -20px rgba(14,14,18,.18), 0 8px 20px -10px rgba(14,14,18,.08);

  /* motion */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --dur-micro: 160ms; --dur-ui: 280ms; --dur-reveal: 800ms;
}
```

Dark mode is **not** required (premium white is the identity). Don't add one.

**Subtle texture:** a 2–3% opacity paper-grain noise overlay on `--bg` (static PNG/SVG, `pointer-events:none`, `position:fixed`). A faint 24px dot grid appears only behind the "How it works" and Mission View areas.

## 4. Typography

- Load **General Sans** (Fontshare: weights 400, 500, 600) and **Instrument Serif** (Google Fonts: regular + italic) and **JetBrains Mono** (Google Fonts: 400, 500). `font-display: swap`; preload General Sans 500/600; self-host if CSP requires it.
- Scale (fluid with `clamp`):
  - Display: `clamp(48px, 7vw, 104px)` / 0.95 line-height / -0.035em tracking / General Sans 600
  - H1: `clamp(40px, 5vw, 72px)` / 1.0 / -0.03em
  - H2: `clamp(32px, 3.6vw, 52px)` / 1.05 / -0.025em
  - H3: 24px / 1.2 / -0.01em / 500
  - Body L: 19px / 1.6 · Body: 16px / 1.6 · Small: 14px / 1.5 · Micro/labels: 12px / 1.4 / 0.04em tracking / uppercase / JetBrains Mono
- Accent words in headlines use Instrument Serif Italic at 1.05× size, in `--ink` (not coloured): e.g. "Every number, *verified*."
- Numbers in the product UI use `font-variant-numeric: tabular-nums`.

## 5. Global layout

- Max content width 1200px; gutters 24px (mobile) / 40px (desktop). Section vertical rhythm 140–180px desktop, 96px mobile.
- 12-column grid; generous whitespace; asymmetric compositions are welcome.

### 5.1 Navbar (floating pill, the signature element)
- Fixed, centred, `top: 16px`, width `min(960px, calc(100% - 32px))`, height 60px, `border-radius: var(--r-pill)`, 1px `--line` border, `--shadow-2`.
- Background: `rgba(255,255,255,0.62)` with `backdrop-filter: blur(14px) saturate(140%)`. On scroll past 24px: blur → 20px, background alpha → 0.78, height → 54px, shadow → `--shadow-3` (animated 280ms ease-out).
- **Hide on scroll down, reveal on scroll up** (translateY(-120%) ↔ 0, 320ms), never hiding while the mobile menu is open or within the first 200px.
- Left: `<LogoMark/>` + wordmark. Centre: links **Product · How it works · Security · About**, each with a sliding pill highlight that follows the hovered link (Motion `layoutId`). Right: **Log in** (ghost) and **Start scouting** (solid indigo pill with a subtle `StarBorder` or shine on hover).
- In the app area the same pill shows: wordmark · **Dashboard · New scout · History** · budget chip (e.g. "Live data 16/25") · avatar menu.
- Mobile: pill keeps logo + a menu button; menu opens as a full-width rounded sheet below the pill with staggered links (Motion), focus-trapped, `Esc` closes.
- Under the hero headline (not inside the navbar) show the slogan as a small mono-label line with a mint dot: `● EVERY HIRING INSIGHT, SOURCE-AUDITED.`

### 5.2 Footer (full, rich)
- Top: a CTA band: "Scout your next role in minutes." + **Start scouting** + **Try the demo**.
- Middle: 4 columns: **Product** (How it works, Security, Sample brief, Try demo) · **Resources** (Docs/README on GitHub, API contract, Write-up) · **Built with** (LangGraph, NVIDIA NIM, Adzuna, MongoDB Atlas) · **Company** (About, Contact (mailto placeholder), Privacy, Terms).
- A small live status line: green dot + "All systems normal" (from `/api/health`), and the Adzuna mode chip.
- Bottom: a **giant outlined wordmark** "SaVi Scout" spanning the full width (SVG text with 1px `--line-strong` stroke, no fill), which fills with indigo from left to right as it scrolls into view (clip-path reveal, GSAP scrub). Below it: © year, slogan, "Back to top ↑" (smooth Lenis scroll).

## 6. Pages and routes

| Route | Page | Auth |
|---|---|---|
| `/` | Landing | public |
| `/how-it-works` | How it works | public |
| `/security` | Security & trust | public |
| `/about` | About | public |
| `/login` | Log in | public (redirect to `/app` if logged in) |
| `/signup` | Sign up | public |
| `/app` | Dashboard | protected |
| `/app/new` | New scout | protected |
| `/app/runs/:runId` | Mission View | protected |
| `/app/briefs/:runId` | Brief | protected |
| `/app/history` | All runs | protected |
| `/app/settings` | Settings & memory | protected |
| `*` | 404 with a small particle animation and "Back home" | public |

Route transitions: a 360ms fade + 12px rise via Motion `AnimatePresence`; the navbar persists (no remount). Scroll restores to top on route change.

## 7. Landing page (`/`): section by section

Story arc: **raw noise → clean evidence → verified brief**. One persistent 3D canvas (the Evidence Lattice) sits behind the hero and the "How it works" story and morphs with scroll.

### 7.1 Hero
- Layout: left 6 columns text, right/back the 3D scene (full-bleed canvas, `position: sticky` within the hero+story wrapper).
- Eyebrow (mono label): `AI TALENT MARKET AGENT · LANGGRAPH + NVIDIA NIM`
- H1 (Display): "Know the talent market *before* you post the job." Animate with React Bits **SplitText** (words rise 24px + fade, 40ms stagger, ease-out, once).
- Slogan line (mint dot + mono): `EVERY HIRING INSIGHT, SOURCE-AUDITED.`
- Sub (Body L, `--ink-2`, max 46ch): "SaVi reads real job postings, asks you what it needs, and hands you a market brief where every number links back to its source."
- CTAs: **Start scouting** (indigo pill, React Bits **Magnet** with low strength 0.2) and **Try the demo** (ghost pill with arrow that nudges right on hover).
- Under CTAs: a live "example query" pill using React Bits **RotatingText**: "Data Analyst · Bangalore" → "Engineer · Texas" → "Nurse · London" → "DevOps Engineer · Pune" (2.4s each).
- Trust row (micro, muted): "Real postings from Adzuna · Every figure fact-checked · You approve the plan".
- Scroll cue: a thin 32px line that draws downward on loop (2s), hidden after first scroll.

### 7.2 The Evidence Lattice (3D, React Three Fiber)
Concept: each particle is a job posting. Scroll drives four states (scrubbed with ScrollTrigger over the hero + story section; state stored in a ref, not React state, to avoid re-renders):

| Scroll progress | State | Visual |
|---|---|---|
| 0.00–0.20 | **Noise** | ~6,000 instanced points (2,500 on mobile) drifting in a soft 3D cloud (curl-noise motion), ink-grey with 25% opacity, a few indigo |
| 0.20–0.45 | **Clean** | duplicates fade out (≈ 15% of points dissolve); the rest snap onto a calm 3D lattice grid (lerp positions, ease-in-out) |
| 0.45–0.75 | **Cluster** | points regroup into 5–7 glowing "skill constellations" (spheres of points), each labelled in HTML overlay chips (drei `<Html>`) like "SQL 68%", "Python 54%", "Power BI 41%"; thin lines connect nearby points |
| 0.75–1.00 | **Brief** | constellations collapse into a single floating glass card (rounded box with `MeshPhysicalMaterial`: transmission ~0.9, roughness 0.15, thin indigo edge) that shows a tiny brief texture; a mint check pulses once when it lands |

Implementation requirements:
- `InstancedMesh` or `Points` with a custom shader material (position targets as attributes; one `uProgress` uniform; GPU interpolation). No per-frame React state.
- `dpr={[1, 1.75]}`, `frameloop="demand"` when idle; invalidate on scroll and pointer move. Pause rendering when the canvas is off-screen (IntersectionObserver).
- Gentle pointer parallax (camera rotates ≤ 4°, damped).
- Colours: points `#0E0E12` at low opacity, accents `#4338CA`, final verified pulse `#0E9F6E`. White background stays white (no fog colour mismatch).
- Fallbacks: `prefers-reduced-motion` → a static, beautifully composed SVG of the lattice + card; no WebGL → same SVG; low-power (`navigator.hardwareConcurrency <= 4` or small screens) → reduced particle count.
- Lazy-load the 3D bundle (`React.lazy` + `Suspense` with the static SVG as fallback) so the hero text paints immediately (LCP < 2.5s).

### 7.3 The problem
- H2: "Every campaign starts with the same three questions."
- Three cards (React Bits **SpotlightCard**, spotlight tinted `--accent-glow`): "How competitive is this role here?" · "What should we pay?" · "Which skills should the ad lead with?"
- A big counter: "Hours per role" → **CountUp** from "4 h" to "4 min" with a strike-through animation on "4 h" (scroll-triggered, once).

### 7.4 How SAVI works (pinned scroll story)
- The section pins for ~300vh while the 3D lattice performs its states (7.2). On the left, a vertical progress rail with 6 stations that fill in as you scroll: **Ask → Plan → Collect → Clean → Count → Check**. Each station reveals a 1–2 line caption (React Bits **BlurText**), e.g.
  - Ask: "Vague request? SAVI asks 1–3 sharp questions and waits for you."
  - Plan: "It drafts the search plan. You approve or edit it."
  - Collect: "It calls the jobs API itself and caches every result."
  - Clean: "Duplicates and look-alike jobs are removed."
  - Count: "Python, not the LLM, computes every number."
  - Check: "A fact-checker verifies every figure before you see it."
- Mobile: no pinning; stacked cards with simple reveals.

### 7.5 "SAVI never guesses a number" (the signature demo)
- H2: "Every number, *verified*."
- A large card showing a sentence being written: "Median pay for Data Analysts in Bangalore is `{F7}`, based on `{F5}` disclosed salaries."
- On scroll into view: each `{F#}` chip (mono, indigo-tint pill) flips into the value using React Bits **DecryptedText** ("₹7.8L", "64"), then a mint ✓ appears next to it. Hovering a value opens a small popover: "Fact F7 · median of 64 disclosed, non-predicted salaries · 64 postings" with 3 example posting rows.
- Side note in small text: "The LLM writes words. Python computes numbers. A verifier checks both."

### 7.6 "You stay in control" (the two pauses)
- Two stacked UI mock cards (real components, not images) that animate in sequence:
  1. Clarify card (amber accent): "Which kind of engineer do you mean?" with option chips; a cursor dot taps "Software Engineer"; card collapses with a check.
  2. Plan card: title variants as editable chips, location, date range; a chip gets added ("Backend Developer"); **Approve plan** button pulses once.
- Caption: "Two deliberate pauses. Nothing is fetched until you approve the plan."

### 7.7 The brief, previewed
- React Bits **MagicBento**-style grid (restyled: white cards, hairline borders, very subtle star/particle effect off or minimal), cells:
  - Hiring outlook (big badge "Competitive" + one-line reason)
  - Salary band (mini range bar P25–median–P75)
  - Top skills (5 horizontal bars with shares)
  - Demand (postings count + mini sparkline of recency buckets)
  - Confidence legend (High / Medium / Low chips explained)
  - Run notes (questions asked, retries, sources)
- Each cell tilts ≤ 3° on hover (React Bits **TiltedCard** or a light custom tilt), no glare overload.

### 7.8 Built for HR, open for engineers
- A toggle (segmented control) **Simple ⟷ Technical** that switches a mini Mission View rail between "Collecting job posts · 214 found" and "fetch_agent → search_jobs(what='Data Analyst', page=3) · cache hit". Shows the dual-audience design.

### 7.9 Security & trust
- H2: "Built like it handles real data."
- 11 guards as a tidy grid of small cards with lucide icons (Lock, ShieldCheck, KeyRound, Gauge, FileLock2, ScanSearch, Scale, Eye, Database, Timer, GitBranch), each one line. Staggered fade-up. Link: "Read the security notes →" `/security`.

### 7.10 Built with
- React Bits **LogoLoop** (slow, pauses on hover) of text logos/wordmarks: LangGraph · LangChain · NVIDIA NIM · Adzuna · MongoDB Atlas · FastAPI · React · Three.js. Use plain text wordmarks (no third-party logo images) to avoid trademark issues.

### 7.11 Final CTA
- Huge line with React Bits **ScrollFloat** or **ScrollReveal**: "Scout *smarter*." + buttons. Background: a very soft indigo radial glow (opacity ≤ 0.12), no harsh gradients.

### 7.12 Footer (see 5.2)

## 8. Other public pages

- **How it works (`/how-it-works`):** interactive vertical timeline of the 12 steps (from the bible §6). Each step: number, plain name, technical name (mono), what it writes to the blackboard, and a small illustration. A sticky mini-map on the right. Include the workflow image `docs/workflow.png` (copy to `public/`) at the end, zoomable in a lightbox. Include "The two decisions" explainer with tiny diagrams.
- **Security (`/security`):** the 11 guards with 2–3 sentence explanations each, plus "What we store and for how long".
- **About (`/about`):** what SAVI stands for (**S**kills **A**nd **V**acancy **I**ntelligence) with an animated acronym reveal; the problem; three principles (Evidence first · Human in the loop · Honest uncertainty); the stack; a "Limitations we're honest about" list.

## 9. Auth pages (`/login`, `/signup`)

- Split layout: left a calm panel with the slowly breathing lattice (static/very light canvas or SVG) and a quote-style line "Every hiring insight, source-audited."; right the form card.
- Sign up: Name, Email, Password (+ show/hide, strength hint: ≥ 10 chars with a letter and a digit). No OTP, no email verification. Login: Email, Password.
- **Try the demo** button on both pages (calls `POST /api/auth/demo`).
- Inline validation with zod; server errors shown in a friendly inline message; generic login error text from the API. Disable the submit button while pending; show a spinner inside the button.
- Fetch the CSRF token (`GET /api/auth/csrf`) on app load and send `X-CSRF-Token` on every mutating request. Cookies are httpOnly; never store tokens in localStorage.

## 10. App area

### 10.1 Shell
Same floating pill navbar (app variant). Content area max 1280px. Toasts bottom-right (shadcn Sonner). A slim banner appears under the navbar when `/api/system/budget` says `cache_only` or remaining ≤ 5: "Live job data limit reached; SaVi is using cached postings." (amber tint, dismissible per session).

### 10.2 Dashboard (`/app`)
- Greeting "Good afternoon, Priya." (time-based) + **New scout** button.
- Cards: recent briefs (role · location · outlook badge · date · "Open"), memory summary ("Default currency INR · 'Engineer' = Software Engineer"), live data budget meter (CountUp + thin progress bar).
- Empty state: an illustration of a single particle and "Your first brief is one question away." + example chips.

### 10.3 New scout (`/app/new`)
- A focused single card: **Role**, **Location** (both required), then "More options" accordion: Seniority (segmented), Work mode (segmented), Currency (select, defaulted from memory), Notes (≤ 300 chars with counter).
- Example chips fill the form ("Data Analyst · Bangalore", "Engineer · Texas").
- Validate per contract; submit → `POST /api/runs` → navigate to `/app/runs/:runId`.

### 10.4 Mission View (`/app/runs/:runId`): the most important screen

Purpose: anyone (HR or engineer) understands what SAVI is doing right now. Not a log.

**Layout (desktop, 3 columns):**
- **Left: Journey Rail (260px).** 9 stations (from the contract §6): Read → Clarify → Plan → Collect → Clean → Read posts → Count → Write → Check. Each station: circle (idle hairline / active indigo ring with a slow breathing pulse / done mint check / paused amber), plain label, and a tiny live metric (e.g. "214 found"). Loops (broaden, rewrite) show a small ↻ badge with the attempt number on the station. Clicking a done station scrolls the activity feed to it.
- **Centre: Stage Canvas (flex).** One animated scene per stage (Motion + light SVG/Canvas, no WebGL needed here):
  1. **Read** – the request types itself into a card; parsed fields (role, location, country, currency) pop in as chips; "recalled from memory" chips glow softly.
  2. **Clarify** – canvas dims; the amber **Question Card** slides up (see Pauses below).
  3. **Plan** – plan card assembles: title variant chips fly in, location pin, date range bar; then the **Plan Approval Card** (pause).
  4. **Collect** – job-post mini cards (from `posting_sample`) drop into a stack; a big counter ticks (`postings_update.raw`); a small "source" tag shows live / cache / fixture per call (from `tool_called`/`tool_result`); a page indicator "Software Engineer · page 3/5".
  5. **Clean** – duplicate cards shake and fade; look-alikes slide out to a "removed" tray; counters: unique / duplicates removed / not relevant; if `retry_started`: a widening ring animation and a note "Widening the search: added 3 synonyms, 60 days".
  6. **Read posts** – batches appear as N small tiles (from `batch_dispatched`) that fill in parallel (`batch_completed`); skill chips float up into a cloud; on `skill_merged`, two chips ("Postgres", "PostgreSQL") visibly merge into one.
  7. **Count** – salary histogram bars grow (from `stats_ready.salary_histogram`), median line drops in, top skills bars race; each new `fact_added` pins a fact card to the Blackboard (right).
  8. **Write** – the brief summary types in with fact chips (`{F7}` style chips that settle into values when `brief_section` arrives).
  9. **Check** – each number in the draft gets a mint tick in sequence (`verification.checks`); if a check fails, a red underline appears and the station shows "Rewrite 1"; `fallback_used` shows a small "Switched to backup model" note. Finale: a mint check burst (subtle, 600ms), then a card "Your brief is ready" with **Open brief**.
- **Right: Evidence Blackboard (320px).** A pin-board of fact cards appearing live (`fact_added`): ID (mono), label, display value, `n postings`, confidence chip. Above them, small "board sections" that fill as the run proceeds: Request · Q&A · Plan · Postings · Facts · Brief. This is the blackboard concept made visible.
- **Bottom bar:** elapsed time, postings count, API calls (live / cached), LLM model in use (Technical view), and a **Simple ⟷ Technical** toggle. Technical view swaps labels for node IDs (`fetch_agent`, `clean`…) and shows a collapsible raw event feed (virtualised list, mono).

**Pauses (interrupt events):**
- **Question Card (clarify):** amber left accent bar (no rounded single-side border: use a full-border card with an amber 4px inset stripe element), title "SAVI needs a quick answer", each question with its `why` line, options as large selectable chips (keyboard navigable), optional free-text input, **Continue** button. Validate non-empty; vague answers are allowed (the agent handles them). Submit → `POST /resume {kind:"clarify"}` → card collapses with a check; the rail continues.
- **Plan Approval Card:** shows the plan with editable controls for `editable_fields`: title variants (chip input; add/remove; max 6), exclude keywords, location, country (select), date range (segmented 7/14/30/60/90), target postings (slider 30–300), pages per title (1–5). Buttons: **Approve plan** (primary) and **Save edits & continue** (appears only when something changed). Show "Nothing is fetched until you approve" as helper text.
- While paused, the browser tab title shows "● Waiting for you · SaVi Scout".

**Streaming logic:**
- `EventSource('/api/runs/:id/events')` (cookies sent same-origin). Parse with zod; unknown types are ignored safely. Keep `lastSeq`; on error, reconnect with backoff (1s, 2s, 5s, max 10s) using `?after=lastSeq`. On page refresh, the full run replays quickly: apply events without animation delay up to the latest `seq`, then animate live events normally.
- A pure reducer `missionReducer(state, envelope)` drives the whole screen (testable; no animation logic inside it).
- Respect `prefers-reduced-motion`: replace movement with fades; counters jump.

**Mobile:** rail becomes a horizontal scrollable stepper at the top; Blackboard becomes a bottom sheet ("Evidence · 14 facts").

### 10.5 Brief (`/app/briefs/:runId`)
- Header: role · location · data window; outlook badge (colour by label) with the one-line reason; buttons **Download JSON**, **Download Markdown**, **Copy summary**.
- Summary paragraph (Body L).
- **Insights list:** each row shows the statement, confidence chip (High/Medium/Low with tooltip "Why this confidence: …"), "n postings" link. Clicking opens a right **Evidence Drawer** (`GET /evidence/:insightId`): postings list (title, company, location, date, salary or "not disclosed"/"estimated by Adzuna (excluded)", external link `rel="noopener noreferrer nofollow"`).
- **Recommendations card:** suggested title (+ rationale), salary band visual (P25–median–P75 bar with labels), lead skills (top 5 bars).
- **Charts:** salary histogram (Recharts, indigo bars, median reference line), top skills horizontal bar chart, top employers list, recency buckets.
- **Run notes** accordion: questions & answers, plan used, postings funnel (fetched → unique → relevant → analysed, as a small funnel graphic), retries, API calls, models, fallback used, warnings, fairness removals.
- **Facts table** (collapsible, mono IDs, sortable).
- Print stylesheet: the brief prints cleanly on A4 (hide navbar, footer, buttons).

### 10.6 History (`/app/history`) and Settings (`/app/settings`)
- History: table of runs (role, location, status chip, outlook, created), filters by status, pagination via cursor.
- Settings: profile (name/email read-only), **Memory**: currency, default country, remembered role and location meanings (each removable), **Clear all memory** (confirm dialog) → `DELETE /api/me/preferences`; **Log out**.

## 11. Motion system rules (no flicker, no bugs)

1. Animate only `transform` and `opacity` (and `clip-path` for reveals). Never animate `width/height/top/left/box-shadow` on scroll.
2. One Lenis instance; GSAP ScrollTrigger refresh after fonts load (`document.fonts.ready`) and after images load. Kill all ScrollTriggers on route unmount (`useGSAP` with scope + cleanup).
3. Reveal-once for text; scrub only for the pinned story, lattice and footer wordmark.
4. Use `will-change` only during animation; remove after.
5. Pre-size every media/canvas container (no CLS). Reserve space for async content with skeletons.
6. Avoid hydration-style flashes: initial states for animated elements are set in CSS (e.g. `opacity:0; transform:translateY(24px)`) only when JS is enabled (`.js` class on `<html>`), so no flash of unstyled-then-hidden content.
7. Durations: micro 160ms, UI 280ms, reveals 800ms, staggers 40–60ms. Easing `--ease-out` for entrances, `--ease-in-out` for scrubbed transitions.
8. `prefers-reduced-motion: reduce` → disable Lenis smoothing, pinning and 3D motion; keep simple fades.
9. Every React Bits component must be wrapped in our own component (`src/components/fx/*`) so props/tokens are centralised and the component can be swapped.

## 12. Accessibility

- WCAG 2.2 AA contrast (check accent on white and text on tints). Visible focus rings (2px indigo + 2px offset, rounded).
- All interactive elements reachable by keyboard; pause cards trap focus while open and announce via `aria-live="polite"` ("SAVI needs your answer").
- Mission View has an `aria-live` region summarising progress every stage change in plain words.
- Alt text for images; the 3D canvas is `aria-hidden` with a text equivalent nearby.

## 13. Performance budget

- Lighthouse (desktop): Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95.
- Initial JS (landing, excluding the lazy 3D chunk) ≤ 220 KB gzip. Code-split routes; lazy-load Recharts and the 3D scene.
- 3D: ≤ 6,000 points desktop; steady 60fps on an M1/i5 laptop; pause off-screen.
- Fonts: subset where possible; preload the two heading weights.

## 14. Frontend security

- Never put secrets in frontend code or `VITE_*` variables (only `VITE_API_BASE_URL` and `VITE_USE_MOCKS`).
- Cookies are httpOnly; only the CSRF token is read from the `savi_csrf` cookie or the csrf endpoint.
- Render posting text and brief text as plain text; any Markdown goes through react-markdown without raw HTML + DOMPurify.
- External links: `target="_blank" rel="noopener noreferrer nofollow"`.
- Validate API data with zod before use; show a friendly error state on schema mismatch (and log to console in development only).
- A protected-route guard (`/api/auth/me`) with a skeleton while checking; redirect to `/login?next=...`.

## 15. Mock layer (`src/mocks/`)

- `VITE_USE_MOCKS=true` swaps the API client for an in-memory implementation of every contract endpoint (auth, runs, briefs, prefs, system).
- `run_clear.jsonl` and `run_ambiguous.jsonl` scripted event streams (write them yourself from the contract, realistic values; ~120 postings for the clear run; the ambiguous run has a 2-question clarify pause, a plan pause and one broaden retry). The mock SSE replays them with realistic delays (100–900 ms) and **waits at interrupts until the user resumes**.
- Mock briefs `brief_clear.json`, `brief_ambiguous.json` valid against the `MarketBrief` type.
- Later, the backend's `samples/*/events.jsonl` and `brief.json` can replace these files one-to-one.

## 16. Project structure

```
frontend/
├─ index.html
├─ vite.config.ts           # dev proxy: /api → http://localhost:8000
├─ tailwind.config.ts  postcss.config.js  components.json (shadcn)
├─ public/ workflow.png og-image.png favicon.svg noise.png
└─ src/
   ├─ main.tsx  App.tsx  router.tsx
   ├─ styles/ tokens.css globals.css
   ├─ lib/ api.ts (fetch wrapper with CSRF + error envelope) sse.ts schemas.ts (zod from contract) format.ts
   ├─ hooks/ useAuth.ts useRun.ts useMission.ts useBudget.ts useLenis.ts useReducedMotion.ts
   ├─ state/ missionReducer.ts
   ├─ components/
   │  ├─ brand/ LogoMark.tsx Wordmark.tsx
   │  ├─ layout/ PillNavbar.tsx Footer.tsx AppShell.tsx BudgetBanner.tsx
   │  ├─ fx/ (wrappers around React Bits + custom effects)
   │  ├─ three/ EvidenceLattice.tsx latticeShader.ts LatticeFallback.svg.tsx
   │  ├─ landing/ Hero.tsx Problem.tsx HowItWorksStory.tsx NeverGuesses.tsx InControl.tsx BriefPreview.tsx DualView.tsx SecurityGrid.tsx BuiltWith.tsx FinalCta.tsx
   │  ├─ mission/ JourneyRail.tsx StageCanvas.tsx stages/*.tsx QuestionCard.tsx PlanApprovalCard.tsx Blackboard.tsx MissionBottomBar.tsx EventFeed.tsx
   │  ├─ brief/ OutlookBadge.tsx InsightRow.tsx EvidenceDrawer.tsx SalaryBand.tsx Charts.tsx RunNotes.tsx FactsTable.tsx
   │  └─ ui/ (shadcn)
   ├─ pages/ Landing.tsx HowItWorks.tsx Security.tsx About.tsx Login.tsx Signup.tsx Dashboard.tsx NewScout.tsx Mission.tsx Brief.tsx History.tsx Settings.tsx NotFound.tsx
   └─ mocks/ handlers.ts mockSse.ts run_clear.jsonl run_ambiguous.jsonl brief_clear.json brief_ambiguous.json
```

## 17. Build phases (commit + push after each)

1. Scaffold: Vite + TS + Tailwind + shadcn + tokens + fonts + router + lint/typecheck scripts + `.env.example`. Commit.
2. Brand + Pill Navbar + Footer + page shells + route transitions + Lenis. Commit.
3. Landing sections 7.1, 7.3, 7.5–7.11 (without 3D). Commit.
4. Evidence Lattice 3D + pinned story (7.2, 7.4) with fallbacks and performance checks. Commit.
5. Public pages How it works, Security, About. Commit.
6. API client, zod schemas, mock layer, auth pages, protected routes. Commit.
7. Dashboard, New scout, History, Settings. Commit.
8. Mission View (reducer, rail, stage canvas, pauses, blackboard, SSE reconnect/replay). Commit.
9. Brief page (insights, evidence drawer, charts, run notes, downloads, print). Commit.
10. Polish: a11y pass, reduced motion, mobile, Lighthouse, zero console errors, `npm run build` clean. Commit.

## 18. Definition of done

- [ ] Landing scrolls smoothly at 60fps with no flicker; 3D degrades gracefully; reduced-motion works.
- [ ] Pill navbar blur/shrink/hide-on-scroll works on desktop and mobile.
- [ ] Full footer with animated giant wordmark.
- [ ] Mock mode: both scripted runs play end to end, including both pauses and a retry; refresh mid-run replays correctly.
- [ ] Real mode (`VITE_USE_MOCKS=false` with the backend running): signup, login, demo, new scout, Mission View with real SSE, both pauses, brief, evidence drawer, downloads, settings memory clear.
- [ ] Lighthouse targets met; `npm run build` with zero warnings that matter; zero console errors.
- [ ] Everything committed and pushed with meaningful messages.
