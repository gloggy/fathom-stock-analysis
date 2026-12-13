"""Fathom API entrypoint.

Run (from backend/):
    .venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
"""
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import autostop
from .config import settings
from .database import init_db
from .routers import admin, auth, markets, portfolio, screener, stock, watchlist

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("fathom")

app = FastAPI(title="Fathom API", version="0.2.0")


@app.on_event("startup")
def _startup() -> None:
    init_db()
    autostop.start()
    if settings.is_dev_secret:
        log.warning(
            "Using DEV JWT secret. Set JWT_SECRET in backend/.env before deploying."
        )


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(stock.router)
app.include_router(watchlist.router)
app.include_router(portfolio.router)
app.include_router(screener.router)
app.include_router(admin.router)
app.include_router(markets.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/heartbeat")
def heartbeat():
    """Browser pings this while a Fathom tab is open (drives auto-stop)."""
    autostop.heartbeat()
    return {"ok": True}
