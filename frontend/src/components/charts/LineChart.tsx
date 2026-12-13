import {
  CartesianGrid,
  Line,
  LineChart as RLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export interface LinePoint {
  label: string
  value: number | null
}

export type LineFormat = 'ratio' | 'percent'

interface Props {
  data: LinePoint[]
  color?: string
  format?: LineFormat
  height?: number
  showGrid?: boolean
}

function fmtValue(v: number, format: LineFormat): string {
  return format === 'percent' ? `${v.toFixed(1)}%` : v.toFixed(2)
}

export default function LineChart({
  data,
  color = 'var(--accent)',
  format = 'ratio',
  height = 180,
  showGrid = false,
}: Props) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RLineChart data={data} margin={{ top: 6, right: 10, left: 6, bottom: 0 }}>
        {showGrid && (
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        )}
        <XAxis
          dataKey="label"
          tick={{ fill: 'var(--text-faint)', fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          minTickGap={40}
          interval="preserveStartEnd"
        />
        <YAxis
          width={48}
          tick={{ fill: 'var(--text-faint)', fontSize: 10 }}
          tickFormatter={(v) => fmtValue(Number(v), format)}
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
          formatter={(v) => [fmtValue(Number(v), format), 'Value']}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          dot={false}
          connectNulls
        />
      </RLineChart>
    </ResponsiveContainer>
  )
}
