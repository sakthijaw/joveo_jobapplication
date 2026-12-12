# SaVi Scout: Write-Up

*Every hiring insight, source-audited.* A human-in-the-loop LangGraph agent that turns a request such as "Engineer, Texas" into a talent-market brief where every number traces to real Adzuna postings.

## Architecture

One `StateGraph` of fifteen nodes runs over one typed state, the evidence blackboard (`SaviState`). I chose a single agent with specialist nodes over several cooperating agents because one checkpointed state is easier to replay, verify and explain, and routing stays visible as five small functions.

```
intake > clarity_gate > [clarify: PAUSE] > plan > [approve_plan: PAUSE] > fetch_agent <> tools
  > clean > [broaden, at most 2x, back to fetch_agent] > dispatch > Send x N extract_batch
  > compute_facts > write_brief <> verify_brief > finalize
```

The core decision is a division of labour: the LLM handles language (intake, plan, tool calling, reading snippets, writing prose) and Python computes every number. The writer only emits fact slots such as `{F7}`; `compute_facts` produces each value with the posting IDs behind it, `verify_brief` rejects raw digits, unknown slots and unfair phrasing, and `finalize` substitutes the computed values. `Send` fans postings out in batches of 40 to parallel workers whose results merge through an `operator.add` reducer. MongoDB holds both the checkpointer and the Store, so pauses survive a restart and user memory shares one database. Full diagrams: [ARCHITECTURE.md](ARCHITECTURE.md).

## Human-in-the-loop

The agent pauses twice, both before any Adzuna call is spent, because the trial key allows only 25. Pause 1 (`clarify`) fires when deterministic rules flag a generic role, a state-wide location or an unknown country; the questions are templated and recalled preferences are offered first. A vague answer does not count as resolved, and after two rounds the agent proceeds with a stated assumption. Pause 2 (`approve_plan`) shows the search plan so the user can edit titles, exclusions, location and window.

Each pause calls `interrupt()`. The checkpoint is written by `MongoDBSaver`, and the API publishes the `interrupt` event only after the paused status is durable. Resume is `Command(resume=...)` on the same `thread_id` (`user_id:run_id`) after an ownership check. Events are persisted with sequence numbers, so a browser refresh replays the stream and shows the same card.

## Failure modes

1. **Truncated snippets.** Adzuna returns partial descriptions, so skill counts are lower bounds. Mitigation: skills are counted once per posting and the brief says what the data covers.
2. **Relevance errors.** Look-alike titles can slip through or good ones be dropped. Mitigation: fuzzy gate plus a worker second opinion; removed counts are reported.
3. **Salary period guesses.** Pay without a stated period is inferred by magnitude and can be wrong near thresholds. Mitigation: explicit text first, then the worker hint; every inference is listed in the run notes; predicted salaries are excluded.
4. **Thin markets.** Niche roles in small cities may stay below 30 postings after two widenings. Mitigation: a `THIN_DATA` warning and Low confidence, never padding.
5. **Demand-only outlook.** Postings measure demand, not talent supply. Mitigation: the score is labelled a demand-side proxy.
6. **Misleading nuance.** The verifier checks numbers and banned phrases, not tone, so an insight can be technically correct and still read oddly. Mitigation: fixed insight structure and short statements; no mitigation for subtle framing.
7. **Clarity rules.** Rules may over-ask or under-ask for unusual roles. Mitigation: a two-round cap and an editable plan.
8. **Trial budget.** Live data is limited to 25 calls. Mitigation: cache first, fixtures mode, an atomic ledger and a circuit breaker.

## What's next

- A licensed full-description source for complete skill extraction.
- Supply-side signals such as applicants per posting.
- Salary and demand snapshots over time.
- An evaluation harness with labelled briefs across many roles.
- Side-by-side comparison of several locations.
- Per-client brief templates.
- Tracing and observability for every node and model call.
