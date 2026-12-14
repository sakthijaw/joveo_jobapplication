# Samples

Two committed runs of the real graph, recorded from the fixture data in `backend/fixtures/adzuna/` (zero live Adzuna calls). Each folder holds `request.json`, `questions.json`, `plan.json`, `brief.json`, `brief.md`, `events.jsonl` (the SSE stream) and its own `README.md`.

| Sample | Request | What happened | Files |
|---|---|---|---|
| [`01_clear_data_analyst_bangalore`](01_clear_data_analyst_bangalore/) | Data Analyst, Bangalore | Clear request: no clarifying questions, only the plan pause. 250 postings fetched, 47 relevant, 5 title variants, no retries. Two salaries disclosed, so compensation is Low confidence | [brief.md](01_clear_data_analyst_bangalore/brief.md), [brief.json](01_clear_data_analyst_bangalore/brief.json), [questions.json](01_clear_data_analyst_bangalore/questions.json) |
| [`02_ambiguous_engineer_texas`](02_ambiguous_engineer_texas/) | Engineer, Texas | Ambiguous role and state-wide location: Pause 1 asked two questions (answered "Software Engineer" and "Austin"), resumed on the same thread, then Pause 2 approved the plan. 48 relevant postings, verified on the first attempt | [brief.md](02_ambiguous_engineer_texas/brief.md), [brief.json](02_ambiguous_engineer_texas/brief.json), [questions.json](02_ambiguous_engineer_texas/questions.json) |

## Honest notes

- **Sample 01 used the template brief.** The writer failed verification four times, so `run_notes.fallback_used` is true and the warning `BRIEF_TEMPLATE_FALLBACK` is recorded. The numbers are still computed and verified, but the wording is the deterministic template, not model prose. Sample 02 is the better example of the normal path.
- Both samples carry the warning `FIXTURE_SUBSTITUTED`: the data came from recorded fixtures, not a live Adzuna call.
- Sample 02's questions were answered with clear values. A vague first answer (for example "not sure") is covered by `test_vague_answer_does_not_mark_role_resolved` and the second-round rule, but is not recorded in a committed sample.
- Samples 03 (200+ postings) and 04 (niche role with retries) are not committed. Their behaviour is covered by `test_200_plus_postings_dispatches_multiple_send_batches` and `test_niche_request_triggers_two_retries_and_warnings`.

## Number audit

`python scripts/audit_brief_numbers.py` checks that every number in each brief's text matches a computed fact:

| Sample | Status | Details |
|---|---|---|
| 01_clear_data_analyst_bangalore | PASS | All text numbers match facts[] |
| 02_ambiguous_engineer_texas | PASS | All text numbers match facts[] |
