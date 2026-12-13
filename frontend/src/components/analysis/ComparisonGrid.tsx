import { Maximize2Icon } from 'lucide-react'
// Multi-series comparison view for the Balance Sheet and Cash Flow tabs.
// Each "group" is a grouped bar chart comparing 2-4 related line items over time.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Freq } from '../../types'
import { periodLabel } from '../../chartUtils'
import GroupedBarChart, { type GroupSeries, type Row } from '../charts/GroupedBarChart'
import GroupedChartModal, { type GroupedData } from '../charts/GroupedChartModal'

type Kind = 'balance' | 'cashflow'

interface Group {
  id: string
  title: string
  subtitle: string
  series: GroupSeries[]
}

const GROUPS: Record<Kind, Group[]> = {
  balance: [
    {
      id: 'short-term',
      title: 'Short-term Position',
      subtitle: 'Liquidity and short-term solvency over time',
      series: [
        { key: 'cash', name: 'Cash & Short-Term Inv.', color: 'var(--green)' },
        { key: 'current_assets', name: 'Total Current Assets', color: 'var(--blue)' },
        { key: 'current_liabilities', name: 'Total Current Liabilities', color: 'var(--red)' },
      ],
    },
    {
      id: 'structure',
      title: 'Total Structure',
      subtitle: 'Balance sheet strength: assets, liabilities, equity',
      series: [
        { key: 'total_assets', name: 'Total Assets', color: 'var(--blue)' },
        { key: 'total_liabilities', name: 'Total Liabilities', color: 'var(--red)' },
        { key: 'equity', name: 'Total Equity', color: 'var(--green)' },
      ],
    },
    {
      id: 'debt-liquidity',
      title: 'Debt vs Liquidity',
      subtitle: "Ability to cover debt with cash on hand",
      series: [
        { key: 'total_debt', name: 'Total Debt', color: 'var(--red)' },
        { key: 'cash', name: 'Cash & Short-Term Inv.', color: 'var(--green)' },
      ],
    },
  ],
  cashflow: [
    {
      id: 'breakdown',
      title: 'Cash Flow Breakdown',
      subtitle: 'Cash generation and capital efficiency',
      series: [
        { key: 'operating_cash_flow', name: 'Operating Cash Flow', color: 'var(--blue)' },
        { key: 'free_cash_flow', name: 'Free Cash Flow', color: 'var(--green)' },
        { key: 'capex', name: 'Capital Expenditure', color: 'var(--orange)' },
        { key: 'buybacks', name: 'Stock Buybacks', color: 'var(--red)' },
      ],
    },
    {
      id: 'ocf-ni',
      title: 'OCF vs Net Income',
      subtitle: 'Earnings quality: cash backing reported profit',
      series: [
        { key: 'operating_cash_flow', name: 'Operating Cash Flow', color: 'var(--blue)' },
        { key: 'net_income', name: 'Net Income', color: 'var(--green)' },
      ],
    },
  ],
}

const TITLES: Record<Kind, { title: string; sub: string }> = {
  balance: { title: 'Balance Sheet Analysis', sub: 'Financial position breakdown — assets, liabilities, and equity structure' },
  cashflow: { title: 'Cash Flow Analysis', sub: 'Cash generation, capital efficiency, and earnings quality assessment' },
}

// Assemble a unified {periods, series} for the chosen statement + frequency,
// adding the derived series (total liabilities, net income) the charts need.
async function assemble(symbol: string, kind: Kind, freq: Freq): Promise<GroupedData> {
  if (kind === 'balance') {
    const b = await api.financials(symbol, 'balance', freq)
    const ta = b.series.total_assets ?? []
    const eq = b.series.equity ?? []
    const total_liabilities = b.periods.map((_, i) =>
      ta[i] != null && eq[i] != null ? (ta[i] as number) - (eq[i] as number) : null,
    )
    return { periods: b.periods, series: { ...b.series, total_liabilities } }
  }
  const [cf, inc] = await Promise.all([
    api.financials(symbol, 'cashflow', freq),
    api.financials(symbol, 'income', freq),
  ])
  const niByPeriod: Record<string, number | null> = {}
  const revByPeriod: Record<string, number | null> = {}
  inc.periods.forEach((p, i) => {
    niByPeriod[p] = inc.series.net_income?.[i] ?? null
    revByPeriod[p] = inc.series.revenue?.[i] ?? null
  })
  const net_income = cf.periods.map((p) => niByPeriod[p] ?? null)
  const revenue = cf.periods.map((p) => revByPeriod[p] ?? null)
  return { periods: cf.periods, series: { ...cf.series, net_income, revenue } }
}

function toRows(data: GroupedData, series: GroupSeries[], freq: Freq, count: number): Row[] {
  const rows: Row[] = data.periods.map((p, i) => {
    const row: Row = { label: periodLabel(p, freq) }
    for (const s of series) row[s.key] = data.series[s.key]?.[i] ?? null
    return row
  })
  return rows.slice(-count)
}

// Keep only the series a company actually reports, so banks (no current
// assets/liabilities) don't show empty legend entries or blank charts.
function visibleSeries(data: GroupedData, series: GroupSeries[]): GroupSeries[] {
  return series.filter((s) => (data.series[s.key] ?? []).some((v) => v != null))
}

export default function ComparisonGrid({ symbol, statement }: { symbol: string; statement: Kind }) {
  const [freq, setFreq] = useState<Freq>('annual')
  const [data, setData] = useState<GroupedData | null>(null)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<Group | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    assemble(symbol, statement, freq)
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [symbol, statement, freq])

  const groups = GROUPS[statement]
  const count = freq === 'quarterly' ? 8 : 6
  const meta = TITLES[statement]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div className="section-title">{meta.title}</div>
          <div className="section-sub">{meta.sub}</div>
        </div>
        <div className="range-bar" style={{ margin: 0 }}>
          {(['annual', 'quarterly'] as Freq[]).map((f) => (
            <button key={f} className={`range-btn${f === freq ? ' active' : ''}`} onClick={() => setFreq(f)}>
              {f === 'annual' ? 'Annual' : 'Quarterly'}
            </button>
          ))}
        </div>
      </div>

      {loading || !data ? (
        <div className="center-state">Loading financials…</div>
      ) : (
        <div className="cmp-grid">
          {groups
            .map((g) => ({ g, vis: visibleSeries(data, g.series) }))
            // Drop a whole card if none of its series have data for this company.
            .filter(({ vis }) => vis.length > 0)
            .map(({ g, vis }) => (
              <div key={g.id} className="card">
                <div className="chart-card-head">
                  <div>
                    <span className="chart-card-title">{g.title}</span>
                    <div className="cmp-sub">{g.subtitle}</div>
                  </div>
                  <button
                    className="expand-btn"
                    onClick={() => setExpanded(g)}
                    aria-label={`Expand ${g.title}`}
                    title="Expand"
                  >
                    <Maximize2Icon size={14} strokeWidth={2} aria-hidden />
                  </button>
                </div>
                <GroupedBarChart rows={toRows(data, vis, freq, count)} series={vis} height={230} />
              </div>
            ))}
        </div>
      )}

      {expanded && data && (
        <GroupedChartModal
          title={expanded.title}
          series={visibleSeries(data, expanded.series)}
          defaultFreq={freq}
          defaultYears={100}
          percentBase={statement === 'balance' ? 'total_assets' : 'revenue'}
          percentBaseLabel={statement === 'balance' ? 'Total Assets' : 'Revenue'}
          load={(f) => assemble(symbol, statement, f)}
          onClose={() => setExpanded(null)}
        />
      )}
    </div>
  )
}
