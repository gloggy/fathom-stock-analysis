import { CheckIcon, XIcon } from 'lucide-react'
// Score tab: Piotroski F-Score (fundamental strength) + Altman Z-Score
// (bankruptcy risk), both computed from the latest two annual statements.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Score } from '../../types'

const F_COLOR: Record<string, string> = {
  Strong: 'var(--green)',
  Moderate: 'var(--amber, #e0a020)',
  Weak: 'var(--red)',
}
const Z_COLOR: Record<string, string> = {
  Safe: 'var(--green)',
  Grey: 'var(--amber, #e0a020)',
  Distress: 'var(--red)',
}

function Mark({ passed }: { passed: boolean | null }) {
  if (passed === null) return <span className="score-mark na">–</span>
  return (
    <span className={`score-mark ${passed ? 'pass' : 'fail'}`}>{passed ? <CheckIcon size={14} strokeWidth={2.5} aria-hidden /> : <XIcon size={14} strokeWidth={2.5} aria-hidden />}</span>
  )
}

export default function ScoreTab({ symbol }: { symbol: string }) {
  const [score, setScore] = useState<Score | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setScore(null)
    setError(null)
    api
      .score(symbol)
      .then((s) => active && setScore(s))
      .catch((e) => active && setError(String(e.message ?? e)))
    return () => {
      active = false
    }
  }, [symbol])

  if (error) return <div className="center-state">Couldn't load scores: {error}</div>
  if (!score) return <div className="center-state">Loading scores…</div>

  // Group F-Score criteria by their category, preserving order.
  const groups: string[] = []
  for (const c of score.f_criteria) if (!groups.includes(c.group)) groups.push(c.group)

  const zPct = score.z_score != null ? Math.max(0, Math.min(100, (score.z_score / 6) * 100)) : 0

  return (
    <div>
      <div className="section-title">Quality &amp; Health Scores</div>
      <div className="section-sub">
        Computed from the two most recent annual reports. Educational only — not investment advice.
      </div>

      <div className="score-summary">
        <div className="card score-hero">
          <div className="score-hero-top">
            <span className="score-hero-name">Piotroski F-Score</span>
            <span className="score-badge" style={{ color: F_COLOR[score.f_rating] }}>
              {score.f_rating}
            </span>
          </div>
          <div className="score-hero-num" style={{ color: F_COLOR[score.f_rating] }}>
            {score.f_score}
            <span className="score-hero-den">/ 9</span>
          </div>
          <div className="score-track">
            <div
              className="score-track-fill"
              style={{ width: `${(score.f_score / 9) * 100}%`, background: F_COLOR[score.f_rating] }}
            />
          </div>
          <div className="score-hero-note">
            9-point test of profitability, leverage and efficiency. 8–9 strong, 5–7 moderate, ≤4 weak.
          </div>
        </div>

        <div className="card score-hero">
          <div className="score-hero-top">
            <span className="score-hero-name">Altman Z-Score</span>
            <span
              className="score-badge"
              style={{ color: score.z_zone ? Z_COLOR[score.z_zone] : 'var(--text-faint)' }}
            >
              {score.z_zone ?? 'N/A'}
            </span>
          </div>
          <div
            className="score-hero-num"
            style={{ color: score.z_zone ? Z_COLOR[score.z_zone] : 'var(--text-faint)' }}
          >
            {score.z_score != null ? score.z_score.toFixed(2) : '—'}
          </div>
          <div className="score-track">
            <div
              className="score-track-fill"
              style={{
                width: `${zPct}%`,
                background: score.z_zone ? Z_COLOR[score.z_zone] : 'var(--text-faint)',
              }}
            />
          </div>
          <div className="score-hero-note">
            Bankruptcy-risk model. &gt; 2.99 safe, 1.81–2.99 grey zone, &lt; 1.81 distress.
          </div>
        </div>
      </div>

      <div className="score-cols">
        <div className="card">
          <div className="score-section-head">F-Score breakdown</div>
          {groups.map((g) => (
            <div key={g} className="score-group">
              <div className="score-group-name">{g}</div>
              {score.f_criteria
                .filter((c) => c.group === g)
                .map((c) => (
                  <div key={c.label} className="score-row">
                    <Mark passed={c.passed} />
                    <span className="score-row-label">{c.label}</span>
                  </div>
                ))}
            </div>
          ))}
        </div>

        <div className="card">
          <div className="score-section-head">Z-Score components</div>
          <table className="score-table">
            <thead>
              <tr>
                <th>Component</th>
                <th>Value</th>
                <th>Weight</th>
                <th>Contribution</th>
              </tr>
            </thead>
            <tbody>
              {score.z_components.map((c) => (
                <tr key={c.key}>
                  <td>{c.label}</td>
                  <td>{c.value != null ? c.value.toFixed(3) : '—'}</td>
                  <td>{c.weight.toFixed(1)}×</td>
                  <td>{c.value != null ? (c.value * c.weight).toFixed(3) : '—'}</td>
                </tr>
              ))}
            </tbody>
            {score.z_score != null && (
              <tfoot>
                <tr>
                  <td colSpan={3}>Z-Score</td>
                  <td>{score.z_score.toFixed(2)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  )
}
