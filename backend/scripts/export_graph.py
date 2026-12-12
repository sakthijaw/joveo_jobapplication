"""Export the SAVI LangGraph topology to `docs/graph.mmd`."""

from __future__ import annotations

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.store.memory import InMemoryStore

from savi.agent.graph import build_graph
from savi.config import REPO_ROOT


def main() -> None:
    graph = build_graph(checkpointer=InMemorySaver(), store=InMemoryStore())
    mermaid_src = graph.get_graph().draw_mermaid()
    out_mmd = REPO_ROOT / "docs" / "graph.mmd"
    out_mmd.parent.mkdir(parents=True, exist_ok=True)
    out_mmd.write_text(mermaid_src, encoding="utf-8")
    print(f"Exported Mermaid graph to {out_mmd}")


if __name__ == "__main__":
    main()
