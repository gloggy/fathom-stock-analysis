import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Freq } from '../../types'
import { axisMoney } from '../../format'
import { buildBars, type View } from '../../chartUtils'
import ModalPortal from '../ModalPortal'
import LineChart from './LineChart'

export type ValueFormat = 'money' | 'percent' | 'plain' | 'count'

export interface ChartModalProps {
  title: string
  color: string
  format: ValueFormat
  /** Loads the raw series for a given frequency. */
  load: (freq: Freq) => Promise<{ periods: string[]; values: (number | null)[] }>
  /** Statements support Absolute/YOY; ratios are already ratios, so no YOY. */
  supportsYoy?: boolean
  defaultFreq?: Freq
  /** Initial range in years (100 = Max / show all). */
  defaultYears?: number
  /** 'bar' (statements/margins) or 'line' (leverage/liquidity ratios). */
  kind?: 'bar' | 'line'
  onClose: () => void
}

const RANGE_OPTIONS = [
  { label: '1 Year', years: 1 },
  { label: '3 Years', years: 3 },
  { label: '5 Years', years: 5 },
  { label: '10 Years', years: 10 },
  { label: 'Max', years: 100 },
]

export default function ChartModal({
  title,
  color,
  format,
  load,
  supportsYoy = false,
  defaultFreq = 'quarterly',
  defaultYears = 5,
  kind = 'bar',
  onClose,
}: ChartModalProps) {
  const [freq, setFreq] = useState<Freq>(defaultFreq)
  const [view, setView] = useState<View>('absolute')
  const [years, setYears] = useState(defaultYears)
  const [data, setData] = useState<{ periods: string[]; values: (number | null)[] } | null>(null)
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
    // load identity is stable per chart; depend on freq only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freq])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const bars = data ? buildBars(data.periods, data.values, freq, view, years) : []

  const fmt = (v: number) => {
    if (view === 'yoy' || format === 'percent') return `${v.toFixed(2)}%`
    if (format === 'money') return axisMoney(v)
    if (format === 'count') {
      const abs = Math.abs(v)
      if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`
      if (abs >= 1e6) return `${(v / 1e6).toFixed(0)}M`
      return `${v}`
    }
    return v.toFixed(2)
  }

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-dot" style={{ background: color }} />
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
          {supportsYoy && (
            <div className="control">
              <label>View</label>
              <select value={view} onChange={(e) => setView(e.target.value as View)}>
                <option value="absolute">Absolute</option>
                <option value="yoy">YOY Growth</option>
              </select>
            </div>
          )}
          <div className="control">
            <label>Chart Type</label>
            <select value={freq} onChange={(e) => setFreq(e.target.value as Freq)}>
              <option value="annual">Annual</option>
              <option value="quarterly">Quarterly</option>
            </select>
          </div>
        </div>

        {loading || !data ? (
          <div className="center-state" style={{ height: 440 }}>
            Loading…
          </div>
        ) : bars.length === 0 ? (
          <div className="center-state" style={{ height: 440 }}>
            No data available for this view.
          </div>
        ) : kind === 'line' ? (
          <LineChart
            data={bars}
            color={color}
            format={format === 'percent' ? 'percent' : 'ratio'}
            height={440}
            showGrid
          />
        ) : (
          <ResponsiveContainer width="100%" height={440}>
            <BarChart data={bars} margin={{ top: 10, right: 12, left: 12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                width={64}
                tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
                tickFormatter={fmt}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  color: 'var(--text)',
                }}
                labelStyle={{ color: 'var(--text)' }}
                formatter={(v) => [fmt(Number(v)), 'Value']}
              />
              <Bar dataKey="value" fill={color} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
    </ModalPortal>
  )
}
