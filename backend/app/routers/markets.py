"""/api/markets/* routes -- curated universes for discovery."""
from fastapi import APIRouter, HTTPException

from ..services import macro, markets, news

router = APIRouter(prefix="/api/markets", tags=["markets"])


@router.get("/israel")
def israel():
    return markets.israel()


@router.get("/fear-greed")
def fear_greed():
    try:
        return macro.fear_greed()
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"fear-greed fetch failed: {e}")


@router.get("/news")
def news_feed():
    try:
        return news.market_news()
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"news fetch failed: {e}")
