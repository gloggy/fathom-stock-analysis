import type { Metrics } from '../../types'
import { money, num, pct, price } from '../../format'

function Row({ label, value, dim }: { label: string; value: string; dim?: boolean }) {
  return (
    <div className="metric-row">
      <span className="label">{label}</span>
      <span className="value" style={dim ? { color: 'var(--text-faint)' } : undefined}>
        {value}
      </span>
    </div>
  )
}

export default function MetricsPanel({ m }: { m: Metrics }) {
  return (
    <div className="card" style={{ marginTop: 20 }}>
      <div className="metrics-section">
        <div className="metrics-title">Valuation</div>
        <Row label="Market Cap" value={money(m.market_cap)} />
        <Row label="P/E (TTM)" value={num(m.pe)} />
        <Row label="Forward P/E" value={num(m.forward_pe)} />
        <Row label="Price / Book" value={num(m.price_to_book)} />
        <Row label="EPS (TTM)" value={price(m.eps_ttm)} />
        <Row label="Book Value / Share" value={price(m.book_value)} />
      </div>

      <div className="metrics-section">
        <div className="metrics-title">Returns & Income</div>
        <Row label="Return on Equity" value={pct(m.roe)} />
        <Row label="Free Cash Flow Yield" value={pct(m.fcf_yield)} />
        <Row label="Dividend Yield" value={pct(m.dividend_yield)} />
        <Row label="Payout Ratio" value={pct(m.payout_ratio)} />
      </div>

      <div className="metrics-section">
        <div className="metrics-title">Balances</div>
        <Row label="Total Cash" value={money(m.total_cash)} />
        <Row label="Total Debt" value={money(m.total_debt)} />
        <Row label="Net Cash Position" value={money(m.net_cash_position)} />
      </div>

      <div className="metrics-section">
        <div className="metrics-title">Margins</div>
        <Row label="Gross Margin" value={pct(m.gross_margin)} />
        <Row label="Operating Margin" value={pct(m.operating_margin)} />
        <Row label="Net Income Margin" value={pct(m.net_income_margin)} />
      </div>
    </div>
  )
}
