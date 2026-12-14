"""Stock service: provider + cache orchestration, plus derived metrics/ratios.

Routes call this layer, never the providers directly. TTLs here implement the
the caching policy.
"""
import logging
from concurrent.futures import ThreadPoolExecutor

from .. import cache
from . import markets
from ..providers import edgar, stockanalysis, yf

log = logging.getLogger(__name__)

DAY = 86_400


def _annual_series(sym: str) -> dict:
    """Fetch income/balance/cashflow annual statements concurrently and return
    their ``series`` dicts keyed by statement. Parallelizing the independent
    first-load network fetches makes the analysis page noticeably faster; once
    cached, each call is instant anyway.
    """
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = {st: ex.submit(financials, sym, st, "annual")
                for st in ("income", "balance", "cashflow")}
        return {st: futs[st].result()["series"] for st in futs}

# Per-data-type cache TTL (seconds).
_TTL = {
    "profile": 30 * DAY,
    "quote": 60,
    "financials": DAY,
    "history_1d": 60,
    "history_other": DAY,
}


def profile(symbol: str) -> dict:
    sym = symbol.upper()
    return cache.get_or_fetch(f"profile:{sym}", _TTL["profile"], lambda: yf.get_profile(sym))


def quote(symbol: str) -> dict:
    sym = symbol.upper()
    return cache.get_or_fetch(f"quote:{sym}", _TTL["quote"], lambda: yf.get_quote(sym))


def quotes(symbols: list[str]) -> dict[str, dict]:
    """Prices for many symbols at once. Fresh full quotes come from the cache;
    everything else is fetched in a single batched Yahoo request."""
    syms = list(dict.fromkeys(s.strip().upper() for s in symbols if s.strip()))[:100]
    out: dict[str, dict] = {}
    missing: list[str] = []
    for s in syms:
        hit = cache.peek(f"quote:{s}") or cache.peek(f"qlite:{s}")
        if hit is not None:
            out[s] = hit
        else:
            missing.append(s)
    lite = [s for s in missing if not s.endswith(".TA")]
    if lite:
        try:
            for s, q in yf.get_quotes_lite(lite).items():
                cache.put(f"qlite:{s}", q, _TTL["quote"])
                out[s] = q
        except Exception:  # noqa: BLE001 - fall back to per-symbol quotes below
            log.warning("batch quote download failed", exc_info=True)
    # Whatever the batch could not price (and Tel-Aviv names) gets a full quote.
    rest = [s for s in missing if s not in out]
    if rest:
        def one(s: str):
            try:
                return s, quote(s)
            except Exception:  # noqa: BLE001
                return s, None

        with ThreadPoolExecutor(max_workers=8) as pool:
            for s, q in pool.map(one, rest):
                if q is not None:
                    out[s] = q
    return out


def history(symbol: str, range: str) -> dict:
    sym = symbol.upper()
    ttl = _TTL["history_1d"] if range == "1D" else _TTL["history_other"]
    return cache.get_or_fetch(f"history:{sym}:{range}", ttl, lambda: yf.get_history(sym, range))


def _close_on_or_before(points: list, target_iso: str):
    """Close of the last point dated on/before target_iso (points oldest->newest)."""
    res = None
    for p in points:
        if p["t"][:10] <= target_iso:
            res = p["close"]
        else:
            break
    return res


def _returns(sym: str) -> dict:
    """Price returns (%) over standard windows, from cached history."""
    from datetime import date, timedelta

    out = {"1M": None, "3M": None, "6M": None, "YTD": None, "1Y": None, "5Y": None}
    last = None
    try:
        pts = history(sym, "1Y")["points"]
        if pts:
            last = pts[-1]["close"]
            today = date.fromisoformat(pts[-1]["t"][:10])

            def pct(base):
                return ((last - base) / base * 100) if (base and last) else None

            out["1M"] = pct(_close_on_or_before(pts, (today - timedelta(days=30)).isoformat()))
            out["3M"] = pct(_close_on_or_before(pts, (today - timedelta(days=91)).isoformat()))
            out["6M"] = pct(_close_on_or_before(pts, (today - timedelta(days=182)).isoformat()))
            out["YTD"] = pct(_close_on_or_before(pts, f"{today.year}-01-01"))
            out["1Y"] = pct(pts[0]["close"])
    except Exception:  # noqa: BLE001
        pass
    try:
        if last is not None:
            p5 = history(sym, "5Y")["points"]
            if p5 and p5[0]["close"]:
                out["5Y"] = (last - p5[0]["close"]) / p5[0]["close"] * 100
    except Exception:  # noqa: BLE001
        pass
    return out


