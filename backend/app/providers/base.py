"""Provider interface.

Every data source (yfinance, Finnhub, FMP, ...) implements this Protocol and
returns the same normalized dict shapes. Services depend on this interface, not
on any specific API, so swapping or adding a source is a one-file change
(see the README).
"""
from typing import Protocol, runtime_checkable


@runtime_checkable
class Provider(Protocol):
    name: str

    def get_profile(self, symbol: str) -> dict:
        """{symbol, name, exchange, sector, industry, website, ceo, summary}"""
        ...

    def get_quote(self, symbol: str) -> dict:
        """{symbol, price, previous_close, change, change_pct, market_cap,
            currency, pe, dividend_yield, payout_ratio, as_of}"""
        ...

    def get_history(self, symbol: str, range: str) -> dict:
        """{symbol, range, interval, points: [{t, close}, ...]}"""
        ...

    def get_financials(self, symbol: str, statement: str, freq: str) -> dict:
        """statement in {income, balance, cashflow}; freq in {annual, quarterly}.
        {symbol, statement, freq, periods: [...], series: {<metric>: [...], ...}}"""
        ...
