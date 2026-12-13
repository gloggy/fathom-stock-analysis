// Shared data plumbing for the Compare tab (used by CompareTab + CompareChartModal).
import { api } from '../../api/client'
import type { Financials, Freq, Metrics, Quote } from '../../types'
import { periodLabel } from '../../chartUtils'
import type { Row } from '../charts/GroupedBarChart'

export const PALETTE = ['var(--blue)', 'var(--green)', 'var(--orange)', '#a855f7']
export const MAX_TICKERS = 4

export interface Entry {
  quote: Quote
  metrics: Metrics
  income: Financials
  cashflow: Financials
}

export async function fetchEntry(sym: string): Promise<Entry> {
  const [quote, metrics, income, cashflow] = await Promise.all([
    api.quote(sym),
    api.metrics(sym),
    api.financials(sym, 'income', 'annual'),
    api.financials(sym, 'cashflow', 'annual'),
  ])
  return { quote, metrics, income, cashflow }
}

export type Statement2 = 'income' | 'cashflow'
type Series = Record<string, (number | null)[]>

export interface CompareChart {
  id: string
  title: string
  statement: Statement2
  format: 'money' | 'percent'
  value: (s: Series, i: number) => number | null
}

const ratio = (num: string, den: string) => (s: Series, i: number) => {
  const n = s[num]?.[i]
  const d = s[den]?.[i]
  return n != null && d != null && d !== 0 ? (n / d) * 100 : null
}

export const COMPARE_CHARTS: CompareChart[] = [
  { id: 'revenue', title: 'Revenue', statement: 'income', format: 'money', value: (s, i) => s.revenue?.[i] ?? null },
  { id: 'net_income', title: 'Net Income', statement: 'income', format: 'money', value: (s, i) => s.net_income?.[i] ?? null },
  { id: 'gross_margin', title: 'Gross Margin', statement: 'income', format: 'percent', value: ratio('gross_profit', 'revenue') },
  { id: 'operating_margin', title: 'Operating Margin', statement: 'income', format: 'percent', value: ratio('operating_income', 'revenue') },
  { id: 'net_margin', title: 'Net Margin', statement: 'income', format: 'percent', value: ratio('net_income', 'revenue') },
  { id: 'fcf', title: 'Free Cash Flow', statement: 'cashflow', format: 'money', value: (s, i) => s.free_cash_flow?.[i] ?? null },
]

export function seriesOf(entry: Entry, statement: Statement2) {
  const f = statement === 'income' ? entry.income : entry.cashflow
  return { periods: f.periods, series: f.series }
}

// Sort key for "2024" or "2024 Q2" labels (chronological).
function sortKey(label: string): number {
  const m = label.match(/^(\d{4})(?: Q(\d))?$/)
  if (!m) return 0
  return Number(m[1]) * 4 + (m[2] ? Number(m[2]) : 0)
}

// Align a metric across tickers into one row per period label.
export function buildCompareRows(
  symbols: string[],
  getData: (sym: string) => { periods: string[]; series: Series } | undefined,
  value: CompareChart['value'],
  freq: Freq,
  years: number,
): Row[] {
  const byLabel: Record<string, Row> = {}
  for (const sym of symbols) {
    const d = getData(sym)
    if (!d) continue
    d.periods.forEach((p, i) => {
      const label = periodLabel(p, freq)
      if (!byLabel[label]) byLabel[label] = { label }
      byLabel[label][sym] = value(d.series, i)
    })
  }
  const keep = freq === 'quarterly' ? years * 4 : years
  return Object.values(byLabel)
    .sort((a, b) => sortKey(a.label as string) - sortKey(b.label as string))
    .slice(-keep)
}