def snapshot(symbol: str) -> dict:
    """At-a-glance panel: 52w/day range, volume, beta + multi-period returns."""
    sym = symbol.upper()

    def fetch():
        snap = yf.get_snapshot(sym)
        snap["returns"] = _returns(sym)
        return snap

    return cache.get_or_fetch(f"snapshot:{sym}", _TTL["quote"], fetch)


def _fetch_financials(sym: str, statement: str, freq: str) -> dict:
    """Tries deepest source first, falling back on failure/empty:
      - annual: EDGAR (~16yr official) -> stockanalysis (5yr) -> yfinance
      - quarterly: EDGAR (~44q official, Q4 derived) -> stockanalysis (20q) -> yfinance

    Tel-Aviv (".TA") names: stockanalysis.com covers them under its
    international path (/quote/tlv/), with deeper quarterly history and bank
    line-items (operating income) that yfinance often drops -> try it first,
    then fall back to yfinance (whose rich .info still powers the metrics panel).
    They have no SEC/EDGAR presence, so EDGAR is skipped.
    """
    providers = [stockanalysis, yf] if markets.is_tase(sym) else [edgar, stockanalysis, yf]
    last_err: Exception | None = None
    for prov in providers:
        try:
            data = prov.get_financials(sym, statement, freq)
            if data["periods"]:
                data["source"] = prov.name
                return data
            raise ValueError("empty periods")
        except Exception as e:  # noqa: BLE001 - try next provider
            last_err = e
            log.warning("%s failed for %s %s/%s: %s", prov.name, sym, statement, freq, e)
    raise RuntimeError(f"all providers failed for {sym} {statement}/{freq}: {last_err}")


def _backfill_per_share(sym: str, data: dict) -> dict:
    """EDGAR lacks some tags for certain companies: standard EPS/share-count for
    multi-class cos (e.g. Visa), and gross profit for companies without a cost of
    revenue (e.g. Visa). When such income fields are entirely empty, backfill
    them (aligned by fiscal year) from stockanalysis, which has them for ~5 years.
    """
    if data.get("statement") != "income" or markets.is_tase(sym):
        return data  # stockanalysis has no Tel-Aviv coverage to backfill from
    series = data["series"]
    backfillable = ["eps_diluted", "shares_diluted", "gross_profit"]
    needed = [f for f in backfillable if not any(v is not None for v in series.get(f) or [])]
    if not needed:
        return data
    try:
        sa = stockanalysis.get_financials(sym, "income", data["freq"])
    except Exception:  # noqa: BLE001
        return data
    for field in needed:
        if field not in sa["series"]:
            continue
        by_year = {p[:4]: sa["series"][field][i] for i, p in enumerate(sa["periods"])}
        series[field] = [by_year.get(p[:4]) for p in data["periods"]]
    return data


def financials(symbol: str, statement: str, freq: str) -> dict:
    sym = symbol.upper()
    return cache.get_or_fetch(
        f"fin:{sym}:{statement}:{freq}",
        _TTL["financials"],
        lambda: _backfill_per_share(sym, _fetch_financials(sym, statement, freq)),
    )


def _latest(series: list | None):
    """Most recent non-null value from an oldest->newest series."""
    if not series:
        return None
    for v in reversed(series):
        if v is not None:
            return v
    return None


