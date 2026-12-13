import type { ReactNode } from 'react'
import { BuildingIcon, CircleIcon, GlobeIcon, ShoppingBagIcon, Building2Icon, CoinsIcon, CpuIcon, FactoryIcon, FuelIcon, GemIcon, HandCoinsIcon, HeartPulseIcon, LightbulbIcon, PickaxeIcon, RadioTowerIcon, RocketIcon, ShieldIcon, ShoppingCartIcon, TrendingDownIcon } from 'lucide-react'
import { IC } from '../icons'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { ScreenerRow } from '../types'
import { money } from '../format'
import CompanyLogo from '../components/CompanyLogo'

type Stock = ScreenerRow

// Fallback data if the screener API can't be reached.
const DEMO_UNIVERSE: Stock[] = [
  { sym: 'AAPL', name: 'Apple Inc.', sector: 'Technology', mcap: 3.5e12, pe: 38, revGrowth: 6, margin: 27, fcfy: 2.6, debt: 'Moderate', divYield: 0.3 },
  { sym: 'MSFT', name: 'Microsoft Corp.', sector: 'Technology', mcap: 3.3e12, pe: 34, revGrowth: 14, margin: 36, fcfy: 2.2, debt: 'Low', divYield: 0.7 },
  { sym: 'NVDA', name: 'NVIDIA Corp.', sector: 'Technology', mcap: 3.0e12, pe: 34, revGrowth: 65, margin: 55, fcfy: 1.8, debt: 'Low', divYield: 0.4 },
  { sym: 'JPM', name: 'JPMorgan Chase', sector: 'Financials', mcap: 0.65e12, pe: 13, revGrowth: 8, margin: 33, fcfy: 5.5, debt: 'High', divYield: 2.2 },
  { sym: 'JNJ', name: 'Johnson & Johnson', sector: 'Healthcare', mcap: 0.4e12, pe: 16, revGrowth: 4, margin: 22, fcfy: 4.2, debt: 'Moderate', divYield: 3.1 },
  { sym: 'XOM', name: 'Exxon Mobil', sector: 'Energy', mcap: 0.5e12, pe: 14, revGrowth: -4, margin: 10, fcfy: 5.8, debt: 'Low', divYield: 3.3 },
  { sym: 'KO', name: 'Coca-Cola Co.', sector: 'Consumer', mcap: 0.28e12, pe: 25, revGrowth: 2, margin: 27, fcfy: 3.0, debt: 'Moderate', divYield: 2.7 },
  { sym: 'INTC', name: 'Intel Corp.', sector: 'Technology', mcap: 0.09e12, pe: null, revGrowth: -8, margin: -5, fcfy: -2.0, debt: 'High', divYield: 0 },
]

interface Opt {
  v: string
  label: string
  test?: (s: Stock) => boolean
}
interface FilterDef {
  key: string
  label: string
  options: Opt[]
}

