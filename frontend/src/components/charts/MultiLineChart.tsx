import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { axisMoney, money } from '../../format'
import type { Row } from './GroupedBarChart'

export interface LineSeries {
  key: string
  name: string
  color: string
}

interface Props {
  rows: Row[]
  series: LineSeries[]
  format?: 'money' | 'percent'
  height?: number
}

export default function MultiLineChart({ rows, series, format = 'money', height = 260 }: Props) {
  const fmtAxis = (v: number) => (format === 'percent' ? `${v.toFixed(0)}%` : axisMoney(v))
  const fmtTip = (v: number) => (format === 'percent' ? `${v.toFixed(1)}%` : money(v))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: 'var(--text-faint)', fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          width={54}
          tick={{ fill: 'var(--text-faint)', fontSize: 10 }}
          tickFormatter={(v) => fmtAxis(Number(v))}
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
          labelStyle={{ color: 'var(--text)' }}
          formatter={(v, name) => [fmtTip(Number(v)), name as string]}
        />
        <Legend
          iconType="plainline"
          wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
          formatter={(value) => <span style={{ color: 'var(--text-dim)' }}>{value}</span>}
        />
        {series.map((s) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={2}
            dot={false}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