def metrics(symbol: str) -> dict:
    """Key-metrics panel: combines the live quote with the latest annual statements."""
    sym = symbol.upper()
    q = quote(sym)
    ser = _annual_series(sym)
    inc, bal, cf = ser["income"], ser["balance"], ser["cashflow"]

    revenue = _latest(inc["revenue"]) or q.get("revenue_ttm")
    gross = _latest(inc["gross_profit"])
    op_inc = _latest(inc["operating_income"])
    net_inc = _latest(inc["net_income"])
    fcf = _latest(cf["free_cash_flow"])
    cash = _latest(bal["cash"])
    debt = _latest(bal["total_debt"])
    mcap = q.get("market_cap")

    def pct(num, den):
        return (num / den * 100) if (num is not None and den) else None

    # yfinance returns payoutRatio as a fraction (0.1259 = 12.59%); dividendYield
    # is already a percent (0.35 = 0.35%). Normalize both to percent for display.
    payout = q.get("payout_ratio")
    payout_pct = payout * 100 if payout is not None else None

    # roe / profit_margin from .info arrive as fractions; convert to percent.
    roe = q.get("roe")
    roe_pct = roe * 100 if roe is not None else None
    info_margin = q.get("profit_margin")
    info_margin_pct = info_margin * 100 if info_margin is not None else None

    # Net margin: prefer the statement-derived value, fall back to .info so
    # banks / Tel-Aviv names (sparse statements) still show a figure.
    net_margin = pct(net_inc, revenue)
    if net_margin is None:
        net_margin = info_margin_pct

    return {
        "symbol": sym,
        "market_cap": mcap,
        "pe": q.get("pe"),
        "forward_pe": q.get("forward_pe"),
        "price_to_book": q.get("price_to_book"),
        "book_value": q.get("book_value"),
        "roe": roe_pct,
        "eps_ttm": q.get("eps_ttm"),
        "fcf_yield": pct(fcf, mcap),
        "dividend_yield": q.get("dividend_yield"),
        "payout_ratio": payout_pct,
        "total_cash": cash,
        "total_debt": debt,
        "net_cash_position": (cash - debt) if (cash is not None and debt is not None) else None,
        "gross_margin": pct(gross, revenue),
        "operating_margin": pct(op_inc, revenue),
        "net_income_margin": net_margin,
    }


def ratios(symbol: str, freq: str = "annual") -> dict:
    """Margin trends + Rule of 40 over each reported period."""
    sym = symbol.upper()
    inc = financials(sym, "income", freq)
    rev = inc["series"]["revenue"]
    gross = inc["series"]["gross_profit"]
    op = inc["series"]["operating_income"]
    net = inc["series"]["net_income"]
    periods = inc["periods"]

    def margin(num_list):
        return [
            (num_list[i] / rev[i] * 100) if (num_list[i] is not None and rev[i]) else None
            for i in range(len(rev))
        ]

    # Rule of 40 = revenue growth % + operating (FCF) margin %.
    op_margin = margin(op)
    rev_growth = [None]
    for i in range(1, len(rev)):
        prev, cur = rev[i - 1], rev[i]
        rev_growth.append(((cur - prev) / prev * 100) if (prev and cur is not None) else None)
    rule_of_40 = [
        (rev_growth[i] + op_margin[i])
        if (rev_growth[i] is not None and op_margin[i] is not None)
        else None
        for i in range(len(rev))
    ]

    return {
        "symbol": sym,
        "freq": freq,
        "periods": periods,
        "gross_margin": margin(gross),
        "operating_margin": op_margin,
        "net_income_margin": margin(net),
        "revenue_growth": rev_growth,
        "rule_of_40": rule_of_40,
    }


def _money_str(n, cur: str = "$") -> str:
    if n is None:
        return "—"
    a = abs(n)
    if a >= 1e12:
        return f"{cur}{n / 1e12:.2f}T"
    if a >= 1e9:
        return f"{cur}{n / 1e9:.2f}B"
    if a >= 1e6:
        return f"{cur}{n / 1e6:.2f}M"
    return f"{cur}{n:.0f}"


