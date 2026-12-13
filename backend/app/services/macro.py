"""Macro data that needs server-side fetching (CORS-blocked for the browser)."""
import requests

from .. import cache

_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)
_FG_URL = "https://production.dataviz.cnn.io/index/fearandgreed/graphdata"


def fear_greed() -> dict:
    """CNN Fear & Greed Index (0-100). Cached 1h. The CNN endpoint blocks
    cross-origin browser requests, so we proxy it server-side."""

    def fetch() -> dict:
        r = requests.get(
            _FG_URL,
            headers={"User-Agent": _UA, "Accept": "application/json"},
            timeout=15,
        )
        r.raise_for_status()
        fg = r.json().get("fear_and_greed", {})
        return {
            "score": fg.get("score"),
            "rating": fg.get("rating"),
            "previous_close": fg.get("previous_close"),
            "previous_week": fg.get("previous_1_week"),
            "previous_month": fg.get("previous_1_month"),
            "previous_year": fg.get("previous_1_year"),
        }

    return cache.get_or_fetch("macro:feargreed", 3600, fetch)
