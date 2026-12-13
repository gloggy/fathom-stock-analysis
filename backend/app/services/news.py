"""Market news headlines.

Free, no API key: we fetch a couple of public financial-news RSS feeds
server-side (the browser can't, due to CORS), parse them with the stdlib XML
parser, merge + de-dupe, and cache for 15 minutes. We try several feeds and
keep whatever responds, so one source going down doesn't break the section.
"""
import logging
import time
from email.utils import parsedate_to_datetime
from xml.etree import ElementTree as ET

import requests

from .. import cache

log = logging.getLogger(__name__)

_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)

# (feed url, source label). First few that respond are used.
_FEEDS = [
    ("https://www.cnbc.com/id/100003114/device/rss/rss.html", "CNBC"),
    ("https://feeds.content.dowjones.io/public/rss/mw_topstories", "MarketWatch"),
    (
        "https://feeds.finance.yahoo.com/rss/2.0/headline?"
        "s=AAPL,MSFT,AMZN,GOOGL,NVDA,TSLA,META,JPM&region=US&lang=en-US",
        "Yahoo Finance",
    ),
]

_TTL = 15 * 60
_MAX_ITEMS = 12


def _clean(text: str | None) -> str:
    return (text or "").strip()


def _parse_feed(xml_text: str, source: str) -> list[dict]:
    items: list[dict] = []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError as e:
        log.warning("news: parse failed for %s: %s", source, e)
        return items

    for it in root.iter("item"):
        title = _clean(it.findtext("title"))
        link = _clean(it.findtext("link"))
        if not title or not link:
            continue
        pub_raw = _clean(it.findtext("pubDate"))
        published_at = None
        if pub_raw:
            try:
                published_at = parsedate_to_datetime(pub_raw).timestamp()
            except (TypeError, ValueError):
                published_at = None
        items.append(
            {
                "title": title,
                "link": link,
                "source": source,
                "published_at": published_at,
            }
        )
    return items


def _build() -> dict:
    collected: list[dict] = []
    for url, source in _FEEDS:
        try:
            r = requests.get(url, headers={"User-Agent": _UA}, timeout=12)
            r.raise_for_status()
            collected.extend(_parse_feed(r.text, source))
        except Exception as e:  # noqa: BLE001 - just skip a dead feed
            log.warning("news: feed %s failed: %s", source, e)
        if len(collected) >= _MAX_ITEMS * 2:
            break

    # De-dupe by title, newest first (items without a date sink to the bottom).
    seen: set[str] = set()
    unique: list[dict] = []
    for it in collected:
        key = it["title"].lower()
        if key in seen:
            continue
        seen.add(key)
        unique.append(it)
    unique.sort(key=lambda x: x["published_at"] or 0, reverse=True)

    return {"items": unique[:_MAX_ITEMS], "generated_at": time.time()}


def market_news() -> dict:
    return cache.get_or_fetch("news:market", _TTL, _build)