def insights(symbol: str) -> dict:
    """Rule-based bull/bear analysis synthesized from the fundamentals, scores,
    growth and analyst estimates we already compute. Deterministic (no LLM)."""
    sym = symbol.upper()
    m = metrics(sym)
    sc = score(sym)
    q = quote(sym)
    inc = financials(sym, "income", "annual")
    rev = inc["series"].get("revenue") or []
    ni = inc["series"].get("net_income") or []
    try:
        est = estimates(sym)
    except Exception:  # noqa: BLE001
        est = {}

    cur = "₪" if (q.get("currency") or "").upper() == "ILS" else "$"

    bull: list[str] = []
    bear: list[str] = []

    rev_nn = [x for x in rev if x is not None]
    rev_yoy = (
        (rev_nn[-1] - rev_nn[-2]) / abs(rev_nn[-2]) * 100
        if len(rev_nn) >= 2 and rev_nn[-2]
        else None
    )
    rev_cagr = (
        ((rev_nn[-1] / rev_nn[-4]) ** (1 / 3) - 1) * 100
        if len(rev_nn) >= 4 and rev_nn[-4] and rev_nn[-4] > 0
        else None
    )
    nm_now = m.get("net_income_margin")
    nm_prev = (ni[-2] / rev[-2] * 100) if (len(ni) >= 2 and len(rev) >= 2 and rev[-2] and ni[-2] is not None) else None
    gm, pe, fcfy = m.get("gross_margin"), m.get("pe"), m.get("fcf_yield")
    dy, netcash = m.get("dividend_yield"), m.get("net_cash_position")
    f_score, z_zone, z_score = sc.get("f_score"), sc.get("z_zone"), sc.get("z_score")

    eps_next = next((r for r in est.get("eps", []) if r.get("period") == "+1y"), None)
    surprises = est.get("surprises", [])
    beats = sum(1 for s in surprises if s.get("beat") is True)
    misses = sum(1 for s in surprises if s.get("beat") is False)

    # --- Bull signals ---
    if nm_now is not None and nm_now >= 15:
        bull.append(f"Highly profitable with a {nm_now:.1f}% net margin.")
    if gm is not None and gm >= 50:
        bull.append(f"Strong {gm:.1f}% gross margin suggests durable pricing power.")
    if rev_yoy is not None and rev_yoy >= 10:
        bull.append(f"Revenue grew {rev_yoy:.1f}% year-over-year.")
    elif rev_cagr is not None and rev_cagr >= 10:
        bull.append(f"Revenue compounded at {rev_cagr:.1f}% annually over 3 years.")
    if f_score is not None and f_score >= 7:
        bull.append(f"Strong Piotroski F-Score of {f_score}/9.")
    if z_zone == "Safe" and z_score is not None:
        bull.append(f"Altman Z-Score of {z_score:.1f} sits in the safe zone.")
    if netcash is not None and netcash > 0:
        bull.append(f"Net cash positive — {_money_str(netcash, cur)} more cash than debt.")
    if fcfy is not None and fcfy >= 4:
        bull.append(f"Attractive free-cash-flow yield of {fcfy:.1f}%.")
    if dy is not None and dy >= 2:
        bull.append(f"Pays a {dy:.2f}% dividend yield.")
    if nm_prev is not None and nm_now is not None and nm_now > nm_prev + 0.5:
        bull.append(f"Net margin expanding ({nm_prev:.1f}% → {nm_now:.1f}%).")
    if eps_next and eps_next.get("growth") is not None and eps_next["growth"] >= 10:
        bull.append(f"Analysts expect EPS to grow {eps_next['growth']:.0f}% next year.")
    if surprises and beats >= 3:
        bull.append(f"Beat EPS estimates in {beats} of the last {len(surprises)} quarters.")

    # --- Bear signals ---
    if pe is not None and pe >= 35:
        bear.append(f"Rich valuation at {pe:.1f}x trailing earnings.")
    if pe is not None and pe < 0:
        bear.append("Currently unprofitable on a trailing basis (negative P/E).")
    if nm_now is not None and 0 <= nm_now < 5:
        bear.append(f"Thin net margin of {nm_now:.1f}%.")
    if rev_yoy is not None and rev_yoy < 0:
        bear.append(f"Revenue declined {abs(rev_yoy):.1f}% year-over-year.")
    if f_score is not None and f_score <= 3:
        bear.append(f"Weak Piotroski F-Score of {f_score}/9.")
    if z_zone == "Distress" and z_score is not None:
        bear.append(f"Altman Z-Score of {z_score:.1f} signals financial distress.")
    if netcash is not None and netcash < 0:
        bear.append(f"Carries net debt of {_money_str(-netcash, cur)}.")
    if fcfy is not None and fcfy < 0:
        bear.append("Burning cash — negative free-cash-flow yield.")
    if nm_prev is not None and nm_now is not None and nm_now < nm_prev - 0.5:
        bear.append(f"Net margin contracting ({nm_prev:.1f}% → {nm_now:.1f}%).")
    if eps_next and eps_next.get("growth") is not None and eps_next["growth"] < 0:
        bear.append(f"Analysts expect EPS to fall {abs(eps_next['growth']):.0f}% next year.")
    if surprises and misses >= 2:
        bear.append(f"Missed EPS estimates in {misses} of the last {len(surprises)} quarters.")

    # --- Verdict ---
    pts = len(bull) - len(bear)
    if f_score is not None:
        pts += (f_score - 4) * 0.5
    if pts >= 2:
        verdict, verdict_class = "Bullish", "bull"
    elif pts <= -2:
        verdict, verdict_class = "Bearish", "bear"
    else:
        verdict, verdict_class = "Mixed", "mixed"

    # --- Summary sentence ---
    prof = "highly profitable" if (nm_now or 0) >= 15 else "profitable" if (nm_now or 0) > 0 else "currently unprofitable"
    if rev_yoy is None:
        growth = "steady"
    elif rev_yoy >= 15:
        growth = "fast-growing"
    elif rev_yoy > 2:
        growth = "growing"
    elif rev_yoy < 0:
        growth = "contracting"
    else:
        growth = "mature"
    summary = f"{sym} is a {prof}, {growth} business"
    if pe is not None and pe > 0:
        val = "a premium" if pe >= 30 else "a moderate" if pe >= 15 else "a modest"
        summary += f", trading at {val} valuation of {pe:.1f}x earnings."
    else:
        summary += "."

    # --- Highlight chips ---
    highlights: list[dict] = []

    def chip(label, val):
        if val is not None:
            highlights.append({"label": label, "value": val})

    chip("P/E", f"{pe:.1f}x" if pe is not None else None)
    chip("Net Margin", f"{nm_now:.1f}%" if nm_now is not None else None)
    chip("Rev Growth", f"{rev_yoy:+.1f}%" if rev_yoy is not None else None)
    chip("FCF Yield", f"{fcfy:.1f}%" if fcfy is not None else None)
    chip("Div Yield", f"{dy:.2f}%" if dy else None)
    chip("F-Score", f"{f_score}/9" if f_score is not None else None)
    chip("Z-Score", f"{z_score:.1f}" if z_score is not None else None)

    return {
        "symbol": sym,
        "summary": summary,
        "verdict": verdict,
        "verdict_class": verdict_class,
        "bull": bull,
        "bear": bear,
        "highlights": highlights,
        "disclaimer": "Auto-generated from reported fundamentals and analyst data. Not investment advice.",
    }


