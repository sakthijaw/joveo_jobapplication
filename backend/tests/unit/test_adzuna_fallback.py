import httpx
import pytest
from pydantic import SecretStr

from savi.config import get_settings
from savi.tools import adzuna_client


def test_credential_order_and_dedupe(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "ADZUNA_APP_ID", "a")
    monkeypatch.setattr(s, "ADZUNA_APP_KEY", SecretStr("k1"))
    monkeypatch.setattr(s, "ADZUNA_FALLBACK_CREDENTIALS", SecretStr("a:k1, b:k2 ,bad,c:k3"))
    assert s.adzuna_credentials == [("a", "k1"), ("b", "k2"), ("c", "k3")]


@pytest.mark.asyncio
async def test_falls_back_on_auth_failure_without_network(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "ADZUNA_APP_ID", "a")
    monkeypatch.setattr(s, "ADZUNA_APP_KEY", SecretStr("k1"))
    monkeypatch.setattr(s, "ADZUNA_FALLBACK_CREDENTIALS", SecretStr("b:k2"))
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request.url.params["app_id"])
        return httpx.Response(401 if request.url.params["app_id"] == "a" else 200, json={"results": []})

    real = httpx.AsyncClient
    monkeypatch.setattr(adzuna_client.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    monkeypatch.setattr(adzuna_client.asyncio, "sleep", lambda *_: _noop())
    payload, code, _ = await adzuna_client.fetch_adzuna_page("in", "analyst", "", 1)
    assert code == 200 and payload == {"results": []}
    assert seen == ["a", "b"]


async def _noop() -> None:
    return None
