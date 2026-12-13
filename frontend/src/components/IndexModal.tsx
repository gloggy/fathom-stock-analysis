// A lightweight chart modal for market indexes (S&P 500, Nasdaq, VIX, …) and
// other non-fundamental symbols. Shows the price chart with a range selector
// and the change over the selected window. Indexes are unitless (no currency).
import { useEffect, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { RANGES, type History, type Quote, type Range } from '../types'
import PriceChart from './charts/PriceChart'
import ModalPortal from './ModalPortal'
import Loading from './Loading'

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

const numFmt = (n: number | null | undefined) =>
  n == null ? '—' : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function IndexModal({
  symbol,
  name,
  icon,
  quote,
  onClose,
}: {
  symbol: string
  name: string
  icon?: ReactNode
  quote?: Quote | null
  onClose: () => void
}) {
  const [range, setRange] = useState<Range>('1Y')
  const [history, setHistory] = useState<History | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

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

  const pts = history?.points ?? []
  const firstClose = pts.find((p) => p.close != null)?.close ?? null
  const lastClose = quote?.price ?? (pts.length ? pts[pts.length - 1].close : null)
  const useRange = range !== '1D' && firstClose != null && lastClose != null && firstClose !== 0
  const change = useRange ? lastClose! - firstClose! : quote?.change ?? null
  const changePct = useRange ? ((lastClose! - firstClose!) / firstClose!) * 100 : quote?.change_pct ?? null
  const up = (change ?? 0) >= 0

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-head">
            <div className="modal-title">
              {icon && <span style={{ fontSize: 20 }}>{icon}</span>} {name}
              <span className="muted" style={{ fontSize: 13, fontWeight: 400, marginLeft: 8 }}>{symbol}</span>
            </div>
            <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
          </div>

          <div className="idx-modal-now">{numFmt(lastClose)}</div>
          <div className={`price-change ${up ? 'green' : 'red'}`} style={{ marginBottom: 4 }}>
            {up ? '▲' : '▼'} {change != null ? numFmt(Math.abs(change)) : '—'} (
            {changePct != null ? `${changePct.toFixed(2)}%` : '—'})
            <span className="price-change-period"> · {RANGE_LABEL[range]}</span>
          </div>

          <div className="range-bar">
            {RANGES.map((r) => (
              <button key={r} className={`range-btn${r === range ? ' active' : ''}`} onClick={() => setRange(r)}>
                {r}
              </button>
            ))}
          </div>

          {loading || !history ? (
            <Loading label="Loading chart…" height={300} />
          ) : history.points.length === 0 ? (
            <div className="center-state" style={{ height: 300, padding: 0 }}>No data for this range.</div>
          ) : (
            <PriceChart points={history.points} up={up} range={range} unit="" />
          )}
        </div>
      </div>
    </ModalPortal>
  )
}
