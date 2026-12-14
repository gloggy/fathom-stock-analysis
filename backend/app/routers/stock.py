"""/api/stock/* routes."""
from fastapi import APIRouter, HTTPException, Query

from ..services import stock

router = APIRouter(prefix="/api/stock", tags=["stock"])

_RANGES = {"1D", "5D", "1M", "6M", "YTD", "1Y", "3Y", "5Y", "10Y", "Max"}
_STATEMENTS = {"income", "balance", "cashflow"}
_FREQS = {"annual", "quarterly"}


@router.get("/quotes")
def quotes(symbols: str = Query(..., description="Comma-separated symbols")):
    """Batch price + daily change for list views (one upstream request)."""
    try:
        return stock.quotes(symbols.split(","))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"quotes fetch failed: {e}")


@router.get("/{symbol}/profile")
def profile(symbol: str):
    try:
        return stock.profile(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"profile fetch failed: {e}")


@router.get("/{symbol}/quote")
def quote(symbol: str):
    try:
        return stock.quote(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"quote fetch failed: {e}")


@router.get("/{symbol}/snapshot")
def snapshot(symbol: str):
    try:
        return stock.snapshot(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"snapshot fetch failed: {e}")


@router.get("/{symbol}/history")
def history(symbol: str, range: str = Query("1Y")):
    if range not in _RANGES:
        raise HTTPException(status_code=400, detail=f"range must be one of {sorted(_RANGES)}")
    try:
        return stock.history(symbol, range)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"history fetch failed: {e}")


@router.get("/{symbol}/metrics")
def metrics(symbol: str):
    try:
        return stock.metrics(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"metrics fetch failed: {e}")


@router.get("/{symbol}/financials/{statement}")
def financials(symbol: str, statement: str, freq: str = Query("annual")):
    if statement not in _STATEMENTS:
        raise HTTPException(status_code=400, detail=f"statement must be one of {sorted(_STATEMENTS)}")
    if freq not in _FREQS:
        raise HTTPException(status_code=400, detail=f"freq must be one of {sorted(_FREQS)}")
    try:
        return stock.financials(symbol, statement, freq)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"financials fetch failed: {e}")


@router.get("/{symbol}/ratios")
def ratios(symbol: str, freq: str = Query("annual")):
    if freq not in _FREQS:
        raise HTTPException(status_code=400, detail=f"freq must be one of {sorted(_FREQS)}")
    try:
        return stock.ratios(symbol, freq)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"ratios fetch failed: {e}")


@router.get("/{symbol}/balance-ratios")
def balance_ratios(symbol: str, freq: str = Query("annual")):
    if freq not in _FREQS:
        raise HTTPException(status_code=400, detail=f"freq must be one of {sorted(_FREQS)}")
    try:
        return stock.balance_ratios(symbol, freq)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"balance-ratios fetch failed: {e}")


@router.get("/{symbol}/insights")
def insights(symbol: str):
    try:
        return stock.insights(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"insights fetch failed: {e}")


@router.get("/{symbol}/filings")
def filings(symbol: str):
    try:
        return stock.filings(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"filings fetch failed: {e}")


@router.get("/{symbol}/estimates")
def estimates(symbol: str):
    try:
        return stock.estimates(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"estimates fetch failed: {e}")


@router.get("/{symbol}/score")
def score(symbol: str):
    try:
        return stock.score(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"score fetch failed: {e}")


@router.get("/{symbol}/pe-series")
def pe_series(symbol: str, range: str = Query("5Y")):
    if range not in _RANGES:
        raise HTTPException(status_code=400, detail=f"range must be one of {sorted(_RANGES)}")
    try:
        return stock.pe_series(symbol, range)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"pe-series fetch failed: {e}")


@router.get("/{symbol}/valuation-defaults")
def valuation_defaults(symbol: str):
    try:
        return stock.valuation_defaults(symbol)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"valuation-defaults fetch failed: {e}")
