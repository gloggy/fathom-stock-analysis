"""Runtime configuration loaded from environment variables / .env file.

Defaults are dev-only and safe to use locally. In production set at minimum:
    JWT_SECRET=<long random string>
    DATABASE_URL=postgresql+psycopg://user:pass@host/db   (optional)

A ``.env`` file in ``backend/`` is auto-loaded; never commit it.
"""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_DEFAULT_DB = f"sqlite:///{(_BACKEND_DIR / 'fathom.db').as_posix()}"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # ---- security ----
    # CRITICAL: override JWT_SECRET in production. Tokens signed with this
    # secret are valid as long as it doesn't change, so changing it logs
    # everyone out -- pick once per environment.
    jwt_secret: str = "dev-secret-do-not-use-in-production-please"
    jwt_algorithm: str = "HS256"
    # 30 days. Long enough that you stay logged in across launches; a stolen
    # token still expires within a month.
    access_token_expire_minutes: int = 60 * 24 * 30

    # ---- DEV ONLY ----
    # Enables POST /api/auth/dev-login, a one-click "enter as the main user"
    # shortcut for local development. Off by default; set DEV_LOGIN=1 in
    # backend/.env to enable it locally. Never enable it on a public server.
    dev_login: bool = False

    # ---- database ----
    database_url: str = _DEFAULT_DB

    # ---- web ----
    # Comma-separated origins; * means "any" (dev only).
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_dev_secret(self) -> bool:
        return "dev-secret" in self.jwt_secret


settings = Settings()