const FILTERS: FilterDef[] = [
  {
    key: 'marketCap',
    label: 'Market Cap',
    options: [
      { v: 'any', label: 'Any' },
      { v: 'gt200', label: 'Mega (> $200B)', test: (s) => (s.mcap ?? 0) >= 200e9 },
      { v: 'gt10', label: 'Large (> $10B)', test: (s) => (s.mcap ?? 0) >= 10e9 },
      { v: 'gt2', label: 'Mid (> $2B)', test: (s) => (s.mcap ?? 0) >= 2e9 },
      { v: 'lt2', label: 'Small (< $2B)', test: (s) => (s.mcap ?? Infinity) < 2e9 },
    ],
  },
  {
    key: 'pe',
    label: 'P/E Ratio',
    options: [
      { v: 'any', label: 'Any' },
      { v: 'lt15', label: 'Under 15', test: (s) => s.pe != null && s.pe < 15 },
      { v: 'lt25', label: 'Under 25', test: (s) => s.pe != null && s.pe < 25 },
      { v: 'lt40', label: 'Under 40', test: (s) => s.pe != null && s.pe < 40 },
      { v: 'na', label: 'Loss-making / NA', test: (s) => s.pe == null },
    ],
  },
  {
    key: 'revGrowth',
    label: 'Revenue Growth',
    options: [
      { v: 'any', label: 'Any' },
      { v: 'gt20', label: 'Over 20%', test: (s) => (s.revGrowth ?? -Infinity) > 20 },
      { v: 'gt10', label: 'Over 10%', test: (s) => (s.revGrowth ?? -Infinity) > 10 },
      { v: 'gt0', label: 'Positive', test: (s) => (s.revGrowth ?? -Infinity) > 0 },
      { v: 'neg', label: 'Negative', test: (s) => (s.revGrowth ?? 0) < 0 },
    ],
  },
  {
    key: 'margin',
    label: 'Profit Margin',
    options: [
      { v: 'any', label: 'Any' },
      { v: 'gt20', label: 'Over 20%', test: (s) => (s.margin ?? -Infinity) > 20 },
      { v: 'gt10', label: 'Over 10%', test: (s) => (s.margin ?? -Infinity) > 10 },
      { v: 'gt0', label: 'Positive', test: (s) => (s.margin ?? -Infinity) > 0 },
      { v: 'neg', label: 'Negative', test: (s) => (s.margin ?? 0) < 0 },
    ],
  },
  {
    key: 'fcfy',
    label: 'FCF Yield',
    options: [
      { v: 'any', label: 'Any' },
      { v: 'gt5', label: 'Over 5%', test: (s) => (s.fcfy ?? -Infinity) > 5 },
      { v: 'gt2', label: 'Over 2%', test: (s) => (s.fcfy ?? -Infinity) > 2 },
      { v: 'gt0', label: 'Positive', test: (s) => (s.fcfy ?? -Infinity) > 0 },
      { v: 'neg', label: 'Negative', test: (s) => (s.fcfy ?? 0) < 0 },
    ],
  },
  {
    key: 'debt',
    label: 'Debt Level',
    options: [
      { v: 'any', label: 'Any' },
      { v: 'Low', label: 'Low', test: (s) => s.debt === 'Low' },
      { v: 'Moderate', label: 'Moderate', test: (s) => s.debt === 'Moderate' },
      { v: 'High', label: 'High', test: (s) => s.debt === 'High' },
    ],
  },
  {
    key: 'divYield',
    label: 'Dividend Yield',
    options: [
      { v: 'any', label: 'Any' },
      { v: 'gt3', label: 'Over 3%', test: (s) => (s.divYield ?? 0) >= 3 },
      { v: 'gt1', label: 'Over 1%', test: (s) => (s.divYield ?? 0) >= 1 },
      { v: 'gt0', label: 'Pays dividend', test: (s) => (s.divYield ?? 0) > 0 },
      { v: 'none', label: 'No dividend', test: (s) => !s.divYield },
    ],
  },
]

type FilterState = Record<string, string>
const DEFAULTS: FilterState = {
  marketCap: 'any',
  pe: 'any',
  revGrowth: 'any',
  margin: 'any',
  fcfy: 'any',
  debt: 'any',
  divYield: 'any',
}

interface Preset {
  key: string
  icon: ReactNode
  label: string
  filters: Record<string, string>
}
const PRESETS: Preset[] = [
  { key: 'value', icon: <CoinsIcon {...IC} />, label: 'Value Stocks', filters: { pe: 'lt15' } },
  { key: 'growth', icon: <RocketIcon {...IC} />, label: 'Growth Stocks', filters: { revGrowth: 'gt10' } },
  { key: 'quality', icon: <GemIcon {...IC} />, label: 'Quality Companies', filters: { margin: 'gt20', debt: 'Low' } },
  { key: 'dividend', icon: <HandCoinsIcon {...IC} />, label: 'Dividend Stocks', filters: { divYield: 'gt3' } },
  { key: 'lowdebt', icon: <ShieldIcon {...IC} />, label: 'Low Debt', filters: { debt: 'Low' } },
  { key: 'beaten', icon: <TrendingDownIcon {...IC} />, label: 'Beaten Down Stocks', filters: { revGrowth: 'neg' } },
]

// Quick-pick sector chips. An icon makes them easier to scan.
const SECTOR_ICONS: Record<string, ReactNode> = {
  Technology: <CpuIcon {...IC} />,
  Financials: <Building2Icon {...IC} />,
  'Financial Services': <Building2Icon {...IC} />,
  Healthcare: <HeartPulseIcon {...IC} />,
  'Consumer Cyclical': <ShoppingBagIcon {...IC} />,
  'Consumer Defensive': <ShoppingCartIcon {...IC} />,
  Consumer: <ShoppingCartIcon {...IC} />,
  Industrials: <FactoryIcon {...IC} />,
  Energy: <FuelIcon {...IC} />,
  'Basic Materials': <PickaxeIcon {...IC} />,
  Materials: <PickaxeIcon {...IC} />,
  'Real Estate': <BuildingIcon {...IC} />,
  Utilities: <LightbulbIcon {...IC} />,
  'Communication Services': <RadioTowerIcon {...IC} />,
  Communication: <RadioTowerIcon {...IC} />,
}

