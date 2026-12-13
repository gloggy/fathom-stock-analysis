import type { ReactNode } from 'react'
import { Maximize2Icon, ActivityIcon, Building2Icon, BuildingIcon, ChartSplineIcon, CpuIcon, DollarSignIcon, DropletIcon, FactoryIcon, LandmarkIcon, MedalIcon, ShoppingBagIcon, StethoscopeIcon, TrendingUpIcon, ZapIcon } from 'lucide-react'
import { IC } from '../icons'
import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useQuoteMap } from '../hooks/useQuotes'
import { api } from '../api/client'
import type { FearGreed } from '../types'
import FearGreedGauge from '../components/FearGreedGauge'
import IndexModal from '../components/IndexModal'

// --- Symbol config ---
const INDICES = [
  { sym: '^GSPC', name: 'S&P 500', icon: <TrendingUpIcon {...IC} /> },
  { sym: '^IXIC', name: 'Nasdaq', icon: <CpuIcon {...IC} /> },
  { sym: '^DJI', name: 'Dow Jones', icon: <LandmarkIcon {...IC} /> },
  { sym: '^RUT', name: 'Russell 2000', icon: <BuildingIcon {...IC} /> },
  { sym: '^VIX', name: 'Volatility (VIX)', icon: <ActivityIcon {...IC} /> },
]
const COMMODITIES = [
  { sym: 'CL=F', name: 'Crude Oil', icon: <DropletIcon {...IC} />, unit: '$' },
  { sym: 'GC=F', name: 'Gold', icon: <MedalIcon {...IC} />, unit: '$' },
  { sym: 'DX-Y.NYB', name: 'Dollar Index', icon: <DollarSignIcon {...IC} />, unit: '' },
  { sym: 'BTC-USD', name: 'Bitcoin', icon: '₿', unit: '$' },
]
const SECTORS = [
  { sym: 'XLK', name: 'Technology', icon: <CpuIcon {...IC} /> },
  { sym: 'XLV', name: 'Healthcare', icon: <StethoscopeIcon {...IC} /> },
  { sym: 'XLF', name: 'Financials', icon: <Building2Icon {...IC} /> },
  { sym: 'XLE', name: 'Energy', icon: <ZapIcon {...IC} /> },
  { sym: 'XLY', name: 'Consumer', icon: <ShoppingBagIcon {...IC} /> },
  { sym: 'XLI', name: 'Industrials', icon: <FactoryIcon {...IC} /> },
]
const TEN_Y = '^TNX'
const TWO_Y = '2YY=F'
// Yield curve maturities (yahoo yield symbols, values already in %).
const CURVE = [
  { sym: '^IRX', label: '3M' },
  { sym: '2YY=F', label: '2Y' },
  { sym: '^FVX', label: '5Y' },
  { sym: '^TNX', label: '10Y' },
  { sym: '^TYX', label: '30Y' },
]

// Demo economic calendar (no free live source wired yet).
const CALENDAR = [
  { date: 'Jun 11', name: 'CPI (May)', importance: 'high', forecast: '3.1% YoY', prev: '3.2% YoY' },
  { date: 'Jun 18', name: 'Fed Rate Decision', importance: 'high', forecast: '4.50% (hold)', prev: '4.50%' },
  { date: 'Jul 03', name: 'Jobs Report (Jun)', importance: 'high', forecast: '+175K', prev: '+162K' },
  { date: 'Jul 30', name: 'GDP (Q2 advance)', importance: 'medium', forecast: '2.4% QoQ', prev: '2.1% QoQ' },
]
const FED_FUNDS = 4.5 // demo (FOMC target midpoint)

function Chg({ pct }: { pct: number | null | undefined }) {
  if (pct == null) return <span className="chg muted">—</span>
  const up = pct >= 0
  return (
    <span className={`chg ${up ? 'pos' : 'neg'}`}>
      {up ? '▲' : '▼'} {Math.abs(pct).toFixed(2)}%
    </span>
  )
}

