// Valuation tab: forward revenue/earnings projection + P/E multiples.
// Type your assumptions in the fields; the forecast table and scenario cards
// update live. Layout mirrors a clean "forecast | assumptions" split.
import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api/client'
import { curSymbol, money, price as fmtPrice } from '../../format'

interface Inputs {
  baseRevB: number // base revenue, in billions
  growth: number // %
  margin: number // %
  years: number
  priceNow: number
  mcapB: number // market cap, in billions
  baseYear: number
  peLow: number
  peBase: number
  peHigh: number
}

function NumField({
  label,
  value,
  onChange,
  step = 1,
  tint,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
  tint?: string // "r,g,b"
}) {
  const style = tint
    ? { background: `rgba(${tint},0.10)`, borderColor: `rgba(${tint},0.45)` }
    : undefined
  return (
    <div className="vt-input">
      <label>{label}</label>
      <input
        type="number"
        value={Number.isFinite(value) ? value : ''}
        step={step}
        style={style}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  )
}

// Forecast-row background interpolates blue (near) -> green (far).
function rowTint(i: number, n: number): string {
  const t = n <= 1 ? 0 : i / (n - 1)
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * t)
  return `rgba(${lerp(59, 34)}, ${lerp(130, 197)}, ${lerp(246, 94)}, 0.14)`
}

