"""yfinance provider -- primary free source (no API key).

Covers profile, quote, price history, and all three financial statements for US
tickers. Returns the normalized shapes declared in base.Provider.
"""
import math
from typing import Any

import yfinance as yf

name = "yfinance"

# range -> (yfinance period, interval)
_RANGE_MAP = {
    "1D": ("1d", "1m"),
    "5D": ("5d", "5m"),
    "1M": ("1mo", "1d"),
    "6M": ("6mo", "1d"),
    "YTD": ("ytd", "1d"),
    "1Y": ("1y", "1d"),
    "3Y": ("3y", "1wk"),
    "5Y": ("5y", "1wk"),
    "10Y": ("10y", "1mo"),
    "Max": ("max", "1mo"),
}

# normalized metric key -> ORDERED list of candidate yfinance row labels.
# yfinance uses different labels across company types (industrials vs banks vs
# REITs) and regions (Tel-Aviv filers in particular). We try each label in turn
# and take the first that exists, which fills in far more fields -- especially
# for Israeli names -- than a single hard-coded label.
_ROWS = {
    "income": {
        "revenue": ["Total Revenue", "Operating Revenue"],
        "gross_profit": ["Gross Profit"],
        "operating_income": ["Operating Income", "Total Operating Income As Reported", "EBIT"],
        "net_income": [
            "Net Income",
            "Net Income Common Stockholders",
            "Net Income Including Noncontrolling Interests",
            "Net Income Continuous Operations",
        ],
        "eps_diluted": ["Diluted EPS", "Basic EPS"],
        "shares_diluted": ["Diluted Average Shares", "Basic Average Shares", "Ordinary Shares Number"],
    },
    "balance": {
        "cash": [
            "Cash And Cash Equivalents",
            "Cash Cash Equivalents And Short Term Investments",
            "Cash Financial",
            "Cash Cash Equivalents And Federal Funds Sold",
        ],
        "total_debt": ["Total Debt", "Long Term Debt And Capital Lease Obligation", "Long Term Debt"],
        "equity": [
            "Stockholders Equity",
            "Common Stock Equity",
            "Total Equity Gross Minority Interest",
        ],
        "total_assets": ["Total Assets"],
        "current_assets": ["Current Assets"],
        "current_liabilities": ["Current Liabilities"],
        "retained_earnings": ["Retained Earnings"],
    },
    "cashflow": {
        "operating_cash_flow": ["Operating Cash Flow", "Cash Flow From Continuing Operating Activities"],
        "capex": ["Capital Expenditure", "Purchase Of PPE", "Net PPE Purchase And Sale"],
        "free_cash_flow": ["Free Cash Flow"],
        "buybacks": ["Repurchase Of Capital Stock", "Common Stock Payments"],
    },
}


def _clean(v: Any) -> float | None:
    """Coerce a value to a JSON-safe float, mapping NaN/None/non-numeric to None."""
    if v is None:
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) or math.isinf(f) else f


def _price_factor(currency: str | None) -> float:
    """Tel-Aviv equities are quoted in agorot (ILA = 1/100 of a shekel), while
    EPS, market cap and financial statements are reported in whole shekels.
    Divide prices by 100 so the whole app is internally consistent in ILS.
    """
    return 100.0 if (currency or "").upper() == "ILA" else 1.0


def _disp_currency(currency: str | None) -> str | None:
    """Normalize the agorot quote currency to ILS for display."""
    return "ILS" if (currency or "").upper() == "ILA" else currency


def get_profile(symbol: str) -> dict:
    info = yf.Ticker(symbol).info
    ceo = None
    for officer in info.get("companyOfficers") or []:
        if "CEO" in (officer.get("title") or ""):
            ceo = officer.get("name")
            break
    return {
        "symbol": symbol.upper(),
        "name": info.get("longName") or info.get("shortName"),
        "exchange": info.get("exchange"),
        "sector": info.get("sector"),
        "industry": info.get("industry"),
        "website": info.get("website"),
        "ceo": ceo,
        "summary": info.get("longBusinessSummary"),
        # financial-statement reporting currency (ILS for Tel-Aviv names, etc.)
        "currency": _disp_currency(info.get("financialCurrency") or info.get("currency")),
    }