def filings(symbol: str) -> dict:
    """Recent SEC filings (EDGAR), cached 1 day.

    Tel-Aviv-only companies file with the Israel Securities Authority (MAYA),
    not the SEC, so EDGAR has nothing for them -- return an empty, labelled set.
    """
    sym = symbol.upper()
    if markets.is_tase(sym):
        return {"symbol": sym, "filings": [], "unavailable": "tase"}
    return cache.get_or_fetch(
        f"filings:{sym}",
        _TTL["financials"],
        lambda: {"symbol": sym, "filings": edgar.get_filings(sym)},
    )


def estimates(symbol: str) -> dict:
    """Analyst forward estimates + surprise history (yfinance), cached 1 day."""
    sym = symbol.upper()
    return cache.get_or_fetch(
        f"estimates:{sym}", _TTL["financials"], lambda: yf.get_estimates(sym)
    )


def valuation_defaults(symbol: str) -> dict:
    """Sensible starting inputs for the valuation calculator, from the latest
    annual statements + live quote. The frontend lets the user edit these.
    """
    sym = symbol.upper()
    q = quote(sym)
    inc = financials(sym, "income", "annual")
    rev = inc["series"]["revenue"]
    ni = inc["series"]["net_income"]
    sh = inc["series"]["shares_diluted"]

    rev_latest = _latest(rev)
    ni_latest = _latest(ni)
    sh_latest = _latest(sh)
    net_margin = (ni_latest / rev_latest * 100) if (ni_latest and rev_latest) else None

    # Historical revenue CAGR over the available window (capped to last 6 points).
    nn = [x for x in rev if x is not None][-6:]
    hist_growth = None
    if len(nn) >= 2 and nn[0] > 0:
        years = len(nn) - 1
        hist_growth = ((nn[-1] / nn[0]) ** (1 / years) - 1) * 100

    return {
        "symbol": sym,
        "current_price": q.get("price"),
        "market_cap": q.get("market_cap"),
        "shares": sh_latest,
        "revenue": rev_latest,
        "net_margin": net_margin,
        "current_pe": q.get("pe"),
        "hist_growth": hist_growth,
    }


