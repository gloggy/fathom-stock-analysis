// Typed fetch client -- one function per backend route.
import { AUTH_EXPIRED_EVENT, getToken } from '../auth'

// In dev: empty string -> Vite proxies /api/* to localhost:8000.
// In prod: set VITE_API_BASE in Vercel to the Render URL, e.g.
//   https://your-api.onrender.com
const API_BASE = import.meta.env.VITE_API_BASE ?? ''

import type {
  BalanceRatios,
  Estimates,
  FearGreed,
  Filings,
  Financials,
  Insights,
  Freq,
  History,
  IsraelMarket,
  MarketNews,
  Metrics,
  PeSeries,
  Portfolio,
  Profile,
  Quote,
  Range,
  Ratios,
  Score,
  ScreenerResult,
  Snapshot,
  Statement,
  ValuationDefaults,
  WatchlistItem,
} from '../types'

function authHeader(): Record<string, string> {
  const t = getToken()
  return t ? { Authorization: `Bearer ${t}` } : {}
}

// If a request comes back 401 with a token attached, the token is bad/expired.
// Fire a global event so AuthProvider can clear it and bounce to /login,
// instead of every page having to handle the error itself.
function handle401(res: Response) {
  if (res.status === 401 && getToken()) {
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`, { headers: authHeader() })
  if (!res.ok) {
    handle401(res)
    const detail = await res.json().catch(() => ({}))
    throw new Error(detail.detail || `Request failed: ${res.status}`)
  }
  return res.json() as Promise<T>
}

async function send<T>(path: string, method: 'POST' | 'DELETE' | 'PATCH', body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...authHeader(),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    handle401(res)
    const detail = await res.json().catch(() => ({}))
    throw new Error(detail.detail || `Request failed: ${res.status}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  profile: (sym: string) => get<Profile>(`/stock/${sym}/profile`),
  quote: (sym: string) => get<Quote>(`/stock/${sym}/quote`),
  quotes: (syms: string[]) =>
    get<Record<string, Quote>>(`/stock/quotes?symbols=${encodeURIComponent(syms.join(','))}`),
  snapshot: (sym: string) => get<Snapshot>(`/stock/${sym}/snapshot`),
  metrics: (sym: string) => get<Metrics>(`/stock/${sym}/metrics`),
  history: (sym: string, range: Range) => get<History>(`/stock/${sym}/history?range=${range}`),
  financials: (sym: string, statement: Statement, freq: Freq) =>
    get<Financials>(`/stock/${sym}/financials/${statement}?freq=${freq}`),
  ratios: (sym: string, freq: Freq) => get<Ratios>(`/stock/${sym}/ratios?freq=${freq}`),
  balanceRatios: (sym: string, freq: Freq) =>
    get<BalanceRatios>(`/stock/${sym}/balance-ratios?freq=${freq}`),
  peSeries: (sym: string, range: Range) => get<PeSeries>(`/stock/${sym}/pe-series?range=${range}`),
  score: (sym: string) => get<Score>(`/stock/${sym}/score`),
  estimates: (sym: string) => get<Estimates>(`/stock/${sym}/estimates`),
  filings: (sym: string) => get<Filings>(`/stock/${sym}/filings`),
  insights: (sym: string) => get<Insights>(`/stock/${sym}/insights`),
  screener: () => get<ScreenerResult>(`/screener`),
  israelMarket: () => get<IsraelMarket>(`/markets/israel`),
  fearGreed: () => get<FearGreed>(`/markets/fear-greed`),
  news: () => get<MarketNews>(`/markets/news`),
  valuationDefaults: (sym: string) =>
    get<ValuationDefaults>(`/stock/${sym}/valuation-defaults`),

  getWatchlist: () => get<WatchlistItem[]>(`/watchlist`),
  addWatchlist: (symbol: string) => send<WatchlistItem[]>(`/watchlist`, 'POST', { symbol }),
  removeWatchlist: (symbol: string) => send<WatchlistItem[]>(`/watchlist/${symbol}`, 'DELETE'),

  clearCache: () => send<{ cleared: number }>(`/admin/clear-cache`, 'POST'),

  getPortfolio: () => get<Portfolio>(`/portfolio`),
  addPosition: (symbol: string, shares: number, avg_cost: number) =>
    send<Portfolio>(`/portfolio`, 'POST', { symbol, shares, avg_cost }),
  deletePosition: (id: number) => send<Portfolio>(`/portfolio/${id}`, 'DELETE'),
}