function fmtNum(v: number | null | undefined, dp = 2): string {
  if (v == null) return '—'
  return v.toLocaleString('en-US', { maximumFractionDigits: dp, minimumFractionDigits: dp })
}

function StatCard({
  icon,
  name,
  value,
  children,
  onClick,
}: {
  icon: ReactNode
  name: string
  value: string
  children?: React.ReactNode
  onClick?: () => void
}) {
  const cls = `snap-card${onClick ? ' snap-clickable' : ''}`
  const inner = (
    <>
      {onClick && <span className="snap-expand"><Maximize2Icon size={14} strokeWidth={2} aria-hidden /></span>}
      <div className="snap-top">
        <span className="snap-icon">{icon}</span>
        <span className="snap-name">{name}</span>
      </div>
      <div className="snap-value">{value}</div>
      {children}
    </>
  )
  return onClick ? (
    <button className={cls} onClick={onClick} title={`View ${name} chart`}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  )
}

// Map a 0-100 Fear & Greed score to a label + color.
function fgZone(score: number | null): { label: string; color: string } {
  if (score == null) return { label: '—', color: 'var(--text-dim)' }
  if (score < 25) return { label: 'Extreme Fear', color: '#ef4444' }
  if (score < 45) return { label: 'Fear', color: '#f59e0b' }
  if (score <= 55) return { label: 'Neutral', color: '#eab308' }
  if (score <= 75) return { label: 'Greed', color: '#84cc16' }
  return { label: 'Extreme Greed', color: '#22c55e' }
}

