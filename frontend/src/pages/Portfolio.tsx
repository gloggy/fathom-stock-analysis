import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Portfolio as PortfolioData } from '../types'
import { money, price as fmtPrice } from '../format'

function gainColor(v: number | null) {
  return (v ?? 0) >= 0 ? 'var(--green)' : 'var(--red)'
}
function gainText(v: number | null, pct = false) {
  if (v == null) return '—'
  const sign = v >= 0 ? '+' : '-'
  return pct ? `${sign}${Math.abs(v).toFixed(2)}%` : `${sign}${money(Math.abs(v))}`
}

export default function Portfolio() {
  const [data, setData] = useState<PortfolioData | null>(null)
  const [sym, setSym] = useState('')
  const [shares, setShares] = useState('')
  const [cost, setCost] = useState('')
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    api.getPortfolio().then(setData).catch(() => setData({ positions: [], totals: { cost_basis: 0, market_value: 0, gain: 0, gain_pct: null } }))
  }, [])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const s = parseFloat(shares)
    const c = parseFloat(cost)
    if (!sym.trim() || !(s > 0) || !(c >= 0)) {
      setError('Enter a symbol, positive shares, and average cost.')
      return
    }
    try {
      const next = await api.addPosition(sym.trim().toUpperCase(), s, c)
      setData(next)
      setSym('')
      setShares('')
      setCost('')
    } catch (err) {
      setError(String((err as Error).message))
    }
  }

  async function remove(e: React.MouseEvent, id: number) {
    e.stopPropagation()
    setData(await api.deletePosition(id))
  }

  if (!data) return <div className="center-state">Loading portfolio…</div>
  const { positions, totals } = data

  return (
    <div>
      <h1 style={{ fontSize: 24, marginBottom: 16 }}>Portfolio</h1>

      <div className="pf-summary">
        <div className="card">
          <div className="k">Market Value</div>
          <div className="v">{money(totals.market_value)}</div>
        </div>
        <div className="card">
          <div className="k">Cost Basis</div>
          <div className="v">{money(totals.cost_basis)}</div>
        </div>
        <div className="card">
          <div className="k">Total Gain / Loss</div>
          <div className="v" style={{ color: gainColor(totals.gain) }}>{gainText(totals.gain)}</div>
        </div>
        <div className="card">
          <div className="k">Return</div>
          <div className="v" style={{ color: gainColor(totals.gain_pct) }}>{gainText(totals.gain_pct, true)}</div>
        </div>
      </div>

      <form className="pf-form" onSubmit={add}>
        <div className="val-input">
          <label>Symbol</label>
          <input value={sym} onChange={(e) => setSym(e.target.value)} placeholder="AAPL" />
        </div>
        <div className="val-input">
          <label>Shares</label>
          <input value={shares} onChange={(e) => setShares(e.target.value)} type="number" step="any" placeholder="10" />
        </div>
        <div className="val-input">
          <label>Avg Cost ($)</label>
          <input value={cost} onChange={(e) => setCost(e.target.value)} type="number" step="any" placeholder="150.00" />
        </div>
        <button type="submit">Add Position</button>
      </form>
      {error && <div className="red" style={{ marginBottom: 16 }}>{error}</div>}

      {positions.length === 0 ? (
        <div className="center-state">No positions yet. Add one above.</div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'auto' }}>
          <table className="wl-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Shares</th>
                <th style={{ textAlign: 'right' }}>Avg Cost</th>
                <th style={{ textAlign: 'right' }}>Price</th>
                <th style={{ textAlign: 'right' }}>Market Value</th>
                <th style={{ textAlign: 'right' }}>Gain / Loss</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => (
                <tr key={p.id} onClick={() => navigate(`/analysis/${p.symbol}`)}>
                  <td>
                    <span className="wl-sym">{p.symbol}</span>
                    <div className="muted" style={{ fontSize: 12 }}>{p.name ?? ''}</div>
                  </td>
                  <td>{p.shares}</td>
                  <td style={{ textAlign: 'right' }}>{fmtPrice(p.avg_cost)}</td>
                  <td style={{ textAlign: 'right' }}>{fmtPrice(p.price)}</td>
                  <td style={{ textAlign: 'right' }}>{money(p.market_value)}</td>
                  <td style={{ textAlign: 'right', color: gainColor(p.gain) }}>
                    {gainText(p.gain)}
                    <div style={{ fontSize: 12 }}>{gainText(p.gain_pct, true)}</div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="wl-remove" onClick={(e) => remove(e, p.id)} title="Remove">×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
