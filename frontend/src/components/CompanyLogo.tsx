import { useState } from 'react'

// Gradient palette for the monogram fallback (deterministic per symbol).
const GRADIENTS = [
  ['#3b82f6', '#1e40af'],
  ['#22c55e', '#15803d'],
  ['#f59e0b', '#b45309'],
  ['#a855f7', '#6d28d9'],
  ['#ec4899', '#9d174d'],
  ['#06b6d4', '#0e7490'],
  ['#ef4444', '#991b1b'],
  ['#14b8a6', '#0f766e'],
]
function hashIndex(s: string, mod: number): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h % mod
}

interface Props {
  symbol: string
  name?: string | null
  /** kept for API compatibility; logos are ticker-based so it's unused */
  website?: string | null
  size?: number
  radius?: number
}

/** Real company logo with reliable fallbacks. Both sources are ticker-based
 *  (work for US AND Tel-Aviv ".TA" names) and return a clean 404 when they
 *  don't have a logo, so the onError chain ends in a gradient monogram and
 *  never shows a broken/generic image.
 *    parqet -> FinancialModelingPrep -> monogram
 *  parqet is first because it serves complete, branded logo tiles; FMP is a
 *  good fallback but ships blank/cropped images for some tickers (e.g. INTC). */
export default function CompanyLogo({ symbol, name, size = 40, radius = 11 }: Props) {
  const [step, setStep] = useState(0)
  const sym = symbol.toUpperCase()
  const sources = [
    `https://assets.parqet.com/logos/symbol/${encodeURIComponent(sym)}`,
    `https://financialmodelingprep.com/image-stock/${sym}.png`,
  ]

  if (step < sources.length) {
    return (
      <img
        className="co-logo"
        src={sources[step]}
        alt={`${name ?? symbol} logo`}
        width={size}
        height={size}
        style={{ borderRadius: radius }}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setStep((s) => s + 1)}
      />
    )
  }

  const base = (symbol || name || '?').replace(/\..*$/, '')
  const letters = base.trim().slice(0, 2).toUpperCase() || '?'
  const [c1, c2] = GRADIENTS[hashIndex(symbol || base, GRADIENTS.length)]
  return (
    <div
      className="co-logo co-logo-mono"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: `linear-gradient(135deg, ${c1}, ${c2})`,
        fontSize: Math.round(size * 0.36),
      }}
      aria-label={`${name ?? symbol} logo`}
    >
      {letters}
    </div>
  )
}