function DebtBadge({ level }: { level: Stock['debt'] }) {
  const cls = level === 'Low' ? 'annual' : level === 'Moderate' ? 'event' : 'high-debt'
  return <span className={`form-badge ${cls}`}>{level}</span>
}

const fmtPct = (v: number | null, sign = false) =>
  v == null ? '—' : `${sign && v >= 0 ? '+' : ''}${v.toFixed(1)}%`

// Sortable columns: value accessor per key (null sinks to the bottom).
type SortKey = 'sym' | 'name' | 'sector' | 'mcap' | 'pe' | 'revGrowth' | 'margin' | 'debt' | 'divYield'
const DEBT_ORDER: Record<string, number> = { Low: 0, Moderate: 1, High: 2 }
const sortVal = (s: Stock, key: SortKey): number | string | null => {
  switch (key) {
    case 'sym': return s.sym
    case 'name': return s.name
    case 'sector': return s.sector
    case 'mcap': return s.mcap
    case 'pe': return s.pe
    case 'revGrowth': return s.revGrowth
    case 'margin': return s.margin
    case 'divYield': return s.divYield ?? null
    case 'debt': return DEBT_ORDER[s.debt] ?? null
  }
}

export default function Screener() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [rows, setRows] = useState<Stock[]>([])
  const [loading, setLoading] = useState(true)
  const [usingDemo, setUsingDemo] = useState(false)
  const [filters, setFilters] = useState<FilterState>(DEFAULTS)
  const [sector, setSector] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [activePreset, setActivePreset] = useState<string | null>(null)
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'mcap', dir: 'desc' })

  // Load the live screener universe (falls back to demo data on failure).
  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .screener()
      .then((d) => {
        if (!active) return
        setRows(d.rows)
        setUsingDemo(false)
      })
      .catch(() => {
        if (!active) return
        setRows(DEMO_UNIVERSE)
        setUsingDemo(true)
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  const applyPreset = (p: Preset) => {
    setFilters({ ...DEFAULTS, ...p.filters })
    setActivePreset(p.key)
  }

  // Apply a strategy preset passed via ?strategy= (from the homepage cards).
  useEffect(() => {
    const strat = params.get('strategy')
    if (!strat) return
    const p = PRESETS.find((x) => x.key === strat)
    if (p) applyPreset(p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setFilter = (key: string, v: string) => {
    setFilters((f) => ({ ...f, [key]: v }))
    setActivePreset(null)
  }
  const reset = () => {
    setFilters(DEFAULTS)
    setSector('all')
    setQuery('')
    setActivePreset(null)
  }

  // Sector chips with live counts, ordered by frequency.
  const sectors = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of rows) counts.set(r.sector, (counts.get(r.sector) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }))
  }, [rows])

  const toggleSort = (key: SortKey) => {
    setSort((cur) =>
      cur.key === key
        ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'sym' || key === 'name' || key === 'sector' ? 'asc' : 'desc' },
    )
  }

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = rows.filter((s) => {
      if (sector !== 'all' && s.sector !== sector) return false
      if (q && !s.sym.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q)) return false
      return FILTERS.every((f) => {
        const opt = f.options.find((o) => o.v === filters[f.key])
        return !opt?.test || opt.test(s)
      })
    })
    const { key, dir } = sort
    const mul = dir === 'asc' ? 1 : -1
    return filtered.sort((a, b) => {
      const va = sortVal(a, key)
      const vb = sortVal(b, key)
      if (va == null && vb == null) return 0
      if (va == null) return 1 // nulls always last
      if (vb == null) return -1
      if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb) * mul
      return ((va as number) - (vb as number)) * mul
    })
  }, [rows, filters, sector, query, sort])

  const Th = ({ k, label, right }: { k: SortKey; label: string; right?: boolean }) => (
    <th className={`sortable${right ? ' num' : ''}${sort.key === k ? ' sorted' : ''}`} onClick={() => toggleSort(k)}>
      {label}
      <span className="sort-ind">{sort.key === k ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}</span>
    </th>
  )

  return (
    <div className="home">
      <div className="home-hero" style={{ padding: '8px 0', textAlign: 'left' }}>
        <h1 style={{ fontSize: 30 }}>Stock Screener</h1>
        <p className="home-sub" style={{ margin: '6px 0 0', maxWidth: 640 }}>
          Find companies by sector, valuation, growth, profitability and risk.
        </p>
      </div>

      {/* Strategy presets */}
      <div className="screener-presets">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            className={`preset-btn${activePreset === p.key ? ' active' : ''}`}
            onClick={() => applyPreset(p)}
          >
            <span>{p.icon}</span> {p.label}
          </button>
        ))}
      </div>

      {/* Sector chips */}
      <div className="sector-label">Sector</div>
      <div className="sector-chips">
        <button className={`sector-chip${sector === 'all' ? ' active' : ''}`} onClick={() => setSector('all')}>
          <GlobeIcon {...IC} /> All <span className="cnt">{rows.length}</span>
        </button>
        {sectors.map((s) => (
          <button
            key={s.name}
            className={`sector-chip${sector === s.name ? ' active' : ''}`}
            onClick={() => setSector((cur) => (cur === s.name ? 'all' : s.name))}
          >
            {SECTOR_ICONS[s.name] ?? <CircleIcon {...IC} />} {s.name} <span className="cnt">{s.count}</span>
          </button>
        ))}
      </div>

      {/* Metric filters + search */}
      <div className="card screener-filters">
        {FILTERS.map((f) => (
          <div key={f.key} className="control">
            <label>{f.label}</label>
            <select value={filters[f.key]} onChange={(e) => setFilter(f.key, e.target.value)}>
              {f.options.map((o) => (
                <option key={o.v} value={o.v}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ))}
        <div className="control screener-search">
          <label>Search</label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Symbol or name…"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="screener-bar">
        <span>
          {loading ? (
            'Loading universe…'
          ) : (
            <>
              <b>{results.length}</b> {results.length === 1 ? 'match' : 'matches'}
              <span className="muted"> of {rows.length}</span>
              {sector !== 'all' && <span className="muted"> · {sector}</span>}
              {activePreset && (
                <span className="muted"> · {PRESETS.find((p) => p.key === activePreset)?.label}</span>
              )}
            </>
          )}
        </span>
        <button className="range-btn" onClick={reset}>
          Reset all
        </button>
      </div>

      {loading ? (
        <div className="card center-state" style={{ padding: 48 }}>
          Building the screener… the first load can take a moment.
        </div>
      ) : results.length === 0 ? (
        <div className="card center-state" style={{ padding: 48 }}>
          No stocks match these filters. Try loosening a constraint or hit “Reset all”.
        </div>
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="cmp-table screener-table">
            <thead>
              <tr>
                <Th k="sym" label="Symbol" />
                <Th k="name" label="Company" />
                <Th k="sector" label="Sector" />
                <Th k="mcap" label="Market Cap" right />
                <Th k="pe" label="P/E" right />
                <Th k="revGrowth" label="Rev Growth" right />
                <Th k="margin" label="Margin" right />
                <Th k="debt" label="Debt" />
                <Th k="divYield" label="Div Yield" right />
              </tr>
            </thead>
            <tbody>
              {results.map((s) => (
                <tr key={s.sym} onClick={() => navigate(`/analysis/${s.sym}`)}>
                  <td>
                    <div className="scr-id">
                      <CompanyLogo symbol={s.sym} name={s.name} size={24} radius={6} />
                      <span style={{ fontWeight: 800 }}>{s.sym}</span>
                    </div>
                  </td>
                  <td>{s.name}</td>
                  <td className="muted">{s.sector}</td>
                  <td className="num">{money(s.mcap)}</td>
                  <td className="num">{s.pe != null ? `${s.pe.toFixed(1)}x` : '—'}</td>
                  <td className="num" style={{ color: (s.revGrowth ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                    {fmtPct(s.revGrowth, true)}
                  </td>
                  <td className="num" style={{ color: (s.margin ?? 0) >= 0 ? 'var(--text)' : 'var(--red)' }}>
                    {fmtPct(s.margin)}
                  </td>
                  <td>
                    <DebtBadge level={s.debt} />
                  </td>
                  <td className="num">{s.divYield ? `${s.divYield.toFixed(1)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="insight-disclaimer">
        {usingDemo
          ? 'Showing demo data — the screener service is unavailable.'
          : 'Live fundamentals across a curated large-cap universe. Click a column to sort, or a row for full analysis.'}
      </div>
    </div>
  )
}
