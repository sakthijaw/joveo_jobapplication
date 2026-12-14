"""Brief retrieval, download (JSON / Markdown), and evidence trail endpoints (`/api/briefs/*`)."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, Response, status
from slugify import slugify

from savi.api.deps import get_owned_run
from savi.api.errors import APIError
from savi.db.briefs_repo import get_brief_doc

router = APIRouter(prefix="/api/briefs", tags=["briefs"])


async def _load_owned_brief(run_doc: dict[str, Any]) -> dict[str, Any]:
    brief_doc = await get_brief_doc(run_doc["run_id"])
    if brief_doc is None:
        raise APIError(
            "NOT_FOUND",
            "Market brief is not available yet for this run.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return brief_doc


@router.get("/{run_id}")
async def get_brief(run_doc: dict[str, Any] = Depends(get_owned_run)) -> dict[str, Any]:
    doc = await _load_owned_brief(run_doc)
    return doc["brief"]


@router.get("/{run_id}/markdown")
async def download_brief_markdown(run_doc: dict[str, Any] = Depends(get_owned_run)) -> Response:
    doc = await _load_owned_brief(run_doc)
    meta = (doc["brief"] or {}).get("meta") or {}
    slug = slugify(f"{meta.get('role', 'role')}-{meta.get('location', 'market')}") or run_doc["run_id"]
    return Response(
        content=doc.get("markdown") or "",
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="savi-brief-{slug}.md"'},
    )


@router.get("/{run_id}/json")
async def download_brief_json(run_doc: dict[str, Any] = Depends(get_owned_run)) -> Response:
    doc = await _load_owned_brief(run_doc)
    meta = (doc["brief"] or {}).get("meta") or {}
    slug = slugify(f"{meta.get('role', 'role')}-{meta.get('location', 'market')}") or run_doc["run_id"]
    return Response(
        content=json.dumps(doc["brief"], indent=2, ensure_ascii=False),
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="savi-brief-{slug}.json"'},
    )


@router.get("/{run_id}/evidence/{insight_id}")
async def get_insight_evidence(
    insight_id: str,
    run_doc: dict[str, Any] = Depends(get_owned_run),
) -> dict[str, Any]:
    doc = await _load_owned_brief(run_doc)
    brief = doc["brief"] or {}
    insights = brief.get("insights") or []
    target = next((i for i in insights if i.get("id") == insight_id), None)
    if target is None:
        raise APIError(
            "NOT_FOUND",
            f"Insight '{insight_id}' not found in brief.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    evidence_map: dict[str, dict[str, Any]] = doc.get("evidence_postings") or {}
    postings: list[dict[str, Any]] = []
    for pid in target.get("evidence_posting_ids") or []:
        if pid in evidence_map:
            postings.append(evidence_map[pid])
    return {"insight_id": insight_id, "postings": postings}
