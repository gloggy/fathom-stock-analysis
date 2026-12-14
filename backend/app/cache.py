"""Read-through cache backed by SQLite.

One code path for all cached data: check the store; if a fresh entry exists,
return it; otherwise call the fetch function, store the result, and return it.
This is what keeps us inside free API rate limits.
"""
import json
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any, Callable

DB_PATH = Path(__file__).resolve().parent.parent / "stockscope.db"

_lock = threading.Lock()
_conn: sqlite3.Connection | None = None


def _get_conn() -> sqlite3.Connection:
    global _conn
    if _conn is None:
        _conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        _conn.execute(
            """CREATE TABLE IF NOT EXISTS cache_entries (
                   key TEXT PRIMARY KEY,
                   payload TEXT NOT NULL,
                   fetched_at REAL NOT NULL,
                   ttl_seconds INTEGER NOT NULL
               )"""
        )
        _conn.commit()
    return _conn


def clear() -> int:
    """Drop all cached market data (NOT user data, which lives in a separate DB).
    Returns the number of entries removed."""
    with _lock:
        conn = _get_conn()
        n = conn.execute("SELECT COUNT(*) FROM cache_entries").fetchone()[0]
        conn.execute("DELETE FROM cache_entries")
        conn.commit()
    return int(n)


def get_or_fetch(key: str, ttl_seconds: int, fetch_fn: Callable[[], Any]) -> Any:
    """Return cached payload for `key` if fresh, else fetch, store, and return."""
    now = time.time()
    with _lock:
        conn = _get_conn()
        row = conn.execute(
            "SELECT payload, fetched_at, ttl_seconds FROM cache_entries WHERE key = ?",
            (key,),
        ).fetchone()
        if row is not None:
            payload, fetched_at, ttl = row
            if now - fetched_at < ttl:
                return json.loads(payload)

    # Fetch outside the lock so slow network calls don't block other readers.
    value = fetch_fn()

    with _lock:
        conn = _get_conn()
        conn.execute(
            "INSERT OR REPLACE INTO cache_entries (key, payload, fetched_at, ttl_seconds) "
            "VALUES (?, ?, ?, ?)",
            (key, json.dumps(value), now, ttl_seconds),
        )
        conn.commit()
    return value


def peek(key: str) -> Any:
    """Cached payload for `key` if still fresh, else None. Never fetches."""
    now = time.time()
    with _lock:
        row = _get_conn().execute(
            "SELECT payload, fetched_at, ttl_seconds FROM cache_entries WHERE key = ?",
            (key,),
        ).fetchone()
    if row is not None and now - row[1] < row[2]:
        return json.loads(row[0])
    return None


def put(key: str, value: Any, ttl_seconds: int) -> None:
    with _lock:
        conn = _get_conn()
        conn.execute(
            "INSERT OR REPLACE INTO cache_entries (key, payload, fetched_at, ttl_seconds) "
            "VALUES (?, ?, ?, ?)",
            (key, json.dumps(value), time.time(), ttl_seconds),
        )
        conn.commit()