export default function Macro() {
  const [reload, setReload] = useState(0)
  const [updated, setUpdated] = useState<Date | null>(null)
  const [fg, setFg] = useState<FearGreed | null>(null)
  const [openSym, setOpenSym] = useState<{ sym: string; name: string; icon: ReactNode } | null>(null)

  useEffect(() => {
    let active = true
    api.fearGreed().then((d) => active && setFg(d)).catch(() => active && setFg(null))
    return () => {
      active = false
    }
  }, [reload])
  const symbols = Array.from(
    new Set([
      ...INDICES.map((i) => i.sym),
      ...COMMODITIES.map((c) => c.sym),
      ...SECTORS.map((s) => s.sym),
      ...CURVE.map((c) => c.sym),
      TEN_Y,
      TWO_Y,
    ]),
  )
  const q = useQuoteMap(symbols, reload)

  useEffect(() => {
    if (Object.keys(q).length) setUpdated(new Date())
  }, [q])

  const curvePoints: { label: string; value: number | null }[] = CURVE.map((c) => ({
    label: c.label,
    value: q[c.sym]?.price ?? null,
  }))

  // Rates
  const tenY = q[TEN_Y]?.price ?? null
  const twoY = q[TWO_Y]?.price ?? null
  const tenYbps = q[TEN_Y]?.change != null ? q[TEN_Y]!.change! * 100 : null
  const twoYbps = q[TWO_Y]?.change != null ? q[TWO_Y]!.change! * 100 : null
  const spread = tenY != null && twoY != null ? tenY - twoY : null

  // Sector performance, sorted best -> worst by daily change.
  const sectors = SECTORS.map((s) => ({ ...s, pct: q[s.sym]?.change_pct ?? null })).sort(
    (a, b) => (b.pct ?? -999) - (a.pct ?? -999),
  )
  const maxAbs = Math.max(1, ...sectors.map((s) => Math.abs(s.pct ?? 0)))

  // Macro regime from VIX + S&P daily move.
  const vix = q['^VIX']?.price ?? null
  const spx = q['^GSPC']?.change_pct ?? null
  let regime = 'Neutral'
  let regimeClass = 'neutral'
  let regimeDesc = 'Mixed signals — markets are range-bound with moderate volatility.'
  if (vix != null && spx != null) {
    if (vix < 16 && spx >= 0) {
      regime = 'Risk-On'
      regimeClass = 'on'
      regimeDesc = 'Low volatility and rising equities favor risk assets.'
    } else if (vix > 24 || spx < -1.5) {
      regime = 'Risk-Off'
      regimeClass = 'off'
      regimeDesc = 'Elevated volatility and falling equities favor defensives.'
    }
  }

  const bps = (v: number | null) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)} bps`)

  return (
    <div className="home">
      <div className="macro-header">
        <div>
          <h1 style={{ fontSize: 30 }}>Macro Dashboard</h1>
          <p className="home-sub" style={{ margin: '6px 0 0', maxWidth: 640 }}>
            A top-down view of markets, rates, commodities and the economic calendar.
          </p>
        </div>
        <div className="macro-refresh">
          {updated && (
            <span className="muted" style={{ fontSize: 12 }}>
              as of {updated.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
            </span>
          )}
          <button className="theme-toggle" onClick={() => setReload((r) => r + 1)}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Macro summary */}
      <section className="home-section" style={{ marginTop: 18 }}>
        <div className={`macro-summary ${regimeClass}`}>
          <div>
            <div className="macro-summary-label">Market Environment</div>
            <div className="macro-summary-regime">{regime}</div>
            <div className="macro-summary-desc">{regimeDesc}</div>
          </div>
          <div className="macro-summary-stats">
            <div>
              <span className="k">VIX</span>
              <span className="v">{fmtNum(vix)}</span>
            </div>
            <div>
              <span className="k">S&amp;P 500</span>
              <span className="v">
                <Chg pct={spx} />
              </span>
            </div>
            <div>
              <span className="k">10Y Yield</span>
              <span className="v">{tenY != null ? `${tenY.toFixed(2)}%` : '—'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Market Snapshot */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>Market Snapshot</h2>
        </div>
        <div className="macro-grid">
          {INDICES.map((i) => (
            <StatCard
              key={i.sym}
              icon={i.icon}
              name={i.name}
              value={fmtNum(q[i.sym]?.price)}
              onClick={() => setOpenSym(i)}
            >
              <Chg pct={q[i.sym]?.change_pct} />
            </StatCard>
          ))}
        </div>
      </section>

      {/* Rates & Bonds */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>Rates &amp; Bonds</h2>
        </div>
        <div className="macro-grid">
          <StatCard icon={<Building2Icon {...IC} />} name="US 10Y Yield" value={tenY != null ? `${tenY.toFixed(2)}%` : '—'}>
            <span className={`chg ${(tenYbps ?? 0) >= 0 ? 'pos' : 'neg'}`}>{bps(tenYbps)}</span>
          </StatCard>
          <StatCard icon={<Building2Icon {...IC} />} name="US 2Y Yield" value={twoY != null ? `${twoY.toFixed(2)}%` : '—'}>
            <span className={`chg ${(twoYbps ?? 0) >= 0 ? 'pos' : 'neg'}`}>{bps(twoYbps)}</span>
          </StatCard>
          <StatCard
            icon={<ChartSplineIcon {...IC} />}
            name="2Y / 10Y Spread"
            value={spread != null ? `${spread >= 0 ? '+' : ''}${spread.toFixed(2)}%` : '—'}
          >
            <span className={`chg ${(spread ?? 0) >= 0 ? 'pos' : 'neg'}`}>
              {spread == null ? '—' : spread >= 0 ? 'Normal curve' : 'Inverted'}
            </span>
          </StatCard>
          <StatCard icon={<LandmarkIcon {...IC} />} name="Fed Funds Rate" value={`${FED_FUNDS.toFixed(2)}%`}>
            <span className="chg muted">FOMC target · demo</span>
          </StatCard>
        </div>

        <div className="card" style={{ marginTop: 14 }}>
          <div className="chart-card-head">
            <span className="chart-card-title">US Treasury Yield Curve</span>
            <span className="muted" style={{ fontSize: 12 }}>
              {spread != null && spread < 0 ? 'Inverted — recession signal' : 'Normal — upward sloping'}
            </span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={curvePoints} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: 'var(--text-faint)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                width={48}
                domain={[0, 'auto']}
                tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)' }}
                formatter={(v) => [`${Number(v).toFixed(2)}%`, 'Yield']}
              />
              <Bar dataKey="value" fill="var(--blue)" radius={[5, 5, 0, 0]} maxBarSize={90} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Fear & Greed */}
        <div className="card fg-card" style={{ marginTop: 14 }}>
          <div className="chart-card-head">
            <span className="chart-card-title">Fear &amp; Greed Index</span>
            <span className="muted" style={{ fontSize: 12 }}>CNN · market sentiment</span>
          </div>
          {fg == null ? (
            <div className="center-state" style={{ padding: 24 }}>
              <div className="spinner sm" />
            </div>
          ) : (
            (() => {
              const z = fgZone(fg.score)
              return (
                <div className="fg-body">
                  <div className="fg-dial-wrap">
                    <FearGreedGauge score={fg.score ?? 0} />
                    <div className="fg-dial-readout">
                      <div className="fg-dial-num" style={{ color: z.color }}>
                        {fg.score != null ? Math.round(fg.score) : '—'}
                      </div>
                      <div className="fg-dial-zone" style={{ color: z.color }}>{z.label}</div>
                    </div>
                  </div>
                  <div className="fg-hist">
                    {[
                      ['Prev. close', fg.previous_close],
                      ['1 week ago', fg.previous_week],
                      ['1 month ago', fg.previous_month],
                      ['1 year ago', fg.previous_year],
                    ].map(([label, v]) => (
                      <div key={label as string} className="fg-hist-item">
                        <div className="fg-hist-k">{label}</div>
                        <div className="fg-hist-v" style={{ color: fgZone(v as number | null).color }}>
                          {v != null ? Math.round(v as number) : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })()
          )}
        </div>
      </section>

      {/* Commodities & FX */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>Commodities &amp; FX</h2>
        </div>
        <div className="macro-grid">
          {COMMODITIES.map((c) => (
            <StatCard
              key={c.sym}
              icon={c.icon}
              name={c.name}
              value={`${c.unit}${fmtNum(q[c.sym]?.price, c.sym === 'BTC-USD' ? 0 : 2)}`}
              onClick={() => setOpenSym({ sym: c.sym, name: c.name, icon: c.icon })}
            >
              <Chg pct={q[c.sym]?.change_pct} />
            </StatCard>
          ))}
        </div>
      </section>

      {/* Sector Performance */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>Sector Performance</h2>
          <span className="muted" style={{ fontSize: 12 }}>today</span>
        </div>
        <div className="card">
          {sectors.map((s) => {
            const pct = s.pct ?? 0
            const up = pct >= 0
            const width = `${(Math.abs(pct) / maxAbs) * 100}%`
            return (
              <div key={s.sym} className="sector-row">
                <span className="sector-name">
                  {s.icon} {s.name}
                </span>
                <div className="sector-track">
                  <div
                    className="sector-bar"
                    style={{ width, background: up ? 'var(--green)' : 'var(--red)' }}
                  />
                </div>
                <Chg pct={s.pct} />
              </div>
            )
          })}
        </div>
      </section>

      {/* Economic Calendar */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>Economic Calendar</h2>
          <span className="muted" style={{ fontSize: 12 }}>upcoming · demo</span>
        </div>
        <div className="card">
          {CALENDAR.map((e) => (
            <div key={e.name} className="cal-row">
              <span className="cal-date">{e.date}</span>
              <span className={`cal-dot ${e.importance}`} />
              <span className="cal-name">{e.name}</span>
              <span className="cal-meta">
                <span className="k">Forecast</span> {e.forecast}
                <span className="k" style={{ marginLeft: 12 }}>Prev</span> {e.prev}
              </span>
            </div>
          ))}
        </div>
      </section>

      {openSym && (
        <IndexModal
          symbol={openSym.sym}
          name={openSym.name}
          icon={openSym.icon}
          quote={q[openSym.sym]}
          onClose={() => setOpenSym(null)}
        />
      )}
    </div>
  )
}
