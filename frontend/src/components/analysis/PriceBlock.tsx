import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { RANGES, type History, type Quote, type Range } from '../../types'
import { price } from '../../format'
import PriceChart from '../charts/PriceChart'
import Loading from '../Loading'

// Human-readable label for the change over a selected range.
const RANGE_LABEL: Record<Range, string> = {
  '1D': 'today',
  '5D': 'past 5 days',
  '1M': 'past month',
  '6M': 'past 6 months',
  YTD: 'year to date',
  '1Y': 'past year',
  '3Y': 'past 3 years',
  '5Y': 'past 5 years',
  '10Y': 'past 10 years',
  Max: 'all time',
}

function initialRange(): Range {
  const saved = localStorage.getItem('defaultRange')
  return (RANGES as readonly string[]).includes(saved ?? '') ? (saved as Range) : '1Y'
}

export default function PriceBlock({ symbol, quote }: { symbol: string; quote: Quote }) {
  const [range, setRange] = useState<Range>(initialRange)
  const [history, setHistory] = useState<History | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .history(symbol, range)
      .then((h) => active && setHistory(h))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [symbol, range])

  // Change over the SELECTED range: from the first close in the window to the
  // current price. For 1D (and before history loads) fall back to the live
  // day-change from the quote.
  const pts = history?.points ?? []
  const firstClose = pts.find((p) => p.close != null)?.close ?? null
  const lastClose = quote.price ?? (pts.length ? pts[pts.length - 1].close : null)
  const useRange = range !== '1D' && firstClose != null && lastClose != null && firstClose !== 0
  const change = useRange ? lastClose! - firstClose! : quote.change ?? null
  const changePct = useRange
    ? ((lastClose! - firstClose!) / firstClose!) * 100
    : quote.change_pct ?? null
  const up = (change ?? 0) >= 0

  return (
    <div className="card">
      <div className="price-now">{price(quote.price, quote.currency)}</div>
      <div className={`price-change ${up ? 'green' : 'red'}`}>
        {up ? '▲' : '▼'} {change != null ? change.toFixed(2) : '—'} (
        {changePct != null ? `${changePct.toFixed(2)}%` : '—'})
        <span className="price-change-period"> · {RANGE_LABEL[range]}</span>
      </div>

      <div className="range-bar">
        {RANGES.map((r) => (
          <button
            key={r}
            className={`range-btn${r === range ? ' active' : ''}`}
            onClick={() => setRange(r)}
          >
            {r}
          </button>
        ))}
      </div>

      {loading || !history ? (
        <Loading label="Loading chart…" height={300} />
      ) : history.points.length === 0 ? (
        <div className="center-state" style={{ height: 300, padding: 0 }}>
          No price data for this range.
        </div>
      ) : (
        <PriceChart points={history.points} up={up} range={range} />
      )}
    </div>
  )
}
