import { Maximize2Icon } from 'lucide-react'
// Compare tab: 2-4 tickers side by side — a key-metrics table plus a grid of
// overlaid comparison charts, each expandable to a large modal.
import { useEffect, useState } from 'react'
import { money, num, pct, price } from '../../format'
import MultiLineChart, { type LineSeries } from '../charts/MultiLineChart'
import CompareChartModal from './CompareChartModal'
import {
  COMPARE_CHARTS,
  MAX_TICKERS,
  PALETTE,
  buildCompareRows,
  fetchEntry,
  seriesOf,
  type CompareChart,
  type Entry,
} from './compareShared'

type Dir = 'high' | 'low' | 'none'
interface MetricRow {
  label: string
  get: (e: Entry) => number | null
  fmt: (v: number | null) => string
  better: Dir
}

const ROWS: MetricRow[] = [
  { label: 'Price', get: (e) => e.quote.price, fmt: price, better: 'none' },
  { label: 'Market Cap', get: (e) => e.metrics.market_cap, fmt: money, better: 'none' },
  { label: 'P/E', get: (e) => e.metrics.pe, fmt: (v) => num(v), better: 'low' },
  { label: 'Gross Margin', get: (e) => e.metrics.gross_margin, fmt: (v) => pct(v, 1), better: 'high' },
  { label: 'Operating Margin', get: (e) => e.metrics.operating_margin, fmt: (v) => pct(v, 1), better: 'high' },
  { label: 'Net Margin', get: (e) => e.metrics.net_income_margin, fmt: (v) => pct(v, 1), better: 'high' },
  { label: 'FCF Yield', get: (e) => e.metrics.fcf_yield, fmt: (v) => pct(v, 1), better: 'high' },
  { label: 'Dividend Yield', get: (e) => e.metrics.dividend_yield, fmt: (v) => pct(v, 2), better: 'high' },
  { label: 'Total Cash', get: (e) => e.metrics.total_cash, fmt: money, better: 'high' },
  { label: 'Total Debt', get: (e) => e.metrics.total_debt, fmt: money, better: 'low' },
]

function bestIndex(vals: (number | null)[], dir: Dir): number {
  if (dir === 'none') return -1
  let best = -1
  let bestVal = dir === 'high' ? -Infinity : Infinity
  vals.forEach((v, i) => {
    if (v == null) return
    if ((dir === 'high' && v > bestVal) || (dir === 'low' && v < bestVal)) {
      bestVal = v
      best = i
    }
  })
  return best
}

export default function CompareTab({ symbol }: { symbol: string }) {
  const [symbols, setSymbols] = useState<string[]>([symbol])
  const [data, setData] = useState<Record<string, Entry>>({})
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState<CompareChart | null>(null)

  useEffect(() => {
    setSymbols([symbol])
    setData({})
  }, [symbol])

  useEffect(() => {
    let active = true
    const missing = symbols.filter((s) => !data[s])
    if (missing.length === 0) return
    setBusy(true)
    Promise.all(missing.map((s) => fetchEntry(s).then((e) => [s, e] as const)))
      .then((pairs) => active && setData((d) => ({ ...d, ...Object.fromEntries(pairs) })))
      .catch((e) => active && setError(String(e.message ?? e)))
      .finally(() => active && setBusy(false))
    return () => {
      active = false
    }
  }, [symbols, data])

  const addTicker = async (e: React.FormEvent) => {
    e.preventDefault()
    const sym = input.trim().toUpperCase()
    setError(null)
    if (!sym) return
    if (symbols.includes(sym)) return setError(`${sym} is already in the comparison.`)
    if (symbols.length >= MAX_TICKERS) return setError(`You can compare up to ${MAX_TICKERS} tickers.`)
    setBusy(true)
    try {
      const entry = await fetchEntry(sym)
      setData((d) => ({ ...d, [sym]: entry }))
      setSymbols((s) => [...s, sym])
      setInput('')
    } catch {
      setError(`Couldn't load ${sym}. Check the symbol.`)
    } finally {
      setBusy(false)
    }
  }

  const remove = (sym: string) => setSymbols((s) => s.filter((x) => x !== sym))
  const colorOf = (i: number) => PALETTE[i % PALETTE.length]
  const series: LineSeries[] = symbols.map((s, i) => ({ key: s, name: s, color: colorOf(i) }))
  const ready = symbols.filter((s) => data[s])

  return (
    <div>
      <div className="section-title">Compare Companies</div>
      <div className="section-sub">Add up to {MAX_TICKERS} tickers to compare side by side.</div>

      <div className="cmp-chips">
        {symbols.map((s, i) => (
          <span key={s} className="cmp-chip" style={{ borderColor: colorOf(i) }}>
            <span className="cmp-chip-dot" style={{ background: colorOf(i) }} />
            {s}
            {symbols.length > 1 && (
              <button className="cmp-chip-x" onClick={() => remove(s)} aria-label={`Remove ${s}`}>
                ×
              </button>
            )}
          </span>
        ))}
        {symbols.length < MAX_TICKERS && (
          <form className="cmp-add" onSubmit={addTicker}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Add ticker…" maxLength={6} />
            <button type="submit" disabled={busy}>
              {busy ? '…' : 'Add'}
            </button>
          </form>
        )}
      </div>
      {error && <div className="cmp-error">{error}</div>}

      {ready.length === 0 ? (
        <div className="center-state">Loading comparison…</div>
      ) : (
        <>
          <div className="card" style={{ overflowX: 'auto' }}>
            <table className="cmp-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  {symbols.map((s, i) => (
                    <th key={s} style={{ color: colorOf(i) }}>
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => {
                  const vals = symbols.map((s) => (data[s] ? row.get(data[s]) : null))
                  const best = bestIndex(vals, row.better)
                  return (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      {vals.map((v, i) => (
                        <td key={symbols[i]} className={i === best ? 'cmp-best' : undefined}>
                          {row.fmt(v)}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="cmp-grid" style={{ marginTop: 16 }}>
            {COMPARE_CHARTS.map((chart) => {
              const rows = buildCompareRows(
                symbols,
                (s) => (data[s] ? seriesOf(data[s], chart.statement) : undefined),
                chart.value,
                'annual',
                10,
              )
              return (
                <div key={chart.id} className="card">
                  <div className="chart-card-head">
                    <span className="chart-card-title">{chart.title}</span>
                    <button
                      className="expand-btn"
                      onClick={() => setExpanded(chart)}
                      aria-label={`Expand ${chart.title}`}
                      title="Expand"
                    >
                      <Maximize2Icon size={14} strokeWidth={2} aria-hidden />
                    </button>
                  </div>
                  <MultiLineChart rows={rows} series={series} format={chart.format} height={240} />
                </div>
              )
            })}
          </div>
        </>
      )}

      {expanded && (
        <CompareChartModal chart={expanded} symbols={symbols} colorOf={colorOf} onClose={() => setExpanded(null)} />
      )}
    </div>
  )
}
