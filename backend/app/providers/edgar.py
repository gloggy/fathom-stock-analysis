"""SEC EDGAR provider -- deep, official US fundamentals (no API key, ~10-15 yr).

Uses the EDGAR XBRL "company facts" API (data.sec.gov). The hard parts, handled
here:
  - ticker -> CIK lookup (SEC company_tickers.json)
  - companies change XBRL tags across years, so each metric has a fallback chain
    of us-gaap concepts that we stitch by fiscal-year-end date
  - some metrics aren't tagged directly (FCF = OCF - capex; total debt = sum of
    long/short-term debt) so we compute them
  - sign convention normalized to match the other providers (capex/buybacks are
    negative outflows)

Supports both annual (10-K) and quarterly. For quarterly, 10-Q filings report
the three interim quarters (~90-day periods) directly; the fourth quarter is
never filed on its own, so we derive it as the annual (10-K) value minus the
three interim quarters of the same fiscal year. Balance-sheet items are instant
snapshots, so we just take every period-end.
SEC requires a descriptive User-Agent.
"""
import functools
from datetime import date

import requests

name = "edgar"

_UA = "Fathom/0.1 (educational; contact@fathom.local)"

# metric -> (ordered concept fallback chain, xbrl unit)
_METRICS = {
    "income": {
        "net_income": (["NetIncomeLoss"], "USD"),  # spine
        "revenue": (
            ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"],
            "USD",
        ),
        "gross_profit": (["GrossProfit"], "USD"),
        "operating_income": (["OperatingIncomeLoss"], "USD"),
        "eps_diluted": (["EarningsPerShareDiluted"], "USD/shares"),
        "shares_diluted": (["WeightedAverageNumberOfDilutedSharesOutstanding"], "shares"),
    },
    "balance": {
        "total_assets": (["Assets"], "USD"),  # spine
        "cash": (["CashAndCashEquivalentsAtCarryingValue"], "USD"),
        "equity": (
            [
                "StockholdersEquity",
                "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
            ],
            "USD",
        ),
        "current_assets": (["AssetsCurrent"], "USD"),
        "current_liabilities": (["LiabilitiesCurrent"], "USD"),
        "retained_earnings": (["RetainedEarningsAccumulatedDeficit"], "USD"),
    },
    "cashflow": {
        "operating_cash_flow": (
            [
                "NetCashProvidedByUsedInOperatingActivities",
                "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations",
            ],
            "USD",
        ),  # spine
        "capex": (
            ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"],
            "USD",
        ),
        "buybacks": (["PaymentsForRepurchaseOfCommonStock"], "USD"),
    },
}

_SPINE = {"income": "net_income", "balance": "total_assets", "cashflow": "operating_cash_flow"}


@functools.lru_cache(maxsize=1)
def _ticker_to_cik() -> dict[str, int]:
    r = requests.get(
        "https://www.sec.gov/files/company_tickers.json",
        headers={"User-Agent": _UA},
        timeout=15,
    )
    r.raise_for_status()
    return {row["ticker"].upper(): row["cik_str"] for row in r.json().values()}


@functools.lru_cache(maxsize=16)
def _company_facts(cik: int) -> dict:
    """Raw companyfacts JSON. Cached in-process so one ticker view (income +
    balance + cashflow) only downloads the (large) payload once."""
    r = requests.get(
        f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json",
        headers={"User-Agent": _UA},
        timeout=30,
    )
    r.raise_for_status()
    return r.json()


def _facts_entries(facts: dict, concept: str, unit: str) -> list[dict]:
    node = facts.get("facts", {}).get("us-gaap", {}).get(concept)
    if not node or unit not in node.get("units", {}):
        return []
    return node["units"][unit]


def _annual_by_end(facts: dict, concept: str, unit: str) -> dict[str, float]:
    """{fiscal_year_end_date -> value} from 10-K filings for one concept."""
    out: dict[str, float] = {}
    for e in _facts_entries(facts, concept, unit):
        if e.get("form") not in ("10-K", "10-K/A"):
            continue
        if "start" in e:  # duration concept -> keep ~full-year periods only
            days = (date.fromisoformat(e["end"]) - date.fromisoformat(e["start"])).days
            if days < 340 or days > 380:
                continue
        out[e["end"]] = e["val"]  # newer filings overwrite; values agree
    return out


_Q_FORMS = ("10-Q", "10-Q/A", "10-K", "10-K/A")


def _quarterly_by_end(facts: dict, concept: str, unit: str) -> dict[str, float]:
    """{quarter_end_date -> discrete-quarter value} for one concept.

    - Instant concepts (balance sheet): every reported period-end snapshot.
    - Duration concepts (income/cash flow): 10-Q/10-K periods are reported on a
      cumulative year-to-date basis (3mo, 6mo, 9mo, then the 10-K's 12mo). We
      group periods by fiscal-year start and difference the cumulative ladder, so
      Q2 = 6mo - 3mo, Q3 = 9mo - 6mo, Q4 = 12mo - 9mo. Standalone 3-month periods
      (when a company files them directly) fall out as single-entry groups.
    """
    entries = _facts_entries(facts, concept, unit)
    if not entries:
        return {}

    # Instant concept (no period start) -> just take each period-end snapshot.
    if not any("start" in e for e in entries):
        out: dict[str, float] = {}
        for e in entries:
            if e.get("form") in _Q_FORMS:
                out[e["end"]] = e["val"]  # newer filings overwrite
        return out

    # Duration concept: group by fiscal-year start, dedup by end (latest filing
    # wins), then difference the cumulative ladder into discrete quarters.
    groups: dict[str, dict[str, tuple[int, float]]] = {}
    for e in entries:
        if "start" not in e or e.get("form") not in _Q_FORMS:
            continue
        days = (date.fromisoformat(e["end"]) - date.fromisoformat(e["start"])).days
        if days < 80 or days > 380:
            continue
        groups.setdefault(e["start"], {})[e["end"]] = (days, e["val"])

    quarters: dict[str, float] = {}
    for ladder in groups.values():
        # Ascending by cumulative period length == chronological within the year.
        items = sorted(ladder.items(), key=lambda kv: kv[1][0])
        prev_days, prev_val = 0, 0.0
        for end_str, (days, val) in items:
            if 80 <= days - prev_days <= 100:  # this increment is one quarter
                quarters[end_str] = val - prev_val
            prev_days, prev_val = days, val
    return quarters


