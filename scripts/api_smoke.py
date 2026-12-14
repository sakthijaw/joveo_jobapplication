"""Read-only API smoke checks for a locally served build (fixtures mode, zero live posting calls).

Usage: python scripts/api_smoke.py http://localhost:8002
Verifies endpoints and security headers that the browser journey does not exercise directly.
Writes a JSON report to out/v2/api-smoke.json. Never prints cookie or token values.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import httpx

base = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8002").rstrip("/")
results: list[dict[str, object]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append({"name": name, "pass": bool(ok), "detail": detail})
    print(("PASS" if ok else "FAIL"), name, detail)


with httpx.Client(base_url=base, timeout=30, follow_redirects=False) as c:
    jar: dict[str, str] = {}

    def req(method: str, path: str, **kw: object) -> httpx.Response:
        """Carry cookies manually, as a browser does on localhost (a secure context), so Secure cookies round-trip."""
        headers = dict(kw.pop("headers", {}) or {})  # type: ignore[arg-type]
        if jar:
            headers["Cookie"] = "; ".join(f"{k}={v}" for k, v in jar.items())
        r = c.request(method, path, headers=headers, **kw)  # type: ignore[arg-type]
        for k, raw in r.headers.multi_items():
            if k.lower() != "set-cookie":
                continue
            name, _, rest = raw.split(";", 1)[0].partition("=")
            if rest == "" or "max-age=0" in raw.lower():
                jar.pop(name, None)
            else:
                jar[name] = rest
        return r

    before = req("GET", "/api/system/budget").json()
    check("budget is fixtures mode", before.get("adzuna_mode") == "fixtures", str(before))

    r = req("GET", "/api/health")
    check("GET /api/health", r.status_code == 200, str(r.json())[:80])
    r = req("GET", "/api/system/models")
    check("GET /api/system/models", r.status_code == 200 and "primary" in json.dumps(r.json()).lower() or r.status_code == 200, f"{r.status_code}")

    # security headers on the SPA shell and on the API
    for path in ("/", "/api/health"):
        h = req("GET", path).headers
        check(f"{path}: CSP header present", "content-security-policy" in h)
        check(f"{path}: nosniff", h.get("x-content-type-options", "").lower() == "nosniff")
        check(f"{path}: frame protection", "x-frame-options" in h or "frame-ancestors" in h.get("content-security-policy", ""))
        check(f"{path}: referrer policy", "referrer-policy" in h)
    check("HSTS present in production", "strict-transport-security" in req("GET", "/").headers)

    # production is same-origin: a foreign Origin must never be granted cross-origin access
    r = req("GET", "/api/health", headers={"Origin": "https://evil.example"})
    check("foreign Origin receives no CORS grant", "access-control-allow-origin" not in {k.lower() for k in r.headers.keys()})
    r = req("OPTIONS", "/api/runs", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    check("foreign preflight is not approved", "access-control-allow-origin" not in {k.lower() for k in r.headers.keys()})

    # API 404s keep the error envelope; they do not fall through to the SPA
    r = req("GET", "/api/does-not-exist")
    check("unknown /api path returns 404 JSON, not the SPA", r.status_code == 404 and "application/json" in r.headers.get("content-type", ""), str(r.status_code))
    r = req("GET", "/some/deep/link")
    check("deep link serves the SPA shell", r.status_code == 200 and "text/html" in r.headers.get("content-type", ""))
    r = req("GET", "/..%2f..%2fbackend%2f.env")
    check("path traversal is refused", r.status_code in (400, 403, 404) or "<html" in r.text.lower()[:200] and "MONGODB" not in r.text)

    # protected endpoints reject anonymous callers; /session is anonymous-safe
    check("GET /api/auth/me anonymous -> 401", req("GET", "/api/auth/me").status_code == 401)
    check("GET /api/auth/session anonymous -> 200", req("GET", "/api/auth/session").status_code == 200)
    check("GET /api/runs anonymous -> 401", req("GET", "/api/runs").status_code == 401)

    # CSRF is required on mutations
    csrf = req("GET", "/api/auth/csrf")
    check("GET /api/auth/csrf", csrf.status_code == 200 and bool(csrf.json().get("csrf_token")))
    token = csrf.json().get("csrf_token", "")
    r = req("POST", "/api/auth/demo")
    check("POST /api/auth/demo without CSRF is rejected", r.status_code in (400, 403), str(r.status_code))

    # demo login, cookie flags, me, logout
    r = req("POST", "/api/auth/demo", headers={"X-CSRF-Token": token})
    check("POST /api/auth/demo", r.status_code == 200, str(r.status_code))
    cookies = [v for k, v in r.headers.multi_items() if k.lower() == "set-cookie"]
    session = next((v for v in cookies if "session" in v.lower() or "access" in v.lower()), cookies[0] if cookies else "")
    low = session.lower()
    check("session cookie is HttpOnly", "httponly" in low)
    check("session cookie is Secure in production", "secure" in low)
    check("session cookie sets SameSite", "samesite" in low)
    r = req("GET", "/api/auth/me")
    check("GET /api/auth/me authenticated", r.status_code == 200, str(r.status_code))
    r = req("GET", "/api/runs?limit=20")
    check("GET /api/runs?limit=20", r.status_code == 200)
    r = req("POST", "/api/auth/logout", headers={"X-CSRF-Token": token})
    check("POST /api/auth/logout", r.status_code in (200, 204), str(r.status_code))
    time.sleep(0.2)
    check("session ends after logout", req("GET", "/api/auth/me").status_code == 401)

    # login rejects a wrong password without leaking which part was wrong
    csrf = req("GET", "/api/auth/csrf").json().get("csrf_token", "")
    r = req("POST", "/api/auth/login", json={"email": "nobody.smoke@example.com", "password": "WrongPassword123!"}, headers={"X-CSRF-Token": csrf})
    check("POST /api/auth/login bad credentials -> 401", r.status_code == 401, str(r.status_code))

    after = req("GET", "/api/system/budget").json()
    check("ledger unchanged (zero live calls)", after.get("calls_used") == before.get("calls_used"), f"{before.get('calls_used')} -> {after.get('calls_used')}")

failed = [r for r in results if not r["pass"]]
out = Path(__file__).resolve().parent.parent / "out" / "v2" / "api-smoke.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps({"base": base, "results": results, "failed": len(failed)}, indent=2), encoding="utf-8")
print(f"\n{len(results) - len(failed)} passed, {len(failed)} failed")
sys.exit(1 if failed else 0)