def get_quote(symbol: str) -> dict:
    t = yf.Ticker(symbol)
    fi = t.fast_info
    info = t.info
    raw_cur = getattr(fi, "currency", None)
    factor = _price_factor(raw_cur)  # agorot (ILA) -> shekels
    price = _clean(getattr(fi, "last_price", None))
    # NOTE: fast_info.previous_close is the close from TWO sessions ago (a known
    # yfinance quirk), which skews the daily change. Use the regular-market
    # previous close (yesterday's official close) instead, with fallbacks.
    prev = (
        _clean(getattr(fi, "regular_market_previous_close", None))
        or _clean(info.get("regularMarketPreviousClose"))
        or _clean(info.get("previousClose"))
        or _clean(getattr(fi, "previous_close", None))
    )
    if price is not None:
        price /= factor
    if prev is not None:
        prev /= factor
    change = change_pct = None
    if price is not None and prev:
        change = price - prev
        change_pct = (change / prev) * 100
    return {
        "symbol": symbol.upper(),
        "price": price,
        "previous_close": prev,
        "change": change,
        "change_pct": change_pct,
        # fast_info.market_cap = last_price * shares, so for agorot-quoted names
        # it is also 100x too large -> apply the same factor to get shekels.
        "market_cap": (
            _clean(getattr(fi, "market_cap", None)) / factor
            if _clean(getattr(fi, "market_cap", None)) is not None
            else None
        ),
        "currency": _disp_currency(raw_cur),
        "pe": _clean(info.get("trailingPE")),
        "dividend_yield": _clean(info.get("dividendYield")),
        "payout_ratio": _clean(info.get("payoutRatio")),
        # Extra valuation/profitability fields straight from yfinance .info.
        # These are populated for nearly every ticker (incl. Tel-Aviv names &
        # banks) even when the detailed statements are sparse, so they keep the
        # metrics panel full instead of showing blanks.
        "forward_pe": _clean(info.get("forwardPE")),
        "price_to_book": _clean(info.get("priceToBook")),
        "book_value": _clean(info.get("bookValue")),
        "roe": _clean(info.get("returnOnEquity")),  # fraction (0.15 = 15%)
        "profit_margin": _clean(info.get("profitMargins")),  # fraction
        "revenue_ttm": _clean(info.get("totalRevenue")),
        "eps_ttm": _clean(info.get("trailingEps")),
    }


def get_snapshot(symbol: str) -> dict:
    """52-week + day range, volume and beta for the at-a-glance panel.
    Prices are agorot-normalized for Tel-Aviv names, like the quote."""
    t = yf.Ticker(symbol)
    fi = t.fast_info
    info = t.info
    factor = _price_factor(getattr(fi, "currency", None))

    def px(v):
        v = _clean(v)
        return v / factor if v is not None else None

    return {
        "symbol": symbol.upper(),
        "year_high": px(getattr(fi, "year_high", None)) or px(info.get("fiftyTwoWeekHigh")),
        "year_low": px(getattr(fi, "year_low", None)) or px(info.get("fiftyTwoWeekLow")),
        "day_high": px(getattr(fi, "day_high", None)) or px(info.get("dayHigh")),
        "day_low": px(getattr(fi, "day_low", None)) or px(info.get("dayLow")),
        "volume": _clean(getattr(fi, "last_volume", None)) or _clean(info.get("volume")),
        "avg_volume": _clean(info.get("averageVolume")),
        "beta": _clean(info.get("beta")),
        "currency": _disp_currency(getattr(fi, "currency", None)),
    }


