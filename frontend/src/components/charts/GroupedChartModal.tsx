import { useEffect, useState } from 'react'
import type { Freq } from '../../types'
import { periodLabel } from '../../chartUtils'
import ModalPortal from '../ModalPortal'
import GroupedBarChart, { type GroupSeries, type Row } from './GroupedBarChart'

export interface GroupedData {
  periods: string[]
  series: Record<string, (number | null)[]>
}

type GView = 'absolute' | 'yoy' | 'percent'

interface Props {
  title: string
  series: GroupSeries[]
  load: (freq: Freq) => Promise<GroupedData>
  defaultFreq?: Freq
  defaultYears?: number
  /** Series key to normalize against for the "as a % of" view (e.g. revenue). */
  percentBase?: string
  /** Friendly name of that base, shown in the dropdown (e.g. "Revenue"). */
  percentBaseLabel?: string
  onClose: () => void
}

const RANGE_OPTIONS = [
  { label: '3 Years', years: 3 },
  { label: '5 Years', years: 5 },
  { label: '10 Years', years: 10 },
  { label: 'Max', years: 100 },
]

function transform(
  values: (number | null)[],
  view: GView,
  freq: Freq,
  base?: (number | null)[],
): (number | null)[] {
  if (view === 'yoy') {
    const lag = freq === 'quarterly' ? 4 : 1
    return values.map((v, i) => {
      const prev = values[i - lag]
      return v != null && prev != null && prev !== 0 ? ((v - prev) / Math.abs(prev)) * 100 : null
    })
  }
  if (view === 'percent') {
    return values.map((v, i) => {
      const b = base?.[i]
      return v != null && b != null && b !== 0 ? (v / b) * 100 : null
    })
  }
  return values
}

function buildRows(
  data: GroupedData,
  series: GroupSeries[],
  freq: Freq,
  years: number,
  view: GView,
  baseKey?: string,
): Row[] {
  const base = baseKey ? data.series[baseKey] : undefined
  const cols: Record<string, (number | null)[]> = {}
  for (const s of series) cols[s.key] = transform(data.series[s.key] ?? [], view, freq, base)

  let rows: Row[] = data.periods.map((p, i) => {
    const row: Row = { label: periodLabel(p, freq) }
    for (const s of series) row[s.key] = cols[s.key][i] ?? null
    return row
  })
  // YOY has structural leading nulls; drop the leading stretch where every
  // visible series is empty so the chart fills from the left.
  if (view === 'yoy') {
    let start = 0
    while (start < rows.length && series.every((s) => rows[start][s.key] == null)) start++
    rows = rows.slice(start)
  }
  const keep = freq === 'quarterly' ? years * 4 : years
  return rows.slice(-keep)
}

export default function GroupedChartModal({
  title,
  series,
  load,
  defaultFreq = 'annual',
  defaultYears = 100,
  percentBase,
  percentBaseLabel = 'Revenue',
  onClose,
}: Props) {
  const [freq, setFreq] = useState<Freq>(defaultFreq)
  const [years, setYears] = useState(defaultYears)
  const [view, setView] = useState<GView>('absolute')
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [filterOpen, setFilterOpen] = useState(false)
  const [data, setData] = useState<GroupedData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    load(freq)
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freq])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const visible = series.filter((s) => !hidden.has(s.key))
  const rows = data ? buildRows(data, visible, freq, years, view, percentBase) : []

  const toggle = (key: string) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-dot" style={{ background: series[0]?.color }} />
            {title}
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
            <label>View</label>
            <select value={view} onChange={(e) => setView(e.target.value as GView)}>
              <option value="absolute">Absolute</option>
              <option value="yoy">YOY Growth</option>
              {percentBase && <option value="percent">As a % of {percentBaseLabel}</option>}
            </select>
          </div>

          <div className="control">
            <label>Chart Type</label>
            <select value={freq} onChange={(e) => setFreq(e.target.value as Freq)}>
              <option value="annual">Annual</option>
              <option value="quarterly">Quarterly</option>
            </select>
          </div>

          <div className="control filter-control">
            <label>Filter Metrics</label>
            <button className="filter-btn" onClick={() => setFilterOpen((o) => !o)}>
              {visible.length} of {series.length} shown ▾
            </button>
            {filterOpen && (
              <div className="filter-menu" onMouseLeave={() => setFilterOpen(false)}>
                {series.map((s) => (
                  <label key={s.key} className="filter-item">
                    <input type="checkbox" checked={!hidden.has(s.key)} onChange={() => toggle(s.key)} />
                    <span className="filter-dot" style={{ background: s.color }} />
                    {s.name}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {loading || !data ? (
          <div className="center-state" style={{ height: 440 }}>
            Loading…
          </div>
        ) : rows.length === 0 || visible.length === 0 ? (
          <div className="center-state" style={{ height: 440 }}>
            No data available for this view.
          </div>
        ) : (
          <GroupedBarChart
            rows={rows}
            series={visible}
            height={440}
            format={view === 'absolute' ? 'money' : 'percent'}
          />
        )}
      </div>
    </div>
    </ModalPortal>
  )
}
