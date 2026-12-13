import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Freq } from '../../types'
import MultiLineChart, { type LineSeries } from '../charts/MultiLineChart'
import ModalPortal from '../ModalPortal'
import { buildCompareRows, type CompareChart } from './compareShared'

const RANGE_OPTIONS = [
  { label: '3 Years', years: 3 },
  { label: '5 Years', years: 5 },
  { label: '10 Years', years: 10 },
  { label: 'Max', years: 100 },
]

type DataMap = Record<string, { periods: string[]; series: Record<string, (number | null)[]> }>

export default function CompareChartModal({
  chart,
  symbols,
  colorOf,
  onClose,
}: {
  chart: CompareChart
  symbols: string[]
  colorOf: (i: number) => string
  onClose: () => void
}) {
  const [freq, setFreq] = useState<Freq>('annual')
  const [years, setYears] = useState(100)
  const [dataMap, setDataMap] = useState<DataMap>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all(
      symbols.map((s) =>
        api
          .financials(s, chart.statement, freq)
          .then((d) => [s, { periods: d.periods, series: d.series }] as const),
      ),
    )
      .then((pairs) => active && setDataMap(Object.fromEntries(pairs)))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freq, chart.id, symbols.join(',')])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const series: LineSeries[] = symbols.map((s, i) => ({ key: s, name: s, color: colorOf(i) }))
  const rows = buildCompareRows(symbols, (s) => dataMap[s], chart.value, freq, years)

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-dot" style={{ background: 'var(--blue)' }} />
            {chart.title}
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="modal-controls">
          <div className="control">
            <label>Select Range</label>
            <select value={years} onChange={(e) => setYears(Number(e.target.value))}>
              {RANGE_OPTIONS.map((o) => (
                <option key={o.label} value={o.years}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="control">
            <label>Chart Type</label>
            <select value={freq} onChange={(e) => setFreq(e.target.value as Freq)}>
              <option value="annual">Annual</option>
              <option value="quarterly">Quarterly</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="center-state" style={{ height: 440 }}>
            Loading…
          </div>
        ) : rows.length === 0 ? (
          <div className="center-state" style={{ height: 440 }}>
            No data available for this view.
          </div>
        ) : (
          <MultiLineChart rows={rows} series={series} format={chart.format} height={440} />
        )}
      </div>
    </div>
    </ModalPortal>
  )
}
