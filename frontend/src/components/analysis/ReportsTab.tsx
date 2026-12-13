// Reports tab: the company's recent SEC filings (EDGAR), with quick filters and
// direct links to each document.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Filing, Filings } from '../../types'

const FILTERS = [
  { key: 'reports', label: 'Key Reports', test: (f: Filing) => /^(10-K|10-Q|8-K|20-F|40-F)/.test(f.form) },
  { key: '10-K', label: 'Annual (10-K)', test: (f: Filing) => f.form.startsWith('10-K') },
  { key: '10-Q', label: 'Quarterly (10-Q)', test: (f: Filing) => f.form.startsWith('10-Q') },
  { key: '8-K', label: 'Events (8-K)', test: (f: Filing) => f.form.startsWith('8-K') },
  { key: 'all', label: 'All Filings', test: () => true },
]

function badgeClass(form: string): string {
  if (form.startsWith('10-K') || form.startsWith('20-F')) return 'annual'
  if (form.startsWith('10-Q')) return 'quarterly'
  if (form.startsWith('8-K')) return 'event'
  return 'other'
}

function formLabel(form: string): string {
  if (form.startsWith('10-K')) return 'Annual Report'
  if (form.startsWith('10-Q')) return 'Quarterly Report'
  if (form.startsWith('8-K')) return 'Current Report'
  if (form.startsWith('DEF 14A')) return 'Proxy Statement'
  if (form === '4') return 'Insider Trade'
  if (form === '3' || form === '5') return 'Insider Holdings'
  if (form.startsWith('SCHEDULE 13')) return 'Ownership'
  if (form === 'SD') return 'Specialized Disclosure'
  if (form === '144') return 'Proposed Sale'
  return form
}

export default function ReportsTab({ symbol }: { symbol: string }) {
  const [data, setData] = useState<Filings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState('reports')

  useEffect(() => {
    let active = true
    setData(null)
    setError(null)
    api
      .filings(symbol)
      .then((d) => active && setData(d))
      .catch((e) => active && setError(String(e.message ?? e)))
    return () => {
      active = false
    }
  }, [symbol])

  if (error) return <div className="center-state">Couldn't load filings: {error}</div>
  if (!data) return <div className="center-state">Loading filings…</div>

  // Tel-Aviv-only companies file with the Israel Securities Authority (MAYA),
  // not the SEC, so there are no EDGAR filings to show.
  if (data.unavailable === 'tase') {
    return (
      <div>
        <div className="section-title">SEC Filings &amp; Reports</div>
        <div className="section-sub">Official documents filed with the SEC (EDGAR).</div>
        <div className="card" style={{ marginTop: 16, lineHeight: 1.6 }}>
          <p style={{ fontWeight: 700, marginBottom: 6 }}>Not a U.S. SEC filer 🇮🇱</p>
          <p className="muted">
            This is a Tel-Aviv–listed company, so it reports to the Israel Securities
            Authority (MAYA), not the SEC — there are no EDGAR filings to list here.
            Its financial statements, ratios, score and estimates are still available
            in the other tabs.
          </p>
          <p style={{ marginTop: 10 }}>
            <a href={`https://maya.tase.co.il/en/company`} target="_blank" rel="noreferrer">
              Browse official disclosures on MAYA (TASE) ↗
            </a>
          </p>
        </div>
      </div>
    )
  }

  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0]
  const rows = data.filings.filter(active.test)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div className="section-title">SEC Filings &amp; Reports</div>
          <div className="section-sub">Official documents filed with the SEC (EDGAR).</div>
        </div>
        <div className="range-bar" style={{ margin: 0, flexWrap: 'wrap' }}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`range-btn${f.key === filter ? ' active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="center-state">No filings in this category.</div>
      ) : (
        <div className="card" style={{ overflowX: 'auto', marginTop: 16 }}>
          <table className="cmp-table reports-table">
            <thead>
              <tr>
                <th>Form</th>
                <th>Type</th>
                <th>Report Period</th>
                <th>Filed</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f, i) => (
                <tr key={`${f.url}-${i}`}>
                  <td>
                    <span className={`form-badge ${badgeClass(f.form)}`}>{f.form}</span>
                  </td>
                  <td>{formLabel(f.form)}</td>
                  <td>{f.report_date ?? '—'}</td>
                  <td>{f.filing_date ?? '—'}</td>
                  <td>
                    <a href={f.url} target="_blank" rel="noreferrer">
                      Open ↗
                    </a>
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
