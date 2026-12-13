import { Maximize2Icon } from 'lucide-react'
import LineChart, { type LineFormat, type LinePoint } from './LineChart'

interface Props {
  title: string
  data: LinePoint[]
  color?: string
  format?: LineFormat
  loading?: boolean
  onExpand?: () => void
}

export default function LineChartCard({ title, data, color, format, loading, onExpand }: Props) {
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
      {loading ? (
        <div className="center-state" style={{ height: 180, padding: 0 }}>
          Loading…
        </div>
      ) : data.length === 0 ? (
        <div className="center-state" style={{ height: 180, padding: 0 }}>
          No data.
        </div>
      ) : (
        <LineChart data={data} color={color} format={format} />
      )}
    </div>
  )
}
