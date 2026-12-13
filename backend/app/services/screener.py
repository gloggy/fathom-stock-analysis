"""Stock screener: computes a metrics row per ticker over a curated universe.

There's no free bulk-fundamentals API, so we compute each row from the same
free per-ticker services the rest of the app uses (profile/quote/metrics/
financials), then cache the whole result for 12h. First build is slow (one pass
over the universe); subsequent requests are instant from cache.
"""
import concurrent.futures
import logging
import time

from .. import cache
from . import stock

log = logging.getLogger(__name__)

# Curated universe: ~200 of the largest US companies across every sector.
# Tickers that fail to resolve are skipped gracefully, so the list is forgiving.
# The whole result is cached 12h — the first cold build is slow, the rest instant.
UNIVERSE = [
    # Technology
    "AAPL", "MSFT", "NVDA", "AVGO", "ORCL", "ADBE", "CRM", "AMD", "INTC", "CSCO",
    "QCOM", "TXN", "IBM", "NOW", "INTU", "AMAT", "MU", "LRCX", "ADI", "KLAC",
    "SNPS", "CDNS", "PANW", "ANET", "CRWD", "FTNT", "DELL", "HPQ", "MRVL", "NXPI",
    "ON", "WDAY", "TEAM", "DDOG", "ZS", "NET", "PLTR", "SNOW", "ROP", "MSI",
    # Communication services
    "GOOGL", "META", "NFLX", "DIS", "CMCSA", "T", "VZ", "TMUS", "CHTR", "EA",
    # Consumer discretionary
    "AMZN", "TSLA", "HD", "LOW", "NKE", "MCD", "SBUX", "BKNG", "TJX", "ROST",
    "MAR", "HLT", "CMG", "ORLY", "AZO", "YUM", "ABNB", "UBER", "GM", "F",
    # Consumer staples
    "WMT", "COST", "PG", "KO", "PEP", "PM", "MO", "MDLZ", "CL", "EL",
    "KMB", "GIS", "KHC", "SYY", "DG", "DLTR", "KR", "STZ", "ADM", "HSY",
    # Financials
    "BRK-B", "JPM", "BAC", "WFC", "MS", "GS", "C", "SCHW", "BLK", "SPGI",
    "AXP", "V", "MA", "CB", "PGR", "MMC", "AON", "ICE", "CME", "USB",
    "PNC", "TFC", "COF", "BK", "AIG", "MET", "PRU", "TRV", "ALL", "AFL",
    # Healthcare
    "LLY", "UNH", "JNJ", "MRK", "ABBV", "PFE", "TMO", "ABT", "DHR", "AMGN",
    "BMY", "MDT", "ISRG", "GILD", "CVS", "CI", "ELV", "VRTX", "REGN", "ZTS",
    "BSX", "HCA", "BDX", "SYK", "MCK", "HUM", "BIIB", "IDXX", "DXCM", "GEHC",
    # Industrials
    "CAT", "BA", "HON", "GE", "UNP", "UPS", "RTX", "LMT", "DE", "ETN",
    "EMR", "ITW", "GD", "NOC", "CSX", "NSC", "FDX", "WM", "MMM", "PH",
    "CARR", "OTIS", "PCAR", "CMI", "ROK", "GWW", "TT", "JCI", "PWR", "URI",
    # Energy
    "XOM", "CVX", "COP", "SLB", "EOG", "MPC", "PSX", "VLO", "OXY", "WMB",
    "KMI", "HES", "HAL", "DVN", "FANG", "BKR", "OKE",
    # Materials
    "LIN", "APD", "SHW", "FCX", "ECL", "NEM", "DOW", "DD", "NUE", "CTVA",
    # Real estate
    "PLD", "AMT", "EQIX", "CCI", "PSA", "O", "SPG", "WELL", "DLR", "VICI",
    # Utilities
    "NEE", "SO", "DUK", "SRE", "AEP", "D", "EXC", "XEL", "PEG", "ED",
]

_TTL = 12 * 3600


def _debt_level(net_cash, total_debt, mcap) -> str:
    if net_cash is not None and net_cash >= 0:
        return "Low"
    if total_debt is not None and mcap and (total_debt / mcap) < 0.4:
        return "Moderate"
    return "High"


def _row(sym: str) -> dict | None:
    try:
        prof = stock.profile(sym)
        m = stock.metrics(sym)
        inc = stock.financials(sym, "income", "annual")["series"]
        rev = [x for x in (inc.get("revenue") or []) if x is not None]
        rev_growth = (
            (rev[-1] - rev[-2]) / abs(rev[-2]) * 100 if len(rev) >= 2 and rev[-2] else None
        )
        return {
            "sym": sym,
            "name": prof.get("name") or sym,
            "sector": prof.get("sector") or "—",
            "mcap": m.get("market_cap"),
            "pe": m.get("pe"),
            "revGrowth": rev_growth,
            "margin": m.get("net_income_margin"),
            "fcfy": m.get("fcf_yield"),
            "divYield": m.get("dividend_yield"),
            "debt": _debt_level(m.get("net_cash_position"), m.get("total_debt"), m.get("market_cap")),
        }
    except Exception as e:  # noqa: BLE001 - skip a ticker that fails
        log.warning("screener: %s failed: %s", sym, e)
        return None


def _build() -> dict:
    rows: list[dict] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        for r in ex.map(_row, UNIVERSE):
            if r is not None:
                rows.append(r)
    rows.sort(key=lambda r: -(r["mcap"] or 0))
    return {"rows": rows, "generated_at": time.time(), "universe": len(UNIVERSE)}


def screen() -> dict:
    # Key includes the universe size, so growing/shrinking the list automatically
    # invalidates the old cached build instead of serving a stale row set.
    return cache.get_or_fetch(f"screener:rows:u{len(UNIVERSE)}", _TTL, _build)