def get_history(symbol: str, range: str) -> dict:
    period, interval = _RANGE_MAP.get(range, _RANGE_MAP["1Y"])
    t = yf.Ticker(symbol)
    factor = _price_factor(getattr(t.fast_info, "currency", None))  # agorot -> shekels
    df = t.history(period=period, interval=interval)
    points = [
        {"t": idx.isoformat(), "close": _clean(row["Close"]) / factor}
        for idx, row in df.iterrows()
        if _clean(row["Close"]) is not None
    ]
    return {"symbol": symbol.upper(), "range": range, "interval": interval, "points": points}


_EST_LABELS = {
    "0q": "Current Quarter",
    "+1q": "Next Quarter",
    "0y": "Current Year",
    "+1y": "Next Year",
}


def _pct(v: Any) -> float | None:
    f = _clean(v)
    return f * 100 if f is not None else None


def _estimate_rows(df) -> list[dict]:
    """Normalize an earnings/revenue estimate DataFrame (index 0q/+1q/0y/+1y)."""
    rows = []
    if df is None or getattr(df, "empty", True):
        return rows
    for period, row in df.iterrows():
        rows.append(
            {
                "period": str(period),
                "label": _EST_LABELS.get(str(period), str(period)),
                "estimate": _clean(row.get("avg")),
                "low": _clean(row.get("low")),
                "high": _clean(row.get("high")),
                "growth": _pct(row.get("growth")),
                "analysts": _clean(row.get("numberOfAnalysts")),
            }
        )
    return rows


def get_estimates(symbol: str) -> dict:
    """Analyst forward estimates + earnings-surprise history (yfinance)."""
    t = yf.Ticker(symbol)
    # Price targets come quoted like the share price -> agorot for Tel-Aviv
    # names. Convert to shekels so they line up with our normalized prices.
    factor = _price_factor(getattr(t.fast_info, "currency", None))
    out: dict = {
        "symbol": symbol.upper(),
        "revenue": [],
        "eps": [],
        "surprises": [],
        "price_target": None,
    }
    try:
        out["revenue"] = _estimate_rows(t.revenue_estimate)
    except Exception:  # noqa: BLE001
        pass
    try:
        out["eps"] = _estimate_rows(t.earnings_estimate)
    except Exception:  # noqa: BLE001
        pass
    try:
        eh = t.earnings_history
        if eh is not None and not eh.empty:
            for q, row in eh.iterrows():
                actual = _clean(row.get("epsActual"))
                est = _clean(row.get("epsEstimate"))
                out["surprises"].append(
                    {
                        "quarter": str(q)[:10],
                        "eps_actual": actual,
                        "eps_estimate": est,
                        "surprise_pct": _pct(row.get("surprisePercent")),
                        "beat": (actual > est) if (actual is not None and est is not None) else None,
                    }
                )
    except Exception:  # noqa: BLE001
        pass
    try:
        pt = t.analyst_price_targets
        if pt:
            def _tgt(key):
                v = _clean(pt.get(key))
                return v / factor if v is not None else None

            out["price_target"] = {
                "current": _tgt("current"),
                "low": _tgt("low"),
                "high": _tgt("high"),
                "mean": _tgt("mean"),
            }
    except Exception:  # noqa: BLE001
        pass
    return out


def _row_values(df, labels: list[str], cols: list) -> list:
    """First matching label's values across cols, else all-None."""
    chosen = next((lb for lb in labels if lb in df.index), None)
    if chosen is None:
        return [None] * len(cols)
    return [_clean(df.loc[chosen, c]) for c in cols]


def _empty(series_list: list) -> bool:
    return not any(v is not None for v in series_list)


