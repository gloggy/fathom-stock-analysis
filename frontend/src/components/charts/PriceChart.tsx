import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { HistoryPoint } from '../../types'
import { curSymbol } from '../../format'

interface Props {
  points: HistoryPoint[]
  up: boolean
  range?: string
  /** Value prefix override. Defaults to the active currency symbol; pass ''
   *  for unitless series like market indexes. */
  unit?: string
}

function makeTickFormatter(range?: string) {
  return (t: string) => {
    const d = new Date(t)
    if (range === '1D') {
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    }
    if (range === '5D' || range === '1M') {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    }
    if (range === '3Y' || range === '5Y' || range === '10Y' || range === 'Max') {
      return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }
}

export default function PriceChart({ points, up, range, unit }: Props) {
  const color = up ? 'var(--green)' : 'var(--red)'
  const prefix = unit ?? curSymbol()
  const fmtVal = (v: number) =>
    `${prefix}${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const lows = points.map((p) => p.close)
  const min = Math.min(...lows)
  const max = Math.max(...lows)
  const pad = (max - min) * 0.1 || 1

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={points} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="t"
          tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          minTickGap={70}
          tickFormatter={makeTickFormatter(range)}
        />
        <YAxis
          domain={[min - pad, max + pad]}
          width={56}
          tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
          tickFormatter={(v) => `${prefix}${Number(v).toFixed(0)}`}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            color: 'var(--text)',
          }}
          labelFormatter={(t) => new Date(t).toLocaleString()}
          formatter={(v) => [fmtVal(Number(v)), unit === '' ? 'Value' : 'Price']}
        />
        <Area
          type="monotone"
          dataKey="close"
          stroke={color}
          strokeWidth={2}
          fill="url(#priceFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
