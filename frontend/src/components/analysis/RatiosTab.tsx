// Ratios tab: valuation, leverage and liquidity ratios as time-series line charts.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { BalanceRatios, Freq, PeSeries } from '../../types'
import LineChartCard from '../charts/LineChartCard'
import type { LinePoint } from '../charts/LineChart'
import ChartModal from '../charts/ChartModal'
import PeModal from './PeModal'
import { periodLabel } from '../../chartUtils'

type Periodic = 'debt_to_equity' | 'current_ratio'
const PERIODIC: { key: Periodic; title: string; color: string }[] = [
  { key: 'debt_to_equity', title: 'Debt / Equity', color: 'var(--orange)' },
  { key: 'current_ratio', title: 'Current Ratio', color: 'var(--green)' },
]

export default function RatiosTab({ symbol }: { symbol: string }) {
  const [freq, setFreq] = useState<Freq>('annual')
  const [bal, setBal] = useState<BalanceRatios | null>(null)
  const [balLoading, setBalLoading] = useState(true)
  const [pe, setPe] = useState<PeSeries | null>(null)
  const [peLoading, setPeLoading] = useState(true)

  const [expanded, setExpanded] = useState<Periodic | null>(null)
  const [peOpen, setPeOpen] = useState(false)

  useEffect(() => {
    let active = true
    setBalLoading(true)
    api
      .balanceRatios(symbol, freq)
      .then((d) => active && setBal(d))
      .finally(() => active && setBalLoading(false))
    return () => {
      active = false
    }
  }, [symbol, freq])

  useEffect(() => {
    let active = true
    setPeLoading(true)
    api
      .peSeries(symbol, '5Y')
      .then((d) => active && setPe(d))
      .finally(() => active && setPeLoading(false))
    return () => {
      active = false
    }
  }, [symbol])

  const pePoints: LinePoint[] = (pe?.points ?? []).map((p) => ({
    label: p.t.slice(0, 10),
    value: p.value,
  }))

  const expandedSpec = PERIODIC.find((s) => s.key === expanded)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div className="section-title">Financial Ratios Analysis</div>
          <div className="section-sub">Valuation, leverage and liquidity ratios over time</div>
        </div>
        <div className="range-bar" style={{ margin: 0 }}>
          {(['annual', 'quarterly'] as Freq[]).map((f) => (
            <button
              key={f}
              className={`range-btn${f === freq ? ' active' : ''}`}
              onClick={() => setFreq(f)}
            >
              {f === 'annual' ? 'Annual' : 'Quarterly'}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-grid">
        {/* P/E is a daily line (price / TTM EPS); freq toggle doesn't apply. */}
        <LineChartCard
          title="Price to Earnings (P/E)"
          data={pePoints}
          color="var(--blue)"
          format="ratio"
          loading={peLoading}
          onExpand={() => setPeOpen(true)}
        />

        {PERIODIC
          // Hide ratios a company doesn't report (banks have no current ratio).
          // While loading we keep them so the skeletons show.
          .filter((spec) => balLoading || (bal?.[spec.key] ?? []).some((v) => v != null))
          .map((spec) => {
          const data: LinePoint[] = (bal?.periods ?? []).map((p, i) => ({
            label: periodLabel(p, freq),
            value: bal ? bal[spec.key][i] : null,
          }))
          return (
            <LineChartCard
              key={spec.key}
              title={spec.title}
              data={data}
              color={spec.color}
              format="ratio"
              loading={balLoading}
              onExpand={() => setExpanded(spec.key)}
            />
          )
        })}
      </div>

      {peOpen && <PeModal symbol={symbol} onClose={() => setPeOpen(false)} />}

      {expandedSpec && (
        <ChartModal
          title={expandedSpec.title}
          color={expandedSpec.color}
          format="plain"
          kind="line"
          defaultFreq={freq}
          defaultYears={100}
          load={(f) =>
            api
              .balanceRatios(symbol, f)
              .then((d) => ({ periods: d.periods, values: d[expandedSpec.key] }))
          }
          onClose={() => setExpanded(null)}
        />
      )}
    </div>
  )
}
