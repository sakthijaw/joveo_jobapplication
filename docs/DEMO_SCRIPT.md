# SaVi Scout: Demo Script (2 to 3 minutes)

Record at 1440 px wide. Use fixtures mode so the run is fast and uses no live Adzuna calls. Keep `docs/diagrams/d2_agent_graph.mmd` rendered (GitHub README) in a tab.

| Time | Show | Say |
|---|---|---|
| 0:00 to 0:15 | Landing page | "Recruiters ask what the market looks like for a role. SaVi Scout answers with a brief where every number is traceable to a real posting." |
| 0:15 to 0:45 | README agent graph (D2) | "One LangGraph StateGraph, fifteen nodes. Amber nodes pause for the user. Two conditional edges: ambiguous goes to clarify, too few postings goes to broaden, at most twice. Dispatch fans out with Send to parallel extract workers." |
| 0:45 to 1:15 | Code: `state.py` then `routing.py`, then `clarify.py` line 95 and `runner.py` line 135 | "The state is the evidence blackboard. Routing is five small functions. `interrupt()` pauses and the checkpointer in Mongo saves everything. Resume is `Command(resume=...)` on the same thread id." |
| 1:15 to 1:45 | Live run: Engineer, Texas. Pick Software Engineer, Austin. Edit the plan (add a title or change the window). Approve. Watch the Mission view | "Generic role and a whole state trigger the first pause, before any API call. The second pause lets me edit the search. Now the agent fetches, cleans and analyses in parallel." |
| 1:45 to 2:20 | The brief. Click a number to open the evidence drawer | "The model never writes a number. It writes slots like F7. Python computes each value with its posting IDs, a verifier checks eight rules, and the code fills in the values. Clicking a number shows the postings behind it." |
| 2:20 to 2:45 | Settings or run notes: retries, fallback, budget | "Thin data widens the search twice. Bad model output retries, then uses a fallback model, then a safe template. Adzuna calls are budgeted with a ledger and cache. Security covers CSRF, rate limits, Argon2id and injection fencing." |
| 2:45 to 3:00 | README limitations section | "Limits: Adzuna snippets are truncated, the outlook measures demand only, and the trial key allows 25 live calls. Next: full descriptions, supply signals and an evaluation harness." |

## 60-second "agent running" cut

| Time | Show | Say |
|---|---|---|
| 0:00 to 0:10 | Submit "Data Analyst, Bangalore" | "A clear request skips the clarifying question." |
| 0:10 to 0:25 | Plan card, approve | "Second pause: I approve the search plan." |
| 0:25 to 0:50 | Mission view: tools, cleaning counts, parallel batches, facts appearing | "Postings are cleaned, split into batches, read in parallel, and turned into facts with sources." |
| 0:50 to 1:00 | Open brief | "Every figure here links to its postings." |
