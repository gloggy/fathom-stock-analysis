import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { axisMoney, money } from '../../format'

export interface GroupSeries {
  key: string
  name: string
  color: string
}

export type Row = Record<string, number | string | null>

interface Props {
  rows: Row[]
  series: GroupSeries[]
  height?: number
  showGrid?: boolean
  format?: 'money' | 'percent'
}

export default function GroupedBarChart({
  rows,
  series,
  height = 220,
  showGrid = true,
  format = 'money',
}: Props) {
  const fmtAxis = (v: number) => (format === 'percent' ? `${v.toFixed(0)}%` : axisMoney(v))
  const fmtTip = (v: number) => (format === 'percent' ? `${v.toFixed(2)}%` : money(v))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barGap={2} barCategoryGap="18%">
        {showGrid && (
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        )}
        <XAxis
          dataKey="label"
          tick={{ fill: 'var(--text-faint)', fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          width={52}
          tick={{ fill: 'var(--text-faint)', fontSize: 10 }}
          tickFormatter={(v) => fmtAxis(Number(v))}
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
          formatter={(v, name) => [fmtTip(Number(v)), name as string]}
        />
        <Legend
          iconType="circle"
          iconSize={9}
          wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
          formatter={(value) => <span style={{ color: 'var(--text-dim)' }}>{value}</span>}
        />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[2, 2, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
