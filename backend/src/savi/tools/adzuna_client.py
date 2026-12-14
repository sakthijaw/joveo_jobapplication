"""Async Adzuna HTTP client with retry/backoff, Retry-After handling, and normalization."""

from __future__ import annotations

import asyncio
import hashlib
import re
from collections.abc import Awaitable, Callable
from typing import Any

import httpx
from tenacity import AsyncRetrying, retry_if_exception, stop_after_attempt, wait_exponential_jitter

from savi.agent.state import Posting
from savi.config import get_settings
from savi.logging import get_logger

log = get_logger(__name__)

_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


class AdzunaNetworkError(Exception):
    """Raised when a transport/timeout failure occurs before an HTTP response."""


class AdzunaRetryableHTTPError(Exception):
    """Raised for 429/5xx responses eligible for tenacity retry."""

    def __init__(self, status_code: int, message: str, retry_after_s: float | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.retry_after_s = retry_after_s


class AdzunaClientError(Exception):
    """Raised for non-retryable 4xx responses."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code


def compute_fingerprint(title: str, company: str, location: str) -> str:
    """Compute SHA-1 fingerprint of normalised `title|company|location`."""
    parts = [
        _NON_ALNUM_RE.sub(" ", title.lower()).strip(),
        _NON_ALNUM_RE.sub(" ", company.lower()).strip(),
        _NON_ALNUM_RE.sub(" ", location.lower()).strip(),
    ]
    return hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()


def normalize_adzuna_results(
    payload: dict[str, Any],
    query_title: str,
) -> tuple[list[Posting], int | None]:
    """Convert raw Adzuna JSON response into normalised `Posting` models."""
    raw_items = payload.get("results") or []
    total_available = payload.get("count")
    postings: list[Posting] = []

    for item in raw_items:
        pid = str(item.get("id") or "")
        if not pid:
            continue
        title = str(item.get("title") or "").strip()
        company_obj = item.get("company") or {}
        company = str(company_obj.get("display_name") if isinstance(company_obj, dict) else company_obj or "Unknown").strip()
        loc_obj = item.get("location") or {}
        location = str(loc_obj.get("display_name") if isinstance(loc_obj, dict) else loc_obj or "").strip()
        area = list(loc_obj.get("area") or []) if isinstance(loc_obj, dict) else []
        cat_obj = item.get("category") or {}
        category = str(cat_obj.get("label") or "") if isinstance(cat_obj, dict) else None

        sal_min = item.get("salary_min")
        sal_max = item.get("salary_max")
        raw_pred = item.get("salary_is_predicted")
        is_pred = str(raw_pred).lower() in {"1", "true", "yes"}

        postings.append(
            Posting(
                posting_id=pid,
                title=title,
                company=company or "Unknown",
                location=location,
                area=[str(a) for a in area],
                description=str(item.get("description") or "").strip(),
                created=str(item.get("created") or ""),
                salary_min=float(sal_min) if sal_min is not None else None,
                salary_max=float(sal_max) if sal_max is not None else None,
                salary_is_predicted=is_pred,
                contract_time=item.get("contract_time"),
                contract_type=item.get("contract_type"),
                category=category or None,
                url=str(item.get("redirect_url") or ""),
                query_title=query_title,
                fingerprint=compute_fingerprint(title, company or "Unknown", location),
            )
        )

    return postings, int(total_available) if total_available is not None else None


async def fetch_adzuna_page(
    country: str,
    what: str,
    where: str,
    page: int,
    results_per_page: int = 50,
    max_days_old: int = 30,
    before_retry: Callable[[int], Awaitable[None]] | None = None,
) -> tuple[dict[str, Any], int, int]:
    """Fetch a single search page from the Adzuna Jobs API.

    Returns `(payload, http_status_code, effective_results_per_page)`.
    """
    settings = get_settings()
    url = f"https://api.adzuna.com/v1/api/jobs/{country.lower()}/search/{page}"
    effective_rpp = results_per_page

    credentials = settings.adzuna_credentials or [("", "")]
    cred_idx = 0

    async def _single_request(rpp: int) -> tuple[dict[str, Any], int]:
        nonlocal cred_idx
        try:
            return await _request_with(rpp, credentials[cred_idx])
        except (AdzunaClientError, AdzunaRetryableHTTPError) as exc:
            # Rotate on auth failure or exhausted quota, never on bad queries. The rotation is
            # surfaced as a retryable error so the retry path reserves and records budget per attempt.
            if exc.status_code in (401, 403, 429) and cred_idx + 1 < len(credentials):
                cred_idx += 1
                log.warning("adzuna_credential_fallback", status=exc.status_code, index=cred_idx)
                if isinstance(exc, AdzunaRetryableHTTPError):
                    raise
                raise AdzunaRetryableHTTPError(exc.status_code, "Switching credential") from exc
            raise

    async def _request_with(rpp: int, cred: tuple[str, str]) -> tuple[dict[str, Any], int]:
        params: dict[str, Any] = {
            "app_id": cred[0],
            "app_key": cred[1],
            "what": what,
            "results_per_page": rpp,
            "max_days_old": max_days_old,
            "content-type": "application/json",
        }
        if where.strip():
            params["where"] = where.strip()

        async with httpx.AsyncClient(timeout=15.0) as client:
            try:
                resp = await client.get(url, params=params)
            except (httpx.ConnectError, httpx.ConnectTimeout) as exc:
                raise AdzunaNetworkError(str(exc)) from exc

        if resp.status_code == 429 or resp.status_code >= 500:
            ra = resp.headers.get("Retry-After")
            ra_s = float(ra) if ra and ra.isdigit() else None
            raise AdzunaRetryableHTTPError(resp.status_code, "Provider temporarily unavailable", retry_after_s=ra_s)

        if resp.status_code >= 400:
            raise AdzunaClientError(resp.status_code, "Provider rejected the search")

        return resp.json(), resp.status_code

    def _should_retry(exc: BaseException) -> bool:
        return isinstance(exc, (AdzunaNetworkError, AdzunaRetryableHTTPError))

    try:
        async for attempt in AsyncRetrying(
            stop=stop_after_attempt(3),
            wait=wait_exponential_jitter(initial=1.0, max=8.0),
            retry=retry_if_exception(_should_retry),
            reraise=True,
        ):
            with attempt:
                try:
                    data, code = await _single_request(effective_rpp)
                    return data, code, effective_rpp
                except AdzunaRetryableHTTPError as exc:
                    if before_retry and attempt.retry_state.attempt_number < 3:
                        await before_retry(exc.status_code)
                    if exc.retry_after_s and exc.retry_after_s <= 10:
                        await asyncio.sleep(exc.retry_after_s)
                    raise
    except AdzunaClientError as exc:
        if exc.status_code == 400 and effective_rpp > 20:
            log.warning("adzuna_rpp_fallback_20", requested=effective_rpp, status=exc.status_code)
            if before_retry:
                await before_retry(exc.status_code)
            effective_rpp = 20
            data, code = await _single_request(effective_rpp)
            return data, code, effective_rpp
        raise

    raise AdzunaClientError(500, "Provider returned no response")
