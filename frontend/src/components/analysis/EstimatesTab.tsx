// Estimates tab: analyst forward revenue/EPS estimates + earnings-surprise
// history. Data from yfinance via /stock/{sym}/estimates.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { EstimateRow, Estimates } from '../../types'
import { money, price } from '../../format'
import EstimatesOutlook from './EstimatesOutlook'

const epsFmt = (v: number | null) => (v == null ? '—' : price(v))
const pctFmt = (v: number | null) =>
  v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`
const intFmt = (v: number | null) => (v == null ? '—' : String(Math.round(v)))

function EstimateTable({
  title,
  rows,
  valueFmt,
}: {
  title: string
  rows: EstimateRow[]
  valueFmt: (v: number | null) => string
}) {
  if (rows.length === 0) return null
  return (
    <div className="card" style={{ overflowX: 'auto' }}>
      <div className="est-table-title">{title}</div>
      <table className="cmp-table est-table">
        <thead>
          <tr>
            <th>Fiscal Period</th>
            <th>Estimate</th>
            <th>YoY Growth</th>
            <th>Low</th>
            <th>High</th>
            <th># Analysts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.period}>
              <td>{r.label}</td>
              <td style={{ fontWeight: 600 }}>{valueFmt(r.estimate)}</td>
              <td style={{ color: (r.growth ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                {pctFmt(r.growth)}
              </td>
              <td>{valueFmt(r.low)}</td>
              <td>{valueFmt(r.high)}</td>
              <td>{intFmt(r.analysts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function EstimatesTab({ symbol }: { symbol: string }) {
  const [data, setData] = useState<Estimates | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setData(null)
    setError(null)
    api
      .estimates(symbol)
      .then((d) => active && setData(d))
      .catch((e) => active && setError(String(e.message ?? e)))
    return () => {
      active = false
    }
  }, [symbol])

  if (error) return <div className="center-state">Couldn't load estimates: {error}</div>
  if (!data) return <div className="center-state">Loading estimates…</div>

  const pt = data.price_target
  const upside =
    pt && pt.mean != null && pt.current ? ((pt.mean - pt.current) / pt.current) * 100 : null
  const hasAny = data.revenue.length || data.eps.length || data.surprises.length || pt

  return (
    <div>
      <div className="section-title">Analyst Estimates</div>
      <div className="section-sub">
        Forward revenue &amp; EPS consensus and recent earnings surprises. Source: yfinance.
      </div>

      {!hasAny ? (
        <div className="center-state">No analyst estimates available for {symbol}.</div>
      ) : (
        <>
          {pt && (pt.current != null || pt.mean != null) && (
            <div className="est-targets">
              <div className="est-target">
                <span className="k">Current</span>
                <span className="v">{price(pt.current)}</span>
              </div>
              <div className="est-target">
                <span className="k">Target Low</span>
                <span className="v">{price(pt.low)}</span>
              </div>
              <div className="est-target highlight">
                <span className="k">Mean Target</span>
                <span className="v">{price(pt.mean)}</span>
                {upside != null && (
                  <span className="est-upside" style={{ color: upside >= 0 ? 'var(--green)' : 'var(--red)' }}>
                    {upside >= 0 ? '+' : ''}
                    {upside.toFixed(1)}% upside
                  </span>
                )}
              </div>
              <div className="est-target">
                <span className="k">Target High</span>
                <span className="v">{price(pt.high)}</span>
              </div>
            </div>
          )}

          {(data.revenue.length > 0 || data.eps.length > 0) && (
            <EstimatesOutlook symbol={symbol} estimates={data} />
          )}

          <div className="est-grid">
            <EstimateTable title="Revenue (Estimates)" rows={data.revenue} valueFmt={money} />
            <EstimateTable title="EPS (Estimates)" rows={data.eps} valueFmt={epsFmt} />
          </div>

          {data.surprises.length > 0 && (
            <div className="card" style={{ overflowX: 'auto', marginTop: 16 }}>
              <div className="est-table-title">Earnings Surprise History</div>
              <table className="cmp-table est-table">
                <thead>
                  <tr>
                    <th>Quarter</th>
                    <th>EPS Estimate</th>
                    <th>EPS Actual</th>
                    <th>Surprise</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {data.surprises.map((s) => (
                    <tr key={s.quarter}>
                      <td>{s.quarter}</td>
                      <td>{epsFmt(s.eps_estimate)}</td>
                      <td style={{ fontWeight: 600 }}>{epsFmt(s.eps_actual)}</td>
                      <td style={{ color: (s.surprise_pct ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                        {pctFmt(s.surprise_pct)}
                      </td>
                      <td>
                        {s.beat == null ? (
                          '—'
                        ) : (
                          <span className={`est-tag ${s.beat ? 'beat' : 'miss'}`}>
                            {s.beat ? 'beat' : 'miss'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