export default function ValuationTab({ symbol }: { symbol: string }) {
  const [inputs, setInputs] = useState<Inputs | null>(null)
  const [defaults, setDefaults] = useState<Inputs | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setInputs(null)
    setError(null)
    api
      .valuationDefaults(symbol)
      .then((d) => {
        if (!active) return
        const pe = d.current_pe && d.current_pe > 0 ? Math.round(d.current_pe) : 20
        const price = d.current_price != null ? Math.round(d.current_price * 100) / 100 : 0
        const mcap = d.market_cap ?? (d.shares && d.current_price ? d.shares * d.current_price : 0)
        const seed: Inputs = {
          baseRevB: d.revenue != null ? Math.round((d.revenue / 1e9) * 100) / 100 : 0,
          growth: d.hist_growth != null ? Math.round(d.hist_growth * 10) / 10 : 10,
          margin: d.net_margin != null ? Math.round(d.net_margin * 10) / 10 : 15,
          years: 5,
          priceNow: price,
          mcapB: mcap ? Math.round((mcap / 1e9) * 100) / 100 : 0,
          baseYear: new Date().getFullYear(),
          peLow: Math.max(1, Math.round(pe * 0.8)),
          peBase: pe,
          peHigh: Math.round(pe * 1.2),
        }
        setInputs(seed)
        setDefaults(seed)
      })
      .catch((e) => active && setError(String(e.message ?? e)))
    return () => {
      active = false
    }
  }, [symbol])

  const set = (patch: Partial<Inputs>) => setInputs((cur) => (cur ? { ...cur, ...patch } : cur))

  const model = useMemo(() => {
    if (!inputs) return null
    const { baseRevB, growth, margin, years, priceNow, mcapB, baseYear } = inputs
    const n = Math.max(1, Math.min(years, 15))
    // Shares are implied by market cap / price, so editing either flows through.
    const shares = priceNow > 0 ? (mcapB * 1e9) / priceNow : 0
    // Forecast includes the base year (i = 0, no growth) like the reference.
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      const revB = baseRevB * Math.pow(1 + growth / 100, i)
      const profitB = revB * (margin / 100)
      return { year: baseYear + i, revB, profitB }
    })
    const finalProfitB = rows.length ? rows[rows.length - 1].profitB : 0
    const eps = shares > 0 ? (finalProfitB * 1e9) / shares : 0
    const scenario = (pe: number) => {
      const target = eps * pe
      const mcap = target * shares
      const annual =
        priceNow > 0 && target > 0 ? (Math.pow(target / priceNow, 1 / n) - 1) * 100 : null
      return { pe, target, mcap, annual }
    }
    return { rows, n, scenario }
  }, [inputs])

  if (error) return <div className="center-state">Couldn't load valuation: {error}</div>
  if (!inputs || !model) return <div className="center-state">Loading valuation…</div>

  const cur = curSymbol()
  const { rows } = model
  const scenarios = [
    { kind: 'low', label: 'Low Valuation', s: model.scenario(inputs.peLow) },
    { kind: 'base', label: 'Base Valuation', s: model.scenario(inputs.peBase) },
    { kind: 'high', label: 'High Valuation', s: model.scenario(inputs.peHigh) },
  ]

  return (
    <div>
      <div className="vt-head">
        <div>
          <div className="section-title">Valuation Tool</div>
          <div className="section-sub">
            Estimate future value and target share price based on revenue growth and earnings multiples.
          </div>
        </div>
        {defaults && (
          <button className="vc-reset" onClick={() => setInputs(defaults)}>
            ↺ Reset
          </button>
        )}
      </div>

      <div className="vt-layout">
        {/* Forecast table */}
        <div className="card vt-forecast">
          <h3 className="vt-card-title">Revenue &amp; Profit Forecast</h3>
          <table className="val-table">
            <thead>
              <tr>
                <th>Year</th>
                <th>Revenue ({cur}B)</th>
                <th>Margin (%)</th>
                <th>Profit ({cur}B)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.year} style={{ background: rowTint(i, rows.length) }}>
                  <td style={{ fontWeight: 600 }}>{r.year}</td>
                  <td>{r.revB.toFixed(2)}</td>
                  <td style={{ color: 'var(--green)' }}>{inputs.margin.toFixed(1)}%</td>
                  <td style={{ fontWeight: 600 }}>{r.profitB.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Assumptions */}
        <div className="card vt-assumptions">
          <h3 className="vt-card-title">Valuation Assumptions</h3>
          <div className="vt-grid">
            <NumField label={`Base Revenue (${cur}B)`} value={inputs.baseRevB} step={0.1} onChange={(v) => set({ baseRevB: v })} />
            <NumField label="Forecast Years" value={inputs.years} onChange={(v) => set({ years: v })} />
            <NumField label="Revenue Growth Rate (%)" value={inputs.growth} step={0.5} tint="34,197,94" onChange={(v) => set({ growth: v })} />
            <NumField label="Target Profit Margin (%)" value={inputs.margin} step={0.5} tint="239,68,68" onChange={(v) => set({ margin: v })} />
            <NumField label={`Current Share Price (${cur})`} value={inputs.priceNow} step={0.01} tint="59,130,246" onChange={(v) => set({ priceNow: v })} />
            <NumField label={`Current Market Cap (${cur}B)`} value={inputs.mcapB} step={0.1} tint="139,92,246" onChange={(v) => set({ mcapB: v })} />
          </div>

          <div className="vt-multiples">
            <div className="vt-multiples-label">Valuation Multiples (P/E)</div>
            <div className="vt-grid3">
              <NumField label="Low Multiple" value={inputs.peLow} tint="245,158,11" onChange={(v) => set({ peLow: v })} />
              <NumField label="Base Multiple" value={inputs.peBase} tint="59,130,246" onChange={(v) => set({ peBase: v })} />
              <NumField label="High Multiple" value={inputs.peHigh} tint="34,197,94" onChange={(v) => set({ peHigh: v })} />
            </div>
          </div>
        </div>
      </div>

      {/* Scenario cards */}
      <div className="val-scenarios">
        {scenarios.map(({ kind, label, s }) => (
          <div key={kind} className={`scenario ${kind}`}>
            <h4>{label}</h4>
            <div className="srow">
              <span className="k">P/E Multiple</span>
              <span className="v">{s.pe}x</span>
            </div>
            <div className="srow">
              <span className="k">Target Price</span>
              <span className="v">{fmtPrice(s.target)}</span>
            </div>
            <div className="srow">
              <span className="k">Est. Market Cap</span>
              <span className="v">{money(s.mcap)}</span>
            </div>
            <div className="srow">
              <span className="k">Annual Return</span>
              <span className="v" style={{ color: (s.annual ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                {s.annual != null ? `${s.annual >= 0 ? '+' : ''}${s.annual.toFixed(1)}%` : '—'}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="insight-disclaimer" style={{ marginTop: 16 }}>
        A simplified model for learning, not a price target. Small assumption changes move the
        output a lot — try a few scenarios.
      </div>
    </div>
  )
}
