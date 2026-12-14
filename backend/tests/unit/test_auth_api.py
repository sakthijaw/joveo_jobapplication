"""Unit tests for FastAPI auth, CSRF, lockout, and run ownership enforcement."""

from __future__ import annotations

from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from pymongo.errors import DuplicateKeyError

from savi.api.main import create_app


@pytest.fixture
def api_client() -> TestClient:
    app = create_app()
    # Bypass startup Mongo/NIM probes during offline unit test
    with (
        patch("savi.api.main.ensure_indexes", new=AsyncMock()),
        patch("savi.api.main.get_or_create_demo_user", new=AsyncMock()),
        patch("savi.api.main.verify_models", return_value={}),
        patch("savi.api.main.close_mongo", new=AsyncMock()),
    ):
        with TestClient(app) as client:
            yield client


def test_csrf_required_on_mutations(api_client: TestClient) -> None:
    res = api_client.post("/api/auth/demo")
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "FORBIDDEN"


def test_signup_duplicate_login_lockout_and_ownership(api_client: TestClient) -> None:
    anonymous = api_client.get("/api/auth/session")
    assert anonymous.status_code == 200 and anonymous.json() == {"user": None}
    csrf_res = api_client.get("/api/auth/csrf")
    assert csrf_res.status_code == 200
    csrf = csrf_res.json()["csrf_token"]
    headers = {"X-CSRF-Token": csrf}

    users_by_email: dict[str, dict[str, Any]] = {}
    users_by_id: dict[str, dict[str, Any]] = {}
    fail_counts: dict[str, int] = {}

    async def fake_create_user(name: str, email: str, password: str, is_demo: bool = False) -> dict[str, Any]:
        from savi.auth.passwords import hash_password

        e = email.lower()
        if e in users_by_email:
            raise DuplicateKeyError("dup email")
        doc = {
            "id": f"u_{len(users_by_id) + 1}",
            "name": name,
            "email": e,
            "password_hash": hash_password(password),
            "is_demo": is_demo,
            "token_version": 1,
            "created_at": "2026-12-12T00:00:00Z",
        }
        users_by_email[e] = doc
        users_by_id[doc["id"]] = doc
        return doc

    async def fake_get_by_email(email: str) -> dict[str, Any] | None:
        return users_by_email.get(email.lower())

    async def fake_get_by_id(uid: str) -> dict[str, Any] | None:
        return users_by_id.get(uid)

    async def fake_is_locked(email: str) -> bool:
        return fail_counts.get(email.lower(), 0) >= 5

    async def fake_rec_fail(email: str) -> int:
        e = email.lower()
        fail_counts[e] = fail_counts.get(e, 0) + 1
        return fail_counts[e]

    async def fake_clear(email: str) -> None:
        fail_counts.pop(email.lower(), None)

    with (
        patch("savi.api.routes_auth.create_user", side_effect=fake_create_user),
        patch("savi.api.routes_auth.get_user_by_email", side_effect=fake_get_by_email),
        patch("savi.api.deps.get_user_by_id", side_effect=fake_get_by_id),
        patch("savi.api.routes_auth.is_locked_out", side_effect=fake_is_locked),
        patch("savi.api.routes_auth.record_failed_attempt", side_effect=fake_rec_fail),
        patch("savi.api.routes_auth.clear_failed_attempts", side_effect=fake_clear),
        patch("savi.api.routes_auth.record_audit", new=AsyncMock()),
        patch(
            "savi.api.deps.get_run_doc",
            new=AsyncMock(return_value={"run_id": "r_other", "user_id": "u_999", "status": "completed"}),
        ),
    ):
        # 1. Signup
        s1 = api_client.post(
            "/api/auth/signup",
            json={"name": "Priya", "email": "priya@example.com", "password": "Password123"},
            headers=headers,
        )
        assert s1.status_code == 201
        assert s1.json()["user"]["email"] == "priya@example.com"

        # 2. Duplicate email -> 409 EMAIL_TAKEN
        s2 = api_client.post(
            "/api/auth/signup",
            json={"name": "Priya", "email": "priya@example.com", "password": "Password123"},
            headers=headers,
        )
        assert s2.status_code == 409
        assert s2.json()["error"]["code"] == "EMAIL_TAKEN"

        # 3. Ownership 403 on another user's run
        own = api_client.get("/api/runs/r_other")
        assert own.status_code == 403
        assert own.json()["error"]["code"] == "FORBIDDEN"
        for path in ["/api/briefs/r_other", "/api/briefs/r_other/json", "/api/briefs/r_other/markdown", "/api/briefs/r_other/evidence/I1"]:
            assert api_client.get(path).status_code == 403
        assert api_client.post("/api/runs/r_other/resume", json={"kind":"plan","action":"approve"}, headers=headers).status_code == 403
        assert api_client.post("/api/runs/r_other/cancel", headers=headers).status_code == 403

        # 4. XSS role input rejected with 422 VALIDATION_ERROR
        r_xss = api_client.post(
            "/api/runs",
            json={"request": {"role": "<img src=x onerror=alert(1)> Analyst", "location": "Bangalore"}},
            headers=headers,
        )
        assert r_xss.status_code == 422
        assert r_xss.json()["error"]["code"] == "VALIDATION_ERROR"

        # 5. Login lockout after 5 bad passwords -> 423 ACCOUNT_LOCKED
        for i in range(5):
            r_bad = api_client.post(
                "/api/auth/login",
                json={"email": "priya@example.com", "password": "WrongPassword1"},
                headers=headers,
            )
            if i < 4:
                assert r_bad.status_code == 401
            else:
                assert r_bad.status_code == 423
                assert r_bad.json()["error"]["code"] == "ACCOUNT_LOCKED"
