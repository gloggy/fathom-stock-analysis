// Shapes mirror the FastAPI backend responses (backend/app/providers/yf.py).

export interface Profile {
  symbol: string
  name: string | null
  exchange: string | null
  sector: string | null
  industry: string | null
  website: string | null
  ceo: string | null
  summary: string | null
  currency?: string | null
}

export interface MarketStock {
  symbol: string
  name: string
  name_he: string
  sector: string
  listing: 'dual' | 'tase'
}

export interface Snapshot {
  symbol: string
  year_high: number | null
  year_low: number | null
  day_high: number | null
  day_low: number | null
  volume: number | null
  avg_volume: number | null
  beta: number | null
  currency: string | null
  returns: {
    '1M': number | null
    '3M': number | null
    '6M': number | null
    YTD: number | null
    '1Y': number | null
    '5Y': number | null
  }
}

export interface FearGreed {
  score: number | null
  rating: string | null
  previous_close: number | null
  previous_week: number | null
  previous_month: number | null
  previous_year: number | null
}

export interface IsraelMarket {
  market: string
  currency: string
  dual: MarketStock[]
  tase: MarketStock[]
  all: MarketStock[]
}

export interface NewsItem {
  title: string
  link: string
  source: string
  published_at: number | null
}

export interface MarketNews {
  items: NewsItem[]
  generated_at: number
}

export interface Quote {
  symbol: string
  price: number | null
  previous_close: number | null
  change: number | null
  change_pct: number | null
  market_cap: number | null
  currency: string | null
  pe: number | null
  dividend_yield: number | null
  payout_ratio: number | null
  forward_pe?: number | null
  price_to_book?: number | null
  book_value?: number | null
  roe?: number | null
  profit_margin?: number | null
  revenue_ttm?: number | null
  eps_ttm?: number | null
}

export interface Metrics {
  symbol: string
  market_cap: number | null
  pe: number | null
  forward_pe: number | null
  price_to_book: number | null
  book_value: number | null
  roe: number | null
  eps_ttm: number | null
  fcf_yield: number | null
  dividend_yield: number | null
  payout_ratio: number | null
  total_cash: number | null
  total_debt: number | null
  net_cash_position: number | null
  gross_margin: number | null
  operating_margin: number | null
  net_income_margin: number | null
}

export interface HistoryPoint {
  t: string
  close: number
}

export interface History {
  symbol: string
  range: string
  interval: string
  points: HistoryPoint[]
}

export type Statement = 'income' | 'balance' | 'cashflow'
export type Freq = 'annual' | 'quarterly'

export interface Financials {
  symbol: string
  statement: Statement
  freq: Freq
  periods: string[]
  series: Record<string, (number | null)[]>
}

export interface Ratios {
  symbol: string
  freq: Freq
  periods: string[]
  gross_margin: (number | null)[]
  operating_margin: (number | null)[]
  net_income_margin: (number | null)[]
  revenue_growth: (number | null)[]
  rule_of_40: (number | null)[]
}

export interface BalanceRatios {
  symbol: string
  freq: Freq
  periods: string[]
  debt_to_equity: (number | null)[]
  current_ratio: (number | null)[]
}

export interface PeSeries {
  symbol: string
  range: string
  points: { t: string; value: number | null }[]
}

export interface ScoreCriterion {
  label: string
  group: string
  passed: boolean | null
}

export interface ZComponent {
  key: string
  label: string
  value: number | null
  weight: number
}

export interface Score {
  symbol: string
  f_score: number
  f_available: number
  f_rating: string
  f_criteria: ScoreCriterion[]
  z_score: number | null
  z_zone: string | null
  z_components: ZComponent[]
}

export interface ScreenerRow {
  sym: string
  name: string
  sector: string
  mcap: number | null
  pe: number | null
  revGrowth: number | null
  margin: number | null
  fcfy: number | null
  divYield: number | null
  debt: 'Low' | 'Moderate' | 'High'
}

export interface ScreenerResult {
  rows: ScreenerRow[]
  generated_at: number
  universe: number
}

export interface InsightHighlight {
  label: string
  value: string
}

export interface Insights {
  symbol: string
  summary: string
  verdict: string
  verdict_class: string
  bull: string[]
  bear: string[]
  highlights: InsightHighlight[]
  disclaimer: string
}

export interface Filing {
  form: string
  filing_date: string | null
  report_date: string | null
  description: string | null
  url: string
}

export interface Filings {
  symbol: string
  filings: Filing[]
  unavailable?: string
}

export interface EstimateRow {
  period: string
  label: string
  estimate: number | null
  low: number | null
  high: number | null
  growth: number | null
  analysts: number | null
}

export interface SurpriseRow {
  quarter: string
  eps_actual: number | null
  eps_estimate: number | null
  surprise_pct: number | null
  beat: boolean | null
}

export interface PriceTarget {
  current: number | null
  low: number | null
  high: number | null
  mean: number | null
}

export interface Estimates {
  symbol: string
  revenue: EstimateRow[]
  eps: EstimateRow[]
  surprises: SurpriseRow[]
  price_target: PriceTarget | null
}

export interface ValuationDefaults {
  symbol: string
  current_price: number | null
  market_cap: number | null
  shares: number | null
  revenue: number | null
  net_margin: number | null
  current_pe: number | null
  hist_growth: number | null
}

export interface WatchlistItem {
  symbol: string
  name: string | null
  price: number | null
  change_pct: number | null
  currency?: string | null
  website?: string | null
}

export interface Position {
  id: number
  symbol: string
  shares: number
  avg_cost: number
  note: string | null
  name: string | null
  price: number | null
  cost_basis: number
  market_value: number | null
  gain: number | null
  gain_pct: number | null
}

export interface PortfolioTotals {
  cost_basis: number
  market_value: number
  gain: number
  gain_pct: number | null
}

export interface Portfolio {
  positions: Position[]
  totals: PortfolioTotals
}

export const RANGES = ['1D', '5D', '1M', '6M', 'YTD', '1Y', '3Y', '5Y', '10Y', 'Max'] as const
export type Range = (typeof RANGES)[number]
