"""stockanalysis.com provider -- deep financial history (no API key).

stockanalysis.com server-renders financial data into the page as a Svelte
payload. We fetch the financials page and extract the metric arrays. Its
strength over yfinance is depth: ~5 years of *quarterly* statements (20 periods)
vs yfinance's ~5 quarters. Used as the primary source for statements, with
yfinance as the fallback (see services/stock.py).

Note: this is HTML scraping of an unofficial data layer -- it can break if the
site changes. Cached for 1 day and guarded by a yfinance fallback.
"""
import re

import requests

name = "stockanalysis"

_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)

# statement -> URL path segment under /financials/
_PATH = {
    "income": "",
    "balance": "balance-sheet/",
    "cashflow": "cash-flow-statement/",
}

# statement -> the `statement:"..."` id used in the page's embedded data object
_SA_STMT = {
    "income": "income-statement",
    "balance": "balance-sheet",
    "cashflow": "cash-flow-statement",
}

# normalized metric key -> ORDERED candidate stockanalysis array ids. US pages
# (/stocks/) use verbose camelCase keys; international pages (/quote/tlv/ for
# Tel-Aviv) use older abbreviated keys (netinc, opinc, epsdil). We try each.
_KEYS = {
    "income": {
        "revenue": ["revenue"],
        "gross_profit": ["grossProfit"],
        "operating_income": ["operatingIncome", "opinc"],
        "net_income": ["netIncome", "netinc", "netinccmn"],
        "eps_diluted": ["epsDiluted", "epsdil"],
        "shares_diluted": ["sharesDiluted"],
    },
    "balance": {
        "cash": ["cashneq", "cash"],
        "total_debt": ["debt", "totalDebt"],
        "equity": ["equity", "totalEquity"],
        "total_assets": ["assets", "totalAssets"],
        "current_assets": ["assetsc"],
        "current_liabilities": ["liabilitiesc"],
        "retained_earnings": ["retainedEarnings", "retearn"],
    },
    "cashflow": {
        "operating_cash_flow": ["ncfo", "operatingCashFlow"],
        "capex": ["capex"],
        "free_cash_flow": ["fcf"],
        "buybacks": ["commonRepurchased", "commonrepurchased"],
    },
}

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _tokenize(content: str) -> list:
    """Parse a JS numeric array body. Not strict JSON: values can be leading-dot
    decimals (.97), and gaps/null map to None."""
    out: list = []
    for tok in content.split(","):
        tok = tok.strip()
        if tok in ("", "null", "void 0", "undefined", "NaN"):
            out.append(None)
            continue
        try:
            out.append(float(tok))
        except ValueError:
            out.append(None)
    return out


def _extract_array(block: str, key: str) -> list | None:
    """Pull `key:[...]` from a data block. The lookbehind requires the key to be
    preceded by an object boundary (, or {) so 'assets' matches the real key, not
    decoys like '_assets' or 'otherAssets'."""
    m = re.search(r"(?<=[,{])" + re.escape(key) + r":\[([^\]]*)\]", block)
    return _tokenize(m.group(1)) if m else None


def _extract_first(block: str, keys: list[str]) -> list | None:
    """First candidate key that resolves to an array (handles US vs intl schemas)."""
    for k in keys:
        arr = _extract_array(block, k)
        if arr is not None:
            return arr
    return None


def _url_for(symbol: str, statement: str, period: str) -> str:
    """US tickers live under /stocks/{SYM}/; Tel-Aviv (.TA) names live under the
    international path /quote/tlv/{BASE}/."""
    sym = symbol.upper()
    path = _PATH[statement]
    if sym.endswith(".TA"):
        base = sym[:-3]
        return f"https://stockanalysis.com/quote/tlv/{base}/financials/{path}?p={period}"
    return f"https://stockanalysis.com/stocks/{sym}/financials/{path}?p={period}"


def _data_block(html: str, statement: str, period: str) -> str:
    """Slice the embedded data object for this statement+period: from its
    `statement:"...",period:"..."` anchor up to the following `map:[`. The page
    embeds several datasets, so scoping prevents grabbing the wrong arrays."""
    anchor = html.find(f'statement:"{_SA_STMT[statement]}",period:"{period}"')
    if anchor == -1:
        raise ValueError(f"stockanalysis: data block not found for {statement}/{period}")
    end = html.find("map:[{id:", anchor)
    return html[anchor : end if end != -1 else len(html)]


def get_financials(symbol: str, statement: str, freq: str) -> dict:
    sym = symbol.upper()
    period = "quarterly" if freq == "quarterly" else "annual"
    url = _url_for(sym, statement, period)
    resp = requests.get(url, headers={"User-Agent": _UA}, timeout=15)
    resp.raise_for_status()
    block = _data_block(resp.text, statement, period)

    # datekey is an array of quoted date strings, e.g. ["2026-03-28","TTM",...].
    dk_match = re.search(r"(?<=[,{])datekey:\[([^\]]*)\]", block)
    if not dk_match:
        raise ValueError(f"stockanalysis: no datekey for {sym} {statement}/{period}")
    datekey = [t.strip().strip('"') for t in dk_match.group(1).split(",")]

    # Keep only real dated columns (drop "TTM" / "Current" etc.), oldest->newest.
    keep_idx = [i for i, d in enumerate(datekey) if _DATE_RE.match(d)]
    keep_idx.reverse()
    periods = [datekey[i] for i in keep_idx]

    series: dict[str, list] = {}
    for norm_key, sa_keys in _KEYS[statement].items():
        arr = _extract_first(block, sa_keys)
        if arr is None:
            series[norm_key] = [None] * len(periods)
        else:
            series[norm_key] = [arr[i] if i < len(arr) else None for i in keep_idx]

    return {
        "symbol": sym,
        "statement": statement,
        "freq": freq,
        "periods": periods,
        "series": series,
    }
