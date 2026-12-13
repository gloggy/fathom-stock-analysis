import { Maximize2Icon } from 'lucide-react'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { axisMoney } from '../../format'

export interface BarDatum {
  label: string
  value: number | null
}

interface Props {
  title: string
  data: BarDatum[]
  color?: string
  // 'money' -> $B axis; 'plain' -> raw numbers (EPS); 'count' -> share counts in B;
  // 'percent' -> margins/growth ratios
  format?: 'money' | 'plain' | 'count' | 'percent'
  onExpand?: () => void
}

function countFmt(v: number): string {
  const abs = Math.abs(v)
  if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`
  if (abs >= 1e6) return `${(v / 1e6).toFixed(0)}M`
  return `${v}`
}

export default function BarChartCard({
  title,
  data,
  color = 'var(--green)',
  format = 'money',
  onExpand,
}: Props) {
  const fmt = (v: number) =>
    format === 'money'
      ? axisMoney(v)
      : format === 'count'
        ? countFmt(v)
        : format === 'percent'
          ? `${v.toFixed(1)}%`
          : v.toFixed(2)
  return (
    <div className="card">
      <div className="chart-card-head">
        <span className="chart-card-title">{title}</span>
        {onExpand && (
          <button className="expand-btn" onClick={onExpand} aria-label={`Expand ${title}`} title="Expand">
            <Maximize2Icon size={14} strokeWidth={2} aria-hidden />
          </button>
        )}
      </div>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--text-faint)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width={48}
            tick={{ fill: 'var(--text-faint)', fontSize: 10 }}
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
            formatter={(v) => [fmt(Number(v)), title]}
          />
          <Bar dataKey="value" fill={color} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
