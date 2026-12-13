import { TrendingDownIcon, TrendingUpIcon } from 'lucide-react'
// AI Insights tab: an auto-generated bull/bear read of the fundamentals.
// Deterministic (rule-based) synthesis from /stock/{sym}/insights.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Insights } from '../../types'

export default function AIInsightsTab({ symbol }: { symbol: string }) {
  const [data, setData] = useState<Insights | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setData(null)
    setError(null)
    api
      .insights(symbol)
      .then((d) => active && setData(d))
      .catch((e) => active && setError(String(e.message ?? e)))
    return () => {
      active = false
    }
  }, [symbol])

  if (error) return <div className="center-state">Couldn't generate insights: {error}</div>
  if (!data) return <div className="center-state">Analyzing {symbol}…</div>

  return (
    <div>
      <div className="section-title">AI Insights</div>
      <div className="section-sub">An automated read of {symbol}'s fundamentals, scores and estimates.</div>

      {/* Summary + verdict */}
      <div className={`insight-summary ${data.verdict_class}`}>
        <div className="insight-summary-main">
          <span className={`insight-verdict ${data.verdict_class}`}>{data.verdict}</span>
          <p className="insight-summary-text">{data.summary}</p>
        </div>
        {data.highlights.length > 0 && (
          <div className="insight-chips">
            {data.highlights.map((h) => (
              <div key={h.label} className="insight-chip">
                <span className="k">{h.label}</span>
                <span className="v">{h.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bull / Bear */}
      <div className="insight-cols">
        <div className="card insight-case bull">
          <div className="insight-case-head">
            <span className="insight-case-icon"><TrendingUpIcon size={18} strokeWidth={2} aria-hidden /></span> Bull Case
          </div>
          {data.bull.length === 0 ? (
            <div className="insight-empty">No notable strengths detected.</div>
          ) : (
            <ul className="insight-list">
              {data.bull.map((b, i) => (
                <li key={i}>
                  <span className="insight-bullet pos">+</span>
                  {b}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card insight-case bear">
          <div className="insight-case-head">
            <span className="insight-case-icon"><TrendingDownIcon size={18} strokeWidth={2} aria-hidden /></span> Bear Case
          </div>
          {data.bear.length === 0 ? (
            <div className="insight-empty">No notable risks detected.</div>
          ) : (
            <ul className="insight-list">
              {data.bear.map((b, i) => (
                <li key={i}>
                  <span className="insight-bullet neg">−</span>
                  {b}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="insight-disclaimer">{data.disclaimer}</div>
    </div>
  )
}
