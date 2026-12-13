// Statement bar-chart grid with per-chart expand-to-modal.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Financials, Freq, Statement } from '../../types'
import BarChartCard, { type BarDatum } from '../charts/BarChartCard'
import ChartModal from '../charts/ChartModal'
import { periodLabel } from '../../chartUtils'

type Fmt = 'money' | 'plain' | 'count'
interface Spec {
  key: string
  title: string
  color: string
  format: Fmt
}

const SPECS: Record<Statement, Spec[]> = {
  income: [
    { key: 'revenue', title: 'Total Revenues', color: 'var(--red)', format: 'money' },
    { key: 'gross_profit', title: 'Gross Profit', color: 'var(--orange)', format: 'money' },
    { key: 'operating_income', title: 'Operating Income', color: 'var(--green)', format: 'money' },
    { key: 'net_income', title: 'Net Income', color: 'var(--green)', format: 'money' },
    { key: 'eps_diluted', title: 'Earnings Per Share', color: 'var(--green)', format: 'plain' },
    { key: 'shares_diluted', title: 'Shares Outstanding Diluted', color: 'var(--blue)', format: 'count' },
  ],
  balance: [
    { key: 'cash', title: 'Cash & Equivalents', color: 'var(--green)', format: 'money' },
    { key: 'total_debt', title: 'Total Debt', color: 'var(--red)', format: 'money' },
    { key: 'equity', title: 'Stockholders Equity', color: 'var(--blue)', format: 'money' },
    { key: 'total_assets', title: 'Total Assets', color: 'var(--green)', format: 'money' },
  ],
  cashflow: [
    { key: 'operating_cash_flow', title: 'Operating Cash Flow', color: 'var(--green)', format: 'money' },
    { key: 'capex', title: 'Capital Expenditure', color: 'var(--red)', format: 'money' },
    { key: 'free_cash_flow', title: 'Free Cash Flow', color: 'var(--green)', format: 'money' },
    { key: 'buybacks', title: 'Stock Buybacks', color: 'var(--orange)', format: 'money' },
  ],
}

const TITLES: Record<Statement, string> = {
  income: 'Income Statement Analysis',
  balance: 'Balance Sheet Analysis',
  cashflow: 'Cash Flow Analysis',
}

export default function StatementGrid({ symbol, statement }: { symbol: string; statement: Statement }) {
  const [freq, setFreq] = useState<Freq>('annual')
  const [data, setData] = useState<Financials | null>(null)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<Spec | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .financials(symbol, statement, freq)
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [symbol, statement, freq])

  const specs = SPECS[statement]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div className="section-title">{TITLES[statement]}</div>
          <div className="section-sub">Reported figures over time</div>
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

      {loading || !data ? (
        <div className="center-state">Loading financials…</div>
      ) : (
        <div className="chart-grid">
          {specs
            // Hide metrics a company doesn't report (e.g. banks have no gross
            // profit / operating income) so there are no blank chart cards.
            .filter((spec) => (data.series[spec.key] ?? []).some((v) => v != null))
            .map((spec) => {
              const series = data.series[spec.key] ?? []
              const barData: BarDatum[] = data.periods.map((p, i) => ({
                label: periodLabel(p, freq),
                value: series[i] ?? null,
              }))
              return (
                <BarChartCard
                  key={spec.key}
                  title={spec.title}
                  data={barData}
                  color={spec.color}
                  format={spec.format}
                  onExpand={() => setExpanded(spec)}
                />
              )
            })}
        </div>
      )}

      {expanded && (
        <ChartModal
          title={expanded.title}
          color={expanded.color}
          format={expanded.format}
          supportsYoy
          defaultFreq={freq}
          defaultYears={100}
          load={(f) =>
            api
              .financials(symbol, statement, f)
              .then((d) => ({ periods: d.periods, values: d.series[expanded.key] ?? [] }))
          }
          onClose={() => setExpanded(null)}
        />
      )}
    </div>
  )
}