def balance_ratios(symbol: str, freq: str = "annual") -> dict:
    """Leverage and liquidity ratios per reporting period."""
    sym = symbol.upper()
    bal = financials(sym, "balance", freq)
    s = bal["series"]
    periods = bal["periods"]
    n = len(periods)
    debt = s.get("total_debt") or [None] * n
    eq = s.get("equity") or [None] * n
    ca = s.get("current_assets") or [None] * n
    cl = s.get("current_liabilities") or [None] * n

    def div(a, b):
        return (a / b) if (a is not None and b) else None

    return {
        "symbol": sym,
        "freq": freq,
        "periods": periods,
        "debt_to_equity": [div(debt[i], eq[i]) for i in range(n)],
        "current_ratio": [div(ca[i], cl[i]) for i in range(n)],
    }


def _cur_prev(series: list | None) -> tuple:
    """Most-recent and prior-period values from an oldest->newest series."""
    vals = series or []
    cur = vals[-1] if len(vals) >= 1 else None
    prev = vals[-2] if len(vals) >= 2 else None
    return cur, prev


def _div(a, b):
    return (a / b) if (a is not None and b not in (None, 0)) else None


def score(symbol: str) -> dict:
    """Composite quality/health scores from the latest two annual statements:

    - Piotroski F-Score (0-9): fundamental strength across profitability,
      leverage/liquidity, and operating efficiency. 8-9 strong, 0-2 weak.
    - Altman Z-Score: bankruptcy-risk model. >2.99 safe, 1.81-2.99 grey,
      <1.81 distress.
    """
    sym = symbol.upper()
    q = quote(sym)
    ser = _annual_series(sym)
    inc, bal, cf = ser["income"], ser["balance"], ser["cashflow"]

    ni_c, ni_p = _cur_prev(inc.get("net_income"))
    rev_c, rev_p = _cur_prev(inc.get("revenue"))
    gp_c, gp_p = _cur_prev(inc.get("gross_profit"))
    op_c, _ = _cur_prev(inc.get("operating_income"))
    sh_c, sh_p = _cur_prev(inc.get("shares_diluted"))
    ta_c, ta_p = _cur_prev(bal.get("total_assets"))
    eq_c, _ = _cur_prev(bal.get("equity"))
    ca_c, ca_p = _cur_prev(bal.get("current_assets"))
    cl_c, cl_p = _cur_prev(bal.get("current_liabilities"))
    debt_c, debt_p = _cur_prev(bal.get("total_debt"))
    re_c, _ = _cur_prev(bal.get("retained_earnings"))
    ocf_c, _ = _cur_prev(cf.get("operating_cash_flow"))

    roa_c, roa_p = _div(ni_c, ta_c), _div(ni_p, ta_p)
    cr_c, cr_p = _div(ca_c, cl_c), _div(ca_p, cl_p)
    lev_c, lev_p = _div(debt_c, ta_c), _div(debt_p, ta_p)
    gm_c, gm_p = _div(gp_c, rev_c), _div(gp_p, rev_p)
    at_c, at_p = _div(rev_c, ta_c), _div(rev_p, ta_p)

    def chk(label: str, group: str, passed) -> dict:
        return {"label": label, "group": group, "passed": passed}

    def gt(a, b):
        return (a > b) if (a is not None and b is not None) else None

    def lt(a, b):
        return (a < b) if (a is not None and b is not None) else None

    criteria = [
        chk("Positive return on assets", "Profitability", (roa_c > 0) if roa_c is not None else None),
        chk("Positive operating cash flow", "Profitability", (ocf_c > 0) if ocf_c is not None else None),
        chk("Return on assets improving", "Profitability", gt(roa_c, roa_p)),
        chk("Cash flow exceeds net income", "Profitability",
            gt(ocf_c, ni_c) if (ocf_c is not None and ni_c is not None) else None),
        chk("Leverage decreasing", "Leverage & liquidity", lt(lev_c, lev_p)),
        chk("Current ratio improving", "Leverage & liquidity", gt(cr_c, cr_p)),
        chk("No share dilution", "Leverage & liquidity",
            (sh_c <= sh_p) if (sh_c is not None and sh_p is not None) else None),
        chk("Gross margin improving", "Operating efficiency", gt(gm_c, gm_p)),
        chk("Asset turnover improving", "Operating efficiency", gt(at_c, at_p)),
    ]
    f_score = sum(1 for c in criteria if c["passed"] is True)
    f_available = sum(1 for c in criteria if c["passed"] is not None)

    if f_score >= 8:
        f_rating = "Strong"
    elif f_score >= 5:
        f_rating = "Moderate"
    else:
        f_rating = "Weak"

    # Altman Z-Score components.
    mcap = q.get("market_cap")
    total_liab = (ta_c - eq_c) if (ta_c is not None and eq_c is not None) else None
    wc = (ca_c - cl_c) if (ca_c is not None and cl_c is not None) else None
    z_a = _div(wc, ta_c)
    z_b = _div(re_c, ta_c)
    z_c = _div(op_c, ta_c)
    z_d = _div(mcap, total_liab)
    z_e = _div(rev_c, ta_c)
    weights = {"A": 1.2, "B": 1.4, "C": 3.3, "D": 0.6, "E": 1.0}
    parts = {"A": z_a, "B": z_b, "C": z_c, "D": z_d, "E": z_e}
    z_score = (
        sum(weights[k] * parts[k] for k in weights)
        if all(parts[k] is not None for k in weights)
        else None
    )
    if z_score is None:
        z_zone = None
    elif z_score > 2.99:
        z_zone = "Safe"
    elif z_score >= 1.81:
        z_zone = "Grey"
    else:
        z_zone = "Distress"

    z_components = [
        {"key": "A", "label": "Working capital / assets", "value": z_a, "weight": weights["A"]},
        {"key": "B", "label": "Retained earnings / assets", "value": z_b, "weight": weights["B"]},
        {"key": "C", "label": "EBIT / assets", "value": z_c, "weight": weights["C"]},
        {"key": "D", "label": "Market cap / total liabilities", "value": z_d, "weight": weights["D"]},
        {"key": "E", "label": "Revenue / assets", "value": z_e, "weight": weights["E"]},
    ]

    return {
        "symbol": sym,
        "f_score": f_score,
        "f_available": f_available,
        "f_rating": f_rating,
        "f_criteria": criteria,
        "z_score": z_score,
        "z_zone": z_zone,
        "z_components": z_components,
    }


