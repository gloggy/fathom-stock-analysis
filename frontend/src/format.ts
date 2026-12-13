// Display formatters for financial values.
//
// Most of the app is USD. For non-USD names (e.g. Tel-Aviv stocks reported in
// shekels) a page can call `setDisplayCurrency('ILS')` to switch the default
// symbol used by these formatters, or pass an explicit currency code per call.

const CUR_SYMBOL: Record<string, string> = {
  USD: '$',
  ILS: '₪',
  ILA: '₪',
  EUR: '€',
  GBP: '£',
}

let _defaultCur = '$'

export function setDisplayCurrency(code?: string | null): void {
  _defaultCur = CUR_SYMBOL[(code ?? 'USD').toUpperCase()] ?? '$'
}

function sym(code?: string | null): string {
  // Guard against non-string args (e.g. a charting lib passing a tick index as
  // the 2nd formatter argument) so a misuse can never crash the page.
  if (typeof code !== 'string' || code === '') return _defaultCur
  return CUR_SYMBOL[code.toUpperCase()] ?? code
}

/** The active display-currency symbol (e.g. '$' or '₪'). */
export function curSymbol(code?: string | null): string {
  return sym(code)
}

export function money(n: number | null | undefined, cur?: string | null): string {
  if (n == null) return '—'
  const s = sym(cur)
  const abs = Math.abs(n)
  if (abs >= 1e12) return `${s}${(n / 1e12).toFixed(2)}T`
  if (abs >= 1e9) return `${s}${(n / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${s}${(n / 1e6).toFixed(2)}M`
  return `${s}${n.toFixed(2)}`
}

export function pct(n: number | null | undefined, digits = 2): string {
  if (n == null) return '—'
  return `${n.toFixed(digits)}%`
}

export function num(n: number | null | undefined, digits = 2): string {
  if (n == null) return '—'
  return n.toFixed(digits)
}

export function price(n: number | null | undefined, cur?: string | null): string {
  if (n == null) return '—'
  return `${sym(cur)}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// Compact axis labels for charts ($600B, $14B, etc.).
export function axisMoney(n: number, cur?: string | null): string {
  const s = sym(cur)
  const abs = Math.abs(n)
  if (abs >= 1e12) return `${s}${(n / 1e12).toFixed(1)}T`
  if (abs >= 1e9) return `${s}${Math.round(n / 1e9)}B`
  if (abs >= 1e6) return `${s}${Math.round(n / 1e6)}M`
  return `${s}${n}`
}
