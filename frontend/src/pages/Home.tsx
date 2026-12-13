import { Maximize2Icon, ActivityIcon, CoinsIcon, CpuIcon, GemIcon, HandCoinsIcon, LandmarkIcon, RocketIcon, ScaleIcon, SearchIcon, SlidersHorizontalIcon, StarIcon, TrendingDownIcon, TrendingUpIcon } from 'lucide-react'
import { IC } from '../icons'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuoteMap } from '../hooks/useQuotes'
import { useI18n } from '../i18n'
import { api } from '../api/client'
import type { MarketStock } from '../types'
import { num, price } from '../format'
import CompanyLogo from '../components/CompanyLogo'
import IndexModal from '../components/IndexModal'
import NewsList from '../components/NewsList'

// --- Static config (live values fetched at runtime) ---
const HERO_TICKERS = ['AAPL', 'MSFT', 'NVDA', 'META', 'TSLA']

const INDICES = [
  { sym: '^GSPC', name: 'S&P 500', icon: <TrendingUpIcon {...IC} /> },
  { sym: '^IXIC', name: 'Nasdaq', icon: <CpuIcon {...IC} /> },
  { sym: '^DJI', name: 'Dow Jones', icon: <LandmarkIcon {...IC} /> },
  { sym: '^VIX', name: 'Volatility (VIX)', icon: <ActivityIcon {...IC} /> },
]

const POPULAR = [
  { sym: 'AAPL', name: 'Apple Inc.' },
  { sym: 'MSFT', name: 'Microsoft Corp.' },
  { sym: 'NVDA', name: 'NVIDIA Corp.' },
  { sym: 'AMZN', name: 'Amazon.com Inc.' },
  { sym: 'META', name: 'Meta Platforms' },
]

// Liquid, frequently-active names. We fetch live quotes for these and surface
// whichever moved the most today as "Hot Stocks".
const HOT_POOL = [
  'NVDA', 'TSLA', 'AAPL', 'AMD', 'META', 'AMZN', 'MSFT', 'GOOGL', 'NFLX', 'PLTR',
  'COIN', 'MSTR', 'SMCI', 'AVGO', 'UBER', 'DIS', 'BA', 'JPM', 'XOM', 'INTC',
]

const STRATEGIES = [
  { key: 'value', icon: <CoinsIcon {...IC} />, color: '34,197,94' },
  { key: 'growth', icon: <RocketIcon {...IC} />, color: '59,130,246' },
  { key: 'quality', icon: <GemIcon {...IC} />, color: '168,85,247' },
  { key: 'dividend', icon: <HandCoinsIcon {...IC} />, color: '245,158,11' },
  { key: 'beaten', icon: <TrendingDownIcon {...IC} />, color: '239,68,68' },
]

function ChangePill({ pct }: { pct: number | null | undefined }) {
  if (pct == null) return <span className="chg muted">—</span>
  const up = pct >= 0
  return (
    <span className={`chg ${up ? 'pos' : 'neg'}`}>
      {up ? '▲' : '▼'} {Math.abs(pct).toFixed(2)}%
    </span>
  )
}

function fmtIndex(v: number | null | undefined): string {
  if (v == null) return '—'
  return v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
}

