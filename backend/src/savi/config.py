"""Application settings loaded from `.env` with fail-fast validation and SecretStr safety."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve repository root (`c:\Projects Vijay\Sakthi intern`) when running from root or `backend/`
_THIS_FILE = Path(__file__).resolve()
REPO_ROOT = _THIS_FILE.parents[3]
ENV_FILE = REPO_ROOT / ".env"

SUPPORTED_ADZUNA_COUNTRIES: tuple[str, ...] = (
    "at",
    "au",
    "be",
    "br",
    "ca",
    "ch",
    "de",
    "es",
    "fr",
    "gb",
    "in",
    "it",
    "mx",
    "nl",
    "nz",
    "pl",
    "sg",
    "us",
    "za",
)

COUNTRY_DEFAULT_CURRENCY: dict[str, str] = {
    "at": "EUR",
    "au": "AUD",
    "be": "EUR",
    "br": "BRL",
    "ca": "CAD",
    "ch": "CHF",
    "de": "EUR",
    "es": "EUR",
    "fr": "EUR",
    "gb": "GBP",
    "in": "INR",
    "it": "EUR",
    "mx": "MXN",
    "nl": "EUR",
    "nz": "NZD",
    "pl": "PLN",
    "sg": "SGD",
    "us": "USD",
    "za": "ZAR",
}


class Settings(BaseSettings):
    """Runtime configuration for SaVi Scout."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE) if ENV_FILE.exists() else ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    # ---------- App ----------
    APP_ENV: Literal["development", "production"] = "development"
    APP_BASE_URL: str = "http://localhost:5173"
    API_BASE_URL: str = "http://localhost:8000"
    FRONTEND_DIST: str = "frontend/dist"
    LOG_LEVEL: str = "INFO"

    # ---------- Security ----------
    JWT_SECRET: SecretStr = Field(..., min_length=16)
    JWT_TTL_HOURS: int = Field(default=12, ge=1, le=168)
    COOKIE_SECURE: bool = False
    CORS_ORIGINS: str = "http://localhost:5173"
    DEMO_USER_EMAIL: str = "demo@saviscout.app"
    DEMO_MAX_RUNS_PER_DAY: int = Field(default=20, ge=1)

    # ---------- MongoDB Atlas ----------
    MONGODB_URI: SecretStr = Field(..., min_length=10)
    MONGODB_DB: str = "savi_scout"

    # ---------- NVIDIA NIM ----------
    NVIDIA_API_KEY: SecretStr = Field(..., min_length=10)
    NIM_MAIN_MODEL: str = "nvidia/nemotron-3.5-super-vl-120b-a12b"
    NIM_WORKER_MODEL: str = "nvidia/nemotron-3.5-lightning-30b-a3b"
    NIM_FALLBACK_MODEL: str = "nvidia/nemotron-3-ultra-550b-a55b"
    NIM_TIMEOUT_S: int = Field(default=60, ge=5, le=300)

    # ---------- Adzuna ----------
    ADZUNA_APP_ID: str = ""
    ADZUNA_APP_KEY: SecretStr = SecretStr("")
    # Fallback credentials, tried in order when the primary is rejected or rate-limited.
    # Format: "app_id:app_key,app_id:app_key". Keep in .env only.
    ADZUNA_FALLBACK_CREDENTIALS: SecretStr = SecretStr("")
    ADZUNA_MODE: Literal["live", "fixtures", "mock", "cache_only"] = "fixtures"
    ADZUNA_CALL_BUDGET: int = Field(default=25, ge=0, le=100000)
    ADZUNA_RESULTS_PER_PAGE: int = Field(default=50, ge=1, le=50)
    ADZUNA_CACHE_TTL_DAYS: int = Field(default=14, ge=1, le=90)

    # ---------- Agent limits ----------
    MIN_RELEVANT_POSTINGS: int = Field(default=30, ge=1, le=200)
    MAX_RETRIES: int = Field(default=2, ge=0, le=5)
    MAX_CLARIFY_ROUNDS: int = Field(default=2, ge=0, le=5)
    BATCH_SIZE: int = Field(default=40, ge=1, le=100)
    MAX_PAGES_PER_TITLE: int = Field(default=5, ge=1, le=5)
    MAX_TOOL_CALLS_PER_RUN: int = Field(default=10, ge=1, le=30)
    MAX_LLM_CALLS_PER_RUN: int = Field(default=40, ge=1, le=100)
    RUN_TIMEOUT_S: int = Field(default=420, ge=30, le=1800)
    FX_TABLE_DATE: str = "2026-12-01"

    @model_validator(mode="after")
    def _validate_required_secrets(self) -> Settings:
        if "change-me" in self.JWT_SECRET.get_secret_value():
            raise ValueError("JWT_SECRET must be set to a strong random secret in .env")
        if self.ADZUNA_MODE == "live":
            if not self.ADZUNA_APP_ID or not self.ADZUNA_APP_KEY.get_secret_value():
                raise ValueError("ADZUNA_APP_ID and ADZUNA_APP_KEY are required when ADZUNA_MODE=live")
        return self

    @property
    def adzuna_credentials(self) -> list[tuple[str, str]]:
        """Primary credential first, then fallbacks (empty entries skipped, duplicates removed)."""
        pairs: list[tuple[str, str]] = []
        if self.ADZUNA_APP_ID and self.ADZUNA_APP_KEY.get_secret_value():
            pairs.append((self.ADZUNA_APP_ID, self.ADZUNA_APP_KEY.get_secret_value()))
        for item in self.ADZUNA_FALLBACK_CREDENTIALS.get_secret_value().split(","):
            app_id, _, app_key = item.strip().partition(":")
            if app_id and app_key and (app_id, app_key) not in pairs:
                pairs.append((app_id, app_key))
        return pairs

    @property
    def cors_origin_list(self) -> list[str]:
        if self.APP_ENV == "production":
            return []
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def fixtures_dir(self) -> Path:
        return REPO_ROOT / "backend" / "fixtures" / "adzuna"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()  # type: ignore[call-arg]  # BaseSettings reads required values from environment