def pe_series(symbol: str, rng: str = "5Y") -> dict:
    """Daily trailing P/E: close price / trailing-twelve-month diluted EPS.

    TTM EPS is a step function that updates at each quarter end; we join it
    against the daily price series with a single forward pass.
    """
    sym = symbol.upper()
    hist = history(sym, rng)
    incq = financials(sym, "income", "quarterly")
    eps = incq["series"].get("eps_diluted") or []
    qdates = incq["periods"]

    # TTM steps: (quarter_end_date, sum of trailing 4 quarters' EPS), ascending.
    steps: list[tuple[str, float]] = []
    for i in range(3, len(eps)):
        window = eps[i - 3 : i + 1]
        if all(x is not None for x in window):
            steps.append((qdates[i], sum(window)))

    points = []
    j = 0
    cur_ttm: float | None = None
    for p in hist["points"]:
        day = p["t"][:10]
        while j < len(steps) and steps[j][0] <= day:
            cur_ttm = steps[j][1]
            j += 1
        pe = (p["close"] / cur_ttm) if (cur_ttm and cur_ttm > 0) else None
        points.append({"t": p["t"], "value": pe})

    # Drop the leading stretch before TTM EPS is first available.
    start = 0
    while start < len(points) and points[start]["value"] is None:
        start += 1
    return {"symbol": sym, "range": rng, "points": points[start:]}