function fmtPrice(v: number | null | undefined): string {
  if (v == null) return '—'
  return `$${v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
}

export default function Home() {
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const searchRef = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const [israel, setIsrael] = useState<MarketStock[]>([])
  const [openIdx, setOpenIdx] = useState<(typeof INDICES)[number] | null>(null)

  // Curated highlight of the Israeli universe (a few dual-listed + Tel-Aviv names).
  useEffect(() => {
    api
      .israelMarket()
      .then((d) => setIsrael([...d.dual.slice(0, 4), ...d.tase.slice(0, 6)]))
      .catch(() => setIsrael([]))
  }, [])

  const allSymbols = Array.from(
    new Set([
      ...INDICES.map((i) => i.sym),
      ...HERO_TICKERS,
      ...POPULAR.map((p) => p.sym),
      ...HOT_POOL,
      ...israel.map((s) => s.symbol),
    ]),
  )
  const quotes = useQuoteMap(allSymbols)

  // Today's biggest movers (by absolute % change) out of the hot pool.
  const hot = HOT_POOL.map((sym) => ({ sym, q: quotes[sym] }))
    .filter((x) => x.q?.change_pct != null)
    .sort((a, b) => Math.abs(b.q!.change_pct!) - Math.abs(a.q!.change_pct!))
    .slice(0, 5)

  const go = (sym: string) => navigate(`/analysis/${sym}`)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const sym = q.trim().toUpperCase()
    if (sym) go(sym)
  }
  const focusSearch = () => {
    searchRef.current?.focus()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const ACTIONS = [
    { k: 'analyze', icon: <SearchIcon {...IC} />, color: '59,130,246', onClick: focusSearch },
    { k: 'compare', icon: <ScaleIcon {...IC} />, color: '168,85,247', onClick: () => navigate('/analysis/AAPL?tab=Compare') },
    { k: 'screener', icon: <SlidersHorizontalIcon {...IC} />, color: '34,197,94', onClick: () => navigate('/screener') },
    { k: 'watchlist', icon: <StarIcon {...IC} />, color: '245,158,11', onClick: () => navigate('/watchlist') },
  ]

  return (
    <div className="home">
      {/* Hero */}
      <section className="home-hero">
        <h1>Fathom</h1>
        <p className="home-sub">{t('home.subtitle')}</p>
        <form className="hero-search" onSubmit={submit}>
          <span className="hero-search-icon"><SearchIcon {...IC} /></span>
          <input
            ref={searchRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('home.search.placeholder')}
            spellCheck={false}
          />
          <button type="submit">{t('home.analyze')}</button>
        </form>
        <div className="hero-tickers">
          {HERO_TICKERS.map((s) => (
            <button key={s} className="hero-ticker" onClick={() => go(s)}>
              <span className="hero-ticker-sym">{s}</span>
              <ChangePill pct={quotes[s]?.change_pct} />
            </button>
          ))}
        </div>
      </section>

      {/* Market Snapshot */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>{t('home.section.snapshot')}</h2>
        </div>
        <div className="snap-grid">
          {INDICES.map((idx) => {
            const qd = quotes[idx.sym]
            return (
              <button
                key={idx.sym}
                className="snap-card snap-clickable"
                onClick={() => setOpenIdx(idx)}
                title={`View ${idx.name} chart`}
              >
                <span className="snap-expand"><Maximize2Icon size={14} strokeWidth={2} aria-hidden /></span>
                <div className="snap-top">
                  <span className="snap-icon">{idx.icon}</span>
                  <span className="snap-name">{idx.name}</span>
                </div>
                <div className="snap-value">{fmtIndex(qd?.price)}</div>
                <ChangePill pct={qd?.change_pct} />
              </button>
            )
          })}
        </div>
      </section>

      {openIdx && (
        <IndexModal
          symbol={openIdx.sym}
          name={openIdx.name}
          icon={openIdx.icon}
          quote={quotes[openIdx.sym]}
          onClose={() => setOpenIdx(null)}
        />
      )}

      {/* Hot Stocks — today's movers */}
      {hot.length > 0 && (
        <section className="home-section">
          <div className="home-section-head">
            <h2>{t('home.section.hot')}</h2>
            <span className="home-section-sub">{t('home.section.hot.sub')}</span>
          </div>
          <div className="hot-grid">
            {hot.map(({ sym, q }) => {
              const up = (q!.change_pct ?? 0) >= 0
              return (
                <button key={sym} className={`hot-card ${up ? 'up' : 'down'}`} onClick={() => go(sym)}>
                  <div className="hot-top">
                    <CompanyLogo symbol={sym} name={sym} size={26} radius={7} />
                    <span className="hot-sym">{sym}</span>
                  </div>
                  <div className="hot-price">{fmtPrice(q!.price)}</div>
                  <span className={`hot-chg ${up ? 'pos' : 'neg'}`}>
                    {up ? '▲' : '▼'} {Math.abs(q!.change_pct!).toFixed(2)}%
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Market News */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>{t('home.section.news')}</h2>
          <span className="home-section-sub">{t('home.section.news.sub')}</span>
        </div>
        <NewsList />
      </section>

      {/* Quick Actions */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>{t('home.section.quick')}</h2>
        </div>
        <div className="qa-grid">
          {ACTIONS.map((a) => (
            <button key={a.k} className="qa-card" onClick={a.onClick} style={{ '--tint': a.color } as React.CSSProperties}>
              <span className="qa-icon">{a.icon}</span>
              <span className="qa-text">
                <span className="qa-title">{t(`home.action.${a.k}.title`)}</span>
                <span className="qa-desc">{t(`home.action.${a.k}.desc`)}</span>
              </span>
              <span className="qa-arrow">→</span>
            </button>
          ))}
        </div>
      </section>

      {/* Popular Stocks */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>{t('home.section.popular')}</h2>
        </div>
        <div className="pop-grid">
          {POPULAR.map((p) => {
            const qd = quotes[p.sym]
            return (
              <button key={p.sym} className="pop-card" onClick={() => go(p.sym)}>
                <div className="pop-top">
                  <div className="pop-id">
                    <CompanyLogo symbol={p.sym} name={p.name} size={30} radius={8} />
                    <span className="pop-sym">{p.sym}</span>
                  </div>
                  <ChangePill pct={qd?.change_pct} />
                </div>
                <div className="pop-name">{p.name}</div>
                <div className="pop-price">{fmtPrice(qd?.price)}</div>
                <div className="pop-metric">
                  <span className="k">P/E</span>
                  <span className="v">{qd?.pe != null ? num(qd.pe, 1) : '—'}</span>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Israeli Market */}
      {israel.length > 0 && (
        <section className="home-section">
          <div className="home-section-head">
            <h2>{t('home.section.israel')}</h2>
            <span className="home-section-sub">{t('home.section.israel.sub')}</span>
          </div>
          <div className="pop-grid">
            {israel.map((s) => {
              const qd = quotes[s.symbol]
              return (
                <button key={s.symbol} className="pop-card" onClick={() => go(s.symbol)}>
                  <div className="pop-top">
                    <div className="pop-id">
                      <CompanyLogo symbol={s.symbol} name={s.name} size={30} radius={8} />
                      <span className="pop-sym">{s.symbol}</span>
                    </div>
                    <ChangePill pct={qd?.change_pct} />
                  </div>
                  <div className="pop-name">{lang === 'he' ? s.name_he : s.name}</div>
                  <div className="pop-price">{price(qd?.price, qd?.currency)}</div>
                  <div className="pop-metric">
                    <span className="k">{s.listing === 'dual' ? 'US + TASE' : 'TASE'}</span>
                    <span className="v">{qd?.pe != null ? `P/E ${num(qd.pe, 1)}` : '—'}</span>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Explore by Strategy */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>{t('home.section.strategy')}</h2>
        </div>
        <div className="strat-grid">
          {STRATEGIES.map((s) => (
            <button
              key={s.key}
              className="strat-card"
              onClick={() => navigate(`/screener?strategy=${s.key}`)}
              style={{ '--tint': s.color } as React.CSSProperties}
            >
              <span className="strat-icon">{s.icon}</span>
              <span className="strat-title">{t(`strategy.${s.key}.title`)}</span>
              <span className="strat-desc">{t(`strategy.${s.key}.desc`)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
