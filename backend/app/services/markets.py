"""Market registries for discovery (search/browse).

US stocks need no registry (any ticker works via the providers). This module
curates the *Israeli* universe so users can discover Tel-Aviv names they would
not know to type. Two tiers:

  - DUAL: Israeli companies also listed on US exchanges (NYSE/Nasdaq). These
    file with the SEC, so they get the SAME full depth as any US stock
    (EDGAR history, filings, estimates). Symbols are plain US tickers.
  - TASE: Tel-Aviv-only listings, addressed via the yfinance ".TA" suffix.
    Good depth (live price, ~5y fundamentals, sectors) but no SEC/EDGAR.

All free (yfinance, no API key). Symbols below were verified to resolve.
"""

# Israeli companies dual-listed in the US -> full EDGAR-grade depth.
ISRAEL_DUAL = [
    {"symbol": "TEVA", "name": "Teva Pharmaceutical", "name_he": "טבע", "sector": "Healthcare"},
    {"symbol": "NICE", "name": "NICE Ltd.", "name_he": "נייס", "sector": "Technology"},
    {"symbol": "CHKP", "name": "Check Point Software", "name_he": "צ'ק פוינט", "sector": "Technology"},
    {"symbol": "WIX", "name": "Wix.com", "name_he": "וויקס", "sector": "Technology"},
    {"symbol": "MNDY", "name": "monday.com", "name_he": "מאנדיי", "sector": "Technology"},
    {"symbol": "GLBE", "name": "Global-e Online", "name_he": "גלובל-אי", "sector": "Technology"},
    {"symbol": "CYBR", "name": "CyberArk Software", "name_he": "סייברארק", "sector": "Technology"},
    {"symbol": "SEDG", "name": "SolarEdge Technologies", "name_he": "סולאראדג'", "sector": "Technology"},
    {"symbol": "NVMI", "name": "Nova Ltd.", "name_he": "נובה", "sector": "Technology"},
    {"symbol": "CAMT", "name": "Camtek Ltd.", "name_he": "קמטק", "sector": "Technology"},
    {"symbol": "TSEM", "name": "Tower Semiconductor", "name_he": "טאואר", "sector": "Technology"},
    {"symbol": "ICL", "name": "ICL Group", "name_he": "כיל", "sector": "Materials"},
    {"symbol": "ESLT", "name": "Elbit Systems", "name_he": "אלביט מערכות", "sector": "Industrials"},
]

# Tel-Aviv-only listings, addressed via the yfinance ".TA" suffix.
ISRAEL_TASE = [
    {"symbol": "POLI.TA", "name": "Bank Hapoalim", "name_he": "בנק הפועלים", "sector": "Financials"},
    {"symbol": "LUMI.TA", "name": "Bank Leumi", "name_he": "בנק לאומי", "sector": "Financials"},
    {"symbol": "DSCT.TA", "name": "Israel Discount Bank", "name_he": "בנק דיסקונט", "sector": "Financials"},
    {"symbol": "MZTF.TA", "name": "Mizrahi Tefahot Bank", "name_he": "מזרחי טפחות", "sector": "Financials"},
    {"symbol": "FIBI.TA", "name": "First Int'l Bank of Israel", "name_he": "הבינלאומי", "sector": "Financials"},
    {"symbol": "PHOE.TA", "name": "The Phoenix Holdings", "name_he": "הפניקס", "sector": "Financials"},
    {"symbol": "HARL.TA", "name": "Harel Insurance", "name_he": "הראל", "sector": "Financials"},
    {"symbol": "MGDL.TA", "name": "Migdal Insurance", "name_he": "מגדל", "sector": "Financials"},
    {"symbol": "CLIS.TA", "name": "Clal Insurance", "name_he": "כלל ביטוח", "sector": "Financials"},
    {"symbol": "BEZQ.TA", "name": "Bezeq", "name_he": "בזק", "sector": "Communication"},
    {"symbol": "AZRG.TA", "name": "Azrieli Group", "name_he": "עזריאלי", "sector": "Real Estate"},
    {"symbol": "MLSR.TA", "name": "Melisron", "name_he": "מליסרון", "sector": "Real Estate"},
    {"symbol": "ALHE.TA", "name": "Alony-Hetz Properties", "name_he": "אלוני חץ", "sector": "Real Estate"},
    {"symbol": "ARPT.TA", "name": "Airport City", "name_he": "נמל תעופה", "sector": "Real Estate"},
    {"symbol": "ELAL.TA", "name": "El Al Israel Airlines", "name_he": "אל על", "sector": "Industrials"},
    {"symbol": "SPEN.TA", "name": "Shapir Engineering", "name_he": "שפיר הנדסה", "sector": "Industrials"},
    {"symbol": "SKBN.TA", "name": "Shikun & Binui", "name_he": "שיכון ובינוי", "sector": "Industrials"},
    {"symbol": "SAE.TA", "name": "Shufersal", "name_he": "שופרסל", "sector": "Consumer"},
    {"symbol": "ORL.TA", "name": "Oil Refineries (Bazan)", "name_he": "בזן", "sector": "Energy"},
    {"symbol": "DLEKG.TA", "name": "Delek Group", "name_he": "קבוצת דלק", "sector": "Energy"},
    {"symbol": "ENOG.TA", "name": "Energean", "name_he": "אנרג'יאן", "sector": "Energy"},
]


def israel() -> dict:
    """The full curated Israeli universe, tagged by listing tier."""
    dual = [{**r, "listing": "dual"} for r in ISRAEL_DUAL]
    tase = [{**r, "listing": "tase"} for r in ISRAEL_TASE]
    return {
        "market": "israel",
        "currency": "ILS",
        "dual": dual,
        "tase": tase,
        "all": dual + tase,
    }


def is_tase(symbol: str) -> bool:
    """True for Tel-Aviv-only symbols (yfinance ``.TA`` suffix)."""
    return symbol.upper().endswith(".TA")