def _merge_chain(facts: dict, chain: list[str], unit: str, extract) -> dict[str, float]:
    """Stitch a concept fallback chain: earlier concepts win, later fill gaps.
    `extract` is _annual_by_end or _quarterly_by_end."""
    merged: dict[str, float] = {}
    for concept in reversed(chain):
        merged.update(extract(facts, concept, unit))
    return merged


def get_filings(symbol: str, limit: int = 60) -> list[dict]:
    """Recent SEC filings for a ticker from the EDGAR submissions API.

    Returns [{form, filing_date, report_date, description, url}] newest-first.
    """
    sym = symbol.upper()
    cik = _ticker_to_cik().get(sym)
    if cik is None:
        raise ValueError(f"edgar: no CIK for {sym}")
    r = requests.get(
        f"https://data.sec.gov/submissions/CIK{cik:010d}.json",
        headers={"User-Agent": _UA},
        timeout=20,
    )
    r.raise_for_status()
    rec = r.json().get("filings", {}).get("recent", {})
    forms = rec.get("form", [])
    acc = rec.get("accessionNumber", [])
    fdate = rec.get("filingDate", [])
    rdate = rec.get("reportDate", [])
    primary = rec.get("primaryDocument", [])
    descr = rec.get("primaryDocDescription", [])

    out: list[dict] = []
    for i in range(len(forms)):
        accession = acc[i] if i < len(acc) else ""
        doc = primary[i] if i < len(primary) else ""
        if accession and doc:
            url = (
                f"https://www.sec.gov/Archives/edgar/data/{cik}/"
                f"{accession.replace('-', '')}/{doc}"
            )
        else:
            url = f"https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK={cik}"
        out.append(
            {
                "form": forms[i],
                "filing_date": fdate[i] if i < len(fdate) else None,
                "report_date": (rdate[i] if i < len(rdate) and rdate[i] else None),
                "description": (descr[i] if i < len(descr) and descr[i] else None),
                "url": url,
            }
        )
        if len(out) >= limit:
            break
    return out


def get_financials(symbol: str, statement: str, freq: str) -> dict:
    if freq not in ("annual", "quarterly"):
        raise NotImplementedError(f"edgar: unsupported freq {freq!r}")
    extract = _annual_by_end if freq == "annual" else _quarterly_by_end
    sym = symbol.upper()
    cik = _ticker_to_cik().get(sym)
    if cik is None:
        raise ValueError(f"edgar: no CIK for {sym}")
    facts = _company_facts(cik)

    # Resolve each metric to {end_date -> value}.
    resolved = {
        key: _merge_chain(facts, chain, unit, extract)
        for key, (chain, unit) in _METRICS[statement].items()
    }

    # Derived metrics.
    if statement == "income":
        # Many companies (e.g. Alphabet) don't tag GrossProfit -> compute it.
        if not resolved["gross_profit"]:
            cost = _merge_chain(
                facts,
                ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold"],
                "USD",
                extract,
            )
            rev = resolved["revenue"]
            resolved["gross_profit"] = {d: rev[d] - cost[d] for d in rev if d in cost}
        # Backfill diluted share count from net income / diluted EPS where missing.
        sh, ni, eps = resolved["shares_diluted"], resolved["net_income"], resolved["eps_diluted"]
        for d in ni:
            if sh.get(d) is None and eps.get(d):
                sh[d] = ni[d] / eps[d]
    if statement == "balance":
        lt = _merge_chain(facts, ["LongTermDebtNoncurrent", "LongTermDebt"], "USD", extract)
        cur = _merge_chain(facts, ["LongTermDebtCurrent", "DebtCurrent"], "USD", extract)
        resolved["total_debt"] = {
            d: lt.get(d, 0.0) + cur.get(d, 0.0) for d in set(lt) | set(cur)
        }
    if statement == "cashflow":
        ocf = resolved["operating_cash_flow"]
        capex = resolved["capex"]
        resolved["free_cash_flow"] = {
            d: ocf[d] - capex[d] for d in ocf if d in capex
        }
        # Normalize sign: outflows negative (match stockanalysis/yfinance).
        resolved["capex"] = {d: -v for d, v in capex.items()}
        resolved["buybacks"] = {d: -v for d, v in resolved["buybacks"].items()}

    # Spine = period-ends of the most reliable metric. Annual: last 16 years.
    # Quarterly: last 44 quarters (~11 years).
    limit = 16 if freq == "annual" else 44
    spine_dates = sorted(resolved[_SPINE[statement]].keys())[-limit:]
    if not spine_dates:
        raise ValueError(f"edgar: no {freq} data for {sym} {statement}")

    series = {
        key: [vals.get(d) for d in spine_dates] for key, vals in resolved.items()
    }
    return {
        "symbol": sym,
        "statement": statement,
        "freq": freq,
        "periods": spine_dates,
        "series": series,
    }
