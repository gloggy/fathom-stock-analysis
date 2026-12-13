import { TriangleAlertIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useI18n } from '../i18n'
import { api } from '../api/client'
import { setDisplayCurrency } from '../format'
import type { Metrics, Profile, Quote } from '../types'
import Loading from '../components/Loading'
import CompanyHeader from '../components/analysis/CompanyHeader'
import StockSnapshot from '../components/analysis/StockSnapshot'
import MetricsPanel from '../components/analysis/MetricsPanel'
import PriceBlock from '../components/analysis/PriceBlock'
import StatementGrid from '../components/analysis/StatementGrid'
import ComparisonGrid from '../components/analysis/ComparisonGrid'
import CompareTab from '../components/analysis/CompareTab'
import EstimatesTab from '../components/analysis/EstimatesTab'
import ReportsTab from '../components/analysis/ReportsTab'
import RatiosTab from '../components/analysis/RatiosTab'
import AIInsightsTab from '../components/analysis/AIInsightsTab'
import ScoreTab from '../components/analysis/ScoreTab'
import ValuationTab from '../components/analysis/ValuationTab'

// Primary tabs sit in the bar; the deeper analytics live under an "Advanced"
// dropdown to keep the bar uncluttered.
const PRIMARY_TABS = ['Income', 'Balance', 'Cash Flow', 'Ratios', 'Valuation', 'AI Insights'] as const
const ADVANCED_TABS = ['Reports', 'Estimates', 'Compare', 'Score'] as const
const TABS = [...PRIMARY_TABS, ...ADVANCED_TABS] as const
type Tab = (typeof TABS)[number]
const isAdvanced = (tb: Tab) => (ADVANCED_TABS as readonly string[]).includes(tb)

export default function Analysis() {
  const { symbol = '' } = useParams()
  const sym = symbol.toUpperCase()
  const { t } = useI18n()
  const [searchParams] = useSearchParams()
  const initialTab = (TABS as readonly string[]).includes(searchParams.get('tab') ?? '')
    ? (searchParams.get('tab') as Tab)
    : 'Income'
  const [profile, setProfile] = useState<Profile | null>(null)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [tab, setTab] = useState<Tab>(initialTab)
  const [error, setError] = useState<string | null>(null)
  const [advOpen, setAdvOpen] = useState(false)
  const advRef = useRef<HTMLDivElement>(null)

  // Close the Advanced dropdown on an outside click.
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (advOpen && advRef.current && !advRef.current.contains(e.target as Node)) setAdvOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [advOpen])

  useEffect(() => {
    let active = true
    setError(null)
    setProfile(null)
    setQuote(null)
    setMetrics(null)
    Promise.all([api.profile(sym), api.quote(sym), api.metrics(sym)])
      .then(([p, q, m]) => {
        if (!active) return
        // Switch the app's money formatters to this company's reporting
        // currency (e.g. ₪ for Tel-Aviv names); reset to USD on unmount.
        setDisplayCurrency(q.currency ?? p.currency ?? 'USD')
        setProfile(p)
        setQuote(q)
        setMetrics(m)
      })
      .catch((e) => active && setError(String(e.message ?? e)))
    return () => {
      active = false
      setDisplayCurrency('USD')
    }
  }, [sym])

  if (error) {
    return (
      <div className="center-state">
        <TriangleAlertIcon size={34} strokeWidth={1.5} aria-hidden style={{ color: 'var(--orange)' }} />
        <div>
          Couldn't load <b>{sym}</b>
        </div>
        <div className="muted" style={{ fontSize: 13, maxWidth: 440 }}>{error}</div>
      </div>
    )
  }
  if (!profile || !quote || !metrics) {
    return <Loading label={`Loading ${sym}…`} />
  }

  return (
    <div className="fade-in">
      <div className="analysis-grid">
        <div>
          <CompanyHeader profile={profile} />
          <MetricsPanel m={metrics} />
        </div>
        <div className="analysis-right">
          <PriceBlock symbol={sym} quote={quote} />
          <StockSnapshot symbol={sym} quote={quote} />
        </div>
      </div>

      <div className="tabs">
        {PRIMARY_TABS.map((tb) => (
          <button key={tb} className={`tab${tb === tab ? ' active' : ''}`} onClick={() => setTab(tb)}>
            {t(`tab.${tb}`)}
          </button>
        ))}
        <div className="tab-adv" ref={advRef}>
          <button
            className={`tab tab-advanced${isAdvanced(tab) ? ' active' : ''}`}
            onClick={() => setAdvOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={advOpen}
          >
            {isAdvanced(tab) ? t(`tab.${tab}`) : t('tab.Advanced')}
            <span className="tab-adv-caret">▾</span>
          </button>
          {advOpen && (
            <div className="tab-adv-menu" role="menu">
              {ADVANCED_TABS.map((tb) => (
                <button
                  key={tb}
                  className={`tab-adv-item${tb === tab ? ' active' : ''}`}
                  onClick={() => {
                    setTab(tb)
                    setAdvOpen(false)
                  }}
                >
                  {t(`tab.${tb}`)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {tab === 'Income' ? (
        <StatementGrid symbol={sym} statement="income" />
      ) : tab === 'Balance' ? (
        <ComparisonGrid symbol={sym} statement="balance" />
      ) : tab === 'Cash Flow' ? (
        <ComparisonGrid symbol={sym} statement="cashflow" />
      ) : tab === 'Reports' ? (
        <ReportsTab symbol={sym} />
      ) : tab === 'Ratios' ? (
        <RatiosTab symbol={sym} />
      ) : tab === 'Score' ? (
        <ScoreTab symbol={sym} />
      ) : tab === 'Compare' ? (
        <CompareTab symbol={sym} />
      ) : tab === 'Estimates' ? (
        <EstimatesTab symbol={sym} />
      ) : tab === 'Valuation' ? (
        <ValuationTab symbol={sym} />
      ) : tab === 'AI Insights' ? (
        <AIInsightsTab symbol={sym} />
      ) : (
        <div className="center-state">"{tab}" is coming in a later milestone.</div>
      )}
    </div>
  )
}
