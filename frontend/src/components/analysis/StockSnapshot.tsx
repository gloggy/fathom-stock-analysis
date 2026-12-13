// "At a glance" panel shown under the price chart: multi-period performance,
// the 52-week range with the current price marked, and key trading stats.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Quote, Snapshot } from '../../types'
import { price } from '../../format'

const RET_ORDER: { key: keyof Snapshot['returns']; label: string }[] = [
  { key: '1M', label: '1M' },
  { key: '3M', label: '3M' },
  { key: '6M', label: '6M' },
  { key: 'YTD', label: 'YTD' },
  { key: '1Y', label: '1Y' },
  { key: '5Y', label: '5Y' },
]

function pctStr(v: number | null): string {
  if (v == null) return '—'
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`
}

function volStr(v: number | null): string {
  if (v == null) return '—'
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`
  return String(Math.round(v))
}

export default function StockSnapshot({ symbol, quote }: { symbol: string; quote: Quote }) {
  const [snap, setSnap] = useState<Snapshot | null>(null)

  useEffect(() => {
    let active = true
    setSnap(null)
    api.snapshot(symbol).then((s) => active && setSnap(s)).catch(() => active && setSnap(null))
    return () => {
      active = false
    }
  }, [symbol])

  if (!snap) return null

  const cur = snap.currency ?? quote.currency
  const lo = snap.year_low
  const hi = snap.year_high
  const curPrice = quote.price
  const pos =
    lo != null && hi != null && curPrice != null && hi > lo
      ? Math.max(0, Math.min(100, ((curPrice - lo) / (hi - lo)) * 100))
      : null

  return (
    <div className="card snapshot-card">
      <div className="snapshot-title">Performance</div>
      <div className="snap-returns">
        {RET_ORDER.map((r) => {
          const v = snap.returns[r.key]
          const cls = v == null ? 'muted' : v >= 0 ? 'green' : 'red'
          return (
            <div key={r.key} className="snap-ret">
              <div className="snap-ret-k">{r.label}</div>
              <div className={`snap-ret-v ${cls}`}>{pctStr(v)}</div>
            </div>
          )
        })}
      </div>

      {pos != null && (
        <div className="snap-range">
          <div className="snap-range-head">
            <span className="muted">52-Week Range</span>
          </div>
          <div className="snap-range-bar">
            <div className="snap-range-track" />
            <div className="snap-range-marker" style={{ left: `${pos}%` }} title="Current" />
          </div>
          <div className="snap-range-ends">
            <span>{price(lo, cur)}</span>
            <span>{price(hi, cur)}</span>
          </div>
        </div>
      )}

      <div className="snap-stats">
        {snap.day_low != null && snap.day_high != null && (
          <div className="snap-stat">
            <span className="k">Day Range</span>
            <span className="v">
              {price(snap.day_low, cur)} – {price(snap.day_high, cur)}
            </span>
          </div>
        )}
        <div className="snap-stat">
          <span className="k">Volume</span>
          <span className="v">{volStr(snap.volume)}</span>
        </div>
        <div className="snap-stat">
          <span className="k">Avg Volume</span>
          <span className="v">{volStr(snap.avg_volume)}</span>
        </div>
        <div className="snap-stat">
          <span className="k">Beta</span>
          <span className="v">{snap.beta != null ? snap.beta.toFixed(2) : '—'}</span>
        </div>
      </div>
    </div>
  )
}
