"""FastAPI application factory, security middleware, lifespan, and router registration."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from slowapi.middleware import SlowAPIMiddleware

from savi import __version__
from savi.api.errors import register_exception_handlers
from savi.api.routes_auth import router as auth_router
from savi.api.routes_briefs import router as briefs_router
from savi.api.routes_prefs import router as prefs_router
from savi.api.routes_runs import router as runs_router
from savi.api.routes_system import router as system_router
from savi.api.security import SecurityHeadersMiddleware, limiter
from savi.auth.repo import get_or_create_demo_user
from savi.config import REPO_ROOT, get_settings
from savi.db.indexes import ensure_indexes
from savi.db.mongo import close_mongo, get_async_db
from savi.llm.check_models import verify_models
from savi.logging import configure_logging, get_logger

log = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Initialize logging, MongoDB indexes, graph, and NIM model verification on startup."""
    settings = get_settings()
    configure_logging(settings.LOG_LEVEL)

    try:
        db = get_async_db()
        await ensure_indexes(db)
        await get_or_create_demo_user()
    except Exception as exc:
        log.warning("startup_mongo_init_failed", error=str(exc))

    try:
        verify_models(run_tool_probe=False)
    except Exception as exc:
        log.warning("startup_model_verify_failed", error=str(exc))

    yield

    await close_mongo()


def create_app() -> FastAPI:
    """Build and configure the FastAPI application."""
    settings = get_settings()
    app = FastAPI(
        title="SaVi Scout API",
        version=__version__,
        lifespan=lifespan,
        docs_url="/api/docs" if settings.APP_ENV == "development" else None,
        redoc_url=None,
    )

    app.state.limiter = limiter
    register_exception_handlers(app)
    app.add_middleware(SlowAPIMiddleware)
    app.add_middleware(SecurityHeadersMiddleware)

    if settings.cors_origin_list:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origin_list,
            allow_credentials=True,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Content-Type", "X-CSRF-Token"],
        )

    app.include_router(system_router)
    app.include_router(auth_router)
    app.include_router(runs_router)
    app.include_router(briefs_router)
    app.include_router(prefs_router)

    # Serve built frontend SPA in production when present
    dist_cfg = REPO_ROOT / settings.FRONTEND_DIST
    dist_dir = dist_cfg if dist_cfg.is_dir() else REPO_ROOT / "frontend" / "dist"
    if settings.APP_ENV == "production" and dist_dir.is_dir():
        from fastapi.responses import FileResponse
        from fastapi.staticfiles import StaticFiles

        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}")
        async def spa_fallback(full_path: str) -> FileResponse:
            if full_path == "api" or full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API endpoint not found")
            candidate = (dist_dir / full_path).resolve()
            if not candidate.is_relative_to(dist_dir.resolve()):
                raise HTTPException(status_code=404, detail="File not found")
            if full_path and candidate.is_file():
                return FileResponse(str(candidate))
            return FileResponse(str(dist_dir / "index.html"))

    return app


app = create_app()
