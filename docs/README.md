# Documentation index

| Document | What it is |
|---|---|
| [WRITEUP.md](WRITEUP.md) | One-page write-up: architecture, human-in-the-loop, failure modes, what's next |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Deep dive with the Mermaid diagrams, node and routing reference, trade-offs |
| [STATE.md](STATE.md) | Every field of the typed state, with reducers, writers and readers |
| [PROMPTS.md](PROMPTS.md) | Every LLM prompt, schema, guardrail and retry path |
| [SECURITY.md](SECURITY.md) | Security and safety measures, data retention |
| [REQUIREMENTS_MAP.md](REQUIREMENTS_MAP.md) | Requirement to code, test and evidence |
| [DECISIONS.md](DECISIONS.md) | Engineering decisions in order |
| [API_CONTRACT.md](API_CONTRACT.md) | REST and SSE contract, event payloads |
| [DEMO_SCRIPT.md](DEMO_SCRIPT.md) | Timed 2 to 3 minute walkthrough |
| [SUBMISSION_NOTES.md](SUBMISSION_NOTES.md) | Text for the submission form |
| [VALIDATION.md](VALIDATION.md), [AUDIT.md](AUDIT.md), [3D_NOTES.md](3D_NOTES.md) | Test and audit evidence, 3D scene notes |
| [diagrams/](diagrams/) | Mermaid sources (`d1` to `d8`) and the generated agent graph |
| [screenshots/](screenshots/) | UI screenshots at three widths |

Diagram sources are rendered in CI (`.github/workflows/ci.yml`). Run `python backend/scripts/export_graph.py` to refresh `graph.mmd` from the code.