def get_financials(symbol: str, statement: str, freq: str) -> dict:
    t = yf.Ticker(symbol)
    attr = {
        ("income", "annual"): "income_stmt",
        ("income", "quarterly"): "quarterly_income_stmt",
        ("balance", "annual"): "balance_sheet",
        ("balance", "quarterly"): "quarterly_balance_sheet",
        ("cashflow", "annual"): "cashflow",
        ("cashflow", "quarterly"): "quarterly_cashflow",
    }[(statement, freq)]
    df = getattr(t, attr)

    # yfinance returns newest period first; reverse to oldest->newest for charts.
    cols = list(df.columns)[::-1]
    periods = [c.date().isoformat() for c in cols]

    series: dict[str, list] = {}
    for key, labels in _ROWS[statement].items():
        series[key] = _row_values(df, labels, cols)

    # --- Derived fallbacks for rows yfinance intermittently omits (common for
    # foreign/Tel-Aviv tickers). These keep the Score/ratio engines working. ---
    if statement == "balance":
        n = len(cols)
        total_liab = _row_values(df, ["Total Liabilities Net Minority Interest"], cols)
        # Total Assets = Total Liabilities + Total Equity, when the explicit
        # "Total Assets" line is missing.
        if _empty(series["total_assets"]):
            eq_full = _row_values(
                df, ["Total Equity Gross Minority Interest", "Stockholders Equity",
                      "Common Stock Equity"], cols,
            )
            series["total_assets"] = [
                (total_liab[i] + eq_full[i])
                if (total_liab[i] is not None and eq_full[i] is not None)
                else None
                for i in range(n)
            ]
        # Equity = Total Assets - Total Liabilities, as the reverse fallback.
        if _empty(series["equity"]):
            ta = series["total_assets"]
            series["equity"] = [
                (ta[i] - total_liab[i])
                if (ta[i] is not None and total_liab[i] is not None)
                else None
                for i in range(n)
            ]

    if statement == "income":
        # Operating income fallback: Gross Profit - Operating Expense.
        if _empty(series["operating_income"]):
            gp = series["gross_profit"]
            opex = _row_values(df, ["Operating Expense"], cols)
            series["operating_income"] = [
                (gp[i] - opex[i]) if (gp[i] is not None and opex[i] is not None) else None
                for i in range(len(cols))
            ]

    return {
        "symbol": symbol.upper(),
        "statement": statement,
        "freq": freq,
        "periods": periods,
        "series": series,
    }


def get_quotes_lite(symbols: list[str]) -> dict[str, dict]:
    """Price + daily change for many symbols in ONE Yahoo request.

    Used by list views (home page, macro) that only need the price and the day's
    move. Much faster than get_quote(), which makes two requests per symbol.
    US symbols only: Tel-Aviv (.TA) prices need the currency check in get_quote().
    Symbols Yahoo returns nothing for are simply missing from the result.
    """
    if not symbols:
        return {}
    df = yf.download(
        symbols,
        period="5d",
        interval="1d",
        group_by="ticker",
        auto_adjust=False,
        progress=False,
        threads=True,
    )
    out: dict[str, dict] = {}
    for sym in symbols:
        try:
            closes = df[sym]["Close"]
        except (KeyError, TypeError):
            try:
                closes = df["Close"] if len(symbols) == 1 else None
            except (KeyError, TypeError):
                closes = None
        if closes is None:
            continue
        closes = closes.dropna() if not hasattr(closes, "columns") else closes.dropna(how="all")
        if hasattr(closes, "columns"):  # single-symbol frames can keep a ticker level
            closes = closes.iloc[:, 0]
        if len(closes) == 0:
            continue
        factor = 1.0
        price = _clean(closes.iloc[-1])
        prev = _clean(closes.iloc[-2]) if len(closes) > 1 else None
        if price is not None:
            price /= factor
        if prev is not None:
            prev /= factor
        change = price - prev if price is not None and prev else None
        out[sym.upper()] = {
            "symbol": sym.upper(),
            "price": price,
            "previous_close": prev,
            "change": change,
            "change_pct": (change / prev * 100) if change is not None else None,
            "market_cap": None,
            "currency": "USD",
            "pe": None,
            "dividend_yield": None,
            "payout_ratio": None,
        }
    return out
