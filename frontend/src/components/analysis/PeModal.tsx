import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { PeSeries, Range } from '../../types'
import ModalPortal from '../ModalPortal'
import LineChart, { type LinePoint } from '../charts/LineChart'

// P/E depends on quarterly EPS, now sourced from EDGAR (~11 years deep), so we
// can offer long ranges. Max is bounded by the start of EPS history.
const RANGES: Range[] = ['1Y', '3Y', '5Y', '10Y', 'Max']

export default function PeModal({ symbol, onClose }: { symbol: string; onClose: () => void }) {
  const [range, setRange] = useState<Range>('5Y')
  const [data, setData] = useState<PeSeries | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .peSeries(symbol, range)
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [symbol, range])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const points: LinePoint[] = (data?.points ?? []).map((p) => ({
    label: p.t.slice(0, 10),
    value: p.value,
  }))

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-dot" style={{ background: 'var(--blue)' }} />
            Price to Earnings (P/E)
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="modal-controls">
          <div className="control">
            <label>Select Range</label>
            <select value={range} onChange={(e) => setRange(e.target.value as Range)}>
              {RANGES.map((r) => (
                <option key={r} value={r}>
                  {r === 'Max' ? 'Max' : r === '1Y' ? '1 Year' : r.replace('Y', ' Years')}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading || !data ? (
          <div className="center-state" style={{ height: 440 }}>
            Loading…
          </div>
        ) : points.length === 0 ? (
          <div className="center-state" style={{ height: 440 }}>
            No P/E data (company may have negative earnings).
          </div>
        ) : (
          <LineChart data={points} color="var(--blue)" format="ratio" height={440} showGrid />
        )}
      </div>
    </div>
    </ModalPortal>
  )
}
