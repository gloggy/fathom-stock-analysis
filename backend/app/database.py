"""SQLAlchemy engine + session factory + FastAPI dependency.

Uses SQLAlchemy 2.x declarative style. Swap to Postgres by setting
``DATABASE_URL=postgresql+psycopg://...`` in the environment -- no code change.
"""
from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    """Declarative base for every ORM model."""


_is_sqlite = settings.database_url.startswith("sqlite")
engine = create_engine(
    settings.database_url,
    # SQLite forbids cross-thread connections by default; FastAPI shares the
    # engine across threads, so we relax it. Harmless for other backends.
    connect_args={"check_same_thread": False} if _is_sqlite else {},
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """FastAPI dependency: opens a session per request, closes on exit."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create all tables (idempotent). Called at app startup.

    Pre-launch we don't need Alembic migrations; once the app is live we'll
    move to Alembic before any schema change.
    """
    from . import models  # noqa: F401 -- ensure models are registered

    Base.metadata.create_all(bind=engine)
